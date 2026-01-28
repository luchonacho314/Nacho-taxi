'use client';

import { useUser, useFirestore, updateDocumentNonBlocking, addDocumentNonBlocking } from '@/firebase';
import { collection, doc, serverTimestamp } from 'firebase/firestore';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { MessageSquare, CheckCircle, Navigation, XCircle } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import Link from 'next/link';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"

export function ActiveService({ service }: { service: any }) {
    const firestore = useFirestore();
    const { user } = useUser();
    const { toast } = useToast();

    const updateStatus = (serviceId: string, status: 'arrived' | 'started' | 'completed' | 'cancelled') => {
        if (!firestore || !user) return;
        
        const requestDocRef = doc(firestore, 'taxi_requests', serviceId);

        updateDocumentNonBlocking(requestDocRef, { status });

        let toastMessage = '';
        switch(status) {
            case 'arrived': toastMessage = 'Has llegado. El pasajero ha sido notificado.'; break;
            case 'started': toastMessage = '¡Buen viaje! El servicio ha comenzado.'; break;
            case 'completed': toastMessage = '¡Servicio Finalizado!'; break;
            case 'cancelled': toastMessage = 'Servicio Cancelado.'; break;
        }
        toast({ title: toastMessage });

        if (status === 'completed' || status === 'cancelled') {
            const historyColRef = collection(firestore, 'taxi_drivers', user.uid, 'service_history');
            addDocumentNonBlocking(historyColRef, {
                taxiRequestId: serviceId,
                status: status === 'completed' ? 'Finalizado' : 'Cancelado',
                completionTime: serverTimestamp(),
                pickupLocation: service.pickupLocation,
            });

            if (status === 'completed' && service.platformCommission > 0) {
                const transactionColRef = collection(firestore, 'taxi_drivers', user.uid, 'transactions');
                addDocumentNonBlocking(transactionColRef, {
                    date: serverTimestamp(),
                    description: `Comisión servicio #${serviceId.slice(0, 5)}`,
                    amount: -service.platformCommission, // a debit
                });
            }
        }
    };

    const openNavigation = (map: 'google' | 'waze') => {
        if (!service.pickupLocation) {
            toast({
                variant: 'destructive',
                title: 'Error de navegación',
                description: 'La dirección de recogida no está disponible.'
            });
            return;
        }
        const address = encodeURIComponent(service.pickupLocation);
        let url = '';
        if (map === 'google') {
            url = `https://www.google.com/maps/dir/?api=1&destination=${address}`;
        } else {
            url = `https://waze.com/ul?q=${address}`;
        }
        window.open(url, '_blank', 'noopener,noreferrer');
    };

    if (!service) {
        return null;
    }

    return (
         <Card className="border-primary shadow-lg animate-in fade-in duration-500">
            <CardHeader className="flex flex-row items-center justify-between">
                <div>
                    <CardTitle className="text-primary">Servicio en Curso</CardTitle>
                    <CardDescription>Tienes un servicio activo.</CardDescription>
                </div>
                <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon">
                            <Navigation className="h-5 w-5" />
                            <span className="sr-only">Navegar</span>
                        </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                         <DropdownMenuItem onSelect={() => openNavigation('google')}>
                            Google Maps
                        </DropdownMenuItem>
                        <DropdownMenuItem onSelect={() => openNavigation('waze')}>
                            Waze
                        </DropdownMenuItem>
                    </DropdownMenuContent>
                </DropdownMenu>
            </CardHeader>
            <CardContent className="space-y-4">
                <div>
                    <p className="text-sm font-semibold">Origen:</p>
                    <p>{service.pickupLocation}</p>
                </div>
                 <div>
                    <p className="text-sm font-semibold">Portería:</p>
                    <p>{service.businessName}</p>
                </div>
                 <div>
                    <p className="text-sm font-semibold">Pago:</p>
                    <p className="uppercase font-bold text-primary">{service.paymentMethod}</p>
                </div>

                <div className="flex gap-2 justify-center pt-4">
                    {service.status === 'accepted' && (
                        <Button className="flex-1" onClick={() => updateStatus(service.id, 'arrived')}>
                            <CheckCircle className="mr-2 h-4 w-4" />
                            He Llegado
                        </Button>
                    )}
                    {service.status === 'arrived' && (
                        <Button className="flex-1" onClick={() => updateStatus(service.id, 'started')}>
                            <Navigation className="mr-2 h-4 w-4" />
                            Iniciar Viaje
                        </Button>
                    )}
                    {service.status === 'started' && (
                        <Button className="flex-1" onClick={() => updateStatus(service.id, 'completed')}>
                            <CheckCircle className="mr-2 h-4 w-4" />
                            Finalizar Viaje
                        </Button>
                    )}
                </div>

                <div className="flex gap-2">
                    <Button asChild variant="outline" className="flex-1">
                        <Link href="/dashboard/messages">
                            <MessageSquare className="mr-2 h-4 w-4" />
                            Chat
                        </Link>
                    </Button>
                </div>
                 <Button variant="destructive" className="w-full" onClick={() => updateStatus(service.id, 'cancelled')}>
                    <XCircle className="mr-2 h-4 w-4" />
                    Cancelar
                </Button>
            </CardContent>
        </Card>
    );
}
