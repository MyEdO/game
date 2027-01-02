/**
 * LA COLONIE (MyEdO/game#5480, lot B1) : le fret d'un lieu (`EtatDeJeu.fretDesLieux`), que l'op `apporterDuFret` remplit
 * au lieu où se tient le groupe et qu'un prix en fret (`Prix.objets`, ligne `{ fret, enc }`) y prend, tout ou rien ; le
 * ravitaillement d'un lieu, somme des apports de ses établissements bâtis, et la Condition `ravitaillement` ; les
 * prérequis d'une structure consommatrice et d'un Capitole ; une Activité de déforestation à double quart et à équipe,
 * dont l'échec Impressionnant expose à la maladie d'une règle optionnelle ; une Activité de construction, dont la
 * composition offre chaque structure avec son refus, paie son coût en Bois, consomme l'Activité et bâtit la structure au
 * niveau 1 au lieu du groupe (lot B2) ; la vacance des structures que le ravitaillement ne soutient plus, le commerce
 * extérieur qu'ouvre un port en fonction, les imports et exports du port de colonie, et le mécène (lot C-a) ; le
 * Marchandage de ces imports et exports (lot C-b).
 * Lustria 86 l.30, l.36-40, l.74, l.94, l.98 ; Lustria 88 l.15-19, l.39-41 ; LDB 23 l.207
 *
 * Marchandise, sortes, croissance, règle, maladie, Activités et coque DÉCLARÉES par la suite.
 */
import { describe, expect, it } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { etablissementDeTest, lieuDeTest } from '../engine/lieuDeTest.testkit';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { avecLaPosition } from './compagnies';
import { conditionCtxDe, payerLePrix, prixHorsChoix, refusDuPrix } from './bourseFlow';
import { fretDuLieu } from './etatsDesLieux';
import { refusDOpDuMonde } from './opsDuMonde';
import { runFlow } from './effets/effets';
import { avanceEtapeCascade } from './cascade.testkit';
import { attendreLEvenementDePort, tirerLEvenementDePort } from './evenementDePort.testkit';
import { clore, confirmerLeTestDuFlow } from './interlude.testkit';
import { idDeFixtureSousCatalogue } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { parserSousCatalogue } from '../data/schemas/catalogue/references';
import { COUTS_DE_L_INTERLUDE, reglageDuChoixDeFenetre } from './choixDeFenetre';
import { nomDeLaCargaison } from '../engine/cargo';
import { pratiquer, tirerSansEffet } from './interlude.testkit';
import { evalCondition } from '../engine/conditionsDuFlux';
import { type Condition } from '../engine/flowCore';
import { ravitaillementDuLieu, structuresVacantes } from '../engine/croissances';
import { refusDeLOffreDuService, servicesDuLieu } from './lieuFlow';
import { conclureLaPrise } from './interactionsDExploration';
import { offreDEtablissementSchema } from '../data/schemas/grammaire/offre';
import { lesDesA } from './battleRng.testkit';
import { jetsEnVue } from './jetsEnVue';
import { etapeCourante, marchander, poserLeDeDuMarchandeur, prixEnVue, trancher, validerLeLotDeDes } from './cargaison.testkit';
import { echoppesDInterlude } from './interlude/evenement';
import { entreeDeRefus } from '../engine/journal';
import { type RaisonDuRefus } from '../engine/raisonsDuRefus';
import { refusPersonneNePeutTenter } from '../engine/skills';
import { MARCHANDAGE } from '../engine/bargain';
import { resetCadence, setCadence } from '../engine/cadence';
import { willAutoResolve } from './combatAuto';
import { refusDuRepos } from './ouvertureDuRepos';
import { refusDuMarche } from './landMarketFlow';
import { autrePortAuHasard, currentPort, refusDuPort } from './portFlow';
import { openPortAt } from './voyageEnMer/journee';
import { quaiDuGroupe } from './worldMap';
import { auxDes, deMin } from '../engine/dice.testkit';
import { withBourseMoney, bourseOf } from '../engine/bourse';
import { toBrass } from '../engine/money';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { catalogueDu } from '../engine/catalogueDu';
import { lireSave } from './persistance/save';
import { sauverLeBanc } from './persistance/save.testkit';
import { t } from '../i18n';
import type { Flow } from '../data/schemas/defs-scenes/effets';
import type { PrixSansTirage } from '../data/schemas/grammaire/mecanique/valeursDOp';
import type { MapPlace, PlaceService } from './worldMap';
import { fixtureText } from '../i18n/fixtureText';
import { dataLabel } from '../data/schemas/dataLabel';
import { refusDeBatir } from './developpement';
import { moralDeTest } from '../engine/moralDeTest.testkit';

