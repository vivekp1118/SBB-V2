#!/bin/sh
# One command to set up the second brain on macOS / Linux (Git Bash works too). Args pass to bootstrap.mjs.
case "$(uname -s)" in
  Darwin) hint="brew install git node" ;;
  Linux)  hint="install git and nodejs with your package manager" ;;
  *)      hint="winget install Git.Git OpenJS.NodeJS.LTS" ;;
esac
for tool in git node; do
  command -v "$tool" >/dev/null 2>&1 || { echo "missing: $tool. Run: $hint"; exit 1; }
done
exec node "$(dirname "$0")/scripts/bootstrap.mjs" "$@"
