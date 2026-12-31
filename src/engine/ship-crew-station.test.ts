/**
 * #1657 (« concept jet/Test : 65 lignes au stock FORMES, aucun def n'importe un schéma de jet
 * partagé ») B3-2b-a — QUI encaisse un coup à l'ÉQUIPAGE : la PRÉSENCE que le livre nomme, épinglée
 * par le joueur, jamais une inférence.
 *
 * Contrats, sur les véhicules, les stations, les Traits navals et les Critiques que la suite déclare (`CAT`) :
 *  1. MDG 70 l.102 (« Si un Personnage se trouve aux avirons ») : le PNJ ET le héros
 *     ÉPINGLÉS aux bancs sont visés ; le cuisinier qui POSSÈDE la compétence Ramer mais se tient sur
 *     le pont ne l'est pas — le livre demande qui s'y TROUVE, pas qui sait y servir ;
 *  2. MSRC 29 l.43 (« les échardes infligent +5 Dégâts au timonier », SINGULIER) :
 *     seul le `shipRole` timonier ÉPINGLÉ encaisse ; trois marins à Voile 70 non épinglés ne sont
 *     personne — une affectation déduite des Compétences en ferait trois timoniers ;
 *  3. MSRC 29 l.51 (« Si le bateau dispose d'une cale ») : sur une coque sans le Trait naval que la station
 *     exige, elle est FERMÉE et personne n'est touché ; sur la coque qui le porte, seuls ses occupants le sont ;
 *  4. le REPLI sans exposé (MDG 68 l.20 « le coup touche la Coque » ; MSRC 29 l.27) est AUTHORÉ par le jeu de
 *     tables ; `noyau/naval-critical.test.ts` le joue.
 */
