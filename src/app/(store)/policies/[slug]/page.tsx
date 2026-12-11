import { Info } from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DemoTag } from "@/components/ui/demo-tag";
import { DEMO_POLICY_FACTS_EXTRAS, getPolicy, POLICIES } from "@/lib/config/policies";
import { getMoneySettings } from "@/lib/data/settings";

interface PageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const policy = POLICIES.find((p) => p.slug === slug);
  if (!policy) return {};
  return { title: policy.title, description: policy.summary, alternates: { canonical: `/policies/${policy.slug}` } };
}

export default async function PolicyPage({ params }: PageProps) {
  const { slug } = await params;
  // Written from the settings in force now, so a changed delivery charge or duty rule shows here at once.
  const { values } = await getMoneySettings();
  const policy = getPolicy(slug, { money: values, ...DEMO_POLICY_FACTS_EXTRAS });
  if (!policy) notFound();
  return (
    <article className="shell max-w-3xl py-10 md:py-14">
      <p className="text-[14px] font-medium text-brand">Help centre</p>
      <h1 className="display mt-1 flex flex-wrap items-center gap-3 text-3xl md:text-4xl">
        {policy.title}
        {policy.draft ? <DemoTag label="Draft" title="Draft text for the demo. The reviewed policy replaces it before launch." className="text-[13px]" /> : null}
      </h1>
      <p className="mt-3 text-[17px] text-subtle">{policy.summary}</p>
      {policy.draft ? (
        <p className="mt-6 flex items-start gap-2.5 rounded-xl bg-amber-50 p-4 text-[14.5px] text-amber-900">
          <Info size={18} className="mt-0.5 shrink-0" aria-hidden="true" /> This page is a draft written for the demo. Figures on it follow the store&apos;s current settings. The reviewed policy will replace it before launch.
        </p>
      ) : null}
      <div className="prose-copy mt-2 text-[16px] leading-relaxed">
        {policy.body.map((section) => (
          <section key={section.heading}>
            <h2>{section.heading}</h2>
            <p>{section.text}</p>
          </section>
        ))}
      </div>
    </article>
  );
}
