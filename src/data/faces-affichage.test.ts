/**
 * FACES D'AFFICHAGE de la donnée (#1988 §5) — elles rendent `PlayerText` et composent leurs liants au
 * catalogue (`src/i18n/messages/fr.ts`). Deux contrats : le texte FR rendu est celui du livre, et un
 * liant suit sa clé de message (un catalogue d'une autre langue le remplace sans toucher au code). Les
 * parseurs de saisie « format livre » lisent les MÊMES clés : un aller-retour rend la même référence.
 */
import { describe, it, expect, afterEach } from 'vitest';
import { fr } from '../i18n/messages/fr';
import { advancementLabel, choixLabel, findTrappingById, qualityInstance, qualityRefLabel, skillRefLabel, trappingRefLabel, type TrappingRef } from './index';
import { parseSkillRef } from './refFormatLivre';
import { catalogueDuProcessus } from './catalogueDuProcessus';
import { entreeDe } from './schemas/catalogue/catalogue';

const catalogue = fr as Record<string, string>;
const livre = { ...catalogue };
afterEach(() => { Object.assign(catalogue, livre); });

describe('faces d’affichage : le texte FR de la donnée', () => {
  it('« Au choix » et « A ou B » d’un emplacement de spécialisation', () => {
    expect(choixLabel('skills', 'savoir', true)).toBe('Savoir (Au choix)');
    expect(choixLabel('skills', 'corps-a-corps', ['fleau', 'deux-mains'])).toBe('Corps à corps (Fléau ou Deux-mains)');
    const libres = entreeDe('skills', 'langue', catalogueDuProcessus())!.specs!.filter((s) => s.pool !== false).map((s) => s.id);
    expect([choixLabel('skills', 'langue', [...libres, 'saurien']), choixLabel('skills', 'langue', ['saurien', 'reikspiel'])]).toEqual(['Langue (Au choix)', 'Langue (Saurien ou Reikspiel)']);
  });

  it('avancement : « A ou B », tirage d’un ou de plusieurs Talents', () => {
    expect(advancementLabel('talents', { pick: 1, of: [{ id: 'guide-fluvial' }, { id: 'bonnes-jambes' }] })).toBe('Guide fluvial ou Bonnes jambes');
    expect(advancementLabel('talents', { pick: 1, table: { id: 'talents-aleatoires' } })).toBe('Talent aléatoire');
    expect(advancementLabel('talents', { pick: 3, table: { id: 'talents-aleatoires' } })).toBe('3 Talents aléatoires');
    expect(advancementLabel('talents', { pick: 2, of: [{ id: 'guide-fluvial' }, { id: 'bonnes-jambes' }] })).toBe('2 parmi : Guide fluvial, Bonnes jambes');
  });

  it('se rend « +N » depuis le catalogue (LDB 62 l.121 ; #4346 ; AA 62 l.64-65)', () => {
    const libelles = (id: string) => findTrappingById(id)!.qualities.map((q) => qualityRefLabel(qualityInstance(q)));
    expect(libelles('petites-munitions-et-poudre')).toEqual(['À Explosion +1']);
    expect(libelles('ferraille-et-poudre')).toContain('Tir de zone +3');
    expect(libelles('grappin-munition')).toContain('Recharge +2');
  });

  it('dotation : branches, joker d’arme, Atout au choix', () => {
    const choix: TrappingRef = { pick: 1, of: [{ id: 'dague' }, { id: 'baton-de-combat' }] };
    expect(trappingRefLabel(choix)).toBe('Dague ou Bâton de combat');
    expect(trappingRefLabel({ wildcard: 'arme' })).toBe('Arme (au choix)');
    expect(trappingRefLabel({ id: 'dague', qualityChoice: 'qualite' })).toBe('Dague (qualité au choix)');
    expect(trappingRefLabel({ id: 'costume-de-cour', count: { fixed: 4 }, qualityChoice: 'haute' })).toBe('Habit de cour (4) (Haute Qualité au choix)');
  });

  it('dotation : lot, joker d’un Groupe d’armes, joker à Atout au choix', () => {
    expect(trappingRefLabel({ pick: 1, of: [{ id: 'dague' }, { lot: [{ id: 'arc' }, { id: 'fleche', count: { fixed: 10 } }] }] })).toBe('Dague ou Arc et Flèche (10)');
    expect(trappingRefLabel({ wildcard: 'arme', groupe: { id: 'deux-mains' } })).toBe('Arme du groupe Deux-mains (au choix)');
    expect(trappingRefLabel({ wildcard: 'arme', qualityChoice: 'qualite' })).toBe('Arme (au choix) (qualité au choix)');
    expect(trappingRefLabel({ wildcard: 'objetMagique' })).toBe('Objet magique (au choix)');
    expect(trappingRefLabel({ wildcard: 'armeMagique' })).toBe('Arme magique (au choix)');
  });
});

