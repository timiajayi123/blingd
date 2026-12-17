'use client';

import React, { useEffect, useState } from 'react';
import { ArrowUpRight, ArrowDownRight, Boxes, Eye, EyeOff, Package, ShoppingCart, TrendingUp, RefreshCw, CheckCircle2, LockKeyhole, Send, Plus, Radio } from 'lucide-react';
import { MaintenanceNavLink as Link } from '@/components/admin/MaintenanceAccess';
import { formatCurrency } from '@/lib/utils';
import { parseOrderPayload } from '@/lib/orderPayload';
import styles from './overview.module.css';
import AnalyticsPeriod, { periodStart, type Period } from '@/components/admin/AnalyticsPeriod';
import AnimatedMetric from '@/components/admin/AnimatedMetric';
import { startForegroundPolling } from '@/lib/foregroundPolling';

type Order = { $id?: string; orderNumber?: string; customerName?: string; userName?: string; name?: string; status?: string; items?: unknown; total?: number | string; totalAmount?: number | string; $createdAt?: string };
type Day = { label: string; value: number };
const paidStates = new Set(['paid', 'processing', 'confirmed', 'shipped', 'delivered', 'completed', 'fulfilled']);
function statusOf(order: Order) {
  return String(order.status || parseOrderPayload(order.items).status || 'paid').toLowerCase();
}
function amountOf(order: Order) {
  const amount = Number(order.total ?? order.totalAmount ?? 0);
  return Number.isFinite(amount) && amount > 0 ? amount : 0;
}
function recentDays(orders: Order[], period: Period): Day[] {
  const now = Date.now();
  const start = periodStart(period, new Date(now));
  const bucketDays = period === 'ytd' ? 30 : period === '90d' ? 7 : 1;
  const count = Math.ceil((now - start) / (bucketDays * 86400000));
  return Array.from({ length: count }, (_, index) => {
    const from = start + index * bucketDays * 86400000;
    const until = Math.min(now, from + bucketDays * 86400000);
    const label = new Date(from).toLocaleDateString('en-NG', { month: 'short', ...(period === 'ytd' ? {} : { day: 'numeric' }) });
    return { label, value: orders.reduce((sum, order) => {
      const created = Date.parse(order.$createdAt || '');
      return created >= from && created < until && paidStates.has(statusOf(order)) ? sum + amountOf(order) : sum;
    }, 0) };
  });
}