const source = { book: 'lustria', page: 212 };
const BOIS = 'bois-de-fixture';
const FERME = 'ferme-de-fixture';
const CONSOMMATRICE = 'halle-de-fixture';
const SIEGE = 'siege-de-fixture';
const REMISE = 'remise-de-fixture';
const CROISSANCE = 'colonie-de-fixture';
const REPUTATION = 'reputation-de-fixture';
const REGLE = 'maladie-de-fixture';
const MALADIE = 'fievre-de-fixture';
const CONSTRUCTION = 'chantier-de-fixture';
const PORT = 'port-de-fixture';
const AUBERGE = 'auberge-de-fixture';
const MECENAT = 'mecenat-de-fixture';
const COQUE = 'coque-de-fixture';
const RAVITAILLE = { kind: 'ravitaillement', min: 1 } as const;
const A_L_INTERLUDE = { kind: 'interlude' } as const;
const A_FLOT = { kind: 'contenanceAFlot', min: 10 } as const;
const REFUS_DU_COMMERCE = 'Fixture : commerce refusé.';
const COMMERCE_REFUSE = { motif: 'accesReserve', texte: REFUS_DU_COMMERCE };
const MECENE = { kind: 'mecene' } as const;
/** La Faveur importante due au mécène du lieu, qu'elle lui donne (Lustria 86 l.38). */
const COURTISER = { op: 'faveurAcquise', niveau: 'importante', sens: 'due', mecene: true } as const;
const auGroupe = (...ops: object[]) => ({ kind: 'effet', effet: { type: 'ops', on: 'groupe', ops } });
const DIX_CO = { montant: { brass: 2400 }, payeur: 'groupe' };
const DIX_SOUS = { op: 'money', montant: { brass: 120 }, groupe: true };
const OFFRES_DU_PORT = [
  { id: 'importer-du-bois', label: 'Importer', negoce: 'achat', flow: auGroupe({ op: 'apporterDuFret', cargo: { id: BOIS }, enc: 10 }), price: DIX_CO, when: A_L_INTERLUDE, refus: { texte: REFUS_DU_COMMERCE } },
  { id: 'importer-du-ravitaillement', label: 'Importer', negoce: 'achat', flow: auGroupe({ op: 'echangerDuRavitaillement', n: 1 }), price: DIX_CO, when: A_L_INTERLUDE, refus: { texte: REFUS_DU_COMMERCE } },
  {
    id: 'exporter-du-bois', label: 'Exporter', negoce: 'vente', flow: auGroupe(DIX_SOUS), price: { montant: { brass: 0 }, objets: [{ cargo: { id: BOIS }, enc: 10 }], payeur: 'groupe' },
    when: { kind: 'all', of: [A_L_INTERLUDE, A_FLOT] }, refus: { texte: REFUS_DU_COMMERCE },
  },
  {
    id: 'exporter-du-ravitaillement', label: 'Exporter', negoce: 'vente', flow: auGroupe({ op: 'echangerDuRavitaillement', n: -1 }, DIX_SOUS),
    when: { kind: 'all', of: [A_L_INTERLUDE, A_FLOT, RAVITAILLE] }, refus: { texte: REFUS_DU_COMMERCE },
  },
];
const niveau = (enc: number, ravitaillement?: number, prerequis?: object) => ({
  price: { montant: { brass: 0 }, objets: [{ cargo: { id: BOIS }, enc }], payeur: 'groupe' },
  ...(prerequis ? { prerequis } : {}), ...(ravitaillement === undefined ? {} : { apporte: { ravitaillement } }), source,
});
const LIVRE = {
  'cargoes.json': [{ id: BOIS, type: 'cargoes', label: 'Bois de fixture', voie: 'mer', price: { printemps: 1, ete: 1, automne: 1, hiver: 1 }, source }],
  'lieux-services.json': [
    { id: FERME, type: 'lieux-services', label: 'Ferme de fixture', niveaux: [niveau(100, 1)] },
    { id: CONSOMMATRICE, type: 'lieux-services', label: 'Halle de fixture', niveaux: [niveau(150, -1, RAVITAILLE)] },
    { id: SIEGE, type: 'lieux-services', label: 'Siège de fixture', niveaux: [niveau(200, -1, { kind: 'all', of: [
      RAVITAILLE, { kind: 'croissance', croissance: { id: CROISSANCE }, palier: REPUTATION }, { kind: 'not', of: { kind: 'etablissements', sortes: [SIEGE], min: 1 } },
    ] })] },
    { id: REMISE, type: 'lieux-services', label: 'Remise de fixture' },
    { id: PORT, type: 'lieux-services', label: 'Port de fixture', niveaux: [niveau(150, -1, RAVITAILLE)], offres: OFFRES_DU_PORT },
    { id: AUBERGE, type: 'lieux-services', label: 'Auberge de fixture', hebergement: true, niveaux: [niveau(150, -1, RAVITAILLE)] },
  ],
  'vehicles.json': [{ id: COQUE, type: 'vehicles', label: 'Coque de fixture', manoeuvre: 0, ship: { crew: 4, longueurM: 20, capacity: 30, traits: [] }, voies: [{ voie: { id: 'maritime' } }], propulsions: [{ propulsion: { id: 'avirons' }, m: 3, crew: 4 }], source }],
  'croissances.json': [{
    id: CROISSANCE, type: 'croissances', label: 'Colonie de fixture', source,
    commerce: { kind: 'etablissements', sortes: [PORT], min: 1, enFonction: true },
    paliers: [{ id: REPUTATION, richesse: 2, prerequis: { kind: 'any', of: [
      { kind: 'etablissements', sortes: [CONSOMMATRICE], min: 3 },
      { kind: 'all', of: [MECENE, { kind: 'etablissements', sortes: [CONSOMMATRICE], min: 2 }] },
    ] }, source }],
  }],
  'reglesOptionnelles.json': [{
    type: 'reglesOptionnelles', id: REGLE, label: 'Maladie de fixture', citation: 'Lustria 88 l.17', maison: 'fixture', group: 'Activités',
    kind: 'flag', default: false,
  }],
  'maladies.json': [{
    id: MALADIE, type: 'maladies', label: 'Fièvre de fixture', desc: 'Fixture.', contractDifficulty: 'accessible',
    incubation: { dice: { n: 1, sides: 10 }, unite: 'hours' }, duration: 'jusquAuTraitement', symptoms: [], source,
  }],
  'activities.json': [{
    type: 'activities', id: CONSTRUCTION, label: 'Chantier de fixture', contexts: ['interlude'], source, temps: { activites: 1 },
    flow: { kind: 'effet', effet: { type: 'batir', sortes: [FERME, CONSOMMATRICE, SIEGE, REMISE] } },
  }, {
    type: 'activities', id: MECENAT, label: 'Mécénat de fixture', contexts: ['interlude'], source, temps: { activites: 1 },
    flow: { kind: 'effet', effet: { type: 'ops', on: 'heros', ops: [COURTISER] } },
    when: { kind: 'all', of: [{ kind: 'croissance', croissance: { id: CROISSANCE } }, { kind: 'not', of: MECENE }] }, refus: { texte: 'Fixture : pas de mécène à courtiser.' },
  }],
} as never; // ids de fixture hors de l'index des ids (`catalogueAvec`)
const DES_IDS = catalogueAvec(LIVRE);
const BOIS_DE_FIXTURE = idDeFixtureSousCatalogue('cargo', BOIS, undefined, DES_IDS);
const sorte = (id: string) => idDeFixtureSousCatalogue('serviceDeLieu', id, undefined, DES_IDS);
const fret = (enc: number): Flow => ({ kind: 'effet', effet: { type: 'ops', on: 'heros', ops: [{ op: 'apporterDuFret', cargo: { id: BOIS_DE_FIXTURE }, enc }] } });
const ABATTAGE: Flow = {
  kind: 'sequence', etapes: [
    fret(10),
    { kind: 'choix', invite: 'Double quart', options: [{ id: 'oui', label: 'Oui', flow: { kind: 'test', test: { skill: { id: 'resistance' }, difficulty: 'accessible' }, reussite: fret(10), echec: { kind: 'sequence', etapes: [
      { kind: 'effet', effet: { type: 'ops', on: 'heros', ops: [{ op: 'condition', id: { id: 'extenue' }, pourLaProchaineAventure: 'pendant' }] } },
      { kind: 'si', condition: { kind: 'all', of: [{ kind: 'slThreshold', op: '<=', value: -4 }, { kind: 'regle', rule: { id: idDeFixtureSousCatalogue('regleOptionnelle', REGLE, undefined, DES_IDS) }, value: true }] },
        alors: { kind: 'effet', effet: { type: 'ops', on: 'heros', ops: [{ op: 'exposeDisease', disease: { id: idDeFixtureSousCatalogue('maladie', MALADIE, undefined, DES_IDS) } }] } } },
    ] } } }, { id: 'non', label: 'Non' }] },
    { kind: 'choix', invite: 'Équipe', options: [{ id: 'oui', label: 'Oui', flow: { kind: 'test', test: { skill: { id: 'commandement' }, difficulty: 'accessible' }, reussite: fret(20), echec: fret(10) } }, { id: 'non', label: 'Non' }] },
  ],
};

/** L'ordre de vacance (`ordre-de-vacance`, Lustria 86 l.30). */
type Ordre = 'derniere-batie' | 'premiere-batie';

/** Le catalogue de la suite, la règle de maladie posée à `regle`, l'ordre de vacance à `ordre`. */
const catalogue = (regle = false, ordre: Ordre = 'derniere-batie'): Catalogue => {
  const { composition } = catalogueDuProcessus();
  return catalogueAvec(LIVRE, { ...composition, regles: { ...composition.regles, [REGLE]: regle, 'ordre-de-vacance': ordre } });
};

const ICI = lieuDeTest('comptoir');
const AILLEURS = lieuDeTest('large');
let rang = 0;
/** `n` établissements de la sorte `id` au niveau `niveau` (1 : bâtis). */
const etablissements = (id: string, n: number, niveau = 1): PlaceService[] =>
  Array.from({ length: n }, () => ({ id: etablissementDeTest(`${id}-${rang++}`), kind: { id: sorte(id) }, niveau }));
const lieu = (id: typeof ICI, services: PlaceService[] = []): MapPlace => ({
  id, label: id, pos: { x: 0, y: 0 }, scene: { id }, port: { taille: 1, richesse: 1, production: [] }, market: { produits: [] },
  croissance: { id: idDeFixtureSousCatalogue('croissance', CROISSANCE, undefined, DES_IDS) }, services,
});

/** Le banc sous la règle de maladie `regle` et l'ordre de vacance `ordre`, un héros à 20 CO, le comptoir fait de `services`,
 *  le groupe posé à `ou`, `bois` points de Bois de fixture au fret du comptoir. */
