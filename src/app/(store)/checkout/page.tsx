import type { Metadata } from "next";
import Link from "next/link";
import { CheckoutForm } from "@/components/cart/checkout-form";
import { CheckoutSteps } from "@/components/checkout-steps";
import { getSession } from "@/lib/auth/session";
import { PAYMENTS_ARE_LIVE } from "@/lib/payments/provider";

export const metadata: Metadata = { title: "Checkout", robots: { index: false, follow: false } };

/** Anyone can check out: signed-in customers, or guests with just an email. */
export default async function CheckoutPage() {
  const session = await getSession();
  return (
    <div className="shell py-8 md:py-10">
      <CheckoutSteps current={2} />
      <h1 className="display mt-6 text-3xl md:text-4xl">Checkout</h1>
      {session ? (
        <p className="mb-6 mt-1.5 text-[14.5px] text-subtle">Signed in as {session.email}</p>
      ) : (
        <p className="mb-6 mt-1.5 text-[14.5px] text-subtle">
          No account needed.{" "}
          <Link href="/login?next=%2Fcheckout" className="font-semibold text-brand underline-offset-2 hover:underline">Sign in</Link> to use your saved details.
        </p>
      )}
      {!session || session.role === "customer" ? (
        <CheckoutForm defaultName={session?.name ?? ""} guest={!session} paymentsLive={PAYMENTS_ARE_LIVE} />
      ) : (
        <div className="panel p-8">
          <p className="text-xl font-semibold tracking-tight">This is a {session.role} account</p>
          <p className="mt-2 text-subtle">Orders can only be placed from a customer account or as a guest. Sign out to continue.</p>
          <Link href="/" className="btn btn-ghost mt-6">Back to the store</Link>
        </div>
      )}
    </div>
  );
}