export default function AdminDashboard() {
  const [visible, setVisible] = useState(true);
  const [period, setPeriod] = useState<Period>('30d');
  const [data, setData] = useState<{ products: number; orders: Order[]; total: number } | null>(null);
  const [failed, setFailed] = useState(false);
  const [revision, setRevision] = useState(0);
  const [activeVisitors, setActiveVisitors] = useState<number | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    setFailed(false);
    const list = async (collection: string) => {
      const response = await fetch('/api/admin', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'list', collection }), signal: controller.signal,
      });
      if (!response.ok) throw new Error('Unable to load overview');
      const result = await response.json();
      if (!Array.isArray(result.documents)) throw new Error('Invalid overview data');
      return result.documents as unknown[];
    };
    Promise.all([list('products'), list('orders')]).then(([products, rawOrders]) => {
      if (controller.signal.aborted) return;
      const orders = rawOrders as Order[];
      setData({ products: products.length, orders, total: rawOrders.length });
    }).catch(() => { if (!controller.signal.aborted) setFailed(true); });
    return () => controller.abort();
  }, [revision]);
  useEffect(() => startForegroundPolling(async signal => {
    try {
      const response = await fetch('/api/analytics/active', { signal });
      const result = await response.json();
      if (!response.ok) throw new Error('Active visitors unavailable');
      if (!signal.aborted) setActiveVisitors(Number(result.activeUsers) || 0);
    } catch { if (!signal.aborted) setActiveVisitors(null); }
  }, undefined, 60000), []);

  const days = data ? recentDays(data.orders, period) : [];
  const start = periodStart(period);
  const selectedOrders = data?.orders.filter(order => Date.parse(order.$createdAt || '') >= start) || [];
  const paidOrders = selectedOrders.filter(order => paidStates.has(statusOf(order)));
  const revenue = paidOrders.reduce((sum, order) => sum + amountOf(order), 0);
  const windowLength = Date.now() - start;
  const previousRevenue = (data?.orders || []).filter(order => {
    const created = Date.parse(order.$createdAt || '');
    return created >= start - windowLength && created < start && paidStates.has(statusOf(order));
  }).reduce((sum, order) => sum + amountOf(order), 0);
  const change = previousRevenue > 0 ? (revenue - previousRevenue) / previousRevenue * 100 : null;
  const averageOrder = paidOrders.length ? revenue / paidOrders.length : 0;
  const [selectedBar, setSelectedBar] = useState<number | null>(null);
  const max = Math.max(1, ...days.map(day => day.value));
  const metric = (value: number, currency = false) => !visible ? '••••••' : !data ? '—' :
    <AnimatedMetric key={period + ':' + value} value={value} format={currency ? amount => formatCurrency(amount, 'NGN') : undefined} />;
  const cards = [
    { name: 'Paid orders', value: paidOrders.length, icon: ShoppingCart, href: '/admin/orders', currency: false },
    { name: 'Paid sales', value: revenue, icon: TrendingUp, href: '/admin/revenue', currency: true },
    { name: 'Average order', value: averageOrder, icon: Package, href: '/admin/revenue', currency: true },
  ];
  const needs = data?.orders.filter(order => ['paid', 'pending', 'processing'].includes(statusOf(order))).length || 0;
  const latest = [...(data?.orders || [])].sort((a, b) => Date.parse(b.$createdAt || '') - Date.parse(a.$createdAt || '')).slice(0, 5);

  return <div className={styles.overview}>
    <header className={styles.heading}>
      <div><p className={styles.eyebrow}>BLING’D workspace</p><h1>Overview<span>.</span></h1></div>
      <div className={styles.headingActions}>
        <div className={styles.period}><AnalyticsPeriod id="overview-period" value={period} onChange={setPeriod} /></div>
        <button className={styles.toggle} onClick={() => setVisible(!visible)} aria-pressed={!visible}>
          {visible ? <Eye size={17} /> : <EyeOff size={17} />} {visible ? 'Hide values' : 'Show values'}
        </button>
      </div>
    </header>
    {failed && <div className={styles.error} role="alert">Overview could not load.
      <button onClick={() => { setData(null); setRevision(value => value + 1); }}><RefreshCw size={15} /> Retry</button>
    </div>}
    <div className={styles.dashboardGrid}><div className={styles.primaryColumn}>
    <section className={styles.hero} aria-label="Sales overview">
      <div className={styles.heroTop}><span>Sales from loaded orders</span></div>
      <strong className={styles.figure}>{metric(revenue, true)}</strong>
      <p>Paid order value for the selected period {change !== null && <span className={`${styles.change} ${change < 0 ? styles.negative : ''}`}>{change >= 0 ? <ArrowUpRight size={15} /> : <ArrowDownRight size={15} />}{Math.abs(change).toFixed(1)}% versus the previous period</span>}</p>
      <div className={styles.chart} aria-label="Paid order value across the selected period">
        {(days.length ? days : [{ label: '—', value: 0 }]).map((day, index) =>
          <button type="button" className={`${styles.barColumn} ${selectedBar === index ? styles.barSelected : ''}`} key={index} aria-label={`${day.label}: ${formatCurrency(day.value, 'NGN')}`} onClick={() => setSelectedBar(index)}>
            <div className={styles.barTrack}><div className={styles.bar} style={{ height: visible ? `${Math.max(3, day.value / max * 100)}%` : '3%' }}
              title={visible && data ? formatCurrency(day.value, 'NGN') : undefined} /></div>
            <span>{period === '30d' && index % 5 !== 0 ? '' : day.label}</span>
          </button>)}
      </div>
      <p className={styles.chartRead} aria-live="polite">{selectedBar !== null && days[selectedBar] ? `${days[selectedBar].label}: ${visible ? formatCurrency(days[selectedBar].value, 'NGN') : 'Hidden'}` : 'Select a bar to see its sales.'}</p>
    </section>
    <section className={styles.cards} aria-label="Store summary">
      {cards.map(card => <Link href={card.href} key={card.name} className={styles.card}>
        <div className={styles.cardTop}><card.icon size={19} /><ArrowUpRight size={16} /></div>
        <strong>{metric(card.value, card.currency)}</strong><span>{card.name}</span>
      </Link>)}
    </section>
    <section className={styles.live} aria-label="Live on the site"><span><Radio size={15} /> Live on the site</span><strong>{activeVisitors === null ? '—' : <AnimatedMetric value={activeVisitors} />}</strong><small>browsing now</small></section>
    <section className={styles.latest}><div className={styles.sectionHead}><h2>Latest orders</h2><Link href="/admin/orders">See all <ArrowUpRight size={15} /></Link></div>
      {latest.length ? latest.map(order => <Link className={styles.orderRow} key={order.$id || order.orderNumber} href="/admin/orders"><span className={styles.orderDot} /><span><strong>{order.customerName || order.userName || order.name || 'Customer'}</strong><small>{order.orderNumber || order.$id || 'Order'} · {statusOf(order)}</small></span><b>{formatCurrency(amountOf(order), 'NGN')}</b></Link>) : <p className={styles.noOrders}>New orders will appear here.</p>}
    </section></div>
    <div className={styles.secondaryColumn}>
      <section className={styles.attention}><h2>Needs you</h2>{needs ? <Link href="/admin/orders" className={styles.attentionRow}><ShoppingCart size={20} /><span><strong>{needs} orders to review</strong><small>Open orders to check payment and fulfillment</small></span><ArrowUpRight size={16} /></Link> : <div className={styles.attentionRow}><CheckCircle2 size={20} /><span><strong>All clear</strong><small>No orders are waiting for review.</small></span></div>}</section>
    <section className={styles.quick}>
      <h2>Quick actions</h2>
      <div className={styles.quickGrid}>
        {[{ name: 'Add product', href: '/admin/products/new', icon: Plus }, { name: 'Review orders', href: '/admin/orders', icon: ShoppingCart }, { name: 'Manage stock', href: '/admin/stock', icon: Boxes }, { name: 'Newsletter', href: '/admin/broadcasts', icon: Send }, { name: 'Store settings', href: '/admin/settings', icon: LockKeyhole }, { name: 'Analytics', href: '/admin/analytics', icon: TrendingUp }].map(item =>
          <Link key={item.href} href={item.href} className={styles.quickLink}>
            <item.icon size={19} /><span>{item.name}</span><ArrowUpRight size={16} />
          </Link>)}
      </div>
    </section></div></div>
  </div>;
}
