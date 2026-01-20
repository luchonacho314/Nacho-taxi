"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import * as z from "zod";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, CarTaxiFront } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";

const formSchema = z.object({
  email: z.string().email({ message: "Por favor, introduce un correo electrónico válido." }),
  password: z.string().min(6, { message: "La contraseña debe tener al menos 6 caracteres." }),
  role: z.enum(["conductor", "admin", "negocio"], {
    required_error: "Debes seleccionar un tipo de cuenta.",
  }),
});

export function RegisterForm() {
  const router = useRouter();
  const { toast } = useToast();

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      email: "",
      password: "",
    },
  });

  function onSubmit(values: z.infer<typeof formSchema>) {
    // Mock registration
    console.log("Registration attempt with:", values);
    toast({
      title: "Cuenta creada con éxito",
      description: "Ahora puedes iniciar sesión.",
    });
    router.push("/login");
  }

  return (
    <Card className="w-full max-w-sm shadow-xl">
      <CardHeader className="text-center relative">
        <Link href="/login" className="absolute left-4 top-4 text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-6 w-6" />
          <span className="sr-only">Volver a inicio de sesión</span>
        </Link>
        <div className="mx-auto mb-4 rounded-full bg-primary/10 p-3">
            <CarTaxiFront className="h-10 w-10 text-primary" />
        </div>
        <CardTitle className="text-2xl font-bold font-headline">Crear Cuenta</CardTitle>
        <CardDescription>Regístrate para empezar a usar la aplicación.</CardDescription>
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
                  <FormControl>
                    <Input placeholder="tu@correo.com" {...field} />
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
            <FormField
              control={form.control}
              name="role"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Tipo de cuenta</FormLabel>
                  <Select onValueChange={field.onChange} defaultValue={field.value}>
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder="Selecciona un tipo de cuenta" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectItem value="conductor">Conductor</SelectItem>
                      <SelectItem value="admin">Administrador</SelectItem>
                      <SelectItem value="negocio">Portería o Negocio</SelectItem>
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />
            <Button type="submit" className="w-full !mt-6 text-lg font-semibold py-6">
              Crear Cuenta
            </Button>
          </form>
        </Form>
      </CardContent>
    </Card>
  );
}