function monter({ services = [], ou = ICI as typeof ICI | null, bois = 0, regle = false, ordre = 'derniere-batie' as Ordre }: { services?: PlaceService[]; ou?: typeof ICI | null; bois?: number; regle?: boolean; ordre?: Ordre } = {}): Banc {
  const cat = catalogue(regle, ordre);
  const h = withBourseMoney(combattantDeTest({ id: 'colon', label: 'Colon', camp: 'groupe' }), { gold: 20, silver: 0, brass: 0 }, idsDeTest, cat);
  const banc = ouvrirLeBanc({ catalogue: cat, graine: 3, desFixes: true, etat: { party: [h] } });
  banc.setState((s) => ({
    worldMap: { id: 'w', label: 'W', routes: [], places: [lieu(ICI, services), lieu(AILLEURS)] },
    fretDesLieux: bois ? { [ICI]: [{ uid: 'lot-de-fixture', cargoId: BOIS, enc: bois, basePriceGold: 0 }] } : {},
    ...(ou ? avecLaPosition(s, { lieu: ou }) : {}),
  }));
  return banc;
}
const boisIci = (banc: Banc) => fretDuLieu(banc.getState(), ICI, BOIS);
const vraie = (banc: Banc, c: Condition) => evalCondition(c, conditionCtxDe(banc.getState()), banc.getState().catalogue);
const prerequisDe = (banc: Banc, id: string) => entreeDe('lieuxServices', id, catalogueDu(banc.getState()))!.niveaux![0].prerequis!;
const jouer = (banc: Banc, flow: Flow) => runFlow(banc.getState, banc.setState, flow, 'Fixture', { heroId: 'colon' });

/** Valide l'étape courante, puis joue ce qu'elle a remis à la suite. */
function valider(banc: Banc): void {
  banc.getState().jetValider('cascade');
  banc.reprendreLesEnAttente();
}

describe('le fret d’un lieu (Lustria 86 l.40)', () => {
  it('l’op apporte son Encombrement au fret du lieu où se tient le groupe ; sans position, elle ne pose rien', () => {
    const banc = monter();
    jouer(banc, fret(10));
    jouer(banc, fret(5));
    expect([boisIci(banc), fretDuLieu(banc.getState(), AILLEURS, BOIS)]).toEqual([15, 0]);
    const ailleurs = monter({ ou: null });
    jouer(ailleurs, fret(10));
    expect(ailleurs.getState().fretDesLieux).toEqual({});
  });

  it('au lieu que l’op nomme, le fret y va sans que le groupe s’y tienne ; un lieu absent de la carte la refuse', () => {
    const banc = monter({ ou: null });
    const vers = (lieu: string) => ({ op: 'apporterDuFret', cargo: { id: BOIS }, enc: 10, lieu: { id: lieu } }) as never;
    jouer(banc, { kind: 'effet', effet: { type: 'ops', on: 'groupe', ops: [vers(AILLEURS)] } });
    expect([boisIci(banc), fretDuLieu(banc.getState(), AILLEURS, BOIS)]).toEqual([0, 10]);
    expect([AILLEURS, 'nulle-part'].map((lieu) => refusDOpDuMonde(banc.getState(), vers(lieu)) === null)).toEqual([true, false]);
  });

  it('sous un porteur d’une autre compagnie, le fret s’apporte, se paie et s’échange au lieu de la sienne (MyEdO/game#7111)', () => {
    const banc = monter({ bois: 100 });
    banc.setState((s) => ({ compagnies: [...s.compagnies, {
      ...s.compagnies[0], id: 'escouade', position: { lieu: AILLEURS }, reserve: [{ heros: combattantDeTest({ id: 'parti', label: 'Parti', camp: 'groupe' }), lieu: null }],
    }] }));
    const jouerAuLoin = (flow: Flow) => runFlow(banc.getState, banc.setState, flow, 'Fixture', { heroId: 'parti' });
    const boisAilleurs = () => fretDuLieu(banc.getState(), AILLEURS, BOIS);
    jouerAuLoin(fret(10));
    expect([boisIci(banc), boisAilleurs()]).toEqual([100, 10]);

    const prix = { ...prixHorsChoix(banc.getState(), { montant: { brass: 0 }, objets: [{ cargo: { id: BOIS_DE_FIXTURE }, enc: 20 }], payeur: 'groupe' }), cotisation: { compagnie: 'escouade' } };
    expect(refusDuPrix(banc.getState(), prix)).toEqual({ motif: 'fretInsuffisant', cargo: { id: BOIS_DE_FIXTURE }, n: 20, stock: 10 });
    jouerAuLoin(fret(15));
    expect(payerLePrix(banc.getState, banc.setState, prix, { libelle: fixtureText('essai') })).toBeNull();
    expect([boisIci(banc), boisAilleurs()]).toEqual([100, 5]);

    jouerAuLoin({ kind: 'effet', effet: { type: 'ops', on: 'heros', ops: [{ op: 'echangerDuRavitaillement', n: 1 }, { op: 'peserSurLeLieu', etatDuLieu: 'blocus' }] } });
    expect([banc.getState().ravitaillementEchange, Object.keys(banc.getState().blocus)]).toEqual([{ [AILLEURS]: 1 }, [AILLEURS]]);
  });

  it('un prix en fret se refuse sur un Encombrement insuffisant sans rien prendre ; couvert, il se prend tout entier', () => {
    const prix: PrixSansTirage = { montant: { brass: 0 }, objets: [{ cargo: { id: BOIS_DE_FIXTURE }, enc: 60 }, { cargo: { id: BOIS_DE_FIXTURE }, enc: 20 }], payeur: 'groupe' };
    const court = monter({ bois: 70 });
    const refus = { motif: 'fretInsuffisant', cargo: { id: BOIS_DE_FIXTURE }, n: 80, stock: 70 };
    expect(refusDuPrix(court.getState(), prixHorsChoix(court.getState(), prix))).toEqual(refus);
    expect(payerLePrix(court.getState, court.setState, prixHorsChoix(court.getState(), prix), { libelle: fixtureText('essai') })).toEqual(refus);
    expect(boisIci(court)).toBe(70);
    const assez = monter({ bois: 100 });
    expect(payerLePrix(assez.getState, assez.setState, prixHorsChoix(assez.getState(), prix), { libelle: fixtureText('essai') })).toBeNull();
    expect(boisIci(assez)).toBe(20);
  });

  it('se sauve ; la porte de sauvegarde refuse le fret d’un lieu absent de la carte ou d’une marchandise inconnue', () => {
    const banc = monter({ bois: 30 });
    const save = JSON.parse(sauverLeBanc(banc)) as { data: { fretDesLieux: Record<string, { cargoId: string }[]> } };
    const lue = () => lireSave(JSON.stringify(save), null, catalogueDu(banc.getState()));
    expect(save.data.fretDesLieux[ICI]).toEqual([{ uid: 'lot-de-fixture', cargoId: BOIS, enc: 30, basePriceGold: 0 }]);
    expect(typeof lue()).toBe('object');
    save.data.fretDesLieux[ICI][0].cargoId = 'marchandise-inconnue';
    expect(lue()).toBe('sceneInvalide');
    save.data.fretDesLieux = { 'lieu-inconnu': [] };
    expect(lue()).toBe('sceneInvalide');
  });
});

describe('le ravitaillement d’un lieu (Lustria 86 l.30)', () => {
  it('une ferme bâtie apporte +1, une consommatrice bâtie −1 ; une consommatrice au niveau 0 ne compte pas', () => {
    const cat = catalogue();
    const somme = (services: PlaceService[]) => ravitaillementDuLieu({ id: ICI, services }, { cat, ravitaillementApporte: {}, colonie: () => [{ id: ICI, services }] });
    expect([
      somme(etablissements(FERME, 2)),
      somme([...etablissements(FERME, 2), ...etablissements(CONSOMMATRICE, 1)]),
      somme([...etablissements(FERME, 2), ...etablissements(CONSOMMATRICE, 1, 0)]),
    ]).toEqual([2, 1, 2]);
  });

  it('le prérequis d’une consommatrice se refuse à ravitaillement 0 et s’ouvre à 1', () => {
    const egal = monter({ services: [...etablissements(FERME, 1), ...etablissements(CONSOMMATRICE, 1)] });
    const reste = monter({ services: [...etablissements(FERME, 2), ...etablissements(CONSOMMATRICE, 1)] });
    expect([vraie(egal, prerequisDe(egal, CONSOMMATRICE)), vraie(reste, prerequisDe(reste, CONSOMMATRICE))]).toEqual([false, true]);
  });
});

