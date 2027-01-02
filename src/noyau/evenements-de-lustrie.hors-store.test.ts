/**
 * LES ÉVÉNEMENTS DE LUSTRIE (MyEdO/game#5480, lot D-a) : la table qui remplace celles d'intermède d'un héros dont le groupe
 * se tient en colonie (`remplace`), sans table régionale ; l'événement tiré relu par sa table (`perHero.evenement`) ; la
 * destruction de structures au lieu du groupe (`detruireDesStructures`), tirée au dé ou la dernière bâtie, une
 * Fortification détruite à la place au choix du joueur ; la ruine annoncée qui tombe au prochain interlude ; le blocus ;
 * la jungle qui avance ; un tirage commun de maladie pour les héros, les bêtes et les serviteurs du groupe, qu'une maladie restreinte
 * n'expose qu'à qui y répond ; une rangée de revenus ; la porte de sauvegarde. Lot D-b : la ferme qui compte pour deux
 * (`ravitaillementEnPlus`) ; le Capitole tenu par la compagnie qui l'a bâti, qui fait du groupe le dirigeant de la colonie
 * tant qu'elle a sa Réputation (`dirigeant`, `siege`), ses tributs, et son séjour (`auSejour`) : l'inversion d'un jet par
 * interlude et les devoirs du rang levés ; les Faveurs situées, la dette rappelée sur le continent du lieu et l'extorsion à trois issues.
 * Lustria 79 l.134 ; Lustria 86 l.13, l.48, l.98, l.100 ; Lustria 87 l.7, l.11, l.15, l.23, l.27, l.31, l.51, l.75, l.83, l.91, l.127,
 * l.139
 *
 * Sortes, croissance, tables, maladies, trait, faction, bête et Activité DÉCLARÉS par la suite.
 */
import { describe, expect, it } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { lignesDeTest } from '../data/carriereDeTest.testkit';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { idDeFixtureSousCatalogue } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { etablissementDeTest, lieuDeTest, regionDeTest } from '../engine/lieuDeTest.testkit';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { avecLaPosition } from './compagnies';
import { runFlow } from './effets/effets';
import { avanceEtapeCascade, draineCascade, draineEtapes, type PoseDe } from './cascade.testkit';
import { ravitaillementDuLieu, structuresVacantes } from '../engine/croissances';
import { refusDeBatir } from './developpement';
import { parserSousCatalogue } from '../data/schemas/catalogue/references';
import { placeServiceSchema } from '../data/schemas/defs-scenes/worldmap';
import { evalCondition } from '../engine/conditionsDuFlux';
import { type Condition } from '../engine/flowCore';
import { tenantDe } from '../engine/factions';
import { cleDuNoeud } from '../data/schemas/grammaire/lieu';
import { bourseOf } from '../engine/bourse';
import { fromBrass, toBrass } from '../engine/money';
import { estVivante } from '../engine/possession';
import { conditionCtxDe, creditBourse } from './bourseFlow';
import { verserEnBourse, SOURCE_DE_TEST } from './bourse.testkit';
import type { FavorLevel } from '../engine/favor';
import { refusDeLOffreDuService, servicesDuLieu } from './lieuFlow';
import { devisDeCloture } from './verdictsDInterlude/cloture';
import { inversionOfferte } from './verdictsDInterlude/tirage';
import { refusDeLActivite } from './verdictsDInterlude/apprentissage';
import { interludeEnVue } from './interludeEnVue';
import { refusDeDepart } from './travelFlow';
import { lireSave } from './persistance/save';
import { sauverLeBanc } from './persistance/save.testkit';
import { catalogueDu } from '../engine/catalogueDu';
import { minutesParSemaine } from '../engine/clock';
import { premierTour } from './tourDeCampagne/reglage';
import { commerceDuLieu } from './worldMap';
import { domainesEnVue } from './domainesEnVue';
import type { Flow } from '../data/schemas/defs-scenes/effets';
import type { Combatant } from '../engine/types';
import type { MapPlace, PlaceService, WorldMap } from './worldMap';
import type { IdDeRegion } from '../lib/idDeLieu';
import { BETE_DE_FIXTURE, LIVRE_DE_LA_BETE } from './betesDeFixture.testkit';
import { emptyScene } from './monde/sceneNeuve';

const source = { book: 'lustria', page: 213 };
const CROISSANCE = 'colonie-de-fixture';
const FERME = 'ferme-de-fixture';
const HALLE = 'halle-de-fixture';
const FORT = 'fort-de-fixture';
const PORT = 'port-de-fixture';
const MALADIE = 'fievre-de-fixture';
const FROIDE = 'fievre-froide-de-fixture';
const SANG_FROID = 'sang-froid-de-fixture';
const POXES = 'poxes-de-fixture';
const LUSTRIE = 'lustrie-de-fixture';
const CHANTIER = 'chantier-de-fixture';
const CAPITOLE = 'capitole-de-fixture';
const SALLE = 'salle-de-fixture';
const PIRATES = 'pirates-de-fixture';
const ALLIES = 'allies-de-fixture';
const DU_GROUPE = 'faction-du-groupe-de-fixture';
const SANS_EFFET = 'lustrie-sans-effet';
const REVENUS = 'lustrie-revenus';
const REFUS_DU_BLOCUS = 'Fixture : port bloqué.';
const REFUS_DE_LA_JUNGLE = 'Fixture : jungle.';
const RAVITAILLE = { kind: 'ravitaillement', min: 1 } as const;
/** Un Test de Contraction échoué. */
const ECHEC = 96;
const niveau = (ravitaillement?: number, prerequis?: object, auSejour?: object) => ({
  price: { montant: { brass: 0 }, payeur: 'groupe' }, ...(prerequis ? { prerequis } : {}),
  ...(ravitaillement === undefined && !auSejour ? {} : { apporte: { ...(ravitaillement === undefined ? {} : { ravitaillement }), ...(auSejour ? { auSejour } : {}) } }), source,
});
/** Le groupe dirige le lieu évalué : il tient, ou une faction alliée tient, son Capitole en fonction, sous la Réputation de
 *  la colonie. Lustria 86 l.98, l.100 ; Lustria 87 l.139 */
