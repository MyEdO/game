/**
 * L'EMBAUCHE EN TAVERNE (Effet `engagerAGages`, étapes parties, `relance` d'`engendrer`) : un client qui se loue entre au
 * groupe à ses gages, sous l'édition de la partie, et quitte la taverne ; attendre fait venir d'autres clients.
 * LDB 75 l.5-7 ; CRB 101 l.13 ; TAV 09 l.7, TAV 21-23 ; MyEdO/game#7489
 */
import { describe, expect, it, vi } from 'vitest';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { idDeFixtureSousCatalogue, catalogueDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { parserSousCatalogue } from '../data/schemas/catalogue/references';
import { effectSchema, type Effect } from '../data/schemas/defs-scenes/effets';
import {
  AUBERGE,
  AUTRE_PROFIL,
  CARRIERE,
  CARRIERE_5E,
  LIVRE_DU_GENERATEUR,
  PROFIL,
  SANS_JUMELLE,
  TAVERNE,
} from '../data/schemas/defs/regles/generateurDeTest.testkit';
import type { Catalogue, EntreeDuDataset } from '../data/schemas/catalogue/catalogue';
import { sexeDuPorteur } from '../data/schemas/catalogue/libelles';
import { bourseOf } from '../engine/bourse';
import { joursParSemaine, MINUTES_PER_DAY } from '../engine/clock';
import { createHero } from '../engine/character';
import { CONSCIENCE_PROFESSIONNELLE, semaineCourante } from '../engine/gages';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { fromBrass, toBrass } from '../engine/money';
import { nomDe } from '../engine/nom';
import { estUnHeros } from '../engine/relations';
import type { Combatant } from '../engine/types';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { drainGroup } from './bourseFlow';
import { SOURCE_DE_TEST, verserEnBourse } from './bourse.testkit';
import { draineEtapes } from './cascade.testkit';
import { applyEffects } from './effets/effets';
import { initialNet } from './etat';
import { decidingSeat } from './netOwnership';
import { appliquerLIntentionDUnSiege } from './intentionsDeSiege';
import { lieuEnVue } from './lieuEnVue';
import { chargerSurLeBanc, sauverLeBanc } from './persistance/save.testkit';
import { carteEcrite } from './worldMap';
import { emptyScene } from './monde/sceneNeuve';

const VIDE = catalogueDeTest({});
const tableId = (id: string) => idDeFixtureSousCatalogue('table', id, undefined, VIDE);
/** Les gages d'une semaine, 24 fois le Statut : Bronze 1 pour le conteur, Bronze 2 pour le géant. */
const GAGES_DU_CONTEUR = 24;
const GAGES_DU_GEANT = 48;

const engager = (id: string, profil: typeof PROFIL, carriere: typeof CARRIERE, niveau: number) => ({
  id: `engager-${id}`, label: `Engager ${id}`,
  flow: { kind: 'effet' as const, effet: { type: 'engagerAGages' as const, personne: { profil: { id: profil }, carriere: { id: carriere }, niveau } } },
});
const parler = (id: string) => ({ id: `parler-${id}`, label: `Parler à ${id}`, flow: { kind: 'effet' as const, effet: { type: 'ouvrirLEtablissement' as const, ecran: 'rumeurs' as const } } });
const CLIENTS = { conteur: { offres: ['parler-conteur', 'engager-conteur'] }, famille: { offres: ['parler-famille'] } };
const table = (id: string, rangees: readonly string[]) => ({
  id: tableId(id), type: 'tables' as const, kind: 'tiree' as const, label: id, source: { book: 'livre-de-base', page: 1 }, die: { n: 1, sides: rangees.length },
  stake: { key: { dataset: 'flux' as const, kind: 'tirage-de-generateur' } }, entries: rangees.map((r, i) => ({ id: r, label: r, min: i + 1, max: i + 1, ops: [] })),
});
const etape = (id: string, laTable: string) => ({ id, label: id, tirage: { sur: 'table' as const, table: { id: tableId(laTable), type: 'table' as const } } });
/** Les apports de `GENERATEUR`, par leur étape. */
const APPORTS: Extract<EntreeDuDataset<'generateurs'>['sortie'], { genre: 'etablissement' }>['apports'] = [
  { etape: { id: 'lit' }, parRangee: { aucun: { offres: ['attendre'], rest: { couchages: [] } }, commune: { offres: ['attendre'], rest: { couchages: [{ id: 'commune' as const, price: { brass: 10 }, source: { book: 'livre-de-base', page: 1 } }] } } } },
  { etape: { id: 'hote' }, parRangee: { geant: { offres: ['parler-geant', 'engager-geant'] } } },
  { etape: { id: 'premiers' }, parRangee: CLIENTS },
  { etape: { id: 'seconds' }, parRangee: CLIENTS },
];
/** Une taverne à deux groupes de clients, tirés à la même table, et une particularité : un géant, ou rien. */
const GENERATEUR = {
  ...TAVERNE, id: idDeFixtureSousCatalogue('generateur', 'taverne-aux-clients', undefined, VIDE),
  etapes: [etape('nom', 'enseigne'), etape('lit', 'lit-bronze'), etape('hote', 'hotes'), etape('premiers', 'clients'), etape('seconds', 'clients')],
  sortie: {
    genre: 'etablissement' as const, sorte: { id: AUBERGE }, nom: { id: 'nom' },
    offres: [
      parler('conteur'), engager('conteur', PROFIL, CARRIERE, 1), parler('famille'), parler('geant'), engager('geant', AUTRE_PROFIL, SANS_JUMELLE, 2),
      { id: 'attendre', label: 'Attendre', temps: { minutes: 240 }, flow: { kind: 'effet' as const, effet: { type: 'engendrer' as const, generateur: { id: idDeFixtureSousCatalogue('generateur', 'taverne-aux-clients', undefined, VIDE) }, relance: ['premiers', 'seconds'] } } },
    ],
    apports: APPORTS,
  },
};
const RACE = idDeFixtureSousCatalogue('race', 'race-du-generateur', undefined, VIDE);
const LIVRE = {
  ...LIVRE_DU_GENERATEUR,
  'tables.json': [...LIVRE_DU_GENERATEUR['tables.json']!, table('clients', ['conteur', 'famille']), table('hotes', ['geant', 'personne'])],
  'generateurs.json': [GENERATEUR],
  'planDeBestiaire.json': [{ id: idDeFixtureSousCatalogue('planDeBestiaire', RACE, undefined, VIDE), type: 'planDeBestiaire' as const, label: 'Plan des clients', race: { id: RACE }, echelle: 1, localisations: 'humanoide' as const, maison: 'fixture' }],
};
const CAT = catalogueAvec(LIVRE);
/** Sans la Conscience professionnelle, qui change la paie de l'engagé. AA 74 l.186-206 */
const CAT_SANS_CONSCIENCE = catalogueAvec(LIVRE, { regles: { [CONSCIENCE_PROFESSIONNELLE]: false } });
const CAT_5E = catalogueAvec(LIVRE, { regles: {}, coeur: '5e' });
/** Le premier groupe est le conteur, le second une famille, l'hôte le géant ; le lit est commun. */
const DES = { nom: 1, lit: 3, hote: 1, premiers: 1, seconds: 2 };
const TIRER = { type: 'engendrer', generateur: { id: GENERATEUR.id }, des: DES } as const satisfies Effect;
const CARTE = carteEcrite({ id: 'carte', label: 'Carte', routes: [], places: [{ id: 'bourg', label: 'Bourg', pos: { x: 0, y: 0 }, scene: { id: 'relais' } }] });

/** Une partie à un héros, `chef`, qui a `brass` sous en poche, à la porte d'une taverne tirée aux dés `des`. */
function ouvrir({ cat = CAT, des = DES, brass = 10_000, taille = 4 }: { cat?: Catalogue; des?: Readonly<Record<string, number>>; brass?: number; taille?: number } = {}) {
  const banc = ouvrirLeBanc({ catalogue: cat, etat: { tailleDuGroupe: taille } });
  const s = () => banc.getState();
  const scene = emptyScene('relais', 6, 6, cat);
  scene.entities = [{ id: 'depart', kind: 'heroStart', pos: { x: 2, y: 2 } }];
  banc.setState({ party: [{ ...createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'Chef', seed: 3 }), id: 'chef' }] });
  s().chargerLeProjet({ scenes: [scene], entryId: 'relais', worldMap: CARTE, projet: null });
  drainGroup(banc.getState, banc.setState, fromBrass(1_000_000), SOURCE_DE_TEST, 'compagnie');
  verserEnBourse(banc.getState, banc.setState, 'chef', fromBrass(brass));
  applyEffects(banc.getState, banc.setState, [{ ...TIRER, des }]);
  s().ouvrirLeLieu();
  const taverne = () => s().worldMap!.places[0].services![0];
  const offres = () => (taverne().offres ?? []).map((o) => o.id);
  const enVue = (id: string) => lieuEnVue(s())!.services[0].gestes.find((g) => g.id === id);
  const prendre = (id: string) => s().prendreLOffre(taverne().id, id);
  /** Prend l'offre `id`, puis joue les dés de l'engagé qu'elle ouvre. */
  const engagerPar = (id: string) => {
    prendre(id);
    draineEtapes(banc.getState);
  };
  const recrue = () => s().party.find((h) => h.id !== 'chef')!;
  /** Attend, les dés des étapes ouvertes posés à `poses` ; rend l'étape de chacune. */
  const attendre = (poses: Readonly<Record<string, number>>) => {
    prendre('attendre');
    return draineEtapes(banc.getState, 10, (e) => poses[e.meta?.opsDeCle as string]).map((e) => e.meta?.opsDeCle);
  };
  return { banc, s, taverne, offres, enVue, prendre, engagerPar, recrue, attendre };
}
const bourse = (h: Combatant) => toBrass(bourseOf(h));
const chef = (banc: Banc) => banc.getState().party.find((h) => h.id === 'chef')!;
/** Un nom de la banque de la race de fixture (`documentDeRaceDeTest`). */
const NOM_TIRE = 'Prenom-m Nom';

