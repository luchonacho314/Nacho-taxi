"use client";

import Link from 'next/link';
import { ArrowLeft, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { MobileFrame } from '@/components/ui/mobile-frame';
import { ChatWindow } from '@/components/chat/chat-window';
import { useUser, useFirestore, useCollection, useMemoFirebase } from '@/firebase';
import { collection, query, where, limit } from 'firebase/firestore';
import { useMemo } from 'react';

export default function MessagesPage() {
  const { user } = useUser();
  const firestore = useFirestore();

  const activeServiceQuery = useMemoFirebase(() => 
    user ? query(
        collection(firestore, 'taxi_requests'),
        where('driverId', '==', user.uid),
        where('status', 'in', ['accepted', 'arrived', 'started']),
        limit(1)
    ) : null
  , [user, firestore]);

  const { data: activeServices, isLoading } = useCollection(activeServiceQuery);
  const serviceRequest = useMemo(() => activeServices?.[0], [activeServices]);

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
            {isLoading && (
                 <div className="flex flex-1 items-center justify-center">
                    <Loader2 className="h-6 w-6 animate-spin" />
                 </div>
            )}
            {!isLoading && serviceRequest ? (
              <ChatWindow taxiRequestId={serviceRequest.id} currentUserType="driver" />
            ) : !isLoading && (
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
