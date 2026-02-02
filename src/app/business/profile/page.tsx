"use client";

import { Building, MapPin, Phone, User, Edit, Save, X, Loader2, Landmark, CreditCard } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useState, useEffect } from 'react';
import { useUser, useFirestore, updateDocumentNonBlocking, useDoc, useMemoFirebase } from '@/firebase';
import { doc } from 'firebase/firestore';
import { useToast } from '@/hooks/use-toast';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

const ProfileItem = ({ label, value, icon: Icon }: { label: string; value: string; icon: React.ElementType }) => (
  <div className="flex items-start py-4 px-4">
    <Icon className="h-5 w-5 text-muted-foreground mr-4 flex-shrink-0 mt-1" />
    <div className="flex-1">
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className="font-medium break-words">{value || 'N/A'}</p>
    </div>
  </div>
);

const EditableProfileItem = ({ label, name, value, onChange, icon: Icon, placeholder }: { label: string; name: string; value: string; onChange: (e: React.ChangeEvent<HTMLInputElement>) => void; icon: React.ElementType; placeholder?: string }) => (
    <div className="flex items-center py-2.5 px-4">
        <Icon className="h-5 w-5 text-muted-foreground mr-4 flex-shrink-0" />
        <div className="flex-1 space-y-1">
            <p className="text-xs text-muted-foreground">{label}</p>
            <Input
                name={name}
                value={value}
                onChange={onChange}
                placeholder={placeholder}
                className="h-9 w-full text-base font-medium"
            />
        </div>
    </div>
);


