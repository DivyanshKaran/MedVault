#!/bin/sh
set -eu
as_node() { exec setpriv --reuid=node --regid=node --init-groups --no-new-privs --inh-caps=-all "$@"; }

mkdir -p "$UPLOAD_DIR"
chown -R node:node "$UPLOAD_DIR"
chmod 700 "$UPLOAD_DIR"

(as_node node scripts/migrate.js)

# The web process never sees the database administrator's password.
unset DB_ADMIN_USER DB_ADMIN_PASSWORD
as_node node src/index.js
