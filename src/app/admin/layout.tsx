'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Building, Car, CreditCard, Home, MessageSquare, PanelLeft, Shield } from 'lucide-react';

import {
  Sidebar,
  SidebarContent,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarInset,
  SidebarTrigger,
  useSidebar,
} from '@/components/ui/sidebar';
import { useUser } from '@/firebase';
import { MobileFrame } from '@/components/ui/mobile-frame';

const menuItems = [
  { href: '/admin/dashboard', label: 'Dashboard', icon: Home },
  { href: '/admin/porterias', label: 'Porterías', icon: Building },
  { href: '/admin/conductores', label: 'Conductores', icon: Car },
  { href: '/admin/billetera', label: 'Billetera', icon: CreditCard },
  { href: '/admin/mensajes', label: 'Mensajes', icon: MessageSquare },
];

function AdminSidebar() {
  const pathname = usePathname();
  const { isMobile } = useSidebar();
  
  return (
    <Sidebar collapsible={isMobile ? "offcanvas" : "icon"}>
        <SidebarHeader className="h-16 shrink-0 border-b flex items-center gap-2 justify-center group-data-[collapsible=icon]:justify-center">
             <Shield className="h-6 w-6 text-primary" />
             <span className="font-semibold font-headline text-lg group-data-[collapsible=icon]:hidden">
                Admin Panel
             </span>
        </SidebarHeader>
        <SidebarContent>
            <SidebarMenu>
                {menuItems.map((item) => (
                <SidebarMenuItem key={item.href}>
                    <SidebarMenuButton
                        asChild
                        isActive={pathname === item.href}
                        tooltip={{ children: item.label }}
                    >
                    <Link href={item.href}>
                        <item.icon />
                        <span>{item.label}</span>
                    </Link>
                    </SidebarMenuButton>
                </SidebarMenuItem>
                ))}
            </SidebarMenu>
        </SidebarContent>
    </Sidebar>
  );
}


export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { user, isUserLoading } = useUser();
  
  return (
     <div className="flex min-h-screen w-full items-center justify-center bg-zinc-100 dark:bg-zinc-950 p-0 md:p-4">
        <SidebarProvider>
            <MobileFrame className="md:rounded-none md:border-none md:shadow-none md:h-full md:w-full">
                <div className="flex h-full w-full">
                    <AdminSidebar />
                    <SidebarInset>
                        <header className="sticky top-0 z-10 flex h-16 shrink-0 items-center justify-between border-b bg-card px-4 md:hidden">
                            <SidebarTrigger>
                                <PanelLeft className="h-5 w-5" />
                            </SidebarTrigger>
                            <div className="flex items-center gap-2">
                                <Shield className="h-6 w-6 text-primary" />
                                <h1 className="text-lg font-semibold font-headline">Admin Panel</h1>
                            </div>
                            <div className="w-7"></div>
                        </header>
                        <main className="flex-1 overflow-y-auto">
                            {children}
                        </main>
                    </SidebarInset>
                </div>
            </MobileFrame>
        </SidebarProvider>
     </div>
  );
}
