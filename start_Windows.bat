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
echo Запуск Visual Site Editor...
echo Браузер откроется автоматически. Не закрывайте это окно, пока работаете в редакторе.
echo.
call npm start
pause