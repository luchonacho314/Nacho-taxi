"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import * as z from "zod";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Loader2 } from "lucide-react";
import { createUserWithEmailAndPassword } from 'firebase/auth';
import { collection, doc, serverTimestamp } from 'firebase/firestore';
import { useAuth, useFirestore, setDocumentNonBlocking, useCollection, useMemoFirebase } from '@/firebase';
import { useState } from 'react';
import { cn } from "@/lib/utils";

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
import { Separator } from "@/components/ui/separator";

const formSchema = z.object({
  email: z.string().email({ message: "Por favor, introduce un correo electrónico válido." }),
  password: z.string().min(6, { message: "La contraseña debe tener al menos 6 caracteres." }),
  role: z.enum(["conductor", "negocio", "admin"], {
    required_error: "Debes seleccionar un tipo de cuenta.",
  }),
  fullName: z.string().optional(),
  mobileNumber: z.string().optional(),
  nationalId: z.string().optional(),
  vehiclePlate: z.string().optional(),
  businessName: z.string().optional(),
  address: z.string().optional(),
  zone: z.string().optional(),
  contactNumber: z.string().optional(),
  driverZone: z.string().optional(),
}).superRefine((data, ctx) => {
    if (data.role === 'conductor') {
        if (!data.fullName) {
            ctx.addIssue({ code: z.ZodIssueCode.custom, message: "El nombre completo es obligatorio.", path: ['fullName'] });
        }
        if (!data.nationalId) {
            ctx.addIssue({ code: z.ZodIssueCode.custom, message: "La cédula es obligatoria.", path: ['nationalId'] });
        }
        if (!data.mobileNumber) {
            ctx.addIssue({ code: z.ZodIssueCode.custom, message: "El número de móvil es obligatorio.", path: ['mobileNumber'] });
        }
        if (!data.vehiclePlate) {
            ctx.addIssue({ code: z.ZodIssueCode.custom, message: "La placa del vehículo es obligatoria.", path: ['vehiclePlate'] });
        }
        if (!data.driverZone) {
            ctx.addIssue({ code: z.ZodIssueCode.custom, message: "La zona es obligatoria.", path: ['driverZone'] });
        }
    }
    if (data.role === 'negocio') {
        if (!data.businessName) {
            ctx.addIssue({ code: z.ZodIssueCode.custom, message: "El nombre del negocio es obligatorio.", path: ['businessName'] });
        }
        if (!data.address) {
            ctx.addIssue({ code: z.ZodIssueCode.custom, message: "La dirección es obligatoria.", path: ['address'] });
        }
        if (!data.zone) {
            ctx.addIssue({ code: z.ZodIssueCode.custom, message: "La zona es obligatoria.", path: ['zone'] });
        }
        if (!data.contactNumber) {
            ctx.addIssue({ code: z.ZodIssueCode.custom, message: "El número de contacto es obligatorio.", path: ['contactNumber'] });
        }
    }
    if (data.role === 'admin') {
        if (!data.fullName) {
            ctx.addIssue({ code: z.ZodIssueCode.custom, message: "El nombre completo es obligatorio.", path: ['fullName'] });
        }
    }
});


