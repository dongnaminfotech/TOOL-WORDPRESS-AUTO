@echo off
chcp 65001 >nul
echo Dang khoi dong Backend va Frontend...

start "Autoblogger Backend (8000)" cmd /k "cd /d %~dp0backend && set PYTHONUTF8=1 && set PYTHONIOENCODING=utf-8 && call .\venv\Scripts\activate.bat && python -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload"

start "Autoblogger Frontend (3000)" cmd /k "cd /d %~dp0frontend && npm run dev"

echo Da khoi dong xong!
echo - Backend: http://localhost:8000/docs
echo - Frontend: http://localhost:3000
