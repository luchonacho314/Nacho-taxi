"use client";

import { useMemo, useState, useEffect } from 'react';
import { useUser, useFirestore } from '@/firebase';
import { collection, query, where, getDocs } from 'firebase/firestore';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Wallet, Loader2, CheckCircle2, XCircle, Clock } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';

const SERVICE_COMMISSION = 900;

function StatCard({ title, value, icon: Icon, isLoading }: { title: string, value: string | number, icon: React.ElementType, isLoading: boolean }) {
    return (
        <Card className="flex-1">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">{title}</CardTitle>
                <Icon className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
                {isLoading ? (
                    <Loader2 className="h-6 w-6 animate-spin" />
                ) : (
                    <div className="text-2xl font-bold">{value}</div>
                )}
            </CardContent>
        </Card>
    )
}


export default function BilleteraPage() {
    const { user } = useUser();
    const firestore = useFirestore();
    const { toast } = useToast();
    const [services, setServices] = useState<any[]>([]);
    const [isLoading, setIsLoading] = useState(true);

    useEffect(() => {
        if (!user || !firestore) return;

        async function fetchServices() {
            setIsLoading(true);
            try {
                const q = query(collection(firestore, 'taxi_requests'), where('businessId', '==', user.uid));
                const querySnapshot = await getDocs(q);
                const servicesData = querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
                setServices(servicesData);
            } catch (error: any) {
                console.error("Error fetching wallet data:", error);
                toast({
                    variant: "destructive",
                    title: "Error al cargar la billetera",
                    description: "No se pudieron cargar los datos. Por favor, revisa los permisos de la base de datos.",
                });
            } finally {
                setIsLoading(false);
            }
        }
        
        fetchServices();
    }, [user, firestore, toast]);

    const stats = useMemo(() => {
        if (!services) {
            return {
                completed: 0,
                cancelled: 0,
                inProgress: 0,
                totalBalance: 0,
            };
        }

        const completed = services.filter(s => s.status === 'completed').length;
        const cancelled = services.filter(s => s.status === 'cancelled').length;
        const inProgress = services.filter(s => ['accepted', 'arrived', 'started'].includes(s.status)).length;
        
        const totalBalance = completed * SERVICE_COMMISSION;

        return {
            completed,
            cancelled,
            inProgress,
            totalBalance,
        };
    }, [services]);

    const formattedBalance = new Intl.NumberFormat('es-CO', { 
        style: 'currency', 
        currency: 'COP', 
        minimumFractionDigits: 0 
    }).format(stats.totalBalance);

    return (
        <div className="p-4 h-full flex flex-col space-y-6">
            <Card className="shadow-lg text-center">
              <CardHeader>
                <CardDescription>Saldo Acumulado</CardDescription>
                <CardTitle className="text-4xl font-bold font-headline tracking-tighter">
                  {isLoading ? <Loader2 className="h-8 w-8 animate-spin mx-auto" /> : formattedBalance}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-xs text-muted-foreground">Acumulas ${SERVICE_COMMISSION} por cada servicio finalizado.</p>
              </CardContent>
            </Card>

            <Card>
                <CardHeader>
                    <CardTitle>Resumen de Servicios</CardTitle>
                    <CardDescription>Estadísticas de tus solicitudes.</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                     <div className="flex flex-row gap-4">
                        <StatCard 
                            title="Finalizados" 
                            value={stats.completed} 
                            icon={CheckCircle2}
                            isLoading={isLoading} 
                        />
                         <StatCard 
                            title="Cancelados" 
                            value={stats.cancelled} 
                            icon={XCircle}
                            isLoading={isLoading}
                        />
                    </div>
                     <StatCard 
                        title="En Curso" 
                        value={stats.inProgress} 
                        icon={Clock}
                        isLoading={isLoading}
                    />
                </CardContent>
            </Card>
        </div>
    );
}
