"use client";

import { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { useUser } from '@/firebase';

export type Transaction = {
  id: string;
  date: string;
  description: string;
  amount: number; // positive for income, negative for expense
};

export type ServiceHistoryItem = {
  id: string;
  address: string;
  date: string;
  status: 'Finalizado' | 'Cancelado';
};

// Mock data
const initialTransactions: Transaction[] = [
  { id: 'T1', date: '2024-07-15', description: 'Recarga vía PSE', amount: 20000 },
  { id: 'T2', date: '2024-07-14', description: 'Cobro por servicio', amount: -1500 },
  { id: 'T3', date: '2024-07-12', description: 'Cobro por servicio', amount: -1500 },
  { id: 'T4', date: '2024-07-10', description: 'Recarga Tarjeta de Crédito', amount: 15000 },
];

const initialServiceHistory: ServiceHistoryItem[] = [
    { id: 'S1', address: 'Carrera 45 # 26-85, Edificio Sudameris, Medellín', date: '2024-07-16T15:30:00.000Z', status: 'Finalizado' },
    { id: 'S2', address: 'Calle 10 # 43A-30, El Poblado, Medellín', date: '2024-07-15T20:00:00.000Z', status: 'Finalizado' },
];

const calculateBalance = (transactions: Transaction[]): number => {
    return transactions.reduce((acc, t) => acc + t.amount, 0);
}

interface AppContextType {
  balance: number;
  transactions: Transaction[];
  addTransaction: (transaction: Omit<Transaction, 'id' | 'date'>) => void;
  vehiclePlate: string;
  serviceHistory: ServiceHistoryItem[];
  addServiceToHistory: (service: { address: string; status: 'Finalizado' | 'Cancelado' }) => void;
  serviceRequest: any | null; // Can be a taxi request from Firestore
  setServiceRequest: (service: any | null) => void;
  isDarkMode: boolean;
  toggleDarkMode: () => void;
  driverData: any | null; // To store driver-specific data from Firestore
  businessData: any | null; // To store business-specific data from Firestore
  setDriverData: (data: any | null) => void;
  setBusinessData: (data: any | null) => void;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

export function DriverProvider({ children }: { children: ReactNode }) {
  const { user } = useUser();
  const [transactions, setTransactions] = useState<Transaction[]>(initialTransactions);
  const [serviceHistory, setServiceHistory] = useState<ServiceHistoryItem[]>(initialServiceHistory);
  const [serviceRequest, setServiceRequest] = useState<any | null>(null);
  const [isDarkMode, setIsDarkMode] = useState(false);
  const [driverData, setDriverData] = useState(null);
  const [businessData, setBusinessData] = useState(null);
  
  const balance = calculateBalance(transactions);
  const vehiclePlate = driverData?.licensePlate || 'ABC-123';

  useEffect(() => {
    if (isDarkMode) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [isDarkMode]);

  const toggleDarkMode = () => {
    setIsDarkMode(prev => !prev);
  };

  const addTransaction = (transaction: Omit<Transaction, 'id' | 'date'>) => {
    const newTransaction: Transaction = {
        ...transaction,
        id: `T${transactions.length + 1}`,
        date: new Date().toISOString().split('T')[0],
    };
    setTransactions(prev => [newTransaction, ...prev]);
  }

  const addServiceToHistory = (service: { address: string; status: 'Finalizado' | 'Cancelado' }) => {
    const newServiceHistoryItem: ServiceHistoryItem = {
      ...service,
      id: `S${serviceHistory.length + 1}`,
      date: new Date().toISOString(),
    };
    setServiceHistory(prev => [newServiceHistoryItem, ...prev]);
  };

  const value = { 
    balance, 
    transactions, 
    addTransaction, 
    vehiclePlate, 
    serviceHistory, 
    addServiceToHistory, 
    serviceRequest, 
    setServiceRequest, 
    isDarkMode, 
    toggleDarkMode,
    driverData,
    businessData,
    setDriverData,
    setBusinessData,
  };

  return (
    <AppContext.Provider value={value}>
      {children}
    </AppContext.Provider>
  );
}

export function useDriver() {
  const context = useContext(AppContext);
  if (context === undefined) {
    throw new Error('useDriver must be used within a DriverProvider');
  }
  return context;
}
