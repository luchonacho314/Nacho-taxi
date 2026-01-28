
'use client';

import { useUser, useFirestore, updateDocumentNonBlocking, addDocumentNonBlocking } from '@/firebase';
import { collection, doc, serverTimestamp } from 'firebase/firestore';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { MessageSquare, CheckCircle, Navigation, XCircle } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import Link from 'next/link';

export function ActiveService({ service }: { service: any }) {
    const firestore = useFirestore();
    const { user } = useUser();
    const { toast } = useToast();

    const updateStatus = (serviceId: string, status: 'arrived' | 'started' | 'completed' | 'cancelled') => {
        if (!firestore || !user) return;
        
        const requestDocRef = doc(firestore, 'taxi_requests', serviceId);

        const dataToUpdate: { status: string; cancelledBy?: string; } = { status };
        if (status === 'cancelled') {
            dataToUpdate.cancelledBy = 'driver';
        }

        updateDocumentNonBlocking(requestDocRef, dataToUpdate);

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

    if (!service) {
        return null;
    }

    return (
         <Card className="border-primary shadow-lg animate-in fade-in duration-500">
            <CardHeader>
                <CardTitle className="text-primary">Servicio en Curso</CardTitle>
                <CardDescription>Tienes un servicio activo. Dirígete al punto de recogida.</CardDescription>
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
                    <p>{service.paymentMethod}</p>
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
                     <Button variant="destructive" className="flex-1" onClick={() => updateStatus(service.id, 'cancelled')}>
                        <XCircle className="mr-2 h-4 w-4" />
                        Cancelar
                    </Button>
                </div>
            </CardContent>
        </Card>
    );
}
