
"use client";

import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { MapPin, Loader2, Signal, Menu, ChevronRight, BellRing, AlertCircle, XCircle } from 'lucide-react';
import { useToast } from "@/hooks/use-toast";
import { useFirebase, useUser, useFirestore, useDoc, useMemoFirebase, updateDocumentNonBlocking, useCollection } from '@/firebase';
import { doc, collection, query, where, onSnapshot, serverTimestamp } from 'firebase/firestore';

import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { AlertDialog, AlertDialogContent, AlertDialogHeader, AlertDialogTitle, AlertDialogDescription, AlertDialogFooter, AlertDialogCancel } from "@/components/ui/alert-dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { cn } from '@/lib/utils';
import { NewServiceOverlay } from '@/components/driver/new-service-overlay';

function RadarIcon() {
    return (
        <div className="relative flex h-16 w-16 items-center justify-center">
            <div className="absolute h-full w-full rounded-full border-2 border-primary/20" />
            <div className="absolute h-2/3 w-2/3 rounded-full border-2 border-primary/40" />
            <div className="absolute h-1/3 w-1/3 rounded-full border-2 border-primary/60" />
            <div className="absolute h-full w-full rounded-full border-2 border-primary animate-ping opacity-30" />
            <div className="h-3 w-3 rounded-full bg-primary" />
        </div>
    );
}

const safeToDate = (ts: any): Date | null => {
    if (!ts) return null;
    let date: Date;
    try {
        if (typeof ts.toDate === 'function') {
            date = ts.toDate();
        } else if (ts instanceof Date) {
            date = ts;
        } else if (ts && typeof ts.seconds === 'number') {
            date = new Date(ts.seconds * 1000 + (ts.nanoseconds ? ts.nanoseconds / 1000000 : 0));
        } else {
            date = new Date(ts);
        }
        return isNaN(date.getTime()) ? null : date;
    } catch (e) {
        return null;
    }
};

