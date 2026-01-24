"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import * as z from "zod";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import Link from "next/link";
import React from "react";
import { signInWithEmailAndPassword } from 'firebase/auth';
import { doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore';
import { useAuth, useFirestore } from '@/firebase';

import { Button } from "@/components/ui/button";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";

const formSchema = z.object({
  email: z.string().email({ message: "Por favor, introduce un correo electrónico válido." }),
  password: z.string().min(1, { message: "La contraseña es obligatoria." }),
});

export function LoginForm() {
  const router = useRouter();
  const { toast } = useToast();
  const auth = useAuth();
  const firestore = useFirestore();
  const [isSubmitting, setIsSubmitting] = React.useState(false);

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      email: "",
      password: "",
    },
  });

  async function onSubmit(values: z.infer<typeof formSchema>) {
    setIsSubmitting(true);
    
    if (!auth || !firestore) {
        toast({
            variant: "destructive",
            title: "Error de inicialización",
            description: "Los servicios de autenticación no están listos. Por favor, recarga la página e intenta de nuevo.",
        });
        setIsSubmitting(false);
        return;
    }

    const email = values.email.toLowerCase();
    const password = values.password;

    try {
      const userCredential = await signInWithEmailAndPassword(auth, email, password);
      const user = userCredential.user;

      // After successful login, check roles sequentially.

      // 1. Check for Admin
      const adminRef = doc(firestore, 'admins', user.uid);
      let adminDoc = await getDoc(adminRef);

      // Special case: if admin@example.com logs in and doesn't have a doc, create it.
      if (email === 'admin@example.com' && !adminDoc.exists()) {
        await setDoc(adminRef, {
            id: user.uid,
            email: user.email,
            name: "Admin",
            role: "admin", // Explicitly set role
            createdAt: serverTimestamp()
        });
        // Re-fetch the document to confirm it exists before navigating
        adminDoc = await getDoc(adminRef);
      }

      if (adminDoc.exists()) {
        router.push("/admin/dashboard");
        return;
      }

      // 2. Check for Business
      const businessRef = doc(firestore, 'businesses', user.uid);
      const businessDoc = await getDoc(businessRef);
      if (businessDoc.exists()) {
        router.push("/business/dashboard");
        return;
      }
      
      // 3. Check for Driver
      const driverRef = doc(firestore, 'taxi_drivers', user.uid);
      const driverDoc = await getDoc(driverRef);
      if (driverDoc.exists()) {
        router.push("/dashboard");
        return;
      }

      // 4. If no role document is found, inform the user.
      toast({
          variant: "destructive",
          title: "Error de rol",
          description: "No se pudo determinar tu rol. Por favor, contacta a soporte si el problema persiste.",
      });
      await auth.signOut();

    } catch (error: any) {
      let errorMessage = "Ocurrió un error inesperado. Por favor, inténtalo de nuevo.";
      if (error.code === 'auth/invalid-credential' || error.code === 'auth/user-not-found' || error.code === 'auth/wrong-password') {
          errorMessage = "Las credenciales son inválidas. Revisa tu correo y contraseña.";
      } else {
          console.error("Login Error:", error);
      }
      
      toast({
        variant: "destructive",
        title: "Error de inicio de sesión",
        description: errorMessage,
      });
    } finally {
        setIsSubmitting(false);
    }
  }

  return (
    <Card className="w-full max-w-sm shadow-xl">
      <CardHeader className="text-center">
        <div className="relative mx-auto mb-4 flex h-24 w-24 items-center justify-center rounded-full border-4 border-foreground bg-muted">
            <span className="font-logo text-2xl font-bold leading-none text-center">Nacho<br/>taxi</span>
        </div>
        <CardTitle className="text-2xl font-bold font-headline">Iniciar Sesión</CardTitle>
        <CardDescription>Usa tu correo para acceder a tu panel.</CardDescription>
      </CardHeader>
      <CardContent>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
            <FormField
              control={form.control}
              name="email"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Correo electrónico</FormLabel>
                  <FormControl>
                    <Input placeholder="usuario@example.com" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="password"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Contraseña</FormLabel>
                  <FormControl>
                    <Input type="password" placeholder="••••••••" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <Button type="submit" className="w-full !mt-8 text-lg font-semibold py-6" disabled={isSubmitting}>
              {isSubmitting ? <Loader2 className="mr-2 h-6 w-6 animate-spin" /> : 'Iniciar Sesión'}
            </Button>
          </form>
        </Form>
        <p className="mt-6 text-center text-sm text-muted-foreground">
          ¿No tienes una cuenta?{' '}
          <Link href="/register" className="font-semibold text-primary hover:underline">
            Crear cuenta
          </Link>
        </p>
      </CardContent>
    </Card>
  );
}
