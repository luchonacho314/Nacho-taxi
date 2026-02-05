
"use client";

import { useState, useEffect, useMemo, useRef } from 'react';
import { useFirestore, addDocumentNonBlocking, useCollection, useMemoFirebase, updateDocumentNonBlocking } from '@/firebase';
import { collection, serverTimestamp, getDocs, query, doc, getDoc, onSnapshot, limit } from 'firebase/firestore';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { Loader2, Send, XCircle, MessageSquare, ArrowLeft } from 'lucide-react';
import { format } from 'date-fns';
import { es } from 'date-fns/locale';

import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Input } from '@/components/ui/input';
import { useToast } from '@/hooks/use-toast';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from '@/components/ui/scroll-area';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { DataTablePagination } from '@/components/ui/data-table-pagination';
import { ChatWindow } from '@/components/chat/chat-window';
import { cn } from '@/lib/utils';


const formSchema = z.object({
  businessId: z.string({ required_error: "Debes seleccionar una portería." }),
  pickupLocation: z.string().min(5, { message: "El origen debe tener al menos 5 caracteres."}),
  paymentMethod: z.string({ required_error: "Debes seleccionar un método de pago." }),
});

const getStatusVariant = (status: string) => {
  switch (status) {
    case 'completed': return 'success';
    case 'pending': return 'default';
    case 'accepted': return 'info';
    case 'arrived': return 'outline';
    case 'started': return 'ongoing';
    case 'cancelled': return 'destructive';
    default: return 'outline';
  }
};

const getStatusText = (status: string) => {
  switch (status) {
    case 'completed': return 'Finalizado';
    case 'pending': return 'Buscando';
    case 'accepted': return 'Aceptado';
    case 'arrived': return 'Ha llegado';
    case 'started': return 'En curso';
    case 'cancelled': return 'Cancelado';
    default: return status;
  }
};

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

