/** #51 ; #2967 ; LDB 67 */
import { idsDeTest } from './idsDeTest.testkit';
import { describe, it, expect } from 'vitest';
import { itemFromTrappingById } from './items';
import { testValue } from './skills';
import { castingValue, incantationArcane } from './magic';
import { skillDRBonus } from './ops';
import { drPassifs } from './conditions';
import { combattantDeTest } from './combattantDeTest.testkit';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import type { Combatant, ItemInstance } from './types';

const CHARS = { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 30, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 };
const besicles = (equipped: boolean): ItemInstance =>
  ({ ...itemFromTrappingById('besicles', idsDeTest)!, uid: 'b1', enc: 0, equipped });
const mk = (items: ItemInstance[] = []): Combatant => ({ characteristics: CHARS, skills: [], items } as unknown as Combatant);

describe('#51 — Bésicles : canal passive/skillMod gaté sur le port', () => {
  it('PORTÉE (equipped) : +20 à la Perception qui cherche un détail précis, rien à une autre (LDB 67 l.7)', () => {
    const gain = (contexte?: 'detailPrecis') => testValue(mk([besicles(true)]), { skill: { id: 'perception' }, contexte }) - testValue(mk(), { skill: { id: 'perception' }, contexte });
    expect([gain('detailPrecis'), gain()]).toEqual([20, 0]);
  });
  it('PORTÉE, 4e et 5e : aucun bonus à un Test de Langue, ni à l’Incantation (LDB 67 ; CRB 091 l.21)', () => {
    const quatrieme = catalogueDuProcessus();
    for (const cat of [quatrieme, catalogueDeTest({ ...livreDe(quatrieme), coeur: '5e' })]) {
      const portees = { ...itemFromTrappingById('besicles', idsDeTest, undefined, undefined, cat)!, uid: 'b1', enc: 0, equipped: true };
      const mage = (items: ItemInstance[]) => combattantDeTest({ items, skills: [{ id: 'langue', spec: 'magick', characteristic: 'intelligence', advances: 10 } as never] });
      const langue = { id: 'langue' as const, spec: 'magick' };
      expect(testValue(mage([portees]), { skill: { id: 'langue' } }, undefined, cat)).toBe(testValue(mage([]), { skill: { id: 'langue' } }, undefined, cat));
      expect(castingValue(mage([portees]), incantationArcane(), cat)).toBe(castingValue(mage([]), incantationArcane(), cat));
      expect(skillDRBonus(mage([portees]), langue, undefined, cat)).toBe(0);
      const dr = (contexte?: 'detailPrecis') => drPassifs(mage([portees]), { skill: 'perception', contexte }, cat).map((l) => l.dr);
      expect([dr('detailPrecis'), dr()], 'les +2 DR 5e vont au seul détail précis').toEqual([cat === quatrieme ? [] : [2], []]);
    }
  });
  it('NON portée (equipped:false, ni tenue) : AUCUN bonus (gating RAW « tant que porté »)', () => {
    expect(testValue(mk([besicles(false)]), { skill: { id: 'perception' } })).toBe(30);
    expect(testValue(mk([besicles(false)]), { skill: { id: 'langue' } })).toBe(30);
  });
  it('sans bésicles : Perception = caractéristique nue', () => {
    expect(testValue(mk(), { skill: { id: 'perception' } })).toBe(30);
  });
  it('bésicles PORTÉE n’affecte PAS une Compétence non concernée', () => {
    expect(testValue(mk([besicles(true)]), { skill: { id: 'escalade' } })).toBe(testValue(mk(), { skill: { id: 'escalade' } }));
  });
});

// ── #51 — Outils de crochetage : gate d'OUTIL déclaré en donnée (SkillData.tool) ──
// LDB 09 l.168 : « Les Niveaux de Difficulté supposent l'utilisation d'outils de crochetage. Des
// crochets improvisés, comme des épingles à cheveux ou des clous, peuvent être utilisés avec une
// pénalité de -10. » → sans objet à capability `lockpicks`, −10 au Test de Crochetage. Possession
// NON gatée sur le port (les avoir dans le sac suffit — LDB 67 l.66 : « nécessaire pour utiliser la
// Compétence Crochetage sans pénalité »).
const lockpicks = (destroyed = false): ItemInstance =>
  ({ ...itemFromTrappingById('outils-de-crochetage', idsDeTest)!, uid: 'l1', enc: 0, ...(destroyed ? { destroyed: true } : {}) });

describe('#51 — Crochetage : −10 sans outils (SkillData.tool → capability lockpicks)', () => {
  it('sans outils : −10 (crochets improvisés supposés, LDB 09 l.168)', () => {
    expect(testValue(mk(), { skill: { id: 'crochetage' } })).toBe(30 - 10);
  });
  it('outils POSSÉDÉS (même non équipés) : pas de pénalité (LDB 67 l.66)', () => {
    expect(testValue(mk([lockpicks()]), { skill: { id: 'crochetage' } })).toBe(30);
  });
  it('outils DÉTRUITS : la pénalité revient', () => {
    expect(testValue(mk([lockpicks(true)]), { skill: { id: 'crochetage' } })).toBe(20);
  });
  it('le gate ne touche pas les autres Compétences', () => {
    expect(testValue(mk(), { skill: { id: 'perception' } })).toBe(30);
  });
});
