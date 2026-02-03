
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

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [isDarkMode, setIsDarkMode] = useState(false);
  const { user, isUserLoading } = useUser();
  const firestore = useFirestore();
  const auth = useAuth();
  const [hasUnread, setHasUnread] = useState(false);
  const lastMessageTimestamps = useRef<Record<string, any>>({});

  // Verify Admin Role
  const adminDocRef = useMemoFirebase(() => user ? doc(firestore, 'admins', user.uid) : null, [firestore, user]);
  const { data: adminData, isLoading: isLoadingAdmin } = useDoc(adminDocRef);

  useEffect(() => {
    const isDark = localStorage.getItem('darkMode') === 'true';
    if (isDark) {
        document.documentElement.classList.add('dark');
    } else {
        document.documentElement.classList.remove('dark');
    }
    setIsDarkMode(isDark);
  }, []);

  // Redirección segura si no es admin, solo tras cargar datos
  useEffect(() => {
    if (!isUserLoading && !isLoadingAdmin) {
      if (!user || !adminData) {
        router.replace('/login');
      }
    }
  }, [user, adminData, isUserLoading, isLoadingAdmin, router]);

  // Proceso de escucha de mensajes SOLO si se confirma que es admin
  useEffect(() => {
    if (!user || !firestore || isUserLoading || !adminData) return;

    const q = query(
      collection(firestore, 'taxi_requests'),
      where('status', 'in', ['accepted', 'arrived', 'started'])
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      let unreadFound = false;
      snapshot.docs.forEach(doc => {
        const service = doc.data();
        if (service.lastMessage && service.lastMessage.senderType !== 'admin') {
          const serviceId = doc.id;
          const lastSeen = lastMessageTimestamps.current[serviceId];
          const msgTime = service.lastMessage.timestamp;

          if (msgTime && (!lastSeen || msgTime.toMillis() > lastSeen.toMillis())) {
            unreadFound = true;
          }
          lastMessageTimestamps.current[serviceId] = msgTime;
        }
      });

      if (pathname === '/admin/nuevo-servicio') {
        setHasUnread(false);
      } else {
        setHasUnread(unreadFound);
      }
    }, (error) => {
        console.warn("Consulta restringida:", error.message);
    });

    return () => unsubscribe();
  }, [user, firestore, isUserLoading, pathname, adminData]);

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
  
  if (isUserLoading || isLoadingAdmin) {
      return (
        <div className="flex h-screen w-full items-center justify-center">
            <Loader2 className="h-8 w-8 animate-spin" />
        </div>
      )
  }

  if (!user || !adminData) {
      return null;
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
                        <h1 className="text-lg font-semibold font-headline">ADMIN</h1>
                    </div>
                    <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon" className="relative">
                                <Menu className="h-6 w-6" />
                                {hasUnread && <span className="absolute top-1 right-1 flex h-2 w-2 rounded-full bg-primary animate-pulse" />}
                                <span className="sr-only">Menú</span>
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
                            <DropdownMenuItem onClick={() => auth.signOut()}>
                                <LogOut className="mr-2 h-4 w-4" />
                                <span>Cerrar Sesión</span>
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
                    <div className="flex items-center gap-3 font-semibold">
                        <div className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-2 border-foreground bg-muted">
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
                    <Button onClick={() => auth.signOut()} variant="ghost" className="w-full justify-start gap-3">
                        <LogOut className="h-4 w-4" />
                        <span>Cerrar Sesión</span>
                    </Button>
                </div>
            </aside>
            <main className="flex-1 p-6 overflow-auto bg-muted/30 dark:bg-muted/10">
                {children}
            </main>
        </div>
     </>
  );
}
