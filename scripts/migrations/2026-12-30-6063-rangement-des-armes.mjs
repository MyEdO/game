#!/usr/bin/env node
/**
 * MIGRATION (#6063) — `garde-robe.json` : où se dessine l'arme rangée à chaque emplacement (`armeRangee`).
 *
 * ENTRÉES : les valeurs que dessinait le pion, à l'identique.
 * REJOUABLE : une entrée qui porte déjà son champ reste telle, une entrée absente passe.
 *
 *   node scripts/migrations/2026-12-30-6063-rangement-des-armes.mjs
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { serializeDataset } from '../../src/data/schemas/serialize.ts';

const FICHIER = new URL('../../src/data/garde-robe.json', import.meta.url);
const RANGEES = {
  dos: ['dos', 'charge_dos', 'bandouliere'],
  gauche: ['ceinture_g', 'cuisse_g'],
  droite: ['ceinture_d', 'ceinture_avant', 'ceinture_avant_d', 'ceinture_arriere', 'cuisse_d'],
};

const valeurs = new Map(Object.entries(RANGEES).flatMap(([valeur, ids]) => ids.map((id) => [id, valeur])));
const entrees = JSON.parse(readFileSync(FICHIER, 'utf8'));
const aPoser = entrees.filter((e) => valeurs.has(e.id) && e.armeRangee === undefined);
if (aPoser.length) writeFileSync(FICHIER, serializeDataset(entrees.map((e) => (aPoser.includes(e) ? { ...e, armeRangee: valeurs.get(e.id) } : e))));
console.log(`garde-robe.json : ${aPoser.length} entrée(s) sous \`armeRangee\`.`);
