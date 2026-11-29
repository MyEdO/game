import { describe, it, expect } from 'vitest';
import { maniementDe, maniementDeLaForme } from './animation';
import type { FormeDArme } from './equipementDessine';
import { catalogueDeTest, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import type { Id } from '../data/schemas/grammaire/ref';
import type { RACINE_D_APPARENCE } from '../data/schemas/grammaire/sousListes';

const RACINE = 'animation-temoin-racine' as Id<'apparence', typeof RACINE_D_APPARENCE>;
const VARIANTE = 'animation-temoin-variante';
const FORME_MUETTE = 'animation-temoin-sans-maniement';
const GROUPE = 'animation-temoin-groupe';

const apparences: NonNullable<LivreDeTest['apparences.json']> = [
  { type: 'apparences', id: RACINE, label: 'Forme témoin', maniement: 'hampe' },
  { type: 'apparences', id: VARIANTE, label: 'Variante témoin', forme: { id: RACINE } },
  { type: 'apparences', id: FORME_MUETTE, label: 'Forme sans maniement' },
];

const source = { book: 'livre-de-base', page: 1 } as const;
const groupes: NonNullable<LivreDeTest['weaponGroups.json']> = [
  { type: 'weaponGroups', id: GROUPE, label: 'Groupe témoin', source, kind: 'weapon', maniement: 'escrime' },
  { type: 'weaponGroups', id: 'animation-inventaire', label: 'Groupe d’inventaire', source, kind: 'inventory' },
];
const cat = catalogueDeTest({ 'apparences.json': apparences, 'weaponGroups.json': groupes });

function arme(candidats: readonly string[], options: Partial<FormeDArme> = {}): FormeDArme {
  return { type: 'melee', subType: GROUPE, candidats, ...options };
}

describe('maniementDe', () => {
  it('prend le maniement de la forme servie par son catalogue avant le groupe', () => {
    const w = arme([VARIANTE, RACINE]);
    expect(maniementDe(w, cat)).toBe('hampe');
    expect(maniementDe(w, catalogueDeTest({ 'weaponGroups.json': groupes }))).toBe('escrime');
  });

  it('prend le maniement du groupe quand la forme n’en déclare aucun', () => {
    expect(maniementDe(arme([FORME_MUETTE]), cat)).toBe('escrime');
    expect(maniementDe(arme([]), cat)).toBe('escrime');
  });

  it('choisit le repli du type sans groupe d’arme et celui du corps sans arme', () => {
    expect(maniementDe(arme([], { subType: 'animation-inventaire' }), cat)).toBe('lame1m');
    expect(maniementDe(arme([], { type: 'distance', subType: 'inconnu' }), cat)).toBe('arc');
    expect(maniementDe(undefined, cat)).toBe('lame1m');
  });

  it('donne la priorité au maniement d’une arme naturelle', () => {
    expect(maniementDe(arme([RACINE], { natural: true, attackKind: 'tentacules' }), cat)).toBe('entraves');
  });

  it('suit la forme résolue d’une arme de mêlée qui prend une forme de tir', () => {
    const catalogue = catalogueDeTest({
      'apparences.json': [{ type: 'apparences', id: 'animation-forme-invoquee', label: 'Forme invoquée', maniement: 'arbalete' }],
      'weaponGroups.json': groupes,
    });
    expect(maniementDe(arme(['animation-forme-invoquee']), catalogue)).toBe('arbalete');
  });
});

describe('maniementDeLaForme', () => {
  it('résout la racine d’une variante sous chaque catalogue', () => {
    const autre = catalogueDeTest({
      'apparences.json': [{ type: 'apparences', id: RACINE, label: 'Autre racine', maniement: 'lourde2m' }, apparences[1]],
    });
    expect(maniementDeLaForme(RACINE, cat)).toBe('hampe');
    expect(maniementDeLaForme(VARIANTE, autre)).toBe('lourde2m');
    expect(maniementDeLaForme(VARIANTE, cat)).toBe('hampe');
    expect(maniementDeLaForme(FORME_MUETTE, cat)).toBeUndefined();
    expect(maniementDeLaForme('animation-inconnue', cat)).toBeUndefined();
  });
});
