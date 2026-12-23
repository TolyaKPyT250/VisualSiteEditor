#!/bin/bash
cd "$(dirname "$0")" || exit 1

if ! command -v node >/dev/null 2>&1; then
  echo ""
  echo "[!] Node.js не найден."
  echo "Установите Node.js LTS с https://nodejs.org/ и запустите файл снова."
  echo ""
  read -n 1 -s -r -p "Нажмите любую клавишу для выхода..."
  exit 1
fi

if [ ! -d "node_modules" ]; then
  echo "Установка зависимостей (может занять пару минут)..."
  npm install || {
    echo "[!] Не удалось установить зависимости."
    read -n 1 -s -r -p "Нажмите любую клавишу для выхода..."
    exit 1
  }
fi

echo ""
echo "Запуск Visual Site Editor..."
echo "Браузер откроется автоматически. Не закрывайте это окно."
echo ""
npm start
read -n 1 -s -r -p "Нажмите любую клавишу для выхода..."