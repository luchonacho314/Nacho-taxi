
"use client";

import { useState } from 'react';
import { ArrowLeft, User, Car } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { MobileFrame } from '@/components/ui/mobile-frame';
import Link from 'next/link';
import { Separator } from '@/components/ui/separator';
import { Input } from '@/components/ui/input';

// Mock data - replace with actual user data later
const user = {
  fullName: 'Juan Pérez',
  email: 'juan.perez@example.com',
  role: 'Conductor',
  vehiclePlate: 'ABC-123',
  nationalId: '123.456.789-0',
  mobileNumber: '300 123 4567',
};

const ProfileItem = ({ label, value }: { label: string; value: string }) => (
  <div className="flex justify-between items-center py-3">
    <p className="text-sm text-muted-foreground">{label}</p>
    <p className="text-sm font-medium">{value}</p>
  </div>
);

export default function ProfilePage() {
  const [isEditing, setIsEditing] = useState(false);
  const [editableMobileNumber, setEditableMobileNumber] = useState(user.mobileNumber);
  const [displayMobileNumber, setDisplayMobileNumber] = useState(user.mobileNumber);


  const handleSave = () => {
    // In a real app, make an API call to save editableMobileNumber
    setDisplayMobileNumber(editableMobileNumber);
    setIsEditing(false);
  };

  const handleCancel = () => {
    // Reset the editable value to the last saved value
    setEditableMobileNumber(displayMobileNumber);
    setIsEditing(false);
  };

  const handleEdit = () => {
    setEditableMobileNumber(displayMobileNumber); // Start editing with the current displayed value
    setIsEditing(true);
  }

  return (
    <div className="flex min-h-screen w-full items-center justify-center bg-zinc-100 dark:bg-zinc-950 p-4">
      <MobileFrame>
        <div className="flex h-full w-full flex-col">
          <header className="sticky top-0 z-10 flex h-16 shrink-0 items-center justify-between border-b bg-card px-4">
            <Link href="/dashboard" passHref>
              <Button variant="ghost" size="icon">
                <ArrowLeft className="h-5 w-5" />
                <span className="sr-only">Volver al Dashboard</span>
              </Button>
            </Link>
            <h1 className="text-lg font-semibold">Mi Perfil</h1>
            {isEditing ? (
              <div className="flex items-center gap-2">
                <Button variant="ghost" size="sm" onClick={handleCancel}>Cancelar</Button>
                <Button size="sm" onClick={handleSave}>Guardar</Button>
              </div>
            ) : (
              <Button variant="outline" size="sm" onClick={handleEdit}>Editar</Button>
            )}
          </header>
          <main className="flex-1 overflow-y-auto p-4">
            <Card className="shadow-lg">
              <CardHeader className="items-center text-center">
                <div className="rounded-full bg-primary/10 p-4 mb-2">
                    <User className="h-12 w-12 text-primary" />
                </div>
                <CardTitle className="text-xl font-headline">{user.fullName}</CardTitle>
                <p className="text-sm text-muted-foreground">{user.email}</p>
              </CardHeader>
              <CardContent className="px-4">
                <Separator />
                <div className="divide-y">
                    <ProfileItem label="Tipo de Cuenta" value={user.role} />
                    <ProfileItem label="Cédula" value={user.nationalId} />
                     {isEditing ? (
                       <div className="flex justify-between items-center py-2.5">
                         <p className="text-sm text-muted-foreground">Móvil</p>
                         <Input 
                           className="h-9 w-auto max-w-[160px] text-sm font-medium text-right"
                           value={editableMobileNumber}
                           onChange={(e) => setEditableMobileNumber(e.target.value)}
                         />
                       </div>
                    ) : (
                      <ProfileItem label="Móvil" value={displayMobileNumber} />
                    )}
                </div>
                 <div className="mt-4">
                    <h3 className="text-sm font-semibold flex items-center gap-2 pt-2 text-muted-foreground my-2">
                        <Car className="h-5 w-5"/> Vehículo
                    </h3>
                    <div className="divide-y rounded-md border">
                        <ProfileItem label="Placa" value={user.vehiclePlate} />
                    </div>
                 </div>
              </CardContent>
            </Card>
          </main>
        </div>
      </MobileFrame>
    </div>
  );
}
