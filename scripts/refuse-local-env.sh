#!/bin/sh
# varlock always layers env/.env.local over the schema, so deploying from a dev
# machine would ship its dev ALLOWED_USERS / OAuth app / AUTH_SECRET to production.
if [ -z "${CI:-}" ] && [ -f env/.env.local ]; then
	echo "env/.env.local exists: refusing to deploy dev values (move it aside first)" >&2
	exit 1
fi
