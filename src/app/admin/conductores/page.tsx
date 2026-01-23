"use client";

import { useFirestore, useAuth, updateDocumentNonBlocking, setDocumentNonBlocking, useCollection, useMemoFirebase } from '@/firebase';
import { collection, doc } from 'firebase/firestore';
import { createUserWithEmailAndPassword } from 'firebase/auth';
import { Loader2 } from 'lucide-react';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from '@/components/ui/scroll-area';
import { Switch } from '@/components/ui/switch';
import { useToast } from '@/hooks/use-toast';
import { useState, useEffect, useMemo } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";


function DriversTable({ drivers, isLoading, onStatusChange }: { drivers: any[], isLoading: boolean, onStatusChange: (id: string, active: boolean) => void }) {
    if (isLoading) return <div className="flex justify-center items-center p-8 h-64"><Loader2 className="h-6 w-6 animate-spin" /></div>;
    if (!drivers || drivers.length === 0) return <p className="text-center text-muted-foreground p-8">No se encontraron conductores.</p>;

    return (
        <Table>
            <TableHeader>
                <TableRow>
                    <TableHead>Nombre</TableHead>
                    <TableHead>Placa</TableHead>
                    <TableHead className="text-right">Estado</TableHead>
                </TableRow>
            </TableHeader>
            <TableBody>
                {drivers.map(driver => (
                    <TableRow key={driver.id}>
                        <TableCell className="font-medium">{driver.name}</TableCell>
                        <TableCell>{driver.licensePlate}</TableCell>
                        <TableCell className="text-right">
                           <Switch
                                checked={driver.active ?? false}
                                onCheckedChange={(checked) => onStatusChange(driver.id, checked)}
                                aria-label={`Activar o desactivar cuenta de ${driver.name}`}
                            />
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
});

export default function ConductoresPage() {
    const firestore = useFirestore();
    const auth = useAuth();
    const { toast } = useToast();
    
    const [drivers, setDrivers] = useState<any[]>([]);
    const [activeTab, setActiveTab] = useState("list");
    const [isCreating, setIsCreating] = useState(false);
    const [searchTerm, setSearchTerm] = useState('');

    const driversQuery = useMemoFirebase(() =>
        firestore ? collection(firestore, 'taxi_drivers') : null
    , [firestore]);
    const { data: driversFromHook, isLoading: isLoadingDrivers, error: driversError } = useCollection(driversQuery);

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
        },
    });

    const filteredDrivers = useMemo(() => {
        if (!searchTerm.trim()) {
            return drivers;
        }
        return drivers.filter(driver =>
            driver.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
            driver.licensePlate?.toLowerCase().includes(searchTerm.toLowerCase())
        );
    }, [drivers, searchTerm]);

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
              active: true, // Drivers created by admin are active by default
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
                            <CardDescription>Activa o desactiva las cuentas para que puedan recibir servicios.</CardDescription>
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
                                    drivers={filteredDrivers || []} 
                                    isLoading={isLoadingDrivers}
                                    onStatusChange={handleStatusChange} 
                                />
                            </ScrollArea>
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
        </div>
    );
}
