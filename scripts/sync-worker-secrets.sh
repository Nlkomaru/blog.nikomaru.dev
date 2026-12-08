#!/bin/sh
# Upload the Worker secrets (#secret in env/.env.schema) in one bulk update.
# varlock validates them first; the temp file lives outside the repo and is removed on exit.
# `void secret` only gets the #deploy (Cloudflare) vars in its environment.
set -eu
sh scripts/refuse-local-env.sh
secrets_file="$(mktemp)"
trap 'rm -f "$secrets_file"' EXIT
varlock load --format env --filter '#secret' > "$secrets_file"
varlock run --inject vars --filter '#deploy' -- void secret sync "$secrets_file" --yes
