
"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import * as z from "zod";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import React, { useState } from "react";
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
import Link from "next/link";

const formSchema = z.object({
  email: z.string().email({ message: "Introduce un correo válido." }),
  password: z.string().min(1, { message: "La contraseña es obligatoria." }),
});

export function LoginForm() {
  const router = useRouter();
  const { toast } = useToast();
  const auth = useAuth();
  const firestore = useFirestore();
  const [isSubmitting, setIsSubmitting] = useState(false);

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: { email: "", password: "" },
  });

  async function onSubmit(values: z.infer<typeof formSchema>) {
    if (!auth || !firestore) return;
    setIsSubmitting(true);
    
    try {
      const { user } = await signInWithEmailAndPassword(auth, values.email.toLowerCase().trim(), values.password);

      // Verificación secuencial de roles para evitar conflictos de permisos
      const adminDoc = await getDoc(doc(firestore, 'admins', user.uid));
      if (adminDoc.exists()) {
        router.replace("/admin/dashboard");
        return;
      }

      const businessDoc = await getDoc(doc(firestore, 'businesses', user.uid));
      if (businessDoc.exists()) {
        router.replace("/business/dashboard");
        return;
      }

      const driverDoc = await getDoc(doc(firestore, 'taxi_drivers', user.uid));
      if (driverDoc.exists()) {
        router.replace("/dashboard");
        return;
      }

      toast({ 
        variant: "destructive", 
        title: "Rol no identificado", 
        description: "Tu cuenta no tiene asignado un perfil de Admin, Portería o Conductor." 
      });
      
    } catch (error: any) {
      console.error("Error de login:", error);
      let message = "Credenciales incorrectas.";
      if (error.code === 'auth/user-not-found') message = "Usuario no registrado.";
      if (error.code === 'auth/wrong-password') message = "Contraseña incorrecta.";
      toast({ variant: "destructive", title: "Error de Acceso", description: message });
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <Card className="w-full max-w-sm shadow-2xl border-4 border-black dark:border-zinc-800">
      <CardHeader className="text-center">
        <div className="relative mx-auto mb-4 flex h-20 w-20 items-center justify-center rounded-full border-4 border-foreground bg-muted">
            <span className="font-logo text-xl font-bold leading-none text-center">Nacho<br/>taxi</span>
        </div>
        <CardTitle className="text-2xl font-bold font-headline">Entrar al Sistema</CardTitle>
        <CardDescription>Accede a tu panel de control.</CardDescription>
      </CardHeader>
      <CardContent>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <FormField
              control={form.control}
              name="email"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Correo electrónico</FormLabel>
                  <FormControl><Input placeholder="tu@correo.com" {...field} /></FormControl>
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
                  <FormControl><Input type="password" placeholder="••••••••" {...field} /></FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <Button type="submit" className="w-full text-lg font-bold py-6" disabled={isSubmitting}>
              {isSubmitting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : 'INICIAR SESIÓN'}
            </Button>
          </form>
        </Form>
        <div className="text-center pt-6">
            <p className="text-sm text-muted-foreground">
              ¿No tienes cuenta? <Link href="/register" className="font-bold text-primary hover:underline">Regístrate aquí</Link>
            </p>
        </div>
      </CardContent>
    </Card>
  );
}
