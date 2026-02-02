
"use client";

import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { MapPin, Loader2 } from 'lucide-react';
import { useToast } from "@/hooks/use-toast";
import { useUser, useFirestore, useDoc, useMemoFirebase, updateDocumentNonBlocking, useCollection, addDocumentNonBlocking } from '@/firebase';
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


export default function DashboardPage() {
    const { user } = useUser();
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

    // Realtime balance calculation
    const transactionsQuery = useMemoFirebase(() => 
        user ? query(collection(firestore, 'taxi_drivers', user.uid, 'transactions')) : null
    , [firestore, user]);
    const { data: transactions, isLoading: isLoadingTransactions } = useCollection(transactionsQuery);

    const balance = useMemo(() => 
        transactions?.reduce((acc, t) => acc + (t.amount || 0), 0)
    , [transactions]);


    // Effect to initialize the single, persistent audio object and set up the "unlock" listener.
    useEffect(() => {
        // This effect runs only once.
        if (typeof window !== 'undefined' && !audioRef.current) {
            audioRef.current = new Audio('/ringtone.mp3');
            audioRef.current.loop = true;

            const unlockAudio = () => {
                // A "silent" play-then-pause on the first user interaction to satisfy browser autoplay policies.
                audioRef.current?.play()
                    .then(() => {
                        if (audioRef.current) {
                           audioRef.current.pause();
                           audioRef.current.currentTime = 0;
                        }
                    })
                    .catch(() => {
                        // Ignore errors, this is just to get the user gesture.
                    });
            };
            
            // Listen for the very first click on the document.
            document.addEventListener('click', unlockAudio, { once: true });

            return () => {
                // Though `once: true` handles removal, it's good practice for component unmount cleanup.
                document.removeEventListener('click', unlockAudio);
            };
        }
    }, []); // Empty dependency array ensures this runs only once.


    // Effect to set up push notifications
    useEffect(() => {
        if (typeof window !== 'undefined' && 'serviceWorker' in navigator && user && firestore && driverDocRef) {
            const setupNotifications = async () => {
                try {
                    if (!process.env.NEXT_PUBLIC_FIREBASE_VAPID_KEY) {
                        console.error("VAPID key is missing. Make sure NEXT_PUBLIC_FIREBASE_VAPID_KEY is set.");
                        toast({
                            variant: "destructive",
                            title: "Error de Configuración",
                            description: "Falta la clave VAPID de Firebase. Las notificaciones no funcionarán.",
                        });
                        return;
                    }

                    const registration = await navigator.serviceWorker.register('/firebase-messaging-sw.js');
                    const messaging = getMessaging();
                    const permission = await Notification.requestPermission();

                    if (permission === 'granted') {
                        const currentToken = await getToken(messaging, { 
                            vapidKey: process.env.NEXT_PUBLIC_FIREBASE_VAPID_KEY,
                            serviceWorkerRegistration: registration 
                        });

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

    // Effect to listen for foreground messages
    useEffect(() => {
        if (typeof window !== 'undefined' && 'serviceWorker' in navigator && audioRef.current) {
          const messaging = getMessaging();
          const audio = audioRef.current;
    
          const unsubscribe = onMessage(messaging, (payload) => {
            console.log('Foreground message received, playing sound.', payload);
            // Play sound immediately. The onSnapshot listener for pending services will handle the UI update.
            if (audio && audio.paused) {
                audio.currentTime = 0;
                audio.play().catch(error => console.warn("Foreground audio playback failed:", error));
            }
          });
    
          return () => unsubscribe();
        }
    }, [audioRef]); // Re-run if audioRef changes

    // Effect to set initial state from driverData
    useEffect(() => {
        if (driverData) {
            setIsTurnoActive(driverData.available || false);
            setSelectedZone(driverData.zone);
        }
    }, [driverData]);
    
    const handleAcceptService = useCallback((service: any) => {
        if (!user || !firestore || !driverData || !driverDocRef) {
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

        // Update driver state for turn restoration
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

    // Effect to handle accepting a service from a push notification click
    useEffect(() => {
        const action = searchParams.get('action');
        const serviceId = searchParams.get('serviceId');

        if (action === 'accept' && serviceId && user && firestore && driverData) {
        const acceptFromNotification = async () => {
            const requestDocRef = doc(firestore, 'taxi_requests', serviceId);
            const serviceDoc = await getDoc(requestDocRef);

            if (serviceDoc.exists()) {
            const service = { id: serviceDoc.id, ...serviceDoc.data() };
            // Only accept if it's still pending to avoid race conditions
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
            // Clean up URL params after handling
            router.replace('/dashboard', { scroll: false });
        };
        acceptFromNotification();
        }
    }, [searchParams, user, firestore, driverData, router, toast, handleAcceptService]);

    // Effect to listen for the driver's ACTIVE service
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
    
            // First, handle any state changes from cancellations
            snapshot.docChanges().forEach((change) => {
                if (change.type === 'modified') {
                    const service = change.doc.data();
                    if (service.status === 'cancelled' && (service.cancelledBy === 'business' || service.cancelledBy === 'admin')) {
                        if (driverData?.originalOnlineSince) {
                            updateDocumentNonBlocking(driverDocRef, {
                                available: true,
                                onlineSince: driverData.originalOnlineSince, // Restore turn
                                originalOnlineSince: null // Clean up
                            });
                            toast({
                                title: 'Servicio Cancelado',
                                description: 'Has sido devuelto a tu posición original en la fila.',
                            });
                        }
                    }
                }
            });
    
            // Second, determine what the UI should show *now*
            const currentServices = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
            const now = new Date().getTime();
            const fiveMinutesAgo = now - 5 * 60 * 1000;
    
            currentServices.forEach(service => {
                const requestTime = service.requestTime?.toDate().getTime() || 0;
    
                // Decide if the service is currently active for the UI
                if (['accepted', 'arrived', 'started'].includes(service.status)) {
                    activeUiService = service;
                }
                
                // Handle display of temporary cancellation messages
                if (service.status === 'cancelled') {
                    // If it's old, ensure it's hidden
                    if (requestTime < fiveMinutesAgo && !hiddenCancelledServices.includes(service.id)) {
                        setHiddenCancelledServices(prev => [...prev, service.id]);
                    }
                    // If it was cancelled by portero, show the temp message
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
            console.error("Error listening to active service: ", error);
            toast({
                variant: "destructive",
                title: "Error al cargar servicio",
                description: "No se pudo verificar si tienes un servicio activo."
            });
        });
    
        return () => unsubscribe();
    }, [firestore, user, toast, hiddenCancelledServices, driverData, driverDocRef]);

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

    // EFFECT 2: From the list of all services, determine which one to show to the driver if they are first in line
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

            // When balance hasn't loaded yet
            if (isLoadingTransactions || typeof balance === 'undefined') {
                 toast({ variant: "default", title: "Verificando saldo...", description: "Por favor, espera un momento y vuelve a intentarlo."});
                 return;
            }

            // Check for positive balance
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
                description: `Ahora estás visible en la zona ${selectedZone}.`,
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
            // If the driver is already online, changing zones should move them to the back of the new queue.
            if (isTurnoActive) {
                dataToUpdate.onlineSince = serverTimestamp();
            }
            updateDocumentNonBlocking(driverDocRef, dataToUpdate);

            if (isTurnoActive) {
                toast({
                    title: "Zona Actualizada",
                    description: `Te has movido a la zona ${newZone} y te has unido al final de la cola.`
                });
            }
        }
    };
    
    const handleRejectService = (serviceId: string) => {
        if (!driverDocRef) return;
        
        // Optimistically add to rejected list for immediate UI update
        setRejectedServiceIds(prev => [...prev, serviceId]);
        
        // Move driver to the back of the queue by updating their onlineSince timestamp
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

                // Automatic online restoration after completion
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
    );
}
