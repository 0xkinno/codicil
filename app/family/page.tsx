"use client";
import { useEffect, useState } from "react";
import { IdentityCard, useIdentity } from "@/components/Identity";
import { SealForm } from "@/components/SealForm";

export default function Family() {
  const heir = useIdentity("heir");
  const [letter, setLetter] = useState("");
  useEffect(() => { setLetter("Marco, the seed is in the grey tin under the stairs. The second word is lantern. I stayed quiet longer than I meant to. Forgive me. Dana"); }, []);
  return (
    <div className="mx-auto max-w-3xl px-4 py-12">
      <p className="label">Judge door</p>
      <h1 className="mt-2 text-5xl">Try it as a family</h1>
      <p className="mt-3 text-ink-2">Two people live in this browser: an owner and an heir. Three demo guardians run on the server and are labelled as such. Every key you create stays here. It takes about a minute to enrol, then your letter seals at demo pace and opens a few minutes later.</p>
      <div className="mt-8 grid gap-6 md:grid-cols-2">
        <IdentityCard slot="owner" title="Dana, the owner" blurb="Writes the letter and checks in." />
        <IdentityCard slot="heir" title="Marco, the heir" blurb="Opens the letter once it is released." />
      </div>
      <div className="mt-8">
        {heir.l ? <SealForm presetHeir={heir.l.acc.cosmos} presetLetter={letter} /> : <p className="text-ink-2">Create both identities, then the seal form appears here.</p>}
      </div>
    </div>
  );
}
