"use client";

import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useToast } from '@/hooks/use-toast';
import { Upload, Image as ImageIcon, Loader2 } from 'lucide-react';
import Image from 'next/image';

export default function ConfiguracionPage() {
    const { toast } = useToast();
    const [logoPreview, setLogoPreview] = useState<string | null>('https://picsum.photos/seed/logo/200/200'); // Placeholder
    const [isUploading, setIsUploading] = useState(false);

    const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        if (file) {
            if (file.size > 2 * 1024 * 1024) { // 2MB limit
                toast({
                    variant: "destructive",
                    title: "Archivo demasiado grande",
                    description: "Por favor, sube una imagen de menos de 2MB.",
                });
                return;
            }
            const reader = new FileReader();
            reader.onloadend = () => {
                setLogoPreview(reader.result as string);
            };
            reader.readAsDataURL(file);
        }
    };

    const handleSaveLogo = () => {
        if (!logoPreview) {
            toast({
                variant: "destructive",
                title: "No hay logo para guardar",
                description: "Por favor, selecciona un archivo de imagen.",
            });
            return;
        }

        setIsUploading(true);
        // Placeholder for actual upload logic (e.g., to Firebase Storage)
        setTimeout(() => {
            setIsUploading(false);
            toast({
                title: "Logo Actualizado",
                description: "El logo de la aplicación ha sido guardado. (Simulación)",
            });
        }, 1500);
    };

    return (
        <div className="p-4 h-full flex flex-col space-y-6">
            <div className="space-y-1">
                <h1 className="text-2xl font-bold font-headline tracking-tight">Configuración</h1>
                <p className="text-muted-foreground">Personaliza la apariencia y el comportamiento de la aplicación.</p>
            </div>

            <Card>
                <CardHeader>
                    <CardTitle>Logo de la Aplicación</CardTitle>
                    <CardDescription>Este logo aparecerá en el inicio de sesión y en otras partes clave de la aplicación.</CardDescription>
                </CardHeader>
                <CardContent className="flex flex-col items-center space-y-4">
                    <div className="relative w-32 h-32 rounded-full border-4 border-dashed border-muted-foreground/30 flex items-center justify-center bg-muted/50">
                        {logoPreview ? (
                            <Image
                                src={logoPreview}
                                alt="Vista previa del logo"
                                layout="fill"
                                objectFit="cover"
                                className="rounded-full"
                            />
                        ) : (
                            <ImageIcon className="h-12 w-12 text-muted-foreground" />
                        )}
                    </div>
                    
                    <div className="grid w-full max-w-sm items-center gap-1.5">
                         <label htmlFor="logo-upload" className="w-full">
                            <Button asChild className="w-full cursor-pointer">
                                <span>
                                    <Upload className="mr-2 h-4 w-4" />
                                    Cambiar Logo
                                </span>
                            </Button>
                            <Input id="logo-upload" type="file" accept="image/png, image/jpeg, image/webp" className="sr-only" onChange={handleFileChange} />
                         </label>
                    </div>

                    <Button onClick={handleSaveLogo} disabled={isUploading || !logoPreview} className="w-full max-w-sm">
                        {isUploading ? (
                            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        ) : null}
                        Guardar Logo
                    </Button>

                </CardContent>
            </Card>
        </div>
    );
}
