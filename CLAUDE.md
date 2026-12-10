# Règles du projet

## Internationalisation (fr/en)

Tout nouveau texte visible passe par une clé de traduction en fr ET en.

- Jamais de texte en dur dans un composant (JSX, `placeholder`, `aria-label`, titre de toast, message d'erreur…) — toujours `t('domaine.cle')`, défini dans `messages/fr/<domaine>.json` **et** `messages/en/<domaine>.json`.
- Dates, nombres et montants passent par `lib/i18n/format.ts` (`formatMoney`, `formatNumber`, `formatDate`, `formatDateTime`, `formatRelative`) — jamais un `Intl.NumberFormat('fr-FR', …)` ou un `dayjs.locale('fr')` codé en dur : `dayjs.locale()` est un réglage global qui écrase celui des autres composants.
- Pluriels : syntaxe ICU minimale `{count, plural, one {...} other {...}}` (voir `lib/i18n/icu-plural.ts`).
- Avant de committer un écran traduit, lance `npm run i18n:check` — il échoue s'il manque une clé entre fr/en ou s'il détecte du texte français en dur dans un fichier qui n'est plus dans `scripts/i18n-check.ignore.json`.
- Un fichier migré doit être retiré de `scripts/i18n-check.ignore.json` (c'est ce qui active la vérification dessus).
- Exception ciblée et assumée (nom de langue affiché dans sa propre langue, donnée métier stockée en base, sentinelle interne non affichée) : commentaire `// i18n:allow` sur la ligne concernée, avec la raison.

## Tests de bout en bout (Playwright) en local

- Backend local à lancer avec **4 travailleurs** (sinon les requêtes s'empilent et des tests
  échouent par « Failed to fetch ») :
  `PHP_CLI_SERVER_WORKERS=4 php artisan serve --host 0.0.0.0 --port 8000 --no-reload` —
  `--no-reload` obligatoire, sans lui Laravel ignore les travailleurs (voir le CLAUDE.md du backend).
- En local, lancer les tests de bout en bout sur **Chromium et WebKit seulement** :
  `npx playwright test --project=chromium --project=webkit`. Firefox ne démarre pas dans le bac
  à sable de ce Mac (« Could not find profile folder ») : ce n'est pas un échec du code, ne pas
  s'arrêter pour ça. Firefox sera couvert par l'intégration continue (voir `docs/IDEES.md`).
- **Un second essai par test** (`retries: 1`, `playwright.config.ts`, décidé le 2026-12-10) : un test
  qui réussit au 2e essai est **« flaky »** — il ne bloque pas le push, mais il est **toujours listé**
  dans le rapport (ligne « N flaky » du résumé de Playwright). Un test qui échoue deux fois bloque
  comme avant (code de sortie 1, « N failed »).
- **Toujours lire le code de sortie de Playwright lui-même**, jamais celui d'un `tail`, d'un
  `grep` ou d'un autre programme en bout de tube (`set -o pipefail`, ou enregistrer la sortie
  dans un fichier puis lire `$?` de Playwright), et vérifier la ligne « N failed » du résumé.
- **Rien de lourd en parallèle d'une campagne** : ni analyse Flutter, ni build, ni simulateur ou
  émulateur, ni goldens pendant que les tests de bout en bout tournent. La machine ralentit, les pages
  dépassent leurs délais et la campagne échoue sans défaut du code (incident du 2026-12-09 : 2 échecs
  WebKit par dépassement de délai, campagne de 25 min au lieu de 11). Attendre la fin de la campagne.
