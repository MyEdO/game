/**
 * Activités « Entre deux aventures » (LDB 23) — moteur PUR :
 *  - Artisanat (l.65-92) : Test étendu de Métier, DR cible par gamme de prix (Bronze 5 /
 *    Argent 10 / Or 15+), « chaque Défaut diminue de moitié le nombre de DR requis, et chaque
 *    Atout ajoute +5 (ajouté après avoir appliqué les Défauts) », Difficulté par Disponibilité.
 *  - Apprentissage particulier (l.58-63) : Test −20, +10 par tentative ratée ; le tuteur : `prix-du-tuteur.test.ts`.
 *  - Opérations bancaires (l.154-165) : invest — retirer rate 1d100 ≤ Indice → faillite ;
 *    planque — 1d100 ≤ 10 → perdue.
 *  - Revenus = « Gagner de l'argent grâce au Statut » (LDB 08 l.105-120) : Test Spectaculaire
 *    Accessible (+20) de la Compétence de carrière ; Bronze 2d10 sc × Standing, Argent 1d10 pa
 *    × Standing, Or 1 CO × Standing ; échec → moitié ; Échec Stupéfiant (−6) → rien.
 */
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import {
  posteEpingle,
  stageAssignmentFromRoles,
  aggregateActivityOutcomes,
  defaultTravelRole,
  seTenteAuSite,
  cibleAtteinte,
  pireConsequence,
  activitesDeVoyage,
  issueDuBilan,
} from './postesDEtape';
import { poserLEtat } from './poseDesEtats';
import { projeterLesEtats } from './conditions';
import { describe, it, expect } from 'vitest';
import type { RNG } from './dice';
import { toBrass, priceToMoney } from './money';
import { AVAILABILITIES, type Combatant } from './types';
import { parseRefKey } from './careerSlots';
import {
  entrainementOptions,
  cleDEntrainement,
  libelleDEntrainement,
  bankWithdrawOutcome,
  seuilDePerteBancaire,
  cleDuTalentAApprendre,
  learnableTalents,
  learnOptionOf,
  metiersAppris,
} from './apprentissage';
import {
  statusIncome,
  activitiesFor,
  applyTravelActivityResult,
  matchOutcomes,
  matchBattleOutcomes,
  activityAvailableAt,
  craftSpecOf,
  craftCatalog,
  orderBlockOf,
  orderCatalog,
  statusIncomeMax,
} from './activities';
import {
  type TravelActivitySpec,
  type TravelActivityResult,
  refusCandidatActivite,
  type ActivityDef,
} from './equipageDEtape';
import { schema as activitesSchema } from '../data/schemas/defs/regles/activities';
import { parserSousCatalogue } from '../data/schemas/catalogue/references';
import { collectionDuCatalogue, entreeDe, regle } from '../data/schemas/catalogue/catalogue';
import { qualitesDArtisanat } from '../data/schemas/catalogue/objets';
import { skillInstanceLabel } from '../data/schemas/catalogue/libelles';
import { JUNGLE, LIVRE_DES_PROFILS } from './profilsDeVoyageDeTest.testkit';
import {
  catalogueDeTest,
  idDeFixtureSousCatalogue,
  livreDe,
  REGLES_DES_FLUX,
  type LivreDeTest,
} from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { combattantDeTest, type SurchargeDeCombattant } from './combattantDeTest.testkit';
import { BAREME_DE_TEST } from './ouvrages.testkit';
import { auxDes, desEnSuite } from './dice.testkit';
import { issueDeTest } from './issueDeTest';
import { issue } from './tests.testkit';

const source = { book: 'livre-de-test', page: 1 };
type ObjetDeTest = NonNullable<LivreDeTest['trappings.json']>[number];
type TalentDeTest = NonNullable<LivreDeTest['talents.json']>[number];
type CompetenceDeTest = NonNullable<LivreDeTest['skills.json']>[number];
const objet = (id: string, availability: ObjetDeTest['availability'], price: ObjetDeTest['price']): ObjetDeTest =>
  ({ id, type: 'trappings', label: `Objet ${id}`, accord: 'masculin', categorie: 'trapping', subType: null, availability, qualities: [], price, source });
const talent = (id: string, extra: Partial<TalentDeTest> = {}): TalentDeTest =>
  ({ id, type: 'talents', label: `Talent ${id}`, max: 3, specs: [], source, ...extra });
const competence = (id: string, characteristic: CompetenceDeTest['characteristic'], acces: CompetenceDeTest['acces'], extra: Partial<CompetenceDeTest> = {}): CompetenceDeTest =>
  ({ id, type: 'skills', label: `Compétence ${id}`, characteristic, acces, specs: [], source, ...extra });
const cible = (id: string, n: number): NonNullable<LivreDeTest['reglesOptionnelles.json']>[number] =>
  ({ id, type: 'reglesOptionnelles', label: `Cible ${id}`, citation: 'Lustria 83 l.68', group: 'Voyage', kind: 'param', default: n, min: 1, max: 100 });
