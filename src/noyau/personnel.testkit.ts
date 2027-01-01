/**
 * Une Entreprise de fixture et ses gens : la sorte `FORGE`, dont chaque niveau engage des employés à Conscience
 * professionnelle, et la sorte `CLAN`, dont les recrues deviennent membres ; le banc qui l'ouvre, et ses lectures.
 */
import { mettreLeMJ, ouvrirLeBanc, type Banc } from './banc.testkit';
import { draineCascade, type PoseDe } from './cascade.testkit';
import { applyEffects } from './effets/effets';
import { avecLaPosition } from './compagnies';
import { developper } from './developpement';
import { niveauxEffectifs } from './entreprises';
import { creancierNeuf } from './entreprises.testkit';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { etablissementDeTest, lieuDeTest } from '../engine/lieuDeTest.testkit';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { cleDuNoeud } from '../data/schemas/grammaire/lieu';
import { tableTotale } from '../lib/tableTotale';
import { sourceDeRangee } from '../engine/types';

export const [FORGE, CLAN] = ['forge-de-fixture', 'clan-de-fixture'];
export const [PATRON, ASSOCIE] = ['patron', 'associe'];
export const [VILLE, AILLEURS] = [lieuDeTest('ville'), lieuDeTest('ailleurs')];
export const BIEN = etablissementDeTest('forge-du-patron');
export const REF = { lieu: VILLE, etablissement: BIEN };
const source = { book: 'archives-de-l-empire-3', page: 6 };
const RAGOT = { skill: { id: 'ragot' } };
const niveau = (plus: object) => ({ price: { montant: { brass: 100 }, payeur: 'heros' }, credit: { minimum: 0, interet: 1 }, source, ...plus });

export const LIVRE = {
  'lieux-services.json': [{
    id: FORGE, type: 'lieux-services', label: 'Forge de fixture', icon: 'objet/dague', source, creanciers: [creancierNeuf('Prêteur de fixture')],
    niveaux: [
      niveau({}),
      niveau({ personnel: [{ id: 'arpetes', count: 1, parInvestisseur: true }, { id: 'veilleurs', count: 2 }], apporte: { assistance: { poste: 'arpetes', tests: [RAGOT] } } }),
      niveau({ personnel: [{ id: 'maitres', count: 1, parInvestisseur: true }, { id: 'arpetes', count: 1 }, { id: 'veilleurs', count: 2 }], apporte: { assistance: { poste: 'maitres', tests: [RAGOT], bonus: 20 } } }),
    ],
    marques: [
      { id: 'arpetes', label: 'Arpètes', poste: { conscience: true } },
      { id: 'maitres', label: 'Maîtres', poste: { conscience: true, promu: 'arpetes' } },
      { id: 'veilleurs', label: 'Veilleurs', poste: {} },
    ],
  }, {
    id: CLAN, type: 'lieux-services', label: 'Clan de fixture', icon: 'objet/dague', source, creanciers: [creancierNeuf('Prêteur de fixture')],
    niveaux: [niveau({ personnel: [{ id: 'novices', count: 6 }], apporte: { assistance: { poste: 'novices', aidants: 1, tests: [RAGOT] } } }), niveau({ personnel: [{ id: 'freres', count: 6 }, { id: 'novices', count: 6 }] })],
    marques: [{ id: 'novices', label: 'Novices', poste: {} }, { id: 'freres', label: 'Frères', poste: { promu: 'novices' } }],
  }] as never, // ids de fixture hors de l'index des ids (`catalogueAvec`)
};
export const CATALOGUE = catalogueAvec(LIVRE);


/** La Conscience professionnelle que tire chaque dé, par son nom. */
const DE = { honnete: 1, rancunier: 31, escroc: 56, exigeant: 61, paresseux: 73, improductif: 96 };
type Humeur = keyof typeof DE;

