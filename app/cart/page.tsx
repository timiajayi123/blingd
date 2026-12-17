"use client";

import React, { useEffect, useMemo, useState } from 'react';
import { useCartStore } from '@/app/Store/CartStore';
import Link from 'next/link';
import Image from 'next/image';
import { motion, AnimatePresence } from 'framer-motion';
import { Minus, Plus, Trash2, ArrowUpRight, ShoppingBag } from 'lucide-react';
import { formatCurrency } from '@/lib/utils';
import { getImageUrl } from '@/lib/getImageUrl';

const Cart = () => {
  const { cart, updateQuantity, removeFromCart, clearCart, totalPrice, currency, setCart } = useCartStore();
  const [cartIssues, setCartIssues] = useState<any[]>([]);
  const [currentProducts, setCurrentProducts] = useState<any[]>([]);
  const [isRefreshingCart, setIsRefreshingCart] = useState(false);
  const [cartNotice, setCartNotice] = useState('');
  const [cartCheckFailed, setCartCheckFailed] = useState(false);

  const cartSignature = cart.map((item) => `${item.$id}:${item.quantity}`).join('|');

  useEffect(() => {
    if (!cart.length) {
      setCartIssues([]);
      setCurrentProducts([]);
      return;
    }

    let active = true;
    const refreshCart = async () => {
      setIsRefreshingCart(true);
      try {
        const response = await fetch('/api/products/availability', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          cache: 'no-store',
          body: JSON.stringify({
            items: cart.map((item) => ({ $id: item.$id, quantity: item.quantity, price: item.price })),
          }),
        });
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || 'Cart refresh failed');
        if (!active) return;
        setCartCheckFailed(false);

        const products = Array.isArray(result.products) ? result.products : [];
        const productMap = new Map(products.map((product: any) => [product.productId, product]));
        const refreshedCart = cart.map((item) => {
          const product: any = productMap.get(item.$id);
          if (!product) return item;
          return {
            ...item,
            name: product.name,
            price: Number(product.price),
            image: getImageUrl(product.image),
            preOrder: Boolean(product.preOrder),
          };
        });
        const changed = refreshedCart.some((item, index) =>
          item.price !== cart[index].price || item.name !== cart[index].name || item.image !== cart[index].image
        );

        setCurrentProducts(products);
        setCartIssues(Array.isArray(result.issues) ? result.issues : []);
        if (changed) {
          setCart(refreshedCart);
          setCartNotice('Your bag was updated with the latest product details and prices.');
        } else if (result.issues?.length) {
          setCartNotice('Some items need attention before checkout.');
        } else {
          setCartNotice('');
        }
      } catch {
        if (active) {
          setCartCheckFailed(true);
          setCartNotice('We could not refresh availability. Checkout is paused until the connection returns.');
        }
      } finally {
        if (active) setIsRefreshingCart(false);
      }
    };

    refreshCart();
    const handleFocus = () => refreshCart();
    window.addEventListener('focus', handleFocus);
    return () => {
      active = false;
      window.removeEventListener('focus', handleFocus);
    };
    // Quantity and product changes should trigger a fresh server check; price updates should not loop.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cartSignature]);

  const issuesByProduct = useMemo(
    () => new Map(cartIssues.map((issue) => [issue.productId, issue])),
    [cartIssues],
  );
  const currentProductsById = useMemo(
    () => new Map(currentProducts.map((product) => [product.productId, product])),
    [currentProducts],
  );

  const handleUpdateQuantity = (cartItemId: string, newQuantity: number) => {
    if (newQuantity < 1) return;
    updateQuantity(cartItemId, newQuantity);
  };

  const handleRemoveFromCart = (cartItemId: string) => {
    removeFromCart(cartItemId);
  };

  const subtotal = totalPrice();
  const itemCount = cart.reduce((count, item) => count + item.quantity, 0);

  // Animation variants
  const containerVariants = {
    hidden: { opacity: 0 },
    visible: { 
      opacity: 1,
      transition: { staggerChildren: 0.05 }
    }
  };

  const itemVariants = {
    hidden: { opacity: 0, x: -20 },
    visible: { opacity: 1, x: 0 }
  };

  if (cart.length === 0) {
    return (
      <main className="min-h-screen bg-black px-6 pb-24 pt-32 text-white sm:pt-40">
        <div className="mx-auto max-w-6xl border-b border-white/15 pb-7">
          <p className="text-[10px] font-medium uppercase tracking-[0.28em] text-white/45">BLING&apos;D / Cart</p>
          <h1 className="mt-5 text-3xl uppercase tracking-[-0.07em] sm:text-5xl" style={{ fontFamily: 'Michroma, sans-serif' }}>Your bag</h1>
        </div>
        <motion.div 
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="mx-auto flex min-h-[50vh] max-w-md flex-col items-center justify-center py-20 text-center"
        >
          <div className="mb-7 flex size-20 items-center justify-center rounded-full border border-white/15"><ShoppingBag size={29} strokeWidth={1} /></div>
          <h2 className="text-xl font-semibold tracking-tight">Nothing in your bag yet.</h2>
          <p className="mt-3 max-w-xs text-sm leading-6 text-white/45">Find something you like and make it yours.</p>
          <Link 
            href="/store" 
            className="mt-9 inline-flex min-h-12 items-center justify-center gap-3 rounded-full bg-white px-7 text-[11px] font-semibold uppercase tracking-[0.13em] text-black transition-colors hover:bg-zinc-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
          >
            Explore the store <ArrowUpRight size={16} />
          </Link>
        </motion.div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-black pb-28 pt-32 text-white selection:bg-white selection:text-black sm:pt-40">
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <header className="mb-8 flex flex-wrap items-end justify-between gap-6 border-b border-white/15 pb-8 sm:mb-12">
          <div>
            <p className="mb-5 text-[10px] font-medium uppercase tracking-[0.28em] text-white/45">BLING&apos;D / Cart</p>
            <h1 className="text-3xl uppercase tracking-[-0.07em] sm:text-5xl" style={{ fontFamily: 'Michroma, sans-serif' }}>
              Your bag
            </h1>
            <p className="mt-4 text-xs text-white/45">
              {itemCount} {itemCount === 1 ? 'item' : 'items'} selected
            </p>
          </div>
          <div className="flex items-center gap-5">
            <Link href="/store" className="text-xs text-white/70 underline decoration-white/30 underline-offset-4 transition-colors hover:text-white">Keep shopping</Link>
            <button 
              onClick={clearCart}
              className="text-xs text-white/40 underline decoration-white/20 underline-offset-4 transition-colors hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-white"
            >
              Clear bag
            </button>
          </div>
        </header>

        {(cartNotice || isRefreshingCart) && (
          <div role="status" aria-live="polite" className={`mb-8 border px-5 py-4 text-xs leading-5 ${cartIssues.length || cartCheckFailed ? 'border-red-400/30 bg-red-950/20 text-red-100' : 'border-white/15 text-white/70'}`}>
            {isRefreshingCart ? 'Checking current prices and stock...' : cartNotice}
          </div>
        )}

        <div className="grid grid-cols-1 gap-12 lg:grid-cols-[minmax(0,1fr)_340px] lg:gap-16">
          <section aria-label="Items in your bag" className="min-w-0">
            <motion.div 
              variants={containerVariants}
              initial="hidden"
              animate="visible"
              className="divide-y divide-white/15 border-t border-white/15"
            >
              <AnimatePresence mode='popLayout'>
                {cart.map((item) => {
                  const issue: any = issuesByProduct.get(item.$id);
                  const currentProduct: any = currentProductsById.get(item.$id);
                  const issueText = issue?.reason === 'drop_disabled'
                    ? 'This drop is no longer live.'
                    : issue?.reason === 'out_of_stock'
                    ? 'This product is sold out.'
                    : issue?.reason === 'insufficient_stock'
                    ? `Only ${issue.availableStock} available. Reduce the quantity.`
                    : issue?.reason === 'not_found'
                    ? 'This product is no longer available.'
                    : '';
                  return (
                  <motion.div
                    key={item.cartItemId}
                    layout
                    variants={itemVariants}
                    exit={{ opacity: 0, transition: { duration: 0.2 } }}
                    className="py-6 sm:py-8"
                  >
                    <div className="flex gap-4 sm:gap-7">
                      <Link href={`/product-details/${item.$id}`} className="relative block aspect-[3/4] w-24 shrink-0 overflow-hidden bg-zinc-900 sm:w-36">
                        <Image
                          src={getImageUrl(item.image || '/placeholder.svg')}
                          alt={item.name}
                          fill
                          sizes="(max-width: 640px) 96px, 144px"
                          className="object-cover"
                        />
                      </Link>

                      <div className="flex-1 flex flex-col justify-between">
                        <div className="flex justify-between items-start gap-4">
                          <div className="space-y-1 flex-1 min-w-0">
                            <Link href={`/product-details/${item.$id}`} className="hover:underline hover:underline-offset-4">
                                <h3 className="text-sm font-semibold leading-5 sm:text-base">{item.name}</h3>
                            </Link>
                            <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-white/45">
                               {item.selectedSize && <span>Size {item.selectedSize}</span>}
                               {item.color && <span>{item.color}</span>}
                            </div>
                            {issueText && <p className="mt-3 text-xs leading-5 text-red-300">{issueText}</p>}
                          </div>
                          
                          <button 
                            onClick={() => handleRemoveFromCart(item.cartItemId)}
                            aria-label={`Remove ${item.name} from bag`}
                            className="-mr-2 -mt-2 shrink-0 p-2 text-white/35 transition-colors hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-white"
                          >
                            <Trash2 size={17} strokeWidth={1.5} />
                          </button>
                        </div>

                        <div className="mt-5 flex flex-wrap items-end justify-between gap-3">
                          <div className="flex h-9 items-center rounded-full border border-white/20">
                            <button 
                              onClick={() => handleUpdateQuantity(item.cartItemId, item.quantity - 1)}
                              aria-label={`Decrease quantity of ${item.name}`}
                              className="flex size-9 items-center justify-center text-white/65 transition-colors hover:text-white disabled:cursor-not-allowed disabled:opacity-30 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white"
                              disabled={item.quantity <= 1}
                            >
                              <Minus size={13} />
                            </button>
                            <span className="w-7 text-center text-xs tabular-nums" aria-label={`Quantity ${item.quantity}`}>{item.quantity}</span>
                            <button 
                              onClick={() => handleUpdateQuantity(item.cartItemId, item.quantity + 1)}
                              aria-label={`Increase quantity of ${item.name}`}
                              className="flex size-9 items-center justify-center text-white/65 transition-colors hover:text-white disabled:cursor-not-allowed disabled:opacity-30 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white"
                              disabled={!currentProduct?.preOrder && Number(currentProduct?.stock ?? Infinity) <= item.quantity}
                            >
                              <Plus size={13} />
                            </button>
                          </div>

                          <p className="text-sm font-semibold tabular-nums sm:text-base">
                            {formatCurrency(item.price * item.quantity, currency)}
                          </p>
                        </div>
                      </div>
                    </div>
                  </motion.div>
                  );
                })}
              </AnimatePresence>
            </motion.div>
          </section>

          <aside aria-label="Order summary">
            <div className="lg:sticky lg:top-28">
              <div className="border border-white/20 p-6 sm:p-8">
                <h2 className="text-xs font-semibold uppercase tracking-[0.2em]">
                  Summary
                </h2>
                
                <div className="mt-8 space-y-5 text-sm">
                  <div className="flex justify-between gap-3 text-white/55">
                    <span>{itemCount} {itemCount === 1 ? 'item' : 'items'}</span>
                    <span className="text-white tabular-nums">{formatCurrency(subtotal, currency)}</span>
                  </div>
                  <div className="flex justify-between gap-3 text-white/55">
                    <span>Delivery</span>
                    <span className="text-right text-white/70">Calculated at checkout</span>
                  </div>
                  
                  <div className="flex items-baseline justify-between gap-3 border-t border-white/15 pt-6">
                    <span className="font-semibold text-white">Items subtotal</span>
                    <span className="text-xl font-semibold tabular-nums">
                      {formatCurrency(subtotal, currency)}
                    </span>
                  </div>
                </div>

                {cartIssues.length || isRefreshingCart || cartCheckFailed ? (
                  <button disabled className="mt-8 block w-full cursor-not-allowed rounded-full bg-zinc-700 py-4 text-center text-xs font-semibold uppercase tracking-[0.15em] text-zinc-400">
                    {isRefreshingCart ? 'Checking bag...' : 'Review bag items'}
                  </button>
                ) : (
                  <Link
                    href="/checkout"
                    className="mt-8 flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-white px-4 text-center text-xs font-semibold uppercase tracking-[0.13em] text-black transition-colors hover:bg-zinc-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
                  >
                    Continue to checkout <ArrowUpRight size={16} />
                  </Link>
                )}
                
                <p className="mt-5 text-center text-xs leading-5 text-white/40">Final total shown at checkout.</p>
              </div>
            </div>
          </aside>
        </div>
      </div>
    </main>
  );
};

export default Cart;
