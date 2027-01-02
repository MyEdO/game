/**
 * LA MANŒUVRE D'UN NAVIRE en étape de la cascade : le Test d'équipage d'un bateau, ou le pilotage d'un aéronef, dont la pointe
 * de vitesse demande un Test ; son virage et sa distance se règlent à sa fenêtre. MDG 61 l.13-39 ; MDG 72 l.9 ;
 * DPG 28 l.19-21 ; DPG 29 l.52-58
 */
import { stakeRef } from '../../data/schemas/catalogue/enjeuDeCascade';
import { refLabel } from '../../data/schemas/catalogue/libelles';
import { estUnAeronef, navigationAerienne } from '../../engine/airNavigation';
import { catalogueDu } from '../../engine/catalogueDu';
import { voieEnVigueur } from '../../engine/coque';
import { difficulteDuRole } from '../../engine/crewMorale';
import type { DiceSpec } from '../../engine/dice';
import { nomDe } from '../../engine/nom';
import { drDuCritiqueDeNavire, lignesDeLaBarre } from '../../engine/shipCritical';
import { peutTenter, refusNePeutTenter } from '../../engine/skills';
import type { Combatant, Difficulty } from '../../engine/types';
import { echelleDe, sceneMetresPerTile } from '../../geometry/grid';
import { t as tr } from '../../i18n';
import { garanti } from '../../lib/garanti';
import { prendreLeMouvementDuPilote } from '../altitudeDuVol';
import { rangeesDEquipage } from '../bandeDEquipage';
import { bus, EVT } from '../bus';
import { poserLaCourante, reposerLaCourante } from '../jetDeLEtape';
import { evDuGeste, journaliser } from '../combatLog';
import { rompreAuTestManque } from '../critiqueDeNavire';
import type { Jeu } from '../etat';
import type { Get, Set as SetFn } from '../flowTypes';
import { libelleDuReglage } from '../libelles';
import type { CatalogueDeLaPartie } from '../machinerieDuNoyau';
import { inBattleId } from '../monde/combatants';
import { estAuMonde, type CascadeStep } from '../pendings/cascade';
import type { CascadeStepMeta } from '../pendings/metaDEtape';
import { gesteDuReglage, type ChoixNomme, type QuantiteNommee } from '../reglages';
import { buildBand } from '../bandes';
import { displayStep } from '../etapesSansTest';
import { idDansLaSequence, monoStep, openSequence } from '../rollSeam';
import { navigationDuNavire, titulairesDuTestDEquipage, withCrewActed } from '../shipCrew';
import { propulsionEnJeu, ventSurLaCoque } from '../conseilDeBord';
import {
  applyShipManeuver,
  deriveManeuver,
  deriveManeuverFromCrew,
  distanceMaximaleEnVol,
  entreeDeManoeuvre,
  MANOEUVRE_DU_BARREUR,
  mouvementEnVol,
  POINTE_DE_VITESSE,
  testDeManoeuvreDu,
  viragesAdmis,
  type ManeuverResult,
} from '../shipManeuver';
import { tenuParUnHumain } from '../sieges';
import { accompagneALaBarre } from '../testDeBarre';
import type { BuiltCascadeStep } from '../stepBrand';
import type { FragmentDeTables, PartDeTable } from '../tablesPosees';
import { gacherLaVisee } from '../visee';
import { activeCombatant } from './arme';
import { markActed } from './tourPilote';

const MANOEUVRE_KIND = 'manoeuvreDuNavire';

/** L'étape du Test d'équipage qui manœuvre le bateau `ship` ; `undefined` sans rôle tenu. Sans titulaire tenu par un joueur,
 *  elle reste à `actif`, qui choisit le virage. MDG 72 l.9, l.34-50 */
