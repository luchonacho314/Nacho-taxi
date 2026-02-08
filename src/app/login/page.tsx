import { LoginForm } from '@/components/auth/login-form';

export default function LoginPage() {
  return (
    <div className="flex min-h-screen w-full items-center justify-center bg-zinc-100 dark:bg-zinc-950 p-4">
      <div className="flex h-full w-full items-center justify-center">
        <LoginForm />
      </div>
    </div>
  );
}
