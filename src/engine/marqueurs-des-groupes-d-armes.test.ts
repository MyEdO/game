/**
 * Ce qu'un Groupe d'armes déclare par marqueur (`weaponGroups.json`), lu du moteur pour un Groupe de fixture, qu'aucun id
 * ne nomme, au cœur 4e et au cœur 5e. LDB 14 l.34 ; LDB 62 l.7, l.74-76, l.106-131 ; MDG 12 l.410-424 ; ADE II 08 l.233
 */
import { describe, expect, it } from 'vitest';
import { catalogueAvec, sourceDuCoeur } from '../data/catalogueAvec.testkit';
import { weaponFromItem } from './items/lots';
import { weaponHands } from './items/maniement';
import { ammoFamily, ammoFamilyLabel } from './items/munitions';
import type { Coeur } from './modeleDeProgression';
import { armeAPoudre } from './oups';
import type { ItemInstance, Weapon } from './types';

const GROUPE = 'groupe-du-banc';
const sous = (coeur: Coeur, combat: 'melee' | 'distance', marqueurs: Record<string, unknown>) =>
  catalogueAvec({ 'weaponGroups.json': [{ id: GROUPE, type: 'weaponGroups', label: 'Groupe du banc', kind: 'weapon', combat, qualities: [], source: sourceDuCoeur(coeur), ...marqueurs }] } as never, { regles: {}, coeur });
const arme = (type: Weapon['type']): Weapon => ({ label: 'Arme du banc', type, damage: { plusBF: true, flat: 2 }, subType: GROUPE, qualities: [] });
const piece = (kind: 'melee' | 'ranged'): ItemInstance => ({ uid: 'p', label: 'Pièce du banc', kind, weaponGroup: GROUPE, subType: GROUPE, enc: 1, location: 'tenu', damage: { plusBF: true, flat: 2 }, qualities: [] }) as unknown as ItemInstance;
const nomDesMunitions = (cat: ReturnType<typeof sous>) => ammoFamilyLabel(() => undefined, GROUPE, undefined, cat);

describe.each<Coeur>(['4e', '5e'])('les marqueurs d’un Groupe d’armes, cœur %s', (coeur) => {
  it('`deuxMains` : une arme sans mains dites en prend deux, une arme qui dit les siennes les garde', () => {
    const mains = (marqueurs: Record<string, unknown>, hands?: 1 | 2) => weaponHands({ ...arme('melee'), ...(hands ? { hands } : {}) }, undefined, sous(coeur, 'melee', marqueurs));
    expect([mains({}), mains({ deuxMains: true }), mains({ deuxMains: true }, 1)]).toEqual([1, 2, 1]);
  });

  it('`explosive` : son arme cause l’Incident de tir', () => {
    const poudre = (marqueurs: Record<string, unknown>) => armeAPoudre(arme('distance'), sous(coeur, 'distance', marqueurs));
    expect([poudre({}), poudre({ explosive: true })]).toEqual([false, true]);
  });

  it('`sansMunition` et `munitionDeSiege` : la famille de munitions', () => {
    const famille = (marqueurs: Record<string, unknown>) => ammoFamily(GROUPE, sous(coeur, 'distance', marqueurs));
    expect([famille({}), famille({ sansMunition: true }), famille({ munitionDeSiege: true })]).toEqual([GROUPE, '', 'artillerie']);
  });

  it('`nomDesMunitions` : ce que réclame une arme dont la fiche n’en nomme aucune', () => {
    const nomme = nomDesMunitions(sous(coeur, 'distance', { nomDesMunitions: 'Traits du banc' }));
    expect(nomme).toBe('Traits du banc');
    expect(nomDesMunitions(sous(coeur, 'distance', {}))).not.toBe(nomme);
  });

  it('`meleeParLaForce` : son arme de mêlée se manie par la Force, pas son arme à distance', () => {
    const car = (combat: 'melee' | 'distance', marqueurs: Record<string, unknown>) =>
      weaponFromItem(piece(combat === 'melee' ? 'melee' : 'ranged'), undefined, undefined, undefined, sous(coeur, combat, marqueurs)).resolveChar;
    expect([car('melee', {}), car('melee', { meleeParLaForce: true }), car('distance', { meleeParLaForce: true })]).toEqual([undefined, 'force', undefined]);
  });
});
