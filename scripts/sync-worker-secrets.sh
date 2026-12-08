#!/bin/sh
# Upload the Worker secrets (#secret in env/.env.schema) in one bulk update.
# varlock validates them first; the temp file lives outside the repo and is removed on exit.
# shortcut: calls cf directly because void 1.13.1's `void secret sync` runs `cf workers
# secrets bulk`, which cf 1.0.0-rc.7 names `bulk-edit`; go back to `void secret sync` once fixed.
set -eu
sh scripts/refuse-local-env.sh
secrets_file="$(mktemp)"
trap 'rm -f "$secrets_file"' EXIT
varlock load --format json --filter '#secret' |
	node -e 'const e=JSON.parse(require("fs").readFileSync(0,"utf8"));process.stdout.write(JSON.stringify(Object.fromEntries(Object.entries(e).map(([k,v])=>[k,{type:"secret_text",text:v}]))))' \
		>"$secrets_file"
varlock run --inject vars --filter '#deploy' -- cf workers secrets bulk-edit --worker blog-nikomaru-dev --secrets "@$secrets_file"