export function RegisterForm() {
  const router = useRouter();
  const { toast } = useToast();
  const auth = useAuth();
  const firestore = useFirestore();
  const [isSubmitting, setIsSubmitting] = useState(false);
  
  const { data: zones, isLoading: isLoadingZones } = useCollection(useMemoFirebase(() => firestore ? collection(firestore, 'zones') : null, [firestore]));

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      email: "",
      password: "",
      fullName: "",
      nationalId: "",
      mobileNumber: "",
      vehiclePlate: "",
      businessName: "",
      address: "",
      contactNumber: "",
    },
  });

  const role = form.watch("role");

  async function onSubmit(values: z.infer<typeof formSchema>) {
    setIsSubmitting(true);
    if (!firestore || !auth) {
        toast({ variant: "destructive", title: "Error", description: "Servicios de Firebase no disponibles." });
        setIsSubmitting(false);
        return;
    }
    try {
      const email = values.email.toLowerCase();
      const userCredential = await createUserWithEmailAndPassword(auth, email, values.password);
      const user = userCredential.user;

      if (values.role === 'conductor') {
        const driverDocRef = doc(firestore, `taxi_drivers/${user.uid}`);
        const driverData = {
          id: user.uid,
          email: email,
          name: values.fullName,
          licensePlate: values.vehiclePlate,
          mobileNumber: values.mobileNumber,
          nationalId: values.nationalId,
          zone: values.driverZone,
          active: false, // Admin must activate them
          available: false,
          currentLocation: "",
          vehicle: "",
          createdAt: serverTimestamp(),
        };
        setDocumentNonBlocking(driverDocRef, driverData, {});
      } else if (values.role === 'negocio') {
        const businessDocRef = doc(firestore, `businesses/${user.uid}`);
        const businessData = {
            id: user.uid,
            email: email,
            name: values.businessName,
            address: values.address,
            contactPhone: values.contactNumber,
            contactName: values.businessName, 
            zone: values.zone,
            active: true, // New businesses created are active by default
            createdAt: serverTimestamp(),
        };
        setDocumentNonBlocking(businessDocRef, businessData, {});
      } else if (values.role === 'admin') {
        const adminDocRef = doc(firestore, `admins/${user.uid}`);
        const adminData = {
          id: user.uid,
          email: email,
          name: values.fullName,
          role: 'admin',
          mobileNumber: values.mobileNumber || null,
          createdAt: serverTimestamp(),
        };
        setDocumentNonBlocking(adminDocRef, adminData, {});
      }
      
      toast({
        title: "Cuenta creada con éxito",
        description: "Ahora puedes iniciar sesión.",
      });
      router.push("/login");

    } catch (error: any) {
      let errorMessage = "Ocurrió un error al crear la cuenta.";
      if (error.code === 'auth/email-already-in-use') {
        errorMessage = "Este correo electrónico ya está en uso.";
      } else {
        console.error("Registration error:", error);
      }
      toast({
        variant: "destructive",
        title: "Error de registro",
        description: errorMessage,
      });
    } finally {
        setIsSubmitting(false);
    }
  }

  return (
    <Card className="w-full max-w-sm shadow-xl">
      <CardHeader className="text-center relative">
        <Link href="/login" className="absolute left-4 top-4 text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-6 w-6" />
          <span className="sr-only">Volver a inicio de sesión</span>
        </Link>
        <div className="relative mx-auto mb-4 flex h-24 w-24 items-center justify-center rounded-full border-4 border-foreground bg-muted">
            <span className="font-logo text-2xl font-bold leading-none text-center">Nacho<br/>taxi</span>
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
                      <SelectItem value="negocio">Portería o Negocio</SelectItem>
                      <SelectItem value="admin">Administrador</SelectItem>
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className={cn("space-y-4", role !== 'conductor' && 'hidden')}>
                <Separator className="my-4" />
                <FormField
                  control={form.control}
                  name="fullName"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Nombre completo</FormLabel>
                      <FormControl><Input placeholder="John Doe" {...field} value={field.value ?? ''} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="nationalId"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Cédula</FormLabel>
                      <FormControl><Input placeholder="123456789" {...field} value={field.value ?? ''} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="mobileNumber"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Número de móvil</FormLabel>
                      <FormControl><Input placeholder="3001234567" {...field} value={field.value ?? ''} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="vehiclePlate"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Placa del vehículo</FormLabel>
                      <FormControl><Input placeholder="ABC-123" {...field} value={field.value ?? ''} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="driverZone"
                  render={({ field }) => (
                    <FormItem>
                        <FormLabel>Zona</FormLabel>
                        <Select onValueChange={field.onChange} value={field.value} disabled={isLoadingZones}>
                            <FormControl>
                                <SelectTrigger>
                                    <SelectValue placeholder="Selecciona tu zona de trabajo" />
                                </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                                {zones?.map(zone => (
                                    <SelectItem key={zone.id} value={zone.name}>{zone.name}</SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                        <FormMessage />
                    </FormItem>
                  )}
                />
            </div>

            <div className={cn("space-y-4", role !== 'negocio' && 'hidden')}>
                <Separator className="my-4" />
                <FormField
                  control={form.control}
                  name="businessName"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Nombre del Negocio</FormLabel>
                      <FormControl><Input placeholder="Mi Negocio" {...field} value={field.value ?? ''} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="address"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Dirección</FormLabel>
                      <FormControl><Input placeholder="Calle 123 # 45-67" {...field} value={field.value ?? ''} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                 <FormField
                  control={form.control}
                  name="zone"
                  render={({ field }) => (
                    <FormItem>
                        <FormLabel>Zona</FormLabel>
                        <Select onValueChange={field.onChange} value={field.value} disabled={isLoadingZones}>
                            <FormControl>
                                <SelectTrigger>
                                    <SelectValue placeholder="Selecciona una zona" />
                                </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                                {zones?.map(zone => (
                                    <SelectItem key={zone.id} value={zone.name}>{zone.name}</SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                        <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="contactNumber"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Número de contacto</FormLabel>
                      <FormControl><Input placeholder="3001234567" {...field} value={field.value ?? ''} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
            </div>
            
            <div className={cn("space-y-4", role !== 'admin' && 'hidden')}>
                <Separator className="my-4" />
                  <FormField
                    control={form.control}
                    name="fullName"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Nombre completo</FormLabel>
                        <FormControl><Input placeholder="Nombre del Administrador" {...field} value={field.value ?? ''} /></FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="mobileNumber"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Número de móvil (Opcional)</FormLabel>
                        <FormControl><Input placeholder="3001234567" {...field} value={field.value ?? ''} /></FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
            </div>

            
            <Button type="submit" className="w-full !mt-6 text-lg font-semibold py-6" disabled={isSubmitting}>
              {isSubmitting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : 'Crear Cuenta'}
            </Button>
          </form>
        </Form>
      </CardContent>
    </Card>
  );
}
