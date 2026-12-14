#!/bin/bash
# Mac kurulum dosyası: AU ve VST3'ü bütün kullanıcılar için /Library/Audio/Plug-Ins altına koyar.
# Kullanım: build-pkg.sh <.component ve .vst3'ün olduğu klasör> <sürüm> <çıktı .pkg>
set -euo pipefail
src="$1"; version="$2"; out="$3"
here="$(cd "$(dirname "$0")" && pwd)"
stage="$(mktemp -d)"
mkdir -p "$stage/Library/Audio/Plug-Ins/Components" "$stage/Library/Audio/Plug-Ins/VST3"
cp -R "$src/audiovibe Send.component" "$stage/Library/Audio/Plug-Ins/Components/"
cp -R "$src/audiovibe Send.vst3" "$stage/Library/Audio/Plug-Ins/VST3/"
pkgbuild --root "$stage" --install-location / --identifier dev.audiovibe.send --version "$version" \
  --scripts "$here/scripts" "$out"
rm -rf "$stage"
