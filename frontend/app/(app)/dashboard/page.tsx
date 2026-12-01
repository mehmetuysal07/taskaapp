'use client';
import { useQuery } from '@tanstack/react-query';
import { Bell, CalendarDays, CircleCheck, Clock3, ListTodo, Plus } from 'lucide-react';
import Link from 'next/link';
import { QueryState, TaskRows } from '../../../components/common';
import { api, localDate, type Task } from '../../../lib/api';

type Summary = { today: string; todayTasks: Task[]; waitingTasks: Task[]; completed: number; active: number };
type Reminder = { id: string; taskId: string; scheduledAt: string; channel: string; message: string; task: { title: string } };
export default function Dashboard() {
  const summary = useQuery({ queryKey: ['summary'], queryFn: () => api<Summary>('/dashboard/summary'), refetchInterval: 60_000 });
  const reminders = useQuery({ queryKey: ['reminders'], queryFn: () => api<Reminder[]>('/notifications/upcoming'), refetchInterval: 60_000 });
  const data = summary.data;
  return <>
    <section className="hero dashboard-hero" data-enter aria-labelledby="dashboard-title">
      <div className="dashboard-intro">
        {data && <time className="dashboard-date" dateTime={data.today}>{new Intl.DateTimeFormat('tr-TR', { dateStyle: 'full', timeZone: 'Europe/Istanbul' }).format(new Date(data.today + 'T12:00:00Z'))}</time>}
        <h1 id="dashboard-title">Genel bakış</h1>
        <Link className="button btn primary" href="/tasks?new=1"><Plus size={18} aria-hidden /> Yeni görev</Link>
      </div>
      <div className="dashboard-metrics" data-enter-media>
        <QueryState error={summary.error} pending={summary.isPending} />
        {data && <dl className="dashboard-stats">
          {[
            { label: 'Bugünkü görevler', value: data.todayTasks.length, icon: CalendarDays },
            { label: 'Analiz edilen', value: data.active, icon: ListTodo },
            { label: 'Firma cevabı bekleyen', value: data.waitingTasks.length, icon: Clock3 },
            { label: 'Bugün sonuçlanan', value: data.completed, icon: CircleCheck },
          ].map(({ label, value, icon: Icon }) => <div className="dashboard-stat" key={label}>
            <dt><Icon size={18} aria-hidden />{label}</dt><dd>{new Intl.NumberFormat('tr-TR').format(value)}</dd>
          </div>)}
        </dl>}
      </div>
    </section>
    {data && <>
      <div className="grid-two">
        <section className="panel"><div className="section-heading"><h2>Bugünkü görevler</h2><Link href="/tasks" className="text-link">Tüm görevler</Link></div><TaskRows tasks={data.todayTasks} empty="Bugün henüz görev eklenmedi." /></section>
        <section className="panel"><h2>Firma cevabı bekleyenler</h2>
          {data.waitingTasks.length ? <ul className="rows">{data.waitingTasks.map(task => {
            const minutes = Math.ceil((new Date(task.reminderUntil ?? '').getTime() - Date.now()) / 60_000);
            return <li key={task.id}><Link href={'/tasks/' + task.id}><strong>{task.title}</strong><small>{task.company?.name ?? 'Firmasız'}</small></Link><span className="badge amber">{minutes > 0 ? minutes >= 60 ? Math.ceil(minutes / 60) + ' saat kaldı' : minutes + ' dk kaldı' : '48 saat doldu'}</span></li>;
          })}</ul> : <p className="empty">Firma cevabı bekleyen görev yok.</p>}
        </section>
      </div>
    </>}
    <section className="panel"><h2><Bell size={19} /> Yaklaşan hatırlatmalar</h2>
      <QueryState error={reminders.error} pending={reminders.isPending} />
      {reminders.data && (reminders.data.length ? <ul className="rows">{reminders.data.map(item => <li key={item.id}><Link href={'/tasks/' + item.taskId}><strong>{item.task.title}</strong><small>{item.message} · {({ PUSH: 'Web Push', EMAIL: 'E-posta', TELEGRAM: 'Telegram' } as Record<string, string>)[item.channel]}</small></Link><time dateTime={item.scheduledAt}>{localDate(item.scheduledAt)}</time></li>)}</ul> : <p className="empty">Bekleyen hatırlatma yok.</p>)}
    </section>
  </>;
}
