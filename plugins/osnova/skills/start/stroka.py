#!/usr/bin/env python3
"""Строка внизу окна Claude Code: компьютер и папка │ модель и глубина │ чат │ лимит подписки │ KOROBEINIKOV AI.

Та же, что полоса над полем ввода в приложении (плагин stroka). Все цифры даёт сам Claude Code (JSON на входе),
ничего не угадываем. Лимит подписки он присылает только на подписке Pro/Max и только после первого ответа — до того
этой части нет. Ставится настройкой statusLine (nastroyki.json); session-start.sh кладёт свежую копию в постоянную
папку пакета, чтобы путь не менялся от обновлений. Команда statusLine сама находит настоящий Python
(на Windows python3 бывает заглушкой магазина Microsoft) и включает UTF-8.
"""
import json
import os
import re
import socket
import sys
import time

DIM, BOLD, RESET = "\033[2m", "\033[1m", "\033[0m"
GREEN, YELLOW, RED = "\033[32m", "\033[33m", "\033[31m"
LEVELS = ("low", "medium", "high", "xhigh", "max")


def color(value, yellow, red):
    return RED if value >= red else YELLOW if value >= yellow else GREEN


def reset_label(ts):
    """Когда лимит обнулится: сегодня-завтра — время, дальше — дата."""
    fmt = "%H:%M" if ts - time.time() < 20 * 3600 else "%d.%m"
    return time.strftime(fmt, time.localtime(ts))


def machine():
    """🖥️ — настольный (по имени, что дала система: «…-iMac», «DESKTOP-…»), 💻 — остальное. Так же в плагине stroka."""
    h = socket.gethostname().lower()
    desk = "macbook" not in h and re.search(r"imac|mac-?mini|mac-?studio|mac-?pro|^desktop-", h)
    return "🖥️" if desk else "💻"


def dots(level):
    """xhigh → ●●●●○; незнакомая глубина — словом."""
    n = LEVELS.index(level) + 1 if level in LEVELS else 0
    return "●" * n + "○" * (len(LEVELS) - n) if n else level


def folder_of(path):
    return re.split(r"[\\/]", path.rstrip("\\/"))[-1] if path else ""


def line(d):
    folder = folder_of((d.get("workspace") or {}).get("current_dir") or d.get("cwd") or "")
    parts = [f"{machine()} {DIM}{folder}{RESET}"]

    model = (d.get("model") or {}).get("display_name") or "Claude"
    effort = (d.get("effort") or {}).get("level")
    parts.append(model + (f" {DIM}{dots(effort)}{RESET}" if effort else ""))

    cw = d.get("context_window") or {}
    size = cw.get("context_window_size") or 200_000
    pct = cw.get("used_percentage") or 0
    used = pct * size / 100
    # Жёлтый и красный — заранее, пока работа ещё не просела: с 250k и 400k, в малом окне — с половины и трёх
    # четвертей. Полоска полная, когда пора начинать новый чат
    red = min(400_000, size * 3 // 4)
    c = color(used, min(250_000, size // 2), red)
    full = min(5, max(1, int(5 * used / red + 0.5)))  # с половины — вверх
    tail = " · начните новый" if c == RED else ""
    parts.append(f"{c}чат {'▰' * full}{'▱' * (5 - full)} {int(pct)}%{tail}{RESET}")

    limits = []
    for key, name in (("five_hour", "5ч"), ("seven_day", "неделя")):
        w = (d.get("rate_limits") or {}).get(key) or {}
        p = w.get("used_percentage")
        if p is None:
            continue
        until = f" до {reset_label(w['resets_at'])}" if p >= 80 and w.get("resets_at") else ""
        limits.append(f"{color(p, 50, 80)}{name} {int(p)}%{until}{RESET}")
    if limits:
        parts.append(f" {DIM}·{RESET} ".join(limits))

    parts.append(f"{BOLD}KOROBEINIKOV AI{RESET}")
    return f"  {DIM}│{RESET}  ".join(parts)


if __name__ == "__main__":
    try:
        for stream in (sys.stdin, sys.stdout, sys.stderr):  # на Windows кодировка по умолчанию не UTF-8: русские буквы и значки ломались бы
            stream.reconfigure(encoding="utf-8")
        print(line(json.load(sys.stdin)), end="")
    except (ValueError, TypeError, AttributeError, OSError) as e:  # строка не должна пропасть целиком: показываем папку, причину — в stderr
        print(f"{machine()} {folder_of(os.getcwd())}", end="")
        print(f"KOROBEINIKOV AI: строка внизу не разобрала данные Claude Code: {e}", file=sys.stderr)
