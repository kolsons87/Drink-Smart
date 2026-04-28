#!/usr/bin/env bash
# ─────────────────────────────────────────────────────────────────────────────
# ios-setup.sh  —  one-time Capacitor + HealthKit setup
#
# Run from the project root AFTER npm install:
#   chmod +x ios-setup.sh && ./ios-setup.sh
# ─────────────────────────────────────────────────────────────────────────────
set -e

echo "🍺 Sip Log — iOS / Capacitor setup"
echo "────────────────────────────────────"

# 1. Install Capacitor core + CLI
echo "→ Installing Capacitor…"
npm install @capacitor/core @capacitor/cli

# 2. Install HealthKit plugin
echo "→ Installing @capacitor-community/health…"
npm install @capacitor-community/health

# 3. Build the web app first (Capacitor needs dist/ to exist)
echo "→ Building web app…"
npm run build

# 4. Add iOS platform (only once)
if [ ! -d "ios" ]; then
  echo "→ Adding iOS platform…"
  npx cap add ios
else
  echo "→ iOS platform already exists — skipping add"
fi

# 5. Sync web assets into the iOS project
echo "→ Syncing assets into Xcode project…"
npx cap sync ios

echo ""
echo "✅ Done! Next steps:"
echo ""
echo "  1. Open Xcode:"
echo "       npx cap open ios"
echo ""
echo "  2. In Xcode → select your target → Signing & Capabilities:"
echo "       + Capability → HealthKit"
echo "       Check 'Clinical Health Records' only if needed"
echo ""
echo "  3. Xcode will add HealthKit entitlements automatically."
echo "     capacitor.config.json already provides the usage description strings."
echo ""
echo "  4. Set your Team / Bundle ID under Signing."
echo ""
echo "  5. Build & run on a device (HealthKit doesn't work in the simulator)."
echo ""
echo "  6. For Whoop OAuth on iOS, make sure your redirect URI is registered"
echo "     as a custom URL scheme or Universal Link in Xcode."