const SOUS_LE_CAPITOLE = { kind: 'dirigeant' } as const;
const REPUTATION = 'reputation-de-fixture';
const LIVRE = {
  ...LIVRE_DE_LA_BETE,
  'traits.json': [{ id: SANG_FROID, type: 'traits', label: 'Sang-froid de fixture', desc: 'Fixture.', source }],
  ...lignesDeTest().livre,
  'factions.json': [
    { type: 'factions', id: PIRATES, label: 'Pirates de fixture', source },
    { type: 'factions', id: DU_GROUPE, label: 'Faction du groupe de fixture', source },
    { type: 'factions', id: ALLIES, label: 'Alliés de fixture', source, relations: [{ faction: { id: DU_GROUPE }, attitude: 'allie' }] },
  ],
  'croissances.json': [{ id: CROISSANCE, type: 'croissances', label: 'Colonie de fixture', source, paliers: [
    { id: REPUTATION, richesse: 2, prerequis: { kind: 'not', of: { kind: 'jungle' } }, source },
  ] }],
  'lieux-services.json': [
    { id: FERME, type: 'lieux-services', label: 'Ferme de fixture', niveaux: [niveau(1)] },
    { id: HALLE, type: 'lieux-services', label: 'Halle de fixture', niveaux: [niveau(-1, RAVITAILLE)] },
    { id: SALLE, type: 'lieux-services', label: 'Salle de fixture', niveaux: [niveau(undefined, undefined, { ops: [{ op: 'retraitParDetermination', etat: { id: 'extenue' }, pourLaProchaineAventure: 'pendant' }] })] },
    { id: FORT, type: 'lieux-services', label: 'Fort de fixture', detruiteALaPlace: true, niveaux: [niveau()] },
    {
      id: CAPITOLE, type: 'lieux-services', label: 'Capitole de fixture',
      siege: { tenueSi: { kind: 'croissance', croissance: { id: CROISSANCE }, palier: REPUTATION } },
      niveaux: [niveau(undefined, undefined, { when: SOUS_LE_CAPITOLE, ops: [{ op: 'inversionDuJet', table: { id: LUSTRIE } }, { op: 'devoirsDuPouvoirLeves' }] })],
    },
    {
      id: PORT, type: 'lieux-services', label: 'Port de fixture', niveaux: [niveau()],
      offres: [{ id: 'exporter', label: 'Exporter', negoce: 'vente', flow: { kind: 'effet', effet: { type: 'ops', on: 'groupe', ops: [{ op: 'money', montant: { brass: 1 }, groupe: true }] } }, when: { kind: 'not', of: { kind: 'blocus' } }, refus: { texte: REFUS_DU_BLOCUS } }],
    },
  ],
  'maladies.json': [{
    id: MALADIE, type: 'maladies', label: 'Fièvre de fixture', desc: 'Fixture.', contractDifficulty: 'accessible',
    incubation: { dice: { n: 1, sides: 10 }, unite: 'hours' }, duration: 'jusquAuTraitement', symptoms: [], source,
  }, {
    id: FROIDE, type: 'maladies', label: 'Fièvre froide de fixture', desc: 'Fixture.', contractDifficulty: 'accessible',
    incubation: { dice: { n: 1, sides: 10 }, unite: 'hours' }, duration: 'jusquAuTraitement', symptoms: [], source,
    neToucheQue: { kind: 'has', who: 'target', what: 'trait', ref: { id: SANG_FROID } },
  }],
  'tables.json': [
    { id: POXES, type: 'tables', kind: 'tiree', label: 'Poxes de fixture', die: { n: 1, sides: 10 }, source, entries: [
      { id: 'poxes-de-fixture-fievre', min: 1, max: 5, label: 'Fièvre', ops: [{ op: 'exposeDisease', disease: { id: MALADIE } }] },
      { id: 'poxes-de-fixture-froide', min: 6, max: 10, label: 'Fièvre froide', ops: [{ op: 'exposeDisease', disease: { id: FROIDE } }] },
    ] },
    {
      id: LUSTRIE, type: 'tables', kind: 'tiree', label: 'Lustrie de fixture', die: { n: 1, sides: 100 }, source, stake: { key: { dataset: 'combat', kind: 'interlude-evenement' } },
      remplace: { tables: ['tableau-des-evenements', 'evenements-de-personnage', 'evenements-regionaux'], when: { kind: 'croissance', croissance: { id: CROISSANCE } } },
      entries: [
        { id: SANS_EFFET, min: 1, max: 50, label: 'Sans effet', ops: [] },
        { id: REVENUS, min: 51, max: 100, label: 'Revenus', ops: [{ op: 'revenusDIntermede', pct: 50, classes: ['guerriers'], groupe: true }] },
      ],
    },
  ],
  'activities.json': [{
    type: 'activities', id: CHANTIER, label: 'Chantier de fixture', contexts: ['interlude'], source, temps: { activites: 1 },
    flow: { kind: 'effet', effet: { type: 'batir', sortes: [FERME] } },
    when: { kind: 'all', of: [{ kind: 'croissance', croissance: { id: CROISSANCE } }, { kind: 'not', of: { kind: 'jungle' } }] }, refus: { texte: REFUS_DE_LA_JUNGLE },
  }],
} as never; // ids de fixture hors de l'index des ids (`catalogueAvec`)
const DES_IDS = catalogueAvec(LIVRE);
const sorte = (id: string) => idDeFixtureSousCatalogue('serviceDeLieu', id, undefined, DES_IDS);
const DE_LA_TABLE = idDeFixtureSousCatalogue('table', LUSTRIE, undefined, DES_IDS);

/** Le choix des destructions (`choix-des-destructions`, Lustria 87 l.15-27). */
type Choix = 'au-hasard' | 'derniere-batie';
const catalogue = (choix: Choix): Catalogue => {
  const { composition } = catalogueDuProcessus();
  return catalogueAvec(LIVRE, { ...composition, regles: { ...composition.regles, 'choix-des-destructions': choix } });
};

const ICI = lieuDeTest('colonie');
const AILLEURS = lieuDeTest('large');
let rang = 0;
/** `n` établissements bâtis de la sorte `id`, dans l'ordre de leur construction. */
const etablissements = (id: string, n: number): PlaceService[] =>
  Array.from({ length: n }, () => ({ id: etablissementDeTest(`${id}-${rang++}`), kind: { id: sorte(id) }, niveau: 1 }));
const lieu = (id: typeof ICI, services: PlaceService[] = [], colonie = true): MapPlace => ({
  id, label: id, pos: { x: 0, y: 0 }, scene: { id }, port: { taille: 1, richesse: 1, production: [] }, market: { produits: [] },
  ...(colonie ? { croissance: { id: idDeFixtureSousCatalogue('croissance', CROISSANCE, undefined, DES_IDS) } } : {}), services,
});

/** Le banc sous le choix des destructions `choix`, les héros `party` (un colon par défaut), la colonie faite de
 *  `services` et de `poi`, le groupe posé à `ou`, et les `regions` de la carte avec la région de chaque lieu. */
function monter({ services = [], ou = ICI, choix = 'derniere-batie', party, poi, regions }: { services?: PlaceService[]; ou?: typeof ICI; choix?: Choix; party?: Combatant[]; poi?: MapPlace['poi']; regions?: Pick<WorldMap, 'regions'> & { de: Partial<Record<typeof ICI, IdDeRegion>> } } = {}): Banc {
  const banc = ouvrirLeBanc({ catalogue: catalogue(choix), graine: 3, desFixes: true, etat: { party: party ?? [combattantDeTest({ id: 'colon', label: 'Colon', camp: 'groupe' })] } });
  const region = (id: typeof ICI) => (regions?.de[id] ? { region: { id: regions.de[id]! } } : {});
  banc.setState((s) => ({
    worldMap: { id: 'w', label: 'W', routes: [], ...(regions ? { regions: regions.regions } : {}), places: [{ ...lieu(ICI, services), ...region(ICI), ...(poi ? { poi } : {}) }, { ...lieu(AILLEURS, [], false), ...region(AILLEURS) }] },
    ...avecLaPosition(s, { lieu: ou }),
  }));
  return banc;
}
const jouer = (banc: Banc, flow: Flow) => runFlow(banc.getState, banc.setState, flow, 'Fixture', { heroId: banc.getState().party[0].id });
const auGroupe = (...ops: object[]): Flow => ({ kind: 'effet', effet: { type: 'ops', on: 'groupe', ops } } as Flow);
const colonie = (banc: Banc) => banc.getState().worldMap!.places.find((p) => p.id === ICI)!;
const restantes = (banc: Banc) => (colonie(banc).services ?? []).map((sv) => sv.id);
/** Pose `jet` sur le dé de la table de fixture, la rangée sans effet ailleurs, `de` sur un dé nu. */
const poser = (jet = 1, de = 1): PoseDe => (e) => (e.table && !e.table.result ? (e.table.tableId === DE_LA_TABLE ? jet : 1) : e.de && !e.de.result ? de : undefined);
/** L'interlude ouvert au lieu du groupe, sans tirer. */
function ouvrir(banc: Banc): Banc {
  banc.setState({ screen: 'interlude' });
  banc.actions.ouvrirLInterlude(1);
  return banc;
}
const etapes = (banc: Banc) => banc.getState().pendingCascade?.participants ?? [];

