
'use client';

import { useState, useEffect, useRef } from 'react';
import { Send, Loader2 } from 'lucide-react';
import { useUser, useFirestore, useCollection, useMemoFirebase, addDocumentNonBlocking, updateDocumentNonBlocking } from '@/firebase';
import { collection, query, orderBy, serverTimestamp, doc } from 'firebase/firestore';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { cn } from '@/lib/utils';
import { format } from 'date-fns';

type ChatMessage = {
  id: string;
  text: string;
  senderId: string;
  senderType: 'driver' | 'business' | 'admin';
  timestamp: any; // Firestore Timestamp
};

interface ChatWindowProps {
  taxiRequestId: string;
  currentUserType: 'driver' | 'business' | 'admin';
}

export function ChatWindow({ taxiRequestId, currentUserType }: ChatWindowProps) {
  const { user } = useUser();
  const firestore = useFirestore();
  const [newMessage, setNewMessage] = useState('');
  const scrollAreaRef = useRef<HTMLDivElement>(null);

  const messagesQuery = useMemoFirebase(() => 
    taxiRequestId ? query(collection(firestore, 'taxi_requests', taxiRequestId, 'messages'), orderBy('timestamp', 'asc')) : null
  , [firestore, taxiRequestId]);

  const { data: messages, isLoading } = useCollection<ChatMessage>(messagesQuery);

  const scrollToBottom = () => {
    const viewport = scrollAreaRef.current?.querySelector('div[data-radix-scroll-area-viewport]');
    if (viewport) {
      setTimeout(() => {
        viewport.scrollTop = viewport.scrollHeight;
      }, 100);
    }
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const handleSendMessage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMessage.trim() || !user || !firestore) return;

    const messagesColRef = collection(firestore, 'taxi_requests', taxiRequestId, 'messages');
    
    const messageData = {
      text: newMessage,
      senderId: user.uid,
      senderType: currentUserType,
      timestamp: serverTimestamp(),
    };

    addDocumentNonBlocking(messagesColRef, messageData);
    
    const requestDocRef = doc(firestore, 'taxi_requests', taxiRequestId);
    updateDocumentNonBlocking(requestDocRef, {
        lastMessage: {
            text: newMessage,
            senderId: user.uid,
            timestamp: serverTimestamp()
        }
    });

    setNewMessage('');
  };

  const getFallback = (senderType: 'driver' | 'business' | 'admin') => {
    switch (senderType) {
        case 'driver': return 'C';
        case 'business': return 'P';
        case 'admin': return 'A';
        default: return '?';
    }
  }

  if (isLoading) {
      return <div className="flex h-full items-center justify-center"><Loader2 className="h-6 w-6 animate-spin" /></div>
  }

  return (
    <div className="flex h-full flex-col">
      <ScrollArea className="flex-1" ref={scrollAreaRef}>
        <div className="p-4 space-y-4">
          {messages && messages.map((msg) => {
            const isSender = msg.senderId === user?.uid;
            return (
              <div
                key={msg.id}
                className={cn("flex items-end gap-2", isSender ? 'justify-end' : 'justify-start')}
              >
                {!isSender && (
                  <Avatar className="h-8 w-8">
                    <AvatarFallback>{getFallback(msg.senderType)}</AvatarFallback>
                  </Avatar>
                )}
                <div
                  className={cn(
                    "max-w-[75%] rounded-lg px-3 py-2",
                    isSender ? 'bg-primary text-primary-foreground' : 'bg-muted'
                  )}
                >
                  <p className="text-sm">{msg.text}</p>
                  <p className={cn("text-xs mt-1 text-right", isSender ? 'text-primary-foreground/70' : 'text-muted-foreground')}>
                    {msg.timestamp ? format(msg.timestamp.toDate(), 'p') : '...'}
                  </p>
                </div>
                {isSender && (
                  <Avatar className="h-8 w-8">
                    <AvatarFallback>{getFallback(msg.senderType)}</AvatarFallback>
                  </Avatar>
                )}
              </div>
            );
          })}
           {messages?.length === 0 && !isLoading && (
              <div className="text-center text-muted-foreground py-16">
                  <p>Aún no hay mensajes. ¡Inicia la conversación!</p>
              </div>
            )}
        </div>
      </ScrollArea>
      <div className="border-t bg-card p-2">
        <form onSubmit={handleSendMessage} className="flex items-center gap-2">
          <Input
            type="text"
            placeholder="Escribe un mensaje..."
            className="flex-1"
            value={newMessage}
            onChange={(e) => setNewMessage(e.target.value)}
            disabled={!user}
          />
          <Button type="submit" size="icon" disabled={!newMessage.trim() || !user}>
            <Send className="h-5 w-5" />
            <span className="sr-only">Enviar</span>
          </Button>
        </form>
      </div>
    </div>
  );
}
