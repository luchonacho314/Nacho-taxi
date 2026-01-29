'use client';

import { useState, useEffect, useRef } from 'react';
import { useUser, useFirestore, updateDocumentNonBlocking } from '@/firebase';
import { doc } from 'firebase/firestore';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Loader2, Zap, X, MapPin } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { formatDistanceToNow } from 'date-fns';
import { es } from 'date-fns/locale';

interface NewServiceOverlayProps {
  service: any;
  driverData: any;
  onAccept: (service: any) => void;
  onReject: (serviceId: string) => void;
}

const SERVICE_TIMEOUT = 30000; // 30 seconds

export function NewServiceOverlay({ service, driverData, onAccept, onReject }: NewServiceOverlayProps) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [progress, setProgress] = useState(100);

  // Ringtone and Vibration Effect
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    const playPromise = audio.play();
    if (playPromise !== undefined) {
      playPromise.catch(error => {
        console.error("Ringtone play failed:", error);
      });
    }
    
    // Vibrate
    if ('vibrate' in navigator) {
        navigator.vibrate([1000, 500, 1000, 500, 1000, 500, 1000, 500, 1000, 500, 1000, 500]); // Vibrate pattern
    }

    // Cleanup
    return () => {
      audio.pause();
      audio.currentTime = 0;
      if ('vibrate' in navigator) {
        navigator.vibrate(0); // Stop vibration
      }
    };
  }, [service]);

  // Timeout Effect
  useEffect(() => {
    const timer = setTimeout(() => {
      onReject(service.id);
    }, SERVICE_TIMEOUT);

    const interval = setInterval(() => {
        setProgress(prev => Math.max(0, prev - (100 / (SERVICE_TIMEOUT / 100))));
    }, 100);

    return () => {
        clearTimeout(timer);
        clearInterval(interval);
    };
  }, [service, onReject]);


  if (!service) return null;

  return (
    <div className="fixed inset-0 z-[100] bg-black/80 flex items-center justify-center p-4 animate-in fade-in duration-300">
      <audio ref={audioRef} src="https://cdn.pixabay.com/download/audio/2022/02/22/audio_2d7957434a.mp3" loop preload="auto" />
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
                    <p className="font-bold text-lg">{service.paymentMethod}</p>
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
    </div>
  );
}
