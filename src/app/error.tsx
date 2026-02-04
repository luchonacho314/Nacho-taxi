
'use client';

import { useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { AlertTriangle, RefreshCcw } from 'lucide-react';

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    // Aquí se podría integrar un servicio de logging como Sentry
    console.error('Global App Error:', error);
  }, [error]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-zinc-50 p-4 dark:bg-zinc-950">
      <Card className="w-full max-w-md border-2 border-destructive/20 shadow-xl">
        <CardHeader className="text-center">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-destructive/10 text-destructive">
            <AlertTriangle className="h-10 w-10" />
          </div>
          <CardTitle className="text-2xl font-bold tracking-tight">¡Ups! Algo salió mal</CardTitle>
        </CardHeader>
        <CardContent className="text-center text-muted-foreground">
          <p>Ha ocurrido un error inesperado en la aplicación. No te preocupes, tus datos están seguros.</p>
          {process.env.NODE_ENV === 'development' && (
            <pre className="mt-4 max-h-32 overflow-auto rounded bg-muted p-2 text-left text-xs font-mono">
              {error.message}
            </pre>
          )}
        </CardContent>
        <CardFooter className="flex justify-center border-t bg-muted/50 p-6">
          <Button onClick={() => reset()} className="w-full gap-2 text-lg font-bold">
            <RefreshCcw className="h-5 w-5" />
            REINTENTAR AHORA
          </Button>
        </CardFooter>
      </Card>
    </div>
  );
}
