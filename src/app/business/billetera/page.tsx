
"use client";

import { useState, useMemo, useEffect } from 'react';
import { useUser, useFirestore, useCollection, useMemoFirebase } from '@/firebase';
import { collection, query, where, orderBy } from 'firebase/firestore';
import { format } from 'date-fns';
import { es } from 'date-fns/locale';
import { Loader2, Wallet, History, CheckCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';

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

    const servicesQuery = useMemoFirebase(() =>
        user ? query(
            collection(firestore, 'taxi_requests'),
            where('businessId', '==', user.uid),
            where('status', '==', 'completed')
        ) : null,
        [user, firestore]
    );
    const { data: completedServices, isLoading: isLoadingServices } = useCollection(servicesQuery);

    const [isClient, setIsClient] = useState(false);

    useEffect(() => {
        setIsClient(true);
    }, []);

    const totalEarnings = useMemo(() => {
        return completedServices?.reduce((acc, service) => acc + (service.gateFee || 900), 0) || 0;
    }, [completedServices]);

    const sortedServices = useMemo(() => {
        if (!completedServices) return [];
        // Sort descending by requestTime
        return [...completedServices].sort((a, b) => {
             const timeA = a.requestTime?.toDate()?.getTime() || 0;
             const timeB = b.requestTime?.toDate()?.getTime() || 0;
             return timeB - timeA;
        });
    }, [completedServices]);
    
    // Pagination state
    const [pageIndex, setPageIndex] = useState(0);
    const [pageSize, setPageSize] = useState(10);
    
    const paginatedServices = useMemo(() => {
        if (!sortedServices) return [];
        if (pageSize === -1) return sortedServices;
        const start = pageIndex * pageSize;
        const end = start + pageSize;
        return sortedServices.slice(start, end);
    }, [sortedServices, pageIndex, pageSize]);

    const pageCount = useMemo(() => {
        if (!sortedServices) return 0;
        if (pageSize === -1) return 1;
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


    const isLoading = isLoadingServices;

    return (
        <div className="p-0 md:p-4 h-full flex flex-col space-y-6">
            <div className="space-y-1 px-4 md:px-0">
                <h1 className="text-2xl font-bold font-headline tracking-tight">Billetera</h1>
                <p className="text-muted-foreground">Consulta tu saldo acumulado y el historial de servicios completados.</p>
            </div>
            
            <div className="px-4 md:px-0">
                <Card className="shadow-md">
                  <CardHeader>
                    <CardDescription>Saldo Acumulado</CardDescription>
                    <CardTitle className="text-4xl font-bold font-headline tracking-tighter">
                      {isLoading ? <Loader2 className="h-8 w-8 mx-auto animate-spin" /> : formatCurrency(totalEarnings)}
                    </CardTitle>
                  </CardHeader>
                </Card>
            </div>

            <Card className="flex-1 flex flex-col overflow-hidden shadow-none md:shadow-sm border-none md:border">
                <CardHeader className="px-4 md:px-6">
                    <CardTitle className="flex items-center gap-2"><History className="h-5 w-5" /> Historial de Ganancias</CardTitle>
                    <CardDescription>Servicios completados que suman a tu saldo.</CardDescription>
                </CardHeader>
                <CardContent className="flex-1 flex flex-col overflow-hidden p-0 md:p-6 md:pt-0">
                    <ScrollArea className="flex-1">
                        <Table>
                            <TableHeader>
                                <TableRow>
                                    <TableHead>Fecha</TableHead>
                                    <TableHead>Conductor</TableHead>
                                    <TableHead className="text-right">Ganancia</TableHead>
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
                                {!isLoading && paginatedServices.length > 0 ? paginatedServices.map(service => (
                                    <TableRow key={service.id}>
                                        <TableCell className="text-xs">
                                            {isClient && service.requestTime ? format(service.requestTime.toDate(), 'dd/MM/yy hh:mm a', { locale: es }) : '...'}
                                        </TableCell>
                                        <TableCell>
                                            <p className="font-medium">{service.driverName}</p>
                                            <p className="text-xs text-muted-foreground">{service.driverVehiclePlate}</p>
                                        </TableCell>
                                        <TableCell className="text-right font-mono font-semibold text-green-600">
                                            {formatCurrency(service.gateFee || 900)}
                                        </TableCell>
                                    </TableRow>
                                )) : !isLoading && (
                                    <TableRow>
                                        <TableCell colSpan={3} className="h-24 text-center">
                                            Aún no tienes ganancias registradas.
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
                        totalRows={sortedServices.length}
                    />
                </CardContent>
            </Card>
        </div>
    );
}

    