describe('l’engagé est un membre du groupe', () => {
  it.each([['4e', CAT, CARRIERE], ['5e', CAT_5E, CARRIERE_5E]] as const)('sous le cœur %s : au camp des héros, au siège qui décide, sous un nom et un sexe, à la carrière de l’édition', (_coeur, cat, carriere) => {
    const { s, prendre, recrue } = ouvrir({ cat });
    prendre('engager-conteur');
    expect(s().party).toHaveLength(2);
    expect([recrue().camp, nomDe(recrue()), sexeDuPorteur(recrue(), cat), recrue().career, recrue().careerLevel]).toEqual(['groupe', NOM_TIRE, 'M', carriere, 1]);
    expect(s().net.ownership[recrue().id]).toBe(decidingSeat(s()));
    expect(estUnHeros(recrue()), 'une fiche, pas un Personnage').toBe(false);
  });

  it('les gages montrés sur l’offre sont ceux de l’avance, puis de chaque semaine', () => {
    const { banc, s, enVue, engagerPar, recrue } = ouvrir({ cat: CAT_SANS_CONSCIENCE });
    expect(enVue('engager-geant')).toMatchObject({ refus: null, engage: { gages: GAGES_DU_GEANT } });
    expect(enVue('engager-conteur')?.engage).toEqual({ gages: GAGES_DU_CONTEUR });
    const avant = bourse(chef(banc));
    engagerPar('engager-geant');
    expect(avant - bourse(chef(banc))).toBe(GAGES_DU_GEANT);
    expect(s().pendingLoot, 'sa bourse n’est pas un butin').toBeNull();
    expect(recrue().gages).toEqual({ payeeJusqua: semaineCourante(s()) });
    const [chefAvant, recrueAvant] = [bourse(chef(banc)), bourse(recrue())];
    s().avancerLeTemps(joursParSemaine() * MINUTES_PER_DAY);
    draineEtapes(banc.getState);
    expect(recrue().gages).toEqual({ payeeJusqua: semaineCourante(s()) });
    expect([chefAvant - bourse(chef(banc)), bourse(recrue()) - recrueAvant]).toEqual([GAGES_DU_GEANT, GAGES_DU_GEANT]);
  });
});