describe('la table qui remplace (Lustria 87 l.7 ; Lustria 86 l.5)', () => {
  const cinquieme = () => [{ ...combattantDeTest({ id: 'colon', label: 'Colon', camp: 'groupe' }), progression: '5e' as const }];
  const tables = (banc: Banc) => etapes(ouvrir(banc)).flatMap((e) => (e.table ? [[e.kind, e.table.tableId]] : []));

  it('dans une colonie, le héros tire la table qui remplace, sans table régionale ; ailleurs, celles de son modèle', () => {
    expect(tables(monter({ party: cinquieme() }))).toEqual([['evenementDInterlude', DE_LA_TABLE]]);
    expect(tables(monter({ party: cinquieme(), ou: AILLEURS }))).toEqual([['evenementRegional', 'evenements-regionaux'], ['evenementDInterlude', 'evenements-de-personnage']]);
  });

  it('l’événement tiré se relit par sa table après un déplacement ; une rangée de revenus module l’intermède du groupe', () => {
    const banc = ouvrir(monter());
    draineCascade(banc.getState, 50, poser(60));
    banc.setState((s) => avecLaPosition(s, { lieu: AILLEURS }));
    const itl = banc.getState().interlude!;
    expect(itl.perHero.colon.evenement).toEqual({ tableId: DE_LA_TABLE, roll: 60 });
    expect(interludeEnVue(banc.getState())!.heros[0].evenement).toEqual({ id: REVENUS, nom: 'Revenus' });
    expect(itl.modificateurs).toEqual([{ op: 'revenusDIntermede', pct: 50, classes: ['guerriers'], source: REVENUS }]);
  });
});

describe('la destruction de structures au lieu du groupe (Lustria 87 l.11, l.15-27 ; Lustria 86 l.48)', () => {
  const detruire = (n: number, sortes: string[], substitution?: 'unique' | 'aucune') =>
    auGroupe({ op: 'detruireDesStructures', n, sortes: sortes.map(sorte), ...(substitution ? { substitution } : {}) });

  it('au hasard, chaque structure est tirée au dé parmi les restantes ; sous `derniere-batie`, la dernière bâtie d’abord', () => {
    const fermes = etablissements(FERME, 3);
    const hasard = monter({ services: fermes, choix: 'au-hasard' });
    jouer(hasard, detruire(2, [FERME], 'aucune'));
    const des = draineEtapes(hasard.getState, 20, poser(1, 1)).flatMap((e) => (e.de ? [e.de.spec.sides] : []));
    const derniere = monter({ services: fermes });
    jouer(derniere, detruire(2, [FERME], 'aucune'));
    expect([des, restantes(hasard), restantes(derniere)]).toEqual([[3, 2], [fermes[2].id], [fermes[0].id]]);
  });

  const [fort, ...fermes] = [...etablissements(FORT, 1), ...etablissements(FERME, 2)];
  const services = [fort, ...fermes];
  const repondre = (banc: Banc, cle: 'oui' | 'non') => avanceEtapeCascade(banc.getState, undefined, () => cle);

  it('par défaut, une Fortification bâtie se détruit à la place d’une structure, au choix du joueur', () => {
    const banc = monter({ services });
    jouer(banc, detruire(2, [FERME]));
    repondre(banc, 'oui');
    draineCascade(banc.getState, 20, undefined, () => 'oui');
    expect(restantes(banc)).toEqual([fermes[0].id]);
  });

  it('`unique` : une Fortification annule toute la destruction ; `aucune` : pas de substitution ; sans Fortification, aucun choix', () => {
    const unique = monter({ services });
    jouer(unique, detruire(2, [FERME], 'unique'));
    repondre(unique, 'oui');
    const aucune = monter({ services });
    jouer(aucune, detruire(1, [FERME], 'aucune'));
    const sansFort = monter({ services: fermes });
    jouer(sansFort, detruire(1, [FERME]));
    expect([restantes(unique), restantes(aucune), etapes(aucune).length, restantes(sansFort), etapes(sansFort).length])
      .toEqual([fermes.map((sv) => sv.id), [fort.id, fermes[0].id], 0, [fermes[0].id], 0]);
  });

  it('retire le point d’intérêt qui vise la structure ; une sorte absente est ignorée', () => {
    const [port] = etablissements(PORT, 1);
    const banc = monter({ services: [port, ...fermes], poi: [{ id: 'quai', pos: { x: 1, y: 1 }, service: { id: port.id } }] });
    jouer(banc, detruire(1, [PORT], 'aucune'));
    const absente = monter({ services: fermes });
    jouer(absente, detruire(1, [PORT], 'aucune'));
    expect([restantes(banc), colonie(banc).poi, restantes(absente), absente.getState().journal.length]).toEqual([fermes.map((sv) => sv.id), undefined, fermes.map((sv) => sv.id), 0]);
  });

  it('une ferme détruite laisse vacante la structure qu’elle nourrissait (Lustria 87 l.39)', () => {
    const [ferme, halle] = [...etablissements(FERME, 1), ...etablissements(HALLE, 1)];
    const banc = monter({ services: [ferme, halle] });
    const vacants = () => [...structuresVacantes(colonie(banc), conditionCtxDe(banc.getState()).monde!)];
    const avant = vacants();
    jouer(banc, detruire(1, [FERME], 'aucune'));
    expect([avant, vacants()]).toEqual([[], [halle.id]]);
  });
});

