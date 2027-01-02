/**
 * CHASSER ENTRE DEUX AVENTURES (MyEdO/game#7466) : une Activité d'interlude enchaîne trois Tests de la chasse de voyage,
 * chacun sur le gibier choisi avant lui, et leurs prises s'ajoutent. DSLF 121 l.13-17 ; DSLF 124 l.30-39
 *
 * Activités, gibier, rendement, milieux et carte DÉCLARÉS par la suite. La carte : Hameau (conifères), 5 h de marche, Pré
 * (prairie), 4 h, Mont (montagne), une journée de route de 6 h.
 */
import { describe, expect, it } from 'vitest';
import type { Difficulty } from '../engine/types';
import { EXTENUE, resolution } from '../engine/resolution.testkit';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { chargerSurLeBanc, sauverLeBanc } from './persistance/save.testkit';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { catalogueDeTest, idDeFixtureSousCatalogue } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import type { Coeur } from '../engine/modeleDeProgression';
import { CONIFERES, LIVRE_DES_MILIEUX, PRAIRIE } from '../engine/milieuxDeTest.testkit';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { partyWalkSpeed } from '../engine/travel';
import { stacks } from '../engine/pionsDEtat';
import { garanti } from '../lib/garanti';
import { avecLaPosition } from './compagnies';
import { carteEcrite } from './worldMap';
import { refusDuChoix } from './choixDeFenetre';
import { confirmerLeTestDuFlow, pratiquer, tirerSansEffet } from './interlude.testkit';
import { avanceEtapeCascade } from './cascade.testkit';
import { lesDesA } from './battleRng.testkit';
import { LIVRE_DE_LA_BETE, TRAITS_DE_DRESSAGE, beteDressee } from './betesDeFixture.testkit';
import { fenetreDesParticipants } from './piloteDeCascade';
import { jetsEnVue, libelleDeLaLigne } from './jetsEnVue';
import { idDuTest, testOuvert } from './testDeScene.testkit';

const source = { book: 'deft-steps-light-fingers', page: 130 };
const MONTAGNE = idDeFixtureSousCatalogue('milieu', 'montagne-de-fixture', undefined, catalogueDeTest({}));

const RIVIERE = idDeFixtureSousCatalogue('milieu', 'riviere-de-fixture', undefined, catalogueDeTest({}));

const CHASSE_DE_VOYAGE = 'chasse-de-voyage-de-fixture';
const CHASSER = 'chasser-de-fixture';
const REFUS = 'Il faut un arc de fixture.';
const ARC = 'arc-de-fixture';
const CERF = 'cerf-de-fixture';
const LAPIN = 'lapin-de-fixture';
const CHAMOIS = 'chamois-de-fixture';
const TRUITE = 'truite-de-fixture';
const PECHEUR = 'pecheur-de-fixture';
const ENJEU = [{ genre: 'reussite', titre: 'Réussite', effet: 'Une prise de fixture.' }];
const objet = (id: string, extra: object = {}) => ({
  type: 'trappings', id, label: `Objet ${id}`, accord: 'masculin', categorie: 'trapping', subType: null, qualities: [], availability: null, price: null, source, ...extra,
});
const tenue = (difficulty: Difficulty) => resolution({ skill: { id: 'survie-en-exterieur' }, difficulty }, [], [[EXTENUE]]);
const rendement = (aLaReussite: number, amount: number, apresLePremier = false) => ({ aLaReussite, parDR: { every: 1, amount, ...(apresLePremier ? { apresLePremier } : {}) } });

