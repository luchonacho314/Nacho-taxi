import { RegisterForm } from '@/components/auth/register-form';
import { MobileFrame } from '@/components/ui/mobile-frame';

export default function RegisterPage() {
  return (
    <div className="flex min-h-screen w-full items-center justify-center bg-zinc-100 dark:bg-zinc-950 p-4">
      <MobileFrame>
        <div className="flex h-full w-full items-center justify-center p-4 overflow-y-auto">
          <RegisterForm />
        </div>
      </MobileFrame>
    </div>
  );
}
