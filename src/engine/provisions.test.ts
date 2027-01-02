import { hungerCharPenalties, thirstCharPenalties } from './passifsDePrivation';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { elanFixe } from './elan.testkit';
import { entreeDeFait, faitDePossession, faitDePrivation, faitsDe, objetPossede } from './faits';
import { idsDeTest } from './idsDeTest.testkit';
import { describe, it, expect } from 'vitest';
import { catalogueDu } from './catalogueDu';
import { fixtureText } from '../i18n/fixtureText';
import {
  catalogueDeTest, REGLES_DE_FAIM_ET_SOIF, REGLES_DE_GUERISON, REGLES_DES_FLUX, livreDe, type LivreDeTest,
} from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { itemFromTrappingById } from './items/gabarit';
import { Characteristics, Combatant, ItemInstance, type UpkeepDeferTest } from './types';
import { makeRNG, RNG } from './dice';
import {
  dailyFoodUpkeep,
  fourrageDeLEtape,
  rationsDuSac,
  rationsDeLaCale,
  isStarving,
  rationCount,
  dailyWaterUpkeep,
  isThirsty,
  isDeprived,
  feedFromMeal,
  lotPerime,
  joursALaTable,
  mangerLaCale,
  manquesDeVivres,
  vivrePerissable,
  donnerLesRations,
  joursDeVivres,
  entamerLesVivresAssures,
  etapesAssurees,
  noterLeRepas,
  lassitudeDuJour,
} from './provisions';
import { applyOps } from './ops';
import { opSansObjet } from './ops/sansObjet';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { jourDEau, jourDeVivres, testDePrivation } from './privation.testkit';
import type { Id } from '../data/schemas/grammaire/ref';
import { isRation } from './items/inventaire';
import { lotsDeCale } from './caleDeTest.testkit';
import { effectiveChar, poserLesBlessures } from './characteristics';
import { blessuresDeBase, blessuresSurLeProfil } from './combattantDeTest.testkit';
import { refDeRegle } from './reglesChiffrees';
import { needsRecoveryRoll, nuitDuDormeur } from './rest';
import { stacks } from './pionsDEtat';
import { poserLEtat } from './poseDesEtats';
import { deSelonLaPlage } from './dice.testkit';
import { nomDe } from './nom';
import { MINUTES_PER_DAY } from './clock';
import { fabriqueLocale } from './fabriqueDId';
import { poserLInventaire } from './items/pose';
import { idDeMaladie } from './maladie.testkit';

const RATION = 'ration';
const SOUPE = 'ration-soupe-chou-fermente' as Id<'trapping'>;
const FRAIS = 'nourriture-courses-journee' as Id<'trapping'>;
const BISCUITS = 'ration-biscuits-de-mer' as Id<'trapping'>;
const PEREMPTION = 'mer-vivres-frais-peremption-jours';
const source = { book: 'livre-de-base', page: 1 } as const;
const livreDeNavigation = catalogueDu({})['sea-navigation.json']!;

type VivreDuBanc = NonNullable<LivreDeTest['trappings.json']>[number];
const vivre = (id: string, label: string, capabilities?: VivreDuBanc['capabilities']): VivreDuBanc => ({
  id, type: 'trappings', accord: 'masculin', label, categorie: 'trapping', subType: null, enc: 0,
  availability: null, price: null, qualities: [], capabilities, source,
});

function catalogueDeProvisions(jours = 7, biscuitsPerissables = false) {
  return catalogueDeTest({
    'regles.json': [...REGLES_DE_GUERISON, ...REGLES_DE_FAIM_ET_SOIF],
    'talents.json': [{ id: 'brouet', type: 'talents', label: 'Brouet du banc', source, max: 1, specs: [], passive: [{ op: 'subsisterAvecPeu' }] }],
    'trappings.json': [
      vivre(RATION, 'Ration du banc', { isRations: true }),
      vivre('grimoire', 'Livre du banc'),
      vivre(FRAIS, 'Vivres frais du banc'),
      vivre(SOUPE, 'Soupe du banc', { isRations: true, scurvyGuard: true }),
      vivre(BISCUITS, 'Biscuits du banc', { isRations: !biscuitsPerissables }),
    ],
    'traits.json': [{ id: 'sans-faim', type: 'traits', label: 'Sans faim du banc', passive: [{ op: 'noHunger' }], source }, { id: 'ogre', type: 'traits', label: 'Ogre du banc', capabilities: { consumptionFactor: 2 }, source }],
    'skills.json': [{ id: 'resistance', type: 'skills', label: 'Résistance', characteristic: 'endurance', acces: 'base', source }],
    'etats.json': [
      {
        id: 'extenue', type: 'etats', label: 'Exténué', marqueCouleur: '#aa1100',
        perStack: true, passive: [{ op: 'testMod', amount: -10 }], source,
      },
      ...['hemorragique', 'empoisonne', 'a-terre', 'munition-logee'].map((id) => ({ id, type: 'etats' as const, label: id, marqueCouleur: '#aa1100', source })),
    ],
    'sea-navigation.json': {
      ...livreDeNavigation,
      longsVoyages: {
        ...livreDeNavigation.longsVoyages,
        vivresDeCale: [FRAIS, SOUPE, BISCUITS].map((id) => ({ id })),
      },
    },
    'reglesOptionnelles.json': [...REGLES_DES_FLUX, {
      id: PEREMPTION, type: 'reglesOptionnelles', label: 'Péremption des vivres du banc',
      group: 'Voyage', kind: 'param', default: 7, min: 1, max: 30, citation: 'MDG 76 l.5',
    }],
    regles: { [PEREMPTION]: jours },
  });
}

const catalogue = catalogueDeProvisions();

const chars = (E = 30): Characteristics => ({
  'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: E, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30,
});

const ration = (uid: string): ItemInstance => ({ ...itemFromTrappingById(RATION, idsDeTest, undefined, undefined, catalogue)!, uid });

