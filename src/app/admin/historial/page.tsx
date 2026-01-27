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
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Button } from '@/components/ui/button';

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
        let items = requests;

        if (selectedBusinessId) {
            items = items.filter(req => req.businessId === selectedBusinessId);
        } else if (businessSearchTerm) {
            items = items.filter(req => req.businessName.toLowerCase().includes(businessSearchTerm.toLowerCase()));
        } else if (selectedDriverId) {
            items = items.filter(req => req.driverId === selectedDriverId);
        } else if (driverSearchTerm) {
            items = items.filter(req => 
                (req.driverName && req.driverName.toLowerCase().includes(driverSearchTerm.toLowerCase())) ||
                (req.driverVehiclePlate && req.driverVehiclePlate.toLowerCase().includes(driverSearchTerm.toLowerCase()))
            );
        }
        
        return items;
    }, [requests, selectedBusinessId, businessSearchTerm, selectedDriverId, driverSearchTerm]);

    const handleClearFilters = () => {
        setSelectedBusinessId('');
        setSelectedDriverId('');
        setBusinessSearchTerm('');
        setDriverSearchTerm('');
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
                        <div className="space-y-2">
                            <Input
                                placeholder="Buscar portería..."
                                value={businessSearchTerm}
                                onChange={(e) => {
                                    setBusinessSearchTerm(e.target.value);
                                    setSelectedBusinessId('');
                                    setDriverSearchTerm('');
                                    setSelectedDriverId('');
                                }}
                            />
                            <Select 
                                value={selectedBusinessId}
                                onValueChange={(value) => { 
                                    setSelectedBusinessId(value); 
                                    const business = businesses?.find(b => b.id === value);
                                    if (business) {
                                        setBusinessSearchTerm(business.name);
                                    }
                                    setDriverSearchTerm('');
                                    setSelectedDriverId('');
                                }}
                                disabled={isLoadingBusinesses}
                            >
                                <SelectTrigger>
                                    <SelectValue placeholder="Seleccionar de la lista..." />
                                </SelectTrigger>
                                <SelectContent>
                                    {filteredBusinessesForSelect?.map(b => <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>)}
                                    {filteredBusinessesForSelect?.length === 0 && (
                                        <div className="p-2 text-center text-sm text-muted-foreground">
                                            No se encontraron porterías.
                                        </div>
                                    )}
                                </SelectContent>
                            </Select>
                        </div>
                        <div className="space-y-2">
                            <Input
                                placeholder="Buscar conductor por nombre o placa..."
                                value={driverSearchTerm}
                                onChange={(e) => {
                                    setDriverSearchTerm(e.target.value);
                                    setSelectedDriverId('');
                                    setBusinessSearchTerm('');
                                    setSelectedBusinessId('');
                                }}
                            />
                            <Select 
                                value={selectedDriverId}
                                onValueChange={(value) => { 
                                    setSelectedDriverId(value);
                                    const driver = drivers?.find(d => d.id === value);
                                    if (driver) {
                                        setDriverSearchTerm(driver.name);
                                    }
                                    setBusinessSearchTerm('');
                                    setSelectedBusinessId('');
                                }}
                                disabled={isLoadingDrivers}
                            >
                                <SelectTrigger>
                                    <SelectValue placeholder="Seleccionar de la lista..." />
                                </SelectTrigger>
                                <SelectContent>
                                    {filteredDriversForSelect?.map(d => <SelectItem key={d.id} value={d.id}>{d.name} ({d.licensePlate})</SelectItem>)}
                                    {filteredDriversForSelect?.length === 0 && (
                                        <div className="p-2 text-center text-sm text-muted-foreground">
                                            No se encontraron conductores.
                                        </div>
                                    )}
                                </SelectContent>
                            </Select>
                        </div>
                    </div>
                    
                    { (selectedBusinessId || selectedDriverId || businessSearchTerm || driverSearchTerm) && (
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