describe('la ruine annoncée (Lustria 87 l.15)', () => {
  it('tombe à l’ouverture du prochain interlude, où qu’il se tienne : structures, présences et compagnies posées levées, l’état levé', () => {
    const banc = monter({ services: etablissements(FERME, 2) });
    banc.setState((s) => ({
      compagnies: [...s.compagnies, { id: 'bande', label: 'La bande', reserve: [], position: { lieu: ICI } }],
      worldMap: { ...s.worldMap!, places: s.worldMap!.places.map((p) => (p.id === ICI ? { ...p, presences: [] } : p)) },
    }));
    jouer(banc, auGroupe({ op: 'peserSurLeLieu', etatDuLieu: 'ruinesAnnoncees' }));
    const annoncee = banc.getState().ruinesAnnoncees;
    banc.setState((s) => avecLaPosition(s, { lieu: AILLEURS }));
    ouvrir(banc);
    const bande = banc.getState().compagnies.find((c) => c.id === 'bande')!;
    expect([annoncee, colonie(banc).services, colonie(banc).presences, bande.position, banc.getState().ruinesAnnoncees, banc.getState().party[0].dead ?? false])
      .toEqual([{ [ICI]: true }, undefined, undefined, null, {}, false]);
  });

  it('ne laisse au lieu ni habitants, ni fret, ni tenant, ni rien de ce qui pesait sur lui, et n’en touche pas un autre', () => {
    const banc = monter({ services: etablissements(FERME, 1) });
    const effectif: MapPlace['effectif'] = { milice: [{ id: 'soldat' as never, count: 12 }] };
    banc.setState((s) => ({
      worldMap: { ...s.worldMap!, places: s.worldMap!.places.map((p) => ({ ...p, effectif, scenesSelonSesHabitants: { peuple: p.scene, desert: { id: 'la-friche' } } })) }, tenants: { [ICI]: { compagnie: { id: s.compagnieDuGroupe } } },
      fretDesLieux: { [ICI]: [], [AILLEURS]: [] }, postesDesLieux: { [ICI]: { chefs: {} }, [AILLEURS]: { chefs: {} } },
    }));
    jouer(banc, auGroupe({ op: 'peserSurLeLieu', etatDuLieu: 'ruinesAnnoncees' }));
    banc.setState((s) => avecLaPosition(s, { lieu: AILLEURS }));
    const avant = tenantDe(banc.getState(), { lieu: ICI });
    ouvrir(banc);
    const s = banc.getState();
    expect([avant, tenantDe(s, { lieu: ICI })]).toEqual([{ compagnie: { id: s.compagnieDuGroupe } }, null]);
    expect([s.fretDesLieux, s.postesDesLieux].map((e) => Object.keys(e))).toEqual([[AILLEURS], [AILLEURS]]);
    expect(s.worldMap!.places.map((p) => [p.id, p.effectif, p.scene.id === 'la-friche'])).toEqual(expect.arrayContaining([[ICI, undefined, true], [AILLEURS, effectif, false]]));
  });

  it('se lit à la Condition `ruineAnnoncee`, au lieu qu’elle nomme, ou à celui du groupe', () => {
    const banc = monter({ services: etablissements(FERME, 1) });
    const annoncee = (lieu?: string) => evalCondition({ kind: 'ruineAnnoncee', ...(lieu ? { lieu: { lieu: { id: lieu } } } : {}) } as Condition, conditionCtxDe(banc.getState()));
    const avant = annoncee(ICI);
    jouer(banc, auGroupe({ op: 'peserSurLeLieu', etatDuLieu: 'ruinesAnnoncees' }));
    expect([avant, annoncee(), annoncee(ICI), annoncee(AILLEURS)]).toEqual([false, true, true, false]);
  });

  it('un détaché de la compagnie chassée rentre, son contrat fini, à la réserve de la compagnie d’où il est détaché, sans logement (MyEdO/game#7018)', () => {
    const banc = monter({ services: etablissements(FERME, 1) });
    const groupe = banc.getState().compagnieDuGroupe;
    const rentre = combattantDeTest({ id: 'detache', label: 'Détaché', camp: 'groupe' });
    banc.setState((s) => ({ compagnies: [...s.compagnies, { id: 'bande', label: 'La bande', reserve: [{ heros: { ...rentre, gages: { payeeJusqua: 0, detacheDe: groupe } }, lieu: null }], position: { lieu: ICI } }] }));
    jouer(banc, auGroupe({ op: 'peserSurLeLieu', etatDuLieu: 'ruinesAnnoncees' }));
    banc.setState((s) => avecLaPosition(s, { lieu: AILLEURS }));
    ouvrir(banc);
    const reserveDe = (id: string) => banc.getState().compagnies.find((c) => c.id === id)!.reserve;
    expect([reserveDe('bande'), reserveDe(groupe).filter((m) => m.heros.id === 'detache')]).toEqual([[], [{ heros: rentre, lieu: null }]]);
  });

  it('l’Effet de scène `leverLaRuine` la lève', () => {
    const banc = monter({ services: etablissements(FERME, 1) });
    jouer(banc, auGroupe({ op: 'peserSurLeLieu', etatDuLieu: 'ruinesAnnoncees' }));
    jouer(banc, { kind: 'effet', effet: { type: 'leverLaRuine', lieu: { id: ICI } } } as Flow);
    ouvrir(banc);
    expect([banc.getState().ruinesAnnoncees, restantes(banc).length]).toEqual([{}, 1]);
  });
});

describe('le blocus (Lustria 87 l.75)', () => {
  const portDe = (banc: Banc) => servicesDuLieu(banc.getState()).find((svc) => svc.kind === sorte(PORT))!;
  const ROUTE = { id: 'mer', a: { id: ICI }, b: { id: AILLEURS }, km: 10, modes: ['mer'], voie: { id: 'maritime' } } as never;

  it('refuse l’appareillage et l’export depuis le lieu, jusqu’à l’interlude suivant qui le lève', () => {
    const banc = monter({ services: etablissements(PORT, 1) });
    banc.setState((s) => ({ worldMap: { ...s.worldMap!, routes: [ROUTE] } }));
    const avant = [refusDeDepart(banc.getState(), 'mer', 'mer'), refusDeLOffreDuService(banc.getState(), portDe(banc).id, 'exporter')];
    jouer(banc, auGroupe({ op: 'peserSurLeLieu', etatDuLieu: 'blocus' }));
    const pendant = [refusDeDepart(banc.getState(), 'mer', 'mer'), refusDeLOffreDuService(banc.getState(), portDe(banc).id, 'exporter')];
    draineCascade(ouvrir(banc).getState, 50, poser());
    expect([avant[1], pendant, banc.getState().blocus]).toEqual([null, [{ motif: 'portBloque' }, { motif: 'accesReserve', texte: REFUS_DU_BLOCUS }], {}]);
    expect(avant[0]).not.toEqual({ motif: 'portBloque' });
  });

  it('l’Effet de scène `leverLeBlocus` le lève', () => {
    const banc = monter();
    jouer(banc, auGroupe({ op: 'peserSurLeLieu', etatDuLieu: 'blocus' }));
    jouer(banc, { kind: 'effet', effet: { type: 'leverLeBlocus', lieu: { id: ICI } } } as Flow);
    expect(banc.getState().blocus).toEqual({});
  });
});

describe('la jungle qui avance (Lustria 87 l.91)', () => {
  it('refuse la Construction jusqu’à trois Déforestations, sans cumuler deux avancées', () => {
    const banc = monter();
    draineCascade(ouvrir(banc).getState, 50, poser());
    banc.getState().fenetreValider('interlude'); // les achats au port de la colonie
    const chantier = entreeDe('activities', CHANTIER, catalogueDu(banc.getState()))!;
    const refus = () => refusDeLActivite(banc.getState(), 'colon', chantier);
    const avant = refus();
    jouer(banc, auGroupe({ op: 'jungleQuiAvance', deforestations: 3 }));
    jouer(banc, auGroupe({ op: 'defricher' }));
    jouer(banc, auGroupe({ op: 'jungleQuiAvance', deforestations: 3 }));
    const suite = [refus()];
    for (let i = 0; i < 3; i++) {
      jouer(banc, auGroupe({ op: 'defricher' }));
      suite.push(refus());
    }
    const ferme = { motif: 'accesReserve', texte: REFUS_DE_LA_JUNGLE };
    expect([avant, suite, banc.getState().jungle]).toEqual([null, [ferme, ferme, ferme, null], {}]);
  });
});

