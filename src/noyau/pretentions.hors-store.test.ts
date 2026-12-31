/** Les rivaux d'un siège qu'un joueur ne tient plus (`noyau/pretentions.ts`) : qui se lève, où ils vont, quand ils rentrent, et la milice d'une
 *  colonie sans faction. Lustria 86 l.98-100 ; MyEdO/game#7026 */
import { describe, expect, it } from 'vitest';
import { BIBLIOTHEQUE } from '../data/_racines-vivantes.generated';
import { composer } from '../data/schemas/catalogue/catalogue';
import { idDeFixtureSousCatalogue } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { FACTIONS_DU_BANC, GUILDE, LIGUE, factionDeTest } from '../engine/factionsDeTest.testkit';
import { etablissementDeTest } from '../engine/lieuDeTest.testkit';
import { MINUTES_PER_DAY } from '../engine/clock';
import { nombreDHommes } from '../engine/effectifs';
import { catalogueDuBanc, ouvrirLeBanc } from './banc.testkit';
import { avecLaPosition } from './compagnies';
import type { Compagnie } from './etat';
import { enseigneDeLaGarde, rendreLaGarde } from './garde';
import { lireSave } from './persistance/save';
import { sauverLeBanc } from './persistance/save.testkit';
import { dechueDuSiege, enLitige } from './pretentions';
import { A, CONQUERANTS, D, E, REGLAGE, carte } from './tourDeCampagne.testkit';
import { lieuxDeLaMission, missionFinie } from './tourDeCampagne/conduite';
import { leverLesPretendants } from './tourDeCampagne/levees';
import { aPrendre } from './tourDeCampagne/presence';
import { premierTour } from './tourDeCampagne/reglage';
import type { MapPlace } from './worldMap';

const SIEGE = 'siege-de-fixture';
const SOEUR = factionDeTest('soeur-de-la-guilde');
const HOMME = 'soldat' as NonNullable<NonNullable<MapPlace['effectif']>['milice']>[number]['id'];
const CATALOGUE = composer({
  ...BIBLIOTHEQUE,
  'factions.json': [
    ...FACTIONS_DU_BANC.map((f) => (f.id === GUILDE ? { ...f, relations: [{ faction: { id: SOEUR }, attitude: 'allie' }] } : f)),
    { type: 'factions', id: SOEUR, label: 'La sœur', source: { book: 'livre-de-base', page: 1 } },
  ],
  'lieux-services.json': [
    ...catalogueDuBanc()['lieux-services.json'],
    { id: SIEGE, type: 'lieux-services', label: 'Siège de fixture', siege: { tenueSi: { kind: 'flag', expr: 'tenu' } }, niveaux: [{ price: { montant: { brass: 0 }, payeur: 'groupe' }, source: { book: 'livre-de-base', page: 1 } }] },
  ],
} as never, { regles: {} });
const LE_SIEGE = { id: etablissementDeTest('siege'), kind: { id: idDeFixtureSousCatalogue('serviceDeLieu', SIEGE, undefined, CATALOGUE) }, niveau: 1 };
const PRETENDANTS = [{ faction: GUILDE, profil: 'conquerants', label: 'Les rapaces' }, { faction: LIGUE, profil: 'conquerants', label: 'Les marins' }];

/** Le groupe tient en personne le lieu E, où est bâti le siège, et le lieu D est à la ligue ; le tour, de `jours` jours, se clôt. */
function banc({ jours = 40, siens }: { jours?: number; siens?: Compagnie['faction'] } = {}) {
  const b = ouvrirLeBanc({ catalogue: CATALOGUE, etat: { party: [combattantDeTest({ id: 'colon', label: 'Colon', camp: 'groupe' })] } });
  b.setState((s) => ({
    ...avecLaPosition(s, { lieu: A }), reglageDuTour: { ...REGLAGE, pretendants: PRETENDANTS }, profilsDeCompagnie: { conquerants: CONQUERANTS },
    worldMap: { ...carte(), places: carte().places.map((p) => (p.id === E ? { ...p, services: [LE_SIEGE], effectif: { milice: [{ id: HOMME, count: 6 }] } } : p.id === D ? { ...p, tenant: { faction: { id: LIGUE } } } : p)) },
    tenants: { [E]: { compagnie: { id: s.compagnieDuGroupe } } }, tourDeCampagne: premierTour(s.gameTime - jours * MINUTES_PER_DAY, 1, 2),
  }));
  if (siens) b.setState((s) => ({ compagnies: s.compagnies.map((c) => (c.id === s.compagnieDuGroupe ? { ...c, faction: siens } : c)) }));
  const rivaux = () => b.getState().compagnies.filter((c) => c.pilotage?.pretention);
  return { b, rivaux, lever: () => leverLesPretendants(b.getState, b.setState), tenir: (tenu: boolean) => b.setState({ flags: { tenu } }) };
}

