
"use client";

import { useState, useEffect, useMemo } from 'react';
import { useFirestore, useCollection, useMemoFirebase, addDocumentNonBlocking, updateDocumentNonBlocking, deleteDocumentNonBlocking } from '@/firebase';
import { collection, doc } from 'firebase/firestore';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { Loader2, Edit, Trash, PlusCircle } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button, buttonVariants } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from '@/components/ui/input';
import { useToast } from '@/hooks/use-toast';
import { ScrollArea } from '@/components/ui/scroll-area';


const zoneSchema = z.object({
  name: z.string().min(1, "El nombre de la zona es obligatorio."),
});

export default function ZonasPage() {
    const firestore = useFirestore();
    const { toast } = useToast();
    
    const [isDialogOpen, setIsDialogOpen] = useState(false);
    const [editingZone, setEditingZone] = useState<any | null>(null);
    const [zoneToDelete, setZoneToDelete] = useState<any | null>(null);
    const [isSaving, setIsSaving] = useState(false);
    
    const zonesQuery = useMemoFirebase(() => firestore ? collection(firestore, 'zones') : null, [firestore]);
    const { data: zones, isLoading, error } = useCollection(zonesQuery);
    
    const form = useForm<z.infer<typeof zoneSchema>>({
        resolver: zodResolver(zoneSchema),
        defaultValues: { name: '' },
    });

    useEffect(() => {
        if (error) {
            toast({
                variant: "destructive",
                title: "Error al cargar zonas",
                description: "No se pudieron cargar los datos. Por favor, revisa las reglas de seguridad de Firestore.",
            });
            console.error("Error fetching zones:", error);
        }
    }, [error, toast]);

    useEffect(() => {
        if (isDialogOpen && editingZone) {
            form.setValue('name', editingZone.name);
        } else {
            form.reset({ name: '' });
        }
    }, [isDialogOpen, editingZone, form]);

    const handleOpenDialog = (zone: any | null = null) => {
        setEditingZone(zone);
        setIsDialogOpen(true);
    };

    const handleCloseDialog = () => {
        setIsDialogOpen(false);
        // A short delay to allow the dialog to close before resetting state
        setTimeout(() => {
            setEditingZone(null);
            form.reset({ name: '' });
        }, 150);
    };

    const onSubmit = (values: z.infer<typeof zoneSchema>) => {
        if (!firestore) return;
        setIsSaving(true);
        
        if (editingZone) {
            // Update existing zone
            const zoneDocRef = doc(firestore, 'zones', editingZone.id);
            updateDocumentNonBlocking(zoneDocRef, values);
            toast({ title: "Zona Actualizada", description: `La zona "${values.name}" ha sido guardada.` });
        } else {
            // Create new zone
            addDocumentNonBlocking(collection(firestore, 'zones'), values);
            toast({ title: "Zona Creada", description: `La zona "${values.name}" ha sido creada.` });
        }

        setIsSaving(false);
        handleCloseDialog();
    };

    const handleDelete = () => {
        if (!firestore || !zoneToDelete) return;
        
        const zoneDocRef = doc(firestore, 'zones', zoneToDelete.id);
        deleteDocumentNonBlocking(zoneDocRef);

        toast({
            title: "Zona Eliminada",
            description: `La zona "${zoneToDelete.name}" ha sido eliminada.`,
        });

        setZoneToDelete(null);
    };

    return (
        <div className="p-4 h-full flex flex-col space-y-6">
            <div className="flex justify-between items-start">
                <div className="space-y-1">
                    <h1 className="text-2xl font-bold font-headline tracking-tight">Gestión de Zonas</h1>
                    <p className="text-muted-foreground">Administra las zonas donde operan los conductores y porterías.</p>
                </div>
                <Button onClick={() => handleOpenDialog()}>
                    <PlusCircle className="mr-2 h-4 w-4" />
                    Crear Zona
                </Button>
            </div>

            <Card>
                <CardHeader>
                    <CardTitle>Zonas Actuales</CardTitle>
                    <CardDescription>
                        Esta es la lista de zonas disponibles en la aplicación. Puedes agregar, editar y eliminar zonas.
                    </CardDescription>
                </CardHeader>
                <CardContent>
                    <ScrollArea className="h-[400px]">
                        {isLoading ? (
                            <div className="flex justify-center items-center h-full">
                                <Loader2 className="h-6 w-6 animate-spin" />
                            </div>
                        ) : (
                            <Table>
                                <TableHeader>
                                    <TableRow>
                                        <TableHead>Nombre de la Zona</TableHead>
                                        <TableHead className="text-right">Acciones</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {zones && zones.length > 0 ? zones.map((zone) => (
                                        <TableRow key={zone.id}>
                                            <TableCell className="font-medium">{zone.name}</TableCell>
                                            <TableCell className="text-right space-x-2">
                                                <Button variant="outline" size="icon" onClick={() => handleOpenDialog(zone)}>
                                                    <Edit className="h-4 w-4" />
                                                </Button>
                                                <Button variant="destructive" size="icon" onClick={() => setZoneToDelete(zone)}>
                                                    <Trash className="h-4 w-4" />
                                                </Button>
                                            </TableCell>
                                        </TableRow>
                                    )) : (
                                        <TableRow>
                                            <TableCell colSpan={2} className="h-24 text-center">
                                                No hay zonas creadas.
                                            </TableCell>
                                        </TableRow>
                                    )}
                                </TableBody>
                            </Table>
                        )}
                    </ScrollArea>
                </CardContent>
            </Card>

            <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>{editingZone ? 'Editar Zona' : 'Crear Nueva Zona'}</DialogTitle>
                    </DialogHeader>
                    <Form {...form}>
                        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4 pt-4">
                            <FormField
                                control={form.control}
                                name="name"
                                render={({ field }) => (
                                    <FormItem>
                                        <FormLabel>Nombre de la Zona</FormLabel>
                                        <FormControl>
                                            <Input placeholder="Ej: Laureles" {...field} />
                                        </FormControl>
                                        <FormMessage />
                                    </FormItem>
                                )}
                            />
                            <DialogFooter>
                                <Button type="button" variant="outline" onClick={handleCloseDialog} disabled={isSaving}>Cancelar</Button>
                                <Button type="submit" disabled={isSaving}>
                                    {isSaving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                                    Guardar
                                </Button>
                            </DialogFooter>
                        </form>
                    </Form>
                </DialogContent>
            </Dialog>

            <AlertDialog open={!!zoneToDelete} onOpenChange={(isOpen) => !isOpen && setZoneToDelete(null)}>
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>¿Estás seguro de que quieres eliminar esta zona?</AlertDialogTitle>
                        <AlertDialogDescription>
                            Esta acción no se puede deshacer. Esto eliminará permanentemente la zona.
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel>Cancelar</AlertDialogCancel>
                        <AlertDialogAction onClick={handleDelete} className={buttonVariants({ variant: "destructive" })}>
                            Eliminar
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>

        </div>
    );
}
