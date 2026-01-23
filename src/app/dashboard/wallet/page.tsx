"use client";

import Link from 'next/link';
import { ArrowLeft, TrendingUp, PlusCircle, Copy, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { MobileFrame } from '@/components/ui/mobile-frame';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { cn } from '@/lib/utils';
import { useToast } from '@/hooks/use-toast';
import { format } from 'date-fns';
import { useUser, useFirestore, useCollection, useMemoFirebase } from '@/firebase';
import { collection, query, orderBy } from 'firebase/firestore';
import { useMemo } from 'react';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";

export type Transaction = {
  id: string;
  date: any; // Firestore Timestamp
  description: string;
  amount: number; // positive for income, negative for expense
};

export default function WalletPage() {
  const { user } = useUser();
  const firestore = useFirestore();
  const { toast } = useToast();

  const transactionsQuery = useMemoFirebase(() => 
    user ? query(collection(firestore, 'taxi_drivers', user.uid, 'transactions'), orderBy('date', 'desc')) : null
  , [firestore, user]);
  const { data: transactions, isLoading: isLoadingTransactions } = useCollection<Transaction>(transactionsQuery);

  const balance = useMemo(() => transactions?.reduce((acc, t) => acc + t.amount, 0) || 0, [transactions]);

  const accountNumber = '3146852417';

  const handleCopy = () => {
    navigator.clipboard.writeText(accountNumber);
    toast({
      title: 'Número Copiado',
      description: 'El número de cuenta ha sido copiado al portapapeles.',
    });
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
            <h1 className="flex-1 text-center text-lg font-semibold">Billetera</h1>
            <div className="w-9"></div> {/* Spacer */}
          </header>
          <main className="flex-1 overflow-y-auto p-4 space-y-6">
            <Card className="shadow-lg text-center">
              <CardHeader>
                <CardDescription>Saldo Actual</CardDescription>
                <CardTitle className="text-4xl font-bold font-headline tracking-tighter">
                  {new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', minimumFractionDigits: 0 }).format(balance)}
                </CardTitle>
              </CardHeader>
            </Card>

            <Card>
                <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                        <PlusCircle className="h-5 w-5" />
                        Instrucciones de Recarga
                    </CardTitle>
                    <CardDescription>
                        Para recargar, realiza una transferencia a la siguiente cuenta y envía el comprobante a nuestro WhatsApp 3218100 750 para que actualicemos tu saldo.
                    </CardDescription>
                </CardHeader>
                <CardContent>
                    <div className="relative py-4 text-center bg-muted rounded-md">
                        <p className="text-sm font-medium text-muted-foreground">NEQUI</p>
                        <p className="font-bold text-lg tracking-widest">{accountNumber}</p>
                         <Button
                            variant="ghost"
                            size="icon"
                            className="absolute top-1/2 right-2 -translate-y-1/2 h-8 w-8"
                            onClick={handleCopy}
                        >
                            <Copy className="h-5 w-5 text-muted-foreground" />
                            <span className="sr-only">Copiar número</span>
                        </Button>
                    </div>
                </CardContent>
            </Card>

            <Accordion type="single" collapsible className="w-full">
              <AccordionItem value="item-1" className="border-b-0">
                <Card>
                  <AccordionTrigger className="w-full p-0 hover:no-underline">
                    <CardHeader className="flex w-full flex-row items-center justify-between">
                        <div className="text-left">
                            <CardTitle className="flex items-center gap-2">
                                <TrendingUp className="h-5 w-5" />
                                Historial de Movimientos
                            </CardTitle>
                            <CardDescription className="pt-1">
                                Pulsa para ver tus recargas y cobros.
                            </CardDescription>
                        </div>
                        {/* Chevron is part of the trigger */}
                    </CardHeader>
                  </AccordionTrigger>
                  <AccordionContent>
                    <CardContent className="px-0 pt-0">
                       {isLoadingTransactions && (
                          <div className="text-center py-8">
                              <Loader2 className="h-6 w-6 animate-spin mx-auto text-muted-foreground" />
                          </div>
                        )}
                      {!isLoadingTransactions && (
                        <Table>
                          <TableHeader>
                            <TableRow>
                              <TableHead>Fecha</TableHead>
                              <TableHead>Descripción</TableHead>
                              <TableHead className="text-right">Monto</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {transactions && transactions.length > 0 ? (
                                transactions.map((item) => (
                                <TableRow key={item.id}>
                                    <TableCell className="text-xs text-muted-foreground">{item.date ? format(item.date.toDate(), 'yyyy-MM-dd') : '...'}</TableCell>
                                    <TableCell className="font-medium">{item.description}</TableCell>
                                    <TableCell className={cn("text-right font-medium", item.amount > 0 ? "text-green-600" : "text-destructive")}>
                                    {item.amount > 0 ? '+' : ''}
                                    {new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', minimumFractionDigits: 0 }).format(item.amount)}
                                    </TableCell>
                                </TableRow>
                                ))
                            ) : (
                                <TableRow>
                                    <TableCell colSpan={3} className="text-center text-muted-foreground py-8">
                                        No hay movimientos todavía.
                                    </TableCell>
                                </TableRow>
                            )}
                          </TableBody>
                        </Table>
                      )}
                    </CardContent>
                  </AccordionContent>
                </Card>
              </AccordionItem>
            </Accordion>
          </main>
        </div>
      </MobileFrame>
    </div>
  );
}
