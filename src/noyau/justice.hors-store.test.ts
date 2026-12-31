/**
 * LA JUSTICE ET SES GEÔLES (MyEdO/game#7420) : un héros emprisonné quitte sa place pour la geôle la plus proche, y attend
 * son terme ou le paiement de son amende, purge ses peines l'une après l'autre et retrouve sa compagnie ; ses ops de casier
 * se jouent où qu'il soit placé ; au tour de campagne, une compagnie de l'IA sévit là où nulle patrouille ne se tient, le
 * Guet patrouille là où l'on a sévi, et la save garde les détenus. DSLF 084 ; DSLF 085 ; DSLF 090 ; DSLF 097.
 *
 * Carte (`tourDeCampagne.testkit.ts`), sortes d'établissement, tables et factions DÉCLARÉES.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { bibliothequeDeLHote, remplacerLaBibliotheque } from '../hote/catalogue';
import { ouvrirLeLancement, type PartieAuGroupe } from '../hote/partie';
import { BIBLIOTHEQUE } from '../data/_racines-vivantes.generated';
import { capterLesEntrees, ouvrirLeBanc, type Banc } from './banc.testkit';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { idDeFixtureSousCatalogue } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { etablissementDeTest } from '../engine/lieuDeTest.testkit';
import { factionDeTest } from '../engine/factionsDeTest.testkit';
import { bourseOf, withBourseMoney } from '../engine/bourse';
import { fromBrass, toBrass } from '../engine/money';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { MINUTES_PER_DAY } from '../engine/clock';
import { garanti } from '../lib/garanti';
import { engage } from './creation/engagement.testkit';
import { applyEffects } from './effets/effets';
import { touchActors } from './combatOrParty';
import { detentionDe, estDetention, herosPlaces, placeDuHeros, videeParLaMort } from './compagnies';
import { TABLE_DES_IMPAYES_D_UN_PRET } from './creances';
import { pretDe } from '../engine/dettes';
import { impunite, jugerLeTour, lieuxAPatrouiller } from './justiceDuTour';
import { libreAuTerme, reprendreLesDetenus } from './justiceFlow';
import { lancementDuProjet } from './lancementDeScenario';
import { emptyNarratif } from './monde/campaignNarratif';
import { ecrireActeur } from './monde/combatants';
import { chargerLaSave, lireSave, snapshotSave } from './persistance/save';
import { checkPartyWiped } from './partyWipe';
import { premierTour } from './tourDeCampagne/reglage';
import {
  A,
  B,
  BATAILLE_DE_FIXTURE,
  C,
  CONQUERANTS,
  D,
  E,
  ENTREES,
  LIEUX,
  REGLAGE,
  carte,
  enVilleSur,
  faitsDuTour,
  jeu,
  poserSous,
  sceneDu,
} from './tourDeCampagne.testkit';
import { resoudreAuSiege } from '../tourAuSiege.testkit';
import type { FaitDuTour } from '../engine/journal';
import { applyOps } from '../engine/ops';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import type { IdDeCompagnie } from './designations';
import type { WorldMap } from './worldMap';
import { pointsDesEffets } from '../engine/auStatut.testkit';
import { entreeDe } from '../data/schemas/catalogue/catalogue';

const [POSTE, PRISON] = ['guerite-de-fixture', 'bagne-de-fixture'];
const [LARRONS, GARDE] = ['larrons-de-fixture', 'garde-de-fixture'].map(factionDeTest);
const [DELITS, ARRESTATION] = ['delits-de-fixture', 'arrestation-de-fixture'];
/** Les gestes de la justice sur `heros` : le délit tiré, l'arrestation. */
const delitDe = (heros: string) => ({ heros, op: { op: 'tirageCommun', table: { id: DELITS }, target: 'heros' } }) as never;
const arrestationDe = (heros: string) => ({ heros, op: { op: 'rangeeDeTable', table: { id: ARRESTATION }, value: 1 } }) as never;
const SOURCE = { book: 'livre-de-base', page: 1 };
const auHeros = (...ops: GameOp[]) => ({ kind: 'effet', effet: { type: 'ops', on: 'heros', ops } });
const LIVRE = {
  'lieux-services.json': [
    { id: POSTE, type: 'lieux-services', label: 'Guérite', geole: 'poste' },
    { id: PRISON, type: 'lieux-services', label: 'Bagne', geole: 'prison' },
  ],
  'tables.json': [
    { id: DELITS, type: 'tables', kind: 'tiree', label: 'Délits', source: SOURCE, die: { n: 1, sides: 10 }, entries: [{ id: 'larcin-de-fixture', min: 1, max: 10, label: 'Larcin', ops: [{ op: 'delit', gravite: 'mineur' }] }] },
    { id: ARRESTATION, type: 'tables', kind: 'parValeur', label: 'Arrestation', source: SOURCE, entries: [
      { id: 'pris-de-fixture', min: 1, max: 2, label: 'Pris', ops: [{ op: 'delit', gravite: 'grave', flagrant: true }, { op: 'emprisonner', geole: 'prison', terme: { jours: 3, puis: [{ op: 'liberer', auTerme: true }] } }] },
    ] },
    { id: TABLE_DES_IMPAYES_D_UN_PRET, type: 'tables', kind: 'parValeur', label: 'Impayés', source: SOURCE, borneHauteOuverte: true, entries: [
      { id: 'rappel-de-fixture', min: 1, max: 2, label: 'Rappel', ops: [], consequence: auHeros({ op: 'interetMajore', facteur: 3, pret: true }) },
      { id: 'exemple-de-fixture', min: 3, max: null, label: 'Exemple', ops: [], consequence: auHeros(
        { op: 'leverLEffetDurable', effet: 'pret' }, { op: 'emprisonner', geole: 'prison', terme: { jours: 3, puis: [{ op: 'liberer', auTerme: true }] } }) },
    ] },
  ],
  'factions.json': [
    { type: 'factions', id: LARRONS, label: 'Les larrons', source: SOURCE, delits: { id: DELITS } },
    { type: 'factions', id: GARDE, label: 'La garde', source: SOURCE, justice: { id: ARRESTATION } },
  ],
};
const CATALOGUE = catalogueAvec(LIVRE as never);
const sorte = (id: string) => ({ id: idDeFixtureSousCatalogue('serviceDeLieu', id, undefined, CATALOGUE) });
const [GUERITE, BAGNE] = ['guerite', 'bagne'].map(etablissementDeTest);