function hero(opts: { endurance?: number; rations?: number; brouet?: boolean; traits?: { id: string }[] } = {}): Combatant {
  return blessuresSurLeProfil({
    id: 'h', label: 'Gunnar', camp: 'groupe',
    characteristics: chars(opts.endurance),
    wounds: blessuresDeBase(12), advantage: elanFixe(0), conditions: [],
    weapons: [], armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 },
    items: Array.from({ length: opts.rations ?? 0 }, (_, i) => ration(`r${i}`)),
    skills: [], talents: opts.brouet ? [{ talentId: 'brouet', times: 1 }] : [], movement: 4,
    ...(opts.traits ? { traits: opts.traits } : {}),
  });
}

/** RNG forcé : d100 → toujours `roll` (échec/réussite déterministe), d10 → 10. */
const fixed = (roll: number): RNG => deSelonLaPlage((_min, max) => (max === 100 ? roll : max));

describe('donnerLesRations — une par une au membre qui en a le moins, sans plafond (LDB 09 l.552, l.556-558)', () => {
  it('3 rations pour 2 héros sans ration : 2 au premier, 1 au second', () => {
    const a = { ...hero(), id: 'a' };
    const b = { ...hero(), id: 'b' };
    const dons = faitsDe(donnerLesRations([a, b], 3, fabriqueLocale('don'), catalogueDu({}), { libelle: fixtureText('Fourrage') }));
    expect(dons.map((f) => [f.genre, f.cible, f.valeur]), 'un fait de possession par receveur').toEqual([['possession', 'a', 2], ['possession', 'b', 1]]);
    expect([rationCount(a), rationCount(b)]).toEqual([2, 1]);
  });

  it('la ration va d’abord au membre qui en porte le moins', () => {
    const riche = { ...hero({ rations: 2 }), id: 'riche' };
    const pauvre = { ...hero(), id: 'pauvre' };
    donnerLesRations([riche, pauvre], 3, fabriqueLocale('don'), catalogueDu({}), { libelle: fixtureText('Fourrage') });
    expect([rationCount(riche), rationCount(pauvre)]).toEqual([3, 2]);
  });
});

describe('la table du groupe (LDB 18 l.336 ; MyEdO/game#7827)', () => {
  const [riche, pauvre] = [() => ({ ...hero({ rations: 5 }), id: 'riche' }), () => ({ ...hero(), id: 'pauvre' })];

  it('le sac trop plein sert les autres d’abord : le manque ne compte que ce que nul ne porte', () => {
    const table = [riche(), pauvre()];
    expect([...manquesDeVivres(table, 2, catalogue)]).toEqual([]);
    expect([...manquesDeVivres(table, 4, catalogue)].map(([h, n]) => [h.id, n])).toEqual([['pauvre', 3]]);
    expect(joursALaTable(table, catalogue)).toBe(2);
    expect(joursALaTable(table, catalogue, new Set(['riche'])), 'le riche nourri sans ration, son sac reste à la table').toBe(5);
  });

  it('un paquet de rations compte chacune de ses unités, et se mange unité par unité', () => {
    const h = { ...hero(), items: [{ ...ration('paquet'), qty: 3 }] };
    expect([rationCount(h), joursALaTable([h], catalogue)]).toEqual([3, 3]);
    jourDeVivres(h, rationsDuSac(h), 30, makeRNG(1), catalogue);
    expect(rationCount(h)).toBe(2);
  });

  it('nul vivant qui ait faim : la table tient sans fin', () => {
    expect([joursALaTable([], catalogue), joursALaTable([{ ...pauvre(), dead: true }], catalogue)]).toEqual([Infinity, Infinity]);
  });
});

