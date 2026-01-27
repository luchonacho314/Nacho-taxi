"use client";

import { useState, useMemo, useEffect } from 'react';
import { useFirestore, useCollection, useMemoFirebase } from '@/firebase';
import { collection, query, orderBy } from 'firebase/firestore';
import { format } from 'date-fns';
import { es } from 'date-fns/locale';
import { Loader2, X } from 'lucide-react';

import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from '@/components/ui/scroll-area';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';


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

    const businessesQuery = useMemoFirebase(() => firestore ? query(collection(firestore, 'businesses'), orderBy('name')) : null, [firestore]);
    const { data: businesses, isLoading: isLoadingBusinesses } = useCollection(businessesQuery);

    const driversQuery = useMemoFirebase(() => firestore ? query(collection(firestore, 'taxi_drivers'), orderBy('name')) : null, [firestore]);
    const { data: drivers, isLoading: isLoadingDrivers } = useCollection(driversQuery);
    
    // State for filters
    const [businessSearchTerm, setBusinessSearchTerm] = useState('');
    const [driverSearchTerm, setDriverSearchTerm] = useState('');
    const [selectedBusinessId, setSelectedBusinessId] = useState('');
    const [selectedDriverId, setSelectedDriverId] = useState('');
    const [businessPopoverOpen, setBusinessPopoverOpen] = useState(false);
    const [driverPopoverOpen, setDriverPopoverOpen] = useState(false);
    
    const [isClient, setIsClient] = useState(false);

    useEffect(() => {
        setIsClient(true);
    }, []);

    // Filtered lists for dropdowns
    const filteredBusinessesForSelect = useMemo(() => {
        if (!businessSearchTerm) return businesses;
        return businesses?.filter(b => b.name.toLowerCase().includes(businessSearchTerm.toLowerCase()));
    }, [businesses, businessSearchTerm]);

    const filteredDriversForSelect = useMemo(() => {
        if (!driverSearchTerm) return drivers;
        return drivers?.filter(d => 
            d.name.toLowerCase().includes(driverSearchTerm.toLowerCase()) || 
            (d.licensePlate && d.licensePlate.toLowerCase().includes(driverSearchTerm.toLowerCase()))
        );
    }, [drivers, driverSearchTerm]);

    // Derived state for selected entities
    const selectedBusiness = useMemo(() => businesses?.find(b => b.id === selectedBusinessId), [businesses, selectedBusinessId]);
    const selectedDriver = useMemo(() => drivers?.find(d => d.id === selectedDriverId), [drivers, selectedDriverId]);

    // Counter logic
    const serviceStats = useMemo(() => {
        if (!requests || (!selectedBusinessId && !selectedDriverId)) return null;

        let targetRequests = requests;
        let name = 'Selección';

        if (selectedBusinessId) {
            targetRequests = targetRequests.filter(req => req.businessId === selectedBusinessId);
            name = selectedBusiness?.name || 'Portería';
        } else if (selectedDriverId) {
            targetRequests = targetRequests.filter(req => req.driverId === selectedDriverId);
            name = selectedDriver?.name || 'Conductor';
        }

        const completed = targetRequests.filter(r => r.status === 'completed').length;
        const cancelled = targetRequests.filter(r => r.status === 'cancelled').length;
        
        return {
            name,
            completed,
            cancelled,
        };
    }, [requests, selectedBusinessId, selectedDriverId, selectedBusiness, selectedDriver]);

    // Filtering logic for the table
    const filteredRequests = useMemo(() => {
        if (!requests) return [];
        if (selectedBusinessId) {
            return requests.filter(req => req.businessId === selectedBusinessId);
        }
        if (selectedDriverId) {
            return requests.filter(req => req.driverId === selectedDriverId);
        }
        return requests;
    }, [requests, selectedBusinessId, selectedDriverId]);

    const handleClearFilters = () => {
        setSelectedBusinessId('');
        setSelectedDriverId('');
        setBusinessSearchTerm('');
        setDriverSearchTerm('');
        setBusinessPopoverOpen(false);
        setDriverPopoverOpen(false);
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
                        Filtra para ver el historial de servicios de una portería o conductor específico.
                    </CardDescription>
                </CardHeader>
                <CardContent className="flex-1 flex flex-col overflow-hidden">
                     <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                        <Popover open={businessPopoverOpen} onOpenChange={setBusinessPopoverOpen}>
                            <PopoverTrigger asChild>
                                <Input
                                    placeholder="Buscar portería..."
                                    value={businessSearchTerm}
                                    onChange={(e) => {
                                        setBusinessSearchTerm(e.target.value);
                                        setSelectedBusinessId('');
                                        setDriverSearchTerm('');
                                        setSelectedDriverId('');
                                        if (e.target.value) {
                                            setBusinessPopoverOpen(true);
                                        } else {
                                            setBusinessPopoverOpen(false);
                                        }
                                    }}
                                />
                            </PopoverTrigger>
                            <PopoverContent className="p-0" align="start">
                                <ScrollArea className="h-auto max-h-48">
                                    {isLoadingBusinesses ? (
                                        <div className="p-4 text-center text-sm text-muted-foreground">Cargando...</div>
                                    ) : filteredBusinessesForSelect && filteredBusinessesForSelect.length > 0 ? (
                                        filteredBusinessesForSelect.map(b => (
                                            <Button
                                                key={b.id}
                                                variant="ghost"
                                                className="w-full justify-start rounded-md"
                                                onClick={() => {
                                                    setSelectedBusinessId(b.id);
                                                    setBusinessSearchTerm(b.name);
                                                    setBusinessPopoverOpen(false);
                                                }}
                                            >
                                                {b.name}
                                            </Button>
                                        ))
                                    ) : (
                                        <div className="p-4 text-center text-sm text-muted-foreground">No se encontraron porterías.</div>
                                    )}
                                </ScrollArea>
                            </PopoverContent>
                        </Popover>
                        
                        <Popover open={driverPopoverOpen} onOpenChange={setDriverPopoverOpen}>
                            <PopoverTrigger asChild>
                                <Input
                                    placeholder="Buscar conductor por nombre o placa..."
                                    value={driverSearchTerm}
                                    onChange={(e) => {
                                        setDriverSearchTerm(e.target.value);
                                        setSelectedDriverId('');
                                        setBusinessSearchTerm('');
                                        setSelectedBusinessId('');
                                        if (e.target.value) {
                                            setDriverPopoverOpen(true);
                                        } else {
                                            setDriverPopoverOpen(false);
                                        }
                                    }}
                                />
                            </PopoverTrigger>
                            <PopoverContent className="p-0" align="start">
                                <ScrollArea className="h-auto max-h-48">
                                    {isLoadingDrivers ? (
                                        <div className="p-4 text-center text-sm text-muted-foreground">Cargando...</div>
                                    ) : filteredDriversForSelect && filteredDriversForSelect.length > 0 ? (
                                        filteredDriversForSelect.map(d => (
                                            <Button
                                                key={d.id}
                                                variant="ghost"
                                                className="w-full justify-start rounded-md"
                                                onClick={() => {
                                                    setSelectedDriverId(d.id);
                                                    setDriverSearchTerm(d.name);
                                                    setDriverPopoverOpen(false);
                                                }}
                                            >
                                                {d.name} ({d.licensePlate})
                                            </Button>
                                        ))
                                    ) : (
                                        <div className="p-4 text-center text-sm text-muted-foreground">No se encontraron conductores.</div>
                                    )}
                                </ScrollArea>
                            </PopoverContent>
                        </Popover>
                    </div>
                    
                    { (selectedBusinessId || selectedDriverId) && (
                        <div className="mb-4">
                            <Button variant="ghost" size="sm" onClick={handleClearFilters}>
                                <X className="h-4 w-4 mr-2" />
                                Limpiar filtro
                            </Button>
                        </div>
                    )}


                    {serviceStats && (
                        <Card className="mb-4 bg-muted/50">
                            <CardHeader className="p-4">
                                <CardTitle className="text-lg">{serviceStats.name}</CardTitle>
                                <CardDescription className="flex flex-wrap gap-x-4 gap-y-1 pt-1">
                                    <span>Finalizados: <span className="font-bold text-foreground">{serviceStats.completed}</span></span>
                                    <span>Cancelados: <span className="font-bold text-foreground">{serviceStats.cancelled}</span></span>
                                </CardDescription>
                            </CardHeader>
                        </Card>
                    )}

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