const PAR_DR = { aLaReussite: 1, parDR: { every: 1, amount: 1 } };
const vide = catalogueDeTest({});
const CARRIERE = idDeFixtureSousCatalogue('career', 'carriere-de-test', undefined, vide);
const cat = catalogueDeTest({
  regles: {},
  'reglesOptionnelles.json': [...REGLES_DES_FLUX, cible('role-epuisant-cible', 50), cible('fourrage-cible', 30), cible('site-activite-cible', 20)],
  'regles.json': [{
    id: 'trouver-de-la-nourriture', type: 'regles', label: 'Fourrage de test', desc: 'Fourrage de test.', source,
    fourrage: { recherche: PAR_DR, chasse: PAR_DR, piegeage: PAR_DR },
    vivreDuFourrage: { id: 'ration' },
  }, BAREME_DE_TEST],
  'books.json': [
    { id: 'livre-de-test', type: 'books', label: 'Livre de test', abbr: 'T', langue: 'VF', folder: null },
    { id: 'livre-4e', type: 'books', label: 'Cœur 4e', abbr: 'T4', langue: 'VF', folder: null, coeur: '4e' },
    { id: 'livre-5e', type: 'books', label: 'Cœur 5e', abbr: 'T5', langue: 'VF', folder: null, coeur: '5e' },
  ],
  'skills.json': [
    competence('perception', 'initiative', 'base'),
    competence('survie', 'intelligence', 'base'),
    competence('competence-de-carriere', 'force', 'base'),
    competence('competence-avancee', 'intelligence', 'avancee'),
    competence('metier', 'dexterite', 'avancee', { label: 'Métier', specs: [{ id: 'forgeron', label: 'Forgeron' }] }),
  ],
  'careers.json': [{ id: CARRIERE, type: 'careers', label: 'Carrière de test', class: { id: idDeFixtureSousCatalogue('classe', 'classe-de-test', undefined, vide) }, source }],
  'careerLevels.json': [{
    id: `${CARRIERE}-1`, type: 'careerLevels', label: 'Niveau 1', carriere: { id: CARRIERE }, niveau: 1,
    skills: [{ id: 'competence-de-carriere' }], talents: [{ id: 'talent-de-carriere' }], trappings: [],
    characteristics: ['capacite-de-combat', 'endurance', 'force-mentale'], statut: { tier: 'bronze', standing: 1 }, source,
  }],
  'talents.json': [
    talent('talent-de-carriere'),
    talent('talent-libre'),
    talent('talent-deja-pris'),
    talent('talent-au-maxi', { max: 1 }),
    talent('talent-a-spec', { specs: [{ id: 'spec-a', label: 'Spec A' }] }),
    talent('talent-hors-pool', { specs: [{ id: 'spec-c', label: 'Spec C', pool: false }] }),
    talent('talent-de-magie', { combat: { castingKind: 'invocation' }, specs: [{ id: 'spec-b', label: 'Spec B' }] }),
    talent('destinee-4e', { max: 1, editionExclusive: true, source: { book: 'livre-4e', page: 1 } }),
    talent('destinee-5e', { max: 1, editionExclusive: true, source: { book: 'livre-5e', page: 1 } }),
  ],
  'advancementCosts.json': [{ id: 'adv-0-5', type: 'advancementCosts', label: '0–5', min: 0, max: 5, coutCarac: 25, coutCompetence: 10, source }],
  'qualities.json': [
    { id: 'atout-d-objet', type: 'qualities', label: 'Atout de test', polarite: 'atout', subType: 'objet', source },
    { id: 'defaut-d-objet', type: 'qualities', label: 'Défaut de test', polarite: 'defaut', subType: 'objet', source },
  ],
  'trappings.json': [
    objet('objet-commun', 'commune', { gold: 0, silver: 5, brass: 0 }),
    objet('objet-exotique', 'exotique', { gold: 2, silver: 0, brass: 0 }),
    objet('objet-sans-disponibilite', null, { gold: 15, silver: 0, brass: 0 }),
    objet('objet-sans-prix', 'ND', 'ND'),
  ],
  'activities.json': [
    { id: 'guet', type: 'activities', label: 'Guet', icon: 'navigation/activite', contexts: ['voyage'], test: { skill: { id: 'perception' }, difficulty: 'intermediaire' }, failExtenue: true, stageOutcome: 'noSurprise', source },
    { id: 'fourrage', type: 'activities', label: 'Fourrage', icon: 'navigation/activite', contexts: ['voyage'], test: { skill: { id: 'survie' }, difficulty: 'intermediaire' }, failExtenue: true, fourrage: 'recherche', source },
    { id: 'repos', type: 'activities', label: 'Repos', icon: 'navigation/activite', contexts: ['voyage'], stageOutcome: 'countsAsRest', source },
    { id: 'pratique', type: 'activities', label: 'Pratique', icon: 'navigation/activite', contexts: ['voyage'], freeSkill: [{ id: 'perception' }], failExtenue: true, source },
    { id: 'artisanat', type: 'activities', label: 'Artisanat', icon: 'navigation/activite', contexts: ['interlude'], test: { skill: { id: 'metier' }, difficulty: 'intermediaire' }, ouvrage: { cote: 'bareme' }, source },
    { id: 'artisanat-de-survie', type: 'activities', label: 'Artisanat de survie', icon: 'navigation/activite', contexts: ['interlude'], test: { skill: { id: 'survie' }, difficulty: 'intermediaire' }, ouvrage: { cote: 'bareme' }, source },
  ],
});

function seq(values: number[]): RNG {
  return desEnSuite(values, { ensuite: 1 });
}

/** Héros au modèle de progression par défaut (`'4e'`), dans la carrière déclarée. */
const heros = (over: SurchargeDeCombattant = {}): Combatant =>
  combattantDeTest({ id: 'h', camp: 'groupe', career: CARRIERE, careerLevel: 1, ...over });

describe('qualitesDArtisanat — Atouts de Fabrication et Défauts d’Objet (LDB 60 l.9-62)', () => {
  it('écarte l’Atout d’objet magique', () => {
    const qualite = (id: string, over: Partial<NonNullable<LivreDeTest['qualities.json']>[number]> = {}): NonNullable<LivreDeTest['qualities.json']>[number] =>
      ({ id, type: 'qualities', label: id, polarite: 'atout', subType: 'objet', source, ...over });
    const qualites = catalogueDeTest({ 'qualities.json': [
      qualite('atout-d-objet'), qualite('atout-magique', { capabilities: { objetMagique: true } }), qualite('defaut-d-objet', { polarite: 'defaut' }),
    ] });
    expect(qualitesDArtisanat(qualites)).toEqual({ atouts: ['atout-d-objet'], defauts: ['defaut-d-objet'] });
  });
});

describe('bankWithdrawOutcome — Opérations bancaires (LDB 23 l.164-170)', () => {
  it('invest : d100 ≤ Indice → faillite ; sinon capital + intérêts', () => {
    expect(bankWithdrawOutcome('investir', 6, 6)).toBe('perdu');
    expect(bankWithdrawOutcome('investir', 6, 7)).toBe('recu');
  });
  it('planque : d100 ≤ 10 → découverte ; pas d’intérêts', () => {
    expect(bankWithdrawOutcome('planque', 0, 10)).toBe('perdu');
    expect(bankWithdrawOutcome('planque', 0, 11)).toBe('recu');
  });
  it('planque liée à une Carte marine (MDG 80 l.29) : seuil de découverte 50 au lieu de 10', () => {
    expect(bankWithdrawOutcome('planque', 50, 50)).toBe('perdu');
    expect(bankWithdrawOutcome('planque', 50, 51)).toBe('recu');
  });
});

