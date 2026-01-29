
"use client";

import { useState, useEffect, useMemo } from 'react';
import { useFirestore, addDocumentNonBlocking, updateDocumentNonBlocking, useCollection, useMemoFirebase } from '@/firebase';
import { collection, getDocs, query, where, serverTimestamp, doc, orderBy, limit, writeBatch, collectionGroup } from 'firebase/firestore';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { format } from 'date-fns';
import { es } from 'date-fns/locale';

import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Loader2, PlusCircle, BellRing, Check, Banknote } from 'lucide-react';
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
                    getDocs(query(collection(firestore, 'taxi_requests'), where('status', '==', 'completed')))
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

function PayoutRequests() {
    const firestore = useFirestore();
    const { toast } = useToast();
    const payoutRequestsQuery = useMemoFirebase(() => 
        firestore ? query(collectionGroup(firestore, 'payout_requests'), orderBy('requestDate', 'desc')) : null
    , [firestore]);
    
    const { data: requests, isLoading } = useCollection(payoutRequestsQuery);
    const [isUpdating, setIsUpdating] = useState<string | null>(null);

    const handleMarkAsPaid = (req: any) => {
        if (!firestore) return;
        setIsUpdating(req.id);
        const requestDocRef = doc(firestore, 'businesses', req.businessId, 'payout_requests', req.id);
        updateDocumentNonBlocking(requestDocRef, {
            status: 'paid',
            paymentDate: serverTimestamp()
        });
        toast({ title: 'Pago Actualizado', description: 'La solicitud ha sido marcada como pagada.' });
        // Optimistic update will be handled by the real-time listener
        setIsUpdating(null);
    }
    
    const getStatusVariant = (status: string) => {
        switch (status) {
            case 'paid': return 'success';
            case 'pending': return 'default';
            default: return 'outline';
        }
    }

    if (isLoading) {
        return <div className="flex justify-center items-center p-8 h-64"><Loader2 className="h-6 w-6 animate-spin" /></div>;
    }

    return (
         <div className="h-full flex flex-col">
            <ScrollArea className="flex-1">
                <Table>
                    <TableHeader>
                        <TableRow>
                            <TableHead>Portería</TableHead>
                            <TableHead>Monto</TableHead>
                            <TableHead>Fecha Solicitud</TableHead>
                            <TableHead>Estado</TableHead>
                            <TableHead className="text-right">Acción</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {requests && requests.map(req => (
                            <TableRow key={req.id}>
                                <TableCell className="font-medium">{req.businessName}</TableCell>
                                <TableCell>{formatCurrency(req.amount)}</TableCell>
                                <TableCell>{req.requestDate ? format(req.requestDate.toDate(), "dd/MM/yyyy") : '...'}</TableCell>
                                <TableCell>
                                    <Badge variant={getStatusVariant(req.status)}>
                                        {req.status === 'pending' ? 'Pendiente' : 'Pagado'}
                                    </Badge>
                                </TableCell>
                                <TableCell className="text-right">
                                    {req.status === 'pending' && (
                                        <Button 
                                            size="sm" 
                                            onClick={() => handleMarkAsPaid(req)}
                                            disabled={isUpdating === req.id}
                                        >
                                            {isUpdating === req.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
                                            <span className="ml-2 hidden sm:inline">Marcar como Pagado</span>
                                        </Button>
                                    )}
                                     {req.status === 'paid' && req.paymentDate &&(
                                         <span className="text-xs text-muted-foreground">
                                             {format(req.paymentDate.toDate(), "dd/MM/yyyy")}
                                         </span>
                                    )}
                                </TableCell>
                            </TableRow>
                        ))}
                         {!requests || requests.length === 0 && (
                             <TableRow>
                                <TableCell colSpan={5} className="h-24 text-center">
                                    No hay solicitudes de pago.
                                </TableCell>
                            </TableRow>
                        )}
                    </TableBody>
                </Table>
            </ScrollArea>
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
                    <TabsTrigger value="solicitudes">Solicitudes de Pago</TabsTrigger>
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
                            <CardTitle>Solicitudes de Pago de Porterías</CardTitle>
                            <CardDescription>Gestiona las solicitudes de pago de las porterías.</CardDescription>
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

    