
"use client";

import { useFirestore } from '@/firebase';
import { useToast } from '@/hooks/use-toast';
import { collection, query, where, getDocs } from 'firebase/firestore';
import { Loader2, Wallet, Car, CreditCard, DoorOpen } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useEffect, useState } from 'react';

const formatCurrency = (value: number) => {
    return new Intl.NumberFormat('es-CO', {
        style: 'currency',
        currency: 'COP',
        minimumFractionDigits: 0
    }).format(value);
};


function StatCard({ title, value, icon: Icon, isLoading }: { title: string, value: string | number, icon: React.ElementType, isLoading: boolean }) {
    return (
        <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">{title}</CardTitle>
                <Icon className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
                {isLoading ? (
                    <div className="h-8 w-8 flex items-center justify-center">
                        <Loader2 className="h-6 w-6 animate-spin" />
                    </div>
                ) : (
                    <div className="text-2xl font-bold">{value}</div>
                )}
            </CardContent>
        </Card>
    )
}

export default function AdminDashboardPage() {
    const firestore = useFirestore();
    const { toast } = useToast();
    const [stats, setStats] = useState({
        totalNetProfit: 0,
        netServiceProfit: 0,
        totalRecharges: 0,
        paymentsToBusinesses: 0,
    });
    const [isLoading, setIsLoading] = useState(true);

    useEffect(() => {
        async function fetchStats() {
            if (!firestore) return;
            setIsLoading(true);
            try {
                // 1. Fetch completed services to calculate service profit and business payments
                const requestsQuery = query(collection(firestore, 'taxi_requests'), where('status', '==', 'completed'));
                const requestsSnap = await getDocs(requestsQuery);
                const completedServices = requestsSnap.docs.map(doc => doc.data());

                let totalPlatformCommission = 0;
                let totalGateFee = 0;
                
                completedServices.forEach(service => {
                    // Fallback to 0 if fields don't exist
                    totalPlatformCommission += service.platformCommission || 0;
                    totalGateFee += service.gateFee || 900; // Use 900 as fallback
                });

                const netServiceProfit = totalPlatformCommission - totalGateFee;
                const paymentsToBusinesses = totalGateFee;

                // 2. Fetch driver transactions to calculate total recharges
                const driversSnap = await getDocs(collection(firestore, 'taxi_drivers'));
                let totalRecharges = 0;
                
                const transactionPromises = driversSnap.docs.map(driverDoc => {
                    // We only sum positive transactions, which represent recharges
                    const transactionsQuery = query(collection(firestore, `taxi_drivers/${driverDoc.id}/transactions`), where('amount', '>', 0));
                    return getDocs(transactionsQuery);
                });
                
                const transactionSnapshots = await Promise.all(transactionPromises);

                transactionSnapshots.forEach(snapshot => {
                    snapshot.forEach(doc => {
                        totalRecharges += doc.data().amount;
                    });
                });
                
                // 3. Calculate total net profit
                const totalNetProfit = netServiceProfit + totalRecharges;
                
                setStats({
                    totalNetProfit,
                    netServiceProfit,
                    totalRecharges,
                    paymentsToBusinesses,
                });

            } catch (error: any) {
                console.error("Error fetching admin stats:", error);
                 toast({
                    variant: "destructive",
                    title: "Error al cargar estadísticas",
                    description: error.message,
                });
            } finally {
                setIsLoading(false);
            }
        }

        fetchStats();
    }, [firestore, toast]);


    return (
        <div className="p-4 space-y-4">
            <div className="space-y-1">
                <h1 className="text-2xl font-bold font-headline tracking-tight">Panel de Ganancias</h1>
                <p className="text-muted-foreground">Un resumen financiero de la actividad de la plataforma.</p>
            </div>
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
                <StatCard title="Ganancia Total Neta" value={formatCurrency(stats.totalNetProfit)} icon={Wallet} isLoading={isLoading} />
                <StatCard title="Ganancia Neta por Servicios" value={formatCurrency(stats.netServiceProfit)} icon={Car} isLoading={isLoading} />
                <StatCard title="Ganancia por Recargas" value={formatCurrency(stats.totalRecharges)} icon={CreditCard} isLoading={isLoading} />
                <StatCard title="Pagos a Porterías" value={formatCurrency(stats.paymentsToBusinesses)} icon={DoorOpen} isLoading={isLoading} />
            </div>

             <div className="pt-4">
                <Card>
                    <CardHeader>
                        <CardTitle>Desglose de la Lógica de Negocio</CardTitle>
                    </CardHeader>
                    <CardContent className="text-sm text-muted-foreground space-y-2">
                        <p><span className="font-semibold text-foreground">Ganancia Neta por Servicios</span> = (Suma de Comisión por Servicio) - (Suma de Pagos a Porterías)</p>
                        <p><span className="font-semibold text-foreground">Pagos a Porterías</span> = (Número de Servicios Completados) x $900</p>
                        <p><span className="font-semibold text-foreground">Ganancia por Recargas</span> = Suma de todas las recargas de saldo de los conductores.</p>
                        <p className="font-bold pt-2 text-foreground">Ganancia Total Neta = (Ganancia Neta por Servicios) + (Ganancia por Recargas)</p>
                    </CardContent>
                </Card>
             </div>
        </div>
    );
}

    