export default function BusinessProfilePage() {
  const { user } = useUser();
  const firestore = useFirestore();
  const businessDocRef = useMemoFirebase(() => user ? doc(firestore, 'businesses', user.uid) : null, [firestore, user]);
  const { data: businessData } = useDoc(businessDocRef);
  const { toast } = useToast();
  
  const [isEditing, setIsEditing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [formData, setFormData] = useState({
      name: '',
      contactName: '',
      contactPhone: '',
      address: '',
      zone: '',
      bankName: '',
      bankAccount: '',
      accountHolder: '',
      accountType: '',
  });

  useEffect(() => {
    if (businessData) {
      setFormData({
        name: businessData.name || '',
        contactName: businessData.contactName || '',
        contactPhone: businessData.contactPhone || '',
        address: businessData.address || '',
        zone: businessData.zone || '',
        bankName: businessData.bankName || '',
        bankAccount: businessData.bankAccount || '',
        accountHolder: businessData.accountHolder || '',
        accountType: businessData.accountType || '',
      });
    }
  }, [businessData]);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleSave = () => {
    if (!user || !firestore) return;
    setIsSaving(true);
    
    const businessDocRef = doc(firestore, 'businesses', user.uid);
    updateDocumentNonBlocking(businessDocRef, formData);
    
    toast({
      title: 'Perfil actualizado',
      description: 'Los datos de tu negocio han sido guardados.',
    });
    
    setIsSaving(false);
    setIsEditing(false);
  };
  
  const handleCancel = () => {
      if (businessData) {
        setFormData({
            name: businessData.name || '',
            contactName: businessData.contactName || '',
            contactPhone: businessData.contactPhone || '',
            address: businessData.address || '',
            zone: businessData.zone || '',
            bankName: businessData.bankName || '',
            bankAccount: businessData.bankAccount || '',
            accountHolder: businessData.accountHolder || '',
            accountType: businessData.accountType || '',
        });
      }
      setIsEditing(false);
  };

  return (
    <div className="p-4 space-y-6 h-full">
      {businessData && (
        <Card className="shadow-lg relative">
            {!isEditing && (
                <Button variant="ghost" size="icon" className="absolute top-2 right-2 h-8 w-8" onClick={() => setIsEditing(true)}>
                    <Edit className="h-4 w-4" />
                    <span className="sr-only">Editar Perfil</span>
                </Button>
            )}
            <CardHeader className="items-center text-center">
                <div className="rounded-full bg-primary/10 p-4 mb-2">
                    <Building className="h-12 w-12 text-primary" />
                </div>
                 {isEditing ? (
                     <Input
                        name="name"
                        value={formData.name}
                        onChange={handleInputChange}
                        className="text-xl font-headline text-center h-auto p-1 border-dashed"
                        placeholder="Nombre del Negocio"
                    />
                 ) : (
                    <CardTitle className="text-xl font-headline">{businessData.name}</CardTitle>
                 )}
                <CardDescription>{businessData.email}</CardDescription>
            </CardHeader>
            <CardContent className="px-0">
                 {isEditing ? (
                    <div className="divide-y py-2">
                         <EditableProfileItem label="Nombre de Contacto" name="contactName" value={formData.contactName} onChange={handleInputChange} icon={User} />
                         <EditableProfileItem label="Teléfono de Contacto" name="contactPhone" value={formData.contactPhone} onChange={handleInputChange} icon={Phone} />
                         <EditableProfileItem label="Dirección" name="address" value={formData.address} onChange={handleInputChange} icon={MapPin} />
                         <EditableProfileItem label="Zona" name="zone" value={formData.zone} onChange={handleInputChange} icon={MapPin} />
                    </div>
                 ) : (
                    <div className="divide-y">
                        <ProfileItem label="Nombre de Contacto" value={businessData.contactName} icon={User} />
                        <ProfileItem label="Teléfono de Contacto" value={businessData.contactPhone} icon={Phone} />
                        <ProfileItem label="Dirección" value={businessData.address} icon={MapPin} />
                        <ProfileItem label="Zona" value={businessData.zone} icon={MapPin} />
                    </div>
                 )}
                 
                 <Separator className="my-4" />
                
                <div className="space-y-2 px-4">
                    <h3 className="text-sm font-semibold flex items-center gap-2 text-muted-foreground">
                        <Landmark className="h-4 w-4"/> Datos Bancarios
                    </h3>
                    {isEditing ? (
                        <div className="divide-y rounded-md border text-sm">
                            <EditableProfileItem label="Banco" name="bankName" value={formData.bankName} onChange={handleInputChange} icon={Landmark} placeholder="Ej: Bancolombia, Nequi..." />
                            <div className="flex items-center py-2.5 px-4">
                                <CreditCard className="h-5 w-5 text-muted-foreground mr-4 flex-shrink-0" />
                                <div className="flex-1 space-y-1">
                                    <p className="text-xs text-muted-foreground">Tipo de Cuenta</p>
                                    <Select 
                                        value={formData.accountType} 
                                        onValueChange={(val) => setFormData(prev => ({ ...prev, accountType: val }))}
                                    >
                                        <SelectTrigger className="h-9 w-full text-base font-medium">
                                            <SelectValue placeholder="Selecciona el tipo" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="Ahorros">Ahorros</SelectItem>
                                            <SelectItem value="Corriente">Corriente</SelectItem>
                                        </SelectContent>
                                    </Select>
                                </div>
                            </div>
                            <EditableProfileItem label="Titular de la Cuenta" name="accountHolder" value={formData.accountHolder} onChange={handleInputChange} icon={User} placeholder="Nombre completo del titular" />
                            <EditableProfileItem label="Número de Cuenta" name="bankAccount" value={formData.bankAccount} onChange={handleInputChange} icon={CreditCard} placeholder="Número de cuenta" />
                        </div>
                    ) : (
                        <div className="divide-y rounded-md border text-sm">
                            <ProfileItem label="Banco" value={businessData.bankName} icon={Landmark} />
                            <ProfileItem label="Tipo de Cuenta" value={businessData.accountType} icon={CreditCard} />
                            <ProfileItem label="Titular" value={businessData.accountHolder} icon={User} />
                            <ProfileItem label="Número de Cuenta" value={businessData.bankAccount} icon={CreditCard} />
                        </div>
                    )}
                </div>


                 {isEditing && (
                    <div className="flex gap-2 pt-6 mt-4 border-t px-4">
                        <Button variant="outline" className="w-full" onClick={handleCancel} disabled={isSaving}>
                            <X className="mr-2 h-4 w-4" />
                            Cancelar
                        </Button>
                         <Button className="w-full" onClick={handleSave} disabled={isSaving}>
                             {isSaving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
                            Guardar
                        </Button>
                    </div>
                 )}
            </CardContent>
        </Card>
      )}
    </div>
  );
}