/** Le catalogue de la suite sous le cœur `coeur` : le rendement 2, +2 par DR en 4e ; 1, +1 par DR après le premier en 5e. */
function catalogue(coeur: Coeur) {
  const composition = { ...catalogueDuProcessus().composition, coeur };
  const regle = garanti(catalogueDuProcessus('bibliotheque')['regles.json']?.find((r) => r.id === 'trouver-de-la-nourriture'), 'trouver-de-la-nourriture', 'fiche du fourrage');
  const { variants: _, ...fiche } = regle;
  const methode = coeur === '5e' ? rendement(1, 1, true) : rendement(2, 2);
  return catalogueAvec({
    'milieux.json': [...LIVRE_DES_MILIEUX['milieux.json'], { type: 'milieux', id: MONTAGNE, label: 'Montagne', source }, { type: 'milieux', id: RIVIERE, label: 'Rivière', source }],
    'regles.json': [{ ...fiche, fourrage: { recherche: methode, chasse: methode, piegeage: methode } }],
    'trappings.json': [
      objet(ARC),
      objet(CERF, { gibier: { jours: 3, difficulty: 'difficile' }, milieux: [CONIFERES] }),
      objet(LAPIN, { gibier: { jours: 1, difficulty: 'intermediaire' }, milieux: [PRAIRIE] }),
      objet(CHAMOIS, { gibier: { jours: 5, difficulty: 'complexe' }, milieux: [MONTAGNE] }),
      objet(TRUITE, { gibier: { jours: 1, difficulty: 'intermediaire', peche: true }, milieux: [RIVIERE] }),
    ],
    ...LIVRE_DE_LA_BETE, 'traits.json': TRAITS_DE_DRESSAGE,
    'talents.json': [{
      type: 'talents', id: PECHEUR, label: 'Pêcheur', source, max: 5, specs: [],
      test: { raw: 'Le petit gibier', matches: [{ skill: { id: 'survie-en-exterieur' }, when: { kind: 'testDActivite', activite: { id: CHASSE_DE_VOYAGE }, gibier: null, milieux: [CONIFERES, MONTAGNE] } }] },
    }],
    'activities.json': [
      {
        type: 'activities', id: CHASSE_DE_VOYAGE, label: 'Chasse de voyage', contexts: ['voyage'], source, fourrage: 'chasse',
        when: { kind: 'hasItem', objet: { id: ARC } }, refus: { texte: REFUS }, resolution: tenue('intermediaire'), variants: [{ when: { coeur: '5e' }, resolution: tenue('accessible') }],
      },
      {
        type: 'activities', id: CHASSER, label: 'Chasser', contexts: ['interlude'], source, temps: { activites: 1 }, stake: ENJEU, stakeForm: 'descripteur',
        flow: { kind: 'effet', effet: { type: 'chasser', activite: { id: CHASSE_DE_VOYAGE }, tests: 3 } },
      },
    ],
  } as never, composition); // ids de fixture hors de l'index des ids (`catalogueAvec`)
}

const region = (id: string, milieux: readonly (typeof CONIFERES)[]) => ({ id, label: id, milieux: [...milieux], provenanceDesMilieux: { maison: 'fixture' } });
const lieu = (id: string, x: number, r: string) => ({ id, label: id, pos: { x, y: 0 }, scene: { id }, region: { id: r } });
const carte = (kmh: number) => carteEcrite({
  id: 'carte', label: 'Carte', params: { hoursPerDay: 6 },
  regions: [region('sylve', [CONIFERES]), region('pres', [PRAIRIE]), region('monts', [MONTAGNE]), region('rives', [RIVIERE])],
  places: [lieu('hameau', 0, 'sylve'), lieu('pre', 10, 'pres'), lieu('mont', 20, 'monts'), lieu('rive', 30, 'rives')],
  routes: [
    { id: 'chemin', a: { id: 'hameau' }, b: { id: 'pre' }, km: 5 * kmh, modes: ['pied'] },
    { id: 'sente', a: { id: 'pre' }, b: { id: 'mont' }, km: 4 * kmh, modes: ['pied'], region: { id: 'pres' } },
  ],
});

const H = 'chasseur';
/** Le banc d'un interlude ouvert au `depart`, ou sans carte, et son chasseur, avec ou sans arc. */
function interlude({ arc = true, coeur = '4e' as Coeur, depart = 'hameau' as string | null, niveau = 0 } = {}): Banc {
  const cat = catalogue(coeur);
  const h = combattantDeTest({
    id: H, label: 'Chasseur', camp: 'groupe', skills: [{ id: 'survie-en-exterieur', characteristic: 'intelligence', advances: 20 }],
    talents: niveau ? [{ talentId: PECHEUR, times: niveau }] : [],
    items: arc ? [garanti(itemFromTrappingById(ARC, idsDeTest, undefined, undefined, cat), ARC, 'arc de fixture')] : [],
  });
  const banc = ouvrirLeBanc({ catalogue: cat, etat: { party: [h], screen: 'interlude' } });
  if (depart !== null) banc.setState((s) => ({ worldMap: carte(partyWalkSpeed([h])), ...avecLaPosition(s, { lieu: lieuDeTest(depart) }) }));
  banc.actions.ouvrirLInterlude(1);
  tirerSansEffet(banc.getState);
  return banc;
}
function chasse(options?: Parameters<typeof interlude>[0]): Banc {
  const banc = interlude(options);
  pratiquer(banc.getState, H, CHASSER);
  return banc;
}
const etape = (banc: Banc) => { const p = banc.getState().pendingCascade; return p?.participants[p.cursor]; };
const drDe = (banc: Banc) => garanti(testOuvert(banc.getState())?.sl, 'testDeScene', 'DR du Test lancé');
/** Les options du choix de gibier ouvert, `[]` sans lui. */
const options = (banc: Banc) => (etape(banc)?.kind === 'chasse' ? etape(banc)?.options ?? [] : []);
const offertes = (banc: Banc) => options(banc).map((o) => o.key);
const choisir = (banc: Banc, cle: string) => avanceEtapeCascade(banc.getState, undefined, () => cle);
/** Chasse `cle`, son Test réussi à `dr` DR ou raté. */
function tenter(banc: Banc, cle: string, succes: boolean, dr: number): void {
  choisir(banc, cle);
  confirmerLeTestDuFlow(banc, succes, dr);
}
/** Le sac du chasseur, par objet, hors de son arc. */
const sac = (banc: Banc) => {
  const comptes: Record<string, number> = {};
  for (const { trappingId } of banc.getState().party[0].items ?? []) if (trappingId && trappingId !== ARC) comptes[trappingId] = (comptes[trappingId] ?? 0) + 1;
  return comptes;
};

