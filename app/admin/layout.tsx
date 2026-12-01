'use client';

import React, { useEffect, useState } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import Link from 'next/link';
import { Package, ShoppingCart, LayoutDashboard, LogOut, Menu, X, TrendingUp, Settings, Home, Boxes, MapPinned, BadgeDollarSign, Layers3, CreditCard, Send, Users, HardDrive, Lock } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { toast } from 'sonner';
import { LogoSVG } from '@/components/ui/LogoSVG';

const ADMIN_FEATURE_PATHS = [
  { name: 'Analytics', href: '/admin/analytics', feature: 'analytics' }, { name: 'Revenue', href: '/admin/revenue', feature: 'revenue' },
  { name: 'Billing', href: '/admin/billing', feature: 'billing' }, { name: 'Products', href: '/admin/products', feature: 'products' },
  { name: 'Drops', href: '/admin/drops', feature: 'drops' }, { name: 'Stock', href: '/admin/stock', feature: 'stock' },
  { name: 'Categories', href: '/admin/categories', feature: 'categories' }, { name: 'Orders', href: '/admin/orders', feature: 'orders' },
  { name: 'Broadcasts', href: '/admin/broadcasts', feature: 'broadcasts' }, { name: 'Waitlist', href: '/admin/waitlist', feature: 'waitlist' },
  { name: 'Storage', href: '/admin/storage', feature: 'storage' }, { name: 'Delivery', href: '/admin/delivery', feature: 'delivery' },
  { name: 'Settings', href: '/admin/settings', feature: 'settings' },
];

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [isAuthorized, setIsAuthorized] = useState(false);
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isClient, setIsClient] = useState(false);
  const [configurationMessage, setConfigurationMessage] = useState("");
  const [allowedFeatures, setAllowedFeatures] = useState<string[] | null>(null);

  useEffect(() => {
    setIsClient(true);
    const verifySession = async () => {
      try {
        const session = await fetch('/api/admin/session', { cache: 'no-store' });
        const result = await session.json();
        if (result.authenticated) {
          setIsAuthorized(true);
          localStorage.setItem('admin_auth', '1');
          return;
        }

        localStorage.removeItem('admin_auth');
        const authError = new URLSearchParams(window.location.search).get('authError');
        if (authError === 'configuration') {
          const check = await fetch('/api/admin/google/status', { cache: 'no-store' });
          if (check.ok) {
            const config = await check.json();
            const missing = Array.isArray(config.missing) ? config.missing.filter((name: unknown) => name === 'NEXT_PUBLIC_APPWRITE_PROJECT' || name === 'ADMIN_SESSION_SECRET' || name === 'APPWRITE_API_KEY') : [];
            setConfigurationMessage(config.configured
              ? 'The required settings are now present. Click Continue with Google to try again.'
              : `This deployment is missing: ${missing.join(', ')}. Add these to Vercel Production and redeploy.`);
          } else {
            setConfigurationMessage('Deploy the latest main branch, then retry Google sign-in.');
          }
        }
        const messages: Record<string, string> = {
          denied: 'This Google account is not authorized as an administrator.',
          configuration: 'Google admin access needs configuration.',
          state: 'Sign-in expired or its browser cookie is missing. Start again from blingd.ng/admin in the same browser.',
          oauth_callback: 'Appwrite did not return a complete Google sign-in response. Check the Google provider configuration.',
          session_exchange: 'Appwrite could not create the admin session. Check APPWRITE_API_KEY, its sessions.write scope, and the project ID.',
          session_secret: 'Appwrite returned no session secret. Check that the server API key belongs to this project and has sessions.write access.',
          account_check: 'The Google session was created but Appwrite could not verify the account. Check the Vercel function logs.',
          google: 'Google sign-in was cancelled or rejected. Check the Appwrite Google provider and registered website domain.',
        };
        if (authError) {
          const message = messages[authError] || 'Google sign-in could not be completed. Please try again.';
          if (authError !== 'configuration') setConfigurationMessage(message);
          toast.error(message);
        }
      } catch {
        setIsAuthorized(false);
      } finally {
        setIsCheckingAuth(false);
      }
    };

    verifySession();
  }, []);

  useEffect(() => {
    if (!isAuthorized) return;
    let active = true;
    fetch('/api/admin/feature-access', { cache: 'no-store' })
      .then(async (response) => response.ok ? response.json() : null)
      .then((result: { allowedAdminFeatures?: unknown } | null) => {
        if (!active || !Array.isArray(result?.allowedAdminFeatures)) return;
        setAllowedFeatures(result.allowedAdminFeatures.filter((feature): feature is string => typeof feature === 'string'));
      })
      .catch(() => undefined);
    return () => { active = false; };
  }, [isAuthorized]);

  useEffect(() => {
    if (!allowedFeatures || !pathname) return;
    const blocked = ADMIN_FEATURE_PATHS.find((item) => pathname.startsWith(item.href) && !allowedFeatures.includes(item.feature));
    if (blocked) {
      toast.error(`${blocked.name} is not included in this maintenance plan.`);
      router.replace(`/admin?featureLocked=${encodeURIComponent(blocked.name)}`);
    }
  }, [allowedFeatures, pathname, router]);

  if (!isClient || isCheckingAuth) return null;

  if (!isAuthorized) {
    return (
      <div className="relative isolate flex min-h-[100dvh] items-center justify-center overflow-hidden bg-black px-5 py-16 text-white">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(255,255,255,0.08),transparent_65%)]" />
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="relative w-full max-w-lg border border-white/15 bg-black/70 px-6 py-10 shadow-[0_0_70px_rgba(255,255,255,0.04)] sm:px-12 sm:py-14"
        >
          <div className="text-center">
            <p className="text-[9px] uppercase tracking-[0.3em] text-white/45" style={{ fontFamily: '"Michroma", sans-serif' }}>Owner access</p>
            <Link href="/" className="mt-5 block text-3xl tracking-tight sm:text-4xl" style={{ fontFamily: '"Michroma", sans-serif' }}>BLING’D</Link>
            <img src="/images/visor-loader.png" alt="" className="shop-product-cutout mx-auto my-4 h-32 w-56 object-contain" />
            <h1 className="text-lg" style={{ fontFamily: '"Michroma", sans-serif' }}>Welcome back.</h1>
            <p className="mx-auto mt-3 max-w-xs text-sm leading-6 text-white/50">Sign in with your approved Google account to manage the store.</p>
          </div>

          <div className="mt-8 space-y-4">
            {configurationMessage && <p role="status" className="border border-white/20 bg-white/5 p-4 text-sm leading-6 text-white/80">{configurationMessage}</p>}
            <a
              href="/api/admin/google"
              className="flex h-14 w-full items-center justify-center gap-3 border border-white bg-white text-sm text-black transition hover:bg-zinc-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
            >
              <svg viewBox="0 0 24 24" aria-hidden="true" className="h-5 w-5"><path fill="currentColor" d="M21.6 12.2c0-.7-.1-1.4-.2-2.1H12v4h5.4a4.6 4.6 0 0 1-2 3c-.9.6-2 1-3.4 1a6.1 6.1 0 1 1 4-10.7l3-2.9A10 10 0 1 0 12 22c2.7 0 5-.9 6.7-2.5 1.8-1.7 2.9-4.2 2.9-7.3Z" /></svg>
              Continue with Google
            </a>
            <p className="text-center text-[11px] leading-5 text-white/40">Private access for BLING’D and approved TIMZI owners.</p>
          </div>
          
          <div className="mt-9 border-t border-white/10 pt-6 text-center">
            <Link href="/" className="text-[10px] uppercase tracking-widest text-white/50 hover:text-white transition-colors">
              Return to storefront
            </Link>
            <p className="mt-6 text-[8px] uppercase tracking-widest text-white/30" style={{ fontFamily: '"Michroma", sans-serif' }}>Powered by TIMZI</p>
          </div>
        </motion.div>
      </div>
    );
  }

  const navItems = [
    { name: 'Dashboard', href: '/admin', icon: LayoutDashboard },
    { name: 'Analytics', href: '/admin/analytics', icon: TrendingUp, feature: 'analytics' },
    { name: 'Revenue', href: '/admin/revenue', icon: BadgeDollarSign, feature: 'revenue' },
    { name: 'Billing', href: '/admin/billing', icon: CreditCard, feature: 'billing' },
    { name: 'Products', href: '/admin/products', icon: Package, feature: 'products' },
    { name: 'Drops', href: '/admin/drops', icon: Layers3, feature: 'drops' },
    { name: 'Stock', href: '/admin/stock', icon: Boxes, feature: 'stock' },
    { name: 'Categories', href: '/admin/categories', icon: LayoutDashboard, feature: 'categories' },
    { name: 'Orders', href: '/admin/orders', icon: ShoppingCart, feature: 'orders' },
    { name: 'Broadcasts', href: '/admin/broadcasts', icon: Send, feature: 'broadcasts' },
    { name: 'Waitlist', href: '/admin/waitlist', icon: Users, feature: 'waitlist' },
    { name: 'Storage', href: '/admin/storage', icon: HardDrive, feature: 'storage' },
    { name: 'Delivery', href: '/admin/delivery', icon: MapPinned, feature: 'delivery' },
    { name: 'Settings', href: '/admin/settings', icon: Settings, feature: 'settings' },
    { name: 'View Site', href: '/', icon: Home },
  ];

  return (
    <div className="blingd-admin min-h-screen bg-[#fcfcfc] text-black flex flex-col lg:flex-row font-sans">
      {/* Sidebar - Desktop */}
      <aside className="hidden lg:flex w-72 bg-white border-r border-zinc-100 flex-col fixed inset-y-0 shadow-sm">
        <div className="p-10">
          <Link href="/" className="flex items-center gap-4">
            <div className="w-10 h-10 bg-black rounded-xl flex items-center justify-center p-1">
              <LogoSVG color="white" size={28} />
            </div>
            <div className="flex flex-col">
              <span className="text-sm font-bold tracking-tight">Admin Panel</span>
              <span className="text-[10px] text-zinc-400 uppercase tracking-widest font-medium">Control Center</span>
            </div>
          </Link>
        </div>

        <nav className="flex-1 overflow-y-auto px-6 space-y-1">
          {navItems.map((item) => {
            const isActive = pathname === item.href;
            const isLocked = Boolean(item.feature && allowedFeatures && !allowedFeatures.includes(item.feature));
            const classes = `flex items-center gap-4 px-5 py-4 rounded-2xl transition-all duration-200 group ${isLocked ? 'cursor-not-allowed text-zinc-300 opacity-60' : isActive ? 'bg-zinc-50 text-black font-bold' : 'text-zinc-400 hover:text-black hover:bg-zinc-50/50'}`;
            if (isLocked) return <div key={item.name} title={`${item.name} is not included in this plan`} className={classes} aria-disabled="true"><item.icon size={20} strokeWidth={2} /><span className="text-xs font-semibold uppercase tracking-wider">{item.name}</span><Lock className="ml-auto" size={14} /></div>;
            return (
              <Link
                key={item.name}
                href={item.href}
                className={classes}
              >
                <item.icon size={20} strokeWidth={isActive ? 2.5 : 2} />
                <span className="text-xs font-semibold uppercase tracking-wider">{item.name}</span>
              </Link>
            );
          })}
        </nav>

        <div className="p-8">
          <button 
            onClick={async () => {
              await fetch('/api/admin/session', { method: 'DELETE' }).catch(() => null);
              localStorage.removeItem('admin_auth');
              setIsAuthorized(false);
              router.push('/');
            }}
            className="flex items-center gap-4 px-5 py-4 w-full text-zinc-400 hover:text-red-500 hover:bg-red-50 transition-all rounded-2xl text-[10px] uppercase tracking-widest font-bold"
          >
            <LogOut size={18} />
            Logout
          </button>
        </div>
      </aside>

      {/* Header - Mobile */}
      <header className="lg:hidden bg-white border-b border-zinc-100 p-6 sticky top-0 z-[100] flex justify-between items-center">
        <Link href="/" className="flex items-center gap-3">
          <div className="w-8 h-8 bg-black rounded-lg flex items-center justify-center p-0.5">
            <LogoSVG color="white" size={22} />
          </div>
          <span className="text-sm font-bold tracking-tight">Admin Panel</span>
        </Link>
        <button 
          onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
          className="p-2 text-zinc-500"
        >
          {isMobileMenuOpen ? <X size={24} /> : <Menu size={24} />}
        </button>
      </header>

      {/* Mobile Menu Overlay */}
      <AnimatePresence>
        {isMobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="fixed inset-0 z-[110] flex flex-col overflow-y-auto overscroll-contain bg-white px-6 pb-6 pt-24 lg:hidden"
          >
            <div className="flex flex-1 flex-col gap-2">
              {navItems.map((item) => {
                const isLocked = Boolean(item.feature && allowedFeatures && !allowedFeatures.includes(item.feature));
                const classes = `flex items-center gap-5 rounded-xl px-4 py-4 text-xl font-bold uppercase tracking-tight ${isLocked ? 'text-zinc-300 opacity-60' : pathname === item.href ? 'text-black' : 'text-zinc-300'}`;
                if (isLocked) return <div key={item.name} className={classes} aria-disabled="true"><item.icon size={24} />{item.name}<Lock className="ml-auto" size={18} /></div>;
                return <Link key={item.name} href={item.href} onClick={() => setIsMobileMenuOpen(false)} className={classes}><item.icon size={24} />{item.name}</Link>;
              })}
            </div>
            <button 
              onClick={async () => {
                await fetch('/api/admin/session', { method: 'DELETE' }).catch(() => null);
                localStorage.removeItem('admin_auth');
                router.push('/');
              }}
              className="mt-6 flex items-center gap-4 border-t border-zinc-100 px-4 py-6 text-xs font-bold uppercase tracking-widest text-zinc-400"
            >
              <LogOut size={20} />
              Logout
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Content */}
      <main className="flex-1 lg:ml-72 min-h-screen p-8 lg:p-16">
        <div className="max-w-6xl mx-auto">
          {children}
        </div>
      </main>
    </div>
  );
}
