/**
 * #4771 — une façade ne porte que ses ornements dessinés : les sortes `window-band`, `stone-entry` et `gable`, et le champ
 * `width`, que rien ne lit, quittent `architecture[].facades[].features` ; une façade sans ornement perd le champ.
 *
 * ENTRÉES : les `*-projet.json` de `projets/`. IDEMPOTENT ; FAIL-FAST avant toute écriture sur un formatage non canonique.
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const RACINE = fileURLToPath(new URL('../../', import.meta.url));
const canonique = (doc) => `${JSON.stringify(doc, null, 1)}\n`;
const SANS_DESSIN = new Set(['window-band', 'stone-entry', 'gable']);
const projets = execFileSync('git', ['ls-files', 'projets/*-projet.json'], { cwd: RACINE, encoding: 'utf8' }).split('\n').filter(Boolean);

const ecrits = [];
for (const nom of projets) {
  const chemin = `${RACINE}${nom}`;
  const texte = fs.readFileSync(chemin, 'utf8');
  const projet = JSON.parse(texte);
  if (canonique(projet) !== texte) throw new Error(`${nom} : formatage non canonique`);
  let retires = 0;
  let largeurs = 0;
  for (const facade of (projet.scenes ?? []).flatMap((s) => s.architecture ?? []).flatMap((c) => c.facades)) {
    if (!facade.features) continue;
    const gardes = facade.features.filter((f) => !SANS_DESSIN.has(f.kind));
    retires += facade.features.length - gardes.length;
    for (const f of gardes) if ('width' in f) { delete f.width; largeurs++; }
    if (gardes.length) facade.features = gardes;
    else delete facade.features;
  }
  const suite = canonique(projet);
  if (suite !== texte) ecrits.push([chemin, suite, `${nom} : ${retires} ornement(s) sans dessin, ${largeurs} largeur(s)`]);
}
for (const [chemin, texte, dit] of ecrits) { fs.writeFileSync(chemin, texte); console.log(dit); }
if (!ecrits.length) console.log('RIEN À FAIRE — aucun ornement sans dessin.');
