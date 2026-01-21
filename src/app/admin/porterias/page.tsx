"use client";

import { useFirestore, useCollection, useMemoFirebase, updateDocumentNonBlocking } from '@/firebase';
import { collection, doc } from 'firebase/firestore';
import { Loader2 } from 'lucide-react';
import Link from 'next/link';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ScrollArea } from '@/components/ui/scroll-area';
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/hooks/use-toast';
import { Button } from '@/components/ui/button';

function BusinessesTable({ businesses, isLoading, onStatusChange }: { businesses: any[], isLoading: boolean, onStatusChange: (id: string, active: boolean) => void }) {
    if (isLoading) return <div className="flex justify-center items-center p-8 h-64"><Loader2 className="h-6 w-6 animate-spin" /></div>;
    if (!businesses || businesses.length === 0) return <p className="text-center text-muted-foreground p-8">No hay negocios registrados.</p>;
    
    return (
        <Table>
            <TableHeader>
                <TableRow>
                    <TableHead>Nombre</TableHead>
                    <TableHead>Dirección</TableHead>
                    <TableHead>Teléfono</TableHead>
                    <TableHead className="text-right">Estado</TableHead>
                </TableRow>
            </TableHeader>
            <TableBody>
                {businesses.map(biz => (
                    <TableRow key={biz.id}>
                        <TableCell className="font-medium">{biz.name}</TableCell>
                        <TableCell>{biz.address}</TableCell>
                        <TableCell>{biz.contactPhone}</TableCell>
                        <TableCell className="text-right">
                             <div className="flex items-center justify-end gap-2">
                                <Badge variant={biz.active === false ? 'destructive' : 'secondary'} className="w-[70px] justify-center">
                                    {biz.active === false ? 'Inactivo' : 'Activo'}
                                </Badge>
                                <Switch
                                    checked={biz.active ?? true} // Default to active if undefined
                                    onCheckedChange={(checked) => onStatusChange(biz.id, checked)}
                                    aria-label={`Activar o desactivar ${biz.name}`}
                                />
                             </div>
                        </TableCell>
                    </TableRow>
                ))}
            </TableBody>
        </Table>
    )
}


export default function PorteriasPage() {
    const firestore = useFirestore();
    const { toast } = useToast();
    
    const businessesQuery = useMemoFirebase(() => firestore ? collection(firestore, 'businesses') : null, [firestore]);
    const { data: businesses, isLoading: isLoadingBusinesses } = useCollection(businessesQuery);

    const handleStatusChange = (businessId: string, active: boolean) => {
        if (!firestore) return;
        const businessDocRef = doc(firestore, 'businesses', businessId);
        updateDocumentNonBlocking(businessDocRef, { active });
        toast({
            title: "Estado actualizado",
            description: `El negocio ha sido ${active ? 'activado' : 'desactivado'}.`,
        });
    };

    return (
        <div className="p-4 h-full flex flex-col">
             <div className="space-y-1 mb-4">
                <h1 className="text-2xl font-bold font-headline tracking-tight">Gestión de Porterías</h1>
                <p className="text-muted-foreground">Administra los negocios y porterías de la plataforma.</p>
            </div>
            <Tabs defaultValue="list" className="flex-1 flex flex-col">
                <TabsList className="grid w-full grid-cols-2">
                    <TabsTrigger value="list">Negocios Registrados</TabsTrigger>
                    <TabsTrigger value="create">Crear Nuevo</TabsTrigger>
                </TabsList>
                <TabsContent value="list" className="flex-1 mt-4 overflow-hidden">
                    <Card className="h-full flex flex-col">
                        <CardHeader>
                            <CardTitle>Lista de Negocios</CardTitle>
                            <CardDescription>Activa o desactiva negocios para que puedan solicitar servicios.</CardDescription>
                        </CardHeader>
                        <CardContent className="flex-1 overflow-hidden">
                             <ScrollArea className="h-full">
                                <BusinessesTable 
                                    businesses={businesses || []} 
                                    isLoading={isLoadingBusinesses} 
                                    onStatusChange={handleStatusChange} 
                                />
                            </ScrollArea>
                        </CardContent>
                    </Card>
                </TabsContent>
                <TabsContent value="create" className="flex-1 mt-4">
                    <Card>
                        <CardHeader>
                            <CardTitle>Crear Nueva Portería o Negocio</CardTitle>
                            <CardDescription>Instrucciones para registrar un nuevo negocio en la plataforma.</CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-4">
                            <p className="text-sm text-muted-foreground">
                                Actualmente, la creación de cuentas de usuario para nuevos negocios debe ser realizada por el propietario del negocio a través del formulario de registro público.
                            </p>
                             <p className="text-sm text-muted-foreground">
                                Por favor, indica al nuevo usuario que siga estos pasos:
                            </p>
                            <ol className="list-decimal list-inside text-sm space-y-2 text-muted-foreground">
                                <li>Ir a la página de registro.</li>
                                <li>Seleccionar "Portería o Negocio" como tipo de cuenta.</li>
                                <li>Completar todos los campos del formulario.</li>
                            </ol>
                            <p className="text-sm text-muted-foreground">
                                Una vez registrado, el nuevo negocio aparecerá en la pestaña "Negocios Registrados", donde podrás activarlo o gestionarlo.
                            </p>
                            <Button asChild>
                                <Link href="/register" target="_blank">
                                    Abrir Formulario de Registro
                                </Link>
                            </Button>
                        </CardContent>
                    </Card>
                </TabsContent>
            </Tabs>
        </div>
    );
}
