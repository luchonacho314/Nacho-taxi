
"use client";

import { useState, useMemo, useEffect } from 'react';
import { useFirestore, useCollection, useMemoFirebase } from '@/firebase';
import { collection, query } from 'firebase/firestore';
import { format, startOfDay, startOfWeek, startOfMonth, isAfter } from 'date-fns';
import { es } from 'date-fns/locale';
import { Loader2, Building, Car, X, Search, Calendar as CalendarIcon, Clock } from 'lucide-react';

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

    // Consulta base sin filtros de servidor para evitar errores de índices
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
                const reqDate = safeToDate(req.requestTime || req.createdAt);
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
            const dateA = safeToDate(a.requestTime || a.createdAt) || new Date(0);
            const dateB = safeToDate(b.requestTime || b.createdAt) || new Date(0);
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

    return (
        <div className="p-4 h-full flex flex-col space-y-4">
            <div className="space-y-1">
                <h1 className="text-2xl font-bold font-headline tracking-tight">Historial de Servicios</h1>
                <p className="text-muted-foreground">Consulta el registro detallado de la operación.</p>
            </div>

            {/* FILTROS DE FECHA (DÍA, SEMANA, MES) */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                <Card 
                    className={cn(
                        "cursor-pointer transition-all hover:border-primary/50 border-2", 
                        dateFilter === 'day' ? "border-primary bg-primary/10 shadow-md" : "border-zinc-200 bg-white"
                    )} 
                    onClick={() => setDateFilter('day')}
                >
                    <CardContent className="p-4 flex items-center gap-3">
                        <div className={cn("rounded-full p-2", dateFilter === 'day' ? "bg-primary text-black" : "bg-muted text-muted-foreground")}>
                            <CalendarIcon className="h-5 w-5" />
                        </div>
                        <div>
                            <p className="text-[10px] font-bold uppercase opacity-70">Hoy</p>
                            <p className="text-sm font-black">DÍA</p>
                        </div>
                    </CardContent>
                </Card>

                <Card 
                    className={cn(
                        "cursor-pointer transition-all hover:border-blue-500/50 border-2", 
                        dateFilter === 'week' ? "border-blue-500 bg-blue-500/10 shadow-md" : "border-zinc-200 bg-white"
                    )} 
                    onClick={() => setDateFilter('week')}
                >
                    <CardContent className="p-4 flex items-center gap-3">
                        <div className={cn("rounded-full p-2", dateFilter === 'week' ? "bg-blue-500 text-white" : "bg-muted text-muted-foreground")}>
                            <CalendarIcon className="h-5 w-5" />
                        </div>
                        <div>
                            <p className="text-[10px] font-bold uppercase opacity-70">7 Días</p>
                            <p className="text-sm font-black">SEMANA</p>
                        </div>
                    </CardContent>
                </Card>

                <Card 
                    className={cn(
                        "cursor-pointer transition-all hover:border-purple-500/50 border-2", 
                        dateFilter === 'month' ? "border-purple-500 bg-purple-500/10 shadow-md" : "border-zinc-200 bg-white"
                    )} 
                    onClick={() => setDateFilter('month')}
                >
                    <CardContent className="p-4 flex items-center gap-3">
                        <div className={cn("rounded-full p-2", dateFilter === 'month' ? "bg-purple-500 text-white" : "bg-muted text-muted-foreground")}>
                            <CalendarIcon className="h-5 w-5" />
                        </div>
                        <div>
                            <p className="text-[10px] font-bold uppercase opacity-70">30 Días</p>
                            <p className="text-sm font-black">MES</p>
                        </div>
                    </CardContent>
                </Card>

                <Card 
                    className={cn(
                        "cursor-pointer transition-all hover:border-zinc-500/50 border-2", 
                        dateFilter === 'all' ? "border-zinc-500 bg-zinc-500/10 shadow-md" : "border-zinc-200 bg-white"
                    )} 
                    onClick={() => setDateFilter('all')}
                >
                    <CardContent className="p-4 flex items-center gap-3">
                        <div className={cn("rounded-full p-2", dateFilter === 'all' ? "bg-zinc-500 text-white" : "bg-muted text-muted-foreground")}>
                            <Clock className="h-5 w-5" />
                        </div>
                        <div>
                            <p className="text-[10px] font-bold uppercase opacity-70">Todo</p>
                            <p className="text-sm font-black">HISTORIAL</p>
                        </div>
                    </CardContent>
                </Card>
            </div>

            <Card className="flex-1 flex flex-col overflow-hidden border-2">
                <CardHeader className="pb-2 flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div>
                        <CardTitle>Listado de Servicios</CardTitle>
                        <CardDescription>Operaciones en tiempo real.</CardDescription>
                    </div>
                    <div className="flex items-center gap-2">
                        <Badge variant="outline">{filteredRequests.length} Total</Badge>
                        <Badge variant="success" className="bg-green-600 text-white">{completedCount} Finalizados</Badge>
                        <Badge variant="destructive">{cancelledCount} Cancelados</Badge>
                    </div>
                </CardHeader>
                
                <CardContent className="flex-1 flex flex-col overflow-hidden space-y-4 pt-4">
                    <div className="relative">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                        <Input
                            placeholder="Buscar por portería, conductor o placa..."
                            value={searchTerm}
                            onChange={(e) => {
                                setSearchTerm(e.target.value);
                                if (!showSuggestions) setShowSuggestions(true);
                                if(e.target.value === '') clearFilter();
                            }}
                            onBlur={() => setTimeout(() => setShowSuggestions(false), 200)}
                            onFocus={() => searchTerm && setShowSuggestions(true)}
                            className="pl-10"
                        />
                        {showSuggestions && suggestions.length > 0 && (
                            <div className="absolute z-50 w-full mt-1 bg-card border-2 rounded-lg shadow-xl max-h-60 overflow-y-auto">
                                <ul className="py-1">
                                    {suggestions.map(s => (
                                        <li key={s.id} className="px-4 py-2 cursor-pointer hover:bg-accent flex items-center gap-3" onMouseDown={() => handleSelectSuggestion(s)}>
                                            {s.type === 'business' ? <Building className="h-4 w-4 text-primary" /> : <Car className="h-4 w-4 text-primary" />}
                                            <div>
                                                <p className="font-bold text-sm">{s.name}</p>
                                                <p className="text-[10px] text-muted-foreground uppercase">{s.type === 'driver' ? s.licensePlate : s.address}</p>
                                            </div>
                                        </li>
                                    ))}
                                </ul>
                            </div>
                        )}
                    </div>

                    {selectedFilter && (
                        <div className="flex items-center justify-between bg-primary/5 border border-primary/20 p-2 rounded-md">
                            <div className="flex items-center gap-2">
                                {selectedFilter.type === 'business' ? <Building className="h-4 w-4" /> : <Car className="h-4 w-4" />}
                                <p className="text-xs font-bold uppercase">Filtrando por: {selectedFilter.name}</p>
                            </div>
                            <Button variant="ghost" size="icon" onClick={clearFilter} className="h-6 w-6"><X className="h-4 w-4" /></Button>
                        </div>
                    )}

                    <ScrollArea className="flex-1 border rounded-md">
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
                                {isLoadingRequests ? (
                                    <TableRow><TableCell colSpan={4} className="h-40 text-center"><Loader2 className="mx-auto h-8 w-8 animate-spin text-primary" /></TableCell></TableRow>
                                ) : paginatedRequests.length > 0 ? paginatedRequests.map(req => {
                                    const rTime = safeToDate(req.requestTime || req.createdAt);
                                    return (
                                        <TableRow key={req.id}>
                                            <TableCell>
                                                <div className="font-bold text-xs uppercase">{req.businessName}</div>
                                                <div className="text-[10px] text-muted-foreground truncate max-w-[150px]">{req.pickupLocation}</div>
                                            </TableCell>
                                            <TableCell>
                                                {req.driverName ? (
                                                    <>
                                                        <div className="font-bold text-xs uppercase">{req.driverName}</div>
                                                        <Badge variant="outline" className="text-[9px] h-4 mt-0.5">{req.driverVehiclePlate}</Badge>
                                                    </>
                                                ) : <span className="text-[10px] italic text-muted-foreground">Sin asignar</span>}
                                            </TableCell>
                                            <TableCell className="text-[10px] font-medium uppercase">
                                                {isClient && rTime ? format(rTime, 'dd/MM/yy - hh:mm a', { locale: es }) : '...'}
                                            </TableCell>
                                            <TableCell className="text-center">
                                                <Badge variant={getStatusVariant(req.status)} className="text-[9px] uppercase font-black">{getStatusText(req.status)}</Badge>
                                            </TableCell>
                                        </TableRow>
                                    )
                                }) : (
                                    <TableRow><TableCell colSpan={4} className="h-40 text-center text-muted-foreground">No se encontraron servicios.</TableCell></TableRow>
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
