/**
 * LA COLONIE (MyEdO/game#5480, lot B1) : le fret d'un lieu (`EtatDeJeu.fretDesLieux`), que l'op `apporterDuFret` remplit
 * au lieu où se tient le groupe et qu'un prix en fret (`Prix.objets`, ligne `{ fret, enc }`) y prend, tout ou rien ; le
 * ravitaillement d'un lieu, somme des apports de ses établissements bâtis, et la Condition `ravitaillement` ; les
 * prérequis d'une structure consommatrice et d'un Capitole ; une Activité de déforestation à double quart et à équipe,
 * dont l'échec Impressionnant expose à la maladie d'une règle optionnelle ; une Activité de construction, dont la
 * composition offre chaque structure avec son refus, paie son coût en Bois, consomme l'Activité et bâtit la structure au
 * niveau 1 au lieu du groupe (lot B2). Lustria 86 l.30, l.40, l.94, l.98 ; Lustria 88 l.15-19, l.39-41
 *
 * Marchandise, sortes, croissance, règle, maladie et Activité DÉCLARÉES par la suite.
 */
import { describe, expect, it } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { etablissementDeTest, lieuDeTest } from '../engine/lieuDeTest.testkit';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { avecLaPosition } from './compagnies';
import { conditionCtxDe, payerLePrix, prixHorsChoix, refusDuPrix } from './bourseFlow';
import { fretDuLieu } from './fretDesLieux';
import { runFlow } from './combatEffects';
import { avanceEtapeCascade } from './cascade.testkit';
import { confirmerLeTestDuFlow } from './interlude.testkit';
import { idDeFixtureSousCatalogue } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { reglageDuChoixDeFenetre } from './choixDeFenetre';
import { pratiquer, tirerSansEffet } from './interlude.testkit';
import { evalCondition, type Condition } from '../engine/flowCore';
import { ravitaillementDuLieu } from '../engine/croissances';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { catalogueDu } from '../engine/catalogueDu';
import { lireSave } from './persistance/save';
import { sauverLeBanc } from './persistance/save.testkit';
import { t } from '../i18n';
import type { Flow } from '../data/schemas/defs-scenes/effets';
import type { PrixSansTirage } from '../data/schemas/grammaire/mecanique';
import type { MapPlace, PlaceService } from './worldMap';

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
const RAVITAILLE = { kind: 'ravitaillement', min: 1 } as const;
const niveau = (enc: number, ravitaillement?: number, prerequis?: object) => ({
  cout: { montant: { brass: 0 }, objets: [{ fret: { id: BOIS }, enc }], payeur: 'groupe' },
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
  ],
  'croissances.json': [{
    id: CROISSANCE, type: 'croissances', label: 'Colonie de fixture', source,
    paliers: [{ id: REPUTATION, richesse: 2, prerequis: { kind: 'etablissements', sortes: [CONSOMMATRICE], min: 3 }, source }],
  }],
  'reglesOptionnelles.json': [{
    type: 'reglesOptionnelles', id: REGLE, label: 'Maladie de fixture', ref: 'Lustria 88 l.17', maison: 'fixture', group: 'Activités',
    kind: 'mode', default: 'off', options: ['off', MALADIE],
  }],
  'maladies.json': [{
    id: MALADIE, type: 'maladies', label: 'Fièvre de fixture', desc: 'Fixture.', contractDifficulty: 'accessible',
    incubation: { dice: { n: 1, sides: 10 }, unit: 'hours' }, duration: 'jusquAuTraitement', symptoms: [], source,
  }],
  'activities.json': [{
    type: 'activities', id: CONSTRUCTION, label: 'Chantier de fixture', contexts: ['interlude'], source, temps: { activites: 1 },
    flow: { kind: 'effet', effet: { type: 'batir', sortes: [FERME, CONSOMMATRICE, SIEGE, REMISE] } },
  }],
} as never; // ids de fixture hors de l'index des ids (`catalogueAvec`)
const DES_IDS = catalogueAvec(LIVRE);
const BOIS_DE_FIXTURE = idDeFixtureSousCatalogue('cargo', BOIS, undefined, DES_IDS);
const sorte = (id: string) => idDeFixtureSousCatalogue('serviceDeLieu', id, undefined, DES_IDS);
const fret = (enc: number): Flow => ({ kind: 'effet', effet: { type: 'ops', on: 'heros', ops: [{ op: 'apporterDuFret', cargo: { id: BOIS_DE_FIXTURE }, enc }] } });
const ABATTAGE: Flow = {
  kind: 'sequence', etapes: [
    fret(10),
    { kind: 'choix', invite: 'Double quart', oui: { kind: 'test', test: { skill: { id: 'resistance' }, difficulty: 'accessible' }, reussite: fret(10), echec: { kind: 'sequence', etapes: [
      { kind: 'effet', effet: { type: 'ops', on: 'heros', ops: [{ op: 'condition', id: { id: 'extenue' } }] } },
      { kind: 'si', condition: { kind: 'all', of: [{ kind: 'slThreshold', op: '<=', value: -4 }, { kind: 'regle', regle: { id: idDeFixtureSousCatalogue('regleOptionnelle', REGLE, undefined, DES_IDS) }, valeur: MALADIE }] },
        alors: { kind: 'effet', effet: { type: 'ops', on: 'heros', ops: [{ op: 'exposeDisease', disease: { id: idDeFixtureSousCatalogue('maladie', MALADIE, undefined, DES_IDS) } }] } } },
    ] } } },
    { kind: 'choix', invite: 'Équipe', oui: { kind: 'test', test: { skill: { id: 'commandement' }, difficulty: 'accessible' }, reussite: fret(20), echec: fret(10) } },
  ],
};

