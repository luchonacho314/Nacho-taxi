
"use client";

import { useState, useEffect, useMemo } from 'react';
import { useFirestore, addDocumentNonBlocking, updateDocumentNonBlocking } from '@/firebase';
import { collection, getDocs, query, where, serverTimestamp, doc, orderBy, limit, writeBatch } from 'firebase/firestore';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { format } from 'date-fns';

import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Loader2, PlusCircle, BellRing, Check } from 'lucide-react';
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
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { DataTablePagination } from '@/components/ui/data-table-pagination';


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
            description: "",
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
    const [payoutRequests, setPayoutRequests] = useState<any[]>([]);
    
    // Pagination state
    const [pageIndex, setPageIndex] = useState(0);
    const [pageSize, setPageSize] = useState(5);

    useEffect(() => {
        if (!firestore) return;

        const fetchBusinessesData = async () => {
            setIsLoading(true);
            try {
                const [businessesSnapshot, requestsSnapshot, payoutSnapshot] = await Promise.all([
                    getDocs(collection(firestore, 'businesses')),
                    getDocs(query(collection(firestore, 'taxi_requests'), where('status', '==', 'completed'), where('liquidated', '==', false))),
                    getDocs(query(collection(firestore, 'payout_requests'), where('status', '==', 'pending')))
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

                const pendingPayouts = payoutSnapshot.docs.map(doc => doc.data());
                setPayoutRequests(pendingPayouts);

                const businessesWithBalanceData = businessesData.map(biz => ({
                    ...biz,
                    balance: businessBalances[biz.id] || 0,
                    hasPendingPayout: pendingPayouts.some(p => p.businessId === biz.id)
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

    const pendingCount = payoutRequests.length;

    return (
        <div className="h-full flex flex-col">
            {pendingCount > 0 && (
                 <Alert variant="default" className="mb-4 bg-primary/10 border-primary/20 text-primary">
                    <BellRing className="h-4 w-4 !text-primary" />
                    <AlertTitle>¡Nuevas Solicitudes de Pago!</AlertTitle>
                    <AlertDescription>
                        Hay {pendingCount} portería(s) esperando que proceses su pago.
                    </AlertDescription>
                </Alert>
            )}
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
                            <TableRow key={biz.id} className={biz.hasPendingPayout ? 'bg-primary/5' : ''}>
                                <TableCell className="font-medium flex items-center gap-2">
                                    {biz.name}
                                    {biz.hasPendingPayout && (
                                        <TooltipProvider>
                                            <Tooltip>
                                                <TooltipTrigger>
                                                    <Badge variant="default" className="whitespace-nowrap">
                                                        <BellRing className="h-3 w-3 mr-1" />
                                                        Pago solicitado
                                                    </Badge>
                                                </TooltipTrigger>
                                                <TooltipContent>
                                                    <p>Esta portería ha solicitado el retiro de su saldo.</p>
                                                </TooltipContent>
                                            </Tooltip>
                                        </TooltipProvider>
                                    )}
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

// Component for Payout Requests
function PayoutRequests() {
    const firestore = useFirestore();
    const { toast } = useToast();
    const [requests, setRequests] = useState<any[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [isClient, setIsClient] = useState(false);
    const [payingRequestId, setPayingRequestId] = useState<string | null>(null);

    // Pagination state
    const [pageIndex, setPageIndex] = useState(0);
    const [pageSize, setPageSize] = useState(5);

    const fetchRequests = async () => {
        if (!firestore) return;
        setIsLoading(true);
        try {
            const q = query(collection(firestore, 'payout_requests'), orderBy('requestTime', 'desc'));
            const querySnapshot = await getDocs(q);
            const data = querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
            setRequests(data);
        } catch (error: any) {
            console.error("Error fetching payout requests:", error);
            toast({
                variant: "destructive",
                title: "Error al cargar solicitudes de pago",
                description: error.message,
            });
        } finally {
            setIsLoading(false);
        }
    };

    useEffect(() => {
        fetchRequests();
    }, [firestore, toast]);
    
    useEffect(() => {
        setIsClient(true);
    }, []);

    const paginatedRequests = useMemo(() => {
        if (pageSize === -1) return requests;
        const start = pageIndex * pageSize;
        const end = start + pageSize;
        return requests.slice(start, end);
    }, [requests, pageIndex, pageSize]);

    const pageCount = useMemo(() => {
        if (pageSize === -1) return 1;
        if (requests.length === 0) return 0;
        return Math.ceil(requests.length / pageSize);
    }, [requests.length, pageSize]);

    const canPreviousPage = pageIndex > 0;
    const canNextPage = pageIndex < pageCount - 1;

    const nextPage = () => {
        if (canNextPage) setPageIndex(pageIndex + 1);
    };

    const previousPage = () => {
        if (canPreviousPage) setPageIndex(pageIndex - 1);
    };

    const handleMarkAsPaid = async (request: any) => {
        if (!firestore || payingRequestId) return;
        
        setPayingRequestId(request.id);
        const batch = writeBatch(firestore);

        try {
            const servicesToPayQuery = query(
                collection(firestore, 'taxi_requests'),
                where('businessId', '==', request.businessId),
                where('status', '==', 'completed'),
                where('liquidated', '==', false)
            );
            const servicesSnapshot = await getDocs(servicesToPayQuery);
            
            // Mark related services as liquidated
            servicesSnapshot.forEach(serviceDoc => {
                const serviceDocRef = doc(firestore, 'taxi_requests', serviceDoc.id);
                batch.update(serviceDocRef, { liquidated: true });
            });

            // Mark payout request as completed
            const requestDocRef = doc(firestore, 'payout_requests', request.id);
            batch.update(requestDocRef, { 
                status: 'completed',
                completionTime: serverTimestamp()
            });

            await batch.commit();

            toast({
                title: "Pago Procesado y Saldo Liquidado",
                description: `El saldo de ${request.businessName} ha sido reiniciado.`,
            });
            
            fetchRequests();

        } catch (error: any) {
            console.error("Error processing payout:", error);
            toast({
                variant: "destructive",
                title: "Error al procesar el pago",
                description: error.message || "No se pudo completar la operación.",
            });
        } finally {
            setPayingRequestId(null);
        }
    };

    if (isLoading) {
        return <div className="flex justify-center items-center p-8 h-64"><Loader2 className="h-6 w-6 animate-spin" /></div>;
    }

    return (
        <div className="h-full flex flex-col">
            <ScrollArea className="h-[400px] flex-1">
                <Table>
                    <TableHeader>
                        <TableRow>
                            <TableHead>Portería</TableHead>
                            <TableHead className="text-center">Fecha</TableHead>
                            <TableHead className="text-right">Monto</TableHead>
                            <TableHead className="text-center">Estado</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {paginatedRequests.map(req => (
                            <TableRow key={req.id}>
                                <TableCell className="font-medium">{req.businessName}</TableCell>
                                <TableCell className="text-xs text-muted-foreground text-center">
                                    {isClient && req.requestTime ? (
                                        <div className="leading-tight">
                                            <div>{format(req.requestTime.toDate(), 'dd/MM/yyyy')}</div>
                                            <div className="text-[10px] opacity-80">{format(req.requestTime.toDate(), 'hh:mm a')}</div>
                                        </div>
                                    ) : '...'}
                                </TableCell>
                                <TableCell className="text-right font-mono">{formatCurrency(req.amount)}</TableCell>
                                <TableCell className="text-center">
                                    {req.status === 'pending' ? (
                                        <Button size="sm" onClick={() => handleMarkAsPaid(req)} disabled={payingRequestId === req.id}>
                                            {payingRequestId === req.id ? (
                                                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                            ) : (
                                                <Check className="mr-2 h-4 w-4" />
                                            )}
                                            Pagar
                                        </Button>
                                    ) : (
                                        <Badge variant="secondary">Completado</Badge>
                                    )}
                                </TableCell>
                            </TableRow>
                        ))}
                        {requests.length === 0 && (
                            <TableRow>
                                <TableCell colSpan={4} className="h-24">
                                    No hay solicitudes de pago.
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
                totalRows={requests.length}
            />
        </div>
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
                <TabsList className="grid w-full grid-cols-3">
                    <TabsTrigger value="conductores">Conductores</TabsTrigger>
                    <TabsTrigger value="porterias">Porterías</TabsTrigger>
                    <TabsTrigger value="solicitudes">Pagos</TabsTrigger>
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
                 <TabsContent value="solicitudes" className="flex-1 mt-4 overflow-hidden">
                    <Card className="h-full flex flex-col">
                        <CardHeader>
                            <CardTitle>Pagos de Porterías</CardTitle>
                            <CardDescription>Revisa y procesa las solicitudes de pago pendientes.</CardDescription>
                        </CardHeader>
                        <CardContent className="flex-1 flex flex-col overflow-hidden">
                            <PayoutRequests />
                        </CardContent>
                    </Card>
                </TabsContent>
            </Tabs>
        </div>
    );
}

    
