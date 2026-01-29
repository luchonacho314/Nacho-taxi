"use client";

import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Wrench } from "lucide-react";

export default function BilleteraPage() {
    return (
        <div className="p-4 h-full flex flex-col space-y-6">
            <div className="flex flex-1 items-center justify-center">
                 <Card className="w-full max-w-md text-center">
                    <CardHeader>
                        <div className="mx-auto bg-muted rounded-full p-3 w-fit">
                         <Wrench className="h-8 w-8 text-muted-foreground" />
                        </div>
                    </CardHeader>
                    <CardContent>
                        <CardTitle>Página en Mantenimiento</CardTitle>
                        <CardDescription className="mt-2">
                           Esta sección se encuentra deshabilitada temporalmente.
                           <br />
                           Volverá a estar disponible pronto.
                        </CardDescription>
                    </CardContent>
                </Card>
            </div>
        </div>
    );
}
