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
import { projeterLesEtats } from './conditions';
import { describe, it, expect } from 'vitest';
import type { RNG } from './dice';
import { toBrass, priceToMoney } from './money';
import { AVAILABILITIES, type Combatant } from './types';
import { parseRefKey } from './careerSlots';
import {
  activityById,
  coteDeLOuvrage,
  entrainementOptions,
  cleDEntrainement,
  libelleDEntrainement,
  bankWithdrawOutcome,
  seuilDePerteBancaire,
  statusIncome,
  activitiesFor,
  aggregateActivityOutcomes,
  type TravelActivityResult,
  defaultTravelRole,
  posteEpingle,
  refusCandidatActivite,
  stageAssignmentFromRoles,
  matchOutcomes,
  matchBattleOutcomes,
  activityAvailableAt,
  type ActivityDef,
  craftSpecOf,
  craftCatalog,
  cleDuTalentAApprendre,
  learnableTalents,
  learnOptionOf,
  orderBlockOf,
  orderCatalog,
  metiersAppris,
} from './activities';
import { schema as activitesSchema } from '../data/schemas/defs/activities';
import { parserSousCatalogue } from '../data/schemas/catalogue/references';
import { collectionDuCatalogue, entreeDe } from '../data/schemas/catalogue/catalogue';
import { qualitesDArtisanat } from '../data/schemas/catalogue/objets';
import { skillInstanceLabel } from '../data/schemas/catalogue/libelles';
import {
  ARTISANAT_DE_TEST,
  catalogueDeTest,
  idDeFixtureSousCatalogue,
  livreDe,
  REGLES_DES_FLUX,
  type LivreDeTest,
} from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { combattantDeTest, type SurchargeDeCombattant } from './combattantDeTest.testkit';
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
  ({ id, type: 'talents', label: `Talent ${id}`, max: 3, test: null, specs: [], source, ...extra });
const competence = (id: string, characteristic: CompetenceDeTest['characteristic'], acces: CompetenceDeTest['acces'], extra: Partial<CompetenceDeTest> = {}): CompetenceDeTest =>
  ({ id, type: 'skills', label: `Compétence ${id}`, characteristic, acces, specs: [], source, ...extra });
const vide = catalogueDeTest({});
const CARRIERE = idDeFixtureSousCatalogue('career', 'carriere-de-test', undefined, vide);
const cat = catalogueDeTest({
  regles: {},
  'reglesOptionnelles.json': REGLES_DES_FLUX,
  'books.json': [
    { id: 'livre-de-test', type: 'books', label: 'Livre de test', abbr: 'T', language: 'VF', folder: null },
    { id: 'livre-4e', type: 'books', label: 'Cœur 4e', abbr: 'T4', language: 'VF', folder: null, coeur: '4e' },
    { id: 'livre-5e', type: 'books', label: 'Cœur 5e', abbr: 'T5', language: 'VF', folder: null, coeur: '5e' },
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
    id: `${CARRIERE}-1`, type: 'careerLevels', label: 'Niveau 1', career: { id: CARRIERE }, level: 1,
    skills: [{ id: 'competence-de-carriere' }], talents: [{ id: 'talent-de-carriere' }], trappings: [],
    characteristics: ['capacite-de-combat', 'endurance', 'force-mentale'], status: { tier: 'bronze', standing: 1 }, source,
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
  'regles.json': [ARTISANAT_DE_TEST.bareme],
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
    { id: 'guet', type: 'activities', label: 'Guet', icon: 'navigation/activite', contexts: ['voyage'], tests: [{ skill: { id: 'perception' }, difficulty: 'intermediaire' }], failExtenue: true, stageOutcome: 'noSurprise', source },
    { id: 'fourrage', type: 'activities', label: 'Fourrage', icon: 'navigation/activite', contexts: ['voyage'], tests: [{ skill: { id: 'survie' }, difficulty: 'intermediaire' }], failExtenue: true, resolver: 'forage', fourrage: 'recherche', source },
    { id: 'repos', type: 'activities', label: 'Repos', icon: 'navigation/activite', contexts: ['voyage'], stageOutcome: 'countsAsRest', source },
    { id: 'pratique', type: 'activities', label: 'Pratique', icon: 'navigation/activite', contexts: ['voyage'], freeSkill: [{ id: 'perception' }], failExtenue: true, source },
    { id: 'artisanat', type: 'activities', label: 'Artisanat', icon: 'navigation/activite', contexts: ['interlude'], tests: [{ skill: { id: 'metier' }, difficulty: 'intermediaire' }], extended: ARTISANAT_DE_TEST.extended, source },
    { id: 'artisanat-de-survie', type: 'activities', label: 'Artisanat de survie', icon: 'navigation/activite', contexts: ['interlude'], tests: [{ skill: { id: 'survie' }, difficulty: 'intermediaire' }], extended: ARTISANAT_DE_TEST.extended, source },
  ],
});

