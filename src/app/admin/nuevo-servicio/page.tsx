
"use client";

import { useState, useEffect } from 'react';
import { useFirestore, useCollection, useMemoFirebase, addDocumentNonBlocking } from '@/firebase';
import { collection, serverTimestamp } from 'firebase/firestore';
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
import { useToast } from '@/hooks/use-toast';

const formSchema = z.object({
  businessId: z.string({ required_error: "Debes seleccionar una portería." }),
  paymentMethod: z.string({ required_error: "Debes seleccionar un método de pago." }),
});

export default function NuevoServicioPage() {
    const firestore = useFirestore();
    const { toast } = useToast();
    const [isSending, setIsSending] = useState(false);
    const [selectedBusiness, setSelectedBusiness] = useState<any | null>(null);

    const businessesQuery = useMemoFirebase(() =>
        firestore ? collection(firestore, 'businesses') : null
    , [firestore]);
    const { data: businesses, isLoading: isLoadingBusinesses } = useCollection(businessesQuery);

    const form = useForm<z.infer<typeof formSchema>>({
        resolver: zodResolver(formSchema),
    });

    const selectedBusinessId = form.watch('businessId');

    useEffect(() => {
        if (selectedBusinessId && businesses) {
            const business = businesses.find(b => b.id === selectedBusinessId);
            setSelectedBusiness(business || null);
        } else {
            setSelectedBusiness(null);
        }
    }, [selectedBusinessId, businesses]);


    async function onSubmit(values: z.infer<typeof formSchema>) {
        if (!firestore || !selectedBusiness) {
            toast({
                variant: "destructive",
                title: "Error",
                description: "No se pudo seleccionar la portería.",
            });
            return;
        }

        setIsSending(true);

        const newRequest = {
            businessId: selectedBusiness.id,
            businessName: selectedBusiness.name,
            pickupLocation: selectedBusiness.address,
            zone: selectedBusiness.zone,
            paymentMethod: values.paymentMethod,
            status: 'pending',
            requestTime: serverTimestamp(),
            driverId: null,
            driverName: null,
            driverVehiclePlate: null,
        };

        try {
            await addDocumentNonBlocking(collection(firestore, 'taxi_requests'), newRequest);
            toast({
                title: "Servicio Enviado",
                description: "Se ha notificado a los conductores disponibles.",
            });
            form.reset();
            setSelectedBusiness(null);
        } catch (error: any) {
            toast({
                variant: "destructive",
                title: "Error al enviar el servicio",
                description: error.message || "No se pudo crear la solicitud.",
            });
        } finally {
            setIsSending(false);
        }
    }

    return (
        <div className="p-4 h-full flex flex-col space-y-6">
            <div className="space-y-1">
                <h1 className="text-2xl font-bold font-headline tracking-tight">Despachar Nuevo Servicio</h1>
                <p className="text-muted-foreground">Crea una solicitud de taxi manualmente para una portería.</p>
            </div>

            <Card>
                <CardHeader>
                    <CardTitle>Crear Solicitud</CardTitle>
                    <CardDescription>Selecciona la portería y el método de pago para enviar la solicitud.</CardDescription>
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
                                        <Select onValueChange={field.onChange} value={field.value} disabled={isLoadingBusinesses}>
                                            <FormControl>
                                                <SelectTrigger>
                                                    <SelectValue placeholder={isLoadingBusinesses ? "Cargando porterías..." : "Selecciona una portería"} />
                                                </SelectTrigger>
                                            </FormControl>
                                            <SelectContent>
                                                {businesses?.map(b => (
                                                    <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>
                                                ))}
                                            </SelectContent>
                                        </Select>
                                        <FormMessage />
                                    </FormItem>
                                )}
                            />
                            
                            {selectedBusiness && (
                                <div className="space-y-2 rounded-md border p-4 bg-muted/50">
                                    <h4 className="font-medium text-sm">Información de Recogida</h4>
                                    <p className="text-sm text-muted-foreground">
                                        <span className="font-semibold text-foreground">Dirección:</span> {selectedBusiness.address}
                                    </p>
                                    <p className="text-sm text-muted-foreground">
                                        <span className="font-semibold text-foreground">Zona:</span> {selectedBusiness.zone}
                                    </p>
                                </div>
                            )}

                            <FormField
                                control={form.control}
                                name="paymentMethod"
                                render={({ field }) => (
                                    <FormItem>
                                        <FormLabel>Método de Pago</FormLabel>
                                        <Select onValueChange={field.onChange} defaultValue={field.value} disabled={!selectedBusiness}>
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

                            <Button type="submit" className="w-full" disabled={isSending || !selectedBusiness}>
                                {isSending ? (
                                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                ) : (
                                    <Send className="mr-2 h-4 w-4" />
                                )}
                                Despachar Servicio
                            </Button>
                        </form>
                    </Form>
                </CardContent>
            </Card>
        </div>
    );
}
