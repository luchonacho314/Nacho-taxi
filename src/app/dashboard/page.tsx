"use client";

import { useState, useEffect, useCallback, useMemo } from 'react';
import Link from 'next/link';
import { MapPin, LogOut, Moon, Sun, Menu, User, Wallet, History, MessageSquare, Loader2 } from 'lucide-react';
import { useToast } from "@/hooks/use-toast";
import { useUser, useFirestore, useDoc, useCollection, useMemoFirebase, updateDocumentNonBlocking } from '@/firebase';
import { collection, doc, query, orderBy } from 'firebase/firestore';

import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';
import { Switch } from '@/components/ui/switch';
import { MobileFrame } from '@/components/ui/mobile-frame';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { AlertDialog, AlertDialogContent, AlertDialogHeader, AlertDialogTitle, AlertDialogDescription, AlertDialogFooter, AlertDialogCancel, AlertDialogAction } from "@/components/ui/alert-dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { format } from 'date-fns';
import { es } from 'date-fns/locale';

const SERVICE_FEE = 1500;

export default function DashboardPage() {
  const { toast } = useToast();
  const { user, isUserLoading } = useUser();
  const firestore = useFirestore();

  const [isDarkMode, setIsDarkMode] = useState(false);
  const [isTurnoActive, setIsTurnoActive] = useState(false);
  
  const driverDocRef = useMemoFirebase(() => user ? doc(firestore, 'taxi_drivers', user.uid) : null, [firestore, user]);
  const { data: driverData } = useDoc(driverDocRef);
  
  const [selectedZone, setSelectedZone] = useState<string | undefined>(undefined);

  const transactionsQuery = useMemoFirebase(() => user ? query(collection(firestore, 'taxi_drivers', user.uid, 'transactions'), orderBy('date', 'desc')) : null, [firestore, user]);
  const { data: transactionsData } = useCollection(transactionsQuery);
  const balance = useMemo(() => transactionsData?.reduce((acc, t) => acc + t.amount, 0) || 0, [transactionsData]);
  
  const { data: zones, isLoading: isLoadingZones } = useCollection(useMemoFirebase(() => firestore ? collection(firestore, 'zones') : null, [firestore]));

  const [showInsufficientBalanceDialog, setShowInsufficientBalanceDialog] = useState(false);
  const [showExpiredDocumentDialog, setShowExpiredDocumentDialog] = useState(false);
  const [expiredDocumentMessage, setExpiredDocumentMessage] = useState("");

  const toggleDarkMode = useCallback(() => {
    setIsDarkMode(prev => {
        const newIsDark = !prev;
        if (newIsDark) {
            document.documentElement.classList.add('dark');
            localStorage.setItem('darkMode', 'true');
        } else {
            document.documentElement.classList.remove('dark');
            localStorage.setItem('darkMode', 'false');
        }
        return newIsDark;
    });
  }, []);

  useEffect(() => {
    const isDark = localStorage.getItem('darkMode') === 'true';
    if (isDark) {
      document.documentElement.classList.add('dark');
    }
    setIsDarkMode(isDark);
  }, []);
  
  useEffect(() => {
      if (driverData?.zone && !selectedZone) {
          setSelectedZone(driverData.zone);
      }
  }, [driverData, selectedZone]);
  
    useEffect(() => {
    if (driverData && user && firestore) {
        const today = new Date();
        today.setHours(0, 0, 0, 0); 

        const licenseExpDateStr = driverData.licenseExpirationDate;
        const soatExpDateStr = driverData.soatExpirationDate;
        
        let isExpired = false;
        let message = "";

        if (licenseExpDateStr) {
            const licenseExpDate = new Date(licenseExpDateStr + 'T00:00:00');
            if (licenseExpDate < today) {
                isExpired = true;
                message = `Tu licencia de conducción venció el ${format(licenseExpDate, 'dd/MM/yyyy', { locale: es })}.`;
            }
        }
        
        if (soatExpDateStr && !isExpired) {
            const soatExpDate = new Date(soatExpDateStr + 'T00:00:00');
            if (soatExpDate < today) {
                isExpired = true;
                message = `Tu SOAT venció el ${format(soatExpDate, 'dd/MM/yyyy', { locale: es })}.`;
            }
        }

        if (isExpired) {
            if (isTurnoActive) {
                setIsTurnoActive(false);
            }
            if (driverData.active !== false) {
                 const driverDocRef = doc(firestore, 'taxi_drivers', user.uid);
                 updateDocumentNonBlocking(driverDocRef, { active: false });
                 
                 setExpiredDocumentMessage(message + " Tu cuenta ha sido desactivada.");
                 setShowExpiredDocumentDialog(true);
            }
        }
    }
  }, [driverData, user, firestore, isTurnoActive]);

  const handleTurnoChange = (checked: boolean) => {
    if (!user || !firestore) return;

    if (checked) {
      if (driverData?.active === false) {
        toast({ variant: "destructive", title: "Cuenta Inactiva", description: "Tu cuenta ha sido desactivada por un administrador."});
        return;
      }
      if (balance < SERVICE_FEE) {
        setShowInsufficientBalanceDialog(true);
        return;
      }
      if (!selectedZone) {
          toast({
            variant: "destructive",
            title: "Selecciona una zona",
            description: "Debes elegir una zona de trabajo para activarte.",
          });
          return;
      }
      
      setIsTurnoActive(true);
      toast({ title: "¡Turno iniciado!", description: `Buscando servicios en la zona: ${selectedZone}`});

    } else {
      setIsTurnoActive(false);
      toast({ title: "Turno finalizado", description: "Has dejado de recibir solicitudes de servicio."});
    }
  };

  const handleZoneChange = (newZone: string) => {
    setSelectedZone(newZone);
    if(isTurnoActive) {
      toast({
        title: 'Zona Actualizada',
        description: `Ahora estás buscando servicios en la zona ${newZone}.`,
      });
    }
  };
  
  return (
    <div className="flex min-h-screen w-full items-center justify-center bg-zinc-100 dark:bg-zinc-950 p-4">
      <MobileFrame>
        {isUserLoading ? (
            <div className="flex h-full w-full items-center justify-center">
                <Loader2 className="h-8 w-8 animate-spin" />
            </div>
        ) : (
            <div className="relative flex h-full w-full flex-col">
            <header className="sticky top-0 z-10 flex h-16 shrink-0 items-center justify-between border-b bg-card px-4">
                <div>
                <div className="inline-block rounded-full border-2 border-double border-foreground px-3 py-1">
                    <h1 className="text-lg font-semibold font-headline leading-none">{driverData?.licensePlate || ''}</h1>
                </div>
                </div>
                <div className="flex items-center gap-4">
                <Switch id="turno-switch" checked={isTurnoActive} onCheckedChange={handleTurnoChange} aria-label="Activar o desactivar turno" />
                <DropdownMenu>
                    <DropdownMenuTrigger asChild><Button variant="ghost" size="icon"><Menu className="h-5 w-5" /><span className="sr-only">Abrir menú</span></Button></DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                    <DropdownMenuLabel>Mi Cuenta</DropdownMenuLabel>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem asChild><Link href="/dashboard/profile"><User className="mr-2 h-4 w-4" /><span>Perfil</span></Link></DropdownMenuItem>
                    <DropdownMenuItem asChild><Link href="/dashboard/wallet"><Wallet className="mr-2 h-4 w-4" /><span>Billetera</span></Link></DropdownMenuItem>
                    <DropdownMenuItem asChild><Link href="/dashboard/history"><History className="mr-2 h-4 w-4" /><span>Historial</span></Link></DropdownMenuItem>
                    <DropdownMenuItem asChild><Link href="/dashboard/messages"><MessageSquare className="mr-2 h-4 w-4" /><span>Mensajes</span></Link></DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem onClick={toggleDarkMode}>{isDarkMode ? <Sun className="mr-2 h-4 w-4" /> : <Moon className="mr-2 h-4 w-4" />}<span>{isDarkMode ? 'Modo Claro' : 'Modo Oscuro'}</span></DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem asChild><a href="/login"><LogOut className="mr-2 h-4 w-4" /><span>Cerrar Sesión</span></a></DropdownMenuItem>
                    </DropdownMenuContent>
                </DropdownMenu>
                </div>
            </header>

            <main className="flex-1 overflow-y-auto p-4">
                <Card className="w-full border-none shadow-none">
                <CardHeader className="px-0">
                    <CardTitle className="text-xl font-headline">Control de Turno</CardTitle>
                </CardHeader>
                <CardContent className="grid gap-6 px-0">
                    <div className="flex items-center justify-between rounded-lg border-2 border-double border-foreground p-4">
                        <div className="flex items-center space-x-3">
                            <span className="relative flex h-3 w-3">
                            {isTurnoActive && <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-primary opacity-75"></span>}
                            <span className={`relative inline-flex rounded-full h-3 w-3 ${isTurnoActive ? 'bg-primary' : 'bg-muted-foreground'}`}></span>
                            </span>
                            {isTurnoActive ? (
                                <div>
                                    <p className="text-xs text-muted-foreground">BUSCANDO EN</p>
                                    <p className="text-lg font-bold">{selectedZone}</p>
                                </div>
                            ) : (
                            <p className="font-medium">Fuera de línea</p>
                            )}
                        </div>
                    </div>
                    
                    <Separator />
                    
                    <div className="grid gap-2">
                    <Label htmlFor="zone-select" className="flex items-center gap-2 text-base"><MapPin className="text-muted-foreground" /><span>Zona de Trabajo</span></Label>
                    <Select
                        value={selectedZone}
                        onValueChange={handleZoneChange}
                        disabled={isLoadingZones || isTurnoActive}
                    >
                        <SelectTrigger id="zone-select">
                            <SelectValue placeholder="Selecciona una zona..." />
                        </SelectTrigger>
                        <SelectContent>
                            {isLoadingZones && <SelectItem value="loading" disabled>Cargando zonas...</SelectItem>}
                            {zones?.map((zone) => (
                                <SelectItem key={zone.id} value={zone.name}>
                                    {zone.name}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                    <p className="text-sm text-muted-foreground">Elige tu zona para empezar a recibir solicitudes.</p>
                    </div>

                    {isTurnoActive && (
                        <p className="text-sm text-center text-muted-foreground py-8">Esperando nueva solicitud de servicio...</p>
                    )}
                </CardContent>
                </Card>
            </main>

            <div className="absolute inset-0 z-50 pointer-events-none">
                <AlertDialog open={showInsufficientBalanceDialog} onOpenChange={setShowInsufficientBalanceDialog}>
                    <AlertDialogContent className="pointer-events-auto">
                        <AlertDialogHeader><AlertDialogTitle>Saldo Insuficiente</AlertDialogTitle><AlertDialogDescription>Debes recargar para poder recibir servicios.</AlertDialogDescription></AlertDialogHeader>
                        <AlertDialogFooter>
                            <AlertDialogCancel asChild><Button variant="outline">Cerrar</Button></AlertDialogCancel>
                            <Button asChild><Link href="/dashboard/wallet">Ir a Billetera</Link></Button>
                        </AlertDialogFooter>
                    </AlertDialogContent>
                </AlertDialog>
                <AlertDialog open={showExpiredDocumentDialog} onOpenChange={setShowExpiredDocumentDialog}>
                    <AlertDialogContent className="pointer-events-auto">
                        <AlertDialogHeader>
                            <AlertDialogTitle>Documento Vencido</AlertDialogTitle>
                            <AlertDialogDescription>
                                {expiredDocumentMessage}
                                <br/><br/>
                                Tu cuenta ha sido puesta inactiva. No podrás recibir servicios hasta que actualices tus documentos.
                            </AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                            <AlertDialogCancel asChild><Button variant="outline">Cerrar</Button></AlertDialogCancel>
                            <Button asChild><Link href="/dashboard/profile">Actualizar Perfil</Link></Button>
                        </AlertDialogFooter>
                    </AlertDialogContent>
                </AlertDialog>
            </div>
            </div>
        )}
      </MobileFrame>
    </div>
  );
}
