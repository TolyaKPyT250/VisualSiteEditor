@echo off
chcp 65001 >nul
cd /d "%~dp0"
title Visual Site Editor

where node >nul 2>nul
if errorlevel 1 (
    echo.
    echo [!] Node.js не найден.
    echo Установите Node.js LTS с https://nodejs.org/ и запустите файл снова.
    echo.
    pause
    exit /b 1
)

if not exist "node_modules" (
    echo Установка зависимостей ^(может занять пару минут^)...
    call npm install
    if errorlevel 1 (
        echo.
        echo [!] Не удалось установить зависимости.
        pause
        exit /b 1
    )
)

echo.
echo Сборка проекта...
call npm run build
if errorlevel 1 (
    echo.
    echo [!] Ошибка сборки.
    pause
    exit /b 1
)

echo.
echo Запуск Visual Site Editor на http://127.0.0.1:4173/
echo Не закрывайте это окно, пока работаете в редакторе.
echo.
start "" "http://127.0.0.1:4173/"
call npx vite preview --host 127.0.0.1 --port 4173
pause