/**
 * Le duel de test des flux de combat (#2779, #2817) : un héros à fiche réelle (`createHero`) face au
 * premier ennemi de `enc-mutants`, au contact ((10,10)-(11,10)), les autres ennemis hors de combat, le
 * tour au héros. Le propriétaire de l'état (le store, un banc, une partie) lance
 * la scène et le combat, puis écrit le patch que rend `auContact`.
 */
import { mirrorPools } from '../engine/advantagePool';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { createHero } from '../engine/character';
import type { Combatant, Weapon } from '../engine/types';
import type { CastResult } from '../engine/magic';
import type { BattleState } from './etatDeBataille';
import type { EtatDeJeu } from './etat';
import type { CombatEvent } from './combatLog';
import type { JeuDuNoyau } from './machinerieDuNoyau';
import type { Scene } from './monde/scene';
import type { Pt } from './monde/path';
import { actorIn } from './monde/combatants';
import { footprintN } from './monde/footprint';
import { placeCombatant } from './monde/spawn';
import { lancerLeRoundDu } from './ouvertureDuTour.testkit';
import { drFixe } from '../engine/tests.testkit';

/** L'acteur `c` relu par son id dans l'état de `getState` : une écriture copie le combattant dont le maximum
 *  des Blessures bouge (`transitionDuJeu.ts`), une référence prise avant elle désigne l'ancien objet. */
export function reluDans(getState: () => JeuDuNoyau, c: Combatant): Combatant {
  return actorIn(getState(), c.id)!;
}

/** Les entrées de Contre-sort au `battle.log` contre le Sort de `casterId` : portées par un contre-lanceur, visant
 *  le lanceur (`applyCounterspellOutcome`). */
export function entreesDuContreSort(getState: () => JeuDuNoyau, casterId: string): CombatEvent[] {
  return (getState().battle?.log ?? []).filter((e) => e.kind === 'sort' && e.targetId === casterId && !!e.actorId && e.actorId !== casterId);
}

/** Le héros du duel. */
export function heroDuDuel(): Combatant {
  return createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'H', seed: 1 });
}

/** Met le héros et le premier ennemi au contact dans le combat ouvert de `etat` (combattants mutés en place,
 *  comme le moteur), et rend le patch qui donne le tour au héros. */
export function auContact(etat: EtatDeJeu): { H: Combatant; E: Combatant; patch: Pick<EtatDeJeu, 'battle'> } {
  const b = etat.battle!;
  const H = b.combatants.find((c) => c.camp === 'groupe')!;
  const E = b.combatants.find((c) => c.camp === 'ennemis')!;
  b.combatants.filter((c) => c.camp === 'ennemis' && c.id !== E.id).forEach((e) => (e.dead = true));
  H.pos = { x: 10, y: 10 }; E.pos = { x: 11, y: 10 };
  H.engagedWith = []; E.engagedWith = [];
  return { H, E, patch: { battle: { ...b, turn: b.order.indexOf(H.id), acted: false, movementUsed: 0 } } };
}

/** Donne à `id` un tour neuf, posé sur le combat ouvert chez `p` sans ouvrir le tour (`advanceTurn`) : la main, son
 *  Action et son Mouvement entiers ; `aussi`, ce que le test pose en plus sur le combat. */
export function donnerUnTourNeuf(p: Pick<ProprietaireDuDuel, 'getState' | 'setState'>, id: string, aussi: Partial<BattleState> = {}): void {
  const b = p.getState().battle!;
  p.setState({ battle: { ...b, turn: b.order.indexOf(id), acted: false, action: null, movementUsed: 0, ...aussi } });
}

/** Verse aux deux camps du combat ouvert leur réserve d'Avantage, chaque combattant à celle du sien. AA 84 l.5 */
export function verserLesReserves(p: Pick<ProprietaireDuDuel, 'getState' | 'setState'>, groupe: number, ennemis: number): void {
  const battle = { ...p.getState().battle!, advantagePools: { groupe, ennemis } };
  mirrorPools(battle.advantagePools, battle.combatants);
  p.setState({ battle });
}

/** La scène que pose `poser`, une seule identité : ce que le noyau en retient (`memoByRef`) sert à toutes les poses. */
const PLAINE = { id: 's', label: '', dimensions: { w: 12, h: 12 }, layers: [{ z: 0, tiles: Array(144).fill('herbe') }], entities: [], dialogues: [], triggers: [], encounters: [], flags: {} } as never;

/** Un combat posé à la main chez `p` : `actif` joue, parmi `combatants`, dans une scène vide. */
export function poser(p: Pick<ProprietaireDuDuel, 'setState'>, combatants: Combatant[], actif: string): void {
  const order = combatants.map((c) => c.id);
  p.setState({
    mode: 'battle', party: [], pendingCascade: null, pendingLogQueue: [],
    scene: PLAINE,
    battle: {
      combatants, order, baseOrder: order, turn: order.indexOf(actif), round: 1, action: null, selectedSpellId: null,
      reachable: new Map(), movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null,
    } as never,
  });
}

/** Le propriétaire qui ouvre le duel (le store, un banc) : son état, son écriture, et l'abandon des suites programmées. */
export interface ProprietaireDuDuel {
  getState: () => JeuDuNoyau;
  setState: (patch: Partial<JeuDuNoyau>) => void;
  abandonner: () => void;
}

