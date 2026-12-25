#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")"

if [ ! -f ".env" ]; then
  cp .env.example .env
  echo "Created .env from .env.example — edit GEMINI_API_KEY and passwords before running in production."
fi

echo "Checking Docker & Compose..."
docker --version
docker compose version

echo "Validating docker-compose.yml..."
docker compose config -q

echo "Building and starting Docnivo stack..."
docker compose up -d --build

echo "Checking API health..."
curl -fsS http://127.0.0.1:8000/health || true
echo ""
echo "Checking AI consent endpoint..."
curl -fsS http://127.0.0.1:8000/api/ai/consent-notice || true
echo ""
echo "DOCNIVO DEPLOY SCRIPT COMPLETED"
