
"use client";

import { useState, useEffect, useMemo } from 'react';
import { useFirestore, addDocumentNonBlocking } from '@/firebase';
import { collection, serverTimestamp, getDocs } from 'firebase/firestore';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { Loader2, Send } from 'lucide-react';

import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import {
  Form,
  FormControl,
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
import { useToast } from '@/hooks/use-toast';

const formSchema = z.object({
  businessId: z.string({ required_error: "Debes seleccionar una portería." }),
  pickupLocation: z.string().min(5, { message: "El origen debe tener al menos 5 caracteres."}),
  paymentMethod: z.string({ required_error: "Debes seleccionar un método de pago." }),
});

export default function NuevoServicioPage() {
    const firestore = useFirestore();
    const { toast } = useToast();
    const [isSending, setIsSending] = useState(false);
    
    const [businesses, setBusinesses] = useState<any[]>([]);
    const [isLoadingBusinesses, setIsLoadingBusinesses] = useState(true);
    const [searchTerm, setSearchTerm] = useState('');

    const form = useForm<z.infer<typeof formSchema>>({
        resolver: zodResolver(formSchema),
        defaultValues: {
            pickupLocation: "",
            businessId: "",
        },
    });

    useEffect(() => {
        if (!firestore) return;
        async function fetchBusinesses() {
            setIsLoadingBusinesses(true);
            try {
                const businessesSnapshot = await getDocs(collection(firestore, 'businesses'));
                const businessesData = businessesSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
                setBusinesses(businessesData);
            } catch (error: any) {
                console.error("Error fetching businesses for new service page:", error);
                toast({
                    variant: "destructive",
                    title: "Error al cargar porterías",
                    description: "No se pudieron cargar los datos. Revisa tus permisos.",
                });
            } finally {
                setIsLoadingBusinesses(false);
            }
        }
        fetchBusinesses();
    }, [firestore, toast]);

    const filteredBusinesses = useMemo(() => {
        if (!searchTerm) return businesses; // show all when search is empty
        if (!businesses) return [];
        return businesses.filter(business =>
            business.name.toLowerCase().includes(searchTerm.toLowerCase())
        );
    }, [businesses, searchTerm]);
    
    const selectedBusinessId = form.watch('businessId');
    const selectedBusiness = useMemo(() => businesses?.find(b => b.id === selectedBusinessId), [businesses, selectedBusinessId]);

    // Auto-select business if search filters to one result
    useEffect(() => {
        if (filteredBusinesses.length === 1 && searchTerm) {
            const singleBusiness = filteredBusinesses[0];
            if (form.getValues('businessId') !== singleBusiness.id) {
                form.setValue('businessId', singleBusiness.id);
            }
        }
    }, [filteredBusinesses, searchTerm, form]);

    // Autocomplete address when a business is selected
    useEffect(() => {
        if (selectedBusiness) {
            form.setValue('pickupLocation', selectedBusiness.address);
        }
    }, [selectedBusiness, form]);


    async function onSubmit(values: z.infer<typeof formSchema>) {
        if (!firestore || !selectedBusiness) {
            toast({
                variant: "destructive",
                title: "Error",
                description: "No se pudo encontrar la portería seleccionada.",
            });
            return;
        }

        setIsSending(true);

        const newRequest = {
            businessId: selectedBusiness.id,
            businessName: selectedBusiness.name,
            pickupLocation: values.pickupLocation,
            zone: selectedBusiness.zone,
            paymentMethod: values.paymentMethod,
            status: 'pending',
            requestTime: serverTimestamp(),
            driverId: null,
            driverName: null,
            driverVehiclePlate: null,
        };

        const taxiRequestsCollectionRef = collection(firestore, 'taxi_requests');
        addDocumentNonBlocking(taxiRequestsCollectionRef, newRequest)
          .then(() => {
            toast({
                title: "Servicio Solicitado",
                description: "Se ha notificado a los conductores disponibles en la zona.",
            });
            form.reset({ businessId: '', pickupLocation: '', paymentMethod: '' });
            setSearchTerm('');
          }).catch ((error: any) => {
            toast({
                variant: "destructive",
                title: "Error al solicitar el servicio",
                description: error.message || "No se pudo crear la solicitud.",
            });
          }).finally(() => {
            setIsSending(false);
          });
    }

    return (
        <div className="p-4 h-full flex flex-col space-y-6">
            <div className="space-y-1">
                <h1 className="text-2xl font-bold font-headline tracking-tight">Despachar Nuevo Servicio</h1>
                <p className="text-muted-foreground">Crea una solicitud de taxi manualmente para una portería.</p>
            </div>

            <Card>
                <CardHeader>
                    <CardTitle>Solicitar Servicio</CardTitle>
                    <CardDescription>Busca la portería por nombre, los datos se autocompletarán si hay una sola coincidencia.</CardDescription>
                </CardHeader>
                <CardContent>
                    <Form {...form}>
                        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
                             <FormField
                                control={form.control}
                                name="businessId"
                                render={({ field }) => (
                                    <FormItem>
                                        <FormLabel>Portería / Negocio</FormLabel>
                                        <Input
                                            placeholder="Buscar portería por nombre..."
                                            onChange={(e) => {
                                                setSearchTerm(e.target.value);
                                                // If user clears search, deselect business
                                                if(e.target.value === '') {
                                                    field.onChange('');
                                                    form.setValue('pickupLocation', '');
                                                }
                                            }}
                                            value={searchTerm}
                                            className="mb-2"
                                        />
                                        <Select 
                                            onValueChange={(value) => {
                                                field.onChange(value);
                                                const business = businesses.find(b => b.id === value);
                                                if (business) {
                                                    setSearchTerm(business.name);
                                                }
                                            }} 
                                            value={field.value} 
                                            disabled={isLoadingBusinesses}
                                        >
                                            <FormControl>
                                                <SelectTrigger>
                                                    <SelectValue placeholder={isLoadingBusinesses ? "Cargando porterías..." : "Selecciona una portería"} />
                                                </SelectTrigger>
                                            </FormControl>
                                            <SelectContent>
                                                {filteredBusinesses?.map(b => (
                                                    <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>
                                                ))}
                                                 {filteredBusinesses.length === 0 && !isLoadingBusinesses && (
                                                    <div className="p-2 text-center text-sm text-muted-foreground">
                                                        No se encontraron porterías.
                                                    </div>
                                                )}
                                            </SelectContent>
                                        </Select>
                                        <FormMessage />
                                    </FormItem>
                                )}
                            />
                            
                            <FormField
                                control={form.control}
                                name="pickupLocation"
                                render={({ field }) => (
                                    <FormItem>
                                        <FormLabel>Origen (Dirección de Recogida)</FormLabel>
                                        <FormControl>
                                            <Input placeholder="La dirección de la portería se llenará aquí..." {...field} />
                                        </FormControl>
                                        <FormMessage />
                                    </FormItem>
                                )}
                            />

                            <FormField
                                control={form.control}
                                name="paymentMethod"
                                render={({ field }) => (
                                    <FormItem>
                                        <FormLabel>Método de Pago</FormLabel>
                                        <Select onValueChange={field.onChange} value={field.value}>
                                            <FormControl>
                                                <SelectTrigger>
                                                    <SelectValue placeholder="Selecciona un método de pago" />
                                                </SelectTrigger>
                                            </FormControl>
                                            <SelectContent>
                                                <SelectItem value="Efectivo">Efectivo</SelectItem>
                                                <SelectItem value="Transferencia">Transferencia</SelectItem>
                                                <SelectItem value="Corporativo">Corporativo</SelectItem>
                                            </SelectContent>
                                        </Select>
                                        <FormMessage />
                                    </FormItem>
                                )}
                            />

                            <Button type="submit" className="w-full" disabled={isSending || !selectedBusinessId}>
                                {isSending ? (
                                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                ) : (
                                    <Send className="mr-2 h-4 w-4" />
                                )}
                                Solicitar Servicio
                            </Button>
                        </form>
                    </Form>
                </CardContent>
            </Card>
        </div>
    );
}
