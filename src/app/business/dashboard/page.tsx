
"use client";

import { useState, useEffect } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import * as z from "zod";
import { formatDistanceToNow } from 'date-fns';
import { es } from 'date-fns/locale';
import { collection, query, where, serverTimestamp, orderBy, getDocs } from 'firebase/firestore';
import { Building, Clock, LogOut, Moon, Sun, Menu, User, CarTaxiFront, Plus, Loader2, MessageSquare } from 'lucide-react';

import { useUser, useFirestore, addDocumentNonBlocking } from '@/firebase';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { MobileFrame } from '@/components/ui/mobile-frame';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { useDriver } from "@/context/DriverContext";
import { Badge } from "@/components/ui/badge";
import { Form, FormControl, FormField, FormItem, FormMessage } from "@/components/ui/form";
import { useToast } from "@/hooks/use-toast";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import { ChatWindow } from "@/components/chat/chat-window";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

const formSchema = z.object({
  paymentMethod: z.string({
    required_error: "Por favor selecciona un método de pago.",
  }),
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
        case 'pending': return 'Buscando';
        case 'accepted': return 'Aceptado';
        case 'arrived': return 'Ha llegado';
        case 'started': return 'En curso';
        case 'cancelled': return 'Cancelado';
        default: return status;
    }
}

export default function BusinessDashboardPage() {
    const { isDarkMode, toggleDarkMode, businessData } = useDriver();
    const { user, isUserLoading } = useUser();
    const firestore = useFirestore();
    const { toast } = useToast();
    const [chattingServiceId, setChattingServiceId] = useState<string | null>(null);
    const [selectedService, setSelectedService] = useState<any | null>(null);
    
    const [taxiRequests, setTaxiRequests] = useState<any[]>([]);
    const [isLoadingRequests, setIsLoadingRequests] = useState(true);

    useEffect(() => {
        if (!user || !firestore) return;

        const fetchRequests = async () => {
            setIsLoadingRequests(true);
            try {
                const q = query(
                    collection(firestore, 'taxi_requests'),
                    where('businessId', '==', user.uid),
                    orderBy('requestTime', 'desc')
                );
                const querySnapshot = await getDocs(q);
                const requests = querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
                setTaxiRequests(requests);
            } catch (error: any) {
                console.error("Error fetching taxi requests:", error);
                toast({
                    variant: "destructive",
                    title: "Error al cargar servicios",
                    description: "No se pudieron cargar tus solicitudes. Por favor, revisa tu conexión e inténtalo de nuevo.",
                });
            } finally {
                setIsLoadingRequests(false);
            }
        };

        fetchRequests();
    }, [user, firestore, toast]);


    const form = useForm<z.infer<typeof formSchema>>({
        resolver: zodResolver(formSchema),
        defaultValues: {
          paymentMethod: "Efectivo",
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
            paymentMethod: values.paymentMethod,
            status: 'pending',
            requestTime: serverTimestamp(),
            driverId: null,
            driverName: null,
            driverVehiclePlate: null,
        };
        
        // Optimistic UI update
        const optimisticRequest = {
            ...newRequest,
            id: `local-${Date.now()}`, // temp local ID
            requestTime: new Date(), // use local date for optimistic display
        };
        setTaxiRequests(prev => [optimisticRequest, ...prev]);


        addDocumentNonBlocking(collection(firestore, 'taxi_requests'), newRequest);
        
        toast({
            title: 'Buscando conductor...',
            description: 'Hemos notificado a los conductores cercanos.',
        });
    }
    
    const openChat = (service: any) => {
        setSelectedService(service);
        setChattingServiceId(service.id);
    }
    
    const getTimeAgo = (service: any) => {
        if (!service.requestTime) return 'Ahora';
        // Firestore timestamps have a toDate() method, optimistic ones are JS Dates
        const date = service.requestTime.toDate ? service.requestTime.toDate() : service.requestTime;
        return `hace ${formatDistanceToNow(date, { locale: es })}`;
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
                                <CardTitle className="flex items-center gap-2 font-headline font-bold">
                                    <CarTaxiFront className="h-6 w-6" />
                                    Nacho taxi
                                </CardTitle>
                            </CardHeader>
                            <CardContent>
                                <Form {...form}>
                                <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                                    <FormField
                                        control={form.control}
                                        name="paymentMethod"
                                        render={({ field }) => (
                                            <FormItem>
                                                <Label>Método de Pago</Label>
                                                <Select onValueChange={field.onChange} defaultValue={field.value}>
                                                    <FormControl>
                                                        <SelectTrigger>
                                                            <SelectValue />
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
                                    <Button type="submit" className="w-full !mt-6" size="lg">
                                        <Plus className="mr-2 h-5 w-5" />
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
                                    if (service.status === 'pending') {
                                        return (
                                            <Card key={service.id} className="shadow-sm border-primary/50 bg-card">
                                                <CardContent className="p-4 flex flex-col items-center justify-center text-center space-y-3">
                                                    <div className="relative flex h-16 w-16 items-center justify-center">
                                                        <div className="absolute h-full w-full rounded-full bg-primary/20 animate-ping"></div>
                                                        <div className="absolute h-3/4 w-3/4 rounded-full bg-primary/40 animate-ping [animation-delay:0.5s]"></div>
                                                        <CarTaxiFront className="h-8 w-8 text-primary" />
                                                    </div>
                                                    <p className="font-semibold text-lg text-primary">Buscando Taxi</p>
                                                    <p className="text-xs text-muted-foreground">
                                                        {getTimeAgo(service)}
                                                    </p>
                                                </CardContent>
                                            </Card>
                                        );
                                    }
                                    
                                    const isActive = ['accepted', 'arrived', 'started'].includes(service.status);
                                    return (
                                        <Card key={service.id} className={`shadow-sm ${isActive ? 'cursor-pointer hover:bg-muted/50' : ''}`} onClick={isActive ? () => openChat(service) : undefined}>
                                            <CardContent className="p-3 flex justify-between items-center">
                                                <div className="flex-1 pr-4">
                                                    <p className="text-sm font-medium truncate">Pago: {service.paymentMethod}</p>
                                                    <p className="text-xs text-muted-foreground flex items-center pt-1">
                                                        <Clock className="mr-1.5 h-3 w-3" />
                                                        {getTimeAgo(service)}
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
                                   Servicio desde: {selectedService.pickupLocation}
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
