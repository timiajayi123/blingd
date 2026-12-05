'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { AlertTriangle, Boxes, Check, Edit2, Minus, Plus, RefreshCcw, Save, Search } from 'lucide-react';
import { toast } from 'sonner';
import { formatCurrency } from '@/lib/utils';
import { getImageUrl } from '@/lib/getImageUrl';
import AdminPageLoader from '@/components/admin/AdminPageLoader';
import { ensureArray } from '@/lib/mapAppwriteProduct';

const LOW_STOCK_LIMIT = 5;

function normalizeProduct(doc: any) {
  const price = Number(doc.Price ?? doc.price ?? 0);
  const stock = Number(doc.stock ?? doc.Stock ?? 0);

  return {
    ...doc,
    displayName: doc.name || doc.Name || 'Unnamed Product',
    displayPrice: price,
    displayStock: Number.isFinite(stock) ? Math.max(0, Math.floor(stock)) : 0,
    displayCategory: doc.category || 'No Category',
    displayImage: ensureArray(doc.images || doc.Images || doc.image || doc.Image)[0] || '/placeholder.svg',
    displayColors: ensureArray(doc.colors || doc.Colors).join(' / '),
    isComingSoon: doc.comingSoon === true || doc.comingSoon === 'true',
  };
}

export default function AdminStockPage() {
  const [products, setProducts] = useState<any[]>([]);
  const [draftStock, setDraftStock] = useState<Record<string, number>>({});
  const [savingIds, setSavingIds] = useState<Record<string, boolean>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [savingAll, setSavingAll] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [filter, setFilter] = useState<'all' | 'low' | 'out'>('all');

  useEffect(() => {
    fetchProducts();
  }, []);

  async function fetchProducts() {
    try {
      setLoading(true);
      setError('');
      const response = await fetch('/api/admin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'list',
          collection: 'products',
          queries: ['orderAsc("name")'],
        }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to fetch products');
      }

      const res = await response.json();
      const normalized = (res.documents || []).map(normalizeProduct);
      setProducts(normalized);
      setDraftStock(Object.fromEntries(normalized.map((product: any) => [product.$id, product.displayStock])));
    } catch (err: any) {
      setError(err.message || 'Failed to load stock.');
      toast.error(err.message || 'Failed to load stock.');
    } finally {
      setLoading(false);
    }
  }

  const stockStats = useMemo(() => {
    const totalUnits = products.reduce((sum, product) => sum + product.displayStock, 0);
    const outOfStock = products.filter((product) => product.displayStock <= 0).length;
    const lowStock = products.filter((product) => {
      const stock = product.displayStock;
      return stock > 0 && stock <= LOW_STOCK_LIMIT;
    }).length;

    return { totalUnits, outOfStock, lowStock };
  }, [products]);

  const filteredProducts = products.filter((product) => {
    const query = searchTerm.trim().toLowerCase();
    const stock = product.displayStock;
    const matchesSearch = !query ||
      product.displayName.toLowerCase().includes(query) ||
      product.displayCategory.toLowerCase().includes(query) ||
      product.displayColors.toLowerCase().includes(query) ||
      product.$id.toLowerCase().includes(query);

    const matchesFilter =
      filter === 'all' ||
      (filter === 'low' && stock > 0 && stock <= LOW_STOCK_LIMIT) ||
      (filter === 'out' && stock <= 0);

    return matchesSearch && matchesFilter;
  });

  const updateDraftStock = (productId: string, value: number) => {
    setDraftStock((prev) => ({
      ...prev,
      [productId]: Math.max(0, Number.isFinite(value) ? Math.floor(value) : 0),
    }));
  };

  const saveStock = async (product: any, quiet = false) => {
    const nextStock = Math.max(0, Number(draftStock[product.$id] ?? 0));

    try {
      setSavingIds((prev) => ({ ...prev, [product.$id]: true }));
      const response = await fetch('/api/admin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'update',
          collection: 'products',
          id: product.$id,
          data: { stock: nextStock },
        }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to update stock');
      }

      setProducts((prev) => prev.map((item) => (
        item.$id === product.$id ? { ...item, stock: nextStock, displayStock: nextStock } : item
      )));
      if (!quiet) toast.success(`${product.displayName} stock updated.`);
      return true;
    } catch (err: any) {
      toast.error(err.message || 'Failed to update stock.');
      return false;
    } finally {
      setSavingIds((prev) => ({ ...prev, [product.$id]: false }));
    }
  };

  const hasChanged = (product: any) => Number(draftStock[product.$id] ?? product.displayStock) !== Number(product.displayStock);
  const changedProducts = products.filter(hasChanged);
  const busy = savingAll || Object.values(savingIds).some(Boolean);
  const saveAll = async () => {
    setSavingAll(true);
    let saved = 0;
    try {
      for (const product of changedProducts) if (await saveStock(product, true)) saved++;
      if (saved) toast.success(`${saved} stock updates saved.`);
    } finally { setSavingAll(false); }
  };

  return (
    <div className="space-y-6 pb-32 text-black">
      <header className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
        <div className="space-y-2">
          <h1 className="text-3xl font-bold tracking-tight text-black lg:text-4xl">Stock</h1>
          <p className="max-w-xl text-sm text-black">
            Manage quantities for every product and colour.
          </p>
        </div>
        <button
          type="button"
          onClick={fetchProducts}
          disabled={loading || busy || changedProducts.length > 0}
          title={changedProducts.length ? 'Save or discard your changes before refreshing' : 'Refresh inventory'}
          className="inline-flex items-center justify-center gap-2 rounded-xl border border-zinc-200 bg-white px-4 py-2.5 text-xs font-semibold text-black hover:bg-zinc-50 disabled:opacity-40"
        >
          <RefreshCcw size={16} />
          Refresh
        </button>
      </header>

      <section className="grid grid-cols-3 gap-2 sm:gap-4">
        <div className="rounded-3xl border border-zinc-100 bg-white p-6 shadow-sm">
          <p className="text-xs font-semibold text-black">Products</p>
          <p className="mt-3 text-2xl font-semibold text-black">{loading || error ? '—' : products.length}</p>
        </div>
        <div className="rounded-3xl border border-zinc-100 bg-white p-6 shadow-sm">
          <p className="text-xs font-semibold text-black">Units in stock</p>
          <p className="mt-3 text-2xl font-semibold text-black">{loading || error ? '—' : stockStats.totalUnits.toLocaleString()}</p>
        </div>
        <div className="rounded-3xl border border-zinc-100 bg-white p-6 shadow-sm">
          <p className="text-xs font-semibold text-black">Low / Out</p>
          <p className="mt-3 text-2xl font-semibold text-black">{loading || error ? '—' : `${stockStats.lowStock} / ${stockStats.outOfStock}`}</p>
        </div>
      </section>

      <section className="flex flex-col gap-4 lg:flex-row lg:items-center">
        <div className="relative flex-1">
          <Search className="absolute left-5 top-1/2 -translate-y-1/2 text-black" size={18} />
          <input
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            aria-label="Search inventory"
            placeholder="Search name, colour or category…"
            className="w-full rounded-[2rem] border border-zinc-100 bg-white py-4 pl-14 pr-5 text-sm font-semibold text-black outline-none transition-all focus:border-black/10 focus:shadow-xl focus:shadow-zinc-100"
          />
        </div>
        <div className="flex rounded-2xl border border-zinc-100 bg-white p-1">
          {[
            { id: 'all', label: 'All' },
            { id: 'low', label: 'Low' },
            { id: 'out', label: 'Out' },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setFilter(item.id as any)}
              className={`rounded-xl px-5 py-3 text-[10px] font-black uppercase tracking-widest transition-all ${
                filter === item.id ? 'bg-black text-white' : 'text-black hover:bg-zinc-50'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </section>

      {loading ? (
        <AdminPageLoader label="Loading stock" className="min-h-96" />
      ) : error ? (
        <div role="alert" className="rounded-2xl border border-zinc-200 bg-white p-8 text-center text-sm text-black">{error}<button type="button" onClick={fetchProducts} className="mx-auto mt-4 block rounded-lg bg-black px-4 py-2 text-white">Try again</button></div>
      ) : (
        <section className="overflow-hidden rounded-[2rem] border border-zinc-100 bg-white shadow-sm">
          <div className="hidden grid-cols-12 gap-4 border-b border-zinc-100 bg-zinc-50 px-6 py-3 text-xs font-semibold text-black lg:grid">
            <div className="col-span-4">Product / colour</div>
            <div className="col-span-2">Category</div>
            <div className="col-span-1">Price</div>
            <div className="col-span-3">Stock quantity</div>
            <div className="col-span-2 text-right">Update</div>
          </div>

          <div className="divide-y divide-zinc-50">
            {filteredProducts.map((product) => {
              const currentDraft = Number(draftStock[product.$id] ?? product.displayStock);
              const isLow = currentDraft > 0 && currentDraft <= LOW_STOCK_LIMIT;
              const isOut = currentDraft <= 0;

              return (
                <div
                  key={product.$id}
                  className={`grid grid-cols-1 gap-3 px-5 py-4 lg:grid-cols-12 lg:items-center lg:px-6 ${hasChanged(product) ? 'bg-amber-50/40' : ''}`}
                >
                  <div className="flex min-w-0 items-center gap-3 lg:col-span-4">
                    <div className="relative h-16 w-16 flex-shrink-0 overflow-hidden rounded-2xl bg-zinc-100">
                      <Image
                        src={getImageUrl(product.displayImage)}
                        alt={product.displayName}
                        fill
                        className="object-contain"
                      />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="truncate text-sm font-black text-black">{product.displayName}</p>
                        {isOut && <AlertTriangle size={14} className="flex-shrink-0 text-red-500" />}
                        {isLow && <AlertTriangle size={14} className="flex-shrink-0 text-amber-500" />}
                      </div>
                      <p className="mt-1 text-xs text-black">{product.displayColors || 'No colour set'}</p>
                      <p className="mt-1 text-[10px] text-black">{product.displayStock <= 0 ? 'Out of stock' : product.displayStock <= LOW_STOCK_LIMIT ? 'Low stock' : 'In stock'}{hasChanged(product) ? ' · Unsaved' : ''}</p>
                    </div>
                  </div>

                  <div className="text-xs text-black lg:col-span-2">
                    {product.displayCategory}
                  </div>

                  <div className="text-xs font-semibold text-black lg:col-span-1">
                    {formatCurrency(product.displayPrice, 'NGN')}
                  </div>

                  <div className="flex items-center gap-1 lg:col-span-3">
                    <button
                      type="button"
                      aria-label={`Decrease stock for ${product.displayName} ${product.displayColors}`}
                      disabled={busy || currentDraft <= 0}
                      onClick={() => updateDraftStock(product.$id, currentDraft - 1)}
                      className="flex h-10 w-10 items-center justify-center rounded-xl border border-zinc-100 text-zinc-500 hover:text-black"
                    >
                      <Minus size={14} />
                    </button>
                    <input
                      type="number"
                      min="0"
                      step="1"
                      inputMode="numeric"
                      aria-label={`Stock for ${product.displayName} ${product.displayColors}`}
                      disabled={busy}
                      value={currentDraft}
                      onChange={(e) => updateDraftStock(product.$id, Number(e.target.value))}
                      onKeyDown={(e) => { if (e.key === 'Enter' && hasChanged(product) && !busy) void saveStock(product); }}
                      className={`h-10 w-24 rounded-xl border px-3 text-center text-sm font-black outline-none ${
                        isOut
                          ? 'border-red-200 bg-red-50 text-red-700'
                          : isLow
                            ? 'border-amber-200 bg-amber-50 text-amber-700'
                            : 'border-zinc-100 bg-white text-black'
                      }`}
                    />
                    <button
                      type="button"
                      aria-label={`Increase stock for ${product.displayName} ${product.displayColors}`}
                      disabled={busy}
                      onClick={() => updateDraftStock(product.$id, currentDraft + 1)}
                      className="flex h-10 w-10 items-center justify-center rounded-xl border border-zinc-100 text-zinc-500 hover:text-black"
                    >
                      <Plus size={14} />
                    </button>
                  </div>

                  <div className="flex items-center gap-2 lg:col-span-2 lg:justify-end">
                    <Link
                      href={`/admin/products/${product.$id}`}
                      aria-label={`Edit ${product.displayName} ${product.displayColors}`}
                      className="flex h-9 w-9 items-center justify-center rounded-lg bg-zinc-50 text-black hover:bg-zinc-100"
                    >
                      <Edit2 size={15} />
                    </Link>
                    <button
                      type="button"
                      aria-label={`Save stock for ${product.displayName} ${product.displayColors}`}
                      title={hasChanged(product) ? 'Save stock' : 'Stock saved'}
                      disabled={!hasChanged(product) || busy}
                      onClick={() => saveStock(product)}
                      className={`flex h-10 w-10 items-center justify-center rounded-xl transition-all ${
                        hasChanged(product)
                          ? 'bg-black text-white hover:bg-zinc-800'
                          : 'bg-zinc-50 text-zinc-300'
                      } disabled:cursor-not-allowed disabled:opacity-60`}
                    >
                      {savingIds[product.$id] ? (
                        <RefreshCcw size={15} className="animate-spin" />
                      ) : hasChanged(product) ? (
                        <Save size={15} />
                      ) : (
                        <Check size={15} />
                      )}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
          {!filteredProducts.length && <div className="p-12 text-center text-black"><Boxes size={28} className="mx-auto mb-3" /><p className="text-sm font-semibold">{products.length ? 'No matching products' : 'No products yet'}</p><p className="mt-2 text-xs">{products.length ? 'Try a different search or stock filter.' : 'Add a product to start managing stock.'}</p></div>}
        </section>
      )}
      {changedProducts.length > 0 && <div role="status" className="sticky bottom-5 z-30 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-zinc-200 bg-white p-4 shadow-lg"><div><p className="text-sm font-semibold text-black">{changedProducts.length} unsaved change{changedProducts.length === 1 ? '' : 's'}</p><p className="mt-1 text-xs text-black">Save to update store inventory.</p></div><div className="flex gap-2"><button type="button" disabled={busy} onClick={() => setDraftStock(Object.fromEntries(products.map(product => [product.$id, product.displayStock])))} className="rounded-xl border border-zinc-200 px-4 py-2.5 text-xs font-semibold text-black disabled:opacity-40">Discard</button><button type="button" disabled={busy} onClick={saveAll} className="inline-flex items-center gap-2 rounded-xl bg-black px-4 py-2.5 text-xs font-semibold text-white disabled:opacity-40">{savingAll ? <RefreshCcw size={14} className="animate-spin" /> : <Save size={14} />}{savingAll ? 'Saving…' : 'Save all'}</button></div></div>}
    </div>
  );
}
