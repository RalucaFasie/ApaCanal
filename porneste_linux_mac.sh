#!/bin/sh
set -eu
cd "$(dirname "$0")"
node admin.mjs setup admin_demo
printf '\nDeschide http://127.0.0.1:8080 în browser. Ctrl+C oprește serverul.\n'
exec node server.mjs
