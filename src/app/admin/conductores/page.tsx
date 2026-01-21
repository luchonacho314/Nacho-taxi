"use client";

import { useFirestore, useCollection, useMemoFirebase } from '@/firebase';
import { collection } from 'firebase/firestore';
import { Loader2 } from 'lucide-react';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from '@/components/ui/scroll-area';


function DriversTable({ drivers, isLoading }: { drivers: any[], isLoading: boolean }) {
    if (isLoading) return <div className="flex justify-center items-center p-8 h-64"><Loader2 className="h-6 w-6 animate-spin" /></div>;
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

export default function ConductoresPage() {
    const firestore = useFirestore();

    const driversQuery = useMemoFirebase(() => firestore ? collection(firestore, 'taxi_drivers') : null, [firestore]);
    const { data: drivers, isLoading: isLoadingDrivers } = useCollection(driversQuery);
    
    return (
        <div className="p-4 h-full flex flex-col">
             <div className="space-y-1 mb-4">
                <h1 className="text-2xl font-bold font-headline tracking-tight">Gestión de Conductores</h1>
                <p className="text-muted-foreground">Lista de todos los conductores registrados.</p>
            </div>
            <ScrollArea className="flex-1">
                 <DriversTable drivers={drivers || []} isLoading={isLoadingDrivers} />
            </ScrollArea>
        </div>
    );
}
