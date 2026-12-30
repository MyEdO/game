import { describe, expect, it } from 'vitest';
import { catalogueDeTest, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { jugerSousCatalogue } from '../data/schemas/catalogue/references';
import { idDe } from '../data/schemas/grammaire/ref';
import { gabaritDObjet } from './items/gabarit';
import { armeAuProfilDeLaForme, conjureFormOptions, specDArmeInvoquee, type OpDArmeAuProfil } from './conjuredWeapons';
import type { Combatant } from './types';

describe('Formes d’arme invoquée', () => {
  // LDB 47 l.319 ; LRCC 23 l.69
  it('lit le registre du groupe de la forme dans chaque catalogue et conserve son profil', () => {
    const source = { book: 'livre-de-base', page: 1 } as const;
    const groupe = {
      id: 'groupe-invoque-du-banc', type: 'weaponGroups', label: 'Groupe du banc', source,
      kind: 'weapon',
    } as const;
    const a = catalogueDeTest({ 'weaponGroups.json': [{ ...groupe, combat: 'melee' }] });
    const b = catalogueDeTest({ 'weaponGroups.json': [{ ...groupe, combat: 'distance' }] });
    const groupeId = jugerSousCatalogue(a, () => idDe('weaponGroup').parse(groupe.id));
    const modele = {
      id: 'hampe-du-banc', type: 'trappings', label: 'Hampe du banc', accord: 'feminin', source,
      categorie: 'melee', subType: { id: groupeId }, availability: null, price: null,
      reach: 'Longue', hands: 2, qualities: [],
    } satisfies NonNullable<LivreDeTest['trappings.json']>[number];
    const invoquer = (cat: typeof a) => specDArmeInvoquee(
      (id) => id === modele.id ? modele : undefined,
      { op: 'grantWeapon', label: 'Invocation', damage: 4, chooseForm: true },
      4, 18, undefined, modele.id, 'invocation-du-banc', cat,
    );
    const profil = { label: 'Invocation (Hampe du banc)', subType: groupe.id, reach: 'Longue', hands: 2, range: 18 };
    expect(invoquer(a)).toMatchObject({ ...profil, type: 'melee' });
    expect(invoquer(b)).toMatchObject({ ...profil, type: 'distance' });
    expect(invoquer(a)).toMatchObject({ ...profil, type: 'melee' });
  });

  // LDB 47 l.319
  it('propose la forme d’une arme et la Spé d’une compétence du catalogue passé', () => {
    const source = { book: 'livre-de-base', page: 1 } as const;
    const lanceur = {
      skills: [{ id: 'escrime-du-banc', spec: 'escrime', characteristic: 'capacite-de-combat', advances: 10 }],
    } satisfies Pick<Combatant, 'skills'>;
    const cat = catalogueDeTest({
      'skills.json': [{
        id: 'escrime-du-banc', type: 'skills', label: 'Escrime du banc', source,
        specsSource: 'weaponGroupsMelee', characteristic: 'capacite-de-combat', acces: 'base',
      }],
      'trappings.json': [{
        id: 'rapiere-du-banc', type: 'trappings', label: 'Rapière du banc', accord: 'feminin', source,
        categorie: 'melee', subType: { id: 'escrime' }, availability: null, price: null, qualities: [],
      }],
    });

    expect(conjureFormOptions(lanceur, catalogueDeTest({ 'trappings.json': [] })))
      .toEqual([{ weapon: 'arme-simple', group: 'base' }]);
    expect(conjureFormOptions(lanceur, cat)).toEqual([{ weapon: 'rapiere-du-banc', group: 'escrime' }]);
  });

  // LDB 47 l.319
  it('retient la même arme privée lorsque son catalogue supplante Inoffensive', () => {
    const source = { book: 'livre-de-base', page: 1 } as const;
    const inoffensive = {
      id: 'inoffensive', type: 'qualities', label: 'Inoffensive', polarite: 'defaut', subType: 'arme', source,
      passive: [{ op: 'weaponDamageMod', armureDoublee: true, sansMinimumDeBlessure: true }],
    } satisfies NonNullable<LivreDeTest['qualities.json']>[number];
    const atout = {
      id: 'qualite-d-invocation-du-banc', type: 'qualities', label: 'Atout du banc',
      polarite: 'atout', subType: 'arme', source,
    } as const;
    const catalogueDesQualites = catalogueDeTest({ 'qualities.json': [inoffensive, atout] });
    const atoutId = jugerSousCatalogue(catalogueDesQualites, () => idDe('quality').parse(atout.id));
    const arme = {
      id: 'arme-a-invoquer-du-banc', type: 'trappings', label: 'Arme à invoquer du banc', accord: 'feminin', source,
      categorie: 'melee', subType: { id: 'base' }, availability: null, price: null,
      qualities: [{ id: 'inoffensive' }, { id: atoutId }],
    } satisfies NonNullable<LivreDeTest['trappings.json']>[number];
    const a = catalogueDeTest({
      'trappings.json': [arme],
      'qualities.json': [inoffensive, { ...atout, capabilities: { beats: ['inoffensive'] } }],
    });
    const b = catalogueDeTest({ 'trappings.json': [arme], 'qualities.json': [inoffensive, atout] });

    expect(gabaritDObjet(arme.id, undefined, undefined, a)).toMatchObject({ trappingId: arme.id });
    expect(gabaritDObjet(arme.id, undefined, undefined, b)).toMatchObject({ trappingId: arme.id });
    const lanceur = { skills: [] } satisfies Pick<Combatant, 'skills'>;
    const formeLocale = [{ weapon: arme.id, group: 'base' }];
    expect(conjureFormOptions(lanceur, a)).toEqual(formeLocale);
    expect(conjureFormOptions(lanceur, b)).toEqual([{ weapon: 'arme-simple', group: 'base' }]);
    expect(conjureFormOptions(lanceur, a)).toEqual(formeLocale);
  });

  describe('au profil de sa forme : CRB 070 l.415', () => {
    const page = (n: number) => ({ book: 'livre-de-base', page: n });
    const arme = (id: string, n: number, subType: string, plus: object = {}) => ({
      id, type: 'trappings', label: id, accord: 'feminin', source: page(n), categorie: 'melee', subType: { id: subType }, availability: null, price: null, qualities: [], ...plus,
    }) as unknown as NonNullable<LivreDeTest['trappings.json']>[number];
    const cat = catalogueDeTest({
      'qualities.json': [{ id: 'atout-du-banc', type: 'qualities', label: 'Atout', polarite: 'atout', subType: 'arme', source: page(1) }, { id: 'aura-du-banc', type: 'qualities', label: 'Aura', polarite: 'atout', subType: 'arme', source: page(1) }],
      'trappings.json': [
        arme('masse-du-banc', 7, 'base', { damage: { plusBF: true, flat: 6 }, reach: 'Longue', hands: 2, enc: 3, qualities: [{ id: 'atout-du-banc' }] }),
        arme('lame-du-banc', 7, 'escrime'), arme('arc-du-banc', 7, 'arc', { categorie: 'ranged' }), arme('dague-du-banc', 8, 'base'),
      ],
    });
    const op = { op: 'grantWeapon', label: 'Invocation', chooseForm: true, profilDeLaForme: true, formesDe: page(7), qualities: ['aura-du-banc'] } as unknown as OpDArmeAuProfil;

    it('les armes de mêlée de la page, sans égard aux Compétences, les Spé connues d’abord', () => {
      const lanceur = { skills: [] } satisfies Pick<Combatant, 'skills'>;
      expect(conjureFormOptions(lanceur, cat, op.formesDe).map((f) => f.weapon)).toEqual(['masse-du-banc', 'lame-du-banc']);
      expect(conjureFormOptions(lanceur, cat).map((f) => f.weapon)).toEqual(['masse-du-banc', 'dague-du-banc']);
    });
    it('l’arme garde les Dégâts, l’Allonge, les mains et les Qualités de sa fiche, plus celles de l’op', () => {
      const posee = armeAuProfilDeLaForme(op, 'masse-du-banc', 'u', undefined, undefined, cat);
      expect(posee).toMatchObject({ uid: 'u', label: 'Invocation (masse-du-banc)', damage: { plusBF: true, flat: 6 }, reach: 'Longue', hands: 2, enc: 0, conjured: true });
      expect(posee.qualities).toEqual([{ id: 'atout-du-banc' }, { id: 'aura-du-banc' }]);
    });
  });
});