describe('seuilDePerteBancaire — le seuil affiché est celui du jet (LDB 23 l.166-168)', () => {
  it('planque 10, Carte marine 50, investissement à l’Indice borné 1-10', () => {
    const cas = [['planque', 0, 10], ['planque', 50, 50], ['investir', 6, 6], ['investir', 15, 10], ['investir', 0, 1]] as const;
    for (const [kind, rate, seuil] of cas) {
      expect(seuilDePerteBancaire(kind, rate)).toBe(seuil);
      expect(bankWithdrawOutcome(kind, rate, seuil)).toBe('perdu');
      expect(bankWithdrawOutcome(kind, rate, seuil + 1)).toBe('recu');
    }
  });
});

describe('statusIncome — « Gagner de l’argent grâce au Statut » (LDB 08 l.105-120)', () => {
  it('Bronze N : N × 2d10 sous de cuivre', () => {
    const m = statusIncome('bronze', 2, auxDes(seq([3, 4, 5, 6]))); // (3+4)+(5+6) = 18 sc
    expect(toBrass(m)).toBe(18);
  });
  it('Argent N : N × 1d10 pistoles ; Or N : N couronnes', () => {
    expect(toBrass(statusIncome('argent', 2, auxDes(seq([1, 2]))))).toBe(3 * 12);
    expect(toBrass(statusIncome('or', 3, auxDes(seq([]))))).toBe(3 * 240);
  });
  it('la part de la bande, arrondie à l’inférieur : la moitié (échec), rien (Échec Stupéfiant du LDB)', () => {
    expect(toBrass(statusIncome('argent', 1, auxDes(seq([10])), 50))).toBe(Math.floor((10 * 12) / 2));
    expect(toBrass(statusIncome('or', 5, auxDes(seq([])), 0))).toBe(0);
  });
});


// ── Catalogues UI (sélecteurs alimentés par la donnée — audit POC→produit) ──────────────────

describe('craftSpecOf — dérivation partagée flux/catalogue', () => {
  it('prix de la fiche, gamme par pièce dominante', () => {
    const spec = craftSpecOf({ price: { gold: 0, silver: 16, brass: 0 }, availability: 'commune' })!;
    expect(spec).toEqual({ tier: 'argent', avail: 'commune', priceBrass: 16 * 12, materialsBrass: 4 * 12, atouts: 0 });
  });
  it('les 4 classes RAW (LDB 59 l.15) donnent une spec ; la Disponibilité est reportée telle quelle', () => {
    for (const av of AVAILABILITIES) {
      expect(craftSpecOf({ price: { gold: 0, silver: 5, brass: 0 }, availability: av })?.avail).toBe(av);
    }
  });
  it('hors des 4 classes (marque « ND » ou absence) → NON FABRICABLE : `null`, aucune classe inventée', () => {
    expect(craftSpecOf({ price: { gold: 0, silver: 5, brass: 0 }, availability: 'ND' })).toBeNull();
    expect(craftSpecOf({ price: { gold: 0, silver: 5, brass: 0 }, availability: null })).toBeNull();
  });
});

describe('craftCatalog / orderCatalog', () => {
  const objetDeclare = (id: string) => entreeDe('trappings', id, cat)!;

  it('le catalogue d’Artisanat liste les objets chiffrés d’une des 4 classes, avec cible de Test (LDB 23 l.74)', () => {
    const fabricables = craftCatalog(cat);
    expect(fabricables.map((o) => o.id).sort()).toEqual(['objet-commun', 'objet-exotique']);
    for (const o of fabricables) {
      expect(o.priceBrass).toBeGreaterThan(0);
      expect(o.dr).toBeGreaterThanOrEqual(1);
      expect(o.materialsBrass, 'la part du prix que dit le barème').toBe(o.priceBrass! / 2);
    }
  });
  it('Passer commande : la marchandise chiffrée que les boutiques ne tiennent pas, Exotique ou sans Disponibilité (LDB 23 l.178 ; LDB 59 l.21 ; VDM 73 l.5)', () => {
    expect(orderCatalog(cat).map((o) => o.id)).toEqual(['objet-exotique', 'objet-sans-disponibilite']);
    expect(orderCatalog(cat)[1].priceBrass).toBe(toBrass(priceToMoney({ gold: 15, silver: 0, brass: 0 })));
  });
  it('les motifs de refus de la commande : sans prix (LDB 68 l.25), stock ordinaire (LDB 59 l.17-19)', () => {
    expect(orderBlockOf(objetDeclare('objet-sans-prix'))).toBe('sans-prix');
    expect(orderBlockOf(objetDeclare('objet-commun'))).toBe('stock-ordinaire');
    expect(orderBlockOf(objetDeclare('objet-exotique'))).toBeNull();
    expect(orderBlockOf(objetDeclare('objet-sans-disponibilite'))).toBeNull();
    expect(orderBlockOf({ ...objetDeclare('objet-sans-disponibilite'), valeurDeRevente: true }), 'un prix de revente ne s’achète pas (DSLF 124 l.5)').toBe('sans-prix');
  });
});

