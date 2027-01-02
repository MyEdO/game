/**
 * Les extensions nées des bêtes d'Ulthuan et de Naggaroth, sur des entrées de fixture : la reconstitution en Rounds, la
 * valeur de Test d'une attaque, l'équipement au Test d'Exposition et l'attaque immédiate de l'IA.
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { poserLeDataset } from '../../data/datasetDeTest.testkit';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { TOUTES_LES_OPS } from '../../data/schemas/grammaire/toutesLesOps.testkit';
import { parserSousCatalogue } from '../../data/schemas/catalogue/references';
import { combatValue } from '../../engine/modeDeCombat';
import { appliquerProfilDuTrait } from '../../engine/items/profilEffectif';
import type { FlowTest } from '../../engine/flowCore';
import { TIME_COST } from '../../engine/timeCost';
import type { Combatant, Weapon } from '../../engine/types';
import { testScene } from '../../scenes/scene.testkit';
import { catalogueDuBanc, ouvrirLeBanc, SANS_DEROUTE, type Banc } from '../banc.testkit';
import { lesDesA } from '../battleRng.testkit';
import { draineCascade } from '../cascade.testkit';
import { heroFaceAUnEnnemi, reluDans } from '../combatDeTest.testkit';
import { buildAiInput } from './vueIA';
import { constaterLesMisesHorsDeCombat } from './finDeCombat';
import { previewAttack } from './apercu';
import { chooseEnemyAction } from '../monde/ai';
import { jouerLeTourDeLIA } from '../ouvertureDuTour.testkit';
import { combatConditionCtx } from './flowEval';
import { lignesDuJeteur } from './jetDuTestDeclenche';
import { poserLesBlessures } from '../../engine/characteristics';
import { poserLInventaire } from '../../engine/items/pose';

const source = { book: 'LDB', page: 0 };
const REVENANT = { id: 'revenant-de-test', type: 'traits', label: 'Revenant de test', source, effects: [{ trigger: 'onDeath', on: 'soi', flow: { kind: 'effet', effet: {
  type: 'ops', on: 'caster', ops: [{ op: 'scheduleRespawn', creature: { id: 'self' }, delayRounds: 2, blessures: { de: { n: 2, sides: 4 } } }],
} } }] } as never;
const FRACAS = {
  id: 'fracas-de-test', type: 'maneuvers', label: 'Fracas de test', kind: 'technique', activation: 'action', coutEnAvantage: 0, ciblage: 'adversairesAutour', range: 10,
  effects: [{ trigger: 'onHit', on: 'victime', flow: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'wounds', amount: 12 }] } } }], source,
} as never;
const PORTE_FRACAS = { id: 'trait-de-fracas-de-test', type: 'traits', label: 'Fracas de test', grantsManeuvers: [{ id: 'fracas-de-test' }], source } as never;
poserLeDataset('maneuvers', (livre) => [...livre, FRACAS]);
poserLeDataset('traits', (livre) => [...livre, REVENANT, PORTE_FRACAS]);

let banc: Banc;
let H: Combatant;
let E: Combatant;
const g = () => banc.getState();
beforeEach(() => {
  banc = ouvrirLeBanc({ catalogue: catalogueDuBanc(SANS_DEROUTE) });
  ({ H, E } = heroFaceAUnEnnemi(banc, testScene()));
});

it('une reconstitution en Rounds rend un revenant à ses Blessures tirées, sans DR', () => {
  E.traits = [{ id: 'revenant-de-test' }];
  lesDesA(5, 99, () => {
    E.dead = true;
    poserLesBlessures(E, { ...E.wounds, current: 0 });
    constaterLesMisesHorsDeCombat(banc.getState, banc.setState);
    draineCascade(banc.getState);
  });
  const [du] = g().battle!.reconstitutions!;
  expect([du.executeAt - g().gameTime, du.respawn?.summon.blessures]).toEqual([2 * TIME_COST.combatRound, 8]);
});

it('le délai se dit en jours ou en Rounds, jamais les deux ni aucun', () => {
  const admis = (o: object) => parserSousCatalogue(TOUTES_LES_OPS.gameOp, { op: 'scheduleRespawn', creature: { id: 'self' }, ...o }, catalogueDuProcessus()).success;
  expect([admis({ delayDays: 1 }), admis({ delayRounds: 1 }), admis({}), admis({ delayDays: 1, delayRounds: 1 })]).toEqual([true, true, false, false]);
});

it('la valeur imprimée d’une arme de Trait se lit à l’attaque, à l’aperçu comme à la valeur du jet', () => {
  H.characteristics = { ...H.characteristics, 'capacite-de-combat': 40 };
  const griffes: Weapon = { label: 'Griffes', type: 'melee', natural: true, damage: { plusBF: true, flat: 3 }, qualities: [], uid: 'griffes' };
  const arme = appliquerProfilDuTrait(griffes, { damage: griffes.damage, ajustements: { value: 62 } }, g().catalogue);
  const sans = combatValue(H, 'melee', griffes, g().catalogue);
  expect([combatValue(H, 'melee', arme, g().catalogue), previewAttack(banc.getState, H, E, undefined, { weapon: arme }).base]).toEqual([62, 62]);
  expect(sans).not.toBe(62);
});

it('l’équipement du jeteur pèse au Test d’Exposition de son volet seul', () => {
  const test = (contexte?: FlowTest['contexte']): FlowTest => ({ skill: { id: 'resistance' }, ...(contexte ? { contexte } : {}) });
  poserLInventaire(H, [{ uid: 'fourrure', trappingId: 'peau-de-phoque', label: 'Fourrure', kind: 'misc', qualities: [], equipped: true, enc: 1, capabilities: { drContreLeFroid: 2 } }] as never);
  const dr = (contexte?: FlowTest['contexte']) => lignesDuJeteur(test(contexte), H, combatConditionCtx(H, { caster: H, catalogue: g().catalogue }), g().catalogue).surLeDR.map((l) => l.dr);
  expect([dr('froid'), dr('chaleur').includes(2), dr()]).toEqual([[2], false, []]);
});

describe('l’IA et l’attaque immédiate qui prend l’Action', () => {
  it('la décide quand elle atteint un adversaire, et la joue par le geste du joueur', () => {
    E.traits = [{ id: 'trait-de-fracas-de-test' }];
    banc.setState({ battle: { ...g().battle! } });
    expect(chooseEnemyAction(buildAiInput(E, g))).toEqual({ kind: 'attaqueDeZone', attaqueId: 'fracas-de-test' });
    const avant = reluDans(g, H).wounds.current;
    jouerLeTourDeLIA(banc, H.id, E.id);
    expect(reluDans(g, H).wounds.current).toBeLessThan(avant);
  });

  it('ne la décide pas hors de portée de tous', () => {
    E.traits = [{ id: 'trait-de-fracas-de-test' }];
    E.pos = { x: 1, y: 1 };
    H.pos = { x: 18, y: 18 };
    banc.setState({ battle: { ...g().battle! } });
    expect(chooseEnemyAction(buildAiInput(E, g)).kind).not.toBe('attaqueDeZone');
  });
});