/** Ouvre chez `p` le combat `encId` de `scene` avec le groupe `party` : la scène, le combat, ses Tests d'ouverture joués
 *  et le Round 1 lancé (`lancerLeRoundDu`), les suites programmées abandonnées. */
export function ouvrirLeCombat(p: ProprietaireDuDuel, scene: Scene, party: JeuDuNoyau['party'], encId: string): void {
  p.setState({ screen: 'campaign', party });
  p.getState().lancerLaScene(scene);
  p.getState().lancerLeCombat(encId);
  lancerLeRoundDu(p);
  p.abandonner();
}

/** Ouvre le duel chez `p`, dans `scene` (la scène de fixture, que le noyau n'importe pas), puis écrit le patch
 *  d'`auContact`. */
export function heroFaceAUnEnnemi(p: ProprietaireDuDuel, scene: Scene): { H: Combatant; E: Combatant } {
  ouvrirLeCombat(p, scene, [heroDuDuel()], 'enc-mutants');
  const { H, E, patch } = auContact(p.getState());
  p.setState(patch);
  return { H, E };
}

/** Ouvre chez `p` le combat `enc-mutants` de `scene` avec le groupe `party`, réduit à ses `n` premiers ennemis : les autres
 *  retirés de la rencontre et de leur bande (aucune déroute de bande), les héros en colonne dès (10,10), les ennemis
 *  en face dès (11,9), personne Engagé, le tour au premier héros. */
export function combatReduit(p: ProprietaireDuDuel, scene: Scene, party: JeuDuNoyau['party'], n: number): { H: Combatant[]; E: Combatant[] } {
  ouvrirLeCombat(p, scene, party, 'enc-mutants');
  const b = p.getState().battle!;
  const H = b.combatants.filter((c) => c.camp === 'groupe');
  const E = b.combatants.filter((c) => c.camp === 'ennemis').slice(0, n);
  const restent = new Set([...H, ...E].map((c) => c.id));
  H.forEach((h, i) => { h.pos = { x: 10, y: 10 + 2 * i }; h.engagedWith = []; });
  E.forEach((e, i) => { e.pos = { x: 11, y: 9 + 2 * i }; e.engagedWith = []; });
  const bandes = Object.fromEntries(Object.entries(b.bandes ?? {}).map(([camp, bande]) => [camp, { ...bande!, effectif: bande!.effectif.filter((id) => restent.has(id)) }]));
  const order = b.order.filter((id) => restent.has(id));
  p.setState({ battle: { ...b, combatants: [...H, ...E], order, bandes, turn: order.indexOf(H[0].id), action: null, acted: false, movementUsed: 0, movedPreAction: false } });
  return { H, E };
}

export const MELEE: Weapon = { label: 'Épée', type: 'melee', damage: { plusBF: true, flat: 4 }, qualities: [] };

/** Sort à Dégâts hors Projectile : 3 Blessures, BE et PA ignorées. */
export const SORT_A_DEGATS = {
  id: 'sort-a-degats-test', label: 'Sort à Dégâts', ecole: 'sort', subType: null, famille: 'arcane', cn: 0, range: null, target: 1, duration: null, desc: '',
  source: { book: 'LDB', page: 0 },
  effects: { kind: 'sequence', etapes: [{ kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'wounds', ignoreTB: true, ignoreAP: true, amount: 3 }] } }] },
} as never;

/** L'Incantation critique (LDB 46 l.30). */
export const INCANTATION_CRITIQUE: CastResult = { cast: true, roll: 22, target: 90, sl: drFixe(4), isCritical: true, isFumble: false };

/** Le combat `encId` du scénario `contenu` (sa scène et son groupe, que le test construit : le noyau n'importe pas les
 *  scénarios) ouvert chez `p`, réduit à un héros H, un ennemi E et, sur demande, un second héros ou un second ennemi T,
 *  armés de mêlée ; H joue le tour. `poser` place un combattant par `placeCombatant` et rend le tour à H. */
export function ouvrirLeDuel(
  p: ProprietaireDuDuel, contenu: { scene: Scene; party: JeuDuNoyau['party'] }, encId: string, tiers?: 'groupe' | 'ennemis',
): { H: Combatant; E: Combatant; T: Combatant | undefined; poser: (c: Combatant, pos: Pt) => void } {
  ouvrirLeCombat(p, contenu.scene, contenu.party, encId);
  const b = p.getState().battle!;
  const unPion = (c: Combatant) => !c.inert && c.bodyShape !== 'vehicule' && footprintN(c) === 1;
  const H = b.combatants.find((c) => c.camp === 'groupe' && !c.aiControlled && unPion(c))!;
  const E = b.combatants.find((c) => c.camp === 'ennemis' && unPion(c))!;
  const T = tiers && b.combatants.find((c) => c.camp === tiers && c.id !== H.id && c.id !== E.id && unPion(c));
  for (const c of b.combatants) if (c !== H && c !== E && c !== T) c.dead = true;
  for (const c of [H, E, T]) if (c) c.weapons = [MELEE];
  const poser = (c: Combatant, pos: Pt) => {
    placeCombatant(c, p.getState().scene, pos);
    p.setState({ battle: { ...p.getState().battle!, acted: false, movementUsed: 0, turn: 0, order: [H.id, ...b.order.filter((id) => id !== H.id)] } });
  };
  return { H, E, T, poser };
}
