/**
 * LES DEUX EXTENSIONS DE LA COQUILLE DE CASCADE (#1279 Sf), mesurées SUR LE SOCLE — hors de tout
 * domaine : ce sont des zones du contrat, pas des montages de taverne.
 *
 *  1. La 6ᵉ INTERACTION « quantité » : une SAISIE NUMÉRIQUE bornée, là où une plage large sortait en
 *     autant de boutons qu'elle a de valeurs.
 *  2. La SECONDE LECTURE d'un jet — Test COMBINÉ (`LDB 12 l.202-208`), verbatim l.206 : « Faire un
 *     seul Test, en comparant donc un unique jet de pourcentage avec la valeur de ces deux
 *     Compétences est bien plus simple. »
 *
 * Le porteur est un héros quelconque et le `kind` est synthétique : si l'un de ces cas ne tenait que
 * par un jeu de taverne, l'extension ne serait pas générique.
 */
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { combatStakeRef } from '../data/schemas/catalogue/enjeuDeCascade';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { fixtureText } from '../i18n/fixtureText';
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { setCadence } from '../engine/cadence';
import { createHero } from '../engine/character';
import { willAutoResolve } from './combatAuto';
import { startCascade } from './cascade';
import { stepReady, clampStepAmount, secondReadOf, jeterLEtape } from './jetDeLEtape';
import { runCascadeImmediate } from './piloteDeCascade';
import { stepInteraction } from './interactionDEtape';
import { quantityStep, monoStep } from './rollSeam';
import { avecLesTables, cleDeFixture } from './noyau.testkit';
import { entreeDeNarration } from '../engine/journal';
import { drFixe, verdictFixe } from '../engine/tests.testkit';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

const get = () => banc.getState();

function hero() {
  const h = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'Brawn', seed: 1 });
  banc.setState({ party: [h], battle: null, pendingCascade: null, suspendedCascades: [], journal: [] });
  return get().party[0];
}

/** Nombres RETENUS par l'applier à la validation — ce que le socle a réellement transmis. */
const retenus: number[] = [];

beforeEach(() => {
  retenus.length = 0;
  banc.setState({ battle: null, pendingCascade: null, suspendedCascades: [], journal: [] });
  avecLesTables({ appliers: {
    'mesure-quantite': (_g, _s, step) => {
      retenus.push(step.amount ?? -1);
      return { applique: [entreeDeNarration(fixtureText(`retenu ${step.amount}`))] };
    },
  } });
});

describe('Étape « quantité » — la 6ᵉ interaction de la coquille', () => {
  it('une étape à `quantity` est l’interaction « quantite », et elle naît PRÊTE sur sa valeur d’ouverture', () => {
    const h = hero();
    const st = quantityStep({ id: 'q', kind: cleDeFixture('mesure-quantite'), label: fixtureText('Combien ?'), actorId: h.id, min: 1, max: 100, value: 42 })!;
    expect(stepInteraction(st)).toBe('quantite');
    expect(stepReady(st, banc.getState()), 'un compteur n’a pas d’état vide').toBe(true);
    expect(st.amount).toBe(42);
    // Sans valeur d'ouverture déclarée : le minimum de la plage.
    expect(quantityStep({ id: 'q2', kind: cleDeFixture('mesure-quantite'), label: fixtureText('C'), actorId: h.id, min: 5, max: 9 })!.amount).toBe(5);
  });

  it('la porte REFUSE une plage vide (aucun nombre à poser) — jamais une fenêtre en impasse', () => {
    const h = hero();
    // DEV : la porte throw ; c'est le refus lui-même qui est mesuré.
    expect(() => quantityStep({ id: 'q', kind: cleDeFixture('mesure-quantite'), label: fixtureText('C'), actorId: h.id, min: 10, max: 3 })).toThrow();
  });

  it('la BORNE est un site unique : la saisie est ramenée dans la plage et calée sur le pas', () => {
    expect(clampStepAmount({ min: 1, max: 100 }, 250)).toBe(100);
    expect(clampStepAmount({ min: 1, max: 100 }, -8)).toBe(1);
    expect(clampStepAmount({ min: 0, max: 20, step: 5 }, 7), 'calé depuis le minimum').toBe(5);
    expect(clampStepAmount({ min: 2, max: 20, step: 5 }, 9)).toBe(7);
    // TOTALE : un champ vidé rend `NaN` (`Number('')`) — il ne traverse pas ; les infinis tombent
    // sur la borne qu'ils visent.
    expect(clampStepAmount({ min: 3, max: 100 }, Number.NaN)).toBe(3);
    expect(clampStepAmount({ min: 3, max: 100 }, Number.POSITIVE_INFINITY)).toBe(100);
    expect(clampStepAmount({ min: 3, max: 100 }, Number.NEGATIVE_INFINITY)).toBe(3);
  });

  it('le poseur d’état écrit le nombre BORNÉ sur l’étape courante, et l’applier le reçoit', () => {
    const h = hero();
    const st = quantityStep({ id: 'q', kind: cleDeFixture('mesure-quantite'), label: fixtureText('Combien ?'), actorId: h.id, min: 1, max: 100, value: 1 })!;
    startCascade(banc.getState, banc.setState, { title: fixtureText('T'), purpose: 'test', steps: [st] });
    get().jetRegler('cascade', 'quantite', 77, 'q');
    expect(get().pendingCascade!.participants[0].amount).toBe(77);
    // Hors plage : borné, jamais cru sur parole ; étape étrangère : no-op.
    get().jetRegler('cascade', 'quantite', 100000, 'q');
    expect(get().pendingCascade!.participants[0].amount).toBe(100);
    get().jetRegler('cascade', 'quantite', 3, 'autre-etape');
    expect(get().pendingCascade!.participants[0].amount).toBe(100);
    get().jetValider('cascade');
    expect(retenus).toEqual([100]);
    expect(get().pendingCascade).toBeNull();
  });

  /** MUTATION : la quantité rendue au pilote de cadence en Rapide (`noyau/combatAuto.ts`) — rouge. */
  it('en Rapide, la saisie attend le joueur ; en Auto, le pilote retient la valeur d’ouverture (#7854)', () => {
    const h = hero();
    const st = quantityStep({ id: 'q', kind: cleDeFixture('mesure-quantite'), label: fixtureText('Combien ?'), actorId: h.id, min: 1, max: 100, value: 30 })!;
    setCadence('rapide');
    startCascade(banc.getState, banc.setState, { title: fixtureText('T'), purpose: 'test', steps: [st] });
    banc.jusquA(() => false);
    expect([retenus, willAutoResolve(get()), get().pendingCascade?.cursor]).toEqual([[], false, 0]);
    setCadence('auto');
    expect(willAutoResolve(get())).toBe(true);
    banc.setState({ pendingCascade: get().pendingCascade });
    banc.jusquA(() => retenus.length > 0);
    expect(retenus).toEqual([30]);
  });

  it('résolution IMMÉDIATE : l’étape passe sur sa valeur d’ouverture, sans fenêtre ni défaut parallèle', () => {
    const h = hero();
    const st = quantityStep({ id: 'q', kind: cleDeFixture('mesure-quantite'), label: fixtureText('Combien ?'), actorId: h.id, min: 1, max: 100, value: 30 })!;
    runCascadeImmediate(banc.getState, banc.setState, [st]);
    expect(retenus).toEqual([30]);
    expect(get().pendingCascade, 'aucune fenêtre laissée pendante').toBeNull();
  });
});

