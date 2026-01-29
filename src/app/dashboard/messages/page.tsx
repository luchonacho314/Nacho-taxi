"use client";

import { Loader2 } from 'lucide-react';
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
    <div className="flex h-full w-full flex-col">
        <div className="space-y-1 mb-6 px-4 pt-4 md:px-6 md:pt-6">
            <h1 className="text-2xl font-bold font-headline tracking-tight">Chat de Servicio</h1>
            <p className="text-muted-foreground">Chatea con la portería si tienes un servicio activo.</p>
        </div>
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
  );
}
