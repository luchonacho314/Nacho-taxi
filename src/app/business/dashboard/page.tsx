"use client";

import { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import * as z from "zod";
import { formatDistanceToNow } from 'date-fns';
import { es } from 'date-fns/locale';
import { collection, doc, query, where, serverTimestamp, orderBy } from 'firebase/firestore';
import { Building, Clock, LogOut, Moon, Sun, Menu, User, CarTaxiFront, Plus, Loader2, MessageSquare } from 'lucide-react';

import { useUser, useFirestore, useDoc, useCollection, useMemoFirebase, addDocumentNonBlocking } from '@/firebase';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { MobileFrame } from '@/components/ui/mobile-frame';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { useDriver } from "@/context/DriverContext"; // Re-using for theme toggle
import { Badge } from "@/components/ui/badge";
import { Form, FormControl, FormField, FormItem, FormMessage } from "@/components/ui/form";
import { useToast } from "@/hooks/use-toast";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import { ChatWindow } from "@/components/chat/chat-window";

const formSchema = z.object({
  destination: z.string().min(5, { message: "La dirección de destino es muy corta." }),
  notes: z.string().optional(),
});

const getStatusVariant = (status: string) => {
    switch (status) {
        case 'completed': return 'secondary';
        case 'pending': return 'default';
        case 'accepted':
        case 'arrived':
        case 'started':
            return 'default';
        case 'cancelled': return 'destructive';
        default: return 'outline';
    }
}

const getStatusText = (status: string) => {
    switch (status) {
        case 'completed': return 'Finalizado';
        case 'pending': return 'Pendiente';
        case 'accepted': return 'Aceptado';
        case 'arrived': return 'Ha llegado';
        case 'started': return 'En curso';
        case 'cancelled': return 'Cancelado';
        default: return status;
    }
}

export default function BusinessDashboardPage() {
    const { isDarkMode, toggleDarkMode } = useDriver(); // Re-using for theme toggle
    const { user, isUserLoading } = useUser();
    const firestore = useFirestore();
    const { toast } = useToast();
    const [chattingServiceId, setChattingServiceId] = useState<string | null>(null);
    const [selectedService, setSelectedService] = useState<any | null>(null);


    // Fetch business data
    const businessDocRef = useMemoFirebase(() => user ? doc(firestore, 'businesses', user.uid) : null, [firestore, user]);
    const { data: businessData } = useDoc(businessDocRef);

    // Fetch taxi requests for this business
    const taxiRequestsQuery = useMemoFirebase(() => user ? query(collection(firestore, 'taxi_requests'), where('businessId', '==', user.uid), orderBy('requestTime', 'desc')) : null, [firestore, user]);
    const { data: taxiRequests, isLoading: isLoadingRequests } = useCollection(taxiRequestsQuery);

    const form = useForm<z.infer<typeof formSchema>>({
        resolver: zodResolver(formSchema),
        defaultValues: {
          destination: "",
          notes: "",
        },
    });

    async function onSubmit(values: z.infer<typeof formSchema>) {
        if (!user || !businessData) {
            toast({
                variant: 'destructive',
                title: 'Error',
                description: 'Debes iniciar sesión para solicitar un taxi.',
            });
            return;
        }

        const newRequest = {
            businessId: user.uid,
            businessName: businessData.name,
            pickupLocation: businessData.address,
            zone: businessData.zone,
            destination: values.destination,
            notes: values.notes,
            status: 'pending',
            requestTime: serverTimestamp(),
            driverId: null,
            driverName: null,
            driverVehiclePlate: null,
        };

        addDocumentNonBlocking(collection(firestore, 'taxi_requests'), newRequest);
        
        toast({
            title: 'Solicitud enviada',
            description: 'Hemos notificado a los conductores cercanos.',
        });
        form.reset();
    }
    
    const openChat = (service: any) => {
        setSelectedService(service);
        setChattingServiceId(service.id);
    }

    if (isUserLoading || !businessData) {
        return (
            <div className="flex min-h-screen w-full items-center justify-center bg-zinc-100 dark:bg-zinc-950 p-4">
                <MobileFrame>
                    <div className="flex h-full w-full items-center justify-center">
                        <Loader2 className="h-8 w-8 animate-spin" />
                    </div>
                </MobileFrame>
            </div>
        )
    }

    return (
        <div className="flex min-h-screen w-full items-center justify-center bg-zinc-100 dark:bg-zinc-950 p-4">
            <MobileFrame>
                <div className="flex h-full w-full flex-col">
                    <header className="sticky top-0 z-10 flex h-16 shrink-0 items-center justify-between border-b bg-card px-4">
                        <div className="flex items-center gap-2">
                           <Building className="h-6 w-6 text-primary" />
                           <h1 className="text-lg font-semibold font-headline truncate">{businessData?.name || 'Negocio'}</h1>
                        </div>
                        <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon">
                                <Menu className="h-5 w-5" />
                                <span className="sr-only">Abrir menú</span>
                            </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                            <DropdownMenuLabel>Mi Cuenta</DropdownMenuLabel>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem>
                                <User className="mr-2 h-4 w-4" />
                                <span>Perfil de Negocio</span>
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={toggleDarkMode}>
                                {isDarkMode ? <Sun className="mr-2 h-4 w-4" /> : <Moon className="mr-2 h-4 w-4" />}
                                <span>{isDarkMode ? 'Modo Claro' : 'Modo Oscuro'}</span>
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem asChild>
                                <a href="/login">
                                <LogOut className="mr-2 h-4 w-4" />
                                <span>Cerrar Sesión</span>
                                </a>
                            </DropdownMenuItem>
                            </DropdownMenuContent>
                        </DropdownMenu>
                    </header>
                    <main className="flex-1 overflow-y-auto p-4 space-y-6">
                        <Card className="shadow-lg">
                            <CardHeader>
                                <CardTitle className="flex items-center gap-2 font-headline">
                                    <CarTaxiFront className="h-6 w-6" />
                                    Solicitar un Servicio
                                </CardTitle>
                                <CardDescription>
                                    Introduce la dirección de destino para pedir un taxi.
                                </CardDescription>
                            </CardHeader>
                            <CardContent>
                                <Form {...form}>
                                <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                                    <FormField
                                        control={form.control}
                                        name="destination"
                                        render={({ field }) => (
                                            <FormItem>
                                                <Label htmlFor="destination">Dirección de destino</Label>
                                                <Input id="destination" placeholder="Ej: Calle 10 # 43A-30" {...field} />
                                                <FormMessage />
                                            </FormItem>
                                        )}
                                    />
                                    <FormField
                                        control={form.control}
                                        name="notes"
                                        render={({ field }) => (
                                            <FormItem>
                                                <Label htmlFor="notes">Notas para el conductor (opcional)</Label>
                                                <Input id="notes" placeholder="Ej: Apartamento 501, preguntar por Ana" {...field} />
                                                <FormMessage />
                                            </FormItem>
                                        )}
                                    />
                                    <Button type="submit" className="w-full !mt-6" size="lg" disabled={form.formState.isSubmitting}>
                                        {form.formState.isSubmitting ? <Loader2 className="mr-2 h-5 w-5 animate-spin" /> : <Plus className="mr-2 h-5 w-5" />}
                                        Pedir Taxi
                                    </Button>
                                </form>
                                </Form>
                            </CardContent>
                        </Card>
                        
                        <Separator />

                        <div className="space-y-4">
                            <h2 className="text-lg font-semibold font-headline">Servicios Recientes</h2>
                            <div className="space-y-4">
                                {isLoadingRequests && <div className="text-center"><Loader2 className="h-6 w-6 animate-spin mx-auto" /></div>}
                                {taxiRequests && taxiRequests.map(service => {
                                    const isActive = ['accepted', 'arrived', 'started'].includes(service.status);
                                    return (
                                        <Card key={service.id} className={`shadow-sm ${isActive ? 'cursor-pointer hover:bg-muted/50' : ''}`} onClick={isActive ? () => openChat(service) : undefined}>
                                            <CardContent className="p-3 flex justify-between items-center">
                                                <div className="flex-1 pr-4">
                                                    <p className="text-sm font-medium truncate">{service.destination}</p>
                                                    <p className="text-xs text-muted-foreground flex items-center pt-1">
                                                        <Clock className="mr-1.5 h-3 w-3" />
                                                        {service.requestTime ? `hace ${formatDistanceToNow(service.requestTime.toDate(), { locale: es })}` : 'Ahora'}
                                                    </p>
                                                     { ['accepted', 'arrived', 'started'].includes(service.status) && service.driverName && (
                                                        <p className="text-xs text-primary font-medium flex items-center pt-1">
                                                            <CarTaxiFront className="mr-1.5 h-3 w-3" />
                                                            <span>{service.driverName} &bull; {service.driverVehiclePlate}</span>
                                                        </p>
                                                    )}
                                                </div>
                                                <div className="flex items-center gap-2">
                                                    <Badge variant={getStatusVariant(service.status)} className="whitespace-nowrap">
                                                        <div className="flex items-center gap-2">
                                                            {isActive && (
                                                                <span className="relative flex h-2 w-2">
                                                                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-current opacity-75"></span>
                                                                    <span className="relative inline-flex rounded-full h-2 w-2 bg-current"></span>
                                                                </span>
                                                            )}
                                                            <span>{getStatusText(service.status)}</span>
                                                        </div>
                                                    </Badge>
                                                    {isActive && <MessageSquare className="h-4 w-4 text-muted-foreground" />}
                                                </div>
                                            </CardContent>
                                        </Card>
                                    );
                                })}
                                {taxiRequests?.length === 0 && !isLoadingRequests &&(
                                    <p className="text-sm text-muted-foreground text-center py-8">No has solicitado servicios todavía.</p>
                                )}
                            </div>
                        </div>
                    </main>
                    <Sheet open={!!chattingServiceId} onOpenChange={(isOpen) => !isOpen && setChattingServiceId(null)}>
                        <SheetContent className="w-full p-0 flex flex-col" side="right">
                             <SheetHeader className="p-4 border-b">
                                <SheetTitle>Chat con Conductor</SheetTitle>
                                {selectedService && (
                                <SheetDescription className="truncate">
                                   Servicio a: {selectedService.destination}
                                </SheetDescription>
                                )}
                            </SheetHeader>
                            {chattingServiceId && <ChatWindow taxiRequestId={chattingServiceId} currentUserType="business" />}
                        </SheetContent>
                    </Sheet>
                </div>
            </MobileFrame>
        </div>
    );
}