describe('dailyFoodUpkeep — rations (LDB 66 l.20) et faim (LDB 18 l.340)', () => {
  it('le corpus livré donne à la ration le libellé du livre (LDB 66 l.20)', () => {
    const stock = itemFromTrappingById(RATION, idsDeTest, undefined, undefined, catalogueDu({}));
    expect(stock?.label).toBe('Vivres, 1 jour');
  });

  it('consomme 1 ration/jour ; nourri = pas de faim', () => {
    const c = hero({ rations: 2 });
    const r = jourDeVivres(c, rationsDuSac(c), 30, makeRNG(1), catalogue);
    expect(r.ate).toBe(true);
    expect(r.rationConsumed).toBe(true);
    expect(rationCount(c)).toBe(1);
    expect(isStarving(c)).toBe(false);
  });

  it('le fourrage de l’Étape nourrit chaque jour : ses rations d’abord, jamais celles du départ (Lustria 83 l.76)', () => {
    const c = hero({ rations: 2 });
    const [depart, fourrage] = c.items!.filter((i) => i.trappingId === RATION).map((i) => i.uid);
    for (let jour = 0; jour < 3; jour++) expect(jourDeVivres(c, fourrageDeLEtape(c, [fourrage], catalogueDuProcessus()), 30, makeRNG(1), catalogue).ate).toBe(true);
    expect(c.items!.map((i) => i.uid)).toEqual([depart]);
  });

  it('le repas pris au sac se dit EXACTEMENT par la ration perdue, sous la Faim et la Soif ; un ogre en dit deux (ADE II 12 l.106)', () => {
    const faim = { entite: { kind: 'regle', id: 'faim-et-soif' } } as const;
    const c = hero({ rations: 2 });
    const vivre = objetPossede(c.items![0]);
    expect(jourDeVivres(c, rationsDuSac(c), 30, makeRNG(1), catalogue).vivres).toEqual([entreeDeFait(c, faitDePossession(c, vivre, -1), faim)]);
    const ogre = hero({ rations: 2, traits: [{ id: 'ogre' }] });
    expect(jourDeVivres(ogre, rationsDuSac(ogre), 30, makeRNG(1), catalogue).vivres).toEqual([entreeDeFait(ogre, faitDePossession(ogre, vivre, -2), faim)]);
  });

  it('#513 — ogre (ADE II 12 l.106) : consomme 2 rations/jour, insuffisant si une seule dispo', () => {
    const c = hero({ rations: 2, traits: [{ id: 'ogre' }] });
    const r = jourDeVivres(c, rationsDuSac(c), 30, makeRNG(1), catalogue);
    expect(r.ate).toBe(true);
    expect(rationCount(c)).toBe(0); // les 2 rations consommées d'un coup
    const c2 = hero({ rations: 1, traits: [{ id: 'ogre' }] });
    const r2 = jourDeVivres(c2, rationsDuSac(c2), 30, fixed(95), catalogue);
    expect(r2.ate).toBe(false); // 1 ration ne suffit pas à un ogre (facteur ×2)
    expect(rationCount(c2)).toBe(1); // rien consommé faute du compte
  });

  it('Graisse de la terre (noHunger) : exempte de la Faim — aucune ration consommée, faim purgée', () => {
    const c = hero({ rations: 0 });
    c.hunger = { days: 3, tests: 2, failures: 1 }; // affamé avant le Sort
    c.activeEffects = [{ label: 'Graisse de la terre', bonus: 0, duration: { scale: 'permanent' }, noHunger: true }];
    const r = jourDeVivres(c, rationsDuSac(c), 30, fixed(95), catalogue);
    expect(r.ate).toBe(true);
    expect(r.rationConsumed).toBe(false); // rien à consommer (sustentation magique)
    expect(r.damage).toBe(0);
    expect(isStarving(c)).toBe(false); // compteurs de faim purgés
  });

  it('un porteur dont le passif d’un Trait porte `noHunger` ne connaît ni la Faim ni la Soif, et ses vivres ne s’entament pas (LDB 85 l.241 ; CRB 115 l.358)', () => {
    const c = hero({ rations: 1, traits: [{ id: 'sans-faim' }] });
    c.hunger = { days: 3, tests: 2, failures: 1 };
    c.thirst = { days: 1, tests: 1, failures: 1 };
    expect(joursDeVivres(c, catalogue)).toBe(Infinity);
    expect(jourDeVivres(c, rationsDuSac(c), 30, fixed(95), catalogue)).toMatchObject({ ate: true, rationConsumed: false, damage: 0 });
    expect(jourDEau(c, false, 30, fixed(95), catalogue)).toMatchObject({ drank: true, damage: 0 });
    expect([rationCount(c), isDeprived(c)]).toEqual([1, false]);
  });

  it('sans nourriture : Test de Résistance tous les 2 jours seulement', () => {
    const c = hero({ rations: 0 });
    const d1 = jourDeVivres(c, rationsDuSac(c), 30, fixed(95), catalogue);
    expect(d1.log).toEqual([]); // jour 1 : pas encore de Test
    expect(isStarving(c)).toBe(true);
    const d2 = jourDeVivres(c, rationsDuSac(c), 30, fixed(95), catalogue);
    expect([d1.test, d2.test]).toEqual([undefined, { besoin: 'faim', cible: 30, reussi: false }]);
  });

  it('un seul Test par Étape de sept jours, quand le trajet éprouve la faim par Étape (Lustria 83 l.119)', () => {
    const c = hero({ rations: 0 });
    const jours = Array.from({ length: 14 }, () => jourDeVivres(c, rationsDuSac(c), 30, fixed(95), catalogue, 7));
    expect(jours.flatMap((j, i) => (j.test ? [i + 1] : []))).toEqual([7, 14]);
  });

  it('1ᵉʳ échec → −10 F et E (effectiveChar) ; 2ᵉ échec → dégâts ignorant les PA (min 1) + −10 ailleurs', () => {
    const c = hero({ rations: 0, endurance: 30 });
    jourDeVivres(c, rationsDuSac(c), 30, fixed(95), catalogue); // j1
    jourDeVivres(c, rationsDuSac(c), 30, fixed(95), catalogue); // j2 : Test raté → 1ᵉʳ échec
    expect(c.hunger?.failures).toBe(1);
    expect(effectiveChar(c, 'force', catalogue)).toBe(20);
    expect(effectiveChar(c, 'endurance', catalogue)).toBe(20);
    expect(effectiveChar(c, 'agilite', catalogue)).toBe(30); // pas encore
    jourDeVivres(c, rationsDuSac(c), 30, fixed(95), catalogue); // j3
    const d4 = jourDeVivres(c, rationsDuSac(c), 30, fixed(95), catalogue); // j4 : 2ᵉ échec
    expect(c.hunger?.failures).toBe(2);
    expect(d4.damage).toBe(8); // d10 forcé à 10 − BE 2, l’Endurance déjà à 20 (LDB 18 l.340)
    expect(effectiveChar(c, 'agilite', catalogue)).toBe(20);
    expect(hungerCharPenalties(c, 'intelligence', catalogue)).toEqual([-10]);
  });

  it('les Tests sont de plus en plus difficiles : −10 par Test déjà tenté (LDB 18 l.336)', () => {
    const c = hero({ rations: 0 });
    jourDeVivres(c, rationsDuSac(c), 30, fixed(95), catalogue);
    const d2 = jourDeVivres(c, rationsDuSac(c), 30, fixed(95), catalogue); // 1ᵉʳ Test : cible 30
    expect(d2.test).toMatchObject({ besoin: 'faim', cible: 30 });
    jourDeVivres(c, rationsDuSac(c), 30, fixed(95), catalogue);
    const d4 = jourDeVivres(c, rationsDuSac(c), 30, fixed(95), catalogue); // 2ᵉ Test : cible 30 − 10 = 20
    expect(d4.test).toMatchObject({ besoin: 'faim', cible: 20 });
  });

  it('manger à nouveau efface compteurs et malus (choix documenté)', () => {
    const c = hero({ rations: 0 });
    jourDeVivres(c, rationsDuSac(c), 30, fixed(95), catalogue);
    jourDeVivres(c, rationsDuSac(c), 30, fixed(95), catalogue);
    expect(effectiveChar(c, 'force', catalogue)).toBe(20);
    const neuve = ration('r9');
    poserLInventaire(c, [...c.items!, neuve]);
    const r = jourDeVivres(c, rationsDuSac(c), 30, makeRNG(1), catalogue);
    expect(r.ate).toBe(true);
    expect(faitsDe([...r.vivres, ...r.log])).toEqual([faitDePossession(c, objetPossede(neuve), -1), faitDePrivation(c, 'faim', { valeur: -1 })]);
    expect(isStarving(c)).toBe(false);
    expect(effectiveChar(c, 'force', catalogue)).toBe(30);
  });

  it('Brouet (LDB 10 l.137) : 1 ration couvre 2 jours, Test de faim tous les 3 jours', () => {
    const c = hero({ rations: 1, brouet: true });
    const d1 = jourDeVivres(c, rationsDuSac(c), 30, makeRNG(1), catalogue);
    expect(d1.rationConsumed).toBe(true);
    const d2 = jourDeVivres(c, rationsDuSac(c), 30, makeRNG(1), catalogue); // jour « gratuit »
    expect(d2.ate).toBe(true);
    expect(d2.rationConsumed).toBe(false);
    // Puis plus rien : Test au 3ᵉ jour de jeûne (pas au 2ᵉ).
    jourDeVivres(c, rationsDuSac(c), 30, fixed(95), catalogue); // jeûne j1
    const j2 = jourDeVivres(c, rationsDuSac(c), 30, fixed(95), catalogue); // jeûne j2 : pas de Test
    expect(j2.log).toEqual([]);
    const j3 = jourDeVivres(c, rationsDuSac(c), 30, fixed(95), catalogue); // jeûne j3 : Test
    expect([j2.test, j3.test?.besoin]).toEqual([undefined, 'faim']);
  });

  it('isRation : capacité intrinsèque par-OBJET `isRations`, indépendante du libellé', () => {
    expect(isRation(ration('r'))).toBe(true);
    // Objet non-ration (autre trapping) et objet custom (sans trappingId) → false.
    expect(isRation(itemFromTrappingById('grimoire', idsDeTest, undefined, undefined, catalogue)!)).toBe(false);
    expect(isRation({})).toBe(false);
  });

  it('deferTest (cascade de nuit) : un Test de Faim DÛ est DIFFÉRÉ, pas roulé ici', () => {
    const c = hero({ rations: 0 });
    jourDeVivres(c, rationsDuSac(c), 30, fixed(95), catalogue); // jeûne j1 (pas de Test)
    let kind = '';
    let mods: Parameters<UpkeepDeferTest>[0]['mods'];
    const r = dailyFoodUpkeep(c, rationsDuSac(c), 30, (spec) => { kind = spec.kind; mods = spec.mods; }, catalogue); // j2 : Test DÛ → différé
    expect(kind).toBe('faim');
    // La pénalité voyage NOMMÉE avec sa règle depuis le producteur (jamais étiquetée à la couture d'entretien).
    expect(mods).toEqual([{ value: 0, label: 'Tests déjà subis', famille: 'jet', ref: refDeRegle('faim-et-soif') }]); // 1ᵉʳ Test → pénalité 0
    expect(r.log).toEqual([]); // RIEN de pré-résolu (pas de « ÉCHEC » dans le journal)
    expect(c.hunger?.tests).toBe(0); // le compteur de Test reste à 0 ici (incrémenté seulement à la validation)
    expect(c.hunger?.days).toBe(2); // la faim a bien progressé d'un jour
  });

  it('appliquerLeTestDePrivation : verrouiller un échec compte le Test + applique les pénalités (LDB 18 l.340)', () => {
    const c = hero({ rations: 0, endurance: 30 });
    c.hunger = { days: 2, tests: 0, failures: 0 };
    const r1 = testDePrivation(c, 'faim', false, fixed(95)); // 1ᵉʳ échec → −10 F/E
    expect(c.hunger?.tests).toBe(1);
    expect(c.hunger?.failures).toBe(1);
    expect(r1.damage).toBe(0);
    expect(effectiveChar(c, 'force', catalogue)).toBe(20);
    const r2 = testDePrivation(c, 'faim', false, fixed(95)); // 2ᵉ échec → −10 autres + 1d10 − BE
    expect(c.hunger?.failures).toBe(2);
    expect(r2.damage).toBe(8); // d10 forcé 10 − BE 2, l’Endurance déjà à 20
    // Réussite : compte le Test, aucune pénalité.
    const r3 = testDePrivation(c, 'faim', true, fixed(1));
    expect(c.hunger?.tests).toBe(3);
    expect(r3.damage).toBe(0);
  });
});