describe('un tirage commun de maladie (Lustria 87 l.51)', () => {
  /** Le tirage commun sur les Poxes de fixture, son dé posé à `jet` et chaque Test de Contraction échoué, pour les héros
   *  `party`, la bête `chien` et le serviteur `valet` de `a`, un PNJ de la colonie en scène : le nombre de dés de table, les
   *  porteurs exposés à la maladie `maladie`, puis les maladies écrites dans la possession du chien et dans celle du valet. */
  const tirer = (party: Combatant[], jet: number, maladie: string): [number, string[], string[], string[]] => {
    const banc = monter({ party });
    const possedee = { ownerId: 'a', location: { kind: 'avec-son-proprietaire' }, items: [], ref: { id: BETE_DE_FIXTURE } } as const;
    banc.setState({
      possessions: [{ ...possedee, items: [], uid: 'chien', nature: 'bete', label: 'chien' }, { ...possedee, items: [], uid: 'valet', nature: 'serviteur', label: 'valet' }],
      scene: { ...emptyScene('colonie-de-fixture'), entities: [{ id: 'colon-de-la-colonie', kind: 'personnage', creature: { id: BETE_DE_FIXTURE }, pos: { x: 1, y: 1 } }] },
    });
    jouer(banc, auGroupe({ op: 'tirageCommun', table: { id: idDeFixtureSousCatalogue('table', POXES, undefined, DES_IDS) } }));
    const vus = draineEtapes(banc.getState, 50, (e, rangee) => (rangee ? ECHEC : poser(1, jet)(e)));
    const id = idDeFixtureSousCatalogue('maladie', maladie, undefined, DES_IDS);
    const maladiesDe = (uid: string) => {
      const p = banc.getState().possessions.find((x) => x.uid === uid);
      return (p && estVivante(p) ? p.corps?.diseases ?? [] : []).map((d) => d.id);
    };
    return [
      vus.filter((e) => e.kind === 'operationsDuMondeDe').length,
      vus.filter((e) => e.meta?.disease === id).flatMap((e) => (e.participants ?? []).map((p) => p.id)),
      maladiesDe('chien'), maladiesDe('valet'),
    ];
  };
  const heros = (id: string, traits: string[] = []) => combattantDeTest({ id, label: id, camp: 'groupe', traits: traits.map((t) => ({ id: t })) });

  it('un seul dé de table, la maladie tirée exposée à chaque héros, à la bête et au serviteur qui suivent le groupe, à aucun PNJ de la colonie (Lustria 87 l.51)', () => {
    const fievre = idDeFixtureSousCatalogue('maladie', MALADIE, undefined, DES_IDS);
    expect(tirer(['a', 'b'].map((id) => heros(id)), 4, MALADIE)).toEqual([1, ['a', 'b', 'chien', 'valet'], [fievre], [fievre]]);
  });

  it('une maladie qui ne touche que les porteurs à sang-froid n’expose que le héros qui a le trait (Lustria 79 l.134)', () => {
    const froid = idDeFixtureSousCatalogue('trait', SANG_FROID, undefined, DES_IDS);
    expect(tirer([heros('a'), heros('b', [froid])], 8, FROIDE)).toEqual([1, ['b'], [], []]);
  });
});

describe('la porte de sauvegarde (Lustria 87 l.7, l.15, l.75, l.91)', () => {
  it('sauve les états neufs et l’événement tiré ; refuse un état faux ou un jet hors du dé', () => {
    const banc = ouvrir(monter());
    draineCascade(banc.getState, 50, poser(60));
    for (const op of [{ op: 'peserSurLeLieu', etatDuLieu: 'ruinesAnnoncees' }, { op: 'peserSurLeLieu', etatDuLieu: 'blocus' }, { op: 'jungleQuiAvance', deforestations: 3 }]) jouer(banc, auGroupe(op));
    type Lue = { data: { ruinesAnnoncees: Record<string, unknown>; blocus: Record<string, unknown>; jungle: Record<string, unknown>; interlude: { perHero: Record<string, { evenement: { tableId: string; roll: number } }> } } };
    const sauvee = () => JSON.parse(sauverLeBanc(banc)) as Lue;
    const lue = (save: Lue) => lireSave(JSON.stringify(save), null, catalogueDu(banc.getState()));
    const aller = sauvee();
    const relue = lue(aller);
    const fautes = [
      (s: Lue) => { s.data.ruinesAnnoncees[ICI] = false; },
      (s: Lue) => { s.data.blocus['lieu-inconnu'] = true; },
      (s: Lue) => { s.data.jungle[ICI] = 0; },
      (s: Lue) => { s.data.interlude.perHero.colon.evenement.roll = 101; },
      (s: Lue) => { s.data.interlude.perHero.colon.evenement.tableId = 'table-inconnue'; },
    ].map((faute) => {
      const save = sauvee();
      faute(save);
      return lue(save);
    });
    expect([aller.data.ruinesAnnoncees, aller.data.blocus, aller.data.jungle, aller.data.interlude.perHero.colon.evenement, typeof relue])
      .toEqual([{ [ICI]: true }, { [ICI]: true }, { [ICI]: 3 }, { tableId: DE_LA_TABLE, roll: 60 }, 'object']);
    expect(fautes).toEqual(Array(5).fill('sceneInvalide'));
  });
});

describe('la ferme qui compte pour deux (Lustria 87 l.127)', () => {
  const doubler = auGroupe({ op: 'ravitaillementEnPlus', sortes: [sorte(FERME)] });
  const ravitaillement = (banc: Banc) => ravitaillementDuLieu(colonie(banc), conditionCtxDe(banc.getState()).monde!);

  it('la première ferme bâtie apporte 2, une seconde rangée double la suivante, puis rien ; la halle de plus se bâtit', () => {
    const fermes = etablissements(FERME, 2);
    const banc = monter({ services: [...fermes, ...etablissements(HALLE, 2)] });
    const avant = [ravitaillement(banc), refusDeBatir(banc.getState(), sorte(HALLE)) === null];
    jouer(banc, doubler);
    const apres = [ravitaillement(banc), refusDeBatir(banc.getState(), sorte(HALLE)) === null];
    jouer(banc, doubler);
    const journal = banc.getState().journal.length;
    jouer(banc, doubler);
    expect([avant, apres, colonie(banc).services!.map((sv) => sv.ravitaillementEnPlus), banc.getState().journal.length - journal])
      .toEqual([[0, false], [1, true], [1, 1, undefined, undefined], 0]);
  });

  it('le validateur refuse le ravitaillement en plus d’une sorte dont le niveau n’en apporte pas', () => {
    const [ferme, halle] = [...etablissements(FERME, 1), ...etablissements(HALLE, 1)];
    const lu = (sv: PlaceService) => parserSousCatalogue(placeServiceSchema, { ...sv, ravitaillementEnPlus: 1 }, DES_IDS).success;
    expect([lu(ferme), lu(halle)]).toEqual([true, false]);
  });
});