describe('Chasser entre deux aventures (DSLF 121 l.17)', () => {
  it('trois Tests au choix : une bête, du petit gibier, un échec ; le sac cumule les prises, sans Exténué', () => {
    const banc = chasse();
    tenter(banc, CERF, true, 2); // rendement 6, 3 jours par cerf
    expect(sac(banc)).toEqual({ [CERF]: 2 });
    tenter(banc, 'petitGibier', true, 1);
    expect(sac(banc)).toEqual({ [CERF]: 2, ration: 4 });
    tenter(banc, LAPIN, false, -2);
    expect([sac(banc), offertes(banc), banc.getState().pendingCascade, stacks(banc.getState().party[0], 'extenue')]).toEqual([{ [CERF]: 2, ration: 4 }, [], null, 0]);
    expect(banc.getState().interlude?.perHero[H].left, 'une seule Activité pour les trois Tests').toBe(0);
  });

  it('un Test réussi à 0 DR prend une bête', () => {
    const banc = chasse();
    tenter(banc, CERF, true, 0);
    expect(sac(banc)).toEqual({ [CERF]: 1 });
  });

  it('le Talent dont la ligne « Tests » nomme le petit gibier y ajoute son niveau en DR, pas à la bête visée (LDB 10 l.19, l.911)', () => {
    const drs = (cle: string, niveau: number, depart: string | null = 'hameau') => {
      const banc = chasse({ niveau, depart });
      choisir(banc, cle);
      lesDesA(1, 10, () => banc.actions.jetLancer('cascade', idDuTest(banc.getState())));
      return drDe(banc);
    };
    expect([drs('petitGibier', 2) - drs('petitGibier', 0), drs(LAPIN, 2) - drs(LAPIN, 0)]).toEqual([2, 0]);
    expect(drs('petitGibier', 2, null) - drs('petitGibier', 0, null), 'sans site connu').toBe(0);
  });

  it('chaque choix dit les Tests qui restent ; « Rentrer » après un Test clôt la chasse et garde la prise', () => {
    const banc = chasse();
    expect(etape(banc)?.label).toContain('3');
    tenter(banc, LAPIN, true, 0);
    expect(etape(banc)?.label).toContain('2');
    choisir(banc, 'rentrer');
    expect([sac(banc), banc.getState().pendingCascade, testOuvert(banc.getState())]).toEqual([{ [LAPIN]: 2 }, null, null]);
  });

  it('offre les bêtes du lieu et des lieux à une journée de marche, pas celles d’au-delà', () => {
    expect(offertes(chasse())).toEqual(['petitGibier', CERF, LAPIN, 'rentrer']);
    expect(offertes(chasse({ depart: 'mont' }))).toEqual(['petitGibier', LAPIN, CHAMOIS, 'rentrer']);
  });

  it('sans carte, offre le petit gibier seul, et il se chasse', () => {
    const banc = chasse({ depart: null });
    expect(offertes(banc)).toEqual(['petitGibier', 'rentrer']);
    tenter(banc, 'petitGibier', true, 0);
    expect(sac(banc)).toEqual({ ration: 2 });
  });

  it('sans l’équipement, l’offre se ferme avec la raison de l’Activité de voyage', () => {
    const refus = (banc: Banc) => refusDuChoix(banc.getState(), 'interlude', 'activite', CHASSER, H);
    expect(refus(interlude({ arc: false }))).toEqual({ motif: 'accesReserve', texte: REFUS });
    expect(refus(interlude())).toBeNull();
  });

  it.each([['4e', 'difficile', 2], ['5e', 'complexe', 1]] as const)('sous %s, le cerf se teste à la Difficulté %s et 2 DR en prennent %i', (coeur, difficulte, cerfs) => {
    const banc = chasse({ coeur });
    choisir(banc, CERF);
    const test = testOuvert(banc.getState());
    expect([test?.difficulty, test?.sujet.skill?.id]).toEqual([difficulte, 'survie-en-exterieur']);
    confirmerLeTestDuFlow(banc, true, 2);
    expect(sac(banc)).toEqual({ [CERF]: cerfs });
  });

  it('le Test montre l’enjeu de l’Activité d’interlude, pas celui de l’Étape', () => {
    const banc = chasse();
    choisir(banc, CERF);
    expect(etape(banc)?.stake).toMatchObject({ key: { dataset: 'activite', kind: CHASSER } });
  });

  it('la partie sauvée entre deux Tests rouvre le choix, sa prise et ses Tests restants', () => {
    const banc = chasse();
    tenter(banc, CERF, true, 0);
    const save = sauverLeBanc(banc);
    choisir(banc, 'rentrer');
    chargerSurLeBanc(banc, save);
    banc.recomposer(catalogue('4e'));
    expect([offertes(banc), etape(banc)?.meta?.chasse?.tests, sac(banc)]).toEqual([['petitGibier', CERF, LAPIN, 'rentrer'], 2, { [CERF]: 1 }]);
    tenter(banc, CERF, true, 0);
    tenter(banc, CERF, true, 0);
    expect([sac(banc), banc.getState().pendingCascade]).toEqual([{ [CERF]: 3 }, null]);
  });

  it('la partie sauvée pendant un Test, ouvert puis lancé, en donne la prise une fois', () => {
    const banc = chasse();
    const recharger = () => {
      chargerSurLeBanc(banc, sauverLeBanc(banc));
      banc.recomposer(catalogue('4e'));
    };
    choisir(banc, CERF);
    recharger();
    banc.actions.jetLancer('cascade', idDuTest(banc.getState()));
    const roll = testOuvert(banc.getState())?.roll;
    recharger();
    expect(testOuvert(banc.getState())?.roll).toBe(roll);
    confirmerLeTestDuFlow(banc, true, 0);
    expect([sac(banc), etape(banc)?.meta?.chasse?.tests]).toEqual([{ [CERF]: 1 }, 2]);
  });
});