/** Les faits de privation d'un journal. */
const privations = (log: Parameters<typeof faitsDe>[0]) => faitsDe(log).filter((f) => f.genre === 'privation');

describe('le journal dit chaque issue de la Faim et de la Soif en fait de privation (LDB 18 l.336-340)', () => {
  it('Faim : le 1ᵉʳ échec y fait tomber, le 2ᵉ l’aggrave, un repas en fait sortir', () => {
    const c = hero({ rations: 0, endurance: 30 });
    const jours = Array.from({ length: 4 }, () => privations(jourDeVivres(c, rationsDuSac(c), 30, fixed(95), catalogue).log));
    poserLInventaire(c, [...c.items!, ration('r9')]);
    const repas = privations(jourDeVivres(c, rationsDuSac(c), 30, makeRNG(1), catalogue).log);
    expect([...jours, repas]).toEqual([
      [], [faitDePrivation(c, 'faim', { valeur: 1 })], [], [faitDePrivation(c, 'faim', { valeur: 1, aggrave: true })], [faitDePrivation(c, 'faim', { valeur: -1 })],
    ]);
  });

  it('Soif : le 1ᵉʳ échec y fait tomber, le 2ᵉ l’aggrave, l’eau en fait sortir', () => {
    const c = hero({ endurance: 30 });
    const jours = [false, false, true].map((eau) => privations(jourDEau(c, eau, 30, fixed(95)).log));
    expect(jours).toEqual([
      [faitDePrivation(c, 'soif', { valeur: 1 })], [faitDePrivation(c, 'soif', { valeur: 1, aggrave: true })], [faitDePrivation(c, 'soif', { valeur: -1 })],
    ]);
  });

  it('le Test différé publie les mêmes issues', () => {
    const c = hero({ endurance: 30 });
    const issues = (['faim', 'faim', 'soif', 'soif', 'soif'] as const).map((besoin, i) => privations(testDePrivation(c, besoin, i === 4, fixed(95)).log));
    expect(issues).toEqual([
      [faitDePrivation(c, 'faim', { valeur: 1 })], [faitDePrivation(c, 'faim', { valeur: 1, aggrave: true })],
      [faitDePrivation(c, 'soif', { valeur: 1 })], [faitDePrivation(c, 'soif', { valeur: 1, aggrave: true })], [],
    ]);
  });

  it('la Faim baisse le maximum : la baisse du courant est une perte dite, et 0 PB couche le porteur (#6093, LDB 18 l.15)', () => {
    const c = hero({ endurance: 30 });
    poserLesBlessures(c, { ...c.wounds, current: 2 });
    const { log } = testDePrivation(c, 'faim', false, fixed(95));
    expect(c.wounds).toMatchObject({ current: 0 });
    expect(faitsDe(log)).toEqual([
      faitDePrivation(c, 'faim', { valeur: 1 }),
      expect.objectContaining({ genre: 'blessures', cible: c.id, valeur: -2 }),
      expect.objectContaining({ genre: 'etat', cible: c.id, id: 'a-terre', valeur: 1 }),
    ]);
  });

  it('l’aggravation ne porte pas ses Dégâts : le fait de Blessures qui la suit les dit', () => {
    // @ts-expect-error les Dégâts ne vivent pas sur le fait de privation
    faitDePrivation(hero({}), 'faim', { valeur: 1, degats: 3 });
  });
});