function etapeDuBateau(get: Get, ship: Combatant, actif: Combatant): BuiltCascadeStep | undefined {
  const { battle, catalogue } = get();
  const { combatants, crewActed } = garanti(battle, ship.id, 'combat de la manœuvre');
  const titulaires = titulairesDuTestDEquipage(get, ship, combatants, 'manoeuvre');
  const { rows, meta } = rangeesDEquipage(get, ship, {
    type: 'manoeuvre', titulaires, aBord: combatants, avaries: ship, ciel: (marin) => marin.ciel,
    difficulte: (marin) => difficulteDuRole(!!crewActed?.[ship.id]?.includes(marin.id)), surLaBarre: lignesDeLaBarre(ship, catalogue),
  });
  return buildBand(get, {
    ...declaration(get, ship, actif), aggregate: 'summed-dr', rows, meta: { ...meta, turnSteps: 0 },
    stake: stakeRef('combat', MANOEUVRE_DU_BARREUR, undefined, catalogue),
    ...(titulaires.some(({ crew }) => !estAuMonde(crew.id) && tenuParUnHumain(get(), crew.id)) ? {} : { decideur: actif.id }),
  });
}

/** L'étape qui mène l'aéronef `ship` de `distance` mètres : le Test de son pilote en pointe de vitesse, sans jet sinon.
 *  DPG 21 l.159 ; DPG 28 l.19 ; DPG 29 l.58 ; LDB 09 l.30 */
function etapeDeLAppareil(get: Get, ship: Combatant, pilote: Combatant, distance: number, id?: string): BuiltCascadeStep | undefined {
  const { battle, catalogue } = get();
  const meta: CascadeStepMeta = { hullId: ship.id, distance };
  const base = declaration(get, ship, pilote, id);
  if (!testDeManoeuvreDu(get, ship, distance)) return displayStep({ ...base, actorId: pilote.id, meta });
  const test = { skill: navigationDuNavire(get, ship), contexte: 'pointeDeVitesse' as const };
  const modificateurDR = drDuCritiqueDeNavire(ship, test.skill, catalogue);
  return monoStep({
    ...base, actor: pilote, difficulty: difficulteDuRole(!!battle?.crewActed?.[ship.id]?.includes(pilote.id)),
    ligne: { test, surLaCible: lignesDeLaBarre(ship, catalogue), ...(peutTenter(pilote, test, catalogue) ? {} : { refus: refusNePeutTenter(pilote, test, catalogue) }) },
    stake: stakeRef('combat', POINTE_DE_VITESSE, undefined, catalogue),
    meta: { ...meta, ...(modificateurDR ? { modificateurDR } : {}) },
  }, catalogue);
}

/** Ce que déclare toute étape de manœuvre. */
const declaration = (get: Get, ship: Combatant, par: Combatant, id = idDansLaSequence(get, MANOEUVRE_KIND, 'combat')) => ({
  id, kind: MANOEUVRE_KIND, icon: 'voyage/ancre', label: refLabel('actions', { id: entreeDeManoeuvre(ship, get().catalogue) }, undefined, get().catalogue), annulable: { par: par.id }, aLaMain: true,
} as const);

/** Ouvre la manœuvre de `ship` que mène `actif`, admise à la barre ; rien sur un bateau sans rôle tenu. MDG 72 l.9 ;
 *  DPG 29 l.52 */
export function ouvrirLaManoeuvre(get: Get, set: SetFn, ship: Combatant, actif: Combatant): void {
  const etape = estUnAeronef(ship.creatureId, get().catalogue)
    ? etapeDeLAppareil(get, ship, actif, mouvementEnVol(get, ship))
    : etapeDuBateau(get, ship, actif);
  if (!etape) return;
  set({ battle: { ...garanti(get().battle, ship.id, 'combat de la manœuvre'), action: null, preview: null } });
  openSequence(get, set, { title: tr('fenetre.manoeuvreDuNavire'), icon: etape.icon, purpose: 'combat', steps: [etape] });
}

/** L'étape de manœuvre courante, et le navire qu'elle mène. */
export function manoeuvreCourante(s: Pick<Jeu, 'pendingCascade' | 'battle'>): { etape: CascadeStep; ship: Combatant } | undefined {
  const etape = s.pendingCascade?.participants[s.pendingCascade.cursor];
  const ship = etape?.kind === MANOEUVRE_KIND ? inBattleId(s.battle, etape.meta?.hullId) : undefined;
  return etape && ship && { etape, ship };
}

