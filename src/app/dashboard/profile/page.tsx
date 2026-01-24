
"use client";

import { useState, useEffect } from 'react';
import { ArrowLeft, User, Car, Loader2, Calendar } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { MobileFrame } from '@/components/ui/mobile-frame';
import Link from 'next/link';
import { Separator } from '@/components/ui/separator';
import { Input } from '@/components/ui/input';
import { useUser, useFirestore, updateDocumentNonBlocking, useDoc, useMemoFirebase } from '@/firebase';
import { doc } from 'firebase/firestore';
import { useToast } from '@/hooks/use-toast';
import { format } from 'date-fns';
import { es } from 'date-fns/locale';

const ProfileItem = ({ label, value }: { label: string; value: string }) => (
  <div className="flex justify-between items-center py-3">
    <p className="text-sm text-muted-foreground">{label}</p>
    <p className="text-sm font-medium">{value || 'N/A'}</p>
  </div>
);

export default function ProfilePage() {
  const { user } = useUser();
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

  return (
    <div className="flex min-h-screen w-full items-center justify-center bg-zinc-100 dark:bg-zinc-950 p-4">
      <MobileFrame>
        <div className="flex h-full w-full flex-col">
            <header className="sticky top-0 z-10 flex h-16 shrink-0 items-center justify-between border-b bg-card px-4">
                <Link href="/dashboard" passHref>
                <Button variant="ghost" size="icon" aria-label="Volver al Dashboard">
                    <ArrowLeft className="h-5 w-5" />
                </Button>
                </Link>
                <h1 className="text-lg font-semibold">Mi Perfil</h1>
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
            </header>
            <main className="flex-1 overflow-y-auto p-4">
            {isLoadingDriver || !driverData ? (
                <div className="flex h-full items-center justify-center">
                    <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
                </div>
            ) : (
                <Card className="shadow-lg">
                <CardHeader className="items-center text-center">
                    <div className="rounded-full bg-primary/10 p-4 mb-2">
                        <User className="h-12 w-12 text-primary" />
                    </div>
                    <CardTitle className="text-xl font-headline">{driverData.name}</CardTitle>
                    <p className="text-sm text-muted-foreground">{driverData.email}</p>
                </CardHeader>
                <CardContent className="px-4">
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
            )}
            </main>
        </div>
      </MobileFrame>
    </div>
  );
}
