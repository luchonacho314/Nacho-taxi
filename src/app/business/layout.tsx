'use client';

import Link from 'next/link';
import { useUser } from '@/firebase';
import { redirect } from 'next/navigation';
import { Building, CreditCard, Home, LogOut, Menu, Moon, Sun, User, Loader2 } from 'lucide-react';
import { MobileFrame } from '@/components/ui/mobile-frame';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Button } from '@/components/ui/button';
import { useEffect, useState, useCallback } from 'react';

export default function BusinessLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [isDarkMode, setIsDarkMode] = useState(false);
  const { user, isUserLoading } = useUser();

  useEffect(() => {
    const isDark = localStorage.getItem('darkMode') === 'true';
    if (isDark) {
        document.documentElement.classList.add('dark');
    }
    setIsDarkMode(isDark);
  }, []);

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

  if (isUserLoading) {
      return (
        <div className="flex h-screen w-full items-center justify-center">
            <Loader2 className="h-8 w-8 animate-spin" />
        </div>
      )
  }

  if (!user) {
      redirect('/login');
  }

  return (
     <div className="flex min-h-screen w-full items-center justify-center bg-zinc-100 dark:bg-zinc-950 p-4">
        <MobileFrame>
            <div className="flex h-full w-full flex-col">
                <header className="sticky top-0 z-10 flex h-16 shrink-0 items-center justify-between border-b bg-card px-4">
                    <div className="flex items-center gap-2">
                    <Building className="h-6 w-6 text-primary" />
                    <h1 className="truncate text-lg font-semibold font-headline">Portería</h1>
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
                        <DropdownMenuItem asChild>
                            <Link href="/business/dashboard">
                                <Home className="mr-2 h-4 w-4" />
                                <span>Panel</span>
                            </Link>
                        </DropdownMenuItem>
                        <DropdownMenuItem asChild>
                        <Link href="/business/profile">
                            <User className="mr-2 h-4 w-4" />
                            <span>Perfil de Negocio</span>
                        </Link>
                        </DropdownMenuItem>
                        <DropdownMenuItem asChild>
                            <Link href="/business/billetera">
                                <CreditCard className="mr-2 h-4 w-4" />
                                <span>Billetera</span>
                            </Link>
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={toggleDarkMode}>
                        {isDarkMode ? <Sun className="mr-2 h-4 w-4" /> : <Moon className="mr-2 h-4 w-4" />}
                        <span>{isDarkMode ? 'Modo Claro' : 'Modo Oscuro'}</span>
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem asChild>
                        <Link href="/login">
                            <LogOut className="mr-2 h-4 w-4" />
                            <span>Cerrar Sesión</span>
                        </Link>
                        </DropdownMenuItem>
                    </DropdownMenuContent>
                    </DropdownMenu>
                </header>
                <main className="flex-1 overflow-y-auto bg-background">
                    {children}
                </main>
            </div>
        </MobileFrame>
     </div>
  );
}
