
"use client";

import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { MapPin, Loader2, AlertTriangle, BellRing } from 'lucide-react';
import { useToast } from "@/hooks/use-toast";
import { useFirebase, useUser, useFirestore, useDoc, useMemoFirebase, updateDocumentNonBlocking, useCollection } from '@/firebase';
import { doc, collection, query, where, onSnapshot, serverTimestamp, getDoc } from 'firebase/firestore';
import { getMessaging, getToken, onMessage } from 'firebase/messaging';

import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';
import { AlertDialog, AlertDialogContent, AlertDialogHeader, AlertDialogTitle, AlertDialogDescription, AlertDialogFooter, AlertDialogCancel, AlertDialogAction } from "@/components/ui/alert-dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from '@/lib/utils';
import { NewServiceOverlay } from '@/components/driver/new-service-overlay';

// Clave VAPID P-256 Correcta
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

    const [activeService, setActiveService] = useState<any | null>(null);
    const [allPendingServicesInZone, setAllPendingServicesInZone] = useState<any[]>([]);
    const [pendingService, setPendingService] = useState<any | null>(null);
    const [rejectedServiceIds, setRejectedServiceIds] = useState<string[]>([]);
    const [isLoadingServices, setIsLoadingServices] = useState(true);
    
    const [cancelledByUserService, setCancelledByUserService] = useState<any | null>(null);
    const [hiddenCancelledServices, setHiddenCancelledServices] = useState<string[]>([]);

    const audioRef = useRef<HTMLAudioElement | null>(null);
    const [isAudioUnlocked, setIsAudioUnlocked] = useState(false);

    // Balance calculation
    const transactionsQuery = useMemoFirebase(() => 
        user ? query(collection(firestore, 'taxi_drivers', user.uid, 'transactions')) : null
    , [firestore, user]);
    const { data: transactions } = useCollection(transactionsQuery);

    const balance = useMemo(() => 
        transactions?.reduce((acc, t) => acc + (t.amount || 0), 0) ?? 0
    , [transactions]);

    // Función para generar un "beep" sintético si no hay MP3 o falla el audio
    const playSyntheticBeep = useCallback(() => {
        try {
            const AudioContext = window.AudioContext || (window as any).webkitAudioContext;
            if (!AudioContext) return;
            const ctx = new AudioContext();
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(880, ctx.currentTime);
            gain.gain.setValueAtTime(0.1, ctx.currentTime);
            gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.5);
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.start();
            osc.stop(ctx.currentTime + 0.5);
        } catch (e) {
            console.warn("Fallo al generar beep sintético", e);
        }
    }, []);

    const handleUnlockAudio = useCallback(() => {
        console.log("Desbloqueando audio por interacción...");
        if (audioRef.current) {
            audioRef.current.play()
                .then(() => {
                    audioRef.current?.pause();
                    audioRef.current!.currentTime = 0;
                    setIsAudioUnlocked(true);
                    toast({ title: "Audio activado", description: "Las alertas sonarán correctamente." });
                })
                .catch(err => {
                    console.warn("Error al tocar MP3, usando beep de respaldo:", err);
                    playSyntheticBeep();
                    setIsAudioUnlocked(true);
                    toast({ title: "Audio activado", description: "Se usará sonido sintético de respaldo." });
                });
        } else {
            playSyntheticBeep();
            setIsAudioUnlocked(true);
        }
    }, [playSyntheticBeep, toast]);

    useEffect(() => {
        if (typeof window !== 'undefined' && !audioRef.current) {
            audioRef.current = new Audio('/ringtone.mp3');
            audioRef.current.loop = true;
        }
    }, []);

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
                        try {
                            const currentToken = await getToken(messaging, { 
                                vapidKey: VAPID_KEY,
                                serviceWorkerRegistration: registration 
                            });

                            if (currentToken) {
                                if (driverData?.fcmToken !== currentToken) {
                                    updateDocumentNonBlocking(driverDocRef, { fcmToken: currentToken });
                                }
                                console.log("Notificaciones Push Activas. Token registrado.");
                            }
                        } catch (tokenError: any) {
                            console.error('Error al obtener token FCM:', tokenError.message);
                        }
                    }
                } catch (err) {
                    console.error('Error SW:', err);
                }
            };
            setupNotifications();
        }
    }, [user, firebaseApp, driverDocRef, driverData]);

    useEffect(() => {
        if (typeof window !== 'undefined' && audioRef.current && firebaseApp) {
          const messaging = getMessaging(firebaseApp);
          const unsubscribe = onMessage(messaging, (payload) => {
            if (audioRef.current && audioRef.current.paused) {
                audioRef.current.play().catch(() => playSyntheticBeep());
            }
            toast({
                title: payload.notification?.title || "Nuevo Servicio",
                description: payload.notification?.body || "Revisa las solicitudes disponibles.",
            });
          });
          return () => unsubscribe();
        }
    }, [firebaseApp, toast, playSyntheticBeep]);

    useEffect(() => {
        if (driverData) {
            setIsTurnoActive(driverData.available || false);
            setSelectedZone(driverData.zone);
        }
    }, [driverData]);
    
    const handleAcceptService = useCallback((service: any) => {
        if (!user || !firestore || !driverData || !driverDocRef) return;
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
        toast({ title: '¡Servicio Aceptado!', description: `Dirígete a ${service.pickupLocation}.` });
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
                    if (service.status === 'pending') handleAcceptService(service);
                }
                router.replace('/dashboard', { scroll: false });
            };
            acceptFromNotification();
        }
    }, [searchParams, user, firestore, driverData, router, handleAcceptService]);

    useEffect(() => {
        if (!firestore || !user?.uid || !driverDocRef) return;
        const q = query(
            collection(firestore, 'taxi_requests'),
            where('driverId', '==', user.uid),
            where('status', 'in', ['accepted', 'arrived', 'started', 'cancelled'])
        );
        const unsubscribe = onSnapshot(q, (snapshot) => {
            let activeUiService = null;
            const currentServices = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
            currentServices.forEach(service => {
                if (['accepted', 'arrived', 'started'].includes(service.status)) {
                    activeUiService = service;
                }
                if (service.status === 'cancelled' && !hiddenCancelledServices.includes(service.id)) {
                    setCancelledByUserService(service);
                    setTimeout(() => { setCancelledByUserService(null); setHiddenCancelledServices(prev => [...prev, service.id]); }, 10000);
                }
            });
            setActiveService(activeUiService);
        });
        return () => unsubscribe();
    }, [firestore, user, hiddenCancelledServices, driverDocRef]);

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
            services.sort((a, b) => (a.requestTime?.toDate()?.getTime() || 0) - (b.requestTime?.toDate()?.getTime() || 0));
            setAllPendingServicesInZone(services);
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
            setQueuePosition(0); setTotalInQueue(0);
            return;
        }
        const q = query(collection(firestore, 'taxi_drivers'), where('available', '==', true), where('zone', '==', selectedZone));
        const unsubscribe = onSnapshot(q, (snapshot) => {
             const driversInZone = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
            const sortedDrivers = driversInZone.filter(driver => driver.onlineSince?.toDate).sort((a, b) => (a.onlineSince?.toDate()?.getTime() ?? Infinity) - (b.onlineSince?.toDate()?.getTime() ?? Infinity));
            const myIndex = sortedDrivers.findIndex(d => d.id === user.uid);
            setQueuePosition(myIndex !== -1 ? myIndex + 1 : 0);
            setTotalInQueue(sortedDrivers.length);
        });
        return () => unsubscribe();
    }, [isTurnoActive, selectedZone, firestore, user]);

    const handleTurnoChange = async (checked: boolean) => {
        if (!user || !driverData || !firestore || !driverDocRef) return;
        if (checked) {
            if (!selectedZone) { toast({ variant: "destructive", title: "Zona no seleccionada", description: "Elige una zona."}); return; }
            if (!driverData.active) { toast({ variant: "destructive", title: "Cuenta Inactiva", description: "Contacta al administrador."}); return; }
            if (balance <= 0) { setShowInsufficientBalanceDialog(true); return; }
            updateDocumentNonBlocking(driverDocRef, { available: true, zone: selectedZone, onlineSince: serverTimestamp() });
            setIsTurnoActive(true);
        } else {
            updateDocumentNonBlocking(driverDocRef, { available: false, onlineSince: null });
            setIsTurnoActive(false);
        }
    };

    const updateStatus = (serviceId: string, status: 'arrived' | 'started' | 'completed' | 'cancelled') => {
        if (!firestore || !user || !driverData || !driverDocRef || !activeService) return;
        const requestDocRef = doc(firestore, 'taxi_requests', serviceId);
        const dataToUpdate: any = { status };
        if (status === 'arrived') dataToUpdate.arrivedAt = serverTimestamp();
        if (status === 'cancelled') dataToUpdate.cancelledBy = 'driver';
        updateDocumentNonBlocking(requestDocRef, dataToUpdate);
        if (status === 'completed' || status === 'cancelled') {
            updateDocumentNonBlocking(driverDocRef, { available: true, onlineSince: serverTimestamp(), originalOnlineSince: null });
        }
    };

    if (isLoadingDriver) return <div className="flex h-full items-center justify-center"><Loader2 className="h-8 w-8 animate-spin" /></div>;
  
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
                        className={cn(isTurnoActive && "text-primary font-bold hover:text-primary/90")}
                    >
                        {isTurnoActive ? 'EN LÍNEA' : 'INACTIVO'}
                    </Button>
                </div>

                {!isAudioUnlocked && (
                    <div 
                        className="w-full p-4 bg-amber-50 hover:bg-amber-100 border-2 border-amber-200 text-amber-800 flex items-center gap-4 shadow-md rounded-lg cursor-pointer transition-colors"
                        onClick={handleUnlockAudio}
                    >
                        <BellRing className="h-8 w-8 shrink-0 text-amber-600 animate-bounce" />
                        <div className="flex-1">
                            <p className="font-bold text-base">⚠️ Sonido desactivado</p>
                            <p className="text-sm">Toca AQUÍ ahora para activar las alertas sonoras de nuevos servicios.</p>
                        </div>
                    </div>
                )}

                {cancelledByUserService && (
                    <Card className="bg-destructive/10 border-destructive shadow-sm flex flex-col"><CardContent className="p-4 text-center"><p className="text-lg font-semibold text-destructive">Cancelado por Usuario</p></CardContent></Card>
                )}
                <Card className="w-full">
                    <CardHeader><CardTitle className="text-xl font-headline">Control de Turno</CardTitle></CardHeader>
                    <CardContent className="grid gap-6">
                        <div className="flex items-center justify-between rounded-lg border-4 border-primary p-4">
                            <div className="flex items-center space-x-3">
                                <span className={`relative inline-flex rounded-full h-3 w-3 ${isTurnoActive ? 'bg-primary' : 'bg-muted-foreground'}`}>
                                    {isTurnoActive && <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-primary opacity-75"></span>}
                                </span>
                                {isTurnoActive ? <div><p className="text-xs text-muted-foreground">ZONA ACTUAL</p><p className="text-lg font-bold">{selectedZone}</p></div> : <p className="font-medium">Fuera de línea</p>}
                            </div>
                            {isTurnoActive && queuePosition > 0 && <div className="flex h-12 w-12 items-center justify-center rounded-full border-2 border-foreground bg-primary text-primary-foreground"><p className="text-2xl font-bold">{queuePosition}</p></div>}
                        </div>
                        <div className="grid gap-2">
                            <Label htmlFor="zone-select" className="flex items-center gap-2 text-base"><MapPin className="text-muted-foreground" /><span>Zona de Trabajo</span></Label>
                            <Select value={selectedZone} onValueChange={(val) => setSelectedZone(val)} disabled={isLoadingZones}>
                                <SelectTrigger id="zone-select" className="border-primary border-2"><SelectValue placeholder="Selecciona una zona..." /></SelectTrigger>
                                <SelectContent>{zones?.map((zone: any) => <SelectItem key={zone.id} value={zone.name}>{zone.name}</SelectItem>)}</SelectContent>
                            </Select>
                        </div>
                    </CardContent>
                </Card>
            </div>

            {(activeService || pendingService) && (
              <NewServiceOverlay
                service={activeService || pendingService}
                driverData={driverData}
                onAccept={handleAcceptService}
                onReject={(id) => setRejectedServiceIds(p => [...p, id])}
                onUpdateStatus={updateStatus}
                audioRef={audioRef}
              />
            )}

            <AlertDialog open={showInsufficientBalanceDialog} onOpenChange={setShowInsufficientBalanceDialog}>
                <AlertDialogContent>
                    <AlertDialogHeader><AlertDialogTitle>Saldo Insuficiente</AlertDialogTitle><AlertDialogDescription>Debes recargar tu billetera.</AlertDialogDescription></AlertDialogHeader>
                    <AlertDialogFooter><AlertDialogCancel>Cerrar</AlertDialogCancel><Button asChild><Link href="/dashboard/wallet">Ir a Billetera</Link></Button></AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </div>
    );
}
