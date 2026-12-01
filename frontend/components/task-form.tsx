'use client';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { api, labels, statuses, type Company, type Task } from '../lib/api';
import { Button } from './ui/button';

export function useTaskRefresh() {
  const client = useQueryClient();
  return async () => {
    await Promise.all(['tasks', 'task', 'summary', 'reminders', 'reports', 'companies'].map(key => client.invalidateQueries({ queryKey: [key] })));
  };
}
export function TaskForm({ task, onClose, onSaved }: { task?: Task; onClose?: () => void; onSaved?: () => void }) {
  const [personName, setPersonName] = useState('');
  const [performedBy, setPerformedBy] = useState(task?.performedBy ?? '');
  const [companyId, setCompanyId] = useState(task?.companyId ?? '');
  const companies = useQuery({ queryKey: ['companies'], queryFn: () => api<Company[]>('/companies') });
  const people = useQuery({ queryKey: ['personnel'], queryFn: () => api<{ id: string; name: string }[]>('/personnel') });
  const client = useQueryClient();
  const addPerson = useMutation({
    mutationFn: (name: string) => api<{ name: string }>('/personnel', { method: 'POST', body: JSON.stringify({ name }) }),
    onSuccess: async ({ name }) => {
      await client.invalidateQueries({ queryKey: ['personnel'] });
      setPerformedBy(name);
      setPersonName('');
    },
  });
  const router = useRouter();
  const refresh = useTaskRefresh();
  const save = useMutation({
    mutationFn: (data: FormData) => api<Task>(task ? '/tasks/' + task.id : '/tasks', {
      method: task ? 'PATCH' : 'POST',
      body: JSON.stringify({ title: data.get('title'), description: data.get('description') || null, companyId: data.get('companyId') || null,
        addedBy: data.get('addedBy'), performedBy: data.get('performedBy'),
        workPerformed: data.get('workPerformed'), ...(!task && { status: data.get('status') }) }),
    }),
    onSuccess: async result => {
      await refresh();
      onSaved?.();
      onClose?.();
      if (!task) router.push('/tasks/' + result.id);
    },
  });
  return <form className="task-form" onSubmit={event => { event.preventDefault(); save.mutate(new FormData(event.currentTarget)); }}>
    <label className="form-wide">Görev adı<input name="title" defaultValue={task?.title} required maxLength={180} /></label>
    <label>Ekleyen personel<input name="addedBy" defaultValue={task?.addedBy ?? ''} required maxLength={120} /></label>
    <label>İşi yapan personel
      <select name="performedBy" required value={performedBy} onChange={event => setPerformedBy(event.target.value)}>
        <option value="">Personel seçin</option>
        {people.data?.map(person => <option key={person.id} value={person.name}>{person.name}</option>)}
      </select>
    </label>
    <div className="filters form-wide person-add">
      <label>Yeni personel adı<input value={personName} maxLength={120} onChange={event => setPersonName(event.target.value)}
        onKeyDown={event => { if (event.key === 'Enter') { event.preventDefault(); if (personName.trim() && !addPerson.isPending) addPerson.mutate(personName); } }} /></label>
      <Button type="button" variant="outline" disabled={!personName.trim() || addPerson.isPending} onClick={() => addPerson.mutate(personName)}>Personel ekle</Button>
    </div>
    {addPerson.error && <p className="error form-wide" role="alert">{addPerson.error.message}</p>}
    {people.error && <p className="error form-wide" role="alert">{people.error.message}</p>}
    {!task && <label>Durum<select name="status" defaultValue="WAITING">{statuses.map(status => <option key={status} value={status}>{labels[status]}</option>)}</select></label>}
    <label>Firma<select name="companyId" value={companyId} onChange={event => setCompanyId(event.target.value)}><option value="">Firma seçilmedi</option>{companies.data?.map(company => <option value={company.id} key={company.id}>{company.name}</option>)}</select></label>
    <label className="form-wide">Yapılan işlem<textarea name="workPerformed" rows={4} maxLength={10000} defaultValue={task?.workPerformed ?? ''} required /></label>
    <label className="form-wide">Açıklama<textarea name="description" rows={4} maxLength={10000} defaultValue={task?.description} /></label>
    {(save.error || companies.error) && <p className="error form-wide" role="alert">{(save.error || companies.error)?.message}</p>}
    {task && save.isSuccess && <p role="status" className="notice form-wide">Görev kaydedildi.</p>}
    <div className="actions form-wide form-submit"><Button disabled={save.isPending || companies.isPending || companies.isError || people.isPending || people.isError || addPerson.isPending}>{save.isPending ? 'Kaydediliyor…' : 'Kaydet'}</Button>{onClose && <Button type="button" variant="outline" onClick={onClose}>Vazgeç</Button>}</div>
  </form>;
}