describe('learnableTalents — « un Talent en dehors de votre Carrière » (LDB 23 l.66)', () => {
  const hero = heros({ talents: [{ talentId: 'talent-deja-pris', times: 1 }, { talentId: 'talent-au-maxi', times: 1 }] });

  it('offre exactement les Talents hors carrière, chaque spécialisation à part, sous leur Maxi, hors magie et de l’édition du héros', () => {
    expect(learnableTalents(hero, cat).map(cleDuTalentAApprendre).sort()).toEqual(['destinee-4e', 'talent-a-spec|spec-a', 'talent-deja-pris', 'talent-hors-pool', 'talent-libre']);
  });
  it('coût PX de la prochaine acquisition', () => {
    const lt = learnableTalents(hero, cat);
    const fresh = lt.find((x) => x.id === 'talent-libre')!;
    expect(fresh.xpCost).toBe(100); // 1re acquisition
    expect(lt.find((x) => x.id === 'talent-deja-pris')!.xpCost).toBe(200); // 2e acquisition
  });
  it('learnOptionOf : l’option d’UN Talent égale celle de la liste, apprenable ou non', () => {
    const liste = learnableTalents(hero, cat);
    for (const { id } of collectionDuCatalogue('talents', cat)) expect(learnOptionOf(hero, id, cat), id).toEqual(liste.find((o) => cleDuTalentAApprendre(o) === id));
    for (const o of liste) expect(learnOptionOf(hero, cleDuTalentAApprendre(o), cat)).toEqual(o);
    expect(learnOptionOf(hero, 'talent-inconnu', cat)).toBeUndefined();
  });
  it.each([
    { progression: undefined, offerte: 'destinee-4e', refusee: 'destinee-5e' },
    { progression: '5e' as const, offerte: 'destinee-5e', refusee: 'destinee-4e' },
  ])('apprentissage de $offerte et refus de sa jumelle $refusee', ({ progression, offerte, refusee }) => {
    const h = heros({ progression });
    expect(learnOptionOf(h, offerte, cat)?.id).toBe(offerte);
    expect(learnOptionOf(h, refusee, cat)).toBeUndefined();
    const ids = learnableTalents(h, cat).map(({ id }) => id);
    expect(ids).toContain(offerte);
    expect(ids).not.toContain(refusee);
  });
  it('metiersAppris : les Compétences avancées que nomme un Test de l’Activité, toute Spécialisation couverte (LDB 23 l.74)', () => {
    const h = heros();
    const artisanat = entreeDe('activities', 'artisanat', cat)!;
    expect(metiersAppris(h, artisanat)).toEqual([]);
    h.skills.push({ id: 'survie', characteristic: 'intelligence', advances: 3 }, { id: 'metier', spec: 'forgeron', characteristic: 'dexterite', advances: 5 });
    expect(metiersAppris(h, artisanat).map((m) => skillInstanceLabel(m, cat))).toEqual(['Métier (Forgeron)']);
    expect(metiersAppris(h, entreeDe('activities', 'artisanat-de-survie', cat)!).map((m) => m.id), 'la Compétence vient de la donnée de l’Activité').toEqual(['survie']);
  });
});

describe('postes d’Étape : agrégation des issues (EDOC 053 l.5)', () => {
  it('agrégation : porte (1 succès suffit) / répartition (DR par test) / Test étendu (jets ordonnés)', () => {
    const mkRes = (o: Partial<TravelActivityResult>): TravelActivityResult =>
      ({ activityId: 'x', actorId: 'h', sl: 0, success: true, ops: [], extenue: false, ...o });
    const agg = aggregateActivityOutcomes([
      mkRes({ actorId: 'a', success: true, stageOutcome: 'suppressExposure' }),
      mkRes({ actorId: 'b', success: false, stageOutcome: 'suppressExposure' }), // échec : pas de porte
      mkRes({ actorId: 'e', success: true, sl: 3, stageOutcome: 'campCare' }),
      mkRes({ actorId: 'f', success: true, sl: 2, stageOutcome: 'campCare' }),
      mkRes({ actorId: 'j', success: true, sl: 0, stageOutcome: 'campCare' }),
      mkRes({ actorId: 'k', success: false, sl: -1, stageOutcome: 'campCare' }),
      mkRes({ actorId: 'm', success: true, sl: 0, stageOutcome: 'campCare', camp: { drOffert: 1, soigne: false } }), // Lustria 83 l.88 ; LSS 36 l.27
      mkRes({ actorId: 'g', roll: 90, success: false, sl: -1, stageOutcome: 'mapMade' }),
      mkRes({ actorId: 'i', roll: 10, success: true, sl: 2, stageOutcome: 'mapMade' }),
    ]);
    expect(agg.gates).toEqual(['suppressExposure']); // une seule porte, malgré l'échec de b
    expect(agg.aRepartir).toEqual({ campCare: [{ actorId: 'e', sl: 3 }, { actorId: 'f', sl: 2 }, { actorId: 'm', sl: 0, camp: { drOffert: 1, soigne: false } }] });
    expect(agg.etendus).toEqual({ mapMade: [{ actorId: 'g', activityId: 'x', success: false, sl: -1, roll: 90 }, { actorId: 'i', activityId: 'x', success: true, sl: 2, roll: 10 }] }); // Test étendu : chaque jet, dans l'ordre, avec son auteur (LDB 12 l.174)
  });

  it('l’issue d’Étape d’une bande remplace celle de l’Activité ; un seul échec qui la porte la vaut au groupe ; Lustria 83 l.80', () => {
    const garde = { ...entreeDe('activities', 'guet', cat)!, issues: [{ on: 'echec' as const, palier: 'impressionnant' as const, stageOutcome: 'rencontreInversee' as const }] };
    const jouee = (success: boolean, sl: number) =>
      applyTravelActivityResult({ activityId: 'guet', actorId: 'h', value: 40, target: 40, skillMod: 0 } as unknown as TravelActivitySpec, garde, { roll: success ? 5 : 95, target: 40, ...issue(sl, success) }, cat);
    const issues = [jouee(true, 4), jouee(false, -1), jouee(false, -4)];
    expect(issues.map((r) => r.stageOutcome)).toEqual(['noSurprise', 'noSurprise', 'rencontreInversee']);
    expect([aggregateActivityOutcomes(issues.slice(0, 2)).gates, aggregateActivityOutcomes(issues).gates]).toEqual([['noSurprise'], ['noSurprise', 'rencontreInversee']]);
  });

  it('les issues du bilan : la meilleure seule ; celle que tous tiennent, réussie ou non ; DSLF 118 l.11, l.23', () => {
    const de = (stageOutcome: 'routeTrouvee' | 'pasDouble', actorId: string, sl: number, success = sl > 0): TravelActivityResult => ({ activityId: 'x', actorId, sl, success, ops: [], extenue: false, stageOutcome });
    const navigue = (...rs: TravelActivityResult[]) => aggregateActivityOutcomes(rs, ['a', 'b']).retenus.routeTrouvee?.actorId;
    expect([navigue(de('routeTrouvee', 'a', 1), de('routeTrouvee', 'b', 3)), navigue(de('routeTrouvee', 'a', -4), de('routeTrouvee', 'b', -1)), navigue(de('routeTrouvee', 'a', 0, false), de('routeTrouvee', 'b', 0, true)), navigue()]).toEqual(['b', 'b', 'b', undefined]);
    const hates = [de('pasDouble', 'a', -2), de('pasDouble', 'b', 1)];
    expect([hates, hates.slice(1)].map((rs) => aggregateActivityOutcomes(rs, ['a', 'b']).retenus.pasDouble?.actorId)).toEqual(['a', undefined]);
  });

  it('une bande rend sa conséquence ; nul au poste vaut celle du plus bas DR ; DSLF 118 l.46-49', () => {
    const suite = (n: number) => ({ kind: 'effet' as const, effet: { type: 'ops' as const, on: 'groupe' as const, ops: [{ op: 'etapes' as const, n }] } });
    const guet = entreeDe('activities', 'guet', cat)!;
    const boussole = { ...guet, issues: [{ on: 'reussite' as const, drMin: 3, consequence: suite(-1) }, { on: 'echec' as const, drMin: -2, consequence: suite(1) }, { on: 'echec' as const, drMax: -3, consequence: suite(2) }] };
    const jouee = (sl: number) => applyTravelActivityResult({ activityId: 'guet', actorId: 'h', value: 40, target: 40, skillMod: 0 } as unknown as TravelActivitySpec, boussole, { roll: sl > 0 ? 5 : 95, target: 40, ...issue(sl, sl > 0) }, cat).consequences ?? [];
    expect([4, 1, -1, -4].map(jouee)).toEqual([[suite(-1)], [], [suite(1)], [suite(2)]]);
    expect([pireConsequence(boussole), pireConsequence(guet)]).toEqual([suite(2), undefined]);
  });

  it('un profil sans liste n’offre aucune Activité dont l’issue vaut au bilan ; celui qui la nomme l’offre ; DSLF 118 l.23', () => {
    const vivant = catalogueAvec({});
    const offertes = (activites?: string[]) => activitesDeVoyage([{ activites } as never], vivant).filter(issueDuBilan).map((a) => a.id);
    expect([offertes(), offertes(['naviguer', 'rester-aux-aguets'])]).toEqual([[], ['naviguer']]);
  });
});


