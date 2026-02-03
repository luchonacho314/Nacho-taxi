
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
      const { user } = await signInWithEmailAndPassword(auth, values.email.toLowerCase().trim(), values.password);

      // Verificación de Roles secuencial para evitar errores de permisos simultáneos
      const adminDoc = await getDoc(doc(firestore, 'admins', user.uid));
      if (adminDoc.exists()) {
        toast({ title: "Acceso Admin", description: "Cargando panel de control..." });
        router.push("/admin/dashboard");
        return;
      }

      const businessDoc = await getDoc(doc(firestore, 'businesses', user.uid));
      if (businessDoc.exists()) {
        toast({ title: "Acceso Portería", description: "Cargando panel de servicios..." });
        router.push("/business/dashboard");
        return;
      }

      const driverDoc = await getDoc(doc(firestore, 'taxi_drivers', user.uid));
      if (driverDoc.exists()) {
        toast({ title: "Acceso Conductor", description: "Cargando turno..." });
        router.push("/dashboard");
        return;
      }

      toast({ variant: "destructive", title: "Perfil no encontrado", description: "Tu cuenta no tiene un rol asignado." });
      await auth.signOut();
      
    } catch (error: any) {
      console.error("Login Error:", error);
      toast({ variant: "destructive", title: "Error de Acceso", description: "Credenciales incorrectas o problema de conexión." });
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
        <CardDescription>Ingresa al sistema de gestión de turnos.</CardDescription>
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
                  <FormControl><Input placeholder="usuario@ejemplo.com" {...field} /></FormControl>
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
              {isSubmitting ? <Loader2 className="mr-2 h-6 w-6 animate-spin" /> : 'ENTRAR'}
            </Button>
          </form>
        </Form>
        <div className="text-center">
            <p className="text-sm text-muted-foreground">
              ¿No tienes cuenta? <Link href="/register" className="font-bold text-primary hover:underline">Regístrate aquí</Link>
            </p>
        </div>
      </CardContent>
    </Card>
  );
}
