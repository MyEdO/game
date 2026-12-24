/**
 * LA CONDUITE D'UN VÉHICULE ATTELÉ en combat : sa coque garde cap et allure d'un Tour à l'autre (`Combatant.conduite`),
 * avance par le geste de qui le conduit (op `avancerLaCoque`) ou d'office au franchissement du Round
 * (`avancerLesCoquesLancees`), et reçoit de lui un virage, une accélération ou l'arrêt (op `conduire`). Le déplacement et
 * le virage sont ceux du navire posé (`avancerLeNavire`, `virerLeNavire`, `shipManeuver.ts`). SWC 05 l.31-43, l.101-105,
 * l.161 ; #7491
 */
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { isOutOfAction } from '../engine/conditions';
import { isVehicle } from '../engine/coque';
import { effectiveMovement } from '../engine/encumbrance';
import { casesDansLaPortee } from '../engine/grid';
import type { GameOp } from '../engine/ops';
import { rangeesDeRegle } from '../engine/reglesChiffrees';
import { METRES_PAR_POINT_DE_MOUVEMENT } from '../engine/seaNavigation';
import type { Combatant } from '../engine/types';
import { echelleDe } from '../geometry/grid';
import { DIR8_ORDER, rotateDir8 } from '../geometry/dir8';
import { t } from '../i18n';
import type { PlayerText } from '../i18n/playerText';
import { dataLabel } from '../data/schemas/dataLabel';
import { garanti } from '../lib/garanti';
import { touchActors } from './combatOrParty';
import type { BattleState } from './etat';
import type { Get, Set } from './flowTypes';
import { inBattleId } from './monde/combatants';
import { vehiculeDeBord } from './monde/shipPostes';
import { capEnCombat } from './planDeNavire';
import { pushChoice, surfaceOf } from './rollSeam';
import { viragesAdmis } from './shipManeuver';
import type { FragmentDeTables, PartDeTable } from './tablesPosees';

/** L'attelage en ligne de `coque` : toutes les bêtes qui y tiennent la station d'une de ses propulsions par des bêtes, en
 *  état et au nombre que le véhicule demande ; aucune sinon. SWC 05 l.161 ; EDOC 07 l.233-243 */
function attelageEnLigne({ combatants }: Pick<BattleState, 'combatants'>, coque: Combatant, cat: Catalogue): Combatant[] {
  for (const p of entreeDe('vehicles', coque.creatureId, cat)?.propulsions ?? []) {
    const station = entreeDe('propulsions', p.propulsion.id, cat)?.station?.id;
    if (!('betes' in p) || !station) continue;
    const betes = combatants.filter((c) => c.station === station && vehiculeDeBord(combatants, c, cat)?.id === coque.id);
    if (betes.length >= p.betes.min && betes.every((c) => !isOutOfAction(c, cat))) return betes;
  }
  return [];
}

/** L'attelage de `coque` peut-il la tirer (`attelageEnLigne`) ? SWC 05 l.161 */
export const attelageComplet = (battle: Pick<BattleState, 'combatants'>, coque: Combatant, cat: Catalogue): boolean =>
  attelageEnLigne(battle, coque, cat).length > 0;

/** L'allure la plus haute de `coque`, en points de Mouvement : deux fois celui de sa bête la plus lente (`maison`,
 *  `conduite-de-coque`), nulle sans attelage en ligne. */
const allureMaximale = (battle: Pick<BattleState, 'combatants'>, coque: Combatant, cat: Catalogue): number => {
  const betes = attelageEnLigne(battle, coque, cat);
  return betes.length ? 2 * Math.min(...betes.map((c) => effectiveMovement(c, cat))) : 0;
};

/** Les cases que `coque` parcourt à l'allure `allure`. SWC 05 l.33 */
const casesDeLAllure = (get: Get, allure: number): number =>
  casesDansLaPortee(METRES_PAR_POINT_DE_MOUVEMENT * allure, echelleDe(get().scene));

/** `coque` avance de son allure une fois par Round, le long de son cap ; ce qui l'arrête, ou un attelage incomplet, la laisse à
 *  l'arrêt (`maison`). SWC 05 l.101-105, l.161 */
function avancer(get: Get, set: Set, coque: Combatant): void {
  const { battle, catalogue: cat } = get();
  if (!battle || coque.conduite?.avanceAuRound === battle.round) return;
  const allure = Math.min(coque.conduite?.allure ?? 0, allureMaximale(battle, coque, cat));
  const cases = casesDeLAllure(get, allure);
  const parcourues = cases > 0 ? get().avancerLeNavire(coque.id, cases) : 0;
  coque.conduite = { allure: parcourues < cases ? 0 : allure, avanceAuRound: battle.round };
  set(touchActors(get()));
}

/** Le véhicule où `conducteur` tient une station avance (op `avancerLaCoque`). SWC 05 l.103-105 */
export function avancerLaCoque(get: Get, set: Set, conducteur: Combatant): void {
  const { battle, catalogue: cat } = get();
  const coque = battle && vehiculeDeBord(battle.combatants, conducteur, cat);
  if (coque) avancer(get, set, coque);
}