describe('rôle de marche persistant (travelRole) — « les mêmes au même poste »', () => {
  const mk = (id: string) => heros({ id });

  it('defaultTravelRole : poste où la meilleure compétence du héros est la plus haute', () => {
    const guetteur = mk('G');
    guetteur.skills.push({ id: 'perception', characteristic: 'initiative', advances: 80 });
    expect(defaultTravelRole(guetteur, activitiesFor('voyage', cat), cat)).toBe('guet');
    const survivant = mk('S');
    survivant.skills.push({ id: 'survie', characteristic: 'intelligence', advances: 80 });
    expect(defaultTravelRole(survivant, activitiesFor('voyage', cat), cat)).toBe('fourrage');
  });

  // LDB 09 l.560-562 ; MyEdO/game#7616
  it('stageAssignmentFromRoles : à court de vivres, les mieux placés fourragent jusqu’à nourrir les bouches, les autres gardent leur rôle', () => {
    const guetteur = (id: string, survie: number) => {
      const h = mk(id);
      h.skills.push({ id: 'perception', characteristic: 'initiative', advances: 80 }, { id: 'survie', characteristic: 'intelligence', advances: survie });
      return h;
    };
    const groupe = [guetteur('A', 10), guetteur('B', 30), guetteur('C', 20)];
    const voyage = activitiesFor('voyage', cat);
    const roles = (bouches: number) => Object.values(stageAssignmentFromRoles(groupe, voyage, cat, bouches)).map((p) => p.activityId);
    expect([roles(0), roles(1), roles(2), roles(9)]).toEqual([
      ['guet', 'guet', 'guet'], ['guet', 'fourrage', 'guet'], ['guet', 'fourrage', 'fourrage'], ['fourrage', 'fourrage', 'fourrage'],
    ]);
    groupe[0].travelRole = { activityId: 'fourrage' };
    groupe[1].travelRole = { activityId: 'guet' };
    expect([roles(1), roles(2)]).toEqual([['fourrage', 'guet', 'guet'], ['fourrage', 'guet', 'fourrage']]);
  });

  // MyEdO/game#7616
  it('stageAssignmentFromRoles : à court de vivres, un héros sous la cible du fourrageur garde son rôle', () => {
    const auMoins = regle('fourrage-cible', cat);
    const roles = (intelligence: number) => stageAssignmentFromRoles([heros({ id: 'A', characteristics: { intelligence } })], activitiesFor('voyage', cat), cat, 3).A.activityId;
    expect([roles(auMoins), roles(auMoins - 1)]).toEqual(['fourrage', 'guet']);
  });

  it('seTenteAuSite : sans rien à y perdre, à la moindre chance ; l’échec qui coûte, à la cible du site (MyEdO/game#7616)', () => {
    const def = (o: Partial<ActivityDef>) => o as ActivityDef;
    const seuil = (d: ActivityDef) => Array.from({ length: 101 }, (_, cible) => cible).find((cible) => seTenteAuSite(d, cible, cat));
    expect([def({}), def({ failExtenue: true }), def({ issues: [{ on: 'echec', ops: [{ op: 'condition', id: { id: 'extenue' }, value: 1 }] }] as never })].map(seuil)).toEqual([1, regle('site-activite-cible', cat), regle('site-activite-cible', cat)]);
  });

  // CRB 042 l.13 ; CRB 024 l.58-63 ; MyEdO/game#7616
  it('cibleAtteinte : le DR que les États retirent au cœur 5e abaisse la cible, et l’épuisé ne part plus fourrager d’office', () => {
    const cat5e = catalogueDeTest({
      ...livreDe(cat), coeur: '5e',
      'etats.json': [{ id: 'fourbu', type: 'etats', label: 'Fourbu', desc: 'Fourbu.', marqueCouleur: '#606060', source, passive: [{ op: 'testMod', amount: -1, unite: 'dr' }], perStack: true }],
    });
    const fourrage = entreeDe('activities', 'fourrage', cat5e)!;
    const fourrageur = (pions: number) => {
      const h = heros({ id: 'A', characteristics: { intelligence: 55, initiative: 60 } });
      if (pions) poserLEtat(h, 'fourbu', pions, cat5e);
      return h;
    };
    expect([0, 1, 2, 3].map((n) => cibleAtteinte(fourrageur(n), fourrage, cat5e))).toEqual([55, 49, 39, 29]);
    expect([2, 3].map((n) => stageAssignmentFromRoles([fourrageur(n)], activitiesFor('voyage', cat5e), cat5e, 3).A.activityId)).toEqual(['fourrage', 'guet']);
  });

  // EDOC 053 l.5 ; LDB 09 l.30 ; #2588.
  it('defaultTravelRole : un héros qui ne peut tenter aucun poste n’en reçoit aucun d’office', () => {
    const auxEtats = catalogueDeTest({ ...livreDe(cat), 'etats.json': [{ id: 'inconscient', type: 'etats', label: 'Inconscient', desc: 'Inconscient.', marqueCouleur: '#606060', source }] });
    const ko = mk('K');
    ko.skills.push({ id: 'perception', characteristic: 'initiative', advances: 80 });
    projeterLesEtats(ko, [...ko.conditions, { id: 'inconscient', value: 1 }]);
    expect(defaultTravelRole(ko, activitiesFor('voyage', auxEtats), auxEtats)).toBeNull();
    expect(stageAssignmentFromRoles([ko], activitiesFor('voyage', auxEtats), auxEtats)).toEqual({});
  });

  // Lustria 83 l.66-68 ; MyEdO/game#7616
  it('defaultTravelRole : où le repos laisse l’Exténué, un héros qui a plus de chances d’échouer que de réussir s’abstient', () => {
    const auMoins = regle('role-epuisant-cible', cat);
    const role = (initiative: number, tenace: boolean) => {
      const jungle = catalogueDeTest({
        ...livreDe(cat),
        'profils-de-voyage.json': LIVRE_DES_PROFILS['profils-de-voyage.json'].map((p) => (p.id === JUNGLE ? { ...p, activites: [idDeFixtureSousCatalogue('activity', 'guet', undefined, vide)], ...(tenace ? { passive: [{ op: 'etatTenace' as const, etat: { id: 'extenue' as const } }] } : {}) } : p)),
        'activities.json': livreDe(cat)['activities.json']!.filter((a) => a.id === 'guet'),
      });
      return defaultTravelRole(heros({ characteristics: { initiative } }), activitiesFor('voyage', jungle), jungle);
    };
    expect([role(auMoins, true), role(auMoins - 1, true), role(auMoins - 1, false)]).toEqual(['guet', null, 'guet']);
  });

  it("l'assignation d'Étape est initialisée depuis les rôles (0 clic) ; travelRole épinglé prime", () => {
    const a = mk('A'), b = mk('B');
    a.skills.push({ id: 'perception', characteristic: 'initiative', advances: 80 });
    b.travelRole = { activityId: 'repos' }; // épinglé par le joueur → prime sur l'inférence
    const asg = stageAssignmentFromRoles([a, b], activitiesFor('voyage', cat), cat);
    expect(asg[a.id].activityId).toBe('guet'); // inféré
    expect(asg[b.id].activityId).toBe('repos'); // épinglé
  });

  it('le rôle persistant se répète : même assignation à chaque Étape sans ré-saisie', () => {
    const a = mk('A'); a.travelRole = { activityId: 'fourrage' };
    const s1 = stageAssignmentFromRoles([a], activitiesFor('voyage', cat), cat);
    const s2 = stageAssignmentFromRoles([a], activitiesFor('voyage', cat), cat); // « étape suivante » : aucun nouveau choix
    expect(s2).toEqual(s1);
    expect(s1[a.id].activityId).toBe('fourrage');
  });

  it('un poste à compétence libre sans compétence nommée n’est pas tenu (EDOC 053 l.46)', () => {
    const a = mk('A'); a.travelRole = { activityId: 'pratique' };
    a.skills.push({ id: 'perception', characteristic: 'initiative', advances: 80 });
    expect(stageAssignmentFromRoles([a], activitiesFor('voyage', cat), cat)[a.id].activityId).toBe('guet');
  });
});

