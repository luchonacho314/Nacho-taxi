
"use client";

import { useState, useEffect } from 'react';
import { collection, query, where } from 'firebase/firestore';
import { CarTaxiFront, MessageSquare, Loader2, ArrowLeft } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import { es } from 'date-fns/locale';

import { useUser, useFirestore, useCollection, useMemoFirebase } from '@/firebase';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/hooks/use-toast';
import { ChatWindow } from '@/components/chat/chat-window';
import { ScrollArea } from '@/components/ui/scroll-area';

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

export default function MessagesPage() {
  const { user } = useUser();
  const firestore = useFirestore();
  const { toast } = useToast();
  
  const [chattingService, setChattingService] = useState<any | null>(null);

  const activeServicesQuery = useMemoFirebase(() => 
    user ? query(
      collection(firestore, 'taxi_requests'),
      where('businessId', '==', user.uid),
      where('status', 'in', ['accepted', 'arrived', 'started'])
    ) : null,
    [user, firestore]
  );
  
  const { data: activeServices, isLoading: isLoadingServices, error: servicesError } = useCollection(activeServicesQuery);
  
  useEffect(() => {
    if (servicesError) {
      toast({
        variant: "destructive",
        title: "Error al cargar servicios activos",
        description: servicesError.message,
      });
    }
  }, [servicesError, toast]);
  

  if (chattingService) {
    return (
      <div className="flex h-full w-full flex-col bg-background rounded-xl overflow-hidden">
        <header className="sticky top-0 z-10 flex h-16 shrink-0 items-center border-b bg-card px-4">
          <Button variant="ghost" size="icon" onClick={() => setChattingService(null)}>
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div className="flex-1 text-center">
            <h1 className="text-lg font-semibold">Chat con Conductor</h1>
            <p className="text-sm text-muted-foreground truncate">{chattingService.driverName}</p>
          </div>
          <div className="w-9" /> {/* Spacer */}
        </header>
        <div className="flex-1 overflow-hidden">
          <ChatWindow taxiRequestId={chattingService.id} currentUserType="business" />
        </div>
      </div>
    );
  }

  return (
    <div className="p-0 md:p-4 h-full flex flex-col">
        <div className="space-y-1 mb-6 px-4 md:px-0">
            <h1 className="text-2xl font-bold font-headline tracking-tight">Centro de Mensajes</h1>
            <p className="text-muted-foreground">Chatea con los conductores de tus servicios activos.</p>
        </div>
        <Card className="flex-1 flex flex-col overflow-hidden shadow-none md:shadow-sm border-none md:border">
            <CardHeader className="px-4 md:px-6">
                <CardTitle>Servicios Activos</CardTitle>
                <CardDescription>
                    Selecciona un servicio para iniciar una conversación con el conductor.
                </CardDescription>
            </CardHeader>
            <CardContent className="flex-1 flex flex-col overflow-hidden p-0">
                <ScrollArea className="flex-1">
                    <div className="px-4 md:px-6 pt-0 pb-6 space-y-4">
                        {isLoadingServices && (
                            <div className="text-center py-10">
                                <Loader2 className="mx-auto h-6 w-6 animate-spin text-muted-foreground" />
                            </div>
                        )}
                        {!isLoadingServices && activeServices && activeServices.length > 0 ? (
                            activeServices.map((service) => (
                               <Card key={service.id} className="shadow-sm">
                                  <CardContent className="flex items-center justify-between p-4">
                                    <div className="flex-1 pr-4 overflow-hidden">
                                      <div className="font-bold flex items-center gap-2 truncate">
                                        <CarTaxiFront className="h-4 w-4 shrink-0" />
                                        <span className="truncate">{service.driverName} &bull; {service.driverVehiclePlate}</span>
                                      </div>
                                      <p className="text-sm text-muted-foreground truncate">{service.pickupLocation}</p>
                                       <p className="text-xs text-muted-foreground pt-1">
                                          Solicitado {service.requestTime ? formatDistanceToNow(service.requestTime.toDate(), { locale: es, addSuffix: true }) : '...'}
                                      </p>
                                    </div>
                                    <div className="flex flex-col items-end gap-2 shrink-0">
                                        <Button variant="outline" size="sm" onClick={() => setChattingService(service)}>
                                            <MessageSquare className="mr-2 h-4 w-4" />
                                            Chat
                                        </Button>
                                        <Badge variant={getStatusVariant(service.status)}>{getStatusText(service.status)}</Badge>
                                    </div>
                                  </CardContent>
                                </Card>
                            ))
                        ) : !isLoadingServices && (
                            <div className="text-center text-muted-foreground py-10">
                                <p>No tienes servicios activos en este momento.</p>
                            </div>
                        )}
                    </div>
                </ScrollArea>
            </CardContent>
        </Card>
    </div>
  );
}
