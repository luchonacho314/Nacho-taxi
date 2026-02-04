
'use client';

import { useState, useEffect, useMemo, useRef } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import * as z from 'zod';
import { collection, query, where, serverTimestamp, getDocs, doc, getDoc, onSnapshot } from 'firebase/firestore';
import { Clock, CarTaxiFront, Plus, Loader2, MessageSquare, X, ArrowLeft, AlertCircle } from 'lucide-react';

import { useUser, useFirestore, addDocumentNonBlocking, updateDocumentNonBlocking, useDoc } from '@/firebase';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';
import { Badge } from '@/components/ui/badge';
import { Form, FormControl, FormField, FormItem, FormMessage } from '@/components/ui/form';
import { useToast } from '@/hooks/use-toast';
import { ChatWindow } from '@/components/chat/chat-window';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { cn } from '@/lib/utils';

const formSchema = z.object({
  paymentMethod: z.string({
    required_error: 'Por favor selecciona un método de pago.',
  }),
});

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

/**
 * Valida y convierte de forma segura cualquier formato de fecha de Firestore a Date.
 */
const safeToDate = (ts: any): Date | null => {
    if (!ts) return null;
    let date: Date;
    try {
        if (typeof ts.toDate === 'function') {
            date = ts.toDate();
        } else if (ts instanceof Date) {
            date = ts;
        } else if (ts && typeof ts.seconds === 'number') {
            date = new Date(ts.seconds * 1000 + (ts.nanoseconds ? ts.nanoseconds / 1000000 : 0));
        } else {
            date = new Date(ts);
        }
        return isNaN(date.getTime()) ? null : date;
    } catch (e) {
        return null;
    }
};