describe('le Capitole que tient la compagnie du groupe (Lustria 86 l.13, l.98, l.100 ; Lustria 87 l.139)', () => {
  const batir = (banc: Banc) => jouer(banc, { kind: 'effet', effet: { type: 'batir', sorte: { id: sorte(CAPITOLE) } } } as Flow);
  const sousLeCapitole = (banc: Banc) => evalCondition(SOUS_LE_CAPITOLE as never, conditionCtxDe(banc.getState()), catalogueDu(banc.getState()));
  const tenirPar = (banc: Banc, tenant: object) => banc.setState((s) => ({
    tenants: { ...s.tenants, [cleDuNoeud({ lieu: ICI, etablissement: colonie(banc).services![0].id })]: tenant as never },
  }));
  const tribut: Flow = { kind: 'si', condition: SOUS_LE_CAPITOLE as never, alors: { kind: 'effet', effet: { type: 'ops', on: 'groupe', ops: [{ op: 'money', montant: { brass: 1200 } }] } } } as Flow;
  const bourses = (banc: Banc) => banc.getState().party.map((h) => toBrass(bourseOf(h)));
  /** La compagnie du groupe rangée sous la faction du groupe. */
  const sousLaFactionDuGroupe = (banc: Banc) => banc.setState((s) => ({
    compagnies: s.compagnies.map((c) => (c.id === s.compagnieDuGroupe ? { ...c, faction: DU_GROUPE as never } : c)),
  }));

  it('bâtir pose le tenant « compagnie du groupe » ; tenu par une faction, le Capitole n’est plus celui du groupe', () => {
    const banc = monter();
    const avant = sousLeCapitole(banc);
    batir(banc);
    const tenu = sousLeCapitole(banc);
    tenirPar(banc, { faction: { id: PIRATES } });
    expect([avant, tenu, sousLeCapitole(banc)]).toEqual([false, true, false]);
  });

  it('tenu par une faction alliée de celle du groupe, le Capitole compte ; par une faction neutre, non', () => {
    const comptes = [ALLIES, PIRATES].map((faction) => {
      const banc = monter();
      batir(banc);
      sousLaFactionDuGroupe(banc);
      tenirPar(banc, { faction: { id: faction } });
      return sousLeCapitole(banc);
    });
    expect(comptes).toEqual([true, false]);
  });

  it('le tribut : 5 couronnes d’or à chaque héros du groupe sous le Capitole ; rien sans Capitole ni sous une faction neutre', () => {
    const gains = [(b: Banc) => batir(b), () => undefined, (b: Banc) => { batir(b); tenirPar(b, { faction: { id: PIRATES } }); }].map((poser) => {
      const banc = monter({ party: ['a', 'b'].map((id) => combattantDeTest({ id, label: id, camp: 'groupe' })) });
      poser(banc);
      const avant = bourses(banc);
      jouer(banc, tribut);
      return bourses(banc).map((b, i) => b - avant[i]);
    });
    expect(gains).toEqual([[1200, 1200], [0, 0], [0, 0]]);
  });

  it('un héros par interlude inverse son jet sur la table qui le déclare, sous le Capitole du groupe ; le jet gardé est l’inversé', () => {
    const party = ['a', 'b'].map((id) => combattantDeTest({ id, label: id, camp: 'groupe' }));
    const banc = monter({ party });
    batir(banc);
    const offerts = draineEtapes(ouvrir(banc).getState, 50, poser(52), (e) => (e.kind === 'inversionDEvenement' ? 'inverser' : undefined))
      .filter((e) => e.kind === 'inversionDEvenement').map((e) => e.actorId);
    const itl = banc.getState().interlude!;
    expect([offerts, itl.inversion, itl.perHero.a.evenement, itl.perHero.b.evenement])
      .toEqual([['a'], 'a', { tableId: DE_LA_TABLE, roll: 25 }, { tableId: DE_LA_TABLE, roll: 52 }]);
  });

  it('sans Capitole, hors de la colonie qui le tient, ou sans sa Réputation, nul choix d’inverser', () => {
    const sansCapitole = monter();
    const ailleurs = monter({ ou: AILLEURS });
    batir(ailleurs);
    const sansReputation = monter();
    batir(sansReputation);
    sansReputation.setState({ jungle: { [ICI]: 1 } });
    const kinds = [sansCapitole, ailleurs, sansReputation].map((banc) => draineCascade(ouvrir(banc).getState, 50, poser(52)));
    expect([sousLeCapitole(sansReputation), ...kinds.map((k) => k.includes('inversionDEvenement'))]).toEqual([false, false, false, false]);
  });

  it('le séjour sous le Capitole lève la rétrogradation de chaque participant ; sans Réputation, elle reste (Lustria 86 l.100)', () => {
    const retrogrades = [false, true].map((sansReputation) => {
      const banc = monter({ party: [combattantDeTest({ id: 'colon', label: 'Colon', camp: 'groupe', career: lignesDeTest().autre, careerLevel: 3 })] });
      batir(banc);
      if (sansReputation) banc.setState({ jungle: { [ICI]: 1 } });
      draineCascade(ouvrir(banc).getState, 50, poser());
      return devisDeCloture({ ...banc.getState(), interlude: banc.getState().interlude! }).retrogradations.map((r) => r.heroId);
    });
    expect(retrogrades).toEqual([[], ['colon']]);
  });

  it('le séjour s’évalue à l’ouverture : le Capitole détruit pendant l’interlude a déjà donné son inversion (Lustria 87 l.15)', () => {
    const banc = monter();
    batir(banc);
    ouvrir(banc);
    jouer(banc, auGroupe({ op: 'detruireDesStructures', n: 1, sortes: [sorte(CAPITOLE)] }));
    expect([restantes(banc), inversionOfferte(banc.getState(), 'colon', DE_LA_TABLE, 52)]).toEqual([[], 25]);
  });
});

