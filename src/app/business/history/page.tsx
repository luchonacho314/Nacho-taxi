
"use client";

import { useState, useMemo, useEffect } from 'react';
import { useUser, useFirestore, useCollection, useMemoFirebase } from '@/firebase';
import { collection, query, where } from 'firebase/firestore';
import { format } from 'date-fns';
import { es } from 'date-fns/locale';
import { Loader2 } from 'lucide-react';

import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from '@/components/ui/scroll-area';
import { DataTablePagination } from '@/components/ui/data-table-pagination';


const getStatusVariant = (status: string) => {
  switch (status) {
    case 'completed':
      return 'success';
    case 'pending':
      return 'default';
    case 'accepted':
      return 'info';
    case 'arrived':
      return 'outline';
    case 'started':
      return 'ongoing';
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

// Helper para convertir Timestamps de Firestore o fechas a objetos Date de JS
const safeToDate = (ts: any): Date | null => {
    if (!ts) return null;
    let date: Date;
    try {
        if (typeof ts.toDate === 'function') {
            date = ts.toDate();
        } else if (ts instanceof Date) {
            date = ts;
        } else if (ts && typeof ts.seconds === 'number') {
            date = new Date(ts.seconds * 1000 + (ts.nanoseconds ? ts.nanoseconds / 1000000 : 0));
        } else {
            date = new Date(ts);
        }
        return isNaN(date.getTime()) ? null : date;
    } catch (e) {
        return null;
    }
};

export default function HistoryPage() {
    const { user } = useUser();
    const firestore = useFirestore();
    
    // SOLUCIÓN DE RAÍZ: Eliminamos el orderBy de la consulta de Firestore.
    // Esto evita la necesidad de índices compuestos que causan el error de "insufficient permissions".
    const requestsQuery = useMemoFirebase(() =>
        user ? query(
            collection(firestore, 'taxi_requests'),
            where('businessId', '==', user.uid)
        ) : null,
        [user, firestore]
    );
    const { data: requests, isLoading: isLoadingRequests } = useCollection(requestsQuery);

    const [isClient, setIsClient] = useState(false);
    const [pageIndex, setPageIndex] = useState(0);
    const [pageSize, setPageSize] = useState(10);

    useEffect(() => {
        setIsClient(true);
    }, []);

    // ORDENAMIENTO Y PAGINACIÓN EN MEMORIA
    const paginatedRequests = useMemo(() => {
        if (!requests) return [];
        
        // Ordenamos por requestTime desc (LIFO - lo más reciente arriba)
        const sorted = [...requests].sort((a, b) => {
            const dateA = safeToDate(a.requestTime) || new Date(0);
            const dateB = safeToDate(b.requestTime) || new Date(0);
            return dateB.getTime() - dateA.getTime();
        });

        if (pageSize === -1) return sorted;
        const start = pageIndex * pageSize;
        const end = start + pageSize;
        return sorted.slice(start, end);
    }, [requests, pageIndex, pageSize]);

    const pageCount = useMemo(() => {
        if (!requests) return 0;
        if (pageSize === -1) return 1;
        if (requests.length === 0) return 0;
        return Math.ceil(requests.length / pageSize);
    }, [requests, pageSize]);

    const canPreviousPage = pageIndex > 0;
    const canNextPage = pageIndex < pageCount - 1;

    const nextPage = () => {
        if (canNextPage) setPageIndex(pageIndex + 1);
    };

    const previousPage = () => {
        if (canPreviousPage) setPageIndex(pageIndex - 1);
    };

    return (
        <div className="p-0 md:p-4 h-full flex flex-col">
            <div className="space-y-1 mb-6 px-4 md:px-0">
                <h1 className="text-2xl font-bold font-headline tracking-tight">Historial de Servicios</h1>
                <p className="text-muted-foreground">Consulta el registro completo de tus servicios solicitados.</p>
            </div>
            <Card className="flex-1 flex flex-col overflow-hidden shadow-none md:shadow-sm border-none md:border">
                <CardHeader className="px-4 md:px-6">
                    <CardTitle>Todos tus Servicios</CardTitle>
                </CardHeader>
                <CardContent className="flex-1 flex flex-col overflow-hidden p-0 md:p-6 md:pt-0">
                    <ScrollArea className="flex-1">
                        <Table>
                            <TableHeader>
                                <TableRow>
                                    <TableHead>Conductor</TableHead>
                                    <TableHead>Fecha</TableHead>
                                    <TableHead>Estado</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {isLoadingRequests && (
                                    <TableRow>
                                        <TableCell colSpan={3} className="h-24 text-center">
                                            <Loader2 className="mx-auto h-6 w-6 animate-spin text-muted-foreground" />
                                        </TableCell>
                                    </TableRow>
                                )}
                                {!isLoadingRequests && paginatedRequests.length > 0 ? paginatedRequests.map(req => {
                                    const rDate = safeToDate(req.requestTime);
                                    return (
                                        <TableRow key={req.id}>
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
                                                {isClient && rDate ? format(rDate, 'dd/MM/yy hh:mm a', { locale: es }) : '...'}
                                            </TableCell>
                                            <TableCell>
                                                <Badge variant={getStatusVariant(req.status)}>{getStatusText(req.status)}</Badge>
                                            </TableCell>
                                        </TableRow>
                                    )
                                }) : !isLoadingRequests && (
                                    <TableRow>
                                        <TableCell colSpan={3} className="h-24 text-center">
                                            No has solicitado servicios todavía.
                                        </TableCell>
                                    </TableRow>
                                )}
                            </TableBody>
                        </Table>
                    </ScrollArea>
                    <DataTablePagination
                        pageIndex={pageIndex}
                        pageCount={pageCount}
                        pageSize={pageSize}
                        setPageSize={setPageSize}
                        setPageIndex={setPageIndex}
                        previousPage={previousPage}
                        nextPage={nextPage}
                        canPreviousPage={canPreviousPage}
                        canNextPage={canNextPage}
                        totalRows={requests?.length || 0}
                    />
                </CardContent>
            </Card>
        </div>
    );
}
