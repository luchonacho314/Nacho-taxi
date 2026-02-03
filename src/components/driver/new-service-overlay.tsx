
'use client';

import { useState, useEffect, useRef, useMemo, useCallback } from 'react';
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
import { cn } from '@/lib/utils';

interface ServiceOverlayProps {
  service: any;
  driverData: any;
  onAccept: (service: any) => void;
  onReject: (serviceId: string) => void;
  onUpdateStatus: (serviceId: string, status: 'arrived' | 'started' | 'completed' | 'cancelled') => void;
  audioRef: React.RefObject<HTMLAudioElement | null>;
}

const SERVICE_TIMEOUT = 30000;
const WAIT_TIME = 300;

export function NewServiceOverlay({ service, driverData, onAccept, onReject, onUpdateStatus, audioRef }: ServiceOverlayProps) {
  const { toast } = useToast();
  const [progress, setProgress] = useState(100);
  const [now, setNow] = useState(new Date());
  const [isCancelConfirmOpen, setIsCancelConfirmOpen] = useState(false);
  const hasShownToastRef = useRef(false);

  // Generador de sonido sintético de emergencia
  const playSyntheticBeep = useCallback(() => {
    try {
        const AudioContext = window.AudioContext || (window as any).webkitAudioContext;
        if (!AudioContext) return;
        const ctx = new AudioContext();
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(440, ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.1);
        gain.gain.setValueAtTime(0.1, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.5);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + 0.5);
    } catch (e) {
        console.warn("Error beep", e);
    }
  }, []);

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const audio = audioRef.current;
    let interval: NodeJS.Timeout;
    let timer: NodeJS.Timeout;
    let beepInterval: NodeJS.Timeout;

    if (service?.status === 'pending') {
      // Intentar tocar MP3
      if (audio) {
        audio.currentTime = 0;
        audio.play().catch(() => {
            // Si el MP3 falla (o no existe), tocar beep de respaldo cada 2 segundos
            playSyntheticBeep();
            beepInterval = setInterval(playSyntheticBeep, 2000);
        });
      } else {
        playSyntheticBeep();
        beepInterval = setInterval(playSyntheticBeep, 2000);
      }

      if ('vibrate' in navigator) {
        navigator.vibrate([1000, 500, 1000]);
      }

      interval = setInterval(() => {
        setProgress(prev => Math.max(0, prev - (100 / (SERVICE_TIMEOUT / 100))));
      }, 100);
      
      timer = setTimeout(() => onReject(service.id), SERVICE_TIMEOUT);
    } else {
      if (audio && !audio.paused) { audio.pause(); audio.currentTime = 0; }
      if ('vibrate' in navigator) navigator.vibrate(0);
      setProgress(100);
    }
    
    return () => {
      if (audio && !audio.paused) { audio.pause(); audio.currentTime = 0; }
      if (beepInterval) clearInterval(beepInterval);
      if (interval) clearInterval(interval);
      if (timer) clearTimeout(timer);
    }
  }, [service, onReject, audioRef, playSyntheticBeep]);

  const openNavigation = (map: 'google' | 'waze') => {
    const address = encodeURIComponent(service.pickupLocation);
    const url = map === 'google' ? `https://www.google.com/maps/dir/?api=1&destination=${address}` : `https://waze.com/ul?q=${address}`;
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  if (!service) return null;

  const isUnread = service.lastMessage && service.lastMessage.senderId !== driverData?.id;

  if (service.status === 'pending') {
    return (
        <div className="fixed inset-0 z-[100] bg-black/80 flex items-center justify-center p-4 animate-in fade-in duration-300">
            <Card className="w-full max-w-sm shadow-2xl border-4 border-primary">
                <CardHeader className="text-center">
                    <div className="w-24 h-24 mx-auto rounded-full bg-primary/10 flex items-center justify-center relative">
                        <span className="absolute inset-0 m-auto inline-flex h-full w-full animate-ping rounded-full bg-primary opacity-75"></span>
                        <Zap className="h-12 w-12 text-primary" />
                    </div>
                    <CardTitle className="text-primary mt-4">NUEVO SERVICIO</CardTitle>
                    <CardDescription>{service.requestTime ? formatDistanceToNow(service.requestTime.toDate(), { locale: es, addSuffix: true }) : '...'}</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                    <div><p className="text-xs text-muted-foreground uppercase font-bold">Portería</p><p className="font-semibold">{service.businessName}</p></div>
                    <div><p className="text-xs text-muted-foreground uppercase font-bold">Origen</p><p className="font-semibold">{service.pickupLocation}</p></div>
                    <div><p className="text-xs text-muted-foreground uppercase font-bold">Pago</p><p className="uppercase font-bold text-primary text-xl">{service.paymentMethod}</p></div>
                    <div className="pt-4 space-y-2">
                        <Button size="lg" className="w-full h-16 text-xl font-bold" onClick={() => onAccept(service)}>ACEPTAR</Button>
                        <Button size="lg" variant="destructive" className="w-full" onClick={() => onReject(service.id)}>RECHAZAR</Button>
                    </div>
                    <div className="relative h-3 w-full overflow-hidden rounded-full bg-secondary mt-4">
                        <div className="h-full bg-primary transition-all duration-100 ease-linear" style={{ width: `${progress}%` }} />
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
            <CardHeader><CardTitle className="text-primary">Servicio en Curso</CardTitle></CardHeader>
            <CardContent className="space-y-4">
                <div><p className="font-semibold">{service.pickupLocation}</p><p className="text-sm text-muted-foreground">{service.businessName}</p></div>
                <div className="pt-2 grid grid-cols-2 gap-2">
                    <Button variant="outline" onClick={() => openNavigation('waze')}>Waze</Button>
                    <Button variant="outline" onClick={() => openNavigation('google')}>Google Maps</Button>
                </div>
                <div className="flex gap-2 justify-center pt-2">
                    {service.status === 'accepted' && <Button className="flex-1 h-14" onClick={() => onUpdateStatus(service.id, 'arrived')}>HE LLEGADO</Button>}
                    {service.status === 'arrived' && <Button className="flex-1 h-14" onClick={() => onUpdateStatus(service.id, 'started')}>INICIAR VIAJE</Button>}
                    {service.status === 'started' && <Button className="flex-1 h-14 bg-green-600 hover:bg-green-700" onClick={() => onUpdateStatus(service.id, 'completed')}>FINALIZAR</Button>}
                </div>
                <div className="flex gap-2">
                    <Button asChild variant="outline" className={cn("flex-1", isUnread && "border-primary text-primary animate-pulse")}>
                        <Link href="/dashboard/messages"><MessageSquare className="mr-2 h-4 w-4" /> Chat</Link>
                    </Button>
                </div>
            </CardContent>
        </Card>
    </div>
  );
}
