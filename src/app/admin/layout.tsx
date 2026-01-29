'use client';

import Link from 'next/link';
import { usePathname, redirect } from 'next/navigation';
import { useEffect, useState, useCallback, useMemo } from 'react';
import { Building, Car, CreditCard, Home, MessageSquare, Menu, Sun, Moon, LogOut, Settings, Send, Loader2, History, Users } from 'lucide-react';
import { MobileFrame } from '@/components/ui/mobile-frame';
import { cn } from '@/lib/utils';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Button } from '@/components/ui/button';
import { useUser, useFirestore, useDoc, useMemoFirebase } from '@/firebase';
import { doc } from 'firebase/firestore';


const menuItems = [
  { href: '/admin/dashboard', label: 'Panel', icon: Home },
  { href: '/admin/porterias', label: 'Porterías', icon: Building },
  { href: '/admin/conductores', label: 'Conductores', icon: Car },
  { href: '/admin/admins', label: 'Admins', icon: Users },
  { href: '/admin/billetera', label: 'Billetera', icon: CreditCard },
  { href: '/admin/nuevo-servicio', label: 'Nuevo Servicio', icon: Send },
  { href: '/admin/historial', label: 'Historial', icon: History },
  { href: '/admin/mensajes', label: 'Mensajes', icon: MessageSquare },
  { href: '/admin/configuracion', label: 'Configuración', icon: Settings },
];

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [isDarkMode, setIsDarkMode] = useState(false);
  const { user, isUserLoading } = useUser();
  const firestore = useFirestore();

  // This check remains, but we will temporarily modify the redirect logic below
  const adminDocRef = useMemoFirebase(() => 
    user ? doc(firestore, 'admins', user.uid) : null
  , [firestore, user]);
  const { data: adminData, isLoading: isAdminLoading } = useDoc(adminDocRef);

  useEffect(() => {
    const isDark = localStorage.getItem('darkMode') === 'true';
    if (isDark) {
        document.documentElement.classList.add('dark');
    } else {
        document.documentElement.classList.remove('dark');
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
  
  // We only wait for the user to be loaded, not the admin role check
  const isLoading = isUserLoading;

  if (isLoading) {
      return (
        <div className="flex h-screen w-full items-center justify-center">
            <Loader2 className="h-8 w-8 animate-spin" />
        </div>
      )
  }

  // PROVISIONAL CHANGE: Redirect only if the user is not logged in at all.
  // We are temporarily bypassing the check for an admin role (!adminData)
  // to allow access to the panel and diagnose further permission issues inside.
  if (!user) {
      redirect('/login');
  }

  // A warning for the developer (user of this tool) that the check is disabled
  if (!isAdminLoading && !adminData && user) {
    console.warn("PROVISIONAL: Admin role check is bypassed for debugging. User is not an admin but can see the admin panel. Data loading inside may fail.")
  }

  return (
     <>
        {/* Mobile View */}
        <div className="md:hidden">
            <div className="flex min-h-screen w-full items-center justify-center bg-zinc-100 dark:bg-zinc-950 p-4">
            <MobileFrame className="flex flex-col p-0">
                <header className="sticky top-0 z-10 flex h-16 shrink-0 items-center justify-between border-b bg-card px-4">
                    <div className="flex items-center gap-3">
                        <div className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-2 border-foreground bg-muted">
                            <span className="font-logo text-[10px] font-bold leading-none text-center">Nacho<br/>taxi</span>
                        </div>
                        <h1 className="text-lg font-semibold font-headline">ADMINISTRACION</h1>
                    </div>
                    <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon">
                                <Menu className="h-6 w-6" />
                                <span className="sr-only">Abrir menú</span>
                            </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                            {menuItems.map((item) => (
                                <DropdownMenuItem key={item.href} asChild className={cn(pathname === item.href && "bg-accent")}>
                                    <Link href={item.href}>
                                        <item.icon className="mr-2 h-4 w-4" />
                                        <span>{item.label}</span>
                                    </Link>
                                </DropdownMenuItem>
                            ))}
                            <DropdownMenuSeparator />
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
            </MobileFrame>
            </div>
        </div>

        {/* Desktop View */}
        <div className="hidden md:flex min-h-screen w-full">
            <aside className="w-64 flex-shrink-0 border-r bg-card flex flex-col">
                <div className="flex h-16 items-center border-b px-6">
                    <Link href="/admin/dashboard" className="flex items-center gap-3 font-semibold">
                        <div className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-2 border-foreground bg-muted">
                            <span className="font-logo text-[10px] font-bold leading-none text-center">Nacho<br/>taxi</span>
                        </div>
                        <span>ADMINISTRACION</span>
                    </Link>
                </div>
                <nav className="flex-1 space-y-1 p-4">
                    {menuItems.map((item) => (
                        <Link
                            key={item.href}
                            href={item.href}
                            className={cn(
                                "flex items-center gap-3 rounded-lg px-3 py-2 text-muted-foreground transition-all hover:text-primary",
                                pathname === item.href && "bg-muted text-primary"
                            )}
                        >
                            <item.icon className="h-4 w-4" />
                            {item.label}
                        </Link>
                    ))}
                </nav>
                <div className="mt-auto border-t p-4">
                    <div className="flex flex-col space-y-1">
                    <Button onClick={toggleDarkMode} variant="ghost" className="w-full justify-start gap-3">
                        {isDarkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
                        <span>{isDarkMode ? 'Modo Claro' : 'Modo Oscuro'}</span>
                    </Button>
                    <Button asChild variant="ghost" className="w-full justify-start gap-3">
                        <Link href="/login">
                            <LogOut className="h-4 w-4" />
                            <span>Cerrar Sesión</span>
                        </Link>
                    </Button>
                    </div>
                </div>
            </aside>
            <main className="flex-1 p-6 overflow-auto bg-muted/30 dark:bg-muted/10">
                {children}
            </main>
        </div>
     </>
  );
}