/** La chaîne A-B-C-D-E, sans tenant, une guérite en B, un bagne en C, le Guet compté partout, à la valeur `presences`. */
const carteAGeoles = (sans: readonly string[] = [], presences: Readonly<Record<string, number>> = {}): WorldMap => {
  const c = carte();
  const services: Record<string, WorldMap['places'][number]['services']> = {
    [B]: [{ id: GUERITE, kind: sorte(POSTE), label: 'Guérite' }], [C]: [{ id: BAGNE, kind: sorte(PRISON), label: 'Bagne' }],
  };
  return { ...c, places: c.places.map(({ tenant: _tenant, ...p }) => ({ ...p, presenceDuGuet: presences[p.id] ?? 0, ...(services[p.id] && !sans.includes(p.id) ? { services: services[p.id] } : {}) })) };
};

const SEVISSANTS = { ...CONQUERANTS, ordres: { buts: { sevir: 1 }, portee: 10 } };
const PATROUILLE = { ...CONQUERANTS, ordres: { buts: { chasser: 1 }, portee: 10 } };

/** Un banc à réserve sur `worldMap`, au premier tour, et, par ligne de `troupes`, une compagnie de l'IA : son profil, sa faction,
 *  son lieu et ses membres. */
function ouvrir(worldMap: WorldMap = carteAGeoles(), ...troupes: readonly (readonly ['sevissants' | 'patrouille', string, string, ...string[]])[]): { banc: Banc; ids: IdDeCompagnie[] } {
  const banc = ouvrirLeBanc({ catalogue: CATALOGUE, cadence: 'auto', etat: {
    tailleDuGroupe: 4, worldMap, profilsDeCompagnie: { sevissants: SEVISSANTS, patrouille: PATROUILLE }, reglageDuTour: { ...REGLAGE, rencontres: 'resumees' }
  } });
  banc.setState((s) => ({ tourDeCampagne: premierTour(s.gameTime, 7420) }));
  const ids = troupes.map(([profil, faction, lieu, ...membres]) => {
    banc.getState().creerLaCompagnie(profil, profil);
    const { id } = banc.getState().compagnies[banc.getState().compagnies.length - 1];
    for (const m of membres) banc.getState().recruterLeHeros(engage(m), id);
    banc.setState((s) => ({ compagnies: s.compagnies.map((c) => (c.id === id ? { ...c, faction: factionDeTest(faction), position: { lieu: lieu as typeof A } } : c)) }));
    return id;
  });
  return { banc, ids };
}
/** Les larrons `membres` en A. */
const larronsEnA = (...membres: string[]) => ouvrir(carteAGeoles(), ['sevissants', LARRONS, A, ...membres]);

/** Joue les ops `ops` sur le héros `heroId`, qui les porte. */
const jouer = (banc: Banc, heroId: string, ...ops: GameOp[]) =>
  applyEffects(banc.getState, banc.setState, [{ type: 'ops', on: 'heros', heroId, ops }], undefined, undefined, { heroId });
const detenu = (banc: Banc, id: string) => detentionDe(banc.getState(), id);
const sous = (banc: Banc, id: string) => toBrass(bourseOf(garanti(placeDuHeros(banc.getState(), id), id, 'héros placé').heros));
const jours = (banc: Banc, n: number) => banc.getState().avancerLHorloge(n * MINUTES_PER_DAY);
const LIBERE_AU_TERME: GameOp = { op: 'liberer', auTerme: true };