describe('le prérequis d’un Capitole (Lustria 86 l.94, l.98)', () => {
  const ravitaille = () => etablissements(FERME, 5);
  it('refusé sans réputation établie, ouvert avec elle, refusé s’il en existe déjà un', () => {
    const sans = monter({ services: [...ravitaille(), ...etablissements(CONSOMMATRICE, 2)] });
    const avec = monter({ services: [...ravitaille(), ...etablissements(CONSOMMATRICE, 3)] });
    const deja = monter({ services: [...ravitaille(), ...etablissements(FERME, 1), ...etablissements(CONSOMMATRICE, 3), ...etablissements(SIEGE, 1)] });
    expect([sans, avec, deja].map((b) => vraie(b, prerequisDe(b, SIEGE)))).toEqual([false, true, false]);
  });
});

describe('une Activité de déforestation (Lustria 88 l.15-19)', () => {
  const repondre = (banc: Banc, cle: 'oui' | 'non') => avanceEtapeCascade(banc.getState, undefined, () => cle);
  /** Le banc après l'abattage : double quart et équipe répondus, leurs Tests tombés à `quart` et `equipe` (DR), joué
   *  pendant un interlude ouvert sous `interlude`. */
  function abattre(choix: { quart?: number; equipe?: number }, regle = false, interlude = false): Banc {
    const banc = monter({ regle });
    if (interlude) auxActivites(banc);
    jouer(banc, ABATTAGE);
    repondre(banc, choix.quart === undefined ? 'non' : 'oui');
    if (choix.quart !== undefined) confirmerLeTestDuFlow(banc, choix.quart >= 0, choix.quart);
    repondre(banc, choix.equipe === undefined ? 'non' : 'oui');
    if (choix.equipe !== undefined) confirmerLeTestDuFlow(banc, choix.equipe >= 0, choix.equipe);
    return banc;
  }
  const extenue = (banc: Banc) => banc.getState().party[0].conditions.some((c) => c.id === 'extenue');
  /** La Contraction de la maladie de la règle a-t-elle été testée (l'étape de contagion de la cascade) ? */
  const expose = (banc: Banc) => (banc.getState().pendingCascade?.participants ?? []).some((e) => e.meta?.disease === MALADIE);

  it('sans double quart ni équipe : 10 Bois', () => {
    expect(boisIci(abattre({}))).toBe(10);
  });

  it('double quart réussi : +10 ; échoué : rien de plus et l’État Exténué à la prochaine aventure', () => {
    const reussi = abattre({ quart: 1 }, false, true);
    const echoue = abattre({ quart: -1 }, false, true);
    const pendant = [boisIci(reussi), extenue(reussi), boisIci(echoue), extenue(echoue)];
    clore(reussi);
    clore(echoue);
    expect([...pendant, extenue(reussi), extenue(echoue)]).toEqual([20, false, 10, false, false, true]);
  });

  it('équipe de bûcherons : +20 sur une réussite, +10 sur un échec', () => {
    expect([boisIci(abattre({ equipe: 1 })), boisIci(abattre({ equipe: -1 }))]).toEqual([30, 20]);
  });

  it('la Contraction de la maladie de la règle ne se teste que règle active et à −4 DR ou pire', () => {
    expect([
      expose(abattre({ quart: -4 })),
      expose(abattre({ quart: -3 }, true)),
      expose(abattre({ quart: -4 }, true)),
    ]).toEqual([false, false, true]);
  });
});

describe('une Activité de construction (Lustria 88 l.39-41)', () => {
  const HEROS = 'colon';
  /** Le banc d'un interlude ouvert au comptoir fait de `services`, `bois` points de Bois au fret, la construction composée. */
  function chantier(services: PlaceService[], bois: number): Banc {
    const banc = auxActivites(monter({ services, bois }));
    banc.actions.fenetreChoisir('interlude', 'activite', CONSTRUCTION, HEROS);
    return banc;
  }
  /** Chaque structure que l'axe `batiment` offre, avec son refus. */
  const offertes = (banc: Banc) => (reglageDuChoixDeFenetre(banc.getState(), 'interlude', 'batiment', HEROS).valeurs ?? [])
    .map((v) => [v.valeur, v.refus]);
  const restantes = (banc: Banc) => banc.getState().interlude!.perHero[HEROS].left;
  /** Les établissements du comptoir : leur sorte et leur niveau. */
  const batis = (banc: Banc) => (banc.getState().worldMap!.places.find((p) => p.id === ICI)!.services ?? []).map((sv) => [sv.kind.id, sv.niveau]);
  const prerequis = { motif: 'prerequisNonRempli' };

  it('offre une valeur par structure, chacune avec son refus : Bois insuffisant, prérequis faux, sorte sans niveau', () => {
    expect(offertes(chantier(etablissements(FERME, 1), 120))).toEqual([
      [FERME, null],
      [CONSOMMATRICE, { motif: 'fretInsuffisant', cargo: { id: BOIS_DE_FIXTURE }, n: 150, stock: 120 }],
      [SIEGE, prerequis],
      [REMISE, { motif: 'sansNiveau', sorte: { id: sorte(REMISE) } }],
    ]);
  });

  it('chaque structure dit le Bois qu’elle prend au fret (Lustria 88 l.41)', () => {
    const nom = nomDeLaCargaison(BOIS_DE_FIXTURE, chantier([], 0).getState().catalogue);
    expect([...COUTS_DE_L_INTERLUDE.batiment!(chantier([], 0).getState(), HEROS as never)].filter(([id]) => id === FERME || id === CONSOMMATRICE))
      .toEqual([[FERME, { fret: { nom, enc: 100 } }], [CONSOMMATRICE, { fret: { nom, enc: 150 } }]]);
  });

  it('le refus de bâtir dit sa raison : prérequis faux, sorte sans niveau, groupe hors des lieux', () => {
    const s = chantier(etablissements(FERME, 1), 120).getState();
    expect([refusDeBatir(s, sorte(SIEGE)), refusDeBatir(s, sorte(REMISE)), refusDeBatir(monter({ ou: null }).getState(), sorte(FERME)), refusDeBatir(s, sorte(FERME))])
      .toEqual([{ motif: 'prerequisNonRempli' }, { motif: 'sansNiveau', sorte: { id: sorte(REMISE) } }, { motif: 'horsDesLieux' }, null]);
  });

  it('refuse une consommatrice à ravitaillement 0, un Capitole sans réputation établie ou déjà bâti (Lustria 86 l.30, l.98)', () => {
    const refusDe = (banc: Banc, id: string) => offertes(banc).find(([v]) => v === id)?.[1];
    const ravitaille = () => etablissements(FERME, 6);
    expect([
      refusDe(chantier([], 1000), CONSOMMATRICE),
      refusDe(chantier([...ravitaille(), ...etablissements(CONSOMMATRICE, 2)], 1000), SIEGE),
      refusDe(chantier([...ravitaille(), ...etablissements(CONSOMMATRICE, 3)], 1000), SIEGE),
      refusDe(chantier([...ravitaille(), ...etablissements(CONSOMMATRICE, 3), ...etablissements(SIEGE, 1)], 1000), SIEGE),
    ]).toEqual([prerequis, prerequis, null, prerequis]);
  });

  it('la prise paie le Bois, consomme l’Activité et bâtit la structure au niveau 1 au lieu du groupe', () => {
    const banc = chantier([], 120);
    const avant = restantes(banc);
    pratiquer(banc.getState, HEROS, CONSTRUCTION, { batiment: sorte(FERME) });
    expect([boisIci(banc), restantes(banc), batis(banc)]).toEqual([20, avant - 1, [[FERME, 1]]]);
  });

  it('un refus ne paie ni ne consomme ni ne bâtit', () => {
    const banc = chantier([], 50);
    const avant = restantes(banc);
    pratiquer(banc.getState, HEROS, CONSTRUCTION, { batiment: sorte(FERME) });
    expect([boisIci(banc), restantes(banc), batis(banc)]).toEqual([50, avant, []]);
  });

  it('la structure bâtie compte aussitôt aux établissements et au ravitaillement : le prérequis de la consommatrice s’ouvre', () => {
    const banc = chantier([], 250);
    pratiquer(banc.getState, HEROS, CONSTRUCTION, { batiment: sorte(FERME) });
    expect([
      vraie(banc, { kind: 'etablissements', sortes: [sorte(FERME)], min: 1 }),
      vraie(banc, RAVITAILLE),
      vraie(banc, prerequisDe(banc, CONSOMMATRICE)),
    ]).toEqual([true, true, true]);
  });
});

