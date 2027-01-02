/** #51 ; #2967 ; LDB 67 */
import { describe, it, expect } from 'vitest';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { apportsDeLaFiche, type JetDUneFiche } from './apportsDeLaFiche';
import { idsDeTest } from './idsDeTest.testkit';
import { itemFromTrappingById } from './items/gabarit';
import { castingValue, incantationArcane } from './canauxDeMagie';
import { testValue } from './skills';
import { cibleDuTest } from './tests';
import type { Combatant, ContexteDeTest, ItemInstance } from './types';
import { combattantDeTest } from './combattantDeTest.testkit';

const CHARS = { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 30, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 };
const besicles = (equipped: boolean): ItemInstance =>
  ({ ...itemFromTrappingById('besicles', idsDeTest)!, uid: 'b1', enc: 0, equipped });
const mk = (items: ItemInstance[] = []): Combatant => (combattantDeTest({ characteristics: CHARS, skills: [], items }));

describe('#51 — Bésicles : +20 aux Tests de leur contexte, gaté sur le port (LDB 67 l.7)', () => {
  const chercher = { skill: { id: 'perception' }, contexte: 'detailsPrecis' } as const;
  it('PORTÉE (equipped) : +20 au Test de Perception qui cherche des détails précis, à nul autre Test de Perception', () => {
    const [avec, sans] = [mk([besicles(true)]), mk()];
    expect(testValue(avec, chercher) - testValue(sans, chercher)).toBe(20);
    for (const autre of [{ skill: { id: 'perception' } }, { ...chercher, contexte: 'dechiffrage' }] as const) expect(testValue(avec, autre)).toBe(testValue(sans, autre));
  });
  it('PORTÉE (equipped) : +20 au Test de Langue qui déchiffre une écriture, à nul autre, incantation comprise', () => {
    const [avec, sans] = [mk([besicles(true)]), mk()];
    const lire = { skill: { id: 'langue' }, contexte: 'dechiffrage' } as const;
    expect(testValue(avec, lire) - testValue(sans, lire)).toBe(20);
    expect(testValue(avec, { skill: { id: 'langue' } })).toBe(testValue(sans, { skill: { id: 'langue' } }));
    expect(castingValue(avec, incantationArcane())).toBe(castingValue(sans, incantationArcane()));
  });
  it('au cœur 5e, +2 DR à tout Test qui déchiffre et au Test de Perception qui cherche des détails précis, portées seulement (CRB 091 l.21)', () => {
    const cat = catalogueAvec({}, { regles: {}, coeur: '5e' });
    const dr = (equipped: boolean, teste: JetDUneFiche['teste'], contexte?: ContexteDeTest): number =>
      apportsDeLaFiche(mk([{ ...itemFromTrappingById('besicles', idsDeTest, undefined, undefined, cat)!, uid: 'b1', enc: 0, equipped }]), { teste, contexte }, cibleDuTest(40), cat).dr;
    const [perception, langue, savoir] = (['perception', 'langue', 'savoir'] as const).map((id) => ({ skill: { id } }));
    expect([dr(true, langue, 'dechiffrage'), dr(true, savoir, 'dechiffrage'), dr(true, perception, 'detailsPrecis')]).toEqual([2, 2, 2]);
    expect([dr(true, langue), dr(true, perception), dr(true, savoir, 'detailsPrecis'), dr(false, langue, 'dechiffrage')]).toEqual([0, 0, 0, 0]);
    const magick = { skill: { id: 'langue', spec: 'magick' } } as const;
    expect([dr(true, magick), testValue(mk([besicles(true)]), magick, undefined, cat) - testValue(mk(), magick, undefined, cat)], 'ni à l’Incantation').toEqual([0, 0]);
    expect(castingValue(mk([besicles(true)]), incantationArcane(), cat)).toBe(castingValue(mk(), incantationArcane(), cat));
  });
  it('NON portée (equipped:false, ni tenue) : AUCUN bonus (gating RAW « tant que porté »)', () => {
    expect(testValue(mk([besicles(false)]), chercher)).toBe(30);
    expect(testValue(mk([besicles(false)]), { skill: { id: 'langue' }, contexte: 'dechiffrage' })).toBe(30);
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
