#!/usr/bin/env bash
# Проверка сторожа во временном репозитории. Запуск: scripts/guard.test.sh
# Плохие образцы склеиваются из частей, иначе сторож не пропустил бы сам этот файл.
set -uo pipefail
root="$(git rev-parse --show-toplevel)"; tmp="$(mktemp -d)"; trap 'rm -rf "$tmp"' EXIT
cd "$tmp" && git init -q && git config user.email t@example.com && git config user.name t || exit 1
mkdir scripts && cp "$root/scripts/guard.sh" scripts/ && cp "$root/.gitleaks.toml" .
cp -R "$root/.githooks" . && git config core.hooksPath .githooks
envfile() { printf 'JWT_SECRET=%s\nDATABASE_HOST="%s"\nAPP_NAME=ipanema-app # public\n' 'correct-horse-battery' 'db-internal-name' > .env.dev; }
failed=0
check() { # ожидание, название, код возврата
  if { [ "$1" = блок ] && [ "$3" -ne 0 ]; } || { [ "$1" = пропуск ] && [ "$3" -eq 0 ]; }; then echo "ok   $1: $2"
  else echo "СБОЙ $1: $2"; failed=1; fi; }
commit() { # ожидание, название, файл, содержимое, [сообщение]
  envfile; printf '%s\n' "$4" > "$3"; git add -f "$3"
  git commit -qm "${5:-проба}" >/dev/null 2>&1; check "$1" "$2" $?
  git rm -qf --cached "$3" 2>/dev/null; rm -f "$3"; }
text() { printf '%s\n' "$3" | scripts/guard.sh text >/dev/null 2>&1; check "$1" "$2" $?; }

d=.; ip="8${d}8${d}4${d}4"; at=@
commit пропуск "обычный код"               a.ts 'export const port = 3000; // gibon2, код 0000'
commit пропуск "локальные адреса"          b.ts 'const h = ["127.0.0.1", "0.0.0.0", "10.0.0.5"]'
commit пропуск "значение с пометкой public" c.ts 'const n = "ipanema-app"'
commit пропуск ".env.example без значений" .env.example 'JWT_SECRET='
commit пропуск "secrets в Actions"         d.yml 'key: ${{ secrets.DEPLOY_SSH_KEY }}'
commit блок    ".env.example со значением" .env.example 'JWT_SECRET=abc'
commit блок    "файл окружения"            .env.prod 'A=1'
commit блок    "значение из .env.dev"      a.ts 'const s = "correct-horse-battery"'
commit блок    "значение в кавычках из .env.dev" a.ts 'const s = "db-internal-name"'
commit блок    "публичный IP"              a.ts "const h = '$ip'"
commit блок    "приватный ключ"            k.txt "-----BEGIN OPENSSH ${d:+PRIVATE} KEY-----
$(head -c 300 /dev/urandom | base64)
-----END OPENSSH ${d:+PRIVATE} KEY-----"
commit блок    "токен GitHub"              a.ts "const t = 'gh${d:+p}_$(head -c 4000 /dev/urandom | LC_ALL=C tr -dc 'a-zA-Z0-9' | head -c 36)'"
commit блок    "пароль в строке подключения" a.ts "postgres://app:s3cr3tpass${at}db/app"
commit блок    "адрес входа"               a.md "ssh deploy${at}example.com"
commit блок    "IP в сообщении коммита"    a.ts 'x' "выкладка на $ip"
text   пропуск "тикет с именем сервера"    'Выложить на gibon2, адрес ipanema.gibon.work'
text   блок    "тикет с IP"                "Сервер $ip"
text   блок    "тикет с путём"             "Каталог /ho${d:+me}/deploy/app"
exit $failed
