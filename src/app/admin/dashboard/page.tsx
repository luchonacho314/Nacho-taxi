
"use client";

import { useFirestore } from '@/firebase';
import { collection, query, where, getDocs, limit } from 'firebase/firestore';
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
                    <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
                ) : (
                    <div className="text-2xl font-bold">{value}</div>
                )}
            </CardContent>
        </Card>
    )
}

export default function AdminDashboardPage() {
    const firestore = useFirestore();
    const [stats, setStats] = useState({
        totalNetProfit: 0,
        netServiceProfit: 0,
        totalRecharges: 0,
        paymentsToBusinesses: 0,
        totalServices: 0,
        cancelledServices: 0,
        totalBusinesses: 0,
        totalDrivers: 0,
        activeDrivers: 0,
        ongoingServices: 0,
    });
    const [isLoading, setIsLoading] = useState(true);

    useEffect(() => {
        if (!firestore) return;
        
        async function fetchStats() {
            setIsLoading(true);
            try {
                const [businessesSnap, driversSnap, requestsSnap] = await Promise.all([
                    getDocs(collection(firestore, 'businesses')),
                    getDocs(collection(firestore, 'taxi_drivers')),
                    getDocs(collection(firestore, 'taxi_requests'))
                ]);

                const totalBusinesses = businessesSnap.size;
                const totalDrivers = driversSnap.size;
                const activeDrivers = driversSnap.docs.filter(doc => doc.data().active === true).length;
                
                const allRequests = requestsSnap.docs.map(doc => doc.data());
                const totalServices = requestsSnap.size;
                const cancelledServices = allRequests.filter(r => r.status === 'cancelled').length;
                const completedServices = allRequests.filter(r => r.status === 'completed');
                const ongoingServices = allRequests.filter(r => ['accepted', 'arrived', 'started'].includes(r.status)).length;

                let totalPlatformCommission = 0;
                let totalGateFee = 0;
                
                completedServices.forEach(service => {
                    totalPlatformCommission += service.platformCommission || 0;
                    totalGateFee += service.gateFee || 900;
                });

                const netServiceProfit = totalPlatformCommission - totalGateFee;
                const paymentsToBusinesses = totalGateFee;

                // For recharges, we'd ideally have a global transactions collection.
                // In this MVP, we sum from drivers (simplified)
                let totalRecharges = 0;
                const transactionPromises = driversSnap.docs.map(driverDoc => 
                    getDocs(query(collection(firestore, `taxi_drivers/${driverDoc.id}/transactions`), where('amount', '>', 0)))
                );
                const transactionSnapshots = await Promise.all(transactionPromises);
                transactionSnapshots.forEach(snapshot => {
                    snapshot.forEach(doc => {
                        totalRecharges += doc.data().amount || 0;
                    });
                });

                const totalNetProfit = netServiceProfit + totalRecharges;

                setStats({
                    totalNetProfit,
                    netServiceProfit,
                    totalRecharges,
                    paymentsToBusinesses,
                    totalServices,
                    cancelledServices,
                    totalBusinesses,
                    totalDrivers,
                    activeDrivers,
                    ongoingServices,
                });
            } catch (error) {
                console.error("Dashboard stats error:", error);
            } finally {
                setIsLoading(false);
            }
        }

        fetchStats();
    }, [firestore]);

    return (
        <div className="p-4 space-y-6">
            <h1 className="text-2xl font-bold font-headline">Panel Administrativo</h1>
            <div className="grid gap-4 grid-cols-2 md:grid-cols-3 lg:grid-cols-5">
                <StatCard title="Ganancia Total" value={formatCurrency(stats.totalNetProfit)} icon={Wallet} isLoading={isLoading} />
                <StatCard title="Ganancia Servicios" value={formatCurrency(stats.netServiceProfit)} icon={TrendingUp} isLoading={isLoading} />
                <StatCard title="Total Recargas" value={formatCurrency(stats.totalRecharges)} icon={CreditCard} isLoading={isLoading} />
                <StatCard title="Pagos Porterías" value={formatCurrency(stats.paymentsToBusinesses)} icon={DoorOpen} isLoading={isLoading} />
                <StatCard title="Total Porterías" value={stats.totalBusinesses} icon={Building} isLoading={isLoading} />
                <StatCard title="Total Conductores" value={stats.totalDrivers} icon={Users} isLoading={isLoading} />
                <StatCard title="C. Activos" value={stats.activeDrivers} icon={UserCheck} isLoading={isLoading} />
                <StatCard title="Total Servicios" value={stats.totalServices} icon={Send} isLoading={isLoading} />
                <StatCard title="Servicios en Curso" value={stats.ongoingServices} icon={Clock} isLoading={isLoading} />
                <StatCard title="Cancelados" value={stats.cancelledServices} icon={XCircle} isLoading={isLoading} />
            </div>
        </div>
    );
}
