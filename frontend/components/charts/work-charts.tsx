'use client';
import { Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Badge } from '../common';
import { statuses, type Status } from '../../lib/api';

export type DailyRow = { day: string; completed: number; sent: number; responded: number };
export type DistributionRow = { status: Status; count: number };
export type ResponseRow = { company: string; avgHours: number; count: number };
const colors: Record<Status, string> = {
  WAITING: 'var(--waiting-chart)', MET: 'var(--met-chart)', ANALYZING: 'var(--analyzing-chart)',
  SENT_TO_COMPANY: 'var(--sent-chart)', REJECTED: 'var(--rejected-chart)', RESOLVED: 'var(--resolved-chart)',
};
const activity = [
  { key: 'completed', name: 'Sonuçlanan', color: colors.RESOLVED },
  { key: 'sent', name: 'Firmaya gönderilen', color: colors.SENT_TO_COMPANY },
  { key: 'responded', name: 'Firma yanıtı', color: colors.MET },
] as const;
const tickDay = (value: string) => value.slice(8) + '.' + value.slice(5, 7);
const number = new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 1 });
const percent = new Intl.NumberFormat('tr-TR', { style: 'percent', maximumFractionDigits: 1 });
const chartAxis = { fill: 'var(--muted)', fontSize: 13 };
const eventCount = (row: DailyRow) => row.completed + row.sent + row.responded;

function SeriesKey({ items }: { items: readonly typeof activity[number][] }) {
  return <ul className="report-legend" aria-label="Grafik serileri">
    {items.map(item => <li key={item.key}><span style={{ background: item.color }} aria-hidden />{item.name}</li>)}
  </ul>;
}

export function WorkCharts({ daily, distribution, responses }: { daily?: DailyRow[]; distribution?: DistributionRow[]; responses?: ResponseRow[] }) {
  const visibleSeries = activity.filter(item => daily?.some(row => row[item.key] > 0));
  const total = distribution?.reduce((sum, row) => sum + row.count, 0) ?? 0;
  const companyActivity = Boolean(daily && daily.length > 1 && daily.some(row => row.sent || row.responded));
  return <>
    {daily && <section className="panel report-activity" aria-labelledby="report-activity-title">
      <div className="report-panel-heading">
        <h2 id="report-activity-title">Günlük görev hareketleri</h2>
        {visibleSeries.length > 0 && <SeriesKey items={visibleSeries} />}
      </div>
      {visibleSeries.length > 0 ? <div className="chart report-chart"><ResponsiveContainer><BarChart data={daily} accessibilityLayer margin={{ top: 8, right: 8, bottom: 2, left: 0 }}>
        <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="4 4" />
        <XAxis dataKey="day" tickFormatter={tickDay} tick={chartAxis} tickLine={false} axisLine={false} minTickGap={18} />
        <YAxis allowDecimals={false} width={32} tick={chartAxis} tickLine={false} axisLine={false} />
        <Tooltip labelFormatter={value => tickDay(String(value))} />
        {visibleSeries.map(item => <Bar key={item.key} dataKey={item.key} name={item.name} fill={item.color} maxBarSize={32} radius={[4, 4, 0, 0]} />)}
      </BarChart></ResponsiveContainer></div> : <p className="empty">Bu dönemde sonuçlanan görev, firma gönderimi veya firma yanıtı yok.</p>}
      {daily.length > 0 && <details className="report-data">
        <summary>Günlük sayıları göster</summary>
        <div className="report-table-scroll" tabIndex={0} role="region" aria-label="Günlük görev sayıları">
          <table className="report-table">
            <thead><tr><th scope="col">Tarih</th>{activity.map(item => <th key={item.key} scope="col">{item.name}</th>)}</tr></thead>
            <tbody>{daily.map(row => <tr key={row.day}><th scope="row"><time dateTime={row.day}>{tickDay(row.day)}</time></th>{activity.map(item => <td key={item.key}>{number.format(row[item.key])}</td>)}</tr>)}</tbody>
          </table>
        </div>
      </details>}
    </section>}

    {(distribution || responses) && <div className="report-breakdown">
      {distribution && <section className="panel">
        <div className="report-panel-heading"><h2>Görevlerin güncel durumu</h2><span className="muted">{number.format(total)} görev</span></div>
        {total ? <ul className="report-distribution">
          {statuses.map(status => {
            const count = distribution.find(row => row.status === status)?.count ?? 0;
            return <li key={status}>
              <Badge status={status} /><strong>{number.format(count)}</strong><span className="muted">{percent.format(count / total)}</span>
              <div className="report-meter" aria-hidden><span style={{ width: String(count / total * 100) + '%', background: colors[status] }} /></div>
            </li>;
          })}
        </ul> : <p className="empty">Henüz görev yok.</p>}
      </section>}

      {responses && <section className="panel">
        <div className="report-panel-heading"><h2>Firma yanıt süreleri</h2><span className="muted">Tüm zamanlar</span></div>
        {responses.length ? <div className="report-table-scroll" tabIndex={0} role="region" aria-label="Firma yanıt süreleri">
          <table className="report-table">
            <thead><tr><th scope="col">Firma</th><th scope="col">Yanıt</th><th scope="col">Ortalama</th></tr></thead>
            <tbody>{responses.map((row, index) => <tr key={index}>
              <th scope="row">{row.company}</th><td>{number.format(row.count)}</td><td>{number.format(row.avgHours)} sa.</td>
            </tr>)}</tbody>
          </table>
        </div> : <p className="empty">Yanıt süresi hesaplanabilen firma kaydı henüz yok.</p>}
      </section>}
    </div>}

    {companyActivity && <section className="panel">
      <div className="report-panel-heading"><h2>Gönderim ve yanıt eğilimi</h2><SeriesKey items={activity.slice(1)} /></div>
      <div className="chart report-chart"><ResponsiveContainer><LineChart data={daily} accessibilityLayer margin={{ top: 8, right: 12, bottom: 2, left: 0 }}>
        <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="4 4" />
        <XAxis dataKey="day" tickFormatter={tickDay} tick={chartAxis} tickLine={false} axisLine={false} minTickGap={18} />
        <YAxis allowDecimals={false} width={32} tick={chartAxis} tickLine={false} axisLine={false} />
        <Tooltip labelFormatter={value => tickDay(String(value))} />
        {activity.slice(1).map(item => <Line key={item.key} dataKey={item.key} name={item.name} stroke={item.color} strokeWidth={2} strokeDasharray={item.key === 'responded' ? '6 4' : undefined} />)}
      </LineChart></ResponsiveContainer></div>
    </section>}

    {daily && daily.length > 1 && visibleSeries.length > 0 && <section className="panel">
      <h2>Günlük hareket yoğunluğu</h2>
      <ul className="heatmap">{daily.map(row => {
        const count = eventCount(row);
        return <li key={row.day} data-level={Math.min(count, 4)}><time dateTime={row.day}>{tickDay(row.day)}</time><strong aria-label={count + ' rapor hareketi'}>{count}</strong></li>;
      })}</ul>
    </section>}
  </>;
}
