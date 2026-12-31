/**
 * Le DR d'Incantation suit l'effet porté (`ActiveEffect.drDIncantation`) et la zone (`BattleZone.drDIncantation`) jusqu'à
 * leur re-jeu de chaque Round. VDM 63 l.267, l.29 ; LDB 46 l.104 ; #6277
 */
import { describe, expect, it } from 'vitest';
import { composerLeJeu } from '../hote/catalogue';
import { blessuresDeBase, combattantDeTest } from '../engine/combattantDeTest.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { issueDeMarge } from '../engine/issueDeTest';
import { applyOps } from '../engine/ops';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import type { Combatant } from '../engine/types';
import type { SpellData } from '../data';
import type { EntreeVivante } from '../data/schemas/datasets';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { draineCascade } from './cascade.testkit';
import { runCombatHooks, type CombatHookCtx } from './combatHooks';
import { cliquerSurLeCombattant } from './combatOrParty.testkit';
import { runFlow } from './effets/effets';
import { jouerFlowEntier } from './effets/marche';
import type { BattleState } from './etatDeBataille';
import { poserLesSorts, sortDeTest } from './sortDeTest.testkit';
import { idDeLIncantation, jeterLIncantation } from './incantation.testkit';
import { incantationEnCours } from './etapeDIncantation';
import { emptyScene } from './monde/sceneNeuve';

const BASE = 10;
const DR = 7;
const ops = (on: 'target' | 'caster', ...liste: object[]) => ({ kind: 'effet', effet: { type: 'ops', on, ops: liste } });
const sort = (nom: string, effects: object, cn = 2): EntreeVivante<SpellData> => sortDeTest(nom, {
  cn, range: { kind: 'distance', value: 40, unite: 'm' }, target: { kind: 'count', n: 1 }, duration: { kind: 'rounds', value: 3 }, effects,
} as Partial<SpellData>);
const BLESSE = { op: 'wounds', amount: BASE, parDR: { every: 1, amount: 1, de: 'incantation' }, ignoreTB: true, ignoreAP: true } as const;
const PORTE = { op: 'perRound', ops: [BLESSE] };

const EFFET = sort('effet-au-round', ops('target', PORTE));
const EFFET_APRES_UN_TEST = sort('effet-au-round-apres-un-test', {
  kind: 'test', test: { characteristic: 'endurance', difficulty: 'intermediaire' }, reussite: ops('target', PORTE), echec: ops('target', PORTE),
});
const DISQUE = { op: 'zone', shape: 'disc', radiusM: 2, perRound: ops('target', BLESSE) };
const ZONE = sort('zone-au-round', ops('caster', DISQUE));
const EFFET_A_NI_0 = sort('effet-au-round-ni-0', ops('target', PORTE), 0);
const ZONE_A_NI_0 = sort('zone-au-round-ni-0', ops('caster', DISQUE), 0);
const SORTS = [EFFET, EFFET_APRES_UN_TEST, ZONE, EFFET_A_NI_0, ZONE_A_NI_0];

