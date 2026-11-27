#!/usr/bin/env python3
"""
bot.py — Telegram бот для запуска мини-приложения RookWave (@RookWave_bot).
Токен: 9033479656:AAF8dFsA6Z0mk-dcZUcGahsMY7JXp0BtHw4
"""

import sys
import time
import requests

TOKEN = "9033479656:AAF8dFsA6Z0mk-dcZUcGahsMY7JXp0BtHw4"
API_URL = f"https://api.telegram.org/bot{TOKEN}"
WEBAPP_URL = "https://chessplayer228.github.io/RookWave/"


def api_post(method: str, data: dict):
    try:
        res = requests.post(f"{API_URL}/{method}", json=data, timeout=15)
        return res.json()
    except Exception as e:
        print(f"[Error API {method}]: {e}")
        return None


def setup_bot():
    # 1. Настройка Menu Button в левом нижнем углу чата (нативное открытие Mini App)
    print("Настройка кнопки меню (Menu Button)...")
    menu_res = api_post("setChatMenuButton", {
        "menu_button": {
            "type": "web_app",
            "text": "Шахматы",
            "web_app": {"url": WEBAPP_URL}
        }
    })
    print("Результат Menu Button:", menu_res)

    # 2. Настройка команд бота
    print("Настройка команд бота...")
    cmds_res = api_post("setMyCommands", {
        "commands": [
            {"command": "start", "description": "Открыть шахматный анализатор"},
            {"command": "app", "description": "Запустить Telegram Mini App"},
            {"command": "help", "description": "Справка по использованию RookWave"}
        ]
    })
    print("Результат команд:", cmds_res)


def send_welcome(chat_id: int, user_name: str):
    text = (
        f"Привет, {user_name}! 👋\n\n"
        "♟️ **RookWave** — продвинутый шахматный анализатор уровня Chess.com прямо в твоём Telegram.\n\n"
        "✨ **Возможности**:\n"
        "• Мгновенный глубокий анализ партий с помощью нейросети **Stockfish**\n"
        "• Классификация ходов (Блестящие `!!`, Отличные `!`, Лучшие, Неточности, Ошибки, Зевки `??`)\n"
        "• График оценки партии и расчёт точности (Accuracy %)\n"
        "• Подробный отчёт с оценкой дебюта, миттельшпиля и эндшпиля\n"
        "• Импорт и экспорт партий PGN с Lichess и Chess.com\n\n"
        "Нажми кнопку ниже, чтобы запустить приложение 👇"
    )

    keyboard = {
        "inline_keyboard": [
            [{"text": "♟️ Открыть шахматный анализатор", "web_app": {"url": WEBAPP_URL}}],
            [{"text": "🌐 Открыть в браузере", "url": WEBAPP_URL}]
        ]
    }

    api_post("sendMessage", {
        "chat_id": chat_id,
        "text": text,
        "parse_mode": "Markdown",
        "reply_markup": keyboard
    })


def send_help(chat_id: int):
    text = (
        "📖 **Инструкция по использованию RookWave**:\n\n"
        "1. Нажмите кнопку **«Шахматы»** внизу экрана или кнопку запуска в чате.\n"
        "2. Нажмите **«Импорт PGN»** и вставьте текст партии или выберите файл `.pgn` с телефона.\n"
        "3. Движок Stockfish автоматически прогонит всю партию целиком с прогресс-баром.\n"
        "4. После анализа листайте ходы — система сразу покажет лучший вариант, альтернативы и оценку позиции.\n"
        "5. Нажмите **«Отчёт о партии»**, чтобы узнать расчётный рейтинг и точность игры!"
    )
    keyboard = {
        "inline_keyboard": [
            [{"text": "♟️ Открыть анализатор", "web_app": {"url": WEBAPP_URL}}]
        ]
    }
    api_post("sendMessage", {
        "chat_id": chat_id,
        "text": text,
        "parse_mode": "Markdown",
        "reply_markup": keyboard
    })


def run_polling():
    setup_bot()
    print("Бот @RookWave_bot успешно запущен и слушает сообщения...")

    offset = 0
    while True:
        try:
            res = requests.get(
                f"{API_URL}/getUpdates",
                params={"offset": offset, "timeout": 25},
                timeout=30
            ).json()

            if not res or not res.get("ok"):
                time.sleep(2)
                continue

            updates = res.get("result", [])
            for u in updates:
                offset = u["update_id"] + 1
                msg = u.get("message") or u.get("edited_message")
                if not msg:
                    continue

                chat_id = msg["chat"]["id"]
                user_first = msg.get("from", {}).get("first_name", "Шахматист")
                text = (msg.get("text") or "").strip()

                if text.startswith("/start") or text.startswith("/app"):
                    send_welcome(chat_id, user_first)
                elif text.startswith("/help"):
                    send_help(chat_id)
                else:
                    send_welcome(chat_id, user_first)

        except requests.exceptions.RequestException:
            time.sleep(2)
        except Exception as e:
            print(f"[Polling loop error]: {e}")
            time.sleep(2)


if __name__ == "__main__":
    try:
        run_polling()
    except KeyboardInterrupt:
        print("\nБот остановлен.")
        sys.exit(0)
