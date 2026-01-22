"use client";

import { useState, useEffect, useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useToast } from '@/hooks/use-toast';
import { Upload, Image as ImageIcon, Loader2 } from 'lucide-react';
import Image from 'next/image';
import { getStorage, ref as storageRef, uploadString, getDownloadURL } from 'firebase/storage';
import { useFirestore, useDoc, useMemoFirebase, setDocumentNonBlocking, useStorage } from '@/firebase';
import { doc } from 'firebase/firestore';

export default function ConfiguracionPage() {
    const { toast } = useToast();
    const [logoPreview, setLogoPreview] = useState<string | null>(null);
    const [isUploading, setIsUploading] = useState(false);
    
    const firestore = useFirestore();
    const storage = useStorage();
    
    const configDocRef = useMemoFirebase(() => firestore ? doc(firestore, 'app_config', 'settings') : null, [firestore]);
    const { data: configData, isLoading: isLoadingConfig } = useDoc(configDocRef);
    
    useEffect(() => {
        if (configData?.logoUrl) {
            setLogoPreview(configData.logoUrl);
        } else if (!isLoadingConfig) {
            setLogoPreview('https://picsum.photos/seed/logo/200/200'); // Placeholder
        }
    }, [configData, isLoadingConfig]);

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

    const handleSaveLogo = async () => {
        if (!logoPreview || !storage || !firestore || logoPreview.startsWith('http')) {
            toast({
                variant: "destructive",
                title: "No hay nuevo logo para guardar",
                description: "Por favor, selecciona un archivo de imagen.",
            });
            return;
        }

        setIsUploading(true);
        try {
            const logoStorageRef = storageRef(storage, 'config/logo.png');
            
            const snapshot = await uploadString(logoStorageRef, logoPreview, 'data_url');
            
            const downloadURL = await getDownloadURL(snapshot.ref);

            const configDocRef = doc(firestore, 'app_config', 'settings');
            setDocumentNonBlocking(configDocRef, { logoUrl: downloadURL }, { merge: true });

            setLogoPreview(downloadURL);

            toast({
                title: "Logo Actualizado",
                description: "El logo de la aplicación ha sido guardado.",
            });

        } catch (error: any) {
            console.error("Error uploading logo:", error);
            toast({
                variant: "destructive",
                title: "Error al subir el logo",
                description: error.message || "No se pudo guardar el logo.",
            });
        } finally {
            setIsUploading(false);
        }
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
                        {isLoadingConfig && !logoPreview ? (
                            <Loader2 className="h-12 w-12 text-muted-foreground animate-spin" />
                        ) : logoPreview ? (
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

                    <Button onClick={handleSaveLogo} disabled={isUploading || !logoPreview || logoPreview.startsWith('http')} className="w-full max-w-sm">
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
