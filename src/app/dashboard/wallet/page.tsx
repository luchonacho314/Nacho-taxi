"use client";

import { useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Wallet, TrendingUp, PlusCircle } from 'lucide-react';
import { useDriver } from '@/context/DriverContext';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { MobileFrame } from '@/components/ui/mobile-frame';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
  DialogTrigger,
  DialogClose,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';


export default function WalletPage() {
  const { balance, transactions, addTransaction } = useDriver();
  const [rechargeAmount, setRechargeAmount] = useState<number | ''>('');
  const { toast } = useToast();

  const handleRecharge = () => {
    if (typeof rechargeAmount === 'number' && rechargeAmount > 0) {
      addTransaction({ amount: rechargeAmount, description: 'Recarga (Simulada)' });
      toast({
        title: 'Recarga Exitosa',
        description: `Has recargado ${new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', minimumFractionDigits: 0 }).format(rechargeAmount)}.`,
      });
      setRechargeAmount(''); // Reset input
    } else {
      toast({
        variant: 'destructive',
        title: 'Monto inválido',
        description: 'Por favor, introduce un monto válido para recargar.',
      });
    }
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
              <CardContent>
                <Dialog>
                  <DialogTrigger asChild>
                    <Button className="w-full">
                      <PlusCircle className="mr-2" />
                      Recargar Saldo
                    </Button>
                  </DialogTrigger>
                  <DialogContent className="sm:max-w-[425px]">
                    <DialogHeader>
                      <DialogTitle>Recargar Saldo</DialogTitle>
                      <DialogDescription>
                        Introduce el monto que deseas recargar en tu billetera.
                      </DialogDescription>
                    </DialogHeader>
                    <div className="grid gap-4 py-4">
                      <div className="grid grid-cols-4 items-center gap-4">
                        <Label htmlFor="amount" className="text-right">
                          Monto
                        </Label>
                        <Input
                          id="amount"
                          type="number"
                          placeholder="$ 20,000"
                          value={rechargeAmount}
                          onChange={(e) => setRechargeAmount(e.target.value === '' ? '' : parseInt(e.target.value, 10))}
                          className="col-span-3"
                        />
                      </div>
                    </div>
                    <DialogFooter>
                      <DialogClose asChild>
                        <Button type="button" onClick={handleRecharge}>Confirmar Recarga</Button>
                      </DialogClose>
                    </DialogFooter>
                  </DialogContent>
                </Dialog>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <TrendingUp className="h-5 w-5" />
                  Historial de Movimientos
                </CardTitle>
                <CardDescription>
                    Aquí puedes ver tus recargas y los cobros por servicio.
                </CardDescription>
              </CardHeader>
              <CardContent className="px-0">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Fecha</TableHead>
                      <TableHead>Descripción</TableHead>
                      <TableHead className="text-right">Monto</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {transactions.length > 0 ? (
                        transactions.map((item) => (
                        <TableRow key={item.id}>
                            <TableCell className="text-xs text-muted-foreground">{item.date}</TableCell>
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
              </CardContent>
            </Card>
          </main>
        </div>
      </MobileFrame>
    </div>
  );
}