interface Monte { periode?: object[]; catalogue?: typeof CATALOGUE; sorte?: string; niveau?: number; marques?: object[]; investisseurs?: string[]; ici?: typeof VILLE; dette?: object }
/** Le banc : l'Entreprise de la sorte `sorte` au niveau `niveau`, ses gens `marques`, où investissent `investisseurs`, le
 *  groupe au lieu `ici` ; le MJ siège, ses dés tombent en étapes. */
export function monter({ catalogue = CATALOGUE, sorte = FORGE, niveau: n = 1, marques = [], investisseurs = [PATRON], ici = VILLE, dette, periode }: Monte = {}): Banc {
  const heros = (id: string) => combattantDeTest({ id, label: id, camp: 'groupe', skills: [{ id: 'ragot', advances: 5, characteristic: 'sociabilite' }] });
  const banc = ouvrirLeBanc({ catalogue, graine: 3, desFixes: true, etat: { party: [PATRON, ASSOCIE].map(heros) } });
  const lieu = (id: typeof VILLE) => ({ id, label: id, pos: { x: 0, y: 0 }, scene: { id } });
  banc.setState((s) => ({
    worldMap: { id: 'w', label: 'W', routes: [], places: [{ ...lieu(VILLE), services: [{ id: BIEN, kind: { id: sorte }, niveau: n, ...(marques.length ? { marques } : {}) }] }, lieu(AILLEURS)] } as never,
    tenants: { [cleDuNoeud(REF)]: { heros: { id: PATRON } } } as never,
    entreprises: { [cleDuNoeud(REF)]: { investi: tableTotale(investisseurs, () => 100), ...(dette ? { dette } : {}), ...(periode ? { periode } : {}) } } as never,
    ...avecLaPosition(s, { lieu: ici }),
  }));
  mettreLeMJ(banc);
  return banc;
}
export const service = (banc: Banc) => banc.getState().worldMap!.places[0].services?.[0];
/** Les gens de l'établissement, par poste, ou par poste et Conscience professionnelle (`humeurs`). */
export const gens = (banc: Banc) => (service(banc)?.marques ?? []).reduce<Record<string, number>>((n, m) => ({ ...n, [m.id]: (n[m.id] ?? 0) + (m.compte ?? 1) }), {});
export const humeurs = (banc: Banc, id: string) => (service(banc)?.marques ?? []).filter((m) => m.id === id).map((m) => [m.conscience?.replace('conscience-', ''), m.compte ?? 1, ...(m.attente ? ['absent'] : [])]);
/** Joue `geste`, les dés des Consciences aux humeurs `tirees` dans l'ordre, honnêtes au-delà, tout autre dé sur `puis`. */
export function jouer(banc: Banc, geste: () => void, tirees: Humeur[] = [], puis = 1): Banc {
  const reste = [...tirees];
  geste();
  const pose: PoseDe = (e) => (e.kind === 'conscienceDUnEmploye' ? DE[reste.shift() ?? 'honnete'] : puis);
  draineCascade(banc.getState, 200, pose);
  return banc;
}
export const monte = (banc: Banc, tirees?: Humeur[]) => jouer(banc, () => developper(banc.getState, banc.setState, REF), tirees);
export const jouerOps = (banc: Banc, ops: object[], tirees?: Humeur[], puis?: number) =>
  jouer(banc, () => applyEffects(banc.getState, banc.setState, [{ type: 'ops', on: 'heros', heroId: PATRON, ops } as never], undefined, 'Événement de fixture', { heroId: PATRON, source: sourceDeRangee('rangee-de-fixture') } as never), tirees, puis);
export const niveauAtteint = (banc: Banc) => niveauxEffectifs(banc.getState())[cleDuNoeud(REF)];
export const honnetes = (id: string, compte: number) => ({ id, compte, conscience: 'conscience-honnete' });
export const PLEINE = [honnetes('arpetes', 1), { id: 'veilleurs', compte: 2 }];
