
"use client";

import { useFirestore } from '@/firebase';
import { useToast } from '@/hooks/use-toast';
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
    TrendingUp,
    Calendar as CalendarIcon
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useEffect, useState, useRef } from 'react';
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
        <Card className="overflow-hidden">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">{title}</CardTitle>
                <Icon className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
                {isLoading ? (
                    <div className="h-8 flex items-center">
                        <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
                    </div>
                ) : (
                    <div className="text-2xl font-bold tracking-tight">{value}</div>
                )}
            </CardContent>
        </Card>
    )
}

export default function AdminDashboardPage() {
    const firestore = useFirestore();
    const { toast } = useToast();
    const [isClient, setIsClient] = useState(false);
    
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
    const [dateRange, setDateRange] = useState<{ from: Date, to: Date }>({
        from: startOfMonth(new Date()),
        to: endOfDay(new Date()),
    });

    useEffect(() => {
        setIsClient(true);
    }, []);

    useEffect(() => {
        if (!firestore || !isClient) return;
        
        async function fetchStats() {
            setIsLoading(true);
            try {
                // PART 1: Operational Totals (Fast)
                const [businessesSnap, driversSnap] = await Promise.all([
                    getDocs(collection(firestore, 'businesses')),
                    getDocs(collection(firestore, 'taxi_drivers')),
                ]);

                const totalBusinesses = businessesSnap.size;
                const totalDrivers = driversSnap.size;
                const activeDrivers = driversSnap.docs.filter(doc => doc.data().active === true).length;
                
                const ongoingQuery = query(collection(firestore, 'taxi_requests'), where('status', 'in', ['accepted', 'arrived', 'started']), limit(100));
                const ongoingSnap = await getDocs(ongoingQuery);
                const ongoingServices = ongoingSnap.size;

                // PART 2: Date-filtered requests (Potentially slower)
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

                // PART 3: Financial Recharges (Aggregated carefully to avoid N+1)
                // In a real production app, this should be pre-aggregated in a global stats doc.
                // For MVP, we limit queries to active drivers to save time.
                let totalRecharges = 0;
                const recentDrivers = driversSnap.docs.slice(0, 50); // Limit to top 50 to avoid hang
                
                const transactionPromises = recentDrivers.map(driverDoc => {
                    const transactionsQuery = query(collection(firestore, `taxi_drivers/${driverDoc.id}/transactions`),
                        where('date', '>=', dateRange.from),
                        where('date', '<=', dateRange.to),
                        limit(50)
                    );
                    return getDocs(transactionsQuery);
                });
                
                const transactionSnapshots = await Promise.all(transactionPromises);
                transactionSnapshots.forEach(snapshot => {
                    snapshot.forEach(doc => {
                        const amt = doc.data().amount || 0;
                        if (amt > 0) totalRecharges += amt;
                    });
                });
                
                const totalNetProfit = netServiceProfit + totalRecharges;
                
                setStats({
                    totalNetProfit,
                    netServiceProfit,
                    totalRecharges,
                    paymentsToBusinesses,
                    totalServices: totalServicesInPeriod,
                    cancelledServices: cancelledServicesInPeriod,
                    totalBusinesses,
                    totalDrivers,
                    activeDrivers,
                    ongoingServices,
                });

            } catch (error: any) {
                console.error("Dashboard stats error:", error);
                // No mostramos toast para no interrumpir el flujo si es un error menor de carga
            } finally {
                setIsLoading(false);
            }
        }

        fetchStats();
    }, [firestore, isClient, dateRange]);

    if (!isClient) return null;

    return (
        <div className="p-4 space-y-6">
            <div className="space-y-1">
                <h1 className="text-2xl font-bold font-headline tracking-tight">Panel Administrativo</h1>
                <p className="text-muted-foreground text-sm">Resumen de operaciones y rendimiento financiero.</p>
            </div>

            <Card className="border-primary/20 shadow-sm">
                <CardContent className="p-4 flex flex-wrap items-center gap-3 text-sm">
                    <div className='flex items-center gap-2 font-bold uppercase tracking-wider text-xs text-muted-foreground'>
                        <CalendarIcon className="h-4 w-4" />
                        <span>Filtro de Período:</span>
                    </div>
                    <div className="flex flex-wrap gap-2 items-center">
                        <DatePicker className="h-9 text-xs" date={dateRange.from} setDate={(date) => date && setDateRange(d => ({ ...d, from: startOfDay(date) }))} />
                        <span className="text-muted-foreground">al</span>
                        <DatePicker className="h-9 text-xs" date={dateRange.to} setDate={(date) => date && setDateRange(d => ({ ...d, to: endOfDay(date) }))} />
                    </div>
                    <div className='flex gap-1.5 flex-wrap ml-auto'>
                        <Button size="sm" variant="ghost" className="h-8 text-[10px] font-bold" onClick={() => setDateRange({ from: startOfDay(new Date()), to: endOfDay(new Date()) })}>HOY</Button>
                        <Button size="sm" variant="ghost" className="h-8 text-[10px] font-bold" onClick={() => setDateRange({ from: startOfWeek(new Date()), to: endOfWeek(new Date()) })}>SEMANA</Button>
                        <Button size="sm" variant="ghost" className="h-8 text-[10px] font-bold" onClick={() => setDateRange({ from: startOfMonth(new Date()), to: endOfMonth(new Date()) })}>MES</Button>
                    </div>
                </CardContent>
            </Card>

            <div className="grid gap-4 grid-cols-2 md:grid-cols-3 lg:grid-cols-5">
                <StatCard title="Ganancia Total" value={formatCurrency(stats.totalNetProfit)} icon={Wallet} isLoading={isLoading} />
                <StatCard title="Comisión Serv." value={formatCurrency(stats.netServiceProfit)} icon={TrendingUp} isLoading={isLoading} />
                <StatCard title="Recargas" value={formatCurrency(stats.totalRecharges)} icon={CreditCard} isLoading={isLoading} />
                <StatCard title="Pago Porterías" value={formatCurrency(stats.paymentsToBusinesses)} icon={DoorOpen} isLoading={isLoading} />
                <StatCard title="Total Porterías" value={stats.totalBusinesses} icon={Building} isLoading={isLoading} />
                <StatCard title="Conductores" value={stats.totalDrivers} icon={Users} isLoading={isLoading} />
                <StatCard title="C. Activos" value={stats.activeDrivers} icon={UserCheck} isLoading={isLoading} />
                <StatCard title="Servicios" value={stats.totalServices} icon={Send} isLoading={isLoading} />
                <StatCard title="En Curso" value={stats.ongoingServices} icon={Clock} isLoading={isLoading} />
                <StatCard title="Cancelados" value={stats.cancelledServices} icon={XCircle} isLoading={isLoading} />
            </div>

             <div className="pt-2">
                <Card className="bg-muted/30 border-dashed">
                    <CardHeader className="pb-2">
                        <CardTitle className="text-xs uppercase tracking-widest text-muted-foreground">Fórmulas de Cálculo</CardTitle>
                    </CardHeader>
                    <CardContent className="text-[10px] text-muted-foreground space-y-1">
                        <p><span className="font-bold text-foreground">Ganancia Neta por Servicios:</span> (Comisiones plataforma) - (Pagos a porterías)</p>
                        <p><span className="font-bold text-foreground">Pagos a Porterías:</span> Sumatoria de gateFee de cada servicio exitoso.</p>
                        <p><span className="font-bold text-foreground">Ganancia por Recargas:</span> Dinero ingresado por conductores manualmente.</p>
                    </CardContent>
                </Card>
             </div>
        </div>
    );
}
