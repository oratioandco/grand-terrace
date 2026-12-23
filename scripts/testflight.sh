#!/usr/bin/env bash
# Build Grand Terrace and upload it to TestFlight (internal testing only: Tobias's team, no outside testers).
#
#   scripts/testflight.sh                          web tests and build, xcodegen, archive, export, upload, "What to Test"
#   TESTFLIGHT_NO_UPLOAD=1 scripts/testflight.sh   stop after the archive; never loads credentials
#
# Env:
#   WHAT_TO_TEST_FILE   text for "What to Test" (default: the last commit subject)
#   OUT_DIR             where archives go (default ios/build/release)
#
# Credentials: App Store Connect API key from ASC_ENV_FILE (default ~/.appstoreconnect/leselichtung.env,
# never in the repo, never printed). Export signs by hand with the local "Apple Distribution" certificate and the
# App Store profile for co.oratio.grandterrace (an App Manager key cannot use cloud-managed distribution certificates).
# The build number is the UTC time (YYYYMMDDHHMM), so it always goes up.
set -euo pipefail

main() {
  cd "$(dirname "$0")/.."
  local here; here="$(pwd)"
  local team="${TEAM_ID:-6KRSQ2P99Z}"
  local bundle_id="co.oratio.grandterrace"
  local version; version="$(awk '/MARKETING_VERSION:/{gsub(/"/,"",$2); print $2; exit}' ios/project.yml)"
  local build; build="$(date -u +%Y%m%d%H%M)"
  local out="${OUT_DIR:-$here/ios/build/release}"
  local archive="$out/GrandTerrace-$version-$build.xcarchive"
  local dd="$here/ios/build/DerivedData-release"
  mkdir -p "$out"

  echo "== Grand Terrace $version ($build), team $team, commit $(git rev-parse --short HEAD)"
  node scripts/testflight.mjs self-test
  echo "== web game: tests and offline build"
  ios/scripts/web.sh
  (cd ios && xcodegen generate --quiet)

  echo "== archive"
  local provisioning=()
  # Dry run: no credentials, so no signing.
  [[ "${TESTFLIGHT_NO_UPLOAD:-}" == 1 ]] && provisioning=(CODE_SIGNING_ALLOWED=NO)
  local env_file="${ASC_ENV_FILE:-$HOME/.appstoreconnect/leselichtung.env}"
  if [[ "${TESTFLIGHT_NO_UPLOAD:-}" != 1 ]]; then
    provisioning=()
    set -a; . "$env_file"; set +a
    ASC_KEY_PATH="${ASC_KEY_PATH/#\$HOME/$HOME}"
    provisioning=(-allowProvisioningUpdates -authenticationKeyPath "$ASC_KEY_PATH"
      -authenticationKeyID "$ASC_KEY_ID" -authenticationKeyIssuerID "$ASC_ISSUER_ID")
  fi
  xcodebuild -project ios/GrandTerrace.xcodeproj -scheme GrandTerrace -configuration Release \
    -destination "generic/platform=iOS" -archivePath "$archive" -derivedDataPath "$dd" \
    DEVELOPMENT_TEAM="$team" CODE_SIGN_STYLE=Automatic CURRENT_PROJECT_VERSION="$build" \
    ${provisioning[@]+"${provisioning[@]}"} -quiet archive
  rm -rf "$dd"
  echo "Archive: $archive"

  if [[ "${TESTFLIGHT_NO_UPLOAD:-}" == 1 ]]; then
    echo "Unsigned archive (dry run). Signing needs the App Store Connect app record for $bundle_id."
    echo "Stopped before upload (TESTFLIGHT_NO_UPLOAD=1)."
    return 0
  fi

  if [[ -z "${ASC_KEY_ID:-}" || -z "${ASC_ISSUER_ID:-}" || ! -f "${ASC_KEY_PATH:-/nonexistent}" ]]; then
    echo "No App Store Connect API key (ASC_KEY_ID, ASC_ISSUER_ID, ASC_KEY_PATH or $env_file). Nothing uploaded."
    return 1
  fi

  local profiles; profiles="$(node scripts/testflight.mjs profiles "$archive")"
  cat > "$out/ExportOptions-$build.plist" <<PLIST
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>method</key><string>app-store-connect</string>
  <key>destination</key><string>upload</string>
  <key>teamID</key><string>$team</string>
  <key>signingStyle</key><string>manual</string>
  <key>signingCertificate</key><string>Apple Distribution</string>
  <key>provisioningProfiles</key>
  <dict>
$profiles
  </dict>
  <key>uploadSymbols</key><true/>
  <key>manageAppVersionAndBuildNumber</key><false/>
  <key>testFlightInternalTestingOnly</key><true/>
</dict>
</plist>
PLIST

  echo "== export and upload"
  xcodebuild -exportArchive -archivePath "$archive" -exportOptionsPlist "$out/ExportOptions-$build.plist" \
    -exportPath "$out/export-$build" -authenticationKeyPath "$ASC_KEY_PATH" -authenticationKeyID "$ASC_KEY_ID" \
    -authenticationKeyIssuerID "$ASC_ISSUER_ID" -quiet
  rm -rf "$out/export-$build"
  echo "Uploaded $version ($build)."

  echo "== TestFlight"
  local notes="${WHAT_TO_TEST_FILE:-$out/what-to-test-$build.txt}"
  [[ -f "$notes" ]] || git log -1 --format=%s > "$notes"
  node scripts/testflight.mjs testflight "$bundle_id" "$build" "$notes"
  echo "BUILD=$build"
}

main "$@"
