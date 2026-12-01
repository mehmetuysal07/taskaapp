import Link from 'next/link';
import { labels, type Status, type Task } from '../lib/api';

export function Badge({ status }: { status: Status }) {
  return <span className={'badge badge-' + status}>{labels[status]}</span>;
}
export function PageHeader({ title, subtitle, children }: { title: string; subtitle?: string; children?: React.ReactNode }) {
  return <div className="page-header"><div><h1>{title}</h1>{subtitle && <p className="muted">{subtitle}</p>}</div>{children}</div>;
}
export function TaskRows({ tasks, empty = 'Görev bulunamadı.' }: { tasks: Task[]; empty?: string }) {
  if (!tasks.length) return <p className="empty">{empty}</p>;
  return <ul className="rows">{tasks.map(task => <li key={task.id}>
    <Link href={'/tasks/' + task.id}><strong>{task.title}</strong><small>{[task.company?.name, task.performedBy].filter(Boolean).join(' · ') || 'Firmasız'}</small></Link>
    <Badge status={task.status} />
  </li>)}</ul>;
}
export function QueryState({ error, pending }: { error: Error | null; pending: boolean }) {
  if (error) return <p className="error" role="alert">{error.message}</p>;
  if (pending) return <p className="muted" role="status">Yükleniyor…</p>;
  return null;
}
