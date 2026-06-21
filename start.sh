#!/bin/bash
# Start backend in background
uv run uvicorn backend.main:app --host localhost --port 8000 &
BACKEND_PID=$!

# Start frontend (this is the main process)
cd frontend && npm run dev

# If frontend exits, kill backend
kill $BACKEND_PID 2>/dev/null
