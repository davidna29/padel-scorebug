#!/bin/bash
cd "$(dirname "$0")" || exit 1

if ! command -v node >/dev/null 2>&1; then
  echo ""
  echo "  Node.js tidak ditemukan."
  echo "  Instal Node.js dulu dari https://nodejs.org, lalu jalankan lagi."
  echo ""
  read -n 1 -s -r -p "  Tekan tombol apa saja untuk menutup..."
  echo ""
  exit 1
fi

PORT="${PORT:-3000}"
export PORT

open "http://localhost:$PORT/" >/dev/null 2>&1 &

exec node server.js
