"use client";

import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { MessageSquare } from 'lucide-react';

export default function MensajesPage() {
    return (
        <div className="p-4 h-full flex flex-col">
             <div className="space-y-1 mb-4">
                <h1 className="text-2xl font-bold font-headline tracking-tight">Centro de Mensajes</h1>
                <p className="text-muted-foreground">Supervisión de la comunicación en la plataforma.</p>
            </div>
            <div className="flex flex-1 items-center justify-center">
                 <Card className="w-full max-w-md text-center">
                    <CardHeader>
                        <div className="mx-auto bg-muted rounded-full p-3 w-fit">
                            <MessageSquare className="h-8 w-8 text-muted-foreground" />
                        </div>
                        <CardTitle>Módulo en Construcción</CardTitle>
                        <CardDescription>La funcionalidad para supervisar las conversaciones entre conductores y porterías se implementará aquí.</CardDescription>
                    </CardHeader>
                    <CardContent>
                        <p className="text-sm text-muted-foreground">Próximamente podrás buscar y revisar los chats de servicios específicos para resolver disputas o hacer seguimiento.</p>
                    </CardContent>
                </Card>
            </div>
        </div>
    );
}
