
"use client";

import { useMemo, useState, useEffect } from 'react';
import { useUser, useFirestore, useDoc, useMemoFirebase, useCollection, updateDocumentNonBlocking } from '@/firebase';
import { collection, query, where, doc, serverTimestamp, onSnapshot, addDoc, updateDoc, orderBy } from 'firebase/firestore';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Wallet, Loader2, Banknote, Send, History } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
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
import { format } from 'date-fns';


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

    // Business data
    const businessDocRef = useMemoFirebase(() => user ? doc(firestore, 'businesses', user.uid) : null, [firestore, user]);
    const { data: businessData, isLoading: isLoadingBusiness } = useDoc(businessDocRef);

    // Balance calculation data
    const [currentBalance, setCurrentBalance] = useState(0);
    const [isLoadingBalance, setIsLoadingBalance] = useState(true);

    // Payout requests data
    const payoutRequestsQuery = useMemoFirebase(() => 
        user ? query(collection(firestore, 'payout_requests'), where('businessId', '==', user.uid), orderBy('requestTimestamp', 'desc')) : null
    , [firestore, user]);
    const { data: payoutRequests, isLoading: isLoadingPayouts } = useCollection(payoutRequestsQuery);

    const [isRequestingPayout, setIsRequestingPayout] = useState(false);
    const [showConfirmDialog, setShowConfirmDialog] = useState(false);

    // Memoize pending and paid requests
    const pendingPayout = useMemo(() => payoutRequests?.find(p => p.status === 'pending'), [payoutRequests]);
    const paidPayouts = useMemo(() => payoutRequests?.filter(p => p.status === 'paid'), [payoutRequests]);

    // Effect to calculate current balance
    useEffect(() => {
        if (!user || !firestore || isLoadingBusiness) {
            setIsLoadingBalance(false);
            return;
        };

        setIsLoadingBalance(true);

        const queryConstraints = [
            where('businessId', '==', user.uid),
            where('status', '==', 'completed')
        ];
        if (businessData?.lastPayoutRequestTimestamp) {
            queryConstraints.push(where('requestTime', '>', businessData.lastPayoutRequestTimestamp));
        }

        const q = query(collection(firestore, 'taxi_requests'), ...queryConstraints);
        
        const unsubscribe = onSnapshot(q, (querySnapshot) => {
            let balance = 0;
            const fee = businessData?.gateFee ?? 900;
            querySnapshot.forEach(doc => {
                const serviceFee = doc.data().gateFee !== undefined ? doc.data().gateFee : fee;
                balance += serviceFee;
            });
            setCurrentBalance(balance);
            setIsLoadingBalance(false);
        }, (error) => {
            console.error("Error fetching services for balance:", error);
            toast({ variant: "destructive", title: "Error al calcular saldo" });
            setIsLoadingBalance(false);
        });

        return () => unsubscribe();
    }, [user, firestore, toast, businessData, isLoadingBusiness]);

    const handlePayoutRequest = () => {
        if (currentBalance <= 0) {
            toast({
                variant: 'destructive',
                title: 'No hay saldo para solicitar',
                description: 'Debes tener un saldo mayor a $0 para solicitar un pago.',
            });
            return;
        }
        setShowConfirmDialog(true);
    };

    const confirmPayoutRequest = async () => {
        if (!user || !firestore || !businessData) return;
        
        setIsRequestingPayout(true);
        setShowConfirmDialog(false);

        const periodStartTime = businessData.lastPayoutRequestTimestamp || null;
        const periodEndTime = new Date();

        const newPayoutRequest = {
            businessId: user.uid,
            businessName: businessData.name,
            amount: currentBalance,
            status: 'pending',
            requestTimestamp: serverTimestamp(),
            periodStart: periodStartTime,
            periodEnd: periodEndTime,
        };
        
        try {
            const payoutCollectionRef = collection(firestore, 'payout_requests');
            await addDoc(payoutCollectionRef, newPayoutRequest);

            const businessDocRef = doc(firestore, 'businesses', user.uid);
            await updateDoc(businessDocRef, {
                lastPayoutRequestTimestamp: periodEndTime 
            });

            toast({
                title: 'Solicitud Enviada',
                description: 'Tu solicitud de pago ha sido enviada al administrador.',
            });

        } catch (e: any) {
            console.error("Payout request error: ", e);
            toast({
                variant: 'destructive',
                title: 'Error al solicitar pago',
                description: e.message || 'Ocurrió un problema. Inténtalo de nuevo.',
            });
        } finally {
            setIsRequestingPayout(false);
        }
    };

    const isLoading = isLoadingBusiness || isLoadingBalance || isLoadingPayouts;

    return (
        <div className="p-4 h-full flex flex-col space-y-6">
            <Card className="shadow-lg">
              <CardHeader>
                <CardDescription className="flex items-center justify-between">
                    <span>Saldo Actual (para cobrar)</span>
                     {isLoading && <Loader2 className="h-4 w-4 animate-spin" />}
                </CardDescription>
                <CardTitle className="text-4xl font-bold font-headline tracking-tighter">
                  {formatCurrency(currentBalance)}
                </CardTitle>
              </CardHeader>
              <CardContent>
                 <Button className="w-full" onClick={handlePayoutRequest} disabled={currentBalance <= 0 || !!pendingPayout || isRequestingPayout}>
                    {isRequestingPayout ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Send className="mr-2 h-4 w-4" />}
                    Solicitar Pago de Saldo
                </Button>
                {!!pendingPayout && <p className="text-xs text-muted-foreground text-center mt-2">Ya tienes una solicitud de pago pendiente.</p>}
              </CardContent>
            </Card>

            <Tabs defaultValue="pending" className="flex-1">
                <TabsList className="grid w-full grid-cols-2">
                    <TabsTrigger value="pending">Solicitud Pendiente</TabsTrigger>
                    <TabsTrigger value="history">Historial de Pagos</TabsTrigger>
                </TabsList>
                <TabsContent value="pending" className="mt-4">
                     <Card>
                        <CardHeader>
                            <CardTitle className="flex items-center gap-2">
                                <Wallet className="h-5 w-5" />
                                Pago Pendiente
                            </CardTitle>
                            <CardDescription>
                                Esta es tu solicitud de pago actual que está esperando aprobación del administrador.
                            </CardDescription>
                        </CardHeader>
                        <CardContent>
                            {isLoadingPayouts ? <Loader2 className="h-5 w-5 animate-spin" /> : pendingPayout ? (
                                <div className="space-y-3">
                                    <div className="flex justify-between items-center">
                                        <span className="text-muted-foreground">Monto</span>
                                        <span className="font-bold text-lg">{formatCurrency(pendingPayout.amount)}</span>
                                    </div>
                                    <div className="flex justify-between items-center">
                                        <span className="text-muted-foreground">Fecha de Solicitud</span>
                                        <span className="text-sm">{pendingPayout.requestTimestamp ? format(pendingPayout.requestTimestamp.toDate(), 'dd MMM, yyyy') : '...'}</span>
                                    </div>
                                     <div className="flex justify-between items-center">
                                        <span className="text-muted-foreground">Estado</span>
                                        <Badge variant="default">Pendiente</Badge>
                                    </div>
                                </div>
                            ) : (
                                <p className="text-center text-sm text-muted-foreground py-4">No tienes solicitudes de pago pendientes.</p>
                            )}
                        </CardContent>
                    </Card>
                </TabsContent>
                 <TabsContent value="history" className="mt-4">
                     <Card>
                        <CardHeader>
                             <CardTitle className="flex items-center gap-2">
                                <History className="h-5 w-5" />
                                Historial
                            </CardTitle>
                            <CardDescription>
                                Aquí puedes ver un registro de todos los pagos que te hemos realizado.
                            </CardDescription>
                        </CardHeader>
                        <CardContent>
                            {isLoadingPayouts ? <Loader2 className="h-5 w-5 animate-spin" /> : (
                                <Table>
                                    <TableHeader>
                                        <TableRow>
                                            <TableHead>Fecha Pago</TableHead>
                                            <TableHead className="text-right">Monto</TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {paidPayouts && paidPayouts.length > 0 ? paidPayouts.map(payout => (
                                            <TableRow key={payout.id}>
                                                <TableCell>{payout.paymentTimestamp ? format(payout.paymentTimestamp.toDate(), 'dd MMM, yyyy') : 'N/A'}</TableCell>
                                                <TableCell className="text-right font-medium">{formatCurrency(payout.amount)}</TableCell>
                                            </TableRow>
                                        )) : (
                                            <TableRow>
                                                <TableCell colSpan={2} className="text-center h-24">No tienes pagos anteriores.</TableCell>
                                            </TableRow>
                                        )}
                                    </TableBody>
                                </Table>
                            )}
                        </CardContent>
                    </Card>
                </TabsContent>
            </Tabs>
             <AlertDialog open={showConfirmDialog} onOpenChange={setShowConfirmDialog}>
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>¿Confirmar solicitud de pago?</AlertDialogTitle>
                        <AlertDialogDescription>
                            Se enviará una solicitud por un total de <span className="font-bold">{formatCurrency(currentBalance)}</span>. Una vez enviada, tu saldo actual se reiniciará a $0.
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel>Cancelar</AlertDialogCancel>
                        <AlertDialogAction onClick={confirmPayoutRequest}>Sí, solicitar pago</AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </div>
    );
}
    