#!/usr/bin/env bash
# One-time preparation of the shared VPS for OlekTrain staging (run by the owner with sudo).
# Creates a deploy user without a shell password or sudo whose key may only write into the
# site directory through rrsync. Changes nothing else; nginx and certbot are separate steps.
# Usage: sudo bash setup-server.sh "<public key line>" [/srv/OlekTrain] [deploy-olektrain]
set -euo pipefail
KEY="${1:?public key line required}"
DIR="${2:-/srv/OlekTrain}"
USER_NAME="${3:-deploy-olektrain}"

command -v rrsync >/dev/null || { echo "rrsync not found (install the rsync package)" >&2; exit 1; }
case "$KEY" in ssh-ed25519\ *) ;; *) echo "expected an ssh-ed25519 public key" >&2; exit 1 ;; esac

if id "$USER_NAME" >/dev/null 2>&1; then
  echo "User $USER_NAME already exists; leaving it unchanged." >&2
  exit 1
fi
if [ -e "$DIR" ] && [ -n "$(ls -A "$DIR")" ]; then
  echo "$DIR exists and is not empty; move its content away first." >&2
  exit 1
fi

useradd --create-home --shell /bin/bash --comment "OlekTrain staging deploy" "$USER_NAME"
passwd --lock "$USER_NAME" >/dev/null
install -d -o "$USER_NAME" -g www-data -m 2750 "$DIR"
install -d -o "$USER_NAME" -g "$USER_NAME" -m 700 "/home/$USER_NAME/.ssh"
printf 'command="%s -wo %s",restrict %s\n' "$(command -v rrsync)" "$DIR" "$KEY" \
  > "/home/$USER_NAME/.ssh/authorized_keys"
chown "$USER_NAME:$USER_NAME" "/home/$USER_NAME/.ssh/authorized_keys"
chmod 600 "/home/$USER_NAME/.ssh/authorized_keys"
echo "Created $USER_NAME (key restricted to writing $DIR) and $DIR (group www-data)."
