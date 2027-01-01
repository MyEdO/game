/**
 * La Tempête de Magie gonfle chaque Sort lancé sous elle, une fois la Surincantation du lanceur choisie. Le livre laisse au MJ la façon dont
 * ces effets s'appliquent : l'axe se tire parmi ceux que le Sort ouvre, à parts égales, et les 2d10 DR y vont tous. VDM 85 l.103-105
 */
import { distanceDeCombat } from '../monde/lineOfSight';
import type { Get, Set as SetFn } from '../flowTypes';
import type { JeuDuNoyau } from '../machinerieDuNoyau';
import type { IncantationEnCours } from '../pendings/incantation';
import type { SortJoue } from '../pendings/coup';
import type { Combatant } from '../../engine/types';
import { isMagicMissile } from '../../engine/magic';
import { overcastAxesFor, SANS_SURINCANTATION, type AxeDeLaTempete } from '../../engine/overcast';
import { surincantationDuLieu } from '../../engine/magicEnvironment';
import { entreeDEtapeDuSort, type EntreeDuJournal } from '../../engine/journal';
import { nomDe } from '../../engine/nom';
import { garanti } from '../../lib/garanti';
import { t as tr } from '../../i18n';
import { magieDuLieu } from '../magieDuLieu';
import { actorIn } from '../monde/combatants';
import { incantationEnCours, reglerLIncantation } from '../etapeDIncantation';
import { combatStakeRef } from '../../data/schemas/catalogue/enjeuDeCascade';
import { candidatesDeLIncantation, capaciteDeCibles, spellSightOf } from './ciblesDeSurincantation';
import { effectiveSpellOf } from './surincantation';
import { coutDuPasDeSurincantation } from '../../engine/testDeMagie';
import { pushDie } from '../etapesSansTest';

const axesDuSort = (sort: SortJoue, s: JeuDuNoyau): AxeDeLaTempete[] =>
  overcastAxesFor(sort, isMagicMissile(sort), s.catalogue).filter((axe) => axe !== 'option');

/** L'incantation de l'étape courante, son lanceur et son Sort. */
function enCours(s: JeuDuNoyau): { pc: IncantationEnCours; lanceur: Combatant; sort: SortJoue } {
  const pc = garanti(incantationEnCours(s), 'incantation', 'incantation sous la Tempête');
  const lanceur = garanti(actorIn(s, pc.casterId), pc.casterId, 'lanceur');
  return { pc, lanceur, sort: garanti(effectiveSpellOf(pc, lanceur, s.catalogue), pc.spellId, 'sort') };
}

/** Une Tempête doit-elle encore gonfler `sort`, que lance `lanceur` par `pc` ? VDM 85 l.103-105 */
export const surincantationDueALaTempete = (s: JeuDuNoyau, pc: IncantationEnCours, lanceur: Combatant, sort: SortJoue): boolean =>
  pc.tempete?.dr === undefined && !!surincantationDuLieu(sort, magieDuLieu(s, lanceur), s.catalogue) && axesDuSort(sort, s).length > 0;

/** Pousse le prochain dé de la Tempête sur le Sort `sort` de `lanceur` : son axe quand il en ouvre plusieurs, puis ses DR. VDM 85 l.103 */
export function pousserLaTempete(get: Get, set: SetFn, lanceur: Combatant, sort: SortJoue): void {
  const { catalogue } = get();
  const pc = garanti(incantationEnCours(get()), 'incantation', 'incantation sous la Tempête');
  const dice = garanti(surincantationDuLieu(sort, magieDuLieu(get(), lanceur), catalogue), sort.id, 'dés de la Tempête');
  const axes = axesDuSort(sort, get());
  const commun = { worldOwner: true, icon: 'magie/puissance', stake: combatStakeRef('surincantation-de-la-tempete', undefined, catalogue) } as const;
  if (!pc.tempete && axes.length > 1) {
    pushDie(set, { ...commun, id: `axeDeLaTempete-${lanceur.id}`, kind: 'axeDeLaTempete', label: tr('step.axeDeLaTempete'), spec: { n: 1, sides: axes.length } }, 'combat');
    return;
  }
  if (!pc.tempete) reglerLIncantation(set, { tempete: { axe: axes[0] } });
  pushDie(set, { ...commun, id: `drDeLaTempete-${lanceur.id}`, kind: 'drDeLaTempete', label: tr('step.drDeLaTempete'), spec: dice }, 'combat');
}

/** La Tempête gonfle l'axe de rang `de` du Sort en cours : le dé de ses DR suit. VDM 85 l.103 */
export function retenirLAxe(get: Get, set: SetFn, de: number): void {
  const { lanceur, sort } = enCours(get());
  reglerLIncantation(set, { tempete: { axe: garanti(axesDuSort(sort, get())[de - 1], sort.id, 'axe de Surincantation') } });
  pousserLaTempete(get, set, lanceur, sort);
}

/** Verse les `dr` DR de la Tempête à l'axe tiré du Sort en cours ; les cibles de plus sont les plus proches de la première. Rend ce qui s'en dit.
 *  VDM 85 l.103-105 ; LDB 47 l.15-17 */
export function gonflerLeSort(get: Get, set: SetFn, dr: number): EntreeDuJournal[] {
  const { pc, lanceur, sort } = enCours(get());
  const { catalogue, scene } = get();
  const { axe } = garanti(pc.tempete, pc.spellId, 'axe de la Tempête');
  const cout = coutDuPasDeSurincantation(lanceur, sort, catalogue), pas = Math.floor(dr / cout);
  const oc = pc.overcast ?? SANS_SURINCANTATION;
  const gonflee: IncantationEnCours = { ...pc, tempete: { axe, dr: pas * cout }, overcast: { ...oc, [axe]: oc[axe] + pas } };
  const premiere = actorIn(get(), pc.targetId);
  const deja = pc.extraTargetIds ?? [];
  const venues = axe !== 'targets' ? [] : candidatesDeLIncantation(get(), gonflee, lanceur, sort, spellSightOf(get)).filter((c) => !deja.includes(c.id))
    .map((c) => ({ id: c.id, ecart: premiere ? distanceDeCombat(scene, premiere, c, catalogue) : 0 })).sort((a, b) => a.ecart - b.ecart).map(({ id }) => id);
  const extraTargetIds = [...deja, ...venues].slice(0, Math.max(deja.length, capaciteDeCibles(sort, gonflee.overcast!.targets, lanceur, catalogue)));
  reglerLIncantation(set, { tempete: gonflee.tempete, overcast: gonflee.overcast, ...(axe === 'targets' ? { extraTargetIds } : {}) });
  return [entreeDEtapeDuSort({ etape: 'tempete', lanceur: { id: lanceur.id, nom: nomDe(lanceur) }, axe, dr: pas * cout })];
}