describe('la geôle', () => {
  it('un héros emprisonné quitte sa réserve pour la geôle la plus proche de la sorte dite ; il reste un héros placé de sa compagnie', () => {
    const { banc, ids: [larrons] } = larronsEnA('m1', 'm2');
    jouer(banc, 'm1', { op: 'emprisonner', geole: 'poste', terme: { jours: 2, puis: [LIBERE_AU_TERME] } });
    jouer(banc, 'm2', { op: 'emprisonner', geole: 'prison', terme: { jours: 2, puis: [LIBERE_AU_TERME] } });
    const s = banc.getState();
    expect([detenu(banc, 'm1')?.lieu, detenu(banc, 'm2')?.lieu]).toEqual([{ lieu: B, etablissement: GUERITE }, { lieu: C, etablissement: BAGNE }]);
    expect(detenu(banc, 'm1')).toMatchObject({ compagnie: larrons, depuis: s.gameTime, terme: s.gameTime + 2 * MINUTES_PER_DAY });
    expect(s.compagnies.find((c) => c.id === larrons)?.reserve).toEqual([]);
    expect(placeDuHeros(s, 'm1')).toMatchObject({ ou: 'geole', compagnie: larrons });
    expect(herosPlaces(s).map((h) => h.id).sort()).toEqual(['m1', 'm2']);
  });

  it('sans prison sur la carte, un poste le garde ; sans geôle, le lieu où il est pris', () => {
    const sansPrison = ouvrir(carteAGeoles([C]), ['sevissants', LARRONS, A, 'm1']);
    jouer(sansPrison.banc, 'm1', { op: 'emprisonner', geole: 'prison', terme: { jours: 1, puis: [] } });
    expect(detenu(sansPrison.banc, 'm1')?.lieu).toEqual({ lieu: B, etablissement: GUERITE });
    const sansGeole = ouvrir(carteAGeoles([B, C]), ['sevissants', LARRONS, A, 'm1']);
    jouer(sansGeole.banc, 'm1', { op: 'emprisonner', geole: 'prison', terme: { jours: 1, puis: [] } });
    expect(detenu(sansGeole.banc, 'm1')?.lieu).toEqual({ lieu: A });
  });

  it('au terme, pas avant, joue sa suite : du poste à la prison, puis la liberté, à la réserve de sa compagnie', () => {
    const { banc, ids: [larrons] } = larronsEnA('m1');
    jouer(banc, 'm1', { op: 'emprisonner', geole: 'poste', terme: { jours: 1, puis: [{ op: 'emprisonner', geole: 'prison', terme: { jours: 2, puis: [LIBERE_AU_TERME] } }] } });
    const libre = () => libreAuTerme(banc.getState(), detenu(banc, 'm1')!);
    expect(libre(), 'ce terme le mène en prison').toBe(false);
    jours(banc, 1);
    expect(detenu(banc, 'm1')?.lieu, 'transféré').toEqual({ lieu: C, etablissement: BAGNE });
    expect(libre()).toBe(true);
    jours(banc, 1);
    expect(detenu(banc, 'm1'), 'le terme court encore').toBeDefined();
    jours(banc, 1);
    expect(banc.getState().detenus).toEqual([]);
    expect(placeDuHeros(banc.getState(), 'm1')).toMatchObject({ ou: 'reserve', compagnie: larrons });
    expect(banc.getState().scheduledEffects, 'aucun terme en reste').toEqual([]);
  });

  it('purge ses peines l’une après l’autre ; `liberer` sans terme l’élargit d’un coup', () => {
    const { banc } = larronsEnA('m1', 'm2');
    const peine = (geole: 'poste' | 'prison'): GameOp => ({ op: 'emprisonner', geole, terme: { jours: 1, puis: [LIBERE_AU_TERME] } });
    for (const m of ['m1', 'm2']) jouer(banc, m, peine('poste'), peine('prison'));
    expect(detenu(banc, 'm1')).toMatchObject({ lieu: { lieu: B }, ensuite: [{ geole: 'prison', jours: 1 }] });
    expect(libreAuTerme(banc.getState(), detenu(banc, 'm1')!), 'une peine attend').toBe(false);
    jouer(banc, 'm2', { op: 'liberer' });
    expect(detenu(banc, 'm2')).toBeUndefined();
    jours(banc, 1);
    expect(detenu(banc, 'm1')?.lieu, 'la seconde peine').toEqual({ lieu: C, etablissement: BAGNE });
    expect(detenu(banc, 'm1')?.ensuite).toBeUndefined();
    jours(banc, 1);
    expect(detenu(banc, 'm1')).toBeUndefined();
  });

  it('gardé jusqu’au paiement de son amende, il sort quand la bourse de sa compagnie la couvre', () => {
    const { banc } = larronsEnA('m1', 'm2');
    banc.setState((s) => ecrireActeur(s, ['m1', 'm2'], (h) => withBourseMoney(h, fromBrass(0), idsDeTest)));
    jouer(banc, 'm1', { op: 'emprisonner', geole: 'prison', terme: { amende: { brass: 40 } } });
    expect(detenu(banc, 'm1')).toMatchObject({ amende: 40 });
    jugerLeTour(banc.getState, banc.setState, []);
    expect(detenu(banc, 'm1'), 'sans un sou, il reste').toBeDefined();
    banc.setState((s) => ecrireActeur(s, 'm2', (h) => withBourseMoney(h, fromBrass(100), idsDeTest)));
    jugerLeTour(banc.getState, banc.setState, []);
    expect(detenu(banc, 'm1')).toBeUndefined();
    expect(sous(banc, 'm2')).toBe(60);
  });

  it('paie d’abord l’amende de sa propre bourse ; mort, il est rendu sans que nul ne la paie', () => {
    const { banc } = larronsEnA('m1', 'm2', 'm3');
    banc.setState((s) => ecrireActeur(s, ['m1', 'm2', 'm3'], (h) => ({ ...withBourseMoney(h, fromBrass(100), idsDeTest), fate: 0 })));
    for (const id of ['m1', 'm3']) jouer(banc, id, { op: 'emprisonner', geole: 'prison', terme: { amende: { brass: 40 } } });
    jouer(banc, 'm3', { op: 'kill' });
    jugerLeTour(banc.getState, banc.setState, []);
    expect(['m1', 'm2', 'm3'].map((id) => [placeDuHeros(banc.getState(), id)?.ou, sous(banc, id)])).toEqual([['reserve', 60], ['reserve', 100], ['reserve', 100]]);
  });

  it('à vie, il purge d’abord la peine à terme qui s’y ajoute, puis y revient', () => {
    const { banc } = larronsEnA('m1');
    jouer(banc, 'm1', { op: 'emprisonner', geole: 'prison' }, { op: 'emprisonner', geole: 'prison', terme: { jours: 2, puis: [LIBERE_AU_TERME] } });
    expect(detenu(banc, 'm1')).toHaveProperty('terme');
    jours(banc, 2);
    expect(detenu(banc, 'm1')).toBeDefined();
    expect(detenu(banc, 'm1')).not.toHaveProperty('terme');
  });

  it('un délit commis déclenche les effets que porte son auteur, le seul (GF p.120)', () => {
    const banc = ouvrirLeBanc({ catalogue: CATALOGUE, etat: { tailleDuGroupe: 4, worldMap: carteAGeoles() } });
    for (const id of ['g1', 'g2']) banc.getState().recruterLeHeros(engage(id));
    const porte = { op: 'effetsDeclenches', effects: [{ trigger: 'onDelit', on: 'soi', flow: { kind: 'effet', effet: { type: 'ops', ops: [{ op: 'sinMod', amount: 1 }] } } }] } as unknown as GameOp;
    banc.setState((s) => ecrireActeur(s, 'g1', (h) => { const c = structuredClone(h); applyOps(c, [porte], { auteurId: null, idNeuf: idsDeTest, label: 'Voile de fixture', catalogue: s.catalogue }); return c; }));
    const peches = () => ['g1', 'g2'].map((id) => placeDuHeros(banc.getState(), id)?.heros.sinPoints ?? 0);
    jouer(banc, 'g2', { op: 'delit', gravite: 'mineur' });
    expect(peches()).toEqual([0, 0]);
    jouer(banc, 'g1', { op: 'delit', gravite: 'mineur' });
    expect(peches()).toEqual([1, 0]);
  });

  it('sous Visage oublié, son délit au grand jour n’a pas de coupable reconnu (DSLF 022 l.48)', () => {
    const banc = ouvrirLeBanc({ catalogue: CATALOGUE, etat: { tailleDuGroupe: 4, worldMap: carteAGeoles() } });
    for (const id of ['g1', 'g2']) banc.getState().recruterLeHeros(engage(id));
    const { effects } = entreeDe('spells', 'visage-oublie', CATALOGUE)! as { effects: { effet: { ops: GameOp[] } } };
    banc.setState((s) => ecrireActeur(s, 'g1', (h) => { const c = structuredClone(h); applyOps(c, effects.effet.ops, { auteurId: null, idNeuf: idsDeTest, label: 'Visage oublié', source: { kind: 'sort', id: 'visage-oublie' }, catalogue: s.catalogue }); return c; }));
    const casiers = ['g1', 'g2'].map((id) => { jouer(banc, id, { op: 'delit', gravite: 'mineur', flagrant: true }); return placeDuHeros(banc.getState(), id)?.heros.casier; });
    expect(casiers).toEqual([{ gravite: 'mineur' }, { gravite: 'mineur', flagrant: true }]);
  });

  it('du groupe, il quitte les engagés et y revient ; son dernier héros vivant ne se prend qu’au tour de campagne (MyEdO/game#7658)', () => {
    const banc = ouvrirLeBanc({ catalogue: CATALOGUE, etat: { tailleDuGroupe: 4, worldMap: carteAGeoles() } });
    for (const id of ['g1', 'g2']) banc.getState().recruterLeHeros(engage(id));
    banc.setState((s) => ({ compagnies: s.compagnies.map((c) => (c.id === s.compagnieDuGroupe ? { ...c, position: { lieu: A } } : c)) }));
    const peine: GameOp = { op: 'emprisonner', geole: 'poste', terme: { jours: 1, puis: [LIBERE_AU_TERME] } };
    jouer(banc, 'g1', peine);
    jouer(banc, 'g2', peine);
    expect(banc.getState().party.map((h) => h.id)).toEqual(['g2']);
    jours(banc, 1);
    expect(banc.getState().party.map((h) => h.id)).toEqual(['g2', 'g1']);
    banc.setState((s) => ({ tourDeCampagne: premierTour(s.gameTime, 7658) }));
    jouer(banc, 'g1', peine);
    jouer(banc, 'g2', peine);
    expect([banc.getState().party, banc.getState().detenus.map((d) => d.heros.id)]).toEqual([[], ['g1', 'g2']]);
    jours(banc, 1);
    expect(banc.getState().party.map((h) => h.id)).toEqual(['g1', 'g2']);
  });

  it('au tour de campagne, un mort engagé et un vivant en geôle ne perdent pas la partie ; le captif mort la perd (MyEdO/game#7658)', () => {
    const banc = ouvrirLeBanc({ catalogue: CATALOGUE, etat: { tailleDuGroupe: 4, worldMap: carteAGeoles() } });
    for (const id of ['g1', 'g2']) banc.getState().recruterLeHeros(engage(id));
    banc.setState((s) => ({ tourDeCampagne: premierTour(s.gameTime, 7658), compagnies: s.compagnies.map((c) => (c.id === s.compagnieDuGroupe ? { ...c, position: { lieu: A } } : c)) }));
    jouer(banc, 'g1', { op: 'emprisonner', geole: 'prison' });
    banc.setState((s) => ({ party: s.party.map((h) => ({ ...h, dead: true })) }));
    expect([checkPartyWiped(banc.getState, banc.setState), banc.getState().partyWiped]).toEqual([false, false]);
    banc.setState((s) => ({ detenus: s.detenus.map((d) => ({ ...d, heros: { ...d.heros, dead: true } })) }));
    expect(checkPartyWiped(banc.getState, banc.setState)).toBe(true);
  });

  it('`touchActors` renouvelle un détenu comme tout héros placé', () => {
    const { banc } = larronsEnA('m1');
    jouer(banc, 'm1', { op: 'emprisonner', geole: 'prison' });
    const avant = banc.getState().detenus;
    banc.setState((s) => touchActors(s));
    expect(banc.getState().detenus).not.toBe(avant);
  });

  it('une Blessure critique à un membre frappe un bras ou une jambe', () => {
    const { banc } = larronsEnA('m1');
    const entrees = capterLesEntrees(banc);
    jouer(banc, 'm1', ...Array.from({ length: 12 }, (): GameOp => ({ op: 'blessureCritique', lieu: 'membre' })));
    const lieux = new Set(entrees.flatMap((e) => (e.sorte === 'critique' ? [e.critique.localisation] : [])));
    expect(lieux.size).toBeGreaterThan(1);
    expect(['brasG', 'brasD', 'jambeG', 'jambeD']).toEqual(expect.arrayContaining([...lieux]));
  });

  it('le temps y passe : ses Blessures guérissent, et le rang de Standing d’une peine lui revient au bout de ses jours', () => {
    const { banc } = larronsEnA('m1', 'm2');
    jouer(banc, 'm1', { op: 'wounds', amount: 3, ignoreTB: true, ignoreAP: true }, { op: 'statusMod', amount: -1, durationDays: 30 }, { op: 'emprisonner', geole: 'prison' });
    const heros = () => garanti(detenu(banc, 'm1'), 'm1', 'détenu').heros;
    const rangs = () => pointsDesEffets(heros());
    expect([heros().wounds.max - heros().wounds.current, rangs()]).toEqual([3, [-1]]);
    banc.getState().avancerLeTemps(29 * MINUTES_PER_DAY);
    expect([heros().wounds.max - heros().wounds.current, rangs()]).toEqual([0, [-1]]);
    banc.getState().avancerLeTemps(2 * MINUTES_PER_DAY);
    expect(rangs()).toEqual([]);
  });

  it('le châtiment d’un détenu de l’IA se joue d’office, sans fenêtre', () => {
    const { banc } = larronsEnA('m1');
    jouer(banc, 'm1', { op: 'emprisonner', geole: 'prison', terme: { jours: 5, puis: [] } });
    jouer(banc, 'm1', { op: 'blessureCritique', lieu: 'jambe' }, { op: 'blessureCritique', lieu: 'aleatoire' });
    expect(banc.getState().pendingCascade).toBeNull();
    expect(detenu(banc, 'm1')?.heros.criticalWounds).toBe(2);
  });
});