describe('Faim & repos (LDB 18 l.336) : pas de récupération naturelle sans provisions', () => {
  /** Un blessé à 5 PB, Exténué ×2, qui porte `rations`, et ce que sa nuit dit et lui demande (`nuitDuDormeur`). */
  const dormir = (rations: number, hunger?: Combatant['hunger']) => {
    const c = hero({ rations });
    Object.assign(c, hunger && { hunger });
    poserLesBlessures(c, { ...c.wounds, current: 5 });
    poserLEtat(c, 'extenue', 2, catalogueDuProcessus());
    const tests: string[] = [];
    const log = nuitDuDormeur(c, (test) => { tests.push(test.kind); }, { jour: 0 }, catalogue);
    return { c, tests, log };
  };

  it('affamé : ni Test de récupération, ni Exténué dissipé, et la nuit dit pourquoi', () => {
    const { c, tests, log } = dormir(0, { days: 2, tests: 1, failures: 0 });
    expect([c.wounds.current, stacks(c, 'extenue'), tests]).toEqual([5, 2, []]);
    expect(log).toContainEqual({ sorte: 'sansObjet', nom: nomDe(c), raison: { motif: 'sansRecuperation', cause: 'prive' } });
  });

  it('nourri : le repos demande son Test de récupération', () => {
    expect(dormir(1).tests).toEqual(['recuperation']);
  });
});

describe('dailyWaterUpkeep — Soif / privation d’eau (LDB 18 l.338)', () => {
  it('avec eau : boit, pas de soif ; la soif installée se dissipe', () => {
    const c = hero();
    c.thirst = { days: 3, tests: 2, failures: 1 };
    const w = jourDEau(c, true, 30, fixed(1));
    expect(w.drank).toBe(true);
    expect(isThirsty(c)).toBe(false);
    expect(faitsDe(w.log)).toEqual([faitDePrivation(c, 'soif', { valeur: -1 })]);
  });

  it('sans eau : Test QUOTIDIEN (1ᵉʳ échec → −10 Int/FM/Soc, pas de dégâts)', () => {
    const c = hero();
    const w = jourDEau(c, false, 30, fixed(95)); // jour 1 : Test raté → 1ᵉʳ échec
    expect(c.thirst?.days).toBe(1);
    expect(c.thirst?.failures).toBe(1);
    expect(w.damage).toBe(0);
    expect(effectiveChar(c, 'intelligence', catalogue)).toBe(20);
    expect(effectiveChar(c, 'force-mentale', catalogue)).toBe(20);
    expect(effectiveChar(c, 'sociabilite', catalogue)).toBe(20);
    expect(effectiveChar(c, 'force', catalogue)).toBe(30); // F reste intacte au 1ᵉʳ échec
  });

  it('2ᵉ échec : −10 aux autres Caractéristiques + 1d10 − BE (min 1) Dégâts', () => {
    const c = hero({ endurance: 30 });
    jourDEau(c, false, 30, fixed(95)); // j1 : 1ᵉʳ échec
    const w2 = jourDEau(c, false, 30, fixed(95)); // j2 : Test plus dur, 2ᵉ échec
    expect(c.thirst?.failures).toBe(2);
    expect(w2.damage).toBe(7); // d10 forcé 10 − BE 3
    expect(effectiveChar(c, 'force', catalogue)).toBe(20); // « toutes les autres » touchées
    expect(thirstCharPenalties(c, 'capacite-de-combat', catalogue)).toEqual([-10]);
  });

  it('Tests de plus en plus durs (−10 cumulatif, LDB 18 l.336)', () => {
    const c = hero();
    const w1 = jourDEau(c, false, 30, fixed(1)); // j1 réussi
    expect([w1.log, w1.test]).toEqual([[], { besoin: 'soif', cible: 30, reussi: true }]); // 1ᵉʳ Test : pas de malus
    const w2 = jourDEau(c, false, 30, fixed(1)); // j2
    expect([w2.log, w2.test]).toEqual([[], { besoin: 'soif', cible: 20, reussi: true }]); // 2ᵉ Test : −10
  });

  it('deferTest : le Test devient une étape de cascade (rien de roulé ici)', () => {
    const c = hero();
    const seen: { kind: string }[] = [];
    const w = dailyWaterUpkeep(c, false, 30, (spec) => seen.push(spec));
    expect(seen[0]?.kind).toBe('soif');
    expect(c.thirst?.days).toBe(1);
    expect(c.thirst?.tests).toBe(0); // compteur à 0 ici (incrément différé)
    expect(w.log).toEqual([]);
  });

  it('appliquerLeTestDePrivation, Soif : applique le résultat différé', () => {
    const c = hero({ endurance: 30 });
    const r1 = testDePrivation(c, 'soif', false, fixed(95)); // 1ᵉʳ échec
    expect(c.thirst?.failures).toBe(1);
    expect(r1.damage).toBe(0);
    const r2 = testDePrivation(c, 'soif', false, fixed(95)); // 2ᵉ échec → dégâts
    expect(r2.damage).toBe(7);
  });

  it('un échec imposé de Soif compte son jour sans eau : le repos ne récupère plus (LDB 18 l.336-338)', () => {
    const c = hero({ endurance: 30 });
    testDePrivation(c, 'soif', { echecs: 1 }, fixed(95));
    expect([c.thirst?.days, c.thirst?.failures, isThirsty(c)]).toEqual([1, 1, true]);
  });

  it('isDeprived : affamé OU assoiffé bloque la récupération ; assoiffé seul suffit', () => {
    const c = hero({ rations: 1 }); // pas affamé
    c.thirst = { days: 2, tests: 1, failures: 0 };
    expect(isStarving(c)).toBe(false);
    expect(isThirsty(c)).toBe(true);
    expect(isDeprived(c)).toBe(true);
    expect(needsRecoveryRoll(blessuresSurLeProfil({ ...c, wounds: blessuresDeBase(12, 5) }) as typeof c)).toBe(false);
  });
});

