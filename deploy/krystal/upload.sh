#!/usr/bin/env bash
# Uploads the built site (out/) to Krystal over encrypted FTP (FTPS, port 21).
#
# Needs KRYSTAL_HOST, KRYSTAL_FTP_USER and KRYSTAL_FTP_PASSWORD. The FTP account
# must be limited to PitFlow's own folder in cPanel, because files go into the
# folder it opens in. Nothing is ever deleted from the server.
set -euo pipefail

: "${KRYSTAL_HOST:?}" "${KRYSTAL_FTP_USER:?}" "${KRYSTAL_FTP_PASSWORD:?}"
site="${1:-out}"
[ -f "$site/index.html" ] || { echo "No built site in $site" >&2; exit 1; }

# The scripts and styles go first and the pages last, so a page never points at
# a file that has not arrived yet.
LFTP_PASSWORD="$KRYSTAL_FTP_PASSWORD" lftp --norc --env-password -u "$KRYSTAL_FTP_USER" "ftp://$KRYSTAL_HOST" <<LFTP
set cmd:fail-exit yes
set ftp:ssl-force yes
set ftp:ssl-protect-data yes
set ssl:verify-certificate yes
${KRYSTAL_CA_FILE:+set ssl:ca-file "$KRYSTAL_CA_FILE"}
set net:timeout 30
set net:max-retries 4
mirror --reverse --no-perms --parallel=4 "$site/_next" _next
mirror --reverse --no-perms --parallel=4 --exclude ^_next/ "$site" .
bye
LFTP
echo "Uploaded $(find "$site" -type f | wc -l) files to Krystal."
