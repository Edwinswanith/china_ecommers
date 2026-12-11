import { Check, ChevronRight, Flame, Globe2, type LucideIcon, MapPin, PackageCheck, Store, Truck } from "lucide-react";
import { Reveal } from "@/components/ui/reveal";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AddToCart } from "@/components/cart/add-to-cart";
import { FaqList } from "@/components/faq-list";
import { JsonLd } from "@/components/json-ld";
import { ProductCard } from "@/components/product-card";
import { ProductGallery } from "@/components/product-gallery";
import { ProductReviews } from "@/components/product-reviews";
import { RatingSummary } from "@/components/rating";
import { BundlePicker } from "@/components/shop/bundle-picker";
import { UpgradeCard } from "@/components/shop/upgrade-card";
import { DeliveryNote } from "@/components/shop/delivery-note";
import { getMoneySettings } from "@/lib/data/settings";
import { RecentlyViewed, TrackView } from "@/components/shop/recently-viewed";
import { absoluteUrl } from "@/lib/config/brand";
import { countryName } from "@/lib/config/markets";
import { getProductBySlug, listReviews, type ProductListing } from "@/lib/data/catalog";
import { getSalesSignals, NO_SALES_SIGNALS, listRecommendations, SOCIAL_PROOF_DAYS } from "@/lib/data/merchandising";
import { discountPercent, socialProofLine } from "@/lib/domain/recommendations";
import { formatMoney } from "@/lib/domain/money";
import { breadcrumbLd, faqLd, productLd } from "@/lib/seo/structured-data";
import { Tracked } from "@/components/shop/tracked";
import { getUpgradeOffer } from "@/lib/data/upgrades";
import { settleWithin } from "@/lib/resilience";

/** How long optional sections may take before the page renders without them. */
const OPTIONAL_MS = 1500;

/** At most this many extras in "Frequently bought together". */
const BUNDLE_EXTRAS = 2;
const RELATED_COUNT = 4;

const toBundleItem = (p: ProductListing) => ({ id: p.id, slug: p.slug, name: p.name, image: p.images[0] ?? null, priceMinor: p.priceMinor, currency: p.currency });

interface PageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const product = await getProductBySlug((await params).slug);
  if (!product) return { title: "Product not found", robots: { index: false } };
  const description = `${product.tagline} ${formatMoney(product.priceMinor, product.currency)}, ships to India from ${product.vendor.city}, ${countryName(product.vendor.countryCode)}.`;
  const path = `/products/${product.slug}`;
  return {
    title: `${product.name} — ${product.tagline}`,
    description,
    alternates: { canonical: path },
    openGraph: {
      type: "website",
      url: absoluteUrl(path),
      title: product.name,
      description,
      images: product.images.slice(0, 1).map((src) => ({ url: absoluteUrl(src), alt: product.name })),
    },
  };
}

