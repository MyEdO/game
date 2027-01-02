/** Le combat du gardé des dieux, et ce que ses fenêtres rendent. */
import { afterEach, beforeEach } from 'vitest';
import { catalogueDuBanc, ouvrirLeBanc, type Banc } from './banc.testkit';
import { avanceEtapeCascade, poseSurDeNonTombe } from './cascade.testkit';
import { deDeCombat } from './ouvertureDuTour.testkit';
import { buildScene } from './mapSpec';
import type { CascadeStep } from './pendings/cascade';
import type { AttackResult } from '../engine/modeDeCombat';
import { MINUTES_PER_DAY } from '../engine/clock';
import { blessuresDeBase, blessuresSurLeProfil } from '../engine/combattantDeTest.testkit';
import { elanFixe } from '../engine/elan.testkit';
import { resetDesFixes, setDesFixes } from '../engine/fixedDie';
import { TOUCHE_DE_TEST } from '../engine/journal.testkit';
import type { Combatant, Weapon } from '../engine/types';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { drFixe } from '../engine/tests.testkit';
import { PASSE } from './laissezPasser.testkit';
import { defenseEnCours } from './combat/oppositionDuCoup';
import { jouerLaDefense } from './defenseReactive.testkit';
import { emptyScene } from './monde/sceneNeuve';

export const CAT = catalogueDuBanc();
export const CARS = { 'capacite-de-combat': 40, 'capacite-de-tir': 40, force: 40, endurance: 40, initiative: 30, agilite: 40, dexterite: 30, intelligence: 30, 'force-mentale': 40, sociabilite: 40 };
export const arme = (uid: string, qualities: { id: string }[] = []) => ({ label: uid, type: 'melee', subType: 'base', damage: { plusBF: true, flat: 0 }, qualities, uid }) as never as Weapon;

export let banc: Banc;
/** Rouvre le banc sous `catalogue`. */
export const rouvrirSous = (catalogue: Catalogue): void => { banc = ouvrirLeBanc({ catalogue }); };
export const g = () => banc.getState();
export const vif = (id = 'h') => g().battle!.combatants.find((c) => c.id === id)!;
export const kinds = () => g().pendingCascade?.participants.slice(g().pendingCascade!.cursor).map((e) => e.kind) ?? [];

export const combattant = (p: Partial<Combatant> & { id: string }): Combatant => blessuresSurLeProfil({
  label: p.id, camp: 'groupe', characteristics: CARS, wounds: blessuresDeBase(30), advantage: elanFixe(0), conditions: [], movement: 4, size: 'moyenne',
  weapons: [arme('epee')], armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 }, skills: [], talents: [], fortune: 0, resilience: 0, ...structuredClone(p),
}) as Combatant;
/** Ce que porte `h` : la foi de `dieu`, qui l'avertit, ou la garde de Conscience de `dieu`, qui le teste. */
export type Tenu = 'pretre' | 'garde';
export const talent = (talentId: string, spec?: string) => ({ id: talentId, ...(spec ? { spec } : {}), times: 1 });
export function tenuPar(dieu: string, tenu: Tenu, p: Partial<Combatant> = {}): Combatant {
  const { flow } = garde();
  return combattant({
    id: 'h', pos: { x: 2, y: 2 }, ...p,
    talents: [...(tenu === 'pretre' ? [talent('beni', dieu)] : []), ...(p.talents ?? [])] as Combatant['talents'],
    ...(tenu === 'garde' ? { activeEffects: [{ label: 'Conscience', bonus: 0, duration: { scale: 'rounds', left: 6 }, source: { kind: 'sort', id: 'benediction-de-conscience' }, gardeDesCommandements: { dieu, flow } }] as never } : {}),
  });
}
/** Le Flow de la garde que pose la Bénédiction de Conscience du catalogue. */
export function garde(): { flow: never } {
  const cherche = (v: unknown): { flow: never } | undefined => {
    if (!v || typeof v !== 'object') return undefined;
    if ('op' in v && v.op === 'gardeDesCommandements') return v as never;
    for (const x of Object.values(v)) { const trouve = cherche(x); if (trouve) return trouve; }
    return undefined;
  };
  return cherche(entreeDe('spells', 'benediction-de-conscience', CAT)!.effects)!;
}
export function bataille(...tous: Combatant[]): void {
  const order = tous.map((c) => c.id);
  banc.setState({
    mode: 'battle', party: tous.filter((c) => c.camp === 'groupe'), scene: emptyScene('fenetres', 40, 40), pendingCascade: null, gameTime: 10 * MINUTES_PER_DAY,
    battle: { combatants: tous, order, baseOrder: order, turn: 0, round: 1, action: null, selectedSpellId: null, reachable: new Map(), movementUsed: 0, acted: false, log: [], crewActed: {}, zones: [], over: null } as never,
  });
}
export const loin = () => combattant({ id: 'loin', camp: 'ennemis', pos: { x: 30, y: 30 } });
/** Mène la séquence : `choix` tranche les étapes à choix, `de` les Tests de Conscience ; rend les étapes jouées. */
export function mener(choix: Record<string, string>, de = 5, arret: () => boolean = () => false): CascadeStep[] {
  const vues: CascadeStep[] = [];
  for (let i = 0; i < 60 && g().pendingCascade && !arret(); i++) {
    const { participants, cursor } = g().pendingCascade!;
    if (participants[cursor] && vues[vues.length - 1]?.id !== participants[cursor].id) vues.push(participants[cursor]);
    const table = poseSurDeNonTombe(20);
    avanceEtapeCascade(g, (s) => (s.kind === 'protection' ? de : table(s)), (s) => choix[s.kind]);
    banc.avancer(1);
  }
  return vues;
}
export const combien = (vues: CascadeStep[], kind: string) => vues.filter((e) => e.kind === kind).length;
export const AVERTI = /Infraction \(.+\) : .+ 2 Points de Péché/;

