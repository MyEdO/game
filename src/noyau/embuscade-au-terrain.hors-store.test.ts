/**
 * L'EMBUSCADE AU TERRAIN (MyEdO/game#7466) : la Discrétion d'un embusqueur dont le Trait ne vaut qu'en forêt, au lieu, à la
 * route ou à la scène où se tient le groupe ; et le Test de Discrétion que chacun fait. LDB 85 l.29 ; LDB 13 l.77
 *
 * Trait, Spécialisations, milieux et carte DÉCLARÉS par la suite.
 */
import { describe, expect, it } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { lesDesA } from './battleRng.testkit';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { CONIFERES, FORET, LIVRE_DES_MILIEUX, PRAIRIE } from '../engine/milieuxDeTest.testkit';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { setCadence } from '../engine/cadence';
import { EMPTY_FLOW, type FlowTest } from '../engine/flowCore';
import { applySurprise } from './combatFlow';
import { runCombatFlow } from './combat/triggeredTest';
import { runFlow } from './combatEffects';
import { apportsDuPorteur } from './soldeDuJet';
import { cibleDuTest } from '../engine/tests';
import { garanti } from '../lib/garanti';
import type { RefDesignee } from '../data/schemas/grammaire/ref';
import type { Combatant } from '../engine/types';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { avecLaPosition } from './compagnies';
import { carteEcrite } from './worldMap';
import { emptyScene } from './monde/scene';

const DES_BOIS = 'des-bois-de-fixture';
const [HORS_DES_MURS, DANS_LES_RUES] = ['hors-des-murs-de-fixture', 'dans-les-rues-de-fixture'];
const CATALOGUE = catalogueAvec({
  ...LIVRE_DES_MILIEUX,
  'skills.json': garanti(catalogueDuProcessus('bibliotheque')['skills.json'], 'skills.json', 'Compétences du processus').map((c) => (c.id === 'discretion'
    ? { ...c, specs: [{ id: HORS_DES_MURS, label: 'Hors des murs', horsDesMurs: true }, { id: DANS_LES_RUES, label: 'Dans les rues' }] } : c)),
  'traits.json': [{ id: DES_BOIS, type: 'traits', label: 'Des bois', source: { book: 'livre-de-base', page: 338 },
    passive: [{ op: 'skillDRBonus', skill: { id: 'discretion' }, milieux: [FORET], bonus: { bonusOf: 'agilite' } }] }],
});
type Site = { milieu?: typeof FORET; ambiance?: 'interieur' | 'exterieur'; taille?: 2; enRoute?: true };

/** Le groupe, d'un héros et de son ami, au lieu de terrain `milieu` et de Taille `taille`, ou sur sa route si `enRoute` ;
 *  aucune carte sans milieu ; sa scène est d'`ambiance`. */
function auSite({ milieu, ambiance = 'exterieur', taille, enRoute }: Site, traits: { id: string }[] = []): Banc {
  setCadence('manuel');
  const heros = combattantDeTest({ id: 'h', kind: 'heros', label: 'Héros', characteristics: { agilite: 40 }, traits });
  const banc = ouvrirLeBanc({ catalogue: CATALOGUE, etat: { party: [heros, combattantDeTest({ id: 'ami', kind: 'heros', label: 'Ami' })], scene: { ...emptyScene('s', 5, 5), ambiance } } });
  if (milieu) banc.setState((s) => ({ ...(enRoute ? { travelPlan: { routeId: 'chemin' } as never } : avecLaPosition(s, { lieu: lieuDeTest('halte') })), worldMap: carteEcrite({
    id: 'carte', label: 'Carte', params: { hoursPerDay: 6 },
    routes: [{ id: 'chemin', a: { id: 'halte' }, b: { id: 'relais' }, km: 20, modes: ['pied'], perilDie: 0, region: { id: 'pays' } }],
    regions: [{ id: 'pays', label: 'Pays', milieux: [milieu], provenanceDesMilieux: { maison: 'fixture' } }],
    places: [
      { id: 'halte', label: 'Halte', pos: { x: 0, y: 0 }, scene: { id: 's' }, region: { id: 'pays' }, ...(taille ? { taille } : {}) },
      { id: 'relais', label: 'Relais', pos: { x: 9, y: 0 }, scene: { id: 's' }, region: { id: 'pays' } },
    ],
  }) }));
  return banc;
}
const SITES: [string, Site, boolean][] = [
  ['en forêt', { milieu: FORET }, true],
  ['dans un milieu que la forêt contient', { milieu: CONIFERES }, true],
  ['hors forêt', { milieu: PRAIRIE }, false],
  ['en scène d’intérieur, le lieu en forêt', { milieu: FORET, ambiance: 'interieur' }, false],
  ['dans une agglomération de la forêt', { milieu: FORET, taille: 2 }, false],
  ['sur une route de forêt', { milieu: FORET, enRoute: true }, true],
  ['sans carte', {}, false],
];

describe('l’embuscade d’une créature des bois', () => {
  /** Le DR figé de l'embusqueur d'Agilité 40, au d100 20. */
  const drDeLEmbusqueur = (site: Site, traits: { id: string }[]): number | undefined => {
    const banc = auSite(site);
    const bete = combattantDeTest({ id: 'e', kind: 'ennemi', label: 'Bête', characteristics: { agilite: 40 }, traits });
    banc.setState((s) => ({ battle: { combatants: [...s.party, bete], order: ['h', 'e'], turn: -1, round: 1, log: [], over: null } as never }));
    lesDesA(1, 20, () => applySurprise(banc.getState, banc.setState, 'groupe'));
    return banc.getState().pendingCascade?.participants[0]?.meta?.opposed?.aT.sl;
  };
  it.each(SITES)('%s : son Bonus d’Agilité au DR', (_, site, vaut) => {
    const nu = drDeLEmbusqueur(site, []);
    expect(nu).toBe(2);
    expect(drDeLEmbusqueur(site, [{ id: DES_BOIS }])).toBe(vaut ? 6 : 2);
  });
});

