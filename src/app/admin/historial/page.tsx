
"use client";

import { useState, useMemo, useEffect } from 'react';
import { useFirestore, useCollection, useMemoFirebase } from '@/firebase';
import { collection, query } from 'firebase/firestore';
import { format, startOfDay, startOfWeek, startOfMonth, isAfter } from 'date-fns';
import { es } from 'date-fns/locale';
import { Loader2, Building, Car, X, Search, Calendar as CalendarIcon } from 'lucide-react';

import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from '@/components/ui/scroll-area';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { DataTablePagination } from '@/components/ui/data-table-pagination';
import { cn } from '@/lib/utils';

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
    
    // Filtros de estado
    const [dateFilter, setDateFilter] = useState<'all' | 'day' | 'week' | 'month'>('all');
    const [searchTerm, setSearchTerm] = useState('');
    const [selectedFilter, setSelectedFilter] = useState<{id: string, name: string, type: 'business' | 'driver'} | null>(null);
    const [showSuggestions, setShowSuggestions] = useState(false);
    
    // Paginación
    const [pageIndex, setPageIndex] = useState(0);
    const [pageSize, setPageSize] = useState(10);
    const [isClient, setIsClient] = useState(false);

    useEffect(() => {
        setIsClient(true);
    }, []);

    // Consulta base (sin orderBy para evitar errores de índices/permisos)
    const requestsQuery = useMemoFirebase(() =>
        firestore ? query(collection(firestore, 'taxi_requests')) : null,
        [firestore]
    );
    const { data: requests, isLoading: isLoadingRequests } = useCollection(requestsQuery);

    const businessesQuery = useMemoFirebase(() => firestore ? collection(firestore, 'businesses') : null, [firestore]);
    const { data: businesses } = useCollection(businessesQuery);

    const driversQuery = useMemoFirebase(() => firestore ? collection(firestore, 'taxi_drivers') : null, [firestore]);
    const { data: drivers } = useCollection(driversQuery);

    // Lógica de sugerencias para el buscador
    const suggestions = useMemo(() => {
        if (!searchTerm || searchTerm.length < 2) return [];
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

    // FILTRADO Y ORDENAMIENTO COMPLETO EN MEMORIA (BLINDAJE DE RAÍZ)
    const { filteredRequests, completedCount, cancelledCount } = useMemo(() => {
        if (!requests) return { filteredRequests: [], completedCount: 0, cancelledCount: 0 };
        
        let result = [...requests];

        // 1. Filtro por Fecha
        if (dateFilter !== 'all') {
            const now = new Date();
            let limitDate: Date;
            if (dateFilter === 'day') limitDate = startOfDay(now);
            else if (dateFilter === 'week') limitDate = startOfWeek(now, { weekStartsOn: 1 });
            else limitDate = startOfMonth(now);

            result = result.filter(req => {
                const reqDate = safeToDate(req.requestTime);
                return reqDate && isAfter(reqDate, limitDate);
            });
        }

        // 2. Filtro por Entidad (Portería o Conductor)
        if (selectedFilter) {
            result = result.filter(req => {
                if (selectedFilter.type === 'business') return req.businessId === selectedFilter.id;
                if (selectedFilter.type === 'driver') return req.driverId === selectedFilter.id;
                return false;
            });
        }

        // 3. Ordenamiento LIFO (Más recientes primero)
        result.sort((a, b) => {
            const dateA = safeToDate(a.requestTime) || new Date(0);
            const dateB = safeToDate(b.requestTime) || new Date(0);
            return dateB.getTime() - dateA.getTime();
        });

        const completed = result.filter(req => req.status === 'completed').length;
        const cancelled = result.filter(req => req.status === 'cancelled').length;

        return { filteredRequests: result, completedCount: completed, cancelledCount: cancelled };

    }, [requests, selectedFilter, dateFilter]);

    useEffect(() => {
        setPageIndex(0);
    }, [selectedFilter, dateFilter]);

    const paginatedRequests = useMemo(() => {
        const start = pageIndex * pageSize;
        return filteredRequests.slice(start, start + pageSize);
    }, [filteredRequests, pageIndex, pageSize]);

    const pageCount = Math.ceil(filteredRequests.length / (pageSize || 1));

    const handleSelectSuggestion = (suggestion: any) => {
        setSelectedFilter({ id: suggestion.id, name: suggestion.name, type: suggestion.type });
        setSearchTerm(suggestion.name);
        setShowSuggestions(false);
    };

    const clearFilter = () => {
        setSelectedFilter(null);
        setSearchTerm('');
    };

    const isLoading = isLoadingRequests;

    return (
        <div className="p-4 h-full flex flex-col space-y-4">
            <div className="space-y-1">
                <h1 className="text-2xl font-bold font-headline tracking-tight">Historial de Servicios</h1>
                <p className="text-muted-foreground">Registro centralizado de toda la operación.</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                <Card className={cn("cursor-pointer transition-all", dateFilter === 'day' && "border-primary bg-primary/5")} onClick={() => setDateFilter('day')}>
                    <CardContent className="p-4 flex items-center gap-3">
                        <div className="rounded-full bg-primary/10 p-2 text-primary"><CalendarIcon className="h-4 w-4" /></div>
                        <div><p className="text-xs font-medium text-muted-foreground uppercase">Hoy</p><p className="text-lg font-bold">Día</p></div>
                    </CardContent>
                </Card>
                <Card className={cn("cursor-pointer transition-all", dateFilter === 'week' && "border-primary bg-primary/5")} onClick={() => setDateFilter('week')}>
                    <CardContent className="p-4 flex items-center gap-3">
                        <div className="rounded-full bg-blue-100 p-2 text-blue-600 dark:bg-blue-900/30"><CalendarIcon className="h-4 w-4" /></div>
                        <div><p className="text-xs font-medium text-muted-foreground uppercase">Últimos 7 días</p><p className="text-lg font-bold">Semana</p></div>
                    </CardContent>
                </Card>
                <Card className={cn("cursor-pointer transition-all", dateFilter === 'month' && "border-primary bg-primary/5")} onClick={() => setDateFilter('month')}>
                    <CardContent className="p-4 flex items-center gap-3">
                        <div className="rounded-full bg-purple-100 p-2 text-purple-600 dark:bg-purple-900/30"><CalendarIcon className="h-4 w-4" /></div>
                        <div><p className="text-xs font-medium text-muted-foreground uppercase">Este mes</p><p className="text-lg font-bold">Mes</p></div>
                    </CardContent>
                </Card>
                <Card className={cn("cursor-pointer transition-all", dateFilter === 'all' && "border-primary bg-primary/5")} onClick={() => setDateFilter('all')}>
                    <CardContent className="p-4 flex items-center gap-3">
                        <div className="rounded-full bg-zinc-100 p-2 text-zinc-600 dark:bg-zinc-800"><CalendarIcon className="h-4 w-4" /></div>
                        <div><p className="text-xs font-medium text-muted-foreground uppercase">Registro total</p><p className="text-lg font-bold">Todo</p></div>
                    </CardContent>
                </Card>
            </div>

            <Card className="flex-1 flex flex-col overflow-hidden shadow-lg border-2">
                <CardHeader className="pb-2">
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                        <div>
                            <CardTitle>Listado de Servicios</CardTitle>
                            <CardDescription>Visualización en tiempo real de despachos.</CardDescription>
                        </div>
                        <div className="flex items-center gap-2">
                            <Badge variant="outline" className="h-8">{filteredRequests.length} Registros</Badge>
                            <Badge variant="success" className="h-8">{completedCount} Finalizados</Badge>
                            <Badge variant="destructive" className="h-8">{cancelledCount} Cancelados</Badge>
                        </div>
                    </div>
                </CardHeader>
                <CardContent className="flex-1 flex flex-col overflow-hidden space-y-4 pt-4">
                    <div className="relative">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                        <Input
                            placeholder="Buscar portería, conductor o placa..."
                            value={searchTerm}
                            onChange={(e) => {
                                setSearchTerm(e.target.value);
                                if (!showSuggestions) setShowSuggestions(true);
                                if(e.target.value === '') clearFilter();
                            }}
                            onBlur={() => setTimeout(() => setShowSuggestions(false), 200)}
                            onFocus={() => searchTerm && setShowSuggestions(true)}
                            className="pl-10 h-12 text-lg"
                        />
                        {showSuggestions && suggestions.length > 0 && (
                            <div className="absolute z-50 w-full mt-1 bg-card border-2 rounded-xl shadow-2xl max-h-60 overflow-y-auto">
                                <ul className="py-2">
                                    {suggestions.map(s => (
                                        <li key={s.id} className="px-4 py-3 cursor-pointer hover:bg-accent flex items-center gap-3" onMouseDown={() => handleSelectSuggestion(s)}>
                                            {s.type === 'business' ? <Building className="h-5 w-5 text-primary" /> : <Car className="h-5 w-5 text-primary" />}
                                            <div>
                                                <p className="font-bold">{s.name}</p>
                                                <p className="text-xs text-muted-foreground uppercase">{s.type === 'driver' ? s.licensePlate : s.address}</p>
                                            </div>
                                        </li>
                                    ))}
                                </ul>
                            </div>
                        )}
                    </div>

                    {selectedFilter && (
                        <div className="flex items-center justify-between bg-primary/10 border-2 border-primary/20 p-3 rounded-lg animate-in fade-in">
                            <div className="flex items-center gap-3">
                                {selectedFilter.type === 'business' ? <Building className="h-5 w-5 text-primary" /> : <Car className="h-5 w-5 text-primary" />}
                                <p className="font-black text-primary uppercase">Filtrando por: {selectedFilter.name}</p>
                            </div>
                            <Button variant="ghost" size="icon" onClick={clearFilter} className="text-primary hover:bg-primary/20"><X className="h-5 w-5" /></Button>
                        </div>
                    )}

                    <ScrollArea className="flex-1 border rounded-lg bg-card">
                        <Table>
                            <TableHeader className="bg-muted/50 sticky top-0 z-10">
                                <TableRow>
                                    <TableHead className="font-bold">Portería / Origen</TableHead>
                                    <TableHead className="font-bold">Conductor / Placa</TableHead>
                                    <TableHead className="font-bold">Fecha y Hora</TableHead>
                                    <TableHead className="font-bold text-center">Estado</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {isLoading ? (
                                    <TableRow><TableCell colSpan={4} className="h-40 text-center"><Loader2 className="mx-auto h-8 w-8 animate-spin text-primary" /><p className="mt-2 text-sm font-medium">Cargando historial...</p></TableCell></TableRow>
                                ) : paginatedRequests.length > 0 ? paginatedRequests.map(req => {
                                    const rTime = safeToDate(req.requestTime);
                                    return (
                                        <TableRow key={req.id} className="hover:bg-muted/30">
                                            <TableCell>
                                                <div className="font-bold text-sm uppercase">{req.businessName}</div>
                                                <div className="text-xs text-muted-foreground truncate max-w-[200px]">{req.pickupLocation}</div>
                                            </TableCell>
                                            <TableCell>
                                                {req.driverName ? (
                                                    <>
                                                        <div className="font-bold text-sm uppercase">{req.driverName}</div>
                                                        <Badge variant="outline" className="font-mono text-[10px] mt-1">{req.driverVehiclePlate}</Badge>
                                                    </>
                                                ) : <span className="text-xs italic text-muted-foreground">Sin asignar</span>}
                                            </TableCell>
                                            <TableCell className="text-[11px] font-medium uppercase">
                                                {isClient && rTime ? format(rTime, 'dd/MM/yy - hh:mm a', { locale: es }) : '...'}
                                            </TableCell>
                                            <TableCell className="text-center">
                                                <Badge variant={getStatusVariant(req.status)} className="font-black uppercase text-[10px]">{getStatusText(req.status)}</Badge>
                                            </TableCell>
                                        </TableRow>
                                    )
                                }) : (
                                    <TableRow><TableCell colSpan={4} className="h-40 text-center text-muted-foreground">No se encontraron servicios con los filtros aplicados.</TableCell></TableRow>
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
                        previousPage={() => setPageIndex(p => p - 1)}
                        nextPage={() => setPageIndex(p => p + 1)}
                        canPreviousPage={pageIndex > 0}
                        canNextPage={pageIndex < pageCount - 1}
                        totalRows={filteredRequests.length}
                    />
                </CardContent>
            </Card>
        </div>
    );
}
