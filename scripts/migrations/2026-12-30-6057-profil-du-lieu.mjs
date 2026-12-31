#!/usr/bin/env node
/**
 * MIGRATION (#6057) — `lieux-services.json` : la sorte qui montre le port du lieu, son marché ou l'auberge de sa scène le
 * dit par `profil`.
 *
 * ENTRÉES : `src/data/lieux-services.json` (la seule donnée lue et écrite).
 * REJOUABLE : une sorte qui porte `profil` reste telle. FAIL-FAST : une sorte absente arrête tout, avant écriture.
 *
 *   node scripts/migrations/2026-12-30-6057-profil-du-lieu.mjs
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { serializeDataset } from '../../src/data/schemas/serialize.ts';

const FICHIER = new URL('../../src/data/lieux-services.json', import.meta.url);
const PROFILS = ['port', 'marche', 'auberge'];

const sortes = JSON.parse(readFileSync(FICHIER, 'utf8'));
const absentes = PROFILS.filter((profil) => !sortes.some((s) => s.id === profil || s.profil === profil));
if (absentes.length) {
  console.error(`ARRÊT — aucune écriture : sorte absente pour ${absentes.join(', ')}`);
  process.exit(1);
}
const aPoser = PROFILS.filter((profil) => !sortes.some((s) => s.profil === profil));
if (aPoser.length) writeFileSync(FICHIER, serializeDataset(sortes.map((s) => (aPoser.includes(s.id) ? { ...s, profil: s.id } : s))));
console.log(`${aPoser.length} profil(s) posé(s).`);
