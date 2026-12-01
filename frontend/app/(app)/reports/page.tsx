'use client';
import { useQuery } from '@tanstack/react-query';
import { CalendarDays, CheckCircle2, Clock3, MessageSquare, Printer, Send } from 'lucide-react';
import { useState } from 'react';
import { QueryState } from '../../../components/common';
import { WorkCharts, type DailyRow, type DistributionRow, type ResponseRow } from '../../../components/charts/work-charts';
import { Button } from '../../../components/ui/button';
import { api, dayKey } from '../../../lib/api';

const periods = { day: 'Bugün', week: 'Bu hafta', month: 'Bu ay' };
type Period = keyof typeof periods;
const dateFormat = new Intl.DateTimeFormat('tr-TR', { dateStyle: 'medium', timeZone: 'Europe/Istanbul' });
const numberFormat = new Intl.NumberFormat('tr-TR');

function dateRange(period: Period) {
  const to = dayKey(new Date());
  const start = new Date(to + 'T00:00:00Z');
  if (period === 'week') start.setUTCDate(start.getUTCDate() - (start.getUTCDay() + 6) % 7);
  if (period === 'month') start.setUTCDate(1);
  return { from: start.toISOString().slice(0, 10), to };
}

export default function Reports() {
  const [period, setPeriod] = useState<Period>('week');
  const { from, to } = dateRange(period);
  const daily = useQuery({ queryKey: ['reports', 'daily', from, to], queryFn: () => api<DailyRow[]>('/reports/daily?from=' + from + '&to=' + to) });
  const distribution = useQuery({ queryKey: ['reports', 'distribution'], queryFn: () => api<DistributionRow[]>('/reports/status-distribution') });
  const responses = useQuery({ queryKey: ['reports', 'responses'], queryFn: () => api<ResponseRow[]>('/reports/company-response-time') });
  const rows = daily.data;
  const metrics = [
    { label: 'Sonuçlanan', value: rows?.reduce((total, row) => total + row.completed, 0), icon: CheckCircle2, tone: 'resolved' },
    { label: 'Firmaya gönderilen', value: rows?.reduce((total, row) => total + row.sent, 0), icon: Send, tone: 'sent' },
    { label: 'Firma yanıtı', value: rows?.reduce((total, row) => total + row.responded, 0), icon: MessageSquare, tone: 'met' },
    { label: 'Şu an yanıt bekleyen', value: distribution.data && (distribution.data.find(row => row.status === 'SENT_TO_COMPANY')?.count ?? 0), icon: Clock3, tone: 'waiting' },
  ];
  const start = new Date(from + 'T12:00:00Z');
  const end = new Date(to + 'T12:00:00Z');
  return <div className="report-page">
    <header className="panel report-header">
      <div>
        <h1>Raporlar</h1>
        <p className="report-period"><CalendarDays size={17} aria-hidden /> {from === to ? dateFormat.format(start) : dateFormat.formatRange(start, end)}</p>
      </div>
      <Button variant="outline" className="print-hide" disabled={!rows || !distribution.data || !responses.data} onClick={() => window.print()}>
        <Printer size={17} aria-hidden /> Yazdır / PDF
      </Button>
      <div className="report-period-picker print-hide" role="group" aria-label="Rapor dönemi">
        {(Object.keys(periods) as Period[]).map(value => <Button key={value} variant={value === period ? 'primary' : 'outline'}
          aria-pressed={value === period} onClick={() => setPeriod(value)}>{periods[value]}</Button>)}
      </div>
    </header>

    <dl className="report-metrics" aria-label="Rapor özeti">
      {metrics.map(({ label, value, icon: Icon, tone }) => <div className="panel report-metric" data-tone={tone} key={label}>
        <dt><Icon size={17} aria-hidden /> {label}</dt>
        <dd>{value === undefined ? <span aria-label="Veri henüz hazır değil">—</span> : numberFormat.format(value)}</dd>
      </div>)}
    </dl>

    <QueryState error={daily.error ?? distribution.error ?? responses.error} pending={daily.isPending || distribution.isPending || responses.isPending} />
    <WorkCharts daily={rows} distribution={distribution.data} responses={responses.data} />
  </div>;
}
