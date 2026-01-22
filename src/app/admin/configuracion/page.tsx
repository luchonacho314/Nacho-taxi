"use client";

import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useToast } from '@/hooks/use-toast';
import { Link as LinkIcon, Image as ImageIcon, Loader2, Save } from 'lucide-react';
import Image from 'next/image';
import { useFirestore, useDoc, useMemoFirebase, setDocumentNonBlocking } from '@/firebase';
import { doc } from 'firebase/firestore';

export default function ConfiguracionPage() {
    const { toast } = useToast();
    const [logoUrl, setLogoUrl] = useState<string>('');
    const [isSaving, setIsSaving] = useState(false);
    
    const firestore = useFirestore();
    
    const configDocRef = useMemoFirebase(() => firestore ? doc(firestore, 'app_config', 'settings') : null, [firestore]);
    const { data: configData, isLoading: isLoadingConfig } = useDoc(configDocRef);
    
    useEffect(() => {
        if (configData?.logoUrl) {
            setLogoUrl(configData.logoUrl);
        } else if (!isLoadingConfig && !configData?.logoUrl) {
            setLogoUrl('');
        }
    }, [configData, isLoadingConfig]);

    const handleSaveUrl = async () => {
        if (!logoUrl || !firestore) {
            toast({
                variant: "destructive",
                title: "URL no válida",
                description: "Por favor, pega una URL de imagen válida.",
            });
            return;
        }

        if (!logoUrl.startsWith('http')) {
            toast({
                variant: "destructive",
                title: "URL no válida",
                description: "La URL debe empezar con http:// o https://",
            });
            return;
        }

        setIsSaving(true);
        try {
            const configDocRef = doc(firestore, 'app_config', 'settings');
            setDocumentNonBlocking(configDocRef, { logoUrl: logoUrl }, { merge: true });

            toast({
                title: "Logo Actualizado",
                description: "El logo de la aplicación ha sido guardado.",
            });

        } catch (error: any) {
            console.error("Error saving logo URL:", error);
            toast({
                variant: "destructive",
                title: "Error al guardar",
                description: error.message || "No se pudo guardar la URL del logo.",
            });
        } finally {
            setIsSaving(false);
        }
    };

    const displayLogo = logoUrl || 'https://picsum.photos/seed/logo/200/200';

    return (
        <div className="p-4 h-full flex flex-col space-y-6">
            <div className="space-y-1">
                <h1 className="text-2xl font-bold font-headline tracking-tight">Configuración</h1>
                <p className="text-muted-foreground">Personaliza la apariencia y el comportamiento de la aplicación.</p>
            </div>

            <Card>
                <CardHeader>
                    <CardTitle>Logo de la Aplicación</CardTitle>
                    <CardDescription>
                        Sube tu logo a un servicio como <a href="https://imgur.com/upload" target="_blank" rel="noopener noreferrer" className="underline text-primary">Imgur</a>, 
                        copia el enlace directo de la imagen y pégalo aquí.
                    </CardDescription>
                </CardHeader>
                <CardContent className="flex flex-col items-center space-y-4">
                    <div className="relative w-32 h-32 rounded-full border-4 border-dashed border-muted-foreground/30 flex items-center justify-center bg-muted/50">
                        {isLoadingConfig ? (
                            <Loader2 className="h-12 w-12 text-muted-foreground animate-spin" />
                        ) : logoUrl ? (
                            <Image
                                src={displayLogo}
                                alt="Vista previa del logo"
                                layout="fill"
                                objectFit="cover"
                                className="rounded-full"
                                unoptimized
                            />
                        ) : (
                            <ImageIcon className="h-12 w-12 text-muted-foreground" />
                        )}
                    </div>
                    
                    <div className="grid w-full max-w-sm items-center gap-1.5">
                         <div className="relative">
                            <LinkIcon className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                            <Input 
                                id="logo-url" 
                                type="url" 
                                placeholder="https://..." 
                                className="pl-10"
                                value={logoUrl}
                                onChange={(e) => setLogoUrl(e.target.value)}
                            />
                         </div>
                    </div>

                    <Button onClick={handleSaveUrl} disabled={isSaving || isLoadingConfig} className="w-full max-w-sm">
                        {isSaving ? (
                            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        ) : <Save className="mr-2 h-4 w-4" />}
                        Guardar Logo
                    </Button>

                </CardContent>
            </Card>
        </div>
    );
}