describe('l’embauche refusée', () => {
  it.each([
    ['bourse trop courte', { brass: GAGES_DU_CONTEUR - 1 }, { motif: 'bourseInsuffisante', cout: fromBrass(GAGES_DU_CONTEUR) }],
    ['groupe plein', { taille: 1 }, { motif: 'partyFull', max: 1 }],
  ] as const)('%s : l’offre le dit, rien n’est débité, le client reste', (_cas, entrees, refus) => {
    const { banc, s, enVue, prendre, offres } = ouvrir(entrees);
    const avant = [bourse(chef(banc)), offres()];
    expect(enVue('engager-conteur')?.refus).toEqual(refus);
    prendre('engager-conteur');
    expect(s().refus?.raison).toEqual(refus);
    expect([bourse(chef(banc)), offres()]).toEqual(avant);
    expect(s().party.map((h) => h.id)).toEqual(['chef']);
  });

  it('l’Effet joué hors d’une offre dit son refus au journal et n’engage personne', () => {
    const { banc, s } = ouvrir({ brass: 0 });
    const avant = s().journal.length;
    applyEffects(banc.getState, banc.setState, [{ type: 'engagerAGages', personne: { profil: { id: PROFIL }, carriere: { id: CARRIERE }, niveau: 1 } }]);
    expect([s().party.length, s().journal.length]).toEqual([1, avant + 1]);
  });

  it('un siège invité ne prend pas l’offre du groupe', () => {
    const { banc, s, taverne } = ouvrir();
    banc.setState({ net: { ...initialNet(), mode: 'hote', mySeat: 0, ownership: { chef: 0 }, slots: [0, 1, 1, 1], seatNames: { 0: 'Hôte', 1: 'Invité' } } });
    const refus = vi.fn();
    appliquerLIntentionDUnSiege(banc.getState, 1, 'prendreLOffre', [taverne().id, 'engager-conteur'], refus);
    expect(refus.mock.calls).toEqual([[{ motif: 'jetFerme', fermeture: 'horsSiege' }]]);
    expect(s().party).toHaveLength(1);
  });
});

