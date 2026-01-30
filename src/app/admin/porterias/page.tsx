
"use client";

import { useFirestore, useAuth, updateDocumentNonBlocking, setDocumentNonBlocking, useCollection, useMemoFirebase, deleteDocumentNonBlocking } from '@/firebase';
import { collection, doc } from 'firebase/firestore';
import { createUserWithEmailAndPassword, sendPasswordResetEmail } from 'firebase/auth';
import { Loader2, Edit, Trash, KeyRound } from 'lucide-react';
import { useState, useEffect, useMemo } from 'react';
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
import { Button, buttonVariants } from '@/components/ui/button';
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
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Separator } from '@/components/ui/separator';
import { DataTablePagination } from '@/components/ui/data-table-pagination';


const editBusinessSchema = z.object({
  name: z.string().min(1, "El nombre es obligatorio."),
  address: z.string().min(1, "La dirección es obligatoria."),
  contactName: z.string().min(1, "El nombre de contacto es obligatorio."),
  contactPhone: z.string().min(1, "El teléfono es obligatorio."),
  zone: z.string().min(1, "La zona es obligatoria."),
  gateFee: z.number().nonnegative("La tarifa no puede ser negativa.").optional(),
});

const createBusinessSchema = z.object({
    email: z.string().email("El correo electrónico es obligatorio."),
    password: z.string().min(6, "La contraseña debe tener al menos 6 caracteres."),
    name: z.string().min(1, "El nombre es obligatorio."),
    address: z.string().min(1, "La dirección es obligatoria."),
    contactPhone: z.string().min(1, "El teléfono es obligatorio."),
    zone: z.string({ required_error: "La zona es obligatoria." }),
    contactName: z.string().min(1, "El nombre de contacto es obligatorio."),
    gateFee: z.number().nonnegative("La tarifa no puede ser negativa.").optional(),
});


