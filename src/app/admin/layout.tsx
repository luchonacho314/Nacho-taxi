
'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState, useCallback, useRef } from 'react';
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
import { useUser, useFirestore, useDoc, useMemoFirebase, useAuth } from '@/firebase';
import { collection, query, where, onSnapshot, doc } from 'firebase/firestore';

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
  
  const [isDarkMode, setIsDarkMode] = useState(false);
  const [hasUnread, setHasUnread] = useState(false);
  const lastMessageTimestamps = useRef<Record<string, any>>({});

  const adminDocRef = useMemoFirebase(() => (user && firestore) ? doc(firestore, 'admins', user.uid) : null, [firestore, user]);
  const { data: adminData, isLoading: isAdminLoading } = useDoc(adminDocRef);

  // Redirección segura mediante efecto para evitar errores de renderizado
  useEffect(() => {
    if (!isUserLoading && !isAdminLoading) {
      if (!user || !adminData) {
        router.replace('/login');
      }
    }
  }, [user, isUserLoading, adminData, isAdminLoading, router]);

  useEffect(() => {
    const isDark = localStorage.getItem('darkMode') === 'true';
    if (isDark) document.documentElement.classList.add('dark');
    setIsDarkMode(isDark);
  }, []);

  // Notificaciones Admin solo tras confirmar identidad
  useEffect(() => {
    if (!firestore || !adminData || !user) return;

    const q = query(
      collection(firestore, 'taxi_requests'),
      where('status', 'in', ['accepted', 'arrived', 'started'])
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      let unreadFound = false;
      snapshot.docs.forEach(doc => {
        const service = doc.data();
        if (service.lastMessage && service.lastMessage.senderType !== 'admin') {
          const msgTime = service.lastMessage.timestamp;
          const lastSeen = lastMessageTimestamps.current[doc.id];
          if (msgTime && (!lastSeen || msgTime.toMillis() > lastSeen.toMillis())) {
            unreadFound = true;
          }
          lastMessageTimestamps.current[doc.id] = msgTime;
        }
      });
      setHasUnread(unreadFound);
    }, (error) => {
        console.warn("Monitor Admin en espera de permisos estables.");
    });

    return () => unsubscribe();
  }, [firestore, adminData, user]);

  const toggleDarkMode = useCallback(() => {
    setIsDarkMode(prev => {
        const next = !prev;
        document.documentElement.classList.toggle('dark', next);
        localStorage.setItem('darkMode', String(next));
        return next;
    });
  }, []);

  if (isUserLoading || isAdminLoading) {
    return (
      <div className="flex h-screen w-full items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-4">
            <Loader2 className="h-10 w-10 animate-spin text-primary" />
            <p className="text-sm font-medium animate-pulse">Accediendo al Panel...</p>
        </div>
      </div>
    );
  }

  // Prevenir renderizado de contenido protegido si no hay sesión confirmada
  if (!user || !adminData) return null;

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
                            <Button variant="ghost" size="icon" className="relative">
                                <Menu className="h-6 w-6" />
                                {hasUnread && <span className="absolute top-1 right-1 flex h-2 w-2 rounded-full bg-primary animate-pulse" />}
                            </Button>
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
                                {isDarkMode ? <Sun className="mr-2 h-4 w-4" /> : <Moon className="mr-2 h-4 w-4" />}
                                <span>{isDarkMode ? 'Modo Claro' : 'Modo Oscuro'}</span>
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem onClick={() => auth?.signOut()}>
                                <LogOut className="mr-2 h-4 w-4" />
                                <span>Cerrar Sesión</span>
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
                    <div className="flex items-center gap-3 font-semibold">
                        <div className="relative flex h-9 w-9 items-center justify-center rounded-full border-2 border-foreground bg-muted">
                            <span className="font-logo text-[10px] font-bold leading-none text-center">Nacho<br/>taxi</span>
                        </div>
                        <span>ADMINISTRACIÓN</span>
                    </div>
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
                    <Button onClick={toggleDarkMode} variant="ghost" className="w-full justify-start gap-3 mb-1">
                        {isDarkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
                        <span>Modo {isDarkMode ? 'Claro' : 'Oscuro'}</span>
                    </Button>
                    <Button onClick={() => auth?.signOut()} variant="ghost" className="w-full justify-start gap-3">
                        <LogOut className="h-4 w-4" />
                        <span>Cerrar Sesión</span>
                    </Button>
                </div>
            </aside>
            <main className="flex-1 p-6 overflow-auto bg-muted/30 dark:bg-muted/10">{children}</main>
        </div>
     </>
  );
}
