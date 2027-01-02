/**
 * UN SORT DE FIXTURE INCANTÉ EN COMBAT : le lanceur, sa cible, et l'incantation jouée par ses gestes jusqu'au bout de sa cascade.
 */
import type { SpellData } from '../data';
import type { EntreeVivante } from '../data/schemas/datasets';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { blessuresDeBase, combattantDeTest, type SurchargeDeCombattant } from '../engine/combattantDeTest.testkit';
import type { Combatant } from '../engine/types';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { draineEtapes, type PoseDe } from './cascade.testkit';
import { castCommitZone } from './combat/lancement';
import { cliquerSurLeCombattant } from './combatOrParty.testkit';
import type { BattleState } from './etatDeBataille';
import type { CascadeStep } from './pendings/cascade';
import { REGLAGE_DE_L_AXE } from './reglagesDuJet';
import { sortDeTest } from './sortDeTest.testkit';
import { idDeLIncantation, jeterLIncantation } from './incantation.testkit';
import { incantationEnCours } from './etapeDIncantation';
import { emptyScene } from './monde/sceneNeuve';

export const feuilleDOps = (on: 'target' | 'caster', ...liste: object[]) => ({ kind: 'effet', effet: { type: 'ops', on, ops: liste } });
export const enSequence = (...etapes: object[]) => ({ kind: 'sequence', etapes });
/** Un Sort de NI 2, à une cible, de 3 Rounds. */
export const sortEnCombat = (nom: string, effects: object, champs: object = {}): EntreeVivante<SpellData> => sortDeTest(nom, {
  cn: 2, range: { kind: 'distance', value: 40, unite: 'm' }, target: { kind: 'count', n: 1 }, duration: { kind: 'rounds', value: 3 }, effects, ...champs,
} as Partial<SpellData>);

/** Un lanceur de `sorts` (Langue 85, Bonus de Force Mentale 4) et une cible à 6 m, en combat. */
export function ouvrirLeCombatDeSorts(
  sorts: readonly EntreeVivante<SpellData>[], cible: SurchargeDeCombattant = {}, autres: Combatant[] = [], { lanceur: surcharge = {}, catalogue }: { lanceur?: SurchargeDeCombattant; catalogue?: Catalogue } = {},
) {
  const lanceur = combattantDeTest({
    id: 'lanceur', label: 'Lanceur', camp: 'groupe', pos: { x: 6, y: 6 }, wounds: blessuresDeBase(60), characteristics: { intelligence: 50, sociabilite: 50, 'force-mentale': 40 },
    skills: [{ id: 'langue', spec: 'magick', characteristic: 'intelligence', advances: 35 }, { id: 'priere', characteristic: 'sociabilite', advances: 35 }],
    talents: [{ talentId: 'invocation', spec: 'sigmar', times: 1 }, { talentId: 'beni', spec: 'sigmar', times: 1 }], spells: sorts.map((s) => s.id), ...surcharge,
  });
  const visee = combattantDeTest({ id: 'cible', label: 'Cible', camp: 'ennemis', pos: { x: 9, y: 6 }, wounds: blessuresDeBase(60), ...cible });
  const combatants = [lanceur, visee, ...autres];
  const order = combatants.map((c) => c.id);
  const battle: BattleState = {
    combatants, order, baseOrder: order, turn: 0, round: 1, action: null, selectedSpellId: null,
    reachable: new Map(), movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null,
  };
  const banc = ouvrirLeBanc({ cadence: 'manuel', desFixes: true, ...(catalogue ? { catalogue } : {}) });
  banc.setState({ mode: 'battle', scene: { ...emptyScene('haute-magie'), metresPerTile: 2 }, battle, party: combatants.filter((c) => c.camp === 'groupe'), net: { ...banc.getState().net, gmSeat: 0 } });
  return { banc, acteur: (id: string): Combatant => banc.getState().battle!.combatants.find((c) => c.id === id)! };
}

/** Incante `s` sur `vise` au dé `de` (13 sous 85 : 7 DR), une Action rendue, avec `options` et `paliers` DR à l'échelle, et joue les étapes qui suivent. */
export function incanterEnCombat(
  banc: Banc, s: EntreeVivante<SpellData>,
  { vise = 'cible', de = 13, options = [], paliers, poser, choisir, jusqua }: { vise?: string; de?: number; options?: string[]; paliers?: number; poser?: PoseDe; choisir?: Parameters<typeof draineEtapes>[3]; jusqua?: string } = {},
) {
  const jeu = banc.getState;
  banc.setState((e) => ({ battle: { ...e.battle!, acted: false } }));
  jeu().incanterLeSort('lanceur', s.id);
  if (!incantationEnCours(jeu())) cliquerSurLeCombattant(jeu, vise, { confirm: true });
  jeterLIncantation(jeu());
  jeu().jetImposerLeResultat('cascade', de, idDeLIncantation(jeu()));
  if (options.length) jeu().jetRegler('cascade', 'optionsDeSurincantation', options.map((o) => `spells:${s.id}:${o}`), idDeLIncantation(jeu()));
  if (paliers) jeu().jetRegler('cascade', REGLAGE_DE_L_AXE.option, paliers, idDeLIncantation(jeu()));
  const pose = jeu().battle!.combatants.find((c) => c.id === vise)!.pos!;
  const vues: CascadeStep[] = [];
  for (let i = 0; i < 4 && incantationEnCours(jeu()); i++) {
    if (s.target?.kind === 'area') castCommitZone(jeu, banc.setState, pose);
    if (incantationEnCours(jeu()) && !incantationEnCours(jeu())!.zone?.placing) vues.push(...draineEtapes(jeu, 1, poser, choisir).filter((e) => e.kind !== 'incantation'));
    const enCours = () => { const p = jeu().pendingCascade; return p?.participants[p.cursor]?.kind; };
    for (let n = 0; n < 40 && enCours() !== undefined && enCours() !== jusqua && !(enCours() === 'incantation' && incantationEnCours(jeu())); n++) vues.push(...draineEtapes(jeu, 1, poser, choisir));
  }
  return jusqua === undefined ? [...vues, ...draineEtapes(jeu, 40, poser, choisir)] : vues;
}
