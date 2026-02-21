#!/bin/bash
set -e

echo "============================================"
echo "  Clawsino.net — Base Build Deploy Script"
echo "============================================"
echo ""

# Ensure we're running from the project root
if [ ! -d "frontend" ] || [ ! -d "agent-service" ]; then
  echo "ERROR: Run this script from the project root directory."
  exit 1
fi

# ──────────────────────────────────────────────
# 1. Frontend: swap .env to production, build, restore
# ──────────────────────────────────────────────

echo "▸ Saving current frontend/.env → frontend/.env.dev.bak"
cp frontend/.env frontend/.env.dev.bak

echo "▸ Writing production frontend/.env"
cat > frontend/.env << 'EOF'
# Production — clawsino.net (79.137.199.123)
VITE_REOWN_PROJECT_ID=200978c6d3618fc131d1b1b165fb1a46
VITE_SOLANA_RPC_URL=https://api.mainnet-beta.solana.com
VITE_WS_URL=wss://clawsino.net/ws
VITE_POKER_WS_URL=wss://clawsino.net/poker-ws
EOF

echo "▸ Building frontend..."
cd frontend
npm run build
cd ..

echo "▸ Restoring development frontend/.env"
mv frontend/.env.dev.bak frontend/.env

# ──────────────────────────────────────────────
# 2. Copy built frontend → clawsino.net/
# ──────────────────────────────────────────────

echo "▸ Cleaning clawsino.net/ (preserving .git if present)"
find clawsino.net -mindepth 1 -not -path 'clawsino.net/.git' -not -path 'clawsino.net/.git/*' -delete 2>/dev/null || true

echo "▸ Copying frontend/dist/* → clawsino.net/"
cp -r frontend/dist/* clawsino.net/

# ──────────────────────────────────────────────
# 3. Prepare agent-service deploy folder
# ──────────────────────────────────────────────

echo "▸ Preparing deploy/agent-service/"

# Save deploy scripts before wiping (they live in deploy/ permanently)
TEMP_DEPLOY=$(mktemp -d)
if [ -f "deploy/agent-service/ecosystem.config.cjs" ]; then
  cp deploy/agent-service/ecosystem.config.cjs "$TEMP_DEPLOY/"
fi
if [ -f "deploy/agent-service/start.sh" ]; then
  cp deploy/agent-service/start.sh "$TEMP_DEPLOY/"
fi

rm -rf deploy/agent-service
mkdir -p deploy/agent-service/src

echo "  Copying source files..."
for f in agent-service/src/*.ts; do
  cp "$f" deploy/agent-service/src/
done

echo "  Copying config files..."
cp agent-service/package.json deploy/agent-service/
cp agent-service/tsconfig.json deploy/agent-service/

echo "  Copying .env (contains private keys — keep secure!)..."
cp agent-service/.env deploy/agent-service/

# Restore deploy scripts
echo "  Restoring deploy scripts..."
if [ -f "$TEMP_DEPLOY/ecosystem.config.cjs" ]; then
  cp "$TEMP_DEPLOY/ecosystem.config.cjs" deploy/agent-service/
  echo "  ecosystem.config.cjs ✓"
fi
if [ -f "$TEMP_DEPLOY/start.sh" ]; then
  cp "$TEMP_DEPLOY/start.sh" deploy/agent-service/
  chmod +x deploy/agent-service/start.sh
  echo "  start.sh ✓"
fi
rm -rf "$TEMP_DEPLOY"

# ──────────────────────────────────────────────
# Done
# ──────────────────────────────────────────────

echo ""
echo "============================================"
echo "  ✅ Build complete!"
echo "============================================"
echo ""
echo "  Frontend (upload via FileZilla):"
echo "    Local:  clawsino.net/"
echo "    Remote: /var/www/clawsino.net/"
echo ""
echo "  Backend (upload via FileZilla):"
echo "    Local:  deploy/agent-service/"
echo "    Remote: /var/www/clawsino-backend/"
echo ""
echo "  On the server, run:"
echo "    cd /var/www/clawsino-backend"
echo "    npm install"
echo "    pm2 start ecosystem.config.cjs"
echo "    pm2 save"
echo ""
echo "  ⚠️  deploy/agent-service/.env contains private keys!"
echo "      Do NOT commit it to git."
echo "============================================"
