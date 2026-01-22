"use client";

import { Building, MapPin, Phone, User } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import { useDriver } from '@/context/DriverContext';

const ProfileItem = ({ label, value, icon: Icon }: { label: string; value: string; icon: React.ElementType }) => (
  <div className="flex items-start py-4">
    <Icon className="h-5 w-5 text-muted-foreground mr-4 flex-shrink-0 mt-1" />
    <div className="flex-1">
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className="font-medium break-words">{value || 'N/A'}</p>
    </div>
  </div>
);

export default function BusinessProfilePage() {
  const { businessData } = useDriver();

  if (!businessData) {
    // The layout already shows a loader, returning null to avoid content flash.
    return null; 
  }

  return (
    <div className="p-4 space-y-6 h-full">
        <Card className="shadow-lg">
            <CardHeader className="items-center text-center">
                <div className="rounded-full bg-primary/10 p-4 mb-2">
                    <Building className="h-12 w-12 text-primary" />
                </div>
                <CardTitle className="text-xl font-headline">{businessData.name}</CardTitle>
                <CardDescription>{businessData.email}</CardDescription>
            </CardHeader>
            <CardContent className="px-4">
                <Separator />
                <div className="divide-y">
                    <ProfileItem label="Nombre de Contacto" value={businessData.contactName} icon={User} />
                    <ProfileItem label="Teléfono de Contacto" value={businessData.contactPhone} icon={Phone} />
                    <ProfileItem label="Dirección" value={businessData.address} icon={MapPin} />
                    <ProfileItem label="Zona" value={businessData.zone} icon={MapPin} />
                </div>
            </CardContent>
        </Card>
    </div>
  );
}
