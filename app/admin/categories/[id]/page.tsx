'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, Save, Loader2, Image as ImageIcon, X } from 'lucide-react';
import { toast } from 'sonner';
import Image from 'next/image';
import { getImageUrl } from '@/lib/getImageUrl';
import { uploadAdminMedia } from '@/lib/imagekitUpload';
import AdminPageLoader from '@/components/admin/AdminPageLoader';
import AdminDataDiagnostics from '@/components/admin/AdminDataDiagnostics';

export default function EditCategoryPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = React.use(params);
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const [subcategories, setSubcategories] = useState<Array<{ $id: string; name: string }>>([]);
  const [newSubcategory, setNewSubcategory] = useState('');
  const [formData, setFormData] = useState({
    name: '',
    description: '',
    sizeGuide: '',
    order: 0,
  });

  useEffect(() => {
    fetchCategory();
    fetchSubcategories();
  }, [id]);

  const fetchSubcategories = async () => {
    const response = await fetch('/api/admin', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'list', collection: 'subcategories' }) });
    if (response.ok) {
      const result = await response.json();
      setSubcategories((result.documents || []).filter((row: { categoryId: string }) => row.categoryId === id));
    } else toast.error('Could not load subcategories');
  };

  const addSubcategory = async () => {
    const name = newSubcategory.trim();
    if (!name) return;
    const response = await fetch('/api/admin', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'create', collection: 'subcategories', data: { name, categoryId: id } }) });
    if (!response.ok) { toast.error((await response.json()).error || 'Could not add subcategory'); return; }
    setNewSubcategory('');
    await fetchSubcategories();
    toast.success('Subcategory added');
  };

  const fetchCategory = async () => {
    try {
      setLoading(true);
      setError('');
      const response = await fetch('/api/admin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'get',
          collection: 'categories',
          id,
        }),
      });

      const doc = await response.json();
      if (!response.ok) throw new Error(doc.error || 'Failed to fetch category');

      setFormData({
        name: doc.name || '',
        description: doc.description || '',
        sizeGuide: doc.sizeGuide || '',
        order: doc.order || 0,
      });
    } catch (err: any) {
      console.error(err);
      setError(err.message || 'Failed to load category');
      toast.error(err.message || 'Failed to load category');
    } finally {
      setLoading(false);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploading(true);
    try {
      const data = await uploadAdminMedia({
        file,
        folder: `/storefront/categories/${id}`,
        tags: ['storefront', 'category', 'size-guide', id],
      });
      setFormData(prev => ({ ...prev, sizeGuide: data.url }));
      toast.success('Size guide uploaded to ImageKit!');
    } catch (error: any) {
      console.error('Upload error:', error);
      toast.error(`Upload failed: ${error.message}`);
    } finally {
      setUploading(false);
    }
  };

  const handleSave = async () => {
    if (!formData.name.trim()) {
      toast.error('Category name is required');
      return;
    }

    try {
      setSaving(true);
      setError('');
      const response = await fetch('/api/admin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'update',
          collection: 'categories',
          id,
          data: formData,
        }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to update category');
      }

      toast.success('Category updated successfully!');
      router.push('/admin/categories');
    } catch (err: any) {
      console.error(err);
      toast.error(`Error: ${err.message}`);
      setError(err.message || 'Failed to update category');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <AdminPageLoader label="Loading category" />;
  }

  return (
    <div className="space-y-10">
      <header className="flex items-center gap-4">
        <Link href="/admin/categories" className="p-3 bg-white border border-zinc-100 text-zinc-400 hover:text-black hover:border-zinc-200 transition-all rounded-2xl shadow-sm">
          <ArrowLeft size={18} />
        </Link>
        <div className="space-y-1">
          <h1 className="text-2xl lg:text-3xl font-bold tracking-tight text-black">Edit Category</h1>
          <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-zinc-400">Update category details and size guide</p>
        </div>
      </header>

      {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">{error}</p>}
      <AdminDataDiagnostics />
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-10">
        <div className="lg:col-span-1 space-y-8">
          <div className="space-y-4">
            <h3 className="text-[10px] font-bold uppercase tracking-[0.2em] text-zinc-400">Size Guide</h3>
            <div className="aspect-[4/3] relative bg-zinc-50 rounded-[2rem] overflow-hidden border border-zinc-100">
              {formData.sizeGuide ? (
                <div className="relative w-full h-full">
                  <Image src={getImageUrl(formData.sizeGuide)} alt="Size Guide" fill className="object-contain" />
                  <button onClick={() => setFormData(prev => ({ ...prev, sizeGuide: '' }))} className="absolute top-4 right-4 p-2 bg-black/50 text-white rounded-xl">
                    <X size={16} />
                  </button>
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center gap-6 text-zinc-200 h-full">
                  <ImageIcon size={64} strokeWidth={1} />
                  <span className="text-[10px] uppercase tracking-widest font-bold">No Size Guide</span>
                </div>
              )}
            </div>
            <label className="flex items-center justify-center gap-2 p-4 bg-zinc-100 text-black rounded-2xl hover:bg-zinc-200 transition-all cursor-pointer">
              <input type="file" accept="image/*" className="hidden" onChange={handleFileUpload} disabled={uploading} />
              {uploading ? <Loader2 className="animate-spin" size={20} /> : <ImageIcon size={20} />}
              {uploading ? 'Uploading...' : 'Upload Size Guide'}
            </label>
          </div>
        </div>

        <div className="lg:col-span-1 space-y-8">
          <div className="space-y-4">
            <h3 className="text-[10px] font-bold uppercase tracking-[0.2em] text-zinc-400">Basic Information</h3>
            <div className="space-y-4">
              <div className="space-y-3">
                <label className="text-[10px] font-bold uppercase tracking-widest text-zinc-500 ml-1">Category Name</label>
                <input
                  type="text"
                  value={formData.name}
                  onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
                  className="w-full bg-white border border-zinc-100 px-6 py-5 rounded-2xl text-sm font-bold outline-none focus:border-black/10 focus:shadow-xl focus:shadow-zinc-100 transition-all text-black"
                  placeholder="Category name..."
                />
              </div>

              <div className="space-y-3">
                <label className="text-[10px] font-bold uppercase tracking-widest text-zinc-500 ml-1">Description</label>
                <textarea
                  rows={4}
                  value={formData.description}
                  onChange={(e) => setFormData(prev => ({ ...prev, description: e.target.value }))}
                  className="w-full bg-white border border-zinc-100 px-6 py-5 rounded-2xl text-sm font-medium outline-none focus:border-black/10 focus:shadow-xl focus:shadow-zinc-100 transition-all text-black resize-none"
                  placeholder="Optional description..."
                />
              </div>

              <div className="space-y-3">
                <label className="text-[10px] font-bold uppercase tracking-widest text-zinc-500 ml-1">Order</label>
                <input
                  type="number"
                  value={formData.order}
                  onChange={(e) => setFormData(prev => ({ ...prev, order: parseInt(e.target.value) || 0 }))}
                  className="w-full bg-white border border-zinc-100 px-6 py-5 rounded-2xl text-sm font-bold outline-none focus:border-black/10 focus:shadow-xl focus:shadow-zinc-100 transition-all text-black"
                />
              </div>
            </div>
          </div>

          <button
            onClick={handleSave}
            disabled={saving}
            className="w-full bg-black text-white px-10 py-5 rounded-2xl font-bold uppercase tracking-widest text-xs flex items-center justify-center gap-3 hover:bg-zinc-800 transition-all disabled:opacity-50 shadow-xl shadow-black/10"
          >
            {saving ? <Loader2 className="animate-spin" size={16} /> : <Save size={16} />}
            {saving ? 'Saving...' : 'Update Category'}
          </button>
          <section className="space-y-4 rounded-2xl border border-zinc-100 bg-white p-6">
            <h2 className="text-lg font-bold">Subcategories</h2>
            <p className="text-sm text-zinc-500">Products are assigned to these subcategories.</p>
            {subcategories.map((subcategory) => <div key={subcategory.$id} className="flex items-center gap-3">
              <input aria-label="Subcategory name" defaultValue={subcategory.name} className="min-w-0 flex-1 rounded-xl border border-zinc-200 p-3 text-sm" onBlur={async (event) => {
                const name = event.target.value.trim();
                if (!name || name === subcategory.name) return;
                const response = await fetch('/api/admin', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'update', collection: 'subcategories', id: subcategory.$id, data: { name } }) });
                if (response.ok) { toast.success('Subcategory renamed'); fetchSubcategories(); } else toast.error('Could not rename subcategory');
              }} />
              <button type="button" className="text-sm text-red-600" onClick={async () => {
                if (!confirm('Delete this subcategory? Products assigned to it must be moved first.')) return;
                const response = await fetch('/api/admin', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'delete', collection: 'subcategories', id: subcategory.$id }) });
                if (response.ok) { toast.success('Subcategory deleted'); fetchSubcategories(); } else toast.error((await response.json()).error || 'Could not delete subcategory');
              }}>Delete</button>
            </div>)}
            <div className="flex gap-2"><input aria-label="New subcategory" value={newSubcategory} onChange={(event) => setNewSubcategory(event.target.value)} placeholder="New subcategory" className="min-w-0 flex-1 rounded-xl border border-zinc-200 p-3 text-sm" /><button type="button" onClick={addSubcategory} className="rounded-xl bg-black px-4 text-sm text-white">Add</button></div>
          </section>
        </div>
      </div>
    </div>
  );
}