describe('la levée des rivaux', () => {
  const leves = (o: Parameters<typeof banc>[0], tenu = false) => {
    const { b, rivaux, lever, tenir } = banc(o);
    tenir(tenu);
    lever();
    lever();
    const dits = b.getState().faitsDuTour.flatMap(({ fait }) => (fait.genre === 'levee' ? [[fait.lieu.id, fait.pretention?.lieu.id, fait.pretention?.tenante.id === b.getState().compagnieDuGroupe]] : []));
    return [rivaux().map((c) => [c.faction, c.pilotage?.pretention]), dits];
  };

  it('au premier du mois, le premier du réglage se lève chez lui, un seul à la fois ; un siège tenu n’attire personne', () => {
    expect(leves({})).toEqual([[[GUILDE, { lieu: E, site: A }]], [[A, E, true]]]);
    expect(leves({ jours: 0 }), 'au cours du mois').toEqual([[], []]);
    expect(leves({}, true), 'tenu').toEqual([[], []]);
  });

  it('ni les siens ni qui le tient pour allié ne viennent : le suivant se lève', () => {
    for (const siens of [GUILDE, SOEUR]) expect(leves({ siens }), siens).toEqual([[[LIGUE, { lieu: E, site: D }]], [[D, E, true]]]);
  });
});

describe('la mission des rivaux', () => {
  it('ils visent le lieu tant que le siège n’est plus tenu, y restent s’ils l’ont pris, et rentrent si on le tient de nouveau', () => {
    const { b, rivaux, lever, tenir } = banc();
    lever();
    const lu = () => {
      const s = b.getState();
      const [c] = rivaux();
      return { dechue: dechueDuSiege(s, E)?.id === s.compagnieDuGroupe, litige: enLitige(s)(GUILDE, s.compagnieDuGroupe), aPrendre: aPrendre(s, GUILDE, E), vise: lieuxDeLaMission(s, c), finie: missionFinie(s, c) };
    };
    expect(lu()).toEqual({ dechue: true, litige: true, aPrendre: true, vise: [E], finie: false });
    tenir(true);
    expect(lu(), 'tenu de nouveau').toMatchObject({ dechue: false, litige: false, vise: undefined, finie: true });
    tenir(false);
    b.setState({ tenants: { [E]: { faction: { id: GUILDE } } } });
    expect(lu(), 'pris').toMatchObject({ dechue: false, litige: false, vise: undefined, finie: false });
  });

  it('la sauvegarde la garde ; un lieu absent de la carte ou une forme inconnue est refusé', () => {
    const { b, rivaux, lever } = banc();
    lever();
    const texte = sauverLeBanc(b);
    const lire = (pretention: object) => {
      const save = JSON.parse(texte) as { data: { compagnies: Compagnie[] } };
      return lireSave(JSON.stringify({ ...save, data: { ...save.data, compagnies: save.data.compagnies.map((c) => (c.pilotage?.pretention ? { ...c, pilotage: { ...c.pilotage, pretention } } : c)) } }), null, CATALOGUE);
    };
    const { pretention } = rivaux()[0].pilotage!;
    expect(lire(pretention!)).toMatchObject({ data: {} });
    for (const refusee of [{ ...pretention, lieu: 'nulle-part' }, { ...pretention, site: 'nulle-part' }, { lieu: E }]) expect(lire(refusee), JSON.stringify(refusee)).toEqual(expect.any(String));
  });
});

describe('la milice d’une colonie sans faction', () => {
  const rendue = (perdue: boolean) => {
    const { b } = banc();
    const garde: Compagnie = { ...enseigneDeLaGarde(b.getState(), E)!, effectif: { milice: [{ id: HOMME, count: 4 }] } };
    b.setState((s) => ({
      compagnies: [...s.compagnies, garde], worldMap: { ...s.worldMap!, places: s.worldMap!.places.map((p) => (p.id === E ? { ...p, effectif: {} } : p)) },
      ...(perdue ? { tenants: { [E]: { faction: { id: GUILDE } } } } : {}),
    }));
    const chassee = rendreLaGarde(b.getState, b.setState, garde.id, true);
    const s = b.getState();
    return [garde.faction, chassee, nombreDHommes(s.worldMap!.places.find((p) => p.id === E)!.effectif ?? {}), s.compagnies.includes(garde), s.postesDesLieux[E]?.prisonniers ?? []];
  };
  it('rentre au lieu, qu’il soit gardé ou pris, sans prisonnier', () => {
    expect(rendue(false)).toEqual([undefined, undefined, 4, false, []]);
    expect(rendue(true)).toEqual([undefined, undefined, 4, false, []]);
  });
});
