#!/usr/bin/env node
/**
 * MIGRATION (#8093) — `arcane-phenomena.json` : retire les champs d'un phénomène que nulle règle jouée ne lit (`CHAMPS`), et `perRound` du
 * dé d'un modificateur, tiré à chaque Round partout où il figure. Le texte du phénomène garde ce qu'ils disaient. Le drapeau
 * `daemonsDoubled` devient `doubleLesInvocationsDe`, le Trait des créatures que ses Sorts appellent deux fois plus nombreuses, porté aussi
 * par le portail, qui vaut une faille ; la Surincantation de la Tempête reçoit son texte `maison`. VDM 85 l.103 ; VDM 87 l.63, l.69
 *
 * ENTRÉES : aucune. REJOUABLE : un phénomène qui n'a plus ces champs reste tel.
 *
 *   node scripts/migrations/2026-12-31-8093-champs-de-phenomene-sans-lecteur.mjs
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { serializeDataset } from '../../src/data/schemas/serialize.ts';

const CHEMIN = new URL('../../src/data/arcane-phenomena.json', import.meta.url);
const CHAMPS = ['singleWind', 'refractedWindsOnly', 'stonePropertySlots'];

const doc = JSON.parse(readFileSync(CHEMIN, 'utf8'));
let gestes = 0;
const DEMONIAQUE = { id: 'demoniaque' };
const AXE_AU_HASARD = 'Le livre laisse au MJ la façon dont ces DR s’appliquent au Sort, sans l’avantage obligé du lanceur : un seul axe les reçoit tous, tiré à parts égales parmi ceux que le Sort ouvre ; les cibles de plus sont les plus proches de la première.';
const FAILLES = ['faille-du-warp', 'portail-magique'];
const retirer = (objet, champ) => {
  if (!objet || !(champ in objet)) return;
  delete objet[champ];
  gestes += 1;
};
for (const phenomene of doc.phenomena) {
  retirer(phenomene, 'daemonsDoubled');
  if (FAILLES.includes(phenomene.id) && !phenomene.doubleLesInvocationsDe) {
    phenomene.doubleLesInvocationsDe = DEMONIAQUE;
    gestes += 1;
  }
  if (phenomene.overcastPerSpell && !phenomene.overcastPerSpell.maison) {
    phenomene.overcastPerSpell = { dice: phenomene.overcastPerSpell.dice, maison: AXE_AU_HASARD, source: phenomene.overcastPerSpell.source };
    gestes += 1;
  }
  for (const champ of CHAMPS) retirer(phenomene, champ);
  for (const { drDie } of phenomene.testMods ?? []) retirer(drDie, 'perRound');
}
if (gestes) writeFileSync(CHEMIN, serializeDataset(doc));
console.log(`arcane-phenomena.json : ${gestes} geste(s).`);
