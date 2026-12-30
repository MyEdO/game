/**
 * Un objet porté confère les Traits de sa fiche et de ses Qualités, et les reprend quand il se retire. ADE II 21 l.480 ;
 * Lustria 39 l.31
 */
import { describe, expect, it } from 'vitest';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { catalogueDeTest, idDeFixtureSousCatalogue, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { combattantDeTest } from './combattantDeTest.testkit';
import { grantTrait } from './grantedTraits';
import { idsDeTest } from './idsDeTest.testkit';
import { itemFromTrappingById } from './items/gabarit';
import { porteurALEquipementEffectif, recomputeLoadout } from './items/armesDuPorteur';
import { applyOps } from './ops';
import { passifsDesQualitesPortees } from './passifsDObjet';
import type { TraitInstance } from './statEntry';
import type { Combatant } from './types';
import { poserLInventaire } from './items/pose';

type Objet = NonNullable<LivreDeTest['trappings.json']>[number];
const source = { book: 'livre-du-banc', page: 1 };
const cape = (id: string, champs: Partial<Pick<Objet, 'passive' | 'qualities'>>): Objet => ({
  id, type: 'trappings', label: id, accord: 'feminin', categorie: 'trapping', subType: null, availability: null, qualities: [], price: null, source, ...champs,
});
type Lame = Extract<Objet, { categorie: 'melee' }>;
const lame = (id: string, champs: Partial<Lame>): Lame => ({
  id, type: 'trappings', label: id, accord: 'feminin', categorie: 'melee', subType: { id: 'base' }, enc: 1, availability: null, reach: 'Moyenne', localisation: null, pa: null,
  damage: { plusBF: true, flat: 4 }, qualities: [], price: null, source, ...champs,
});
const REGENERATION: Objet['passive'] = [{ op: 'grantTrait', trait: { id: 'regeneration' } }];
const PEUR: Objet['passive'] = [{ op: 'grantTrait', trait: { id: 'peur', value: 2 } }];
const effroyable = idDeFixtureSousCatalogue('quality', 'effroyable', undefined, catalogueDeTest({}));
/** La base vivante et les objets du banc, règle « armement » d'Aux Armes active ou non. */
const sousArmement = (active: boolean) => catalogueAvec({
  'qualities.json': [{ id: effroyable, type: 'qualities', label: 'Effroyable', polarite: 'atout', subType: 'objet', source, passive: PEUR }],
  'trappings.json': [
    cape('graine', { passive: REGENERATION }), cape('heaume', { passive: REGENERATION }),
    cape('masque', { qualities: [{ id: effroyable }] }),
    cape('restreint', { passive: [{ op: 'grantTrait', trait: { id: 'regeneration' }, onlyGroups: ['mort-vivant'] }] }),
    cape('rancune', { passive: [{ op: 'grantTrait', trait: { id: 'haine', arg: 'mort-vivant' } }] }),
    lame('batarde', { hands: 2, subType: { id: 'deux-mains' }, variants: [{ when: { rule: 'combat-aa-armement', coeur: '4e' }, source, manieAussi: { base: { qualities: [], mains: 1 } } }] }),
    lame('lame', { passive: PEUR }),
  ],
}, { regles: active ? { 'combat-aa-armement': true } : {} });
const cat = sousArmement(false);

/** Un porteur des objets `ids`, tous portés, chacun d'uid son id. */
function porteur(ids: string[], traits: TraitInstance[] = []): Combatant {
  const c = combattantDeTest({ id: 'h', label: 'Hans', camp: 'groupe', traits });
  poserLInventaire(c, ids.map((id) => ({ ...itemFromTrappingById(id, idsDeTest, undefined, undefined, cat)!, uid: id, equipped: true })));
  recomputeLoadout(c, cat);
  return c;
}
const retirer = (c: Combatant, uid: string): void => {
  c.items!.find((i) => i.uid === uid)!.equipped = false;
  recomputeLoadout(c, cat);
};
const ids = (c: Combatant): string[] => (c.traits ?? []).map((t) => t.id);

describe('Traits conférés par un objet porté', () => {
  it('la fiche et la Qualité de l’objet confèrent leur Trait, repris au retrait', () => {
    const c = porteur(['graine', 'masque']);
    expect(ids(c)).toEqual(['regeneration', 'peur']);
    retirer(c, 'graine');
    expect(ids(c)).toEqual(['peur']);
    retirer(c, 'masque');
    expect(ids(c)).toEqual([]);
    expect(c.liveTraits).toEqual([]);
  });

  it('une Qualité portée sur deux objets compte une fois par argument', () => {
    const c = porteur(['graine', 'heaume', 'masque']);
    const [graine, heaume, masque] = c.items!;
    graine.qualities = [{ id: effroyable, arg: 'geants' }];
    heaume.qualities = [{ id: effroyable, arg: 'dragons' }];
    masque.qualities = [{ id: effroyable, arg: 'geants' }];
    expect(passifsDesQualitesPortees(c, cat).map((p) => p.objet.uid)).toEqual(['graine', 'heaume']);
  });

  it('un octroi restreint à un Groupe ne vaut que pour ses membres', () => {
    expect(ids(porteur(['restreint']))).toEqual([]);
    expect(ids(porteur(['restreint'], [{ id: 'mort-vivant' }]))).toEqual(['mort-vivant', 'regeneration']);
  });

  it('un Trait psychologique suspendu à la dépose de l’objet ne revient pas à la fin de la suspension', () => {
    const c = porteur(['rancune']);
    expect(c.psychTraits).toHaveLength(1);
    applyOps(c, [{ op: 'suppressPsych' }], { auteurId: null, idNeuf: idsDeTest, label: 'Baume', defaultDurationRounds: 1, catalogue: cat });
    retirer(c, 'rancune');
    expect(c.activeEffects?.flatMap((e) => e.suppressedPsych ?? [])).toEqual([]);
  });

  it('une règle d’équipement qui bascule reprend puis rend le Trait de l’arme qui quitte la main', () => {
    const c = combattantDeTest({ id: 'h', label: 'Hans', camp: 'groupe', skills: [{ id: 'corps-a-corps', spec: 'base', characteristic: 'capacite-de-combat', advances: 10 }] });
    poserLInventaire(c, ['batarde', 'lame'].map((id) => ({ ...itemFromTrappingById(id, idsDeTest, undefined, undefined, sousArmement(true))!, uid: id })));
    c.loadouts = [{ id: 'set', main: 'batarde', secondaire: 'lame' }];
    c.activeLoadoutId = 'set';
    recomputeLoadout(c, sousArmement(true));
    expect(ids(c)).toEqual(['peur']);
    const sans = porteurALEquipementEffectif(c, sousArmement(false));
    expect(sans.weapons.map((w) => w.uid)).not.toContain('lame');
    expect(ids(sans)).toEqual([]);
    expect(ids(c)).toEqual(['peur']);
  });

  it('une seconde dérivation ne double pas le Trait', () => {
    const c = porteur(['graine']);
    recomputeLoadout(c, cat);
    expect(ids(c)).toEqual(['regeneration']);
  });

  it('le Trait propre du porteur survit au retrait de l’objet et ne se double pas', () => {
    const c = porteur(['graine'], [{ id: 'regeneration' }]);
    expect(ids(c)).toEqual(['regeneration']);
    retirer(c, 'graine');
    expect(c.traits).toEqual([{ id: 'regeneration' }]);
  });

  it('le Trait accordé par un Sort survit au retrait de l’objet', () => {
    const c = porteur([]);
    const src = { kind: 'sort' as const, id: 'sort-du-banc' };
    grantTrait(c, { id: 'regeneration', src }, undefined, cat);
    poserLInventaire(c, [{ ...itemFromTrappingById('graine', idsDeTest, undefined, undefined, cat)!, uid: 'graine', equipped: true }]);
    recomputeLoadout(c, cat);
    retirer(c, 'graine');
    expect(c.traits).toEqual([{ id: 'regeneration', src }]);
  });

  it('deux objets au même Trait n’en confèrent qu’un, que garde celui qui reste porté', () => {
    const c = porteur(['graine', 'heaume']);
    expect(ids(c)).toEqual(['regeneration']);
    retirer(c, 'graine');
    expect(c.traits).toEqual([{ id: 'regeneration', src: { kind: 'objet', id: 'heaume' }, donneur: 'heaume' }]);
  });
});