describe('le Test déclenché en combat', () => {
  const DISCRETION = { skill: { id: 'discretion' }, difficulty: 'intermediaire' } as const;
  /** L'étape du Test `test` que `bete` impose en combat au héros des bois. */
  const etapeDuHeros = (site: Site, test: FlowTest, traits: { id: string }[] = []) => {
    const banc = auSite(site, [{ id: DES_BOIS }]);
    const bete = combattantDeTest({ id: 'e', kind: 'ennemi', label: 'Bête', characteristics: { agilite: 40 }, traits });
    banc.setState((s) => ({ battle: { combatants: [...s.party, bete], order: ['h', 'e'], turn: 0, round: 1, log: [], over: null } as never }));
    lesDesA(1, 20, () => runCombatFlow({ get: banc.getState, set: banc.setState, target: banc.getState().battle!.combatants[0], caster: bete, label: 'Filer' }, { kind: 'test', test, reussite: EMPTY_FLOW, echec: EMPTY_FLOW }));
    return banc.getState().pendingCascade?.participants[0];
  };

  it.each(SITES)('%s : simple, à voies ou opposé, sa ligne porte le +DR du porteur', (_, site, vaut) => {
    const voies = { ...DISCRETION, ou: [{ skill: { id: 'perception' } }] } as FlowTest;
    expect([DISCRETION, voies, { ...DISCRETION, opposed: { attacker: 'initiative', attackerSkill: 'perception' } } as FlowTest].map((t) => etapeDuHeros(site, t)?.siReussite))
      .toEqual(vaut ? [4, 4, 4] : [0, 0, 0]);
  });

  it.each(SITES)('%s : le jet figé de l’adversaire aussi', (_, site, vaut) => {
    const oppose = { skill: { id: 'perception' }, difficulty: 'intermediaire', opposed: { attacker: 'agilite', attackerSkill: 'discretion' } } as FlowTest;
    expect([[], [{ id: DES_BOIS }]].map((traits) => etapeDuHeros(site, oppose, traits)?.meta?.opposed?.aT.sl)).toEqual([2, vaut ? 6 : 2]);
  });
});

describe('le Test de Discrétion que chacun fait', () => {
  it.each(SITES)('%s : la rangée du porteur seul', (_, site, vaut) => {
    const banc = auSite(site, [{ id: DES_BOIS }]);
    runFlow(banc.getState, banc.setState, { kind: 'test', test: { skill: { id: 'discretion' }, difficulty: 'intermediaire', chacun: 'tous' }, reussite: EMPTY_FLOW, echec: EMPTY_FLOW }, 'Se cacher');
    const rangees = banc.getState().pendingCascade?.participants[0]?.participants;
    expect(rangees?.map((r) => [r.id, r.siReussite])).toEqual([['h', vaut ? 4 : 0], ['ami', 0]]);
  });

  /** Les DR de réussite que `c` apporte à son Test de `skill`. */
  const drDeReussite = (s: ReturnType<Banc['getState']>, c: Combatant, skill: RefDesignee) => apportsDuPorteur(s, { porteur: c.id, teste: { skill } }, c, cibleDuTest(40)).cible.apports?.siReussite ?? 0;
  /** Le +DR du porteur à un Test de Discrétion de Spécialisation `spec`. */
  const dr = (site: Site, spec?: string) => {
    const s = auSite(site, [{ id: DES_BOIS }]).getState();
    return drDeReussite(s, s.party[0], { id: 'discretion', ...(spec ? { spec } : {}) });
  };

  it('dans une agglomération de la forêt, la Spécialisation qui se joue hors d’elle le reçoit, l’autre non', () => {
    expect([HORS_DES_MURS, DANS_LES_RUES].map((spec) => dr({ milieu: FORET, taille: 2 }, spec))).toEqual([4, 0]);
  });

  it('sur la route, la scène d’intérieur quittée ne compte pas', () => {
    expect(dr({ milieu: FORET, ambiance: 'interieur', enRoute: true })).toBe(4);
  });

  it('le héros d’une autre compagnie le lit au lieu de la sienne', () => {
    const banc = auSite({ milieu: PRAIRIE });
    const eclaireur = combattantDeTest({ id: 'eclaireur', kind: 'heros', label: 'Éclaireur', characteristics: { agilite: 40 }, traits: [{ id: DES_BOIS }] });
    banc.setState((s) => ({
      worldMap: carteEcrite({ ...s.worldMap!, regions: [...s.worldMap!.regions!, { id: 'bois', label: 'Bois', milieux: [FORET], provenanceDesMilieux: { maison: 'fixture' } }],
        places: [...s.worldMap!.places, { id: 'futaie', label: 'Futaie', pos: { x: 5, y: 5 }, scene: { id: 's' }, region: { id: 'bois' } }] } as never),
      compagnies: [...s.compagnies, { id: 'eclaireurs', label: 'Les éclaireurs', reserve: [{ heros: eclaireur, lieu: null }], position: { lieu: lieuDeTest('futaie') } }],
    }) as never);
    expect(drDeReussite(banc.getState(), eclaireur, { id: 'discretion' })).toBe(4);
  });
});
