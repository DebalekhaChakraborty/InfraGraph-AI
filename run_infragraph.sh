#!/usr/bin/env bash
set -euo pipefail

# Starts InfraGraph AI's Streamlit frontend.
#
# Usage:
#   ./run_infragraph.sh
#   PORT=8502 ./run_infragraph.sh
#   PYTHON_BIN=/home/AI_POC/venvs/debalekha/bin/python ./run_infragraph.sh

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PORT="${PORT:-8501}"
PYTHON_BIN="${PYTHON_BIN:-/home/AI_POC/venvs/debalekha/bin/python}"

if [[ ! -x "${PYTHON_BIN}" ]]; then
  if command -v python3 >/dev/null 2>&1; then
    PYTHON_BIN="$(command -v python3)"
  else
    echo "[error] Python not found. Set PYTHON_BIN or install python3." >&2
    exit 1
  fi
fi

echo "[info] Starting InfraGraph AI on http://localhost:${PORT}"
echo "[info] Binding to 0.0.0.0 so VS Code Remote can forward the port."
echo "[info] Press Ctrl+C to stop."

cd "${ROOT_DIR}"
exec "${PYTHON_BIN}" -m streamlit run app/streamlit_app.py \
  --server.headless true \
  --server.address 0.0.0.0 \
  --server.port "${PORT}" \
  --server.fileWatcherType none
