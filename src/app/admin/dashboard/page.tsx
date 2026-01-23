
"use client";

import { useFirestore, useCollection, useMemoFirebase } from '@/firebase';
import { collection, query, where, getCountFromServer, orderBy, limit } from 'firebase/firestore';
import { Loader2, Building, Car, FileText } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { useEffect, useState } from 'react';
import { formatDistanceToNow } from 'date-fns';
import { es } from 'date-fns/locale';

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

const getStatusVariant = (status: string) => {
  switch (status) {
    case 'completed':
      return 'secondary';
    case 'pending':
      return 'default';
    case 'accepted':
    case 'arrived':
    case 'started':
      return 'default';
    case 'cancelled':
      return 'destructive';
    default:
      return 'outline';
  }
};

const getStatusText = (status: string) => {
  switch (status) {
    case 'completed':
      return 'Finalizado';
    case 'pending':
      return 'Buscando';
    case 'accepted':
      return 'Aceptado';
    case 'arrived':
      return 'Ha llegado';
    case 'started':
      return 'En curso';
    case 'cancelled':
      return 'Cancelado';
    default:
      return status;
  }
};


function RecentActivity() {
    const firestore = useFirestore();
    const requestsQuery = useMemoFirebase(() =>
        firestore
            ? query(collection(firestore, 'taxi_requests'), orderBy('requestTime', 'desc'), limit(7))
            : null,
        [firestore]
    );
    const { data: requests, isLoading } = useCollection(requestsQuery);

    if (isLoading) {
        return (
            <div className="flex items-center justify-center h-48">
                <Loader2 className="h-6 w-6 animate-spin" />
            </div>
        );
    }

    if (!requests || requests.length === 0) {
        return (
            <div className="flex items-center justify-center h-48">
                <p className="text-muted-foreground">No hay actividad reciente.</p>
            </div>
        );
    }

    return (
        <Table>
            <TableHeader>
                <TableRow>
                    <TableHead>Portería</TableHead>
                    <TableHead>Conductor / Placa</TableHead>
                    <TableHead>Estado</TableHead>
                    <TableHead className="text-right">Hace</TableHead>
                </TableRow>
            </TableHeader>
            <TableBody>
                {requests.map(req => (
                    <TableRow key={req.id}>
                        <TableCell className="font-medium">{req.businessName}</TableCell>
                        <TableCell>
                            {req.driverName ? (
                                <>
                                    <div className="font-medium">{req.driverName}</div>
                                    <div className="text-xs text-muted-foreground">{req.driverVehiclePlate}</div>
                                </>
                            ) : (
                                <span className="text-muted-foreground">N/A</span>
                            )}
                        </TableCell>
                        <TableCell>
                            <Badge variant={getStatusVariant(req.status)}>{getStatusText(req.status)}</Badge>
                        </TableCell>
                        <TableCell className="text-right text-xs text-muted-foreground">
                            {req.requestTime ? formatDistanceToNow(req.requestTime.toDate(), { locale: es, addSuffix: true }) : '...'}
                        </TableCell>
                    </TableRow>
                ))}
            </TableBody>
        </Table>
    );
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
                <h1 className="text-2xl font-bold font-headline tracking-tight">Panel</h1>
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
                    <CardDescription>Resumen de las últimas solicitudes de la plataforma.</CardDescription>
                </CardHeader>
                <CardContent>
                    <RecentActivity />
                </CardContent>
            </Card>
        </div>
    );
}
