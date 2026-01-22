"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import * as z from "zod";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import Link from "next/link";
import React from "react";
import Image from "next/image";
import { signInWithEmailAndPassword } from 'firebase/auth';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { useAuth, useFirestore, useDoc, useMemoFirebase } from '@/firebase';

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

  const configDocRef = useMemoFirebase(() => firestore ? doc(firestore, 'app_config', 'settings') : null, [firestore]);
  const { data: configData, isLoading: isLoadingConfig } = useDoc(configDocRef);
  const logoUrl = configData?.logoUrl || 'https://picsum.photos/seed/logo/200/200';

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      email: "",
      password: "",
    },
  });

  async function onSubmit(values: z.infer<typeof formSchema>) {
    setIsSubmitting(true);
    const email = values.email.toLowerCase();
    const password = values.password;

    try {
      const userCredential = await signInWithEmailAndPassword(auth, email, password);
      const user = userCredential.user;

      // START: One-time fix to ensure admin document exists.
      // This handles cases where the admin user was created before the register logic was complete.
      if (user.email && user.email.toLowerCase() === 'admin@example.com') {
        const adminDocRef = doc(firestore, 'admins', user.uid);
        const adminDocSnap = await getDoc(adminDocRef);
        if (!adminDocSnap.exists()) {
          // If the admin document does not exist, create it.
          // This ensures the isAdmin() security rule check will pass going forward.
          await setDoc(adminDocRef, {
            id: user.uid,
            email: user.email,
            role: 'admin',
            name: 'Admin',
          });
        }
      }
      // END: One-time fix

      // Determine user role from Firestore by checking collections
      const adminDoc = await getDoc(doc(firestore, 'admins', user.uid));
      if (adminDoc.exists()) {
        router.push("/admin/dashboard");
        return;
      }

      const businessDoc = await getDoc(doc(firestore, 'businesses', user.uid));
      if (businessDoc.exists()) {
        router.push("/business/dashboard");
        return;
      }
      
      const driverDoc = await getDoc(doc(firestore, 'taxi_drivers', user.uid));
      if (driverDoc.exists()) {
          router.push("/dashboard");
          return;
      }

      // Fallback if no document is found in any role collection
      toast({
          variant: "destructive",
          title: "Error de rol",
          description: "No se pudo determinar el rol del usuario. Por favor, contacta a soporte.",
      });
      await auth.signOut();

    } catch (error: any) {
      let errorMessage = "Ocurrió un error inesperado. Por favor, inténtalo de nuevo.";
      if (error.code === 'auth/invalid-credential' || error.code === 'auth/user-not-found' || error.code === 'auth/wrong-password') {
          errorMessage = "Las credenciales son inválidas. Por favor, inténtalo de nuevo.";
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
        <div className="relative mx-auto mb-4 h-24 w-24 overflow-hidden rounded-full bg-muted">
            {isLoadingConfig ? (
                <div className="h-full w-full animate-pulse bg-muted-foreground/20"></div>
            ) : (
                <Image
                    src={logoUrl}
                    alt="Logo de la aplicación"
                    layout="fill"
                    objectFit="cover"
                    priority
                    unoptimized
                />
            )}
        </div>
        <CardTitle className="text-2xl font-bold font-headline">Nacho taxi</CardTitle>
        <CardDescription>Inicia sesión para gestionar tus turnos.</CardDescription>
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