/** Le comptoir sur le banc. */
const comptoir = (banc: Banc) => banc.getState().worldMap!.places.find((p) => p.id === ICI)!;
/** Les établissements vacants du comptoir, par id (`structuresVacantes`). */
const vacantsIci = (banc: Banc) => [...structuresVacantes(comptoir(banc), conditionCtxDe(banc.getState()).monde!)];
const ravitaillementIci = (banc: Banc) => ravitaillementDuLieu(comptoir(banc), conditionCtxDe(banc.getState()).monde!);
const bourseDuColon = (banc: Banc) => toBrass(bourseOf(banc.getState().party[0]));
/** Le banc, son interlude ouvert. */
function aLInterlude(banc: Banc): Banc {
  banc.setState({ screen: 'interlude' });
  banc.actions.ouvrirLInterlude(1);
  tirerSansEffet(banc.getState);
  return banc;
}
/** L'interlude ouvert, ses achats clos : la phase des Activités. */
function auxActivites(banc: Banc): Banc {
  aLInterlude(banc).getState().fenetreValider('interlude');
  return banc;
}
/** Le port de fixture du comptoir, résolu (`servicesDuLieu`). */
const portIci = (banc: Banc) => servicesDuLieu(banc.getState()).find((svc) => svc.kind === sorte(PORT))!;
/** Prend l'offre `offreId` du port du comptoir, sans Marchandage : son refus (`refusDeLOffreDuService`), sinon la prise
 *  (`conclureLaPrise`). */
function prendre(banc: Banc, offreId: string): RaisonDuRefus | null {
  const svc = portIci(banc);
  const refus = refusDeLOffreDuService(banc.getState(), svc.id, offreId);
  if (refus) return refus;
  const offre = svc.offres.find((o) => o.id === offreId)!;
  conclureLaPrise(banc.getState, banc.setState, { offre, flow: offre.flow, nom: svc.label, libelle: offreId, clotures: [] }, 0);
  return null;
}
const vacant = (label: string) => ({ motif: 'etablissementVacant', qui: dataLabel(label) }) as const;

describe('la vacance des structures que le ravitaillement ne soutient plus (Lustria 86 l.30)', () => {
  const ferme = etablissements(FERME, 1);
  const [halle, port] = [etablissements(CONSOMMATRICE, 1), etablissements(PORT, 1)];
  const services = [...ferme, ...halle, ...port];

  it('une consommatrice de trop est vacante : la dernière bâtie, ou la première sous l’autre ordre ; le ravitaillement revient à 0', () => {
    const derniere = monter({ services });
    const premiere = monter({ services, ordre: 'premiere-batie' });
    expect([vacantsIci(derniere), vacantsIci(premiere), ravitaillementIci(derniere), ravitaillementIci(premiere)])
      .toEqual([[port[0].id], [halle[0].id], 0, 0]);
  });

  it('le ravitaillement rétabli rend la structure à sa fonction', () => {
    const banc = monter({ services });
    jouer(banc, { kind: 'effet', effet: { type: 'ops', on: 'heros', ops: [{ op: 'echangerDuRavitaillement', n: 1 }] } });
    expect([vacantsIci(banc), ravitaillementIci(banc)]).toEqual([[], 0]);
  });

  it('un vacant n’offre rien ni ne loge, mais compte aux établissements ; `enFonction` l’écarte', () => {
    const auberge = etablissements(AUBERGE, 1);
    const banc = monter({ services: [...ferme, ...etablissements(PORT, 1), ...auberge] });
    const lePort = monter({ services: [...ferme, ...etablissements(PORT, 1), ...etablissements(AUBERGE, 1)], ordre: 'premiere-batie' });
    const sortes = [sorte(AUBERGE)];
    expect([
      refusDuRepos(banc.getState(), auberge[0].id),
      refusDeLOffreDuService(lePort.getState(), portIci(lePort).id, 'importer-du-bois'),
      vraie(banc, { kind: 'etablissements', sortes, min: 1 }),
      vraie(banc, { kind: 'etablissements', sortes, min: 1, enFonction: true }),
    ]).toEqual([vacant('Auberge de fixture'), vacant('Port de fixture'), true, false]);
  });
});

describe('le commerce extérieur, qu’ouvre un port en fonction (Lustria 86 l.74)', () => {
  const ferme = () => etablissements(FERME, 1);
  const commerce = (banc: Banc) => [currentPort(banc.getState) !== null, refusDuMarche(banc.getState())];
  const sansCommerce = { motif: 'sansCommerce', qui: fixtureText(ICI) };

  it('sans port, ou le port vacant, ni port ni halle ; le port en fonction les ouvre ; hors des lieux, aucun marché', () => {
    expect([
      commerce(monter({ services: ferme() })),
      commerce(monter({ services: [...ferme(), ...etablissements(CONSOMMATRICE, 1), ...etablissements(PORT, 1)] })),
      commerce(monter({ services: [...ferme(), ...etablissements(PORT, 1)] })),
      commerce(monter({ ou: null })),
    ]).toEqual([[false, sansCommerce], [false, sansCommerce], [true, null], [false, { motif: 'sansMarche' }]]);
  });
});

describe('le Port vacant n’est pas un Port en mer (Lustria 86 l.30 ; MDG 79 l.48)', () => {
  const vacant = () => monter({ services: [...etablissements(FERME, 1), ...etablissements(CONSOMMATRICE, 1), ...etablissements(PORT, 1)] });
  const enFonction = () => monter({ services: [...etablissements(FERME, 1), ...etablissements(PORT, 1)] });
  const navire = (banc: Banc) => banc.setState({ vessel: { uid: 'navire-1', vehicleId: COQUE, escale: AILLEURS, jauges: moralDeTest(), cargo: [] } });
  const ici = (banc: Banc) => banc.getState().worldMap!.places[0];
  const evenementDePort = (banc: Banc) => banc.getState().journal.some((e) => e.sorte === 'donnee' && e.cible.category === 'effectTableRows');
  const aLArrivee = (banc: Banc) => {
    navire(banc);
    openPortAt(banc.getState, banc.setState, ici(banc));
    const relache = banc.getState().pendingShoreLeave?.to.id ?? null;
    if (relache) banc.getState().fenetreChoisir('relacheATerre', 'accorder', false);
    tirerLEvenementDePort(banc.getState);
    if (banc.getState().scheduledEffects.length) attendreLEvenementDePort(banc.getState);
    return [relache, evenementDePort(banc), banc.getState().vessel?.escale];
  };

  it('à l’arrivée, le Port vacant n’ouvre ni relâche à terre ni événement de port ; le Port en fonction ouvre l’une et tire l’autre', () => {
    expect([aLArrivee(vacant()), aLArrivee(enFonction())]).toEqual([[null, false, ICI], [ICI, true, ICI]]);
  });

  it('le Port vacant n’est ni une cible de Demande ni un quai ; son port se refuse sans lever', () => {
    const dePort = (banc: Banc) => {
      const s = banc.getState();
      return [autrePortAuHasard(s, auxDes(deMin))?.id ?? null, quaiDuGroupe(s, { vehicleId: COQUE }, conditionCtxDe(s), s.catalogue), refusDuPort(s)];
    };
    expect([dePort(vacant()), dePort(enFonction())]).toEqual([[null, {}, { motif: 'sansPort' }], [ICI, { escale: ICI }, { motif: 'sansNavire' }]]);
  });
});

describe('les imports du port de colonie (Lustria 86 l.36-37)', () => {
  const colonie = () => [...etablissements(FERME, 1), ...etablissements(PORT, 1)];

  it('hors interlude, l’import se refuse', () => {
    expect(prendre(monter({ services: colonie() }), 'importer-du-bois')).toEqual(COMMERCE_REFUSE);
  });

  it('à l’interlude, 10 CO importent 10 Bois au fret du lieu, ou le ravitaillement d’une ferme ; le ravitaillement tombe à l’interlude suivant', () => {
    const banc = aLInterlude(monter({ services: colonie() }));
    const avant = bourseDuColon(banc);
    expect([prendre(banc, 'importer-du-bois'), prendre(banc, 'importer-du-ravitaillement')]).toEqual([null, null]);
    expect([boisIci(banc), avant - bourseDuColon(banc), ravitaillementIci(banc)]).toEqual([10, 4800, 1]);
    banc.getState().fenetreValider('interlude');
    banc.getState().fenetreValider('interlude');
    aLInterlude(banc);
    expect([banc.getState().ravitaillementEchange, ravitaillementIci(banc), boisIci(banc)]).toEqual([{}, 0, 10]);
  });
});

