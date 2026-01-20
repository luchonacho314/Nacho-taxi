"use client";

import { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { ArrowLeft, Send } from 'lucide-react';
import { useDriver } from '@/context/DriverContext';
import { Button } from '@/components/ui/button';
import { MobileFrame } from '@/components/ui/mobile-frame';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Input } from '@/components/ui/input';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { cn } from '@/lib/utils';

type ChatMessage = {
  id: string;
  text: string;
  sender: 'driver' | 'passenger';
  timestamp: string;
};

export default function MessagesPage() {
  const { serviceRequest } = useDriver();
  const [messages, setMessages] = useState<ChatMessage[]>([
    { id: '1', text: 'Hola, ya estoy en camino.', sender: 'driver', timestamp: '10:30 AM' },
    { id: '2', text: 'Perfecto, te espero en la portería.', sender: 'passenger', timestamp: '10:31 AM' },
    { id: '3', text: 'Por favor, ¿puedes esperar 2 minutos? Ya bajo.', sender: 'passenger', timestamp: '10:38 AM' },
  ]);
  const [newMessage, setNewMessage] = useState('');
  const scrollAreaRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const viewport = scrollAreaRef.current?.querySelector('div[data-radix-scroll-area-viewport]');
    if (viewport) {
        viewport.scrollTop = viewport.scrollHeight;
    }
  }, [messages]);

  const handleSendMessage = (e: React.FormEvent) => {
    e.preventDefault();
    if (newMessage.trim() === '') return;

    const driverMessage: ChatMessage = {
      id: String(messages.length + 1),
      text: newMessage,
      sender: 'driver',
      timestamp: new Date().toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' }),
    };

    setMessages(prev => [...prev, driverMessage]);
    setNewMessage('');

    // Simulate passenger response
    setTimeout(() => {
      const passengerResponse: ChatMessage = {
        id: String(messages.length + 2),
        text: 'Ok, gracias!',
        sender: 'passenger',
        timestamp: new Date().toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' }),
      };
      setMessages(prev => [...prev, passengerResponse]);
    }, 1500);
  };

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
              <>
                <ScrollArea className="flex-1" ref={scrollAreaRef}>
                  <div className="p-4 space-y-4">
                    {messages.map((msg) => (
                      <div
                        key={msg.id}
                        className={cn(
                          "flex items-end gap-2",
                          msg.sender === 'driver' ? 'justify-end' : 'justify-start'
                        )}
                      >
                        {msg.sender === 'passenger' && (
                          <Avatar className="h-8 w-8">
                            <AvatarFallback>P</AvatarFallback>
                          </Avatar>
                        )}
                        <div
                          className={cn(
                            "max-w-[75%] rounded-lg px-3 py-2",
                            msg.sender === 'driver'
                              ? 'bg-primary text-primary-foreground'
                              : 'bg-muted'
                          )}
                        >
                          <p className="text-sm">{msg.text}</p>
                           <p className={cn(
                               "text-xs mt-1 text-right",
                                msg.sender === 'driver' ? 'text-primary-foreground/70' : 'text-muted-foreground'
                            )}>{msg.timestamp}</p>
                        </div>
                         {msg.sender === 'driver' && (
                          <Avatar className="h-8 w-8">
                            <AvatarFallback>C</AvatarFallback>
                          </Avatar>
                        )}
                      </div>
                    ))}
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
                    />
                    <Button type="submit" size="icon" disabled={!newMessage.trim()}>
                      <Send className="h-5 w-5" />
                      <span className="sr-only">Enviar</span>
                    </Button>
                  </form>
                </div>
              </>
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
