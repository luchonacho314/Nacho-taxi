
'use client';

import Link from 'next/link';
import { usePathname, redirect } from 'next/navigation';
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
import { useUser, useFirestore, useDoc, useMemoFirebase } from '@/firebase';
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
  const [isDarkMode, setIsDarkMode] = useState(false);
  const { user, isUserLoading } = useUser();
  const firestore = useFirestore();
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

  // Real-time listener for unread messages in any active service (Admin only)
  useEffect(() => {
    if (!user || !firestore || isUserLoading || !adminData) return;

    // Solo un admin puede realizar esta consulta global en taxi_requests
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
          // Update internal track
          lastMessageTimestamps.current[serviceId] = msgTime;
        }
      });

      // Clear alert if we are on the dispatch page where chats are visible
      if (pathname === '/admin/nuevo-servicio') {
        setHasUnread(false);
      } else {
        setHasUnread(unreadFound);
      }
    }, (error) => {
        console.warn("Permission restricted for messages check:", error.message);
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

  // Si ya cargó y no hay adminData, redirigir. Pero damos un margen de espera.
  if (!isLoadingAdmin && !adminData) {
      redirect('/login');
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
                            <Button variant="ghost" size="icon" className="relative">
                                <Menu className="h-6 w-6" />
                                {hasUnread && <span className="absolute top-1 right-1 flex h-2 w-2 rounded-full bg-primary animate-pulse" />}
                                <span className="sr-only">Abrir menú</span>
                            </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                            {menuItems.map((item) => (
                                <DropdownMenuItem key={item.href} asChild className={cn(pathname === item.href && "bg-accent")}>
                                    <Link href={item.href} className="flex items-center">
                                        <item.icon className={cn("mr-2 h-4 w-4", (item.href === '/admin/nuevo-servicio' && hasUnread) && "text-primary animate-pulse")} />
                                        <span>{item.label}</span>
                                        {(item.href === '/admin/nuevo-servicio' && hasUnread) && <span className="ml-auto flex h-2 w-2 rounded-full bg-primary animate-pulse" />}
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
                                pathname === item.href && "bg-muted text-primary",
                                (item.href === '/admin/nuevo-servicio' && hasUnread) && "text-primary font-bold"
                            )}
                        >
                            <item.icon className={cn("h-4 w-4", (item.href === '/admin/nuevo-servicio' && hasUnread) && "animate-pulse")} />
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
