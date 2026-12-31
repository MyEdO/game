/** Le banc des Sorts du catalogue JOUÉS, au cœur 4e ou 5e : un lanceur `mage`, son lancer réussi au DR voulu, ses étapes, les Tours et les Rounds. #6255 */
import { PASSE } from './laissezPasser.testkit';
import { catalogueDuBanc, catalogueDuJeu5e, JEU_DE_TEST_5E, ouvrirLeBanc, SANS_DEROUTE, type Banc } from './banc.testkit';
import { lesDesA } from './battleRng.testkit';
import { draineCascade } from './cascade.testkit';
import { menerLeCouple } from './combat/crochets';
import { advanceTurn } from './combat/passageDuTour';
import { applyCast } from './combat/resolutionDuSort';
import { effectiveSpellOf } from './combat/surincantation';
import { etatDeTourNeuf } from './combat/tour';
import { type Scene } from './monde/scene';
import { discTiles } from './monde/zones';
import { blessuresDeBase, combattantDeTest } from '../engine/combattantDeTest.testkit';
import type { CastResult } from '../engine/magic';
import { drFixe } from '../engine/tests.testkit';
import type { Combatant } from '../engine/types';
import { emptyScene } from './monde/sceneNeuve';

export type Coeur = '4e' | '5e';
export const jet = (dr: number): CastResult => ({ cast: true, roll: 42, target: 80, sl: drFixe(dr), isCritical: false, isFumble: false, niRequired: 0 });
export const pion = (id: string, camp: Combatant['camp'], x: number, plus: Partial<Combatant> = {}): Combatant => combattantDeTest({
  id, label: id, camp, pos: { x, y: 5 }, fate: 0, wounds: blessuresDeBase(60), characteristics: { 'force-mentale': 40, intelligence: 40, endurance: 30, initiative: 40, sociabilite: 40 }, ...plus,
} as Partial<Combatant>);
export const mage = (plus: Partial<Combatant> = {}) => pion('mage', 'groupe', 5, plus);
/** Le mage que `yenlui` et l'étude récente de `sort` ouvrent aux options de la Haute Magie. HEPG 45 */
export const erudit = (sort: string, plus: Partial<Combatant> = {}) => mage({
  jauges: { yenlui: { score: 1 } }, activeEffects: ['etude-de-hoeth', 'etude-recente'].map((effectId) => ({ label: effectId, bonus: 0, duration: { scale: 'permanent' }, effectId, surLeSort: sort })), ...plus,
} as unknown as Partial<Combatant>);
/** Un adversaire hors de cause : le combat ne finit pas sans lui. */
export const loin = () => pion('loin', 'ennemis', 29);

export function ouvrir(coeur: Coeur, tous: Combatant[], enCombat = true, scene: Partial<Scene> = {}, regles: Record<string, boolean> = {}): Banc {
  const catalogue = coeur === '5e' ? catalogueDuJeu5e() : catalogueDuBanc({ ...SANS_DEROUTE, ...regles });
  const banc = ouvrirLeBanc({ catalogue, ...(coeur === '5e' ? { jeu: JEU_DE_TEST_5E } : {}), desFixes: true });
  const order = tous.map((c) => c.id);
  banc.setState({
    mode: enCombat ? 'battle' : 'exploration', scene: { ...emptyScene('scene-test', 30, 11), metresPerTile: 1, ...scene }, gameTime: 720, enSceneDepuis: 720, journal: [], partyPos: { x: 5, y: 5 },
    party: tous.filter((c) => c.camp === 'groupe'),
    battle: enCombat ? { ...etatDeTourNeuf(), combatants: tous, order, baseOrder: order, turn: 0, round: 1, log: [], over: null } : null,
  });
  return banc;
}
export const lu = (b: Banc, id: string): Combatant => (b.getState().battle?.combatants ?? b.getState().party).find((c) => c.id === id)!;
export const cat = (b: Banc) => b.getState().catalogue;
export interface Des { de?: number; choix?: string }
export const jouer = (b: Banc, { de, choix }: Des = {}): string[] => draineCascade(b.getState, 200, (e) => (e.target != null ? de : undefined), (e) => (e.options?.some((o) => o.key === choix) ? choix : undefined));
export interface Lancer extends Des { sur?: string[]; centre?: { x: number; y: number }; rayon?: number; dr?: number; auteur?: string; objet?: string; option?: number; prises?: string[] }
/** `auteur` lance `id`, réussi à `dr` DR, `option` à son option, les options `prises` de surincantation, et joue ses étapes. */
export function lancer(b: Banc, id: string, { sur = ['mage'], centre, rayon = 2, dr = 0, auteur = 'mage', objet, option = 0, prises, ...des }: Lancer = {}): void {
  const qui = lu(b, auteur);
  const pris = prises ? { optionsDeSurincantation: prises.map((o) => `spells:${id}:${o}` as const) } : {};
  const spell = effectiveSpellOf({ spellId: id, effetAuChoix: des.choix, ...pris } as Parameters<typeof effectiveSpellOf>[0], qui, cat(b))!;
  applyCast(b.getState, b.setState, PASSE, qui, sur.map((x) => lu(b, x)), spell, jet(dr), false, undefined, { drDOption: option, ...pris, ...(objet ? { objetsVises: { [sur[0]]: objet } } : {}), ...(centre ? { pose: { centre, cases: discTiles(centre, rayon), forme: { kind: 'disque', rayon } } } : {}) });
  jouer(b, des);
}
/** Le Round finit et le suivant s'ouvre. */
export const finDuRound = (b: Banc, des?: Des): void => {
  b.setState((s) => ({ battle: { ...s.battle!, turn: s.battle!.order.length - 1 } }));
  advanceTurn(b.getState, b.setState);
  jouer(b, des);
  if (b.getState().pendingRoundStart) b.getState().fenetreValider('debutDuRound');
};
export const tourDe = (b: Banc, id: string): void => b.setState((s) => ({ battle: { ...s.battle!, ...etatDeTourNeuf(), turn: s.battle!.order.indexOf(id) } }));
/** Mène `id` en ligne droite jusqu'à la colonne `x`, chaque dé à `de` quand il est dit. */
export const mener = (b: Banc, id: string, x: number, de?: number): void => {
  const { x: dep, y } = lu(b, id).pos!, sens = Math.sign(x - dep), chemin = Array.from({ length: Math.abs(x - dep) + 1 }, (_, i) => ({ x: dep + sens * i, y }));
  const marche = () => { menerLeCouple(b.getState, b.setState, lu(b, id), chemin, chemin.slice(1)); draineCascade(b.getState, 20); };
  if (de === undefined) marche();
  else lesDesA(de, de, marche);
};
