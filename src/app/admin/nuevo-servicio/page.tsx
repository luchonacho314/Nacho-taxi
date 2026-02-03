"use client";

import { useState, useEffect, useMemo } from 'react';
import { useFirestore, addDocumentNonBlocking, useCollection, useMemoFirebase, updateDocumentNonBlocking, useUser } from '@/firebase';
import { collection, serverTimestamp, getDocs, query, orderBy, limit, doc, getDoc } from 'firebase/firestore';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { Loader2, Send, XCircle, MessageSquare, ArrowLeft } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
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
import { Separator } from '@/components/ui/separator';
import { cn } from '@/lib/utils';


const formSchema = z.object({
  businessId: z.string({ required_error: "Debes seleccionar una portería." }),
  pickupLocation: z.string().min(5, { message: "El origen debe tener al menos 5 caracteres."}),
  paymentMethod: z.string({ required_error: "Debes seleccionar un método de pago." }),
});

const getStatusVariant = (status: string) => {
  switch (status) {
    case 'completed':
      return 'success';
    case 'pending':
      return 'default';
    case 'accepted':
      return 'info';
    case 'arrived':
      return 'outline';
    case 'started':
      return 'ongoing';
    case 'cancelled':
      return 'destructive';
    default:
      return 'outline';
  }
};

const getStatusText = (status: string) => {
  switch (status) {
    case 'completed':
      return 'Finalizado';
    case 'pending':
      return 'Buscando';
    case 'accepted':
      return 'Aceptado';
    case 'arrived':
      return 'Ha llegado';
    case 'started':
      return 'En curso';
    case 'cancelled':
      return 'Cancelado';
    default:
      return status;
  }
};

// Helper to safely convert Firestore Timestamp or other date formats to Date
const safeToDate = (ts: any) => {
    if (!ts) return null;
    let date: Date;
    if (typeof ts.toDate === 'function') {
        date = ts.toDate();
    } else if (ts instanceof Date) {
        date = ts;
    } else if (ts && typeof ts.seconds === 'number') {
        date = new Date(ts.seconds * 1000);
    } else {
        date = new Date(ts);
    }
    return isNaN(date.getTime()) ? null : date;
};

