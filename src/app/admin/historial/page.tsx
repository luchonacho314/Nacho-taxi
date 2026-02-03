"use client";

import { useState, useMemo, useEffect } from 'react';
import { useFirestore, useCollection, useMemoFirebase } from '@/firebase';
import { collection, query, orderBy } from 'firebase/firestore';
import { format } from 'date-fns';
import { es } from 'date-fns/locale';
import { Loader2, Building, Car, X, Search } from 'lucide-react';

import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from '@/components/ui/scroll-area';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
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

// Helper to safely convert Firestore Timestamp or other date formats to Date
const safeToDate = (ts: any) => {
    if (!ts) return null;
    let date: Date;
    if (typeof ts.toDate === 'function') {
        date = ts.toDate();
    } else if (ts instanceof Date) {
        date = ts;
    } else if (ts && typeof ts.seconds === 'number') {
        date = new Date(ts.seconds * 1000);
    } else {
        date = new Date(ts);
    }
    return isNaN(date.getTime()) ? null : date;
};

export default function HistorialPage() {
    const firestore = useFirestore();
    
    // Data fetching
    const requestsQuery = useMemoFirebase(() =>
        firestore ? query(collection(firestore, 'taxi_requests'), orderBy('requestTime', 'desc')) : null,
        [firestore]
    );
    const { data: requests, isLoading: isLoadingRequests } = useCollection(requestsQuery);

    const businessesQuery = useMemoFirebase(() => firestore ? collection(firestore, 'businesses') : null, [firestore]);
    const { data: businesses, isLoading: isLoadingBusinesses } = useCollection(businessesQuery);

    const driversQuery = useMemoFirebase(() => firestore ? collection(firestore, 'taxi_drivers') : null, [firestore]);
    const { data: drivers, isLoading: isLoadingDrivers } = useCollection(driversQuery);
    
    // State for search and filtering
    const [searchTerm, setSearchTerm] = useState('');
    const [selectedFilter, setSelectedFilter] = useState<{id: string, name: string, type: 'business' | 'driver'} | null>(null);
    const [showSuggestions, setShowSuggestions] = useState(false);
    
    const [isClient, setIsClient] = useState(false);

    // Pagination state
    const [pageIndex, setPageIndex] = useState(0);
    const [pageSize, setPageSize] = useState(5);

    useEffect(() => {
        setIsClient(true);
    }, []);

    // Suggestions logic
    const suggestions = useMemo(() => {
        if (!searchTerm) return [];
        const lowercasedTerm = searchTerm.toLowerCase();
        
        const businessSuggestions = (businesses || [])
            .filter(b => b.name && b.name.toLowerCase().includes(lowercasedTerm))
            .map(b => ({ ...b, type: 'business' as const }));

        const driverSuggestions = (drivers || [])
            .filter(d => 
                (d.name && d.name.toLowerCase().includes(lowercasedTerm)) ||
                (d.licensePlate && d.licensePlate.toLowerCase().includes(lowercasedTerm))
            )
            .map(d => ({ ...d, type: 'driver' as const }));

        return [...businessSuggestions, ...driverSuggestions].slice(0, 10);
    }, [searchTerm, businesses, drivers]);


    // Filtering logic for the table
    const { filteredRequests, completedCount, cancelledCount } = useMemo(() => {
        if (!requests) return { filteredRequests: [], completedCount: 0, cancelledCount: 0 };
        
        if (!selectedFilter) {
             return { filteredRequests: requests, completedCount: requests.filter(req => req.status === 'completed').length, cancelledCount: requests.filter(req => req.status === 'cancelled').length };
        }

        const filtered = requests.filter(req => {
            if (selectedFilter.type === 'business') {
                return req.businessId === selectedFilter.id;
            }
            if (selectedFilter.type === 'driver') {
                return req.driverId === selectedFilter.id;
            }
            return false;
        });

        const completed = filtered.filter(req => req.status === 'completed').length;
        const cancelled = filtered.filter(req => req.status === 'cancelled').length;

        return { filteredRequests: filtered, completedCount: completed, cancelledCount: cancelled };

    }, [requests, selectedFilter]);

    useEffect(() => {
        setPageIndex(0);
    }, [selectedFilter]);

    const paginatedRequests = useMemo(() => {
        if (pageSize === -1) return filteredRequests;
        const start = pageIndex * pageSize;
        const end = start + pageSize;
        return filteredRequests.slice(start, end);
    }, [filteredRequests, pageIndex, pageSize]);

    const pageCount = useMemo(() => {
        if (pageSize === -1) return 1;
        if (filteredRequests.length === 0) return 0;
        return Math.ceil(filteredRequests.length / pageSize);
    }, [filteredRequests.length, pageSize]);

    const canPreviousPage = pageIndex > 0;
    const canNextPage = pageIndex < pageCount - 1;

    const nextPage = () => {
        if (canNextPage) setPageIndex(pageIndex + 1);
    };

    const previousPage = () => {
        if (canPreviousPage) setPageIndex(pageIndex - 1);
    };

    const handleSelectSuggestion = (suggestion: {id: string, name: string, type: 'business' | 'driver', licensePlate?: string, address?: string}) => {
        setSelectedFilter({ id: suggestion.id, name: suggestion.name, type: suggestion.type });
        setSearchTerm(suggestion.name);
        setShowSuggestions(false);
    };

    const clearFilter = () => {
        setSelectedFilter(null);
        setSearchTerm('');
    };

    const isLoading = isLoadingRequests || isLoadingBusinesses || isLoadingDrivers;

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
                        Busca por portería, conductor o placa para filtrar el historial.
                    </CardDescription>
                </CardHeader>
                <CardContent className="flex-1 flex flex-col overflow-hidden">
                     <div className="mb-4 space-y-4">
                        <div className="relative">
                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                            <Input
                                placeholder="Buscar por portería o conductor..."
                                value={searchTerm}
                                onChange={(e) => {
                                    setSearchTerm(e.target.value);
                                    if (!showSuggestions) setShowSuggestions(true);
                                    if(e.target.value === '') {
                                        clearFilter();
                                    }
                                }}
                                onBlur={() => setTimeout(() => setShowSuggestions(false), 200)}
                                onFocus={() => searchTerm && setShowSuggestions(true)}
                                className="pl-10"
                            />
                             {showSuggestions && suggestions.length > 0 && (
                                <div className="absolute z-10 w-full mt-1 bg-card border rounded-md shadow-lg max-h-60 overflow-y-auto">
                                    <ul className="py-1">
                                        {suggestions.map(s => (
                                            <li
                                                key={s.id}
                                                className="px-3 py-2 cursor-pointer hover:bg-accent"
                                                onMouseDown={() => handleSelectSuggestion(s)}
                                            >
                                                <div className="flex items-center gap-3">
                                                     {s.type === 'business' ? <Building className="h-4 w-4 text-muted-foreground" /> : <Car className="h-4 w-4 text-muted-foreground" />}
                                                     <div>
                                                        <p className="font-medium">{s.name}</p>
                                                        <p className="text-xs text-muted-foreground">{s.type === 'driver' ? s.licensePlate : s.address}</p>
                                                     </div>
                                                </div>
                                            </li>
                                        ))}
                                    </ul>
                                </div>
                            )}
                        </div>

                        {selectedFilter && (
                            <Card>
                                <CardContent className="p-4 flex justify-between items-center">
                                    <div>
                                        <p className="text-sm text-muted-foreground">Mostrando resultados para:</p>
                                        <p className="font-bold">{selectedFilter.name}</p>
                                        <div className="flex gap-4 mt-1 text-sm">
                                            <p><span className="font-semibold">{completedCount}</span> Finalizados</p>
                                            <p><span className="font-semibold">{cancelledCount}</span> Cancelados</p>
                                        </div>
                                    </div>
                                    <Button variant="ghost" size="icon" onClick={clearFilter}>
                                        <X className="h-4 w-4" />
                                        <span className="sr-only">Limpiar filtro</span>
                                    </Button>
                                </CardContent>
                            </Card>
                        )}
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
                                {!isLoading && paginatedRequests.length > 0 ? paginatedRequests.map(req => {
                                    const rTime = safeToDate(req.requestTime);
                                    return (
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
                                                {isClient && rTime ? format(rTime, 'dd/MM/yy hh:mm a', { locale: es }) : '...'}
                                            </TableCell>
                                            <TableCell>
                                                <Badge variant={getStatusVariant(req.status)}>{getStatusText(req.status)}</Badge>
                                            </TableCell>
                                        </TableRow>
                                    )
                                }) : !isLoading && (
                                    <TableRow>
                                        <TableCell colSpan={4} className="h-24 text-center">
                                            {selectedFilter ? 'No se encontraron servicios para esta selección.' : 'No hay servicios en el historial.'}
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
                        totalRows={filteredRequests.length}
                    />
                </CardContent>
            </Card>
        </div>
    );
}
