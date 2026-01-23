"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import * as z from "zod";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import Link from "next/link";
import React from "react";
import { signInWithEmailAndPassword } from 'firebase/auth';
import { doc, getDoc, setDoc } from 'firebase/firestore'; // Import getDoc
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

      // Special handling for the main admin user to ensure their document always exists.
      if (email === 'admin@example.com') {
        const adminDocRef = doc(firestore, 'admins', user.uid);
        // Use setDoc with merge to create/update the document, ensuring it exists.
        await setDoc(adminDocRef, {
            id: user.uid,
            email: user.email,
            role: 'admin',
            name: 'Administrador'
        }, { merge: true });
        
        // After setting, explicitly get the doc to ensure client is aware of it before navigating.
        const adminDocSnapshot = await getDoc(adminDocRef);

        if (adminDocSnapshot.exists()) {
            router.push("/admin/dashboard");
            return; // Successful admin login
        } else {
             // This case should be rare, but handles potential replication delays or issues
             toast({
                variant: "destructive",
                title: "Error de Verificación",
                description: "No se pudo verificar el rol de administrador. Por favor, intenta iniciar sesión de nuevo.",
            });
            await auth.signOut();
            setIsSubmitting(false);
            return;
        }
      }
      
      // For all other users, check which collection their document is in.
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
