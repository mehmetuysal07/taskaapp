'use client';
import { useMutation, useQuery } from '@tanstack/react-query';
import { Building2, Pencil, Plus } from 'lucide-react';
import { useState } from 'react';
import { PageHeader, QueryState } from '../../../components/common';
import { useTaskRefresh } from '../../../components/task-form';
import { Button } from '../../../components/ui/button';
import { api, type Company } from '../../../lib/api';

export default function Companies() {
  const list = useQuery({ queryKey: ['companies'], queryFn: () => api<Company[]>('/companies') });
  const [editing, setEditing] = useState<Company | 'new' | null>(null);
  const current = editing && editing !== 'new' ? editing : null;
  const refresh = useTaskRefresh();
  const save = useMutation({
    mutationFn: (data: FormData) => api(current ? '/companies/' + current.id : '/companies', {
      method: current ? 'PATCH' : 'POST',
      body: JSON.stringify({ name: data.get('name'), contactEmail: String(data.get('email')).trim() || null, notes: data.get('notes') || null }),
    }),
    onSuccess: async () => { setEditing(null); await refresh(); },
  });
  function open(company: Company | 'new' | null) { save.reset(); setEditing(company); }
  return <>
    <PageHeader title="Firmalar"><Button onClick={() => open('new')} disabled={save.isPending}><Plus size={18} /> Yeni firma</Button></PageHeader>
    {editing && <section className="panel">
      <h2>{current ? 'Firmayı düzenle' : 'Yeni firma'}</h2>
      <form key={current?.id ?? 'new'} onSubmit={event => { event.preventDefault(); save.mutate(new FormData(event.currentTarget)); }}>
        <label>Firma adı<input name="name" required maxLength={180} defaultValue={current?.name} /></label>
        <label>İletişim e-postası<input name="email" type="email" defaultValue={current?.contactEmail} /></label>
        <label>Notlar<textarea name="notes" rows={3} maxLength={10000} defaultValue={current?.notes} /></label>
        {save.error && <p className="error" role="alert">{save.error.message}</p>}
        <div className="actions"><Button disabled={save.isPending}>Kaydet</Button><Button disabled={save.isPending} type="button" variant="outline" onClick={() => open(null)}>Vazgeç</Button></div>
      </form>
    </section>}
    <QueryState error={list.error} pending={list.isPending} />
    {list.data && (list.data.length ? <div className="grid-two">{list.data.map(company => <section className="panel company" key={company.id}>
      <span className="metric-icon teal"><Building2 size={21} /></span>
      <h2>{company.name}</h2>
      {company.contactEmail && <a href={'mailto:' + company.contactEmail}>{company.contactEmail}</a>}
      {company.notes && <p className="muted preserve">{company.notes}</p>}
      <div className="company-footer"><span className="muted">{company._count?.tasks ?? 0} görev</span><Button variant="outline" disabled={save.isPending} onClick={() => open(company)}><Pencil size={15} /> Düzenle</Button></div>
    </section>)}</div> : <section className="panel"><p className="empty">Henüz firma eklenmedi.</p></section>)}
  </>;
}
