
'use client';

import { useMemo } from 'react';
import { useUser, useFirestore, useCollection, useMemoFirebase, updateDocumentNonBlocking, doc } from '@/firebase';
import { collection, query, where, orderBy } from 'firebase/firestore';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Loader2, Zap } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { formatDistanceToNow } from 'date-fns';
import { es } from 'date-fns/locale';

interface AvailableServicesProps {
  zone: string | undefined;
  driverData: any;
}

export function AvailableServices({ zone, driverData }: AvailableServicesProps) {
  const firestore = useFirestore();
  const { user } = useUser();
  const { toast } = useToast();

  const servicesQuery = useMemoFirebase(() => 
    firestore && zone
      ? query(
          collection(firestore, 'taxi_requests'),
          where('zone', '==', zone),
          where('status', '==', 'pending'),
          orderBy('requestTime', 'desc')
        )
      : null
  , [firestore, zone]);

  const { data: services, isLoading } = useCollection(servicesQuery);

  const handleAcceptService = (service: any) => {
    if (!user || !firestore || !driverData) {
        toast({ variant: 'destructive', title: 'Error', description: 'No se pudo aceptar el servicio. Falta información del conductor.' });
        return;
    }

    const requestDocRef = doc(firestore, 'taxi_requests', service.id);
    updateDocumentNonBlocking(requestDocRef, {
        status: 'accepted',
        driverId: user.uid,
        driverName: driverData.name,
        driverVehiclePlate: driverData.licensePlate
    });
    
    toast({
        title: '¡Servicio Aceptado!',
        description: `Dirígete a ${service.pickupLocation}.`,
    });
  };

  if (isLoading) {
    return (
      <div className="flex justify-center items-center p-8">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!services || services.length === 0) {
    return (
      <Card className="bg-transparent border-dashed mt-6">
        <CardContent className="p-6 text-center">
            <p className="text-muted-foreground">No hay servicios disponibles en tu zona en este momento.</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4 pt-6 border-t">
      <h3 className="font-semibold text-lg px-1">Servicios Disponibles</h3>
      {services.map(service => (
        <Card key={service.id} className="animate-in fade-in duration-300">
            <CardHeader className="pb-4">
                <CardTitle className="text-base">{service.pickupLocation}</CardTitle>
                <CardDescription>{service.businessName}</CardDescription>
            </CardHeader>
            <CardContent>
                <div className="flex justify-between items-center text-sm mb-4">
                    <p className="text-muted-foreground">{service.requestTime ? formatDistanceToNow(service.requestTime.toDate(), { locale: es, addSuffix: true }) : '...'}</p>
                    <p>Pago: <span className="font-semibold">{service.paymentMethod}</span></p>
                </div>
                 <Button className="w-full" onClick={() => handleAcceptService(service)}>
                    <Zap className="mr-2 h-4 w-4" />
                    Aceptar Servicio
                </Button>
            </CardContent>
        </Card>
      ))}
    </div>
  );
}
