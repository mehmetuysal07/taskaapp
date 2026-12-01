'use client';
import { useQuery } from '@tanstack/react-query';
import { Columns3, List, Plus } from 'lucide-react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useState } from 'react';
import { PageHeader, QueryState, TaskRows } from '../../../components/common';
import { TaskForm } from '../../../components/task-form';
import { Button } from '../../../components/ui/button';
import { api, labels, statuses, type Task } from '../../../lib/api';

export default function TasksPage() {
  return <Suspense fallback={<p role="status">Yükleniyor…</p>}><Tasks /></Suspense>;
}
function Tasks() {
  const router = useRouter();
  const open = useSearchParams().get('new') === '1';
  const [status, setStatus] = useState('');
  const [date, setDate] = useState('');
  const [board, setBoard] = useState(false);
  const params = new URLSearchParams();
  if (status) params.set('status', status);
  if (date) params.set('date', date);
  const query = useQuery({ queryKey: ['tasks', status, date], queryFn: () => api<Task[]>('/tasks?' + params) });
  return <>
    <PageHeader title="Görevler"><Link href="/tasks?new=1" className="button btn primary"><Plus size={18} /> Yeni görev</Link></PageHeader>
    {open && <section className="panel task-editor"><h2>Yeni görev</h2><TaskForm onClose={() => router.replace('/tasks')} /></section>}
    <section className="panel filters" aria-label="Görev filtreleri">
      <label>Durum<select value={status} onChange={event => setStatus(event.target.value)}><option value="">Tüm durumlar</option>{statuses.map(item => <option value={item} key={item}>{labels[item]}</option>)}</select></label>
      <label>Oluşturulma tarihi<input type="date" value={date} onChange={event => setDate(event.target.value)} /></label>
      {(date || status) && <Button variant="outline" onClick={() => { setDate(''); setStatus(''); }}>Temizle</Button>}
      <div className="view-switch"><Button variant={board ? 'outline' : 'primary'} aria-pressed={!board} onClick={() => setBoard(false)}><List size={17} /> Liste</Button><Button variant={board ? 'primary' : 'outline'} aria-pressed={board} onClick={() => setBoard(true)}><Columns3 size={17} /> Kanban</Button></div>
    </section>
    <QueryState error={query.error} pending={query.isPending} />
    {query.data && (board ? <div className="board">{statuses.filter(item => !status || status === item).map(item => {
      const tasks = query.data.filter(task => task.status === item);
      return <section className="lane" key={item}><h2>{labels[item]} <span>{tasks.length}</span></h2>
        {tasks.map(task => <Link className="board-card card" href={'/tasks/' + task.id} key={task.id}><strong>{task.title}</strong><small>{[task.company?.name, task.performedBy].filter(Boolean).join(' · ') || 'Firmasız'}</small></Link>)}
        {!tasks.length && <p className="muted">Görev yok</p>}
      </section>;
    })}</div> : <section className="panel"><TaskRows tasks={query.data} /></section>)}
  </>;
}
