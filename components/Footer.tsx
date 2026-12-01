import Link from "next/link";
export function Footer() {
  return (
    <footer className="relative z-10 mx-auto mt-24 max-w-5xl px-4 pb-16">
      <div className="hair rounded-[20px] p-6 text-sm text-ink-2">
        <p className="label mb-2">Codicil</p>
        <p>Testnet only. QoreChain testnet <span className="font-mono">qorechain-diana</span> (EVM chain id 9800). Explorer links: switch the explorer to Testnet at the top.</p>
        <p className="mt-3 flex flex-wrap gap-x-5 gap-y-2">
          <Link href="/docs">Docs</Link><Link href="/proof">Proof</Link><Link href="/lab">Break lab</Link><Link href="/family">Try it as a family</Link>
          <a href="https://github.com/0xkinno/codicil" rel="noreferrer">Source</a>
        </p>
      </div>
    </footer>
  );
}