function RecentActivity({ onOpenChat }: { onOpenChat: (service: any) => void }) {
    const firestore = useFirestore();
    const { toast } = useToast();
    const requestsQuery = useMemoFirebase(() =>
        firestore
            ? query(collection(firestore, 'taxi_requests'), orderBy('requestTime', 'desc'))
            : null,
        [firestore]
    );
    const { data: requests, isLoading } = useCollection(requestsQuery);
    const [requestToCancel, setRequestToCancel] = useState<any | null>(null);

    // Pagination state
    const [pageIndex, setPageIndex] = useState(0);
    const [pageSize, setPageSize] = useState(5);

    const paginatedRequests = useMemo(() => {
        if (!requests) return [];
        
        // Client-side sort to ensure newest requests (even those with pending server timestamps) are at the top
        const sorted = [...requests].sort((a, b) => {
            const dateA = safeToDate(a.requestTime) || new Date();
            const dateB = safeToDate(b.requestTime) || new Date();
            return dateB.getTime() - dateA.getTime();
        });

        if (pageSize === -1) return sorted;
        const start = pageIndex * pageSize;
        const end = start + pageSize;
        return sorted.slice(start, end);
    }, [requests, pageIndex, pageSize]);

    const pageCount = useMemo(() => {
        if (!requests) return 0;
        if (pageSize === -1) return 1;
        if (requests.length === 0) return 0;
        return Math.ceil(requests.length / pageSize);
    }, [requests, pageSize]);

    const canPreviousPage = pageIndex > 0;
    const canNextPage = pageIndex < pageCount - 1;

    const nextPage = () => {
        if (canNextPage) setPageIndex(pageIndex + 1);
    };

    const previousPage = () => {
        if (canPreviousPage) setPageIndex(pageIndex - 1);
    };

    const handleConfirmCancel = () => {
        if (!firestore || !requestToCancel) return;
        const requestDocRef = doc(firestore, 'taxi_requests', requestToCancel.id);
        updateDocumentNonBlocking(requestDocRef, { status: 'cancelled', cancelledBy: 'admin' });
        toast({ title: "Servicio Cancelado", description: "La solicitud ha sido cancelada." });
        setRequestToCancel(null);
    };

    if (isLoading) {
        return (
            <div className="flex items-center justify-center h-full">
                <Loader2 className="h-6 w-6 animate-spin" />
            </div>
        );
    }

    return (
        <div className="h-full flex flex-col">
            <ScrollArea className="flex-1">
                <Table>
                    <TableHeader>
                        <TableRow>
                            <TableHead>Portería</TableHead>
                            <TableHead>Estado</TableHead>
                            <TableHead>Hace</TableHead>
                            <TableHead className="text-right">Acciones</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {paginatedRequests && paginatedRequests.length > 0 ? paginatedRequests.map(req => {
                            const isUnread = req.lastMessage && req.lastMessage.senderType !== 'admin';
                            const rTime = safeToDate(req.requestTime);
                            return (
                                <TableRow key={req.id}>
                                    <TableCell>
                                        <div className="font-medium">{req.businessName}</div>
                                        {req.driverName && (
                                            <div className="text-xs text-muted-foreground">{req.driverName} &bull; {req.driverVehiclePlate}</div>
                                        )}
                                    </TableCell>
                                    <TableCell>
                                        <Badge variant={getStatusVariant(req.status)}>{getStatusText(req.status)}</Badge>
                                    </TableCell>
                                    <TableCell className="text-xs text-muted-foreground">
                                        {rTime ? formatDistanceToNow(rTime, { locale: es, addSuffix: false }) : '...'}
                                    </TableCell>
                                    <TableCell className="text-right">
                                        <div className="flex justify-end items-center gap-1">
                                            {['accepted', 'arrived', 'started'].includes(req.status) && (
                                                <Button
                                                    variant="ghost"
                                                    size="icon"
                                                    onClick={() => onOpenChat(req)}
                                                    className={cn(
                                                        "h-8 w-8 transition-colors",
                                                        isUnread ? "text-primary animate-pulse" : "text-primary"
                                                    )}
                                                >
                                                    <MessageSquare className="h-4 w-4" />
                                                    <span className="sr-only">Chat</span>
                                                </Button>
                                            )}
                                            {['pending', 'accepted', 'arrived', 'started'].includes(req.status) && (
                                                <Button
                                                    variant="ghost"
                                                    size="icon"
                                                    onClick={() => setRequestToCancel(req)}
                                                    className="h-8 w-8"
                                                >
                                                    <XCircle className="h-4 w-4 text-destructive" />
                                                    <span className="sr-only">Cancelar Servicio</span>
                                                </Button>
                                            )}
                                        </div>
                                    </TableCell>
                                </TableRow>
                            );
                        }) : (
                             <TableRow>
                                <TableCell colSpan={4} className="h-24 text-center">
                                    No hay actividad reciente.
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
                previousPage={previousPage}
                nextPage={nextPage}
                canPreviousPage={canPreviousPage}
                canNextPage={canNextPage}
                totalRows={requests?.length || 0}
            />
            <AlertDialog open={!!requestToCancel} onOpenChange={(open) => !open && setRequestToCancel(null)}>
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>¿Estás seguro?</AlertDialogTitle>
                        <AlertDialogDescription>
                            Esta acción cancelará el servicio para el conductor y la portería. No se puede deshacer.
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel>Volver</AlertDialogCancel>
                        <AlertDialogAction onClick={handleConfirmCancel}>Sí, Cancelar Servicio</AlertDialogAction>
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
        defaultValues: {
            pickupLocation: "",
            businessId: "",
            paymentMethod: "Efectivo",
        },
    });

    useEffect(() => {
        if (!firestore) return;
        async function fetchData() {
            setIsLoadingBusinesses(true);
            try {
                const settingsDocRef = doc(firestore, 'platform_settings', 'main');
                const [businessesSnapshot, settingsSnap] = await Promise.all([
                    getDocs(collection(firestore, 'businesses')),
                    getDoc(settingsDocRef)
                ]);

                if (settingsSnap.exists()) {
                    const settingsData = settingsSnap.data();
                    setSettings({
                        platformCommission: settingsData.defaultPlatformCommission || 2000,
                        gateFee: settingsData.defaultGateFee || 900
                    });
                }

                const businessesData = businessesSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
                setBusinesses(businessesData);
            } catch (error: any) {
                console.error("Error fetching data for new service page:", error);
                toast({
                    variant: "destructive",
                    title: "Error al cargar datos",
                    description: "No se pudieron cargar porterías o configuración. Revisa tus permisos.",
                });
            } finally {
                setIsLoadingBusinesses(false);
            }
        }
        fetchData();
    }, [firestore, toast]);

    const filteredBusinesses = useMemo(() => {
        if (!searchTerm) return businesses;
        if (!businesses) return [];
        return businesses.filter(business =>
            business.name.toLowerCase().includes(searchTerm.toLowerCase())
        );
    }, [businesses, searchTerm]);
    
    const selectedBusinessId = form.watch('businessId');
    const selectedBusiness = useMemo(() => businesses?.find(b => b.id === selectedBusinessId), [businesses, selectedBusinessId]);

    useEffect(() => {
        if (filteredBusinesses.length === 1 && searchTerm) {
            const singleBusiness = filteredBusinesses[0];
            if (form.getValues('businessId') !== singleBusiness.id) {
                form.setValue('businessId', singleBusiness.id);
            }
        }
    }, [filteredBusinesses, searchTerm, form]);

    useEffect(() => {
        if (selectedBusiness) {
            form.setValue('pickupLocation', selectedBusiness.address);
        }
    }, [selectedBusiness, form]);


    async function onSubmit(values: z.infer<typeof formSchema>) {
        if (!firestore || !selectedBusiness) {
            toast({
                variant: "destructive",
                title: "Error",
                description: "No se pudo encontrar la portería seleccionada.",
            });
            return;
        }

        setIsSending(true);

        const newRequest = {
            businessId: selectedBusiness.id,
            businessName: selectedBusiness.name,
            pickupLocation: values.pickupLocation,
            zone: selectedBusiness.zone,
            paymentMethod: values.paymentMethod,
            status: 'pending',
            requestTime: serverTimestamp(),
            driverId: null,
            driverName: null,
            driverVehiclePlate: null,
            platformCommission: settings.platformCommission,
            gateFee: selectedBusiness.gateFee ?? settings.gateFee,
            corporatePaidOut: false,
            gateFeePaidOut: false,
        };

        const taxiRequestsCollectionRef = collection(firestore, 'taxi_requests');
        addDocumentNonBlocking(taxiRequestsCollectionRef, newRequest)
          .then(() => {
            toast({
                title: "Servicio Solicitado",
                description: "Se ha notificado a los conductores disponibles en la zona.",
            });
            form.reset({ businessId: '', pickupLocation: '', paymentMethod: 'Efectivo' });
            setSearchTerm('');
          }).catch ((error: any) => {
            toast({
                variant: "destructive",
                title: "Error al solicitar el servicio",
                description: error.message || "No se pudo crear la solicitud.",
            });
          }).finally(() => {
            setIsSending(false);
          });
    }

    const openChat = (service: any) => {
        setSelectedService(service);
        setChattingServiceId(service.id);
    };

    return (
        <div className="relative h-full">
            <div className="p-4 h-full flex flex-col">
                <div className="space-y-1 mb-4">
                    <h1 className="text-2xl font-bold font-headline tracking-tight">Despachar Nuevo Servicio</h1>
                    <p className="text-muted-foreground">Crea una solicitud de taxi y visualiza la actividad reciente.</p>
                </div>
                
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 flex-1">
                    <Card>
                        <CardHeader>
                            <CardTitle>Solicitar Servicio</CardTitle>
                            <CardDescription>Busca la portería por nombre, los datos se autocompletarán si hay una sola coincidencia.</CardDescription>
                        </CardHeader>
                        <CardContent>
                            <Form {...form}>
                                <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
                                    <FormField
                                        control={form.control}
                                        name="businessId"
                                        render={({ field }) => (
                                            <FormItem>
                                                <FormLabel>Portería / Negocio</FormLabel>
                                                <Input
                                                    placeholder="Buscar portería por nombre..."
                                                    onChange={(e) => {
                                                        setSearchTerm(e.target.value);
                                                        if(e.target.value === '') {
                                                            field.onChange('');
                                                            form.setValue('pickupLocation', '');
                                                        }
                                                    }}
                                                    value={searchTerm}
                                                    className="mb-2"
                                                />
                                                <Select 
                                                    onValueChange={(value) => {
                                                        field.onChange(value);
                                                        const business = businesses.find(b => b.id === value);
                                                        if (business) {
                                                            setSearchTerm(business.name);
                                                        }
                                                    }} 
                                                    value={field.value} 
                                                    disabled={isLoadingBusinesses}
                                                >
                                                    <FormControl>
                                                        <SelectTrigger>
                                                            <SelectValue placeholder={isLoadingBusinesses ? "Cargando porterías..." : "Selecciona una portería"} />
                                                        </SelectTrigger>
                                                    </FormControl>
                                                    <SelectContent>
                                                        {filteredBusinesses?.map(b => (
                                                            <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>
                                                        ))}
                                                        {filteredBusinesses.length === 0 && !isLoadingBusinesses && (
                                                            <div className="p-2 text-center text-sm text-muted-foreground">
                                                                No se encontraron porterías.
                                                            </div>
                                                        )}
                                                    </SelectContent>
                                                </Select>
                                                <FormMessage />
                                            </FormItem>
                                        )}
                                    />
                                    
                                    <FormField
                                        control={form.control}
                                        name="pickupLocation"
                                        render={({ field }) => (
                                            <FormItem>
                                                <FormLabel>Origen (Dirección de Recogida)</FormLabel>
                                                <FormControl>
                                                    <Input placeholder="La dirección de la portería se llenará aquí..." {...field} />
                                                </FormControl>
                                                <FormMessage />
                                            </FormItem>
                                        )}
                                    />

                                    <FormField
                                        control={form.control}
                                        name="paymentMethod"
                                        render={({ field }) => (
                                            <FormItem>
                                                <FormLabel>Método de Pago</FormLabel>
                                                <Select onValueChange={field.onChange} value={field.value}>
                                                    <FormControl>
                                                        <SelectTrigger>
                                                            <SelectValue placeholder="Selecciona un método de pago" />
                                                        </SelectTrigger>
                                                    </FormControl>
                                                    <SelectContent>
                                                        <SelectItem value="Efectivo">Efectivo</SelectItem>
                                                        <SelectItem value="Transferencia">Transferencia</SelectItem>
                                                        <SelectItem value="Corporativo">Corporativo</SelectItem>
                                                    </SelectContent>
                                                </Select>
                                                <FormMessage />
                                            </FormItem>
                                        )}
                                    />

                                    <Button type="submit" className="w-full" disabled={isSending || !selectedBusinessId}>
                                        {isSending ? (
                                            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                        ) : (
                                            <Send className="mr-2 h-4 w-4" />
                                        )}
                                        Solicitar Servicio
                                    </Button>
                                </form>
                            </Form>
                        </CardContent>
                    </Card>
                    <Card className="flex flex-col">
                        <CardHeader>
                            <CardTitle>Actividad Reciente</CardTitle>
                            <CardDescription>Resumen de las últimas solicitudes de la plataforma.</CardDescription>
                        </CardHeader>
                        <CardContent className="flex-1 flex flex-col overflow-hidden">
                            <RecentActivity onOpenChat={openChat} />
                        </CardContent>
                    </Card>
                </div>
            </div>

            {chattingServiceId && (
                <div className="absolute inset-0 z-50 flex h-full w-full flex-col bg-background animate-in slide-in-from-right-full duration-300 border-l shadow-2xl">
                    <header className="sticky top-0 z-10 flex h-16 shrink-0 items-center border-b bg-card px-4">
                        <Button variant="ghost" size="icon" onClick={() => setChattingServiceId(null)}>
                            <ArrowLeft className="h-5 w-5" />
                        </Button>
                        <div className="flex-1 text-center">
                            <h1 className="text-lg font-semibold">Chat Admin-Conductor</h1>
                            {selectedService && (
                                <p className="text-xs text-muted-foreground truncate">
                                    Conductor: {selectedService.driverName} ({selectedService.driverVehiclePlate})
                                </p>
                            )}
                        </div>
                        <div className="w-9" /> {/* Spacer */}
                    </header>
                    <div className="flex-1 overflow-hidden">
                        <ChatWindow taxiRequestId={chattingServiceId} currentUserType="admin" />
                    </div>
                </div>
            )}
        </div>
    );
}