describe('les exports du port de colonie (Lustria 86 l.40)', () => {
  /** Le banc d'une colonie de `fermes` fermes et d'un port, `bois` points de Bois au fret, une coque de fixture à quai
   *  chargée de `cale` points (aucune : `null`), à l'interlude ou non. */
  function colonie({ fermes = 1, bois = 0, cale = 0 as number | null, interlude = true } = {}): Banc {
    const banc = monter({ services: [...etablissements(FERME, fermes), ...etablissements(PORT, 1)], bois });
    if (cale !== null) banc.setState({ vessel: { uid: 'navire-1', vehicleId: COQUE, escale: ICI, jauges: moralDeTest(), cargo: cale ? [{ uid: 'cale-de-fixture', cargoId: BOIS, enc: cale, basePriceGold: 0 }] : [] } });
    return interlude ? aLInterlude(banc) : banc;
  }
  const fretRefuse = { motif: 'fretInsuffisant', cargo: { id: BOIS_DE_FIXTURE }, n: 10, stock: 0 };

  it('l’export de Bois se refuse hors interlude, sans coque à quai, sur une coque trop pleine, ou sans Bois au fret', () => {
    expect([
      prendre(colonie({ bois: 30, interlude: false }), 'exporter-du-bois'),
      prendre(colonie({ bois: 30, cale: null }), 'exporter-du-bois'),
      prendre(colonie({ bois: 30, cale: 21 }), 'exporter-du-bois'),
      prendre(colonie({}), 'exporter-du-bois'),
    ]).toEqual([COMMERCE_REFUSE, COMMERCE_REFUSE, COMMERCE_REFUSE, fretRefuse]);
  });

  it('10 Bois au fret partent pour 10 s, la coque à 20 points de cale libres', () => {
    const banc = colonie({ bois: 30, cale: 10 });
    const avant = bourseDuColon(banc);
    expect(prendre(banc, 'exporter-du-bois')).toBeNull();
    expect([boisIci(banc), bourseDuColon(banc) - avant]).toEqual([20, 120]);
  });

  it('l’excédent d’une ferme se vend pour 10 s sans vacance ; sans excédent, la vente se refuse', () => {
    const banc = colonie({ fermes: 2 });
    const avant = bourseDuColon(banc);
    expect([prendre(colonie({ fermes: 1 }), 'exporter-du-ravitaillement'), prendre(banc, 'exporter-du-ravitaillement')]).toEqual([COMMERCE_REFUSE, null]);
    expect([bourseDuColon(banc) - avant, ravitaillementIci(banc), vacantsIci(banc), prendre(banc, 'exporter-du-ravitaillement')]).toEqual([120, 0, [], COMMERCE_REFUSE]);
  });
});

describe('les achats d’interlude d’une colonie (Lustria 86 l.34-40)', () => {
  /** Une colonie d'une ferme et d'un port, 30 points de Bois au fret, une coque de fixture à quai chargée de `cale` points,
   *  son interlude ouvert. */
  function colonie(cale: number): Banc {
    const banc = monter({ services: [...etablissements(FERME, 1), ...etablissements(PORT, 1)], bois: 30 });
    banc.setState({ vessel: { uid: 'navire-1', vehicleId: COQUE, escale: ICI, jauges: moralDeTest(), cargo: [{ uid: 'cale-de-fixture', cargoId: BOIS, enc: cale, basePriceGold: 0 }] } });
    return aLInterlude(banc);
  }

  it('la phase des achats s’ouvre et liste les navires en vente et les quatre offres du port, prises par le verbe `prendreLOffre`', () => {
    const banc = colonie(10);
    const port = portIci(banc).id;
    expect([banc.getState().interlude!.phase, echoppesDInterlude(banc.getState()).map((e) => [e.id, e.geste])]).toEqual(['achats', [
      ['port', { verbe: 'prendreLOffre', args: ['port', 'acheter'] }],
      [`${port}/importer-du-bois`, { verbe: 'prendreLOffre', args: [port, 'importer-du-bois'] }],
      [`${port}/importer-du-ravitaillement`, { verbe: 'prendreLOffre', args: [port, 'importer-du-ravitaillement'] }],
      [`${port}/exporter-du-bois`, { verbe: 'prendreLOffre', args: [port, 'exporter-du-bois'] }],
      [`${port}/exporter-du-ravitaillement`, { verbe: 'prendreLOffre', args: [port, 'exporter-du-ravitaillement'] }],
    ]]);
    lesDesA(1, 100, () => {
      banc.getState().prendreLOffre(port, 'importer-du-bois');
      validerLeLotDeDes(banc.getState, () => valider(banc));
    });
    expect([etapeCourante(banc.getState).kind, banc.getState().interlude!.phase], 'le choix de marchander s’ouvre sur les achats').toEqual(['offre-achat-choix', 'achats']);
    expect(marchander(banc.getState).kind).toBe('offre-achat-marchandage');
    poserLeDeDuMarchandeur(banc.getState, 1);
    banc.getState().jetValider('cascade');
    banc.reprendreLesEnAttente();
    expect([boisIci(banc), banc.getState().pendingCascade, banc.getState().interlude!.phase], 'conclu, l’import pose 10 Bois au fret ; les achats reprennent la main')
      .toEqual([40, null, 'achats']);
  });

  it('aux achats, l’export sur une coque trop pleine se refuse par son propre refus', () => {
    const banc = colonie(21);
    const port = portIci(banc).id;
    banc.getState().prendreLOffre(port, 'exporter-du-bois');
    validerLeLotDeDes(banc.getState, () => valider(banc));
    expect([boisIci(banc), banc.getState().refus?.raison]).toEqual([30, COMMERCE_REFUSE]);
  });
});

