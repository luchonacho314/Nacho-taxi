'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Building, Car, CreditCard, Home, MessageSquare, Shield } from 'lucide-react';
import { MobileFrame } from '@/components/ui/mobile-frame';
import { cn } from '@/lib/utils';

const menuItems = [
  { href: '/admin/dashboard', label: 'Dashboard', icon: Home },
  { href: '/admin/porterias', label: 'Porterías', icon: Building },
  { href: '/admin/conductores', label: 'Conductores', icon: Car },
  { href: '/admin/billetera', label: 'Billetera', icon: CreditCard },
  { href: '/admin/mensajes', label: 'Mensajes', icon: MessageSquare },
];

function BottomNavItem({ href, label, icon: Icon, isActive }: { href: string; label: string; icon: React.ElementType; isActive: boolean; }) {
    return (
        <Link href={href} className={cn(
            "flex flex-col items-center justify-center gap-1 w-full h-full text-xs transition-colors",
            isActive ? "text-primary" : "text-muted-foreground hover:text-primary/80"
        )}>
            <Icon className="h-5 w-5" />
            <span>{label}</span>
        </Link>
    );
}

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  
  return (
     <div className="flex min-h-screen w-full items-center justify-center bg-zinc-100 dark:bg-zinc-950 p-4">
        <MobileFrame className="flex flex-col p-0">
            <header className="sticky top-0 z-10 flex h-16 shrink-0 items-center justify-center border-b bg-card px-4">
                <div className="flex items-center gap-2">
                    <Shield className="h-6 w-6 text-primary" />
                    <h1 className="text-lg font-semibold font-headline">Admin Panel</h1>
                </div>
            </header>
            <main className="flex-1 overflow-y-auto bg-background">
                {children}
            </main>
            <nav className="h-16 w-full border-t bg-card grid grid-cols-5 shrink-0">
                {menuItems.map((item) => (
                    <BottomNavItem 
                        key={item.href}
                        href={item.href}
                        label={item.label}
                        icon={item.icon}
                        isActive={pathname === item.href}
                    />
                ))}
            </nav>
        </MobileFrame>
     </div>
  );
}
