import { socialPsychLabel } from './skills.testkit';
import { sourceInterlocuteur } from './psychology';
import { elanFixe } from './elan.testkit';
import { describe, it, expect } from 'vitest';
import { isSocialTest, modificateursSociauxPsy } from './skills';
import { candidatsDuGroupe } from './testDeGroupe';
import type { Combatant } from './types';
import { ciblePsy } from './psych/ciblage';
import { catalogueDeTest, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { blessuresSurLeProfil, blessuresDeBase } from './combattantDeTest.testkit';
import { LIVRE_DES_COMPETENCES } from './competencesDeTest.testkit';

const source = { book: 'livre-de-base', page: 190 } as const;
/** Trait psychologique ciblé dont le malus social « contenu » vaut `containedSocialMod`. */
type Psychologie = NonNullable<LivreDeTest['psychology.json']>[number];
const psy = (id: string, label: string, containedSocialMod: number): Psychologie =>
  ({ id, type: 'psychology', marqueCouleur: '#c86a30', rendu: null, label, targets: ['groupe', 'individu'], source, containedSocialMod });
const sous = (animosite: Psychologie) => catalogueDeTest({
  ...LIVRE_DES_COMPETENCES,
  'psychology.json': [animosite, psy('prejuge', 'Préjugé', -10)],
});
const cat = sous(psy('animosite', 'Animosité', -20));

function mk(opts: Partial<Combatant>): Combatant {
  return blessuresSurLeProfil({ id: 'c', label: 'c', camp: 'ennemis', advantage: elanFixe(0), conditions: [], characteristics: { sociabilite: 40 } as never, psychState: [], psychTraits: [], groups: [], weapons: [], armour: {} as never, skills: [], talents: [], movement: 4, wounds: blessuresDeBase(10), ...opts }) as Combatant;
}

describe('socialPsychMod — pénalités de Sociabilité psy (LDB 21, P3)', () => {
  it('Animosité POSSÉDÉE (trait), non testée → −20 « contenu » (hors combat : pas d’affliction, l.21)', () => {
    const tester = mk({ psychTraits: [{ type: 'animosite', cible: ciblePsy.groupe('elfe') }] });
    expect(modificateursSociauxPsy(tester, sourceInterlocuteur(['elfe', 'soldat']), cat).mods.reduce((n, l) => n + l.value, 0)).toBe(-20);
    expect(modificateursSociauxPsy(tester, sourceInterlocuteur(['humain']), cat).mods.reduce((n, l) => n + l.value, 0)).toBe(0); // hors groupe
  });
  it('Animosité ACTIVE (Test de Psy ÉCHOUÉ) → 0 : compulsion d’attaque, PAS le malus social contenu (LDB 21 l.21)', () => {
    const tester = mk({ psychTraits: [{ type: 'animosite', cible: ciblePsy.groupe('elfe') }], psychState: [{ type: 'animosite', cible: ciblePsy.groupe('elfe'), active: true }] });
    expect(modificateursSociauxPsy(tester, sourceInterlocuteur(['elfe']), cat).mods.reduce((n, l) => n + l.value, 0)).toBe(0);
  });
  it('Animosité RÉSISTÉE (Test de Psy RÉUSSI, active:false) → −20 : c’est précisément l’effet du succès (LDB 21 l.19)', () => {
    const tester = mk({ psychTraits: [{ type: 'animosite', cible: ciblePsy.groupe('elfe') }], psychState: [{ type: 'animosite', cible: ciblePsy.groupe('elfe'), active: false }] });
    expect(modificateursSociauxPsy(tester, sourceInterlocuteur(['elfe']), cat).mods.reduce((n, l) => n + l.value, 0)).toBe(-20);
  });
  it('Préjugé (trait possédé) vs le groupe → −10 (l.43-52)', () => {
    const tester = mk({ psychTraits: [{ type: 'prejuge', cible: ciblePsy.groupe('nain') }] });
    expect(modificateursSociauxPsy(tester, sourceInterlocuteur(['nain']), cat).mods.reduce((n, l) => n + l.value, 0)).toBe(-10);
    expect(modificateursSociauxPsy(tester, sourceInterlocuteur(['elfe']), cat).mods.reduce((n, l) => n + l.value, 0)).toBe(0);
  });
  it('Animosité + Préjugé cumulent (−30)', () => {
    const tester = mk({ psychTraits: [{ type: 'animosite', cible: ciblePsy.groupe('peau-verte') }, { type: 'prejuge', cible: ciblePsy.groupe('peau-verte') }] });
    expect(modificateursSociauxPsy(tester, sourceInterlocuteur(['peau-verte']), cat).mods.reduce((n, l) => n + l.value, 0)).toBe(-30);
  });
  it('ignoreAnimosity (« meilleur ami ») : le malus contenu d’Animosité/Préjugé DISPARAÎT tant que l’effet dure', () => {
    const tester = mk({
      psychTraits: [{ type: 'animosite', cible: ciblePsy.groupe('peau-verte') }, { type: 'prejuge', cible: ciblePsy.groupe('peau-verte') }],
      activeEffects: [{ label: 'Ivresse', bonus: 0, duration: { scale: 'permanent' }, ignoreAnimosity: true }],
    });
    expect(modificateursSociauxPsy(tester, sourceInterlocuteur(['peau-verte']), cat).mods.reduce((n, l) => n + l.value, 0)).toBe(0);
  });
  it('effet EXPIRÉ (activeEffects vide) → le malus contenu revient', () => {
    const tester = mk({ psychTraits: [{ type: 'animosite', cible: ciblePsy.groupe('peau-verte') }], activeEffects: [] });
    expect(modificateursSociauxPsy(tester, sourceInterlocuteur(['peau-verte']), cat).mods.reduce((n, l) => n + l.value, 0)).toBe(-20);
  });
  it('socialPsychLabel : libellé lisible du malus (ou undefined)', () => {
    expect(socialPsychLabel(mk({ psychTraits: [{ type: 'animosite', cible: ciblePsy.groupe('elfe') }] }), sourceInterlocuteur(['elfe']), cat)).toBe('Animosité −20');
    expect(socialPsychLabel(mk({ psychTraits: [{ type: 'animosite', cible: ciblePsy.groupe('peau-verte') }, { type: 'prejuge', cible: ciblePsy.groupe('peau-verte') }] }), sourceInterlocuteur(['peau-verte']), cat)).toBe('Animosité −20 · Préjugé −10');
    expect(socialPsychLabel(mk({}), sourceInterlocuteur(['elfe']), cat)).toBeUndefined();
  });
});

describe('isSocialTest — un Test est-il de Sociabilité ? (LDB 21)', () => {
  it('Caractéristique Soc → vrai', () => {
    expect(isSocialTest({ characteristic: 'sociabilite' }, cat)).toBe(true);
    expect(isSocialTest({ characteristic: 'force' }, cat)).toBe(false);
  });
  it('Compétence basée sur Soc (Charme, Marchandage) → vrai ; autre → faux', () => {
    expect(isSocialTest({ skill: { id: 'charme' } }, cat)).toBe(true);
    expect(isSocialTest({ skill: { id: 'marchandage' } }, cat)).toBe(true);
    expect(isSocialTest({ skill: { id: 'escalade' } }, cat)).toBe(false);
  });
});

describe('candidatsDuGroupe — modificateur par acteur (sélection avec malus psy intégré)', () => {
  it('choisit le membre dont la valeur EFFECTIVE (avec malus) est la meilleure', () => {
    const a = mk({ id: 'a', label: 'A', characteristics: { sociabilite: 50 } as never, psychTraits: [{ type: 'animosite', cible: ciblePsy.groupe('elfe') }] }); // 50 − 20 = 30
    const b = mk({ id: 'b', label: 'B', characteristics: { sociabilite: 40 } as never }); // 40, pas de malus
    const mod = (c: Combatant) => modificateursSociauxPsy(c, sourceInterlocuteur(['elfe']), cat).mods.reduce((n, l) => n + l.value, 0);
    const best = candidatsDuGroupe([a, b], { characteristic: 'sociabilite' }, { extraMod: mod }, cat)?.propose;
    expect(best?.actor.id).toBe('b'); // B (40) > A (30 après malus) malgré la Soc brute plus basse
    expect(best?.valeur).toBe(40);
  });
});

it('nomme et applique le malus social que déclare le catalogue reçu', () => {
  const a = sous(psy('animosite', 'Animosité du Nord', -7));
  const b = sous(psy('animosite', 'Animosité du Sud', -13));
  const tester = mk({ psychTraits: [{ type: 'animosite', cible: ciblePsy.groupe('elfe') }] });

  expect([a, b, a].map((sous) => {
    const [ligne] = modificateursSociauxPsy(tester, sourceInterlocuteur(['elfe']), sous).mods;
    return [modificateursSociauxPsy(tester, sourceInterlocuteur(['elfe']), sous).mods.reduce((n, l) => n + l.value, 0), ligne.label, ligne.value];
  })).toEqual([[-7, 'Animosité du Nord', -7], [-13, 'Animosité du Sud', -13], [-7, 'Animosité du Nord', -7]]);
});
