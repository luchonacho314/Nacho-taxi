"use client";

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { ArrowLeft, Clock } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { MobileFrame } from '@/components/ui/mobile-frame';
import { ScrollArea } from '@/components/ui/scroll-area';
import { format } from 'date-fns';
import { es } from 'date-fns/locale';
import { Badge } from '@/components/ui/badge';
import { Loader2 } from 'lucide-react';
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
    <div className="flex min-h-screen w-full items-center justify-center bg-zinc-100 dark:bg-zinc-950 p-4">
      <MobileFrame>
        <div className="flex h-full w-full flex-col">
          <header className="sticky top-0 z-10 flex h-16 shrink-0 items-center border-b bg-card px-4">
            <Link href="/dashboard" passHref>
              <Button variant="ghost" size="icon">
                <ArrowLeft className="h-5 w-5" />
                <span className="sr-only">Volver al Dashboard</span>
              </Button>
            </Link>
            <h1 className="flex-1 text-center text-lg font-semibold">Historial de Servicios</h1>
            <div className="w-9"></div> {/* Spacer */}
          </header>
          <main className="flex-1 overflow-y-auto">
            <ScrollArea className="h-full">
              <div className="p-4 space-y-4">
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
          </main>
        </div>
      </MobileFrame>
    </div>
  );
}