export default function BusinessDashboardPage() {
  const { user } = useUser();
  const firestore = useFirestore();
  const businessDocRef = useMemo(() => user ? doc(firestore, 'businesses', user.uid) : null, [firestore, user]);
  const { data: businessData } = useDoc(businessDocRef);
  
  const { toast } = useToast();
  const [chattingServiceId, setChattingServiceId] = useState<string | null>(null);
  const [selectedService, setSelectedService] = useState<any | null>(null);
  const [showCancelDialog, setShowCancelDialog] = useState(false);
  const [requestToCancel, setRequestToCancel] = useState<any | null>(null);
  const [settings, setSettings] = useState({ platformCommission: 2000, gateFee: 900 });

  const [taxiRequests, setTaxiRequests] = useState<any[]>([]);
  const [isLoadingRequests, setIsLoadingRequests] = useState(true);
  const [hiddenServices, setHiddenServices] = useState<string[]>([]);
  const [cancelledByDriverService, setCancelledByDriverService] = useState<any | null>(null);
  const [now, setNow] = useState(new Date());
  const prevTaxiRequestsRef = useRef<any[]>(undefined);

  useEffect(() => {
      prevTaxiRequestsRef.current = taxiRequests;
  });
  const prevTaxiRequests = prevTaxiRequestsRef.current;

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 10000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
      if (!prevTaxiRequests) return;

      const newlyAcceptedService = taxiRequests.find(current => {
          const previous = prevTaxiRequests.find(p => p.id === current.id);
          return previous && previous.status === 'pending' && current.status === 'accepted';
      });

      if (newlyAcceptedService) {
          toast({
              title: "¡Servicio Aceptado!",
              description: `El conductor ${newlyAcceptedService.driverName} está en camino.`,
          });
      }
  }, [taxiRequests, prevTaxiRequests, toast]);


  useEffect(() => {
    if (!user || !firestore) return;
  
    setIsLoadingRequests(true);
    const q = query(
      collection(firestore, 'taxi_requests'),
      where('businessId', '==', user.uid),
       where('status', 'in', ['pending', 'accepted', 'arrived', 'started', 'completed', 'cancelled'])
    );
  
    const unsubscribe = onSnapshot(q, (querySnapshot) => {
       // Use estimated timestamps to avoid nulls on local updates
       const allServices = querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data({ serverTimestamps: 'estimate' }) }))
        .sort((a, b) => {
            const dateA = safeToDate(a.requestTime);
            const dateB = safeToDate(b.requestTime);
            
            // Prioridad absoluta a servicios nuevos (sin fecha confirmada)
            if (!dateA && !dateB) return 0;
            if (!dateA) return -1;
            if (!dateB) return 1;
            
            if (dateB.getTime() !== dateA.getTime()) {
                return dateB.getTime() - dateA.getTime();
            }
            return b.id.localeCompare(a.id);
        });

      allServices.forEach(service => {
        if(service.status === 'completed' && !hiddenServices.includes(service.id)) {
          setTimeout(() => {
            setHiddenServices(prev => [...prev, service.id]);
          }, 10000);
        }
        if(service.status === 'cancelled' && service.cancelledBy === 'driver' && !hiddenServices.includes(service.id)){
            setCancelledByDriverService(service);
             setTimeout(() => {
                setCancelledByDriverService(null);
                setHiddenServices(prev => [...prev, service.id]);
            }, 10000);
        }
      });
      
      setTaxiRequests(allServices);
      setIsLoadingRequests(false);
    }, (error) => {
      console.error("Error fetching taxi requests:", error);
      toast({
        variant: "destructive",
        title: "Error al cargar servicios",
        description: "No se pudo cargar el historial de servicios. " + error.message,
      });
      setIsLoadingRequests(false);
    });
  
    return () => unsubscribe();
  }, [user, firestore, toast, hiddenServices]);

  const visibleServices = useMemo(() => {
    return taxiRequests.filter(service => {
      if (hiddenServices.includes(service.id)) return false;
      if (service.status === 'cancelled' && service.id !== cancelledByDriverService?.id) return false;
      return true;
    }).filter(service => !['completed', 'cancelled'].includes(service.status));
  }, [taxiRequests, hiddenServices, cancelledByDriverService]);


  useEffect(() => {
    if (!firestore) return;
    const fetchSettings = async () => {
        const settingsDocRef = doc(firestore, 'platform_settings', 'main');
        const settingsSnap = await getDoc(settingsDocRef);
        if (settingsSnap.exists()) {
            const data = settingsSnap.data();
            setSettings({
                platformCommission: data.defaultPlatformCommission || 2000,
                gateFee: data.defaultGateFee || 900
            });
        }
    }
    fetchSettings();
  }, [firestore]);

  const handleCancelRequest = (service: any) => {
    setRequestToCancel(service);
    setShowCancelDialog(true);
  };

  const confirmCancelRequest = () => {
    if (!requestToCancel || !firestore) return;

    const requestDocRef = doc(firestore, 'taxi_requests', requestToCancel.id);
    updateDocumentNonBlocking(requestDocRef, { status: 'cancelled', cancelledBy: 'business' });

    toast({
      title: 'Servicio Cancelado',
      description: 'La solicitud de taxi ha sido cancelada.',
    });

    setShowCancelDialog(false);
    setRequestToCancel(null);
  };


  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      paymentMethod: 'Efectivo',
    },
  });

  async function onSubmit(values: z.infer<typeof formSchema>) {
    if (!user || !businessData || !firestore) {
      toast({
        variant: 'destructive',
        title: 'Error',
        description: 'Debes iniciar sesión para solicitar un taxi.',
      });
      return;
    }

    const newRequest = {
      businessId: user.uid,
      businessName: businessData.name,
      pickupLocation: businessData.address,
      zone: businessData.zone,
      paymentMethod: values.paymentMethod,
      status: 'pending',
      requestTime: serverTimestamp(),
      driverId: null,
      driverName: null,
      driverVehiclePlate: null,
      platformCommission: settings.platformCommission,
      gateFee: businessData.gateFee ?? settings.gateFee,
      cancelledBy: null,
      corporatePaidOut: false,
      gateFeePaidOut: false,
    };
    
    addDocumentNonBlocking(collection(firestore, 'taxi_requests'), newRequest);

    toast({
      title: 'Buscando conductor...',
      description: 'Hemos notificado a los conductores cercanos.',
    });
  }

  const openChat = (service: any) => {
    setSelectedService(service);
    setChattingServiceId(service.id);
  };

  return (
    <div className="relative h-full">
      <div className="p-4 space-y-6">
        <Card className="shadow-lg border-4 border-black dark:border-zinc-800">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 font-headline font-bold">
              <CarTaxiFront className="h-6 w-6" />
              {businessData?.name || "..."}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                <FormField
                  control={form.control}
                  name="paymentMethod"
                  render={({ field }) => (
                    <FormItem>
                      <Label>Método de Pago</Label>
                      <Select onValueChange={field.onChange} defaultValue={field.value}>
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="Efectivo">Efectivo</SelectItem>
                          <SelectItem value="Transferencia">Transferencia</SelectItem>
                          <SelectItem value="Corporativo">Corporativo</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <Button type="submit" className="w-full !mt-6" size="lg">
                  <Plus className="mr-2 h-5 w-5" />
                  Pedir Taxi
                </Button>
              </form>
            </Form>
          </CardContent>
        </Card>

        <Separator />

        <div className="space-y-4">
          {isLoadingRequests && (
            <div className="text-center">
              <Loader2 className="mx-auto h-6 w-6 animate-spin" />
            </div>
          )}

          {cancelledByDriverService && (
             <Card className="bg-destructive/10 border-destructive shadow-sm flex flex-col">
                <CardContent className="flex-grow flex flex-col items-center justify-center space-y-2 p-4 text-center">
                    <p className="text-base font-semibold text-destructive">Servicio Cancelado</p>
                    <p className="text-sm text-destructive/80">Cancelado por Conductor</p>
                </CardContent>
             </Card>
          )}

          {visibleServices &&
            visibleServices.map((service) => {
              const requestTime = safeToDate(service.requestTime);
              const timeElapsedMs = requestTime ? now.getTime() - requestTime.getTime() : 0;
              const isTimedOut = service.status === 'pending' && timeElapsedMs > 120000; // 2 minutes
              const isUnread = service.lastMessage && service.lastMessage.senderId !== user?.uid;

              if (service.status === 'pending') {
                return (
                  <Card key={service.id} className="bg-card shadow-sm flex flex-col border-4 border-primary">
                    <CardContent className="flex-grow flex flex-col items-center justify-center space-y-3 p-4 text-center">
                      <div className="relative flex h-16 w-16 items-center justify-center rounded-full bg-primary/20">
                        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-primary opacity-75"></span>
                        <CarTaxiFront className="h-8 w-8 text-primary" />
                      </div>
                      <p className="text-lg font-semibold text-primary">Buscando Taxi</p>
                      
                      {isTimedOut && (
                        <div className="mt-2 flex items-center gap-2 rounded-md bg-amber-50 dark:bg-amber-950/30 p-3 text-amber-800 dark:text-amber-200 border border-amber-200 dark:border-amber-800">
                          <AlertCircle className="h-5 w-5 shrink-0" />
                          <p className="text-xs font-medium text-left">
                            No hay conductores disponibles en tu zona. Por favor vuelve a intentarlo en unos minutos.
                          </p>
                        </div>
                      )}
                    </CardContent>
                     <div className="p-2 flex justify-center border-t">
                        <Button variant="ghost" size="icon" onClick={() => handleCancelRequest(service)}>
                          <X className="h-5 w-5 text-black dark:text-white" />
                          <span className="sr-only">Cancelar</span>
                        </Button>
                    </div>
                  </Card>
                );
              }

              const isActive = ['accepted', 'arrived', 'started'].includes(service.status);
              const canCancel = ['accepted', 'arrived'].includes(service.status);
              
              return (
                <Card
                  key={service.id}
                  className="shadow-sm border-4 border-black dark:border-zinc-800 flex flex-col"
                >
                  <CardContent className="flex-grow flex items-center justify-between p-3">
                    <div className="flex-1 pr-4">
                      <p className="truncate text-sm font-medium">Pago: {service.paymentMethod}</p>
                      {isActive && (
                         <p className="flex items-center pt-1 text-xs text-muted-foreground font-bold">
                          <Clock className="mr-1.5 h-3 w-3" />
                          5 - 7 . Mts.
                        </p>
                      )}
                      {service.driverName && (
                        <p className="flex items-center pt-1 text-base font-medium text-black dark:text-white">
                          <CarTaxiFront className="mr-1.5 h-3 w-3" />
                          <span>
                            {service.driverName} &bull; {service.driverVehiclePlate}
                          </span>
                        </p>
                      )}
                    </div>
                    <div className="flex flex-col items-end gap-2">
                      <div className="flex items-center">
                          {canCancel && (
                               <Button variant="ghost" size="icon" className="h-8 w-8" onClick={(e) => { e.stopPropagation(); handleCancelRequest(service); }}>
                                  <X className="h-5 w-5 text-black dark:text-white" />
                                  <span className="sr-only">Cancelar</span>
                              </Button>
                          )}
                           {canCancel && (
                              <Separator orientation="vertical" className="h-6 mx-1 bg-border" />
                          )}
                          
                          <Button 
                            variant="ghost" 
                            size="icon" 
                            className={cn("h-8 w-8", isUnread && "text-primary animate-pulse")} 
                            onClick={(e) => { e.stopPropagation(); openChat(service); }}
                          >
                              <MessageSquare className="h-4 w-4" />
                          </Button>
                          
                      </div>
                      <Badge variant={getStatusVariant(service.status)} className="whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          {isActive && (
                            <span className="relative flex h-2 w-2">
                              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-current opacity-75"></span>
                              <span className="relative inline-flex h-2 w-2 rounded-full bg-current"></span>
                            </span>
                          )}
                          <span>{getStatusText(service.status)}</span>
                        </div>
                      </Badge>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          {visibleServices?.length === 0 && !isLoadingRequests && !cancelledByDriverService && (
            <p className="py-8 text-center text-sm text-muted-foreground">No has solicitado servicios todavía.</p>
          )}
        </div>
        <AlertDialog open={showCancelDialog} onOpenChange={setShowCancelDialog}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>¿Estás seguro?</AlertDialogTitle>
              <AlertDialogDescription>
                Esta acción cancelará la solicitud de taxi. No podrás deshacer esta acción.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel onClick={() => setRequestToCancel(null)}>Volver</AlertDialogCancel>
              <AlertDialogAction onClick={confirmCancelRequest}>Si, Cancelar</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>

      {chattingServiceId && (
        <div className="absolute inset-0 z-20 flex h-full w-full flex-col bg-background animate-in slide-in-from-right-full duration-300">
          <header className="sticky top-0 z-10 flex h-16 shrink-0 items-center border-b bg-card px-4">
            <Button variant="ghost" size="icon" onClick={() => setChattingServiceId(null)}>
              <ArrowLeft className="h-5 w-5" />
            </Button>
            <div className="flex-1 text-center">
              <h1 className="text-lg font-semibold">Chat con Conductor</h1>
              {selectedService && <p className="text-sm text-muted-foreground truncate">Servicio: {selectedService.pickupLocation}</p>}
            </div>
            <div className="w-9" /> {/* Spacer */}
          </header>
          <div className="flex-1 overflow-hidden">
            <ChatWindow taxiRequestId={chattingServiceId} currentUserType="business" />
          </div>
        </div>
      )}
    </div>
  );
}
