'use client';

import { useState, useEffect, useRef } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { MessageSquare, CheckCircle, Navigation, XCircle, Zap, X, MapPin } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import Link from 'next/link';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { formatDistanceToNow } from 'date-fns';
import { es } from 'date-fns/locale';

interface ServiceOverlayProps {
  service: any;
  driverData: any;
  onAccept: (service: any) => void;
  onReject: (serviceId: string) => void;
  onUpdateStatus: (serviceId: string, status: 'arrived' | 'started' | 'completed' | 'cancelled') => void;
}

const SERVICE_TIMEOUT = 30000; // 30 seconds
const WAIT_TIME = 300; // 5 minutes in seconds

export function NewServiceOverlay({ service, driverData, onAccept, onReject, onUpdateStatus }: ServiceOverlayProps) {
  const { toast } = useToast();
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [progress, setProgress] = useState(100);
  const [waitTime, setWaitTime] = useState(WAIT_TIME);

  // Effect for 'pending' state (ringtone, vibration, timeout)
  useEffect(() => {
    if (service.status !== 'pending') {
        // Clean up if status changes away from pending
        const audio = audioRef.current;
        if (audio) {
            audio.pause();
            audio.currentTime = 0;
        }
        if ('vibrate' in navigator) {
            navigator.vibrate(0);
        }
        return;
    }

    const audio = audioRef.current;
    if (audio) {
        const playPromise = audio.play();
        if (playPromise !== undefined) {
            playPromise.catch(error => {
                if (error.name !== 'NotSupportedError') {
                  console.error("Ringtone play failed:", error);
                }
            });
        }
    }
    
    if ('vibrate' in navigator) {
        navigator.vibrate([1000, 500, 1000, 500, 1000, 500, 1000, 500, 1000, 500, 1000, 500]);
    }

    const timer = setTimeout(() => {
      onReject(service.id);
    }, SERVICE_TIMEOUT);

    const interval = setInterval(() => {
        setProgress(prev => Math.max(0, prev - (100 / (SERVICE_TIMEOUT / 100))));
    }, 100);

    // Cleanup
    return () => {
      clearTimeout(timer);
      clearInterval(interval);
      if (audio) {
        audio.pause();
        audio.currentTime = 0;
      }
      if ('vibrate' in navigator) {
        navigator.vibrate(0);
      }
    };
  }, [service, onReject]);
  
  // Effect for 'arrived' state (wait timer)
  useEffect(() => {
    if (service.status !== 'arrived') {
      setWaitTime(WAIT_TIME); // Reset timer
      return;
    }

    const waitTimerInterval = setInterval(() => {
      setWaitTime(prevTime => {
        if (prevTime <= 1) {
          clearInterval(waitTimerInterval);
          toast({
            title: 'Tiempo de espera finalizado',
            description: 'Ahora puedes cancelar el servicio si el pasajero no aparece.',
          });
          return 0;
        }
        return prevTime - 1;
      });
    }, 1000);

    return () => clearInterval(waitTimerInterval);
  }, [service.status, service.id, toast]);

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

  if (!service) return null;

  const isPending = service.status === 'pending';
  const isActive = ['accepted', 'arrived', 'started'].includes(service.status);
  const canCancelAfterWait = service.status === 'arrived' && waitTime === 0;

  return (
    <div className="fixed inset-0 z-[100] bg-black/80 flex items-center justify-center p-4 animate-in fade-in duration-300">
      <audio ref={audioRef} src="https://cdn.pixabay.com/download/audio/2022/02/22/audio_2d7957434a.mp3" loop preload="auto" />
      
      {isPending && (
        <Card className="w-full max-w-sm shadow-2xl border-4 border-primary relative overflow-hidden">
            <div 
                className="absolute top-0 left-0 h-2 bg-primary transition-all duration-100" 
                style={{ width: `${progress}%` }}
            />
            <CardHeader className="text-center pt-8">
                <MapPin className="h-10 w-10 mx-auto text-primary" />
                <CardTitle className="text-2xl font-bold font-headline">{service.businessName}</CardTitle>
                <CardDescription className="text-lg">{service.pickupLocation}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
                <div className="flex justify-around items-center text-center">
                     <div>
                        <p className="text-sm text-muted-foreground">Paga con</p>
                        <p className="font-bold text-lg uppercase text-primary">{service.paymentMethod}</p>
                     </div>
                     <div>
                        <p className="text-sm text-muted-foreground">Solicitado</p>
                        <p className="font-bold text-lg">{service.requestTime ? formatDistanceToNow(service.requestTime.toDate(), { locale: es, addSuffix: false }) : 'Ahora'}</p>
                     </div>
                </div>
              
                <div className="flex gap-4 pt-4">
                    <Button variant="destructive" size="lg" className="flex-1" onClick={() => onReject(service.id)}>
                        <X className="h-6 w-6" />
                    </Button>
                    <Button size="lg" className="flex-1" onClick={() => onAccept(service)}>
                        <Zap className="h-6 w-6" />
                    </Button>
                </div>
            </CardContent>
        </Card>
      )}

      {isActive && (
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

                {service.status === 'arrived' && waitTime > 0 && (
                    <div className="text-center py-2 bg-muted rounded-md">
                        <p className="text-sm text-muted-foreground">Tiempo de espera restante</p>
                        <p className="text-2xl font-bold font-mono text-primary">
                            {Math.floor(waitTime / 60).toString().padStart(2, '0')}:
                            {(waitTime % 60).toString().padStart(2, '0')}
                        </p>
                    </div>
                )}

                <div className="grid grid-cols-2 gap-2 pt-2">
                    <Button variant="outline" onClick={() => openNavigation('waze')}>
                        <Navigation className="mr-2 h-4 w-4" />
                        Waze
                    </Button>
                     <Button variant="outline" onClick={() => openNavigation('google')}>
                        <Navigation className="mr-2 h-4 w-4" />
                        Google Maps
                    </Button>
                </div>
                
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
                
                {canCancelAfterWait && (
                    <Button variant="destructive" className="w-full" onClick={() => onUpdateStatus(service.id, 'cancelled')}>
                        <XCircle className="mr-2 h-4 w-4" />
                        Cancelar Servicio
                    </Button>
                )}
            </CardContent>
        </Card>
      )}

    </div>
  );
}
