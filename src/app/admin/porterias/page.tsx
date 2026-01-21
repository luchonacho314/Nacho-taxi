"use client";

import { useFirestore, updateDocumentNonBlocking } from '@/firebase';
import { collection, doc, getDocs } from 'firebase/firestore';
import { Loader2, Edit } from 'lucide-react';
import Link from 'next/link';
import { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';

import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ScrollArea } from '@/components/ui/scroll-area';
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/hooks/use-toast';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter
} from "@/components/ui/dialog";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";


const ZONES = ['Norte', 'Sur', 'Este', 'Oeste', 'Centro', 'Laureles'];

const editBusinessSchema = z.object({
  name: z.string().min(1, "El nombre es obligatorio."),
  address: z.string().min(1, "La dirección es obligatoria."),
  contactPhone: z.string().min(1, "El teléfono es obligatorio."),
  zone: z.string().min(1, "La zona es obligatoria."),
});

function BusinessesTable({ businesses, isLoading, onStatusChange, onEdit }: { businesses: any[], isLoading: boolean, onStatusChange: (id: string, active: boolean) => void, onEdit: (business: any) => void }) {
    if (isLoading) return <div className="flex justify-center items-center p-8 h-64"><Loader2 className="h-6 w-6 animate-spin" /></div>;
    if (!businesses || businesses.length === 0) return <p className="text-center text-muted-foreground p-8">No hay negocios registrados.</p>;
    
    return (
        <Table>
            <TableHeader>
                <TableRow>
                    <TableHead>Nombre</TableHead>
                    <TableHead>Zona</TableHead>
                    <TableHead>Teléfono</TableHead>
                    <TableHead>Estado</TableHead>
                    <TableHead className="text-right">Acciones</TableHead>
                </TableRow>
            </TableHeader>
            <TableBody>
                {businesses.map(biz => (
                    <TableRow key={biz.id}>
                        <TableCell className="font-medium">{biz.name}</TableCell>
                        <TableCell>{biz.zone}</TableCell>
                        <TableCell>{biz.contactPhone}</TableCell>
                        <TableCell>
                            <Badge variant={biz.active === false ? 'destructive' : 'secondary'}>
                                {biz.active === false ? 'Inactivo' : 'Activo'}
                            </Badge>
                        </TableCell>
                        <TableCell className="text-right">
                             <div className="flex items-center justify-end gap-2">
                                <Switch
                                    checked={biz.active ?? true}
                                    onCheckedChange={(checked) => onStatusChange(biz.id, checked)}
                                    aria-label={`Activar o desactivar ${biz.name}`}
                                />
                                <Button variant="ghost" size="icon" onClick={() => onEdit(biz)}>
                                    <Edit className="h-4 w-4" />
                                    <span className="sr-only">Editar</span>
                                </Button>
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
    
    const [editingBusiness, setEditingBusiness] = useState<any | null>(null);
    const [businesses, setBusinesses] = useState<any[]>([]);
    const [isLoadingBusinesses, setIsLoadingBusinesses] = useState(true);

    useEffect(() => {
        async function fetchBusinesses() {
            if (!firestore) return;
            setIsLoadingBusinesses(true);
            try {
                const querySnapshot = await getDocs(collection(firestore, 'businesses'));
                const businessesData = querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
                setBusinesses(businessesData);
            } catch (error: any) {
                console.error("Error fetching businesses:", error);
                toast({
                    variant: "destructive",
                    title: "Error al cargar negocios",
                    description: error.message || "No se pudieron cargar los datos de las porterías. Revisa los permisos.",
                });
            } finally {
                setIsLoadingBusinesses(false);
            }
        }
        fetchBusinesses();
    }, [firestore, toast]);


    const form = useForm<z.infer<typeof editBusinessSchema>>({
        resolver: zodResolver(editBusinessSchema),
    });

    useEffect(() => {
        if (editingBusiness) {
            form.reset({
                name: editingBusiness.name || '',
                address: editingBusiness.address || '',
                contactPhone: editingBusiness.contactPhone || '',
                zone: editingBusiness.zone || '',
            });
        }
    }, [editingBusiness, form]);
    
    const handleStatusChange = (businessId: string, active: boolean) => {
        if (!firestore) return;
        const businessDocRef = doc(firestore, 'businesses', businessId);
        updateDocumentNonBlocking(businessDocRef, { active });
        // Optimistically update UI
        setBusinesses(currentBusinesses => 
            currentBusinesses.map(b => b.id === businessId ? { ...b, active } : b)
        );
        toast({
            title: "Estado actualizado",
            description: `El negocio ha sido ${active ? 'activado' : 'desactivado'}.`,
        });
    };

    const handleEdit = (business: any) => {
        setEditingBusiness(business);
    };

    const handleCloseDialog = () => {
        setEditingBusiness(null);
    };

    const handleSaveChanges = (values: z.infer<typeof editBusinessSchema>) => {
        if (!firestore || !editingBusiness) return;

        const businessDocRef = doc(firestore, 'businesses', editingBusiness.id);
        updateDocumentNonBlocking(businessDocRef, values);
        
        // Optimistically update UI
        setBusinesses(currentBusinesses =>
            currentBusinesses.map(b => b.id === editingBusiness.id ? { ...b, ...values } : b)
        );

        toast({
            title: "Negocio Actualizado",
            description: "Los detalles del negocio han sido guardados.",
        });
        handleCloseDialog();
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
                            <CardDescription>Activa, desactiva o edita los negocios para que puedan solicitar servicios.</CardDescription>
                        </CardHeader>
                        <CardContent className="flex-1 overflow-hidden">
                             <ScrollArea className="h-full">
                                <BusinessesTable 
                                    businesses={businesses || []} 
                                    isLoading={isLoadingBusinesses} 
                                    onStatusChange={handleStatusChange} 
                                    onEdit={handleEdit}
                                />
                            </ScrollArea>
                        </CardContent>
                    </Card>
                </TabsContent>
                <TabsContent value="create" className="flex-1 mt-4">
                    <Card>
                        <CardHeader>
                            <CardTitle>Crear Nueva Portería o Negocio</CardTitle>
                            <CardDescription>Flujo de trabajo para registrar un nuevo negocio en la plataforma.</CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-4">
                            <p className="text-sm text-muted-foreground">
                                Para garantizar la seguridad, la creación de una nueva cuenta de negocio (con su correo y contraseña) debe ser realizada directamente por el propietario a través del formulario de registro público.
                            </p>
                            <p className="font-semibold text-sm">Tu Flujo de Trabajo como Administrador:</p>
                            <ol className="list-decimal list-inside text-sm space-y-2 text-muted-foreground">
                                <li>Pide al propietario del negocio que se registre usando el botón de abajo.</li>
                                <li>Una vez que se hayan registrado, su negocio aparecerá en la pestaña "Negocios Registrados".</li>
                                <li>Desde allí, podrás **activar**, **desactivar** o **editar** los detalles de su perfil.</li>
                            </ol>
                            
                            <Button asChild>
                                <Link href="/register" target="_blank">
                                    Abrir Formulario de Registro
                                </Link>
                            </Button>
                        </CardContent>
                    </Card>
                </TabsContent>
            </Tabs>
            <Dialog open={!!editingBusiness} onOpenChange={(isOpen) => !isOpen && handleCloseDialog()}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Editar Negocio</DialogTitle>
                        <DialogDescription>
                            Actualiza los detalles del negocio. Los cambios se guardarán inmediatamente.
                        </DialogDescription>
                    </DialogHeader>
                    {editingBusiness && (
                         <Form {...form}>
                            <form onSubmit={form.handleSubmit(handleSaveChanges)} className="space-y-4 pt-4">
                                <FormField
                                    control={form.control}
                                    name="name"
                                    render={({ field }) => (
                                        <FormItem>
                                            <FormLabel>Nombre del Negocio</FormLabel>
                                            <FormControl><Input {...field} /></FormControl>
                                            <FormMessage />
                                        </FormItem>
                                    )}
                                />
                                <FormField
                                    control={form.control}
                                    name="address"
                                    render={({ field }) => (
                                        <FormItem>
                                            <FormLabel>Dirección</FormLabel>
                                            <FormControl><Input {...field} /></FormControl>
                                            <FormMessage />
                                        </FormItem>
                                    )}
                                />
                                <FormField
                                    control={form.control}
                                    name="contactPhone"
                                    render={({ field }) => (
                                        <FormItem>
                                            <FormLabel>Teléfono de Contacto</FormLabel>
                                            <FormControl><Input {...field} /></FormControl>
                                            <FormMessage />
                                        </FormItem>
                                    )}
                                />
                                <FormField
                                    control={form.control}
                                    name="zone"
                                    render={({ field }) => (
                                        <FormItem>
                                          <FormLabel>Zona</FormLabel>
                                          <Select onValueChange={field.onChange} value={field.value}>
                                            <FormControl>
                                              <SelectTrigger>
                                                <SelectValue placeholder="Selecciona una zona" />
                                              </SelectTrigger>
                                            </FormControl>
                                            <SelectContent>
                                              {ZONES.map((zone) => (
                                                <SelectItem key={zone} value={zone}>
                                                  Zona {zone}
                                                </SelectItem>
                                              ))}
                                            </SelectContent>
                                          </Select>
                                          <FormMessage />
                                        </FormItem>
                                      )}
                                />
                                <DialogFooter className="!mt-6">
                                    <Button type="button" variant="outline" onClick={handleCloseDialog}>Cancelar</Button>
                                    <Button type="submit">Guardar Cambios</Button>
                                </DialogFooter>
                            </form>
                        </Form>
                    )}
                </DialogContent>
            </Dialog>
        </div>
    );
}
