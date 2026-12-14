#!/usr/bin/env bash
set -euo pipefail

echo "Installing RHYTHM MacBook Menu Bar Widget (SwiftBar)..."

if ! [ -d "/Applications/SwiftBar.app" ]; then
  if command -v brew >/dev/null 2>&1; then
    echo "Installing SwiftBar via Homebrew..."
    brew install --cask swiftbar
  else
    echo "Please install SwiftBar first from https://swiftbar.app (or install Homebrew and re-run)."
    exit 1
  fi
fi

PLUGIN_DIR="$(defaults read com.ameba.SwiftBar PluginDirectory 2>/dev/null || true)"
if [ -z "$PLUGIN_DIR" ]; then
  PLUGIN_DIR="$HOME/Library/Application Support/SwiftBar/Plugins"
  mkdir -p "$PLUGIN_DIR"
  defaults write com.ameba.SwiftBar PluginDirectory -string "$PLUGIN_DIR"
fi

mkdir -p "$PLUGIN_DIR"
TARGET="$PLUGIN_DIR/rhythm.1m.py"

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
if [ -f "$SCRIPT_DIR/rhythm.1m.py" ]; then
  cp "$SCRIPT_DIR/rhythm.1m.py" "$TARGET"
else
  curl -fsSL "https://raw.githubusercontent.com/Tamil5839/RHYTHM/main/widgets/macbook-swiftbar/rhythm.1m.py" -o "$TARGET"
fi

chmod +x "$TARGET"
open -a SwiftBar
echo "Done! RHYTHM is now live in your MacBook menu bar."
