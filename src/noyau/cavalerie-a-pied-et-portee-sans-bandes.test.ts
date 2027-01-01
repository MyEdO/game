/**
 * Deux règles de Groupe d'arme lues par les coutures de l'attaque : l'arme de Cavalerie à une main maniée à pied
 * (`improviseeAPied`, `weaponContextOf` → `effectiveWeapon`), et l'arme sans fourchette de portée (`reglesIgnorees`,
 * l'arme sinon son Groupe, lue par la porte des bandes de portée). CRB 086 l.23 ; LDB 62 l.74 ; LDB 62 l.101 ;
 * CRB 086 l.198
 */
import { describe, expect, it } from 'vitest';
import { bibliothequeDe, composer, entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { catalogueDeTest, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { attackModifiers } from '../engine/modificateursDAttaque';
import { rangedDefenseModes } from '../engine/toucheResolue';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { ARME_IMPROVISEE, CORPS_A_CORPS, QUALITES_D_ARME, REGLES_DU_COMBAT } from '../engine/armesDeTest.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { weaponFromItem } from '../engine/items/lots';
import { RANGEES_DE_REGLE } from '../engine/ruleRefs';
import { montantDe, type Combatant, type SkillInstance, type Weapon } from '../engine/types';
import { effectiveWeapon } from '../engine/weaponDamage';
import { inFiringBand } from './combat/oups';
import { weaponContextOf } from './combat/arme';

type Groupe = Extract<NonNullable<LivreDeTest['weaponGroups.json']>[number], { kind: 'weapon' }>;
type Objet = NonNullable<LivreDeTest['trappings.json']>[number];
const SOURCE = { book: 'livre-de-base', page: 296 } as const;
const C5 = { coeur: '5e' } as const;

const groupe = (id: string, combat: 'melee' | 'distance', champs: Partial<Groupe> = {}): Groupe =>
  ({ id, type: 'weaponGroups', label: `Groupe ${id}`, kind: 'weapon', combat, source: SOURCE, ...champs });
const arme = (id: string, subType: string, categorie: 'melee' | 'distance', champs: Partial<Objet> = {}): Objet =>
  ({ id, type: 'trappings', label: id, accord: 'masculin', categorie, subType: { id: subType }, damage: { plusBF: true, flat: 4 },
    ...(categorie === 'melee' ? { reach: 'Moyenne' } : { range: 40 }), qualities: [], availability: null, price: null, source: SOURCE, ...champs }) as Objet;

/** Les bandes de la table de portée, chacune à son modificateur : Moyenne, la Portée même, sans modificateur. */
const MODIFICATEURS = [40, 20, 0, -10, -30];

const LIVRE: LivreDeTest = {
  'qualities.json': QUALITES_D_ARME,
  'skills.json': [CORPS_A_CORPS,
    { id: 'projectiles', type: 'skills', label: 'Projectiles', characteristic: 'capacite-de-tir', acces: 'base', specsSource: 'weaponGroupsRanged', source: SOURCE }],
  'reglesOptionnelles.json': REGLES_DU_COMBAT,
  'regles.json': [
    { id: 'portee-d-une-arme', type: 'regles', label: 'Bandes du témoin', source: SOURCE, desc: '',
      rangees: RANGEES_DE_REGLE['portee-d-une-arme'].map((id, i) => ({
        id, label: id, value: MODIFICATEURS[i]!, famille: 'circonstance', plafond: [0.1, 0.5, 1, 2, 3][i],
      })) },
  ],
  'weaponGroups.json': [
    groupe('base', 'melee'),
    groupe('cavalerie', 'melee', { uneMainMonte: true, variants: [{ when: C5, source: SOURCE, improviseeAPied: true }] }),
    groupe('arc', 'distance'),
    groupe('entraves', 'distance', { variants: [{ when: { coeur: '4e' }, source: SOURCE, reglesIgnorees: ['portee-d-une-arme'] }] }),
  ],
  'trappings.json': [
    ARME_IMPROVISEE,
    arme('sabre-de-temoin', 'cavalerie', 'melee', { manieAussi: { base: { aPied: true } } }),
    arme('arc-de-temoin', 'arc', 'distance'),
    arme('lasso-de-temoin', 'entraves', 'distance', { variants: [{ when: C5, source: SOURCE, reglesIgnorees: ['portee-d-une-arme'] }] }),
    arme('filet-de-temoin', 'entraves', 'distance'),
  ],
};

const C4: Catalogue = catalogueDeTest(LIVRE);
const C5C: Catalogue = composer(bibliothequeDe(C4), { regles: {}, coeur: '5e' });

const cac = (spec: string): SkillInstance => ({ id: 'corps-a-corps', characteristic: 'capacite-de-combat', spec, advances: 20 });
const tenue = (id: string, cat: Catalogue): Weapon => weaponFromItem(itemFromTrappingById(id, idsDeTest, undefined, undefined, cat)!, 'main', undefined, undefined, cat);

describe('une arme de Cavalerie à une main maniée à pied prend le profil improvisé, sous 5e (CRB 086 l.23)', () => {
  /** Les Dégâts de l'arme que l'attaque de `c` joue (`weaponContextOf`). */
  const degats = (c: Combatant, cat: Catalogue) => {
    const w = tenue('sabre-de-temoin', cat);
    return effectiveWeapon(w, weaponContextOf(c, w, undefined, undefined, cat), cat).damage;
  };
  const PROFIL = { plusBF: true, flat: 4 };
  const IMPROVISE = ARME_IMPROVISEE.damage;

  it('à pied, sans maniement à pied : improvisée', () => {
    expect(degats(combattantDeTest({ skills: [cac('cavalerie')] }), C5C)).toEqual(IMPROVISE);
  });

  it('monté : l’arme entière', () => {
    expect(degats(combattantDeTest({ mountId: 'cheval', skills: [cac('cavalerie')] }), C5C)).toEqual(PROFIL);
  });

  it('à pied, maniée par son maniement à pied (« unless otherwise stated ») : l’arme entière', () => {
    expect(degats(combattantDeTest({ skills: [cac('base')] }), C5C)).toEqual(PROFIL);
  });

  it('sous 4e, à pied : l’arme entière (LDB 62 l.141)', () => {
    expect(degats(combattantDeTest({ skills: [cac('cavalerie')] }), C4)).toEqual(PROFIL);
  });
});

describe('une arme sans fourchette de portée tire jusqu’à sa Portée, sans bande (LDB 62 l.101 ; CRB 086 l.198)', () => {
  const tireur = (): Combatant => combattantDeTest({ id: 'tireur', pos: { x: 0, y: 0 } });
  const cible = (x: number): Combatant => combattantDeTest({ id: 'cible', camp: 'ennemis', pos: { x, y: 0 } });
  const objet = (cat: Catalogue) => (id: string) => entreeDe('trappings', id, cat);
  /** À `cases` cases (2 m chacune) de la cible de Portée 40 m : la ligne de portée, l'Esquive de bout portant, la portée. */
  const tir = (id: string, cases: number, cat: Catalogue) => {
    const [a, c, w] = [tireur(), cible(cases), tenue(id, cat)];
    const m = attackModifiers(a, null, w, { kind: 'distance', distanceTiles: cases, metresPerTile: 2, resolveTrapping: objet(cat) }, cat);
    const lignes = [...m.mods, ...m.modsDR].filter((l) => l.ref?.id === 'portee-d-une-arme').map(montantDe);
    return { lignes, esquive: rangedDefenseModes(objet(cat), a, c, w, cases, false, 2, undefined, cat).includes('esquive'), aPortee: inFiringBand(objet(cat), null, a, c, w, cat) };
  };

  // Sous 5e, la ligne de la table compte au DR (CRB 036 l.158).
  it.each([['4e', C4, 1], ['5e', C5C, 10]] as const)('sous %s, une arme du Groupe Arc : bout portant, bandes, triple Portée', (_coeur, cat, echelle) => {
    expect(tir('arc-de-temoin', 1, cat)).toEqual({ lignes: [40 / echelle], esquive: true, aPortee: true });
    expect(tir('arc-de-temoin', 30, cat)).toEqual({ lignes: [-10 / echelle], esquive: false, aPortee: true });
    expect(tir('arc-de-temoin', 61, cat).aPortee).toBe(false);
  });

  it.each([
    ['4e, Lasso (Groupe Entraves)', 'lasso-de-temoin', C4],
    ['4e, Filet (Groupe Entraves)', 'filet-de-temoin', C4],
    ['5e, Lasso (l’arme)', 'lasso-de-temoin', C5C],
  ] as const)('%s : aucun modificateur ni bout portant jusqu’à sa Portée, hors de portée au-delà', (_cas, id, cat) => {
    expect(tir(id, 1, cat)).toEqual({ lignes: [], esquive: false, aPortee: true });
    expect(tir(id, 20, cat)).toEqual({ lignes: [], esquive: false, aPortee: true });
    expect(tir(id, 21, cat).aPortee).toBe(false);
  });

  it('5e, Filet : le Groupe Entraves n’ôte plus les bandes', () => {
    expect(tir('filet-de-temoin', 1, C5C)).toEqual({ lignes: [4], esquive: true, aPortee: true });
    expect(tir('filet-de-temoin', 30, C5C).aPortee).toBe(true);
  });
});