/** Le catalogue de la suite, la règle de maladie posée à `regle`. */
const catalogue = (regle: string = 'off'): Catalogue => {
  const { composition } = catalogueDuProcessus();
  return catalogueAvec(LIVRE, { ...composition, regles: { ...composition.regles, [REGLE]: regle } });
};

const ICI = lieuDeTest('comptoir');
const AILLEURS = lieuDeTest('large');
let rang = 0;
/** `n` établissements de la sorte `id` au niveau `niveau` (1 : bâtis). */
const etablissements = (id: string, n: number, niveau = 1): PlaceService[] =>
  Array.from({ length: n }, () => ({ id: etablissementDeTest(`${id}-${rang++}`), kind: { id: sorte(id) }, niveau }));
const lieu = (id: typeof ICI, services: PlaceService[] = []): MapPlace =>
  ({ id, label: id, pos: { x: 0, y: 0 }, scene: { id }, taille: 1, richesse: 1, croissance: { id: idDeFixtureSousCatalogue('croissance', CROISSANCE, undefined, DES_IDS) }, services });

/** Le banc sous la règle de maladie `regle`, un héros, le comptoir fait de `services`, le groupe posé à `ou`, `bois` points
 *  de Bois de fixture au fret du comptoir. */
function monter({ services = [], ou = ICI as typeof ICI | null, bois = 0, regle = 'off' }: { services?: PlaceService[]; ou?: typeof ICI | null; bois?: number; regle?: string } = {}): Banc {
  const h = combattantDeTest({ id: 'colon', label: 'Colon', kind: 'heros' });
  const banc = ouvrirLeBanc({ catalogue: catalogue(regle), graine: 3, desFixes: true, etat: { party: [h] } });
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
const jouer = (banc: Banc, flow: Flow) => runFlow(banc.getState, banc.setState, flow, 'Fixture', undefined, { heroId: 'colon' });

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

  it('un prix en fret se refuse sur un Encombrement insuffisant sans rien prendre ; couvert, il se prend tout entier', () => {
    const prix: PrixSansTirage = { montant: { brass: 0 }, objets: [{ fret: { id: BOIS_DE_FIXTURE }, enc: 60 }, { fret: { id: BOIS_DE_FIXTURE }, enc: 20 }], payeur: 'groupe' };
    const court = monter({ bois: 70 });
    const refus = t('eff.fretRefuse', { cargo: 'Bois de fixture', n: 80, stock: 70 });
    expect(refusDuPrix(court.getState(), prixHorsChoix(court.getState(), prix))).toBe(refus);
    expect(payerLePrix(court.getState, court.setState, prixHorsChoix(court.getState(), prix))).toBe(refus);
    expect(boisIci(court)).toBe(70);
    const assez = monter({ bois: 100 });
    expect(payerLePrix(assez.getState, assez.setState, prixHorsChoix(assez.getState(), prix))).toBeNull();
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
    const somme = (services: PlaceService[]) => ravitaillementDuLieu({ services }, cat);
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
  /** Le banc après l'abattage : double quart et équipe répondus, leurs Tests tombés à `quart` et `equipe` (DR). */
  function abattre(choix: { quart?: number; equipe?: number }, regle = 'off'): Banc {
    const banc = monter({ regle });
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

  it('double quart réussi : +10 ; échoué : rien de plus et l’État Exténué', () => {
    const reussi = abattre({ quart: 1 });
    const echoue = abattre({ quart: -1 });
    expect([boisIci(reussi), extenue(reussi), boisIci(echoue), extenue(echoue)]).toEqual([20, false, 10, true]);
  });

  it('équipe de bûcherons : +20 sur une réussite, +10 sur un échec', () => {
    expect([boisIci(abattre({ equipe: 1 })), boisIci(abattre({ equipe: -1 }))]).toEqual([30, 20]);
  });

  it('la Contraction de la maladie de la règle ne se teste que règle active et à −4 DR ou pire', () => {
    expect([
      expose(abattre({ quart: -4 })),
      expose(abattre({ quart: -3 }, MALADIE)),
      expose(abattre({ quart: -4 }, MALADIE)),
    ]).toEqual([false, false, true]);
  });
});

describe('une Activité de construction (Lustria 88 l.39-41)', () => {
  const HEROS = 'colon';
  /** Le banc d'un interlude ouvert au comptoir fait de `services`, `bois` points de Bois au fret, la construction composée. */
  function chantier(services: PlaceService[], bois: number): Banc {
    const banc = monter({ services, bois });
    banc.setState({ screen: 'interlude' });
    banc.actions.ouvrirLInterlude(1);
    tirerSansEffet(banc.getState);
    banc.actions.fenetreChoisir('interlude', 'activite', CONSTRUCTION, HEROS);
    return banc;
  }
  /** Chaque structure que l'axe `batiment` offre, avec son refus. */
  const offertes = (banc: Banc) => (reglageDuChoixDeFenetre(banc.getState(), 'interlude', 'batiment', HEROS).valeurs ?? [])
    .map((v) => [v.valeur, v.refus]);
  const restantes = (banc: Banc) => banc.getState().interlude!.perHero[HEROS].left;
  /** Les établissements du comptoir : leur sorte et leur niveau. */
  const batis = (banc: Banc) => (banc.getState().worldMap!.places.find((p) => p.id === ICI)!.services ?? []).map((sv) => [sv.kind.id, sv.niveau]);
  const prerequis = (label: string) => t('eff.batir.prerequis', { sorte: label });

  it('offre une valeur par structure, chacune avec son refus : Bois insuffisant, prérequis faux, sorte sans niveau', () => {
    expect(offertes(chantier(etablissements(FERME, 1), 120))).toEqual([
      [FERME, null],
      [CONSOMMATRICE, t('eff.fretRefuse', { cargo: 'Bois de fixture', n: 150, stock: 120 })],
      [SIEGE, prerequis('Siège de fixture')],
      [REMISE, t('eff.batir.sansNiveau', { sorte: 'Remise de fixture' })],
    ]);
  });

  it('refuse une consommatrice à ravitaillement 0, un Capitole sans réputation établie ou déjà bâti (Lustria 86 l.30, l.98)', () => {
    const refusDe = (banc: Banc, id: string) => offertes(banc).find(([v]) => v === id)?.[1];
    const ravitaille = () => etablissements(FERME, 6);
    expect([
      refusDe(chantier([], 1000), CONSOMMATRICE),
      refusDe(chantier([...ravitaille(), ...etablissements(CONSOMMATRICE, 2)], 1000), SIEGE),
      refusDe(chantier([...ravitaille(), ...etablissements(CONSOMMATRICE, 3)], 1000), SIEGE),
      refusDe(chantier([...ravitaille(), ...etablissements(CONSOMMATRICE, 3), ...etablissements(SIEGE, 1)], 1000), SIEGE),
    ]).toEqual([prerequis('Halle de fixture'), prerequis('Siège de fixture'), null, prerequis('Siège de fixture')]);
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