function seq(values: number[]): RNG {
  return desEnSuite(values, { ensuite: 1 });
}

/** Héros au modèle de progression par défaut (`'4e'`), dans la carrière déclarée. */
const heros = (over: SurchargeDeCombattant = {}): Combatant =>
  combattantDeTest({ id: 'h', kind: 'heros', career: CARRIERE, careerLevel: 1, ...over });

describe('coteDeLOuvrage — Artisanat (LDB 23 l.68-85)', () => {
  const cote = (tier: 'bronze' | 'argent' | 'or', avail: (typeof AVAILABILITIES)[number], atouts: number, defauts: number, artisanat = activityById('artisanat', cat)!, catalogue = cat) =>
    coteDeLOuvrage(artisanat, { tier, avail }, [...Array<string>(atouts).fill('atout-d-objet'), ...Array<string>(defauts).fill('defaut-d-objet')], catalogue);
  it('gammes de prix : Bronze 5 / Argent 10 / Or 15 DR', () => {
    expect(cote('bronze', 'commune', 0, 0).dr).toBe(5);
    expect(cote('argent', 'commune', 0, 0).dr).toBe(10);
    expect(cote('or', 'commune', 0, 0).dr).toBe(15);
  });
  it('chaque Défaut ÷2 (avant Atouts), chaque Atout +5 après', () => {
    expect(cote('argent', 'commune', 0, 1).dr).toBe(5); // 10 ÷ 2
    expect(cote('argent', 'commune', 0, 2).dr).toBe(3); // 10 ÷ 4 → arrondi sup (min 1)
    expect(cote('argent', 'commune', 2, 0).dr).toBe(20); // 10 + 2×5
    expect(cote('argent', 'commune', 1, 1).dr).toBe(10); // (10 ÷ 2) + 5 — Atouts APRÈS Défauts
  });
  it('difficulté par Disponibilité (Commune +20 … Exotique −30)', () => {
    expect(cote('bronze', 'commune', 0, 0).difficulty).toBe('accessible');
    expect(cote('bronze', 'limitee', 0, 0).difficulty).toBe('intermediaire');
    expect(cote('bronze', 'rare', 0, 0).difficulty).toBe('complexe');
    expect(cote('bronze', 'exotique', 0, 0).difficulty).toBe('tresDifficile');
  });
  it('un autre barème, un autre pas ou un autre ordre des viviers donnent une autre cote, sans code', () => {
    const { bareme, extended } = ARTISANAT_DE_TEST;
    const autre = catalogueDeTest({ ...livreDe(cat), 'regles.json': [{ ...bareme, baremeDOuvrage: { dr: bareme.baremeDOuvrage.dr.map((e) => (e.echelon === 'argent' ? { ...e, dr: 12 } : e)), difficulte: { ...bareme.baremeDOuvrage.difficulte, rare: 'difficile' }, pctDuPrix: 50 } }] });
    expect(cote('argent', 'rare', 0, 0, undefined, autre)).toEqual({ dr: 12, difficulty: 'difficile' });
    expect(craftCatalog(activityById('artisanat', autre)!, autre).find((o) => o.id === 'objet-commun')).toMatchObject({ dr: 12, materialsBrass: 30 });
    const artisanat = activityById('artisanat', cat)!;
    const renverse = { ...artisanat, extended: { ouvrage: { ...extended.ouvrage, qualites: [{ vivier: 'atoutDObjet' as const, dr: 8 }, { vivier: 'defautDObjet' as const, moitie: true as const }] } } };
    expect(cote('argent', 'commune', 1, 1, renverse).dr).toBe(9); // (10 + 8) ÷ 2
  });
});

