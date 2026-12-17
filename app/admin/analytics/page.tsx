'use client';

import { useEffect, useState } from 'react';
import { Activity, ArrowUpRight, Eye, Globe2, MousePointer2, RefreshCcw, Users } from 'lucide-react';
import AnimatedMetric from '@/components/admin/AnimatedMetric';
import AnalyticsPeriod, { type Period } from '@/components/admin/AnalyticsPeriod';
import VisitorGlobe from '@/components/admin/VisitorGlobe';
import { startForegroundPolling } from '@/lib/foregroundPolling';
import styles from './analytics.module.css';

type Row = { name: string; value: number; pageviews?: number };
type Dashboard = {
  window?: { since: string; until: string };
  history?: { notice?: string; breakdownNotice?: string };
  stats: { totalViews: number; uniqueVisitors: number | null; totalEvents: number };
  charts: {
    viewsChartData: { timestamp?: string; name: string; views: number }[];
    topPages: Row[]; productPages?: Row[]; pageFlow?: Row[]; deviceData: Row[]; referrerData: Row[]; locationData: Row[];
  };
};
type Revenue = {
  summary: { totalRevenue: number; orderCount: number; averageOrderValue: number; unitCount: number };
  series: { label: string; revenue: number; orders: number }[];
  dropBreakdown: { name: string; products: { id: string; name: string; units: number; revenue: number }[] }[];
};
const labels = { overview: 'Overview', sales: 'Sales', visitors: 'Visitors', products: 'Products', homepage: 'Homepage' } as const;
type Tab = keyof typeof labels;
const fmt = (value: number) => value.toLocaleString('en-NG');

function Breakdown({ title, rows, empty }: { title: string; rows: Row[]; empty: string }) {
  const top = Math.max(1, ...rows.map(row => Number(row.value) || 0));
  return <section className={styles.panel}><h2>{title}</h2>
    {rows.length ? <div className={styles.rows}>{rows.slice(0, 8).map((row, index) =>
      <div className={styles.row} key={row.name + index}>
        <div><span title={row.name}>{row.name || 'Unknown'}</span><strong>{fmt(Number(row.value) || 0)}</strong></div>
        <div className={styles.track}><div style={{ width: `${Math.max(2, (Number(row.value) || 0) / top * 100)}%` }} /></div>
      </div>)}</div> : <p className={styles.empty}>{empty}</p>}
  </section>;
}

