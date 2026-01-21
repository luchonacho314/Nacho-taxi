"use client";

import { createContext, useContext, useState, useEffect, ReactNode, useCallback, useMemo } from 'react';
import { useUser, useFirestore, useCollection, useMemoFirebase, addDocumentNonBlocking, useDoc } from '@/firebase';
import { collection, query, orderBy, serverTimestamp, doc } from 'firebase/firestore';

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
}

const AppContext = createContext<AppContextType | undefined>(undefined);

export function DriverProvider({ children }: { children: ReactNode }) {
  const { user } = useUser();
  const firestore = useFirestore();

  const [serviceRequest, setServiceRequest] = useState<any | null>(null);
  const [isDarkMode, setIsDarkMode] = useState(false);

  // Fetch driver and business data within the context
  const driverDocRef = useMemoFirebase(() => user ? doc(firestore, 'taxi_drivers', user.uid) : null, [firestore, user]);
  const { data: driverData } = useDoc(driverDocRef);

  const businessDocRef = useMemoFirebase(() => user ? doc(firestore, 'businesses', user.uid) : null, [firestore, user]);
  const { data: businessData } = useDoc(businessDocRef);
  
  // Fetch transactions from Firestore - ONLY if the user is a driver (driverData exists)
  const transactionsQuery = useMemoFirebase(() => 
    user && driverData ? query(collection(firestore, 'taxi_drivers', user.uid, 'transactions'), orderBy('date', 'desc')) : null
  , [firestore, user, driverData]);
  const { data: transactionsData, isLoading: isLoadingTransactions } = useCollection<Transaction>(transactionsQuery);
  const transactions = useMemo(() => transactionsData || [], [transactionsData]);

  // Fetch service history from Firestore - ONLY if the user is a driver (driverData exists)
  const historyQuery = useMemoFirebase(() =>
    user && driverData ? query(collection(firestore, 'taxi_drivers', user.uid, 'service_history'), orderBy('completionTime', 'desc')) : null
  , [firestore, user, driverData]);
  const { data: serviceHistoryData, isLoading: isLoadingHistory } = useCollection<ServiceHistoryItem>(historyQuery);
  const serviceHistory = useMemo(() => serviceHistoryData || [], [serviceHistoryData]);

  const balance = calculateBalance(transactions);
  const vehiclePlate = driverData?.licensePlate || 'ABC-123';

  useEffect(() => {
    const isDark = localStorage.getItem('darkMode') === 'true';
    setIsDarkMode(isDark);
  }, []);

  useEffect(() => {
    if (isDarkMode) {
      document.documentElement.classList.add('dark');
      localStorage.setItem('darkMode', 'true');
    } else {
      document.documentElement.classList.remove('dark');
      localStorage.setItem('darkMode', 'false');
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
