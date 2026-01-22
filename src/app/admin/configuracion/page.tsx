"use client";

import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Link as LinkIcon, Image as ImageIcon } from 'lucide-react';
import Image from 'next/image';
import { AppConfig } from '@/lib/config';

export default function ConfiguracionPage() {
    const displayLogo = AppConfig.logoUrl || 'https://picsum.photos/seed/logo/200/200';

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
                        Para cambiar el logo de la aplicación, por favor, pídeme que lo haga en el chat proporcionando la nueva URL de la imagen.
                        Por ejemplo: "Cambia el logo a esta URL: https://..."
                    </CardDescription>
                </CardHeader>
                <CardContent className="flex flex-col items-center space-y-4">
                    <div className="relative w-32 h-32 rounded-full border-4 border-dashed border-muted-foreground/30 flex items-center justify-center bg-muted/50">
                        {displayLogo ? (
                            <Image
                                src={displayLogo}
                                alt="Vista previa del logo"
                                width={128}
                                height={128}
                                className="rounded-full object-cover"
                                unoptimized
                            />
                        ) : (
                            <ImageIcon className="h-12 w-12 text-muted-foreground" />
                        )}
                    </div>
                    
                    <div className="grid w-full max-w-sm items-center gap-1.5">
                         <div className="relative">
                            <LinkIcon className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                            <p className="pl-10 text-sm text-muted-foreground truncate w-full bg-muted p-2 rounded-md">
                                {displayLogo}
                            </p>
                         </div>
                    </div>
                </CardContent>
            </Card>
        </div>
    );
}