import { elanFixe } from './elan.testkit';
import { idsDeTest } from './idsDeTest.testkit';
import { describe, it, expect } from 'vitest';
import {
  applyCrewHit,
  appliquerCritiqueDeNavire,
  stationOuverte,
} from './shipCritical';
import { critiquesDeNavireDe } from './journal.testkit';
import { critiqueLu, documentDeCritiques } from './shipCritical.testkit';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import type { LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { parserSousCatalogue } from '../data/schemas/catalogue/references';
import { schema as schemaDesTables } from '../data/schemas/defs/mer/tables-de-coque';
import { hullNavalTraits } from './navalTraits';
import type { Combatant } from './types';
import { combattantDeTest, blessuresSurLeProfil, blessuresDeBase } from './combattantDeTest.testkit';

const SOURCE = { book: 'mer-des-griffes', page: 1 };
const TABLE = 'table-de-la-fixture';
const [PONT, BANCS, MATURE, SOUTE, HUNE, SIEGE] = ['pont-de-test', 'bancs-de-test', 'mature-de-test', 'soute-de-test', 'hune-de-test', 'siege-de-test'];
const STATIONS = [PONT, BANCS, MATURE, SOUTE, HUNE, SIEGE];
/** Les stations qu'un Trait naval de même id ouvre. */
const SOUS_TRAIT = [SOUTE, HUNE];

type Vehicule = NonNullable<LivreDeTest['vehicles.json']>[number];
const vehicule = (id: string, stations: string[], traits: string[] = []) => ({
  id, type: 'vehicles', label: id, source: SOURCE, voies: [{ voie: { id: 'fluvial' } }],
  hull: { char: { endurance: 35, B: 10 }, bodyShape: 'vehicule' }, manoeuvre: 0,
  stations: stations.map((s) => ({ station: { id: s } })),
  ship: { crew: 2, longueurM: 10, capacity: 60, traits: traits.map((t) => ({ id: t })) },
}) as Vehicule;
const [OUVERTE, PONTEE, VOILIER] = ['coque-ouverte-de-test', 'coque-pontee-de-test', 'voilier-de-test'];

const echec = (op: unknown) => ({ kind: 'effet', effet: { type: 'ops', ops: [op], on: 'target' } });
const epreuve = (test: unknown, op: unknown) => ({ kind: 'test', test, reussite: { kind: 'sequence', etapes: [] }, echec: echec(op) });
const ECHARDES = { op: 'wounds', amount: 5, ignoreTB: false, ignoreAP: false };
const document = (lieu: 'avirons' | 'gouvernail' | 'superstructure', id: string, crewHit: unknown) =>
  documentDeCritiques(TABLE as never, lieu, [{ id, label: id, note: 'Fixture.', crewHit }] as never);

/** La table `id`, à un tirage d'une rangée ; `parDefaut` : où retombe le coup sans exposé. */
const table = (id: string, parDefaut?: string) => ({
  id, type: 'tables-de-coque', label: id, source: SOURCE, critiqueAZero: 'toutCoup',
  tirage: { selon: 'aucun', entries: [{ min: 1, max: 100, localisation: { id: 'avirons' } }] },
  ...(parDefaut ? { parDefaut: { id: parDefaut } } : {}),
});

const CAT = catalogueAvec({
  'stations.json': STATIONS.map((id) => ({ id, type: 'stations', label: id, source: SOURCE, ...(SOUS_TRAIT.includes(id) ? { requiresTrait: { id } } : {}) })) as never,
  'naval-traits.json': SOUS_TRAIT.map((id) => ({ id, type: 'naval-traits' as const, label: id, kind: 'trait' as const, source: SOURCE, desc: 'Trait de test.' })),
  'vehicles.json': [vehicule(OUVERTE, [PONT, BANCS]), vehicule(PONTEE, [PONT, MATURE, BANCS], [SOUTE]), vehicule(VOILIER, [PONT, MATURE])],
  'tables-de-coque.json': [table(TABLE, 'superstructure')] as never,
  'critiques-de-coque.json': [
    document('avirons', 'bancs-de-la-fixture', { crewTarget: { stations: [BANCS] }, test: epreuve({ skill: { id: 'athletisme' }, difficulty: 'difficile' }, { op: 'condition', id: { id: 'a-terre' }, value: 1 }) }),
    document('gouvernail', 'barre-de-la-fixture', { crewTarget: { role: { id: 'timonier' } }, ops: [ECHARDES] }),
    document('superstructure', 'soute-de-la-fixture', { crewTarget: { stations: [SOUTE] }, test: epreuve({ characteristic: 'initiative', difficulty: 'intermediaire' }, ECHARDES) }),
  ],
});

/** Marin minimal — `applyOps` (BE 3, PA 0) et `exposedCrew` (vivant, PB > 0) ont ce qu'il leur faut. */
const marin = (id: string, over: Partial<Combatant> = {}): Combatant =>
  (blessuresSurLeProfil({
    id, name: id, label: id, camp: 'neutre',
    characteristics: { 'capacite-de-combat': 31, 'capacite-de-tir': 31, force: 31, endurance: 31, initiative: 42, agilite: 36, dexterite: 36, intelligence: 31, 'force-mentale': 31, sociabilite: 36 },
    skills: [], talents: [], traits: [], conditions: [], activeEffects: [], liveTraits: [], weapons: [],
    armour: { corps: 0 }, wounds: blessuresDeBase(20), advantage: elanFixe(0), ...over,
  })) as unknown as Combatant;

/** Une coque du véhicule `vehicleId` : sa fiche et ses Traits navals décident des stations ouvertes. */
const coque = (vehicleId: string): Combatant => combattantDeTest({ id: 'hull', creatureId: vehicleId });

/** La rangée que porte la localisation `lieu` de la table de la suite. */
const rangee = (lieu: string) => critiqueLu(TABLE, lieu, null, CAT);

const victimes = (hull: Combatant, crew: Combatant[], lieu: string) =>
  applyCrewHit(hull, crew, rangee(lieu).crewHit!, undefined, CAT);

describe('coup à l’équipage — la STATION est ÉPINGLÉE, jamais déduite (#1657 B3-2b-a)', () => {
  it('1. un coup aux bancs de nage (MDG 70 l.102) vise qui s’y TROUVE — pas qui SAIT ramer', () => {
    const rameurPnj = marin('rameur-pnj', { station: BANCS });
    const rameurHeros = marin('rameur-heros', { camp: 'groupe', station: BANCS } as Partial<Combatant>);
    // Le cuisinier POSSÈDE Ramer 70 (une inférence par compétence le désignerait) et se tient sur le pont.
    const cuisinier = marin('cuisinier', { station: PONT, skills: [{ id: 'ramer', value: 70 }] } as unknown as Partial<Combatant>);
    const sansStation = marin('sans-station');

    const out = victimes(coque(OUVERTE), [rameurPnj, rameurHeros, cuisinier, sansStation], 'avirons');
    expect(out.victims, 'les deux ÉPINGLÉS aux bancs, et eux seuls').toEqual(['rameur-pnj', 'rameur-heros']);
    expect(out.testFlow, 'la rangée appelle un Test d’Athlétisme : le nœud part par la porte').toBeTruthy();
    expect(out.stationsFermees, 'les bancs n’exigent aucun Trait naval').toEqual([]);
  });

  it('2. un coup au gouvernail (MSRC 29 l.43) ne touche QUE le timonier ÉPINGLÉ', () => {
    const timonier = marin('timonier', { shipRole: 'timonier' });
    // Trois marins à Voile 70 : une déduction par Compétence les ferait tous timoniers (MSRC 29 l.43 dit « au timonier »).
    const voiliers = ['v1', 'v2', 'v3'].map((id) => marin(id, { skills: [{ id: 'voile', value: 70 }] } as unknown as Partial<Combatant>));

    const avec = victimes(coque(PONTEE), [timonier, ...voiliers], 'gouvernail');
    expect(avec.victims).toEqual(['timonier']);
    expect(avec.testFlow, 'MSRC 29 l.43 : aucun Test').toBeUndefined();
    expect(avec.ops, 'la conséquence est CERTAINE').toEqual([ECHARDES]);

    const sans = victimes(coque(PONTEE), voiliers, 'gouvernail');
    expect(sans.victims, 'pas de timonier épinglé, pas de barre : personne').toEqual([]);
    for (const v of voiliers) expect(v.wounds.current, `${v.id} touché par inférence`).toBe(20);
  });

  it('3. un coup à la cale (MSRC 29 l.51) est GATÉ par le Trait naval que sa station exige', () => {
    const enCale = () => [marin('soutier', { station: SOUTE }), marin('pontier', { station: PONT })];

    const sansCale = victimes(coque(OUVERTE), enCale(), 'superstructure');
    expect(sansCale.victims, 'MSRC 29 l.27 : un « bateau ouvert » n’a pas de cale').toEqual([]);
    expect(sansCale.stationsFermees, 'la station fermée est NOMMÉE — l’appelant la journalise').toEqual([SOUTE]);

    const avecCale = victimes(coque(PONTEE), enCale(), 'superstructure');
    expect(avecCale.victims, 'seuls les occupants de la cale').toEqual(['soutier']);
    expect(avecCale.stationsFermees).toEqual([]);
  });

  it('3bis. une station est ouverte à bord du véhicule qui la déclare, ou dont un Trait naval la donne', () => {
    const ouvertes = (id: string) => STATIONS.filter((s) => stationOuverte(id, hullNavalTraits(coque(id), CAT), s, CAT));
    expect(ouvertes(OUVERTE), 'les siennes seules : aucun Trait').toEqual([PONT, BANCS]);
    expect(ouvertes(VOILIER), 'sans bancs').toEqual([PONT, MATURE]);
    expect(ouvertes(PONTEE), 'les siennes, et celle que son Trait donne (MSRC 29 l.51, MDG 56 l.103)').toEqual([PONT, BANCS, MATURE, SOUTE]);
    expect(stationOuverte(OUVERTE, [{ id: HUNE }], HUNE, CAT), 'un Trait posé sur l’instance l’ouvre').toBe(true);
    expect(() => stationOuverte(PONTEE, [], 'gaillard-d-arriere', CAT)).toThrow(/station inconnue/);
  });

  it('4. aucun marin exposé : une table à tirage authore la Localisation où le coup retombe (MDG 68 l.20 ; MSRC 29 l.27)', () => {
    const fautes = (parDefaut?: string) => parserSousCatalogue(schemaDesTables, [table(TABLE, parDefaut)], CAT).error?.issues.map((i) => i.path) ?? [];
    expect(fautes('superstructure')).toEqual([]);
    expect(fautes(), 'sans elle, la table est refusée').toEqual([[0, 'parDefaut']]);
    expect(fautes('equipage'), 'elle ne retombe pas sur l’équipage').toContainEqual([0, 'parDefaut']);
  });

  it('5. coque SANS `creatureId` : aucune station n’est ouverte, et elle est NOMMÉE (jamais un silence)', () => {
    const sansType = { id: 'hull-nu' } as unknown as Combatant;
    const out = victimes(sansType, [marin('soutier', { station: SOUTE })], 'superstructure');
    expect(out.victims).toEqual([]);
    expect(out.stationsFermees).toEqual([SOUTE]);
    expect(stationOuverte(undefined, hullNavalTraits(sansType, CAT), PONT, CAT), 'aucun véhicule ne la déclare').toBe(false);
  });

  it('6. cible MIXTE (ouverte + fermée) : la station ouverte touche, la fermée est NOMMÉE — jamais tout ou rien', () => {
    // MDG 70 l.29 : une même épreuve vise le gréement ET le nid-de-pie. Sur une coque sans nid-de-pie
    // (amélioration payante, MDG 56 l.103), la moitié fermée ne doit ni tout annuler ni se taire.
    const enHaut = marin('vigie', { station: HUNE });
    const surLePont = marin('matelot', { station: PONT });
    const hit = { crewTarget: { stations: [HUNE, PONT] }, ops: [] } as unknown as Parameters<typeof applyCrewHit>[2];
    const out = applyCrewHit(coque(OUVERTE), [enHaut, surLePont], hit, undefined, CAT);
    expect(out.victims, 'le pont touche, le nid-de-pie absent n’emporte pas le reste').toEqual(['matelot']);
    expect(out.stationsFermees).toEqual([HUNE]);
  });

  it('7. une station visée que la coque n’a pas (MSRC 29 l.51) est portée par l’entrée du Critique', () => {
    const tire = rangee('superstructure');
    const enCale = () => [marin('soutier', { station: SOUTE })];
    const sansCale = appliquerCritiqueDeNavire(coque(OUVERTE), enCale(), tire, idsDeTest, null, {}, CAT);
    expect(critiquesDeNavireDe(sansCale.lines)[0]).toEqual({ ...tire.critique, stationsFermees: [SOUTE] });
    const avecCale = appliquerCritiqueDeNavire(coque(PONTEE), enCale(), tire, idsDeTest, null, {}, CAT);
    expect(critiquesDeNavireDe(avecCale.lines)[0], 'la coque pontée a sa cale : rien n’est fermé').toEqual(tire.critique);
  });
});
