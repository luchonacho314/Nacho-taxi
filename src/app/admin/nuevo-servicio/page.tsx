
"use client";

import { useState, useEffect, useMemo } from 'react';
import { useFirestore, addDocumentNonBlocking, useCollection, useMemoFirebase, updateDocumentNonBlocking } from '@/firebase';
import { collection, serverTimestamp, getDocs, query, orderBy, limit, doc } from 'firebase/firestore';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { Loader2, Send, XCircle, AlertTriangle } from 'lucide-react';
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
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';


const formSchema = z.object({
  businessId: z.string({ required_error: "Debes seleccionar una portería." }),
  pickupLocation: z.string().min(5, { message: "El origen debe tener al menos 5 caracteres."}),
  paymentMethod: z.string({ required_error: "Debes seleccionar un método de pago." }),
});

const getStatusVariant = (status: string) => {
  switch (status) {
    case 'completed':
      return 'secondary';
    case 'pending':
      return 'default';
    case 'accepted':
    case 'arrived':
    case 'started':
      return 'default';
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

function RecentActivity() {
    const firestore = useFirestore();
    const { toast } = useToast();
    const requestsQuery = useMemoFirebase(() =>
        firestore
            ? query(collection(firestore, 'taxi_requests'), orderBy('requestTime', 'desc'), limit(10))
            : null,
        [firestore]
    );
    const { data: requests, isLoading } = useCollection(requestsQuery);
    const [requestToCancel, setRequestToCancel] = useState<any | null>(null);

    const handleConfirmCancel = () => {
        if (!firestore || !requestToCancel) return;
        const requestDocRef = doc(firestore, 'taxi_requests', requestToCancel.id);
        updateDocumentNonBlocking(requestDocRef, { status: 'cancelled' });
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

    if (!requests || requests.length === 0) {
        return (
            <div className="flex items-center justify-center h-full">
                <p className="text-muted-foreground">No hay actividad reciente.</p>
            </div>
        );
    }

    return (
        <TooltipProvider>
            <ScrollArea className="h-full">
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
                        {requests.map(req => {
                             const isStale = req.status === 'pending' && req.requestTime && (new Date().getTime() - req.requestTime.toDate().getTime()) > 120000; // 2 minutes

                            return (
                                <TableRow key={req.id}>
                                    <TableCell>
                                        <div className="font-medium">{req.businessName}</div>
                                        {req.driverName && (
                                            <div className="text-xs text-muted-foreground">{req.driverName} &bull; {req.driverVehiclePlate}</div>
                                        )}
                                    </TableCell>
                                    <TableCell>
                                        <div className="flex items-center gap-2">
                                            <Badge variant={getStatusVariant(req.status)}>{getStatusText(req.status)}</Badge>
                                            {isStale && (
                                                <Tooltip>
                                                    <TooltipTrigger>
                                                        <AlertTriangle className="h-4 w-4 text-destructive" />
                                                    </TooltipTrigger>
                                                    <TooltipContent>
                                                        <p>Esta solicitud no ha sido aceptada.</p>
                                                    </TooltipContent>
                                                </Tooltip>
                                            )}
                                        </div>
                                    </TableCell>
                                    <TableCell className="text-xs text-muted-foreground">
                                        {req.requestTime ? formatDistanceToNow(req.requestTime.toDate(), { locale: es, addSuffix: false }) : '...'}
                                    </TableCell>
                                    <TableCell className="text-right">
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
                                    </TableCell>
                                </TableRow>
                            )
                        })}
                    </TableBody>
                </Table>
            </ScrollArea>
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
        </TooltipProvider>
    );
}

export default function NuevoServicioPage() {
    const firestore = useFirestore();
    const { toast } = useToast();
    const [isSending, setIsSending] = useState(false);
    
    const [businesses, setBusinesses] = useState<any[]>([]);
    const [isLoadingBusinesses, setIsLoadingBusinesses] = useState(true);
    const [searchTerm, setSearchTerm] = useState('');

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
        async function fetchBusinesses() {
            setIsLoadingBusinesses(true);
            try {
                const businessesSnapshot = await getDocs(collection(firestore, 'businesses'));
                const businessesData = businessesSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
                setBusinesses(businessesData);
            } catch (error: any) {
                console.error("Error fetching businesses for new service page:", error);
                toast({
                    variant: "destructive",
                    title: "Error al cargar porterías",
                    description: "No se pudieron cargar los datos. Revisa tus permisos.",
                });
            } finally {
                setIsLoadingBusinesses(false);
            }
        }
        fetchBusinesses();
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
        
        const driversOnDutyRef = collection(firestore, 'zones', selectedBusiness.zone, 'drivers_on_duty');
        const driversOnDutySnapshot = await getDocs(driversOnDutyRef);

        if (driversOnDutySnapshot.empty) {
            toast({
                variant: "destructive",
                title: "No hay conductores disponibles",
                description: `Actualmente no hay conductores activos en la zona ${selectedBusiness.zone}.`,
            });
            setIsSending(false);
            return;
        }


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
            ignoredBy: [],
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

    return (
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
                    <CardContent className="flex-1 overflow-auto">
                        <RecentActivity />
                    </CardContent>
                </Card>
            </div>
        </div>
    );
}

    