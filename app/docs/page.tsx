export const metadata = { title: "Docs · Codicil" };
const Q = ({ q, children }: { q: string; children: React.ReactNode }) => (<details className="card"><summary className="cursor-pointer font-display text-xl">{q}</summary><div className="mt-3 space-y-2 text-ink-2">{children}</div></details>);

export default function Docs() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-12">
      <p className="label">Docs</p><h1 className="mt-2 text-5xl">How Codicil works</h1>
      <section className="mt-8 space-y-3 text-ink-2">
        <p>An <b className="text-ink">owner</b> writes one letter, names one <b className="text-ink">heir</b> and three <b className="text-ink">guardians</b>, and picks a quiet time. The letter is sealed in the owner&apos;s browser. Only ciphertext goes on chain.</p>
        <pre className="overflow-x-auto rounded-[14px] bg-paper-2 p-4 font-mono text-xs leading-5 text-ink">{`CK       = HKDF-SHA3-256( K_heir || K_release , info = "codicil/v1|" + estateId + "|" + epoch )
letterCT = AES-256-GCM( CK, letter, aad = estateId|epoch )

K_heir     sealed to the heir          (QoreSeal: ML-KEM-1024 + X25519)
K_release  split 2-of-3 (Shamir), each share sealed to one guardian
owner copy of both secrets sealed to the owner

at release: a guardian opens their share in their browser and
re-seals it to the heir, then signs it with ML-DSA-87.
The heir opens K_heir and any two released shares, rebuilds
K_release, derives CK, reads the letter.`}</pre>
      </section>
      <h2 className="mt-10 text-3xl">Who can open what</h2>
      <div className="mt-4 overflow-x-auto"><table className="w-full text-left text-sm"><thead><tr className="label"><th className="py-2">Party</th><th>Holds</th><th>Can open the letter?</th></tr></thead><tbody className="[&_td]:border-t [&_td]:border-ink/10 [&_td]:py-2">
        <tr><td>Heir</td><td>K_heir</td><td>No, needs K_release</td></tr>
        <tr><td>Any one guardian</td><td>one sealed share</td><td>No</td></tr>
        <tr><td>All three guardians together</td><td>K_release</td><td>No, needs K_heir</td></tr>
        <tr><td>Relayer, server, public</td><td>ciphertext only</td><td>No</td></tr>
        <tr><td>Quantum attacker who breaks X25519</td><td>ciphertext</td><td>No, the ML-KEM-1024 half holds</td></tr>
        <tr><td>Owner</td><td>everything (owner copy)</td><td>Yes, it is theirs</td></tr>
      </tbody></table></div>
      <h2 className="mt-10 text-3xl">The contract</h2>
      <ul className="mt-3 list-disc space-y-2 pl-5 text-ink-2">
        <li>No owner, no admin, no proxy, no upgrade, no <code>ecrecover</code>. Every state change is an ML-DSA-87 signature checked by <code>pqcVerify</code> against a key read with <code>pqcKeyStatus</code>.</li>
        <li>The contract rebuilds the signed text itself (<code>&quot;qorechain-msg-v1|&quot; + chainId + &quot;|&quot; + text</code>), including the estate, contract address, epoch, nonce and expiry.</li>
        <li>Heir and guardian keys are pinned at seal time. An account with no proven ML-DSA-87 key cannot be named.</li>
        <li>Time is <code>block.timestamp</code>. Quiet time plus grace, extended by at most one grace period per guardian Hold.</li>
        <li>A malformed answer from either precompile reverts. Nothing reads silence as success.</li>
      </ul>
      <h2 className="mt-10 text-3xl">Questions</h2>
      <div className="mt-4 space-y-3">
        <Q q="What stops someone from keeping the owner from checking in?">
          <p>This is the known objection to inactivity switches. Codicil answers it four ways: the quiet time is long (30, 90 or 180 days in real use), a check-in is one signature from any device that holds the owner&apos;s key, each guardian can press Hold once to give more time, and a check-in at any point before release cancels it. A forged &quot;I&apos;m here&quot; or a forced silence both need the owner&apos;s ML-DSA-87 key to matter.</p>
        </Q>
        <Q q="What if my heir loses their phone?">
          <p>If the heir&apos;s signing key is rotated after sealing, two of the three guardians can co-sign a re-pin of that same heir account. The bequest address cannot change. Reading the letter needs the heir&apos;s sealing key, so the owner should keep their own copy and amend the estate if a sealing key is lost.</p>
        </Q>
        <Q q="Why a demo pace?">
          <p>A 90-day silence cannot be shown live. Demo estates use a few minutes and are labelled on chain and in the app. The recorded run shows the full lifecycle.</p>
        </Q>
        <Q q="What can the relayer do?">
          <p>It can refuse to relay. It cannot forge, read or redirect anything: it forwards signed calls, simulates them first, and pays gas.</p>
        </Q>
        <Q q="Is this a legal will?">
          <p>No. It is a sealed message and a bequest held by a contract on a test network. Do not put real funds or real secrets here.</p>
        </Q>
      </div>
    </div>
  );
}
