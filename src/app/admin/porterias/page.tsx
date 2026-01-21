"use client";

import { useFirestore, useCollection, useMemoFirebase } from '@/firebase';
import { collection } from 'firebase/firestore';
import { Loader2 } from 'lucide-react';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ScrollArea } from '@/components/ui/scroll-area';

function BusinessesTable({ businesses, isLoading }: { businesses: any[], isLoading: boolean }) {
    if (isLoading) return <div className="flex justify-center items-center p-8 h-64"><Loader2 className="h-6 w-6 animate-spin" /></div>;
    if (!businesses || businesses.length === 0) return <p className="text-center text-muted-foreground p-8">No hay negocios registrados.</p>;
    
    return (
        <Table>
            <TableHeader>
                <TableRow>
                    <TableHead>Nombre</TableHead>
                    <TableHead>Dirección</TableHead>
                    <TableHead>Zona</TableHead>
                    <TableHead>Teléfono</TableHead>
                    <TableHead>Email</TableHead>
                </TableRow>
            </TableHeader>
            <TableBody>
                {businesses.map(biz => (
                    <TableRow key={biz.id}>
                        <TableCell className="font-medium">{biz.name}</TableCell>
                        <TableCell>{biz.address}</TableCell>
                        <TableCell>{biz.zone}</TableCell>
                        <TableCell>{biz.contactPhone}</TableCell>
                        <TableCell>{biz.email}</TableCell>
                    </TableRow>
                ))}
            </TableBody>
        </Table>
    )
}

export default function PorteriasPage() {
    const firestore = useFirestore();
    
    const businessesQuery = useMemoFirebase(() => firestore ? collection(firestore, 'businesses') : null, [firestore]);
    const { data: businesses, isLoading: isLoadingBusinesses } = useCollection(businessesQuery);

    return (
        <div className="p-4 h-full flex flex-col">
             <div className="space-y-1 mb-4">
                <h1 className="text-2xl font-bold font-headline tracking-tight">Gestión de Porterías</h1>
                <p className="text-muted-foreground">Lista de todas las porterías y negocios registrados.</p>
            </div>
            <ScrollArea className="flex-1">
                <BusinessesTable businesses={businesses || []} isLoading={isLoadingBusinesses} />
            </ScrollArea>
        </div>
    );
}
