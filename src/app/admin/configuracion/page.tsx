
"use client";

import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { useFirestore, useCollection, useMemoFirebase, addDocumentNonBlocking, updateDocumentNonBlocking, deleteDocumentNonBlocking, useDoc, setDocumentNonBlocking } from '@/firebase';
import { collection, doc } from 'firebase/firestore';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { Loader2, Edit, Trash, Plus, Settings, Palette, Map } from 'lucide-react';
import { Button, buttonVariants } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useToast } from '@/hooks/use-toast';
import { useState, useEffect } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Form,
  FormControl,
  FormDescription as Fd,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';


const zoneSchema = z.object({
  name: z.string().min(1, "El nombre de la zona es obligatorio."),
});


function ZoneManager() {
    const firestore = useFirestore();
    const { toast } = useToast();
    
    const zonesQuery = useMemoFirebase(() =>
        firestore ? collection(firestore, 'zones') : null
    , [firestore]);
    const { data: zones, isLoading, error: zonesError } = useCollection(zonesQuery);

    const [isSubmitting, setIsSubmitting] = useState(false);
    const [editingZone, setEditingZone] = useState<any | null>(null);
    const [zoneToDelete, setZoneToDelete] = useState<any | null>(null);
    const [isDeleting, setIsDeleting] = useState(false);

    const form = useForm<z.infer<typeof zoneSchema>>({
        resolver: zodResolver(zoneSchema),
        defaultValues: { name: '' },
    });
    
    const editForm = useForm<z.infer<typeof zoneSchema>>({
        resolver: zodResolver(zoneSchema),
    });

    useEffect(() => {
        if(zonesError) {
            toast({
                variant: 'destructive',
                title: 'Error al cargar zonas',
                description: 'No se pudieron cargar las zonas. Revisa los permisos de la base de datos.'
            })
        }
    },[zonesError, toast]);

    useEffect(() => {
        if (editingZone) {
            editForm.reset({ name: editingZone.name || '' });
        }
    }, [editingZone, editForm]);


    const handleCreateZone = (values: z.infer<typeof zoneSchema>) => {
        if (!firestore) return;
        setIsSubmitting(true);
        addDocumentNonBlocking(collection(firestore, 'zones'), values)
            .then(() => {
                toast({ title: 'Zona Creada', description: `La zona "${values.name}" ha sido creada.` });
                form.reset();
            })
            .catch((e:any) => toast({ variant: 'destructive', title: 'Error', description: e.message }))
            .finally(() => setIsSubmitting(false));
    };
    
    const handleSaveChanges = (values: z.infer<typeof zoneSchema>) => {
        if (!firestore || !editingZone) return;
        setIsSubmitting(true);
        const zoneDocRef = doc(firestore, 'zones', editingZone.id);
        updateDocumentNonBlocking(zoneDocRef, values);
        toast({ title: 'Zona Actualizada' });
        setEditingZone(null);
        setIsSubmitting(false);
    };

    const handleConfirmDelete = () => {
        if (!firestore || !zoneToDelete) return;
        setIsDeleting(true);
        const zoneDocRef = doc(firestore, 'zones', zoneToDelete.id);
        deleteDocumentNonBlocking(zoneDocRef);
        toast({ title: 'Zona Eliminada' });
        setZoneToDelete(null);
        setIsDeleting(false);
    };

    return (
        <CardContent>
             <div className="space-y-6">
                <div>
                     <Form {...form}>
                        <form onSubmit={form.handleSubmit(handleCreateZone)} className="flex items-end gap-2">
                             <FormField
                                control={form.control}
                                name="name"
                                render={({ field }) => (
                                    <FormItem className="flex-1">
                                        <FormLabel>Nueva Zona</FormLabel>
                                        <FormControl>
                                            <Input placeholder="Ej: Laureles" {...field} />
                                        </FormControl>
                                        <FormMessage />
                                    </FormItem>
                                )}
                            />
                            <Button type="submit" disabled={isSubmitting}>
                                {isSubmitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
                                <span className="hidden sm:inline ml-2">Crear</span>
                            </Button>
                        </form>
                    </Form>
                </div>

                <div className="space-y-2">
                    <h3 className="text-sm font-medium text-muted-foreground">Zonas Existentes</h3>
                    {isLoading && <Loader2 className="h-5 w-5 animate-spin" />}
                    {zones && zones.length > 0 ? (
                        <div className="border rounded-md">
                            {zones.map(zone => (
                                <div key={zone.id} className="flex items-center justify-between p-2 border-b last:border-b-0">
                                    <span className="font-medium">{zone.name}</span>
                                    <div className="flex gap-1">
                                        <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => setEditingZone(zone)}>
                                            <Edit className="h-4 w-4" />
                                        </Button>
                                        <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive hover:text-destructive" onClick={() => setZoneToDelete(zone)}>
                                            <Trash className="h-4 w-4" />
                                        </Button>
                                    </div>
                                </div>
                            ))}
                        </div>
                    ) : !isLoading && <p className="text-sm text-muted-foreground text-center py-4">No hay zonas creadas.</p>}
                </div>

                 <Dialog open={!!editingZone} onOpenChange={(isOpen) => !isOpen && setEditingZone(null)}>
                    <DialogContent>
                        <DialogHeader>
                            <DialogTitle>Editar Zona</DialogTitle>
                        </DialogHeader>
                        {editingZone && (
                             <Form {...editForm}>
                                <form onSubmit={editForm.handleSubmit(handleSaveChanges)} className="space-y-4">
                                     <FormField
                                        control={editForm.control}
                                        name="name"
                                        render={({ field }) => (
                                            <FormItem>
                                                <FormLabel>Nombre de la zona</FormLabel>
                                                <FormControl><Input {...field} /></FormControl>
                                                <FormMessage />
                                            </FormItem>
                                        )}
                                    />
                                    <DialogFooter>
                                        <Button type="button" variant="outline" onClick={() => setEditingZone(null)} disabled={isSubmitting}>Cancelar</Button>
                                        <Button type="submit" disabled={isSubmitting}>
                                            {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                                            Guardar Cambios
                                        </Button>
                                    </DialogFooter>
                                </form>
                            </Form>
                        )}
                    </DialogContent>
                </Dialog>

                <AlertDialog open={!!zoneToDelete} onOpenChange={(isOpen) => !isOpen && setZoneToDelete(null)}>
                    <AlertDialogContent>
                        <AlertDialogHeader>
                            <AlertDialogTitle>¿Estás seguro?</AlertDialogTitle>
                            <AlertDialogDescription>
                                Esta acción eliminará la zona permanentemente.
                            </AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                            <AlertDialogCancel onClick={() => setZoneToDelete(null)} disabled={isDeleting}>Cancelar</AlertDialogCancel>
                            <AlertDialogAction
                                onClick={handleConfirmDelete}
                                disabled={isDeleting}
                                className={buttonVariants({ variant: "destructive" })}
                            >
                                {isDeleting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                                Sí, eliminar
                            </AlertDialogAction>
                        </AlertDialogFooter>
                    </AlertDialogContent>
                </AlertDialog>

            </div>
        </CardContent>
    );
}


const commissionSchema = z.object({
  platformCommission: z.coerce.number().min(0, "La comisión no puede ser negativa."),
  gateFee: z.coerce.number().min(0, "La tarifa no puede ser negativa."),
});

function CommissionManager() {
    const firestore = useFirestore();
    const { toast } = useToast();
    
    const settingsDocRef = useMemoFirebase(() => firestore ? doc(firestore, 'platform_settings', 'main') : null, [firestore]);
    const { data: settings, isLoading, error } = useDoc(settingsDocRef);

    const [isSubmitting, setIsSubmitting] = useState(false);

    const form = useForm<z.infer<typeof commissionSchema>>({
        resolver: zodResolver(commissionSchema),
        defaultValues: {
            platformCommission: 2000,
            gateFee: 900
        },
    });

    useEffect(() => {
        if (settings) {
            form.reset({
                platformCommission: settings.defaultPlatformCommission,
                gateFee: settings.defaultGateFee,
            });
        }
    }, [settings, form]);

    useEffect(() => {
        if(error) {
            toast({
                variant: 'destructive',
                title: 'Error al cargar configuración',
                description: 'No se pudo cargar la configuración de comisiones.'
            })
        }
    },[error, toast]);

    const handleSaveChanges = (values: z.infer<typeof commissionSchema>) => {
        if (!firestore) return;
        setIsSubmitting(true);
        const dataToUpdate = {
            defaultPlatformCommission: values.platformCommission,
            defaultGateFee: values.gateFee
        };
        setDocumentNonBlocking(settingsDocRef!, dataToUpdate, { merge: true });
        toast({ title: 'Configuración Guardada', description: 'Las comisiones han sido actualizadas.' });
        setIsSubmitting(false);
    };

    return (
        <CardContent>
            {isLoading ? (
                <div className="flex justify-center items-center h-24">
                    <Loader2 className="h-6 w-6 animate-spin" />
                </div>
            ) : (
                <Form {...form}>
                    <form onSubmit={form.handleSubmit(handleSaveChanges)} className="space-y-4">
                        <FormField
                            control={form.control}
                            name="platformCommission"
                            render={({ field }) => (
                                <FormItem>
                                    <FormLabel>Comisión de Plataforma por Servicio (COP)</FormLabel>
                                    <FormControl>
                                        <Input type="number" placeholder="Ej: 2000" {...field} />
                                    </FormControl>
                                    <Fd>Lo que la plataforma cobra al conductor por un servicio.</Fd>
                                    <FormMessage />
                                </FormItem>
                            )}
                        />
                        <FormField
                            control={form.control}
                            name="gateFee"
                            render={({ field }) => (
                                <FormItem>
                                    <FormLabel>Tarifa para Porterías por Servicio (COP)</FormLabel>
                                    <FormControl>
                                        <Input type="number" placeholder="Ej: 900" {...field} />
                                    </FormControl>
                                    <Fd>Lo que la plataforma paga a la portería por un servicio.</Fd>
                                    <FormMessage />
                                </FormItem>
                            )}
                        />
                        <Button type="submit" disabled={isSubmitting}>
                            {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                            Guardar Cambios
                        </Button>
                    </form>
                </Form>
            )}
        </CardContent>
    );
}

export default function ConfiguracionPage() {

    return (
        <div className="p-4 h-full flex flex-col space-y-6">
            <div className="space-y-1">
                <h1 className="text-2xl font-bold font-headline tracking-tight">Configuración</h1>
                <p className="text-muted-foreground">Gestiona los ajustes globales de la plataforma.</p>
            </div>

            <Accordion type="single" collapsible className="w-full">
                <Card>
                    <AccordionItem value="item-1">
                        <AccordionTrigger>
                             <div className="flex items-center gap-3 p-4">
                                <Settings className="h-6 w-6" />
                                <div className="text-left">
                                    <p className="font-semibold">Comisiones y Tarifas</p>
                                    <p className="text-sm text-muted-foreground">Ajusta los valores de comisión y tarifa.</p>
                                </div>
                            </div>
                        </AccordionTrigger>
                        <AccordionContent>
                           <CommissionManager />
                        </AccordionContent>
                    </AccordionItem>
                     <AccordionItem value="item-2">
                        <AccordionTrigger>
                           <div className="flex items-center gap-3 p-4">
                                <Palette className="h-6 w-6" />
                                <div className="text-left">
                                    <p className="font-semibold">Logo de la Aplicación</p>
                                    <p className="text-sm text-muted-foreground">Visualiza el logo actual de la app.</p>
                                </div>
                            </div>
                        </AccordionTrigger>
                        <AccordionContent>
                             <CardContent className="flex flex-col items-center pt-2">
                                <div className="relative flex h-32 w-32 items-center justify-center rounded-full border-4 border-foreground bg-muted">
                                    <span className="font-logo text-3xl font-bold leading-none text-center">Nacho<br/>taxi</span>
                                </div>
                                <p className="text-sm text-muted-foreground mt-4">Para cambiar el logo, pídemelo en el chat.</p>
                            </CardContent>
                        </AccordionContent>
                    </AccordionItem>
                     <AccordionItem value="item-3">
                        <AccordionTrigger>
                           <div className="flex items-center gap-3 p-4">
                                <Map className="h-6 w-6" />
                                <div className="text-left">
                                    <p className="font-semibold">Gestión de Zonas</p>
                                    <p className="text-sm text-muted-foreground">Crea, edita o elimina las zonas de operación.</p>
                                </div>
                            </div>
                        </AccordionTrigger>
                        <AccordionContent>
                           <ZoneManager />
                        </AccordionContent>
                    </AccordionItem>
                </Card>
            </Accordion>
        </div>
    );
}
