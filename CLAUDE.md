## Agent skills

### Issue tracker

Задачи ведутся в GitHub Issues репозитория `RWizard/ipanema`. See `docs/agents/issue-tracker.md`.

### Triage labels

Пять стандартных меток под их обычными именами. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: `GLOSSARY.md` и `docs/adr/` в корне. See `docs/agents/domain.md`.

### Сторож утечек

Репозиторий публичный. `scripts/guard.sh` проверяет коммит, его сообщение и историю (Actions); после клонирования включить: `git config core.hooksPath .githooks` (нужен gitleaks). Обход `--no-verify` запрещён. Тикеты, комментарии и PR тоже публичны: имя gibon2 писать можно, IP, порты, пути сервера, адреса входа и ключи — нельзя. Проверить текст: `scripts/guard.sh text < файл`.
