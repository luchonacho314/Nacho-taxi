"use client";

import { useFirestore, useCollection, useMemoFirebase, useUser } from '@/firebase';
import { collection, orderBy, query } from 'firebase/firestore';
import { MobileFrame } from '@/components/ui/mobile-frame';
import { Loader2, Shield } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from '@/components/ui/scroll-area';

// Re-using these from business dashboard, might move to a shared file later
const getStatusVariant = (status: string) => {
    switch (status) {
        case 'completed': return 'secondary';
        case 'pending': return 'default';
        case 'accepted':
        case 'arrived':
        case 'started':
            return 'default';
        case 'cancelled': return 'destructive';
        default: return 'outline';
    }
}
const getStatusText = (status: string) => {
    switch (status) {
        case 'completed': return 'Finalizado';
        case 'pending': return 'Pendiente';
        case 'accepted': return 'Aceptado';
        case 'arrived': return 'Ha llegado';
        case 'started': return 'En curso';
        case 'cancelled': return 'Cancelado';
        default: return status;
    }
}


function RequestsTable({ requests, isLoading }: { requests: any[], isLoading: boolean }) {
    if (isLoading) return <div className="flex justify-center items-center p-8"><Loader2 className="h-6 w-6 animate-spin" /></div>;
    if (!requests || requests.length === 0) return <p className="text-center text-muted-foreground p-8">No hay solicitudes.</p>;

    return (
        <Table>
            <TableHeader>
                <TableRow>
                    <TableHead>Negocio</TableHead>
                    <TableHead>Destino</TableHead>
                    <TableHead>Estado</TableHead>
                    <TableHead>Conductor</TableHead>
                </TableRow>
            </TableHeader>
            <TableBody>
                {requests.map(req => (
                    <TableRow key={req.id}>
                        <TableCell className="font-medium">{req.businessName}</TableCell>
                        <TableCell>{req.destination}</TableCell>
                        <TableCell>
                            <Badge variant={getStatusVariant(req.status)}>{getStatusText(req.status)}</Badge>
                        </TableCell>
                        <TableCell>{req.driverName || 'N/A'}</TableCell>
                    </TableRow>
                ))}
            </TableBody>
        </Table>
    )
}

function DriversTable({ drivers, isLoading }: { drivers: any[], isLoading: boolean }) {
    if (isLoading) return <div className="flex justify-center items-center p-8"><Loader2 className="h-6 w-6 animate-spin" /></div>;
    if (!drivers || drivers.length === 0) return <p className="text-center text-muted-foreground p-8">No hay conductores registrados.</p>;

    return (
        <Table>
            <TableHeader>
                <TableRow>
                    <TableHead>Nombre</TableHead>
                    <TableHead>Placa</TableHead>
                    <TableHead>Email</TableHead>
                    <TableHead>Disponible</TableHead>
                </TableRow>
            </TableHeader>
            <TableBody>
                {drivers.map(driver => (
                    <TableRow key={driver.id}>
                        <TableCell className="font-medium">{driver.name}</TableCell>
                        <TableCell>{driver.licensePlate}</TableCell>
                        <TableCell>{driver.email}</TableCell>
                        <TableCell>
                            <Badge variant={driver.available ? 'secondary' : 'outline'}>{driver.available ? 'Sí' : 'No'}</Badge>
                        </TableCell>
                    </TableRow>
                ))}
            </TableBody>
        </Table>
    )
}

function BusinessesTable({ businesses, isLoading }: { businesses: any[], isLoading: boolean }) {
    if (isLoading) return <div className="flex justify-center items-center p-8"><Loader2 className="h-6 w-6 animate-spin" /></div>;
    if (!businesses || businesses.length === 0) return <p className="text-center text-muted-foreground p-8">No hay negocios registrados.</p>;
    
    return (
        <Table>
            <TableHeader>
                <TableRow>
                    <TableHead>Nombre</TableHead>
                    <TableHead>Dirección</TableHead>
                    <TableHead>Zona</TableHead>
                    <TableHead>Teléfono</TableHead>
                </TableRow>
            </TableHeader>
            <TableBody>
                {businesses.map(biz => (
                    <TableRow key={biz.id}>
                        <TableCell className="font-medium">{biz.name}</TableCell>
                        <TableCell>{biz.address}</TableCell>
                        <TableCell>{biz.zone}</TableCell>
                        <TableCell>{biz.contactPhone}</TableCell>
                    </TableRow>
                ))}
            </TableBody>
        </Table>
    )
}


export default function AdminDashboardPage() {
    const { user, isUserLoading } = useUser();
    const firestore = useFirestore();

    const requestsQuery = useMemoFirebase(() => user ? query(collection(firestore, 'taxi_requests'), orderBy('requestTime', 'desc')) : null, [firestore, user]);
    const { data: requests, isLoading: isLoadingRequests } = useCollection(requestsQuery);

    const driversQuery = useMemoFirebase(() => user ? collection(firestore, 'taxi_drivers') : null, [firestore, user]);
    const { data: drivers, isLoading: isLoadingDrivers } = useCollection(driversQuery);
    
    const businessesQuery = useMemoFirebase(() => user ? collection(firestore, 'businesses') : null, [firestore, user]);
    const { data: businesses, isLoading: isLoadingBusinesses } = useCollection(businessesQuery);


    if (isUserLoading) {
        return (
            <div className="flex min-h-screen w-full items-center justify-center bg-zinc-100 dark:bg-zinc-950 p-4">
                <MobileFrame>
                    <div className="flex h-full w-full items-center justify-center">
                        <Loader2 className="h-8 w-8 animate-spin" />
                    </div>
                </MobileFrame>
            </div>
        )
    }

    return (
        <div className="flex min-h-screen w-full items-center justify-center bg-zinc-100 dark:bg-zinc-950 p-4">
            <MobileFrame>
                <div className="flex h-full w-full flex-col">
                    <header className="sticky top-0 z-10 flex h-16 shrink-0 items-center justify-between border-b bg-card px-4">
                        <div className="flex items-center gap-2">
                           <Shield className="h-6 w-6 text-primary" />
                           <h1 className="text-lg font-semibold font-headline">Admin Panel</h1>
                        </div>
                    </header>
                    <main className="flex-1 overflow-y-auto p-4">
                        <Card>
                            <CardHeader>
                                <CardTitle>Supervisión del Sistema</CardTitle>
                                <CardDescription>Vista general de la actividad en la plataforma.</CardDescription>
                            </CardHeader>
                            <CardContent>
                                <Tabs defaultValue="requests">
                                    <TabsList className="grid w-full grid-cols-3">
                                        <TabsTrigger value="requests">Solicitudes</TabsTrigger>
                                        <TabsTrigger value="drivers">Conductores</TabsTrigger>
                                        <TabsTrigger value="businesses">Negocios</TabsTrigger>
                                    </TabsList>
                                    <ScrollArea className="h-[420px] w-full mt-4">
                                        <TabsContent value="requests">
                                            <RequestsTable requests={requests || []} isLoading={isLoadingRequests} />
                                        </TabsContent>
                                        <TabsContent value="drivers">
                                            <DriversTable drivers={drivers || []} isLoading={isLoadingDrivers} />
                                        </TabsContent>
                                        <TabsContent value="businesses">
                                            <BusinessesTable businesses={businesses || []} isLoading={isLoadingBusinesses} />
                                        </TabsContent>
                                    </ScrollArea>
                                </Tabs>
                            </CardContent>
                        </Card>
                    </main>
                </div>
            </MobileFrame>
        </div>
    );
}