describe('les détenus d’une compagnie dissoute', () => {
  it('la mort de tous ses autres membres ne la vide pas tant qu’il lui reviendra ; à vie, si', () => {
    const { banc, ids: [larrons] } = larronsEnA('m1', 'm2');
    banc.setState((s) => ecrireActeur(s, 'm2', (h) => ({ ...h, fate: 0 })));
    jouer(banc, 'm2', { op: 'kill' });
    jouer(banc, 'm1', { op: 'emprisonner', geole: 'prison', terme: { jours: 9, puis: [LIBERE_AU_TERME] } });
    expect(videeParLaMort(banc.getState(), larrons)).toBe(false);
    banc.setState((s) => ({ detenus: s.detenus.map(({ terme: _terme, ...d }) => d) }));
    expect(videeParLaMort(banc.getState(), larrons)).toBe(true);
  });

  it('passent à une autre de sa faction ; la dernière partie, ils quittent le jeu et leur terme avec eux', () => {
    const { banc, ids: [une, autre] } = ouvrir(carteAGeoles(), ['sevissants', LARRONS, A, 'm1'], ['sevissants', LARRONS, B, 'n1']);
    const compagnie = (id: string) => garanti(banc.getState().compagnies.find((c) => c.id === id), id, 'compagnie');
    jouer(banc, 'm1', { op: 'emprisonner', geole: 'prison', terme: { jours: 9, puis: [LIBERE_AU_TERME] } });
    reprendreLesDetenus(banc.setState, compagnie(une));
    expect(detenu(banc, 'm1')?.compagnie).toBe(autre);
    banc.setState((s) => ({ compagnies: s.compagnies.filter((c) => c.id !== une) }));
    reprendreLesDetenus(banc.setState, compagnie(autre));
    expect([banc.getState().detenus, banc.getState().scheduledEffects]).toEqual([[], []]);
  });
});

