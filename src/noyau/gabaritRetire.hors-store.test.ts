/** Un gabarit de créature qui cesse, et la faim qu'il fait vivre au personnage de la scène qui le porte. TT 10 l.195 ; LDB 18 l.335-341 */
import { COND } from '../engine/etatsNommes';
import { describe, expect, it } from 'vitest';
import { catalogueDuBanc, ouvrirLeBanc, type Banc } from './banc.testkit';
import { avanceEtapeCascade, naitreDOffice } from './cascade.testkit';
import { lesDesA } from './battleRng.testkit';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { blessuresDeBase, combattantDeTest } from '../engine/combattantDeTest.testkit';
import { projeterLesEtats } from '../engine/conditions';
import { effectiveChar, poserLesBlessures } from '../engine/characteristics';
import { effectiveMovement } from '../engine/encumbrance';
import type { Combatant } from '../engine/types';
import type { Effect } from '../data/schemas/defs-scenes/effets';
import { testScene } from '../scenes/scene.testkit';
import type { SceneEntity } from './monde/scene';
import { ficheDuPnjDeScene, fichesGardees } from './monde/sceneNpc';
import { profilDeStatbloc } from './pnjPriant.testkit';
import { garderLesFichesDesPnj } from './combatPlacement';
import { applyEffects } from './effets/effets';

const source = { book: 'tribes-and-tribulations', page: 89 } as const;
const GABARITS = [
  { id: 'gabarit-affame', type: 'creatureTemplates', label: 'Affamé', source, characteristics: { 'capacite-de-combat': 10, 'force-mentale': -10 }, movement: 1, ajouteTraits: [{ id: 'trait-de-gabarit' }], joursSansManger: 1 },
  { id: 'gabarit-qui-demeure', type: 'creatureTemplates', label: 'Massif', source, characteristics: { force: 5 } },
  { id: 'gabarit-qui-requiert', type: 'creatureTemplates', label: 'Requérant', source, characteristics: { agilite: 5 }, requiert: { id: 'gabarit-affame' } },
];
const livre = livreDe(catalogueDuBanc());
const CAT = catalogueDeTest({
  ...livre, 'creatureTemplates.json': GABARITS as never,
  'traits.json': [...(livre['traits.json'] ?? []), ...['trait-de-gabarit', 'trait-gagne'].map((id) => ({ id, type: 'traits', label: id, source, rendu: null }))] as never,
});

const brute = (gabarits: string[]): SceneEntity => ({
  id: 'brute', kind: 'personnage', label: 'La brute', pos: { x: 14, y: 10 },
  statblock: { type: 'statblock', label: 'La brute', char: profilDeStatbloc() }, combat: { gabarits: gabarits.map((id) => ({ id })) },
}) as SceneEntity;

function enScene(...gabarits: string[]) {
  const banc = ouvrirLeBanc({ graine: 1, desFixes: true, catalogue: CAT });
  banc.setState({ party: [combattantDeTest({ id: 'heros', label: 'Héros', camp: 'groupe', wounds: blessuresDeBase(10) })] });
  const depart = testScene().entities.find((e) => e.kind === 'heroStart')!;
  banc.getState().lancerLaScene({ ...testScene(), entities: [depart, brute(gabarits)], encounters: [] });
  naitreDOffice(banc.getState);
  return banc;
}
const lire = (banc: Banc): Combatant => ficheDuPnjDeScene(banc.getState(), 'brute', null)!;
const retirer = (banc: Banc) => applyEffects(banc.getState, banc.setState, [{ type: 'retirerGabarit', entite: { id: 'brute' }, gabarit: { id: 'gabarit-affame' } } as unknown as Effect]);
const profil = (c: Combatant) => ({
  cc: effectiveChar(c, 'capacite-de-combat', CAT), fm: effectiveChar(c, 'force-mentale', CAT), f: effectiveChar(c, 'force', CAT), m: effectiveMovement(c, CAT),
  traits: (c.traits ?? []).map((t) => t.id).sort(), faim: c.hunger,
});
const JOUR = 24 * 60;

describe('retirerGabarit', () => {
  it('le profil se redéplie sans lui, les autres gabarits demeurent', () => {
    const banc = enScene('gabarit-affame', 'gabarit-qui-demeure');
    expect(profil(lire(banc))).toEqual({ cc: 40, fm: 20, f: 35, m: 5, traits: ['trait-de-gabarit'], faim: { days: 1, tests: 0, failures: 0 } });
    retirer(banc);
    expect(profil(lire(banc))).toEqual({ cc: 30, fm: 30, f: 35, m: 4, traits: [], faim: undefined });
    expect(banc.getState().scene!.entities.find((e) => e.id === 'brute')!.combat!.gabarits).toEqual([{ id: 'gabarit-qui-demeure' }]);
  });

  it('un gabarit qui le requiert part avec lui', () => {
    const banc = enScene('gabarit-affame', 'gabarit-qui-requiert');
    retirer(banc);
    expect(banc.getState().scene!.entities.find((e) => e.id === 'brute')!.combat).toEqual({});
    expect(effectiveChar(lire(banc), 'agilite', CAT)).toBe(30);
  });

  it('ce que le personnage a vécu demeure : Blessures perdues, États, Trait et Caractéristique gagnés', () => {
    const banc = enScene('gabarit-affame');
    const c = lire(banc);
    poserLesBlessures(c, { ...c.wounds, current: c.wounds.current - 5 });
    projeterLesEtats(c, [{ id: COND.enFlammes, value: 1 }]);
    c.traits = [...c.traits ?? [], { id: 'trait-gagne' }];
    c.characteristics['capacite-de-combat'] += 3;
    garderLesFichesDesPnj(banc.getState, banc.setState, [c]);
    retirer(banc);
    const apres = lire(banc);
    expect(apres.wounds.max - apres.wounds.current).toBe(5);
    expect(apres.conditions.map((e) => e.id)).toEqual([COND.enFlammes]);
    expect(profil(apres)).toMatchObject({ cc: 33, traits: ['trait-gagne'], faim: undefined });
  });

  it('en bataille, le combattant change de profil sur-le-champ', () => {
    const banc = enScene('gabarit-affame');
    const c = lire(banc);
    banc.setState({ battle: { combatants: [c], order: ['brute'], turn: 0, round: 1, log: [], over: null, movementUsed: 0, movedPreAction: false, acted: false } as never });
    retirer(banc);
    expect(profil(banc.getState().battle!.combatants[0])).toMatchObject({ cc: 30, fm: 30, m: 4, traits: [] });
  });
});

describe('la faim d’un personnage de scène', () => {
  it('qui n’a pas mangé un jour de plus tente un Test de Résistance, dont l’échec l’affaiblit', () => {
    const banc = enScene('gabarit-affame');
    lesDesA(96, 96, () => {
      banc.getState().avancerLeTemps(JOUR);
      for (let i = 0; i < 10 && banc.getState().pendingCascade; i++) avanceEtapeCascade(banc.getState, () => 96);
    });
    expect(lire(banc).hunger).toMatchObject({ days: 2, tests: 1, failures: 1 });
    expect(effectiveChar(lire(banc), 'force', CAT)).toBe(20);
  });

  it('elle cesse avec le gabarit ; qui ne le porte pas n’a pas faim', () => {
    const nourri = enScene('gabarit-affame');
    retirer(nourri);
    nourri.getState().avancerLeTemps(3 * JOUR);
    expect(lire(nourri).hunger).toBeUndefined();
    expect(fichesGardees(enScene('gabarit-qui-demeure').getState())).toEqual([]);
  });
});
