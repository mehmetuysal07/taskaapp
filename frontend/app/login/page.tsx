'use client';
import { useMutation } from '@tanstack/react-query';
import { ClipboardCheck, Clock3, ScanLine, Send, CircleCheck, Check, CircleX } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { Button } from '../../components/ui/button';
import { labels, login } from '../../lib/api';

export default function LoginPage() {
  const router = useRouter();
  const mutation = useMutation({
    mutationFn: (data: FormData) => login(String(data.get('email')), String(data.get('password'))),
    onSuccess: () => router.replace('/dashboard'),
  });
  const workflow = [
    { status: 'WAITING', icon: Clock3 }, { status: 'MET', icon: Check },
    { status: 'ANALYZING', icon: ScanLine }, { status: 'SENT_TO_COMPANY', icon: Send },
    { status: 'REJECTED', icon: CircleX }, { status: 'RESOLVED', icon: CircleCheck },
  ] as const;
  return <main className="login login-page" id="main-content">
    <section className="hero login-layout" data-enter>
      <div className="login-grid wrap">
        <div className="hero-text login-panel">
          <span className="brand"><span className="brand-icon"><ClipboardCheck size={23} aria-hidden /></span>İş Takibi</span>
          <h1>Görev takibine giriş</h1>
          <form onSubmit={event => { event.preventDefault(); mutation.mutate(new FormData(event.currentTarget)); }}>
            <label>E-posta<input type="email" name="email" required autoComplete="username" /></label>
            <label>Parola<input type="password" name="password" required autoComplete="current-password" /></label>
            {mutation.error && <p role="alert" className="error">{mutation.error.message}</p>}
            {mutation.isPending && <span role="status" className="sr-only">Giriş yapılıyor…</span>}
            <Button disabled={mutation.isPending}>{mutation.isPending ? 'Giriş yapılıyor…' : 'Giriş yap'}</Button>
          </form>
        </div>
        <div className="login-visual" data-enter-media data-visual>
          <div className="workflow-frame">
            <p className="workflow-title">{workflow.length} görev durumu</p>
            <ol>{workflow.map(({ status, icon: Icon }) => <li key={status} data-status={status}><Icon size={19} aria-hidden />{labels[status]}</li>)}</ol>
          </div>
        </div>
      </div>
    </section>
  </main>;
}
