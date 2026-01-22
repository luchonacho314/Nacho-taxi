"use client";

import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Wallet } from 'lucide-react';

export default function BilleteraPage() {

    return (
        <div className="p-4 h-full flex flex-col">
            <div className="flex-1 flex items-center justify-center">
                 <Card className="w-full max-w-md text-center">
                    <CardHeader>
                        <div className="mx-auto bg-muted rounded-full p-3 w-fit">
                            <Wallet className="h-8 w-8 text-muted-foreground" />
                        </div>
                        <CardTitle>Módulo en Construcción</CardTitle>
                        <CardDescription>La funcionalidad para gestionar la billetera del negocio se implementará aquí.</CardDescription>
                    </CardHeader>
                    <CardContent>
                        <p className="text-sm text-muted-foreground">Próximamente podrás ver un resumen de pagos, facturación y métodos de pago corporativos.</p>
                    </CardContent>
                </Card>
            </div>
        </div>
    );
}
