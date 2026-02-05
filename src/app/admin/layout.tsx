
'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState, useRef } from 'react';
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
import { useUser, useFirestore, useAuth } from '@/firebase';
import { doc, getDoc } from 'firebase/firestore';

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

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, isUserLoading } = useUser();
  const firestore = useFirestore();
  const auth = useAuth();
  
  const [isAuthorized, setIsAuthorized] = useState<boolean | null>(null);
  const [isDarkMode, setIsDarkMode] = useState(false);
  const [isClient, setIsClient] = useState(false);
  const checkInProgress = useRef(false);

  useEffect(() => {
    setIsClient(true);
    const isDark = localStorage.getItem('darkMode') === 'true';
    if (isDark) document.documentElement.classList.add('dark');
    setIsDarkMode(isDark);
  }, []);

  useEffect(() => {
    if (isUserLoading || !isClient) return;
    
    if (!user) {
      router.replace('/login');
      return;
    }

    async function checkRole() {
      if (checkInProgress.current || isAuthorized !== null) return;
      checkInProgress.current = true;
      try {
        const docSnap = await getDoc(doc(firestore, 'admins', user!.uid));
        if (docSnap.exists()) {
          setIsAuthorized(true);
        } else {
          router.replace('/login');
        }
      } catch (e) {
        console.error("Auth check failed", e);
        router.replace('/login');
      } finally {
        checkInProgress.current = false;
      }
    }
    
    checkRole();
  }, [user, isUserLoading, router, firestore, isAuthorized, isClient]);

  const toggleDarkMode = () => {
    setIsDarkMode(prev => {
        const next = !prev;
        document.documentElement.classList.toggle('dark', next);
        localStorage.setItem('darkMode', String(next));
        return next;
    });
  };

  // Pantalla de carga unificada
  if (!isClient || isUserLoading || isAuthorized === null) {
    return (
      <div className="flex h-screen w-full flex-col items-center justify-center bg-background space-y-4">
        <div className="relative flex h-16 w-16 items-center justify-center rounded-full border-4 border-primary bg-muted animate-pulse">
            <span className="font-logo text-[10px] font-bold leading-none text-center">Nacho<br/>taxi</span>
        </div>
        <div className="flex items-center gap-2 text-muted-foreground animate-pulse">
            <Loader2 className="h-4 w-4 animate-spin" />
            <span className="text-sm font-bold uppercase tracking-widest">Iniciando Panel...</span>
        </div>
      </div>
    );
  }

  return (
     <>
        <div className="md:hidden">
            <div className="flex min-h-screen w-full items-center justify-center bg-zinc-100 dark:bg-zinc-950 p-4">
            <MobileFrame className="flex flex-col p-0">
                <header className="sticky top-0 z-10 flex h-16 shrink-0 items-center justify-between border-b bg-card px-4">
                    <div className="flex items-center gap-3">
                        <div className="relative flex h-9 w-9 items-center justify-center rounded-full border-2 border-foreground bg-muted">
                            <span className="font-logo text-[10px] font-bold leading-none text-center">Nacho<br/>taxi</span>
                        </div>
                        <h1 className="text-lg font-semibold font-headline">ADMIN</h1>
                    </div>
                    <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon"><Menu className="h-6 w-6" /></Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                            {menuItems.map((item) => (
                                <DropdownMenuItem key={item.href} asChild className={cn(pathname === item.href && "bg-accent")}>
                                    <Link href={item.href} className="flex items-center">
                                        <item.icon className="mr-2 h-4 w-4" />
                                        <span>{item.label}</span>
                                    </Link>
                                </DropdownMenuItem>
                            ))}
                            <DropdownMenuSeparator />
                            <DropdownMenuItem onClick={toggleDarkMode}>
                                <span>{isDarkMode ? 'Modo Claro' : 'Modo Oscuro'}</span>
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => auth?.signOut()}>
                                <LogOut className="mr-2 h-4 w-4" />
                                <span>Salir</span>
                            </DropdownMenuItem>
                        </DropdownMenuContent>
                    </DropdownMenu>
                </header>
                <main className="flex-1 overflow-y-auto bg-background">{children}</main>
            </MobileFrame>
            </div>
        </div>

        <div className="hidden md:flex min-h-screen w-full">
            <aside className="w-64 flex-shrink-0 border-r bg-card flex flex-col">
                <div className="flex h-16 items-center border-b px-6">
                    <span className="font-bold">ADMINISTRACIÓN</span>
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
                    <Button onClick={() => auth?.signOut()} variant="ghost" className="w-full justify-start gap-3">
                        <LogOut className="h-4 w-4" />
                        <span>Cerrar Sesión</span>
                    </Button>
                </div>
            </aside>
            <main className="flex-1 p-6 overflow-auto bg-muted/30">{children}</main>
        </div>
     </>
  );
}
