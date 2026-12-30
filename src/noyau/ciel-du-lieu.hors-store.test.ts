import { describe, expect, it } from 'vitest';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import type { CielEcrit } from '../data/schemas/grammaire/valeurs/meteo';
import { cielPose, ligneDAttaqueDuCiel, severiteDExposition, type CielDeMer } from '../engine/ciel';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { EMPTY_FLOW } from '../engine/flowCore';
import type { Weather } from '../engine/travelStages';
import { montantDe } from '../engine/types';
import { ouvrirLeBanc } from './banc.testkit';
import { modificateursDeVisibiliteDuTir } from './combat/environnement';
import { runFlow } from './effets/effets';
import type { Jeu } from './etat';
import { meteoDuLieu, tempeteDuLieu } from './meteoDuLieu';
import { voyageSous } from './meteoDuLieu.testkit';
import { testFlow } from './monde/flow';
import { fxDuLieu } from './monde/meteo';
import { emptyScene } from './monde/scene';
import { testOuvert } from './testDeScene.testkit';

/**
 * UN SEUL CIEL (#6655, #6383) : le même degré fait la même chose au jeu, que la scène l'écrive, que l'aube d'une Étape le tire
 * ou qu'un jour de mer le porte. EDOC 08 l.50-92 ; MDG 13 l.162-247
 */
const CAT = catalogueDuProcessus();
const MARIN = combattantDeTest({ id: 'h1', label: 'Marin', camp: 'groupe', skills: [{ id: 'athletisme', characteristic: 'agilite', advances: 0 }] });

const SANS_EFFET: CielDeMer = { precipitations: 'aucune', temperature: 'mediane', visibilite: 'degage', vent: 'brise-fraiche' };
const PORTEURS = {
  scene: (ciel: CielEcrit): Partial<Jeu> => ({ scene: { ...emptyScene('sous-le-ciel', 6, 6, CAT), meteo: ciel }, travelPlan: null }),
  etape: (ciel: CielEcrit): Partial<Jeu> => ({ scene: null, travelPlan: voyageSous(ciel.temps!.id as Weather) as unknown as Jeu['travelPlan'] }),
  jourDeMer: (ciel: CielEcrit): Partial<Jeu> => ({ scene: null, travelPlan: { routeId: 'r', mode: 'mer', sea: { heading: 'est', windFrom: 'ouest', weather: { ...SANS_EFFET, ...cielPose(ciel) } } } as unknown as Jeu['travelPlan'] }),
};

/** Tout ce que le ciel du lieu fait au jeu sous `etat`, par les lecteurs du jeu. */
function effets(etat: Partial<Jeu>) {
  const banc = ouvrirLeBanc({ etat: { party: [MARIN], ...etat } });
  runFlow(banc.getState, banc.setState, testFlow({ skill: { id: 'athletisme' }, drRequis: 0 }, EMPTY_FLOW, EMPTY_FLOW));
  const lieu = meteoDuLieu(banc.getState());
  const tir = lieu.subi && ligneDAttaqueDuCiel(lieu.subi, 'distance');
  return {
    athletisme: (testOuvert(banc.getState())!.mods ?? []).map((m) => m.value),
    tir: tir ? montantDe(tir) : 0,
    vueA30m: modificateursDeVisibiliteDuTir(banc.getState, MARIN, 30).map((l) => l.dr),
    exposition: severiteDExposition(lieu),
    tempete: tempeteDuLieu(banc.getState()) !== undefined,
    particules: fxDuLieu(lieu).temps?.precip?.density ?? 0,
  };
}
const RIEN = { athletisme: [], tir: 0, vueA30m: [], exposition: 'clement', tempete: false, particules: 0 };

const CAS: [string, CielEcrit, (keyof typeof PORTEURS)[], Partial<ReturnType<typeof effets>>][] = [
  ['pluie (EDOC 08 l.76)', { temps: { id: 'pluie' } }, ['scene', 'etape'], { tir: -10, exposition: 'difficile', particules: 0.3 }],
  ['pluie diluvienne (EDOC 08 l.82)', { temps: { id: 'pluie-diluvienne' } }, ['scene', 'etape'], { athletisme: [-10], tir: -20, exposition: 'extreme', tempete: true, particules: 0.55 }],
  ['précipitations abondantes (MDG 13 l.187-200)', { precipitations: { id: 'abondantes' } }, ['scene', 'jourDeMer'], { athletisme: [-20], particules: 0.3 }],
  ['température glaciale (MDG 13 l.202-224)', { temperature: { id: 'glaciale' } }, ['scene', 'jourDeMer'], { exposition: 'extreme' }],
  ['brouillard (MDG 13 l.226-242)', { visibilite: { id: 'brouillard' } }, ['scene', 'jourDeMer'], { vueA30m: [-2] }],
  ['violente tempête (MDG 13 l.247 ; LDB 14 l.76)', { vent: { id: 'violente-tempete' } }, ['scene', 'jourDeMer'], { tir: -20, tempete: true }],
];

describe('un degré du ciel fait la même chose, qui que ce soit qui le porte', () => {
  it.each(CAS.flatMap(([nom, ciel, porteurs, attendu]) => porteurs.map((p) => [nom, p, ciel, attendu] as const)))('%s, portée par : %s', (_nom, porteur, ciel, attendu) => {
    expect(effets(PORTEURS[porteur](ciel))).toEqual({ ...RIEN, ...attendu });
  });

  it('sans ciel, rien', () => {
    expect(effets({ scene: emptyScene('sans-ciel', 6, 6, CAT), travelPlan: null })).toEqual(RIEN);
  });
});
