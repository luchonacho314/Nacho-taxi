
"use client";

import { useState, useEffect, useMemo } from 'react';
import { useFirestore, addDocumentNonBlocking, useCollection, useMemoFirebase, updateDocumentNonBlocking } from '@/firebase';
import { collection, serverTimestamp, getDocs, query, doc, getDoc, limit, orderBy } from 'firebase/firestore';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { Loader2, Send, XCircle, MessageSquare, ArrowLeft, MessageCircle } from 'lucide-react';
import { format } from 'date-fns';
import { es } from 'date-fns/locale';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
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
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { ChatWindow } from '@/components/chat/chat-window';
import { cn } from '@/lib/utils';
import { DataTablePagination } from '@/components/ui/data-table-pagination';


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
    const [requestToCancel, setRequestToCancel] = useState<any | null>(null);
    const [isClient, setIsClient] = useState(false);

    // Pagination state
    const [pageIndex, setPageIndex] = useState(0);
    const [pageSize, setPageSize] = useState(10);

    useEffect(() => {
        setIsClient(true);
    }, []);

    const q = useMemoFirebase(() => 
        firestore ? query(
            collection(firestore, 'taxi_requests'), 
            orderBy('requestTime', 'desc'),
            limit(200) // Fetch up to 200 recent services
        ) : null
    , [firestore]);
    
    const { data: requests, isLoading } = useCollection(q);

    const sortedRequests = useMemo(() => {
        if (!requests) return [];
        return [...requests].sort((a, b) => {
            const dateA = safeToDate(a.requestTime || a.createdAt) || (a.clientCreatedAt ? new Date(a.clientCreatedAt) : new Date(0));
            const dateB = safeToDate(b.requestTime || b.createdAt) || (b.clientCreatedAt ? new Date(b.clientCreatedAt) : new Date(0));
            return dateB.getTime() - dateA.getTime();
        });
    }, [requests]);

    const paginatedRequests = useMemo(() => {
        if (pageSize === -1) return sortedRequests;
        const start = pageIndex * pageSize;
        const end = start + pageSize;
        return sortedRequests.slice(start, end);
    }, [sortedRequests, pageIndex, pageSize]);

    const pageCount = useMemo(() => {
        if (pageSize === -1) return 1;
        if (sortedRequests.length === 0) return 0;
        return Math.ceil(sortedRequests.length / pageSize);
    }, [sortedRequests.length, pageSize]);

    const handleConfirmCancel = () => {
        if (!firestore || !requestToCancel) return;
        const requestDocRef = doc(firestore, 'taxi_requests', requestToCancel.id);
        updateDocumentNonBlocking(requestDocRef, { status: 'cancelled', cancelledBy: 'admin' });
        toast({ title: "Servicio Cancelado", description: "La solicitud ha sido anulada." });
        setRequestToCancel(null);
    };

    if (isLoading) return <div className="flex items-center justify-center h-40"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>;

    return (
        <div className="h-full flex flex-col overflow-hidden">
            <ScrollArea className="flex-1 border-2 rounded-xl shadow-inner mb-2">
                <Table>
                    <TableHeader className="bg-muted/50 sticky top-0 z-10 border-b-2">
                        <TableRow>
                            <TableHead className="font-black text-[10px] uppercase">Portería / Origen</TableHead>
                            <TableHead className="font-black text-[10px] uppercase">Conductor / Placa</TableHead>
                            <TableHead className="font-black text-[10px] uppercase">Fecha</TableHead>
                            <TableHead className="font-black text-[10px] uppercase text-center">Estado</TableHead>
                            <TableHead className="font-black text-[10px] uppercase text-right">Acciones</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {paginatedRequests.map(req => {
                            const isUnread = req.lastMessage && req.lastMessage.senderType !== 'admin';
                            const rTime = safeToDate(req.requestTime || req.createdAt) || (req.clientCreatedAt ? new Date(req.clientCreatedAt) : null);
                            return (
                                <TableRow key={req.id} className="hover:bg-muted/30">
                                    <TableCell>
                                        <div className="font-black text-xs uppercase truncate max-w-[120px]">{req.businessName}</div>
                                        <div className="text-[9px] font-bold text-muted-foreground truncate max-w-[120px]">{req.pickupLocation}</div>
                                    </TableCell>
                                    <TableCell>
                                        {req.driverName ? (
                                            <>
                                                <div className="font-black text-xs uppercase truncate">{req.driverName}</div>
                                                <Badge variant="outline" className="text-[9px] font-bold h-4 mt-0.5 px-1 border-black">{req.driverVehiclePlate}</Badge>
                                            </>
                                        ) : <span className="text-[10px] font-bold italic text-muted-foreground uppercase opacity-50">Sin asignar</span>}
                                    </TableCell>
                                    <TableCell className="text-[9px] font-bold uppercase whitespace-nowrap">
                                        {isClient && rTime ? format(rTime, 'dd/MM HH:mm', { locale: es }) : '...'}
                                    </TableCell>
                                    <TableCell className="text-center">
                                        <Badge variant={getStatusVariant(req.status)} className="text-[9px] uppercase font-black px-2 py-0.5 whitespace-nowrap border-2">
                                            {getStatusText(req.status)}
                                        </Badge>
                                    </TableCell>
                                    <TableCell className="text-right">
                                        <div className="flex justify-end gap-1">
                                            {['accepted', 'arrived', 'started'].includes(req.status) && (
                                                <Button 
                                                    variant="outline" 
                                                    size="sm" 
                                                    onClick={() => onOpenChat(req)} 
                                                    className={cn("h-7 px-2 text-[9px] font-black uppercase border-2", isUnread && "border-primary text-primary animate-pulse")}
                                                >
                                                    <MessageSquare className="mr-1 h-3 w-3" /> CHAT
                                                </Button>
                                            )}
                                            {['pending', 'accepted', 'arrived', 'started'].includes(req.status) && (
                                                <Button 
                                                    variant="destructive" 
                                                    size="sm" 
                                                    onClick={() => setRequestToCancel(req)} 
                                                    className="h-7 px-2 text-[9px] font-black uppercase border-2"
                                                >
                                                    <XCircle className="mr-1 h-3 w-3" /> ANULAR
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

            <DataTablePagination
                pageIndex={pageIndex}
                pageCount={pageCount}
                pageSize={pageSize}
                setPageSize={setPageSize}
                setPageIndex={setPageIndex}
                previousPage={() => setPageIndex(p => Math.max(0, p - 1))}
                nextPage={() => setPageIndex(p => Math.min(pageCount - 1, p + 1))}
                canPreviousPage={pageIndex > 0}
                canNextPage={pageIndex < pageCount - 1}
                totalRows={sortedRequests.length}
            />

            <AlertDialog open={!!requestToCancel} onOpenChange={(open) => !open && setRequestToCancel(null)}>
                <AlertDialogContent className="border-4 border-destructive">
                    <AlertDialogHeader>
                        <AlertDialogTitle className="text-2xl font-black uppercase">¿Confirmar anulación?</AlertDialogTitle>
                        <AlertDialogDescription className="font-bold">Esta acción cancelará el servicio inmediatamente.</AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel className="font-bold">VOLVER</AlertDialogCancel>
                        <AlertDialogAction onClick={handleConfirmCancel} className="bg-destructive text-white font-black hover:bg-destructive/90">SÍ, ANULAR</AlertDialogAction>
                    </AlertDialogFooter>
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
            <div className="p-4 h-full flex flex-col space-y-4">
                <h1 className="text-3xl font-black font-headline tracking-tighter uppercase">Despachar Servicio</h1>
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 flex-1 overflow-hidden">
                    <Card className="flex flex-col border-2 shadow-lg">
                        <CardHeader className="bg-muted/20 border-b-2"><CardTitle className="uppercase font-black text-xl">Solicitar Servicio</CardTitle></CardHeader>
                        <CardContent className="flex-1 overflow-y-auto p-6">
                            <Form {...form}>
                                <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
                                    <FormField control={form.control} name="businessId" render={({ field }) => (
                                        <FormItem>
                                            <FormLabel className="font-black uppercase text-xs">Portería / Negocio</FormLabel>
                                            <Input placeholder="Escribe para buscar..." onChange={(e) => { setSearchTerm(e.target.value); if(e.target.value === '') field.onChange(''); }} value={searchTerm} className="mb-2 border-2" />
                                            <Select onValueChange={(v) => { field.onChange(v); const b = businesses.find(x => x.id === v); if(b) setSearchTerm(b.name); }} value={field.value}>
                                                <FormControl><SelectTrigger className="border-2 font-bold"><SelectValue placeholder={isLoadingBusinesses ? "Cargando..." : "Selecciona portería"} /></SelectTrigger></FormControl>
                                                <SelectContent>{filteredBusinesses.map(b => <SelectItem key={b.id} value={b.id} className="font-bold">{b.name}</SelectItem>)}</SelectContent>
                                            </Select>
                                            <FormMessage />
                                        </FormItem>
                                    )} />
                                    <FormField control={form.control} name="pickupLocation" render={({ field }) => (
                                        <FormItem><FormLabel className="font-black uppercase text-xs">Dirección de Origen</FormLabel><FormControl><Input {...field} className="border-2 font-bold" /></FormControl><FormMessage /></FormItem>
                                    )} />
                                    <FormField control={form.control} name="paymentMethod" render={({ field }) => (
                                        <FormItem>
                                            <FormLabel className="font-black uppercase text-xs">Método de Pago</FormLabel>
                                            <Select onValueChange={field.onChange} value={field.value}>
                                                <FormControl><SelectTrigger className="border-2 font-bold"><SelectValue /></SelectTrigger></FormControl>
                                                <SelectContent><SelectItem value="Efectivo" className="font-bold">Efectivo</SelectItem><SelectItem value="Transferencia" className="font-bold">Transferencia</SelectItem><SelectItem value="Corporativo" className="font-bold">Corporativo</SelectItem></SelectContent>
                                            </Select>
                                            <FormMessage />
                                        </FormItem>
                                    )} />
                                    <Button type="submit" className="w-full h-16 text-xl font-black uppercase border-b-4 border-black active:border-b-0 transition-all" disabled={isSending || !selectedBusinessId}>
                                        {isSending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Send className="mr-2 h-4 w-4" />}
                                        SOLICITAR TAXI
                                    </Button>
                                </form>
                            </Form>
                        </CardContent>
                    </Card>
                    <Card className="flex flex-col overflow-hidden border-2 shadow-lg">
                        <CardHeader className="bg-black text-white border-b-2"><CardTitle className="uppercase font-black text-xl">Actividad Reciente</CardTitle></CardHeader>
                        <CardContent className="flex-1 flex flex-col overflow-hidden px-4 pb-4 pt-4">
                            <RecentActivity onOpenChat={(s) => { setSelectedService(s); setChattingServiceId(s.id); }} />
                        </CardContent>
                    </Card>
                </div>
            </div>

            <Sheet open={!!chattingServiceId} onOpenChange={(open) => !open && setChattingServiceId(null)}>
                <SheetContent side="right" className="w-full sm:max-w-md p-0 flex flex-col border-l-4 border-black bg-white">
                    <SheetHeader className="p-6 border-b-4 border-black bg-primary">
                        <SheetTitle className="flex items-center gap-3 font-black text-2xl tracking-tighter uppercase text-black">
                            <MessageCircle className="h-6 w-6" />
                            CHAT DESPACHO
                        </SheetTitle>
                        {selectedService && (
                            <div className="text-[10px] font-black uppercase text-black/70">
                                {selectedService.businessName} &bull; {selectedService.driverName || 'Sin asignar'}
                            </div>
                        )}
                    </SheetHeader>
                    <div className="flex-1 overflow-hidden relative">
                        {chattingServiceId && (
                            <ChatWindow taxiRequestId={chattingServiceId} currentUserType="admin" />
                        )}
                    </div>
                </SheetContent>
            </Sheet>
        </div>
    );
}
