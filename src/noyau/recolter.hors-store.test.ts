/**
 * RÉCOLTER (MyEdO/game#5491) : la réussite du Test de Savoir (Herbes) offre les herbes de saison des zones à une journée
 * de marche, une dose de chacune au plus, au coût en DR de leur Disponibilité ; le DR non dépensé est perdu.
 * MSRC 08 l.7-20
 *
 * Activité, herbes, milieux, carte, régions et herboriste DÉCLARÉS par la suite. La carte : Hameau (conifères) — 5 h de
 * marche — Pré (prairie) — 4 h — Mont (montagne), la seconde route dans un marais, une journée de route de 6 h.
 */
import { describe, expect, it } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { catalogueDeTest, idDeFixtureSousCatalogue } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { CONIFERES, LIVRE_DES_MILIEUX, PRAIRIE } from '../engine/milieuxDeTest.testkit';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { partyWalkSpeed } from '../engine/travel';
import { fromDate } from '../engine/clock';
import { avecLaPosition } from './compagnies';
import { carteEcrite } from './worldMap';
import { refusDuChoix } from './choixDeFenetre';
import { confirmerLeTestDuFlow, pratiquer, tirerSansEffet } from './interlude.testkit';
import { avanceEtapeCascade } from './cascade.testkit';
import { AVAILABILITIES, type Combatant } from '../engine/types';
import { tableTotale } from '../lib/tableTotale';

const source = { book: 'mort-sur-le-reik-compagnon', page: 9 };
const milieu = (id: string) => idDeFixtureSousCatalogue('milieu', id, undefined, catalogueDeTest({}));
const MARAIS = milieu('marais-de-fixture');
const MONTAGNE = milieu('montagne-de-fixture');

const ACTIVITE = 'recolte-de-fixture';
/** Le coût de fixture d'une dose : un DR de plus par cran de Disponibilité, de 1 à 4. */
const COUT_EN_DR = tableTotale(AVAILABILITIES, (_d, i) => i + 1);
const DES_PINS = 'herbe-des-pins-de-fixture';
const DES_PRES = 'herbe-des-pres-de-fixture';
const DU_MARAIS = 'herbe-du-marais-de-fixture';
const DES_CIMES = 'herbe-des-cimes-de-fixture';
const PRINTANIERE = 'herbe-printaniere-de-fixture';
const HERBES = [DES_PINS, DES_PRES, DU_MARAIS, DES_CIMES, PRINTANIERE];
const herbe = (id: string, availability: string, milieux: readonly string[], saisons: readonly string[]) => ({
  type: 'trappings', id, label: id, accord: 'masculin', categorie: 'trapping', subType: null, qualities: [], availability,
  price: { gold: 1, silver: 0, brass: 0 }, milieux, saisons, source,
});
const AJOUTS = {
  'milieux.json': [
    ...LIVRE_DES_MILIEUX['milieux.json'],
    { type: 'milieux', id: MARAIS, label: 'Marais', source },
    { type: 'milieux', id: MONTAGNE, label: 'Montagne', source },
  ],
  'trappings.json': [
    herbe(DES_PINS, 'commune', [CONIFERES], ['automne']),
    herbe(DES_PRES, 'limitee', [PRAIRIE], ['automne', 'hiver']),
    herbe(DU_MARAIS, 'rare', [MARAIS], ['automne']),
    herbe(DES_CIMES, 'commune', [MONTAGNE], ['automne']),
    herbe(PRINTANIERE, 'commune', [CONIFERES], ['printemps']),
  ],
  'activities.json': [{
    type: 'activities', id: ACTIVITE, label: 'Récolte de fixture', contexts: ['interlude'], source, temps: { activites: 1 },
    flow: {
      kind: 'test', test: { skill: { id: 'savoir', spec: 'herbes' }, difficulty: 'accessible' },
      reussite: { kind: 'effet', effet: { type: 'recolter', coutEnDR: COUT_EN_DR } },
      echec: { kind: 'sequence', etapes: [] },
    },
  }],
} as never; // ids de fixture hors de l'index des ids (`catalogueAvec`)
const CATALOGUE = catalogueAvec(AJOUTS, catalogueDuProcessus().composition);

const regionDe = (id: string, milieux: readonly (typeof CONIFERES)[]) => ({ id, label: id, milieux: [...milieux], provenanceDesMilieux: { maison: 'fixture' } });
const lieu = (id: string, x: number, region: string) => ({ id, label: id, pos: { x, y: 0 }, scene: { id }, region: { id: region } });

/** La carte de la suite, chaque route à `heures` de marche à la vitesse `kmh`. */
const carte = (kmh: number) => carteEcrite({
  id: 'carte', label: 'Carte', params: { hoursPerDay: 6 },
  regions: [regionDe('sylve', [CONIFERES]), regionDe('pres', [PRAIRIE]), regionDe('marais', [MARAIS]), regionDe('monts', [MONTAGNE])],
  places: [lieu('hameau', 0, 'sylve'), lieu('pre', 10, 'pres'), lieu('mont', 20, 'monts')],
  routes: [
    { id: 'chemin', a: { id: 'hameau' }, b: { id: 'pre' }, km: 5 * kmh, modes: ['pied'] },
    { id: 'sente', a: { id: 'pre' }, b: { id: 'mont' }, km: 4 * kmh, modes: ['pied'], region: { id: 'marais' } },
  ],
});

