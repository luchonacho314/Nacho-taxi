"use client";

import { useState, useMemo } from 'react';
import { useFirestore, addDocumentNonBlocking, useCollection, useMemoFirebase } from '@/firebase';
import { collection, query, orderBy, serverTimestamp } from 'firebase/firestore';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { format } from 'date-fns';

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
import { Textarea } from "@/components/ui/textarea";
import { useToast } from '@/hooks/use-toast';
import { Loader2, Send, MessageSquare, Users, Car } from 'lucide-react';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';


const notificationSchema = z.object({
  targetType: z.enum(["all", "drivers", "businesses", "driver", "business"], { required_error: "Debes seleccionar un tipo de destinatario." }),
  targetId: z.string().optional(),
  message: z.string().min(5, "El mensaje debe tener al menos 5 caracteres.").max(280, "El mensaje no puede superar los 280 caracteres."),
}).superRefine((data, ctx) => {
    if ((data.targetType === 'driver' || data.targetType === 'business') && !data.targetId) {
        ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: "Debes seleccionar un destinatario específico.",
            path: ['targetId']
        });
    }
});


function SentNotificationsList() {
    const firestore = useFirestore();
    const notificationsQuery = useMemoFirebase(() => 
        firestore ? query(collection(firestore, 'notifications'), orderBy('timestamp', 'desc')) : null
    , [firestore]);
    
    const { data: notifications, isLoading } = useCollection(notificationsQuery);

    if (isLoading) {
        return <div className="flex justify-center items-center p-8 h-48"><Loader2 className="h-6 w-6 animate-spin" /></div>;
    }
    
    const getTargetInfo = (targetType: string, targetName?: string) => {
        switch(targetType) {
            case 'drivers': return { icon: Car, text: 'Conductores', variant: 'secondary' as const };
            case 'businesses': return { icon: Users, text: 'Porterías', variant: 'outline' as const };
            case 'driver': return { icon: Car, text: targetName || 'Conductor', variant: 'secondary' as const };
            case 'business': return { icon: Users, text: targetName || 'Portería', variant: 'outline' as const };
            default: return { icon: MessageSquare, text: 'Todos', variant: 'default' as const };
        }
    }

    return (
        <ScrollArea className="h-[300px] mt-4">
             <div className="space-y-3">
                {notifications && notifications.length > 0 ? notifications.map(notif => {
                    const targetInfo = getTargetInfo(notif.targetType, notif.targetName);
                    return (
                        <Card key={notif.id} className="shadow-sm">
                            <CardContent className="p-3">
                                <div className="flex justify-between items-start mb-2">
                                     <Badge variant={targetInfo.variant} className="flex items-center gap-1.5">
                                        <targetInfo.icon className="h-3 w-3" />
                                        {targetInfo.text}
                                    </Badge>
                                    <p className="text-xs text-muted-foreground">
                                        {notif.timestamp ? format(notif.timestamp.toDate(), "dd/MM/yyyy HH:mm") : '...'}
                                    </p>
                                </div>
                                <p className="text-sm">{notif.text}</p>
                            </CardContent>
                        </Card>
                    )
                }) : (
                     <div className="text-center text-muted-foreground py-10">
                        <p>No se han enviado notificaciones.</p>
                    </div>
                )}
            </div>
        </ScrollArea>
    )
}


