/**
 * Migration #6623 — l'équipement des plans de carrière aux niveaux 2 à 4 (valeur maison #5600, arbitrage #5601).
 *
 * FORME D'AVANT : un plan de `plans-de-carriere.json` sans clé de niveau dans `equipement` pour un niveau de 2 à 4 ; son
 * texte `maison` ne nomme pas d'équipement à ce niveau.
 * FORME D'APRÈS : le niveau reçoit les objets du catalogue de `AJOUTS`, dans l'ordre d'achat, et le segment « Niveau N : … »
 * du texte `maison` se clôt par « ; équipement : … », chaque objet sous le libellé de sa fiche (`trappings.json`).
 *
 * ENTRÉES : écrite — `src/data/plans-de-carriere.json` ; lue — `src/data/trappings.json` (libellés).
 * FORME D'AVANT SEULE (`scripts/migrations/lib/formeDAvant.mjs`) : un plan absent, un niveau qui porte déjà une clé dans
 * `equipement`, un niveau dont un objet est absent du catalogue, ou dont le segment « Niveau N » du texte `maison` est
 * introuvable ou nomme déjà un équipement, est laissé tel quel, sans faute.
 * FAIL-FAST — avant toute écriture, sortie 1 : un fichier hors de son formatage.
 * IDEMPOTENT : rejouée sur l'état final, aucun geste n'est à faire et rien ne s'écrit.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { serializeDataset } from '../../src/data/schemas/serialize.ts';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const REL = 'src/data/plans-de-carriere.json';
const TRAPPINGS = 'src/data/trappings.json';

/** Par plan, par niveau, les ids des objets ajoutés, dans l'ordre d'achat. */
const AJOUTS = {
  alchimiste: { 4: ['robe-de-sorcier-elaboree', 'coiffe-de-mailles'] },
  chamane: { 4: ['robe-de-sorcier-elaboree', 'jambieres-en-cuir'] },
  chasseur: { 4: ['plastron-de-cuir', 'calotte-de-cuir', 'tente'] },
  'chasseur-de-primes': { 4: ['arbalete-lourde', 'coiffe-de-mailles', 'chausses-de-mailles'] },
  druide: {
    2: ['robe-de-sorcier-fonctionnelle', 'outils-professionnels-herboriste'],
    3: ['robe-de-sorcier-ordinaire', 'cataplasme-de-guerison'],
    4: ['robe-de-sorcier-elaboree', 'livre-magie'],
  },
  duelliste: { 3: ['fleuret', 'veste-de-cuir'], 4: ['pistolet', 'costume-de-cour'] },
  hierophante: {
    2: ['robe-de-sorcier-fonctionnelle', 'lanterne'],
    3: ['robe-de-sorcier-ordinaire', 'arme-simple'],
    4: ['robe-de-sorcier-elaboree', 'livre-magie'],
  },
  ingenieur: { 4: ['arquebus-a-repetition', 'plastron-de-cuir'] },
  'joueur-d-epee': { 3: ['cotte-de-mailles'], 4: ['chausses-de-mailles', 'coiffe-de-mailles'] },
  medecin: { 3: ['livre-medecine', 'necessaire-antipoison'], 4: ['costume-de-cour', 'potion-de-vitalite'] },
  nonne: { 3: ['livre-religion', 'veste-de-cuir'], 4: ['outils-professionnels-herboriste', 'potion-de-guerison'] },
  'pretre-guerrier': { 3: ['heaume', 'brassards'], 4: ['jambieres-d-acier', 'bouclier-grand'] },
  pyromancien: { 3: ['robe-de-sorcier-ordinaire'], 4: ['robe-de-sorcier-elaboree', 'livre-magie'] },
  ratier: { 4: ['poison-a-rats', 'plastron-de-cuir', 'calotte-de-cuir'] },
  repurgateur: { 4: ['pistolet', 'costume-de-cour', 'coiffe-de-mailles'] },
  soldat: { 3: ['cotte-de-mailles', 'chausses-de-mailles'], 4: ['brassards', 'jambieres-d-acier', 'carte'] },
  spirite: { 3: ['robe-de-sorcier-ordinaire'], 4: ['robe-de-sorcier-elaboree', 'livre-magie'] },
  tueur: { 3: ['hache-de-lancer'], 4: ['hache-de-lancer'] },
  voleur: { 4: ['grappin', 'masque', 'cape'] },
};

const arreter = (raison) => {
  console.error(`ARRÊT — rien n'est écrit : ${raison}`);
  process.exit(1);
};
const lireCanonique = (rel) => {
  const texte = fs.readFileSync(path.join(ROOT, rel), 'utf8');
  if (serializeDataset(JSON.parse(texte)) !== texte) arreter(`${rel} : formatage non canonique`);
  return JSON.parse(texte);
};

const plans = lireCanonique(REL);
const labels = new Map(lireCanonique(TRAPPINGS).map((t) => [t.id, t.label]));
/** « A », « A et B », « A, B et C ». */
const enumerer = (mots) => (mots.length < 2 ? mots.join('') : `${mots.slice(0, -1).join(', ')} et ${mots.at(-1)}`);

let gestes = 0;
for (const [id, niveaux] of Object.entries(AJOUTS)) {
  const plan = plans.find((p) => p.id === id);
  if (!plan) continue;
  for (const [niveau, ids] of Object.entries(niveaux)) {
    if (plan.equipement[niveau] !== undefined) continue;
    const noms = ids.map((o) => labels.get(o));
    if (noms.some((n) => n === undefined)) continue;
    const segment = new RegExp(`(Niveau ${niveau} : (?:(?!Niveau \\d).)*?)(\\. (?:Niveau ${Number(niveau) + 1} :|#))`, 's');
    const trouve = plan.maison.match(segment);
    if (!trouve || trouve[1].includes('équipement :')) continue;
    plan.maison = plan.maison.replace(segment, `$1 ; équipement : ${enumerer(noms)}$2`);
    plan.equipement[niveau] = ids.map((o) => ({ id: o }));
    gestes++;
  }
  plan.equipement = Object.fromEntries(Object.entries(plan.equipement).sort(([a], [b]) => Number(a) - Number(b)));
}
if (gestes) fs.writeFileSync(path.join(ROOT, REL), serializeDataset(plans));
console.log(`migration 6623 equipement-des-plans : ${gestes} geste(s).`);
