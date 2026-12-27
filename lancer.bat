@echo off
chcp 65001 >nul
title L Affaire de la Medina
set PY=%USERPROFILE%\.venvs\affaire-medina\Scripts\python.exe
if not exist "%PY%" (echo Environnement absent : suivez le README. & pause & exit /b 1)
ollama list >nul 2>&1
"%PY%" "%~dp0lancer.py" --ouvrir
pause
