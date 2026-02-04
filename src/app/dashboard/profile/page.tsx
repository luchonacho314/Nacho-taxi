"use client";

import { useState, useEffect } from 'react';
import { User, Car, Loader2, Calendar, Bell, BellOff, ShieldCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import { Input } from '@/components/ui/input';
import { useUser, useFirestore, updateDocumentNonBlocking, useDoc, useMemoFirebase, useFirebaseApp } from '@/firebase';
import { doc } from 'firebase/firestore';
import { useToast } from '@/hooks/use-toast';
import { format } from 'date-fns';
import { es } from 'date-fns/locale';
import { getMessaging, getToken, isSupported } from 'firebase/messaging';

const ProfileItem = ({ label, value }: { label: string; value: string }) => (
  <div className="flex justify-between items-center py-3">
    <p className="text-sm text-muted-foreground">{label}</p>
    <p className="text-sm font-medium">{value || 'N/A'}</p>
  </div>
);

export default function ProfilePage() {
  const { user } = useUser();
  const { firebaseApp } = useFirebaseApp();
  const firestore = useFirestore();
  const driverDocRef = useMemoFirebase(() => user ? doc(firestore, 'taxi_drivers', user.uid) : null, [firestore, user]);
  const { data: driverData, isLoading: isLoadingDriver } = useDoc(driverDocRef);
  const [isClient, setIsClient] = useState(false);

  useEffect(() => {
    setIsClient(true);
  }, []);

  const { toast } = useToast();

  const [isEditing, setIsEditing] = useState(false);
  const [editableMobileNumber, setEditableMobileNumber] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [isActivatingPush, setIsActivatingPush] = useState(false);

  useEffect(() => {
    if (driverData) {
      setEditableMobileNumber(driverData.mobileNumber || '');
    }
  }, [driverData]);

  const handleSave = () => {
    if (!user || !firestore) return;
    setIsSaving(true);
    const driverDocRef = doc(firestore, 'taxi_drivers', user.uid);
    updateDocumentNonBlocking(driverDocRef, { mobileNumber: editableMobileNumber });
    toast({
      title: 'Perfil actualizado',
      description: 'Tu número de móvil ha sido guardado.',
    });
    setIsSaving(false);
    setIsEditing(false);
  };

  const handleCancel = () => {
    if (driverData) {
      setEditableMobileNumber(driverData.mobileNumber || '');
    }
    setIsEditing(false);
  };

  const handleActivatePush = async () => {
    if (!user || !firestore || !firebaseApp) return;
    setIsActivatingPush(true);
    
    try {
      const supported = await isSupported();
      if (!supported) {
        toast({ variant: "destructive", title: "No compatible", description: "Tu navegador no soporta notificaciones push." });
        return;
      }

      const permission = await Notification.requestPermission();
      if (permission !== 'granted') {
        toast({ variant: "destructive", title: "Permiso denegado", description: "Debes autorizar las notificaciones en tu navegador." });
        return;
      }

      const messaging = getMessaging(firebaseApp);
      // Nota: El VAPID KEY se obtiene de Firebase Console -> Cloud Messaging
      const token = await getToken(messaging, { 
        serviceWorkerRegistration: await navigator.serviceWorker.ready 
      });

      if (token) {
        const driverDocRef = doc(firestore, 'taxi_drivers', user.uid);
        updateDocumentNonBlocking(driverDocRef, { fcmToken: token });
        toast({ title: "¡Notificaciones Activas!", description: "Recibirás alertas incluso con la app cerrada." });
      }
    } catch (error) {
      console.error("Error activando FCM:", error);
      toast({ variant: "destructive", title: "Error", description: "No se pudo vincular tu dispositivo." });
    } finally {
      setIsActivatingPush(false);
    }
  };

  return (
    <div className="h-full flex flex-col p-4 md:p-6 pb-20">
        <div className="flex justify-between items-center mb-6">
            <div className='space-y-1'>
                 <h1 className="text-2xl font-bold font-headline tracking-tight">Mi Perfil</h1>
                 <p className="text-muted-foreground">Gestiona tu cuenta y notificaciones.</p>
            </div>
            {isLoadingDriver ? null : isEditing ? (
            <div className="flex items-center gap-2">
                <Button variant="ghost" size="sm" onClick={handleCancel} disabled={isSaving}>Cancelar</Button>
                <Button size="sm" onClick={handleSave} disabled={isSaving}>
                {isSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Guardar'}
                </Button>
            </div>
            ) : (
            <Button variant="outline" size="sm" onClick={() => setIsEditing(true)}>Editar</Button>
            )}
        </div>
        
        {isLoadingDriver || !driverData ? (
            <div className="flex flex-1 items-center justify-center">
                <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
            </div>
        ) : (
            <div className="space-y-6 max-w-2xl mx-auto w-full">
                <Card className="shadow-lg">
                    <CardHeader className="items-center text-center">
                        <div className="rounded-full bg-primary/10 p-4 mb-2">
                            <User className="h-12 w-12 text-primary" />
                        </div>
                        <CardTitle className="text-xl font-headline">{driverData.name}</CardTitle>
                        <p className="text-sm text-muted-foreground">{driverData.email}</p>
                    </CardHeader>
                    <CardContent className="px-4 md:px-6">
                        <Separator />
                        <div className="divide-y">
                            <ProfileItem label="Tipo de Cuenta" value="Conductor" />
                            <ProfileItem label="Cédula" value={driverData.nationalId} />
                            {isEditing ? (
                            <div className="flex justify-between items-center py-2.5">
                                <p className="text-sm text-muted-foreground">Móvil</p>
                                <Input 
                                className="h-9 w-auto max-w-[160px] text-sm font-medium text-right"
                                value={editableMobileNumber}
                                onChange={(e) => setEditableMobileNumber(e.target.value)}
                                disabled={isSaving}
                                />
                            </div>
                            ) : (
                            <ProfileItem label="Móvil" value={driverData.mobileNumber} />
                            )}
                        </div>
                        <div className="mt-4">
                            <h3 className="text-sm font-semibold flex items-center gap-2 pt-2 text-muted-foreground my-2">
                                <Car className="h-5 w-5"/> Vehículo
                            </h3>
                            <div className="divide-y rounded-md border">
                                <ProfileItem label="Placa" value={driverData.licensePlate} />
                            </div>
                        </div>
                        <div className="mt-4">
                            <h3 className="text-sm font-semibold flex items-center gap-2 pt-2 text-muted-foreground my-2">
                                <Calendar className="h-5 w-5"/> Vencimientos
                            </h3>
                            <div className="divide-y rounded-md border">
                                <ProfileItem 
                                    label="Vencimiento Licencia" 
                                    value={driverData.licenseExpirationDate ? (isClient ? format(new Date(driverData.licenseExpirationDate + 'T00:00:00'), 'dd MMMM, yyyy', { locale: es }) : '...') : 'No establecido'} 
                                />
                                <ProfileItem 
                                    label="Vencimiento SOAT" 
                                    value={driverData.soatExpirationDate ? (isClient ? format(new Date(driverData.soatExpirationDate + 'T00:00:00'), 'dd MMMM, yyyy', { locale: es }) : '...') : 'No establecido'} 
                                />
                            </div>
                        </div>
                    </CardContent>
                </Card>

                <Card className="border-primary/20 bg-primary/5">
                    <CardHeader>
                        <CardTitle className="text-lg flex items-center gap-2">
                            <Bell className="h-5 w-5 text-primary" /> 
                            Alertas en Segundo Plano
                        </CardTitle>
                        <CardDescription>
                            Recibe avisos de servicios tipo "Uber" aunque no estés viendo la aplicación.
                        </CardDescription>
                    </CardHeader>
                    <CardContent>
                        {driverData.fcmToken ? (
                            <div className="flex items-center gap-3 p-3 bg-green-50 dark:bg-green-950/30 border border-green-200 dark:border-green-900 rounded-lg text-green-700 dark:text-green-400">
                                <ShieldCheck className="h-5 w-5" />
                                <p className="text-sm font-medium">Este dispositivo está vinculado correctamente.</p>
                            </div>
                        ) : (
                            <Button 
                                className="w-full h-12 font-bold" 
                                onClick={handleActivatePush}
                                disabled={isActivatingPush}
                            >
                                {isActivatingPush ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Bell className="mr-2 h-4 w-4" />}
                                ACTIVAR ALERTAS OFICIALES
                            </Button>
                        )}
                        <p className="text-[10px] text-muted-foreground mt-4 text-center">
                            Nota: Para una mejor experiencia en iPhone, añade esta app a tu Pantalla de Inicio.
                        </p>
                    </CardContent>
                </Card>
            </div>
        )}
    </div>
  );
}