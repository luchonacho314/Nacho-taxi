
"use client";

import { useFirestore, useAuth, setDocumentNonBlocking, useCollection, useMemoFirebase, deleteDocumentNonBlocking, updateDocumentNonBlocking } from '@/firebase';
import { collection, doc } from 'firebase/firestore';
import { createUserWithEmailAndPassword } from 'firebase/auth';
import { Loader2, Edit, Trash } from 'lucide-react';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ScrollArea } from '@/components/ui/scroll-area';
import { Switch } from '@/components/ui/switch';
import { useToast } from '@/hooks/use-toast';
import { useState, useEffect, useMemo } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { format } from 'date-fns';
import { es } from 'date-fns/locale';

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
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
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { DatePicker } from '@/components/ui/date-picker';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Calendar } from '@/components/ui/calendar';
import { CalendarIcon } from 'lucide-react';
import { cn } from '@/lib/utils';
import { DataTablePagination } from '@/components/ui/data-table-pagination';

function DriversTable({ drivers, isLoading, onStatusChange, onEdit, onDelete }: { drivers: any[], isLoading: boolean, onStatusChange: (id: string, active: boolean) => void, onEdit: (driver: any) => void, onDelete: (driver: any) => void }) {
    if (isLoading) return <div className="flex justify-center items-center p-8 h-64"><Loader2 className="h-6 w-6 animate-spin" /></div>;
    if (!drivers || drivers.length === 0) return <p className="text-center text-muted-foreground p-8">No se encontraron conductores.</p>;

    return (
        <Table>
            <TableHeader>
                <TableRow>
                    <TableHead>Nombre</TableHead>
                    <TableHead>Placa</TableHead>
                    <TableHead>Estado</TableHead>
                    <TableHead className="text-right">Acciones</TableHead>
                </TableRow>
            </TableHeader>
            <TableBody>
                {drivers.map(driver => (
                    <TableRow key={driver.id}>
                        <TableCell className="font-medium">{driver.name}</TableCell>
                        <TableCell>{driver.licensePlate}</TableCell>
                         <TableCell>
                            <Badge variant={driver.active === false ? 'destructive' : 'secondary'}>
                                {driver.active === false ? 'Inactivo' : 'Activo'}
                            </Badge>
                        </TableCell>
                        <TableCell className="text-right">
                           <div className="flex items-center justify-end gap-2">
                               <Switch
                                   checked={driver.active ?? false}
                                   onCheckedChange={(checked) => onStatusChange(driver.id, checked)}
                                   aria-label={`Activar o desactivar cuenta de ${driver.name}`}
                               />
                                <Button variant="ghost" size="icon" onClick={() => onEdit(driver)}>
                                    <Edit className="h-4 w-4" />
                                    <span className="sr-only">Editar</span>
                                </Button>
                                <Button variant="ghost" size="icon" onClick={() => onDelete(driver)}>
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

const createDriverSchema = z.object({
    email: z.string().email("El correo electrónico es obligatorio."),
    password: z.string().min(6, "La contraseña debe tener al menos 6 caracteres."),
    name: z.string().min(1, "El nombre es obligatorio."),
    licensePlate: z.string().min(1, "La placa es obligatoria."),
    nationalId: z.string().min(1, "La cédula es obligatoria."),
    mobileNumber: z.string().min(1, "El número de móvil es obligatorio."),
    zone: z.string({ required_error: "La zona es obligatoria." }),
    licenseExpirationDate: z.date().optional(),
    soatExpirationDate: z.date().optional(),
});

const editDriverSchema = z.object({
    name: z.string().min(1, "El nombre es obligatorio."),
    licensePlate: z.string().min(1, "La placa es obligatoria."),
    nationalId: z.string().min(1, "La cédula es obligatoria."),
    mobileNumber: z.string().min(1, "El número de móvil es obligatorio."),
    zone: z.string().min(1, "La zona es obligatoria."),
    licenseExpirationDate: z.date().optional(),
    soatExpirationDate: z.date().optional(),
});


export default function ConductoresPage() {
    const firestore = useFirestore();
    const auth = useAuth();
    const { toast } = useToast();
    
    const [drivers, setDrivers] = useState<any[]>([]);
    const [activeTab, setActiveTab] = useState("list");
    const [isCreating, setIsCreating] = useState(false);
    const [searchTerm, setSearchTerm] = useState('');
    const [editingDriver, setEditingDriver] = useState<any | null>(null);
    const [isSaving, setIsSaving] = useState(false);
    const [driverToDelete, setDriverToDelete] = useState<any | null>(null);
    const [isDeleting, setIsDeleting] = useState(false);

    // Pagination state
    const [pageIndex, setPageIndex] = useState(0);
    const [pageSize, setPageSize] = useState(5);

    const driversQuery = useMemoFirebase(() =>
        firestore ? collection(firestore, 'taxi_drivers') : null
    , [firestore]);
    const { data: driversFromHook, isLoading: isLoadingDrivers, error: driversError } = useCollection(driversQuery);

    const { data: zones, isLoading: isLoadingZones } = useCollection(useMemoFirebase(() => firestore ? collection(firestore, 'zones') : null, [firestore]));


    useEffect(() => {
        if (driversFromHook) {
            setDrivers(driversFromHook);
        }
    }, [driversFromHook]);

    useEffect(() => {
        if (driversError) {
             console.error("Error fetching drivers:", driversError);
            toast({
                variant: "destructive",
                title: "Error al cargar conductores",
                description: driversError.message || "No se pudieron cargar los datos. Revisa los permisos.",
            });
        }
    }, [driversError, toast]);
    
    const createForm = useForm<z.infer<typeof createDriverSchema>>({
        resolver: zodResolver(createDriverSchema),
        defaultValues: {
            email: '',
            password: '',
            name: '',
            licensePlate: '',
            nationalId: '',
            mobileNumber: '',
            zone: undefined,
        },
    });

    const editForm = useForm<z.infer<typeof editDriverSchema>>({
        resolver: zodResolver(editDriverSchema),
    });

    useEffect(() => {
        if (editingDriver) {
            editForm.reset({
                name: editingDriver.name || '',
                licensePlate: editingDriver.licensePlate || '',
                nationalId: editingDriver.nationalId || '',
                mobileNumber: editingDriver.mobileNumber || '',
                zone: editingDriver.zone || '',
                licenseExpirationDate: editingDriver.licenseExpirationDate ? new Date(editingDriver.licenseExpirationDate + 'T00:00:00') : undefined,
                soatExpirationDate: editingDriver.soatExpirationDate ? new Date(editingDriver.soatExpirationDate + 'T00:00:00') : undefined,
            });
        }
    }, [editingDriver, editForm]);


    const filteredDrivers = useMemo(() => {
        if (!searchTerm.trim()) {
            return drivers;
        }
        return drivers.filter(driver =>
            driver.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
            driver.licensePlate?.toLowerCase().includes(searchTerm.toLowerCase())
        );
    }, [drivers, searchTerm]);

    useEffect(() => {
        setPageIndex(0);
    }, [searchTerm]);

    const paginatedDrivers = useMemo(() => {
        if (pageSize === -1) return filteredDrivers;
        const start = pageIndex * pageSize;
        const end = start + pageSize;
        return filteredDrivers.slice(start, end);
    }, [filteredDrivers, pageIndex, pageSize]);

    const pageCount = useMemo(() => {
        if (pageSize === -1) return 1;
        if (filteredDrivers.length === 0) return 0;
        return Math.ceil(filteredDrivers.length / pageSize);
    }, [filteredDrivers.length, pageSize]);

    const canPreviousPage = pageIndex > 0;
    const canNextPage = pageIndex < pageCount - 1;

    const nextPage = () => {
        if (canNextPage) setPageIndex(pageIndex + 1);
    };

    const previousPage = () => {
        if (canPreviousPage) setPageIndex(pageIndex - 1);
    };

    const handleStatusChange = (driverId: string, active: boolean) => {
        if (!firestore) return;
        const driverDocRef = doc(firestore, 'taxi_drivers', driverId);
        updateDocumentNonBlocking(driverDocRef, { active });

        // Optimistically update UI
        setDrivers(currentDrivers => 
            currentDrivers.map(d => d.id === driverId ? { ...d, active } : d)
        );

        toast({
            title: "Estado del Conductor Actualizado",
            description: `La cuenta del conductor ha sido ${active ? 'activada' : 'desactivada'}.`,
        });
    };

    const handleEdit = (driver: any) => {
        setEditingDriver(driver);
    };
    
    const handleDeleteClick = (driver: any) => {
        setDriverToDelete(driver);
    };
    
    const handleConfirmDelete = () => {
        if (!firestore || !driverToDelete) return;

        setIsDeleting(true);

        const driverDocRef = doc(firestore, 'taxi_drivers', driverToDelete.id);
        
        deleteDocumentNonBlocking(driverDocRef);

        setDrivers(currentDrivers =>
            currentDrivers.filter(d => d.id !== driverToDelete.id)
        );

        toast({
            title: "Conductor Eliminado",
            description: `La cuenta de ${driverToDelete.name} ha sido eliminada.`,
        });

        setDriverToDelete(null);
        setIsDeleting(false);
    };

    const handleCloseDialog = () => {
        setEditingDriver(null);
    };

    const handleSaveChanges = (values: z.infer<typeof editDriverSchema>) => {
        if (!firestore || !editingDriver) return;
        
        setIsSaving(true);

        const dataToUpdate = {
            ...values,
            licenseExpirationDate: values.licenseExpirationDate?.toISOString().split('T')[0] || null,
            soatExpirationDate: values.soatExpirationDate?.toISOString().split('T')[0] || null,
        };

        const driverDocRef = doc(firestore, 'taxi_drivers', editingDriver.id);
        
        updateDocumentNonBlocking(driverDocRef, dataToUpdate);

        // Optimistic update
        setDrivers(currentDrivers =>
            currentDrivers.map(d => d.id === editingDriver.id ? { ...d, ...dataToUpdate } : d)
        );

        toast({
            title: "Conductor Actualizado",
            description: "Los detalles del conductor han sido guardados.",
        });
        
        handleCloseDialog();
        setIsSaving(false);
    };


    const handleCreateDriver = async (values: z.infer<typeof createDriverSchema>) => {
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
    
            // Prepare data for Firestore
            const driverData = {
              id: user.uid,
              name: values.name,
              licensePlate: values.licensePlate.toUpperCase(),
              email: values.email,
              available: false,
              currentLocation: "",
              vehicle: "",
              mobileNumber: values.mobileNumber,
              nationalId: values.nationalId,
              zone: values.zone,
              active: true, // Drivers created by admin are active by default
              licenseExpirationDate: values.licenseExpirationDate?.toISOString().split('T')[0],
              soatExpirationDate: values.soatExpirationDate?.toISOString().split('T')[0],
            };
    
            // Create document in Firestore
            const driverDocRef = doc(firestore, 'taxi_drivers', user.uid);
            setDocumentNonBlocking(driverDocRef, driverData, {});
            
            // Optimistically update UI
            setDrivers(currentDrivers => [
                ...currentDrivers,
                { ...driverData, id: user.uid }
            ]);
    
            toast({
                title: "Conductor Creado",
                description: `El conductor "${values.name}" ha sido creado y activado.`,
            });
    
            createForm.reset();
            setActiveTab('list'); // Switch back to the list view
    
        } catch (error: any) {
            console.error("Error creating driver:", error);
            let errorMessage = "No se pudo crear la cuenta. Por favor, inténtelo de nuevo.";
            if (error.code === 'auth/email-already-in-use') {
                errorMessage = "El correo electrónico ya está registrado.";
            }
            toast({
                variant: "destructive",
                title: "Error al crear el conductor",
                description: errorMessage,
            });
        } finally {
            setIsCreating(false);
        }
    };
    
    return (
        <div className="p-4 h-full flex flex-col">
             <div className="space-y-1 mb-4">
                <h1 className="text-2xl font-bold font-headline tracking-tight">Gestión de Conductores</h1>
                <p className="text-muted-foreground">Activa, desactiva o crea las cuentas de los conductores registrados.</p>
            </div>
            <Tabs value={activeTab} onValueChange={setActiveTab} className="flex-1 flex flex-col">
                 <TabsList className="grid w-full grid-cols-2">
                    <TabsTrigger value="list">CONDUCTORES</TabsTrigger>
                    <TabsTrigger value="create">CREAR NUEVO</TabsTrigger>
                </TabsList>
                <TabsContent value="list" className="flex-1 mt-4 overflow-hidden">
                    <Card className="h-full flex flex-col">
                         <CardHeader>
                            <CardTitle>Conductores Registrados</CardTitle>
                            <CardDescription>Activa, desactiva o edita las cuentas para que puedan recibir servicios.</CardDescription>
                        </CardHeader>
                        <CardContent className="flex-1 flex flex-col overflow-hidden">
                             <div className="px-1 pb-4">
                                <Input
                                    placeholder="Buscar por nombre o placa..."
                                    value={searchTerm}
                                    onChange={(e) => setSearchTerm(e.target.value)}
                                />
                             </div>
                            <ScrollArea className="flex-1">
                                <DriversTable 
                                    drivers={paginatedDrivers} 
                                    isLoading={isLoadingDrivers}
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
                                totalRows={filteredDrivers.length}
                            />
                        </CardContent>
                    </Card>
                </TabsContent>
                 <TabsContent value="create" className="flex-1 mt-4 overflow-auto">
                     <Card>
                        <CardHeader>
                            <CardTitle>Crear Nuevo Conductor</CardTitle>
                            <CardDescription>Rellena los datos para registrar un nuevo conductor en la plataforma.</CardDescription>
                        </CardHeader>
                        <CardContent>
                            <Form {...createForm}>
                                <form onSubmit={createForm.handleSubmit(handleCreateDriver)} className="space-y-4">
                                    <FormField
                                        control={createForm.control}
                                        name="email"
                                        render={({ field }) => (
                                            <FormItem>
                                                <FormLabel>Correo electrónico</FormLabel>
                                                <FormControl><Input placeholder="conductor@example.com" {...field} /></FormControl>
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
                                                <FormLabel>Nombre Completo</FormLabel>
                                                <FormControl><Input placeholder="John Doe" {...field} /></FormControl>
                                                <FormMessage />
                                            </FormItem>
                                        )}
                                    />
                                     <FormField
                                        control={createForm.control}
                                        name="nationalId"
                                        render={({ field }) => (
                                            <FormItem>
                                                <FormLabel>Cédula</FormLabel>
                                                <FormControl><Input placeholder="123456789" {...field} /></FormControl>
                                                <FormMessage />
                                            </FormItem>
                                        )}
                                    />
                                    <FormField
                                        control={createForm.control}
                                        name="mobileNumber"
                                        render={({ field }) => (
                                            <FormItem>
                                                <FormLabel>Número de Móvil</FormLabel>
                                                <FormControl><Input placeholder="3001234567" {...field} /></FormControl>
                                                <FormMessage />
                                            </FormItem>
                                        )}
                                    />
                                    <FormField
                                        control={createForm.control}
                                        name="licensePlate"
                                        render={({ field }) => (
                                            <FormItem>
                                                <FormLabel>Placa del Vehículo</FormLabel>
                                                <FormControl><Input placeholder="ABC-123" {...field} /></FormControl>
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
                                        name="licenseExpirationDate"
                                        render={({ field }) => (
                                            <FormItem className="flex flex-col">
                                                <FormLabel>Vencimiento Licencia</FormLabel>
                                                <DatePicker
                                                    date={field.value}
                                                    setDate={field.onChange}
                                                />
                                                <FormMessage />
                                            </FormItem>
                                        )}
                                    />
                                    <FormField
                                        control={createForm.control}
                                        name="soatExpirationDate"
                                        render={({ field }) => (
                                            <FormItem className="flex flex-col">
                                                <FormLabel>Vencimiento SOAT</FormLabel>
                                                <DatePicker
                                                    date={field.value}
                                                    setDate={field.onChange}
                                                />
                                                <FormMessage />
                                            </FormItem>
                                        )}
                                    />
                                    <Button type="submit" className="w-full" disabled={isCreating}>
                                        {isCreating && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                                        Crear Conductor
                                    </Button>
                                </form>
                            </Form>
                        </CardContent>
                    </Card>
                 </TabsContent>
            </Tabs>

            <Dialog open={!!editingDriver} onOpenChange={(isOpen) => !isOpen && handleCloseDialog()}>
                <DialogContent className="overflow-y-auto max-h-[90svh]">
                    <DialogHeader>
                        <DialogTitle>Editar Conductor</DialogTitle>
                        <DialogDescription>
                            Actualiza los detalles del conductor. Los cambios se guardarán inmediatamente.
                        </DialogDescription>
                    </DialogHeader>
                    {editingDriver && (
                         <Form {...editForm}>
                            <form onSubmit={editForm.handleSubmit(handleSaveChanges)}>
                                <div className="space-y-4 pt-4">
                                   <FormItem>
                                        <FormLabel>Correo Electrónico</FormLabel>
                                        <FormControl>
                                            <Input value={editingDriver.email || ''} readOnly disabled />
                                        </FormControl>
                                        <FormDescription>
                                            El correo electrónico de la cuenta no se puede modificar.
                                        </FormDescription>
                                    </FormItem>
                                   <FormField
                                        control={editForm.control}
                                        name="name"
                                        render={({ field }) => (
                                            <FormItem>
                                                <FormLabel>Nombre Completo</FormLabel>
                                                <FormControl><Input {...field} /></FormControl>
                                                <FormMessage />
                                            </FormItem>
                                        )}
                                    />
                                    <FormField
                                        control={editForm.control}
                                        name="nationalId"
                                        render={({ field }) => (
                                            <FormItem>
                                                <FormLabel>Cédula</FormLabel>
                                                <FormControl><Input {...field} /></FormControl>
                                                <FormMessage />
                                            </FormItem>
                                        )}
                                    />
                                    <FormField
                                        control={editForm.control}
                                        name="mobileNumber"
                                        render={({ field }) => (
                                            <FormItem>
                                                <FormLabel>Número de Móvil</FormLabel>
                                                <FormControl><Input {...field} /></FormControl>
                                                <FormMessage />
                                            </FormItem>
                                        )}
                                    />
                                    <FormField
                                        control={editForm.control}
                                        name="licensePlate"
                                        render={({ field }) => (
                                            <FormItem>
                                                <FormLabel>Placa del Vehículo</FormLabel>
                                                <FormControl><Input {...field} /></FormControl>
                                                <FormMessage />
                                            </FormItem>
                                        )}
                                    />
                                     <FormField
                                        control={editForm.control}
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
                                        control={editForm.control}
                                        name="licenseExpirationDate"
                                        render={({ field }) => (
                                            <FormItem className="flex flex-col">
                                                <FormLabel>Vencimiento Licencia</FormLabel>
                                                <DatePicker
                                                    date={field.value}
                                                    setDate={field.onChange}
                                                />
                                                <FormMessage />
                                            </FormItem>
                                        )}
                                    />
                                    <FormField
                                        control={editForm.control}
                                        name="soatExpirationDate"
                                        render={({ field }) => (
                                            <FormItem className="flex flex-col">
                                                <FormLabel>Vencimiento SOAT</FormLabel>
                                                <DatePicker
                                                    date={field.value}
                                                    setDate={field.onChange}
                                                />
                                                <FormMessage />
                                            </FormItem>
                                        )}
                                    />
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

            <AlertDialog open={!!driverToDelete} onOpenChange={(isOpen) => !isOpen && setDriverToDelete(null)}>
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>¿Estás absolutamente seguro?</AlertDialogTitle>
                        <AlertDialogDescription>
                            Esta acción es irreversible y eliminará permanentemente la cuenta del conductor. No podrás recuperar sus datos.
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel onClick={() => setDriverToDelete(null)} disabled={isDeleting}>Cancelar</AlertDialogCancel>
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

    