export default async function ProductPage({ params }: PageProps) {
  const product = await getProductBySlug((await params).slug);
  if (!product) notFound();
  // Suggestions, proof and the upgrade are extras: each gets a time limit and a fallback, so the page always loads.
  const [reviews, suggestions, signals, upgrade, moneySettings] = await Promise.all([
    listReviews(product.id),
    settleWithin(listRecommendations([product.id], BUNDLE_EXTRAS + RELATED_COUNT), OPTIONAL_MS, [], "Product page suggestions"),
    settleWithin(getSalesSignals(), OPTIONAL_MS, NO_SALES_SIGNALS, "Product page sales signals"),
    settleWithin(getUpgradeOffer(product), OPTIONAL_MS, null, "Product page upgrade"),
    getMoneySettings(),
  ]);
  // Only products other buyers really put in the same order make the bundle; the rest are "You may also like".
  const bundle = product.stock > 0 ? suggestions.filter((s) => s.reason === "bought-together").slice(0, BUNDLE_EXTRAS) : [];
  const bundleIds = new Set(bundle.map((s) => s.product.id));
  const related = suggestions.filter((s) => !bundleIds.has(s.product.id)).slice(0, RELATED_COUNT).map((s) => s.product);
  const proof = socialProofLine(signals.recentUnits.get(product.id) ?? 0, SOCIAL_PROOF_DAYS);
  const saving = discountPercent(product.priceMinor, product.compareAtMinor);
  const origin = `${product.vendor.city}, ${countryName(product.vendor.countryCode)}`;
  const faqs = product.faqs.map((f) => ({ q: f.q, a: f.a }));
  const facts: ReadonlyArray<{ icon: LucideIcon; term: string; value: string; detail?: string }> = [
    { icon: Truck, term: "Ships from", value: origin },
    { icon: Globe2, term: "Country of origin", value: countryName(product.originCountry) },
    { icon: MapPin, term: "Delivers to", value: "Anywhere in India" },
    { icon: Store, term: "Sold by", value: product.vendor.name, detail: product.vendor.address ?? origin },
    { icon: PackageCheck, term: "Availability", value: product.stock > 0 ? "In stock, ready to ship" : "Currently out of stock" },
  ];

  return (
    <>
      <JsonLd
        data={[
          productLd(product, reviews),
          breadcrumbLd([
            { name: "Home", path: "/" },
            { name: product.category.name, path: `/collections/${product.category.slug}` },
            { name: product.name, path: `/products/${product.slug}` },
          ]),
          ...(faqs.length > 0 ? [faqLd(faqs)] : []),
        ]}
      />
      <div className="shell py-4 sm:py-6 md:py-8">
        <nav aria-label="Breadcrumb" className="mb-4 flex flex-wrap md:mb-6 items-center gap-1.5 text-[13.5px] text-subtle">
          <Link href="/" className="hover:text-fg">Home</Link>
          <ChevronRight size={14} aria-hidden="true" />
          <Link href={`/collections/${product.category.slug}`} className="hover:text-fg">{product.category.name}</Link>
          <ChevronRight size={14} aria-hidden="true" />
          <span className="text-fg" aria-current="page">{product.name}</span>
        </nav>

        <article className="grid gap-5 sm:gap-8 lg:grid-cols-2 lg:gap-14">
          <ProductGallery images={product.images} name={product.name} />

          <div>
            <p className="text-[14px] font-medium text-brand max-sm:hidden">{product.category.name}</p>
            <h1 className="display mt-1 text-[1.75rem] leading-tight sm:text-3xl md:text-[2.4rem]">{product.name}</h1>
            <p className="mt-2 text-[16px] leading-relaxed text-subtle sm:mt-3 sm:text-[17px]">{product.tagline}</p>
            <a href="#reviews" className="mt-4 inline-block rounded-md transition-opacity hover:opacity-75">
              <RatingSummary ratingSum={product.ratingSum} ratingCount={product.ratingCount} />
            </a>

            <div className="mt-4 flex flex-wrap items-baseline gap-x-3 gap-y-1 sm:mt-6">
              <span className="num text-[2rem] font-bold tracking-tight">{formatMoney(product.priceMinor, product.currency)}</span>
              {saving > 0 && product.compareAtMinor ? (
                <>
                  <span className="num text-[17px] text-subtle line-through">{formatMoney(product.compareAtMinor, product.currency)}</span>
                  <span className="num rounded-full bg-sale/10 px-2.5 py-1 text-[13px] font-bold text-sale">
                    Save {saving}%
                  </span>
                </>
              ) : null}
            </div>
            <DeliveryNote settings={moneySettings} currency={product.currency} />

            {proof ? (
              <p className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-accent-soft px-3 py-1 text-[13.5px] font-semibold text-accent-text">
                <Flame size={15} aria-hidden="true" /> {proof}
              </p>
            ) : null}

            <div className="mt-6">
              <AddToCart productId={product.id} stock={product.stock} name={product.name} image={product.images[0] ?? null} priceLabel={formatMoney(product.priceMinor, product.currency)} />
            </div>
            {upgrade ? <UpgradeCard offer={upgrade} /> : null}

            <ul className="mt-6 divide-y divide-line rounded-2xl border border-line">
              {facts.map(({ icon: Icon, term, value, detail }) => (
                <li key={term} className="flex items-center gap-3.5 px-4 py-3.5">
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-muted text-fg"><Icon size={19} aria-hidden="true" /></span>
                  <span>
                    <span className="block text-[13px] text-subtle">{term}</span>
                    <span className="block text-[14.5px] font-semibold">{value}</span>
                    {detail ? <span className="block text-[13px] text-subtle">{detail}</span> : null}
                  </span>
                </li>
              ))}
            </ul>

            <section className="mt-10" aria-labelledby="about-heading">
              <h2 id="about-heading" className="text-[19px] font-bold tracking-tight">About this product</h2>
              <p className="mt-3 text-[16px] leading-relaxed text-subtle">{product.description}</p>
              {product.highlights.length > 0 ? (
                <ul className="mt-5 space-y-2.5">
                  {product.highlights.map((highlight) => (
                    <li key={highlight} className="flex gap-3 text-[15.5px]">
                      <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-ok-soft text-ok"><Check size={13} strokeWidth={3} aria-hidden="true" /></span>
                      {highlight}
                    </li>
                  ))}
                </ul>
              ) : null}
            </section>

            {product.specs.length > 0 ? (
              <section className="mt-10" aria-labelledby="specs-heading">
                <h2 id="specs-heading" className="text-[19px] font-bold tracking-tight">Specifications</h2>
                <table className="mt-4 w-full overflow-hidden rounded-2xl border border-line text-[15px]">
                  <tbody className="divide-y divide-line">
                    {product.specs.map((spec, index) => (
                      <tr key={spec.label} className={index % 2 === 0 ? "bg-muted/60" : "bg-surface"}>
                        <th scope="row" className="w-2/5 px-4 py-3 text-left align-top font-medium text-subtle">{spec.label}</th>
                        <td className="num px-4 py-3 font-medium">{spec.value}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </section>
            ) : null}
          </div>
        </article>

        {bundle.length > 0 ? (
          <section className="mt-16" aria-labelledby="bundle-heading">
            <h2 id="bundle-heading" className="display mb-2 text-2xl md:text-[1.9rem]">Frequently bought together</h2>
            <p className="mb-6 text-[15px] text-subtle">Other buyers added these to the same order.</p>
            <Tracked placement="pdp-bundle">
              <BundlePicker items={[toBundleItem(product), ...bundle.map((s) => toBundleItem(s.product))]} />
            </Tracked>
          </section>
        ) : null}

        {faqs.length > 0 ? (
          <section className="mx-auto mt-16 max-w-3xl" aria-labelledby="product-faq-heading">
            <h2 id="product-faq-heading" className="display mb-6 text-center text-2xl md:text-[1.9rem]">Common questions</h2>
            <FaqList faqs={faqs} />
          </section>
        ) : null}

        <div className="mt-16">
          <ProductReviews product={product} reviews={reviews} />
        </div>

        {related.length > 0 ? (
          <section className="mt-16" aria-labelledby="related-heading">
            <h2 id="related-heading" className="display mb-6 text-2xl md:text-[1.9rem]">You may also like</h2>
            <Tracked placement="pdp-related" className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
              {related.map((item, index) => (
                <Reveal key={item.id} delay={index * 70} className="h-full"><ProductCard product={item} /></Reveal>
              ))}
            </Tracked>
          </section>
        ) : null}
        <div className="mt-16">
          <RecentlyViewed exclude={product.id} />
        </div>
        <TrackView productId={product.id} />
        {/* Leaves room for the buy bar that sits at the bottom of the screen on phones. */}
        <div className="h-16 lg:hidden" aria-hidden="true" />
      </div>
    </>
  );
}
