
"use client";

import { useMemo, useState, useEffect } from 'react';
import { useUser, useFirestore, updateDocumentNonBlocking, useDoc, useMemoFirebase } from '@/firebase';
import { collection, query, where, getDocs, doc, serverTimestamp, onSnapshot, writeBatch } from 'firebase/firestore';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Wallet, Loader2, CheckCircle2, XCircle, Clock, Banknote, Edit, Save, X as XIcon, Send, Eye, EyeOff } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Separator } from '@/components/ui/separator';

const SERVICE_COMMISSION = 900;

function StatCard({ title, value, icon: Icon, isLoading }: { title: string, value: string | number, icon: React.ElementType, isLoading: boolean }) {
    return (
        <Card className="flex-1">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">{title}</CardTitle>
                <Icon className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
                {isLoading ? (
                    <Loader2 className="h-6 w-6 animate-spin" />
                ) : (
                    <div className="text-2xl font-bold">{value}</div>
                )}
            </CardContent>
        </Card>
    )
}

const InfoItem = ({ label, value }: { label: string, value: string | undefined }) => (
    <div className="flex justify-between items-center py-2">
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className="font-medium text-sm break-words">{value || 'No establecido'}</p>
    </div>
  );

export default function BilleteraPage() {
    const { user } = useUser();
    const firestore = useFirestore();
    const businessDocRef = useMemoFirebase(() => user ? doc(firestore, 'businesses', user.uid) : null, [firestore, user]);
    const { data: businessData } = useDoc(businessDocRef);

    const { toast } = useToast();
    const [services, setServices] = useState<any[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [isEditing, setIsEditing] = useState(false);
    const [isSaving, setIsSaving] = useState(false);
    const [statsVisible, setStatsVisible] = useState(false);
    const [paymentDetailsVisible, setPaymentDetailsVisible] = useState(false);
    const [hasPendingPayout, setHasPendingPayout] = useState(false);
    
    const [formData, setFormData] = useState({
        bankAccount: '',
        bankName: '',
        accountHolder: '',
        accountType: '',
    });

    useEffect(() => {
        if (businessData) {
          setFormData({
            bankAccount: businessData.bankAccount || '',
            bankName: businessData.bankName || '',
            accountHolder: businessData.accountHolder || '',
            accountType: businessData.accountType || '',
          });
        }
      }, [businessData]);

    useEffect(() => {
        if (!user || !firestore) return;

        setIsLoading(true);
        const q = query(collection(firestore, 'taxi_requests'), where('businessId', '==', user.uid));
        
        const unsubscribeServices = onSnapshot(q, (querySnapshot) => {
            const servicesData = querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
            setServices(servicesData);
            setIsLoading(false);
        }, (error) => {
            console.error("Error fetching wallet data:", error);
            toast({
                variant: "destructive",
                title: "Error al cargar la billetera",
                description: "No se pudieron cargar los datos. Por favor, revisa los permisos de la base de datos.",
            });
            setIsLoading(false);
        });

        const pendingPayoutQuery = query(
            collection(firestore, 'payout_requests'),
            where('businessId', '==', user.uid),
            where('status', '==', 'pending')
        );

        const unsubscribePayouts = onSnapshot(pendingPayoutQuery, (snapshot) => {
            setHasPendingPayout(!snapshot.empty);
        });


        // Cleanup subscription on unmount
        return () => {
            unsubscribeServices();
            unsubscribePayouts();
        }
    }, [user, firestore, toast]);

    const stats = useMemo(() => {
        if (!services) {
            return {
                completed: 0,
                cancelled: 0,
                inProgress: 0,
                totalBalance: 0,
            };
        }
    
        const unpaidCompletedServices = services.filter(s => s.status === 'completed' && !s.payoutRequestId);
    
        const cancelled = services.filter(s => s.status === 'cancelled').length;
        const inProgress = services.filter(s => ['accepted', 'arrived', 'started'].includes(s.status)).length;
        
        const totalBalance = unpaidCompletedServices.reduce((acc, service) => {
            const fee = service.gateFee ?? (businessData?.gateFee ?? SERVICE_COMMISSION);
            return acc + fee;
        }, 0);
    
        return {
            completed: unpaidCompletedServices.length,
            cancelled,
            inProgress,
            totalBalance,
        };
    }, [services, businessData]);

    const formattedBalance = new Intl.NumberFormat('es-CO', { 
        style: 'currency', 
        currency: 'COP', 
        minimumFractionDigits: 0 
    }).format(stats.totalBalance);

    const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const { name, value } = e.target;
        setFormData(prev => ({ ...prev, [name]: value }));
    };

    const handleSelectChange = (name: string, value: string) => {
        setFormData(prev => ({ ...prev, [name]: value }));
    };

    const handleSave = () => {
        if (!user || !firestore) return;
        setIsSaving(true);
        
        const businessDocRef = doc(firestore, 'businesses', user.uid);
        updateDocumentNonBlocking(businessDocRef, formData);
        
        toast({
          title: 'Datos bancarios actualizados',
          description: 'Tu información de pago ha sido guardada.',
        });
        
        setIsSaving(false);
        setIsEditing(false);
      };
      
      const handleCancel = () => {
          if (businessData) {
            setFormData({
                bankAccount: businessData.bankAccount || '',
                bankName: businessData.bankName || '',
                accountHolder: businessData.accountHolder || '',
                accountType: businessData.accountType || '',
            });
          }
          setIsEditing(false);
      };

      const handleRequestPayout = async () => {
        if (stats.totalBalance <= 0) {
            toast({
                variant: 'destructive',
                title: 'Saldo Insuficiente',
                description: 'No tienes saldo acumulado para solicitar un pago.',
            });
            return;
        }
        if (hasPendingPayout) {
            toast({
                variant: 'destructive',
                title: 'Solicitud Pendiente',
                description: 'Ya tienes una solicitud de pago en proceso.',
            });
            return;
        }
        if (!user || !firestore || !businessData) return;

        setIsSaving(true);
        
        try {
            const servicesToPayQuery = query(
                collection(firestore, 'taxi_requests'),
                where('businessId', '==', user.uid),
                where('status', '==', 'completed'),
                where('payoutRequestId', '==', null)
            );
            const servicesSnapshot = await getDocs(servicesToPayQuery);

            if (servicesSnapshot.empty) {
                toast({
                    variant: 'destructive',
                    title: 'Sin saldo',
                    description: 'No hay servicios completados para solicitar pago.',
                });
                setIsSaving(false);
                return;
            }

            const batch = writeBatch(firestore);
            const payoutRequestRef = doc(collection(firestore, 'payout_requests'));
            const newPayoutId = payoutRequestRef.id;

            servicesSnapshot.forEach(serviceDoc => {
                batch.update(doc(firestore, 'taxi_requests', serviceDoc.id), { payoutRequestId: newPayoutId });
            });

            const payoutRequestData = {
                id: newPayoutId,
                businessId: user.uid,
                businessName: businessData.name,
                amount: stats.totalBalance,
                status: 'pending',
                requestTime: serverTimestamp()
            };
            batch.set(payoutRequestRef, payoutRequestData);

            await batch.commit();

            // Optimistic update to clear balance immediately
            setServices(currentServices => 
                currentServices.map(s => {
                    const wasPaidOut = servicesSnapshot.docs.some(paidDoc => paidDoc.id === s.id);
                    if (wasPaidOut) {
                        return { ...s, payoutRequestId: newPayoutId };
                    }
                    return s;
                })
            );

            toast({
                title: 'Solicitud de Pago Enviada',
                description: 'Tu saldo ha sido reiniciado y el administrador ha sido notificado.',
            });

        } catch (error: any) {
            console.error("Error requesting payout:", error);
            toast({
                variant: "destructive",
                title: "Error al solicitar el pago",
                description: error.message || "No se pudo completar la operación.",
            });
        } finally {
            setIsSaving(false);
        }
    };

    return (
        <div className="p-4 h-full flex flex-col space-y-6">
            <Card className="shadow-lg text-center">
              <CardHeader>
                <CardDescription>Saldo Acumulado</CardDescription>
                <CardTitle className="text-4xl font-bold font-headline tracking-tighter">
                  {isLoading ? <Loader2 className="h-8 w-8 animate-spin mx-auto" /> : formattedBalance}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-xs text-muted-foreground">Acumulas ${businessData?.gateFee ?? SERVICE_COMMISSION} por cada servicio finalizado.</p>
              </CardContent>
            </Card>

            <Card>
                <CardHeader>
                    <CardTitle>Solicitar Pago</CardTitle>
                    <CardDescription>
                        Una vez que solicites el pago, el administrador será notificado para procesar la transferencia a tu cuenta registrada.
                    </CardDescription>
                </CardHeader>
                <CardContent>
                    <Button
                        className="w-full"
                        onClick={handleRequestPayout}
                        disabled={stats.totalBalance <= 0 || isLoading || hasPendingPayout || isSaving}
                        size="lg"
                    >
                        {isSaving ? (
                            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        ) : hasPendingPayout ? (
                            <>
                                <Clock className="mr-2 h-4 w-4" />
                                Solicitud Pendiente
                            </>
                        ) : (
                            <>
                                <Send className="mr-2 h-4 w-4" />
                                Solicitar Pago
                            </>
                        )}
                    </Button>
                </CardContent>
            </Card>

            <Card>
                <CardHeader className="flex flex-row items-start justify-between">
                    <div>
                        <CardTitle>Resumen de Servicios</CardTitle>
                        <CardDescription>Estadísticas de tus solicitudes.</CardDescription>
                    </div>
                    <Button variant="ghost" size="icon" onClick={() => setStatsVisible(!statsVisible)} className="h-8 w-8 flex-shrink-0">
                        {statsVisible ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                        <span className="sr-only">{statsVisible ? 'Ocultar' : 'Mostrar'} estadísticas</span>
                    </Button>
                </CardHeader>
                {statsVisible && (
                    <CardContent className="space-y-4 animate-in fade-in duration-300">
                        <div className="flex flex-row gap-4">
                            <StatCard 
                                title="Finalizados (sin pagar)" 
                                value={stats.completed} 
                                icon={CheckCircle2}
                                isLoading={isLoading} 
                            />
                            <StatCard 
                                title="Cancelados" 
                                value={stats.cancelled} 
                                icon={XCircle}
                                isLoading={isLoading}
                            />
                        </div>
                        <StatCard 
                            title="En Curso" 
                            value={stats.inProgress} 
                            icon={Clock}
                            isLoading={isLoading}
                        />
                    </CardContent>
                )}
            </Card>
             <Card className="shadow-sm relative">
                <CardHeader className="flex flex-row items-start justify-between">
                    <div>
                        <CardTitle className="flex items-center gap-2">
                            <Banknote className="h-5 w-5" />
                            Mis Datos de Pago
                        </CardTitle>
                        <CardDescription>Información para recibir tus pagos.</CardDescription>
                    </div>
                    <div className="flex items-center gap-1">
                        {paymentDetailsVisible && !isEditing && (
                            <Button variant="ghost" size="icon" className="h-8 w-8 flex-shrink-0" onClick={() => setIsEditing(true)}>
                                <Edit className="h-4 w-4" />
                                <span className="sr-only">Editar Datos</span>
                            </Button>
                        )}
                        <Button variant="ghost" size="icon" onClick={() => setPaymentDetailsVisible(!paymentDetailsVisible)} className="h-8 w-8 flex-shrink-0">
                            {paymentDetailsVisible ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                            <span className="sr-only">{paymentDetailsVisible ? 'Ocultar' : 'Mostrar'} datos de pago</span>
                        </Button>
                    </div>
                </CardHeader>
                
                {paymentDetailsVisible && (
                    <CardContent className="animate-in fade-in duration-300">
                        {isEditing ? (
                            <form className="space-y-4">
                                <div className="space-y-1">
                                    <Label htmlFor="accountHolder">Nombre del Titular</Label>
                                    <Input id="accountHolder" name="accountHolder" value={formData.accountHolder} onChange={handleInputChange} />
                                </div>
                                <div className="space-y-1">
                                    <Label htmlFor="bankName">Entidad Bancaria</Label>
                                    <Input id="bankName" name="bankName" value={formData.bankName} onChange={handleInputChange} />
                                </div>
                                <div className="space-y-1">
                                    <Label htmlFor="bankAccount">Número de Cuenta</Label>
                                    <Input id="bankAccount" name="bankAccount" value={formData.bankAccount} onChange={handleInputChange} />
                                </div>
                                <div className="space-y-1">
                                    <Label htmlFor="accountType">Tipo de Cuenta</Label>
                                    <Select name="accountType" value={formData.accountType} onValueChange={(value) => handleSelectChange('accountType', value)}>
                                        <SelectTrigger>
                                            <SelectValue placeholder="Selecciona un tipo" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="Ahorros">Ahorros</SelectItem>
                                            <SelectItem value="Corriente">Corriente</SelectItem>
                                        </SelectContent>
                                    </Select>
                                </div>
                                <div className="flex gap-2 pt-4">
                                    <Button type="button" variant="outline" className="w-full" onClick={handleCancel} disabled={isSaving}>
                                        <XIcon className="mr-2 h-4 w-4" />
                                        Cancelar
                                    </Button>
                                    <Button type="button" className="w-full" onClick={handleSave} disabled={isSaving}>
                                        {isSaving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
                                        Guardar
                                    </Button>
                                </div>
                            </form>
                        ) : (
                            <>
                            <Separator className="my-4"/>
                            <div className="divide-y">
                                <InfoItem label="Nombre del Titular" value={businessData?.accountHolder} />
                                <InfoItem label="Entidad Bancaria" value={businessData?.bankName} />
                                <InfoItem label="Número de Cuenta" value={businessData?.bankAccount} />
                                <InfoItem label="Tipo de Cuenta" value={businessData?.accountType} />
                            </div>
                            </>
                        )}
                    </CardContent>
                )}
            </Card>
        </div>
    );

    