describe('activitiesFor — les Activités d’un contexte', () => {
  it('rend les Activités déclarées du contexte, aucune autre', () => {
    expect(activitiesFor('voyage', cat).map((a) => a.id)).toEqual(['guet', 'fourrage', 'repos', 'pratique']);
    expect(activitiesFor('interlude', cat).map((a) => a.id)).toEqual(['artisanat', 'artisanat-de-survie']);
  });
});

// ── Bandes d'issue (ACE Annexe I) + gate géographique ─────────────

/** Le Test simple jeté à `roll`, d'issue `reussi` au DR `sl`, tel que `matchOutcomes` le lit. */
const de = (roll: number, reussi: boolean, sl: number) =>
  ({ roll, issue: issueDeTest({ roll, target: 50, ...issue(sl, reussi) }, { requis: 0 }, cat) });

describe('matchOutcomes — bandes d’issue par DR (ACE Annexe I)', () => {
  const avec = (outcomes: NonNullable<ActivityDef['issues']>) => ({ issues: outcomes }) as ActivityDef;
  const notes = (def: ActivityDef, res: Parameters<typeof matchOutcomes>[1]) => matchOutcomes(def, res, cat).map((b) => b.note);
  const paliers = avec([
    { on: 'reussite', drMin: 4, note: 'grand' },
    { on: 'reussite', drMax: 3, note: 'petit' },
    { on: 'echec', note: 'echec' },
    { on: 'maladresse', note: 'maladresse' },
  ]);

  it('les bornes `drMin`/`drMax` d’une réussite départagent ses bandes', () => {
    expect(notes(paliers, de(42, true, 2))).toEqual(['petit']);
    expect(notes(paliers, de(42, true, 4))).toEqual(['grand']);
  });

  it('une Maladresse prend sa bande « à la place » de celle de l’échec', () => {
    expect(notes(paliers, de(42, false, -1))).toEqual(['echec']);
    expect(notes(paliers, de(44, false, -1))).toEqual(['maladresse']);
  });

  it('bandes ±0 : « +0 à +1 » réussit, « −0 à −1 » échoue — distinguées par `on`', () => {
    const zero = avec([{ on: 'reussite', drMin: 0, drMax: 1, note: 'ok' }, { on: 'echec', drMin: -1, drMax: 0, note: 'ko' }]);
    expect(notes(zero, de(42, true, 0))).toEqual(['ok']);
    expect(notes(zero, de(42, false, 0))).toEqual(['ko']);
  });

  it('Maladresse SANS bande fumble déclarée = échec ordinaire', () => {
    const sansMaladresse = avec([{ on: 'echec', note: 'echec' }]);
    expect(notes(sansMaladresse, de(44, false, -1))).toEqual(['echec']);
  });
});

