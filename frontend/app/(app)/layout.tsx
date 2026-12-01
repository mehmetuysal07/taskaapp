'use client';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell, Building2, ChartNoAxesCombined, ClipboardCheck, LayoutDashboard, ListTodo, LogOut } from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState, type ReactNode } from 'react';
import { Button } from '../../components/ui/button';
import { api, logout, session } from '../../lib/api';

const nav = [
  { href: '/dashboard', name: 'Genel Bakış', icon: LayoutDashboard },
  { href: '/tasks', name: 'Görevler', icon: ListTodo },
  { href: '/companies', name: 'Firmalar', icon: Building2 },
  { href: '/reports', name: 'Raporlar', icon: ChartNoAxesCombined },
];
async function enableNotifications() {
  if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) {
    throw new Error('Web Push için desteklenen bir tarayıcı ve HTTPS veya localhost kullanın.');
  }
  if (await Notification.requestPermission() !== 'granted') throw new Error('Tarayıcıda bildirim izni verilmedi.');
  await navigator.serviceWorker.register('/sw.js');
  const registration = await navigator.serviceWorker.ready;
  const { publicKey } = await api<{ publicKey: string }>('/notifications/config');
  const key = Uint8Array.from(atob(publicKey.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
  const subscription = await registration.pushManager.getSubscription() ??
    await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
  await api('/notifications/subscribe', { method: 'POST', body: JSON.stringify(subscription) });
}
export default function AppLayout({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const currentPage = nav.find(item => pathname === item.href || pathname.startsWith(item.href + '/'));
  const client = useQueryClient();
  const auth = useQuery({ queryKey: ['session'], queryFn: session, staleTime: Infinity });
  const [feedback, setFeedback] = useState('');
  const push = useMutation({
    mutationFn: enableNotifications, onSuccess: () => setFeedback('Bildirimler etkin.'), onError: error => setFeedback(error.message),
  });
  const signOut = useMutation({
    mutationFn: logout, onSuccess: () => { client.clear(); router.replace('/login'); },
    onError: error => setFeedback(error.message),
  });
  useEffect(() => {
    if (auth.data === false) router.replace('/login');
    if (auth.data && 'serviceWorker' in navigator) void navigator.serviceWorker.register('/sw.js').catch(() => {});
  }, [auth.data, router]);
  if (auth.error) return <main className="login"><section className="panel"><p role="alert">{auth.error.message}</p><Button onClick={() => auth.refetch()}>Tekrar dene</Button></section></main>;
  if (!auth.data) return <main className="login" role="status">Oturum kontrol ediliyor…</main>;
  return <div className="shell">
    <a className="skip-link" href="#main-content">İçeriğe geç</a>
    <aside className="sidebar">
      <Link href="/dashboard" className="brand" aria-label="İş Takibi ana sayfa"><span className="brand-icon"><ClipboardCheck size={21} /></span> İş Takibi</Link>
      <nav aria-label="Ana menü">{nav.map(({ href, name, icon: Icon }) => {
        const active = pathname === href || pathname.startsWith(href + '/');
        return <Link key={href} href={href} aria-current={active ? 'page' : undefined}><Icon size={19} />{name}</Link>;
      })}</nav>
      <Button variant="outline" className="logout" disabled={signOut.isPending} onClick={() => signOut.mutate()}><LogOut size={17} /> Çıkış yap</Button>
    </aside>
    <div className="workspace">
      <header className="topbar"><span>{currentPage?.name}</span><Button variant="outline" disabled={push.isPending} onClick={() => push.mutate()}><Bell size={17} /> Bildirimleri aç</Button></header>
      <main id="main-content" className="content" tabIndex={-1}>
        {feedback && <p className="notice" role="status">{feedback}</p>}
        {children}
      </main>
    </div>
  </div>;
}
