"use client";

import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Map } from 'lucide-react';

const ZONES = ['Norte', 'Sur', 'Este', 'Oeste', 'Centro', 'Laureles'];

export default function ZonasPage() {

    return (
        <div className="p-4 h-full flex flex-col space-y-6">
            <div className="space-y-1">
                <h1 className="text-2xl font-bold font-headline tracking-tight">Gestión de Zonas</h1>
                <p className="text-muted-foreground">Administra las zonas donde operan los conductores y porterías.</p>
            </div>

            <Card>
                <CardHeader>
                    <CardTitle>Zonas Actuales</CardTitle>
                    <CardDescription>
                        Esta es la lista de zonas disponibles en la aplicación. Próximamente podrás agregar, editar y eliminar zonas desde aquí.
                    </CardDescription>
                </CardHeader>
                <CardContent>
                    <div className="space-y-2">
                        {ZONES.map((zone) => (
                            <div key={zone} className="flex items-center gap-3 rounded-md border p-3">
                                <Map className="h-5 w-5 text-muted-foreground" />
                                <span className="font-medium">{zone}</span>
                            </div>
                        ))}
                    </div>
                </CardContent>
            </Card>
        </div>
    );
}
