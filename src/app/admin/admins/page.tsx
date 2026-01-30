
"use client";

import { useFirestore, useAuth, setDocumentNonBlocking, useCollection, useMemoFirebase, deleteDocumentNonBlocking, updateDocumentNonBlocking } from '@/firebase';
import { collection, doc } from 'firebase/firestore';
import { createUserWithEmailAndPassword } from 'firebase/auth';
import { Loader2, Trash, UserPlus } from 'lucide-react';
import { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';

import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { useToast } from '@/hooks/use-toast';
import { Button, buttonVariants } from '@/components/ui/button';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';

const createAdminSchema = z.object({
    email: z.string().email("El correo electrónico es obligatorio."),
    password: z.string().min(6, "La contraseña debe tener al menos 6 caracteres."),
    name: z.string().min(1, "El nombre es obligatorio."),
});

export default function AdminsPage() {
    const firestore = useFirestore();
    const auth = useAuth();
    const { toast } = useToast();
    
    const [isCreating, setIsCreating] = useState(false);
    const [adminToDelete, setAdminToDelete] = useState<any | null>(null);
    const [isDeleting, setIsDeleting] = useState(false);

    const adminsQuery = useMemoFirebase(() =>
        firestore ? collection(firestore, 'admins') : null
    , [firestore]);
    const { data: admins, isLoading: isLoadingAdmins, error: adminsError } = useCollection(adminsQuery);
    
    const { user: currentUser } = useAuth();

    useEffect(() => {
        if (adminsError) {
            toast({
                variant: 'destructive',
                title: 'Error al cargar administradores',
                description: adminsError.message,
            });
        }
    }, [adminsError, toast]);

    const createForm = useForm<z.infer<typeof createAdminSchema>>({
        resolver: zodResolver(createAdminSchema),
        defaultValues: { email: '', password: '', name: '' },
    });

    const handleStatusChange = (adminId: string, active: boolean) => {
        if (!firestore || !currentUser) return;

        if (adminId === currentUser.uid) {
            toast({
                variant: 'destructive',
                title: 'Acción no permitida',
                description: 'No puedes desactivar tu propia cuenta de administrador.',
            });
            return;
        }

        const adminDocRef = doc(firestore, 'admins', adminId);
        updateDocumentNonBlocking(adminDocRef, { active });

        toast({
            title: "Estado del Administrador Actualizado",
            description: `La cuenta ha sido ${active ? 'activada' : 'desactivada'}.`,
        });
    };

    const handleDeleteClick = (admin: any) => {
        if (admin.id === currentUser?.uid) {
            toast({
                variant: 'destructive',
                title: 'Acción no permitida',
                description: 'No puedes eliminar tu propia cuenta de administrador.',
            });
            return;
        }
        setAdminToDelete(admin);
    };

    const handleConfirmDelete = () => {
        if (!firestore || !adminToDelete) return;
        setIsDeleting(true);
        const adminDocRef = doc(firestore, 'admins', adminToDelete.id);
        
        // This only deletes the Firestore record, not the Firebase Auth user.
        // A robust solution uses a Cloud Function to delete the auth user.
        deleteDocumentNonBlocking(adminDocRef);

        toast({
            title: "Administrador Eliminado",
            description: `La cuenta de ${adminToDelete.name} ha sido eliminada de la lista de administradores.`,
        });

        setAdminToDelete(null);
        setIsDeleting(false);
    };
    
    const handleCreateAdmin = async (values: z.infer<typeof createAdminSchema>) => {
        if (!auth || !firestore) {
            toast({ variant: "destructive", title: "Error", description: "Servicios de Firebase no disponibles." });
            return;
        }
        setIsCreating(true);
        try {
            // IMPORTANT: Creating a user client-side may sign out the current admin.
            // This is a limitation of the Firebase Web SDK.
            // The proper way is using the Admin SDK in a Cloud Function.
            const userCredential = await createUserWithEmailAndPassword(auth, values.email, values.password);
            const user = userCredential.user;
    
            const adminData = {
              id: user.uid,
              name: values.name,
              email: values.email.toLowerCase(),
              role: 'admin',
              active: true,
            };
    
            const adminDocRef = doc(firestore, 'admins', user.uid);
            setDocumentNonBlocking(adminDocRef, adminData, {});
    
            toast({
                title: "Administrador Creado",
                description: `El administrador "${values.name}" ha sido creado. Es posible que debas volver a iniciar sesión.`,
            });
    
            createForm.reset();

        } catch (error: any) {
            console.error("Error creating admin:", error);
            let errorMessage = "No se pudo crear la cuenta.";
            if (error.code === 'auth/email-already-in-use') {
                errorMessage = "Este correo electrónico ya está en uso.";
            }
            toast({
                variant: "destructive",
                title: "Error al crear administrador",
                description: errorMessage,
            });
        } finally {
            setIsCreating(false);
        }
    };

    return (
        <div className="p-4 h-full flex flex-col space-y-6">
            <div className="space-y-1">
                <h1 className="text-2xl font-bold font-headline tracking-tight">Gestión de Administradores</h1>
                <p className="text-muted-foreground">Crea y gestiona los usuarios con acceso total a la plataforma.</p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <Card className="lg:col-span-2">
                    <CardHeader>
                        <CardTitle>Lista de Administradores</CardTitle>
                    </CardHeader>
                    <CardContent>
                        {isLoadingAdmins ? (
                            <div className="flex justify-center items-center p-8"><Loader2 className="h-6 w-6 animate-spin" /></div>
                        ) : (
                            <Table>
                                <TableHeader>
                                    <TableRow>
                                        <TableHead>Nombre</TableHead>
                                        <TableHead>Email</TableHead>
                                        <TableHead>Estado</TableHead>
                                        <TableHead className="text-right">Acciones</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {admins && admins.map(admin => (
                                        <TableRow key={admin.id}>
                                            <TableCell className="font-medium">{admin.name}</TableCell>
                                            <TableCell>{admin.email}</TableCell>
                                            <TableCell>
                                                <Badge variant={admin.active === false ? 'destructive' : 'secondary'}>
                                                    {admin.active === false ? 'Inactivo' : 'Activo'}
                                                </Badge>
                                            </TableCell>
                                            <TableCell className="text-right">
                                                <div className="flex items-center justify-end gap-2">
                                                    <Switch
                                                        checked={admin.active ?? true}
                                                        onCheckedChange={(checked) => handleStatusChange(admin.id, checked)}
                                                        disabled={admin.id === currentUser?.uid}
                                                        aria-label={`Activar o desactivar cuenta de ${admin.name}`}
                                                    />
                                                    <Button variant="ghost" size="icon" onClick={() => handleDeleteClick(admin)} disabled={admin.id === currentUser?.uid}>
                                                        <Trash className="h-4 w-4 text-destructive" />
                                                        <span className="sr-only">Eliminar</span>
                                                    </Button>
                                                </div>
                                            </TableCell>
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>
                        )}
                    </CardContent>
                </Card>

                <Card>
                    <CardHeader>
                        <CardTitle>Crear Nuevo Administrador</CardTitle>
                        <CardDescription>Añade un nuevo usuario administrador.</CardDescription>
                    </CardHeader>
                    <CardContent>
                        <Form {...createForm}>
                            <form onSubmit={createForm.handleSubmit(handleCreateAdmin)} className="space-y-4">
                                <FormField
                                    control={createForm.control}
                                    name="name"
                                    render={({ field }) => (
                                        <FormItem>
                                            <FormLabel>Nombre Completo</FormLabel>
                                            <FormControl><Input placeholder="Jane Doe" {...field} /></FormControl>
                                            <FormMessage />
                                        </FormItem>
                                    )}
                                />
                                <FormField
                                    control={createForm.control}
                                    name="email"
                                    render={({ field }) => (
                                        <FormItem>
                                            <FormLabel>Correo electrónico</FormLabel>
                                            <FormControl><Input type="email" placeholder="admin@example.com" {...field} /></FormControl>
                                            <FormMessage />
                                        </FormItem>
                                    )}
                                />
                                <FormField
                                    control={createForm.control}
                                    name="password"
                                    render={({ field }) => (
                                        <FormItem>
                                            <FormLabel>Contraseña</FormLabel>
                                            <FormControl><Input type="password" placeholder="••••••••" {...field} /></FormControl>
                                            <FormMessage />
                                        </FormItem>
                                    )}
                                />
                                <Button type="submit" className="w-full" disabled={isCreating}>
                                    {isCreating ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <UserPlus className="mr-2 h-4 w-4" />}
                                    Crear Administrador
                                </Button>
                            </form>
                        </Form>
                    </CardContent>
                </Card>
            </div>
             <AlertDialog open={!!adminToDelete} onOpenChange={(isOpen) => !isOpen && setAdminToDelete(null)}>
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>¿Estás seguro?</AlertDialogTitle>
                        <AlertDialogDescription>
                            Esta acción eliminará al usuario de la lista de administradores, pero no eliminará su cuenta de autenticación.
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel onClick={() => setAdminToDelete(null)} disabled={isDeleting}>Cancelar</AlertDialogCancel>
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
    );
}
