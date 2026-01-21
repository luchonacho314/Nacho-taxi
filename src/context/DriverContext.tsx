"use client";

import { createContext, useContext, useState, useEffect, ReactNode, useCallback, useMemo } from 'react';
import { useUser, useFirestore, useCollection, useMemoFirebase, addDocumentNonBlocking } from '@/firebase';
import { collection, query, orderBy, serverTimestamp } from 'firebase/firestore';

export type Transaction = {
  id: string;
  date: any; // Firestore Timestamp
  description: string;
  amount: number; // positive for income, negative for expense
};

export type ServiceHistoryItem = {
  id: string;
  destination: string;
  completionTime: any; // Firestore Timestamp
  status: 'Finalizado' | 'Cancelado';
};

const calculateBalance = (transactions: Transaction[]): number => {
    if (!transactions) return 0;
    return transactions.reduce((acc, t) => acc + t.amount, 0);
}

interface AppContextType {
  balance: number;
  transactions: Transaction[];
  isLoadingTransactions: boolean;
  addTransaction: (transaction: Omit<Transaction, 'id' | 'date'>) => void;
  vehiclePlate: string;
  serviceHistory: ServiceHistoryItem[];
  isLoadingHistory: boolean;
  addServiceToHistory: (service: any, status: 'Finalizado' | 'Cancelado') => void;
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
  const firestore = useFirestore();

  const [serviceRequest, setServiceRequest] = useState<any | null>(null);
  const [isDarkMode, setIsDarkMode] = useState(false);
  const [driverData, setDriverData] = useState(null);
  const [businessData, setBusinessData] = useState(null);
  
  // Fetch transactions from Firestore
  const transactionsQuery = useMemoFirebase(() => 
    user ? query(collection(firestore, 'taxi_drivers', user.uid, 'transactions'), orderBy('date', 'desc')) : null
  , [firestore, user]);
  const { data: transactionsData, isLoading: isLoadingTransactions } = useCollection<Transaction>(transactionsQuery);
  const transactions = transactionsData || [];

  // Fetch service history from Firestore
  const historyQuery = useMemoFirebase(() =>
    user ? query(collection(firestore, 'taxi_drivers', user.uid, 'service_history'), orderBy('completionTime', 'desc')) : null
  , [firestore, user]);
  const { data: serviceHistoryData, isLoading: isLoadingHistory } = useCollection<ServiceHistoryItem>(historyQuery);
  const serviceHistory = serviceHistoryData || [];

  const balance = calculateBalance(transactions);
  const vehiclePlate = driverData?.licensePlate || 'ABC-123';

  useEffect(() => {
    if (isDarkMode) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [isDarkMode]);

  const toggleDarkMode = useCallback(() => {
    setIsDarkMode(prev => !prev);
  }, []);

  const addTransaction = useCallback((transaction: Omit<Transaction, 'id' | 'date'>) => {
    if (!user) return;
    const transactionsColRef = collection(firestore, 'taxi_drivers', user.uid, 'transactions');
    addDocumentNonBlocking(transactionsColRef, {
        ...transaction,
        date: serverTimestamp(),
    });
  }, [user, firestore]);

  const addServiceToHistory = useCallback((service: any, status: 'Finalizado' | 'Cancelado') => {
    if (!user || !service) return;
    const historyColRef = collection(firestore, 'taxi_drivers', user.uid, 'service_history');
    addDocumentNonBlocking(historyColRef, {
      taxiRequestId: service.id,
      status: status,
      completionTime: serverTimestamp(),
      pickupLocation: service.pickupLocation,
      destination: service.destination,
    });
  }, [user, firestore]);

  const value = useMemo(() => ({
    balance, 
    transactions, 
    isLoadingTransactions,
    addTransaction, 
    vehiclePlate, 
    serviceHistory, 
    isLoadingHistory,
    addServiceToHistory, 
    serviceRequest, 
    setServiceRequest, 
    isDarkMode, 
    toggleDarkMode,
    driverData,
    businessData,
    setDriverData,
    setBusinessData,
  }), [
    balance,
    transactions,
    isLoadingTransactions,
    addTransaction,
    vehiclePlate,
    serviceHistory,
    isLoadingHistory,
    addServiceToHistory,
    serviceRequest,
    isDarkMode,
    toggleDarkMode,
    driverData,
    businessData,
  ]);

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
