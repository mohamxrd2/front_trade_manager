# Idées pour plus tard

Pistes notées en cours de route, non planifiées. Chacune sera décidée et
cadrée avant d'être commencée.

## Tests de bout en bout dans GitHub Actions

Lancer les tests Playwright (`e2e/`) à chaque push sur `main`, **Firefox compris** — en local,
Firefox ne démarre pas dans le bac à sable du Mac de développement (voir `CLAUDE.md`), il n'est
donc couvert nulle part aujourd'hui.

- Il faudra un backend et une base de test dans le job (les tests se connectent avec
  `E2E_EMAIL` / `E2E_PASSWORD` à un compte de test) — jamais la production ni le staging.
- Noté le 2026-12-03.