const viragePris = (etape: CascadeStep): number => etape.meta?.turnSteps ?? 0;
const distancePrise = (etape: CascadeStep): number | undefined => etape.meta?.distance;

/** La manœuvre courante a-t-elle une distance à choisir ? DPG 28 l.19 */
export function distanceAChoisir(s: Pick<Jeu, 'pendingCascade' | 'battle'>): boolean {
  const courante = manoeuvreCourante(s);
  return !!courante && distancePrise(courante.etape) !== undefined;
}

/** Ce que risque la pointe de vitesse que règle la fenêtre : la Difficulté de son Test, les mètres choisis, ceux de l'échec,
 *  les DR d'échec qui coûtent de l'altitude, et le dé des pieds perdus. DPG 29 l.58 */
export interface PointeAnnoncee { difficulte: Difficulty; metres: number; auPlus: number; drDEchec: number; altitude: DiceSpec }

/** La manœuvre courante à régler : son virage parmi ceux qu'admet la pose du navire (`viragesAdmis`) et, d'un aéronef, son avance
 *  de 0 (vol stationnaire) à `distanceMaximaleEnVol`, d'une case à l'autre, avec la pointe de vitesse qu'elle devient, `null`
 *  sans Test (`testDeManoeuvreDu`). MDG 61 l.13-39 ; DPG 28 l.19 ; DPG 29 l.54, l.58 */
export function fenetreDeManoeuvre(s: Jeu & Partial<CatalogueDeLaPartie>): { virage: ChoixNomme<number>; distance?: QuantiteNommee; pointe?: PointeAnnoncee | null } | null {
  const courante = manoeuvreCourante(s);
  if (!courante) return null;
  const { etape, ship } = courante;
  const catalogue = catalogueDu(s);
  const virage: ChoixNomme<number> = {
    geste: gesteDuReglage('cascade', 'virage'), libelle: libelleDuReglage('cascade', 'virage', catalogue), choisie: viragePris(etape),
    options: viragesAdmis(s.scene, ship.id, catalogue).map((crans) => ({ valeur: crans, libelle: crans ? tr(crans < 0 ? 'reglage.virage.babord' : 'reglage.virage.tribord', { degres: Math.abs(crans) * 45 }) : tr('reglage.virage.capTenu') })),
  };
  const metres = distancePrise(etape);
  if (metres === undefined) return { virage };
  const get = () => ({ ...s, catalogue });
  const max = distanceMaximaleEnVol(get, ship);
  const { pointeDeVitesse, tempete } = navigationAerienne(catalogue);
  return {
    virage,
    distance: {
      geste: gesteDuReglage('cascade', 'distance'), libelle: libelleDuReglage('cascade', 'distance', catalogue), courante: metres,
      bornes: { min: 0, max, pas: Math.max(1, Math.min(sceneMetresPerTile(s.scene), max)) },
    },
    pointe: etape.difficulty ? { difficulte: etape.difficulty, metres, auPlus: mouvementEnVol(get, ship), drDEchec: pointeDeVitesse.drDEchec, altitude: tempete.altitudePerdue.dice } : null,
  };
}

/** Règle le virage de la manœuvre courante, s'il est admis (`viragesAdmis`). MDG 61 l.13-39 */
export function reglerLeVirage(get: Get, set: SetFn, turnSteps: number): void {
  const courante = manoeuvreCourante(get());
  if (!courante || !viragesAdmis(get().scene, courante.ship.id, get().catalogue).includes(turnSteps)) return;
  poserLaCourante(get, set, { ...courante.etape, meta: { ...courante.etape.meta, turnSteps } });
}

