
"use client";

import { useState, useEffect, useMemo, useCallback } from 'react';
import { useFirestore, addDocumentNonBlocking, updateDocumentNonBlocking, useCollection, useMemoFirebase } from '@/firebase';
import { collection, getDocs, query, where, serverTimestamp, doc, orderBy, writeBatch, updateDoc } from 'firebase/firestore';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { format } from 'date-fns';
import { es } from 'date-fns/locale';

import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Loader2, PlusCircle, BellRing, Check, Banknote, Landmark, User, Calendar } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { DataTablePagination } from '@/components/ui/data-table-pagination';
import { Separator } from '@/components/ui/separator';
import { DatePicker } from '@/components/ui/date-picker';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';


// Helper to format currency
const formatCurrency = (value: number) => {
    return new Intl.NumberFormat('es-CO', { 
        style: 'currency', 
        currency: 'COP', 
        minimumFractionDigits: 0 
    }).format(value);
};

const adjustmentSchema = z.object({
    type: z.enum(['credit', 'debit'], {
        required_error: "Debes seleccionar un tipo de ajuste."
    }),
    amount: z.coerce
        .number({ invalid_type_error: 'Debe ser un número.' })
        .int("El monto debe ser un número entero.")
        .positive("El monto debe ser mayor a cero."),
    description: z.string().min(3, "La descripción es obligatoria.").max(50, "Máximo 50 caracteres."),
});