/** Le banc d'un interlude d'automne (Brauzeit) ouvert au Hameau, et son héros, avec ou sans Savoir (Herbes). */
function recolte(herboriste = true): { banc: Banc; h: Combatant } {
  const h = combattantDeTest({ id: 'herboriste', label: 'Herboriste', camp: 'groupe', skills: herboriste ? [{ id: 'savoir', spec: 'herbes', characteristic: 'intelligence', advances: 10 }] : [] });
  const banc = ouvrirLeBanc({ catalogue: CATALOGUE, etat: { party: [h], screen: 'interlude' } });
  banc.setState((s) => ({
    worldMap: carte(partyWalkSpeed([h])),
    gameTime: fromDate({ annee: 2512, mois: 'brauzeit', jour: 10, heure: 12, minute: 0 }, CATALOGUE),
    ...avecLaPosition(s, { lieu: lieuDeTest('hameau') }),
  }));
  banc.actions.ouvrirLInterlude(1);
  tirerSansEffet(banc.getState);
  return { banc, h };
}

/** Pratique la récolte, son Test réussi à `dr` DR (ou raté). */
function pratiquerLaRecolte(succes: boolean, dr: number): { banc: Banc; h: Combatant } {
  const r = recolte();
  pratiquer(r.banc.getState, r.h.id, ACTIVITE);
  confirmerLeTestDuFlow(r.banc, succes, dr);
  return r;
}

/** Les clés de l'étape de choix de la récolte ouverte, `[]` sans elle. */
const offertes = (banc: Banc): string[] => {
  const p = banc.getState().pendingCascade;
  const cur = p?.participants[p.cursor];
  return cur?.kind === 'recolte' ? (cur.options ?? []).map((o) => o.key) : [];
};

/** Choisit `cle` à l'étape de récolte ouverte. */
const choisir = (banc: Banc, cle: string) => avanceEtapeCascade(banc.getState, undefined, () => cle);

/** Les herbes de la suite que porte le héros `h`. */
const recues = (banc: Banc, h: Combatant) => (banc.getState().party.find((x) => x.id === h.id)?.items ?? [])
  .map((it) => it.trappingId).filter((id): id is string => id !== undefined && HERBES.includes(id)).sort();

describe('Récolter (MSRC 08 l.7-20)', () => {
  it('offre les herbes de saison du lieu, du lieu atteint en une journée et de la route qui en part, pas celles du lieu au-delà', () => {
    const { banc } = pratiquerLaRecolte(true, 10);
    expect(offertes(banc)).toEqual([DES_PINS, DES_PRES, DU_MARAIS, 'terminer']);
  });

  it('sur une carte dessinée sans région, offre l’herbe de la forêt où se pose le lieu (MyEdO/game#7466)', () => {
    const { banc, h } = recolte();
    const contour = [{ x: 10, y: 0 }, { x: 30, y: 0 }, { x: 30, y: 20 }, { x: 10, y: 20 }];
    const provenanceDuMilieu = { maison: 'fixture' };
    banc.setState({
      worldMap: carteEcrite({
        id: 'carte', label: 'Carte', routes: [], places: [{ id: 'hameau', label: 'hameau', pos: { x: 20, y: 10 }, scene: { id: 'hameau' } }],
        decor: { poses: [], traces: [], zones: [{ id: 'foret', motif: 'vegetation/sapin', graine: 1, contour, milieu: { id: CONIFERES }, provenanceDuMilieu }] },
      }),
    });
    pratiquer(banc.getState, h.id, ACTIVITE);
    confirmerLeTestDuFlow(banc, true, 10);
    expect(offertes(banc)).toEqual([DES_PINS, 'terminer']);
  });

  it('chaque option abordable donne une dose et retire son coût ; une herbe prise ne revient pas ; plus rien d’abordable clôt la récolte', () => {
    const { banc, h } = pratiquerLaRecolte(true, 3);
    expect(offertes(banc)).toEqual([DES_PINS, DES_PRES, DU_MARAIS, 'terminer']);
    choisir(banc, DES_PRES);
    expect(offertes(banc)).toEqual([DES_PINS, 'terminer']);
    choisir(banc, DES_PINS);
    expect(offertes(banc)).toEqual([]);
    expect(recues(banc, h)).toEqual([DES_PINS, DES_PRES].sort());
  });

  it('seules les herbes que le DR paie sont offertes, et la récolte se clôt quand plus rien n’est abordable', () => {
    const { banc, h } = pratiquerLaRecolte(true, 2);
    expect(offertes(banc)).toEqual([DES_PINS, DES_PRES, 'terminer']);
    choisir(banc, DES_PINS);
    expect(offertes(banc)).toEqual([]);
    expect(recues(banc, h)).toEqual([DES_PINS]);
  });

  it('« Terminer » clôt la récolte et perd le DR qui reste', () => {
    const { banc, h } = pratiquerLaRecolte(true, 3);
    choisir(banc, DES_PINS);
    expect(offertes(banc)).toEqual([DES_PRES, 'terminer']);
    choisir(banc, 'terminer');
    expect(offertes(banc)).toEqual([]);
    expect(recues(banc, h)).toEqual([DES_PINS]);
  });

  it('un échec ne donne rien', () => {
    const { banc, h } = pratiquerLaRecolte(false, -1);
    expect(offertes(banc)).toEqual([]);
    expect(recues(banc, h)).toEqual([]);
  });

  it('sans Savoir (Herbes), l’Activité est refusée', () => {
    const { banc, h } = recolte(false);
    expect(refusDuChoix(banc.getState(), 'interlude', 'activite', ACTIVITE, h.id)).not.toBeNull();
    expect(refusDuChoix(recolte().banc.getState(), 'interlude', 'activite', ACTIVITE, 'herboriste')).toBeNull();
  });
});
