
'use client';

import { useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ShieldAlert, RotateCcw } from 'lucide-react';

export default function AdminError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error('Admin Module Error:', error);
  }, [error]);

  return (
    <div className="flex h-[80vh] flex-col items-center justify-center p-6 text-center">
      <Card className="max-w-lg border-primary/20 shadow-lg">
        <CardHeader>
          <div className="mx-auto mb-2 rounded-full bg-primary/10 p-3 w-fit text-primary">
            <ShieldAlert className="h-12 w-12" />
          </div>
          <CardTitle className="text-xl">Error en el Panel Administrativo</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-muted-foreground">
            No se pudo cargar esta sección. Esto puede deberse a un problema de conexión o permisos.
          </p>
          <Button onClick={() => reset()} variant="default" className="w-full gap-2">
            <RotateCcw className="h-4 w-4" />
            Actualizar Panel
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
