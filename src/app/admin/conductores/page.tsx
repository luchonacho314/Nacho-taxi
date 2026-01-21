"use client";

import { useFirestore, updateDocumentNonBlocking } from '@/firebase';
import { collection, doc, getDocs } from 'firebase/firestore';
import { Loader2 } from 'lucide-react';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from '@/components/ui/scroll-area';
import { Switch } from '@/components/ui/switch';
import { useToast } from '@/hooks/use-toast';
import { useState, useEffect } from 'react';


function DriversTable({ drivers, isLoading, onStatusChange }: { drivers: any[], isLoading: boolean, onStatusChange: (id: string, active: boolean) => void }) {
    if (isLoading) return <div className="flex justify-center items-center p-8 h-64"><Loader2 className="h-6 w-6 animate-spin" /></div>;
    if (!drivers || drivers.length === 0) return <p className="text-center text-muted-foreground p-8">No hay conductores registrados.</p>;

    return (
        <Table>
            <TableHeader>
                <TableRow>
                    <TableHead>Nombre</TableHead>
                    <TableHead>Placa</TableHead>
                    <TableHead>En Turno</TableHead>
                    <TableHead className="text-right">Cuenta Activa</TableHead>
                </TableRow>
            </TableHeader>
            <TableBody>
                {drivers.map(driver => (
                    <TableRow key={driver.id}>
                        <TableCell className="font-medium">{driver.name}</TableCell>
                        <TableCell>{driver.licensePlate}</TableCell>
                        <TableCell>
                            <Badge variant={driver.available ? 'secondary' : 'outline'}>{driver.available ? 'Sí' : 'No'}</Badge>
                        </TableCell>
                        <TableCell className="text-right">
                           <Switch
                                checked={driver.active ?? false}
                                onCheckedChange={(checked) => onStatusChange(driver.id, checked)}
                                aria-label={`Activar o desactivar cuenta de ${driver.name}`}
                            />
                        </TableCell>
                    </TableRow>
                ))}
            </TableBody>
        </Table>
    )
}

export default function ConductoresPage() {
    const firestore = useFirestore();
    const { toast } = useToast();
    const [drivers, setDrivers] = useState<any[]>([]);
    const [isLoadingDrivers, setIsLoadingDrivers] = useState(true);

    useEffect(() => {
        async function fetchDrivers() {
            if (!firestore) return;
            setIsLoadingDrivers(true);
            try {
                const querySnapshot = await getDocs(collection(firestore, 'taxi_drivers'));
                const driversData = querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
                setDrivers(driversData);
            } catch (error: any) {
                console.error("Error fetching drivers:", error);
                toast({
                    variant: "destructive",
                    title: "Error al cargar conductores",
                    description: error.message || "No se pudieron cargar los datos. Revisa los permisos.",
                });
            } finally {
                setIsLoadingDrivers(false);
            }
        }
        fetchDrivers();
    }, [firestore, toast]);
    
    const handleStatusChange = (driverId: string, active: boolean) => {
        if (!firestore) return;
        const driverDocRef = doc(firestore, 'taxi_drivers', driverId);
        updateDocumentNonBlocking(driverDocRef, { active });

        // Optimistically update UI
        setDrivers(currentDrivers => 
            currentDrivers.map(d => d.id === driverId ? { ...d, active } : d)
        );

        toast({
            title: "Estado del Conductor Actualizado",
            description: `La cuenta del conductor ha sido ${active ? 'activada' : 'desactivada'}.`,
        });
    };
    
    return (
        <div className="p-4 h-full flex flex-col">
             <div className="space-y-1 mb-4">
                <h1 className="text-2xl font-bold font-headline tracking-tight">Gestión de Conductores</h1>
                <p className="text-muted-foreground">Activa o desactiva las cuentas de los conductores registrados.</p>
            </div>
            <ScrollArea className="flex-1">
                 <DriversTable 
                    drivers={drivers || []} 
                    isLoading={isLoadingDrivers}
                    onStatusChange={handleStatusChange} 
                />
            </ScrollArea>
        </div>
    );
}
