
'use client';

import Link from 'next/link';
import { useUser, useFirestore, useAuth } from '@/firebase';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Building, CreditCard, Home, LogOut, Menu, User, Loader2, MessageSquare, History } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { doc, getDoc } from 'firebase/firestore';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet';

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
  const [isMenuOpen, setIsMenuOpen] = useState(false);

  useEffect(() => {
    if (isUserLoading) return;
    if (!user) {
      router.replace('/login');
      return;
    }

    async function checkRole() {
      try {
        const docSnap = await getDoc(doc(firestore, 'businesses', user!.uid));
        if (docSnap.exists()) {
          setIsAuthorized(true);
        } else {
          router.replace('/login');
        }
      } catch (e) {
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
        {/* MOBILE HEADER */}
        <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between border-b bg-background px-4 md:hidden">
            <h1 className="text-lg font-black font-headline uppercase tracking-tight">PORTERÍA</h1>
            
            <Sheet open={isMenuOpen} onOpenChange={setIsMenuOpen}>
                <SheetTrigger asChild>
                    <Button variant="ghost" size="icon" className="h-12 w-12 text-primary">
                        <Menu className="h-8 w-8" />
                    </Button>
                </SheetTrigger>
                <SheetContent side="left" className="w-[280px] p-0 border-r-4 border-primary">
                    <SheetHeader className="p-6 border-b bg-muted/30">
                        <SheetTitle className="font-black text-2xl tracking-tighter uppercase">MENÚ PORTERÍA</SheetTitle>
                    </SheetHeader>
                    <NavContent />
                </SheetContent>
            </Sheet>
        </header>

        {/* DESKTOP LAYOUT */}
        <div className="md:grid md:grid-cols-[256px_1fr] min-h-screen w-full">
            <aside className="hidden md:flex flex-col border-r-4 border-black bg-card shadow-[10px_0_0_rgba(0,0,0,0.02)]">
                <div className="flex h-20 items-center border-b-4 border-black px-6 bg-black text-white">
                    <span className="font-black text-xl tracking-tighter uppercase">NACHO TAXI</span>
                </div>
                <nav className="flex-1 pt-4">
                    <NavContent />
                </nav>
            </aside>
            <main className="flex-1 overflow-auto bg-zinc-50 dark:bg-zinc-950">
                <div className="max-w-5xl mx-auto p-4 md:p-8">
                    {children}
                </div>
            </main>
        </div>
     </>
  );
}