describe('faces d’affichage : le liant suit SA clé de message', () => {
  it('`ref.ou` change le liant de toutes les alternatives', () => {
    catalogue['ref.ou'] = 'or';
    expect(trappingRefLabel({ pick: 1, of: [{ id: 'dague' }, { id: 'baton-de-combat' }] })).toBe('Dague or Bâton de combat');
    expect(choixLabel('skills', 'corps-a-corps', ['fleau', 'deux-mains'])).toBe('Corps à corps (Fléau or Deux-mains)');
  });

  it('`ref.armeDuGroupeAuChoix`, `liste.et`', () => {
    catalogue['ref.armeDuGroupeAuChoix'] = '{groupe} weapon (any)';
    catalogue['liste.et'] = '{debut} and {fin}';
    expect(trappingRefLabel({ wildcard: 'arme', groupe: { id: 'deux-mains' } })).toBe('Deux-mains weapon (any)');
    expect(trappingRefLabel({ pick: 1, of: [{ id: 'dague' }, { lot: [{ id: 'arc' }, { id: 'fleche' }] }] })).toBe('Dague ou Arc and Flèche');
  });

  it('`ref.motAuChoix`, `ref.armeAuChoix`, `ref.qualiteAuChoix`, `ref.hauteQualiteAuChoix`, `ref.talentsAleatoires`', () => {
    catalogue['ref.motAuChoix'] = 'Any';
    catalogue['ref.armeAuChoix'] = 'Weapon (any)';
    catalogue['ref.qualiteAuChoix'] = '{base} (any quality)';
    catalogue['ref.hauteQualiteAuChoix'] = '{base} (best quality)';
    catalogue['ref.talentsAleatoires'] = '{n} random Talents';
    expect(choixLabel('skills', 'savoir', true)).toBe('Savoir (Any)');
    expect(trappingRefLabel({ wildcard: 'arme' })).toBe('Weapon (any)');
    expect(trappingRefLabel({ id: 'dague', qualityChoice: 'qualite' })).toBe('Dague (any quality)');
    expect(trappingRefLabel({ wildcard: 'arme', qualityChoice: 'qualite' })).toBe('Weapon (any) (any quality)');
    expect(trappingRefLabel({ id: 'dague', qualityChoice: 'haute' })).toBe('Dague (best quality)');
    expect(advancementLabel('talents', { pick: 3, table: { id: 'talents-aleatoires' } })).toBe('3 random Talents');
  });
});

describe('saisie « format livre » : aller-retour sur les MÊMES clés que l’affichage', () => {
  const refs = [
    { id: 'savoir', choix: true as const, value: 40 },
    { id: 'corps-a-corps', choix: ['fleau', 'deux-mains'], value: 45 },
    { id: 'corps-a-corps', spec: 'fleau', value: 50 },
  ];

  it('texte affiché → saisie → même référence', () => {
    for (const ref of refs) expect(parseSkillRef(skillRefLabel(ref), catalogueDuProcessus())).toEqual(ref);
  });

  it('sous un autre catalogue, l’aller-retour tient encore : la saisie lit le liant affiché', () => {
    catalogue['ref.ou'] = 'or';
    catalogue['ref.motAuChoix'] = 'Any';
    for (const ref of refs) expect(parseSkillRef(skillRefLabel(ref), catalogueDuProcessus())).toEqual(ref);
  });
});
