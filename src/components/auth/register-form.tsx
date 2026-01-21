"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import * as z from "zod";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, CarTaxiFront } from "lucide-react";
import { createUserWithEmailAndPassword } from 'firebase/auth';
import { doc } from 'firebase/firestore';
import { initializeFirebase, setDocumentNonBlocking } from '@/firebase';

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

const ZONES = ['Norte', 'Sur', 'Este', 'Oeste', 'Centro', 'Laureles'];

const formSchema = z.object({
  email: z.string().email({ message: "Por favor, introduce un correo electrónico válido." }),
  password: z.string().min(6, { message: "La contraseña debe tener al menos 6 caracteres." }),
  role: z.enum(["conductor", "admin", "negocio"], {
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
        if (!data.mobileNumber) {
            ctx.addIssue({ code: z.ZodIssueCode.custom, message: "El número de móvil es obligatorio.", path: ['mobileNumber'] });
        }
    }
});


export function RegisterForm() {
  const router = useRouter();
  const { toast } = useToast();
  const { auth, firestore } = initializeFirebase();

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
      zone: "",
      contactNumber: "",
    },
  });

  const role = form.watch("role");

  async function onSubmit(values: z.infer<typeof formSchema>) {
    try {
      const userCredential = await createUserWithEmailAndPassword(auth, values.email, values.password);
      const user = userCredential.user;

      if (values.role === 'conductor') {
        const driverDocRef = doc(firestore, `taxi_drivers/${user.uid}`);
        const driverData = {
          id: user.uid,
          name: values.fullName,
          licensePlate: values.vehiclePlate,
          email: values.email,
          // Default values
          available: false,
          currentLocation: "",
          vehicle: "",
          // Non-schema fields from form
          mobileNumber: values.mobileNumber,
          nationalId: values.nationalId,
          role: 'conductor',
        };
        setDocumentNonBlocking(driverDocRef, driverData, {});
      } else if (values.role === 'negocio') {
        const businessDocRef = doc(firestore, `businesses/${user.uid}`);
        const businessData = {
            id: user.uid,
            name: values.businessName,
            address: values.address,
            contactPhone: values.contactNumber,
            email: values.email,
            // Use business name if contact name is not provided
            contactName: values.businessName, 
            // Non-schema fields from form
            zone: values.zone,
            role: 'negocio',
        };
        setDocumentNonBlocking(businessDocRef, businessData, {});
      } else if (values.role === 'admin') {
        const adminDocRef = doc(firestore, `admins/${user.uid}`);
        const adminData = {
          id: user.uid,
          email: values.email,
          role: 'admin',
          name: values.fullName,
          mobileNumber: values.mobileNumber,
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
    }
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

            {role && <Separator className="my-4" />}

            {role === 'conductor' && (
              <>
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
              </>
            )}

            {role === 'negocio' && (
              <>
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
                      <FormLabel>Zona del Negocio</FormLabel>
                      <Select onValueChange={field.onChange} defaultValue={field.value}>
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder="Selecciona una zona" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {ZONES.map((zone) => (
                            <SelectItem key={zone} value={zone}>
                              Zona {zone}
                            </SelectItem>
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
              </>
            )}

            {role === 'admin' && (
              <>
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
                  name="mobileNumber"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Número de móvil</FormLabel>
                      <FormControl><Input placeholder="3001234567" {...field} value={field.value ?? ''} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </>
            )}
            
            <Button type="submit" className="w-full !mt-6 text-lg font-semibold py-6">
              Crear Cuenta
            </Button>
          </form>
        </Form>
      </CardContent>
    </Card>
  );
}