function RecentActivity({ onOpenChat }: { onOpenChat: (service: any) => void }) {
    const firestore = useFirestore();
    const { toast } = useToast();
    const [requests, setRequests] = useState<any[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [requestToCancel, setRequestToCancel] = useState<any | null>(null);
    const [isClient, setIsClient] = useState(false);

    const [pageIndex, setPageIndex] = useState(0);
    const [pageSize, setPageSize] = useState(5);

    useEffect(() => {
        setIsClient(true);
        if (!firestore) return;
        
        const q = query(collection(firestore, 'taxi_requests'), limit(100));
        
        const unsubscribe = onSnapshot(q, (snapshot) => {
            const data = snapshot.docs.map(doc => ({ 
                id: doc.id, 
                ...doc.data({ serverTimestamps: 'estimate' }) 
            }));
            
            setRequests(data);
            setIsLoading(false);
        }, (err) => {
            console.error("Error en actividades recientes:", err);
            setIsLoading(false);
        });

        return () => unsubscribe();
    }, [firestore]);

    const sortedRequests = useMemo(() => {
        return [...requests].sort((a, b) => {
            const dateA = safeToDate(a.createdAt || a.requestTime) || (a.clientCreatedAt ? new Date(a.clientCreatedAt) : new Date(0));
            const dateB = safeToDate(b.createdAt || b.requestTime) || (b.clientCreatedAt ? new Date(b.clientCreatedAt) : new Date(0));
            return dateB.getTime() - dateA.getTime();
        });
    }, [requests]);

    useEffect(() => {
        if (requests.length > 0) {
            setPageIndex(0);
        }
    }, [requests.length]);

    const paginatedRequests = useMemo(() => {
        if (pageSize === -1) return sortedRequests;
        const start = pageIndex * pageSize;
        return sortedRequests.slice(start, start + pageSize);
    }, [sortedRequests, pageIndex, pageSize]);

    const pageCount = useMemo(() => {
        if (!requests || requests.length === 0) return 0;
        if (pageSize === -1) return 1;
        return Math.ceil(requests.length / pageSize);
    }, [requests, pageSize]);

    const handleConfirmCancel = () => {
        if (!firestore || !requestToCancel) return;
        const requestDocRef = doc(firestore, 'taxi_requests', requestToCancel.id);
        updateDocumentNonBlocking(requestDocRef, { status: 'cancelled', cancelledBy: 'admin' });
        toast({ title: "Servicio Cancelado", description: "La solicitud ha sido anulada." });
        setRequestToCancel(null);
    };

    if (isLoading) return <div className="flex items-center justify-center h-full"><Loader2 className="h-6 w-6 animate-spin" /></div>;

    return (
        <div className="h-full flex flex-col overflow-hidden">
            <ScrollArea className="flex-1">
                <Table>
                    <TableHeader className="bg-muted/50 sticky top-0 z-10">
                        <TableRow>
                            <TableHead className="font-bold text-[10px] uppercase">Portería / Origen</TableHead>
                            <TableHead className="font-bold text-[10px] uppercase">Conductor / Placa</TableHead>
                            <TableHead className="font-bold text-[10px] uppercase">Fecha</TableHead>
                            <TableHead className="font-bold text-[10px] uppercase text-center">Estado</TableHead>
                            <TableHead className="font-bold text-[10px] uppercase text-right">Acciones</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {paginatedRequests.map(req => {
                            const isUnread = req.lastMessage && req.lastMessage.senderType !== 'admin';
                            const rTime = safeToDate(req.requestTime || req.createdAt);
                            return (
                                <TableRow key={req.id}>
                                    <TableCell>
                                        <div className="font-bold text-[11px] uppercase truncate">{req.businessName}</div>
                                        <div className="text-[9px] text-muted-foreground truncate">{req.pickupLocation}</div>
                                    </TableCell>
                                    <TableCell>
                                        {req.driverName ? (
                                            <>
                                                <div className="font-bold text-[10px] uppercase truncate">{req.driverName}</div>
                                                <Badge variant="outline" className="text-[8px] h-3.5 mt-0.5 px-1">{req.driverVehiclePlate}</Badge>
                                            </>
                                        ) : <span className="text-[9px] italic text-muted-foreground uppercase">Sin asignar</span>}
                                    </TableCell>
                                    <TableCell className="text-[9px] font-medium uppercase whitespace-nowrap">
                                        {isClient && rTime ? format(rTime, 'dd/MM/yy - HH:mm', { locale: es }) : '...'}
                                    </TableCell>
                                    <TableCell className="text-center">
                                        <Badge variant={getStatusVariant(req.status)} className="text-[9px] uppercase font-black px-1.5 py-0 whitespace-nowrap">
                                            {getStatusText(req.status)}
                                        </Badge>
                                    </TableCell>
                                    <TableCell className="text-right">
                                        <div className="flex justify-end gap-0.5">
                                            {['accepted', 'arrived', 'started'].includes(req.status) && (
                                                <Button variant="ghost" size="icon" onClick={() => onOpenChat(req)} className={cn("h-7 w-7", isUnread && "text-primary animate-pulse")}>
                                                    <MessageSquare className="h-3.5 w-3.5" />
                                                </Button>
                                            )}
                                            {['pending', 'accepted', 'arrived', 'started'].includes(req.status) && (
                                                <Button variant="ghost" size="icon" onClick={() => setRequestToCancel(req)} className="h-7 w-7">
                                                    <XCircle className="h-3.5 w-3.5 text-destructive" />
                                                </Button>
                                            )}
                                        </div>
                                    </TableCell>
                                </TableRow>
                            );
                        })}
                        {paginatedRequests.length === 0 && (
                            <TableRow>
                                <TableCell colSpan={5} className="h-24 text-center text-muted-foreground text-xs italic">
                                    Sin actividad reciente.
                                </TableCell>
                            </TableRow>
                        )}
                    </TableBody>
                </Table>
            </ScrollArea>
            <div className="p-2 border-t mt-auto">
                <DataTablePagination 
                    pageIndex={pageIndex} 
                    pageCount={pageCount} 
                    pageSize={pageSize} 
                    setPageSize={setPageSize} 
                    setPageIndex={setPageIndex} 
                    previousPage={() => setPageIndex(p => p - 1)} 
                    nextPage={() => setPageIndex(p => p + 1)} 
                    canPreviousPage={pageIndex > 0} 
                    canNextPage={pageIndex < pageCount - 1} 
                    totalRows={requests.length} 
                />
            </div>
            <AlertDialog open={!!requestToCancel} onOpenChange={(open) => !open && setRequestToCancel(null)}>
                <AlertDialogContent>
                    <AlertDialogHeader><AlertDialogTitle>¿Confirmar cancelación?</AlertDialogTitle><AlertDialogDescription>Esta acción anulará el servicio inmediatamente.</AlertDialogDescription></AlertDialogHeader>
                    <AlertDialogFooter><AlertDialogCancel>Volver</AlertDialogCancel><AlertDialogAction onClick={handleConfirmCancel}>Sí, Cancelar</AlertDialogAction></AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </div>
    );
}

export default function NuevoServicioPage() {
    const firestore = useFirestore();
    const { toast } = useToast();
    const [isSending, setIsSending] = useState(false);
    const [businesses, setBusinesses] = useState<any[]>([]);
    const [isLoadingBusinesses, setIsLoadingBusinesses] = useState(true);
    const [searchTerm, setSearchTerm] = useState('');
    const [settings, setSettings] = useState({ platformCommission: 2000, gateFee: 900 });
    const [chattingServiceId, setChattingServiceId] = useState<string | null>(null);
    const [selectedService, setSelectedService] = useState<any | null>(null);

    const form = useForm<z.infer<typeof formSchema>>({
        resolver: zodResolver(formSchema),
        defaultValues: { pickupLocation: "", businessId: "", paymentMethod: "Efectivo" },
    });

    useEffect(() => {
        if (!firestore) return;
        async function fetchData() {
            try {
                const [settingsSnap, bSnapshot] = await Promise.all([
                    getDoc(doc(firestore, 'platform_settings', 'main')),
                    getDocs(query(collection(firestore, 'businesses'), limit(100)))
                ]);
                if (settingsSnap.exists()) {
                    const data = settingsSnap.data();
                    setSettings({ platformCommission: data.defaultPlatformCommission || 2000, gateFee: data.defaultGateFee || 900 });
                }
                setBusinesses(bSnapshot.docs.map(d => ({ id: d.id, ...d.data() })));
            } catch (error) {
                console.error("Error al cargar datos base:", error);
            } finally {
                setIsLoadingBusinesses(false);
            }
        }
        fetchData();
    }, [firestore]);

    const filteredBusinesses = useMemo(() => {
        if (!searchTerm) return businesses;
        return businesses.filter(b => b.name.toLowerCase().includes(searchTerm.toLowerCase()));
    }, [businesses, searchTerm]);
    
    const selectedBusinessId = form.watch('businessId');
    const selectedBusiness = useMemo(() => businesses.find(b => b.id === selectedBusinessId), [businesses, selectedBusinessId]);

    useEffect(() => {
        if (selectedBusiness) form.setValue('pickupLocation', selectedBusiness.address);
    }, [selectedBusiness, form]);

    async function onSubmit(values: z.infer<typeof formSchema>) {
        if (!firestore || !selectedBusiness) return;
        setIsSending(true);
        const now = new Date();
        const newRequest = {
            businessId: selectedBusiness.id, businessName: selectedBusiness.name, pickupLocation: values.pickupLocation,
            zone: selectedBusiness.zone, paymentMethod: values.paymentMethod, status: 'pending', createdAt: serverTimestamp(), requestTime: serverTimestamp(),
            clientCreatedAt: now.toISOString(), driverId: null, driverName: null, driverVehiclePlate: null,
            platformCommission: settings.platformCommission, gateFee: selectedBusiness.gateFee ?? settings.gateFee,
            corporatePaidOut: false, gateFeePaidOut: false,
        };
        addDocumentNonBlocking(collection(firestore, 'taxi_requests'), newRequest)
          .then(() => {
            toast({ title: "Servicio Solicitado", description: "Buscando conductor..." });
            form.reset({ businessId: '', pickupLocation: '', paymentMethod: 'Efectivo' });
            setSearchTerm('');
          }).catch ((e: any) => {
            toast({ variant: "destructive", title: "Error", description: e.message });
          }).finally(() => setIsSending(false));
    }

    return (
        <div className="relative h-full">
            <div className="p-4 h-full flex flex-col">
                <h1 className="text-2xl font-bold font-headline mb-4">Despachar Servicio</h1>
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 flex-1 overflow-hidden">
                    <Card className="flex flex-col">
                        <CardHeader><CardTitle>Solicitar Servicio</CardTitle></CardHeader>
                        <CardContent className="flex-1 overflow-y-auto">
                            <Form {...form}>
                                <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
                                    <FormField control={form.control} name="businessId" render={({ field }) => (
                                        <FormItem>
                                            <FormLabel>Portería / Negocio</FormLabel>
                                            <Input placeholder="Buscar por nombre..." onChange={(e) => { setSearchTerm(e.target.value); if(e.target.value === '') field.onChange(''); }} value={searchTerm} className="mb-2" />
                                            <Select onValueChange={(v) => { field.onChange(v); const b = businesses.find(x => x.id === v); if(b) setSearchTerm(b.name); }} value={field.value}>
                                                <FormControl><SelectTrigger><SelectValue placeholder={isLoadingBusinesses ? "Cargando..." : "Selecciona portería"} /></SelectTrigger></FormControl>
                                                <SelectContent>{filteredBusinesses.map(b => <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>)}</SelectContent>
                                            </Select>
                                            <FormMessage />
                                        </FormItem>
                                    )} />
                                    <FormField control={form.control} name="pickupLocation" render={({ field }) => (
                                        <FormItem><FormLabel>Dirección</FormLabel><FormControl><Input {...field} /></FormControl><FormMessage /></FormItem>
                                    )} />
                                    <FormField control={form.control} name="paymentMethod" render={({ field }) => (
                                        <FormItem>
                                            <FormLabel>Pago</FormLabel>
                                            <Select onValueChange={field.onChange} value={field.value}>
                                                <FormControl><SelectTrigger><SelectValue /></SelectTrigger></FormControl>
                                                <SelectContent><SelectItem value="Efectivo">Efectivo</SelectItem><SelectItem value="Transferencia">Transferencia</SelectItem><SelectItem value="Corporativo">Corporativo</SelectItem></SelectContent>
                                            </Select>
                                            <FormMessage />
                                        </FormItem>
                                    )} />
                                    <Button type="submit" className="w-full h-12 text-lg font-bold" disabled={isSending || !selectedBusinessId}>
                                        {isSending ? <Loader2 className="mr-2 h-5 w-5 animate-spin" /> : <Send className="mr-2 h-5 w-5" />}
                                        SOLICITAR SERVICIO
                                    </Button>
                                </form>
                            </Form>
                        </CardContent>
                    </Card>
                    <Card className="flex flex-col overflow-hidden">
                        <CardHeader><CardTitle>Actividad Reciente</CardTitle></CardHeader>
                        <CardContent className="flex-1 flex flex-col overflow-hidden p-0">
                            <RecentActivity onOpenChat={(s) => { setSelectedService(s); setChattingServiceId(s.id); }} />
                        </CardContent>
                    </Card>
                </div>
            </div>
            {chattingServiceId && (
                <div className="absolute inset-0 z-50 flex h-full w-full flex-col bg-background animate-in slide-in-from-right-full duration-300">
                    <header className="sticky top-0 z-10 flex h-16 shrink-0 items-center border-b bg-card px-4">
                        <Button variant="ghost" size="icon" onClick={() => setChattingServiceId(null)}><ArrowLeft className="h-5 w-5" /></Button>
                        <div className="flex-1 text-center">
                            <h1 className="text-lg font-semibold">Chat de Servicio</h1>
                            {selectedService && <p className="text-xs text-muted-foreground truncate">{selectedService.businessName} &bull; {selectedService.driverName || 'Buscando...'}</p>}
                        </div>
                        <div className="w-9" />
                    </header>
                    <div className="flex-1 overflow-hidden"><ChatWindow taxiRequestId={chattingServiceId} currentUserType="admin" /></div>
                </div>
            )}
        </div>
    );
}
