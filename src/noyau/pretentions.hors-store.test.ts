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
import { currentSeason } from '../engine/travelStages';
import { catalogueDuBanc, ouvrirLeBanc } from './banc.testkit';
import { avecLaPosition, changerLaCompagnie } from './compagnies';
import type { Compagnie } from './etat';
import { enseigneDeLaGarde, gardeDuLieu, mettreSurPied, rendreLaGarde } from './garde';
import { estUnSecret } from './journal';
import { lireSave } from './persistance/save';
import { sauverLeBanc } from './persistance/save.testkit';
import { dechueDuSiege, enLitige, prendrait, preneurDuLieu } from './pretentions';
import { passerAuPreneur } from './priseDuLieu';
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
  return { b, rivaux, lever: () => leverLesPretendants(b.getState, b.setState), tenir: (tenu: boolean) => b.setState({ flags: { tenu } }), prendre: (preneur: Parameters<typeof passerAuPreneur>[3]) => passerAuPreneur(b.getState, b.setState, { lieu: E }, preneur, []) };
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
  it('ils visent le lieu tant que le siège n’est plus tenu, y restent s’ils l’ont pris, et rentrent si on le tient de nouveau ou si on le reprend', () => {
    const { b, rivaux, lever, tenir, prendre } = banc();
    lever();
    const lu = () => {
      const s = b.getState();
      const [c] = rivaux();
      return { dechue: dechueDuSiege(s, E)?.id === s.compagnieDuGroupe, litige: enLitige(s)({ faction: GUILDE }, s.compagnieDuGroupe, { lieu: E }), aPrendre: aPrendre(s, GUILDE, E), vise: lieuxDeLaMission(s, c), finie: missionFinie(s, c) };
    };
    expect(lu()).toEqual({ dechue: true, litige: true, aPrendre: true, vise: [E], finie: false });
    tenir(true);
    expect(lu(), 'tenu de nouveau').toMatchObject({ dechue: false, litige: false, vise: undefined, finie: true });
    tenir(false);
    prendre({ faction: { id: GUILDE } });
    expect(lu(), 'pris').toEqual({ dechue: false, litige: true, aPrendre: false, vise: [E], finie: false });
    tenir(true);
    prendre({ compagnie: { id: b.getState().compagnieDuGroupe } });
    expect(lu(), 'repris').toMatchObject({ dechue: false, litige: false, vise: undefined, finie: true });
  });

  it('ils ne prennent que lui, et ne se battent pour lui que là où il est ou contre qui les y a envoyés', () => {
    const { b, rivaux, lever, prendre } = banc();
    lever();
    const [rival] = rivaux(), s = b.getState();
    expect([prendrait(rival, E), prendrait(rival, D), prendrait({ ...rival, pilotage: undefined }, D)]).toEqual([true, false, true]);
    expect([preneurDuLieu([rival], E), preneurDuLieu([rival], D)]).toEqual([{ faction: { id: GUILDE } }, undefined]);
    const litige = (x: Parameters<ReturnType<typeof enLitige>>[0], lieu: typeof E) => enLitige(b.getState())(x, s.compagnieDuGroupe, { lieu });
    expect([litige({ id: rival.id, faction: GUILDE }, D), litige({ faction: GUILDE }, E), litige({ faction: GUILDE }, D), litige({ faction: LIGUE }, E)]).toEqual([true, true, false, false]);
    prendre({ faction: { id: LIGUE } });
    expect([litige({ id: rival.id, faction: GUILDE }, D), litige({ faction: GUILDE }, E), litige({ faction: LIGUE }, E), missionFinie(b.getState(), rival)], 'pris par d’autres').toEqual([false, false, true, true]);
  });

  it('la levée contre le groupe lui est dite, même d’un lieu caché ; contre un autre, non', () => {
    const { b, lever } = banc();
    lever();
    b.setState((s) => ({ worldMap: { ...s.worldMap!, places: s.worldMap!.places.map((p) => (p.id === A ? { ...p, when: { kind: 'flag', expr: 'jamais' } } : p)) } }));
    const s = b.getState(), fait = s.faitsDuTour.map((x) => x.fait).find((f) => f.genre === 'levee')!;
    expect(estUnSecret(s, fait)).toBe(false);
    expect(estUnSecret(s, { ...fait, pretention: { ...fait.pretention!, tenante: { id: 'autre', nom: 'Autre' } } })).toBe(true);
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

describe('le lieu pris de force à qui le tenait en personne', () => {
  it('se dit perdu par lui, se reprend en son nom, et se relit', () => {
    const { b, prendre } = banc();
    const nous = () => b.getState().compagnies.find((c) => c.id === b.getState().compagnieDuGroupe)!;
    const prises = () => b.getState().faitsDuTour.flatMap(({ fait }) => (fait.genre === 'prise' ? [[fait.tenant.id, fait.ancien?.id]] : []));
    prendre({ faction: { id: GUILDE } });
    expect([prises(), nous().lieuxPerdus, preneurDuLieu([nous()], E)]).toEqual([[[GUILDE, nous().id]], [E], { compagnie: { id: nous().id } }]);
    const save = JSON.parse(sauverLeBanc(b)) as { data: { compagnies: Compagnie[] } };
    const lire = (lieuxPerdus: unknown) => lireSave(JSON.stringify({ ...save, data: { ...save.data, compagnies: save.data.compagnies.map((c) => ({ ...c, ...(c.lieuxPerdus ? { lieuxPerdus } : {}) })) } }), null, CATALOGUE);
    expect(lire([E])).toMatchObject({ data: {} });
    for (const refusee of [['nulle-part'], E]) expect(lire(refusee), JSON.stringify(refusee)).toEqual(expect.any(String));
    prendre({ compagnie: { id: nous().id } });
    expect([prises()[1], nous().lieuxPerdus, b.getState().tenants[E]]).toEqual([[nous().id, GUILDE], [], { compagnie: { id: nous().id } }]);
  });
});

describe('la milice d’une colonie sans faction', () => {
  /** Un banc en été, six habitants du lieu à l'abattage. */
  const auTravail = () => {
    const rendu = banc(), { b } = rendu;
    let gameTime = b.getState().gameTime;
    while (currentSeason(gameTime, CATALOGUE) !== 'ete') gameTime += MINUTES_PER_DAY;
    b.setState((s) => ({
      gameTime, worldMap: { ...s.worldMap!, places: s.worldMap!.places.map((p) => (p.id === E ? { ...p, effectif: {} } : p)) },
      postesDesLieux: { [E]: { travaux: { abattage: { journees: 0, equipe: { milice: [{ id: HOMME, count: 6 }] } } } } },
    }));
    const equipe = () => nombreDHommes(b.getState().postesDesLieux[E]?.travaux?.abattage?.equipe ?? {});
    return { ...rendu, equipe };
  };
  it.each([['gardé', false, 4], ['pris', true, 0]] as const)('l’assaut arrête ses travaux ; le lieu %s, les vivants y retournent ou non', (_, perdu, aLOuvrage) => {
    const { b, equipe, prendre } = auTravail();
    const garde = gardeDuLieu(b.getState(), E)!;
    mettreSurPied(b.getState, b.setState, E, [garde.id]);
    expect([equipe(), b.getState().compagnies.find((c) => c.id === garde.id)?.travaux]).toEqual([0, { abattage: { milice: [{ id: HOMME, count: 6 }] } }]);
    changerLaCompagnie(b.setState, garde.id, (c) => ({ ...c, effectif: { milice: [{ id: HOMME, count: 4 }] } }));
    if (perdu) prendre({ faction: { id: GUILDE } });
    rendreLaGarde(b.getState, b.setState, garde.id, true);
    expect([equipe(), nombreDHommes(b.getState().worldMap!.places.find((p) => p.id === E)!.effectif ?? {})]).toEqual([aLOuvrage, 4 - aLOuvrage]);
  });
  it('ne défend pas qui l’a prise à la compagnie qui la tenait', () => {
    const { b, prendre } = auTravail();
    expect(nombreDHommes(gardeDuLieu(b.getState(), E)?.effectif ?? {})).toBe(6);
    prendre({ faction: { id: GUILDE } });
    expect(gardeDuLieu(b.getState(), E)).toBeUndefined();
  });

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
