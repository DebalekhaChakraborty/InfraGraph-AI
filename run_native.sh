#!/usr/bin/env bash
set -euo pipefail

# Starts InfraGraph Native backend (FastAPI) + frontend (Vite) together.
#
# Usage:
#   ./run_native.sh
#   BACKEND_PORT=8600 FRONTEND_PORT=5173 ./run_native.sh

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
BACKEND_PORT="${BACKEND_PORT:-8600}"
FRONTEND_PORT="${FRONTEND_PORT:-5173}"
PYTHON_BIN="${PYTHON_BIN:-/home/AI_POC/venvs/debalekha/bin/python}"
export INFRAGRAPH_RFDETR_PYTHON="${INFRAGRAPH_RFDETR_PYTHON:-${PYTHON_BIN}}"

cleanup() {
  local code=$?
  trap - EXIT INT TERM
  if [[ -n "${BACK_PID:-}" ]] && kill -0 "${BACK_PID}" 2>/dev/null; then
    kill "${BACK_PID}" 2>/dev/null || true
  fi
  if [[ -n "${FRONT_PID:-}" ]] && kill -0 "${FRONT_PID}" 2>/dev/null; then
    kill "${FRONT_PID}" 2>/dev/null || true
  fi
  wait "${BACK_PID:-0}" 2>/dev/null || true
  wait "${FRONT_PID:-0}" 2>/dev/null || true
  exit "${code}"
}

trap cleanup EXIT INT TERM

if [[ ! -x "${PYTHON_BIN}" ]]; then
  echo "[error] Python not found at ${PYTHON_BIN}. Set PYTHON_BIN." >&2
  exit 1
fi

if ! command -v npm >/dev/null 2>&1; then
  echo "[error] npm not found. Install Node.js/npm first." >&2
  exit 1
fi

echo "[info] Starting InfraGraph Native API on http://localhost:${BACKEND_PORT}"
(
  cd "${ROOT_DIR}"
  exec "${PYTHON_BIN}" -m uvicorn backend.infragraph_native.main:app \
    --host 0.0.0.0 \
    --port "${BACKEND_PORT}"
) &
BACK_PID=$!

echo "[info] Starting InfraGraph Native frontend on http://localhost:${FRONTEND_PORT}"
(
  cd "${ROOT_DIR}/frontend"
  export CHOKIDAR_USEPOLLING=true
  export WATCHPACK_POLLING=true
  exec npm run dev -- --host 0.0.0.0 --port "${FRONTEND_PORT}"
) &
FRONT_PID=$!

echo "[info] InfraGraph Native started."
echo "[info] Backend PID=${BACK_PID}, Frontend PID=${FRONT_PID}"
echo "[info] Press Ctrl+C to stop both."

wait -n "${BACK_PID}" "${FRONT_PID}"
