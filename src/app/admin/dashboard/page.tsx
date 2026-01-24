
"use client";

import { useFirestore } from '@/firebase';
import { useToast } from '@/hooks/use-toast';
import { collection, query, where, getDocs } from 'firebase/firestore';
import { 
    Loader2, 
    Wallet, 
    CreditCard, 
    DoorOpen,
    Building,
    Users,
    UserCheck,
    Send,
    Clock,
    XCircle,
    TrendingUp
} from 'lucide-react';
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
                    <div className="h-8 flex items-center">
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
        // Financial
        totalNetProfit: 0,
        netServiceProfit: 0,
        totalRecharges: 0,
        paymentsToBusinesses: 0,
        // Operational
        totalBusinesses: 0,
        totalDrivers: 0,
        activeDrivers: 0,
        totalServices: 0,
        ongoingServices: 0,
        cancelledServices: 0,
    });
    const [isLoading, setIsLoading] = useState(true);

    useEffect(() => {
        async function fetchStats() {
            if (!firestore) return;
            setIsLoading(true);
            try {
                // 1. Fetch all necessary collections in parallel for efficiency
                const [
                    businessesSnap,
                    driversSnap,
                    requestsSnap,
                ] = await Promise.all([
                    getDocs(collection(firestore, 'businesses')),
                    getDocs(collection(firestore, 'taxi_drivers')),
                    getDocs(collection(firestore, 'taxi_requests')),
                ]);

                // 2. Process drivers data
                const totalDrivers = driversSnap.size;
                const activeDrivers = driversSnap.docs.filter(doc => doc.data().available === true).length;
                
                // 3. Process businesses data
                const totalBusinesses = businessesSnap.size;

                // 4. Process requests data
                const allRequests = requestsSnap.docs.map(doc => doc.data());
                const totalServices = requestsSnap.size;
                const ongoingServices = allRequests.filter(r => ['accepted', 'arrived', 'started'].includes(r.status)).length;
                const cancelledServices = allRequests.filter(r => r.status === 'cancelled').length;
                const completedServices = allRequests.filter(r => r.status === 'completed');
                
                // 5. Calculate service-based financials
                let totalPlatformCommission = 0;
                let totalGateFee = 0;
                
                completedServices.forEach(service => {
                    totalPlatformCommission += service.platformCommission || 0;
                    totalGateFee += service.gateFee || 900;
                });

                const netServiceProfit = totalPlatformCommission - totalGateFee;
                const paymentsToBusinesses = totalGateFee;

                // 6. Fetch driver recharges
                let totalRecharges = 0;
                const transactionPromises = driversSnap.docs.map(driverDoc => {
                    const transactionsQuery = query(collection(firestore, `taxi_drivers/${driverDoc.id}/transactions`), where('amount', '>', 0));
                    return getDocs(transactionsQuery);
                });
                const transactionSnapshots = await Promise.all(transactionPromises);
                transactionSnapshots.forEach(snapshot => {
                    snapshot.forEach(doc => {
                        totalRecharges += doc.data().amount;
                    });
                });
                
                // 7. Calculate total net profit
                const totalNetProfit = netServiceProfit + totalRecharges;
                
                setStats({
                    totalNetProfit,
                    netServiceProfit,
                    totalRecharges,
                    paymentsToBusinesses,
                    totalBusinesses,
                    totalDrivers,
                    activeDrivers,
                    totalServices,
                    ongoingServices,
                    cancelledServices,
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
                <h1 className="text-2xl font-bold font-headline tracking-tight">Dashboard Principal</h1>
                <p className="text-muted-foreground">Visión general de las métricas operativas y financieras de la plataforma.</p>
            </div>
            <div className="grid gap-4 grid-cols-2 md:grid-cols-3 lg:grid-cols-5">
                {/* Financial KPIs */}
                <StatCard title="Ganancia Total Neta" value={formatCurrency(stats.totalNetProfit)} icon={Wallet} isLoading={isLoading} />
                <StatCard title="Ganancia Neta Servicios" value={formatCurrency(stats.netServiceProfit)} icon={TrendingUp} isLoading={isLoading} />
                <StatCard title="Ganancia por Recargas" value={formatCurrency(stats.totalRecharges)} icon={CreditCard} isLoading={isLoading} />
                <StatCard title="Pagos a Porterías" value={formatCurrency(stats.paymentsToBusinesses)} icon={DoorOpen} isLoading={isLoading} />
                
                {/* Operational KPIs */}
                <StatCard title="Porterías" value={stats.totalBusinesses} icon={Building} isLoading={isLoading} />
                <StatCard title="Conductores" value={stats.totalDrivers} icon={Users} isLoading={isLoading} />
                <StatCard title="Conductores Activos" value={stats.activeDrivers} icon={UserCheck} isLoading={isLoading} />
                <StatCard title="Servicios Totales" value={stats.totalServices} icon={Send} isLoading={isLoading} />
                <StatCard title="Servicios en Curso" value={stats.ongoingServices} icon={Clock} isLoading={isLoading} />
                <StatCard title="Servicios Cancelados" value={stats.cancelledServices} icon={XCircle} isLoading={isLoading} />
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