describe('manger un plat — l’op `nourrir` (TAV 16 l.89, l.99 ; ADE II 12 l.106)', () => {
  const REPAS: GameOp = { op: 'nourrir' };
  const EN_CAS: GameOp = { op: 'nourrir', enCas: true };
  const ctx = { auteurId: null, idNeuf: idsDeTest, catalogue };
  const manger = (c: Combatant, ...ops: GameOp[]) => applyOps(c, ops, ctx);
  const jour = (c: Combatant) => jourDeVivres(c, rationsDuSac(c), 30, fixed(100), catalogue);

  it('un en-cas couvre la journée le Bonus d’Endurance en jours de suite, puis se refuse, et le premier Test vient deux jours après', () => {
    const c = hero({ endurance: 30 });
    for (let j = 1; j <= 3; j++) {
      expect(opSansObjet(c, EN_CAS, ctx)).toBeNull();
      manger(c, EN_CAS);
      expect(jour(c)).toMatchObject({ ate: true, log: [] });
      expect(c.hunger).toEqual({ days: 0, tests: 0, failures: 0, enCas: j });
    }
    expect(opSansObjet(c, EN_CAS, ctx)).toEqual({ op: 'nourrir', cause: 'enCasDeSuite' });
    manger(c, EN_CAS);
    expect([jour(c).log.length, c.hunger?.days], 'le premier jour de faim, sans Test').toEqual([0, 1]);
    expect(jour(c).test, 'le Test du second').toMatchObject({ besoin: 'faim', reussi: false });
    expect(c.hunger).toMatchObject({ days: 2, failures: 1 });
  });

  it('le Bonus d’Endurance se lit au moment de manger', () => {
    const c = hero({ endurance: 20 });
    for (let j = 0; j < 2; j++) { manger(c, EN_CAS); jour(c); }
    expect(opSansObjet(c, EN_CAS, ctx)).toEqual({ op: 'nourrir', cause: 'enCasDeSuite' });
    c.characteristics.endurance = 30;
    expect(opSansObjet(c, EN_CAS, ctx)).toBeNull();
  });

  it('un en-cas sur une faim commencée la garde entière, sans un jour de plus ni la dire levée', () => {
    const c = hero();
    c.hunger = { days: 3, tests: 0, failures: 0 };
    testDePrivation(c, 'faim', false, makeRNG(1), catalogue);
    expect(manger(c, EN_CAS)).toEqual([]);
    expect(jour(c)).toMatchObject({ ate: true, log: [] });
    expect(c.hunger).toEqual({ days: 3, tests: 1, failures: 1, enCas: 1 });
    expect(isStarving(c)).toBe(true);
  });

  it('un jour vide ne remet pas le compte des en-cas à zéro ; un repas ou une ration, si', () => {
    const c = hero({ endurance: 20 });
    manger(c, EN_CAS); jour(c);
    jour(c);
    expect(c.hunger).toMatchObject({ days: 1, enCas: 1 });
    manger(c, EN_CAS); jour(c);
    expect(opSansObjet(c, EN_CAS, ctx)).toEqual({ op: 'nourrir', cause: 'enCasDeSuite' });
    const parLaRation = structuredClone(c);
    expect(manger(c, REPAS)).toEqual([entreeDeFait(c, faitDePrivation(c, 'faim', { valeur: -1 }))]);
    poserLInventaire(parLaRation, [ration('r')]);
    for (const h of [c, parLaRation]) {
      jour(h);
      expect(h.hunger).toBeUndefined();
      expect(opSansObjet(h, EN_CAS, ctx)).toBeNull();
    }
  });

  it('un en-cas n’est pas un vivre frais : le mois sans frais court ; un repas le remet à zéro (MDG 75 l.29-31)', () => {
    const [enCas, repas] = [EN_CAS, REPAS].map((op) => {
      const c = hero();
      c.regimeDeBord = { joursSansVivreFrais: 12, joursDeSoupe: 7 };
      manger(c, op); jour(c);
      return c.regimeDeBord;
    });
    expect(enCas).toEqual({ joursSansVivreFrais: 13, joursDeSoupe: 7 });
    expect(repas).toEqual({ joursSansVivreFrais: 0, joursDeSoupe: 0 });
  });

  it('la journée couverte refuse le plat de trop ; un repas se prend encore après un en-cas', () => {
    const c = hero();
    manger(c, EN_CAS);
    expect([EN_CAS, REPAS].map((op) => opSansObjet(c, op, ctx))).toEqual([{ op: 'nourrir', cause: 'journeeCouverte' }, null]);
    manger(c, REPAS);
    expect(c.hunger).toEqual({ days: 0, tests: 0, failures: 0, coveredDay: true });
    expect([EN_CAS, REPAS].map((op) => opSansObjet(c, op, ctx))).toEqual(Array(2).fill({ op: 'nourrir', cause: 'journeeCouverte' }));
  });

  it('un ogre mange deux portions : une seule ne couvre pas sa journée, ni ne compte le lendemain', () => {
    const ogre = hero({ traits: [{ id: 'ogre' }] });
    manger(ogre, REPAS);
    expect(ogre.hunger?.coveredDay).toBeUndefined();
    expect(jour(ogre).ate).toBe(false);
    manger(ogre, REPAS);
    expect(ogre.hunger?.coveredDay, 'la portion de la veille est passée').toBeUndefined();
    expect(opSansObjet(ogre, REPAS, ctx)).toBeNull();
    manger(ogre, REPAS);
    expect(ogre.hunger).toEqual({ days: 0, tests: 0, failures: 0, coveredDay: true });
  });

  it('un ogre qui a mangé un repas complète sa journée d’une seule ration ; un en-cas n’en épargne aucune', () => {
    const [apresUnRepas, apresUnEnCas] = [REPAS, EN_CAS].map((op) => {
      const ogre = hero({ rations: 2, traits: [{ id: 'ogre' }] });
      manger(ogre, op);
      expect(jour(ogre)).toMatchObject({ ate: true, rationConsumed: true });
      expect(ogre.hunger).toBeUndefined();
      return rationCount(ogre);
    });
    expect([apresUnRepas, apresUnEnCas]).toEqual([1, 0]);
  });

  it('un ogre qui complète un repas d’un en-cas a tenu sa journée d’en-cas ; un second repas la fait vraie', () => {
    const ogre = hero({ traits: [{ id: 'ogre' }] });
    ogre.hunger = { days: 1, tests: 0, failures: 0 };
    manger(ogre, REPAS, EN_CAS);
    expect(ogre.hunger).toMatchObject({ days: 1, enCas: 1, coveredDay: { repas: undefined } });
    manger(ogre, REPAS);
    expect(ogre.hunger).toEqual({ days: 0, tests: 0, failures: 0, coveredDay: true });
  });

  it('un mort ne mange pas', () => {
    const c = { ...hero(), dead: true };
    manger(c, REPAS);
    expect(c.hunger).toBeUndefined();
  });
});

