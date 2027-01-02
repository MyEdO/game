/** LES JAUGES DE CAMPAGNE (`jauges.json`, porteur `campagne`) : chaque compagnie tient les siennes, que l'op `jaugeDeCampagne`
 *  déplace, qu'une Condition lit (`MondeEnLecture.jauges`) et dont le palier donne ses passifs à ses membres.
 *  EER 007 l.226-240 ; EERC 109 ; MyEdO/game#7486 */
import type { EtatObserve, Jeu } from './etat';
import type { Get, Set } from './flowTypes';
import type { IdDeCompagnie } from './designations';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { entreeDeSansObjet, type EntreeDuJournal, type SourceDuFait } from '../engine/journal';
import type { Formula } from '../engine/ops/formules';
import type { PassiveMod } from '../engine/ops/passifs';
import { catalogueDu } from '../engine/catalogueDu';
import { totalDuDe } from '../engine/dice';
import { jouerLOpDeJauge } from '../engine/faitsDeJauge';
import { nomDe } from '../engine/nom';
import { passifsDesJaugesDeCampagne, type JaugesPortees } from '../engine/jauges';
import { dataLabel } from '../data/schemas/dataLabel';
import { garanti } from '../lib/garanti';
import { avecLaCompagnie, compagnieParId, effectifDeLaCompagnie } from './compagnies';
import { memoireDeLaCompagnie } from './partDesCles';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';

/** Les jauges de campagne que tient la compagnie `id`. PUR. */
export const jaugesDeLaCompagnie = (s: Pick<Jeu, 'jauges' | 'compagnies' | 'compagnieDuGroupe'>, id: IdDeCompagnie): JaugesPortees =>
  (id === s.compagnieDuGroupe ? s.jauges : compagnieParId(s, id)?.memoire?.jauges ?? {});

/** Les compagnies de `s`, celle `id` hors du groupe tenant `jauges`. */
const avecLesJauges = (s: Pick<Jeu, 'compagnies' | 'gameTime'>, id: IdDeCompagnie, jauges: JaugesPortees, cat: Catalogue = catalogueDuProcessus()): Jeu['compagnies'] =>
  avecLaCompagnie(s.compagnies, id, (c) => ({ ...c, memoire: { ...memoireDeLaCompagnie(s, id, cat), jauges } }));

/** Les jauges de la partie et les compagnies de `s` quand `entrante` y devient celle du groupe : l'ancienne reprend celles de la partie. PUR. */
export const jaugesALaBascule = (s: Pick<Jeu, 'jauges' | 'compagnies' | 'compagnieDuGroupe' | 'gameTime'>, entrante: IdDeCompagnie, cat: Catalogue = catalogueDuProcessus()): Pick<Jeu, 'jauges' | 'compagnies'> => ({
  jauges: jaugesDeLaCompagnie(s, entrante),
  compagnies: Object.keys(s.jauges).length ? avecLesJauges(s, s.compagnieDuGroupe, s.jauges, cat) : s.compagnies,
});

/** Joue l'op `o` sur les jauges de la compagnie `id` ; `valeurDe` rend la valeur de sa Formule, ses dés déjà tombés. */
export function jouerLaJaugeDeCampagne(get: Get, set: Set, { jauge, delta, score, facteur }: Extract<GameOp, { op: 'jaugeDeCampagne' }>, id: IdDeCompagnie, valeurDe: (f: Formula) => number, source?: SourceDuFait): EntreeDuJournal[] {
  const s = get();
  const { label } = garanti(compagnieParId(s, id), id, 'compagnie de la jauge');
  const porteur = { id, camp: 'groupe' as const, label: dataLabel(label, id) };
  const op = facteur ? { op: 'jauge' as const, jauge, facteur } : score !== undefined ? { op: 'jauge' as const, jauge, score } : { op: 'jauge' as const, jauge, delta: garanti(delta, jauge.id, 'variation de la jauge') };
  const { portees, entrees, sansObjet } = jouerLOpDeJauge(porteur, jaugesDeLaCompagnie(s, id), op, { lancer: (de) => totalDuDe(de, 0), valeurDe, source, cat: catalogueDu(s) });
  set(id === s.compagnieDuGroupe ? { jauges: portees } : { compagnies: avecLesJauges(s, id, portees, s.catalogue) });
  return sansObjet ? [entreeDeSansObjet(nomDe(porteur), sansObjet)] : entrees;
}

/** Les passifs que ses jauges de campagne donnent à chaque membre d'une compagnie, par id. EER 007 l.226-240 */
export function passifsDeLaCampagne(s: EtatObserve & Partial<CatalogueDeLaPartie>): Map<string, PassiveMod[]> {
  const cat = catalogueDu(s);
  return new Map(s.compagnies.flatMap(({ id }) => {
    const passifs = passifsDesJaugesDeCampagne(jaugesDeLaCompagnie(s, id), cat);
    return passifs.length ? effectifDeLaCompagnie(s, id).map((h) => [h.id, structuredClone(passifs)] as const) : [];
  }));
}
