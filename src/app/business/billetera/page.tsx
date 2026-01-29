"use client";

import { useState, useMemo, useEffect } from 'react';
import { useUser, useFirestore, useCollection, useMemoFirebase, addDocumentNonBlocking, useDoc } from '@/firebase';
import { collection, query, where, serverTimestamp, doc, orderBy } from 'firebase/firestore';
import { format } from 'date-fns';
import { es } from 'date-fns/locale';
import { Loader2, Wallet, Banknote, History, CheckCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';

import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ScrollArea } from '@/components/ui/scroll-area';
import { DataTablePagination } from '@/components/ui/data-table-pagination';
import { useToast } from '@/hooks/use-toast';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';

// Helper to format currency
const formatCurrency = (value: number) => {
    return new Intl.NumberFormat('es-CO', { 
        style: 'currency', 
        currency: 'COP', 
        minimumFractionDigits: 0 
    }).format(value);
};

export default function BilleteraPage() {
    const { user } = useUser();
    const firestore = useFirestore();
    const { toast } = useToast();

    const businessDocRef = useMemoFirebase(() => user ? doc(firestore, 'businesses', user.uid) : null, [firestore, user]);
    const { data: businessData } = useDoc(businessDocRef);

    const servicesQuery = useMemoFirebase(() =>
        user ? query(
            collection(firestore, 'taxi_requests'),
            where('businessId', '==', user.uid),
            where('status', '==', 'completed')
        ) : null,
        [user, firestore]
    );
    const { data: completedServices, isLoading: isLoadingServices } = useCollection(servicesQuery);
    
    const payoutsQuery = useMemoFirebase(() => 
        user ? query(
            collection(firestore, 'businesses', user.uid, 'payout_requests'), 
            orderBy('requestDate', 'desc')
        ) : null,
        [user, firestore]
    );
    const { data: payoutRequests, isLoading: isLoadingPayouts } = useCollection(payoutsQuery);
    
    const [isRequesting, setIsRequesting] = useState(false);
    const [isClient, setIsClient] = useState(false);

    useEffect(() => {
        setIsClient(true);
    }, []);

    const { totalEarnings, totalPaidOut, pendingAmount, availableBalance } = useMemo(() => {
        const totalEarnings = completedServices?.reduce((acc, service) => acc + (service.gateFee || 900), 0) || 0;
        
        const paid = payoutRequests?.filter(r => r.status === 'paid').reduce((acc, r) => acc + r.amount, 0) || 0;
        const pending = payoutRequests?.filter(r => r.status === 'pending').reduce((acc, r) => acc + r.amount, 0) || 0;
        
        const available = totalEarnings - paid - pending;

        return {
            totalEarnings,
            totalPaidOut: paid,
            pendingAmount: pending,
            availableBalance: available
        };

    }, [completedServices, payoutRequests]);

    const hasPendingRequest = useMemo(() => payoutRequests?.some(r => r.status === 'pending'), [payoutRequests]);

    const handleRequestPayout = () => {
        if (!user || !firestore || !businessData || availableBalance <= 0 || hasPendingRequest) {
            toast({
                variant: 'destructive',
                title: 'No se puede solicitar el pago',
                description: 'Asegúrate de tener saldo disponible y no tener una solicitud pendiente.'
            })
            return;
        }
        setIsRequesting(true);
        const payoutData = {
            businessId: user.uid,
            businessName: businessData.name,
            amount: availableBalance,
            requestDate: serverTimestamp(),
            status: 'pending'
        };

        const payoutColRef = collection(firestore, 'businesses', user.uid, 'payout_requests');
        addDocumentNonBlocking(payoutColRef, payoutData)
            .then(() => {
                toast({
                    title: 'Solicitud Enviada',
                    description: 'Tu solicitud de pago ha sido enviada para su revisión.'
                });
            })
            .catch((error: any) => {
                toast({
                    variant: 'destructive',
                    title: 'Error al solicitar pago',
                    description: error.message || 'Ocurrió un error inesperado.'
                });
            })
            .finally(() => {
                setIsRequesting(false);
            });
    }
    
    const sortedPayouts = useMemo(() => {
        if (!payoutRequests) return [];
        return [...payoutRequests].sort((a, b) => {
            const timeA = a.requestDate?.toDate()?.getTime() || 0;
            const timeB = b.requestDate?.toDate()?.getTime() || 0;
            return timeB - timeA;
        });
    }, [payoutRequests]);

    const isLoading = isLoadingServices || isLoadingPayouts;

    return (
        <div className="p-0 md:p-4 h-full flex flex-col space-y-6">
            <div className="space-y-1 px-4 md:px-0">
                <h1 className="text-2xl font-bold font-headline tracking-tight">Billetera</h1>
                <p className="text-muted-foreground">Consulta tu saldo y solicita tus pagos.</p>
            </div>
            
            <div className="px-4 md:px-0">
                <Card className="shadow-md">
                  <CardHeader>
                    <CardDescription>Saldo Disponible para Solicitar</CardDescription>
                    <CardTitle className="text-4xl font-bold font-headline tracking-tighter">
                      {isLoading ? <Loader2 className="h-8 w-8 mx-auto animate-spin" /> : formatCurrency(availableBalance)}
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                     <Button 
                        className="w-full" 
                        onClick={handleRequestPayout}
                        disabled={availableBalance <= 0 || hasPendingRequest || isRequesting || isLoading}
                     >
                         {isRequesting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Banknote className="mr-2 h-4 w-4" />}
                         {hasPendingRequest ? 'Solicitud Pendiente' : 'Solicitar Pago'}
                     </Button>
                     <div className="grid grid-cols-3 gap-2 text-center mt-4 pt-4 border-t">
                        <div>
                            <p className="text-xs text-muted-foreground">Ganancias</p>
                            <p className="text-sm font-bold">{formatCurrency(totalEarnings)}</p>
                        </div>
                         <div>
                            <p className="text-xs text-muted-foreground">Pendiente</p>
                            <p className="text-sm font-bold">{formatCurrency(pendingAmount)}</p>
                        </div>
                         <div>
                            <p className="text-xs text-muted-foreground">Pagado</p>
                            <p className="text-sm font-bold">{formatCurrency(totalPaidOut)}</p>
                        </div>
                     </div>
                  </CardContent>
                </Card>
            </div>

            <Card className="flex-1 flex flex-col overflow-hidden shadow-none md:shadow-sm border-none md:border">
                <CardHeader className="px-4 md:px-6">
                    <CardTitle className="flex items-center gap-2"><History className="h-5 w-5" /> Historial de Solicitudes de Pago</CardTitle>
                </CardHeader>
                <CardContent className="flex-1 flex flex-col overflow-hidden p-0 md:p-6 md:pt-0">
                    <ScrollArea className="flex-1">
                        <Table>
                            <TableHeader>
                                <TableRow>
                                    <TableHead>Fecha Solicitud</TableHead>
                                    <TableHead>Monto</TableHead>
                                    <TableHead>Estado</TableHead>
                                    <TableHead>Fecha de Pago</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {isLoading && (
                                    <TableRow>
                                        <TableCell colSpan={4} className="h-24 text-center">
                                            <Loader2 className="mx-auto h-6 w-6 animate-spin text-muted-foreground" />
                                        </TableCell>
                                    </TableRow>
                                )}
                                {!isLoading && sortedPayouts.length > 0 ? sortedPayouts.map(req => (
                                    <TableRow key={req.id}>
                                        <TableCell className="text-xs">
                                            {isClient && req.requestDate ? format(req.requestDate.toDate(), 'dd/MM/yy hh:mm a', { locale: es }) : '...'}
                                        </TableCell>
                                        <TableCell className="font-mono">{formatCurrency(req.amount)}</TableCell>
                                        <TableCell>
                                            <Badge variant={req.status === 'paid' ? 'success' : 'default'}>
                                                {req.status === 'paid' ? 'Pagado' : 'Pendiente'}
                                            </Badge>
                                        </TableCell>
                                        <TableCell className="text-xs">
                                             {isClient && req.paymentDate ? format(req.paymentDate.toDate(), 'dd/MM/yy', { locale: es }) : 'N/A'}
                                        </TableCell>
                                    </TableRow>
                                )) : !isLoading && (
                                    <TableRow>
                                        <TableCell colSpan={4} className="h-24 text-center">
                                            No has realizado solicitudes de pago.
                                        </TableCell>
                                    </TableRow>
                                )}
                            </TableBody>
                        </Table>
                    </ScrollArea>
                </CardContent>
            </Card>
        </div>
    );
}

    