describe('extended.ouvrage — forme de la donnée', () => {
  const { ouvrage } = ARTISANAT_DE_TEST.extended;
  const refuses = (patch: object) => {
    const lu = parserSousCatalogue(activitesSchema, [{ ...entreeDe('activities', 'artisanat', cat), ...patch }], cat);
    return lu.success ? [] : [...new Set(lu.error.issues.map((i) => i.path.slice(1).join('.')))];
  };
  const visant = (...qualites: object[]) => refuses({ extended: { ouvrage: { ...ouvrage, qualites } } });
  it('l’ouvrage se fait sans résolveur, et veut un Test d’interlude', () => {
    expect(refuses({})).toEqual([]);
    expect(refuses({ extended: undefined })).toEqual([]);
    expect(refuses({ resolver: 'invention' })).toEqual(['resolver']);
    expect(refuses({ tests: undefined })).toEqual(['extended']);
    expect(refuses({ contexts: ['mer'] })).toEqual(['extended']);
  });
  it('un vivier ne se déclare qu’une fois, et ajoute ou diminue, jamais les deux', () => {
    expect(visant({ vivier: 'atoutDObjet', dr: 5 }, { vivier: 'defautDObjet', moitie: true })).toEqual([]);
    expect(visant({ vivier: 'atoutDObjet' }, { vivier: 'atoutDObjet', dr: 5 })).not.toEqual([]);
    expect(visant({ vivier: 'atoutDObjet', dr: 5, moitie: true })).not.toEqual([]);
  });
  it('un objet possédé, et lui seul, se cote à la rune visée, aux DR de sa fiche', () => {
    const possede = { objet: 'possede', cote: { par: 'entree', difficulte: { ordinaire: 'intermediaire', majeure: 'difficile' } }, qualites: [{ vivier: 'rune' }] };
    const declarant = (patch: object) => refuses({ extended: { ouvrage: { ...possede, ...patch } } });
    expect([declarant({}), declarant({ outilsDe: { id: 'metier' } })]).toEqual([[], []]);
    for (const patch of [
      { objet: 'catalogue' }, { cote: ouvrage.cote }, { cote: { ...possede.cote, bareme: ouvrage.cote.bareme } }, { cote: { par: 'entree' } },
      { qualites: [] }, { qualites: [{ vivier: 'atoutDObjet' }] }, { qualites: [{ vivier: 'rune', dr: 5 }] }, { qualites: [{ vivier: 'rune', moitie: true }] },
    ]) expect(declarant(patch), JSON.stringify(patch)).not.toEqual([]);
    expect(visant({ vivier: 'rune' })).not.toEqual([]);
  });
});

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

describe('bankWithdrawOutcome — Opérations bancaires (LDB 23 l.157-159)', () => {
  it('invest : d100 ≤ Indice → faillite ; sinon capital + intérêts', () => {
    expect(bankWithdrawOutcome('investir', 6, 6)).toBe('perdu');
    expect(bankWithdrawOutcome('investir', 6, 7)).toBe('recu');
  });
  it('planque : d100 ≤ 10 → découverte ; pas d’intérêts', () => {
    expect(bankWithdrawOutcome('planque', 0, 10)).toBe('perdu');
    expect(bankWithdrawOutcome('planque', 0, 11)).toBe('recu');
  });
  it('planque liée à une Carte marine (MDG 15 l.292) : seuil de découverte 50 au lieu de 10', () => {
    expect(bankWithdrawOutcome('planque', 50, 50)).toBe('perdu');
    expect(bankWithdrawOutcome('planque', 50, 51)).toBe('recu');
  });
});

