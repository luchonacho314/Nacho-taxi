"use client";

import { useState, useEffect } from 'react';
import { MapPin, Power, LogOut, Moon, Sun, Menu, User, Wallet, History, MessageSquare } from 'lucide-react';
import Image from 'next/image';

import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Separator } from '@/components/ui/separator';
import { Switch } from '@/components/ui/switch';
import { MobileFrame } from '@/components/ui/mobile-frame';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

const ZONES = ['Norte', 'Sur', 'Este', 'Oeste', 'Centro'];

export default function DashboardPage() {
  const [isTurnoActive, setIsTurnoActive] = useState(false);
  const [selectedZone, setSelectedZone] = useState<string | undefined>(undefined);
  const [turnoPosition, setTurnoPosition] = useState<number | null>(null);
  const [vehiclePlate, setVehiclePlate] = useState('ABC-123');
  
  // A simple mock for theme toggling UI, not implementing the logic
  const [isDark, setIsDark] = useState(false); 

  const handleTurnoChange = (checked: boolean) => {
    setIsTurnoActive(checked);
    if (checked && selectedZone) {
      setTurnoPosition(6);
    } else {
      setTurnoPosition(null);
    }
  };
  
  const handleZoneChange = (zone: string) => {
    setSelectedZone(zone);
    if(isTurnoActive) {
        // Simulate getting a new position when changing zones while online
        setTurnoPosition(6);
    }
  }

  const simulateDispatch = () => {
    setTurnoPosition(prev => (prev && prev > 1 ? prev - 1 : 1));
  };

  return (
    <div className="flex min-h-screen w-full items-center justify-center bg-zinc-100 dark:bg-zinc-950 p-4">
      <MobileFrame>
        <div className="flex h-full w-full flex-col">
          <header className="sticky top-0 z-10 flex h-16 shrink-0 items-center gap-4 border-b bg-card px-4">
            <nav className="flex-1">
              <div className="inline-block rounded-full border-2 border-double border-foreground px-3 py-1">
                <h1 className="text-lg font-semibold font-headline leading-none">{vehiclePlate}</h1>
              </div>
            </nav>
            <div className="flex items-center gap-4">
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
                    <span>Perfil</span>
                  </DropdownMenuItem>
                  <DropdownMenuItem>
                    <Wallet className="mr-2 h-4 w-4" />
                    <span>Billetera</span>
                  </DropdownMenuItem>
                  <DropdownMenuItem>
                    <History className="mr-2 h-4 w-4" />
                    <span>Historial</span>
                  </DropdownMenuItem>
                  <DropdownMenuItem>
                    <MessageSquare className="mr-2 h-4 w-4" />
                    <span>Mensajes</span>
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={() => setIsDark(!isDark)}>
                    {isDark ? <Sun className="mr-2 h-4 w-4" /> : <Moon className="mr-2 h-4 w-4" />}
                    <span>{isDark ? 'Modo Claro' : 'Modo Oscuro'}</span>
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
            </div>
          </header>

          <main className="flex-1 overflow-y-auto p-4">
            <Card className="w-full border-none shadow-none">
              <CardHeader className="px-0">
                <CardTitle className="text-xl font-headline">Control de Turno</CardTitle>
              </CardHeader>
              <CardContent className="grid gap-6 px-0">
                <div className="flex items-center justify-between rounded-lg border p-4">
                  <div className="flex items-center space-x-3">
                    <span className="relative flex h-3 w-3">
                      {isTurnoActive && <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-primary opacity-75"></span>}
                      <span className={`relative inline-flex rounded-full h-3 w-3 ${isTurnoActive ? 'bg-primary' : 'bg-muted-foreground'}`}></span>
                    </span>
                    {isTurnoActive && selectedZone ? (
                      <div className="flex flex-col font-medium leading-tight">
                        <span>Zona</span>
                        <span className="text-base font-bold">{selectedZone}</span>
                      </div>
                    ) : (
                      <p className="font-medium">Estado del turno</p>
                    )}
                  </div>
                  <div>
                    {isTurnoActive && turnoPosition !== null ? (
                        <div className={`flex flex-col items-center font-semibold border-double border-4 border-foreground rounded-lg p-2 ${isTurnoActive ? 'text-primary' : 'text-foreground'}`}>
                            <span className="text-2xl font-headline">TURNO</span>
                            <span className="text-6xl font-bold font-headline leading-none">{turnoPosition}</span>
                        </div>
                    ) : (
                        <p className={`font-semibold text-lg text-foreground`}>Inactivo</p>
                    )}
                  </div>
                </div>
                
                <Separator />
                
                <div className="grid gap-2">
                  <Label htmlFor="zone-select" className="flex items-center gap-2 text-base">
                    <MapPin className="text-muted-foreground" />
                    <span>Seleccionar Zona</span>
                  </Label>
                  <Select onValueChange={handleZoneChange} value={selectedZone}>
                    <SelectTrigger id="zone-select" className="w-full">
                      <SelectValue placeholder="Elige una zona..." />
                    </SelectTrigger>
                    <SelectContent>
                      {ZONES.map((zone) => (
                        <SelectItem key={zone} value={zone}>
                          Zona {zone}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="flex items-center justify-between rounded-lg bg-accent p-4 text-accent-foreground">
                  <Label htmlFor="turno-switch" className="flex items-center gap-2 text-base font-medium">
                    <Power />
                    <span>{isTurnoActive ? 'En Línea' : 'Fuera de Línea'}</span>
                  </Label>
                  <Switch
                    id="turno-switch"
                    checked={isTurnoActive}
                    onCheckedChange={handleTurnoChange}
                    aria-label="Activar o desactivar turno"
                  />
                </div>
                
                {isTurnoActive && turnoPosition !== null && (
                  <>
                    <Separator />
                    <div className="space-y-2 text-center">
                      <p className="text-sm text-muted-foreground">
                        {turnoPosition === 1
                          ? "¡Es tu turno! Prepárate."
                          : `Hay ${turnoPosition - 1} conductores delante de ti.`}
                      </p>
                      <Button
                        onClick={simulateDispatch}
                        disabled={turnoPosition === 1}
                        variant="secondary"
                        className="w-full"
                      >
                        Simular Avance de Turno
                      </Button>
                      <p className="text-xs text-muted-foreground pt-1">
                        En la app real, esto se actualiza automáticamente.
                      </p>
                    </div>
                  </>
                )}
              </CardContent>
            </Card>
          </main>
        </div>
      </MobileFrame>
    </div>
  );
}
