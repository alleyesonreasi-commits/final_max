#!/bin/bash
set -e

npm install --no-fund --no-audit

pip install -q flask flask-cors anthropic supabase python-dotenv Pillow gunicorn 2>/dev/null || true

echo "Post-merge setup complete"
