
'use client';

import Link from 'next/link';
import { useUser, useFirestore } from '@/firebase'; // Added useFirestore
import { usePathname, redirect } from 'next/navigation';
import { collection, query, where, onSnapshot } from 'firebase/firestore'; // Added imports
import { Building, CreditCard, Home, LogOut, Menu, Moon, Sun, User, Loader2, MessageSquare, History } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useEffect, useState, useCallback, useRef } from 'react'; // Added useRef
import { cn } from '@/lib/utils';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

const menuItems = [
  { href: '/business/dashboard', label: 'Pedir Servicio', icon: Home },
  { href: '/business/history', label: 'Historial', icon: History },
  { href: '/business/messages', label: 'Mensajes', icon: MessageSquare },
  { href: '/business/billetera', label: 'Billetera', icon: CreditCard },
  { href: '/business/profile', label: 'Perfil de Negocio', icon: User },
];

export default function BusinessLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const { user, isUserLoading } = useUser();
  const firestore = useFirestore();
  const [hasUnread, setHasUnread] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const lastMessageTimestamps = useRef<Record<string, any>>({});
  const [isDarkMode, setIsDarkMode] = useState(false);
  const servicesRef = useRef<any[]>(); // To store previous services

  // Initialize audio for notification sound
  useEffect(() => {
    if (typeof window !== 'undefined') {
        audioRef.current = new Audio('/ping.mp3');
        audioRef.current.loop = false;
    }
  }, []);

  // Listen for new messages and newly accepted services
  useEffect(() => {
    if (!user || !firestore || isUserLoading) return;

    const q = query(
      collection(firestore, 'taxi_requests'),
      where('businessId', '==', user.uid),
      // Widen status to catch the transition from pending
      where('status', 'in', ['pending', 'accepted', 'arrived', 'started'])
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const currentServices = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      const previousServices = servicesRef.current;

      // Check for newly accepted service
      if (previousServices) {
          const newlyAcceptedService = currentServices.find(current => {
              const previous = previousServices.find(p => p.id === current.id);
              // This condition finds a service that just got accepted
              return previous && previous.status === 'pending' && current.status === 'accepted';
          });

          if (newlyAcceptedService) {
              // Trigger visual and audio alert for newly accepted service
              // The chat icon will pulse to indicate chat is available
              if (!pathname.includes('/business/messages')) {
                 setHasUnread(true);
                 audioRef.current?.play().catch(e => console.warn("Alert sound failed", e));
              }
          }
      }
      
      // Check for new messages on any active service
      snapshot.docChanges().forEach((change) => {
        if (change.type === 'added' || change.type === 'modified') {
          const service = change.doc.data();
          const serviceId = change.doc.id;

          if (service.lastMessage && service.lastMessage.senderId !== user.uid) {
            const lastKnownTimestamp = lastMessageTimestamps.current[serviceId];
            const newTimestamp = service.lastMessage.timestamp;

            if (newTimestamp && (!lastKnownTimestamp || newTimestamp.toMillis() > lastKnownTimestamp.toMillis())) {
              if (!pathname.includes('/business/messages')) {
                 setHasUnread(true);
                 audioRef.current?.play().catch(e => console.warn("Chat sound failed", e));
              }
            }
          }
          if (service.lastMessage?.timestamp) {
            lastMessageTimestamps.current[serviceId] = service.lastMessage.timestamp;
          }
        }
      });
      
      // Store current services for the next snapshot comparison
      servicesRef.current = currentServices;
    });

    return () => unsubscribe();
  }, [user, firestore, isUserLoading, pathname]);

  // Clear notification when on messages page
  useEffect(() => {
      if (pathname.includes('/business/messages')) {
          setHasUnread(false);
      }
  }, [pathname]);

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
     <>
        <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between border-b bg-background px-4 sm:px-6 md:hidden">
            <div className="flex items-center gap-3">
                <Link href="/business/dashboard" className="flex items-center gap-3 font-semibold">
                    <div className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-2 border-foreground bg-muted">
                        <span className="font-logo text-[10px] font-bold leading-none text-center">Nacho<br/>taxi</span>
                    </div>
                    <h1 className="text-lg font-semibold font-headline">PORTERÍA</h1>
                </Link>
            </div>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="icon" className="relative">
                  <Menu className="h-5 w-5" />
                  {hasUnread && <span className="absolute top-1 right-1 flex h-2 w-2 rounded-full bg-primary animate-pulse" />}
                  <span className="sr-only">Abrir menú</span>
                  </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                  {menuItems.map((item) => (
                      <DropdownMenuItem key={item.href} asChild className={cn(pathname === item.href && "bg-accent")}>
                          <Link href={item.href} className="flex items-center">
                              <item.icon className="mr-2 h-4 w-4" />
                              <span>{item.label}</span>
                              {item.label === 'Mensajes' && hasUnread && <span className="ml-auto flex h-2 w-2 rounded-full bg-primary animate-pulse" />}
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
        <div className="md:grid md:grid-cols-[256px_1fr] min-h-screen w-full">
            <aside className="hidden md:flex w-64 flex-shrink-0 border-r bg-card  flex-col">
                <div className="flex h-16 items-center border-b px-6">
                    <Link href="/business/dashboard" className="flex items-center gap-3 font-semibold">
                        <div className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-2 border-foreground bg-muted">
                            <span className="font-logo text-[10px] font-bold leading-none text-center">Nacho<br/>taxi</span>
                        </div>
                        <span>PORTERÍA</span>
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
                                item.label === 'Mensajes' && hasUnread && "text-primary"
                            )}
                        >
                            <item.icon className={cn("h-4 w-4", item.label === 'Mensajes' && hasUnread && "animate-pulse")} />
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
            <main className="flex-1 overflow-auto bg-muted/30 dark:bg-muted/10">
                {children}
            </main>
        </div>
     </>
  );
}