describe('les Faveurs situées et la dette rappelée (Lustria 87 l.31, l.83)', () => {
  const LUSTRIE_R = regionDeTest('lustrie');
  const COTE = regionDeTest('cote');
  const EMPIRE = regionDeTest('empire');
  const regions = { regions: [{ id: LUSTRIE_R, label: 'Lustrie' }, { id: COTE, label: 'Côte', parent: { id: LUSTRIE_R } }, { id: EMPIRE, label: 'Empire' }], de: { [ICI]: COTE, [AILLEURS]: EMPIRE } };
  const DUES = ['majeure', 'importante'] as const;
  const rappel: Flow = {
    kind: 'si', condition: { kind: 'faveurDue', niveaux: [...DUES], continent: true },
    alors: { kind: 'effet', effet: { type: 'ops', on: 'heros', ops: [{ op: 'activitesDIntermede', delta: -1 }, { op: 'faveurAcquittee', niveaux: [...DUES], continent: true }] } },
  } as Flow;
  /** Le banc en interlude ouvert à la colonie, le colon devant chaque Faveur de `dues` (niveau et lieu où il se tenait). */
  const enDette = (contractees: readonly (readonly [FavorLevel, typeof ICI | undefined])[]) => {
    const banc = monter({ regions });
    for (const [level, ou] of contractees) {
      banc.setState((s) => (ou ? avecLaPosition(s, { lieu: ou }) : avecLaPosition(s, null)));
      banc.getState().accorderLaFaveur('colon', level, 'Créancier', 'Fixture', 'due');
    }
    banc.setState((s) => avecLaPosition(s, { lieu: ICI }));
    draineCascade(ouvrir(banc).getState, 50, poser());
    return banc;
  };
  /** Le rappel de la rangée : sur le continent, sinon une dette d'ailleurs rappelée à 10 % (`parChance`). */
  const rappelOuAilleurs: Flow = {
    ...rappel,
    sinon: { kind: 'si', condition: { kind: 'faveurDue', niveaux: [...DUES] }, alors: { kind: 'effet', effet: { type: 'ops', on: 'heros', ops: [
      { op: 'parChance', chance: 10, ops: [{ op: 'activitesDIntermede', delta: -1 }, { op: 'faveurAcquittee', niveaux: [...DUES] }] },
    ] } } },
  } as Flow;
  const dues = (banc: Banc) => banc.getState().favors.map((f) => [f.niveau, f.lieu]);
  /** Les Activités que le colon n'a plus à faire, de celles de l'interlude ouvert par `enDette`. */
  const activitesOtees = (banc: Banc) => banc.getState().interlude!.semaines - banc.getState().interlude!.perHero.colon.left;

  it('une Faveur se contracte au lieu où se tient le groupe ; nulle part, sans lieu', () => {
    const banc = enDette([['majeure', ICI], ['mineure', undefined]]);
    expect(dues(banc)).toEqual([['majeure', ICI], ['mineure', undefined]]);
  });

  it('sur le continent du lieu, la plus haute dette rappelée est acquittée et le héros perd une Activité ; la dette d’ailleurs reste', () => {
    const banc = enDette([['majeure', ICI], ['importante', AILLEURS], ['importante', ICI]]);
    jouer(banc, rappel);
    expect([dues(banc), activitesOtees(banc)]).toEqual([[['majeure', ICI], ['importante', AILLEURS]], 1]);
  });

  it('une Faveur sans lieu, d’ailleurs ou Mineure n’est pas rappelée', () => {
    const bancs = [[['importante', undefined]], [['majeure', AILLEURS]], [['mineure', ICI]]].map((contractees) => {
      const banc = enDette(contractees as never);
      jouer(banc, rappel);
      return activitesOtees(banc);
    });
    expect(bancs).toEqual([0, 0, 0]);
  });

  it('sans dette sur le continent, la dette d’ailleurs est rappelée sur un d100 de 10 ou moins, gardée au-delà', () => {
    const issues = [10, 11].map((de) => {
      const banc = enDette([['majeure', AILLEURS]]);
      jouer(banc, rappelOuAilleurs);
      const des = draineEtapes(banc.getState, 20, poser(1, de)).flatMap((e) => (e.de ? [e.de.spec.sides] : []));
      return [des, dues(banc), activitesOtees(banc)];
    });
    expect(issues).toEqual([[[100], [], 1], [[100], [['majeure', AILLEURS]], 0]]);
  });

  it('la dette du continent est rappelée sans dé ; celle d’ailleurs reste', () => {
    const banc = enDette([['majeure', AILLEURS], ['majeure', ICI]]);
    jouer(banc, rappelOuAilleurs);
    const des = draineEtapes(banc.getState, 20, poser(1, 1)).flatMap((e) => (e.de ? [e.de.spec.sides] : []));
    expect([des, dues(banc), activitesOtees(banc)]).toEqual([[], [['majeure', AILLEURS]], 1]);
  });

  it('le mécène dont la Faveur est acquittée reste (Lustria 86 l.38)', () => {
    const banc = enDette([['importante', ICI]]);
    banc.setState({ mecenes: { [ICI]: { faveur: banc.getState().favors[0].id } } });
    jouer(banc, rappel);
    expect([banc.getState().favors, Object.keys(banc.getState().mecenes)]).toEqual([[], [ICI]]);
  });

  describe('l’extorsion (Lustria 87 l.31)', () => {
    const due = (niveau: FavorLevel) => ({ kind: 'effet', effet: { type: 'ops', on: 'heros', ops: [{ op: 'faveurAcquise', niveau, sens: 'due' }] } });
    const extorsion: Flow = { kind: 'choix', invite: 'Payer ?', options: [{ id: 'oui', label: 'Oui', price: { montant: { brass: 4800 }, payeur: 'groupe' } }, { id: 'non', label: 'Non', flow: { kind: 'choix', invite: 'Un notable ?', options: [{ id: 'oui', label: 'Oui', flow: { kind: 'choix', invite: 'La moitié ?', options: [{ id: 'oui', label: 'Oui', price: { montant: { brass: 2400 }, payeur: 'groupe' }, flow: due('majeure') }, { id: 'non', label: 'Non', flow: due('importante') }] } }, { id: 'non', label: 'Non', flow: auGroupe({ op: 'detruireDesStructures', n: 1, sortes: [sorte(FERME)] }) }] } }] } as Flow;
    /** L'extorsion jouée à la colonie d'une ferme, le colon riche de 20 couronnes d'or, ses réponses `reponses` dans
     *  l'ordre : ce qu'il a payé, les Faveurs qu'il doit et à qui, les structures restantes. */
    const extorquer = (...reponses: ('oui' | 'non')[]) => {
      const banc = monter({ services: etablissements(FERME, 1) });
      draineCascade(ouvrir(banc).getState, 50, poser());
      verserEnBourse(banc.getState, banc.setState, 'colon', fromBrass(4800));
      jouer(banc, extorsion);
      draineCascade(banc.getState, 20, undefined, () => reponses.shift());
      return [4800 - toBrass(bourseOf(banc.getState().party[0])), banc.getState().favors.map((f) => [f.niveau, f.sens, f.owedTo, f.lieu]), colonie(banc).services?.length ?? 0];
    };

    it('payer, un notable qui couvre la moitié ou le tout, ou refuser et perdre une structure', () => {
      expect([extorquer('oui'), extorquer('non', 'oui', 'oui'), extorquer('non', 'oui', 'non'), extorquer('non', 'non')]).toEqual([
        [4800, [], 1],
        [2400, [['majeure', 'due', `Notable de ${ICI}`, ICI]], 1],
        [0, [['importante', 'due', `Notable de ${ICI}`, ICI]], 1],
        [0, [], 0],
      ]);
    });
  });

  it('la porte de sauvegarde garde le lieu d’une Faveur et l’inversion de l’interlude ; refuse un lieu absent ou un inverseur hors de l’intermède', () => {
    const banc = enDette([['majeure', ICI]]);
    banc.setState((s) => ({ interlude: { ...s.interlude!, inversion: 'colon' } }));
    type Lue = { data: { favors: { lieu?: string }[]; interlude: { inversion?: string } } };
    const sauvee = () => JSON.parse(sauverLeBanc(banc)) as Lue;
    const lue = (save: Lue) => lireSave(JSON.stringify(save), null, catalogueDu(banc.getState()));
    const aller = sauvee();
    const fautes = [
      (s: Lue) => { s.data.favors[0].lieu = 'lieu-inconnu'; },
      (s: Lue) => { s.data.interlude.inversion = 'inconnu'; },
    ].map((faute) => {
      const save = sauvee();
      faute(save);
      return lue(save);
    });
    expect([aller.data.favors[0].lieu, aller.data.interlude.inversion, typeof lue(aller), fautes]).toEqual([ICI, 'colon', 'object', ['sceneInvalide', 'sceneInvalide']]);
  });
});

