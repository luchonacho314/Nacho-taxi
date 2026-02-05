
"use client";

import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { MapPin, Loader2, Signal, Menu, ChevronRight, BellRing, AlertCircle, XCircle, LogOut, History, CreditCard, User, MessageSquare } from 'lucide-react';
import { useToast } from "@/hooks/use-toast";
import { useFirebase, useUser, useFirestore, useDoc, useMemoFirebase, updateDocumentNonBlocking, useCollection } from '@/firebase';
import { doc, collection, query, where, onSnapshot, serverTimestamp } from 'firebase/firestore';

import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { AlertDialog, AlertDialogContent, AlertDialogHeader, AlertDialogTitle, AlertDialogDescription, AlertDialogFooter, AlertDialogCancel } from "@/components/ui/alert-dialog";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet';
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

const menuItems = [
  { href: '/dashboard', label: 'Turno', icon: Signal },
  { href: '/dashboard/history', label: 'Historial', icon: History },
  { href: '/dashboard/messages', label: 'Mensajes', icon: MessageSquare },
  { href: '/dashboard/wallet', label: 'Billetera', icon: CreditCard },
  { href: '/dashboard/profile', label: 'Perfil', icon: User },
];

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
    const [isMenuOpen, setIsMenuOpen] = useState(false);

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
        setPendingService(null);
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
        setPendingService(null);
        setNotifiedId(null);
        setRejectedServiceIds(prev => [...prev, serviceId]);
        updateDocumentNonBlocking(driverDocRef, {
            onlineSince: serverTimestamp(),
        });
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
            setPendingService(null);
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
            const availableService = allPendingServicesInZone.find(s => !rejectedServiceIds.includes(s.id));
            setPendingService(availableService || null);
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
            setRejectedServiceIds([]); 
        } else {
            updateDocumentNonBlocking(driverDocRef, { available: false, onlineSince: null });
            setIsTurnoActive(false);
            setNotifiedId(null);
            setRejectedServiceIds([]);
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

    const NavContent = () => (
        <div className="flex flex-col h-full bg-zinc-950 py-6">
            <div className="space-y-2 px-4">
                {menuItems.map((item) => (
                    <Link
                        key={item.href}
                        href={item.href}
                        onClick={() => setIsMenuOpen(false)}
                        className={cn(
                            "flex items-center gap-4 rounded-2xl px-4 py-4 text-lg font-black uppercase transition-all",
                            pathname === item.href ? "bg-primary text-black" : "bg-zinc-900 text-white"
                        )}
                    >
                        <item.icon className="h-6 w-6" />
                        {item.label}
                    </Link>
                ))}
            </div>
            <div className="mt-auto p-4 border-t border-white/10">
                <Button 
                    onClick={() => auth?.signOut()} 
                    variant="destructive" 
                    className="w-full justify-start gap-4 font-black uppercase h-16 rounded-2xl text-lg"
                >
                    <LogOut className="h-6 w-6" />
                    SALIR APP
                </Button>
            </div>
        </div>
    );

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
                    <Sheet open={isMenuOpen} onOpenChange={setIsMenuOpen}>
                        <SheetTrigger asChild>
                            <Button variant="ghost" size="icon" className="text-primary hover:bg-white/5 h-12 w-12">
                                <Menu className="h-10 w-10" />
                            </Button>
                        </SheetTrigger>
                        <SheetContent side="right" className="w-full sm:w-[350px] p-0 border-l-4 border-primary bg-zinc-950">
                            <SheetHeader className="p-8 border-b border-white/10 bg-zinc-900">
                                <SheetTitle className="text-primary font-black text-3xl tracking-tighter uppercase">COMANDOS</SheetTitle>
                            </SheetHeader>
                            <NavContent />
                        </SheetContent>
                    </Sheet>
                </div>
            </header>

            <main className="flex-1 bg-black relative flex flex-col items-center justify-center p-6 space-y-8">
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
                            <p className="text-[10px] font-black text-white/60 uppercase tracking-widest">ZONA Y TURNO ACTUAL</p>
                            <div className="bg-primary/20 border border-white/10 rounded-2xl p-6 backdrop-blur-sm shadow-xl">
                                <p className="text-2xl font-bold text-white">
                                    {selectedZone || 'Sin Zona'} - Turno {queuePosition || '--'}
                                </p>
                            </div>
                        </div>

                        <Separator className="w-full max-w-xs bg-white/10" />

                        <button 
                            onClick={() => setIsSelectingZone(true)}
                            className="flex items-center gap-2 group"
                        >
                            <span className="text-white font-bold border-b-2 border-primary group-hover:bg-primary/10 transition-colors">
                                CAMBIAR ZONA
                            </span>
                            <ChevronRight className="h-5 w-5 text-white" />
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
                <AlertDialogContent className="bg-black border-primary border-[4px] text-white max-w-[90vw] rounded-[2.5rem] p-6 shadow-[0_0_50px_rgba(0,0,0,1)]">
                    <AlertDialogHeader>
                        <AlertDialogTitle className="text-4xl font-black text-primary uppercase tracking-tighter text-center">ZONAS</AlertDialogTitle>
                        <AlertDialogDescription className="text-zinc-400 font-bold text-center text-lg">
                            Elige tu zona de operación:
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <div className="grid gap-4 py-6 max-h-[60vh] overflow-y-auto pr-2 custom-scrollbar">
                        {isLoadingZones ? <div className="py-10 flex justify-center"><Loader2 className="h-12 w-12 animate-spin text-primary" /></div> : (
                            zones?.map((zone: any) => (
                                <Button 
                                    key={zone.id} 
                                    variant="ghost" 
                                    className={cn(
                                        "justify-start h-24 rounded-[1.5rem] text-3xl font-black border-[3px] transition-all",
                                        selectedZone === zone.name 
                                            ? "border-primary text-black bg-primary shadow-[0_0_30px_rgba(255,215,0,0.4)]" 
                                            : "border-zinc-800 text-white bg-zinc-900 hover:bg-zinc-800 hover:border-zinc-600"
                                    )}
                                    onClick={() => {
                                        setSelectedZone(zone.name);
                                        if (isTurnoActive && driverDocRef) {
                                            updateDocumentNonBlocking(driverDocRef, { zone: zone.name, onlineSince: serverTimestamp() });
                                        }
                                        setIsSelectingZone(false);
                                    }}
                                >
                                    <MapPin className={cn("mr-4 h-10 w-10", selectedZone === zone.name ? "text-black" : "text-primary")} />
                                    {zone.name.toUpperCase()}
                                </Button>
                            ))
                        )}
                    </div>
                    <AlertDialogFooter>
                        <AlertDialogCancel className="bg-zinc-800 border-zinc-700 text-white rounded-2xl h-16 text-xl font-black hover:bg-zinc-700 transition-colors uppercase">VOLVER</AlertDialogCancel>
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
