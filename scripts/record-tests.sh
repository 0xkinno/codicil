#!/usr/bin/env bash
# Runs the Foundry suite and writes the exact result to docs/proof/tests.txt. Never edited by hand.
set -euo pipefail
cd "$(dirname "$0")/../contracts"
export PATH="$HOME/.foundry/bin:$PATH"
out=$(forge test 2>&1 | sed -E 's/\x1b\[[0-9;]*m//g')
summary=$(echo "$out" | grep -E "tests passed" | tail -1)
passed=$(echo "$summary" | sed -E 's/.*: ([0-9]+) tests passed.*/\1/')
failed=$(echo "$summary" | sed -E 's/.* ([0-9]+) failed.*/\1/')
inv=$(echo "$out" | grep -c "^\[PASS\] invariant_" || true)
fuzz=$(echo "$out" | grep -c "^\[PASS\] testFuzz_" || true)
mkdir -p ../docs/proof
{
  echo "generated: $(date -u +%Y-%m-%dT%H:%M:%SZ)"
  echo "forge: $(forge --version | head -1)"
  echo "commit: $(git -C .. rev-parse --short HEAD 2>/dev/null || echo uncommitted)"
  echo "total_passed: $passed"
  echo "total_failed: $failed"
  echo "invariants_passed: $inv"
  echo "fuzz_passed: $fuzz"
  echo "summary: $summary"
} > ../docs/proof/tests.txt
cat ../docs/proof/tests.txt
[ "$failed" = "0" ]
