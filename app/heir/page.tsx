"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useIdentity, IdentityCard } from "@/components/Identity";
import { listSealed } from "@/lib/chain/reader";
import { qor1 } from "@/lib/chain/texts";

export default function HeirIndex() {
  const h = useIdentity("heir");
  const [ids, setIds] = useState<string[] | null>(null);
  useEffect(() => { if (h.l) listSealed().then((r) => setIds(r.filter((x) => x.heir.toLowerCase() === h.l!.acc.evm.toLowerCase()).map((x) => x.id))); }, [h.l]);
  return (
    <div className="mx-auto max-w-3xl px-4 py-12">
      <p className="label">Heir</p><h1 className="mt-2 text-5xl">Your letters</h1>
      <div className="mt-8"><IdentityCard slot="heir" title="Your heir identity" blurb="Give your qor1 address to the person who is sealing a letter for you." /></div>
      <div className="mt-6 space-y-3">
        {h.l && ids?.length === 0 && <p className="text-ink-2">Nothing has been sealed for {qor1(h.l.acc.evm).slice(0, 12)}… yet.</p>}
        {ids?.map((id) => <Link key={id} href={`/heir/${id}`} className="card block font-mono text-xs break-all">{id}</Link>)}
        <p className="text-sm text-ink-2">Or <Link className="underline" href="/heir/recorded">watch the recorded live run</Link>.</p>
      </div>
    </div>
  );
}
