
"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import * as z from "zod";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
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
  const [isSubmitting, setIsSubmitting] = React.useState(false);

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: { email: "", password: "" },
  });

  async function onSubmit(values: z.infer<typeof formSchema>) {
    if (!auth || !firestore) return;
    setIsSubmitting(true);
    
    try {
      const emailFormatted = values.email.toLowerCase().trim();
      const { user } = await signInWithEmailAndPassword(auth, emailFormatted, values.password);

      // Verificación secuencial de roles garantizada
      const adminSnap = await getDoc(doc(firestore, 'admins', user.uid));
      if (adminSnap.exists()) {
        router.replace("/admin/dashboard");
        return;
      }

      const businessSnap = await getDoc(doc(firestore, 'businesses', user.uid));
      if (businessSnap.exists()) {
        router.replace("/business/dashboard");
        return;
      }

      const driverSnap = await getDoc(doc(firestore, 'taxi_drivers', user.uid));
      if (driverSnap.exists()) {
        router.replace("/dashboard");
        return;
      }

      toast({ 
        variant: "destructive", 
        title: "Perfil incompleto", 
        description: "Tu cuenta existe pero no tiene un rol asignado. Contacta al soporte." 
      });
      
    } catch (error: any) {
      console.error("Login Error:", error);
      let message = "No se pudo iniciar sesión.";
      if (error.code === 'auth/invalid-credential' || error.code === 'auth/user-not-found' || error.code === 'auth/wrong-password') {
        message = "El correo o la contraseña son incorrectos.";
      } else if (error.code === 'permission-denied') {
        message = "Error de permisos en la base de datos. Reintenta en un momento.";
      }
      toast({ variant: "destructive", title: "Error de Acceso", description: message });
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <Card className="w-full max-w-sm shadow-xl border-4 border-black dark:border-zinc-800">
      <CardHeader className="text-center">
        <div className="relative mx-auto mb-4 flex h-20 w-20 items-center justify-center rounded-full border-4 border-foreground bg-muted">
            <span className="font-logo text-xl font-bold leading-none text-center">Nacho<br/>taxi</span>
        </div>
        <CardTitle className="text-2xl font-bold font-headline">Iniciar Sesión</CardTitle>
        <CardDescription>Accede a tu panel de control.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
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
              {isSubmitting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : 'ENTRAR'}
            </Button>
          </form>
        </Form>

        <div className="text-center pt-2">
            <p className="text-sm text-muted-foreground">
              ¿Eres nuevo? <Link href="/register" className="font-bold text-primary hover:underline">Crea tu cuenta aquí</Link>
            </p>
        </div>
      </CardContent>
    </Card>
  );
}
