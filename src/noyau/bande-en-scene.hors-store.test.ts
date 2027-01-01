/**
 * LA BANDE QUI SURVIENT DANS UNE SCÈNE : l'op `embuscadeDeRoute`, hors d'un trajet, y fait entrer sa bande à la place qui en
 * attend une, combat ouvert ou renfort. LRC 093 l.17, l.55 ; PDTC 63 l.51 ; MyEdO/game#6595
 */
import { beforeEach, describe, expect, it } from 'vitest';
import type { Effect, FlowDeScene } from '../data/schemas/defs-scenes/effets';
import { chebyshev } from '../engine/grid';
import { testScene } from '../scenes/scene.testkit';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { draineEtapes } from './cascade.testkit';
import { jouerLaFinDuRound } from './combat/passageDuTour';
import { heroDuDuel } from './combatDeTest.testkit';
import { applyEffects } from './effets/effets';
import { jouerFlowEntier } from './effets/marche';
import { refusDesOps } from './effets/refus';
import type { EncounterDef, Scene } from './monde/scene';

let banc: Banc;
const g = () => banc.getState();
const bataille = () => g().battle!;
const survenir = (count: number, surpris = false): Extract<Effect, { type: 'ops' }> => ({ type: 'ops', on: 'groupe', ops: [{ op: 'embuscadeDeRoute', surpris, bande: [{ id: 'mutant', count }] }] });
const ennemis = () => bataille().combatants.filter((c) => c.camp === 'ennemis').map((c) => c.id);

/** La scène du banc sans ses mutants : la bande y entre par `loin` ou par `pres`, le groupe en (6,10). */
function scene(attendue: Partial<EncounterDef> = {}): Scene {
  const base = testScene();
  const bande = (id: string, reste: Partial<EncounterDef> = {}): EncounterDef => ({ id, adversaire: { id }, ...reste });
  return {
    ...base, entryPoints: { ...base.entryPoints, loin: { x: 14, y: 2 }, pres: { x: 9, y: 9 } },
    encounters: [...base.encounters, bande('loin'), bande('pres', attendue)],
  };
}
function explorer(attendue?: Partial<EncounterDef>): void {
  banc.setState({ screen: 'campaign', party: [heroDuDuel()] });
  g().lancerLaScene(scene(attendue));
  banc.setState({ partyPos: { x: 6, y: 10 } });
}
const jouer = (count: number, surpris?: boolean): void => { jouerFlowEntier(applyEffects(g, banc.setState, [survenir(count, surpris)])); draineEtapes(g, 60); };
const ouvrirLeRound = (round: number): void => { jouerLaFinDuRound(g, banc.setState, { round, lignes: [] }); draineEtapes(g, 60); };

beforeEach(() => { banc = ouvrirLeBanc({ desFixes: true }); });

describe('une bande survient dans la scène explorée', () => {
  it('elle attaque par la place la plus proche, et donne au combat la victoire de la rencontre qui l’attendait', () => {
    const onVictory: FlowDeScene = { kind: 'effet', effet: { type: 'setFlag', flag: 'repoussee' } };
    explorer({ onVictory });
    const avant = g().scene!.encounters.map((e) => e.id);
    jouer(2);
    expect(ennemis()).toHaveLength(2);
    for (const c of bataille().combatants) if (c.camp === 'ennemis') expect(chebyshev(c.pos!, { x: 9, y: 9 })).toBeLessThanOrEqual(2);
    expect(bataille().onVictory).toEqual(onVictory);
    expect(g().scene!.encounters.map((e) => e.id).slice(0, avant.length), 'celles de la scène restent').toEqual(avant);
  });

  it('une deuxième y entre après la première, sous une rencontre à elle', () => {
    explorer();
    jouer(1);
    const premiere = ennemis();
    banc.setState({ battle: null, mode: 'exploration' });
    jouer(2);
    expect(ennemis()).toHaveLength(2);
    expect(ennemis().filter((id) => premiere.includes(id))).toEqual([]);
  });

  it('en plein combat, elle entre en renfort sans redonner les évènements de la rencontre attendue', () => {
    explorer({ auRound: [{ round: 2, chaqueRound: true, flow: { kind: 'effet', effet: survenir(1) } }] });
    jouer(1);
    ouvrirLeRound(2);
    expect(ennemis()).toHaveLength(2);
    ouvrirLeRound(3);
    expect(ennemis(), 'un par Round, jamais deux').toHaveLength(3);
    expect(bataille().auRound).toHaveLength(1);
  });

  it('sans place qui l’attende, elle est refusée', () => {
    explorer();
    banc.setState({ scene: { ...g().scene!, encounters: [] } });
    expect(refusDesOps(g(), survenir(1), undefined)).toEqual({ motif: 'horsDeLaJournee' });
  });
});
