"use client";

import { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { MessageSquare, Zap, Clock, XCircle } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import Link from 'next/link';
import { formatDistanceToNow } from 'date-fns';
import { es } from 'date-fns/locale';
import { cn } from '@/lib/utils';

interface ServiceOverlayProps {
  service: any;
  driverData: any;
  notifiedId?: string | null;
  onAccept: (service: any) => void;
  onReject: (serviceId: string) => void;
  onUpdateStatus: (serviceId: string, status: 'arrived' | 'started' | 'completed' | 'cancelled') => void;
  audioRef: React.RefObject<HTMLAudioElement | null>;
}

const SERVICE_TIMEOUT = 12000;
const PASSENGER_WAIT_TIME_MS = 5 * 60 * 1000;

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

function WaitingTimer({ arrivedAt }: { arrivedAt: any }) {
  const [now, setNow] = useState<Date | null>(null);

  useEffect(() => {
    setNow(new Date());
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const timeLeft = useMemo(() => {
    if (!now) return 300;
    const arrivalDate = safeToDate(arrivedAt);
    if (!arrivalDate) return 300;
    
    const endTime = arrivalDate.getTime() + PASSENGER_WAIT_TIME_MS;
    const diff = Math.max(0, Math.floor((endTime - now.getTime()) / 1000));
    return diff;
  }, [arrivedAt, now]);

  const minutes = Math.floor(timeLeft / 60);
  const seconds = timeLeft % 60;

  return (
    <div className="bg-primary/10 rounded-lg p-3 text-center border-2 border-primary/30 mb-2 animate-in zoom-in-95 duration-300">
      <p className="text-[10px] text-muted-foreground uppercase font-black tracking-widest">Esperando al usuario</p>
      <p className={cn(
        "text-3xl font-mono font-black tabular-nums", 
        timeLeft === 0 ? "text-destructive animate-pulse" : "text-primary"
      )}>
        {String(minutes).padStart(2, '0')}:{String(seconds).padStart(2, '0')}
      </p>
    </div>
  );
}

export function NewServiceOverlay({ service, driverData, notifiedId, onAccept, onReject, onUpdateStatus, audioRef }: ServiceOverlayProps) {
  const [animationKey, setAnimationKey] = useState(0);
  const [nowForCancel, setNowForCancel] = useState(new Date());
  const [isExpired, setIsExpired] = useState(false);
  const lastPlayedIdRef = useRef<string | null>(null);
  const alertIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const timeoutRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    const timer = setInterval(() => setNowForCancel(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const playHighIntensityAlert = useCallback(() => {
    try {
        const AudioContext = (window as any).AudioContext || (window as any).webkitAudioContext;
        if (!AudioContext) return;
        const ctx = new AudioContext();
        const playTone = (freq: number, start: number) => {
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = 'sawtooth'; 
            osc.frequency.setValueAtTime(freq, ctx.currentTime + start);
            gain.gain.setValueAtTime(0.8, ctx.currentTime + start);
            gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + start + 0.4);
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.start(ctx.currentTime + start);
            osc.stop(ctx.currentTime + start + 0.5);
        };
        playTone(880, 0);
        playTone(1100, 0.2);
    } catch (e) {
        console.warn("Error audio alert", e);
    }
  }, []);

  const stopAllAudio = useCallback(() => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
    if (alertIntervalRef.current) {
      clearInterval(alertIntervalRef.current);
      alertIntervalRef.current = null;
    }
    if ('vibrate' in navigator) navigator.vibrate(0);
  }, [audioRef]);

  const clearLogicTimeout = useCallback(() => {
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      stopAllAudio();
      clearLogicTimeout();
    };
  }, [stopAllAudio, clearLogicTimeout]);

  useEffect(() => {
    if (!service || service.status !== 'pending') {
      stopAllAudio();
      clearLogicTimeout();
      lastPlayedIdRef.current = null;
      setIsExpired(false);
      return;
    }

    // FIX DE RAÍZ: Solo iniciar el temporizador si el ID del servicio es NUEVO.
    // Esto evita que el temporizador se reinicie por cambios externos en Firestore (otros servicios, estados, etc.)
    if (service.id !== lastPlayedIdRef.current) {
        stopAllAudio();
        clearLogicTimeout();
        setAnimationKey(prev => prev + 1);
        setIsExpired(false);
        lastPlayedIdRef.current = service.id;
        
        let audioStarted = false;
        if (audioRef.current) {
          audioRef.current.volume = 1.0;
          audioRef.current.currentTime = 0;
          audioRef.current.play()
            .then(() => { audioStarted = true; })
            .catch(() => {
              if (!audioStarted) {
                playHighIntensityAlert();
                if (!alertIntervalRef.current) alertIntervalRef.current = setInterval(playHighIntensityAlert, 1500);
              }
            });
        } else {
          playHighIntensityAlert();
          if (!alertIntervalRef.current) alertIntervalRef.current = setInterval(playHighIntensityAlert, 1500);
        }

        if ('vibrate' in navigator) navigator.vibrate([1000, 500, 1000]);
        
        // El temporizador es ahora absoluto para este ID de servicio
        timeoutRef.current = setTimeout(() => {
          setIsExpired(true);
          onReject(service.id);
          lastPlayedIdRef.current = null;
        }, SERVICE_TIMEOUT);
    }
  }, [service.id, service.status, onReject, stopAllAudio, playHighIntensityAlert, clearLogicTimeout, audioRef]);

  const openNavigation = (map: 'google' | 'waze') => {
    const address = encodeURIComponent(service.pickupLocation);
    const url = map === 'google' ? `https://www.google.com/maps/dir/?api=1&destination=${address}` : `https://waze.com/ul?q=${address}`;
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  if (!service || isExpired) return null;

  if (service.status === 'cancelled') {
    return (
        <div className="fixed inset-0 z-[100] bg-black/90 flex items-center justify-center p-4 animate-in fade-in duration-500">
            <Card className="w-full max-w-sm shadow-2xl border-[6px] border-destructive bg-destructive overflow-hidden">
                <CardContent className="pt-10 pb-10 text-center space-y-6">
                    <div className="relative mx-auto w-24 h-24 flex items-center justify-center">
                        <XCircle className="h-24 w-24 text-white animate-bounce" />
                    </div>
                    <p className="text-3xl font-black text-white uppercase leading-none tracking-tighter">
                        CANCELADO POR USUARIO
                    </p>
                    <div className="bg-white/20 rounded-2xl p-4 border border-white/30">
                        <p className="text-sm font-bold text-white uppercase truncate">
                            {service.pickupLocation}
                        </p>
                    </div>
                    <p className="text-xs font-bold text-white/70 uppercase tracking-widest">
                        PORTERÍA: {service.businessName}
                    </p>
                </CardContent>
            </Card>
        </div>
    );
  }

  const isUnread = service.lastMessage && service.lastMessage.senderId !== driverData?.id;
  const rTime = safeToDate(service.requestTime);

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
                    <CardDescription>{rTime ? formatDistanceToNow(rTime, { locale: es, addSuffix: true }) : '...'}</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                    <div><p className="text-xs text-muted-foreground uppercase font-bold">Portería</p><p className="font-semibold">{service.businessName}</p></div>
                    <div><p className="text-xs text-muted-foreground uppercase font-bold">Origen</p><p className="font-semibold">{service.pickupLocation}</p></div>
                    <div><p className="text-xs text-muted-foreground uppercase font-bold">Pago</p><p className="uppercase font-bold text-primary text-xl">{service.paymentMethod}</p></div>
                    <div className="pt-4 space-y-2">
                        <Button size="lg" className="w-full h-16 text-xl font-bold" onClick={() => { stopAllAudio(); clearLogicTimeout(); onAccept(service); }}>ACEPTAR</Button>
                        <Button size="lg" variant="destructive" className="w-full" onClick={() => { stopAllAudio(); clearLogicTimeout(); setIsExpired(true); onReject(service.id); }}>RECHAZAR</Button>
                    </div>
                    
                    <div className="relative h-3 w-full overflow-hidden rounded-full bg-secondary mt-4">
                        <div 
                          key={animationKey}
                          className="h-full bg-primary w-full"
                          style={{ 
                            animation: `consumeBar ${SERVICE_TIMEOUT}ms linear forwards` 
                          }}
                        />
                    </div>
                    <style jsx>{`
                      @keyframes consumeBar {
                        from { width: 100%; }
                        to { width: 0%; }
                      }
                    `}</style>
                </CardContent>
            </Card>
        </div>
    );
  }

  const isActive = ['accepted', 'arrived', 'started'].includes(service.status);
  if (!isActive) return null;

  const arrivalDate = safeToDate(service.arrivedAt);
  const canCancelAfterWait = service.status === 'arrived' && arrivalDate && 
    (nowForCancel.getTime() - arrivalDate.getTime()) >= PASSENGER_WAIT_TIME_MS;

  return (
    <div className="fixed inset-0 z-[100] bg-black/80 flex items-center justify-center p-4 animate-in fade-in duration-300">
        <Card className="w-full max-w-sm shadow-2xl border-4 border-primary">
            <CardHeader><CardTitle className="text-primary">Servicio en Curso</CardTitle></CardHeader>
            <CardContent className="space-y-4">
                <div><p className="font-semibold">{service.pickupLocation}</p><p className="text-sm text-muted-foreground">{service.businessName}</p></div>
                
                {service.status === 'accepted' && (
                    <div className="pt-2 grid grid-cols-2 gap-2">
                        <Button variant="outline" onClick={() => openNavigation('waze')}>Waze</Button>
                        <Button variant="outline" onClick={() => openNavigation('google')}>Google Maps</Button>
                    </div>
                )}
                
                <div className="flex flex-col gap-2 pt-2">
                    {service.status === 'accepted' && (
                        <Button className="w-full h-16 text-lg font-bold" onClick={() => onUpdateStatus(service.id, 'arrived')}>
                            HE LLEGADO
                        </Button>
                    )}
                    
                    {service.status === 'arrived' && (
                        <div className="space-y-2">
                            <WaitingTimer arrivedAt={service.arrivedAt} />
                            <Button className="w-full h-16 text-lg font-bold" onClick={() => onUpdateStatus(service.id, 'started')}>
                                INICIAR VIAJE
                            </Button>
                            
                            {canCancelAfterWait && (
                                <Button 
                                    variant="destructive" 
                                    className="w-full h-12 font-bold animate-in fade-in slide-in-from-bottom-2" 
                                    onClick={() => onUpdateStatus(service.id, 'cancelled')}
                                >
                                    <XCircle className="mr-2 h-4 w-4" />
                                    CANCELAR
                                </Button>
                            )}
                        </div>
                    )}
                    
                    {service.status === 'started' && (
                        <Button className="w-full h-16 text-lg font-bold bg-green-600 hover:bg-green-700" onClick={() => onUpdateStatus(service.id, 'completed')}>
                            FINALIZAR
                        </Button>
                    )}
                </div>

                <div className="flex gap-2">
                    <Button asChild variant="outline" className={cn("flex-1 h-12", isUnread && "border-primary text-primary animate-pulse")}>
                        <Link href="/dashboard/messages"><MessageSquare className="mr-2 h-4 w-4" /> Chat Portería</Link>
                    </Button>
                </div>
            </CardContent>
        </Card>
    </div>
  );
}