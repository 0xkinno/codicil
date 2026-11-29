#!/usr/bin/env bash
# Fails if any tracked file mentions a name listed in reference/NAMES.txt,
# a fiction word, or an em dash in docs. Run before every push.
set -u
cd "$(dirname "$0")/.."
fail=0
if [ -f reference/NAMES.txt ]; then
  while IFS= read -r name; do
    [ -z "$name" ] && continue
    hits=$(git ls-files -z | xargs -0 grep -I -n -i -F -- "$name" 2>/dev/null | grep -v '^scripts/hygiene.sh:' || true)
    if [ -n "$hits" ]; then echo "HYGIENE FAIL: '$name' found:"; echo "$hits" | head -5; fail=1; fi
  done < reference/NAMES.txt
else
  echo "warning: reference/NAMES.txt missing, name check skipped"
fi
dash=$(git ls-files '*.md' | xargs -r grep -n '—' 2>/dev/null || true)
if [ -n "$dash" ]; then echo "HYGIENE FAIL: em dash in docs:"; echo "$dash" | head -5; fail=1; fi
secrets=$(git ls-files -z | xargs -0 grep -I -n -E '(MNEMONIC|PRIVATE_KEY|SECRET)=[^ ]{12,}' 2>/dev/null | grep -v '.env.example' || true)
if [ -n "$secrets" ]; then echo "HYGIENE FAIL: possible secret:"; echo "$secrets" | head -3; fail=1; fi
[ $fail -eq 0 ] && echo "hygiene: PASS"
exit $fail
