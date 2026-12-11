import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { CartDrawer } from "@/components/cart/cart-drawer";
import { ConsentBanner } from "@/components/shop/consent";
import { PointerGlow, StoreBackdrop } from "@/components/shop/store-backdrop";

// Storefront pages read live catalogue data and the session cookie on every request.
export const dynamic = "force-dynamic";

export default function StoreLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="store-theme flex min-h-screen flex-col">
      <StoreBackdrop />
      <a href="#main" className="btn btn-dark sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50">Skip to content</a>
      <SiteHeader />
      <main id="main" className="flex-1">{children}</main>
      <SiteFooter />
      <CartDrawer />
      <ConsentBanner />
      <PointerGlow />
    </div>
  );
}
