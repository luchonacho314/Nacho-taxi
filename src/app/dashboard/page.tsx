
"use client";

import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { MapPin, Loader2, AlertTriangle, BellOff } from 'lucide-react';
import { useToast } from "@/hooks/use-toast";
import { useFirebase, useUser, useFirestore, useDoc, useMemoFirebase, updateDocumentNonBlocking, useCollection, addDocumentNonBlocking } from '@/firebase';
import { doc, collection, query, where, getDocs, onSnapshot, serverTimestamp, limit, getDoc } from 'firebase/firestore';
import { getMessaging, getToken, onMessage } from 'firebase/messaging';

import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';
import { AlertDialog, AlertDialogContent, AlertDialogHeader, AlertDialogTitle, AlertDialogDescription, AlertDialogFooter, AlertDialogCancel, AlertDialogAction } from "@/components/ui/alert-dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from '@/lib/utils';
import { NewServiceOverlay } from '@/components/driver/new-service-overlay';

// Clave VAPID correcta (Certificado de inserción web P-256)
const VAPID_KEY = "BOxgrYbtXaOOoNm6J4nGYr_QcrbleJ-qjzflOFYAYuLZu0WC-hzz3BkKK5hyYxegBUDy0GkG9gkb_j2GqNFeY6g";

export default function DashboardPage() {
    const { user } = useUser();
    const { firebaseApp } = useFirebase();
    const firestore = useFirestore();
    const { toast } = useToast();
    const router = useRouter();
    const searchParams = useSearchParams();

    const driverDocRef = useMemoFirebase(() => user ? doc(firestore, 'taxi_drivers', user.uid) : null, [firestore, user]);
    const { data: driverData, isLoading: isLoadingDriver } = useDoc(driverDocRef);

    const zonesQuery = useMemoFirebase(() =>
        firestore ? collection(firestore, 'zones') : null
    , [firestore]);
    const { data: zones, isLoading: isLoadingZones } = useCollection(zonesQuery);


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

    const audioRef = useRef<HTMLAudioElement | null>(null);
    const [isAudioUnlocked, setIsAudioUnlocked] = useState(false);

    // Realtime balance calculation
    const transactionsQuery = useMemoFirebase(() => 
        user ? query(collection(firestore, 'taxi_drivers', user.uid, 'transactions')) : null
    , [firestore, user]);
    const { data: transactions, isLoading: isLoadingTransactions } = useCollection(transactionsQuery);

    const balance = useMemo(() => 
        transactions?.reduce((acc, t) => acc + (t.amount || 0), 0)
    , [transactions]);


    // Función para desbloquear audio mediante interacción del usuario
    const handleUnlockAudio = useCallback(() => {
        if (audioRef.current) {
            audioRef.current.play()
                .then(() => {
                    audioRef.current?.pause();
                    audioRef.current!.currentTime = 0;
                    setIsAudioUnlocked(true);
                    console.log("Audio desbloqueado por interacción del usuario.");
                })
                .catch(err => {
                    console.warn("Fallo al intentar desbloquear audio:", err);
                    // Si el navegador lanza un error, marcamos como intentado igualmente
                    setIsAudioUnlocked(true);
                });
        }
    }, []);


    // Audio initialization
    useEffect(() => {
        if (typeof window !== 'undefined' && !audioRef.current) {
            audioRef.current = new Audio('/ringtone.mp3');
            audioRef.current.loop = true;

            // Escuchar clics globales como respaldo
            window.addEventListener('click', handleUnlockAudio, { once: true });
            window.addEventListener('touchstart', handleUnlockAudio, { once: true });

            return () => {
                window.removeEventListener('click', handleUnlockAudio);
                window.removeEventListener('touchstart', handleUnlockAudio);
            };
        }
    }, [handleUnlockAudio]);


    // Push notifications setup
    useEffect(() => {
        if (typeof window !== 'undefined' && 'serviceWorker' in navigator && user && firebaseApp && driverDocRef) {
            const setupNotifications = async () => {
                try {
                    const registration = await navigator.serviceWorker.register('/firebase-messaging-sw.js');
                    await navigator.serviceWorker.ready;
                    
                    const messaging = getMessaging(firebaseApp);
                    const permission = await Notification.requestPermission();

                    if (permission === 'granted') {
                        const currentVapidKey = VAPID_KEY.trim();
                        
                        try {
                            const currentToken = await getToken(messaging, { 
                                vapidKey: currentVapidKey,
                                serviceWorkerRegistration: registration 
                            });

                            if (currentToken) {
                                console.log('Token FCM obtenido con éxito');
                                if (driverData?.fcmToken !== currentToken) {
                                    updateDocumentNonBlocking(driverDocRef, { fcmToken: currentToken });
                                }
                                // Solo mostramos el toast una vez si el token es nuevo o acaba de registrarse
                                if (!driverData?.fcmToken) {
                                    toast({
                                        title: "Notificaciones activadas",
                                        description: "Recibirás alertas de servicios incluso con la pantalla apagada.",
                                    });
                                }
                            }
                        } catch (tokenError: any) {
                            console.error('Error al obtener token FCM:', tokenError.message);
                        }
                    }
                } catch (err) {
                    console.error('Error general en configuración de notificaciones: ', err);
                }
            };
            
            setupNotifications();
        }
    }, [user, firebaseApp, driverDocRef, driverData, toast]);

    // Foreground message listener
    useEffect(() => {
        if (typeof window !== 'undefined' && audioRef.current && firebaseApp) {
          const messaging = getMessaging(firebaseApp);
          const audio = audioRef.current;
    
          const unsubscribe = onMessage(messaging, (payload) => {
            console.log("Notificación en primer plano:", payload);
            if (audio && audio.paused) {
                audio.currentTime = 0;
                audio.play().catch(error => console.warn("Fallo al reproducir audio:", error));
            }
            
            toast({
                title: payload.notification?.title || "Nueva Notificación",
                description: payload.notification?.body || "Tienes una actualización de servicio.",
            });
          });
    
          return () => unsubscribe();
        }
    }, [audioRef, firebaseApp, toast]);

    // Initial state setup
    useEffect(() => {
        if (driverData) {
            setIsTurnoActive(driverData.available || false);
            setSelectedZone(driverData.zone);
        }
    }, [driverData]);
    
    const handleAcceptService = useCallback((service: any) => {
        if (!user || !firestore || !driverData || !driverDocRef) {
          toast({ variant: 'destructive', title: 'Error', description: 'No se pudo aceptar el servicio.' });
          return;
        }
        const requestDocRef = doc(firestore, 'taxi_requests', service.id);
        updateDocumentNonBlocking(requestDocRef, {
          status: 'accepted',
          driverId: user.uid,
          driverName: driverData.name,
          driverVehiclePlate: driverData.licensePlate
        });

        updateDocumentNonBlocking(driverDocRef, {
            available: false,
            originalOnlineSince: driverData.onlineSince,
            onlineSince: null,
        });

        toast({
          title: '¡Servicio Aceptado!',
          description: `Dirígete a ${service.pickupLocation}.`,
        });
    }, [user, firestore, driverData, toast, driverDocRef]);

    useEffect(() => {
        const action = searchParams.get('action');
        const serviceId = searchParams.get('serviceId');

        if (action === 'accept' && serviceId && user && firestore && driverData) {
            const acceptFromNotification = async () => {
                const requestDocRef = doc(firestore, 'taxi_requests', serviceId);
                const serviceDoc = await getDoc(requestDocRef);

                if (serviceDoc.exists()) {
                    const service = { id: serviceDoc.id, ...serviceDoc.data() };
                    if (service.status === 'pending') {
                        handleAcceptService(service);
                    } else {
                        toast({
                            variant: 'destructive',
                            title: 'Servicio no disponible',
                            description: 'Otro conductor ya ha aceptado este servicio.',
                        });
                    }
                }
                router.replace('/dashboard', { scroll: false });
            };
            acceptFromNotification();
        }
    }, [searchParams, user, firestore, driverData, router, toast, handleAcceptService]);

    useEffect(() => {
        if (!firestore || !user?.uid || !driverDocRef) {
            setActiveService(null);
            return;
        }
    
        const q = query(
            collection(firestore, 'taxi_requests'),
            where('driverId', '==', user.uid),
            where('status', 'in', ['accepted', 'arrived', 'started', 'cancelled'])
        );
    
        const unsubscribe = onSnapshot(q, (snapshot) => {
            let activeUiService = null;
    
            snapshot.docChanges().forEach((change) => {
                if (change.type === 'modified') {
                    const service = change.doc.data();
                    if (service.status === 'cancelled' && (service.cancelledBy === 'business' || service.cancelledBy === 'admin')) {
                        if (driverData?.originalOnlineSince) {
                            updateDocumentNonBlocking(driverDocRef, {
                                available: true,
                                onlineSince: driverData.originalOnlineSince, 
                                originalOnlineSince: null
                            });
                            toast({
                                title: 'Servicio Cancelado',
                                description: 'Has sido devuelto a tu posición original en la fila.',
                            });
                        }
                    }
                }
            });
    
            const currentServices = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
            const now = new Date().getTime();
            const fiveMinutesAgo = now - 5 * 60 * 1000;
    
            currentServices.forEach(service => {
                const requestTime = service.requestTime?.toDate().getTime() || 0;

                if (['accepted', 'arrived', 'started'].includes(service.status)) {
                    activeUiService = service;
                }
                
                if (service.status === 'cancelled') {
                    if (requestTime < fiveMinutesAgo && !hiddenCancelledServices.includes(service.id)) {
                        setHiddenCancelledServices(prev => [...prev, service.id]);
                    }
                    else if ((service.cancelledBy === 'business' || service.cancelledBy === 'admin') && !hiddenCancelledServices.includes(service.id)) {
                        setCancelledByUserService(service);
                        setTimeout(() => {
                            setCancelledByUserService(null);
                            setHiddenCancelledServices(prev => [...prev, service.id]);
                        }, 10000);
                    }
                }
            });
            
            setActiveService(activeUiService);
    
        }, (error) => {
            console.error("Error al escuchar servicio activo: ", error);
        });
    
        return () => unsubscribe();
    }, [firestore, user, toast, hiddenCancelledServices, driverData, driverDocRef]);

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
            console.error("Error al escuchar servicios disponibles: ", error);
            setIsLoadingServices(false);
        });

        return () => unsubscribe();
    }, [firestore, isTurnoActive, selectedZone, activeService]);

    useEffect(() => {
        if (queuePosition === 1) {
            const nextService = allPendingServicesInZone.find(service => !rejectedServiceIds.includes(service.id));
            setPendingService(nextService || null);
        } else {
            setPendingService(null);
        }
    }, [allPendingServicesInZone, rejectedServiceIds, queuePosition]);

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
            console.error("Error al escuchar cola:", error);
            setQueuePosition(0);
            setTotalInQueue(0);
        });
    
        return () => unsubscribe();
    
    }, [isTurnoActive, selectedZone, firestore, user]);

    const handleTurnoChange = async (checked: boolean) => {
        if (!user || !driverData || !firestore || !driverDocRef) return;

        if (checked) {
            if (!selectedZone) {
                toast({ variant: "destructive", title: "Zona no seleccionada", description: "Elige una zona de trabajo antes de iniciar tu turno."});
                return;
            }
            if (!driverData.active) {
                toast({ variant: "destructive", title: "Cuenta Inactiva", description: "Tu cuenta ha sido desactivada. Contacta al administrador."});
                return;
            }

            if (isLoadingTransactions || typeof balance === 'undefined') {
                 toast({ variant: "default", title: "Verificando saldo...", description: "Espera un momento."});
                 return;
            }

            if (balance <= 0) {
                setShowInsufficientBalanceDialog(true);
                return;
            }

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

            updateDocumentNonBlocking(driverDocRef, { available: true, zone: selectedZone, onlineSince: serverTimestamp() });
            setIsTurnoActive(true);
            toast({
                title: 'Turno Iniciado',
                description: `Estás visible en la zona ${selectedZone}.`,
            });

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
            const dataToUpdate: any = { zone: newZone };
            if (isTurnoActive) {
                dataToUpdate.onlineSince = serverTimestamp();
            }
            updateDocumentNonBlocking(driverDocRef, dataToUpdate);

            if (isTurnoActive) {
                toast({
                    title: "Zona Actualizada",
                    description: `Te has movido a ${newZone}.`
                });
            }
        }
    };
    
    const handleRejectService = (serviceId: string) => {
        if (!driverDocRef) return;
        setRejectedServiceIds(prev => [...prev, serviceId]);
        updateDocumentNonBlocking(driverDocRef, {
            onlineSince: serverTimestamp()
        });
        toast({
            title: 'Servicio Rechazado',
            description: 'Has sido movido al final de la fila.'
        });
    };

    const updateStatus = (serviceId: string, status: 'arrived' | 'started' | 'completed' | 'cancelled') => {
        if (!firestore || !user || !driverData || !driverDocRef) return;
        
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
            case 'arrived': toastMessage = 'Has llegado.'; break;
            case 'started': toastMessage = '¡Buen viaje!'; break;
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
                        amount: -service.platformCommission,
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

                updateDocumentNonBlocking(driverDocRef, {
                    available: true,
                    onlineSince: serverTimestamp(),
                    originalOnlineSince: null
                });
            }
        }
    };

    if (isLoadingDriver) {
        return (
             <div className="flex h-full items-center justify-center">
                <Loader2 className="h-8 w-8 animate-spin" />
            </div>
        )
    }
  
    return (
        <div className="relative h-full">
            <div className="p-4 md:p-6 space-y-6">
                <div className="flex justify-between items-center">
                    <div className="inline-block rounded-full border-2 border-double border-foreground px-3 py-1">
                        <h1 className="text-lg font-semibold font-headline leading-none">{driverData?.licensePlate || '...'}</h1>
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
                    </div>
                </div>

                {!isAudioUnlocked && (
                    <div 
                        className="bg-amber-50 border border-amber-200 p-3 rounded-lg text-xs text-amber-800 flex items-center gap-3 cursor-pointer hover:bg-amber-100 transition-colors shadow-sm" 
                        onClick={handleUnlockAudio}
                    >
                        <AlertTriangle className="h-5 w-5 shrink-0 text-amber-600" />
                        <div className="flex-1">
                            <p className="font-bold">⚠️ Sonido desactivado</p>
                            <p>Toca aquí para que las alertas de nuevos servicios suenen correctamente.</p>
                        </div>
                    </div>
                )}

                {cancelledByUserService && (
                    <Card className="bg-destructive/10 border-destructive shadow-sm flex flex-col">
                        <CardContent className="flex-grow flex flex-col items-center justify-center space-y-2 p-4 text-center">
                            <p className="text-lg font-semibold text-destructive">Cancelado por Usuario</p>
                        </CardContent>
                    </Card>
                )}
                <Card className="w-full">
                    <CardHeader>
                        <CardTitle className="text-xl font-headline">Control de Turno</CardTitle>
                    </CardHeader>
                    <CardContent className="grid gap-6">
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
            </div>

            {(activeService || pendingService) && (
              <NewServiceOverlay
                service={activeService || pendingService}
                driverData={driverData}
                onAccept={handleAcceptService}
                onReject={handleRejectService}
                onUpdateStatus={updateStatus}
                audioRef={audioRef}
              />
            )}

            <AlertDialog open={showInsufficientBalanceDialog} onOpenChange={setShowInsufficientBalanceDialog}>
                <AlertDialogContent>
                    <AlertDialogHeader><AlertDialogTitle>Saldo Insuficiente</AlertDialogTitle><AlertDialogDescription>Debes recargar para poder recibir servicios.</AlertDialogDescription></AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel asChild><Button variant="outline">Cerrar</Button></AlertDialogCancel>
                        <Button asChild><Link href="/dashboard/wallet">Ir a Billetera</Link></Button>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
            <AlertDialog open={showExpiredDocumentDialog} onOpenChange={setShowExpiredDocumentDialog}>
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>Documento Vencido</AlertDialogTitle>
                        <AlertDialogDescription>
                            Actualiza tus documentos para poder recibir servicios.
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel asChild><Button variant="outline">Cerrar</Button></AlertDialogCancel>
                        <Button asChild><Link href="/dashboard/profile">Actualizar Perfil</Link></Button>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </div>
    );
}
