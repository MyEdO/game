import { describe, expect, it } from 'vitest';
import { catalogueDeTest, REGLES_DES_FLUX, type LivreDeTest } from '../../data/schemas/catalogue/catalogueDeTest.testkit';
import { structureCombatant, structureEnduranceMult, structureTaille } from '../../engine/structures';
import type { Combatant } from '../../engine/types';
import type { BattleState } from '../etatDeBataille';
import { decorsEnCase, decorsEnCaseEtage, entitesEnCaseEtage } from './decorIndex';
import { distanceDeContact } from './footprint';
import { couvertDuCoup, couvertDuTir, lineOfSightCover, makeLosMemo, SANS_VOILE } from './lineOfSight';
import { sourcesPsyEnVue } from './porteurs';
import type { Scene, SceneEntity } from './scene';

const catalogueDuContact = (livre: LivreDeTest) => catalogueDeTest({
  'reglesOptionnelles.json': [...REGLES_DES_FLUX, {
    type: 'reglesOptionnelles', id: 'combat-croisee-melee-difficulte', label: 'Coup par une croisée', citation: 'LDB 14 l.86',
    group: 'Combat', kind: 'mode', default: 'tresDifficile', options: ['difficile', 'tresDifficile'],
  }],
  ...livre,
});

const cloison = {
  id: 'cloison-privee-du-contact',
  type: 'structures',
  label: 'Cloison privée',
  kind: 'mur',
  char: { BE: 6, B: 20 },
  traits: [],
  metier: { id: 'metier', spec: 'charpentier' },
  size: 'enorme',
  source: { book: 'livre-de-base', page: 1 },
} satisfies NonNullable<Parameters<typeof catalogueDeTest>[0]['structures.json']>[number];

function plan(id: string, w: number, h: number): Scene {
  return {
    type: 'scene',
    id,
    label: id,
    dimensions: { w, h },
    metresPerTile: 1,
    layers: [{ z: 0, tiles: Array.from({ length: w * h }, () => 'herbe' as const) }],
    reliefDefaults: { cliff: { id: 'terre' }, ramp: { id: 'terre' }, deck: { id: 'pierre' }, pilier: { id: 'pilier' } },
    roofDefaults: { material: { id: 'toit-ardoise' }, pitchDeg: 45, riseMaxStoreys: 1 },
    entities: [],
    dialogues: [],
    triggers: [],
    encounters: [],
    flags: {},
  };
}

describe('contact et couvert sous le catalogue de la partie', () => {
  it('une cloison qu’on voit à travers peut séparer le coup et abriter la cible', () => {
    const ajouree = { ...cloison, occulte: false } as const;
    const ferme = catalogueDuContact({ 'structures.json': [cloison] });
    const abrite = catalogueDuContact({
      'structures.json': [{ ...ajouree, arreteLeCoup: true, couvertPenalty: 'difficile' }],
    });
    const libre = catalogueDuContact({ 'structures.json': [ajouree] });
    const scene: Scene = {
      ...plan('couloir-du-contact', 4, 2),
      walls: [{ x: 0, y: 0, side: 'E', structure: cloison.id }],
    };
    const de = { x: 0, y: 0 };
    const vers = { x: 1, y: 0 };
    const attaquant = { id: 'attaquant', pos: de, bodyShape: 'humanoide' } as Combatant;
    const cible = { id: 'cible', pos: vers, bodyShape: 'humanoide' } as Combatant;
    const bataille = { combatants: [attaquant, cible], zones: [] } as unknown as BattleState;

    const vueFermee = makeLosMemo(scene, undefined, ferme);
    expect(vueFermee.clear(de, vers)).toBe(false);
    expect(makeLosMemo(scene, undefined, abrite).clear(de, vers)).toBe(true);
    expect(vueFermee.clear(de, vers)).toBe(false);
    expect(sourcesPsyEnVue(bataille, scene, SANS_VOILE, attaquant, () => true, () => undefined, ferme)).toEqual([]);
    expect(sourcesPsyEnVue(bataille, scene, SANS_VOILE, attaquant, () => true, () => undefined, abrite))
      .toEqual([{ genre: 'combattant', c: cible }]);

    expect(distanceDeContact(scene, attaquant, cible, abrite)).toBe(Infinity);
    expect(distanceDeContact(scene, attaquant, cible, libre)).toBe(1);
    expect(distanceDeContact(scene, attaquant, cible, abrite)).toBe(Infinity);
    expect(couvertDuCoup(scene, { pos: de }, { pos: vers }, false, abrite)).toBe('moyenne');
    expect(couvertDuTir(scene, 'none', { pos: de }, { pos: vers }, abrite)).toBe('moyenne');
    expect(couvertDuTir(scene, 'none', { pos: de }, { pos: vers }, libre)).toBe('none');
  });

  it('le rayon lit l’empreinte et le couvert de la même recette privée', () => {
    const decor = (longueur: number) => ({
      id: 'meuble-prive-du-couvert',
      type: 'props',
      label: 'Meuble privé',
      cover: 'moyenne',
      volume: {
        capIdentite: 'S',
        primitives: [{
          kind: 'box',
          center: { xM: 0, yM: 0, hM: 0.4 },
          size: { xM: longueur, yM: 1, hM: 0.8 },
          material: 'bois-chene',
        }],
      },
    }) satisfies NonNullable<Parameters<typeof catalogueDeTest>[0]['props.json']>[number];
    const court = catalogueDuContact({ 'props.json': [decor(1)] });
    const long = catalogueDuContact({ 'props.json': [decor(3)] });
    const meuble: SceneEntity = {
      id: 'meuble-pose', kind: 'prop', pos: { x: 1, y: 2 }, decor: { id: 'meuble-prive-du-couvert' },
    };
    const scene = { ...plan('salle-du-couvert', 5, 5), entities: [meuble] };
    const de = { x: 2, y: 0 };
    const vers = { x: 2, y: 4 };

    const couverture = decorsEnCase(scene, 2, 2, long);
    expect(couverture).toEqual([meuble]);
    expect(decorsEnCase(scene, 2, 2, court)).toEqual([]);
    expect(decorsEnCase(scene, 2, 2, long)).toEqual(couverture);
    expect(decorsEnCaseEtage(scene, 2, 2, 0, long)).toEqual([meuble]);
    expect(entitesEnCaseEtage(scene, 2, 2, 0, long)).toEqual([meuble]);
    expect(entitesEnCaseEtage(scene, 2, 2, 0, court)).toEqual([]);
    expect(lineOfSightCover(scene, de, vers, [], undefined, long)).toEqual({ blocked: false, cover: 'moyenne' });
    expect(lineOfSightCover(scene, de, vers, [], undefined, court)).toEqual({ blocked: false, cover: 'none' });
  });

  it('la Taille d’une cible de siège se relit dans le catalogue qui juge le coup', () => {
    const enorme = catalogueDuContact({ 'structures.json': [cloison] });
    const moyenne = catalogueDuContact({ 'structures.json': [{ ...cloison, size: 'moyenne' }] });
    const cible = structureCombatant(enorme['structures.json'][0], undefined, enorme);

    expect(structureTaille(cible, enorme)).toBe('enorme');
    expect(structureEnduranceMult(undefined, cible, 'moyenne', enorme)).toBe(3);
    expect(structureTaille(cible, moyenne)).toBe('moyenne');
    expect(structureEnduranceMult(undefined, cible, 'moyenne', moyenne)).toBe(1);
    expect(structureEnduranceMult(undefined, cible, 'moyenne', enorme)).toBe(3);
  });
});