// Component for Drivers Wallet
function DriversWallet() {
    const firestore = useFirestore();
    const { toast } = useToast();
    const [driversWithBalance, setDriversWithBalance] = useState<any[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [searchPlate, setSearchPlate] = useState('');
    const [adjustingDriver, setAdjustingDriver] = useState<any | null>(null);
    const [isSubmitting, setIsSubmitting] = useState(false);

    // Pagination state
    const [pageIndex, setPageIndex] = useState(0);
    const [pageSize, setPageSize] = useState(5);

    const form = useForm<z.infer<typeof adjustmentSchema>>({
        resolver: zodResolver(adjustmentSchema),
        defaultValues: {
            type: 'credit',
            amount: undefined,
            description: "Ajuste manual",
        },
    });

    useEffect(() => {
        if(adjustingDriver) {
            form.reset({
                type: 'credit',
                amount: undefined,
                description: "Ajuste manual"
            });
        }
    }, [adjustingDriver, form]);

    useEffect(() => {
        if (!firestore) return;

        const fetchDriversData = async () => {
            setIsLoading(true);
            try {
                const driversSnapshot = await getDocs(collection(firestore, 'taxi_drivers'));
                const driversData = driversSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));

                const driversWithBalancePromises = driversData.map(async (driver) => {
                    const transactionsSnapshot = await getDocs(collection(firestore, `taxi_drivers/${driver.id}/transactions`));
                    const balance = transactionsSnapshot.docs.reduce((acc, doc) => acc + (doc.data().amount || 0), 0);
                    return { ...driver, balance };
                });

                const resolvedDrivers = await Promise.all(driversWithBalancePromises);
                setDriversWithBalance(resolvedDrivers);
            } catch (error: any) {
                console.error("Error fetching drivers wallet data:", error);
                toast({
                    variant: "destructive",
                    title: "Error al cargar billeteras de conductores",
                    description: error.message,
                });
            } finally {
                setIsLoading(false);
            }
        };

        fetchDriversData();
    }, [firestore, toast]);

    const handleSaveAdjustment = (values: z.infer<typeof adjustmentSchema>) => {
        if (!firestore || !adjustingDriver) return;
        
        setIsSubmitting(true);
        const amountToApply = values.type === 'credit' ? values.amount : -values.amount;

        const transactionData = {
            amount: amountToApply,
            description: values.description,
            date: serverTimestamp()
        };

        const transactionsColRef = collection(firestore, `taxi_drivers/${adjustingDriver.id}/transactions`);
        
        addDocumentNonBlocking(transactionsColRef, transactionData)
            .then(() => {
                setDriversWithBalance(prev => 
                    prev.map(driver => 
                        driver.id === adjustingDriver.id 
                        ? { ...driver, balance: driver.balance + amountToApply }
                        : driver
                    )
                );

                toast({
                    title: "Saldo Actualizado",
                    description: `Se ${amountToApply >= 0 ? 'agregó' : 'descontó'} ${formatCurrency(Math.abs(amountToApply))} al saldo de ${adjustingDriver.name}.`
                });
                
                setAdjustingDriver(null);
            })
            .catch((error: any) => {
                console.error("Error saving adjustment:", error);
                toast({
                    variant: "destructive",
                    title: "Error al guardar ajuste",
                    description: error.message || "No se pudo completar la operación.",
                });
            })
            .finally(() => {
                 setIsSubmitting(false);
            });
    };

    const filteredDrivers = useMemo(() => 
        driversWithBalance.filter(driver =>
            driver.licensePlate?.toLowerCase().includes(searchPlate.toLowerCase())
    ), [driversWithBalance, searchPlate]);

    useEffect(() => {
        setPageIndex(0);
    }, [searchPlate]);

    const paginatedDrivers = useMemo(() => {
        if (pageSize === -1) return filteredDrivers;
        const start = pageIndex * pageSize;
        const end = start + pageSize;
        return filteredDrivers.slice(start, end);
    }, [filteredDrivers, pageIndex, pageSize]);

    const pageCount = useMemo(() => {
        if (pageSize === -1) return 1;
        if (filteredDrivers.length === 0) return 0;
        return Math.ceil(filteredDrivers.length / pageSize);
    }, [filteredDrivers.length, pageSize]);

    const canPreviousPage = pageIndex > 0;
    const canNextPage = pageIndex < pageCount - 1;

    const nextPage = () => {
        if (canNextPage) setPageIndex(pageIndex + 1);
    };

    const previousPage = () => {
        if (canPreviousPage) setPageIndex(pageIndex - 1);
    };

    if (isLoading) {
        return <div className="flex justify-center items-center p-8 h-64"><Loader2 className="h-6 w-6 animate-spin" /></div>;
    }

    return (
        <div className="h-full flex flex-col">
            <div className="mb-4">
                <Input
                    placeholder="Buscar por placa..."
                    value={searchPlate}
                    onChange={(e) => setSearchPlate(e.target.value)}
                    className="w-full"
                />
            </div>
            <ScrollArea className="h-[350px] -mx-2 px-2 flex-1">
                <div className="space-y-2">
                    {paginatedDrivers.length > 0 ? paginatedDrivers.map(driver => (
                        <Card key={driver.id} className="shadow-sm">
                            <CardContent className="p-3 flex items-center justify-between gap-2">
                                <div className="flex-1 min-w-0">
                                    <p className="font-semibold truncate">{driver.name}</p>
                                    <p className="text-sm text-muted-foreground">{driver.licensePlate}</p>
                                </div>
                                <div className="text-right px-2">
                                    <p className="font-mono font-semibold">{formatCurrency(driver.balance)}</p>
                                </div>
                                <Button variant="ghost" size="icon" className="shrink-0" onClick={() => setAdjustingDriver(driver)}>
                                    <PlusCircle className="h-5 w-5" />
                                    <span className="sr-only">Ajustar Saldo</span>
                                </Button>
                            </CardContent>
                        </Card>
                    )) : (
                        <div className="text-center text-muted-foreground py-10">
                            <p>No se encontraron conductores.</p>
                        </div>
                    )}
                </div>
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
                totalRows={filteredDrivers.length}
            />

            <Dialog open={!!adjustingDriver} onOpenChange={(open) => !open && setAdjustingDriver(null)}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Ajustar Saldo de {adjustingDriver?.name}</DialogTitle>
                        <DialogDescription>
                           Selecciona el tipo de ajuste y el monto para agregarlo o descontarlo del saldo del conductor.
                        </DialogDescription>
                    </DialogHeader>
                     <Form {...form}>
                        <form onSubmit={form.handleSubmit(handleSaveAdjustment)} className="space-y-4 pt-4">
                            <FormField
                                control={form.control}
                                name="type"
                                render={({ field }) => (
                                    <FormItem className="space-y-3">
                                        <FormLabel>Tipo de Ajuste</FormLabel>
                                        <FormControl>
                                            <RadioGroup
                                                onValueChange={field.onChange}
                                                defaultValue={field.value}
                                                className="flex space-x-4"
                                            >
                                                <FormItem className="flex items-center space-x-2 space-y-0">
                                                    <FormControl><RadioGroupItem value="credit" /></FormControl>
                                                    <FormLabel className="font-normal">Recarga (+)</FormLabel>
                                                </FormItem>
                                                <FormItem className="flex items-center space-x-2 space-y-0">
                                                    <FormControl><RadioGroupItem value="debit" /></FormControl>
                                                    <FormLabel className="font-normal">Débito (-)</FormLabel>
                                                </FormItem>
                                            </RadioGroup>
                                        </FormControl>
                                        <FormMessage />
                                    </FormItem>
                                )}
                            />
                            <FormField
                                control={form.control}
                                name="amount"
                                render={({ field }) => (
                                    <FormItem>
                                        <FormLabel>Monto (COP)</FormLabel>
                                        <FormControl>
                                             <Input
                                                type="number"
                                                placeholder="Ej: 50000"
                                                {...field}
                                                onChange={e => field.onChange(e.target.value === '' ? undefined : +e.target.value)}
                                                value={field.value ?? ''}
                                            />
                                        </FormControl>
                                        <FormMessage />
                                    </FormItem>
                                )}
                            />
                            <FormField
                                control={form.control}
                                name="description"
                                render={({ field }) => (
                                    <FormItem>
                                        <FormLabel>Descripción</FormLabel>
                                        <FormControl>
                                            <Input placeholder="Ej: Recarga manual / Descuento por multa" {...field} />
                                        </FormControl>
                                        <FormMessage />
                                    </FormItem>
                                )}
                            />
                            <DialogFooter className="!mt-6">
                                <Button type="button" variant="outline" onClick={() => setAdjustingDriver(null)} disabled={isSubmitting}>Cancelar</Button>
                                <Button type="submit" disabled={isSubmitting}>
                                    {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                                    Guardar Ajuste
                                </Button>
                            </DialogFooter>
                        </form>
                    </Form>
                </DialogContent>
            </Dialog>
        </div>
    );
}

