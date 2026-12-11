/**
 * LES MILIEUX D'UNE RÉGION (MyEdO/game#5491) : une région lit les milieux de la plus interne de sa lignée qui en déclare ;
 * un milieu demandé se trouve dans un milieu présent qui l'est, ou dont un parent l'est. VDM 12 l.147 ; MSRC 04 l.17
 */
import { describe, expect, it } from 'vitest';
import { emptyWorldMap, milieuxDe, trouveDans, type WorldMap } from './worldMap';
import { regionDeTest } from '../engine/lieuDeTest.testkit';
import { CONIFERES, FORET, PRAIRIE, catalogueDesMilieux } from '../engine/milieuxDeTest.testkit';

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
