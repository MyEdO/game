/**
 * Migration #6622 — les sorts inclus aux Talents de lanceur des plans de carrière (valeur maison #5600).
 *
 * FORME D'AVANT : les plans `nonne` et `pretre-guerrier` de `plans-de-carriere.json` nomment au niveau 2 de `sorts` les
 * six Miracles de `MIRACLES_FIXES`, et leur texte `maison` les cite (« ; sorts : … ») ; les six plans de sorcier de
 * `SORCIERS` prennent au niveau 1 de `talents` la seule Harmonisation aethyrique, que leur texte `maison` nomme seule.
 * FORME D'APRÈS : les deux plans de prêtre ne nomment plus de sort (`sorts` retiré, vide), ni leur texte ; chaque plan de
 * sorcier prend au niveau 1 Harmonisation aethyrique puis Magie mineure, que son texte nomme. Les sorts inclus à 0 PX
 * s'achètent par le plan après le Talent qui les ouvre (`sortsInclus`, `src/noyau/monde/planDuNiveau.ts`).
 *
 * ENTRÉES : écrite — `src/data/plans-de-carriere.json`.
 * FORME D'AVANT SEULE (`scripts/migrations/lib/formeDAvant.mjs`) : un plan absent, un niveau absent, un niveau qui ne
 * porte pas exactement la forme d'avant, ou un texte `maison` qui ne la cite pas, est laissé tel quel, sans faute.
 * FAIL-FAST — avant toute écriture, sortie 1 : un fichier hors de son formatage.
 * IDEMPOTENT : rejouée sur l'état final, aucun geste n'est à faire et rien ne s'écrit.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { serializeDataset } from '../../src/data/schemas/serialize.ts';
import { porteLaTranche } from './lib/formeDAvant.mjs';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const REL = 'src/data/plans-de-carriere.json';

/** Les plans de prêtre et les six Miracles de leur niveau 2, tels que le texte `maison` les cite. */
const PRETRES = ['nonne', 'pretre-guerrier'];
const MIRACLES_FIXES = [
  'larmes-de-shallya', 'comete-a-deux-queues', 'marteau-ardent-de-sigmar', 'jugement-du-roi-de-la-neige', 'hurlement-du-loup', 'devotion-de-la-vierge-guerriere',
].map((id) => ({ id }));
const CITATION_DES_MIRACLES = ' ; sorts : Larmes de Shallya, Comète à Deux Queues, Marteau ardent de Sigmar, Jugement du Roi de la neige, Hurlement du loup et Dévotion de la Vierge Guerrière';

/** Les plans de sorcier, leur niveau 1 avant et après, et la citation de ce niveau au texte `maison`. */
const SORCIERS = ['alchimiste', 'chamane', 'druide', 'hierophante', 'pyromancien', 'spirite'];
const TALENTS_AVANT = [{ id: 'harmonisation-aethyrique' }];
const TALENTS_APRES = [{ id: 'harmonisation-aethyrique' }, { id: 'magie-mineure' }];
const [NIVEAU_1_AVANT, NIVEAU_1_APRES] = ['Niveau 1 : Harmonisation aethyrique ;', 'Niveau 1 : Harmonisation aethyrique et Magie mineure ;'];

const arreter = (raison) => {
  console.error(`ARRÊT — rien n'est écrit : ${raison}`);
  process.exit(1);
};
const texte = fs.readFileSync(path.join(ROOT, REL), 'utf8');
if (serializeDataset(JSON.parse(texte)) !== texte) arreter(`${REL} : formatage non canonique`);
const plans = JSON.parse(texte);

let gestes = 0;
for (const plan of plans.filter((p) => PRETRES.includes(p.id))) {
  if (!porteLaTranche(plan.sorts, { 2: MIRACLES_FIXES }) || !plan.maison.includes(CITATION_DES_MIRACLES)) continue;
  delete plan.sorts['2'];
  if (!Object.keys(plan.sorts).length) delete plan.sorts;
  plan.maison = plan.maison.replace(CITATION_DES_MIRACLES, '');
  gestes++;
}
for (const plan of plans.filter((p) => SORCIERS.includes(p.id))) {
  if (!porteLaTranche(plan.talents, { 1: TALENTS_AVANT }) || !plan.maison.includes(NIVEAU_1_AVANT)) continue;
  plan.talents['1'] = TALENTS_APRES;
  plan.maison = plan.maison.replace(NIVEAU_1_AVANT, NIVEAU_1_APRES);
  gestes++;
}
if (gestes) fs.writeFileSync(path.join(ROOT, REL), serializeDataset(plans));
console.log(`migration 6622 sorts-inclus-des-plans : ${gestes} geste(s).`);