/** Au franchissement du Round, chaque coque lancée qui n'a pas avancé avance d'office (moment `maison`). SWC 05 l.101 */
export function avancerLesCoquesLancees(get: Get, set: Set): void {
  for (const { id } of (get().battle?.combatants ?? []).filter((c) => isVehicle(c) && !!c.conduite?.allure)) {
    const battle = get().battle;
    const coque = battle && !battle.over ? inBattleId(battle, id) : undefined;
    if (coque) avancer(get, set, coque);
  }
}

/** Ce qu'un conducteur change, en clé d'option : l'allure voulue, 0 pour l'arrêt, ou le virage en crans d'octant signés. */
type Changement = `${'allure' | 'virage'}:${number}`;
const ARRET: Changement = 'allure:0';

/** Les changements que l'op `conduire` ouvre au conducteur de `coque` : les bandes au-dessus
 *  de son allure jusqu'au maximum de l'attelage, les virages admis par sa pose (`viragesAdmis`), l'arrêt d'un véhicule lancé. */
function changementsOuverts(get: Get, coque: Combatant, op: Extract<GameOp, { op: 'conduire' }>): { key: Changement; label: PlayerText }[] {
  const etat = get(), cat = etat.catalogue, battle = garanti(etat.battle, coque.id, 'combat du véhicule conduit');
  const allure = coque.conduite?.allure ?? 0, maximum = allureMaximale(battle, coque, cat), cap = capEnCombat(etat, coque.id);
  if (!maximum) return [];
  const bandes = op.allure ? rangeesDeRegle('conduite-de-coque', cat).map((r, i, toutes) => ({
    label: r.label, des: garanti(r.seuil, r.id, 'seuil de la bande d’allure'), haut: Math.min(maximum, (toutes[i + 1]?.seuil ?? Infinity) - 1),
  })).filter((b) => b.des <= maximum && b.haut > allure) : [];
  const degres = (n: number): number => Math.abs(n) * 360 / DIR8_ORDER.length;
  const virages = cap && op.virage ? viragesAdmis(etat.scene, coque.id, cat).filter((n) => n !== 0 && degres(n) <= op.virage!) : [];
  return [
    ...bandes.map((b) => ({ key: `allure:${b.haut}` as const, label: t('opt.conduite.accelerer', { bande: b.label, distance: t('distance.metres', { m: METRES_PAR_POINT_DE_MOUVEMENT * b.haut }) }) })),
    ...virages.map((n) => ({ key: `virage:${n}` as const, label: t('opt.conduite.virage', { n: degres(n), cap: t(`incantation.direction.${rotateDir8(cap!, n)}`) }) })),
    ...(op.arret && allure > 0 ? [{ key: ARRET, label: t('opt.conduite.arret') }] : []),
  ];
}

/** Applique `changement` à `coque`. SWC 05 l.105 */
function changer(get: Get, set: Set, coque: Combatant, changement: Changement): void {
  const [quoi, valeur] = changement.split(':');
  if (quoi === 'virage') return get().virerLeNavire(coque.id, Number(valeur));
  coque.conduite = { ...coque.conduite, allure: Number(valeur) };
  set(touchActors(get()));
}

/** `conducteur` change une chose à la conduite de son véhicule (op `conduire`) : à une étape quand plusieurs s'ouvrent à un
 *  porteur surfacé (`surfaceOf`), et rend `true`, la suite attendant son choix ; d'office sinon, l'arrêt d'abord.
 *  SWC 05 l.105 */
export function conduire(get: Get, set: Set, conducteur: Combatant, op: Extract<GameOp, { op: 'conduire' }>): boolean {
  const { battle, catalogue: cat } = get();
  const coque = battle && vehiculeDeBord(battle.combatants, conducteur, cat);
  const ouverts = coque ? changementsOuverts(get, coque, op) : [];
  if (!coque || !ouverts.length) return false;
  const dOffice = ouverts.find((o) => o.key === ARRET) ?? ouverts[0];
  if (ouverts.length === 1 || !surfaceOf(get, conducteur.id)) {
    changer(get, set, coque, dOffice.key);
    return false;
  }
  pushChoice(set, (i) => ({
    id: `conduite-${conducteur.id}-${i}`, kind: 'conduite', actorId: conducteur.id, icon: 'voyage/fer-a-cheval',
    label: dataLabel(coque.label), options: ouverts, defaultChoice: dOffice.key,
    stakeRule: { category: 'regles', id: 'conduite-de-coque' }, meta: { differeLaSuite: true },
  }));
  return true;
}

/** Les genres d'étape que ce module déclare (table `appliers`). */
export const GENRES_D_ETAPE = ['conduite'] as const;

/** Les tables que ce module déclare au jeu (`noyau/tablesDuJeu.ts`). */
export const TABLES = {
  appliers: {
    conduite: (get, set, step, conducteur) => {
      const { battle, catalogue: cat } = get();
      const coque = battle && conducteur && vehiculeDeBord(battle.combatants, conducteur, cat);
      if (coque && step.chosen) changer(get, set, coque, step.chosen as Changement);
    },
  } satisfies PartDeTable<'appliers', typeof GENRES_D_ETAPE>,
} satisfies FragmentDeTables;
