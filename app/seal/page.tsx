import { IdentityCard } from "@/components/Identity";
import { SealForm } from "@/components/SealForm";
export const metadata = { title: "Seal a letter · Codicil" };
export default function Seal() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-12">
      <p className="label">Owner</p>
      <h1 className="mt-2 text-5xl">Seal a letter</h1>
      <p className="mt-3 text-ink-2">Everything is encrypted here, in your browser, before it is sent.</p>
      <div className="mt-8 space-y-6">
        <IdentityCard slot="owner" title="Your identity" blurb="Created in this browser. The key never leaves it." />
        <SealForm />
      </div>
    </div>
  );
}
