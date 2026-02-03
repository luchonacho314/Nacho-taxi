
"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import * as z from "zod";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import Link from "next/link";
import React from "react";
import { signInWithEmailAndPassword } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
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
            description: "Los servicios de Firebase no están listos. Recarga e intenta de nuevo.",
        });
        setIsSubmitting(false);
        return;
    }

    try {
      // 1. Intentar inicio de sesión
      const userCredential = await signInWithEmailAndPassword(auth, values.email.toLowerCase().trim(), values.password);
      const user = userCredential.user;

      // 2. Comprobar roles secuencialmente para descubrir destino
      
      // Admin
      const adminSnap = await getDoc(doc(firestore, 'admins', user.uid));
      if (adminSnap.exists()) {
          router.push("/admin/dashboard");
          return;
      }

      // Portería
      const businessSnap = await getDoc(doc(firestore, 'businesses', user.uid));
      if (businessSnap.exists()) {
          router.push("/business/dashboard");
          return;
      }
      
      // Conductor
      const driverSnap = await getDoc(doc(firestore, 'taxi_drivers', user.uid));
      if (driverSnap.exists()) {
          router.push("/dashboard");
          return;
      }

      // Si no hay perfil, error
      toast({
          variant: "destructive",
          title: "Acceso Denegado",
          description: "Tu cuenta no tiene un rol asignado o no ha sido activada.",
      });
      await auth.signOut();

    } catch (error: any) {
      console.error("Login Error:", error);
      let errorMessage = "Credenciales inválidas o error de conexión.";
      if (error.code === 'auth/invalid-credential' || error.code === 'auth/user-not-found' || error.code === 'auth/wrong-password') {
          errorMessage = "Correo o contraseña incorrectos.";
      }
      toast({
        variant: "destructive",
        title: "Error",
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
        <CardDescription>Accede a tu panel de control.</CardDescription>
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
              {isSubmitting ? <Loader2 className="mr-2 h-6 w-6 animate-spin" /> : 'Entrar'}
            </Button>
          </form>
        </Form>
        <p className="mt-6 text-center text-sm text-muted-foreground">
          ¿No tienes cuenta?{' '}
          <Link href="/register" className="font-semibold text-primary hover:underline">
            Regístrate aquí
          </Link>
        </p>
      </CardContent>
    </Card>
  );
}