/** Règle la distance de la manœuvre courante, dans ses bornes : l'étape se refait au Test qu'elle demande. DPG 28 l.19 ; DPG 29 l.58 */
export function reglerLaDistance(get: Get, set: SetFn, metres: number): void {
  const courante = manoeuvreCourante(get());
  const bornes = fenetreDeManoeuvre(get())?.distance?.bornes;
  if (!courante || !bornes || !Number.isInteger(metres) || metres < bornes.min || metres > bornes.max) return;
  const { etape, ship } = courante;
  const refaite = etapeDeLAppareil(get, ship, garanti(inBattleId(get().battle, etape.actorId), etape.id, 'pilote de la manœuvre'), metres, etape.id);
  if (refaite) reposerLaCourante(get, set, refaite);
}

/** L'issue de la manœuvre jouée `step` de `ship` : celle du Test d'équipage d'un bateau, celle du Test du pilote d'un aéronef en
 *  pointe de vitesse ; `null` sans Test. MDG 72 l.9 ; DPG 28 l.19 ; DPG 29 l.58 */
function issueDeLaManoeuvre(get: Get, ship: Combatant, step: CascadeStep): ManeuverResult | null {
  if (!step.result) return null;
  const { travelPlan, catalogue: cat } = get();
  const voie = voieEnVigueur(ship, travelPlan, cat);
  const retenue = propulsionEnJeu(get, ship).propulsion.id;
  const vent = ventSurLaCoque(get(), ship);
  return step.participants ? deriveManeuverFromCrew(ship, step.result.sl, voie, cat, retenue, vent) : deriveManeuver(ship, step.result, voie, cat, retenue, vent);
}

/** Joue la manœuvre `step` : le navire vire et avance, le Test manqué rompt ce que son Critique tenait ; la barre coûte l'Action, ou
 *  le Mouvement du pilote, et les marins sont engagés pour le Round. Annulée, elle ne coûte rien. MDG 72 l.9, l.48 ;
 *  DPG 29 l.52, l.58 */
function jouerLaManoeuvre(get: Get, set: SetFn, step: CascadeStep): void {
  const ship = inBattleId(get().battle, step.meta?.hullId);
  if (!ship || step.committed) return;
  const { catalogue: cat, scene } = get();
  const entree = entreeDeManoeuvre(ship, cat);
  journaliser(get, set, [], 'deplacement', { extra: [evDuGeste('deplacement', { id: ship.id, nom: nomDe(ship) }, { verbe: 'joue', entite: { kind: 'action', id: entree } })] });
  const result = issueDeLaManoeuvre(get, ship, step);
  if (result) journaliser(get, set, [{ sorte: 'testDEquipage', libelle: refLabel('actions', { id: entree }, undefined, cat), dr: result.dr, reussi: result.success }], 'information', { actorId: ship.id });
  applyShipManeuver(get, set, ship.id, result, viragePris(step), distancePrise(step));
  if (result) journaliser(get, set, rompreAuTestManque(get, set, ship, 'manoeuvre', { success: result.success, sl: result.dr }), 'etat', { actorId: ship.id });
  const engages = (step.participants ?? []).map(({ id }) => id);
  const bataille = garanti(get().battle, ship.id, 'combat de la manœuvre');
  const paye = step.participants
    ? markActed(get, set)
    : { ...bataille, ...prendreLeMouvementDuPilote(bataille, garanti(activeCombatant(bataille), ship.id, 'actif de la manœuvre'), echelleDe(scene), cat) };
  set({ battle: { ...paye, action: null, preview: null, ...(engages.length ? { crewActed: withCrewActed(paye.crewActed, ship.id, engages) } : {}) } });
  for (const id of engages) gacherLaVisee(get().battle, inBattleId(get().battle, id), 'action', cat);
  bus.emit(EVT.SCENE_DIRTY);
}

/** Les genres d'étape que ce module déclare (table `appliers`). */
export const GENRES_D_ETAPE = [MANOEUVRE_KIND] as const;

/** Les tables que ce module déclare au jeu (`noyau/tablesDuJeu.ts`). */
export const TABLES = {
  appliers: {
    [MANOEUVRE_KIND]: accompagneALaBarre((get, set, step) => {
      jouerLaManoeuvre(get, set, step);
      return {};
    }),
  } satisfies PartDeTable<'appliers', typeof GENRES_D_ETAPE>,
} satisfies FragmentDeTables;
