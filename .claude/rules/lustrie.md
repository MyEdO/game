---
paths:
  - "projets/lustrie/**"
---

# Projet lustrie (`projets/lustrie/`)

- Contrat commun : `.claude/rules/projets.md`.
- Épique #7005 (label `projet:lustrie`).
- Ses outils : `npm run lustrie:construire` (la page de la partie, `skeggi-page.ts`, sous `dist/lustrie/`, ignorée par git), jouée par `projets/lustrie/suites/skeggi-page.test.ts`. Le critère d'acceptation de la tranche se joue par `npm run lustrie:mesure` (`projets/lustrie/mesure.ts`) : vingt graines au canari de chaque lundi (`.github/workflows/canari.yml`). L'équilibre de la Concession se mesure par `npm run lustrie:concession` (`projets/lustrie/mesureDeLaConcession.ts`), à la main.