describe('le Marchandage des imports et des exports (Lustria 86 l.40 ; LDB 59 l.43 ; MDG 81 l.29)', () => {
  /** Une colonie de `fermes` fermes et d'un port, 30 points de Bois au fret, une coque de fixture vide à quai, son interlude
   *  ouvert ; le colon hors d'action quand `inconscient`. */
  function colonie({ fermes = 1, inconscient = false } = {}): Banc {
    const banc = monter({ services: [...etablissements(FERME, fermes), ...etablissements(PORT, 1)], bois: 30 });
    banc.setState({ vessel: { uid: 'navire-1', vehicleId: COQUE, escale: ICI, jauges: moralDeTest(), cargo: [] } });
    aLInterlude(banc);
    if (inconscient) banc.setState((s) => ({ party: s.party.map((h) => ({ ...h, conditions: [{ id: 'inconscient', value: 1 }] as never })) }));
    return banc;
  }
  /** Le marchand l'emporte (ses dés à 1, le d100 du colon à 100) ou le colon (l'inverse). */
  const GAGNE = { marchand: 100, colon: 1 };
  const PERDU = { marchand: 1, colon: 100 };
  /** Prend l'offre `offreId` du port par le verbe, le d100 du marchand à `marchand` : rend l'étape de choix ouverte. */
  function ouvrir(banc: Banc, offreId: string, marchand: number): ReturnType<typeof etapeCourante> {
    lesDesA(1, marchand, () => {
      banc.getState().prendreLOffre(portIci(banc).id, offreId);
      validerLeLotDeDes(banc.getState, () => valider(banc));
    });
    return etapeCourante(banc.getState);
  }
  /** Ouvre l'offre `offreId`, choisit « Marchander » et jette le Marchandage au d100 `issue.colon` sans le valider. Rend
   *  la variation que l'étape prévoit. */
  function jeter(banc: Banc, offreId: string, issue: typeof GAGNE): number {
    ouvrir(banc, offreId, issue.marchand);
    marchander(banc.getState);
    const devis = jetsEnVue(banc.getState())[0].marchandage;
    expect(devis?.sens).toBe(offreId === 'importer-du-bois' ? 'achat' : 'vente');
    poserLeDeDuMarchandeur(banc.getState, issue.colon);
    const [prevu] = prixEnVue(banc.getState);
    expect(prevu?.detail).toMatchObject({ prix: { de: devis?.estimation } });
    if (typeof prevu?.valeur !== 'number') throw new Error('le Marchandage prévoit sa variation');
    return prevu.valeur;
  }
  it('le marchandeur choisit : l’opposition du marchand est figée dès le choix, qui marchande par défaut, ou prend au prix écrit', () => {
    const achat = ouvrir(colonie(), 'importer-du-bois', 100);
    const vente = ouvrir(colonie(), 'exporter-du-bois', 100);
    expect([achat.kind, achat.defaultChoice, !!achat.meta?.opposed, achat.options?.map((o) => o.key)]).toEqual(['offre-achat-choix', 'marchander', true, ['marchander', 'acheter']]);
    expect([vente.kind, vente.defaultChoice, !!vente.meta?.opposed, vente.options?.map((o) => o.key)]).toEqual(['offre-vente-choix', 'marchander', true, ['conclure', 'marchander', 'renoncer']]);
  });

  /** MUTATION : `ouvrirLEtape` au lieu d'`openSequence` dans `ouvrirLeChoixDeNegoce` (`noyau/negoceDeCargaison.ts`) — rouge. */
  it('en cadence Rapide, le choix de l’import comme de l’export garde sa fenêtre au joueur, et rien ne bouge avant lui (#7103)', () => {
    try {
      const enRapide = (['importer-du-bois', 'exporter-du-bois'] as const).map((offreId) => {
        const banc = colonie();
        setCadence('rapide');
        const avant = bourseDuColon(banc);
        const choix = ouvrir(banc, offreId, 100);
        banc.reprendreLesEnAttente();
        const attente = [choix.kind, etapeCourante(banc.getState).chosen, willAutoResolve(banc.getState()), bourseDuColon(banc) - avant, boisIci(banc)];
        trancher(banc.getState, offreId === 'importer-du-bois' ? 'acheter' : 'conclure');
        return [attente, bourseDuColon(banc) - avant, boisIci(banc)];
      });
      expect(enRapide).toEqual([
        [['offre-achat-choix', undefined, false, 0, 30], -2400, 40],
        [['offre-vente-choix', undefined, false, 0, 30], 120, 20],
      ]);
    } finally { resetCadence(); }
  });

  it('au prix écrit, l’import se paie 10 CO et l’export rapporte 10 s, sans Marchandage', () => {
    const importe = colonie();
    const avantLImport = bourseDuColon(importe);
    ouvrir(importe, 'importer-du-bois', 100);
    const n = importe.getState().journal.length;
    trancher(importe.getState, 'acheter');
    // C11 (#7079) — MUTATION : rétablir une entrée du prix tel quel (`negoceDeCargaison.ts`, `entreesDuPrixTelQuel`).
    expect(importe.getState().journal.slice(n), 'au prix écrit, l’argent, le geste et le fret, rien d’autre').toEqual([
      { sorte: 'fait', fait: { genre: 'argent', cible: 'colon', camp: 'groupe', valeur: -2400 }, nom: 'Colon', source: { libelle: 'Port de fixture' } },
      { sorte: 'geste', acteur: null, geste: { verbe: 'accepterLOffre', offre: 'Importer', lieu: 'Port de fixture' } },
      { sorte: 'donnee', cible: { category: 'cargoes', id: 'bois-de-fixture' }, detail: { nature: 'fretApporte', enc: 10, lieu: 'comptoir' } },
    ]);
    const exporte = colonie();
    const avantLExport = bourseDuColon(exporte);
    ouvrir(exporte, 'exporter-du-bois', 100);
    trancher(exporte.getState, 'conclure');
    expect([avantLImport - bourseDuColon(importe), boisIci(importe), bourseDuColon(exporte) - avantLExport, boisIci(exporte), importe.getState().pendingCascade, exporte.getState().pendingCascade])
      .toEqual([2400, 40, 120, 20, null, null]);
  });

  it('un import marchandé gagné se paie moins, perdu plus, au prix écrit que la variation prévue module', () => {
    const issues = [GAGNE, PERDU].map((issue) => {
      const banc = colonie();
      const avant = bourseDuColon(banc);
      const pct = jeter(banc, 'importer-du-bois', issue);
      valider(banc);
      return [Math.sign(pct), avant - bourseDuColon(banc) - Math.round(2400 * (1 + pct / 100)), boisIci(banc)];
    });
    expect(issues).toEqual([[-1, 0, 40], [1, 0, 40]]);
  });

  it('un export marchandé gagné rapporte plus, perdu moins, que le gain écrit', () => {
    const issues = [GAGNE, PERDU].map((issue) => {
      const banc = colonie();
      const avant = bourseDuColon(banc);
      const pct = jeter(banc, 'exporter-du-bois', issue);
      valider(banc);
      return [Math.sign(pct), bourseDuColon(banc) - avant - Math.round(120 * (1 + pct / 100)), boisIci(banc)];
    });
    expect(issues).toEqual([[1, 0, 20], [-1, 0, 20]]);
  });

  it('« Refuser le marché » après le dé renonce à l’import comme à l’export : ni bourse ni fret ne bougent (MDG 81 l.78)', () => {
    const refuser = (offreId: string) => {
      const banc = colonie();
      const avant = bourseDuColon(banc);
      jeter(banc, offreId, GAGNE);
      banc.getState().jetRegler('cascade', 'issue', 'refuser', etapeCourante(banc.getState).id);
      banc.reprendreLesEnAttente();
      return [bourseDuColon(banc) - avant, boisIci(banc), banc.getState().pendingCascade];
    };
    expect([refuser('importer-du-bois'), refuser('exporter-du-bois')]).toEqual([[0, 30, null], [0, 30, null]]);
  });

  it('un seul Marchandage par établissement et par jour : refusée puis reprise, l’offre garde l’issue du dé, l’autre sens aussi ; le lendemain, on marchande de nouveau (CRB 028 l.182)', () => {
    const banc = colonie();
    const pct = jeter(banc, 'importer-du-bois', PERDU);
    banc.getState().jetRegler('cascade', 'issue', 'refuser', etapeCourante(banc.getState).id);
    banc.reprendreLesEnAttente();
    const offerte = (offreId: string) => { const e = ouvrir(banc, offreId, 1); return [e.kind, e.options?.map((o) => o.key), e.meta?.opposed]; };
    expect(pct).toBeGreaterThan(0);
    const avant = bourseDuColon(banc);
    expect(offerte('importer-du-bois')).toEqual(['offre-achat-choix', ['acheter', 'renoncer'], undefined]);
    trancher(banc.getState, 'acheter');
    expect([avant - bourseDuColon(banc), boisIci(banc)]).toEqual([Math.round(2400 * (1 + pct / 100)), 40]);
    const apres = bourseDuColon(banc);
    expect(offerte('exporter-du-bois')).toEqual(['offre-vente-choix', ['conclure', 'renoncer'], undefined]);
    trancher(banc.getState, 'conclure');
    expect([bourseDuColon(banc) - apres < 120, boisIci(banc)]).toEqual([true, 30]);
    banc.getState().fenetreFermer('butin');
    const { id } = portIci(banc), consigne = banc.getState().marchandagesDesLieux[ICI][id];
    banc.setState({ marchandagesDesLieux: { [ICI]: { [id]: { ...consigne, jour: consigne.jour - 1 } } } });
    expect(offerte('exporter-du-bois')[1]).toEqual(['conclure', 'marchander', 'renoncer']);
  });

  it('« Annuler » avant le dé : l’import ne prend rien, l’export revient à sa conclusion au prix écrit', () => {
    const [importe, exporte] = (['importer-du-bois', 'exporter-du-bois'] as const).map((offreId) => {
      const banc = colonie();
      ouvrir(banc, offreId, 100);
      marchander(banc.getState);
      banc.getState().jetAnnuler('cascade');
      banc.reprendreLesEnAttente();
      return banc;
    });
    expect([importe.getState().pendingCascade, boisIci(importe)]).toEqual([null, 30]);
    const conclusion = etapeCourante(exporte.getState);
    expect([conclusion.kind, conclusion.options?.map((o) => o.key)]).toEqual(['offre-vente-choix', ['conclure', 'renoncer']]);
    const avant = bourseDuColon(exporte);
    trancher(exporte.getState, 'conclure');
    expect([bourseDuColon(exporte) - avant, boisIci(exporte)]).toEqual([120, 20]);
  });

  it('sans marchandeur, l’offre se prend au prix écrit, sans étape', () => {
    const banc = colonie({ inconscient: true });
    const avant = bourseDuColon(banc);
    banc.getState().prendreLOffre(portIci(banc).id, 'importer-du-bois');
    validerLeLotDeDes(banc.getState, () => valider(banc));
    expect([banc.getState().pendingCascade, avant - bourseDuColon(banc), boisIci(banc)]).toEqual([null, 2400, 40]);
    expect(banc.getState().journal, 'personne ne peut marchander : le refus le dit').toContainEqual(entreeDeRefus(refusPersonneNePeutTenter(MARCHANDAGE)));
  });

  it('la prise se rejuge à la conclusion : l’excédent vendu entre le jet et la conclusion, la vente se refuse sans rien prendre', () => {
    const banc = colonie({ fermes: 2 });
    const avant = bourseDuColon(banc);
    jeter(banc, 'exporter-du-ravitaillement', GAGNE);
    banc.setState({ ravitaillementEchange: { [ICI]: -1 } });
    valider(banc);
    expect([bourseDuColon(banc) - avant, banc.getState().ravitaillementEchange, banc.getState().pendingCascade]).toEqual([0, { [ICI]: -1 }, null]);
    expect(banc.getState().refus?.raison).toEqual(COMMERCE_REFUSE);
  });

  it('la bourse vidée entre l’ouverture et la conclusion : rien n’est pris ni reçu, et le refus du prix est écrit', () => {
    const banc = colonie();
    const pct = jeter(banc, 'importer-du-bois', GAGNE);
    banc.setState((s) => ({ party: s.party.map((h) => withBourseMoney(h, { gold: 0, silver: 0, brass: 0 }, idsDeTest, s.catalogue)) }));
    valider(banc);
    const refus = refusDuPrix(banc.getState(), prixHorsChoix(banc.getState(), { montant: { brass: Math.round(2400 * (1 + pct / 100)) }, payeur: 'groupe' }));
    expect([bourseDuColon(banc), boisIci(banc), banc.getState().pendingCascade]).toEqual([0, 30, null]);
    expect(banc.getState().refus?.raison).toEqual(refus);
  });

  it('la prise dont le prix se refuse au paiement s’arrête : ni Flow ni horloge, et le refus est écrit', () => {
    const banc = colonie();
    banc.setState((s) => ({ party: s.party.map((h) => withBourseMoney(h, { gold: 0, silver: 0, brass: 0 }, idsDeTest, s.catalogue)) }));
    const svc = portIci(banc);
    const offre = svc.offres.find((o) => o.id === 'importer-du-bois')!;
    const heure = banc.getState().gameTime;
    conclureLaPrise(banc.getState, banc.setState, { offre, flow: offre.flow, nom: svc.label, libelle: offre.id, clotures: [] }, 0);
    expect([boisIci(banc), banc.getState().gameTime, banc.getState().refus?.raison]).toEqual([30, heure, refusDuPrix(banc.getState(), prixHorsChoix(banc.getState(), offre.price!))]);
  });

  it('le schéma refuse un Marchandage sur un montant non littéral : le prix d’un achat, un `money` d’une vente', () => {
    const offre = (negoce: 'achat' | 'vente', brass: unknown) => parserSousCatalogue(offreDEtablissementSchema, {
      id: 'offre-de-fixture', label: 'Fixture', negoce, flow: auGroupe({ op: 'money', montant: { brass }, groupe: true }), price: { montant: { brass }, payeur: 'groupe' },
    }, catalogueDuProcessus()).success;
    const formule = { sum: [60, 60] };
    expect([offre('achat', 120), offre('achat', formule), offre('vente', 120), offre('vente', formule)]).toEqual([true, false, true, false]);
  });
});

