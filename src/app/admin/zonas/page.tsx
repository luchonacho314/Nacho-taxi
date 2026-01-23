import { redirect } from 'next/navigation';

export default function ZonasPage() {
  // Redirect to the dashboard to completely disable this page and prevent any data fetching.
  redirect('/admin/dashboard');
}
