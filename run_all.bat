@echo off
title Oralyn Master Platform Launcher
echo ======================================================================
echo           Starting All Oralyn Services and Frontend Portals
echo ======================================================================

echo [0/7] Launching PyTorch Vision Model Server on port 8000...
start "Oralyn Vision Model Server (:8000)" cmd /k "python backend\vision_server.py 8000"

echo [1/7] Launching Admin Backend on port 5000...
start "Oralyn Admin Backend (:5000)" cmd /k "cd website\admin\backend && node src\server.js"

echo [2/7] Launching Admin Frontend on port 3000...
start "Oralyn Admin Frontend (:3000)" cmd /k "cd website\admin\frontend && npx vite --port 3000"

echo [3/7] Launching Doctor Workspace on port 3010...
start "Oralyn Doctor Workspace (:3010)" cmd /k "cd website\doctor && npx vite --port 3010"

echo [4/7] Launching Patient Portal on port 3020...
start "Oralyn Patient Portal (:3020)" cmd /k "cd website\patient && npx vite --port 3020"

echo [5/7] Launching Pathology Lab Backend on port 5050...
start "Oralyn Lab Backend (:5050)" cmd /k "cd website\lab\backend && node src\server.js"

echo [6/7] Launching Pathology Lab Frontend on port 3050...
start "Oralyn Lab Frontend (:3050)" cmd /k "cd website\lab\frontend && npx vite --port 3050"

echo.
echo ======================================================================
echo All 6 Oralyn web services are opening in dedicated terminal windows!
echo.
echo Superadmin Portal:   http://localhost:3000
echo Doctor Workspace:    http://localhost:3010
echo Patient Care Portal: http://localhost:3020
echo Pathology Lab Panel: http://localhost:3050
echo Master Overview:     website\index.html
echo ======================================================================
pause
