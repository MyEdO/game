---
paths:
  - "projets/lustrie/**"
---

# Projet lustrie (`projets/lustrie/`)

- Contrat commun : `.claude/rules/projets.md`.
- Épique #7005 (label `projet:lustrie`).
- Ses outils : `npm run lustrie:construire` (la page sous `dist/lustrie/`, ignoré par git) et `npm run lustrie:recette` (le lot de `projets/lustrie/recette/lot.mjs` sur cette construction, dans le Chromium épinglé), joués par le job `lustrie-recette` de `.github/workflows/ci.yml`. `projets/lustrie/CATALOGUE.md` se régénère par `npx tsx projets/lustrie/catalogue.ts` dans le commit qui change le relais ou les sites ; l'équilibrage du premier départ se mesure par `projets/lustrie/equilibrage.ts` (`EQUILIBRAGE.md`). Le critère d'acceptation de la tranche se joue par `npm run lustrie:mesure` (`projets/lustrie/mesure.ts`) : cinq graines au job `lustrie-recette` de `.github/workflows/ci.yml`, vingt au canari (`.github/workflows/canari.yml`).