describe('une période entre deux aventures tient trois semaines du tour de campagne (LDB 22 l.5 ; LDB 23 l.5 ; MyEdO/game#7026)', () => {
  /** Le banc d'une colonie, au tour de campagne quand `auTour`. */
  const debut = (auTour: boolean, o: Parameters<typeof monter>[0] = {}): Banc => {
    const banc = monter(o);
    creditBourse(banc.getState, banc.setState, 'colon', fromBrass(48_000), SOURCE_DE_TEST);
    if (auTour) banc.setState((s) => ({ tourDeCampagne: premierTour(s.gameTime, 1) }));
    return banc;
  };
  /** Une semaine d'interlude au lieu du groupe, l'Événement posé sur `jet` : ses étapes, et ce qu'elle garde des Revenus au héros. */
  const semaine = (banc: Banc, jet = 1) => {
    const kinds = etapes(ouvrir(banc)).map((e) => e.kind);
    draineCascade(banc.getState, 50, poser(jet));
    if (banc.getState().interlude!.phase === 'achats') banc.getState().fenetreValider('interlude');
    const itl = banc.getState().interlude!;
    const lue = { tire: kinds.includes('evenementDInterlude'), roll: itl.perHero.colon.evenement?.roll, revenus: (itl.modificateurs ?? []).filter((m) => m.op === 'revenusDIntermede').length };
    banc.getState().fenetreValider('interlude');
    draineCascade(banc.getState, 50, poser());
    return lue;
  };

  it('au tour, l’Événement se tire la première des trois semaines et y vaut jusqu’à la dernière ; hors tour, chaque interlude tire le sien', () => {
    const suite = (auTour: boolean) => { const banc = debut(auTour); return [60, 1, 1, 1].map((jet) => semaine(banc, jet)); };
    expect(suite(true)).toEqual([
      { tire: true, roll: 60, revenus: 1 }, { tire: false, roll: 60, revenus: 1 }, { tire: false, roll: 60, revenus: 1 },
      { tire: true, roll: 1, revenus: 0 },
    ]);
    expect(suite(false).map((x) => x.tire)).toEqual([true, true, true, true]);
  });

  it('partir et revenir n’ouvre pas une période plus tôt ; trois semaines passées au loin l’ouvrent au retour', () => {
    const banc = debut(true);
    const auRetour = (semaines: number) => {
      banc.setState((s) => ({ gameTime: s.gameTime + semaines * minutesParSemaine(s.catalogue) }));
      return semaine(banc).tire;
    };
    expect([semaine(banc).tire, auRetour(1), auRetour(3)]).toEqual([true, false, true]);
  });

  it('un héros arrivé en cours de période tire le sien', () => {
    const banc = debut(true);
    semaine(banc);
    banc.setState((s) => ({ party: [...s.party, combattantDeTest({ id: 'renfort', label: 'Renfort', camp: 'groupe' })] }));
    expect(etapes(ouvrir(banc)).flatMap((e) => (e.kind === 'evenementDInterlude' ? [e.actorId] : []))).toEqual(['renfort']);
  });

  it('la ruine annoncée ne tombe qu’à la période suivante (Lustria 87 l.15)', () => {
    const banc = debut(true, { services: etablissements(FERME, 1) });
    semaine(banc);
    jouer(banc, auGroupe({ op: 'peserSurLeLieu', etatDuLieu: 'ruinesAnnoncees' }));
    expect([1, 2, 3].map(() => { semaine(banc); return restantes(banc).length; })).toEqual([1, 1, 0]);
  });

  it.each(['mort', 'à la réserve'] as const)('le héros qui a inversé son jet, %s ensuite, laisse une partie qui se relit', (sort) => {
    const party = ['colon', 'second'].map((id) => combattantDeTest({ id, label: id, camp: 'groupe' }));
    const banc = debut(true, { party });
    jouer(banc, { kind: 'effet', effet: { type: 'batir', sorte: { id: sorte(CAPITOLE) } } } as Flow);
    ouvrir(banc);
    draineEtapes(banc.getState, 80, poser(60), (e) => (e.kind !== 'inversionDEvenement' ? undefined : e.actorId === 'second' ? 'inverser' : 'garder'));
    if (banc.getState().interlude!.phase === 'achats') banc.getState().fenetreValider('interlude');
    const lue = () => typeof lireSave(sauverLeBanc(banc), null, catalogueDu(banc.getState()));
    banc.getState().fenetreValider('interlude');
    draineCascade(banc.getState, 80, poser());
    if (sort === 'mort') banc.setState((s) => ({ party: s.party.map((h) => (h.id === 'second' ? { ...h, dead: true } : h)) }));
    else banc.getState().mettreEnReserve('second' as never);
    const pendant = [1, 2].map(() => { ouvrir(banc); const l = lue(); banc.setState({ interlude: null, pendingCascade: null }); return l; });
    semaine(banc);
    expect([banc.getState().entreDeuxAventures!.inversion, pendant, lue()]).toEqual(['second', ['object', 'object'], 'object']);
  });

  it('un héros absent une semaine garde l’Événement qu’il a tiré dans la période', () => {
    const party = ['colon', 'second'].map((id) => combattantDeTest({ id, label: id, camp: 'groupe' }));
    const banc = debut(true, { party });
    semaine(banc, 60);
    banc.getState().mettreEnReserve('second' as never);
    semaine(banc);
    banc.getState().engagerLeHeros('second' as never);
    ouvrir(banc);
    expect([banc.getState().interlude!.perHero.second?.evenement?.roll, etapes(banc).filter((e) => e.kind === 'evenementDInterlude')]).toEqual([60, []]);
  });

  it('un séjour vaut une fois par période pour la prochaine aventure (Lustria 86 l.90)', () => {
    const banc = debut(true, { services: etablissements(SALLE, 1) });
    const effets = () => { semaine(banc); return banc.getState().party[0].activeEffects?.length; };
    expect([1, 2, 3, 4].map(effets)).toEqual([1, 1, 1, 1]);
  });

  it('un lieu rasé, dans sa scène déserte, n’est plus une colonie : ni Événement de colonie, ni commerce, ni page (Lustria 87 l.15)', () => {
    const banc = debut(true, { services: etablissements(FERME, 1) });
    const scenesSelonSesHabitants = { peuple: { id: 'le-hameau' }, desert: { id: 'la-friche' } };
    banc.setState((s) => ({ worldMap: { ...s.worldMap!, places: s.worldMap!.places.map((p) => (p.id === ICI ? { ...p, scene: { id: 'le-hameau' }, scenesSelonSesHabitants } : p)) } }));
    const etat = () => [evalCondition({ kind: 'croissance', croissance: { id: idDeFixtureSousCatalogue('croissance', CROISSANCE, undefined, DES_IDS) } }, conditionCtxDe(banc.getState())), commerceDuLieu(colonie(banc), conditionCtxDe(banc.getState())), domainesEnVue(banc.getState()).find((d) => d.id === ICI)?.colonie !== undefined];
    const avant = etat();
    banc.setState({ ruinesAnnoncees: { [ICI]: true } });
    semaine(banc);
    expect([avant, etat(), colonie(banc).scene]).toEqual([[true, true, true], [false, false, false], { id: 'la-friche' }]);
  });

  it('la sauvegarde garde la période ; une période ouverte dans l’avenir est refusée', () => {
    const banc = debut(true);
    semaine(banc, 60);
    type Lue = { data: { entreDeuxAventures: { ouverte: number; perHero: Record<string, { evenement?: { roll: number } }> } } };
    const save = JSON.parse(sauverLeBanc(banc)) as Lue;
    const lue = () => lireSave(JSON.stringify(save), null, catalogueDu(banc.getState()));
    const saine = typeof lue();
    expect([save.data.entreDeuxAventures.perHero.colon.evenement?.roll, saine]).toEqual([60, 'object']);
    save.data.entreDeuxAventures.ouverte = banc.getState().gameTime + 1;
    expect(lue()).toBe('sceneInvalide');
  });
});
