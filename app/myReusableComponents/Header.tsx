"use client";

import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { useCartStore } from "@/app/Store/CartStore";
import { ShoppingCart, PackageSearch } from "lucide-react";
import { usePathname } from "next/navigation";
import Link from "next/link";

const Header = () => {
  const pathname = usePathname();
  const { cart } = useCartStore();
  const [scrolled, setScrolled] = useState(false);

  const isStorefrontPage =
    pathname === "/store" ||
    pathname === "/revolt";
  const isGalleryPage = pathname === "/gallery";
  const isHomePage = pathname === "/";
  const isCartPage = pathname === "/cart";
  const isCheckoutPage = pathname === "/checkout" || pathname?.startsWith("/checkout/");
  const isProductDetailsPage = pathname?.startsWith("/product-details");
  const isAdminPage = pathname?.startsWith("/admin");

  const isLightPage =
    ["/contact", "/track-order", "/delivery-policy", "/refund-policy", "/terms", "/privacy"].includes(pathname ?? "") ||
    pathname === "/store" ||
    pathname === "/new-arrivals" ||
    pathname === "/wishlist" ||
    pathname?.startsWith("/category") ||
    isProductDetailsPage;

  useEffect(() => {
    let ticking = false;
    const handleScroll = () => {
      if (!ticking) {
        window.requestAnimationFrame(() => {
          setScrolled(window.scrollY > 50);
          ticking = false;
        });
        ticking = true;
      }
    };
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const headerTextColor =
    (scrolled && !isStorefrontPage && !isLightPage) || !isLightPage
      ? "text-white drop-shadow-[0_2px_4px_rgba(0,0,0,0.5)]"
      : "text-black";
if (isHomePage || isStorefrontPage || isGalleryPage || isProductDetailsPage || isAdminPage || isCartPage || isCheckoutPage) return null;

  return (
    <header
      className={`fixed top-0 left-0 right-0 z-50 flex justify-between items-center px-4 md:px-12 transition-all duration-700 ease-[cubic-bezier(0.23,1,0.32,1)] ${
        scrolled && !isStorefrontPage && !isLightPage
          ? "py-3 md:py-4 bg-transparent border-b border-transparent shadow-none"
          : isStorefrontPage || isLightPage
            ? "py-2 bg-transparent border-b border-transparent"
            : "py-6 md:py-10 bg-transparent border-b border-transparent"
      }`}
    >
      {/* Search Bar / Logo */}
      <div className="flex items-center gap-4">
        {!isStorefrontPage && (
          <motion.div
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.6 }}
            className="flex items-center gap-3"
          >
            <Link href="/" className="flex items-center gap-2 group relative">
              <div className="flex items-center justify-center group-hover:translate-x-1 group-hover:translate-y-1 transition-all duration-300">
                <img
                  src="/blingd-logo.png?v=black-on-white"
                  alt="BLING’D"
                  style={{
                    width: scrolled ? "40px" : "64px",
                    height: "auto",
                    filter: "grayscale(1) invert(1) contrast(3)",
                  }}
                />
              </div>
              <div className="flex flex-col">
                <span className="sr-only">BLING’D</span>
              </div>
            </Link>
          </motion.div>
        )}
      </div>

      {/* Desktop Nav */}
      <nav className="hidden md:flex gap-12 items-center text-[10px] font-black uppercase tracking-[0.2em] relative">
        {/* Order Tracking */}
        <Link
          href="/track-order"
          className={`relative transition-all p-3 backdrop-blur-md border border-black group ${
            (scrolled && !isStorefrontPage) || !isLightPage
              ? "text-white bg-black/40 shadow-[4px_4px_0px_0px_rgba(255,255,255,0.1)]"
              : "text-black bg-white/40 shadow-[4px_4px_0px_0px_rgba(0,0,0,0.1)]"
          }`}
          title="Track Order"
        >
          <PackageSearch className="w-5 h-5 group-hover:scale-110 transition-transform" />
          <span className="sr-only">Orders</span>
        </Link>

        {/* Cart */}
        <Link
          href={isCartPage ? "/store" : "/cart"}
          className={`relative transition-all p-3 backdrop-blur-md border border-black ${
            (scrolled && !isStorefrontPage) || !isLightPage
              ? "text-white bg-black/40 shadow-[4px_4px_0px_0px_rgba(255,255,255,0.1)]"
              : "text-black bg-white/40 shadow-[4px_4px_0px_0px_rgba(0,0,0,0.1)]"
          }`}
        >
          <ShoppingCart className="w-5 h-5" />
          {cart.length > 0 && (
            <span
              className="absolute -top-3 -right-3 bg-black text-white text-[10px]
                         font-black w-6 h-6 flex items-center justify-center shadow-lg border-2 border-black"
            >
              {cart.length}
            </span>
          )}
        </Link>
      </nav>

      {/* Mobile Actions */}
      <div className="flex md:hidden items-center gap-4">
        <Link
          href="/track-order"
          className={`relative p-2 transition-colors ${headerTextColor}`}
          title="Track Order"
        >
          <PackageSearch className="w-6 h-6" />
          <span className="sr-only">Orders</span>
        </Link>

        <Link
          href={isCartPage ? "/store" : "/cart"}
          className={`relative p-2 transition-colors ${headerTextColor}`}
        >
          <ShoppingCart className="w-6 h-6" />
          {cart.length > 0 && (
            <span className="absolute -top-1 -right-1 bg-black text-white text-[8px] font-black w-4 h-4 flex items-center justify-center rounded-full">
              {cart.length}
            </span>
          )}
        </Link>
      </div>
    </header>
  );
};

export default Header;
