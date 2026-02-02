'use client';

import { useState, useEffect, useRef, useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { MessageSquare, CheckCircle, Navigation, XCircle, Zap, MapPin } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import Link from 'next/link';
import { formatDistanceToNow } from 'date-fns';
import { es } from 'date-fns/locale';

interface ServiceOverlayProps {
  service: any;
  driverData: any;
  onAccept: (service: any) => void;
  onReject: (serviceId: string) => void;
  onUpdateStatus: (serviceId: string, status: 'arrived' | 'started' | 'completed' | 'cancelled') => void;
  audioRef: React.RefObject<HTMLAudioElement | null>;
}

const SERVICE_TIMEOUT = 30000; // 30 seconds
const WAIT_TIME = 300; // 5 minutes in seconds

export function NewServiceOverlay({ service, driverData, onAccept, onReject, onUpdateStatus, audioRef }: ServiceOverlayProps) {
  const { toast } = useToast();
  const [progress, setProgress] = useState(100);
  const [now, setNow] = useState(new Date());
  const [isCancelConfirmOpen, setIsCancelConfirmOpen] = useState(false);
  const hasShownToastRef = useRef(false);

  // Timer to update 'now' state every second for the wait timer
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const remainingWaitSeconds = useMemo(() => {
    if (service.status !== 'arrived' || !service.arrivedAt) {
      return null;
    }
    // Firestore Timestamps are automatically converted to Date objects by the SDK when using onSnapshot
    const arrivedTime = service.arrivedAt.toDate();
    const fiveMinutesAfterArrival = new Date(arrivedTime.getTime() + WAIT_TIME * 1000);
    const remaining = Math.floor((fiveMinutesAfterArrival.getTime() - now.getTime()) / 1000);
    return Math.max(0, remaining);
  }, [service, now]);
  
  // Effect to show toast when wait timer ends
  useEffect(() => {
    if (remainingWaitSeconds === 0 && service.status === 'arrived' && !hasShownToastRef.current) {
      toast({
        title: 'Tiempo de espera finalizado',
        description: 'Ahora puedes cancelar el servicio si el pasajero no aparece.',
      });
      hasShownToastRef.current = true;
    }
    // Reset toast flag if service changes or is no longer in 'arrived' state
    if (service.status !== 'arrived') {
      hasShownToastRef.current = false;
    }
  }, [remainingWaitSeconds, service.status, toast]);


  // Effect for 'pending' state (ringtone, vibration, timeout)
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return; // Wait for audio to be initialized

    let interval: NodeJS.Timeout;
    let timer: NodeJS.Timeout;

    if (service?.status === 'pending') {
      // Play sound only if it's currently paused.
      if (audio.paused) {
        audio.currentTime = 0;
        audio.play().catch(error => {
          if (error.name === 'NotAllowedError') {
             // This is expected if the user hasn't interacted with the page yet.
             console.warn("Audio playback was blocked by the browser. A user interaction is needed to enable sound.");
          } else if (error.name !== 'AbortError' && error.name !== 'NotSupportedError') {
             // Log other unexpected errors.
             console.error("Ringtone play failed:", error);
          }
        });
      }

      // Vibrate
      if ('vibrate' in navigator) {
        navigator.vibrate([1000, 500, 1000, 500, 1000, 500, 1000, 500, 1000, 500, 1000, 500]);
      }

      // Timers for progress and auto-reject
      interval = setInterval(() => {
        setProgress(prev => Math.max(0, prev - (100 / (SERVICE_TIMEOUT / 100))));
      }, 100);
      timer = setTimeout(() => {
        onReject(service.id);
      }, SERVICE_TIMEOUT);

    } else {
      // If service is not pending, stop everything.
      // Pause sound only if it's currently playing.
      if (!audio.paused) {
        audio.pause();
        audio.currentTime = 0;
      }
      if ('vibrate' in navigator) {
        navigator.vibrate(0);
      }
      setProgress(100);
    }
    
    // Cleanup for timers
    return () => {
      // On cleanup, ensure audio and vibration are stopped.
      if (audio && !audio.paused) {
          audio.pause();
          audio.currentTime = 0;
      }
      if ('vibrate' in navigator) {
        navigator.vibrate(0);
      }
      if (interval) clearInterval(interval);
      if (timer) clearTimeout(timer);
    }
  }, [service, onReject, audioRef]);
  

  const openNavigation = (map: 'google' | 'waze') => {
    if (!service.pickupLocation) {
        toast({
            variant: 'destructive',
            title: 'Error de navegación',
            description: 'La dirección de recogida no está disponible.'
        });
        return;
    }
    const address = encodeURIComponent(service.pickupLocation);
    let url = '';
    if (map === 'google') {
        url = `https://www.google.com/maps/dir/?api=1&destination=${address}`;
    } else {
        url = `https://waze.com/ul?q=${address}`;
    }
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  const handleCancelClick = () => {
    setIsCancelConfirmOpen(true);
  };

  const confirmCancellation = () => {
    onUpdateStatus(service.id, 'cancelled');
    setIsCancelConfirmOpen(false);
  };

  if (!service) return null;

  if (service.status === 'pending') {
    return (
        <div className="fixed inset-0 z-[100] bg-black/80 flex items-center justify-center p-4 animate-in fade-in duration-300">
            <Card className="w-full max-w-sm shadow-2xl border-4 border-primary">
                <CardHeader className="text-center">
                    <div className="w-24 h-24 mx-auto rounded-full bg-primary/10 flex items-center justify-center relative">
                        <span className="absolute inset-0 m-auto inline-flex h-full w-full animate-ping rounded-full bg-primary opacity-75"></span>
                        <Zap className="h-12 w-12 text-primary" />
                    </div>
                    <CardTitle className="text-primary mt-4">Nuevo Servicio Disponible</CardTitle>
                    <CardDescription>
                        {service.requestTime ? formatDistanceToNow(service.requestTime.toDate(), { locale: es, addSuffix: true }) : '...'}
                    </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                    <div>
                        <p className="text-sm font-semibold">Portería:</p>
                        <p>{service.businessName}</p>
                    </div>
                    <div>
                        <p className="text-sm font-semibold">Origen:</p>
                        <p>{service.pickupLocation}</p>
                    </div>
                    <div>
                        <p className="text-sm font-semibold">Pago:</p>
                        <p className="uppercase font-bold text-primary">{service.paymentMethod}</p>
                    </div>
                    <div className="pt-4 space-y-2">
                        <Button size="lg" className="w-full" onClick={() => onAccept(service)}>
                            Aceptar Servicio
                        </Button>
                        <Button size="lg" variant="destructive" className="w-full" onClick={() => onReject(service.id)}>
                            Rechazar
                        </Button>
                    </div>
                    <div className="relative h-2 w-full overflow-hidden rounded-full bg-secondary mt-4">
                        <div
                            className="h-full bg-primary transition-all duration-100 ease-linear"
                            style={{ width: `${progress}%` }}
                        />
                    </div>
                </CardContent>
            </Card>
        </div>
    );
  }

  const isActive = ['accepted', 'arrived', 'started'].includes(service.status);
  if (!isActive) return null;

  return (
    <div className="fixed inset-0 z-[100] bg-black/80 flex items-center justify-center p-4 animate-in fade-in duration-300">
        <Card className="w-full max-w-sm shadow-2xl border-4 border-primary">
            <CardHeader>
                <CardTitle className="text-primary">Servicio en Curso</CardTitle>
                <CardDescription>Tienes un servicio activo.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
                <div>
                    <p className="text-sm font-semibold">Origen:</p>
                    <p>{service.pickupLocation}</p>
                </div>
                <div>
                    <p className="text-sm font-semibold">Portería:</p>
                    <p>{service.businessName}</p>
                </div>
                <div>
                    <p className="text-sm font-semibold">Pago:</p>
                    <p className="uppercase font-bold text-primary">{service.paymentMethod}</p>
                </div>

                {service.status === 'arrived' && remainingWaitSeconds !== null && remainingWaitSeconds > 0 && (
                    <div className="text-center py-2 bg-muted rounded-md">
                        <p className="text-sm text-muted-foreground">Esperando al usuario</p>
                        <p className="text-2xl font-bold font-mono text-primary">
                            {Math.floor(remainingWaitSeconds / 60).toString().padStart(2, '0')}:
                            {(remainingWaitSeconds % 60).toString().padStart(2, '0')}
                        </p>
                    </div>
                )}
                
                {service.status === 'accepted' && (
                  <div className="pt-2 grid grid-cols-2 gap-2">
                    <Button variant="outline" onClick={() => openNavigation('waze')}>
                        Waze
                    </Button>
                    <Button variant="outline" onClick={() => openNavigation('google')}>
                        Google Maps
                    </Button>
                  </div>
                )}
                
                <div className="flex gap-2 justify-center pt-2">
                    {service.status === 'accepted' && (
                        <Button className="flex-1" onClick={() => onUpdateStatus(service.id, 'arrived')}>
                            <CheckCircle className="mr-2 h-4 w-4" />
                            He Llegado
                        </Button>
                    )}
                    {service.status === 'arrived' && (
                        <Button className="flex-1" onClick={() => onUpdateStatus(service.id, 'started')}>
                            <Navigation className="mr-2 h-4 w-4" />
                            Iniciar Viaje
                        </Button>
                    )}
                    {service.status === 'started' && (
                        <Button className="flex-1" onClick={() => onUpdateStatus(service.id, 'completed')}>
                            <CheckCircle className="mr-2 h-4 w-4" />
                            Finalizar Viaje
                        </Button>
                    )}
                </div>

                <div className="flex gap-2">
                    <Button asChild variant="outline" className="flex-1">
                        <Link href="/dashboard/messages">
                            <MessageSquare className="mr-2 h-4 w-4" />
                            Chat
                        </Link>
                    </Button>
                </div>
                
                {service.status === 'arrived' && remainingWaitSeconds === 0 && (
                    <Button variant="destructive" className="w-full" onClick={handleCancelClick}>
                        <XCircle className="mr-2 h-4 w-4" />
                        Cancelar Servicio
                    </Button>
                )}
            </CardContent>
        </Card>

        <AlertDialog open={isCancelConfirmOpen} onOpenChange={setIsCancelConfirmOpen}>
            <AlertDialogContent>
                <AlertDialogHeader>
                    <AlertDialogTitle>¿Confirmar cancelación?</AlertDialogTitle>
                    <AlertDialogDescription>
                        Has esperado el tiempo suficiente. Al cancelar, el servicio se dará por terminado y volverás a la cola.
                    </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                    <AlertDialogCancel>No, esperar más</AlertDialogCancel>
                    <AlertDialogAction onClick={confirmCancellation} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
                        Sí, cancelar servicio
                    </AlertDialogAction>
                </AlertDialogFooter>
            </AlertDialogContent>
        </AlertDialog>
    </div>
  );
}