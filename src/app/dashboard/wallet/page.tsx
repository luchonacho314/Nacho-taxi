"use client";

import { TrendingUp, PlusCircle, Copy, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { cn } from '@/lib/utils';
import { useToast } from '@/hooks/use-toast';
import { format } from 'date-fns';
import { useUser, useFirestore, useCollection, useMemoFirebase } from '@/firebase';
import { collection, query, orderBy } from 'firebase/firestore';
import { useMemo } from 'react';
import { ScrollArea } from '@/components/ui/scroll-area';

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
    <div className="p-4 md:p-6 space-y-6">
        <div className="space-y-1">
            <h1 className="text-2xl font-bold font-headline tracking-tight">Billetera</h1>
            <p className="text-muted-foreground">Consulta tu saldo y realiza recargas.</p>
        </div>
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
                    Para recargar, realiza una transferencia a la siguiente cuenta y envía el comprobante a nuestro WhatsApp 321 8100 750 para que actualicemos tu saldo. Recarga minima $ 12.000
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

        <Card>
            <CardHeader>
                <CardTitle className="flex items-center gap-2">
                    <TrendingUp className="h-5 w-5" />
                    Historial de Movimientos
                </CardTitle>
                <CardDescription>
                    Aquí puedes ver tus recargas y los cobros de comisiones.
                </CardDescription>
            </CardHeader>
            <CardContent>
                <ScrollArea className="h-96">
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
                </ScrollArea>
            </CardContent>
        </Card>
    </div>
  );
}
