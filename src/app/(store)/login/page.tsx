import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthCard } from "@/components/auth-card";
import { LoginForm } from "@/components/auth-forms";
import { homeForRole, safeNextPath } from "@/lib/auth/guards";
import { getSession } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Sign in", robots: { index: false, follow: false } };

interface PageProps {
  searchParams: Promise<{ next?: string }>;
}

export default async function LoginPage({ searchParams }: PageProps) {
  const { next } = await searchParams;
  const session = await getSession();
  if (session) redirect(safeNextPath(next, homeForRole(session.role)));
  return (
    <AuthCard eyebrow="Welcome back" title="Sign in" intro="Sign in to see your orders and check out faster.">
      <LoginForm next={next ? safeNextPath(next) : undefined} />
      <p className="mt-6 border-t border-line pt-4 text-center text-[13.5px] text-subtle">
        Selling on Curio or part of the store team? Use this same form.
      </p>
    </AuthCard>
  );
}
