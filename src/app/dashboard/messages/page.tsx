"use client";

import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { useDriver } from '@/context/DriverContext';
import { Button } from '@/components/ui/button';
import { MobileFrame } from '@/components/ui/mobile-frame';
import { ChatWindow } from '@/components/chat/chat-window';

export default function MessagesPage() {
  const { serviceRequest } = useDriver();

  return (
    <div className="flex min-h-screen w-full items-center justify-center bg-zinc-100 dark:bg-zinc-950 p-4">
      <MobileFrame>
        <div className="flex h-full w-full flex-col">
          <header className="sticky top-0 z-10 flex h-16 shrink-0 items-center border-b bg-card px-4">
            <Link href="/dashboard" passHref>
              <Button variant="ghost" size="icon">
                <ArrowLeft className="h-5 w-5" />
                <span className="sr-only">Volver al Dashboard</span>
              </Button>
            </Link>
            <h1 className="flex-1 text-center text-lg font-semibold">Chat de Servicio</h1>
            <div className="w-9"></div> {/* Spacer */}
          </header>
          <main className="flex flex-1 flex-col overflow-hidden">
            {serviceRequest ? (
              <ChatWindow taxiRequestId={serviceRequest.id} currentUserType="driver" />
            ) : (
              <div className="flex flex-1 items-center justify-center text-center text-muted-foreground p-8">
                <p>No tienes un servicio activo para poder chatear con el pasajero.</p>
              </div>
            )}
          </main>
        </div>
      </MobileFrame>
    </div>
  );
}
