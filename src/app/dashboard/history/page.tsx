"use client";

import { useState, useEffect } from 'react';
import { Clock, Loader2 } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { ScrollArea } from '@/components/ui/scroll-area';
import { format } from 'date-fns';
import { es } from 'date-fns/locale';
import { Badge } from '@/components/ui/badge';
import { useUser, useFirestore, useCollection, useMemoFirebase } from '@/firebase';
import { collection, query, orderBy } from 'firebase/firestore';

export type ServiceHistoryItem = {
  id: string;
  pickupLocation: string;
  completionTime: any; // Firestore Timestamp
  status: 'Finalizado' | 'Cancelado';
};

export default function HistoryPage() {
  const { user } = useUser();
  const firestore = useFirestore();

  const historyQuery = useMemoFirebase(() =>
    user ? query(collection(firestore, 'taxi_drivers', user.uid, 'service_history'), orderBy('completionTime', 'desc')) : null
  , [firestore, user]);
  const { data: serviceHistory, isLoading: isLoadingHistory } = useCollection<ServiceHistoryItem>(historyQuery);

  const [isClient, setIsClient] = useState(false);

  useEffect(() => {
    setIsClient(true);
  }, []);

  return (
    <div className="h-full flex flex-col p-4 md:p-6">
        <div className="space-y-1 mb-6">
            <h1 className="text-2xl font-bold font-headline tracking-tight">Historial de Servicios</h1>
            <p className="text-muted-foreground">Consulta el registro completo de tus servicios realizados.</p>
        </div>
        <ScrollArea className="flex-1">
          <div className="space-y-4">
            {isLoadingHistory && (
              <div className="text-center py-16">
                <Loader2 className="h-8 w-8 animate-spin mx-auto text-muted-foreground" />
              </div>
            )}
            {!isLoadingHistory && serviceHistory && serviceHistory.length > 0 ? (
              serviceHistory.map((service) => (
                <Card key={service.id} className="shadow-sm">
                  <CardContent className="p-4">
                    <div className="flex justify-between items-start">
                      <p className="font-semibold text-sm pr-2">{service.pickupLocation}</p>
                      <Badge variant={service.status === 'Finalizado' ? 'secondary' : 'destructive'} className="whitespace-nowrap">
                        {service.status}
                      </Badge>
                    </div>
                    <div className="flex items-center text-xs text-muted-foreground pt-2">
                      <Clock className="mr-1.5 h-3 w-3" />
                      <span>
                        {isClient && service.completionTime ? format(service.completionTime.toDate(), "eeee, dd 'de' MMMM 'de' yyyy ' - ' hh:mm a", { locale: es }) : '...'}
                      </span>
                    </div>
                  </CardContent>
                </Card>
              ))
            ) : !isLoadingHistory && (!serviceHistory || serviceHistory.length === 0) ? (
              <div className="text-center text-muted-foreground py-16">
                <p>No has realizado ningún servicio todavía.</p>
              </div>
            ) : null}
          </div>
        </ScrollArea>
    </div>
  );
}
