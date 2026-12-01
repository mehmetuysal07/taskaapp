'use client';
import { useMutation, useQuery } from '@tanstack/react-query';
import { Bell, Building2, ChevronLeft, ClipboardList, History, Pencil, UserPlus, UserRound } from 'lucide-react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { Badge, QueryState } from '../../../../components/common';
import { TaskForm, useTaskRefresh } from '../../../../components/task-form';
import { Button } from '../../../../components/ui/button';
import { api, labels, localDate, statuses, type Status, type Task } from '../../../../lib/api';

export default function TaskDetail() {
  const { id } = useParams<{ id: string }>();
  const path = '/tasks/' + encodeURIComponent(id);
  const router = useRouter();
  const refresh = useTaskRefresh();
  const query = useQuery({ queryKey: ['task', id], queryFn: () => api<Task>(path) });
  const [editing, setEditing] = useState(false);
  const [selected, setSelected] = useState<Status | null>(null);
  const [feedback, setFeedback] = useState('');
  const editButton = useRef<HTMLButtonElement>(null);
  const editHeading = useRef<HTMLHeadingElement>(null);
  const statusButton = useRef<HTMLButtonElement>(null);
  const statusSelect = useRef<HTMLSelectElement>(null);
  const statusOpen = selected !== null;

  useEffect(() => {
    if (editing) editHeading.current?.focus();
  }, [editing]);
  useEffect(() => {
    if (statusOpen) statusSelect.current?.focus();
  }, [statusOpen]);

  function closeStatus() {
    setSelected(null);
    statusButton.current?.focus();
  }

  function closeEditor() {
    setEditing(false);
    editButton.current?.focus();
  }

  const change = useMutation({
    mutationFn: (status: Status) => api(path + '/status', { method: 'PATCH', body: JSON.stringify({ status }) }),
    onSuccess: async () => {
      await refresh();
      closeStatus();
      setFeedback('Görev durumu güncellendi.');
    },
  });
  const remove = useMutation({
    mutationFn: () => api(path, { method: 'DELETE' }),
    onSuccess: () => { router.replace('/tasks'); void refresh(); },
  });
  const task = query.data;

  return <div className="task-detail">
    <nav aria-label="Görev konumu"><Link href="/tasks" className="task-back"><ChevronLeft size={18} aria-hidden /> Görevler</Link></nav>
    <QueryState error={query.error} pending={query.isPending} />
    {task && <>
      <header className="panel task-detail-header">
        <div className="task-heading">
          <Badge status={task.status} />
          <h1>{task.title}</h1>
          <p className="muted">Oluşturuldu · <time dateTime={task.createdAt}>{localDate(task.createdAt)}</time></p>
        </div>
        <div className="actions task-header-actions">
          <Button ref={statusButton} variant="outline" aria-disabled={change.isPending} aria-expanded={statusOpen} aria-controls="task-status-editor" onClick={() => {
            if (change.isPending) return;
            change.reset();
            setFeedback('');
            if (statusOpen) closeStatus();
            else setSelected(task.status);
          }}>Durumu değiştir</Button>
          <Button ref={editButton} aria-expanded={editing} aria-controls="task-editor" onClick={() => {
            if (editing) closeEditor();
            else { setFeedback(''); setEditing(true); }
          }}><Pencil size={16} aria-hidden /> Görevi düzenle</Button>
        </div>
        <div id="task-status-editor" hidden={!statusOpen} className="task-status-editor">
          {statusOpen && <form className="filters" onSubmit={event => {
            event.preventDefault();
            if (selected && selected !== task.status) change.mutate(selected);
          }}>
            <label>Yeni durum<select ref={statusSelect} value={selected ?? task.status} disabled={change.isPending}
              onChange={event => setSelected(event.target.value as Status)}>
              {statuses.map(status => <option key={status} value={status}>{labels[status]}</option>)}
            </select></label>
            <div className="actions">
              <Button disabled={change.isPending || selected === task.status}>Durumu kaydet</Button>
              <Button type="button" variant="outline" disabled={change.isPending} onClick={closeStatus}>Vazgeç</Button>
            </div>
            {change.error && <p className="error" role="alert">{change.error.message}</p>}
          </form>}
        </div>
      </header>

      {feedback && <p className="notice" role="status">{feedback}</p>}

      <div className="task-detail-columns">
        <div className="task-detail-main">
          <section id="task-editor" className="panel task-editor" hidden={!editing}>
            {editing && <>
              <h2 ref={editHeading} tabIndex={-1}>Görevi düzenle</h2>
              <TaskForm task={task} onClose={closeEditor} onSaved={() => setFeedback('Görev kaydedildi.')} />
            </>}
          </section>
          <section className="panel task-work" aria-labelledby="work-title">
            <h2 id="work-title"><ClipboardList size={20} aria-hidden /> Yapılan işlem</h2>
            {task.workPerformed ? <p className="preserve task-work-text">{task.workPerformed}</p> : <p className="muted">Yapılan işlem henüz kaydedilmedi.</p>}
            {task.description && <div className="task-description">
              <h3>Açıklama</h3><p className="preserve">{task.description}</p>
            </div>}
          </section>
        </div>
        <aside className="task-detail-aside" aria-label="Görev bilgileri ve geçmişi">
          <section className="panel">
            <h2>Görev bilgileri</h2>
            <dl className="task-facts">
              <div><dt><UserRound size={17} aria-hidden /> İşi yapan personel</dt><dd>{task.performedBy || 'Seçilmedi'}</dd></div>
              <div><dt><UserPlus size={17} aria-hidden /> Ekleyen personel</dt><dd>{task.addedBy || 'Belirtilmedi'}</dd></div>
              <div><dt><Building2 size={17} aria-hidden /> Firma</dt><dd>{task.company?.name ?? 'Seçilmedi'}</dd></div>
              {task.status === 'SENT_TO_COMPANY' && task.reminderUntil && <div>
                <dt><Bell size={17} aria-hidden /> Son hatırlatma</dt><dd><time dateTime={task.reminderUntil}>{localDate(task.reminderUntil)}</time></dd>
              </div>}
            </dl>
          </section>
          <section className="panel">
            <h2><History size={20} aria-hidden /> Durum geçmişi</h2>
            {task.statusLogs?.length ? <ol className="task-timeline">
              {task.statusLogs.map((log, index) => <li key={log.id} aria-current={index === 0 ? 'step' : undefined}>
                <Badge status={log.toStatus} />
                <time dateTime={log.changedAt}>{localDate(log.changedAt)}</time>
              </li>)}
            </ol> : <p className="muted">Henüz durum kaydı yok.</p>}
          </section>
        </aside>
      </div>
      <details className="panel task-delete">
        <summary>Görevi sil</summary>
        <p className="muted">Görevle birlikte durum geçmişi ve hatırlatmalar da silinir.</p>
        <Button variant="danger" disabled={remove.isPending} onClick={() => {
          if (window.confirm('Bu görevi silmek istediğinizden emin misiniz?')) remove.mutate();
        }}>{remove.isPending ? 'Siliniyor…' : 'Görevi sil'}</Button>
        {remove.error && <p className="error" role="alert">{remove.error.message}</p>}
      </details>
    </>}
  </div>;
}
