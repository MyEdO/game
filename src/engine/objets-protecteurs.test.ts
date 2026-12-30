/**
 * Ce qu'un objet porté évite à son porteur : les Dégâts d'une attaque, l'usure de l'armure, un Trait Psychologique, le
 * premier État ou la première Blessure Critique d'une période, la portée de ses `testMod`, et la part des Blessures
 * qu'inflige un membre du Groupe qu'il vise. ADE II 21 l.466, l.477-483
 */
import { describe, expect, it } from 'vitest';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import type { SpellData } from '../data';
import type { LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { combattantDeTest } from './combattantDeTest.testkit';
import { combatTestPenalty, testStatePenalty } from './porteeDUnTest';
import { poserLEtat } from './poseDesEtats';
import { idsDeTest } from './idsDeTest.testkit';
import { damageArmour, userLArmure } from './items/usure';
import { itemFromTrappingById } from './items/gabarit';
import { recomputeLoadout } from './items/armesDuPorteur';
import { evaluateMissile } from './testDeMagie';
import { type CastResult } from './magic';
import { applyOps } from './ops';
import { eviterLePremier } from './premierEvite';
import { psychImmuneToFrom, sourceCombattant } from './psychology';
import { drFixe } from './tests.testkit';
import type { Combatant } from './types';
import { woundsFromHit } from './woundsCalc';
import { poserLInventaire } from './items/pose';

type Objet = NonNullable<LivreDeTest['trappings.json']>[number];
const source = { book: 'livre-du-banc', page: 1 };
const objet = (id: string, passive: Objet['passive'], champs: Pick<Objet, 'specsSource'> = {}): Objet => ({
  id, type: 'trappings', label: id, accord: 'feminin', categorie: 'trapping', subType: null, availability: null, qualities: [], price: null, source, passive, ...champs,
});
const veste = (id: string): Objet => ({
  id, type: 'trappings', label: id, accord: 'feminin', categorie: 'armor', subType: { id: 'cuir-souple' }, enc: 1, localisation: 'Corps', pa: 2, availability: null, qualities: [], price: null, source,
});
const GRENOUILLES = 'grenouilles-742';
const cat = catalogueAvec({
  'groups.json': [{ id: GRENOUILLES, type: 'groups', label: 'Grenouilles' }, { id: 'crapauds-742', type: 'groups', label: 'Crapauds' }],
  'trappings.json': [
    objet('cuivre', [{ op: 'mitigateIncoming', mode: 'degats', amount: 2 }, { op: 'testMod', amount: 30, skills: [{ id: 'resistance' }], contexte: 'poison' }]),
    objet('aube', [{ op: 'briseALaPlaceDeLArmure' }]),
    objet('argent', [{ op: 'immunitePsy', psychTypes: ['peur'] }]),
    objet('charme', [{ op: 'premierEvite', quoi: 'etat', etat: { id: 'extenue' }, periode: 'jour' }]),
    objet('coupe', [{ op: 'premierEvite', quoi: 'blessureCritique', periode: 'jour' }]),
    objet('bague', [{ op: 'mitigateIncoming', mode: 'diviser', par: 2, groupe: { id: '$arg' } }], { specsSource: 'creaturesVisees' }),
    veste('veste'),
  ],
});

/** Un héros d'Endurance 30 qui porte les objets `ids`, chacun d'uid son id. */
function porteur(...ids: string[]): Combatant {
  const c = combattantDeTest({ id: 'h', label: 'Hans', camp: 'groupe' });
  poserLInventaire(c, ids.map((id) => ({ ...itemFromTrappingById(id, idsDeTest, undefined, undefined, cat)!, uid: id, equipped: true })));
  recomputeLoadout(c, cat);
  return c;
}
const pions = (c: Combatant, id: string): number => c.conditions.filter((e) => e.id === id).reduce((n, e) => n + (e.value ?? 1), 0);

describe('Dégâts en moins (ADE II 21 l.481)', () => {
  const PROJECTILE = { id: 'projectile', type: 'spells', label: 'Projectile', missile: true, damage: 12 } as unknown as SpellData;
  const INCANTATION: CastResult = { cast: true, roll: 44, target: 60, sl: drFixe(4), isCritical: false, isFumble: false };
  const parProjectile = (c: Combatant): number => evaluateMissile(combattantDeTest({ id: 'm', camp: 'ennemis' }), c, PROJECTILE, INCANTATION, undefined, 0, cat).woundsLost!;

  it('un coup d’arme et un Projectile magique en retranchent autant, au minimum une Blessure', () => {
    const [nu, protege] = [porteur(), porteur('cuivre')];
    const coup = (c: Combatant, degats: number): number => woundsFromHit(undefined, c, 'corps', degats, 0, 1, undefined, cat);
    expect(coup(nu, 12) - coup(protege, 12)).toBe(2);
    expect(coup(protege, 1)).toBe(1);
    expect(parProjectile(nu) - parProjectile(protege)).toBe(2);
  });
});

describe('Blessures divisées contre une créature (ADE II 21 l.466)', () => {
  const PROJECTILE = { id: 'projectile', type: 'spells', label: 'Projectile', missile: true, damage: 12 } as unknown as SpellData;
  const INCANTATION: CastResult = { cast: true, roll: 44, target: 60, sl: drFixe(4), isCritical: false, isFumble: false };
  const auteurDe = (...groups: string[]): Combatant => combattantDeTest({ id: 'a', camp: 'ennemis', groups });
  const grenouille = auteurDe(GRENOUILLES);
  /** Le porteur d'une bague par Groupe de `specs`, `undefined` pour une bague sans Groupe. */
  const bague = (...specs: (string | undefined)[]): Combatant => {
    const c = porteur(...specs.map(() => 'bague'));
    c.items!.forEach((i, k) => { i.uid = `bague-${k}`; if (specs[k]) i.spec = specs[k]; });
    return c;
  };
  const parCoup = (c: Combatant, auteur: Combatant | undefined): number => woundsFromHit(undefined, c, 'corps', 12, 0, 1, auteur, cat);
  const parProjectile = (c: Combatant, auteur: Combatant): number => evaluateMissile(auteur, c, PROJECTILE, INCANTATION, undefined, 0, cat).woundsLost!;
  const parOp = (c: Combatant, auteur: Combatant): number => {
    const avant = c.wounds.current;
    applyOps(c, [{ op: 'wounds', amount: 5 }], { auteurId: auteur.id, caster: auteur, idNeuf: idsDeTest, catalogue: cat });
    return avant - c.wounds.current;
  };

  it('le coup, le Projectile magique et l’effet du membre du Groupe perdent la moitié, arrondie au supérieur', () => {
    expect([parCoup(porteur(), grenouille), parCoup(bague(GRENOUILLES), grenouille)]).toEqual([9, 5]);
    expect(parProjectile(bague(GRENOUILLES), grenouille)).toBe(Math.ceil(parProjectile(porteur(), grenouille) / 2));
    expect([parOp(porteur(), grenouille), parOp(bague(GRENOUILLES), grenouille)]).toEqual([5, 3]);
  });
  it.each([
    ['une autre créature', bague(GRENOUILLES), auteurDe('crapauds-742')],
    ['un auteur inconnu', bague(GRENOUILLES), undefined],
    ['une bague sans Groupe', bague(undefined), grenouille],
  ])('%s : les Blessures restent entières', (_, c, auteur) => {
    expect(parCoup(c, auteur)).toBe(9);
  });
  it('le porteur du Groupe qu’il vise se blesse en entier', () => {
    const c = Object.assign(bague(GRENOUILLES), { groups: [GRENOUILLES] });
    expect(parOp(c, c)).toBe(5);
  });
  it('deux bagues contre le même Groupe divisent une fois, une par Groupe protège des deux', () => {
    expect(parCoup(bague(GRENOUILLES, GRENOUILLES), grenouille)).toBe(5);
    const c = bague(GRENOUILLES, 'crapauds-742');
    expect([parCoup(c, grenouille), parCoup(c, auteurDe('crapauds-742'))]).toEqual([5, 5]);
  });
});

describe('objet qui se brise à la place de l’armure (ADE II 21 l.478)', () => {
  it.each([['un coup', (c: Combatant) => damageArmour(c, 'corps', cat)], ['la pourriture du cuir', (c: Combatant) => userLArmure(c, { op: 'damageArmour', matiere: 'cuir' }, cat)]] as const)('%s : l’objet se brise, puis l’armure s’use', (_, user) => {
    const c = porteur('veste', 'aube');
    expect(user(c)).toMatchObject({ objet: { id: 'aube' }, issue: 'brisee' });
    expect(c.items!.map((i) => [i.uid, i.destroyed ?? false, i.usure])).toEqual([['veste', false, undefined], ['aube', true, undefined]]);
    expect(c.armour.corps).toBe(2);
    expect(user(c)).toMatchObject({ issue: 'usee' });
    expect(c.armour.corps).toBe(1);
  });
});

describe('immunité à un Trait Psychologique (ADE II 21 l.482)', () => {
  it('la Peur ne prend plus, la Terreur si', () => {
    const ogre = sourceCombattant(combattantDeTest({ id: 'o', camp: 'ennemis' }));
    expect(psychImmuneToFrom(porteur('argent'), ogre, 'peur', cat)).toBe(true);
    expect(psychImmuneToFrom(porteur('argent'), ogre, 'terreur', cat)).toBe(false);
    expect(psychImmuneToFrom(porteur(), ogre, 'peur', cat)).toBe(false);
  });
});

describe('premier évité d’une période (ADE II 21 l.483, l.501)', () => {
  it('le premier Exténué du jour est évité, le suivant pas, ni un autre État', () => {
    const c = porteur('charme');
    poserLEtat(c, 'a-terre', 1, cat);
    expect(pions(c, 'a-terre')).toBe(1);
    poserLEtat(c, 'extenue', 1, cat);
    expect(pions(c, 'extenue')).toBe(0);
    poserLEtat(c, 'extenue', 1, cat);
    expect(pions(c, 'extenue')).toBe(1);
    delete c.premiersDuJour;
    poserLEtat(c, 'extenue', 1, cat);
    expect(pions(c, 'extenue')).toBe(1);
  });

  it('la première Blessure Critique du jour se compte à part d’un État', () => {
    const c = porteur('charme', 'coupe');
    expect(eviterLePremier(c, { quoi: 'blessureCritique' }, cat)).toBe(true);
    expect(eviterLePremier(c, { quoi: 'blessureCritique' }, cat)).toBe(false);
    expect(eviterLePremier(c, { quoi: 'etat', id: 'extenue' }, cat)).toBe(true);
    expect(eviterLePremier(porteur(), { quoi: 'blessureCritique' }, cat)).toBe(false);
  });
});

describe('portée du `testMod` d’un objet (ADE II 21 l.481)', () => {
  it('ne vaut que pour sa Compétence et son contexte, en combat comme en dehors', () => {
    const c = porteur('cuivre');
    for (const lire of [
      (skill: string, contexte?: 'poison') => combatTestPenalty(c, { skill: { id: skill }, contexte }, cat),
      (skill: string, contexte?: 'poison') => testStatePenalty(c, { id: skill }, { contexte }, cat),
    ]) {
      expect(lire('resistance', 'poison')).toBe(30);
      expect(lire('resistance')).toBe(0);
      expect(lire('calme', 'poison')).toBe(0);
    }
  });
});