/** L'herbe rase, sans scène à lumière ni obstacle. */
export const glacis = () => banc.setState({ facing: {}, lightLevel: 1, scene: buildScene({ id: 'glacis', label: 'Glacis', size: [20, 20], terrain: 'herbe', heroStart: [3, 9], ambientLight: 'jour' }) } as never);

/** Les cas : le siège qui tient `h`, si le dieu de sa garde réprouve le coup, le dé de Conscience. */
export const CAS = ([true, false] as const).flatMap((ia) => ([true, false] as const).flatMap((protege) => [5, 95].map((de) => ({ ia, protege, de }))));
export const DE_LA_MACHINE = CAS.filter(({ ia }) => ia);
export const ARC = { ...arme('arc'), type: 'distance', subType: 'arc', range: 60, damage: { plusBF: false, flat: 4 } } as never as Weapon;
export const TOUCHE = { hit: true, attackerRoll: 21, netSL: 1, location: 'corps', damage: 6, woundsLost: 2, critical: false, advantageTo: 'attaquant', defenderDefeated: false, issue: TOUCHE_DE_TEST,
  attackerDetail: { label: 'Corps à corps', difficulty: 'intermediaire', base: 60, target: 60, roll: 21, success: true, sl: drFixe(3), mods: [] } } as unknown as AttackResult;
export const camps = (ia: boolean) => (ia ? { h: 'ennemis', autre: 'groupe' } : { h: 'groupe', autre: 'ennemis' }) as { h: Combatant['camp']; autre: Combatant['camp'] };
export const cible = (ia: boolean, protege: boolean, p: Partial<Combatant> = {}) => combattant({ id: 'nain', camp: camps(ia).autre, pos: { x: 3, y: 2 }, groups: [protege ? 'nain' : 'humain'], wounds: blessuresDeBase(90), ...p } as never);
/** `h`, gardé par Sigmar, au tour de `autres[0]`, son Action prise. */
export function champ(ia: boolean, de: number, garde: Partial<Combatant>, ...autres: Combatant[]): void {
  const h = tenuPar('sigmar', 'garde', { camp: camps(ia).h, ...garde });
  bataille(h, ...autres);
  banc.setState({ battle: { ...g().battle!, turn: 1, acted: true } });
  deDeCombat(de);
}
/** Les refus que dit le journal. */
export const refus = () => g().battle!.log.flatMap(({ entree }) => (entree.sorte === 'refus' ? [entree.raison] : []));
export const jetsDeConscience = () => g().battle!.log.filter(({ entree }) => entree.sorte === 'jet' && JSON.stringify(entree).includes('force-mentale')).length;
/** Mène jusqu'à leur terme les fenêtres ouvertes ; rend les Tests de Conscience joués. */
export function terme(de: number, choix: Record<string, string> = {}): number {
  let fenetres = 0;
  for (let i = 0; i < 60 && (g().pendingCascade || defenseEnCours(g())); i++) {
    if (defenseEnCours(g())) jouerLaDefense(g);
    else fenetres += combien(mener(choix, de), 'protection');
    banc.avancer(1);
  }
  return Math.max(fenetres, jetsDeConscience());
}
export const reste = () => [!!g().pendingCascade, !!defenseEnCours(g()), g().suspendedCascades.length];
export const VIDE = [false, false, 0];
/** La restitution de l'Action, dernier maillon de ce qui suit le coup. */
export const SUITE = { passe: PASSE, enchainement: { mode: 'aucun' as const }, restitution: { prevActed: false } };

/** Une frappe accordée à `h` contre l'un de `cibles`. */
export const enFile = (cibles: string[]) => ({ frappeurId: 'h', cibles, cle: 'essai', label: 'Essai', flow: { kind: 'effet', effet: { type: 'ops', on: 'caster', ops: [{ op: 'grantFreeAttack', weapon: 'held', when: 'immediate' }] } } }) as never;

/** Le banc des essais, remonté avant chacun. */
export function poserLeBanc(): void {
  beforeEach(() => { banc = ouvrirLeBanc({ catalogue: CAT }); setDesFixes(true); });
  afterEach(() => { resetDesFixes(); });
}