export default function MensajesPage() {
    const firestore = useFirestore();
    const { toast } = useToast();
    const [isSending, setIsSending] = useState(false);
    const [driverSearchTerm, setDriverSearchTerm] = useState('');
    const [businessSearchTerm, setBusinessSearchTerm] = useState('');

    const { data: drivers, isLoading: isLoadingDrivers } = useCollection(useMemoFirebase(() => firestore ? collection(firestore, 'taxi_drivers') : null, [firestore]));
    const { data: businesses, isLoading: isLoadingBusinesses } = useCollection(useMemoFirebase(() => firestore ? collection(firestore, 'businesses') : null, [firestore]));
    
    const filteredDrivers = useMemo(() => {
        if (!driverSearchTerm) return drivers;
        return drivers?.filter(d => 
            d.name.toLowerCase().includes(driverSearchTerm.toLowerCase()) || 
            (d.licensePlate && d.licensePlate.toLowerCase().includes(driverSearchTerm.toLowerCase()))
        );
    }, [drivers, driverSearchTerm]);

    const filteredBusinesses = useMemo(() => {
        if (!businessSearchTerm) return businesses;
        return businesses?.filter(b => 
            b.name.toLowerCase().includes(businessSearchTerm.toLowerCase())
        );
    }, [businesses, businessSearchTerm]);


    const form = useForm<z.infer<typeof notificationSchema>>({
        resolver: zodResolver(notificationSchema),
        defaultValues: {
            message: "",
            targetType: "all",
        },
    });

    const targetType = form.watch('targetType');

    const handleSendNotification = (values: z.infer<typeof notificationSchema>) => {
        if (!firestore) return;
        setIsSending(true);

        let targetName: string | undefined = undefined;
        if (values.targetType === 'driver' && values.targetId) {
            targetName = drivers?.find(d => d.id === values.targetId)?.name;
        } else if (values.targetType === 'business' && values.targetId) {
            targetName = businesses?.find(b => b.id === values.targetId)?.name;
        }

        const notificationData: any = {
            text: values.message,
            targetType: values.targetType,
            timestamp: serverTimestamp()
        };
        
        if (values.targetId) {
            notificationData.targetId = values.targetId;
        }
        if (targetName) {
            notificationData.targetName = targetName;
        }


        addDocumentNonBlocking(collection(firestore, 'notifications'), notificationData)
            .then(() => {
                 toast({
                    title: "Notificación Enviada",
                    description: "El mensaje ha sido enviado a los destinatarios seleccionados.",
                });
                form.reset({
                    message: "",
                    targetType: "all",
                    targetId: undefined,
                });
                setDriverSearchTerm('');
                setBusinessSearchTerm('');
            })
            .catch((error: any) => {
                console.error("Error sending notification:", error);
                toast({
                    variant: "destructive",
                    title: "Error al enviar",
                    description: error.message || "No se pudo enviar la notificación.",
                });
            })
            .finally(() => {
                setIsSending(false);
            });
    }

    return (
        <div className="p-4 h-full flex flex-col space-y-6">
             <div className="space-y-1">
                <h1 className="text-2xl font-bold font-headline tracking-tight">Centro de Mensajes</h1>
                <p className="text-muted-foreground">Envía notificaciones a conductores y porterías.</p>
            </div>
            
            <Card>
                <CardHeader>
                    <CardTitle>Enviar Nueva Notificación</CardTitle>
                </CardHeader>
                <CardContent>
                     <Form {...form}>
                        <form onSubmit={form.handleSubmit(handleSendNotification)} className="space-y-4">
                            <FormField
                                control={form.control}
                                name="targetType"
                                render={({ field }) => (
                                    <FormItem>
                                        <FormLabel>Enviar a</FormLabel>
                                        <Select onValueChange={(value) => {
                                            field.onChange(value);
                                            form.setValue('targetId', undefined);
                                            setDriverSearchTerm('');
                                            setBusinessSearchTerm('');
                                        }} value={field.value}>
                                            <FormControl>
                                                <SelectTrigger>
                                                    <SelectValue placeholder="Selecciona un destinatario..." />
                                                </SelectTrigger>
                                            </FormControl>
                                            <SelectContent>
                                                <SelectItem value="all">Todos (Conductores y Porterías)</SelectItem>
                                                <SelectItem value="drivers">Solo Conductores</SelectItem>
                                                <SelectItem value="businesses">Solo Porterías</SelectItem>
                                                <SelectItem value="driver">Conductor Específico</SelectItem>
                                                <SelectItem value="business">Portería Específica</SelectItem>
                                            </SelectContent>
                                        </Select>
                                        <FormMessage />
                                    </FormItem>
                                )}
                            />

                            {targetType === 'driver' && (
                                <FormField
                                    control={form.control}
                                    name="targetId"
                                    render={({ field }) => (
                                        <FormItem>
                                            <FormLabel>Seleccionar Conductor</FormLabel>
                                            <Input
                                                placeholder="Buscar por nombre o placa..."
                                                onChange={(e) => {
                                                    setDriverSearchTerm(e.target.value);
                                                    if(e.target.value === '') {
                                                        field.onChange('');
                                                    }
                                                }}
                                                value={driverSearchTerm}
                                                className="mb-2"
                                            />
                                            <Select 
                                                onValueChange={(value) => {
                                                    field.onChange(value);
                                                    const driver = filteredDrivers?.find(d => d.id === value);
                                                    if (driver) {
                                                        setDriverSearchTerm(driver.name);
                                                    }
                                                }} 
                                                value={field.value} 
                                                disabled={isLoadingDrivers}
                                            >
                                                <FormControl>
                                                    <SelectTrigger>
                                                        <SelectValue placeholder={isLoadingDrivers ? "Cargando..." : "Selecciona un conductor..."} />
                                                    </SelectTrigger>
                                                </FormControl>
                                                <SelectContent>
                                                    {filteredDrivers?.map(d => <SelectItem key={d.id} value={d.id}>{d.name} ({d.licensePlate})</SelectItem>)}
                                                    {filteredDrivers?.length === 0 && !isLoadingDrivers && (
                                                        <div className="p-2 text-center text-sm text-muted-foreground">
                                                            No se encontraron conductores.
                                                        </div>
                                                    )}
                                                </SelectContent>
                                            </Select>
                                            <FormMessage />
                                        </FormItem>
                                    )}
                                />
                            )}

                            {targetType === 'business' && (
                                <FormField
                                    control={form.control}
                                    name="targetId"
                                    render={({ field }) => (
                                        <FormItem>
                                            <FormLabel>Seleccionar Portería</FormLabel>
                                            <Input
                                                placeholder="Buscar por nombre..."
                                                onChange={(e) => {
                                                    setBusinessSearchTerm(e.target.value);
                                                    if(e.target.value === '') {
                                                        field.onChange('');
                                                    }
                                                }}
                                                value={businessSearchTerm}
                                                className="mb-2"
                                            />
                                            <Select 
                                                onValueChange={(value) => {
                                                    field.onChange(value);
                                                    const business = filteredBusinesses?.find(b => b.id === value);
                                                    if (business) {
                                                        setBusinessSearchTerm(business.name);
                                                    }
                                                }} 
                                                value={field.value} 
                                                disabled={isLoadingBusinesses}
                                            >
                                                <FormControl>
                                                    <SelectTrigger>
                                                        <SelectValue placeholder={isLoadingBusinesses ? "Cargando..." : "Selecciona una portería..."} />
                                                    </SelectTrigger>
                                                </FormControl>
                                                <SelectContent>
                                                    {filteredBusinesses?.map(b => <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>)}
                                                    {filteredBusinesses?.length === 0 && !isLoadingBusinesses && (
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
                            )}

                            <FormField
                                control={form.control}
                                name="message"
                                render={({ field }) => (
                                    <FormItem>
                                        <FormLabel>Mensaje</FormLabel>
                                        <FormControl>
                                            <Textarea
                                                placeholder="Escribe tu mensaje aquí... Será visible para los usuarios seleccionados."
                                                className="resize-none"
                                                {...field}
                                            />
                                        </FormControl>
                                        <FormMessage />
                                    </FormItem>
                                )}
                            />
                             <Button type="submit" className="w-full" disabled={isSending}>
                                {isSending ? (
                                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                ) : (
                                    <Send className="mr-2 h-4 w-4" />
                                )}
                                Enviar Notificación
                            </Button>
                        </form>
                    </Form>
                </CardContent>
            </Card>

            <Card>
                 <CardHeader>
                    <CardTitle>Historial de Enviados</CardTitle>
                    <CardDescription>Un registro de las notificaciones que has enviado.</CardDescription>
                </CardHeader>
                <CardContent>
                    <SentNotificationsList />
                </CardContent>
            </Card>
        </div>
    );
}
