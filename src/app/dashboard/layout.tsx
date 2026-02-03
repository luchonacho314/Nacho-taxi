
'use client';

import Link from 'next/link';
import { useUser, useFirestore, useDoc, useMemoFirebase, useAuth } from '@/firebase';
import { usePathname, useRouter } from 'next/navigation';
import { collection, query, where, onSnapshot, doc } from 'firebase/firestore';
import { Car, CreditCard, Home, LogOut, Menu, Moon, Sun, User, Loader2, MessageSquare, History } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useEffect, useState, useCallback, useRef } from 'react';
import { cn } from '@/lib/utils';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

const menuItems = [
  { href: '/dashboard', label: 'Turno', icon: Home },
  { href: '/dashboard/history', label: 'Historial', icon: History },
  { href: '/dashboard/messages', label: 'Mensajes', icon: MessageSquare },
  { href: '/dashboard/wallet', label: 'Billetera', icon: CreditCard },
  { href: '/dashboard/profile', label: 'Perfil', icon: User },
];

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, isUserLoading } = useUser();
  const firestore = useFirestore();
  const auth = useAuth();
  
  const [hasUnread, setHasUnread] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const lastMessageTimestamps = useRef<Record<string, any>>({});

  const driverDocRef = useMemoFirebase(() => (user && firestore) ? doc(firestore, 'taxi_drivers', user.uid) : null, [firestore, user]);
  const { data: driverData, isLoading: isDriverLoading } = useDoc(driverDocRef);

  // Redirección segura mediante efecto para Conductor
  useEffect(() => {
    if (!isUserLoading && !isDriverLoading) {
      if (!user || !driverData) {
        router.replace('/login');
      }
    }
  }, [user, isUserLoading, driverData, isDriverLoading, router]);

  useEffect(() => {
    if (typeof window !== 'undefined') {
        audioRef.current = new Audio('/ping.mp3');
    }
  }, []);

  // Monitor de mensajes exclusivo para Conductor confirmado
  useEffect(() => {
    if (!user || !firestore || !driverData) return;

    const q = query(
      collection(firestore, 'taxi_requests'),
      where('driverId', '==', user.uid),
      where('status', 'in', ['accepted', 'arrived', 'started'])
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      snapshot.docChanges().forEach((change) => {
        const service = change.doc.data();
        const serviceId = change.doc.id;
        
        if (service.lastMessage && service.lastMessage.senderId !== user.uid) {
            const lastTime = lastMessageTimestamps.current[serviceId];
            const newTime = service.lastMessage.timestamp;
            if (newTime && (!lastTime || newTime.toMillis() > lastTime.toMillis())) {
                if (!pathname.includes('/dashboard/messages')) {
                    setHasUnread(true);
                    audioRef.current?.play().catch(() => {});
                }
            }
            lastMessageTimestamps.current[serviceId] = newTime;
        }
      });
    }, (error) => {
        console.warn("Monitor de Conductor en espera de estabilidad.");
    });

    return () => unsubscribe();
  }, [user, firestore, driverData, pathname]);

  if (isUserLoading || isDriverLoading) {
    return (
      <div className="flex h-screen w-full items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-4">
            <Loader2 className="h-10 w-10 animate-spin text-primary" />
            <p className="text-sm font-medium animate-pulse">Iniciando Conductor...</p>
        </div>
      </div>
    );
  }

  if (!user || !driverData) return null;

  return (
     <>
        <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between border-b bg-background px-4 md:hidden">
            <div className="flex items-center gap-3">
                <div className="relative flex h-9 w-9 items-center justify-center rounded-full border-2 border-foreground bg-muted">
                    <span className="font-logo text-[10px] font-bold leading-none text-center">Nacho<br/>taxi</span>
                </div>
                <h1 className="text-lg font-semibold font-headline">CONDUCTOR</h1>
            </div>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="icon" className="relative">
                    <Menu className="h-5 w-5" />
                    {hasUnread && <span className="absolute top-1 right-1 flex h-2 w-2 rounded-full bg-primary animate-pulse" />}
                  </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                  {menuItems.map((item) => (
                      <DropdownMenuItem key={item.href} asChild>
                          <Link href={item.href} className="flex items-center">
                              <item.icon className="mr-2 h-4 w-4" />
                              <span>{item.label}</span>
                          </Link>
                      </DropdownMenuItem>
                  ))}
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={() => auth?.signOut()}>
                    <LogOut className="mr-2 h-4 w-4" />
                    <span>Salir</span>
                  </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
        </header>
        <div className="md:grid md:grid-cols-[256px_1fr] min-h-screen w-full">
            <aside className="hidden md:flex w-64 flex-shrink-0 border-r bg-card flex flex-col">
                <div className="flex h-16 items-center border-b px-6">
                    <div className="flex items-center gap-3 font-semibold">
                        <div className="relative flex h-9 w-9 items-center justify-center rounded-full border-2 border-foreground bg-muted">
                            <span className="font-logo text-[10px] font-bold leading-none text-center">Nacho<br/>taxi</span>
                        </div>
                        <span>CONDUCTOR</span>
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
                    <Button onClick={() => auth?.signOut()} variant="ghost" className="w-full justify-start gap-3">
                        <LogOut className="h-4 w-4" />
                        <span>Cerrar Sesión</span>
                    </Button>
                </div>
            </aside>
            <main className="flex-1 overflow-auto bg-muted/30 dark:bg-muted/10">{children}</main>
        </div>
     </>
  );
}
