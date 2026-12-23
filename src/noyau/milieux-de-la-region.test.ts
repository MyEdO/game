/**
 * LES MILIEUX D'UNE RÉGION (MyEdO/game#5491) : une région lit les milieux de la plus interne de sa lignée qui en déclare ;
 * un milieu demandé se trouve dans un milieu présent qui l'est, ou dont un parent l'est. VDM 12 l.147 ; MSRC 04 l.17
 */
import { describe, expect, it } from 'vitest';
import { emptyWorldMap, enVille, milieuxDe, type WorldMap } from './worldMap';
import { trouveDans } from '../engine/milieux';
import { regionDeTest } from '../engine/lieuDeTest.testkit';
import { CONIFERES, FORET, PRAIRIE, QUARTIER, VILLE, catalogueDesMilieux } from '../engine/milieuxDeTest.testkit';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';

const DUCHE = regionDeTest('duche');
const FIEF_NU = regionDeTest('fief-nu');
const FIEF_BOISE = regionDeTest('fief-boise');
const maison = { maison: 'milieux de la fixture' };

/** Un duché de prairies et de conifères ; un fief qui ne déclare rien, un fief qui déclare la forêt. */
const CARTE: WorldMap = {
  ...emptyWorldMap('monde'),
  regions: [
    { id: DUCHE, label: 'Duché', milieux: [PRAIRIE, CONIFERES], provenanceDesMilieux: maison },
    { id: FIEF_NU, label: 'Fief nu', parent: { id: DUCHE } },
    { id: FIEF_BOISE, label: 'Fief boisé', parent: { id: DUCHE }, milieux: [FORET], provenanceDesMilieux: maison },
  ],
};
const region = (id: string) => CARTE.regions!.find((r) => r.id === id);

describe('les milieux d’une région (MyEdO/game#5491)', () => {
  it('une région sans milieux lit ceux de sa parente ; une région qui en déclare lit les siens', () => {
    expect([milieuxDe(CARTE, region(FIEF_NU)), milieuxDe(CARTE, region(FIEF_BOISE)), milieuxDe(CARTE, undefined)]).toEqual([[PRAIRIE, CONIFERES], [FORET], []]);
  });

  it('une herbe de forêt se trouve dans les conifères ; une herbe de conifères ne se trouve pas dans une forêt quelconque', () => {
    const cat = catalogueDesMilieux();
    expect([trouveDans([CONIFERES], [FORET], cat), trouveDans([FORET], [CONIFERES], cat), trouveDans([FORET], [PRAIRIE, FORET], cat), trouveDans([], [FORET], cat)])
      .toEqual([true, false, true, false]);
  });
});

describe('`enVille` : tous les milieux de la région sont la ville ou en descendent (MyEdO/game#7191)', () => {
  const [CITE, FAUBOURG, QUARTIERS, MIXTE, CAMPAGNE] = ['cite', 'faubourg', 'quartiers', 'mixte', 'campagne'].map((id) => regionDeTest(id));
  const lieux = [CITE, FAUBOURG, QUARTIERS, MIXTE, CAMPAGNE].map((r) => lieuDeTest(`lieu-${r}`));
  const VILLES: WorldMap = {
    ...emptyWorldMap('villes'),
    regions: [
      { id: CITE, label: 'Cité', milieux: [VILLE], provenanceDesMilieux: maison },
      { id: FAUBOURG, label: 'Faubourg', parent: { id: CITE } },
      { id: QUARTIERS, label: 'Quartiers', milieux: [QUARTIER], provenanceDesMilieux: maison },
      { id: MIXTE, label: 'Bourg et prés', milieux: [VILLE, PRAIRIE], provenanceDesMilieux: maison },
      { id: CAMPAGNE, label: 'Campagne' },
    ],
    places: [CITE, FAUBOURG, QUARTIERS, MIXTE, CAMPAGNE].map((r, i) => ({ id: lieux[i], label: r, pos: { x: i, y: 0 }, scene: { id: `scene-${r}` }, region: { id: r } })),
    routes: [{ id: 'rue', a: { id: lieux[0] }, b: { id: lieux[1] }, km: 1, modes: ['pied'], region: { id: CITE } }],
  } as WorldMap;

  it('la cité, le faubourg qui en hérite, le quartier qui descend de la ville et la rue de la cité sont en ville ; le bourg mêlé de prés, la campagne sans milieux et nulle part ne le sont pas', () => {
    const cat = catalogueDesMilieux();
    expect([...lieux.map((lieu) => enVille(VILLES, { lieu }, cat)), enVille(VILLES, { route: 'rue' }, cat), enVille(VILLES, undefined, cat)])
      .toEqual([true, true, true, false, false, true, false]);
  });
});