describe('le casier au tour de campagne', () => {
  it('le délit dans l’ombre ne nomme personne ; au grand jour, sa compagnie ; mis hors la loi là où il se tient ; soldé, il s’efface', () => {
    const { banc, ids: [larrons] } = larronsEnA('m1');
    const entrees = capterLesEntrees(banc);
    const casier = () => placeDuHeros(banc.getState(), 'm1')?.heros.casier;
    jugerLeTour(banc.getState, banc.setState, [delitDe('m1')]);
    expect(casier()).toEqual({ gravite: 'mineur' });
    const delits = () => entrees.flatMap((e) => (e.sorte === 'tour' && e.fait.genre === 'delit' ? [e.fait] : []));
    expect(delits()).toMatchObject([{ genre: 'delit', acte: { id: 'larcin-de-fixture' }, lieu: { id: A } }]);
    expect(delits()[0]).not.toHaveProperty('auteur');
    jouer(banc, 'm1', { op: 'horsLaLoi' }, { op: 'delitSolde', issue: 'ignore' });
    expect(casier()).toEqual({ horsLaLoi: [A] });
    jugerLeTour(banc.getState, banc.setState, [arrestationDe('m1')]);
    expect(delits()[1]).toMatchObject({ auteur: { id: larrons } });
    expect(detenu(banc, 'm1')?.heros.casier).toEqual({ horsLaLoi: [A], gravite: 'grave', flagrant: true });
    jouer(banc, 'm1', { op: 'delitSolde', issue: 'coupable' });
    expect(detenu(banc, 'm1')?.heros.casier, 'jugé en C, il reste hors la loi en A').toEqual({ horsLaLoi: [A], condamnations: 1 });
  });

  it('confisqué de tout, il n’a plus ni objet ni sou', () => {
    const { banc } = larronsEnA('m1');
    banc.setState((s) => ecrireActeur(s, 'm1', (h) => withBourseMoney(h, fromBrass(50), idsDeTest)));
    jouer(banc, 'm1', { op: 'confisquer', tout: true });
    const { heros } = garanti(placeDuHeros(banc.getState(), 'm1'), 'm1', 'héros placé');
    expect([(heros.items ?? []).filter((i) => i.money === undefined).length, toBrass(bourseOf(heros))]).toEqual([0, 0]);
  });

  it('saisi en dépôt, deux fois s’il le faut, il retrouve chaque objet et chaque sou quand la saisie se lève', () => {
    const { banc } = larronsEnA('m1');
    banc.setState((s) => ecrireActeur(s, 'm1', (h) => withBourseMoney(h, fromBrass(50), idsDeTest)));
    const biens = () => {
      const { heros } = garanti(placeDuHeros(banc.getState(), 'm1'), 'm1', 'héros placé');
      return { objets: (heros.items ?? []).filter((i) => i.money === undefined).map((i) => i.trappingId).sort(), sous: toBrass(bourseOf(heros)) };
    };
    const avant = biens();
    expect(avant.objets.length).toBeGreaterThan(0);
    jouer(banc, 'm1', { op: 'confisquer', tout: true, enDepot: true });
    expect(biens()).toEqual({ objets: [], sous: 0 });
    banc.setState((s) => ecrireActeur(s, 'm1', (h) => withBourseMoney(h, fromBrass(7), idsDeTest)));
    jouer(banc, 'm1', { op: 'confisquer', tout: true, enDepot: true });
    expect(biens()).toEqual({ objets: [], sous: 0 });
    jouer(banc, 'm1', { op: 'leverLEffetDurable', effet: 'affaires-saisies' });
    expect(biens()).toEqual({ objets: avant.objets, sous: 57 });
  });
});

