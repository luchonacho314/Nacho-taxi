
"use client";

import { useState, useMemo, useEffect } from 'react';
import { useUser, useFirestore, useCollection, useMemoFirebase, useDoc } from '@/firebase';
import { collection, query, where, orderBy, doc, serverTimestamp, writeBatch } from 'firebase/firestore';
import { format } from 'date-fns';
import { es } from 'date-fns/locale';
import { Loader2, Wallet, History, CheckCircle, Send, BellRing } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useToast } from '@/hooks/use-toast';

import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ScrollArea } from '@/components/ui/scroll-area';
import { DataTablePagination } from '@/components/ui/data-table-pagination';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";


// Helper to format currency
const formatCurrency = (value: number) => {
    return new Intl.NumberFormat('es-CO', { 
        style: 'currency', 
        currency: 'COP', 
        minimumFractionDigits: 0 
    }).format(value);
};

function PaymentNotifications() {
    const { user } = useUser();
    const firestore = useFirestore();

    const notificationsQuery = useMemoFirebase(() => 
        user ? query(
            collection(firestore, 'payment_notifications'),
            where('businessId', '==', user.uid),
            orderBy('sentAt', 'desc')
        ) : null
    , [user, firestore]);
    const { data: notifications, isLoading } = useCollection(notificationsQuery);

    return (
        <AccordionItem value="item-2">
            <AccordionTrigger className="hover:no-underline p-0">
                 <CardHeader className="flex-1 flex-row items-center p-4 md:p-6">
                    <div className="text-left">
                        <CardTitle className="flex items-center gap-2 text-base md:text-xl"><BellRing className="h-5 w-5" /> Notificaciones de Pago</CardTitle>
                        <CardDescription className="pt-1">Pulsa para ver los pagos informados por el administrador.</CardDescription>
                    </div>
                </CardHeader>
            </AccordionTrigger>
            <AccordionContent>
                <div className="flex-1 flex flex-col overflow-hidden px-4 pb-4 md:p-6 md:pt-0">
                    <ScrollArea className="h-72">
                        <div className="space-y-3">
                        {isLoading && <div className="text-center p-4"><Loader2 className="h-6 w-6 animate-spin mx-auto text-muted-foreground" /></div>}
                        {!isLoading && notifications && notifications.length > 0 ? (
                            notifications.map(notif => (
                                <Card key={notif.id} className="bg-muted/50">
                                    <CardContent className="p-3">
                                        <p className="font-semibold flex items-center gap-2">💰 Pago Realizado</p>
                                        <div className="mt-2 text-sm space-y-1">
                                            <p><span className="font-medium">Monto:</span> {formatCurrency(notif.amount)}</p>
                                            <p><span className="font-medium">Fecha de pago:</span> {format(new Date(notif.paymentDate + 'T00:00:00'), 'dd/MM/yyyy', { locale: es })}</p>
                                        </div>
                                         <p className="text-xs text-muted-foreground text-right mt-2">
                                            Recibido: {notif.sentAt ? format(notif.sentAt.toDate(), "dd/MM/yy HH:mm") : '...'}
                                         </p>
                                    </CardContent>
                                </Card>
                            ))
                        ) : !isLoading && (
                            <div className="text-center text-muted-foreground py-10">
                                <p>No tienes notificaciones de pago.</p>
                            </div>
                        )}
                        </div>
                    </ScrollArea>
                </div>
            </AccordionContent>
        </AccordionItem>
    );
}

