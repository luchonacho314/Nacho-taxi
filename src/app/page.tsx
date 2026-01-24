import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import Link from 'next/link';

export default function Home() {
  return (
    <div className="flex min-h-screen w-full items-center justify-center bg-zinc-100 dark:bg-zinc-950 p-4">
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle>Acceso Directo Temporal</CardTitle>
          <CardDescription>
            El sistema de login se está revisando. Mientras tanto, puedes usar estos enlaces para acceder directamente a cada panel.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col space-y-4">
          <Button asChild size="lg">
            <Link href="/admin">Panel de Administrador</Link>
          </Button>
          <Button asChild size="lg" variant="secondary">
            <Link href="/business">Panel de Portería</Link>
          </Button>
          <Button asChild size="lg" variant="secondary">
            <Link href="/dashboard">Panel de Conductor</Link>
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
