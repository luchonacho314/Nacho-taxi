
"use client";

import { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { formatDistanceToNow, format } from 'date-fns';
import { es } from 'date-fns/locale';
import { MapPin, LogOut, Moon, Sun, Menu, User, Wallet, History, MessageSquare, Check, X, Navigation, Loader2 } from 'lucide-react';
import { useDriver } from '@/context/DriverContext';
import { useToast } from "@/hooks/use-toast";
import { useUser, useFirestore, useDoc, useCollection, useMemoFirebase, updateDocumentNonBlocking, setDocumentNonBlocking, deleteDocumentNonBlocking } from '@/firebase';
import { collection, doc, query, where, orderBy, limit, serverTimestamp } from 'firebase/firestore';

import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';
import { Switch } from '@/components/ui/switch';
import { MobileFrame } from '@/components/ui/mobile-frame';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { AlertDialog, AlertDialogContent, AlertDialogHeader, AlertDialogTitle, AlertDialogDescription, AlertDialogFooter, AlertDialogCancel, AlertDialogAction } from "@/components/ui/alert-dialog";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

const SERVICE_FEE = 1500;
const CANCELLATION_REASONS = [
  "Usuario no encontrado",
  "Sobre cupo",
  "El usuario canceló",
  "Dirección incorrecta",
  "Otros",
];

export default function DashboardPage() {
  const { balance, addTransaction, addServiceToHistory, serviceRequest, setServiceRequest, isDarkMode, toggleDarkMode, driverData } = useDriver();
  const { toast } = useToast();
  const { user, isUserLoading } = useUser();
  const firestore = useFirestore();
  
  const [isTurnoActive, setIsTurnoActive] = useState(false);
  const [selectedZone, setSelectedZone] = useState<string | undefined>(driverData?.zone);
  const [serviceStage, setServiceStage] = useState<'request' | 'accepted' | 'arrived' | 'started' | 'ignored' | null>(null);
  const [waitTime, setWaitTime] = useState(300); // 5 minutes = 300 seconds
  const [isTimerRunning, setIsTimerRunning] = useState(false);
  const [showCancelOption, setShowCancelOption] = useState(false);
  const [showInsufficientBalanceDialog, setShowInsufficientBalanceDialog] = useState(false);
  const [showCancelDialog, setShowCancelDialog] = useState(false);
  const [cancellationReason, setCancellationReason] = useState<string>("");
  const [ignoredRequestIds, setIgnoredRequestIds] = useState<string[]>([]);
  
  const [showExpiredDocumentDialog, setShowExpiredDocumentDialog] = useState(false);
  const [expiredDocumentMessage, setExpiredDocumentMessage] = useState("");
  
  const [turno, setTurno] = useState<number | null>(null); // State for queue position

  const audioRef = useRef<HTMLAudioElement>(null);

  const { data: zones, isLoading: isLoadingZones } = useCollection(useMemoFirebase(() => firestore ? collection(firestore, 'zones') : null, [firestore]));

  // Listen to the queue of on-duty drivers in the selected zone
  const onDutyDriversQuery = useMemoFirebase(() => {
    if (isTurnoActive && selectedZone) {
      return query(collection(firestore, 'zones', selectedZone, 'drivers_on_duty'), orderBy('startTime'));
    }
    return null;
  }, [firestore, isTurnoActive, selectedZone]);

  const { data: onDutyDrivers, isLoading: isLoadingTurno } = useCollection(onDutyDriversQuery);

  // Calculate driver's position in the queue
  useEffect(() => {
    if (user && onDutyDrivers) {
      const myIndex = onDutyDrivers.findIndex(d => d.id === user.uid);
      setTurno(myIndex !== -1 ? myIndex + 1 : null);
    } else {
      setTurno(null);
    }
  }, [onDutyDrivers, user]);

  // Query for a pending taxi request, only if the driver is #1 in the queue
  const pendingRequestQuery = useMemoFirebase(() => {
    if (isTurnoActive && !serviceRequest && selectedZone && turno === 1) {
      return query(
        collection(firestore, 'taxi_requests'), 
        where('status', '==', 'pending'),
        where('zone', '==', selectedZone),
        limit(1)
      );
    }
    return null;
  }, [firestore, isTurnoActive, serviceRequest, selectedZone, turno]);

  const { data: pendingRequests } = useCollection(pendingRequestQuery);

  // Effect to handle incoming new service request
  useEffect(() => {
    const availableRequest = pendingRequests?.find(req => !ignoredRequestIds.includes(req.id));

    if (availableRequest && !serviceRequest) {
      setServiceRequest(availableRequest);
      setServiceStage('request');
      audioRef.current?.play().catch(error => console.error("Error al reproducir sonido:", error));
      showNotification();
    }
  }, [pendingRequests, serviceRequest, setServiceRequest, ignoredRequestIds]);

  // Real-time listener for the active service request (e.g., to detect cancellation)
  const activeServiceRequestRef = useMemoFirebase(() => {
    if (serviceRequest && serviceRequest.id && ['accepted', 'arrived', 'started'].includes(serviceStage ?? '')) {
        return doc(firestore, 'taxi_requests', serviceRequest.id);
    }
    return null;
  }, [firestore, serviceRequest, serviceStage]);

  const { data: liveServiceRequestData } = useDoc(activeServiceRequestRef);

  // Effect to react to cancellations from the business.
  useEffect(() => {
    if (liveServiceRequestData && liveServiceRequestData.status === 'cancelled') {
        toast({
            variant: "destructive",
            title: "Servicio Cancelado",
            description: "El negocio ha cancelado esta solicitud.",
        });
        
        addServiceToHistory(liveServiceRequestData, 'Cancelado');

        // Reset the driver's UI to the dashboard state
        setServiceRequest(null);
        setServiceStage(null);
        setIsTimerRunning(false);
        setShowCancelOption(false);
    }
  }, [liveServiceRequestData, addServiceToHistory, setServiceRequest, toast]);

  // Request notification permissions on component mount
  useEffect(() => {
    if (typeof window !== 'undefined' && 'Notification' in window) {
      if (Notification.permission !== "granted" && Notification.permission !== "denied") {
        Notification.requestPermission();
      }
    }
  }, []);

  // Check for expired documents on load and when driver data changes
  useEffect(() => {
    if (driverData && user && firestore) {
        const today = new Date();
        today.setHours(0, 0, 0, 0); // Compare dates only

        const licenseExpDateStr = driverData.licenseExpirationDate;
        const soatExpDateStr = driverData.soatExpirationDate;
        
        let isExpired = false;
        let message = "";

        if (licenseExpDateStr) {
            const licenseExpDate = new Date(licenseExpDateStr + 'T00:00:00');
            if (licenseExpDate < today) {
                isExpired = true;
                message = `Tu licencia de conducción venció el ${format(licenseExpDate, 'dd/MM/yyyy', { locale: es })}.`;
            }
        }
        
        if (soatExpDateStr && !isExpired) {
            const soatExpDate = new Date(soatExpDateStr + 'T00:00:00');
            if (soatExpDate < today) {
                isExpired = true;
                message = `Tu SOAT venció el ${format(soatExpDate, 'dd/MM/yyyy', { locale: es })}.`;
            }
        }

        if (isExpired) {
            if (isTurnoActive) {
                setIsTurnoActive(false);
            }
            if (driverData.active !== false) {
                 const driverDocRef = doc(firestore, 'taxi_drivers', user.uid);
                 updateDocumentNonBlocking(driverDocRef, { active: false });
                 
                 setExpiredDocumentMessage(message + " Tu cuenta ha sido desactivada.");
                 setShowExpiredDocumentDialog(true);
            }
        }
    }
  }, [driverData, user, firestore, isTurnoActive]);

  const showNotification = () => {
    if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === "granted") {
      new Notification("¡Nuevo Servicio!", {
        body: "Tienes una nueva solicitud de viaje.",
        vibrate: [200, 100, 200],
      });
    }
  };

  useEffect(() => {
    let timer: NodeJS.Timeout;
    if (isTimerRunning && waitTime > 0) {
      timer = setTimeout(() => {
        setWaitTime(waitTime - 1);
      }, 1000);
    } else if (isTimerRunning && waitTime === 0) {
      setIsTimerRunning(false);
      setShowCancelOption(true);
    }
    return () => clearTimeout(timer);
  }, [isTimerRunning, waitTime]);

  useEffect(() => {
    let timeoutId: NodeJS.Timeout | undefined;
    if (serviceStage === 'request') {
      timeoutId = setTimeout(() => {
        if (serviceRequest && serviceRequest.status === 'pending') {
            handleRejectService('No aceptaste a tiempo.');
        }
      }, 10000); // 10 seconds
    }
    return () => clearTimeout(timeoutId);
  }, [serviceStage, serviceRequest]);

  // Cleanup effect to remove driver from queue on unmount/disconnect
  useEffect(() => {
    const handleUnload = () => {
        if (user && firestore && selectedZone && isTurnoActive) {
            const onDutyRef = doc(firestore, 'zones', selectedZone, 'drivers_on_duty', user.uid);
            deleteDocumentNonBlocking(onDutyRef);
        }
    };
    window.addEventListener('beforeunload', handleUnload);
    return () => {
        window.removeEventListener('beforeunload', handleUnload);
        handleUnload();
    }
  }, [user, firestore, selectedZone, isTurnoActive]);


  const handleTurnoChange = (checked: boolean) => {
    if (!user || !firestore) return;

    if (checked) {
      if (driverData?.active === false) {
        let hasExpiredDoc = false;
        let message = "Tu cuenta ha sido desactivada por un administrador.";
        if (driverData) {
            const today = new Date();
            today.setHours(0, 0, 0, 0);
            const licenseExpDateStr = driverData.licenseExpirationDate;
            const soatExpDateStr = driverData.soatExpirationDate;

            if (licenseExpDateStr && new Date(licenseExpDateStr + 'T00:00:00') < today) {
                hasExpiredDoc = true;
                message = `Tu licencia de conducción ha vencido.`;
            } else if (soatExpDateStr && new Date(soatExpDateStr + 'T00:00:00') < today) {
                hasExpiredDoc = true;
                message = `Tu SOAT ha vencido.`;
            }
        }
        
        if (hasExpiredDoc) {
            setExpiredDocumentMessage(message + " Por favor, actualiza tu información para poder activarte.");
            setShowExpiredDocumentDialog(true);
        } else {
             toast({
                variant: "destructive",
                title: "Cuenta Inactiva",
                description: message,
            });
        }
        
        return;
      }
      if (balance < SERVICE_FEE) {
        setShowInsufficientBalanceDialog(true);
        return;
      }
      if (!selectedZone) {
          toast({
            variant: "destructive",
            title: "Selecciona una zona",
            description: "Debes elegir una zona de trabajo para activarte.",
          });
          return;
      }
      
      const onDutyRef = doc(firestore, 'zones', selectedZone, 'drivers_on_duty', user.uid);
      setDocumentNonBlocking(onDutyRef, { startTime: serverTimestamp() }, {});
      setIsTurnoActive(true);

    } else {
      if (selectedZone) {
        const onDutyRef = doc(firestore, 'zones', selectedZone, 'drivers_on_duty', user.uid);
        deleteDocumentNonBlocking(onDutyRef);
      }
      setIsTurnoActive(false);
      setServiceRequest(null);
      setServiceStage(null);
      setIsTimerRunning(false);
      setShowCancelOption(false);
      setIgnoredRequestIds([]);
      setTurno(null);
    }
  };
  
  const handleAcceptService = () => {
    audioRef.current?.pause();
    if (audioRef.current) audioRef.current.currentTime = 0;
    
    if (!serviceRequest || !user || !driverData) return;
    
    const requestDocRef = doc(firestore, 'taxi_requests', serviceRequest.id);
    updateDocumentNonBlocking(requestDocRef, {
        status: 'accepted',
        driverId: user.uid,
        driverName: driverData.name || 'Conductor',
        driverVehiclePlate: driverData.licensePlate || '',
    });
    setServiceStage('accepted');
  };

  const handleArrived = () => {
    if (!serviceRequest) return;
    const requestDocRef = doc(firestore, 'taxi_requests', serviceRequest.id);
    updateDocumentNonBlocking(requestDocRef, { status: 'arrived' });
    setServiceStage('arrived');
    setWaitTime(300); // Reset timer
    setIsTimerRunning(true);
    setShowCancelOption(false);
  };

  const handleStartTrip = () => {
    if (!serviceRequest) return;
    const requestDocRef = doc(firestore, 'taxi_requests', serviceRequest.id);
    updateDocumentNonBlocking(requestDocRef, { status: 'started' });
    setServiceStage('started');
    setIsTimerRunning(false);
    setShowCancelOption(false);
  };

  const handleFinishTrip = () => {
    if (serviceRequest) {
      addServiceToHistory(serviceRequest, 'Finalizado');
      const requestDocRef = doc(firestore, 'taxi_requests', serviceRequest.id);
      updateDocumentNonBlocking(requestDocRef, { status: 'completed' });
    }
    addTransaction({ amount: -SERVICE_FEE, description: 'Cobro por servicio' });
    toast({
        title: "Servicio Finalizado",
        description: `Se han descontado ${new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', minimumFractionDigits: 0 }).format(SERVICE_FEE)} de tu saldo.`,
    });
    
    setServiceRequest(null);
    setServiceStage(null);
    setIsTimerRunning(false);
    setShowCancelOption(false);
  };
  
  const handleRejectService = (rejectionMessage = "Buscando el siguiente servicio.") => {
    audioRef.current?.pause();
    if (audioRef.current) audioRef.current.currentTime = 0;

    toast({
        title: "Servicio Rechazado",
        description: rejectionMessage,
    });

    if (serviceRequest) {
        // Add to a temporary ignore list so this client doesn't pick it up again immediately
        setIgnoredRequestIds(ids => [...ids, serviceRequest.id]);
        
        // Penalize the driver by moving them to the back of the queue
        if (user && firestore && selectedZone) {
            const onDutyRef = doc(firestore, 'zones', selectedZone, 'drivers_on_duty', user.uid);
            // By updating the timestamp, they are moved to the end of the ordered query.
            updateDocumentNonBlocking(onDutyRef, { startTime: serverTimestamp() });
        }
    }

    // Reset the UI to its waiting state
    setServiceRequest(null);
    setServiceStage(null);
  };

  const handleConfirmCancellation = () => {
    if (!cancellationReason) {
      toast({
        variant: 'destructive',
        title: 'Motivo requerido',
        description: 'Por favor, selecciona un motivo para la cancelación.',
      });
      return;
    }

    if (serviceRequest) {
      addServiceToHistory(serviceRequest, 'Cancelado');
      const requestDocRef = doc(firestore, 'taxi_requests', serviceRequest.id);
      updateDocumentNonBlocking(requestDocRef, { status: 'cancelled' });
    }
    toast({
      variant: 'destructive',
      title: 'Viaje cancelado',
      description: `Motivo: ${cancellationReason}.`,
    });
    setServiceRequest(null);
    setServiceStage(null);
    
    setShowCancelDialog(false);
    setCancellationReason('');
    setIsTimerRunning(false);
    setShowCancelOption(false);
  };

   const handleZoneChange = (newZone: string) => {
    if (!user || !firestore) return;

    if (isTurnoActive) {
      // Remove from old zone's queue if a zone was previously selected
      if (selectedZone) {
        const oldOnDutyRef = doc(firestore, 'zones', selectedZone, 'drivers_on_duty', user.uid);
        deleteDocumentNonBlocking(oldOnDutyRef);
      }

      // Add to new zone's queue
      const newOnDutyRef = doc(firestore, 'zones', newZone, 'drivers_on_duty', user.uid);
      setDocumentNonBlocking(newOnDutyRef, { startTime: serverTimestamp() }, {});
      
      toast({
        title: 'Zona Actualizada',
        description: `Te has movido a la zona ${newZone}.`,
      });
    }

    // Update the state
    setSelectedZone(newZone);
  };

  const getServiceCardContent = () => {
    if (!serviceRequest || !serviceStage) return null;

    switch (serviceStage) {
      case 'request':
        return {
          title: "¡Nuevo Servicio!",
          description: "Tienes una nueva solicitud de viaje:",
          content: (
            <div className="flex justify-around items-center pt-4">
              <Button onClick={() => handleRejectService()} variant="outline" size="icon" className="w-16 h-16 rounded-full border-2 border-destructive text-destructive hover:bg-destructive hover:text-destructive-foreground">
                <X className="h-8 w-8" />
              </Button>
              <Button onClick={handleAcceptService} size="lg" className="h-14 text-lg font-bold">Aceptar</Button>
            </div>
          )
        };
      case 'accepted':
        return {
          title: "Servicio Aceptado",
          description: "En camino al punto de recogida. Presiona al llegar.",
          content: (<div className="flex justify-center pt-4"><Button onClick={handleArrived} size="lg" className="h-14 text-lg font-bold">Llegué al Punto</Button></div>)
        };
      case 'arrived':
        const minutes = String(Math.floor(waitTime / 60)).padStart(2, '0');
        const seconds = String(waitTime % 60).padStart(2, '0');
        return {
          title: "Has Llegado",
          description: "Esperando al pasajero. Inicia el viaje cuando aborde.",
          content: (
            <div className="flex flex-col items-center justify-center pt-4 space-y-4">
              <div className="text-center p-2 rounded-lg bg-secondary w-full">
                <p className="text-sm text-muted-foreground">Tiempo de espera</p>
                <p className="text-5xl font-bold font-mono tracking-tighter">{`${minutes}:${seconds}`}</p>
              </div>
              <Button onClick={handleStartTrip} size="lg" className="h-14 text-lg font-bold w-full">Iniciar Viaje</Button>
              {showCancelOption && <Button onClick={() => setShowCancelDialog(true)} variant="destructive" className="w-full">Cancelar Viaje</Button>}
            </div>
          )
        };
      case 'started':
        return {
          title: "Viaje en Curso",
          description: "Conduce al destino acordado. Finaliza el viaje al llegar.",
          content: (<div className="flex justify-center pt-4"><Button onClick={handleFinishTrip} variant="outline" size="lg" className="h-14 text-lg font-bold border-2 border-foreground">Finalizar Viaje</Button></div>)
        };
      default: return null;
    }
  };

  const serviceCardContent = getServiceCardContent();
  
  if (isUserLoading) {
      return (
          <div className="flex min-h-screen w-full items-center justify-center bg-zinc-100 dark:bg-zinc-950 p-4">
              <MobileFrame><div className="flex h-full w-full items-center justify-center"><Loader2 className="h-8 w-8 animate-spin" /></div></MobileFrame>
          </div>
      )
  }

  return (
    <div className="flex min-h-screen w-full items-center justify-center bg-zinc-100 dark:bg-zinc-950 p-4">
      <MobileFrame>
        <div className="relative flex h-full w-full flex-col">
          <header className="sticky top-0 z-10 flex h-16 shrink-0 items-center justify-between border-b bg-card px-4">
            <div>
              <div className="inline-block rounded-full border-2 border-double border-foreground px-3 py-1">
                <h1 className="text-lg font-semibold font-headline leading-none">{driverData?.licensePlate || ''}</h1>
              </div>
            </div>
            <div className="flex items-center gap-4">
              <Switch id="turno-switch" checked={isTurnoActive} onCheckedChange={handleTurnoChange} aria-label="Activar o desactivar turno" />
              <DropdownMenu>
                <DropdownMenuTrigger asChild><Button variant="ghost" size="icon"><Menu className="h-5 w-5" /><span className="sr-only">Abrir menú</span></Button></DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuLabel>Mi Cuenta</DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem asChild><Link href="/dashboard/profile"><User className="mr-2 h-4 w-4" /><span>Perfil</span></Link></DropdownMenuItem>
                  <DropdownMenuItem asChild><Link href="/dashboard/wallet"><Wallet className="mr-2 h-4 w-4" /><span>Billetera</span></Link></DropdownMenuItem>
                  <DropdownMenuItem asChild><Link href="/dashboard/history"><History className="mr-2 h-4 w-4" /><span>Historial</span></Link></DropdownMenuItem>
                  <DropdownMenuItem asChild><Link href="/dashboard/messages"><MessageSquare className="mr-2 h-4 w-4" /><span>Mensajes</span></Link></DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={toggleDarkMode}>{isDarkMode ? <Sun className="mr-2 h-4 w-4" /> : <Moon className="mr-2 h-4 w-4" />}<span>{isDarkMode ? 'Modo Claro' : 'Modo Oscuro'}</span></DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem asChild><a href="/login"><LogOut className="mr-2 h-4 w-4" /><span>Cerrar Sesión</span></a></DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </header>

          <main className="flex-1 overflow-y-auto p-4">
            {serviceRequest && serviceCardContent ? (
                <Card className="w-full shadow-2xl border-primary border-2 animate-in fade-in zoom-in-95">
                    <CardHeader className="text-center">
                        <CardTitle className="text-2xl font-headline text-primary">{serviceCardContent.title}</CardTitle>
                        <CardDescription>{serviceCardContent.description}</CardDescription>
                    </CardHeader>
                    <CardContent className="text-center space-y-4">
                       <div className="relative bg-secondary rounded-md p-4 space-y-2">
                           {serviceStage === 'request' && (
                            <div className="space-y-2 text-left">
                              <Label className="text-xs text-muted-foreground">Portería</Label>
                              <p className="text-base font-bold">{serviceRequest.businessName}</p>
                              <Label className="text-xs text-muted-foreground">Recoger en</Label>
                              <p className="text-base font-bold">{serviceRequest.pickupLocation}</p>
                              <Label className="text-xs text-muted-foreground">Método de pago</Label>
                              <p className="text-base font-bold">{serviceRequest.paymentMethod}</p>
                            </div>
                           )}
                            {serviceStage === 'started' ? (
                                <p className="text-base font-medium text-center">Recuérdale al usuario revisar sus objetos personales antes de abandonar el vehículo.</p>
                            ) : serviceStage !== 'request' && (
                                <div className="space-y-2 text-left">
                                     <Label className="text-xs text-muted-foreground">Portería</Label>
                                    <p className="text-lg font-bold pr-8">{serviceRequest.businessName}</p>
                                     <Label className="text-xs text-muted-foreground">Recoger en</Label>
                                    <p className="text-lg font-bold pr-8">{serviceRequest.pickupLocation}</p>
                                    <Label className="text-xs text-muted-foreground">Método de pago</Label>
                                    <p className="text-base font-medium">{serviceRequest.paymentMethod}</p>
                                </div>
                            )}
                          {(serviceStage === 'accepted' || serviceStage === 'arrived') && (
                              <DropdownMenu>
                                  <DropdownMenuTrigger asChild>
                                      <Button variant="ghost" size="icon" className="absolute top-1/2 right-1 -translate-y-1/2 h-8 w-8"><Navigation className="h-5 w-5 text-primary" /><span className="sr-only">Navegar</span></Button>
                                  </DropdownMenuTrigger>
                                  <DropdownMenuContent align="end">
                                      <DropdownMenuLabel>Abrir mapa en</DropdownMenuLabel>
                                      <DropdownMenuItem onClick={() => window.open(`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(serviceRequest.pickupLocation)}`, '_blank')}>Google Maps</DropdownMenuItem>
                                      <DropdownMenuItem onClick={() => window.open(`https://waze.com/ul?q=${encodeURIComponent(serviceRequest.pickupLocation)}`, '_blank')}>Waze</DropdownMenuItem>
                                  </DropdownMenuContent>
                              </DropdownMenu>
                          )}
                      </div>
                        {serviceCardContent.content}
                    </CardContent>
                </Card>
            ) : (
                <Card className="w-full border-none shadow-none">
                <CardHeader className="px-0">
                    <CardTitle className="text-xl font-headline">Control de Turno</CardTitle>
                </CardHeader>
                <CardContent className="grid gap-6 px-0">
                    <div className="flex items-center justify-between rounded-lg border-2 border-double border-foreground p-4">
                        <div className="flex items-center space-x-3">
                            <span className="relative flex h-3 w-3">
                            {isTurnoActive && <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-primary opacity-75"></span>}
                            <span className={`relative inline-flex rounded-full h-3 w-3 ${isTurnoActive ? 'bg-primary' : 'bg-muted-foreground'}`}></span>
                            </span>
                            {isTurnoActive ? (
                                <div>
                                    <p className="text-xs text-muted-foreground">ZONA</p>
                                    <p className="text-lg font-bold">{selectedZone}</p>
                                </div>
                            ) : (
                            <p className="font-medium">Fuera de línea</p>
                            )}
                        </div>
                        {isTurnoActive && (
                             <div className="ml-auto border-4 border-primary rounded-lg p-2 text-center">
                                <p className="text-xs text-muted-foreground">TURNO</p>
                                {isLoadingTurno ? (
                                    <Loader2 className="h-5 w-5 animate-spin mx-auto" />
                                ) : (
                                    <p className="text-lg font-bold">{turno || '-'}</p>
                                )}
                            </div>
                        )}
                    </div>
                    
                    <Separator />
                    
                    <div className="grid gap-2">
                      <Label htmlFor="zone-select" className="flex items-center gap-2 text-base"><MapPin className="text-muted-foreground" /><span>Zona de Trabajo</span></Label>
                      <Select
                          value={selectedZone}
                          onValueChange={handleZoneChange}
                          disabled={isLoadingZones}
                      >
                          <SelectTrigger id="zone-select">
                              <SelectValue placeholder="Selecciona una zona..." />
                          </SelectTrigger>
                          <SelectContent>
                              {isLoadingZones && <SelectItem value="loading" disabled>Cargando zonas...</SelectItem>}
                              {zones?.map((zone) => (
                                  <SelectItem key={zone.id} value={zone.name}>
                                      {zone.name}
                                  </SelectItem>
                              ))}
                          </SelectContent>
                      </Select>
                      <p className="text-sm text-muted-foreground">Elige tu zona para empezar a recibir solicitudes.</p>
                    </div>

                    {isTurnoActive && turno !== 1 && !serviceRequest && (
                        <p className="text-sm text-center text-muted-foreground">Estás en la fila. Esperando tu turno para recibir un servicio...</p>
                    )}
                     {isTurnoActive && turno === 1 && !serviceRequest && (
                        <p className="text-sm text-center text-muted-foreground">¡Es tu turno! Esperando nueva solicitud de servicio...</p>
                    )}
                </CardContent>
                </Card>
            )}
          </main>
          <div className="absolute inset-0 z-50 pointer-events-none">
            <AlertDialog open={showInsufficientBalanceDialog} onOpenChange={setShowInsufficientBalanceDialog}>
                <AlertDialogContent className="pointer-events-auto">
                    <AlertDialogHeader><AlertDialogTitle>Saldo Insuficiente</AlertDialogTitle><AlertDialogDescription>Debes recargar para poder recibir servicios.</AlertDialogDescription></AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel asChild><Button variant="outline">Cerrar</Button></AlertDialogCancel>
                        <Button asChild><Link href="/dashboard/wallet">Ir a Billetera</Link></Button>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
    
            <AlertDialog open={showCancelDialog} onOpenChange={setShowCancelDialog}>
                <AlertDialogContent className="pointer-events-auto">
                    <AlertDialogHeader><AlertDialogTitle>Confirmar Cancelación</AlertDialogTitle><AlertDialogDescription>Por favor, selecciona el motivo de la cancelación. Esta acción se registrará en tu historial.</AlertDialogDescription></AlertDialogHeader>
                    <RadioGroup value={cancellationReason} onValueChange={setCancellationReason} className="space-y-2 py-2">
                        {CANCELLATION_REASONS.map((reason) => (
                            <div key={reason} className="flex items-center space-x-2">
                                <RadioGroupItem value={reason} id={reason} />
                                <Label htmlFor={reason} className="font-normal">{reason}</Label>
                            </div>
                        ))}
                    </RadioGroup>
                    <AlertDialogFooter>
                        <AlertDialogCancel onClick={() => setCancellationReason('')}>Volver</AlertDialogCancel>
                        <AlertDialogAction onClick={handleConfirmCancellation}>Confirmar</AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
            <AlertDialog open={showExpiredDocumentDialog} onOpenChange={setShowExpiredDocumentDialog}>
                <AlertDialogContent className="pointer-events-auto">
                    <AlertDialogHeader>
                        <AlertDialogTitle>Documento Vencido</AlertDialogTitle>
                        <AlertDialogDescription>
                            {expiredDocumentMessage}
                            <br/><br/>
                            Tu cuenta ha sido puesta inactiva. No podrás recibir servicios hasta que actualices tus documentos.
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel asChild><Button variant="outline">Cerrar</Button></AlertDialogCancel>
                        <Button asChild><Link href="/dashboard/profile">Actualizar Perfil</Link></Button>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
          </div>
        </div>
      </MobileFrame>
      <audio ref={audioRef} src="https://actions.google.com/sounds/v1/alarms/alarm_clock.ogg" preload="auto" loop />
    </div>
  );
}