export default function DashboardPage() {
    const { user } = useUser();
    const firestore = useFirestore();
    const auth = useFirebase().auth;
    const { toast } = useToast();

    const driverDocRef = useMemoFirebase(() => (user && firestore) ? doc(firestore, 'taxi_drivers', user.uid) : null, [firestore, user]);
    const { data: driverData, isLoading: isLoadingDriver } = useDoc(driverDocRef);
    
    const driverDataRef = useRef(driverData);
    useEffect(() => {
        driverDataRef.current = driverData;
    }, [driverData]);

    const zonesQuery = useMemoFirebase(() =>
        (firestore && user) ? collection(firestore, 'zones') : null
    , [firestore, user]);
    const { data: zones, isLoading: isLoadingZones } = useCollection(zonesQuery);

    const [isTurnoActive, setIsTurnoActive] = useState(false);
    const [selectedZone, setSelectedZone] = useState<string | undefined>(undefined);
    const [queuePosition, setQueuePosition] = useState(0);
    
    const [showInsufficientBalanceDialog, setShowInsufficientBalanceDialog] = useState(false);
    const [isSelectingZone, setIsSelectingZone] = useState(false);

    const [activeService, setActiveService] = useState<any | null>(null);
    const [allPendingServicesInZone, setAllPendingServicesInZone] = useState<any[]>([]);
    const [pendingService, setPendingService] = useState<any | null>(null);
    const [rejectedServiceIds, setRejectedServiceIds] = useState<string[]>([]);
    
    const [notifiedId, setNotifiedId] = useState<string | null>(null);
    const notifiedIdsRef = useRef<Set<string>>(new Set());
    
    const [cancelledByUserService, setCancelledByUserService] = useState<any | null>(null);
    const [hiddenCancelledServices, setHiddenCancelledServices] = useState<string[]>([]);

    const audioRef = useRef<HTMLAudioElement | null>(null);
    const [isAudioUnlocked, setIsAudioUnlocked] = useState(false);

    const transactionsQuery = useMemoFirebase(() => 
        (firestore && user) ? query(collection(firestore, 'taxi_drivers', user.uid, 'transactions')) : null
    , [firestore, user]);
    const { data: transactions } = useCollection(transactionsQuery);

    const balance = useMemo(() => 
        transactions?.reduce((acc, t) => acc + (t?.amount || 0), 0) ?? 0
    , [transactions]);

    const handleUnlockAudio = useCallback(() => {
        if (audioRef.current) {
            audioRef.current.muted = true;
            audioRef.current.volume = 1.0;
            audioRef.current.play()
                .then(() => {
                    audioRef.current?.pause();
                    if (audioRef.current) {
                        audioRef.current.currentTime = 0;
                        audioRef.current.muted = false;
                    }
                    setIsAudioUnlocked(true);
                    toast({ title: "Audio activado", description: "Las alertas sonarán al volumen máximo." });
                })
                .catch(() => setIsAudioUnlocked(true));
        } else {
            setIsAudioUnlocked(true);
        }
    }, [toast]);

    useEffect(() => {
        if (typeof window !== 'undefined' && !audioRef.current) {
            audioRef.current = new Audio('/ringtone.mp3');
            audioRef.current.loop = true;
            audioRef.current.volume = 1.0;
        }
    }, []);

    useEffect(() => {
        if (driverData) {
            setIsTurnoActive(driverData.available || false);
            setSelectedZone(driverData.zone);
            if (!driverData.available && !activeService) {
                setNotifiedId(null);
            }
        }
    }, [driverData, activeService]);

    const handleAcceptService = useCallback((service: any) => {
        if (!user || !firestore || !driverData || !driverDocRef) return;
        setNotifiedId(null);
        const requestDocRef = doc(firestore, 'taxi_requests', service.id);
        updateDocumentNonBlocking(requestDocRef, {
          status: 'accepted',
          driverId: user.uid,
          driverName: driverData.name || 'Conductor',
          driverVehiclePlate: driverData.licensePlate || '---'
        });
        updateDocumentNonBlocking(driverDocRef, {
            available: false,
            originalOnlineSince: driverData.onlineSince,
            onlineSince: null,
        });
        toast({ title: '¡Servicio Aceptado!', description: `Dirígete a ${service.pickupLocation}.` });
    }, [user, firestore, driverData, toast, driverDocRef]);

    const handleRejectService = useCallback((serviceId: string) => {
        if (!driverDocRef) return;
        
        // LIMPIEZA INMEDIATA DE INTERFAZ: Forzar el cierre del overlay
        setPendingService(null);
        setNotifiedId(null);
        
        // Penalización: Ir al final de la cola (actualizando onlineSince)
        updateDocumentNonBlocking(driverDocRef, {
            onlineSince: serverTimestamp(),
        });
        
        // Registrar como rechazado para que no vuelva a aparecer inmediatamente
        setRejectedServiceIds(prev => [...prev, serviceId]);
        
        toast({ title: "Turno pasado", description: "Has sido movido al final de la cola." });
    }, [driverDocRef, toast]);

    useEffect(() => {
        if (!firestore || !user?.uid) return;
        const q = query(
            collection(firestore, 'taxi_requests'),
            where('driverId', '==', user.uid)
        );
        const unsubscribe = onSnapshot(q, (snapshot) => {
            let activeUiService = null;
            const currentServices = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data({ serverTimestamps: 'estimate' }) }));
            
            snapshot.docChanges().forEach(change => {
                const svc = { id: change.doc.id, ...change.doc.data() };
                if (change.type === 'modified' && svc.status === 'cancelled' && !hiddenCancelledServices.includes(svc.id)) {
                    if (svc.cancelledBy === 'business' || svc.cancelledBy === 'admin') {
                        setCancelledByUserService(svc);
                        if (driverDocRef) {
                            const latestData = driverDataRef.current;
                            updateDocumentNonBlocking(driverDocRef, {
                                available: true,
                                onlineSince: latestData?.originalOnlineSince || serverTimestamp(),
                                originalOnlineSince: null
                            });
                        }
                        setTimeout(() => { 
                            setCancelledByUserService(null); 
                            setHiddenCancelledServices(prev => [...prev, svc.id]); 
                        }, 10000);
                    }
                }
            });

            currentServices.forEach(service => {
                if (['accepted', 'arrived', 'started'].includes(service.status)) {
                    activeUiService = service;
                }
            });
            setActiveService(activeUiService);
        });
        return () => unsubscribe();
    }, [firestore, user, hiddenCancelledServices, driverDocRef]);

    useEffect(() => {
        if (!isTurnoActive || !!activeService || !selectedZone || !firestore || !user) {
            setAllPendingServicesInZone([]);
            setNotifiedId(null);
            return;
        }
        
        let isFirstSnapshot = true;

        const q = query(
            collection(firestore, 'taxi_requests'),
            where('status', '==', 'pending'),
            where('zone', '==', selectedZone)
        );

        const unsubscribe = onSnapshot(q, (snapshot) => {
            const services = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data({ serverTimestamps: 'estimate' }) }));
            
            snapshot.docChanges().forEach((change) => {
                const svcId = change.doc.id;
                if (change.type === 'added' && !isFirstSnapshot) {
                    if (!notifiedIdsRef.current.has(svcId)) {
                        setNotifiedId(svcId);
                        notifiedIdsRef.current.add(svcId);
                    }
                }
            });

            isFirstSnapshot = false;

            // ORDEN FIFO: El pasajero que lleva más tiempo esperando es el primero en la lista
            services.sort((a, b) => {
                const dateA = safeToDate(a.createdAt || a.requestTime) || (a.clientCreatedAt ? new Date(a.clientCreatedAt) : new Date(0));
                const dateB = safeToDate(b.createdAt || b.requestTime) || (b.clientCreatedAt ? new Date(b.clientCreatedAt) : new Date(0));
                if (dateA.getTime() !== dateB.getTime()) return dateA.getTime() - dateB.getTime();
                return a.id.localeCompare(b.id);
            });
            
            setAllPendingServicesInZone(services);
        });

        return () => unsubscribe();
    }, [firestore, isTurnoActive, selectedZone, activeService, user]);

    useEffect(() => {
        if (allPendingServicesInZone.length > 0 && queuePosition === 1) {
            const topService = allPendingServicesInZone[0];
            if (!rejectedServiceIds.includes(topService.id)) {
                setPendingService(topService);
            } else {
                const nextAvailable = allPendingServicesInZone.find(s => !rejectedServiceIds.includes(s.id));
                setPendingService(nextAvailable || null);
            }
        } else {
            setPendingService(null);
        }
    }, [allPendingServicesInZone, rejectedServiceIds, queuePosition]);

    useEffect(() => {
        if (!isTurnoActive || !selectedZone || !firestore || !user) {
            setQueuePosition(0);
            return;
        }
        const q = query(collection(firestore, 'taxi_drivers'), where('available', '==', true), where('zone', '==', selectedZone));
        const unsubscribe = onSnapshot(q, (snapshot) => {
            const driversInZone = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data({ serverTimestamps: 'estimate' }) }));
            const sortedDrivers = driversInZone
                .filter(d => d.onlineSince)
                .sort((a, b) => {
                    const timeA = safeToDate(a.onlineSince)?.getTime() || 0;
                    const timeB = safeToDate(b.onlineSince)?.getTime() || 0;
                    if (timeA !== timeB) return timeA - timeB;
                    return a.id.localeCompare(b.id);
                });
            
            const myIndex = sortedDrivers.findIndex(d => d.id === user.uid);
            setQueuePosition(myIndex !== -1 ? myIndex + 1 : 0);
        });
        return () => unsubscribe();
    }, [isTurnoActive, selectedZone, firestore, user]);

    const handleTurnoChange = async () => {
        if (!user || !driverData || !firestore || !driverDocRef) return;
        const newStatus = !isTurnoActive;
        if (newStatus) {
            if (!selectedZone) { toast({ variant: "destructive", title: "Zona no seleccionada", description: "Elige una zona."}); return; }
            if (!driverData.active) { toast({ variant: "destructive", title: "Cuenta Inactiva", description: "Contacta al administrador."}); return; }
            if (balance <= 0) { setShowInsufficientBalanceDialog(true); return; }
            updateDocumentNonBlocking(driverDocRef, { available: true, zone: selectedZone, onlineSince: serverTimestamp() });
            setIsTurnoActive(true);
        } else {
            updateDocumentNonBlocking(driverDocRef, { available: false, onlineSince: null });
            setIsTurnoActive(false);
            setNotifiedId(null);
        }
    };

    const updateStatus = (serviceId: string, status: 'arrived' | 'started' | 'completed' | 'cancelled') => {
        if (!firestore || !user || !driverData || !driverDocRef || !activeService) return;
        const requestDocRef = doc(firestore, 'taxi_requests', serviceId);
        const dataToUpdate: any = { status };
        if (status === 'arrived') dataToUpdate.arrivedAt = serverTimestamp();
        if (status === 'cancelled') dataToUpdate.cancelledBy = 'driver';
        updateDocumentNonBlocking(requestDocRef, status === 'completed' ? { ...dataToUpdate, completionTime: serverTimestamp() } : dataToUpdate);
        if (status === 'completed' || status === 'cancelled') {
            updateDocumentNonBlocking(driverDocRef, { available: true, onlineSince: serverTimestamp(), originalOnlineSince: null });
        }
    };

    if (isLoadingDriver) return <div className="flex h-screen items-center justify-center bg-black"><Loader2 className="h-10 w-10 animate-spin text-primary" /></div>;

    return (
        <div className="flex flex-col h-screen bg-black overflow-hidden font-sans">
            <header className="bg-black h-20 px-6 flex items-center justify-between border-b border-white/10">
                <div className="flex-1">
                    <h1 className="text-2xl font-black text-primary tracking-tighter uppercase">
                        {driverData?.licensePlate || '---'}
                    </h1>
                </div>
                
                <div className="flex-1 flex justify-center">
                    <Button 
                        onClick={handleTurnoChange}
                        className={cn(
                            "h-10 px-6 rounded-xl font-black text-sm transition-all flex items-center gap-2",
                            isTurnoActive ? "bg-primary text-black hover:bg-primary/90" : "bg-zinc-800 text-white hover:bg-zinc-700"
                        )}
                    >
                        <Signal className={cn("h-4 w-4", isTurnoActive ? "text-white fill-white" : "text-zinc-500")} />
                        {isTurnoActive ? 'EN LÍNEA' : 'OCUPADO'}
                    </Button>
                </div>

                <div className="flex-1 flex justify-end">
                    <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon" className="text-primary hover:bg-white/5">
                                <Menu className="h-8 w-8" />
                            </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-56 bg-zinc-900 border-zinc-800 text-white">
                            <DropdownMenuItem asChild><Link href="/dashboard/history" className="w-full">Historial</Link></DropdownMenuItem>
                            <DropdownMenuItem asChild><Link href="/dashboard/wallet" className="w-full">Billetera</Link></DropdownMenuItem>
                            <DropdownMenuItem asChild><Link href="/dashboard/profile" className="w-full">Perfil</Link></DropdownMenuItem>
                            <DropdownMenuItem asChild><Link href="/dashboard/messages" className="w-full">Mensajes</Link></DropdownMenuItem>
                            <DropdownMenuSeparator className="bg-zinc-800" />
                            <DropdownMenuItem onClick={() => auth?.signOut()} className="text-destructive">Salir</DropdownMenuItem>
                        </DropdownMenuContent>
                    </DropdownMenu>
                </div>
            </header>

            <main className="flex-1 bg-driver-pattern relative flex flex-col items-center justify-center p-6 space-y-8">
                {cancelledByUserService ? (
                    <div className="w-full max-w-xs p-8 bg-destructive border-[6px] border-black rounded-[2.5rem] text-center shadow-2xl animate-in zoom-in-95 duration-300">
                        <XCircle className="h-20 w-20 text-white mx-auto mb-4 animate-pulse" />
                        <p className="text-2xl font-black text-white uppercase leading-tight mb-2">
                            CANCELADO POR USUARIO
                        </p>
                        <p className="text-sm font-bold text-white/90 uppercase">
                            {cancelledByUserService.pickupLocation}
                        </p>
                    </div>
                ) : (
                    <>
                        <div className="w-full max-w-xs space-y-2 text-center">
                            <p className="text-[10px] font-black text-black/60 uppercase tracking-widest">ZONA Y TURNO ACTUAL</p>
                            <div className="bg-primary/20 border border-black/10 rounded-2xl p-6 backdrop-blur-sm shadow-xl">
                                <p className="text-2xl font-bold text-black">
                                    {selectedZone || 'Sin Zona'} - Turno {queuePosition || '--'}
                                </p>
                            </div>
                        </div>

                        <Separator className="w-full max-w-xs bg-black/10" />

                        <button 
                            onClick={() => setIsSelectingZone(true)}
                            className="flex items-center gap-2 group"
                        >
                            <span className="text-black font-bold border-b-2 border-primary group-hover:bg-primary/10 transition-colors">
                                CAMBIAR ZONA
                            </span>
                            <ChevronRight className="h-5 w-5 text-black" />
                        </button>
                    </>
                )}

                {!isAudioUnlocked && !cancelledByUserService && (
                    <div 
                        className="w-full max-w-xs p-4 bg-amber-100/80 border-2 border-amber-200 text-amber-900 flex items-center gap-4 rounded-2xl cursor-pointer"
                        onClick={handleUnlockAudio}
                    >
                        <BellRing className="h-6 w-6 shrink-0 animate-bounce" />
                        <p className="text-xs font-bold leading-tight">Audio desactivado. Toca aquí para activar alertas.</p>
                    </div>
                )}
            </main>

            <footer className="h-32 bg-gradient-to-b from-zinc-900 to-black border-t border-primary/30 flex items-center justify-center">
                <div className="flex items-center gap-4">
                    <RadarIcon />
                    <p className="text-white font-bold tracking-tight text-lg italic">
                        {isTurnoActive ? 'BUSCANDO SERVICIO...' : 'CONÉCTATE PARA TRABAJAR'}
                    </p>
                </div>
            </footer>

            <AlertDialog open={isSelectingZone} onOpenChange={setIsSelectingZone}>
                <AlertDialogContent className="bg-zinc-950 border-zinc-800 text-white max-w-[90vw] rounded-[2rem] p-6 shadow-2xl">
                    <AlertDialogHeader>
                        <AlertDialogTitle className="text-2xl font-black text-primary uppercase tracking-tighter">Selecciona tu Zona</AlertDialogTitle>
                        <AlertDialogDescription className="text-zinc-400 font-medium">
                            Elige la zona donde vas a operar tu turno.
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <div className="grid gap-3 py-6 max-h-[50vh] overflow-y-auto pr-2">
                        {isLoadingZones ? <Loader2 className="h-8 w-8 animate-spin mx-auto text-primary" /> : (
                            zones?.map((zone: any) => (
                                <Button 
                                    key={zone.id} 
                                    variant="ghost" 
                                    className={cn(
                                        "justify-start h-16 rounded-2xl text-xl font-black border-2 transition-all",
                                        selectedZone === zone.name 
                                            ? "border-primary text-primary bg-primary/10 shadow-[0_0_15px_rgba(255,215,0,0.2)]" 
                                            : "border-zinc-800 text-zinc-100 bg-zinc-900/40 hover:bg-zinc-800 hover:border-zinc-700"
                                    )}
                                    onClick={() => {
                                        setSelectedZone(zone.name);
                                        if (isTurnoActive && driverDocRef) {
                                            updateDocumentNonBlocking(driverDocRef, { zone: zone.name, onlineSince: serverTimestamp() });
                                        }
                                        setIsSelectingZone(false);
                                    }}
                                >
                                    <MapPin className={cn("mr-3 h-6 w-6", selectedZone === zone.name ? "text-primary" : "text-zinc-500")} />
                                    {zone.name}
                                </Button>
                            ))
                        )}
                    </div>
                    <AlertDialogFooter>
                        <AlertDialogCancel className="bg-zinc-800 border-zinc-700 text-white rounded-xl h-12 font-bold hover:bg-zinc-700 transition-colors">Cancelar</AlertDialogCancel>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>

            {(activeService || pendingService || (cancelledByUserService && !activeService)) && (
              <NewServiceOverlay
                service={cancelledByUserService || activeService || pendingService}
                driverData={driverData}
                notifiedId={notifiedId}
                onAccept={handleAcceptService}
                onReject={handleRejectService}
                onUpdateStatus={updateStatus}
                audioRef={audioRef}
              />
            )}

            <AlertDialog open={showInsufficientBalanceDialog} onOpenChange={setShowInsufficientBalanceDialog}>
                <AlertDialogContent className="bg-zinc-900 border-zinc-800 text-white rounded-3xl">
                    <AlertDialogHeader>
                        <AlertDialogTitle>Saldo Insuficiente</AlertDialogTitle>
                        <AlertDialogDescription className="text-zinc-400">
                            Debes recargar tu billetera para poder entrar en turno.
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter className="flex flex-col gap-2">
                        <AlertDialogCancel className="bg-zinc-800 border-zinc-700 text-white rounded-xl w-full">Cerrar</AlertDialogCancel>
                        <Button asChild className="w-full rounded-xl font-bold">
                            <Link href="/dashboard/wallet">Ir a Billetera</Link>
                        </Button>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </div>
    );
}