/** Régime de bord : manger l'écrit, pour le PJ (`dailyFoodUpkeep`) comme pour l'équipage (`mangerLaCale`). MDG 75 l.29-31 ; #4243 */
describe('régime de bord — écrit en mangeant (MDG 75 l.29-31)', () => {
  const soupe = (uid: string): ItemInstance => ({ ...itemFromTrappingById(SOUPE, idsDeTest, undefined, undefined, catalogue)!, uid });

  it('une ration ordinaire : un jour de plus sans frais ; une ration de soupe : et un jour de soupe', () => {
    const c = hero({ rations: 1 });
    poserLInventaire(c, [...c.items!, soupe('s1')]);
    jourDeVivres(c, rationsDuSac(c), 30, makeRNG(1), catalogue);
    expect(c.regimeDeBord).toEqual({ joursSansVivreFrais: 1, joursDeSoupe: 0 });
    jourDeVivres(c, rationsDuSac(c), 30, makeRNG(1), catalogue);
    expect(c.regimeDeBord).toEqual({ joursSansVivreFrais: 2, joursDeSoupe: 1 });
  });

  it('porter de la soupe sans la manger ne compte pas : seul le vivre mangé fait le jour', () => {
    const c = hero({ rations: 1 });
    poserLInventaire(c, [...c.items!, soupe('s1')]);
    jourDeVivres(c, rationsDuSac(c), 30, makeRNG(1), catalogue);
    expect(c.items!.map((it) => it.trappingId)).toEqual([SOUPE]);
    expect(c.regimeDeBord!.joursDeSoupe).toBe(0);
  });

  it('un repas pris (auberge) est un vivre frais : le mois repart à zéro, soupe comprise', () => {
    const c = hero({ rations: 0 });
    c.regimeDeBord = { joursSansVivreFrais: 12, joursDeSoupe: 7 };
    feedFromMeal(c);
    jourDeVivres(c, rationsDuSac(c), 30, makeRNG(1), catalogue);
    expect(c.regimeDeBord).toEqual({ joursSansVivreFrais: 0, joursDeSoupe: 0 });
  });

  it('Brouet (LDB 10 l.137) : le jour couvert par la demi-ration est fait du même vivre, jamais du frais', () => {
    const c = hero({ rations: 0, brouet: true });
    poserLInventaire(c, [soupe('s1')]);
    jourDeVivres(c, rationsDuSac(c), 30, makeRNG(1), catalogue);
    jourDeVivres(c, rationsDuSac(c), 30, makeRNG(1), catalogue);
    expect(c.regimeDeBord).toEqual({ joursSansVivreFrais: 2, joursDeSoupe: 2 });
  });

  it('un jour sans manger : un jour de plus sans frais', () => {
    const c = hero({ rations: 0 });
    jourDeVivres(c, rationsDuSac(c), 30, fixed(1), catalogue);
    expect(c.regimeDeBord).toEqual({ joursSansVivreFrais: 1, joursDeSoupe: 0 });
  });

  it('la cale comme garde-manger : prend le besoin entier et laisse le sac, ou rien quand elle est à court (MDG 76 l.5 ; #4453)', () => {
    const ogre = hero({ rations: 2, traits: [{ id: 'ogre' }] });
    const cale = { lots: lotsDeCale({ [FRAIS]: 3 }, 0) };
    const r = jourDeVivres(ogre, rationsDeLaCale(cale, 0, catalogue), 30, makeRNG(1), catalogue);
    expect(r.ate).toBe(true);
    expect(rationCount(ogre)).toBe(2);
    expect(cale.lots.map((l) => l.rations)).toEqual([1]);
    expect(ogre.regimeDeBord).toEqual({ joursSansVivreFrais: 0, joursDeSoupe: 0 });
    const r2 = jourDeVivres(ogre, rationsDeLaCale(cale, 0, catalogue), 30, makeRNG(1), catalogue);
    expect(r2.ate).toBe(false);
    expect(cale.lots.map((l) => l.rations)).toEqual([1]);
    expect(rationCount(ogre)).toBe(2);
  });

  it('mangerLaCale dit le dernier jour à jeun quand aucune bouche ne mange, pas quand une seule mange (MDG 74 l.41, l.49)', () => {
    const cale = lotsDeCale({ [FRAIS]: 4 }, 0);
    expect(mangerLaCale(cale, 3, 2, 0, catalogue)).toMatchObject({ aJeun: false, manque: 2 });
    expect(mangerLaCale(cale, 3, 3, 0, catalogue)).toMatchObject({ aJeun: true, manque: 5 });
  });

  it('mangerLaCale rend le repas de chaque jour : le vivre qui a nourri seul toutes les bouches, absent si mêlé ou à court', () => {
    const cale = lotsDeCale({ [FRAIS]: 4, [SOUPE]: 5, [BISCUITS]: 2 }, 0);
    expect(mangerLaCale(cale, 3, 4, 0, catalogue).repas).toEqual([FRAIS, undefined, SOUPE, undefined]);
  });

  it('les mêmes lots suivent la péremption et les vivres du catalogue à bord (MDG 76 l.5, l.29)', () => {
    const a = catalogueDeProvisions(1);
    const b = catalogueDeProvisions(3, true);
    const cale = lotsDeCale({ [FRAIS]: 1, [BISCUITS]: 1 }, 0);
    const processus = catalogueDu({});

    expect(vivrePerissable(BISCUITS, a)).toBe(false);
    expect(vivrePerissable(BISCUITS, b)).toBe(true);
    expect(vivrePerissable(BISCUITS, processus)).toBe(false);
    expect(lotPerime(cale[0], MINUTES_PER_DAY, a)).toBe(true);
    expect(lotPerime(cale[0], MINUTES_PER_DAY, b)).toBe(false);
    expect(lotPerime(cale[0], 3 * MINUTES_PER_DAY, processus)).toBe(false);

    expect(mangerLaCale(cale, 1, 1, MINUTES_PER_DAY, a).repas).toEqual([BISCUITS]);
    expect(mangerLaCale(cale, 1, 1, MINUTES_PER_DAY, b).repas).toEqual([FRAIS]);
    expect(mangerLaCale(cale, 1, 1, 3 * MINUTES_PER_DAY, a).repas).toEqual([BISCUITS]);
    expect(mangerLaCale(cale, 1, 1, 3 * MINUTES_PER_DAY, b)).toMatchObject({ repas: [undefined], manque: 1 });
    expect(mangerLaCale(cale, 1, 1, MINUTES_PER_DAY, a).repas).toEqual([BISCUITS]);
  });
});