describe('les bêtes de chasse aident à chaque Test de l’interlude (DSLF 126 l.61)', () => {
  const enJeu = (banc: Banc) => { const p = testOuvert(banc.getState()); return [p?.target, p?.support?.ids ?? []]; };
  const avecRex = (options?: Parameters<typeof chasse>[0]) => {
    const banc = chasse(options);
    return { banc, rex: banc.actions.ajouterLaPossession(beteDressee(H, 'Rex')) };
  };

  it('aux deux Tests, la bête est proposée et nommée ; le joueur la retire comme un autre aidant', () => {
    const { banc, rex } = avecRex();
    choisir(banc, 'petitGibier');
    const [aidee, ids] = enJeu(banc);
    expect(ids).toEqual([rex]);
    expect(jetsEnVue(banc.getState()).flatMap((v) => v.lignes).flatMap((l) => (l.genre === 'test' ? (l.mods ?? []).map(libelleDeLaLigne) : []))).toEqual([expect.stringMatching(/ \(Rex\)$/)]);
    expect(fenetreDesParticipants(banc.getState())?.participants?.options.map((o) => o.libelle)).toEqual(['Chasseur', 'Rex']);
    banc.actions.jetRegler('cascade', 'participants', [H], idDuTest(banc.getState()));
    expect(enJeu(banc)).toEqual([Number(aidee) - 10, []]);
    confirmerLeTestDuFlow(banc, true, 0);
    choisir(banc, LAPIN);
    expect(enJeu(banc)).toEqual([aidee, [rex]]);
  });

  it('morte entre deux Tests, elle n’aide plus au second', () => {
    const { banc, rex } = avecRex();
    tenter(banc, 'petitGibier', true, 0);
    banc.setState((s) => ({ possessions: s.possessions.map((p) => (p.uid === rex ? { ...p, destroyed: true } : p)) }));
    choisir(banc, 'petitGibier');
    expect(enJeu(banc)[1]).toEqual([]);
  });

  it('elle n’aide pas à la pêche', () => {
    const { banc, rex } = avecRex({ depart: 'rive' });
    choisir(banc, TRUITE);
    expect(enJeu(banc)[1]).toEqual([]);
    confirmerLeTestDuFlow(banc, true, 0);
    choisir(banc, 'petitGibier');
    expect(enJeu(banc)[1]).toEqual([rex]);
  });

  it('au cœur 5e, son aide est l’Avantage de la rangée « aide », qui la nomme (CRB 024 l.144)', () => {
    const { banc, rex } = avecRex({ coeur: '5e' });
    choisir(banc, 'petitGibier');
    expect(enJeu(banc)[1]).toEqual([rex]);
    expect(jetsEnVue(banc.getState()).flatMap((v) => v.lignes).flatMap((l) => (l.genre === 'test' ? (l.sources ?? []).map((x) => [libelleDeLaLigne(x), x.sens]) : []))).toEqual([[expect.stringMatching(/ \(Rex\)$/), 'avantage']]);
  });
});