describe('matchOutcomes — bandes `palier` et `jet`', () => {
  const avec = (outcomes: NonNullable<ActivityDef['issues']>) => ({ issues: outcomes }) as ActivityDef;
  const notes = (def: ActivityDef, res: Parameters<typeof matchOutcomes>[1], catalogue = cat) => matchOutcomes(def, res, catalogue).map((b) => b.note);

  it('une bande `palier: impressionnant` matche à DR +4 et +5, ni à +3 ni à +6', () => {
    const def = avec([{ palier: 'impressionnant', note: 'impressionnant' }]);
    expect([3, 4, 5, 6].map((sl) => notes(def, de(42, true, sl)))).toEqual([[], ['impressionnant'], ['impressionnant'], []]);
  });

  it('une bande `palier: minime` d’échec matche à DR −0 et −1', () => {
    const def = avec([{ on: 'echec', palier: 'minime', note: 'echec-minime' }]);
    expect([0, -1, -2].map((sl) => notes(def, de(42, false, sl)))).toEqual([['echec-minime'], ['echec-minime'], []]);
    expect(notes(def, de(42, true, 0))).toEqual([]);
  });

  it('une bande `jet: 1` ne matche qu’au d100 de 1', () => {
    const def = avec([{ jet: 1, note: 'jet-1' }]);
    expect([1, 2, 11, 100].map((roll) => notes(def, de(roll, true, 3)))).toEqual([['jet-1'], [], [], []]);
    expect(notes(def, { ...de(1, true, 3), roll: null })).toEqual([]);
  });

  it('sous `test-critiques-doubles`, un double réussi à DR +2 est Stupéfiant (LDB 12 l.127)', () => {
    const def = avec([{ palier: 'stupefiant', note: 'stupefiant' }, { palier: 'normal', note: 'normal' }]);
    const jet = de(22, true, 2);
    const doubles = catalogueDeTest({ ...livreDe(cat), regles: { 'test-critiques-doubles': true } });
    expect([cat, doubles, cat].map((catalogue) => notes(def, jet, catalogue))).toEqual([['normal'], ['stupefiant'], ['normal']]);
    expect(notes(def, de(23, true, 2), doubles)).toEqual(['normal']);
    const bataille = { ...jet, hits: 0, kills: 0, generalDown: false, intervention: false, combat: false };
    expect(matchBattleOutcomes(def, bataille, doubles).map((b) => b.note)).toEqual(['stupefiant']);
  });

  it('le schéma refuse une bande à `palier` et `drMin`', () => {
    const doc = collectionDuCatalogue('activities', cat).map((a, i) => (i === 0 ? { ...a, issues: [{ palier: 'impressionnant', drMin: 4 }] } : a));
    const r = parserSousCatalogue(activitesSchema, doc, cat);
    expect(r.error?.issues).toEqual([expect.objectContaining({ path: [expect.any(Number), 'issues', 0, 'palier'] })]);
  });
});

describe('activityAvailableAt — gate géographique `where`', () => {
  it('une Activité à `where` ne s’offre qu’à ses lieux ; sans `where`, partout', () => {
    const situee = { where: ['altdorf'] } as ActivityDef;
    expect(activityAvailableAt(situee, 'altdorf')).toBe(true);
    expect(activityAvailableAt(situee, 'nuln')).toBe(false);
    expect(activityAvailableAt(situee, null)).toBe(false); // hors carte
    const partout = {} as ActivityDef;
    expect(activityAvailableAt(partout, null)).toBe(true);
    expect(activityAvailableAt(partout, 'lieu-b')).toBe(true);
  });
});

describe('entrainementOptions — Compétences/Caractéristiques HORS carrière seulement (LDB 23 l.128-134)', () => {
  it('exclut les Caractéristiques DE la carrière, inclut les autres, PX déjà doublé hors carrière (LDB 07 l.91)', () => {
    const chars = entrainementOptions(heros(), cat).filter((o) => o.kind === 'caracteristique');
    expect(chars.every((o) => !o.advanced)).toBe(true);
    expect(chars.some((o) => o.id === 'capacite-de-combat')).toBe(false);
    expect(chars.some((o) => o.id === 'endurance')).toBe(false);
    expect(chars.some((o) => o.id === 'force-mentale')).toBe(false);
    expect(chars.find((o) => o.id === 'sociabilite')!.xpCost).toBe(25 * 2);
  });
  it('exclut les Compétences de la carrière ; marque `advanced` pour une Compétence Avancée, jamais pour une de Base', () => {
    const skillOpts = entrainementOptions(heros(), cat).filter((o) => o.kind === 'competence');
    expect(skillOpts.some((o) => o.id === 'competence-de-carriere')).toBe(false);
    const avancee = skillOpts.find((o) => o.id === 'competence-avancee')!;
    expect(avancee.advanced).toBe(true);
    const base = skillOpts.find((o) => o.id === 'perception')!;
    expect(base.advanced).toBe(false);
  });
  it('nomme chaque option de sa seule clé, Caractéristique comme Compétence spécialisée', () => {
    const opts = entrainementOptions(heros(), cat);
    expect(opts.find((o) => o.id === 'sociabilite')!.label).toBe('Sociabilité');
    expect(opts.find((o) => o.id === 'metier')!.spec).toBe('forgeron');
    for (const o of opts) expect(libelleDEntrainement(parseRefKey(cleDEntrainement(o)), cat)).toBe(o.label);
  });
});