describe('le client engagé quitte la taverne', () => {
  it('avec son « Parler à », l’enseigne et le lit inchangés, et la save relue le garde parti', () => {
    const { banc, s, prendre, taverne, offres } = ouvrir();
    const { label, rest } = taverne();
    prendre('engager-conteur');
    expect(offres()).toEqual(['attendre', 'parler-geant', 'engager-geant', 'parler-famille']);
    expect(taverne()).toMatchObject({ label, rest, tirage: { des: DES, parties: ['premiers'] } });
    const avant = structuredClone([taverne(), s().party]);
    chargerSurLeBanc(banc, sauverLeBanc(banc));
    expect([taverne(), s().party]).toEqual(avant);
  });

  it('le second groupe de la même rangée reste, et s’engage à son tour', () => {
    const { s, engagerPar, offres, taverne } = ouvrir({ des: { ...DES, seconds: 1 } });
    engagerPar('engager-conteur');
    expect(offres()).toContain('engager-conteur');
    engagerPar('engager-conteur');
    expect(offres()).toEqual(['attendre', 'parler-geant', 'engager-geant']);
    expect([taverne().tirage?.parties, s().party.length]).toEqual([['premiers', 'seconds'], 3]);
  });

  it('d’un établissement que l’auteur a figé, son offre seule se retire', () => {
    const { banc, s, prendre, offres } = ouvrir();
    banc.setState({ worldMap: { ...s().worldMap!, places: s().worldMap!.places.map((p) => ({ ...p, services: p.services!.map(({ tirage: _, ...fige }) => fige) })) } });
    const avant = offres();
    prendre('engager-conteur');
    expect(offres()).toEqual(avant.filter((id) => id !== 'engager-conteur'));
  });
});

describe('attendre d’autres clients', () => {
  it('avance l’horloge de quatre heures et ne relance que les clients : l’enseigne, le lit et l’hôte restent', () => {
    const { s, attendre, taverne, offres } = ouvrir();
    const { label, rest } = taverne();
    const avant = s().gameTime;
    expect(attendre({ premiers: 2, seconds: 1 })).toEqual(['premiers', 'seconds']);
    expect(s().gameTime - avant).toBe(240);
    expect(taverne()).toMatchObject({ label, rest, tirage: { des: { ...DES, premiers: 2, seconds: 1 } } });
    expect(offres()).toEqual(['attendre', 'parler-geant', 'engager-geant', 'parler-famille', 'parler-conteur', 'engager-conteur']);
  });

  it('un nouveau client prend la place du parti ; l’hôte engagé ne revient pas', () => {
    const { engagerPar, attendre, taverne, offres } = ouvrir();
    engagerPar('engager-conteur');
    engagerPar('engager-geant');
    expect(taverne().tirage?.parties).toEqual(['premiers', 'hote']);
    attendre({ premiers: 1, seconds: 2 });
    expect(taverne().tirage?.parties).toEqual(['hote']);
    expect(offres()).toEqual(['attendre', 'parler-conteur', 'engager-conteur', 'parler-famille']);
  });

  it('sauvegardé au milieu, le tirage reprend sur ses dés gardés', () => {
    const { banc, prendre, taverne } = ouvrir();
    prendre('attendre');
    chargerSurLeBanc(banc, sauverLeBanc(banc));
    banc.recomposer(CAT);
    expect(draineEtapes(banc.getState, 10, (e) => ({ premiers: 2, seconds: 2 })[e.meta?.opsDeCle as string]).map((e) => e.meta?.opsDeCle)).toEqual(['premiers', 'seconds']);
    expect(taverne().tirage?.des).toEqual({ ...DES, premiers: 2, seconds: 2 });
  });

  it('d’un établissement figé, l’attente se refuse et se dit', () => {
    const { banc, s, enVue } = ouvrir();
    banc.setState({ worldMap: { ...s().worldMap!, places: s().worldMap!.places.map((p) => ({ ...p, services: p.services!.map(({ tirage: _, ...fige }) => fige) })) } });
    expect(enVue('attendre')?.refus).toEqual({ motif: 'offreAbsente', action: null });
  });
});

describe('l’Effet au schéma', () => {
  const fautes = (effet: unknown) => {
    const lu = parserSousCatalogue(effectSchema, effet, CAT);
    return lu.success ? [] : lu.error.issues.map((i) => i.path.join('.'));
  };
  it('`relance` nomme des étapes du générateur, pour un établissement seul', () => {
    expect(fautes({ type: 'engendrer', generateur: { id: GENERATEUR.id }, relance: ['premiers'] })).toEqual([]);
    expect(fautes({ type: 'engendrer', generateur: { id: GENERATEUR.id }, relance: ['premiers', 'inconnue'] })).toEqual(['relance.1']);
  });
});
