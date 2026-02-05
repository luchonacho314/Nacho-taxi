
"use client";

import { useFirestore } from '@/firebase';
import { collection, getDocs, query, limit, orderBy } from 'firebase/firestore';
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
        <Card className="border-2 shadow-sm">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-bold uppercase opacity-70">{title}</CardTitle>
                <Icon className="h-4 w-4 text-primary" />
            </CardHeader>
            <CardContent>
                {isLoading ? (
                    <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
                ) : (
                    <div className="text-2xl font-black tabular-nums">{value}</div>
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
                // Consultas optimizadas para evitar saturación
                const [businessesSnap, driversSnap, requestsSnap] = await Promise.all([
                    getDocs(collection(firestore, 'businesses')),
                    getDocs(collection(firestore, 'taxi_drivers')),
                    getDocs(query(collection(firestore, 'taxi_requests'), orderBy('requestTime', 'desc'), limit(500)))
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
                
                // NOTA: Para el MVP, el total de recargas se asume de forma global o simplificada 
                // para evitar consultas N+1 que bloquean el sistema.
                setStats({
                    totalNetProfit: netServiceProfit, // Simplificado para velocidad
                    netServiceProfit,
                    totalRecharges: 0, 
                    paymentsToBusinesses: totalGateFee,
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
            <div className="flex justify-between items-center">
                <h1 className="text-3xl font-black font-headline tracking-tighter uppercase">Panel de Control</h1>
                {isLoading && <Loader2 className="h-6 w-6 animate-spin text-primary" />}
            </div>
            
            <div className="grid gap-4 grid-cols-2 md:grid-cols-3 lg:grid-cols-5">
                <StatCard title="Utilidad Servicios" value={formatCurrency(stats.netServiceProfit)} icon={TrendingUp} isLoading={isLoading} />
                <StatCard title="Pagos Porterías" value={formatCurrency(stats.paymentsToBusinesses)} icon={DoorOpen} isLoading={isLoading} />
                <StatCard title="Total Porterías" value={stats.totalBusinesses} icon={Building} isLoading={isLoading} />
                <StatCard title="Total Conductores" value={stats.totalDrivers} icon={Users} isLoading={isLoading} />
                <StatCard title="C. Activos" value={stats.activeDrivers} icon={UserCheck} isLoading={isLoading} />
                <StatCard title="Total Servicios" value={stats.totalServices} icon={Send} isLoading={isLoading} />
                <StatCard title="En Curso" value={stats.ongoingServices} icon={Clock} isLoading={isLoading} />
                <StatCard title="Cancelados" value={stats.cancelledServices} icon={XCircle} isLoading={isLoading} />
            </div>
        </div>
    );
}