describe('les prêts au tour de campagne', () => {
  const PRET = { op: 'dette', montant: 100, pret: { creancier: 'Prêteur de fixture', interet: 10 } } as const;
  const MOIS = 40;
  const pret = (banc: Banc, id: string) => pretDe(garanti(placeDuHeros(banc.getState(), id), id, 'héros placé').heros);
  /** Les larrons de `bourses`, chacun à sa bourse avant d'emprunter, les `emprunteurs` à leur prêt. */
  function endettes(bourses: Record<string, number>, ...emprunteurs: string[]): Banc {
    const { banc } = larronsEnA(...Object.keys(bourses));
    for (const [id, brass] of Object.entries(bourses)) banc.setState((s) => ecrireActeur(s, id, (h) => withBourseMoney(h, fromBrass(brass), idsDeTest)));
    for (const id of emprunteurs) jouer(banc, id, PRET);
    for (const id of emprunteurs) banc.setState((s) => ecrireActeur(s, id, (h) => withBourseMoney(h, fromBrass(bourses[id]), idsDeTest)));
    return banc;
  }
  const clore = (banc: Banc) => jugerLeTour(banc.getState, banc.setState);
  /** Un mois passe, puis le tour se clôt. */
  const unMois = (banc: Banc) => { jours(banc, MOIS); clore(banc); };

  it('l’emprunteur reçoit l’argent et le doit ; un second emprunt accroît le premier', () => {
    const { banc } = larronsEnA('m1');
    const avant = sous(banc, 'm1');
    jouer(banc, 'm1', PRET);
    expect([sous(banc, 'm1') - avant, pret(banc, 'm1')]).toEqual([100, { montant: 100, creancier: 'Prêteur de fixture', impayes: 0, interet: 10, depuis: banc.getState().gameTime }]);
    jouer(banc, 'm1', PRET);
    expect(pret(banc, 'm1')).toMatchObject({ montant: 200, interet: 20 });
  });

  it('l’intérêt se paie une fois quand un premier du mois est tombé, jamais avant, et les compagnons complètent la bourse qui manque', () => {
    const banc = endettes({ m1: 4, m2: 50 }, 'm1');
    clore(banc);
    expect([sous(banc, 'm1'), sous(banc, 'm2')]).toEqual([4, 50]);
    const depuis = [sous(banc, 'm1'), sous(banc, 'm2')];
    unMois(banc);
    const apres = [sous(banc, 'm1'), sous(banc, 'm2')];
    expect(depuis[0] + depuis[1] - apres[0] - apres[1]).toBe(10);
    expect(pret(banc, 'm1')).toMatchObject({ montant: 100, impayes: 0, depuis: banc.getState().gameTime });
  });

  it('deux dettes ne comptent pas deux fois la même bourse', () => {
    const banc = endettes({ m1: 0, m2: 0, m3: 15 }, 'm1', 'm2');
    unMois(banc);
    expect([sous(banc, 'm3'), pret(banc, 'm1')?.impayes, pret(banc, 'm2')?.impayes]).toEqual([5, 0, 1]);
  });

  it('refusé ou sans argent, l’intérêt est manqué et le palier du créancier se joue ; le suivant, triplé, se paie et l’oublie', () => {
    const banc = endettes({ m1: 100 }, 'm1');
    jouer(banc, 'm1', { op: 'refuserLePret', refus: 'interet' });
    unMois(banc);
    expect([sous(banc, 'm1'), pret(banc, 'm1')]).toEqual([100, expect.objectContaining({ impayes: 1, majoration: 3 })]);
    expect(pret(banc, 'm1')).not.toHaveProperty('refus');
    unMois(banc);
    expect([sous(banc, 'm1'), pret(banc, 'm1')?.majoration, pret(banc, 'm1')?.impayes]).toEqual([70, undefined, 1]);
  });

  it('renié, le prêt mène droit à l’exemple : l’emprunteur est pris et ne doit plus rien', () => {
    const banc = endettes({ m1: 100 }, 'm1');
    jouer(banc, 'm1', { op: 'refuserLePret', refus: 'dette' });
    expect(detenu(banc, 'm1')).toBeUndefined();
    unMois(banc);
    expect([detenu(banc, 'm1')?.lieu.lieu, pret(banc, 'm1')]).toEqual([C, undefined]);
  });

  it('rien ne se réclame à un détenu', () => {
    const banc = endettes({ m1: 0 }, 'm1');
    jouer(banc, 'm1', { op: 'emprisonner', geole: 'prison', terme: { jours: 90, puis: [LIBERE_AU_TERME] } });
    unMois(banc);
    expect(pret(banc, 'm1')?.impayes).toBe(0);
  });

  it('au groupe, ce qui se rend au prêteur va à celui qui doit, où qu’il soit', () => {
    const { banc } = larronsEnA('m1');
    banc.setState({ party: ['tete', 'queue'].map((id) => combattantDeTest({ id, camp: 'groupe', label: id })) });
    jouer(banc, 'queue', PRET);
    jouer(banc, 'tete', { op: 'rembourser', montant: 60, pret: true });
    jouer(banc, 'tete', { op: 'refuserLePret', refus: 'interet' });
    expect([pret(banc, 'tete'), pret(banc, 'queue')]).toEqual([undefined, expect.objectContaining({ montant: 40, refus: 'interet' })]);
  });

  it('il se rembourse par parts, et s’éteint soldé', () => {
    const banc = endettes({ m1: 0 }, 'm1');
    jouer(banc, 'm1', { op: 'rembourser', montant: 60, pret: true });
    expect(pret(banc, 'm1')?.montant).toBe(40);
    jouer(banc, 'm1', { op: 'rembourser', montant: 60, pret: true });
    expect(pret(banc, 'm1')).toBeUndefined();
  });
});