export default function AnalyticsDashboard() {
  const [period, setPeriod] = useState<Period>('30d');
  const [tab, setTab] = useState<Tab>('overview');
  const [data, setData] = useState<Dashboard | null>(null);
  const [active, setActive] = useState<number | null>(null);
  const [revenue, setRevenue] = useState<Revenue | null>(null);
  const [revenueError, setRevenueError] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    const run = async (signal: AbortSignal) => {
      setLoading(true);
      try {
        const response = await fetch(`/api/analytics/stats?range=${period}`, { signal });
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || 'Analytics could not load.');
        if (!signal.aborted) { setData(result as Dashboard); setError(''); }
      } catch (cause) {
        if (!signal.aborted) setError(cause instanceof Error ? cause.message : 'Analytics could not load.');
      } finally {
        if (!signal.aborted) setLoading(false);
      }
    };
    return startForegroundPolling(run, undefined, 5 * 60 * 1000);
  }, [period, revision]);
  useEffect(() => startForegroundPolling(async signal => {
    try {
      const response = await fetch('/api/analytics/active', { signal });
      const result = await response.json();
      if (!response.ok) throw new Error('Active visitors unavailable');
      if (!signal.aborted) setActive(Number(result.activeUsers) || 0);
    } catch { if (!signal.aborted) setActive(null); }
  }, undefined, 60000), []);
  useEffect(() => {
    if (tab !== 'sales' && tab !== 'products') return;
    const controller = new AbortController();
    setRevenue(null);
    setRevenueError('');
    fetch(`/api/admin/revenue?range=${period}`, { signal: controller.signal }).then(async response => {
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Sales data could not load.');
      if (!controller.signal.aborted) setRevenue(result as Revenue);
    }).catch(cause => { if (!controller.signal.aborted) setRevenueError(cause instanceof Error ? cause.message : 'Sales data could not load.'); });
    return () => controller.abort();
  }, [tab, period]);

  const cards = [
    { label: 'Page views', value: data?.stats.totalViews ?? null, icon: Eye },
    { label: data?.history ? 'Reported visitors' : 'Unique visitors', value: data?.stats.uniqueVisitors ?? null, icon: Users },
    { label: 'Online now', value: active, icon: Activity },
    { label: 'Events', value: data?.stats.totalEvents ?? null, icon: MousePointer2 },
  ];
  const chart = data?.charts.viewsChartData || [];
  const max = Math.max(1, ...chart.map(point => point.views || 0));
  const chartStep = period === 'ytd' ? Math.max(1, Math.ceil(chart.length / 12)) : period === '90d' ? Math.max(1, Math.ceil(chart.length / 20)) : 1;
  const bars = Array.from({ length: Math.ceil(chart.length / chartStep) }, (_, index) => {
    const rows = chart.slice(index * chartStep, (index + 1) * chartStep);
    return { name: rows[0]?.name || '', views: rows.reduce((sum, row) => sum + (row.views || 0), 0) };
  });
  const maxBar = Math.max(max, ...bars.map(bar => bar.views));

  return <div className={styles.analytics}>
    <header className={styles.heading}>
      <div><p className={styles.eyebrow}>Store performance</p><h1>Analytics<span>.</span></h1><p>Traffic and customer activity for BLING’D.</p></div>
      <AnalyticsPeriod id="analytics-period" value={period} onChange={value => { setPeriod(value); setData(null); }} />
    </header>
    <nav className={styles.tabs} aria-label="Analytics sections">
      {(Object.keys(labels) as Tab[]).map(key => <button key={key} className={tab === key ? styles.selected : ''} aria-current={tab === key ? 'page' : undefined} onClick={() => setTab(key)}>{labels[key]}</button>)}
    </nav>
    {error && <div className={styles.notice} role="alert">{error}<button onClick={() => setRevision(value => value + 1)}><RefreshCcw size={15} /> Retry</button></div>}
    {loading && !data && <p className={styles.empty} role="status">Loading analytics…</p>}
    {data && <>
      {data.history && <div className={styles.notice}><p>{data.history.notice}</p><p>{data.history.breakdownNotice}</p>{data.stats.uniqueVisitors === null && <p>An exact distinct visitor total is unavailable for this period.</p>}</div>}
      <section className={styles.tiles} aria-label="Analytics totals">
        {cards.map(card => <div className={styles.tile} key={card.label}>
          <div><span>{card.label}</span><card.icon size={18} /></div>
          <strong><AnimatedMetric key={period + card.label} value={card.value} /></strong>
        </div>)}
      </section>
      {tab === 'overview' && <div className={styles.two}>
        <section className={styles.panel}><div className={styles.panelTop}><div><h2>Page views over time</h2><p>Recorded visits in the selected period</p></div><ArrowUpRight size={18} /></div>
          {bars.length ? <div className={styles.chart} role="img" aria-label="Page views over time">
            {bars.map((bar, index) => <div className={styles.barCol} key={index} title={`${bar.name}: ${fmt(bar.views)} page views`}>
              <div className={styles.barTrack}><span style={{ height: `${Math.max(2, bar.views / maxBar * 100)}%` }} /></div>
              <small>{index % Math.max(1, Math.ceil(bars.length / 6)) === 0 ? bar.name : ''}</small>
            </div>)}
          </div> : <p className={styles.empty}>No page views recorded for this period.</p>}
        </section>
        <Breakdown title="Top pages" rows={data.charts.topPages} empty="No pages recorded for this period." />
        {data.charts.pageFlow && <Breakdown title="Shopping journey page views" rows={data.charts.pageFlow} empty="No shopping page views recorded for this period." />}
        <Breakdown title="Traffic sources" rows={data.charts.referrerData} empty="No referrer breakdown available." />
      </div>}
      {tab === 'visitors' && <>
        <div className={styles.map}><VisitorGlobe locations={data.charts.locationData} regions={[]} metric={data.history ? 'pageviews' : 'visitors'} /></div>
        <div className={styles.two}>
          <Breakdown title="Countries" rows={data.charts.locationData} empty="No country breakdown available." />
          <Breakdown title="Traffic sources" rows={data.charts.referrerData} empty="No referrer breakdown available." />
          <Breakdown title="Devices" rows={data.charts.deviceData} empty="No device breakdown available." />
          <Breakdown title="Most visited pages" rows={data.charts.topPages} empty="No pages recorded for this period." />
        </div>
        <p className={styles.empty}>Country breakdown comes from the active analytics source. Regional detail is unavailable.</p>
      </>}
      {(tab === 'sales' || tab === 'products') && revenueError && <div className={styles.notice} role="alert">{revenueError}</div>}
      {(tab === 'sales' || tab === 'products') && !revenue && !revenueError && <p className={styles.empty}>Loading store performance…</p>}
      {tab === 'sales' && revenue && <>
        <section className={styles.tiles} aria-label="Sales totals">
          {[['Revenue', revenue.summary.totalRevenue, true], ['Orders', revenue.summary.orderCount, false], ['Average order', revenue.summary.averageOrderValue, true], ['Units sold', revenue.summary.unitCount, false]].map(([label, value, currency]) =>
            <div className={styles.tile} key={String(label)}><div><span>{label}</span></div><strong>{currency ? `₦${fmt(Number(value))}` : <AnimatedMetric value={Number(value)} />}</strong></div>)}
        </section>
        <section className={styles.panel}><h2>Revenue by period</h2><div className={styles.chart} role="img" aria-label="Revenue by period">
          {revenue.series.map((point, index) => <div className={styles.barCol} key={index} title={`${point.label}: ₦${fmt(point.revenue)}`}><div className={styles.barTrack}><span style={{ height: `${Math.max(2, point.revenue / Math.max(1, ...revenue.series.map(item => item.revenue)) * 100)}%` }} /></div><small>{index % Math.max(1, Math.ceil(revenue.series.length / 7)) === 0 ? point.label : ''}</small></div>)}
        </div></section>
        <Breakdown title="Best selling products" rows={revenue.dropBreakdown.flatMap(drop => drop.products).sort((a, b) => b.revenue - a.revenue).slice(0, 8).map(item => ({ name: item.name, value: item.revenue }))} empty="No paid product sales in this period." />
      </>}
      {tab === 'products' && revenue && <div className={styles.two}>
        <Breakdown title="Most viewed product pages" rows={data.charts.productPages || data.charts.topPages.filter(row => row.name.includes('/product-details/'))} empty="No product page views recorded for this period." />
        <Breakdown title="Products sold" rows={revenue.dropBreakdown.flatMap(drop => drop.products).sort((a, b) => b.units - a.units).slice(0, 8).map(item => ({ name: item.name, value: item.units }))} empty="No product sales recorded for this period." />
      </div>}
      {tab === 'homepage' && <div className={styles.two}>
        <Breakdown title="Shopping journey page views" rows={data.charts.pageFlow || []} empty="Page journey data is unavailable for this period." />
        <Breakdown title="Where visits continue" rows={data.charts.topPages.filter(row => row.name !== '/')} empty="No onward page views recorded for this period." />
        <Breakdown title="Traffic sources" rows={data.charts.referrerData} empty="No referrer breakdown available." />
        <p className={styles.empty}>These counts are page views at each step, not a visitor conversion funnel. Section scroll tracking is not currently collected.</p>
      </div>}
      <p className={styles.updated}><Globe2 size={14} /> {data.window ? `Showing ${new Date(data.window.since).toLocaleDateString('en-NG')} to ${new Date(data.window.until).toLocaleDateString('en-NG')}` : 'Updated from the store analytics source'}</p>
    </>}
  </div>;
}