// Component for Businesses Wallet
function BusinessesWallet() {
    const firestore = useFirestore();
    const { toast } = useToast();
    const [businessesWithBalance, setBusinessesWithBalance] = useState<any[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    
    // Pagination state
    const [pageIndex, setPageIndex] = useState(0);
    const [pageSize, setPageSize] = useState(5);

    useEffect(() => {
        if (!firestore) return;

        const fetchBusinessesData = async () => {
            setIsLoading(true);
            try {
                const [businessesSnapshot, requestsSnapshot] = await Promise.all([
                    getDocs(collection(firestore, 'businesses')),
                    getDocs(query(
                        collection(firestore, 'taxi_requests'), 
                        where('status', '==', 'completed'),
                        where('gateFeePaidOut', '!=', true)
                    ))
                ]);
                
                const businessesData = businessesSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
                
                const businessBalances = requestsSnapshot.docs.reduce((acc, doc) => {
                    const serviceData = doc.data();
                    const businessId = serviceData.businessId;
                    if (businessId) {
                        const fee = serviceData.gateFee ?? 900;
                        acc[businessId] = (acc[businessId] || 0) + fee;
                    }
                    return acc;
                }, {} as Record<string, number>);


                const businessesWithBalanceData = businessesData.map(biz => ({
                    ...biz,
                    balance: businessBalances[biz.id] || 0,
                }));
                
                setBusinessesWithBalance(businessesWithBalanceData);
            } catch (error: any) {
                console.error("Error fetching businesses wallet data:", error);
                toast({
                    variant: "destructive",
                    title: "Error al cargar billeteras de porterías",
                    description: error.message,
                });
            } finally {
                setIsLoading(false);
            }
        };

        fetchBusinessesData();
    }, [firestore, toast]);
    
    const paginatedBusinesses = useMemo(() => {
        if (pageSize === -1) return businessesWithBalance;
        const start = pageIndex * pageSize;
        const end = start + pageSize;
        return businessesWithBalance.slice(start, end);
    }, [businessesWithBalance, pageIndex, pageSize]);

    const pageCount = useMemo(() => {
        if (pageSize === -1) return 1;
        if (businessesWithBalance.length === 0) return 0;
        return Math.ceil(businessesWithBalance.length / pageSize);
    }, [businessesWithBalance.length, pageSize]);

    const canPreviousPage = pageIndex > 0;
    const canNextPage = pageIndex < pageCount - 1;

    const nextPage = () => {
        if (canNextPage) setPageIndex(pageIndex + 1);
    };

    const previousPage = () => {
        if (canPreviousPage) setPageIndex(pageIndex - 1);
    };


    if (isLoading) {
        return <div className="flex justify-center items-center p-8 h-64"><Loader2 className="h-6 w-6 animate-spin" /></div>;
    }

    return (
        <div className="h-full flex flex-col">
            <ScrollArea className="h-[350px] flex-1">
                <Table>
                    <TableHeader>
                        <TableRow>
                            <TableHead>Portería</TableHead>
                            <TableHead className="text-right">Acumulado</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {paginatedBusinesses.map(biz => (
                            <TableRow key={biz.id}>
                                <TableCell className="font-medium flex items-center gap-2">
                                    {biz.name}
                                </TableCell>
                                <TableCell className="text-right font-mono">{formatCurrency(biz.balance)}</TableCell>
                            </TableRow>
                        ))}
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
                totalRows={businessesWithBalance.length}
            />
        </div>
    );
}

// Component for Business Payment Requests
function PaymentRequests() {
    const firestore = useFirestore();
    const { toast } = useToast();
    const [isClient, setIsClient] = useState(false);
    const [pendingRequests, setPendingRequests] = useState<any[]>([]);
    const [completedRequests, setCompletedRequests] = useState<any[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [isUpdating, setIsUpdating] = useState<string | null>(null);

    const fetchRequests = useCallback(async () => {
        if (!firestore) return;
        setIsLoading(true);
        try {
            const pendingQuery = query(collection(firestore, 'payment_requests'), where('status', '==', 'pending'), orderBy('requestedAt', 'asc'));
            const completedQuery = query(collection(firestore, 'payment_requests'), where('status', '==', 'completed'), orderBy('completedAt', 'desc'));

            const [pendingSnapshot, completedSnapshot] = await Promise.all([
                getDocs(pendingQuery),
                getDocs(completedQuery)
            ]);

            const pendingData = pendingSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
            const completedData = completedSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));

            setPendingRequests(pendingData);
            setCompletedRequests(completedData);
        } catch (error: any) {
            console.error("Error fetching payment requests:", error);
            toast({
                variant: 'destructive',
                title: 'Error al Cargar Solicitudes',
                description: "La consulta requiere un índice de Firestore. Revise la consola para crearlo.",
            });
            setPendingRequests([]);
            setCompletedRequests([]);
        } finally {
            setIsLoading(false);
        }
    }, [firestore, toast]);
    
    useEffect(() => {
        setIsClient(true);
        fetchRequests();
    }, [fetchRequests]);

    const handleMarkAsPaid = async (request: any) => {
        if (!firestore) return;
        setIsUpdating(request.id);
        
        const requestDocRef = doc(firestore, 'payment_requests', request.id);
        
        try {
            await updateDoc(requestDocRef, {
                status: 'completed',
                completedAt: serverTimestamp(),
            });

            toast({
                title: "Pago Completado",
                description: `Se ha marcado como pagado el retiro de ${request.businessName}.`
            });

            // Refetch data to update lists
            fetchRequests();
        } catch (error: any) {
             console.error("Error marking as paid:", error);
             toast({
                variant: 'destructive',
                title: 'Error al Actualizar',
                description: error.message,
            });
        } finally {
            setIsUpdating(null);
        }
    }

    return (
        <Tabs defaultValue="pendientes" className="w-full">
            <TabsList className="grid w-full grid-cols-2">
                <TabsTrigger value="pendientes">Pendientes</TabsTrigger>
                <TabsTrigger value="completadas">Completadas</TabsTrigger>
            </TabsList>
            <TabsContent value="pendientes">
                <ScrollArea className="h-96 mt-4">
                    <div className="space-y-4 pr-4">
                        {isLoading && <div className="text-center p-8"><Loader2 className="h-6 w-6 animate-spin mx-auto" /></div>}
                        {!isLoading && pendingRequests.length === 0 && <p className="text-center text-muted-foreground p-8">No hay solicitudes pendientes.</p>}
                        {pendingRequests.map(req => (
                            <Card key={req.id}>
                                <CardHeader className="flex flex-row justify-between items-start pb-2">
                                    <div>
                                        <CardTitle className="text-base">{req.businessName}</CardTitle>
                                        <CardDescription>{isClient && req.requestedAt ? format(req.requestedAt.toDate(), "dd/MM/yyyy") : '...'}</CardDescription>
                                    </div>
                                    <p className="font-bold text-lg">{formatCurrency(req.amount)}</p>
                                </CardHeader>
                                <CardContent>
                                    <div className="text-xs text-muted-foreground space-y-1 border rounded-md p-2 bg-muted/50">
                                        <p className="flex items-center gap-2"><Landmark className="h-3 w-3" />{req.bankName} - {req.accountType}</p>
                                        <p className="flex items-center gap-2"><User className="h-3 w-3" />{req.accountHolder}</p>
                                        <p className="flex items-center gap-2"><Banknote className="h-3 w-3" />{req.bankAccount}</p>
                                    </div>
                                    <Button className="w-full mt-4" onClick={() => handleMarkAsPaid(req)} disabled={isUpdating === req.id}>
                                        {isUpdating === req.id ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Check className="mr-2 h-4 w-4" />}
                                        Marcar como Pagado
                                    </Button>
                                </CardContent>
                            </Card>
                        ))}
                    </div>
                </ScrollArea>
            </TabsContent>
            <TabsContent value="completadas">
                 <ScrollArea className="h-96 mt-4">
                    <div className="space-y-4 pr-4">
                        {isLoading && <div className="text-center p-8"><Loader2 className="h-6 w-6 animate-spin mx-auto" /></div>}
                        {!isLoading && completedRequests.length === 0 && <p className="text-center text-muted-foreground p-8">No hay solicitudes completadas.</p>}
                        {completedRequests.map(req => (
                            <Card key={req.id} className="bg-muted/30">
                                <CardHeader className="flex flex-row justify-between items-center p-4">
                                     <div>
                                        <p className="font-semibold">{req.businessName}</p>
                                        <p className="text-xs text-muted-foreground">{isClient && req.completedAt ? format(req.completedAt.toDate(), "dd/MM/yyyy") : '...'}</p>
                                    </div>
                                    <p className="font-mono">{formatCurrency(req.amount)}</p>
                                </CardHeader>
                            </Card>
                        ))}
                    </div>
                </ScrollArea>
            </TabsContent>
        </Tabs>
    )
}

