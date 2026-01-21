"use client";

import Link from "next/link";
import { Building, Clock, LogOut, Moon, Sun, Menu, User, CarTaxiFront, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { MobileFrame } from '@/components/ui/mobile-frame';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { useDriver } from "@/context/DriverContext"; // Using for theme toggle
import { Badge } from "@/components/ui/badge";

// Mock data for recent services
const recentServices = [
  { id: 1, address: 'Carrera 45 # 26-85, Medellín', status: 'Finalizado', time: 'hace 15 minutos' },
  { id: 2, address: 'Calle 10 # 43A-30, El Poblado', status: 'En curso', time: 'ahora' },
  { id: 3, address: 'Avenida 80 # 32-11, Belén', status: 'Cancelado', time: 'hace 1 hora' },
];


export default function BusinessDashboardPage() {
    const { isDarkMode, toggleDarkMode } = useDriver(); // Re-using for theme toggle

    return (
        <div className="flex min-h-screen w-full items-center justify-center bg-zinc-100 dark:bg-zinc-950 p-4">
            <MobileFrame>
                <div className="flex h-full w-full flex-col">
                    <header className="sticky top-0 z-10 flex h-16 shrink-0 items-center justify-between border-b bg-card px-4">
                        <div className="flex items-center gap-2">
                           <Building className="h-6 w-6 text-primary" />
                           <h1 className="text-lg font-semibold font-headline">Edificio Central</h1>
                        </div>
                        <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon">
                                <Menu className="h-5 w-5" />
                                <span className="sr-only">Abrir menú</span>
                            </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                            <DropdownMenuLabel>Mi Cuenta</DropdownMenuLabel>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem>
                                <User className="mr-2 h-4 w-4" />
                                <span>Perfil de Negocio</span>
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={toggleDarkMode}>
                                {isDarkMode ? <Sun className="mr-2 h-4 w-4" /> : <Moon className="mr-2 h-4 w-4" />}
                                <span>{isDarkMode ? 'Modo Claro' : 'Modo Oscuro'}</span>
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem asChild>
                                <a href="/login">
                                <LogOut className="mr-2 h-4 w-4" />
                                <span>Cerrar Sesión</span>
                                </a>
                            </DropdownMenuItem>
                            </DropdownMenuContent>
                        </DropdownMenu>
                    </header>
                    <main className="flex-1 overflow-y-auto p-4 space-y-6">
                        <Card className="shadow-lg">
                            <CardHeader>
                                <CardTitle className="flex items-center gap-2 font-headline">
                                    <CarTaxiFront className="h-6 w-6" />
                                    Solicitar un Servicio
                                </CardTitle>
                                <CardDescription>
                                    Introduce la dirección de destino para pedir un taxi.
                                </CardDescription>
                            </CardHeader>
                            <CardContent>
                                <form className="space-y-4">
                                    <div className="space-y-2">
                                        <Label htmlFor="destination">Dirección de destino</Label>
                                        <Input id="destination" placeholder="Ej: Calle 10 # 43A-30" />
                                    </div>
                                    <div className="space-y-2">
                                        <Label htmlFor="notes">Notas para el conductor (opcional)</Label>
                                        <Input id="notes" placeholder="Ej: Apartamento 501, preguntar por Ana" />
                                    </div>
                                    <Button type="submit" className="w-full !mt-6" size="lg">
                                        <Plus className="mr-2 h-5 w-5" />
                                        Pedir Taxi
                                    </Button>
                                </form>
                            </CardContent>
                        </Card>
                        
                        <Separator />

                        <div className="space-y-4">
                            <h2 className="text-lg font-semibold font-headline">Servicios Recientes</h2>
                            <div className="space-y-4">
                                {recentServices.map(service => (
                                    <Card key={service.id} className="shadow-sm">
                                        <CardContent className="p-3 flex justify-between items-center">
                                            <div className="flex-1 pr-4">
                                                <p className="text-sm font-medium truncate">{service.address}</p>
                                                <p className="text-xs text-muted-foreground flex items-center pt-1">
                                                    <Clock className="mr-1.5 h-3 w-3" />
                                                    {service.time}
                                                </p>
                                            </div>
                                            <Badge variant={
                                                service.status === 'Finalizado' ? 'secondary' :
                                                service.status === 'En curso' ? 'default' : 'destructive'
                                            } className="whitespace-nowrap">
                                                {service.status}
                                            </Badge>
                                        </CardContent>
                                    </Card>
                                ))}
                                {recentServices.length === 0 && (
                                    <p className="text-sm text-muted-foreground text-center py-8">No has solicitado servicios todavía.</p>
                                )}
                            </div>
                        </div>
                    </main>
                </div>
            </MobileFrame>
        </div>
    );
}
