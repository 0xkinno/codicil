#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
export PATH="$HOME/.foundry/bin:$PATH"
(cd contracts && forge build --silent)
python3 - <<'PY'
import json
d=json.load(open('contracts/out/CodicilEstate.sol/CodicilEstate.json'))
open('lib/chain/abi.ts','w').write("// Generated from contracts/out by scripts/export-abi.sh. Do not edit.\nexport const codicilAbi = "+json.dumps(d['abi'],indent=1)+" as const;\n")
PY