const payDriverSchema = z.object({
  amount: z.coerce.number().positive("El monto debe ser positivo."),
  description: z.string().min(3, "La descripción es obligatoria.").max(50, "Máximo 50 caracteres."),
});


// Component for Corporate Service Payments
function CorporatePayments() {
    const firestore = useFirestore();
    const { toast } = useToast();
    const [payingDriver, setPayingDriver] = useState<any | null>(null);
    const [isSubmitting, setIsSubmitting] = useState(false);

    const [corporateServices, setCorporateServices] = useState<any[]>([]);
    const [isLoading, setIsLoading] = useState(true);

    useEffect(() => {
        if (!firestore) return;

        const fetchCorporateServices = async () => {
            setIsLoading(true);
            try {
                const q = query(
                    collection(firestore, 'taxi_requests'), 
                    where('paymentMethod', '==', 'Corporativo'),
                    where('status', '==', 'completed')
                );
                const snapshot = await getDocs(q);
                const services = snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
                setCorporateServices(services);
            } catch (error: any) {
                console.error("Error fetching corporate services:", error);
                toast({
                    variant: "destructive",
                    title: "Error al cargar servicios corporativos",
                    description: "La consulta requiere un índice de Firestore. Revise la consola para crearlo.",
                });
                setCorporateServices([]); // Fallback seguro
            } finally {
                setIsLoading(false);
            }
        };
        
        fetchCorporateServices();

    }, [firestore, toast]);
    
    const unpaidServices = useMemo(() => corporateServices?.filter(s => !s.corporatePaidOut) || [], [corporateServices]);

    const servicesByDriver = useMemo(() => {
        return unpaidServices.reduce((acc, service) => {
            if (!service.driverId) return acc;
            if (!acc[service.driverId]) {
                acc[service.driverId] = {
                    driverId: service.driverId,
                    driverName: service.driverName,
                    licensePlate: service.driverVehiclePlate,
                    services: [],
                };
            }
            acc[service.driverId].services.push(service);
            return acc;
        }, {} as Record<string, { driverId: string, driverName: string, licensePlate: string, services: any[] }>);
    }, [unpaidServices]);

    const driversWithUnpaidServices = useMemo(() => Object.values(servicesByDriver), [servicesByDriver]);

    const form = useForm<z.infer<typeof payDriverSchema>>({
        resolver: zodResolver(payDriverSchema),
    });

    useEffect(() => {
        if(payingDriver) {
            form.reset({
                amount: undefined,
                description: `Pago ${payingDriver.services.length} servicios corporativos`
            });
        }
    }, [payingDriver, form]);


    const handlePayDriver = async (values: z.infer<typeof payDriverSchema>) => {
        if (!firestore || !payingDriver) return;
        setIsSubmitting(true);

        try {
            const batch = writeBatch(firestore);

            const transactionRef = doc(collection(firestore, `taxi_drivers/${payingDriver.driverId}/transactions`));
            batch.set(transactionRef, {
                amount: values.amount,
                description: values.description,
                date: serverTimestamp(),
            });

            payingDriver.services.forEach((service: any) => {
                const serviceRef = doc(firestore, 'taxi_requests', service.id);
                batch.update(serviceRef, { corporatePaidOut: true });
            });

            await batch.commit();

            toast({
                title: "Pago Registrado",
                description: `Se ha registrado el pago a ${payingDriver.driverName} por ${formatCurrency(values.amount)}.`
            });
            setPayingDriver(null);
            // Manually refilter the list after payment
            setCorporateServices(prev => prev.filter(service => !payingDriver.services.some((s:any) => s.id === service.id)));

        } catch (error: any) {
            console.error("Error paying driver:", error);
            toast({
                variant: 'destructive',
                title: 'Error al Pagar',
                description: error.message || 'No se pudo completar la operación.'
            });
        } finally {
            setIsSubmitting(false);
        }
    }

    return (
         <div className="h-full flex flex-col">
            <ScrollArea className="h-96">
                <div className="space-y-2 pr-2">
                    {isLoading && <div className="text-center p-8"><Loader2 className="h-6 w-6 animate-spin mx-auto" /></div>}
                    {!isLoading && driversWithUnpaidServices.length === 0 && <p className="text-center text-muted-foreground p-8">No hay servicios corporativos pendientes de pago.</p>}
                    {driversWithUnpaidServices.map(driver => (
                        <Card key={driver.driverId}>
                            <CardContent className="p-3 flex justify-between items-center">
                                <div>
                                    <p className="font-semibold">{driver.driverName}</p>
                                    <p className="text-sm text-muted-foreground">{driver.licensePlate}</p>
                                </div>
                                <div className="text-right">
                                    <p className="font-bold">{driver.services.length} servicio(s)</p>
                                    <Button variant="link" className="p-0 h-auto" onClick={() => setPayingDriver(driver)}>Pagar</Button>
                                </div>
                            </CardContent>
                        </Card>
                    ))}
                </div>
            </ScrollArea>
             <Dialog open={!!payingDriver} onOpenChange={(open) => !open && setPayingDriver(null)}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Pagar a {payingDriver?.driverName}</DialogTitle>
                        <DialogDescription>
                           Registra el pago de los {payingDriver?.services.length} servicios corporativos. Esto agregará un crédito a su billetera.
                        </DialogDescription>
                    </DialogHeader>
                    <ScrollArea className="max-h-48 border rounded-md my-4">
                        <Table>
                            <TableHeader><TableRow><TableHead>Origen</TableHead><TableHead>Fecha</TableHead></TableRow></TableHeader>
                            <TableBody>
                                {payingDriver?.services.map((s:any) => (
                                    <TableRow key={s.id}>
                                        <TableCell>{s.pickupLocation}</TableCell>
                                        <TableCell>{format(s.requestTime.toDate(), "dd/MM/yy")}</TableCell>
                                    </TableRow>
                                ))}
                            </TableBody>
                        </Table>
                    </ScrollArea>
                     <Form {...form}>
                        <form onSubmit={form.handleSubmit(handlePayDriver)} className="space-y-4 pt-4">
                            <FormField
                                control={form.control}
                                name="amount"
                                render={({ field }) => (
                                    <FormItem>
                                        <FormLabel>Monto a Pagar (COP)</FormLabel>
                                        <FormControl>
                                             <Input
                                                type="number"
                                                placeholder="Ej: 80000"
                                                {...field}
                                                onChange={e => field.onChange(e.target.value === '' ? undefined : +e.target.value)}
                                                value={field.value ?? ''}
                                            />
                                        </FormControl>
                                        <FormMessage />
                                    </FormItem>
                                )}
                            />
                            <FormField
                                control={form.control}
                                name="description"
                                render={({ field }) => (
                                    <FormItem>
                                        <FormLabel>Descripción</FormLabel>
                                        <FormControl>
                                            <Input {...field} />
                                        </FormControl>
                                        <FormMessage />
                                    </FormItem>
                                )}
                            />
                            <DialogFooter className="!mt-6">
                                <Button type="button" variant="outline" onClick={() => setPayingDriver(null)} disabled={isSubmitting}>Cancelar</Button>
                                <Button type="submit" disabled={isSubmitting}>
                                    {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                                    Registrar Pago
                                </Button>
                            </DialogFooter>
                        </form>
                    </Form>
                </DialogContent>
            </Dialog>
         </div>
    );
}

const notifierSchema = z.object({
  businessId: z.string({ required_error: "Debes seleccionar una portería." }),
  amount: z.coerce.number().positive("El monto debe ser positivo."),
  paymentDate: z.date({ required_error: "La fecha de pago es obligatoria." }),
});

function PaymentNotifier() {
    const firestore = useFirestore();
    const { toast } = useToast();
    const [isSubmitting, setIsSubmitting] = useState(false);

    const { data: businesses, isLoading: isLoadingBusinesses } = useCollection(useMemoFirebase(() => firestore ? collection(firestore, 'businesses') : null, [firestore]));

    const form = useForm<z.infer<typeof notifierSchema>>({
        resolver: zodResolver(notifierSchema),
    });

    const onSubmit = (values: z.infer<typeof notifierSchema>) => {
        if (!firestore || !businesses) return;
        setIsSubmitting(true);
        
        const selectedBusiness = businesses.find(b => b.id === values.businessId);
        if (!selectedBusiness) {
            toast({ variant: 'destructive', title: 'Error', description: 'Portería no encontrada.' });
            setIsSubmitting(false);
            return;
        }

        const notificationData = {
            businessId: values.businessId,
            businessName: selectedBusiness.name,
            amount: values.amount,
            paymentDate: values.paymentDate.toISOString().split('T')[0], // Store as YYYY-MM-DD
            sentAt: serverTimestamp(),
        };

        addDocumentNonBlocking(collection(firestore, 'payment_notifications'), notificationData)
            .then(() => {
                toast({
                    title: 'Notificación Enviada',
                    description: `Se ha enviado la notificación de pago a ${selectedBusiness.name}.`
                });
                form.reset();
            })
            .catch((error: any) => {
                toast({
                    variant: 'destructive',
                    title: 'Error al Enviar',
                    description: error.message || 'No se pudo enviar la notificación.'
                });
            })
            .finally(() => setIsSubmitting(false));
    };

    return (
        <Card className="h-full flex flex-col">
            <CardHeader>
                <CardTitle>Enviar Notificación de Pago</CardTitle>
                <CardDescription>Informa a una portería sobre un pago que has realizado.</CardDescription>
            </CardHeader>
            <CardContent>
                <Form {...form}>
                    <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                        <FormField
                            control={form.control}
                            name="businessId"
                            render={({ field }) => (
                                <FormItem>
                                    <FormLabel>Portería</FormLabel>
                                    <Select onValueChange={field.onChange} value={field.value} disabled={isLoadingBusinesses}>
                                        <FormControl>
                                            <SelectTrigger>
                                                <SelectValue placeholder={isLoadingBusinesses ? "Cargando..." : "Selecciona una portería"} />
                                            </SelectTrigger>
                                        </FormControl>
                                        <SelectContent>
                                            {businesses?.map(b => <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>)}
                                        </SelectContent>
                                    </Select>
                                    <FormMessage />
                                </FormItem>
                            )}
                        />
                        <FormField
                            control={form.control}
                            name="amount"
                            render={({ field }) => (
                                <FormItem>
                                    <FormLabel>Monto Pagado (COP)</FormLabel>
                                    <FormControl>
                                        <Input
                                            type="number"
                                            placeholder="Ej: 150000"
                                            {...field}
                                            onChange={e => field.onChange(e.target.value === '' ? undefined : +e.target.value)}
                                            value={field.value ?? ''}
                                        />
                                    </FormControl>
                                    <FormMessage />
                                </FormItem>
                            )}
                        />
                        <FormField
                            control={form.control}
                            name="paymentDate"
                            render={({ field }) => (
                                <FormItem className="flex flex-col">
                                    <FormLabel>Fecha del Pago</FormLabel>
                                    <DatePicker
                                        date={field.value}
                                        setDate={field.onChange}
                                    />
                                    <FormMessage />
                                </FormItem>
                            )}
                        />
                        <Button type="submit" className="w-full" disabled={isSubmitting}>
                            {isSubmitting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <BellRing className="mr-2 h-4 w-4" />}
                            Enviar Notificación
                        </Button>
                    </form>
                </Form>
            </CardContent>
        </Card>
    );
}

export default function BilleteraPage() {

    return (
        <div className="p-4 h-full flex flex-col">
             <div className="space-y-1 mb-4">
                <h1 className="text-2xl font-bold font-headline tracking-tight">Billetera y Transacciones</h1>
                <p className="text-muted-foreground">Gestión de saldos y transacciones de la plataforma.</p>
            </div>
            <Tabs defaultValue="conductores" className="flex-1 flex flex-col">
                <TabsList className="grid w-full grid-cols-4">
                    <TabsTrigger value="conductores">Billetera Conductores</TabsTrigger>
                    <TabsTrigger value="porterias">Billetera Porterías</TabsTrigger>
                    <TabsTrigger value="pagos">Gestión de Pagos</TabsTrigger>
                    <TabsTrigger value="notificar">Notificar Pago</TabsTrigger>
                </TabsList>
                <TabsContent value="conductores" className="flex-1 mt-4 overflow-hidden">
                    <Card className="h-full flex flex-col">
                        <CardHeader>
                            <CardTitle>Billeteras de Conductores</CardTitle>
                        </CardHeader>
                        <CardContent className="flex-1 flex flex-col overflow-hidden">
                            <DriversWallet />
                        </CardContent>
                    </Card>
                </TabsContent>
                <TabsContent value="porterias" className="flex-1 mt-4 overflow-hidden">
                    <Card className="h-full flex flex-col">
                        <CardHeader>
                            <CardTitle>Billeteras de Porterías</CardTitle>
                        </CardHeader>
                        <CardContent className="flex-1 flex flex-col overflow-hidden">
                            <BusinessesWallet />
                        </CardContent>
                    </Card>
                </TabsContent>
                 <TabsContent value="pagos" className="flex-1 mt-4 overflow-hidden">
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 h-full">
                        <Card className="h-full flex flex-col">
                            <CardHeader>
                                <CardTitle>Pagos a Porterías</CardTitle>
                                <CardDescription>Gestiona las solicitudes de pago de las porterías.</CardDescription>
                            </CardHeader>
                            <CardContent className="flex-1 flex flex-col overflow-hidden">
                                <PaymentRequests />
                            </CardContent>
                        </Card>
                         <Card className="h-full flex flex-col">
                            <CardHeader>
                                <CardTitle>Pagos a Conductores (Corporativo)</CardTitle>
                                <CardDescription>Liquida los servicios corporativos a los conductores.</CardDescription>
                            </CardHeader>
                            <CardContent className="flex-1 flex flex-col overflow-hidden">
                                <CorporatePayments />
                            </CardContent>
                        </Card>
                    </div>
                </TabsContent>
                 <TabsContent value="notificar" className="flex-1 mt-4 overflow-hidden">
                    <PaymentNotifier />
                </TabsContent>
            </Tabs>
        </div>
    );
}