function BusinessesTable({ businesses, isLoading, onStatusChange, onEdit, onDelete }: { businesses: any[], isLoading: boolean, onStatusChange: (id: string, active: boolean) => void, onEdit: (business: any) => void, onDelete: (business: any) => void }) {
    if (isLoading) return <div className="flex justify-center items-center p-8 h-64"><Loader2 className="h-6 w-6 animate-spin" /></div>;
    if (!businesses || businesses.length === 0) return <p className="text-center text-muted-foreground p-8">No hay porterías registradas.</p>;
    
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
                                <Button variant="ghost" size="icon" onClick={() => onDelete(biz)}>
                                    <Trash className="h-4 w-4 text-destructive" />
                                    <span className="sr-only">Eliminar</span>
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
    const auth = useAuth();
    const { toast } = useToast();
    
    const [activeTab, setActiveTab] = useState("list");
    const [isCreating, setIsCreating] = useState(false);
    const [editingBusiness, setEditingBusiness] = useState<any | null>(null);
    const [isSaving, setIsSaving] = useState(false);
    const [businesses, setBusinesses] = useState<any[]>([]);
    const [businessToDelete, setBusinessToDelete] = useState<any | null>(null);
    const [isDeleting, setIsDeleting] = useState(false);
    const [searchTerm, setSearchTerm] = useState('');

    // Pagination state
    const [pageIndex, setPageIndex] = useState(0);
    const [pageSize, setPageSize] = useState(5);

    const businessesQuery = useMemoFirebase(() =>
        firestore ? collection(firestore, 'businesses') : null
    , [firestore]);
    const { data: businessesFromHook, isLoading: isLoadingBusinesses, error: businessesError } = useCollection(businessesQuery);
    
    const { data: zones, isLoading: isLoadingZones } = useCollection(useMemoFirebase(() => firestore ? collection(firestore, 'zones') : null, [firestore]));


    useEffect(() => {
        if (businessesFromHook) {
            setBusinesses(businessesFromHook);
        }
    }, [businessesFromHook]);

    useEffect(() => {
        if (businessesError) {
            console.error("Error fetching businesses:", businessesError);
            toast({
                variant: "destructive",
                title: "Error al cargar porterías",
                description: businessesError.message || "No se pudieron cargar los datos de las porterías. Revisa los permisos.",
            });
        }
    }, [businessesError, toast]);

    const filteredBusinesses = useMemo(() => {
        if (!searchTerm.trim()) {
            return businesses;
        }
        return businesses.filter(biz =>
            biz.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
            biz.contactPhone?.toLowerCase().includes(searchTerm.toLowerCase())
        );
    }, [businesses, searchTerm]);

    useEffect(() => {
        setPageIndex(0);
    }, [searchTerm]);

    const paginatedBusinesses = useMemo(() => {
        if (pageSize === -1) return filteredBusinesses;
        const start = pageIndex * pageSize;
        const end = start + pageSize;
        return filteredBusinesses.slice(start, end);
    }, [filteredBusinesses, pageIndex, pageSize]);

    const pageCount = useMemo(() => {
        if (pageSize === -1) return 1;
        if (filteredBusinesses.length === 0) return 0;
        return Math.ceil(filteredBusinesses.length / pageSize);
    }, [filteredBusinesses.length, pageSize]);

    const canPreviousPage = pageIndex > 0;
    const canNextPage = pageIndex < pageCount - 1;

    const nextPage = () => {
        if (canNextPage) setPageIndex(pageIndex + 1);
    };

    const previousPage = () => {
        if (canPreviousPage) setPageIndex(pageIndex - 1);
    };

    const form = useForm<z.infer<typeof editBusinessSchema>>({
        resolver: zodResolver(editBusinessSchema),
    });

    const createForm = useForm<z.infer<typeof createBusinessSchema>>({
        resolver: zodResolver(createBusinessSchema),
        defaultValues: {
            email: '',
            password: '',
            name: '',
            address: '',
            contactPhone: '',
            zone: undefined,
            contactName: '',
            gateFee: undefined,
        },
    });

    useEffect(() => {
        if (editingBusiness) {
            form.reset({
                name: editingBusiness.name || '',
                address: editingBusiness.address || '',
                contactName: editingBusiness.contactName || '',
                contactPhone: editingBusiness.contactPhone || '',
                zone: editingBusiness.zone || '',
                gateFee: editingBusiness.gateFee,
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
            description: `La portería ha sido ${active ? 'activada' : 'desactivada'}.`,
        });
    };

    const handleEdit = (business: any) => {
        setEditingBusiness(business);
    };

    const handleDeleteClick = (business: any) => {
        setBusinessToDelete(business);
    };

    const handleConfirmDelete = () => {
        if (!firestore || !businessToDelete) return;

        setIsDeleting(true);

        const businessDocRef = doc(firestore, 'businesses', businessToDelete.id);
        
        deleteDocumentNonBlocking(businessDocRef);

        setBusinesses(currentBusinesses =>
            currentBusinesses.filter(b => b.id !== businessToDelete.id)
        );

        toast({
            title: "Portería Eliminada",
            description: `La cuenta de ${businessToDelete.name} ha sido eliminada.`,
        });

        setBusinessToDelete(null);
        setIsDeleting(false);
    };

    const handleCloseDialog = () => {
        setEditingBusiness(null);
    };

    const handleSaveChanges = (values: z.infer<typeof editBusinessSchema>) => {
        if (!firestore || !editingBusiness) return;

        setIsSaving(true);
        const businessDocRef = doc(firestore, 'businesses', editingBusiness.id);

        updateDocumentNonBlocking(businessDocRef, values);

        // Optimistic update
        setBusinesses(currentBusinesses =>
            currentBusinesses.map(b => (b.id === editingBusiness.id ? { ...b, ...values } : b))
        );
        toast({
            title: "Portería Actualizada",
            description: "Los detalles de la portería han sido guardados.",
        });
        handleCloseDialog();
        setIsSaving(false);
    };

    const handleCreateBusiness = async (values: z.infer<typeof createBusinessSchema>) => {
        if (!auth || !firestore) {
            toast({
                variant: "destructive",
                title: "Error",
                description: "Servicios de autenticación no disponibles.",
            });
            return;
        }
        setIsCreating(true);
        try {
            // Create user in Firebase Auth
            const userCredential = await createUserWithEmailAndPassword(auth, values.email, values.password);
            const user = userCredential.user;
    
            // Prepare data for Firestore, excluding gateFee if it's undefined
            const businessData: any = {
                id: user.uid,
                name: values.name,
                address: values.address,
                contactPhone: values.contactPhone,
                email: values.email,
                contactName: values.contactName, 
                zone: values.zone,
                active: true, // New businesses created by admin are active by default
            };

            if (values.gateFee !== undefined) {
                businessData.gateFee = values.gateFee;
            }
    
            // Create document in Firestore
            const businessDocRef = doc(firestore, 'businesses', user.uid);
            setDocumentNonBlocking(businessDocRef, businessData, {});
            
            // Optimistically update UI
            setBusinesses(currentBusinesses => [
                ...currentBusinesses,
                { ...businessData, id: user.uid }
            ]);
    
            toast({
                title: "Portería Creada",
                description: `La portería "${values.name}" ha sido creada y activada.`,
            });
    
            createForm.reset();
            setActiveTab('list'); // Switch back to the list view
    
        } catch (error: any) {
            console.error("Error creating business:", error);
            let errorMessage = "No se pudo crear la cuenta. Por favor, inténtelo de nuevo.";
            if (error.code === 'auth/email-already-in-use') {
                errorMessage = "El correo electrónico ya está registrado.";
            }
            toast({
                variant: "destructive",
                title: "Error al crear la portería",
                description: errorMessage,
            });
        } finally {
            setIsCreating(false);
        }
    };
    
    const handlePasswordReset = () => {
        if (!auth || !editingBusiness?.email) {
            toast({
                variant: "destructive",
                title: "Error",
                description: "No se pudo obtener el correo electrónico de la portería para enviar el correo.",
            });
            return;
        }
    
        sendPasswordResetEmail(auth, editingBusiness.email)
            .then(() => {
                toast({
                    title: "Correo Enviado",
                    description: `Se ha enviado un enlace para restablecer la contraseña a ${editingBusiness.email}.`,
                });
            })
            .catch((error) => {
                console.error("Password reset error:", error);
                toast({
                    variant: "destructive",
                    title: "Error al enviar correo",
                    description: error.message || "No se pudo enviar el correo de restablecimiento. Inténtalo de nuevo.",
                });
            });
    };

    return (
        <div className="p-4 h-full flex flex-col">
             <div className="space-y-1 mb-4">
                <h1 className="text-2xl font-bold font-headline tracking-tight">Gestión de Porterías</h1>
                <p className="text-muted-foreground">Administra las porterías de la plataforma.</p>
            </div>
            <Tabs value={activeTab} onValueChange={setActiveTab} className="flex-1 flex flex-col">
                <TabsList className="grid w-full grid-cols-2">
                    <TabsTrigger value="list">PORTERIAS</TabsTrigger>
                    <TabsTrigger value="create">CREAR NUEVO</TabsTrigger>
                </TabsList>
                <TabsContent value="list" className="flex-1 mt-4 overflow-hidden">
                    <Card className="h-full flex flex-col">
                        <CardHeader>
                            <CardTitle>Lista de Porterías</CardTitle>
                            <CardDescription>Activa, desactiva o edita las porterías para que puedan solicitar servicios.</CardDescription>
                        </CardHeader>
                        <CardContent className="flex-1 flex flex-col overflow-hidden">
                             <div className="px-1 pb-4">
                                <Input
                                    placeholder="Buscar por nombre o teléfono..."
                                    value={searchTerm}
                                    onChange={(e) => setSearchTerm(e.target.value)}
                                />
                             </div>
                             <ScrollArea className="flex-1">
                                <BusinessesTable 
                                    businesses={paginatedBusinesses} 
                                    isLoading={isLoadingBusinesses} 
                                    onStatusChange={handleStatusChange} 
                                    onEdit={handleEdit}
                                    onDelete={handleDeleteClick}
                                />
                            </ScrollArea>
                            <DataTablePagination
                                pageIndex={pageIndex}
                                pageCount={pageCount}
                                pageSize={pageSize}
                                setPageSize={setPageSize}
                                setPageIndex={setPageIndex}
                                previousPage={previousPage}
                                nextPage={nextPage}
                                canPreviousPage={canPreviousPage}
                                canNextPage={canNextPage}
                                totalRows={filteredBusinesses.length}
                            />
                        </CardContent>
                    </Card>
                </TabsContent>
                <TabsContent value="create" className="flex-1 mt-4 overflow-auto">
                    <Card>
                        <CardHeader>
                            <CardTitle>Crear Nueva Portería</CardTitle>
                            <CardDescription>Rellena los datos para registrar una nueva portería en la plataforma.</CardDescription>
                        </CardHeader>
                        <CardContent>
                            <Form {...createForm}>
                                <form onSubmit={createForm.handleSubmit(handleCreateBusiness)} className="space-y-4">
                                    <FormField
                                        control={createForm.control}
                                        name="email"
                                        render={({ field }) => (
                                            <FormItem>
                                                <FormLabel>Correo electrónico</FormLabel>
                                                <FormControl><Input placeholder="porteria@example.com" {...field} /></FormControl>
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
                                    <FormField
                                        control={createForm.control}
                                        name="name"
                                        render={({ field }) => (
                                            <FormItem>
                                                <FormLabel>Nombre de la Portería</FormLabel>
                                                <FormControl><Input placeholder="Edificio El Roble" {...field} /></FormControl>
                                                <FormMessage />
                                            </FormItem>
                                        )}
                                    />
                                     <FormField
                                        control={createForm.control}
                                        name="contactName"
                                        render={({ field }) => (
                                            <FormItem>
                                                <FormLabel>Nombre de Contacto</FormLabel>
                                                <FormControl><Input placeholder="Juan Pérez" {...field} /></FormControl>
                                                <FormMessage />
                                            </FormItem>
                                        )}
                                    />
                                    <FormField
                                        control={createForm.control}
                                        name="address"
                                        render={({ field }) => (
                                            <FormItem>
                                                <FormLabel>Dirección</FormLabel>
                                                <FormControl><Input placeholder="Calle 10 # 43A-20" {...field} /></FormControl>
                                                <FormMessage />
                                            </FormItem>
                                        )}
                                    />
                                    <FormField
                                        control={createForm.control}
                                        name="contactPhone"
                                        render={({ field }) => (
                                            <FormItem>
                                                <FormLabel>Teléfono de Contacto</FormLabel>
                                                <FormControl><Input placeholder="3001234567" {...field} /></FormControl>
                                                <FormMessage />
                                            </FormItem>
                                        )}
                                    />
                                    <FormField
                                        control={createForm.control}
                                        name="zone"
                                        render={({ field }) => (
                                            <FormItem>
                                                <FormLabel>Zona</FormLabel>
                                                <Select onValueChange={field.onChange} value={field.value} disabled={isLoadingZones}>
                                                    <FormControl>
                                                        <SelectTrigger>
                                                            <SelectValue placeholder="Selecciona una zona" />
                                                        </SelectTrigger>
                                                    </FormControl>
                                                    <SelectContent>
                                                        {zones?.map(zone => (
                                                            <SelectItem key={zone.id} value={zone.name}>{zone.name}</SelectItem>
                                                        ))}
                                                    </SelectContent>
                                                </Select>
                                                <FormMessage />
                                            </FormItem>
                                        )}
                                    />
                                    <FormField
                                        control={createForm.control}
                                        name="gateFee"
                                        render={({ field }) => (
                                            <FormItem>
                                                <FormLabel>Tarifa Personalizada por Servicio (COP)</FormLabel>
                                                <FormControl>
                                                    <Input
                                                        type="number"
                                                        placeholder="Usar tarifa por defecto"
                                                        {...field}
                                                        value={field.value ?? ""}
                                                        onChange={e => field.onChange(e.target.value === "" ? undefined : +e.target.value)}
                                                    />
                                                </FormControl>
                                                <FormDescription>
                                                    Opcional. Si se deja en blanco, se usará la tarifa global.
                                                </FormDescription>
                                                <FormMessage />
                                            </FormItem>
                                        )}
                                    />
                                    <Button type="submit" className="w-full" disabled={isCreating}>
                                        {isCreating && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                                        Crear Portería
                                    </Button>
                                </form>
                            </Form>
                        </CardContent>
                    </Card>
                </TabsContent>
            </Tabs>
            <Dialog open={!!editingBusiness} onOpenChange={(isOpen) => !isOpen && handleCloseDialog()}>
                <DialogContent className="overflow-y-auto max-h-[90svh]">
                    <DialogHeader>
                        <DialogTitle>Editar Portería</DialogTitle>
                        <DialogDescription>
                            Actualiza los detalles de la portería o envía un correo de restablecimiento.
                        </DialogDescription>
                    </DialogHeader>
                    {editingBusiness && (
                         <Form {...form}>
                            <form onSubmit={form.handleSubmit(handleSaveChanges)}>
                                <div className="space-y-4 pt-4">
                                    <FormField
                                        control={form.control}
                                        name="name"
                                        render={({ field }) => (
                                            <FormItem>
                                                <FormLabel>Nombre de la Portería</FormLabel>
                                                <FormControl><Input {...field} /></FormControl>
                                                <FormMessage />
                                            </FormItem>
                                        )}
                                    />
                                    <FormField
                                        control={form.control}
                                        name="contactName"
                                        render={({ field }) => (
                                            <FormItem>
                                                <FormLabel>Nombre de Contacto</FormLabel>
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
                                                <Select onValueChange={field.onChange} value={field.value} disabled={isLoadingZones}>
                                                    <FormControl>
                                                        <SelectTrigger>
                                                            <SelectValue placeholder="Selecciona una zona" />
                                                        </SelectTrigger>
                                                    </FormControl>
                                                    <SelectContent>
                                                        {zones?.map(zone => (
                                                            <SelectItem key={zone.id} value={zone.name}>{zone.name}</SelectItem>
                                                        ))}
                                                    </SelectContent>
                                                </Select>
                                                <FormMessage />
                                            </FormItem>
                                        )}
                                    />
                                     <FormField
                                        control={form.control}
                                        name="gateFee"
                                        render={({ field }) => (
                                            <FormItem>
                                                <FormLabel>Tarifa Personalizada por Servicio (COP)</FormLabel>
                                                <FormControl>
                                                    <Input
                                                        type="number"
                                                        placeholder="Usar tarifa por defecto"
                                                        {...field}
                                                        value={field.value ?? ""}
                                                        onChange={e => field.onChange(e.target.value === "" ? undefined : +e.target.value)}
                                                    />
                                                </FormControl>
                                                <FormDescription>
                                                    Establece una tarifa específica para esta portería. Si se deja en blanco, se usará la tarifa global.
                                                </FormDescription>
                                                <FormMessage />
                                            </FormItem>
                                        )}
                                    />
                                </div>

                                <Separator className="my-6" />

                                <div className="space-y-2">
                                  <FormLabel>Gestión de Contraseña</FormLabel>
                                   <Button type="button" variant="outline" className="w-full" onClick={handlePasswordReset}>
                                      <KeyRound className="mr-2 h-4 w-4" />
                                      Enviar correo de restablecimiento
                                  </Button>
                                  <FormDescription>
                                      Se enviará un enlace al correo de la portería para que puedan cambiar su contraseña. Por seguridad, no se puede cambiar directamente.
                                  </FormDescription>
                                </div>


                                <DialogFooter className="mt-6 border-t pt-4">
                                    <Button type="button" variant="outline" onClick={handleCloseDialog} disabled={isSaving}>Cancelar</Button>
                                    <Button type="submit" disabled={isSaving}>
                                        {isSaving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                                        Guardar Cambios
                                    </Button>
                                </DialogFooter>
                            </form>
                        </Form>
                    )}
                </DialogContent>
            </Dialog>

            <AlertDialog open={!!businessToDelete} onOpenChange={(isOpen) => !isOpen && setBusinessToDelete(null)}>
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>¿Estás absolutamente seguro?</AlertDialogTitle>
                        <AlertDialogDescription>
                            Esta acción es irreversible y eliminará permanentemente la cuenta de la portería. No podrás recuperar sus datos.
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel onClick={() => setBusinessToDelete(null)} disabled={isDeleting}>Cancelar</AlertDialogCancel>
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
