"use client";

import { useFirestore } from '@/firebase';
import { collection, query, where, getCountFromServer } from 'firebase/firestore';
import { Loader2, Building, Car, FileText } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { useEffect, useState } from 'react';

function StatCard({ title, value, icon: Icon, isLoading }: { title: string, value: number, icon: React.ElementType, isLoading: boolean }) {
    return (
        <Card>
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

export default function AdminDashboardPage() {
    const firestore = useFirestore();
    const [stats, setStats] = useState({
        businesses: 0,
        drivers: 0,
        pendingRequests: 0,
        completedRequests: 0,
    });
    const [isLoading, setIsLoading] = useState(true);

    useEffect(() => {
        async function fetchStats() {
            if (!firestore) return;
            setIsLoading(true);
            try {
                const businessesCol = collection(firestore, 'businesses');
                const driversCol = collection(firestore, 'taxi_drivers');
                const requestsCol = collection(firestore, 'taxi_requests');

                const [businessesSnap, driversSnap, pendingRequestsSnap, completedRequestsSnap] = await Promise.all([
                    getCountFromServer(businessesCol),
                    getCountFromServer(driversCol),
                    getCountFromServer(query(requestsCol, where('status', '==', 'pending'))),
                    getCountFromServer(query(requestsCol, where('status', '==', 'completed')))
                ]);

                setStats({
                    businesses: businessesSnap.data().count,
                    drivers: driversSnap.data().count,
                    pendingRequests: pendingRequestsSnap.data().count,
                    completedRequests: completedRequestsSnap.data().count,
                });
            } catch (error) {
                console.error("Error fetching admin stats:", error);
            } finally {
                setIsLoading(false);
            }
        }

        fetchStats();
    }, [firestore]);


    return (
        <div className="p-4 space-y-4">
            <div className="space-y-1">
                <h1 className="text-2xl font-bold font-headline tracking-tight">Dashboard</h1>
                <p className="text-muted-foreground">Una vista general de la actividad de la plataforma.</p>
            </div>
            <div className="grid gap-4 md:grid-cols-2">
                <StatCard title="Total Porterías" value={stats.businesses} icon={Building} isLoading={isLoading} />
                <StatCard title="Total Conductores" value={stats.drivers} icon={Car} isLoading={isLoading} />
                <StatCard title="Solicitudes Pendientes" value={stats.pendingRequests} icon={FileText} isLoading={isLoading} />
                <StatCard title="Solicitudes Completadas" value={stats.completedRequests} icon={FileText} isLoading={isLoading} />
            </div>

             <Card>
                <CardHeader>
                    <CardTitle>Actividad Reciente</CardTitle>
                    <CardDescription>Próximamente: un resumen de las últimas solicitudes y registros.</CardDescription>
                </CardHeader>
                <CardContent className="flex items-center justify-center h-48">
                    <p className="text-muted-foreground">Funcionalidad en desarrollo.</p>
                </CardContent>
            </Card>
        </div>
    );
}
