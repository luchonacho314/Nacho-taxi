
'use client';

import { useState, useEffect, useRef } from 'react';
import { Send, Loader2, MessageCircle } from 'lucide-react';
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
            timestamp: serverTimestamp(),
            senderType: currentUserType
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
      return <div className="flex h-full items-center justify-center"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div>
  }

  return (
    <div className="flex h-full flex-col bg-zinc-50">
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
                  <Avatar className="h-8 w-8 border-2 border-black">
                    <AvatarFallback className="bg-primary text-black font-black text-[10px]">{getFallback(msg.senderType)}</AvatarFallback>
                  </Avatar>
                )}
                <div
                  className={cn(
                    "max-w-[85%] rounded-2xl px-4 py-2 shadow-sm border-2",
                    isSender 
                        ? 'bg-black text-white border-black rounded-br-none' 
                        : 'bg-white text-black border-zinc-200 rounded-bl-none'
                  )}
                >
                  <p className="text-sm font-medium leading-relaxed">{msg.text}</p>
                  <p className={cn("text-[9px] mt-1 text-right font-black uppercase", isSender ? 'text-white/50' : 'text-zinc-400')}>
                    {msg.timestamp && typeof msg.timestamp.toDate === 'function' ? format(msg.timestamp.toDate(), 'hh:mm a') : '...'}
                  </p>
                </div>
              </div>
            );
          })}
           {messages?.length === 0 && !isLoading && (
              <div className="text-center text-muted-foreground py-16 px-8">
                  <MessageCircle className="h-12 w-12 mx-auto mb-4 opacity-20" />
                  <p className="text-sm font-bold uppercase">Sin mensajes</p>
                  <p className="text-xs">Inicia la conversación con el conductor o la portería.</p>
              </div>
            )}
        </div>
      </ScrollArea>
      <div className="border-t-4 border-black bg-white p-4 sticky bottom-0">
        <form onSubmit={handleSendMessage} className="flex items-center gap-2">
          <Input
            type="text"
            placeholder="Escribe un mensaje..."
            className="flex-1 h-12 border-2 border-zinc-300 font-bold focus-visible:ring-primary"
            value={newMessage}
            onChange={(e) => setNewMessage(e.target.value)}
            autoComplete="off"
            disabled={!user}
          />
          <Button 
            type="submit" 
            size="icon" 
            className="h-12 w-12 rounded-xl bg-primary text-black hover:bg-primary/90 border-2 border-black shadow-[2px_2px_0px_rgba(0,0,0,1)] active:translate-x-[1px] active:translate-y-[1px] active:shadow-none transition-all"
            disabled={!newMessage.trim() || !user}
          >
            <Send className="h-5 w-5" />
            <span className="sr-only">Enviar</span>
          </Button>
        </form>
      </div>
    </div>
  );
}
