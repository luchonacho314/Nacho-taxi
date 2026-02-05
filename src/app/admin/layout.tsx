
'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { 
  Building, 
  Car, 
  CreditCard, 
  Home, 
  MessageSquare, 
  Menu, 
  LogOut, 
  Settings, 
  Send, 
  Loader2, 
  History, 
  Users, 
  PanelLeftClose, 
  PanelLeftOpen,
  Sun,
  Moon
} from 'lucide-react';
import { MobileFrame } from '@/components/ui/mobile-frame';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { useUser, useFirestore, useAuth } from '@/firebase';
import { doc, getDoc } from 'firebase/firestore';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';

const menuItems = [
  { href: '/admin/dashboard', label: 'Panel', icon: Home },
  { href: '/admin/porterias', label: 'Porterías', icon: Building },
  { href: '/admin/conductores', label: 'Conductores', icon: Car },
  { href: '/admin/admins', label: 'Admins', icon: Users },
  { href: '/admin/billetera', label: 'Billetera', icon: CreditCard },
  { href: '/admin/nuevo-servicio', label: 'Despacho', icon: Send },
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
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [theme, setTheme] = useState<'light' | 'dark'>('light');

  useEffect(() => {
    // Inicializar tema desde localStorage
    const savedTheme = localStorage.getItem('admin-theme') as 'light' | 'dark' | null;
    if (savedTheme) {
      setTheme(savedTheme);
      if (savedTheme === 'dark') document.documentElement.classList.add('dark');
    }
  }, []);

  const toggleTheme = () => {
    const newTheme = theme === 'light' ? 'dark' : 'light';
    setTheme(newTheme);
    localStorage.setItem('admin-theme', newTheme);
    if (newTheme === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  };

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

  const NavItem = ({ item, collapsed }: { item: typeof menuItems[0], collapsed: boolean }) => {
    const active = pathname === item.href;
    
    const content = (
      <Link
        href={item.href}
        className={cn(
          "flex items-center gap-4 rounded-xl px-4 py-4 text-sm font-black uppercase transition-all border-2 border-transparent",
          active 
            ? "bg-primary text-black border-black shadow-[4px_4px_0px_rgba(0,0,0,1)] dark:shadow-[4px_4px_0px_rgba(255,215,0,0.3)]" 
            : "text-muted-foreground hover:bg-muted hover:text-primary",
          collapsed && "justify-center px-0 w-12 h-12 mx-auto"
        )}
      >
        <item.icon className={cn("h-5 w-5 shrink-0", collapsed && "h-6 w-6")} />
        {!collapsed && <span>{item.label}</span>}
      </Link>
    );

    if (collapsed) {
      return (
        <TooltipProvider delayDuration={0}>
          <Tooltip>
            <TooltipTrigger asChild>
              {content}
            </TooltipTrigger>
            <TooltipContent side="right" className="font-black uppercase bg-black text-white border-none">
              {item.label}
            </TooltipContent>
          </Tooltip>
        </TooltipProvider>
      );
    }

    return content;
  };

  const NavContent = ({ collapsed = false }: { collapsed?: boolean }) => (
    <div className="flex flex-col h-full py-6">
        <div className={cn("space-y-2 px-4", collapsed && "px-0")}>
            {menuItems.map((item) => (
                <NavItem key={item.href} item={item} collapsed={collapsed} />
            ))}
        </div>
        <div className={cn("mt-auto border-t-2 border-black dark:border-zinc-800 p-4 pt-6", collapsed && "p-2 border-none")}>
            <Button 
                onClick={() => auth?.signOut()} 
                variant="destructive" 
                className={cn(
                  "w-full justify-start gap-4 font-black uppercase h-14 rounded-xl border-2 border-black shadow-[4px_4px_0px_rgba(0,0,0,1)] active:shadow-none active:translate-x-[2px] active:translate-y-[2px] transition-all",
                  collapsed && "justify-center p-0 w-12 h-12 mx-auto shadow-none"
                )}
            >
                <LogOut className="h-5 w-5 shrink-0" />
                {!collapsed && <span>Cerrar Sesión</span>}
            </Button>
        </div>
    </div>
  );

  return (
     <>
        {/* MOBILE VIEW */}
        <div className="md:hidden">
            <div className="flex min-h-screen w-full items-center justify-center bg-zinc-100 dark:bg-zinc-950 p-4">
            <MobileFrame className="flex flex-col p-0 border-none">
                <header className="sticky top-0 z-40 flex h-16 shrink-0 items-center justify-between border-b-4 border-black bg-primary px-4">
                    <div className="flex items-center gap-3 text-black">
                        <div className="relative flex h-10 w-10 items-center justify-center rounded-full border-2 border-black bg-white">
                            <span className="font-logo text-[10px] font-bold leading-none text-center text-black">Nacho<br/>taxi</span>
                        </div>
                        <h1 className="text-xl font-black font-headline tracking-tighter uppercase">ADMIN</h1>
                    </div>
                    
                    <div className="flex items-center gap-1">
                        <Button 
                          variant="ghost" 
                          size="icon" 
                          onClick={toggleTheme}
                          className="h-12 w-12 text-black hover:bg-black/5"
                        >
                          {theme === 'dark' ? <Sun className="h-6 w-6" /> : <Moon className="h-6 w-6" />}
                        </Button>
                        <Sheet open={isMenuOpen} onOpenChange={setIsMenuOpen}>
                            <SheetTrigger asChild>
                                <Button variant="ghost" size="icon" className="h-12 w-12 text-black hover:bg-black/5">
                                    <Menu className="h-8 w-8" />
                                </Button>
                            </SheetTrigger>
                            <SheetContent side="left" className="w-[300px] p-0 border-r-4 border-black dark:border-zinc-800 bg-white dark:bg-zinc-950">
                                <SheetHeader className="p-6 border-b-4 border-black bg-primary">
                                    <SheetTitle className="flex items-center gap-3 font-black text-2xl tracking-tighter uppercase text-black">
                                        <div className="relative flex h-10 w-10 items-center justify-center rounded-full border-2 border-black bg-white">
                                            <span className="font-logo text-[10px] font-bold leading-none text-black">Nacho<br/>taxi</span>
                                        </div>
                                        MENÚ
                                    </SheetTitle>
                                </SheetHeader>
                                <NavContent />
                            </SheetContent>
                        </Sheet>
                    </div>
                </header>
                <main className="flex-1 overflow-y-auto bg-background">{children}</main>
            </MobileFrame>
            </div>
        </div>

        {/* DESKTOP VIEW */}
        <div className="hidden md:flex min-h-screen w-full bg-background">
            <aside className={cn(
              "flex-shrink-0 border-r-4 border-black dark:border-zinc-800 bg-white dark:bg-zinc-950 flex flex-col shadow-[10px_0_0_rgba(0,0,0,0.05)] transition-all duration-300",
              isCollapsed ? "w-20" : "w-64"
            )}>
                <div className="flex h-20 items-center justify-between border-b-4 border-black px-4 bg-primary overflow-hidden">
                    {!isCollapsed && <span className="font-black text-2xl tracking-tighter uppercase text-black truncate">NACHO TAXI</span>}
                    <div className="flex items-center gap-1">
                        <Button 
                          variant="ghost" 
                          size="icon" 
                          onClick={toggleTheme}
                          className="text-black hover:bg-black/10 shrink-0 h-10 w-10"
                        >
                          {theme === 'dark' ? <Sun className="h-6 w-6" /> : <Moon className="h-6 w-6" />}
                        </Button>
                        <Button 
                          variant="ghost" 
                          size="icon" 
                          onClick={() => setIsCollapsed(!isCollapsed)}
                          className="text-black hover:bg-black/10 shrink-0 h-10 w-10"
                        >
                          {isCollapsed ? <PanelLeftOpen className="h-6 w-6" /> : <PanelLeftClose className="h-6 w-6" />}
                        </Button>
                    </div>
                </div>
                <nav className="flex-1 overflow-y-auto overflow-x-hidden">
                    <NavContent collapsed={isCollapsed} />
                </nav>
            </aside>
            <main className="flex-1 p-8 overflow-auto bg-zinc-50 dark:bg-zinc-900 transition-all duration-300">
                <div className={cn(
                  "mx-auto animate-in fade-in duration-500",
                  isCollapsed ? "max-w-full px-4" : "max-w-7xl"
                )}>
                    {children}
                </div>
            </main>
        </div>
     </>
  );
}