describe('seuilDePerteBancaire — le seuil affiché est celui du jet (LDB 23 l.168-170)', () => {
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
    expect(spec).toEqual({ tier: 'argent', avail: 'commune', priceBrass: 16 * 12 });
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

  it('le catalogue d’Artisanat liste les objets chiffrés d’une des 4 classes, avec cible de Test (LDB 23 l.76)', () => {
    const fabricables = craftCatalog(activityById('artisanat', cat)!, cat);
    expect(fabricables.map((o) => o.id).sort()).toEqual(['objet-commun', 'objet-exotique']);
    for (const o of fabricables) {
      expect(o.priceBrass).toBeGreaterThan(0);
      expect(o.dr).toBeGreaterThanOrEqual(1);
      expect(o.materialsBrass, 'un quart du prix').toBe(Math.floor(o.priceBrass! / 4));
    }
  });
  it('Passer commande : la marchandise chiffrée que les boutiques ne tiennent pas, Exotique ou sans Disponibilité (LDB 23 l.180 ; LDB 59 l.21 ; VDM 12 l.42)', () => {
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

describe('learnableTalents — « un Talent en dehors de votre Carrière » (ch.23 l.59)', () => {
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
  it('metiersAppris : les Compétences avancées que nomme un Test de l’Activité, toute Spécialisation couverte (LDB 23 l.76)', () => {
    const h = heros();
    const artisanat = entreeDe('activities', 'artisanat', cat)!;
    expect(metiersAppris(h, artisanat)).toEqual([]);
    h.skills.push({ id: 'survie', characteristic: 'intelligence', advances: 3 }, { id: 'metier', spec: 'forgeron', characteristic: 'dexterite', advances: 5 });
    expect(metiersAppris(h, artisanat).map((m) => skillInstanceLabel(m, cat))).toEqual(['Métier (Forgeron)']);
    expect(metiersAppris(h, entreeDe('activities', 'artisanat-de-survie', cat)!).map((m) => m.id), 'la Compétence vient de la donnée de l’Activité').toEqual(['survie']);
  });
});

describe('postes d’Étape : agrégation des issues (EDOC 8 l.131)', () => {
  it('agrégation : porte (1 succès suffit) / répartition (DR par test) / Test étendu (jets ordonnés)', () => {
    const mkRes = (o: Partial<TravelActivityResult>): TravelActivityResult =>
      ({ activityId: 'x', actorId: 'h', sl: 0, success: true, ops: [], extenue: false, ...o });
    const agg = aggregateActivityOutcomes([
      mkRes({ actorId: 'a', success: true, stageOutcome: 'suppressExposure' }),
      mkRes({ actorId: 'b', success: false, stageOutcome: 'suppressExposure' }), // échec : pas de porte
      mkRes({ actorId: 'e', success: true, sl: 3, stageOutcome: 'campCare' }),
      mkRes({ actorId: 'f', success: true, sl: 2, stageOutcome: 'campCare' }),
      mkRes({ actorId: 'j', success: true, sl: 0, stageOutcome: 'campCare' }),
      mkRes({ actorId: 'm', success: true, sl: 0, stageOutcome: 'campCare', camp: { drOffert: 1, soigne: false } }), // LSS 36 l.27
      mkRes({ actorId: 'k', success: false, sl: -1, stageOutcome: 'campCare' }),
      mkRes({ actorId: 'g', roll: 90, success: false, sl: -1, stageOutcome: 'mapMade' }),
      mkRes({ actorId: 'i', roll: 10, success: true, sl: 2, stageOutcome: 'mapMade' }),
    ]);
    expect(agg.gates).toEqual(['suppressExposure']); // une seule porte, malgré l'échec de b
    expect(agg.aRepartir).toEqual({ campCare: [{ actorId: 'e', sl: 3 }, { actorId: 'f', sl: 2 }, { actorId: 'm', sl: 1, camp: { drOffert: 1, soigne: false } }] });
    expect(agg.etendus).toEqual({ mapMade: [{ actorId: 'g', activityId: 'x', success: false, sl: -1, roll: 90 }, { actorId: 'i', activityId: 'x', success: true, sl: 2, roll: 10 }] }); // Test étendu : chaque jet, dans l'ordre, avec son auteur (LDB 12 l.174)
  });
});


describe('rôle de marche persistant (travelRole) — « les mêmes au même poste »', () => {
  const mk = (id: string) => heros({ id });

  it('defaultTravelRole : poste où la meilleure compétence du héros est la plus haute', () => {
    const guetteur = mk('G');
    guetteur.skills.push({ id: 'perception', characteristic: 'initiative', advances: 80 });
    expect(defaultTravelRole(guetteur, cat)).toBe('guet');
    const survivant = mk('S');
    survivant.skills.push({ id: 'survie', characteristic: 'intelligence', advances: 80 });
    expect(defaultTravelRole(survivant, cat)).toBe('fourrage');
  });

  // EDOC 8 l.131 ; LDB 09 l.30 ; #2588.
  it('defaultTravelRole : un héros qui ne peut tenter aucun poste n’en reçoit aucun d’office', () => {
    const ko = mk('K');
    ko.skills.push({ id: 'perception', characteristic: 'initiative', advances: 80 });
    projeterLesEtats(ko, [...ko.conditions, { id: 'inconscient', value: 1 }]);
    expect(defaultTravelRole(ko, cat)).toBeNull();
    expect(stageAssignmentFromRoles([ko], cat)).toEqual({});
  });

  it("l'assignation d'Étape est initialisée depuis les rôles (0 clic) ; travelRole épinglé prime", () => {
    const a = mk('A'), b = mk('B');
    a.skills.push({ id: 'perception', characteristic: 'initiative', advances: 80 });
    b.travelRole = { activityId: 'repos' }; // épinglé par le joueur → prime sur l'inférence
    const asg = stageAssignmentFromRoles([a, b], cat);
    expect(asg[a.id].activityId).toBe('guet'); // inféré
    expect(asg[b.id].activityId).toBe('repos'); // épinglé
  });

  it('le rôle persistant se répète : même assignation à chaque Étape sans ré-saisie', () => {
    const a = mk('A'); a.travelRole = { activityId: 'fourrage' };
    const s1 = stageAssignmentFromRoles([a], cat);
    const s2 = stageAssignmentFromRoles([a], cat); // « étape suivante » : aucun nouveau choix
    expect(s2).toEqual(s1);
    expect(s1[a.id].activityId).toBe('fourrage');
  });

  it('un poste à compétence libre sans compétence nommée n’est pas tenu (EDOC 8 l.172)', () => {
    const a = mk('A'); a.travelRole = { activityId: 'pratique' };
    a.skills.push({ id: 'perception', characteristic: 'initiative', advances: 80 });
    expect(stageAssignmentFromRoles([a], cat)[a.id].activityId).toBe('guet');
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
  const avec = (outcomes: NonNullable<ActivityDef['outcomes']>) => ({ outcomes }) as ActivityDef;
  const notes = (def: ActivityDef, res: Parameters<typeof matchOutcomes>[1]) => matchOutcomes(def, res, cat).map((b) => b.note);
  const paliers = avec([
    { on: 'reussite', minSL: 4, note: 'grand' },
    { on: 'reussite', maxSL: 3, note: 'petit' },
    { on: 'echec', note: 'echec' },
    { on: 'maladresse', note: 'maladresse' },
  ]);

  it('les bornes `minSL`/`maxSL` d’une réussite départagent ses bandes', () => {
    expect(notes(paliers, de(42, true, 2))).toEqual(['petit']);
    expect(notes(paliers, de(42, true, 4))).toEqual(['grand']);
  });

  it('une Maladresse prend sa bande « à la place » de celle de l’échec', () => {
    expect(notes(paliers, de(42, false, -1))).toEqual(['echec']);
    expect(notes(paliers, de(44, false, -1))).toEqual(['maladresse']);
  });

  it('bandes ±0 : « +0 à +1 » réussit, « −0 à −1 » échoue — distinguées par `on`', () => {
    const zero = avec([{ on: 'reussite', minSL: 0, maxSL: 1, note: 'ok' }, { on: 'echec', minSL: -1, maxSL: 0, note: 'ko' }]);
    expect(notes(zero, de(42, true, 0))).toEqual(['ok']);
    expect(notes(zero, de(42, false, 0))).toEqual(['ko']);
  });

  it('Maladresse SANS bande fumble déclarée = échec ordinaire', () => {
    const sansMaladresse = avec([{ on: 'echec', note: 'echec' }]);
    expect(notes(sansMaladresse, de(44, false, -1))).toEqual(['echec']);
  });
});

describe('matchOutcomes — bandes `palier` et `jet`', () => {
  const avec = (outcomes: NonNullable<ActivityDef['outcomes']>) => ({ outcomes }) as ActivityDef;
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

  it('le schéma refuse une bande à `palier` et `minSL`', () => {
    const doc = collectionDuCatalogue('activities', cat).map((a, i) => (i === 0 ? { ...a, outcomes: [{ palier: 'impressionnant', minSL: 4 }] } : a));
    const r = parserSousCatalogue(activitesSchema, doc, cat);
    expect(r.error?.issues).toEqual([expect.objectContaining({ path: [expect.any(Number), 'outcomes', 0, 'palier'] })]);
  });
});

describe('activityAvailableAt — gate géographique `where`', () => {
  it('une Activité à `where` ne s’offre qu’à ses lieux ; sans `where`, partout', () => {
    const situee = { where: ['lieu-a'] } as ActivityDef;
    expect(activityAvailableAt(situee, 'lieu-a')).toBe(true);
    expect(activityAvailableAt(situee, 'lieu-b')).toBe(false);
    expect(activityAvailableAt(situee, null)).toBe(false); // hors carte
    const partout = {} as ActivityDef;
    expect(activityAvailableAt(partout, null)).toBe(true);
    expect(activityAvailableAt(partout, 'lieu-b')).toBe(true);
  });
});

describe('entrainementOptions — Compétences/Caractéristiques HORS carrière seulement (LDB 23 l.130-136)', () => {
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

describe('schéma des Activités de fourrage et de l’accès d’une Activité de voyage (LDB 09 l.562-564 ; EDOC 08 l.145)', () => {
  const enjeu = [{ genre: 'reussite' as const, titre: 'Réussite', effet: 'de quoi manger.' }];
  const survie = { skill: { id: 'survie' }, difficulty: 'intermediaire' as const };
  const chasse = {
    id: 'chasse', type: 'activities', label: 'Chasse', icon: 'navigation/activite', contexts: ['voyage'], tests: [survie],
    resolver: 'forage', fourrage: 'chasse', stake: enjeu, stakeForm: 'descripteur', source,
    when: { kind: 'any', of: [{ kind: 'hasItem', objet: { id: 'objet-commun' } }, { kind: 'not', of: { kind: 'all', of: [{ kind: 'hasItem', objet: { id: 'objet-exotique' } }] } }] },
    refus: { texte: 'Il faut un objet commun.' },
    variants: [{ when: { coeur: '5e' }, tests: [{ ...survie, difficulty: 'accessible' }], stake: enjeu }],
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

  it('la méthode est exigée par le résolveur de fourrage, et lui est réservée', () => {
    expect(refuses({ fourrage: undefined })).toEqual(['fourrage']);
    expect(refuses({ resolver: undefined })).toEqual(['fourrage']);
    expect(refuses({ fourrage: 'cueillette' })).toEqual(['fourrage']);
  });

  it('en voyage, l’accès ne lit que ce que porte le héros ; ailleurs, l’algèbre reste entière', () => {
    const drapeau = { kind: 'flag', expr: 'ouvert' };
    expect(refuses({ when: drapeau })).toEqual(['when']);
    expect(refuses({ when: { kind: 'any', of: [{ kind: 'hasItem', objet: { id: 'objet-commun' } }, { kind: 'not', of: drapeau }] } })).toEqual(['when']);
    expect(refuses({ when: { kind: 'hasItem', objet: { id: 'objet-commun' }, portee: 'compagnie' } })).toEqual(['when']);
    expect(refuses({ when: { kind: 'hasItem', objet: { id: 'objet-commun' }, duTrajet: true } })).toEqual(['when']);
    expect(refuses({ when: drapeau, contexts: ['interlude'] })).toEqual([]);
    expect(refuses({ refus: undefined }), 'un accès fermable dit pourquoi').toEqual(['refus']);
  });

  it('les affinages du Test et de l’enjeu couvrent les variantes', () => {
    const variante = (champs: Record<string, unknown>) => ({ variants: [{ when: { coeur: '5e' }, ...champs }] });
    expect(refuses(variante({ tests: [{ ...survie, characteristic: 'force' }] }))).toEqual(['variants.0.tests.0.characteristic']);
    expect(refuses(variante({ tests: [{ difficulty: 'accessible' }] }))).toEqual(['variants.0.tests.0.skill']);
    expect(refuses({ stake: undefined, stakeForm: undefined })).toEqual(['']);
    expect(refuses({ tests: undefined, difficulty: 'intermediaire' })).toEqual(['difficulty']);
    expect(refuses(variante({ fourrage: 'recherche' })), 'une variante ne republie pas la méthode').toEqual(['variants.0']);
  });
});

describe('l’accès réservé d’une Activité de voyage, lu sur le héros seul', () => {
  const ferme = catalogueDeTest({
    ...livreDe(cat),
    'activities.json': [
      { id: 'chasse', type: 'activities', label: 'Chasse', icon: 'navigation/activite', contexts: ['voyage'], tests: [{ skill: { id: 'survie' }, difficulty: 'intermediaire' }], failExtenue: true, resolver: 'forage', fourrage: 'chasse',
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
    expect([posteEpingle(nu, ferme), defaultTravelRole(nu, ferme), stageAssignmentFromRoles([nu], ferme)]).toEqual([undefined, 'fourrage', { C: { activityId: 'fourrage' } }]);
  });

  it('avec l’objet : l’Activité est ouverte, épinglée et inférée', () => {
    const arme = chasseur(OUTIL);
    expect(refusCandidatActivite(arme, chasse, ferme)).toBeUndefined();
    expect([posteEpingle(arme, ferme), defaultTravelRole(arme, ferme)]).toEqual([{ activityId: 'chasse' }, 'chasse']);
  });
});
