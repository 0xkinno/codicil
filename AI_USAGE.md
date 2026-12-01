# AI usage

Codicil was built with an AI coding agent working under the direction of 0xkinno, who set the product, the rules, the scope and every decision, and who owns the repository and its history.

## What the agent did

- Wrote and ran the Solidity contract, the Foundry tests, the TypeScript libraries, the Next.js app and the proof scripts.
- Ran every probe, the recorded lifecycle and the break campaign against QoreChain testnet and kept the raw output in `docs/proof/`.
- Deployed the app and set its environment variables through the Vercel connector.

## What the agent did not do

- It did not choose the product, the category, the visual direction or the stated limits.
- It did not hold any key outside testnet. All keys are testnet only and are discarded after the event.

## No model in the decision path

The product contains no AI model. Release decisions come from ML-DSA-87 signatures checked by `pqcVerify`, from block time, and from a 2-of-3 threshold. No AI API key is used at runtime.

## Verification

Every number on the site is generated from files in `docs/proof/` by `scripts/proof-summary.ts`. Claims in the README link to the file, test or transaction that shows them.
