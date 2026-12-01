import Link from "next/link";
import { WaxSeal } from "@/components/Mark";
import { GlowCard } from "@/components/GlowCard";
import { LiveLine } from "@/components/LiveLine";

const steps = [
  ["01", "Write", "One letter, up to 4 KB, and an optional bequest in QOR or fUSD. It is sealed in your own browser before anything leaves it."],
  ["02", "Name your people", "An heir, and three guardians. Each must already hold a proven post-quantum key, which the contract pins at seal time."],
  ["03", "Go quiet", "Tap I'm here now and then. Each tap is an ML-DSA-87 signature checked on chain. Stop, and a clock starts."],
  ["04", "It opens for one person", "After your quiet time and a grace period, two of three guardians release their pieces to the heir. Only the heir can open it."],
] as const;

export default function Home() {
  return (
    <div>
      <section className="relative mx-auto max-w-6xl px-4 pt-10 pb-10 md:pt-16">
        <div className="grid items-center gap-8 md:grid-cols-12">
          <div className="order-2 md:order-1 md:col-span-6 relative z-10">
            <p className="label">Build before Q-Day · Encrypted Apps</p>
            <h1 className="mt-4 text-[clamp(44px,7vw,92px)] leading-[0.98]">Seal it now. It opens when you go quiet.</h1>
            <p className="mt-6 max-w-xl text-lg text-ink-2">
              Codicil seals a letter and a bequest for the people you love, on a public ledger, under ML-KEM-1024. It opens only after you go quiet, only for the heir you named, and never for a quantum computer.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/seal" className="btn btn-primary">Seal a letter</Link>
              <Link href="/heir/recorded" className="btn btn-ghost">See one open</Link>
              <Link href="/family" className="btn btn-ghost">Try it as a family</Link>
            </div>
            <LiveLine />
          </div>
          <div className="order-1 md:order-2 md:col-span-6 relative">
            <div className="relative overflow-hidden rounded-[28px] hair" style={{ aspectRatio: "16 / 11" }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/art/hero.webp" alt="A letter sealed with red wax on a writing desk, with an ink bottle, a pen and a seal stamp" className="h-full w-full object-cover" fetchPriority="high" />
              <div className="absolute inset-0" style={{ background: "linear-gradient(90deg, rgb(243 241 236 / .55), transparent 40%)" }} />
              <div className="absolute bottom-4 right-4 hidden sm:block" style={{ filter: "drop-shadow(0 18px 24px rgb(23 22 28 / .35))" }}><WaxSeal size={92} /></div>
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4">
        <div className="grid gap-4 md:grid-cols-3">
          {[
            ["1", "The check-in", "One signature in your wallet, once in a while. No fee to you."],
            ["2", "The seal", "Letter and bequest, sealed to your heir and your guardians. The public record sees ciphertext."],
            ["3", "The release", "Silence plus grace, then two guardians. Never one person alone."],
          ].map(([n, t, d]) => (
            <GlowCard key={n}><p className="label">{n} · mechanism</p><h3 className="mt-2 text-2xl">{t}</h3><p className="mt-2 text-ink-2">{d}</p></GlowCard>
          ))}
        </div>
      </section>

      <section className="mx-auto mt-24 max-w-6xl px-4">
        <div className="stitch rounded-[28px] p-6 md:p-10">
          <p className="label">The problem</p>
          <h2 className="mt-3 text-4xl md:text-5xl">Dana is a flight nurse in Tucson. Her husband does not know where the seed is.</h2>
          <p className="mt-4 max-w-3xl text-ink-2">If she dies, the money is gone. If she writes the seed into her will, strangers can read it. If she encrypts it with today's keys and leaves it somewhere public for twenty years, a quantum computer opens it first. An estate letter is the longest-lived secret most people ever write, so harvest now, decrypt later is the real threat.</p>
        </div>
      </section>

      <section className="mx-auto mt-16 max-w-6xl px-4 grid gap-4 md:grid-cols-2">
        {steps.map(([n, t, d]) => (
          <div key={n} className="stitch rounded-[28px] p-6 md:p-8">
            <p className="label">{n} · {t.toUpperCase()}</p>
            <h3 className="mt-2 text-3xl">{t}</h3>
            <p className="mt-3 text-ink-2">{d}</p>
          </div>
        ))}
      </section>

      <section className="mx-auto mt-16 max-w-6xl px-4">
        <div className="card">
          <p className="label">What a quantum computer sees</p>
          <pre aria-label="Ciphertext" className="mt-3 overflow-hidden font-mono text-[11px] leading-5 text-ink-2" style={{ maxHeight: 120 }}>
{`qoreseal:AQEAAAA4kQ7vXz0m1fJc2kP9aHhRZ0mQv3mFvYx8bJk2Nn0Wc4tEoD6sLq1uR8yTgH5eXaVb7ZpK3iCwM9dN0fSjB2lOqA4rUxYh
6VtG8cPzE1mD5kWnS7oQbJ3aLfR0yXeUiH9vTgC2pZs4NlM8dKwB6jOqA1rYxVh5tGcE3mPzD7kSnW0oQbL9aJfR2yUeXiH4vTgC8pZs1NlM
5dKwB3jOqA7rYxVh0tGcE9mPzD2kSnW6oQbL4aJfR8yUeXiH1vTgC5pZs3NlM7dKwB0jOqA9rYxVh2tGcE6mPzD4kSnW8oQbL1aJfR5yUeXi`}
          </pre>
          <p className="mt-3 text-sm text-ink-2">That is all the public record holds: ciphertext. The classical half of the seal could fall to a quantum computer. The ML-KEM-1024 half does not.</p>
        </div>
      </section>
    </div>
  );
}