describe('sévir et patrouiller', () => {
  it('un lieu promet d’autant moins l’impunité que le Guet y est présent et qu’on y a sévi ; sous les yeux d’une patrouille, aucune', () => {
    const { banc, ids } = ouvrir(carteAGeoles([], { [A]: 3, [B]: -3 }), ['sevissants', LARRONS, A, 'm1'], ['patrouille', GARDE, D, 'p1']);
    const s = () => banc.getState();
    const [larrons, garde] = ids.map((id) => garanti(s().compagnies.find((c) => c.id === id), id, 'compagnie'));
    expect(impunite(s(), A)).toBeLessThan(impunite(s(), B));
    expect(impunite(s(), D)).toBe(0);
    const avant = impunite(s(), A);
    expect([...lieuxAPatrouiller(s(), garde, [A, B])]).toEqual([]);
    jugerLeTour(banc.getState, banc.setState, [delitDe('m1')]);
    expect(impunite(s(), A)).toBeLessThan(avant);
    expect([...lieuxAPatrouiller(s(), garde, [A, B]).keys()], 'la garde y est appelée').toEqual([A]);
    expect([...lieuxAPatrouiller(s(), larrons, [A, B])], 'les larrons ne font pas la loi').toEqual([]);
  });
});

describe('le tour de campagne', () => {
  let bibliotheque: ReturnType<typeof bibliothequeDeLHote>;
  beforeAll(() => {
    bibliotheque = bibliothequeDeLHote();
    remplacerLaBibliotheque({ ...BIBLIOTHEQUE, ...Object.fromEntries(Object.entries(LIVRE).map(([f, ajouts]) => [f, [...(BIBLIOTHEQUE as Record<string, readonly unknown[]>)[f], ...ajouts]])), 'mass-battle.json': BATAILLE_DE_FIXTURE } as never);
  });
  afterAll(() => remplacerLaBibliotheque(bibliotheque));

  /** Joue `corps` sur la partie lancée sur `worldMap`, ses lieux tous en ville. */
  function surLaPartie(worldMap: WorldMap, corps: (o: PartieAuGroupe) => void): void {
    const scenes = [...LIEUX, 'route'].map((l) => sceneDu(l));
    const jeuDuBanc = { ...jeu({ ...REGLAGE, rencontres: 'resumees' }), profilsDeCompagnie: { sevissants: SEVISSANTS, patrouille: PATROUILLE } };
    const o = ouvrirLeLancement(ENTREES, jeuDuBanc, () => lancementDuProjet({ scenes, worldMap: enVilleSur(worldMap), narratif: emptyNarratif() }, [], scenes[0].id, null), () => {});
    try { corps(o); } finally { o.partie.fermer(); }
  }
  const poser = (o: PartieAuGroupe, profil: 'sevissants' | 'patrouille', faction: string, lieu: string, ...membres: string[]) => poserSous(o, profil, membres, lieu, faction, profil, o.partie.etat().catalogue);
  const tour = (o: PartieAuGroupe) => resoudreAuSiege(o);
  const delits = (o: PartieAuGroupe) => faitsDuTour(o).filter((f): f is Extract<FaitDuTour, { genre: 'delit' }> => f.genre === 'delit');

  it('la compagnie à délits sévit au lieu où le Guet est le plus rare, dans l’ombre ; la garde y vient, et elle s’en va', () => {
    surLaPartie(carteAGeoles([], { [A]: 3, [B]: -3, [C]: 3, [D]: 3, [E]: 3 }), (o) => {
      const larrons = poser(o, 'sevissants', LARRONS, B, 'm1');
      const garde = poser(o, 'patrouille', GARDE, C, 'p1');
      const ou = (id: string) => o.partie.etat().compagnies.find((c) => c.id === id)?.position?.lieu;
      tour(o);
      expect(delits(o)).toMatchObject([{ numero: 1, lieu: { id: B } }]);
      expect(o.partie.etat().compagnies.find((c) => c.id === larrons)?.pilotage?.motif).toMatchObject({ but: 'sevir', cible: { lieu: B } });
      tour(o);
      expect(ou(garde), 'la garde patrouille au lieu du délit').toBe(B);
      const avant = delits(o).length;
      tour(o);
      expect(delits(o).slice(avant).map((f) => f.lieu.id), 'nul délit sous ses yeux').not.toContain(B);
    });
  });

  it('la compagnie sans délits ne sévit pas', () => {
    surLaPartie(carteAGeoles(), (o) => {
      poser(o, 'sevissants', GARDE, B, 'p1');
      tour(o);
      expect(delits(o)).toEqual([]);
    });
  });
});

