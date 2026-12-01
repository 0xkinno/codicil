"use client";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import QRCode from "qrcode";
import type { Hex } from "viem";
import { getEstate } from "@/lib/chain/reader";
import { qor1 } from "@/lib/chain/texts";

export default function Card() {
  const { id } = useParams<{ id: string }>();
  const [qr, setQr] = useState("");
  const [heir, setHeir] = useState("");
  const [quiet, setQuiet] = useState(0);
  useEffect(() => {
    QRCode.toDataURL(`${window.location.origin}/heir/${id}`, { margin: 1, width: 240 }).then(setQr);
    getEstate(id as Hex).then((e) => { setHeir(qor1(e.heir)); setQuiet(Number(e.quietSeconds)); }).catch(() => {});
  }, [id]);
  return (
    <div className="mx-auto max-w-xl px-4 py-12">
      <div className="stitch rounded-[28px] bg-paper p-8" style={{ breakInside: "avoid" }}>
        <p className="label">If I go quiet</p>
        <h1 className="mt-3 text-4xl">A letter is waiting for you.</h1>
        <p className="mt-4 text-ink-2">I sealed a letter and a bequest for you on a public ledger. It stays closed while I am here. If I go quiet for {quiet ? `${Math.round(quiet / 86400) || "a short time"} ${quiet >= 86400 ? "days" : "(demo)"}` : "the time I chose"}, two of the three people I trust will release it, and only you can open it.</p>
        <ol className="mt-4 list-decimal space-y-1 pl-5 text-sm">
          <li>Scan the code or open the link below on your phone or computer.</li>
          <li>Create your identity or open the one you made earlier. Your key never leaves your device.</li>
          <li>When it says Released, press Open the letter, then Claim.</li>
        </ol>
        <div className="mt-6 flex items-center gap-6">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {qr && <img src={qr} alt="QR code to the heir page" width={160} height={160} />}
          <div className="text-xs"><p className="font-mono break-all">{typeof window !== "undefined" ? `${window.location.origin}/heir/${id}` : ""}</p><p className="mt-2 font-mono break-all text-ink-2">Heir account: {heir}</p></div>
        </div>
        <p className="mt-6 text-xs text-ink-2">No secret is printed here. The code only opens a status page.</p>
      </div>
      <p className="mt-6 text-center"><button className="btn btn-ghost print:hidden" onClick={() => window.print()}>Print this card</button></p>
    </div>
  );
}
