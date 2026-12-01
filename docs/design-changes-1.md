# Design pass 1

Capture: the family page after the first browser run (`docs/screens/family-before-seal.png`).

What it showed: the heir identity card stayed on "Asking the faucet" with a warning that the key was not registered, while the seal form below said the heir could not be named. The owner card showed an error about a missing KEM key.

What changed: key registration status is polled until it is visible on chain; the heir status in the seal form re-checks every four seconds until it turns green; card publishing retries while keys become visible; the faucet request waits and retries on the rate limit.
