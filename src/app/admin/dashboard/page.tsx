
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
    TrendingUp,
    Calendar as CalendarIcon
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useEffect, useState } from 'react';
import { DatePicker } from '@/components/ui/date-picker';
import { Button } from '@/components/ui/button';
import { startOfMonth, endOfMonth, startOfWeek, endOfWeek, startOfDay, endOfDay, subMonths } from 'date-fns';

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
        // Financial (Period)
        totalNetProfit: 0,
        netServiceProfit: 0,
        totalRecharges: 0,
        paymentsToBusinesses: 0,
        // Operational (Period)
        totalServices: 0,
        cancelledServices: 0,
        // Operational (Overall)
        totalBusinesses: 0,
        totalDrivers: 0,
        activeDrivers: 0,
        ongoingServices: 0,
    });
    const [isLoading, setIsLoading] = useState(true);
    const [dateRange, setDateRange] = useState<{ from: Date, to: Date }>({
        from: startOfMonth(new Date()),
        to: endOfDay(new Date()),
    });

    useEffect(() => {
        async function fetchStats() {
            if (!firestore) return;
            setIsLoading(true);
            try {
                // PART 1: Fetch overall, non-date-filtered data
                const [businessesSnap, driversSnap] = await Promise.all([
                    getDocs(collection(firestore, 'businesses')),
                    getDocs(collection(firestore, 'taxi_drivers')),
                ]);

                const totalBusinesses = businessesSnap.size;
                const totalDrivers = driversSnap.size;
                const activeDrivers = driversSnap.docs.filter(doc => doc.data().active === true).length;
                
                const ongoingQuery = query(collection(firestore, 'taxi_requests'), where('status', 'in', ['accepted', 'arrived', 'started']));
                const ongoingSnap = await getDocs(ongoingQuery);
                const ongoingServices = ongoingSnap.size;


                // PART 2: Fetch date-filtered data
                const requestsQuery = query(
                    collection(firestore, 'taxi_requests'),
                    where('requestTime', '>=', dateRange.from),
                    where('requestTime', '<=', dateRange.to)
                );
                const requestsSnap = await getDocs(requestsQuery);

                const allRequestsInPeriod = requestsSnap.docs.map(doc => doc.data());
                const totalServicesInPeriod = requestsSnap.size;
                const cancelledServicesInPeriod = allRequestsInPeriod.filter(r => r.status === 'cancelled').length;
                const completedServicesInPeriod = allRequestsInPeriod.filter(r => r.status === 'completed');
                
                let totalPlatformCommission = 0;
                let totalGateFee = 0;
                
                completedServicesInPeriod.forEach(service => {
                    totalPlatformCommission += service.platformCommission || 0;
                    totalGateFee += service.gateFee || 900;
                });

                const netServiceProfit = totalPlatformCommission - totalGateFee;
                const paymentsToBusinesses = totalGateFee;

                let totalRecharges = 0;
                const transactionPromises = driversSnap.docs.map(driverDoc => {
                    const transactionsQuery = query(collection(firestore, `taxi_drivers/${driverDoc.id}/transactions`),
                        where('date', '>=', dateRange.from),
                        where('date', '<=', dateRange.to)
                    );
                    return getDocs(transactionsQuery);
                });
                const transactionSnapshots = await Promise.all(transactionPromises);
                transactionSnapshots.forEach(snapshot => {
                    snapshot.forEach(doc => {
                        if (doc.data().amount > 0) {
                            totalRecharges += doc.data().amount;
                        }
                    });
                });
                
                const totalNetProfit = netServiceProfit + totalRecharges;
                
                setStats({
                    // Period
                    totalNetProfit,
                    netServiceProfit,
                    totalRecharges,
                    paymentsToBusinesses,
                    totalServices: totalServicesInPeriod,
                    cancelledServices: cancelledServicesInPeriod,
                    // Overall
                    totalBusinesses,
                    totalDrivers,
                    activeDrivers,
                    ongoingServices,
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
    }, [firestore, toast, dateRange]);


    return (
        <div className="p-4 space-y-4">
            <div className="space-y-1">
                <h1 className="text-2xl font-bold font-headline tracking-tight">Dashboard Principal</h1>
                <p className="text-muted-foreground">Visión general de las métricas operativas y financieras de la plataforma.</p>
            </div>

            <Card>
                <CardContent className="p-4 flex flex-wrap items-center gap-2 text-sm">
                    <div className='flex items-center gap-2'>
                        <CalendarIcon className="h-5 w-5 text-muted-foreground" />
                        <span className="font-medium">Filtrar por fecha:</span>
                    </div>
                    <DatePicker date={dateRange.from} setDate={(date) => date && setDateRange(d => ({ ...d, from: startOfDay(date) }))} />
                    <span className="text-muted-foreground">a</span>
                    <DatePicker date={dateRange.to} setDate={(date) => date && setDateRange(d => ({ ...d, to: endOfDay(date) }))} />
                    <div className='flex gap-2 flex-wrap'>
                        <Button size="sm" variant="outline" onClick={() => setDateRange({ from: startOfDay(new Date()), to: endOfDay(new Date()) })}>Hoy</Button>
                        <Button size="sm" variant="outline" onClick={() => setDateRange({ from: startOfWeek(new Date()), to: endOfWeek(new Date()) })}>Esta Semana</Button>
                        <Button size="sm" variant="outline" onClick={() => setDateRange({ from: startOfMonth(new Date()), to: endOfMonth(new Date()) })}>Este Mes</Button>
                        <Button size="sm" variant="outline" onClick={() => {
                            const prevMonth = subMonths(new Date(), 1);
                            setDateRange({ from: startOfMonth(prevMonth), to: endOfMonth(prevMonth) });
                        }}>Mes Pasado</Button>
                    </div>
                </CardContent>
            </Card>

            <div className="grid gap-4 grid-cols-2 md:grid-cols-3 lg:grid-cols-5">
                {/* Financial KPIs (Period) */}
                <StatCard title="Ganancia Neta (período)" value={formatCurrency(stats.totalNetProfit)} icon={Wallet} isLoading={isLoading} />
                <StatCard title="Ganancia Servicios (período)" value={formatCurrency(stats.netServiceProfit)} icon={TrendingUp} isLoading={isLoading} />
                <StatCard title="Recargas (período)" value={formatCurrency(stats.totalRecharges)} icon={CreditCard} isLoading={isLoading} />
                <StatCard title="Pagos a Porterías (período)" value={formatCurrency(stats.paymentsToBusinesses)} icon={DoorOpen} isLoading={isLoading} />
                
                {/* Operational KPIs (Overall) */}
                <StatCard title="Total Porterías" value={stats.totalBusinesses} icon={Building} isLoading={isLoading} />
                <StatCard title="Total Conductores" value={stats.totalDrivers} icon={Users} isLoading={isLoading} />
                <StatCard title="Conductores Activos" value={stats.activeDrivers} icon={UserCheck} isLoading={isLoading} />
                
                {/* Operational KPIs (Mix) */}
                <StatCard title="Servicios (período)" value={stats.totalServices} icon={Send} isLoading={isLoading} />
                <StatCard title="Servicios en Curso" value={stats.ongoingServices} icon={Clock} isLoading={isLoading} />
                <StatCard title="Cancelados (período)" value={stats.cancelledServices} icon={XCircle} isLoading={isLoading} />
            </div>

             <div className="pt-4">
                <Card>
                    <CardHeader>
                        <CardTitle>Desglose de la Lógica de Negocio</CardTitle>
                    </CardHeader>
                    <CardContent className="text-sm text-muted-foreground space-y-2">
                        <p><span className="font-semibold text-foreground">Ganancia Neta por Servicios</span> = (Suma de Comisiones de Plataforma) - (Suma de Pagos a Porterías)</p>
                        <p><span className="font-semibold text-foreground">Pagos a Porterías</span> = Suma de `gateFee` de cada servicio completado.</p>
                        <p><span className="font-semibold text-foreground">Ganancia por Recargas</span> = Suma de todas las recargas de saldo de los conductores.</p>
                        <p className="font-bold pt-2 text-foreground">Ganancia Total Neta = (Ganancia Neta por Servicios) + (Ganancia por Recargas)</p>
                    </CardContent>
                </Card>
             </div>
        </div>
    );
}
