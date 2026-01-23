
"use client";

import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';

export default function ConfiguracionPage() {

    return (
        <div className="p-4 h-full flex flex-col space-y-6">
            <div className="space-y-1">
                <h1 className="text-2xl font-bold font-headline tracking-tight">Configuración</h1>
                <p className="text-muted-foreground">Aquí puedes ver la configuración actual de la aplicación.</p>
            </div>

            <Card>
                <CardHeader>
                    <CardTitle>Logo de la Aplicación</CardTitle>
                    <CardDescription>
                        El logo de la aplicación es de texto. Para cambiar el texto o el estilo, por favor, pídemelo en el chat.
                    </CardDescription>
                </CardHeader>
                <CardContent className="flex flex-col items-center space-y-4">
                    <div className="relative flex h-32 w-32 items-center justify-center rounded-full border-4 border-foreground bg-muted">
                        <span className="font-logo text-3xl font-bold leading-none text-center">Nacho<br/>taxi</span>
                    </div>
                </CardContent>
            </Card>
        </div>
    );
}
