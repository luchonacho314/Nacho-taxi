"use client";

import { useState, useMemo, useEffect } from 'react';
import { useUser, useFirestore, useCollection, useMemoFirebase } from '@/firebase';
import { collection, query, where } from 'firebase/firestore';
import { format } from 'date-fns';
import { es } from 'date-fns/locale';
import { Loader2, Wallet } from 'lucide-react';

import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ScrollArea } from '@/components/ui/scroll-area';
import { DataTablePagination } from '@/components/ui/data-table-pagination';

// Helper to format currency
const formatCurrency = (value: number) => {
    return new Intl.NumberFormat('es-CO', { 
        style: 'currency', 
        currency: 'COP', 
        minimumFractionDigits: 0 
    }).format(value);
};

export default function BilleteraPage() {
    const { user } = useUser();
    const firestore = useFirestore();
    
    // Simplified query without orderBy
    const servicesQuery = useMemoFirebase(() =>
        user ? query(
            collection(firestore, 'taxi_requests'),
            where('businessId', '==', user.uid),
            where('status', '==', 'completed')
        ) : null,
        [user, firestore]
    );
    const { data: completedServices, isLoading } = useCollection(servicesQuery);

    const [isClient, setIsClient] = useState(false);
    const [pageIndex, setPageIndex] = useState(0);
    const [pageSize, setPageSize] = useState(10);

    useEffect(() => {
        setIsClient(true);
    }, []);
    
    // Sort data on the client side
    const sortedServices = useMemo(() => {
        if (!completedServices) return [];
        return [...completedServices].sort((a, b) => {
            const timeA = a.requestTime?.toDate()?.getTime() || 0;
            const timeB = b.requestTime?.toDate()?.getTime() || 0;
            return timeB - timeA; // Descending order
        });
    }, [completedServices]);

    const balance = useMemo(() => {
        if (!completedServices) return 0;
        // Use completedServices directly for calculation, sorting is just for display
        return completedServices.reduce((acc, service) => acc + (service.gateFee || 900), 0); // Assuming 900 default if not present
    }, [completedServices]);

    const paginatedServices = useMemo(() => {
        if (pageSize === -1) return sortedServices;
        const start = pageIndex * pageSize;
        const end = start + pageSize;
        return sortedServices.slice(start, end);
    }, [sortedServices, pageIndex, pageSize]);

    const pageCount = useMemo(() => {
        if (!sortedServices) return 0;
        if (pageSize === -1) return 1;
        if (sortedServices.length === 0) return 0;
        return Math.ceil(sortedServices.length / pageSize);
    }, [sortedServices, pageSize]);

    const canPreviousPage = pageIndex > 0;
    const canNextPage = pageIndex < pageCount - 1;

    const nextPage = () => {
        if (canNextPage) setPageIndex(pageIndex + 1);
    };

    const previousPage = () => {
        if (canPreviousPage) setPageIndex(pageIndex - 1);
    };

    return (
        <div className="p-0 md:p-4 h-full flex flex-col space-y-6">
            <div className="space-y-1 px-4 md:px-0">
                <h1 className="text-2xl font-bold font-headline tracking-tight">Billetera</h1>
                <p className="text-muted-foreground">Consulta tu saldo acumulado por servicios completados.</p>
            </div>
            
            <div className="px-4 md:px-0">
                <Card className="shadow-md">
                  <CardHeader className="text-center">
                    <CardDescription>Saldo Acumulado Actual</CardDescription>
                    <CardTitle className="text-4xl font-bold font-headline tracking-tighter">
                      {isLoading ? <Loader2 className="h-8 w-8 mx-auto animate-spin" /> : formatCurrency(balance)}
                    </CardTitle>
                  </CardHeader>
                </Card>
            </div>

            <Card className="flex-1 flex flex-col overflow-hidden shadow-none md:shadow-sm border-none md:border">
                <CardHeader className="px-4 md:px-6">
                    <CardTitle>Servicios que Suman a tu Saldo</CardTitle>
                    <CardDescription>
                        Esta es la lista de servicios completados que componen tu saldo actual.
                    </CardDescription>
                </CardHeader>
                <CardContent className="flex-1 flex flex-col overflow-hidden p-0 md:p-6 md:pt-0">
                    <ScrollArea className="flex-1">
                        <Table>
                            <TableHeader>
                                <TableRow>
                                    <TableHead>Conductor</TableHead>
                                    <TableHead>Fecha</TableHead>
                                    <TableHead className="text-right">Tarifa Ganada</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {isLoading && (
                                    <TableRow>
                                        <TableCell colSpan={3} className="h-24 text-center">
                                            <Loader2 className="mx-auto h-6 w-6 animate-spin text-muted-foreground" />
                                        </TableCell>
                                    </TableRow>
                                )}
                                {!isLoading && paginatedServices.length > 0 ? paginatedServices.map(req => (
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
                                            {isClient && req.requestTime ? format(req.requestTime.toDate(), 'dd/MM/yy hh:mm a', { locale: es }) : '...'}
                                        </TableCell>
                                        <TableCell className="text-right font-mono">
                                            {formatCurrency(req.gateFee || 900)}
                                        </TableCell>
                                    </TableRow>
                                )) : !isLoading && (
                                    <TableRow>
                                        <TableCell colSpan={3} className="h-24 text-center">
                                            No hay servicios completados para mostrar.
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
                        totalRows={sortedServices?.length || 0}
                    />
                </CardContent>
            </Card>
        </div>
    );
}
