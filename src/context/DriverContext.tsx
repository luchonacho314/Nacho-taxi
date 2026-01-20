"use client";

import { createContext, useContext, useState, ReactNode } from 'react';

export type Transaction = {
  id: string;
  date: string;
  description: string;
  amount: number; // positive for income, negative for expense
};

// Mock data
const initialTransactions: Transaction[] = [
  { id: 'T1', date: '2024-07-15', description: 'Recarga vía PSE', amount: 20000 },
  { id: 'T2', date: '2024-07-14', description: 'Cobro por servicio', amount: -1500 },
  { id: 'T3', date: '2024-07-12', description: 'Cobro por servicio', amount: -1500 },
  { id: 'T4', date: '2024-07-10', description: 'Recarga Tarjeta de Crédito', amount: 15000 },
];

const calculateBalance = (transactions: Transaction[]): number => {
    return transactions.reduce((acc, t) => acc + t.amount, 0);
}

interface DriverContextType {
  balance: number;
  transactions: Transaction[];
  addTransaction: (transaction: Omit<Transaction, 'id' | 'date'>) => void;
  vehiclePlate: string;
}

const DriverContext = createContext<DriverContextType | undefined>(undefined);

export function DriverProvider({ children }: { children: ReactNode }) {
  const [transactions, setTransactions] = useState<Transaction[]>(initialTransactions);
  const balance = calculateBalance(transactions);
  const vehiclePlate = 'ABC-123';

  const addTransaction = (transaction: Omit<Transaction, 'id' | 'date'>) => {
    const newTransaction: Transaction = {
        ...transaction,
        id: `T${transactions.length + 1}`,
        date: new Date().toISOString().split('T')[0],
    };
    setTransactions(prev => [newTransaction, ...prev]);
  }

  const value = { balance, transactions, addTransaction, vehiclePlate };

  return (
    <DriverContext.Provider value={value}>
      {children}
    </DriverContext.Provider>
  );
}

export function useDriver() {
  const context = useContext(DriverContext);
  if (context === undefined) {
    throw new Error('useDriver must be used within a DriverProvider');
  }
  return context;
}
