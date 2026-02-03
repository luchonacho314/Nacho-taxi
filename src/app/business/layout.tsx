
'use client';

import Link from 'next/link';
import { useUser, useFirestore, useAuth } from '@/firebase';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Building, CreditCard, Home, LogOut, Menu, User, Loader2, MessageSquare, History } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { doc, getDoc } from 'firebase/firestore';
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
  { href: '/business/profile', label: 'Perfil', icon: User },
];

export default function BusinessLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, isUserLoading } = useUser();
  const firestore = useFirestore();
  const auth = useAuth();
  
  const [isAuthorized, setIsAuthorized] = useState<boolean | null>(null);

  useEffect(() => {
    if (isUserLoading) return;
    if (!user) {
      router.replace('/login');
      return;
    }

    async function checkRole() {
      const docSnap = await getDoc(doc(firestore, 'businesses', user!.uid));
      if (docSnap.exists()) {
        setIsAuthorized(true);
      } else {
        router.replace('/login');
      }
    }
    checkRole();
  }, [user, isUserLoading, router, firestore]);

  if (isUserLoading || isAuthorized === null) {
    return (
      <div className="flex h-screen w-full items-center justify-center bg-background">
        <Loader2 className="h-10 w-10 animate-spin text-primary" />
      </div>
    );
  }

  return (
     <>
        <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between border-b bg-background px-4 md:hidden">
            <h1 className="text-lg font-bold font-headline uppercase tracking-tight">Portería</h1>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="icon"><Menu className="h-5 w-5" /></Button>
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
                    <span>Cerrar Sesión</span>
                  </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
        </header>
        <div className="md:grid md:grid-cols-[256px_1fr] min-h-screen w-full">
            <aside className="hidden md:flex flex-col border-r bg-card">
                <div className="flex h-16 items-center border-b px-6 font-bold">PORTERÍA</div>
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
                    <Button onClick={() => auth?.signOut()} variant="ghost" className="w-full justify-start">Cerrar Sesión</Button>
                </div>
            </aside>
            <main className="flex-1 overflow-auto bg-muted/30">{children}</main>
        </div>
     </>
  );
}
