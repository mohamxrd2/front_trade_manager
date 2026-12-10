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
- **Échecs intermittents à surveiller sur une machine propre** (noté le 2026-12-10) : sur le Mac de
  développement, plusieurs campagnes complètes ont échoué sur 1 à 3 tests, chaque fois différents
  (délais dépassés, une requête restée bloquée 4 min, `bottom-bar-reachability`, `kpi-overflow`,
  `sidebar`, `wallet-search`…), alors que ces tests passaient en relance seuls et que la campagne
  suivante passait en entier (176 réussis). Causes possibles : autres projets et serveurs actifs
  sur la même machine (un autre serveur a pris `127.0.0.1:8000`), charge. Dans GitHub Actions,
  noter chaque échec et sa durée : un test qui échoue aussi sur machine propre est un vrai défaut.
