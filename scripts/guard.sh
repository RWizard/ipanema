#!/usr/bin/env bash
# Сторож утечек. Режимы:
#   staged  — то, что уходит в коммит (.githooks/pre-commit)
#   history — вся история (Actions)
#   text    — произвольный текст со входа: сообщение коммита, тикет, описание PR
# Не смог проверить — не пропускает: молчаливый пропуск хуже отказа.
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"
mode="${1:-staged}"

fail() { echo "⛔ Сторож: $1" >&2; exit 1; }
command -v gitleaks >/dev/null || fail "не найден gitleaks. Установка: brew install gitleaks"

input="$(mktemp)"
trap 'rm -f "$input"' EXIT
leaks() { gitleaks "$@" --config .gitleaks.toml --redact --no-banner --verbose --log-level error; }

case "$mode" in
  staged)
    # .env* запрещены по имени: .gitignore обходится через git add -f.
    bad="$(git diff --cached --name-only --diff-filter=ACMR | grep -E '(^|/)\.env' | grep -vE '(^|/)\.env\.example$' || true)"
    [ -z "$bad" ] || fail "файл окружения в коммите: $bad"
    if git show :.env.example 2>/dev/null | grep -nE '^[[:space:]]*[A-Za-z_][A-Za-z0-9_]*=[[:space:]]*[^[:space:]#]' | cut -d= -f1 >&2; then
      fail "в .env.example есть значения (строки выше); там только имена"
    fi
    leaks git --staged . >&2 || fail "найдены чувствительные данные (выше, значения скрыты)"
    git diff --cached --no-color -U0 > "$input"
    ;;
  history)
    leaks git . >&2 || fail "в истории найдены чувствительные данные (выше, значения скрыты)"
    exit 0
    ;;
  text)
    cat > "$input"
    leaks stdin < "$input" >&2 || fail "в тексте найдены чувствительные данные (выше, значения скрыты)"
    ;;
  *) fail "неизвестный режим: $mode" ;;
esac

# Точные значения из локальных .env*: ловит то, что по виду на ключ не похоже.
# Несекретное значение помечается в самом .env.dev комментарием «# public» в конце строки.
for file in .env*; do
  [ -f "$file" ] && [ "$file" != .env.example ] || continue
  while IFS= read -r line || [ -n "$line" ]; do
    [[ "$line" =~ ^[[:space:]]*(export[[:space:]]+)?([A-Za-z_][A-Za-z0-9_]*)=(.*)$ ]] || continue
    name="${BASH_REMATCH[2]}" value="${BASH_REMATCH[3]}"
    [[ "$value" =~ \#[[:space:]]*public[[:space:]]*$ ]] && continue
    value="${value%$'\r'}"; value="${value%\"}"; value="${value#\"}"; value="${value%\'}"; value="${value#\'}"
    [ "${#value}" -ge 8 ] || continue
    ! grep -qF -- "$value" "$input" || fail "значение переменной $name из $file"
  done < "$file"
done
