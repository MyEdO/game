/**
 * Migration #1467 L1b V-P4 — `raceAppearance.json` : l'`id` devient un SLUG, l'ancien id devient le
 * `label`.
 *
 * MOTIF MESURÉ : les 21 races d'apparence portaient un `id` capitalisé en français (« Haut-Elfe »,
 * « Homme-bête », « Guerrier du Chaos »…) — un LIBELLÉ tenant lieu d'identité, et aucune entrée ne
 * portait de `label` (stock des structures, rôle « libellé », motif « clé absente », 21 entrées).
 * L'id passe au slug canonique et le libellé d'affichage prend le champ qui lui revient.
 *
 * SLUG : mécanique RECOPIÉE de `slugId` (`src/data/schemas/slug.ts:7-15`) — NFD + retrait des diacritiques,
 * minuscules, œ/æ, `[^a-z0-9]+` → `-`, tirets de bord retirés. Recopiée et non importée : une
 * migration ne dépend d'aucun module du jeu (le TS n'est pas exécutable ici).
 *
 * ENTRÉES : `src/data/raceAppearance.json` (la seule donnée lue et écrite).
 *
 * IDEMPOTENT / NO-OP TOLÉRANT À LA FORME : une entrée dont l'`id` est déjà son propre slug ET qui
 * porte un `label` est reconnue migrée ; rejouée sur l'état final, la migration n'écrit rien et sort 0.
 * FAIL-FAST : `id` absent/non-chaîne, `label` préexistant en désaccord avec l'id d'origine, slugs en
 * collision → rien n'est écrit, sortie 1.
 * FORMATAGE PRÉSERVÉ : le fichier est EXACTEMENT `JSON.stringify(doc, null, 2)` (vérifié avant
 * toute écriture — une forme non canonique fait sortir 1 plutôt que reflower le document en silence).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));

/** `slugId` de `src/data/schemas/slug.ts:7-15`, recopié à l'identique (mécanique, pas paraphrase). */
const slugId = (label) =>
  label
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/œ/g, 'oe').replace(/æ/g, 'ae')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

const echecs = [];

function lire(fichier) {
  const chemin = path.join(ROOT, fichier);
  const brut = fs.readFileSync(chemin, 'utf8');
  const data = JSON.parse(brut);
  if (JSON.stringify(data, null, 2) !== brut) {
    echecs.push(`${fichier} : FORME NON CANONIQUE (pas \`JSON.stringify(doc, null, 2)\`)`);
    return null;
  }
  return { fichier, chemin, brut, data };
}

const races = lire('src/data/raceAppearance.json');
if (echecs.length || !races) {
  console.error(`ARBITRAGE REQUIS — AUCUNE écriture :\n  ${echecs.join('\n  ')}`);
  process.exit(1);
}

const migres = [];
const dejaMigres = [];

const sortieRaces = races.data.map((e, i) => {
  if (typeof e?.id !== 'string' || !e.id) {
    echecs.push(`raceAppearance #${i} : \`id\` absent ou de forme inattendue ${JSON.stringify(e?.id)}`);
    return e;
  }
  const aLabel = typeof e.label === 'string' && e.label.length > 0;
  if (aLabel && e.id === slugId(e.label)) {
    // Déjà migrée : l'id EST le slug de son libellé.
    dejaMigres.push(e.id);
    return e;
  }
  if (aLabel) {
    echecs.push(`raceAppearance #${i} : \`label\` ${JSON.stringify(e.label)} préexistant en désaccord avec l'id ${JSON.stringify(e.id)} (slug attendu ${JSON.stringify(slugId(e.label))}) — arbitrage requis`);
    return e;
  }
  const ancien = e.id;
  const neuf = slugId(ancien);
  if (!neuf) {
    echecs.push(`raceAppearance #${i} : l'id ${JSON.stringify(ancien)} sluguerait en chaîne vide`);
    return e;
  }
  migres.push(`${ancien} → ${neuf}`);
  // `label` prend la place JUSTE APRÈS `id` ; l'ordre des autres champs est préservé.
  return Object.fromEntries(
    Object.entries(e).flatMap(([k, v]) => (k === 'id' ? [['id', neuf], ['label', ancien]] : [[k, v]])),
  );
});

const idsNeufs = sortieRaces.map((e) => e.id);
if (new Set(idsNeufs).size !== idsNeufs.length) echecs.push(`raceAppearance : ids en collision après slugging (${idsNeufs.join(', ')})`);

if (echecs.length) {
  console.error(`ARBITRAGE REQUIS — ${echecs.length} anomalie(s), AUCUNE écriture :`);
  for (const m of echecs) console.error(`  ${m}`);
  process.exit(1);
}

const out = JSON.stringify(sortieRaces, null, 2);
if (out !== races.brut) fs.writeFileSync(races.chemin, out, 'utf8');

// PREUVE post-écriture : chaque id est le slug de son label.
const apresRaces = JSON.parse(out);
const rouges = [];
for (const e of apresRaces) {
  if (typeof e.label !== 'string' || !e.label) rouges.push(`raceAppearance ${e.id} : \`label\` absent`);
  else if (e.id !== slugId(e.label)) rouges.push(`raceAppearance ${e.id} : id ≠ slugId(label ${JSON.stringify(e.label)})`);
}
if (rouges.length) {
  console.error(`VÉRIFICATION POST-ÉCRITURE ROUGE :\n  ${rouges.join('\n  ')}`);
  process.exit(1);
}

console.log(`raceAppearance.json — id capitalisé → slug + \`label\` : ${migres.length} ; déjà migrées (no-op) : ${dejaMigres.length}`);
for (const m of migres) console.log(`  ${m}`);
console.log(`raceAppearance.json : ${out !== races.brut ? 'réécrit' : 'INCHANGÉ'}`);
