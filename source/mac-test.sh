#!/bin/bash
set -eu
cd "$(dirname "$0")"
stage=$(mktemp -d "${TMPDIR:-/tmp}/BharatTest.XXXXXX")
app="$stage/Check.app"
mkdir -p "$app/Contents/MacOS" "$app/Contents/Resources"
cp Info.plist "$app/Contents/"
cp "../outputs/Bharat 2050.html" "$app/Contents/Resources/City.html"
swiftc -O -D SMOKE -parse-as-library Mac.swift -o "$app/Contents/MacOS/Bharat"
codesign --force --sign - "$app"
"$app/Contents/MacOS/Bharat"
rm -r "$stage"
