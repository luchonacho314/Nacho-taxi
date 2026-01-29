
"use client";

import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import Link from 'next/link';
import { MapPin, LogOut, Moon, Sun, Menu, User, Wallet, History, MessageSquare, Loader2 } from 'lucide-react';
import { useToast } from "@/hooks/use-toast";
import { useUser, useFirestore, useDoc, useMemoFirebase, updateDocumentNonBlocking, useCollection, addDocumentNonBlocking } from '@/firebase';
import { doc, collection, query, where, getDocs, onSnapshot, serverTimestamp, limit } from 'firebase/firestore';
import { redirect } from 'next/navigation';
import { getMessaging, getToken } from 'firebase/messaging';

import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';
import { MobileFrame } from '@/components/ui/mobile-frame';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { AlertDialog, AlertDialogContent, AlertDialogHeader, AlertDialogTitle, AlertDialogDescription, AlertDialogFooter, AlertDialogCancel, AlertDialogAction } from "@/components/ui/alert-dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from '@/lib/utils';
import { NewServiceOverlay } from '@/components/driver/new-service-overlay';


export default function DashboardPage() {
    const { user, isUserLoading } = useUser();
    const firestore = useFirestore();
    const { toast } = useToast();

    const driverDocRef = useMemoFirebase(() => user ? doc(firestore, 'taxi_drivers', user.uid) : null, [firestore, user]);
    const { data: driverData, isLoading: isLoadingDriver } = useDoc(driverDocRef);

    const zonesQuery = useMemoFirebase(() =>
        firestore ? collection(firestore, 'zones') : null
    , [firestore]);
    const { data: zones, isLoading: isLoadingZones } = useCollection(zonesQuery);


    const [isDarkMode, setIsDarkMode] = useState(false);
    const [isTurnoActive, setIsTurnoActive] = useState(false);
    const [selectedZone, setSelectedZone] = useState<string | undefined>(undefined);
    const [queuePosition, setQueuePosition] = useState(0);
    const [totalInQueue, setTotalInQueue] = useState(0);
    
    const [showInsufficientBalanceDialog, setShowInsufficientBalanceDialog] = useState(false);
    const [showExpiredDocumentDialog, setShowExpiredDocumentDialog] = useState(false);

    const [activeService, setActiveService] = useState<any | null>(null);
    const [allPendingServicesInZone, setAllPendingServicesInZone] = useState<any[]>([]);
    const [pendingService, setPendingService] = useState<any | null>(null);
    const [rejectedServiceIds, setRejectedServiceIds] = useState<string[]>([]);
    const [isLoadingServices, setIsLoadingServices] = useState(true);
    
    const [cancelledByUserService, setCancelledByUserService] = useState<any | null>(null);
    const [hiddenCancelledServices, setHiddenCancelledServices] = useState<string[]>([]);

    // Effect to set up push notifications
    useEffect(() => {
        if (typeof window !== 'undefined' && 'serviceWorker' in navigator && user && firestore && driverDocRef) {
            const setupNotifications = async () => {
                try {
                    const registration = await navigator.serviceWorker.register('/firebase-messaging-sw.js');
                    const messaging = getMessaging();
                    const permission = await Notification.requestPermission();

                    if (permission === 'granted') {
                        const currentToken = await getToken(messaging, { serviceWorkerRegistration: registration });
                        if (currentToken) {
                            if (driverData?.fcmToken !== currentToken) {
                                updateDocumentNonBlocking(driverDocRef, { fcmToken: currentToken });
                            }
                        } else {
                            console.log('No registration token available. Request permission to generate one.');
                        }
                    } else {
                        console.log('Unable to get permission to notify.');
                    }
                } catch (err) {
                    console.error('An error occurred while retrieving token. ', err);
                    toast({
                        variant: "destructive",
                        title: "Error de Notificaciones",
                        description: "No se pudieron configurar las notificaciones push. " + (err as Error).message,
                    });
                }
            };
            
            setupNotifications();
        }
    }, [user, firestore, driverDocRef, driverData, toast]);

    // Effect to set initial state from driverData
    useEffect(() => {
        if (driverData) {
            setIsTurnoActive(driverData.available || false);
            setSelectedZone(driverData.zone);
        }
    }, [driverData]);
    
    // Effect to listen for the driver's ACTIVE service
    useEffect(() => {
        if (!firestore || !user?.uid) {
            setActiveService(null);
            return;
        }

        const q = query(
            collection(firestore, 'taxi_requests'),
            where('driverId', '==', user.uid),
            where('status', 'in', ['accepted', 'arrived', 'started', 'cancelled'])
        );

        const unsubscribe = onSnapshot(q, (snapshot) => {
            let active = null;
            const now = new Date().getTime();
            const fiveMinutesAgo = now - 5 * 60 * 1000;

            snapshot.docs.forEach(doc => {
                const service = { id: doc.id, ...doc.data() };
                
                const requestTime = service.requestTime?.toDate().getTime() || 0;
                if (service.status === 'cancelled' && requestTime < fiveMinutesAgo) {
                    if (!hiddenCancelledServices.includes(service.id)) {
                        setHiddenCancelledServices(prev => [...prev, service.id]);
                    }
                    return;
                }

                if (['accepted', 'arrived', 'started'].includes(service.status)) {
                    active = service;
                } else if (service.status === 'cancelled' && (service.cancelledBy === 'business' || service.cancelledBy === 'admin') && !hiddenCancelledServices.includes(service.id)) {
                    setCancelledByUserService(service);
                    setTimeout(() => {
                        setCancelledByUserService(null);
                        setHiddenCancelledServices(prev => [...prev, service.id]);
                    }, 10000);
                }
            });
            setActiveService(active);
        }, (error) => {
            console.error("Error listening to active service: ", error);
            toast({
                variant: "destructive",
                title: "Error al cargar servicio",
                description: "No se pudo verificar si tienes un servicio activo."
            });
        });

        return () => unsubscribe();
    }, [firestore, user, toast, hiddenCancelledServices]);

    // EFFECT 1: Fetch all pending services in the selected zone and store them
    useEffect(() => {
        if (!isTurnoActive || !!activeService || !selectedZone || !firestore) {
            setAllPendingServicesInZone([]);
            setIsLoadingServices(false);
            return;
        }
        
        setIsLoadingServices(true);
        const q = query(
            collection(firestore, 'taxi_requests'),
            where('status', '==', 'pending'),
            where('zone', '==', selectedZone)
        );

        const unsubscribe = onSnapshot(q, (snapshot) => {
            const services = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
            
            services.sort((a, b) => {
                const timeA = a.requestTime?.toDate()?.getTime() || 0;
                const timeB = b.requestTime?.toDate()?.getTime() || 0;
                return timeA - timeB;
            });

            setAllPendingServicesInZone(services);
            setIsLoadingServices(false);
        }, (error) => {
            console.error("Error listening to available services: ", error);
             toast({
                variant: "destructive",
                title: "Error al cargar servicios",
                description: "No se pudieron cargar los servicios. Revisa tu conexión o contacta a soporte."
            });
            setIsLoadingServices(false);
        });

        return () => unsubscribe();
    }, [firestore, isTurnoActive, selectedZone, activeService, toast]);

    // EFFECT 2: From the list of all services, determine which one to show to the driver
    useEffect(() => {
        const nextService = allPendingServicesInZone.find(service => !rejectedServiceIds.includes(service.id));
        setPendingService(nextService || null);
    }, [allPendingServicesInZone, rejectedServiceIds]);


    const toggleDarkMode = useCallback(() => {
      setIsDarkMode(prev => {
          const newIsDark = !prev;
          if (newIsDark) {
              document.documentElement.classList.add('dark');
              localStorage.setItem('darkMode', 'true');
          } else {
              document.documentElement.classList.remove('dark');
              localStorage.setItem('darkMode', 'false');
          }
          return newIsDark;
      });
    }, []);

    useEffect(() => {
      const isDark = localStorage.getItem('darkMode') === 'true';
      if (isDark) {
        document.documentElement.classList.add('dark');
      }
      setIsDarkMode(isDark);
    }, []);
    
    useEffect(() => {
        if (!isTurnoActive || !selectedZone || !firestore || !user) {
            setQueuePosition(0);
            setTotalInQueue(0);
            return;
        }
    
        const q = query(
            collection(firestore, 'taxi_drivers'),
            where('available', '==', true),
            where('zone', '==', selectedZone)
        );
    
        const unsubscribe = onSnapshot(q, (snapshot) => {
             const driversInZone = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
    
            const sortedDrivers = driversInZone
                .filter(driver => driver.onlineSince?.toDate)
                .sort((a, b) => {
                    const timeA = a.onlineSince?.toDate()?.getTime() ?? Infinity;
                    const timeB = b.onlineSince?.toDate()?.getTime() ?? Infinity;
                    return timeA - timeB;
                });
    
            const myIndex = sortedDrivers.findIndex(d => d.id === user.uid);
    
            if (myIndex !== -1) {
                setQueuePosition(myIndex + 1);
            } else {
                setQueuePosition(0); 
            }
            setTotalInQueue(sortedDrivers.length);
    
        }, (error) => {
            console.error("Error listening to queue:", error);
            toast({
                variant: 'destructive',
                title: 'Error de Red',
                description: 'No se pudo obtener el estado del turno. ' + error.message,
            });
            setQueuePosition(0);
            setTotalInQueue(0);
        });
    
        return () => unsubscribe();
    
    }, [isTurnoActive, selectedZone, firestore, user, toast]);

    const handleTurnoChange = async (checked: boolean) => {
        if (!user || !driverData || !firestore || !driverDocRef) return;

        if (checked) {
            if (!selectedZone) {
                toast({ variant: "destructive", title: "Zona no seleccionada", description: "Por favor, elige una zona de trabajo antes de iniciar tu turno."});
                return;
            }
            if (!driverData.active) {
                toast({ variant: "destructive", title: "Cuenta Inactiva", description: "Tu cuenta ha sido desactivada. Contacta al administrador."});
                return;
            }

            try {
                const today = new Date();
                today.setHours(0,0,0,0);
                const licenseExpired = driverData.licenseExpirationDate && new Date(driverData.licenseExpirationDate + 'T00:00:00') < today;
                const soatExpired = driverData.soatExpirationDate && new Date(driverData.soatExpirationDate + 'T00:00:00') < today;
    
                if (licenseExpired || soatExpired) {
                   if(driverData.active) {
                      updateDocumentNonBlocking(driverDocRef, { active: false });
                   }
                   setShowExpiredDocumentDialog(true);
                   return;
                }
    
                const transactionsSnapshot = await getDocs(collection(firestore, `taxi_drivers/${user.uid}/transactions`));
                const balance = transactionsSnapshot.docs.reduce((acc, doc) => acc + (doc.data().amount || 0), 0);
                if (balance <= 0) {
                    setShowInsufficientBalanceDialog(true);
                    return;
                }

                updateDocumentNonBlocking(driverDocRef, { available: true, zone: selectedZone, onlineSince: serverTimestamp() });
                setIsTurnoActive(true);
                toast({
                    title: 'Turno Iniciado',
                    description: `Ahora estás visible en la zona ${selectedZone}.`,
                });

            } catch (error: any) {
                console.error("Permission error checking balance:", error);
                toast({ variant: "destructive", title: "Error de Permisos", description: "No se pudo verificar tu saldo. Contacta a soporte." });
                return;
            }
        } else {
            updateDocumentNonBlocking(driverDocRef, { available: false, onlineSince: null });
            setIsTurnoActive(false);
            toast({
                title: 'Turno Finalizado',
                description: 'Ya no recibirás solicitudes.',
            });
        }
    };

    const handleZoneChange = (newZone: string) => {
        setSelectedZone(newZone);
        if (driverDocRef) {
            updateDocumentNonBlocking(driverDocRef, { zone: newZone });
            if (isTurnoActive) {
                toast({
                    title: "Zona Actualizada",
                    description: `Te has movido a la zona ${newZone}.`
                });
            }
        }
    };
    
    const handleAcceptService = (service: any) => {
        if (!user || !firestore || !driverData) {
          toast({ variant: 'destructive', title: 'Error', description: 'No se pudo aceptar el servicio. Falta información del conductor.' });
          return;
        }
        const requestDocRef = doc(firestore, 'taxi_requests', service.id);
        updateDocumentNonBlocking(requestDocRef, {
          status: 'accepted',
          driverId: user.uid,
          driverName: driverData.name,
          driverVehiclePlate: driverData.licensePlate
        });
        toast({
          title: '¡Servicio Aceptado!',
          description: `Dirígete a ${service.pickupLocation}.`,
        });
    };
    
    const handleRejectService = (serviceId: string) => {
        setRejectedServiceIds(prev => [...prev, serviceId]);
        toast({
            title: 'Servicio Rechazado',
        });
    };

    const updateStatus = (serviceId: string, status: 'arrived' | 'started' | 'completed' | 'cancelled') => {
        if (!firestore || !user || !driverData) return;
        
        const service = activeService; 
        if (!service) return;

        const requestDocRef = doc(firestore, 'taxi_requests', serviceId);
        
        const dataToUpdate: any = { status };
        if (status === 'arrived') {
            dataToUpdate.arrivedAt = serverTimestamp();
        }
        if (status === 'cancelled') {
            dataToUpdate.cancelledBy = 'driver';
        }

        updateDocumentNonBlocking(requestDocRef, dataToUpdate);

        let toastMessage = '';
        switch(status) {
            case 'arrived': toastMessage = 'Has llegado. El pasajero ha sido notificado.'; break;
            case 'started': toastMessage = '¡Buen viaje! El servicio ha comenzado.'; break;
            case 'completed': toastMessage = '¡Servicio Finalizado!'; break;
            case 'cancelled': toastMessage = 'Servicio Cancelado.'; break;
        }
        toast({ title: toastMessage });

        if (status === 'completed' || status === 'cancelled') {
            const historyColRef = collection(firestore, 'taxi_drivers', user.uid, 'service_history');
            addDocumentNonBlocking(historyColRef, {
                taxiRequestId: serviceId,
                status: status === 'completed' ? 'Finalizado' : 'Cancelado',
                completionTime: serverTimestamp(),
                pickupLocation: service.pickupLocation,
            });

            if (status === 'completed') {
                if (service.platformCommission > 0) {
                    const transactionColRef = collection(firestore, 'taxi_drivers', user.uid, 'transactions');
                    addDocumentNonBlocking(transactionColRef, {
                        date: serverTimestamp(),
                        description: `Comisión servicio #${serviceId.slice(0, 5)}`,
                        amount: -service.platformCommission, // a debit
                    });
                }
                if (service.businessId) {
                    const earningHistoryColRef = collection(firestore, 'businesses', service.businessId, 'earnings_history');
                    addDocumentNonBlocking(earningHistoryColRef, {
                        taxiRequestId: serviceId,
                        completionTime: serverTimestamp(),
                        driverName: driverData.name,
                        driverVehiclePlate: driverData.licensePlate,
                        gateFee: service.gateFee || 900,
                        paidOut: false,
                    });
                }
            }
        }
    };

    if (isUserLoading || isLoadingDriver) {
        return (
             <div className="flex min-h-screen w-full items-center justify-center bg-zinc-100 dark:bg-zinc-950 p-4">
                <Loader2 className="h-8 w-8 animate-spin" />
            </div>
        )
    }

    if (!user) {
        redirect('/login');
    }
  
    return (
        <div className="flex min-h-screen w-full items-center justify-center bg-zinc-100 dark:bg-zinc-950 p-4">
        <MobileFrame>
                <div className="relative flex h-full w-full flex-col">
                <header className="sticky top-0 z-10 flex h-16 shrink-0 items-center justify-between border-b bg-card px-4">
                    <div>
                    <div className="inline-block rounded-full border-2 border-double border-foreground px-3 py-1">
                        <h1 className="text-lg font-semibold font-headline leading-none">{driverData?.licensePlate || '...'}</h1>
                    </div>
                    </div>
                    <div className="flex items-center gap-2">
                         <Button
                            variant={isTurnoActive ? "ghost" : "outline"}
                            size="sm"
                            onClick={() => handleTurnoChange(!isTurnoActive)}
                            className={cn(
                                "font-semibold",
                                isTurnoActive && "text-primary hover:text-primary hover:bg-primary/10"
                            )}
                        >
                            {isTurnoActive ? 'EN LÍNEA' : 'INACTIVO'}
                        </Button>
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
                            <DropdownMenuItem asChild><Link href="/login"><LogOut className="mr-2 h-4 w-4" /><span>Cerrar Sesión</span></Link></DropdownMenuItem>
                            </DropdownMenuContent>
                        </DropdownMenu>
                    </div>
                </header>

                <main className="flex-1 overflow-y-auto p-4 space-y-6">
                    {cancelledByUserService && (
                        <Card className="bg-destructive/10 border-destructive shadow-sm flex flex-col">
                            <CardContent className="flex-grow flex flex-col items-center justify-center space-y-2 p-4 text-center">
                                <p className="text-lg font-semibold text-destructive">Cancelado por Usuario</p>
                            </CardContent>
                        </Card>
                    )}
                    <Card className="w-full border-none shadow-none p-0">
                        <CardHeader className="px-0">
                            <CardTitle className="text-xl font-headline">Control de Turno</CardTitle>
                        </CardHeader>
                        <CardContent className="grid gap-6 px-0">
                            <div className="flex items-center justify-between rounded-lg border-4 border-primary p-4">
                                <div className="flex items-center space-x-3">
                                    <span className="relative flex h-3 w-3">
                                    {isTurnoActive && <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-primary opacity-75"></span>}
                                    <span className={`relative inline-flex rounded-full h-3 w-3 ${isTurnoActive ? 'bg-primary' : 'bg-muted-foreground'}`}></span>
                                    </span>
                                    {isTurnoActive ? (
                                        <div>
                                            <p className="text-xs text-muted-foreground">ZONA ACTUAL</p>
                                            <p className="text-lg font-bold">{selectedZone}</p>
                                        </div>
                                    ) : (
                                    <p className="font-medium">Fuera de línea</p>
                                    )}
                                </div>
                                {isTurnoActive && queuePosition > 0 && (
                                     <div className="flex h-12 w-12 items-center justify-center rounded-full border-2 border-foreground bg-primary text-primary-foreground">
                                        <p className="text-2xl font-bold">{queuePosition}</p>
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
                                <SelectTrigger id="zone-select" className="border-primary border-2">
                                    <SelectValue placeholder="Selecciona una zona..." />
                                </SelectTrigger>
                                <SelectContent>
                                    {isLoadingZones && <SelectItem value="loading" disabled>Cargando zonas...</SelectItem>}
                                    {zones?.map((zone: any) => (
                                        <SelectItem key={zone.id} value={zone.name}>
                                            {zone.name}
                                        </SelectItem>
                                    ))}
                                    {!isLoadingZones && zones?.length === 0 && (
                                        <div className="p-2 text-center text-sm text-muted-foreground">
                                            No hay zonas creadas.
                                        </div>
                                    )}
                                </SelectContent>
                            </Select>
                            </div>
                        </CardContent>
                    </Card>
                    
                    {isTurnoActive && !activeService && !pendingService && !isLoadingServices && (
                        <Card className="bg-transparent border-dashed mt-6">
                            <CardContent className="p-6 text-center">
                                <p className="text-muted-foreground">Esperando nuevos servicios en tu zona...</p>
                            </CardContent>
                        </Card>
                    )}

                    {!isTurnoActive && (
                         <p className="text-sm text-center text-muted-foreground py-8">Activa tu turno para ver servicios disponibles.</p>
                    )}
                </main>

                {(activeService || pendingService) && (
                  <NewServiceOverlay
                    service={activeService || pendingService}
                    driverData={driverData}
                    onAccept={handleAcceptService}
                    onReject={handleRejectService}
                    onUpdateStatus={updateStatus}
                  />
                )}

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
                    <AlertDialog open={showExpiredDocumentDialog} onOpenChange={setShowExpiredDocumentDialog}>
                        <AlertDialogContent className="pointer-events-auto">
                            <AlertDialogHeader>
                                <AlertDialogTitle>Documento Vencido</AlertDialogTitle>
                                <AlertDialogDescription>
                                    Un documento ha vencido. Tu cuenta ha sido puesta inactiva. No podrás recibir servicios hasta que actualices tus documentos.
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
        </div>
    );
}

    

    

    