describe('Seconde lecture d’un jet — Test COMBINÉ (LDB 12 l.202-208)', () => {
  const INITIATIVE = { label: 'Initiative', teste: { characteristic: 'initiative' as const }, target: 40, base: 40 };
  const lue = (roll: number, target: number, second = INITIATIVE) =>
    secondReadOf(second, jeterLEtape({ porteur: null, teste: { skill: { id: 'pari' } } }, { target, second }, roll))!;

  it('le MÊME dé tranche la seconde valeur (aucun second tirage)', () => {
    expect(lue(38, 55)).toMatchObject({ roll: 38, target: 40, base: 40, success: true, sl: 1 });
    // Le même dé peut réussir l'une et rater l'autre — c'est tout l'objet de la seconde lecture.
    expect(lue(48, 55)).toMatchObject({ success: false, target: 40 });
  });

  /** LDB 12 l.28 (bandes automatiques) ; LDB 12 l.92-94 (DR par dizaines) */
  it('cas DISCRIMINANTS : 96-00 rate même à cible 99, et le DR se compte par dizaines', () => {
    const cible99 = { ...INITIATIVE, target: 99 };
    expect(lue(97, 40, cible99), '97 ≤ 99 en arithmétique, mais 96-00 est un échec automatique').toMatchObject({ success: false, sl: -1 });
    expect(lue(45, 70), 'un échec de peu, même dizaine : 0 DR').toMatchObject({ success: false, sl: 0 });
  });

  it('sans déclaration ou sans jet : rien (une ligne ordinaire n’a qu’une lecture)', () => {
    expect(secondReadOf(undefined, { roll: 10, target: 50, sl: drFixe(4), success: verdictFixe(true) })).toBeUndefined();
    expect(secondReadOf(INITIATIVE, null)).toBeUndefined();
  });

  it('la PORTE transmet la déclaration jusqu’à l’étape : la fenêtre annonce ses DEUX cibles', () => {
    const h = hero();
    const st = monoStep({
      id: 'm', kind: cleDeFixture('mesure-quantite'), label: fixtureText('Test combiné'), actor: h,
      difficulty: 'intermediaire', ligne: { test: { skill: { id: 'pari' } } },
      second: { label: 'Initiative', teste: { characteristic: 'initiative' }, target: 40, base: 40, difficulty: 'intermediaire' },
      stake: combatStakeRef('taverne-partie', { values: { jeu: 'x', adversaire: 'y', mise: 'aucune' } }, catalogueDuProcessus()),
    })!;
    expect(st.second).toEqual({ label: 'Initiative', teste: { characteristic: 'initiative' }, target: 40, base: 40, difficulty: 'intermediaire' });
  });
});
