"use client";

import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Search, Package, MapPin, Truck, CheckCircle2, AlertCircle, ShoppingBag, ArrowRight, Loader2 } from "lucide-react";
import { parseOrderPayload } from "@/lib/orderPayload";
import SupportPage from "@/components/SupportPage";

interface OrderItem {
  name: string;
  price: number;
  quantity: number;
  size?: string;
  selectedSize?: string;
  image?: string;
  imageUrl?: string;
}

interface Order {
  $id: string;
  phone: string;
  address: string;
  total: number;
  items: OrderItem[] | string;
  status: string;
  $createdAt: string;
}

export default function TrackOrderContent() {
  const [orderId, setOrderId] = useState("");
  const [loading, setLoading] = useState(false);
  const [order, setOrder] = useState<Order | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (new URLSearchParams(window.location.hash.slice(1)).has('token')) {
      setOrderId(window.location.href);
      void handleSearch(undefined, window.location.href);
    }
  }, []);

  const handleSearch = async (e?: React.FormEvent, privateLink = orderId) => {
    if (e) e.preventDefault();
    if (!privateLink.trim()) return;

    setLoading(true);
    setError(null);
    setOrder(null);

    try {
      const link = new URL(privateLink.trim());
      const lookupId = link.searchParams.get('orderId');
      const token = new URLSearchParams(link.hash.slice(1)).get('token');
      if (!lookupId || !token) throw new Error('Use the private tracking link from your confirmation email.');
      const response = await fetch(`/api/orders?orderId=${encodeURIComponent(lookupId)}`, {
        headers: { 'x-order-token': token }, cache: 'no-store',
      });
      
      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || "Order not found. Please check your ID.");
      }
      
      const data = await response.json();
      setOrder(data);
    } catch (err: any) {
      console.error("Tracking error:", err);
      setError(err.message || "Failed to fetch order details. Please verify your Order ID.");
    } finally {
      setLoading(false);
    }
  };

  const parseItems = (items: OrderItem[] | string): OrderItem[] => {
    return parseOrderPayload(items).lineItems;
  };

  const getStatusStep = (status?: string) => {
    const s = (status || "paid").toLowerCase();
    if (s.includes("delivered")) return 5;
    if (s.includes("out_for_delivery")) return 4;
    if (s.includes("shipped")) return 3;
    if (s.includes("processing")) return 2;
    return 1;
  };

  const currentStep = order ? getStatusStep(order.status) : 0;

  return (
    <SupportPage active="/track-order" title="Track your order" description="From our hands to yours. Follow your order using the private link in your confirmation email.">
        {/* Search Input */}
        <motion.form 
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.3 }}
          onSubmit={handleSearch}
          className="support-panel mb-8"
        >
          <div className="relative group flex flex-col gap-3 sm:flex-row">
            <Search className="absolute left-4 top-7 -translate-y-1/2 text-zinc-400 group-focus-within:text-black transition-colors" size={20} />
            <input 
              id="tracking-link"
              aria-label="Private tracking link"
              type="text"
              placeholder="Paste your private tracking link"
              value={orderId}
              onChange={(e) => setOrderId(e.target.value)}
              className="min-w-0 w-full bg-white border border-zinc-300 h-14 pl-12 pr-4 rounded text-sm text-black placeholder:text-zinc-500 focus:border-black outline-none"
            />
            <button 
              type="submit"
              disabled={loading || !orderId.trim()}
              className="shrink-0 bg-black text-white h-14 px-6 rounded text-xs font-semibold hover:bg-zinc-800 disabled:bg-zinc-200 disabled:text-zinc-600 disabled:cursor-not-allowed transition-colors flex items-center justify-center gap-2"
            >
              {loading ? <Loader2 className="animate-spin w-4 h-4" /> : "Verify"}
              {!loading && <ArrowRight size={14} />}
            </button>
          </div>
          <p className="mt-4 text-xs text-zinc-600 leading-6">
            Use the private link in your confirmation email. Keep it safe—anyone with the link can view your order. For older orders or an expired link, contact support.
          </p>
          {error && (
            <motion.div 
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              role="alert"
              className="mt-4 flex items-start gap-2 rounded bg-red-50 p-3 text-sm text-red-700"
            >
              <AlertCircle size={14} />
              {error}
            </motion.div>
          )}
        </motion.form>

        <AnimatePresence mode="wait">
          {order ? (
            <motion.div
              key="order-results"
              initial={{ opacity: 0, y: 40 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -40 }}
              className="space-y-8"
            >
              {/* Order Status Timeline */}
              <div className="bg-white border border-zinc-100 rounded-lg p-5 sm:p-7 ">
                <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6 mb-12">
                  <div>
                    <p className="text-[10px] font-bold text-zinc-400 uppercase tracking-[0.3em] mb-2">Order reference</p>
                    <h2 className="text-xl font-black font-mono">#{order.$id}</h2>
                  </div>
                  <div className="bg-green-50 text-green-600 px-4 py-2 rounded-full text-[10px] font-black uppercase tracking-widest flex items-center gap-2">
                    <CheckCircle2 size={14} />
                    Payment Paid
                  </div>
                </div>

                {/* Progress Steps */}
                <div className="relative flex justify-between items-center mx-auto mb-6 overflow-x-auto pb-5 isolate">
                  <div className="absolute left-0 top-1/2 -translate-y-1/2 w-full h-1 bg-zinc-50 -z-10" />
                  <div 
                    className="absolute left-0 top-1/2 -translate-y-1/2 h-1 bg-black transition-all duration-1000 -z-10" 
                    style={{ width: `${((currentStep - 1) / 4) * 100}%` }}
                  />
                  
                  {[
                    { label: "Paid", icon: CheckCircle2, step: 1 },
                    { label: "Processing", icon: Package, step: 2 },
                    { label: "Shipped", icon: Truck, step: 3 },
                    { label: "Out for delivery", icon: Truck, step: 4 },
                    { label: "Delivered", icon: ShoppingBag, step: 5 },
                  ].map((s) => (
                    <div key={s.label} className="flex min-w-[76px] flex-col items-center gap-3 bg-white px-1">
                      <div className={`w-10 h-10 rounded-full flex items-center justify-center transition-all duration-500 border-2 ${
                        currentStep >= s.step ? "bg-black border-black text-white " : "bg-white border-zinc-100 text-zinc-500"
                      }`}>
                        <s.icon size={20} strokeWidth={2.5} />
                      </div>
                      <span className={`text-[10px] font-black uppercase tracking-widest ${
                        currentStep >= s.step ? "text-black" : "text-zinc-500"
                      }`}>
                        {s.label}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="grid md:grid-cols-3 gap-8">
                {/* Items */}
                <div className="md:col-span-2 bg-white border border-zinc-100 rounded-lg overflow-hidden ">
                  <div className="p-8 border-b border-zinc-50 flex items-center justify-between">
                    <h3 className="text-xs font-black uppercase tracking-[0.2em]">Items</h3>
                    <span className="text-[10px] font-bold text-zinc-400">{parseItems(order.items).length} Units</span>
                  </div>
                  <div className="divide-y divide-zinc-50">
                    {parseItems(order.items).map((item, i) => {
                      const imageSrc = item.imageUrl || item.image;
                      const size = item.size || item.selectedSize;

                      return (
                        <div key={i} className="p-6 flex items-center gap-6 hover:bg-zinc-50 transition-colors">
                          <div className="w-20 h-20 bg-zinc-100 rounded-2xl overflow-hidden flex-shrink-0 border border-zinc-100">
                            {imageSrc ? (
                              <img src={imageSrc} alt={item.name} className="w-full h-full object-cover" />
                            ) : (
                              <div className="w-full h-full flex items-center justify-center text-zinc-500">
                                <Package size={22} />
                              </div>
                            )}
                          </div>
                          <div className="flex-1 min-w-0">
                            <h4 className="text-sm font-black uppercase tracking-tight truncate">{item.name}</h4>
                            <div className="flex items-center gap-3 mt-1">
                              <span className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest">Qty: {item.quantity}</span>
                              {size && (
                                <>
                                  <span className="w-1 h-1 bg-zinc-200 rounded-full" />
                                  <span className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest">Size: {size}</span>
                                </>
                              )}
                            </div>
                          </div>
                          <div className="text-right">
                            <p className="text-sm font-semibold">₦{item.price.toLocaleString()}</p>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                  <div className="p-8 bg-zinc-50/50 flex items-center justify-between">
                    <span className="text-xs font-black uppercase tracking-[0.2em]">Total</span>
                    <span className="text-2xl font-semibold">₦{order.total.toLocaleString()}</span>
                  </div>
                </div>

                {/* Delivery Info */}
                <div className="bg-white border border-zinc-100 rounded-lg p-8  h-fit">
                  <h3 className="text-xs font-black uppercase tracking-[0.2em] mb-8">Delivery details</h3>
                  <div className="space-y-8">
                    <div className="flex gap-4">
                      <div className="w-10 h-10 bg-zinc-50 rounded-xl flex items-center justify-center flex-shrink-0">
                        <MapPin size={18} className="text-zinc-400" />
                      </div>
                      <div>
                        <p className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest mb-1">Destination</p>
                        <p className="text-xs font-bold leading-relaxed">{order.address}</p>
                      </div>
                    </div>
                    <div className="flex gap-4">
                      <div className="w-10 h-10 bg-zinc-50 rounded-xl flex items-center justify-center flex-shrink-0">
                        <Truck size={18} className="text-zinc-400" />
                      </div>
                      <div>
                        <p className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest mb-1">Contact</p>
                        <p className="text-xs font-bold leading-relaxed">{order.phone}</p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </motion.div>
          ) : !loading && (
            <motion.div
              key="empty-state"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="support-note text-center py-10"
            >
              <ShoppingBag className="w-8 h-8 mx-auto mb-4 text-zinc-500" strokeWidth={1} />
              <p className="text-sm text-zinc-600">Your order updates will appear here.</p>
            </motion.div>
          )}
        </AnimatePresence>
    </SupportPage>
  );
}
