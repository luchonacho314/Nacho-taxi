'use client';

import Link from 'next/link';
import { useUser } from '@/firebase';
import { redirect } from 'next/navigation';
import { Building, CreditCard, Home, LogOut, Menu, Moon, Sun, User, Loader2 } from 'lucide-react';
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
     <div className="flex min-h-screen w-full flex-col bg-muted/40">
        <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between border-b bg-background px-4 sm:px-6">
            <div className="flex items-center gap-3">
                <div className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-2 border-foreground bg-muted">
                    <span className="font-logo text-[10px] font-bold leading-none text-center">Nacho<br/>taxi</span>
                </div>
                <h1 className="text-lg font-semibold font-headline">PORTERÍA</h1>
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
        <main className="flex-1">
            <div className="mx-auto w-full max-w-2xl">
                {children}
            </div>
        </main>
     </div>
  );
}
