import { describe, it, expect, vi } from 'vitest';
import type { RNG } from './dice';
import * as tests from './tests';
import { verdictFixe } from './tests.testkit';
import {
  mightFromRelation, normalizeMights, puissancesDeDepart,
  mightReduction, rollMightTest, resolveClash,
  battleOutcome, isDestroyed, gapDifficulty, roundToStep,
  battleHazard, clampMight, deDAleaDeBataille,
  rallyHealAmount, initHoldState, resolveHoldRound, holdEnemyBonus, INSPIRE_BONUS,
} from './massBattle';
import { desEnSuite } from './dice.testkit';
import { facesDuDe } from './tables';
import { collectionDuCatalogue, entreeDe } from '../data/schemas/catalogue/catalogue';
import { catalogueDeTest, livreDe, REGLES_DES_FLUX, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { CORPS_A_CORPS } from './armesDeTest.testkit';
import { combattantDeTest, type SurchargeDeCombattant } from './combattantDeTest.testkit';
import { buildActorView } from './actorView';
import { schema as schemaDeBataille } from '../data/schemas/defs/mass-battle';
import { parserSousCatalogue } from '../data/schemas/catalogue/references';
import type { ItemInstance } from './types';

const source = { book: 'archives-de-l-empire-2', page: 82 };
type Aspect = NonNullable<LivreDeTest['mass-battle.json']>['mightModifiers'][number];
type Habilete = 'corps-a-corps' | 'projectiles';
const bande = (skill: Habilete): Aspect['when'] => ({ kind: 'all', of: [
  { kind: 'compare', subject: { who: 'target', skill: { id: skill } }, op: '>=', value: 45 },
  { kind: 'compare', subject: { who: 'target', skill: { id: skill } }, op: '<', value: 60 },
] });
const auMoins = (skill: Habilete, value: number): Aspect['when'] => ({ kind: 'compare', subject: { who: 'target', skill: { id: skill } }, op: '>=', value });
const aspect = (id: string, mod: number, who: Aspect['who'], when: Aspect['when']): Aspect => ({ id, label: id, mod, when, who, example: '', source });
const cat = catalogueDeTest({
  'reglesOptionnelles.json': REGLES_DES_FLUX,
  'skills.json': [
    CORPS_A_CORPS,
    { id: 'projectiles', type: 'skills', label: 'Projectiles', characteristic: 'capacite-de-tir', acces: 'avancee', source: { book: 'livre-de-base', page: 129 } },
  ],
  'mass-battle.json': {
    id: 'mass-battle', type: 'mass-battle', label: 'Puissances et aléas du test',
    puissanceDeBase: 30, provenanceDeLaBase: { source },
    powerEstimate: ['insignifiante', 'desavantagee', 'egale', 'avantagee', 'ecrasante'].map((id, i) => ({
      id, label: id, allie: 30 + 10 * i, ennemi: 70 - 10 * i, ...(i >= 2 ? { seuil: [100, 125, 200][i - 2] } : {}), example: '', source,
    })),
    mightModifiers: [
      aspect('mal-equipee', -10, 'all', { kind: 'compare', subject: { who: 'target', field: 'armureDuCorps' }, op: '<=', value: 1 }),
      aspect('bien-equipee', 10, 'any', { kind: 'compare', subject: { who: 'target', field: 'armureDuCorps' }, op: '>=', value: 3 }),
      aspect('veterans', 10, 'any', { kind: 'any', of: [bande('corps-a-corps'), bande('projectiles')] }),
      aspect('elites', 20, 'any', { kind: 'any', of: [auMoins('corps-a-corps', 60), auMoins('projectiles', 60)] }),
      aspect('taille-petite', -10, 'any', { kind: 'compare', subject: { who: 'target', field: 'size' }, op: '==', value: 2 }),
      aspect('taille-monstrueuse', 30, 'any', { kind: 'compare', subject: { who: 'target', field: 'size' }, op: '==', value: 6 }),
    ],
    warMachines: [],
    structures: [{ id: 'mur-en-pierre', label: 'Mur en pierre', be: 12, wounds: 40, traits: '', source }],
    hazards: {
      die: { n: 1, sides: 10 },
      entries: Array.from({ length: 10 }, (_, i) => ({
        id: `alea-${i + 1}`, min: i + 1, max: i + 1, label: i === 0 ? 'Tempête' : i === 9 ? 'Peur' : `Aléa ${i + 1}`, desc: '', source,
      })),
    },
  },
});

/** RNG déterministe : renvoie tour à tour les d100 fournis (bornés à [min,max]). */
function seqRNG(...vals: number[]): RNG {
  return desEnSuite(vals, { boucle: true, borne: true });
}

describe('Puissance de Bataille — estimation (ADE II 08 l.24-47)', () => {
  it('table de force relative (l.28-32) : couple {allié, ennemi}', () => {
    expect(mightFromRelation('egale', cat)).toEqual({ allie: 50, ennemi: 50 });
    expect(mightFromRelation('insignifiante', cat)).toEqual({ allie: 30, ennemi: 70 });
    expect(mightFromRelation('ecrasante', cat)).toEqual({ allie: 70, ennemi: 30 });
    expect(collectionDuCatalogue('massBattlePowerEstimate', cat)).toHaveLength(5);
  });

  it('lit les forces dans le catalogue reçu et retrouve la force égale par id', () => {
    const table = livreDe(cat)['mass-battle.json']!;
    const egale = entreeDe('massBattlePowerEstimate', 'egale', cat)!;
    const variante = catalogueDeTest({ 'mass-battle.json': {
      ...table,
      powerEstimate: [{ ...egale, allie: 52, ennemi: 48 }, ...table.powerEstimate.filter((r) => r.id !== egale.id)],
    } });
    expect(mightFromRelation('inconnue', variante)).toEqual({ allie: 52, ennemi: 48 });
  });

  it('normalisation (l.34) : retirer 10 aux deux jusqu\'à ≤ 100 ; décidé si écart brut > 100', () => {
    expect(normalizeMights(50, 50)).toEqual({ allie: 50, ennemi: 50, decided: false });
    expect(normalizeMights(120, 40)).toEqual({ allie: 100, ennemi: 20, decided: false }); // −20 des deux
    const r = normalizeMights(150, 30);
    expect(r.decided).toBe(true); // écart brut 120 > 100
    expect(r.allie).toBe(100);
    expect(r.ennemi).toBe(0);
  });
});

/** Une pièce d'armure portée au corps, de `pa` points. */
const armure = (pa: number): ItemInstance => ({ uid: `armure-${pa}`, label: 'Armure', kind: 'armor', equipped: true, pa, locs: ['corps'], qualities: [], enc: 0 } as ItemInstance);
/** Un membre d'armée : CC 30, armure 2 (ni Mal ni Bien équipé), Moyen, sauf surcharge. */
const membre = (over: SurchargeDeCombattant = {}, catalogue = cat) => buildActorView(combattantDeTest({ items: [armure(2)], ...over }), catalogue)!;
const membres = (n: number, over: SurchargeDeCombattant = {}) => Array.from({ length: n }, () => membre(over));
const cc = (v: number) => ({ characteristics: { 'capacite-de-combat': v } });

describe('Puissance de départ de deux camps (ADE II 08 l.24-48)', () => {
  it('l.48 : Chevaliers (Bien équipés, Vétérans) et paysans contre orcs (Vétérans) et gobelins, de taille similaire : 50 contre 40', () => {
    const chevalier = membre({ ...cc(50), items: [armure(3)] });
    const paysan = membre({ items: [armure(0)] });
    const orc = membre(cc(50));
    const gobelin = membre({ items: [armure(1)] });
    expect(puissancesDeDepart([chevalier, paysan], [orc, gobelin], cat)).toEqual({ allie: 50, ennemi: 40, decided: false });
  });

  it('permuter les camps permute la Puissance ; le camp faible lit la rangée du fort en miroir', () => {
    const miroir = (p: { allie: number; ennemi: number; decided: boolean }) => ({ allie: p.ennemi, ennemi: p.allie, decided: p.decided });
    expect(puissancesDeDepart(membres(4), membres(5), cat)).toEqual({ allie: 20, ennemi: 40, decided: false });
    expect(puissancesDeDepart(membres(5), membres(4), cat)).toEqual(miroir(puissancesDeDepart(membres(4), membres(5), cat)));
    expect(puissancesDeDepart(membres(1), membres(3), cat)).toEqual({ allie: 10, ennemi: 50, decided: false });
    expect(puissancesDeDepart(membres(3), membres(1), cat)).toEqual({ allie: 50, ennemi: 10, decided: false });
  });

  it('un aspect « Comprend des » compte une fois, quel que soit le nombre de membres qui le remplissent', () => {
    expect(puissancesDeDepart(membres(3, cc(50)), [membre(cc(50)), ...membres(2)], cat)).toEqual({ allie: 40, ennemi: 40, decided: false });
  });

  it('Mal équipée (`all`) tombe dès qu’un membre ne la remplit pas', () => {
    const sansArmure = { items: [armure(0)] };
    expect(puissancesDeDepart(membres(2, sansArmure), [membre(sansArmure), membre()], cat)).toEqual({ allie: 20, ennemi: 30, decided: false });
  });

  it('une Compétence de Base sans instance vaut sa Caractéristique ; une Avancée non possédée vaut 0', () => {
    expect(puissancesDeDepart([membre(cc(65))], [membre()], cat).allie, 'Corps à corps de Base, CC 65 : Élite').toBe(50);
    const tireur = (advances: number) => membre({ characteristics: { 'capacite-de-tir': 70 }, skills: [{ id: 'projectiles', characteristic: 'capacite-de-tir', advances }] });
    expect(puissancesDeDepart([tireur(0)], [membre()], cat).allie, 'Projectiles sans Augmentation : non possédée').toBe(30);
    expect(puissancesDeDepart([tireur(1)], [membre()], cat).allie, 'Projectiles 71 : Élite').toBe(50);
  });

  it('sous le cœur 5e, où Petite et Moyenne partagent un cran, un membre Moyen ne déclenche pas « Taille Petite »', () => {
    const parTaille = { minuscule: 0, tresPetite: 0, petite: 1, moyenne: 1, grande: 2, enorme: 3, monstrueuse: 4 };
    const cinquieme = catalogueDeTest({ ...livreDe(cat), coeur: '5e', 'sizes.json': {
      id: 'sizes', type: 'sizes', valeur: {}, provenanceDeLaValeur: { maison: 'fixture' }, label: 'Tailles du 5e',
      cranCRB: parTaille, compteAuSurnombre: parTaille, shipboardEnc: parTaille, footprintSide: parTaille,
    } } as LivreDeTest);
    expect(puissancesDeDepart([membre({ size: 'moyenne' }, cinquieme)], [membre({ size: 'petite' }, cinquieme)], cinquieme))
      .toEqual({ allie: 30, ennemi: 20, decided: false });
  });

  it('un écart brut de plus de 100 décide l’issue (l.34)', () => {
    const geants = [membre({ ...cc(65), size: 'monstrueuse', items: [armure(3)] }), membre(cc(50)), membre()];
    expect(puissancesDeDepart([membre({ items: [armure(0)] })], geants, cat)).toEqual({ allie: 0, ennemi: 100, decided: true });
  });

  it('refuse au parse un aspect dont la Condition lit un sujet que la vue d’un membre ne porte pas', () => {
    const document = livreDe(cat)['mass-battle.json']!;
    const issuesDuWhen = (when: unknown) => (parserSousCatalogue(schemaDeBataille, { ...document, mightModifiers: [{ ...document.mightModifiers[0], when }] }, cat).error?.issues ?? [])
      .filter((i) => i.path.join('.').startsWith('mightModifiers.0.when')).map((i) => i.message);
    expect(issuesDuWhen({ kind: 'compare', subject: { who: 'target', field: 'armureDuCorps' }, op: '<=', value: 1 })).toEqual([]);
    expect(issuesDuWhen({ kind: 'any', of: [{ kind: 'immunitePsychologique', who: 'target' }, { kind: 'horsDeSonTerrain' }] }), 'deux familles que la vue porte').toEqual([]);
    expect(issuesDuWhen({ kind: 'skill', id: 'corps-a-corps' }).join()).toMatch(/Modificateur de Puissance : la Condition « skill » lit un état que la vue d'un acteur ne porte pas/);
  });
});

describe('Test spectaculaire de Puissance (l.120)', () => {
  it('réduction = 10 + DR, minimum 5', () => {
    expect(mightReduction(0)).toBe(10);
    expect(mightReduction(3)).toBe(13);
    expect(mightReduction(-3)).toBe(7);
    expect(mightReduction(-6)).toBe(5); // 10 − 6 = 4 → plancher 5
    expect(mightReduction(-20)).toBe(5);
  });

  it('un Test NON opposé jette d100 ≤ Puissance', () => {
    const t = rollMightTest('army-Alliés', 60, 0, seqRNG(34), cat);
    expect(t.roll).toBe(34);
    expect(t.success).toBe(true);
    expect(t.sl).toBe(3); // dizaines(60) − dizaines(34) = 6 − 3
  });

  it('la Puissance transmet le catalogue et ses bandes de d100 à chaque Test', () => {
    const catalogueSansBandes = catalogueDeTest({ ...livreDe(cat), regles: { 'test-bandes-auto': 'off' } });
    const catalogueInverse = catalogueDeTest({ ...livreDe(cat), regles: { 'test-bandes-auto': 'inverted' } });
    const rollTest = vi.spyOn(tests, 'rollTest');
    try {
      const catalogues = [catalogueSansBandes, catalogueInverse, catalogueSansBandes];
      const resultats = catalogues.map((catalogue) => rollMightTest('armée privée', 40, 0, seqRNG(96), catalogue));
      expect(resultats.map(({ roll, target, success }) => ({ roll, target, success }))).toEqual([
        { roll: 96, target: 40, success: verdictFixe(false) },
        { roll: 96, target: 40, success: verdictFixe(true) },
        { roll: 96, target: 40, success: verdictFixe(false) },
      ]);
      expect(rollTest).toHaveBeenCalledTimes(3);
      catalogues.forEach((catalogue, i) => expect(rollTest.mock.calls[i][6]).toBe(catalogue));
    } finally {
      rollTest.mockRestore();
    }
  });

  it('affrontement simultané : chaque armée réduit l\'adverse de 10 + son DR (min 5)', () => {
    // Allié 60 → jette 34 (DR +3) ; Ennemi 40 → jette 55 (échec, DR −1 : dizaines 4 − 5).
    const c = resolveClash({ allie: 'army-Alliés', ennemi: 'army-Ennemis' }, 60, 40, { rng: seqRNG(34, 55) }, cat);
    expect(c.allyTest.sl).toBe(3);
    expect(c.enemyTest.sl).toBe(-1);
    expect(c.enemyLoss).toBe(13); // 10 + 3
    expect(c.allyLoss).toBe(9); // 10 − 1
  });
});

describe('Discours inspirant (l.71)', () => {
  it('Difficulté depuis l\'écart de Puissance, arrondi au pas déclaré (la dizaine)', () => {
    expect(roundToStep(23, 10)).toBe(20);
    expect(roundToStep(-24, 10)).toBe(-20);
    expect(gapDifficulty(60 - 40, 10)).toBe('accessible');     // allié +20 → plus facile
    expect(gapDifficulty(50 - 50, 10)).toBe('intermediaire');  // égalité → +0
    expect(gapDifficulty(30 - 60, 10)).toBe('tresDifficile');  // allié −30 → plus dur
  });

  it('mappe un modificateur sur la bande de Difficulté la plus proche', () => {
    expect(tests.difficultyFromModifier(0)).toBe('intermediaire');
    expect(tests.difficultyFromModifier(40)).toBe('facile');
    expect(tests.difficultyFromModifier(-20)).toBe('difficile');
  });

  it('bonus +10 au premier Round sur Succès (l.71)', () => {
    expect(INSPIRE_BONUS).toBe(10);
  });
});

describe('« Tenez votre position » — Point de rupture (l.161-163)', () => {
  const hold = { breakpoint: 10, maxRounds: 5, enemyBonusPerHold: 10 };

  it('bonus d\'opposition cumulatif : +10 par Round DÉJÀ tenu (l.163)', () => {
    expect(holdEnemyBonus(hold, 0)).toBe(0);
    expect(holdEnemyBonus(hold, 1)).toBe(10);
    expect(holdEnemyBonus(hold, 3)).toBe(30);
  });

  it('un DR net d\'ennemi négatif/nul → la position TIENT ; le Point de rupture reste borné à 0', () => {
    const r = resolveHoldRound(initHoldState(), hold, -2);
    expect(r.held).toBe(true);
    expect(r.next.breakpoint).toBe(0); // max(0, 0 + (−2))
    expect(r.next.held).toBe(1);
    expect(r.next.broken).toBe(false);
    expect(r.nextEnemyBonus).toBe(10);
  });

  it('le Point de rupture ACCUMULE les DR positifs de l\'ennemi entre Rounds', () => {
    let st = initHoldState();
    st = resolveHoldRound(st, hold, 3).next;
    expect(st.breakpoint).toBe(3);
    expect(st.held).toBe(1);
    st = resolveHoldRound(st, hold, 4).next;
    expect(st.breakpoint).toBe(7);
    expect(st.held).toBe(2);
    expect(st.broken).toBe(false);
  });

  it('Point de rupture ≥ 10 → la position CÈDE (déroute), ce Round n\'est PAS une tenue', () => {
    const st = resolveHoldRound({ breakpoint: 7, held: 2, broken: false }, hold, 4); // 7 + 4 = 11 ≥ 10
    expect(st.next.breakpoint).toBe(11);
    expect(st.held).toBe(false);
    expect(st.next.held).toBe(2);
    expect(st.next.broken).toBe(true);
  });

  it('5 Rounds écoulés → écrasement même si le Point de rupture n\'a pas atteint le seuil (l.163)', () => {
    const st = resolveHoldRound({ breakpoint: 0, held: 4, broken: false }, hold, 0);
    expect(st.next.broken).toBe(true); // 5ᵉ Round (held+1 = 5 = maxRounds)
    expect(st.next.breakpoint).toBe(0);
  });
});

describe('Rassemblement (l.122)', () => {
  it('guérit DR + Bonus d\'Endurance (DR négatif borné à 0)', () => {
    expect(rallyHealAmount(3, 4)).toBe(7);
    expect(rallyHealAmount(0, 4)).toBe(4);
    expect(rallyHealAmount(-2, 4)).toBe(4);
  });
});

describe('Issue de la bataille (l.124) & aléa (l.309)', () => {
  it('l\'armée à la plus haute Puissance gagne', () => {
    expect(battleOutcome(30, 20)).toBe('allie');
    expect(battleOutcome(10, 40)).toBe('ennemi');
    expect(battleOutcome(25, 25)).toBe('egalite');
    expect(isDestroyed(0)).toBe(true);
    expect(isDestroyed(5)).toBe(false);
  });

  it('facteur environnemental 1d10 et structure du catalogue', () => {
    expect(collectionDuCatalogue('massBattleHazards', cat)).toHaveLength(facesDuDe(deDAleaDeBataille(cat)!));
    expect(battleHazard(1, cat).label).toBe('Tempête');
    expect(battleHazard(10, cat).label).toBe('Peur');
    expect(entreeDe('massBattleStructures', 'mur-en-pierre', cat)).toMatchObject({ be: 12, wounds: 40 });
  });

  it('clampMight borne et arrondit', () => {
    expect(clampMight(-4)).toBe(0);
    expect(clampMight(130)).toBe(100);
    expect(clampMight(49.6)).toBe(50);
  });
});
