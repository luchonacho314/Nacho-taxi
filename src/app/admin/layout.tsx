
'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Building, Car, CreditCard, Home, MessageSquare, Menu, LogOut, Settings, Send, Loader2, History, Users, X } from 'lucide-react';
import { MobileFrame } from '@/components/ui/mobile-frame';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { useUser, useFirestore, useAuth } from '@/firebase';
import { doc, getDoc } from 'firebase/firestore';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet';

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
  const [isMenuOpen, setIsMenuOpen] = useState(false);

  useEffect(() => {
    if (isUserLoading) return;
    if (!user) {
      router.replace('/login');
      return;
    }

    async function checkRole() {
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

  const NavContent = () => (
    <div className="flex flex-col h-full py-4">
        <div className="space-y-1 px-2">
            {menuItems.map((item) => (
                <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setIsMenuOpen(false)}
                    className={cn(
                        "flex items-center gap-3 rounded-lg px-3 py-3 text-sm font-bold uppercase transition-all hover:bg-muted hover:text-primary",
                        pathname === item.href ? "bg-primary text-black" : "text-muted-foreground"
                    )}
                >
                    <item.icon className="h-5 w-5" />
                    {item.label}
                </Link>
            ))}
        </div>
        <div className="mt-auto border-t p-4 pt-6">
            <Button 
                onClick={() => auth?.signOut()} 
                variant="destructive" 
                className="w-full justify-start gap-3 font-black uppercase h-12"
            >
                <LogOut className="h-5 w-5" />
                Cerrar Sesión
            </Button>
        </div>
    </div>
  );

  return (
     <>
        {/* MOBILE VIEW */}
        <div className="md:hidden">
            <div className="flex min-h-screen w-full items-center justify-center bg-zinc-100 dark:bg-zinc-950 p-4">
            <MobileFrame className="flex flex-col p-0">
                <header className="sticky top-0 z-40 flex h-16 shrink-0 items-center justify-between border-b bg-card px-4">
                    <div className="flex items-center gap-3">
                        <div className="relative flex h-9 w-9 items-center justify-center rounded-full border-2 border-foreground bg-muted">
                            <span className="font-logo text-[10px] font-bold leading-none text-center">Nacho<br/>taxi</span>
                        </div>
                        <h1 className="text-lg font-black font-headline tracking-tighter uppercase">ADMIN</h1>
                    </div>
                    
                    <Sheet open={isMenuOpen} onOpenChange={setIsMenuOpen}>
                        <SheetTrigger asChild>
                            <Button variant="ghost" size="icon" className="h-12 w-12 text-primary">
                                <Menu className="h-8 w-8" />
                            </Button>
                        </SheetTrigger>
                        <SheetContent side="left" className="w-[280px] p-0 border-r-4 border-primary">
                            <SheetHeader className="p-6 border-b bg-muted/30">
                                <SheetTitle className="flex items-center gap-3 font-black text-2xl tracking-tighter uppercase">
                                    <div className="relative flex h-10 w-10 items-center justify-center rounded-full border-2 border-black bg-primary">
                                        <span className="font-logo text-[10px] font-bold leading-none text-black">Nacho<br/>taxi</span>
                                    </div>
                                    MENÚ
                                </SheetTitle>
                            </SheetHeader>
                            <NavContent />
                        </SheetContent>
                    </Sheet>
                </header>
                <main className="flex-1 overflow-y-auto bg-background">{children}</main>
            </MobileFrame>
            </div>
        </div>

        {/* DESKTOP VIEW */}
        <div className="hidden md:flex min-h-screen w-full">
            <aside className="w-64 flex-shrink-0 border-r-4 border-black bg-card flex flex-col shadow-[10px_0_0_rgba(0,0,0,0.02)]">
                <div className="flex h-20 items-center border-b-4 border-black px-6 bg-primary">
                    <span className="font-black text-2xl tracking-tighter uppercase text-black">NACHO TAXI</span>
                </div>
                <nav className="flex-1 overflow-y-auto pt-4">
                    <NavContent />
                </nav>
            </aside>
            <main className="flex-1 p-8 overflow-auto bg-zinc-50 dark:bg-zinc-950">
                <div className="max-w-7xl mx-auto">
                    {children}
                </div>
            </main>
        </div>
     </>
  );
}
