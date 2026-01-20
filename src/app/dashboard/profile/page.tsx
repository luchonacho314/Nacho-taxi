
"use client";

import { ArrowLeft, User, Car } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { MobileFrame } from '@/components/ui/mobile-frame';
import Link from 'next/link';
import { Separator } from '@/components/ui/separator';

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
            <Button variant="outline" size="sm" disabled>Editar</Button>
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
                    <ProfileItem label="Móvil" value={user.mobileNumber} />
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
