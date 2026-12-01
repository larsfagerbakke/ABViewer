#!/usr/bin/env bash
# Builds the Fedora package into dist/: abviewer-<version>-1.x86_64.rpm
# The version is read from src/app/package.json. Requires node, npm and rpmbuild.
set -euo pipefail

root="$(cd "$(dirname "$0")/.." && pwd)"
app="$root/src/app"
dist="$root/dist"

version="$(node -p "require('$app/package.json').version")"

rm -rf "$dist"
(cd "$app" && npm ci && npx electron-builder --linux dir --config electron-builder.yml)

rpmbuild -bb "$root/packaging/abviewer.spec" \
  --define "_topdir $dist/rpmbuild" \
  --define "app_version $version" \
  --define "unpacked_dir $dist/linux-unpacked" \
  --define "pkg_dir $root/packaging" \
  --define "license_file $root/LICENSE"
cp "$dist"/rpmbuild/RPMS/x86_64/*.rpm "$dist/"

echo "version=$version"
ls -lh "$dist"/*.rpm
