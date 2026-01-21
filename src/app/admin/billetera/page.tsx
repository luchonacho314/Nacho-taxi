"use client";

import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Wallet } from 'lucide-react';

export default function BilleteraPage() {

    return (
        <div className="p-4 h-full flex flex-col">
             <div className="space-y-1 mb-4">
                <h1 className="text-2xl font-bold font-headline tracking-tight">Billetera y Transacciones</h1>
                <p className="text-muted-foreground">Gestión de saldos y transacciones de la plataforma.</p>
            </div>
            <div className="flex flex-1 items-center justify-center">
                 <Card className="w-full max-w-md text-center">
                    <CardHeader>
                        <div className="mx-auto bg-muted rounded-full p-3 w-fit">
                            <Wallet className="h-8 w-8 text-muted-foreground" />
                        </div>
                        <CardTitle>Módulo en Construcción</CardTitle>
                        <CardDescription>La funcionalidad para gestionar las billeteras de los conductores y las transacciones de la plataforma se implementará aquí.</CardDescription>
                    </CardHeader>
                    <CardContent>
                        <p className="text-sm text-muted-foreground">Próximamente podrás ver un resumen de todas las transacciones, recargas y cobros por servicio.</p>
                    </CardContent>
                </Card>
            </div>
        </div>
    );
}