describe('la save', () => {
  it('garde les détenus et leur terme ; refuse une compagnie absente, un héros placé deux fois, un terme et une amende ensemble, un terme sans son effet programmé', () => {
    const { banc } = larronsEnA('m1', 'm2');
    jouer(banc, 'm1', { op: 'delit', gravite: 'grave' }, { op: 'emprisonner', geole: 'prison', terme: { jours: 4, puis: [LIBERE_AU_TERME] } });
    const save = snapshotSave(banc.getState(), '2026-12-22T00:00:00Z');
    const lire = (detenus: unknown, autres: object = {}) => lireSave(JSON.stringify({ ...save, data: { ...save.data, detenus, ...autres } }), null, CATALOGUE);
    const [d] = banc.getState().detenus.filter(estDetention);
    const lue = lire([d]);
    if (typeof lue === 'string') throw new Error(lue);
    expect(chargerLaSave(lue).etat.detenus).toMatchObject([{ heros: { id: 'm1', casier: { gravite: 'grave' } }, terme: d.terme, lieu: d.lieu }]);
    const m2 = garanti(placeDuHeros(banc.getState(), 'm2'), 'm2', 'héros placé').heros;
    for (const faux of [[{ ...d, compagnie: 'inconnue' }], [d, { ...d, heros: m2 }], [{ ...d, amende: 3 }], [{ ...d, lieu: { lieu: 'nulle-part' } }], []]) expect(lire(faux)).toBe('sceneInvalide');
    expect(lire([d], { scheduledEffects: [] })).toBe('sceneInvalide');
  });
});
