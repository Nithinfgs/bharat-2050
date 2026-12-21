#!/bin/bash
set -eu
cd "$(dirname "$0")"
dest="../outputs/Bharat 2050.app"
stage=$(mktemp -d "${TMPDIR:-/tmp}/BharatBuild.XXXXXX")
app="$stage/Bharat 2050.app"
mkdir -p "$app/Contents/MacOS" "$app/Contents/Resources" City.iconset
cp Info.plist "$app/Contents/"
cp "../outputs/Bharat 2050.html" "$app/Contents/Resources/City.html"
swift Icon.swift
iconutil --convert icns City.iconset --output "$app/Contents/Resources/City.icns"
swiftc -O -parse-as-library Mac.swift -o "$app/Contents/MacOS/Bharat"
xattr -d com.apple.FinderInfo "$app" 2>/dev/null || true
codesign --force --sign - "$app"
codesign --verify --strict --verbose=2 "$app"

mkdir -p "$dest"
ditto --noextattr "$app/Contents" "$dest/Contents"
# Cloud-managed Documents folders may set the Finder bundle flag after copying.
xattr -d com.apple.FinderInfo "$dest" 2>/dev/null || true
codesign --verify --verbose=2 "$dest"
cmp "../outputs/Bharat 2050.html" "$dest/Contents/Resources/City.html"
rm -r "$stage"