/** Un lanceur (Langue 85) et une cible à 6 m, en combat. */
function ouvrirLeCombat(resistance: Partial<Combatant> = {}) {
  const lanceur = combattantDeTest({
    id: 'lanceur', label: 'Lanceur', camp: 'groupe', pos: { x: 2, y: 4 }, characteristics: { intelligence: 50, 'force-mentale': 40 },
    skills: [{ id: 'langue', spec: 'magick', characteristic: 'intelligence', advances: 35 }], spells: SORTS.map((s) => s.id),
  });
  const cible = combattantDeTest({ id: 'cible', label: 'Cible', camp: 'ennemis', pos: { x: 5, y: 4 }, wounds: blessuresDeBase(200), ...resistance });
  const voisin = combattantDeTest({ id: 'voisin', label: 'Voisin', camp: 'ennemis', pos: { x: 6, y: 4 }, wounds: blessuresDeBase(200) });
  const order = [lanceur.id, cible.id, voisin.id];
  const battle: BattleState = {
    combatants: [lanceur, cible, voisin], order, baseOrder: order, turn: 0, round: 1, action: null, selectedSpellId: null,
    reachable: new Map(), movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null,
  };
  const banc = ouvrirLeBanc({ cadence: 'manuel', desFixes: true, catalogue: composerLeJeu({ regles: { 'resistance-a-la-magie-dissipe': false } }) });
  banc.setState({ mode: 'battle', scene: { ...emptyScene('au-round'), metresPerTile: 2 }, battle, party: [lanceur], net: { ...banc.getState().net, gmSeat: 0 } });
  return banc;
}
/** Incante `s` sur la cible à 7 DR (13 sous 85). */
function incanter(banc: Banc, s: EntreeVivante<SpellData>): void {
  const { getState: jeu } = banc;
  jeu().incanterLeSort('lanceur', s.id);
  cliquerSurLeCombattant(jeu, 'cible', { confirm: true });
  jeterLIncantation(jeu());
  jeu().jetImposerLeResultat('cascade', 13, idDeLIncantation(jeu()));
  expect(incantationEnCours(jeu())?.result).toMatchObject({ cast: true, sl: DR });
  jeu().jetValider('cascade');
  draineCascade(jeu);
}
/** Un lancer garanti : son DR est le NI du Sort. */
const forcer = (banc: Banc, s: EntreeVivante<SpellData>): void => {
  jouerFlowEntier(runFlow(banc.getState, banc.setState, { kind: 'effet', effet: { type: 'castSpell', caster: { kind: 'entite', entityId: { id: 'lanceur' } }, spell: { id: s.id }, target: { kind: 'entite', entityId: { id: 'cible' } }, mode: 'forcerLaReussite' } } as never));
};
const vivant = (banc: Banc, id: string) => banc.getState().battle!.combatants.find((c) => c.id === id)!;
const cible = (banc: Banc) => vivant(banc, 'cible');
/** Les Blessures que le combattant `id` perd à chacune des deux prochaines fins de Round. */
const deuxRounds = (banc: Banc, id = 'cible'): number[] => [1, 2].map(() => {
  const avant = vivant(banc, id).wounds.current;
  const ctx: CombatHookCtx = { get: banc.getState, set: banc.setState, battle: banc.getState().battle!, sink: () => {} };
  runCombatHooks('onRoundEnd', ctx);
  return avant - vivant(banc, id).wounds.current;
});

describe('Les Dégâts rejoués chaque Round ajoutent le DR d’Incantation', () => {
  poserLesSorts(...SORTS);

  it.each([
    ['effet porté', EFFET], ['effet porté par la branche d’un Test de la cible', EFFET_APRES_UN_TEST], ['zone', ZONE],
  ])('%s : base + DR à chacun des deux Rounds', (_nom, s) => {
    const banc = ouvrirLeCombat();
    incanter(banc, s);
    expect(deuxRounds(banc)).toEqual([BASE + DR, BASE + DR]);
  });

  it.each([['effet porté', EFFET_A_NI_0], ['zone', ZONE_A_NI_0]])('%s d’un lancer à 0 DR : la base seule', (_nom, s) => {
    const banc = ouvrirLeCombat();
    forcer(banc, s);
    expect(deuxRounds(banc)).toEqual([BASE, BASE]);
  });

  it.each([
    ['le Trait de l’ancre ne réduit que pour elle (LDB 85 l.302)', { traits: [{ id: 'resistance-a-la-magie', value: 2 }] }, DR - 2, DR],
    // Son Contre-sort du Round déjà tenté. DPG 21 l.139 ; LDB 46 l.159
    ['le plus haut Talent des occupants réduit pour tous (LDB 10 l.1022)', { talents: [{ talentId: 'resistance-a-la-magie', times: 1 }], dispelledThisRound: true }, DR - 2, DR - 2],
  ])('zone ancrée sur un résistant : %s', (_nom, resistance, pourLAncre, pourLeVoisin) => {
    for (const [id, dr] of [['cible', pourLAncre], ['voisin', pourLeVoisin]] as const) {
      const banc = ouvrirLeCombat(resistance as Partial<Combatant>);
      incanter(banc, ZONE);
      expect(banc.getState().battle!.zones?.[0].drDIncantation).toBe(DR);
      expect(deuxRounds(banc, id), id).toEqual([BASE + dr, BASE + dr]);
    }
  });

  it('un effet posé sans Incantation (objet, Trait) rejoue sa valeur fixe', () => {
    const banc = ouvrirLeCombat();
    const fixe: GameOp = { op: 'perRound', ops: [{ op: 'wounds', amount: BASE, ignoreTB: true, ignoreAP: true }] };
    applyOps(cible(banc), [fixe], { catalogue: banc.getState().catalogue, auteurId: null, idNeuf: idsDeTest, issue: issueDeMarge(4), defaultDurationRounds: 3 });
    expect(cible(banc).activeEffects?.[0]).not.toHaveProperty('drDIncantation');
    expect(deuxRounds(banc)).toEqual([BASE, BASE]);
  });
});