describe('schéma des Activités de fourrage et de l’accès d’une Activité de voyage (LDB 09 l.560-562 ; EDOC 053 l.19)', () => {
  const enjeu = [{ genre: 'reussite' as const, titre: 'Réussite', effet: 'de quoi manger.' }];
  const survie = { skill: { id: 'survie' }, difficulty: 'intermediaire' as const };
  const chasse = {
    id: 'chasse', type: 'activities', label: 'Chasse', icon: 'navigation/activite', contexts: ['voyage'], test: survie,
    fourrage: 'chasse', stake: enjeu, stakeForm: 'descripteur', source,
    when: { kind: 'any', of: [{ kind: 'hasItem', objet: { id: 'objet-commun' } }, { kind: 'not', of: { kind: 'all', of: [{ kind: 'hasItem', objet: { id: 'objet-exotique' } }] } }] },
    refus: { texte: 'Il faut un objet commun.' },
    variants: [{ when: { coeur: '5e' }, test: { ...survie, difficulty: 'accessible' }, stake: enjeu }],
  };
  /** Les chemins refusés de l'Activité `chasse` portée à `ecart` ; `undefined` retire le champ. */
  const refuses = (ecart: Record<string, unknown>): string[] => {
    const entree = Object.fromEntries(Object.entries({ ...chasse, ...ecart }).filter(([, v]) => v !== undefined));
    const lu = parserSousCatalogue(activitesSchema, [entree], cat);
    return lu.success ? [] : [...new Set(lu.error.issues.map((i) => i.path.slice(1).join('.')))];
  };

  it('l’Activité de référence, ses variantes et son accès par l’objet porté se parsent', () => {
    expect(refuses({})).toEqual([]);
  });

  it('la méthode est de son vocabulaire', () => {
    expect(refuses({ fourrage: 'cueillette' })).toEqual(['fourrage']);
  });

  it('en voyage, l’accès ne lit que ce que porte le héros ou sa compagnie ; ailleurs, l’algèbre reste entière', () => {
    const drapeau = { kind: 'flag', expr: 'ouvert' };
    expect(refuses({ when: drapeau })).toEqual(['when']);
    expect(refuses({ when: { kind: 'any', of: [{ kind: 'hasItem', objet: { id: 'objet-commun' } }, { kind: 'not', of: drapeau }] } })).toEqual(['when']);
    expect(refuses({ when: { kind: 'hasItem', objet: { id: 'objet-commun' }, natureDObjet: 'cru', portee: 'compagnie' } })).toEqual([]);
    expect(refuses({ when: { kind: 'hasItem', objet: { id: 'objet-commun' }, duTrajet: true } })).toEqual(['when']);
    expect(refuses({ when: drapeau, contexts: ['mer'] })).toEqual([]);
    expect(refuses({ refus: undefined }), 'un accès fermable dit pourquoi').toEqual(['refus']);
  });

  it('les affinages du Test et de l’enjeu couvrent les variantes', () => {
    const variante = (champs: Record<string, unknown>) => ({ variants: [{ when: { coeur: '5e' }, ...champs }] });
    expect(refuses(variante({ test: { ...survie, characteristic: 'force' } }))).toEqual(['variants.0.test.characteristic']);
    expect(refuses(variante({ test: { ...survie, ou: [{ difficulty: 'accessible' }] } }))).toEqual(['variants.0.test.ou.0.skill']);
    expect(refuses({ stake: undefined, stakeForm: undefined })).toEqual(['']);
    expect(refuses({ test: undefined, difficulty: 'intermediaire' })).toEqual(['difficulty']);
    expect(refuses(variante({ fourrage: 'recherche' })), 'une variante ne republie pas la méthode').toEqual(['variants.0']);
  });
});

describe('l’accès réservé d’une Activité de voyage, lu sur le héros, ou sur sa compagnie', () => {
  const ferme = catalogueDeTest({
    ...livreDe(cat),
    'activities.json': [
      { id: 'chasse', type: 'activities', label: 'Chasse', icon: 'navigation/activite', contexts: ['voyage'], test: { skill: { id: 'survie' }, difficulty: 'intermediaire' }, failExtenue: true, fourrage: 'chasse',
        when: { kind: 'hasItem', objet: { id: 'objet-commun' } }, refus: { texte: 'Il faut un objet commun.' }, source },
      ...cat['activities.json'].filter((a) => a.contexts.includes('voyage')),
    ],
  });
  const chasseur = (items: Combatant['items']): Combatant => heros({ id: 'C', items, travelRole: { activityId: 'chasse' }, skills: [{ id: 'survie', characteristic: 'intelligence', advances: 80 }] });
  const OUTIL = [{ uid: 'o1', trappingId: 'objet-commun', qty: 1 }] as unknown as Combatant['items'];
  const chasse = entreeDe('activities', 'chasse', ferme)!;

  it('sans l’objet : refus nommé, épinglage tombé, rôle inféré hors de l’Activité fermée', () => {
    const nu = chasseur([]);
    expect(refusCandidatActivite(nu, chasse, ferme)).toEqual({ motif: 'accesReserve', texte: 'Il faut un objet commun.' });
    expect([posteEpingle(nu, activitiesFor('voyage', ferme), ferme), defaultTravelRole(nu, activitiesFor('voyage', ferme), ferme), stageAssignmentFromRoles([nu], activitiesFor('voyage', ferme), ferme)]).toEqual([undefined, 'fourrage', { C: { activityId: 'fourrage' } }]);
  });

  it('avec l’objet : l’Activité est ouverte, épinglée et inférée', () => {
    const arme = chasseur(OUTIL);
    expect(refusCandidatActivite(arme, chasse, ferme)).toBeUndefined();
    expect([posteEpingle(arme, activitiesFor('voyage', ferme), ferme), defaultTravelRole(arme, activitiesFor('voyage', ferme), ferme)]).toEqual([{ activityId: 'chasse' }, 'chasse']);
  });
});

describe('statusIncomeMax (Réputation, LDB 23 l.226-232 — « le maximum de vos revenus standards »)', () => {
  it('Bronze : 2d10 sous de cuivre par Standing → max 20 × Standing', () => {
    expect(toBrass(statusIncomeMax('bronze', 4))).toBe(80);
  });
  it('Argent : 1d10 pistoles par Standing → max 10 pa × Standing', () => {
    expect(toBrass(statusIncomeMax('argent', 2))).toBe(20 * 12);
  });
  it('Or : 1 couronne d’or FIXE par Standing (pas de dé)', () => {
    expect(statusIncomeMax('or', 3).gold).toBe(3);
  });
});
