"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Mark } from "./Mark";
import { loadIdentity, clearIdentity, shortAddr, type StoredIdentity } from "@/lib/browser/identity";

const links = [["Seal", "/seal"], ["Estate", "/estate"], ["Guardian", "/guardian"], ["Heir", "/heir"], ["Lab", "/lab"], ["Proof", "/proof"]] as const;

export function Nav() {
  const [id, setId] = useState<StoredIdentity | null>(null);
  const [open, setOpen] = useState(false);
  useEffect(() => { setId(loadIdentity("owner")); const h = () => setId(loadIdentity("owner")); window.addEventListener("codicil:identity", h); return () => window.removeEventListener("codicil:identity", h); }, []);
  return (
    <header className="sticky top-3 z-50 px-4">
      <nav aria-label="Main" className="mx-auto flex max-w-5xl items-center justify-between gap-3 rounded-[10px] bg-paper/80 px-4 py-2 backdrop-blur hair" style={{ boxShadow: "0 1px 0 0 transparent" }}>
        <Link href="/" className="flex items-center gap-2 text-ink" aria-label="Codicil home">
          <Mark size={26} /><span className="font-display text-xl" style={{ letterSpacing: "-0.01em" }}>Codicil</span>
        </Link>
        <div className="hidden items-center gap-5 md:flex">
          {links.map(([t, h]) => <Link key={h} href={h} className="text-sm text-ink-2 hover:text-ink">{t}</Link>)}
        </div>
        <div className="flex items-center gap-2">
          <Link href="/family" className="btn btn-ghost hidden sm:inline-flex" style={{ minHeight: 36 }}>
            {id ? (<><span className="dot" style={{ background: "#1f8a5b" }} /><span className="font-mono text-xs">{shortAddr(id.cosmos)}</span></>) : "Connect"}
          </Link>
          {id && (
            <button className="btn btn-ghost" style={{ minHeight: 36, minWidth: 44, padding: 0 }} aria-label="Disconnect this browser identity" onClick={() => { clearIdentity("owner"); }}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M12 3v9" /><path d="M6.4 6.6a8 8 0 1 0 11.2 0" /></svg>
            </button>
          )}
          <button className="btn btn-ghost md:hidden" style={{ minHeight: 44, minWidth: 44, padding: 0 }} aria-label="Open menu" aria-expanded={open} onClick={() => setOpen(!open)}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M4 7h16M4 12h16M4 17h16" /></svg>
          </button>
        </div>
      </nav>
      <div className="mx-auto h-px max-w-5xl glow opacity-60" />
      {open && (
        <div className="mx-auto mt-2 max-w-5xl rounded-[10px] bg-paper p-3 hair md:hidden">
          {[...links, ["Family demo", "/family"], ["Docs", "/docs"]].map(([t, h]) => (
            <Link key={h} href={h} onClick={() => setOpen(false)} className="block py-3 text-base text-ink">{t}</Link>
          ))}
        </div>
      )}
    </header>
  );
}
