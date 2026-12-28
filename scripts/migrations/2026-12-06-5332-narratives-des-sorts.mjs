/**
 * Migration #5332 / #6026 — les ops `narrative` des Sorts (`src/data/spells.json`) : plus aucune ne renvoie le joueur à
 * un « arbitrage MJ » (règle 7 d'`AGENTS.md`), plus aucune ne paraphrase sa prose (règle 5), et chaque clause que le
 * vocabulaire sait jouer devient des ops ou des nœuds de Flow (#6026).
 *
 * POURQUOI : 291 Sorts affichaient au journal une prose maison qui renvoyait à un MJ absent, et 352 ops `narrative`
 * paraphrasaient leur `desc`. Chaque op a été triée au Source, Sort par Sort (13 lots, jugés) : clause jouée par le
 * vocabulaire ; valeur que le texte laisse ouverte, tranchée en valeur `maison` ; clause que le vocabulaire ne porte pas,
 * gardée en `narrative` VERBATIM (manque inscrit à son ticket) ; prose sans mécanique, verbatim ou retirée.
 *
 * ENTRÉE DE CONVERSION : `scripts/migrations/entrees/2026-12-06-5332-narratives-des-sorts.json`, une décision par Sort :
 * `{ id, avant, apres }`. `apres` porte les champs réécrits à leur forme d'après (`effects`, `variants`, `maison`, `desc`
 * et, pour un défaut relevé au passage, un champ de résolution ; `null` = champ retiré), `avant` l'empreinte (`sha256`, 16 hex) de ces mêmes
 * champs à leur forme d'avant (`empreinte`, champ absent = `null`).
 *
 * GARDE D'ENTRÉE : un fichier hors de son formatage (`serializeDataset`), ou un Sort qui n'est ni à sa forme d'avant
 * (empreinte) ni à celle d'après : ARRÊT nominatif (exit 1), AUCUNE écriture. Un Sort retiré du corpus depuis : rien à
 * migrer (#3080). Un Sort qui adresse sa prose (`descRef`, #7554) n'a pas de `desc` à comparer, sa variante
 * non plus.
 * IDEMPOTENT : un Sort déjà à sa forme d'après est laissé intact ; rejouée sur l'arbre migré, 0 geste, rien ne s'écrit.
 *
 * MÊME CLASSE hors des Sorts : les Chansons de marin (`src/data/sea-shanties.json`) perdent leur champ `note`, une glose
 * maison qui renvoyait à un « arbitrage MJ » (la `desc` verbatim dit déjà la clause), et le Sel sacré
 * (`src/data/trappings.json`) troque sa narrative paraphrasée pour sa phrase verbatim (MDG 83). Mêmes gardes.
 */
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { isDeepStrictEqual } from 'node:util';
import { serializeDataset } from '../../src/data/schemas/serialize.ts';

const CIBLE = fileURLToPath(new URL('../../src/data/spells.json', import.meta.url));
const CHANSONS = fileURLToPath(new URL('../../src/data/sea-shanties.json', import.meta.url));
const TRAPPINGS = fileURLToPath(new URL('../../src/data/trappings.json', import.meta.url));
const SEL_SACRE_AVANT = /choisir UN usage, arbitrage MJ\.$/;
const SEL_SACRE_APRES = "Manann n'est jamais prévisible. Le sel sacré a 50 % de chances de fonctionner quand il est utilisé pour produire les effets suivants :";
const ENTREE = fileURLToPath(new URL('./entrees/2026-12-06-5332-narratives-des-sorts.json', import.meta.url));

/** Empreinte des champs `cles` de `s`, dans l'ordre de `cles`. */
const empreinte = (s, cles) =>
  createHash('sha256').update(JSON.stringify(cles.map((k) => s[k] ?? null))).digest('hex').slice(0, 16);

/** La valeur `v` d'un champ, sans la prose des variantes que `porte`, la valeur au corpus, adresse au livre. */
const sansProseAdressee = (v, porte) => (Array.isArray(v) && Array.isArray(porte)
  ? v.map((x, i) => (porte[i]?.descRef === undefined ? x : { ...x, desc: undefined, descRef: undefined }))
  : v ?? null);

const brut = readFileSync(CIBLE, 'utf8');
const doc = JSON.parse(brut);
const decisions = JSON.parse(readFileSync(ENTREE, 'utf8'));
const arrets = [];
if (brut !== serializeDataset(doc)) arrets.push('spells.json : formatage non canonique');
let gestes = 0;
for (const { id, avant, apres } of decisions) {
  const s = doc.find((e) => e.id === id);
  if (!s) continue;
  const cles = Object.keys(apres).filter((k) => k !== 'desc' || s.descRef === undefined);
  if (cles.every((k) => isDeepStrictEqual(sansProseAdressee(s[k], s[k]), sansProseAdressee(apres[k], s[k])))) continue;
  if (empreinte(s, cles) !== avant) { arrets.push(`${id} : ni la forme d'avant ni celle d'après`); continue; }
  for (const k of cles) if (apres[k] === null) delete s[k]; else s[k] = apres[k];
  gestes += 1;
}

const brutChansons = readFileSync(CHANSONS, 'utf8');
const chansons = JSON.parse(brutChansons);
if (brutChansons !== serializeDataset(chansons)) arrets.push('sea-shanties.json : formatage non canonique');
const avecNote = chansons.filter((c) => c.note !== undefined);
for (const c of avecNote) delete c.note;

const brutTrappings = readFileSync(TRAPPINGS, 'utf8');
const trappings = JSON.parse(brutTrappings);
if (brutTrappings !== serializeDataset(trappings)) arrets.push('trappings.json : formatage non canonique');
const selSacre = trappings.find((t) => t.id === 'sel-sacre')?.consumable?.effet?.ops?.find((o) => o.op === 'narrative');
const selAMigrer = selSacre !== undefined && (selSacre.texte ?? selSacre.text) !== SEL_SACRE_APRES;
if (selAMigrer && !SEL_SACRE_AVANT.test(selSacre.text)) arrets.push('sel-sacre : ni la forme d\'avant ni celle d\'après');
if (selAMigrer) selSacre.text = SEL_SACRE_APRES;

if (arrets.length) {
  console.error(`ARRÊT — ${arrets.length} anomalie(s), AUCUNE écriture :`);
  for (const a of arrets) console.error(`  ${a}`);
  process.exit(1);
}
if (gestes) writeFileSync(CIBLE, serializeDataset(doc), 'utf8');
if (avecNote.length) writeFileSync(CHANSONS, serializeDataset(chansons), 'utf8');
if (selAMigrer) writeFileSync(TRAPPINGS, serializeDataset(trappings), 'utf8');
console.log(`migration 5332 (narratives) : ${gestes} Sort(s), ${avecNote.length} Chanson(s), ${selAMigrer ? 1 : 0} trapping.`);