describe('le mécène d’une colonie (Lustria 86 l.38)', () => {
  const reputation: Condition = { kind: 'croissance', croissance: { id: idDeFixtureSousCatalogue('croissance', CROISSANCE, undefined, DES_IDS) }, palier: REPUTATION };
  /** L'interlude ouvert d'une colonie à deux structures de la réputation, son mécène courtisé par le colon. */
  function courtise(): Banc {
    const banc = auxActivites(monter({ services: [...etablissements(FERME, 2), ...etablissements(CONSOMMATRICE, 2)] }));
    pratiquer(banc.getState, 'colon', MECENAT);
    return banc;
  }
  const faveur = (banc: Banc) => banc.getState().favors.find((f) => f.id === banc.getState().mecenes[ICI]?.faveur);

  it('courtisé, il donne la Réputation établie à deux structures, contre une Faveur importante due ; un second se refuse', () => {
    const sans = auxActivites(monter({ services: [...etablissements(FERME, 2), ...etablissements(CONSOMMATRICE, 2)] }));
    const banc = courtise();
    expect([vraie(sans, reputation), vraie(banc, reputation), faveur(banc)?.niveau, faveur(banc)?.sens, faveur(banc)?.heroId])
      .toEqual([false, true, 'importante', 'due', 'colon']);
    const faveurs = banc.getState().favors.length;
    pratiquer(banc.getState, 'colon', MECENAT);
    jouer(banc, { kind: 'effet', effet: { type: 'ops', on: 'heros', ops: [COURTISER] } });
    expect([banc.getState().favors.length, faveur(banc)?.owedTo, refusDOpDuMonde(sans.getState(), COURTISER), refusDOpDuMonde(banc.getState(), COURTISER)])
      .toEqual([faveurs, t('favor.mecene.owedTo', { lieu: ICI }), null, { motif: 'meceneDejaPose', qui: ICI }]);
  });

  it('la Faveur acquittée par une Activité garde le mécène ; rompue, la colonie perd sa Réputation établie', () => {
    const banc = courtise();
    const id = faveur(banc)!.id;
    banc.getState().solderLaFaveur('colon', id);
    expect([vraie(banc, reputation), faveur(banc)?.id]).toEqual([true, id]);
    banc.getState().rompreLaFaveur('colon', id);
    expect([vraie(banc, reputation), banc.getState().mecenes]).toEqual([false, {}]);
  });
});

describe('la sauvegarde de l’échange de ravitaillement et des mécènes (Lustria 86 l.37, l.38)', () => {
  it('l’aller-retour les garde ; la porte refuse un lieu absent, un échange nul ou un mécène sans sa Faveur', () => {
    const banc = aLInterlude(monter({ services: [...etablissements(FERME, 3), ...etablissements(CONSOMMATRICE, 2), ...etablissements(PORT, 1)] }));
    expect(prendre(banc, 'importer-du-ravitaillement')).toBeNull();
    pratiquer(banc.getState, 'colon', MECENAT);
    type Donnees = { ravitaillementEchange: Record<string, number>; mecenes: Record<string, { faveur: string }> };
    const save = JSON.parse(sauverLeBanc(banc)) as { data: Donnees };
    const avec = (data: Partial<Donnees>) => lireSave(JSON.stringify({ ...save, data: { ...save.data, ...data } }), null, catalogueDu(banc.getState()));
    const lue = avec({});
    expect(typeof lue === 'object' && [lue.data.ravitaillementEchange, lue.data.mecenes]).toEqual([{ [ICI]: 1 }, { [ICI]: save.data.mecenes[ICI] }]);
    expect([
      avec({ ravitaillementEchange: { 'lieu-inconnu': 1 } }),
      avec({ ravitaillementEchange: { [ICI]: 0 } }),
      avec({ mecenes: { [ICI]: { faveur: 'faveur-inconnue' } } }),
    ]).toEqual(['sceneInvalide', 'sceneInvalide', 'sceneInvalide']);
  });
});
