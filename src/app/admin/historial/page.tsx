"use client";

import { useState, useMemo, useEffect } from 'react';
import { useFirestore, useCollection, useMemoFirebase } from '@/firebase';
import { collection, query, orderBy } from 'firebase/firestore';
import { format } from 'date-fns';
import { es } from 'date-fns/locale';
import { Loader2 } from 'lucide-react';

import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from '@/components/ui/scroll-area';
import { Input } from '@/components/ui/input';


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

export default function HistorialPage() {
    const firestore = useFirestore();
    
    // Data fetching
    const requestsQuery = useMemoFirebase(() =>
        firestore ? query(collection(firestore, 'taxi_requests'), orderBy('requestTime', 'desc')) : null,
        [firestore]
    );
    const { data: requests, isLoading: isLoadingRequests } = useCollection(requestsQuery);
    
    // State for filters
    const [searchTerm, setSearchTerm] = useState('');
    
    const [isClient, setIsClient] = useState(false);

    useEffect(() => {
        setIsClient(true);
    }, []);

    // Filtering logic for the table
    const filteredRequests = useMemo(() => {
        if (!requests) return [];
        if (!searchTerm.trim()) {
            return requests;
        }

        const lowercasedTerm = searchTerm.toLowerCase();

        return requests.filter(req => 
            req.businessName?.toLowerCase().includes(lowercasedTerm) ||
            req.driverName?.toLowerCase().includes(lowercasedTerm) ||
            req.driverVehiclePlate?.toLowerCase().includes(lowercasedTerm) ||
            req.pickupLocation?.toLowerCase().includes(lowercasedTerm)
        );
    }, [requests, searchTerm]);

    const isLoading = isLoadingRequests;

    return (
        <div className="p-4 h-full flex flex-col">
            <div className="space-y-1 mb-4">
                <h1 className="text-2xl font-bold font-headline tracking-tight">Historial de Servicios</h1>
                <p className="text-muted-foreground">Consulta el registro completo de todos los servicios solicitados en la plataforma.</p>
            </div>
            <Card className="flex-1 flex flex-col overflow-hidden">
                <CardHeader>
                    <CardTitle>Todos los Servicios</CardTitle>
                    <CardDescription>
                        Busca por portería, conductor, placa o dirección para filtrar el historial.
                    </CardDescription>
                </CardHeader>
                <CardContent className="flex-1 flex flex-col overflow-hidden">
                     <div className="mb-4">
                        <Input
                            placeholder="Buscar por portería, conductor, placa o dirección..."
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                        />
                    </div>

                    <ScrollArea className="flex-1">
                        <Table>
                            <TableHeader>
                                <TableRow>
                                    <TableHead>Portería</TableHead>
                                    <TableHead>Conductor</TableHead>
                                    <TableHead>Fecha</TableHead>
                                    <TableHead>Estado</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {isLoading && (
                                    <TableRow>
                                        <TableCell colSpan={4} className="h-24 text-center">
                                            <Loader2 className="mx-auto h-6 w-6 animate-spin text-muted-foreground" />
                                        </TableCell>
                                    </TableRow>
                                )}
                                {!isLoading && filteredRequests.length > 0 ? filteredRequests.map(req => (
                                    <TableRow key={req.id}>
                                        <TableCell>
                                            <div className="font-medium">{req.businessName}</div>
                                            <div className="text-xs text-muted-foreground">{req.pickupLocation}</div>
                                        </TableCell>
                                        <TableCell>
                                            {req.driverName ? (
                                                <>
                                                    <div className="font-medium">{req.driverName}</div>
                                                    <div className="text-xs text-muted-foreground">{req.driverVehiclePlate}</div>
                                                </>
                                            ) : (
                                                <span className="text-xs text-muted-foreground">N/A</span>
                                            )}
                                        </TableCell>
                                        <TableCell className="text-xs">
                                            {isClient && req.requestTime ? format(req.requestTime.toDate(), 'dd/MM/yy hh:mm a', { locale: es }) : '...'}
                                        </TableCell>
                                        <TableCell>
                                            <Badge variant={getStatusVariant(req.status)}>{getStatusText(req.status)}</Badge>
                                        </TableCell>
                                    </TableRow>
                                )) : !isLoading && (
                                    <TableRow>
                                        <TableCell colSpan={4} className="h-24 text-center">
                                            No se encontraron servicios con los filtros aplicados.
                                        </TableCell>
                                    </TableRow>
                                )}
                            </TableBody>
                        </Table>
                    </ScrollArea>
                </CardContent>
            </Card>
        </div>
    );
}
