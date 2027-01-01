/** Les Maladresses des essais. */
import { elanFixe } from '../engine/elan.testkit';
import { expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import type { BattleState } from './etatDeBataille';
import { jetsEnVue, lectureDuTotal } from './jetsEnVue';
import type { CascadeStep } from './pendings/cascade';
import type { Combatant, Weapon } from '../engine/types';
import type { OupsResolved } from '../engine/oups';
import { blessuresDeBase, combattantDeTest } from '../engine/combattantDeTest.testkit';
import { faitsDe } from '../engine/faits';
import type { EntreeDuJournal } from '../engine/journal';
import { emptyScene } from './monde/sceneNeuve';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';

export let banc: Banc;

const CHARS = { 'capacite-de-combat': 45, 'capacite-de-tir': 45, force: 40, endurance: 40, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 };

export const mk = (camp: Combatant['camp'], id: string, over: Partial<Combatant> = {}): Combatant =>
  (combattantDeTest({
    id, label: id, camp, characteristics: { ...CHARS },
    wounds: blessuresDeBase(30), advantage: elanFixe(0), conditions: [], traumas: [], criticalWounds: 0,
    weapons: [], items: [], skills: [], talents: [], traits: [], movement: 4, bodyShape: 'humanoide',
    pos: { x: 0, y: 0 }, fate: 0, engagedWith: [], size: 'moyenne',
    armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 },
    ...over,
  }));

export function setBattle(combatants: Combatant[], party: Combatant[] = []): void {
  const battle = {
    combatants, order: combatants.map((c) => c.id), baseOrder: combatants.map((c) => c.id),
    turn: 0, round: 1, action: null, selectedSpellId: null, reachable: new Map(),
    movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null,
  } as unknown as BattleState;
  banc.setState({ battle, mode: 'battle', scene: emptyScene('scene-test'), gameTime: 720, party, journal: [], pendingCascade: null, suspendedCascades: [], pendingFateSave: null, pendingLogQueue: [] });
}

/** L'étape COURANTE de la séquence en vol (celle que la fenêtre servirait). */
export const etapeCourante = (): CascadeStep | undefined => {
  const p = banc.getState().pendingCascade;
  return p?.participants[p.cursor];
};

/** Les dés posés, tels que leur rangée les lit. */
export let desLus: string[] = [];

/** POSE un dé (nu ou de table) sur l'étape courante et la valide — le geste du joueur, jamais un
 *  appel moteur. Rend l'id de l'étape jouée. */
export function poser(valeur: number): string {
  const st = etapeCourante();
  expect(st, 'aucune étape à jouer').toBeDefined();
  if (st!.de) banc.getState().jetImposerLeResultat('cascadeTirage', valeur, st!.id);
  if (st!.table) banc.getState().jetImposerLeResultat('cascadeTirage', valeur, st!.id);
  const [rangee] = jetsEnVue(banc.getState()).find((j) => j.flux === 'cascadeTirage')?.lignes ?? [];
  if (rangee?.genre === 'de' && rangee.jet) desLus.push(lectureDuTotal(rangee, rangee.jet.total));
  banc.getState().jetValider('cascade');
  return st!.id;
}

/** Ce que le joueur a lu — conséquences des étapes + journal de combat. */
export const entreesLues = (): EntreeDuJournal[] => [
  ...(banc.getState().pendingCascade?.participants ?? []).flatMap((s) => (s.outcome ?? []).map((l) => l.entree)),
  ...(banc.getState().battle?.log ?? []).map((l) => l.entree),
];
/** Les faits d'objet brisé du journal de combat. */
export const brisees = () => faitsDe((banc.getState().battle?.log ?? []).map((l) => l.entree)).filter((f) => f.genre === 'objet' && f.issue === 'brisee');

export const MALADRESSE: OupsResolved = { id: '10-a-votre-action-au-prochain-round', roll: 33, kind: 'actionPenalty', label: 'Vous perdez pied', ops: [{ op: 'testMod', amount: -10, jusquALaFinDuProchainTour: true }] };
export const INCIDENT: OupsResolved = { id: 'incident-de-tir-l-arme-explose-dans-votre-main-degats-au-bras-principal-arme-detruite', roll: 44, kind: 'misfire', label: 'Incident de Tir !', explosion: { dr: 4 } };

/** L'arme est-elle BRISÉE ? Elle a quitté les mains : aucun combattant ne la tient plus (`LDB 60 l.50`). */
export const brisee = (arme: Weapon): boolean => !(banc.getState().battle?.combatants ?? []).some((c) => c.weapons.includes(arme));

export const epeeBacleeSolide = (): Weapon =>
  ({ label: 'Épée bâclée', type: 'melee', damage: { plusBF: true, flat: 4 }, qualities: [{ id: 'bacle' }, { id: 'solide', value: 1 }] }) as unknown as Weapon;

/** Rouvre le banc sous le catalogue `catalogue`. */
export const rouvrirSous = (catalogue: Catalogue): void => { banc = ouvrirLeBanc({ catalogue }); };

/** Le banc des essais, remonté avant chacun. */
export function poserLeBanc(): void {
  beforeEach(() => { banc = ouvrirLeBanc(); });
  beforeEach(() => { desLus = []; });
}