export default function BilleteraPage() {
    const { user } = useUser();
    const firestore = useFirestore();
    const { toast } = useToast();

    const [isClient, setIsClient] = useState(false);
    const [showRequestDialog, setShowRequestDialog] = useState(false);
    const [isRequestingPayment, setIsRequestingPayment] = useState(false);

    // Fetch business profile data (needed for bank details)
    const businessDocRef = useMemoFirebase(() => 
        user ? doc(firestore, 'businesses', user.uid) : null
    , [user, firestore]);
    const { data: businessData, isLoading: isLoadingBusiness } = useDoc(businessDocRef);

    // Query for earnings that contribute to the current balance (unpaid)
    const unpaidEarningsQuery = useMemoFirebase(() =>
        user ? query(
            collection(firestore, 'businesses', user.uid, 'earnings_history'),
            where('paidOut', '==', false)
        ) : null,
        [user, firestore]
    );
    const { data: unpaidEarnings, isLoading: isLoadingEarnings } = useCollection(unpaidEarningsQuery);
    
    // Query for the full history of all earnings
    const historyEarningsQuery = useMemoFirebase(() =>
        user ? query(
            collection(firestore, 'businesses', user.uid, 'earnings_history'),
            orderBy('completionTime', 'desc')
        ) : null,
        [user, firestore]
    );
    const { data: historyEarnings, isLoading: isLoadingHistory } = useCollection(historyEarningsQuery);


    // Fetch pending payment requests to disable button if one exists
    const pendingRequestsQuery = useMemoFirebase(() =>
        user ? query(
            collection(firestore, 'payment_requests'),
            where('businessId', '==', user.uid),
            where('status', '==', 'pending')
        ) : null,
        [user, firestore]
    );
    const { data: pendingRequests, isLoading: isLoadingPending } = useCollection(pendingRequestsQuery);
    const hasPendingRequest = useMemo(() => pendingRequests && pendingRequests.length > 0, [pendingRequests]);

    useEffect(() => {
        setIsClient(true);
    }, []);

    const totalEarnings = useMemo(() => {
        return unpaidEarnings?.reduce((acc, earning) => acc + (earning.gateFee || 0), 0) || 0;
    }, [unpaidEarnings]);
    
    // Pagination state for earnings history
    const [pageIndex, setPageIndex] = useState(0);
    const [pageSize, setPageSize] = useState(10);
    
    const paginatedEarnings = useMemo(() => {
        if (!historyEarnings) return [];
        if (pageSize === -1) return historyEarnings;
        const start = pageIndex * pageSize;
        const end = start + pageSize;
        return historyEarnings.slice(start, end);
    }, [historyEarnings, pageIndex, pageSize]);

    const pageCount = useMemo(() => {
        if (!historyEarnings) return 0;
        if (pageSize === -1) return 1;
        return Math.ceil(historyEarnings.length / pageSize);
    }, [historyEarnings, pageSize]);

    const canPreviousPage = pageIndex > 0;
    const canNextPage = pageIndex < pageCount - 1;

    const nextPage = () => {
        if (canNextPage) setPageIndex(pageIndex + 1);
    };

    const previousPage = () => {
        if (canPreviousPage) setPageIndex(pageIndex - 1);
    };

    const handleRequestPayment = async () => {
        if (!firestore || !user || !businessData || totalEarnings <= 0 || !unpaidEarnings || unpaidEarnings.length === 0) {
            toast({
                variant: "destructive",
                title: "Error",
                description: "No se puede solicitar el pago. Verifica tu saldo y que tus datos bancarios estén completos."
            });
            return;
        }

        setIsRequestingPayment(true);
        
        try {
            const batch = writeBatch(firestore);

            // 1. Create the PaymentRequest document
            const paymentRequestRef = doc(collection(firestore, 'payment_requests'));
            const paymentRequestData = {
                id: paymentRequestRef.id,
                businessId: user.uid,
                businessName: businessData.name,
                amount: totalEarnings,
                status: 'pending',
                requestedAt: serverTimestamp(),
                bankAccount: businessData.bankAccount || 'N/A',
                bankName: businessData.bankName || 'N/A',
                accountHolder: businessData.accountHolder || 'N/A',
                accountType: businessData.accountType || 'N/A',
            };
            batch.set(paymentRequestRef, paymentRequestData);

            // 2. Mark all unpaid earnings as paid out
            unpaidEarnings.forEach(earning => {
                const earningRef = doc(firestore, 'businesses', user.uid, 'earnings_history', earning.id);
                batch.update(earningRef, { paidOut: true });
            });

            // 3. Commit the batch
            await batch.commit();
            
            toast({
                title: "Solicitud Enviada",
                description: "Tu solicitud de pago ha sido enviada. El administrador la procesará pronto."
            });

        } catch (error: any) {
            console.error("Error creating payment request:", error);
            toast({
                variant: "destructive",
                title: "Error al solicitar",
                description: error.message || "No se pudo enviar tu solicitud."
            });
        } finally {
            setIsRequestingPayment(false);
            setShowRequestDialog(false);
        }
    };

    const isLoading = isLoadingEarnings || isLoadingBusiness || isLoadingPending || isLoadingHistory;
    const isPaymentInfoMissing = !businessData?.bankAccount || !businessData?.bankName || !businessData?.accountHolder || !businessData?.accountType;

    return (
        <div className="p-0 md:p-4 h-full flex flex-col space-y-6">
            <div className="space-y-1 px-4 md:px-0">
                <h1 className="text-2xl font-bold font-headline tracking-tight">Billetera</h1>
                <p className="text-muted-foreground">Consulta tu saldo acumulado y solicita tu pago.</p>
            </div>
            
            <div className="px-4 md:px-0">
                <Card className="shadow-md">
                  <CardHeader>
                    <CardDescription>Saldo Actual</CardDescription>
                    <CardTitle className="text-4xl font-bold font-headline tracking-tighter">
                      {isLoadingEarnings ? <Loader2 className="h-8 w-8 mx-auto animate-spin" /> : formatCurrency(totalEarnings)}
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    {hasPendingRequest ? (
                         <Alert variant="default" className="bg-blue-50 border-blue-200 dark:bg-blue-950 dark:border-blue-800">
                           <CheckCircle className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                           <AlertTitle className="text-blue-800 dark:text-blue-300">Solicitud Pendiente</AlertTitle>
                           <AlertDescription className="text-blue-700 dark:text-blue-400">
                            Ya tienes una solicitud de pago en proceso. Te notificaremos cuando se complete.
                           </AlertDescription>
                         </Alert>
                    ) : isPaymentInfoMissing ? (
                        <Alert variant="destructive">
                           <AlertTitle>Información Bancaria Incompleta</AlertTitle>
                           <AlertDescription>
                            Para solicitar un pago, tus datos bancarios deben estar registrados. Contacta a un administrador para que los agregue.
                           </AlertDescription>
                         </Alert>
                    ) : (
                        <Button 
                            className="w-full" 
                            onClick={() => setShowRequestDialog(true)}
                            disabled={totalEarnings <= 0 || isLoading}
                        >
                           <Send className="mr-2 h-4 w-4" />
                           Solicitar Pago
                        </Button>
                    )}
                  </CardContent>
                </Card>
            </div>

            <Accordion type="single" collapsible className="w-full px-4 md:px-0">
                <Card className="shadow-none md:shadow-sm border-none md:border">
                    <AccordionItem value="item-1">
                        <AccordionTrigger className="hover:no-underline p-0">
                             <CardHeader className="flex-1 flex-row items-center p-4 md:p-6">
                                <div className="text-left">
                                    <CardTitle className="flex items-center gap-2 text-base md:text-xl"><History className="h-5 w-5" /> Historial de Ganancias</CardTitle>
                                    <CardDescription className="pt-1">Pulsa para ver los servicios completados.</CardDescription>
                                </div>
                            </CardHeader>
                        </AccordionTrigger>
                        <AccordionContent>
                           <div className="flex-1 flex flex-col overflow-hidden px-0 pb-2 md:p-6 md:pt-0">
                                <ScrollArea className="flex-1 h-96">
                                    <Table>
                                        <TableHeader>
                                            <TableRow>
                                                <TableHead>Fecha</TableHead>
                                                <TableHead>Conductor</TableHead>
                                                <TableHead className="text-right">Ganancia</TableHead>
                                            </TableRow>
                                        </TableHeader>
                                        <TableBody>
                                            {isLoadingHistory && (
                                                <TableRow>
                                                    <TableCell colSpan={3} className="h-24 text-center">
                                                        <Loader2 className="mx-auto h-6 w-6 animate-spin text-muted-foreground" />
                                                    </TableCell>
                                                </TableRow>
                                            )}
                                            {!isLoadingHistory && paginatedEarnings.length > 0 ? paginatedEarnings.map(earning => (
                                                <TableRow key={earning.id}>
                                                    <TableCell className="text-xs">
                                                        {isClient && earning.completionTime ? format(earning.completionTime.toDate(), 'dd/MM/yy hh:mm a', { locale: es }) : '...'}
                                                    </TableCell>
                                                    <TableCell>
                                                        <p className="font-medium">{earning.driverName}</p>
                                                        <p className="text-xs text-muted-foreground">{earning.driverVehiclePlate}</p>
                                                    </TableCell>
                                                    <TableCell className="text-right font-mono font-semibold text-green-600">
                                                        {formatCurrency(earning.gateFee || 0)}
                                                    </TableCell>
                                                </TableRow>
                                            )) : !isLoadingHistory && (
                                                <TableRow>
                                                    <TableCell colSpan={3} className="h-24 text-center">
                                                        Aún no tienes ganancias registradas.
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
                                    totalRows={historyEarnings?.length || 0}
                                />
                            </div>
                        </AccordionContent>
                    </AccordionItem>
                    <PaymentNotifications />
                </Card>
            </Accordion>

            <AlertDialog open={showRequestDialog} onOpenChange={setShowRequestDialog}>
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>Confirmar Solicitud de Pago</AlertDialogTitle>
                        <AlertDialogDescription>
                            Se solicitará el pago de tu saldo actual de <span className="font-bold">{formatCurrency(totalEarnings)}</span> a la cuenta bancaria registrada. Esta acción no se puede deshacer.
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel disabled={isRequestingPayment}>Cancelar</AlertDialogCancel>
                        <AlertDialogAction onClick={handleRequestPayment} disabled={isRequestingPayment}>
                            {isRequestingPayment && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                            Sí, solicitar pago
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </div>
    );
}
