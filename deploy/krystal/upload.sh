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

ftps() {
  LFTP_PASSWORD="$KRYSTAL_FTP_PASSWORD" lftp --norc --env-password -u "$KRYSTAL_FTP_USER" "ftp://$KRYSTAL_HOST" <<LFTP
set cmd:fail-exit yes
set ftp:ssl-force yes
set ftp:ssl-protect-data yes
set ssl:verify-certificate yes
${KRYSTAL_CA_FILE:+set ssl:ca-file "$KRYSTAL_CA_FILE"}
set net:timeout 30
set net:max-retries 4
set ftp:list-options -a
set cache:enable no
$1
bye
LFTP
}

# Stop if the folder holds some other website. Only an empty folder (apart from
# the files cPanel makes itself) or one that already has PitFlow in it is safe.
there="$(ftps 'cls -1 -a --quiet')"
there="$(sed 's#^\./##; s#/$##; /^$/d; /^\.\{1,2\}$/d' <<<"$there")"
if ! grep -qxF _next <<<"$there"; then
  other="$(grep -vxE 'cgi-bin|\.well-known|\.htaccess|\.ftpquota|error_log' <<<"$there" || true)"
  if [ -n "$other" ]; then
    echo "::error::The FTP folder already holds files that are not PitFlow's, so nothing was uploaded. Check the FTP account's directory." >&2
    printf '%s\n' "$other" | head -20 >&2
    exit 1
  fi
fi

# Sends a folder, then compares every file's size with the server's copy and
# sends again whatever arrived incomplete. FTP can cut a file short and still
# report success. $1 = local folder, $2 = folder on the server, $3 = extra options.
unfinished() {
  local list
  list="$(ftps "$mirror --ignore-time --dry-run \"$1\" $2")" || return 1
  grep -v '^mkdir ' <<<"$list" || true # it always lists the folder itself
}
send() {
  local mirror="mirror --reverse --no-perms --parallel=4 $3" left
  ftps "$mirror \"$1\" $2"
  for _ in 1 2 3 4 5; do
    left="$(unfinished "$1" "$2")"
    [ -z "$left" ] && return 0
    ftps "$mirror --ignore-time \"$1\" $2"
  done
  left="$(unfinished "$1" "$2")"
  [ -z "$left" ] && return 0
  echo "::error::Some files did not arrive complete on Krystal." >&2
  sed "s#ftp://[^ ]*@#ftp://#g" <<<"$left" | head -20 >&2
  return 1
}

# The scripts and styles go first and the pages last, so a page never points at
# a file that has not arrived yet.
send "$site/_next" _next ""
send "$site" . "--exclude ^_next/"
echo "Uploaded $(find "$site" -type f | wc -l) files to Krystal and checked their sizes."
