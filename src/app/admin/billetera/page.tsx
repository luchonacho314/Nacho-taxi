"use client";

import { useState, useEffect } from 'react';
import { useFirestore } from '@/firebase';
import { collection, getDocs, query, where } from 'firebase/firestore';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Loader2 } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { ScrollArea } from '@/components/ui/scroll-area';

// Helper to format currency
const formatCurrency = (value: number) => {
    return new Intl.NumberFormat('es-CO', { 
        style: 'currency', 
        currency: 'COP', 
        minimumFractionDigits: 0 
    }).format(value);
};

// Component for Drivers Wallet
function DriversWallet() {
    const firestore = useFirestore();
    const { toast } = useToast();
    const [driversWithBalance, setDriversWithBalance] = useState<any[]>([]);
    const [isLoading, setIsLoading] = useState(true);

    useEffect(() => {
        if (!firestore) return;

        const fetchDriversData = async () => {
            setIsLoading(true);
            try {
                const driversSnapshot = await getDocs(collection(firestore, 'taxi_drivers'));
                const driversData = driversSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));

                const driversWithBalancePromises = driversData.map(async (driver) => {
                    const transactionsSnapshot = await getDocs(collection(firestore, `taxi_drivers/${driver.id}/transactions`));
                    const balance = transactionsSnapshot.docs.reduce((acc, doc) => acc + (doc.data().amount || 0), 0);
                    return { ...driver, balance };
                });

                const resolvedDrivers = await Promise.all(driversWithBalancePromises);
                setDriversWithBalance(resolvedDrivers);
            } catch (error: any) {
                console.error("Error fetching drivers wallet data:", error);
                toast({
                    variant: "destructive",
                    title: "Error al cargar billeteras de conductores",
                    description: error.message,
                });
            } finally {
                setIsLoading(false);
            }
        };

        fetchDriversData();
    }, [firestore, toast]);

    if (isLoading) {
        return <div className="flex justify-center items-center p-8 h-64"><Loader2 className="h-6 w-6 animate-spin" /></div>;
    }

    return (
        <ScrollArea className="h-[400px]">
            <Table>
                <TableHeader>
                    <TableRow>
                        <TableHead>Conductor</TableHead>
                        <TableHead className="text-right">Saldo Actual</TableHead>
                    </TableRow>
                </TableHeader>
                <TableBody>
                    {driversWithBalance.map(driver => (
                        <TableRow key={driver.id}>
                            <TableCell className="font-medium">{driver.name}</TableCell>
                            <TableCell className="text-right font-mono">{formatCurrency(driver.balance)}</TableCell>
                        </TableRow>
                    ))}
                </TableBody>
            </Table>
        </ScrollArea>
    );
}

// Component for Businesses Wallet
function BusinessesWallet() {
    const firestore = useFirestore();
    const { toast } = useToast();
    const [businessesWithBalance, setBusinessesWithBalance] = useState<any[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const SERVICE_COMMISSION = 900;

    useEffect(() => {
        if (!firestore) return;

        const fetchBusinessesData = async () => {
            setIsLoading(true);
            try {
                const businessesSnapshot = await getDocs(collection(firestore, 'businesses'));
                const businessesData = businessesSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));

                const requestsSnapshot = await getDocs(query(collection(firestore, 'taxi_requests'), where('status', '==', 'completed')));
                
                const businessServiceCounts = requestsSnapshot.docs.reduce((acc, doc) => {
                    const businessId = doc.data().businessId;
                    if (businessId) {
                        acc[businessId] = (acc[businessId] || 0) + 1;
                    }
                    return acc;
                }, {} as Record<string, number>);

                const businessesWithBalanceData = businessesData.map(biz => ({
                    ...biz,
                    balance: (businessServiceCounts[biz.id] || 0) * SERVICE_COMMISSION
                }));
                
                setBusinessesWithBalance(businessesWithBalanceData);
            } catch (error: any) {
                console.error("Error fetching businesses wallet data:", error);
                toast({
                    variant: "destructive",
                    title: "Error al cargar billeteras de porterías",
                    description: error.message,
                });
            } finally {
                setIsLoading(false);
            }
        };

        fetchBusinessesData();
    }, [firestore, toast]);
    
    if (isLoading) {
        return <div className="flex justify-center items-center p-8 h-64"><Loader2 className="h-6 w-6 animate-spin" /></div>;
    }

    return (
        <ScrollArea className="h-[400px]">
            <Table>
                <TableHeader>
                    <TableRow>
                        <TableHead>Portería</TableHead>
                        <TableHead className="text-right">Saldo Acumulado</TableHead>
                    </TableRow>
                </TableHeader>
                <TableBody>
                    {businessesWithBalance.map(biz => (
                        <TableRow key={biz.id}>
                            <TableCell className="font-medium">{biz.name}</TableCell>
                            <TableCell className="text-right font-mono">{formatCurrency(biz.balance)}</TableCell>
                        </TableRow>
                    ))}
                </TableBody>
            </Table>
        </ScrollArea>
    );
}


export default function BilleteraPage() {

    return (
        <div className="p-4 h-full flex flex-col">
             <div className="space-y-1 mb-4">
                <h1 className="text-2xl font-bold font-headline tracking-tight">Billetera y Transacciones</h1>
                <p className="text-muted-foreground">Gestión de saldos y transacciones de la plataforma.</p>
            </div>
            <Tabs defaultValue="conductores" className="flex-1 flex flex-col">
                <TabsList className="grid w-full grid-cols-2">
                    <TabsTrigger value="conductores">Conductores</TabsTrigger>
                    <TabsTrigger value="porterias">Porterías</TabsTrigger>
                </TabsList>
                <TabsContent value="conductores" className="flex-1 mt-4 overflow-hidden">
                    <Card className="h-full flex flex-col">
                        <CardHeader>
                            <CardTitle>Billeteras de Conductores</CardTitle>
                            <CardDescription>Saldos disponibles en las cuentas de los conductores para tomar servicios.</CardDescription>
                        </CardHeader>
                        <CardContent className="flex-1 overflow-hidden">
                            <DriversWallet />
                        </CardContent>
                    </Card>
                </TabsContent>
                <TabsContent value="porterias" className="flex-1 mt-4 overflow-hidden">
                    <Card className="h-full flex flex-col">
                        <CardHeader>
                            <CardTitle>Billeteras de Porterías</CardTitle>
                            <CardDescription>Saldos acumulados por las porterías por servicios finalizados.</CardDescription>
                        </CardHeader>
                        <CardContent className="flex-1 overflow-hidden">
                            <BusinessesWallet />
                        </CardContent>
                    </Card>
                </TabsContent>
            </Tabs>
        </div>
    );
}