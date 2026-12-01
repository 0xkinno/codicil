"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { myEstates } from "@/lib/browser/actions";
export default function EstateIndex() {
  const [list, setList] = useState<{ id: string; at: string }[]>([]);
  useEffect(() => setList(myEstates()), []);
  return (
    <div className="mx-auto max-w-3xl px-4 py-12">
      <p className="label">Owner</p><h1 className="mt-2 text-5xl">Your estates</h1>
      <div className="mt-8 space-y-3">
        {list.length === 0 && <p className="text-ink-2">No estates sealed in this browser yet. <Link className="underline" href="/seal">Seal a letter</Link>.</p>}
        {list.map((x) => <Link key={x.id} href={`/estate/${x.id}`} className="card block font-mono text-xs break-all">{x.id}<span className="block text-ink-2">{x.at}</span></Link>)}
      </div>
    </div>
  );
}