describe('les vivres assurés d’une expédition (Lustria 88 l.62-68)', () => {
  const assures = (id: string, etapes?: number): Combatant =>
    ({ ...hero(), id, activeEffects: [{ label: 'Rationnement', bonus: 0, duration: { scale: 'adventure' }, vivresAssures: { ...(etapes && { etapes }) } }] });

  it('chaque porteur couvre les siennes, un mort aucune ; sans nombre d’Étapes, toutes', () => {
    expect(etapesAssurees([assures('a', 3), assures('b', 3), { ...assures('c', 3), dead: true }])).toBe(6);
    expect(etapesAssurees([assures('a', 3), assures('b')])).toBe(Infinity);
    expect(etapesAssurees([hero()])).toBe(0);
  });

  it('chaque Étape en entame une, porteur après porteur, et le dernier effet part avec elle', () => {
    const groupe = [assures('a', 1), assures('b', 2)];
    const restes = [0, 1, 2, 3].map(() => {
      entamerLesVivresAssures(groupe, [], catalogueDuProcessus());
      return [etapesAssurees(groupe), groupe.map((h) => h.activeEffects!.length)];
    });
    expect(restes).toEqual([[2, [0, 1]], [1, [0, 1]], [0, [0, 0]], [0, [0, 0]]]);
  });

  it('sans nombre d’Étapes, aucune ne les entame', () => {
    const groupe = [assures('a'), assures('b', 2)];
    entamerLesVivresAssures(groupe, [], catalogueDuProcessus());
    expect(groupe.map((h) => h.activeEffects![0].vivresAssures)).toEqual([{}, { etapes: 2 }]);
  });
});

describe('la lassitude d’un vivre mangé seul (SYL 16 l.72)', () => {
  const LASSITUDE = { apresJours: 3, chance: 20, disease: { id: idDeMaladie('courante-de-test') } };
  const cat = catalogueDeTest({ ...livreDe(catalogue), 'trappings.json': catalogue['trappings.json'].map((v) => (v.id === BISCUITS ? { ...v, lassitude: LASSITUDE } : v)) });
  /** La lassitude de chacun des jours que nourrissent `repas`. */
  const jourParJour = (repas: readonly Parameters<typeof noterLeRepas>[1][]) => {
    const c = hero();
    return repas.map((r) => { noterLeRepas(c, r, cat); return lassitudeDuJour(c, cat) !== undefined; });
  };

  it('menace au premier jour de trop, une fois', () => {
    expect(jourParJour(Array(6).fill(BISCUITS))).toEqual([false, false, false, true, false, false]);
  });

  it('un autre repas remet le compte à zéro', () => {
    expect(jourParJour([BISCUITS, BISCUITS, BISCUITS, FRAIS, BISCUITS, BISCUITS])).not.toContain(true);
    expect(jourParJour([BISCUITS, BISCUITS, BISCUITS, 'repas', BISCUITS])).not.toContain(true);
  });

  it('un vivre sans lassitude ne menace jamais', () => {
    expect(jourParJour(Array(6).fill(FRAIS))).not.toContain(true);
  });
});
