/**
 * Migration #7422 — les lieux magiques de L'Empire en Ruine ADRESSENT leur prose, et les deux manœuvres que
 * projettent des Traits du livre et de son Compagnon portent la ligne de leur Trait.
 *
 *   fichier                    avant                                   après
 *   `arcane-phenomena.json`    `desc` du lieu                          `descRef`, le bloc du livre qui la contient ;
 *                                                                      `source.note`, la ligne où il commence
 *   `maneuvers.json`           `source` sans `note`                    `source` du Trait qui la projette
 *
 * Entrées : les deux fichiers (écrits), `src/data/traits.json`, `Source/**`, `src/data/books.json`.
 *
 * `ADRESSES`, mesurée le 2026-12-23 : la plus petite unité du livre qui contient la prose du lieu, au lieu unique
 * qui la porte (`prouver`, `scripts/source/lieux.mjs`).
 *
 * Une preuve qui échoue, un fichier hors de son formatage (`serializeDataset`) : RIEN n'est écrit, sortie 1
 * nominative. IDEMPOTENT : un nœud adressé n'a plus de `desc`.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { prouver } from '../source/lieux.mjs';
import { serializeDataset } from '../../src/data/schemas/serialize.ts';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));

const bloc = (ch, sec, b = 0) => ({ ch, sec, secOcc: 1, b0: b, b1: b });

/** Lieu → la ligne du livre où commence son bloc. */
const LIGNES = { 'empreint-de-ghur': 7, 'empreint-d-ulgu': 47, 'empreint-de-chamon': 98, 'empreint-d-azyr': 196, 'empreint-de-shyish': 222, 'empreint-d-aqshy': 269, 'empreint-d-hysh': 323, 'empreint-de-ghyran': 385, 'empreint-de-dhar': 423, 'chateau-reiksguard': 15 };

export const ADRESSES = Object.freeze({
  'empreint-de-ghur': bloc('084', 'lieu-1-la-taniere-de-la-grande-bete'),
  'empreint-d-ulgu': bloc('084', 'lieu-2-les-ombres-du-desespoir'),
  'empreint-de-chamon': bloc('084', 'lieu-3-tentation'),
  'empreint-d-azyr': bloc('084', 'lieu-4-la-tempete'),
  'empreint-de-shyish': bloc('084', 'lieu-5-les-morts-furieux'),
  'empreint-d-aqshy': bloc('084', 'lieu-6-feu-et-horreur'),
  'empreint-d-hysh': bloc('084', 'lieu-7-la-fausse-prophetie'),
  'empreint-de-ghyran': bloc('084', 'lieu-8-le-bois-infernal'),
  'empreint-de-dhar': bloc('084', 'lieu-9-la-prison'),
  'chateau-reiksguard': bloc('040', 'chateau-reiksguard', 5),
});

/** Manœuvre → Trait qui la projette. */
export const TRAIT_DE_LA_MANOEUVRE = Object.freeze({
  'toucher-de-frenesie': 'declencheur-de-frenesie',
  'ouvrir-le-portail': 'portail-vivant',
});

/** Le nœud dont la prose est au livre : son adresse, et la ligne citée à sa `source`. */
const adresser = (noeud, descRef, note) => Object.fromEntries(Object.entries(noeud).map(([k, v]) => (
  k === 'desc' ? ['descRef', descRef] : k === 'source' ? [k, { ...v, note }] : [k, v])));

/** Les lieux adressés, leurs gestes et leurs échecs. */
export function adresserLesLieux(doc) {
  const echecs = [];
  let gestes = 0;
  const phenomena = doc.phenomena.map((p) => {
    if (!Object.hasOwn(ADRESSES, p.id) || p.desc === undefined) return p;
    const preuve = prouver(p, ADRESSES[p.id]);
    if (preuve.erreur) { echecs.push(preuve.erreur); return p; }
    gestes += 1;
    const note = `EER ${preuve.ref.ch} l.${LIGNES[p.id]}`;
    return adresser(p, preuve.ref, note);
  });
  return { doc: { ...doc, phenomena }, gestes, echecs };
}

/** Les manœuvres à la `source` de leur Trait. */
export function situerLesManoeuvres(doc, traits) {
  let gestes = 0;
  const situees = doc.map((m) => {
    if (!Object.hasOwn(TRAIT_DE_LA_MANOEUVRE, m.id)) return m;
    const { source } = traits.find((t) => t.id === TRAIT_DE_LA_MANOEUVRE[m.id]);
    if (JSON.stringify(m.source) === JSON.stringify(source)) return m;
    gestes += 1;
    return { ...m, source };
  });
  return { doc: situees, gestes, echecs: [] };
}

if (import.meta.main) {
  const lire = (fichier) => readFileSync(join(ROOT, 'src/data', fichier), 'utf8');
  const traits = JSON.parse(lire('traits.json'));
  const bilans = [['arcane-phenomena.json', adresserLesLieux], ['maneuvers.json', (doc) => situerLesManoeuvres(doc, traits)]].map(([fichier, migrer]) => {
    const brut = lire(fichier);
    const doc = JSON.parse(brut);
    const bilan = migrer(doc);
    if (brut !== serializeDataset(doc)) bilan.echecs.push(`${fichier} : forme non canonique`);
    return { fichier, ...bilan };
  });
  const echecs = bilans.flatMap((b) => b.echecs);
  if (echecs.length) {
    console.error(`ARRÊT — ${echecs.length} anomalie(s), AUCUNE écriture :`);
    for (const e of echecs) console.error(`  ${e}`);
    process.exit(1);
  }
  for (const b of bilans) {
    if (b.gestes) writeFileSync(join(ROOT, 'src/data', b.fichier), serializeDataset(b.doc), 'utf8');
    console.log(`${b.fichier} — ${b.gestes} geste(s)`);
  }
}
