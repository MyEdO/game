---
paths:
  - "projets/lustrie/**"
---

# Projet lustrie (`projets/lustrie/`)

- Contrat commun : `.claude/rules/projets.md`.
- Épique #7005 (label `projet:lustrie`).
- Ses outils : `npm run lustrie:construire` (la page de la colonie sous `dist/lustrie/`, et à côté d'elle celle de Skeggi et Pahuax, `skeggi-page.ts`, sous `dist/lustrie/skeggi/`, ignorées par git) et `npm run lustrie:recette` (le lot de `projets/lustrie/recette/lot.mjs` sur cette construction, dans le Chromium épinglé), joués par le job `lustrie-recette` de `.github/workflows/ci.yml`. `projets/lustrie/CATALOGUE.md` se régénère par `npx tsx projets/lustrie/catalogue.ts` dans le commit qui change le relais ou les sites ; l'équilibrage du premier départ se mesure par `projets/lustrie/equilibrage.mjs` (`EQUILIBRAGE.md`). Le critère d'acceptation de la tranche se joue par `npm run lustrie:mesure` (`projets/lustrie/mesure.ts`) : vingt graines au canari de chaque lundi (`.github/workflows/canari.yml`).
