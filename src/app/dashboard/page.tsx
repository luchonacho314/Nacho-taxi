"use client";

import { useState, useEffect } from 'react';
import { MapPin, Power, LogOut, Moon, Sun } from 'lucide-react';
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
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { MobileFrame } from '@/components/ui/mobile-frame';

const ZONES = ['Norte', 'Sur', 'Este', 'Oeste', 'Centro'];

export default function DashboardPage() {
  const [isTurnoActive, setIsTurnoActive] = useState(false);
  const [selectedZone, setSelectedZone] = useState<string | undefined>(undefined);
  const [turnoPosition, setTurnoPosition] = useState<number | null>(null);
  
  // A simple mock for theme toggling UI, not implementing the logic
  const [isDark, setIsDark] = useState(false); 

  const handleTurnoChange = (checked: boolean) => {
    setIsTurnoActive(checked);
    if (!checked) {
      setTurnoPosition(null);
    }
  };

  useEffect(() => {
    if (isTurnoActive && selectedZone) {
      // Simulate getting a new position when going online or changing zones
      setTurnoPosition(6);
    }
  }, [isTurnoActive, selectedZone]);

  const simulateDispatch = () => {
    setTurnoPosition(prev => (prev && prev > 1 ? prev - 1 : 1));
  };

  return (
    <div className="flex min-h-screen w-full items-center justify-center bg-zinc-100 dark:bg-zinc-950 p-4">
      <MobileFrame>
        <div className="flex h-full w-full flex-col">
          <header className="sticky top-0 z-10 flex h-16 shrink-0 items-center gap-4 border-b bg-card px-4">
            <nav className="flex-1">
              <h1 className="text-lg font-semibold font-headline">Panel de Conductor</h1>
            </nav>
            <div className="flex items-center gap-4">
              <Button variant="ghost" size="icon" onClick={() => setIsDark(!isDark)}>
                {isDark ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
                <span className="sr-only">Toggle theme</span>
              </Button>
              <Avatar>
                <AvatarImage src="https://picsum.photos/seed/user/40/40" data-ai-hint="person face" />
                <AvatarFallback>TD</AvatarFallback>
              </Avatar>
              <Button variant="outline" size="icon" asChild>
                <a href="/login">
                  <LogOut className="h-5 w-5" />
                  <span className="sr-only">Cerrar Sesión</span>
                </a>
              </Button>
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
                  <Select onValueChange={setSelectedZone} value={selectedZone}>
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
                  {!selectedZone && !isTurnoActive && (
                    <p className="text-xs text-muted-foreground pt-1 px-1">
                      Debes seleccionar una zona para poder activar un turno.
                    </p>
                  )}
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
                    disabled={!selectedZone}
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
