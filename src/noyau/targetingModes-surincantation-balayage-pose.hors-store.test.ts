/**
 * Trois modes de ciblage du registre (`targetingModes.ts`), lus par la surface du noyau : le réticule de la
 * Surincantation +Cible (`LDB 47 l.28`), les candidats de la Frappe Mortelle (`LDB 14 l.9`) et la case valide d'une pose
 * de zone (portée en cases, Ligne de vue : `LDB 46 l.124`).
 */
import { ETATS_DU_COMBAT, REGLES_DU_COMBAT } from '../engine/armesDeTest.testkit';
import { combattantDeTest, FICHE_DE_TEST } from '../engine/combattantDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { currentTargetingMode } from './targetingModes';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { LIVRE_DE_SCENE } from './monde/sceneCatalogue.testkit';
import { LIVRE_D_AMBIANCE } from './monde/ambianceCatalogue.testkit';
import { catalogueDeTest, REGLES_DE_MAGIE } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { incantationPosee } from './incantation.testkit';
import { emptyScene } from './monde/sceneNeuve';

const CAT = catalogueDeTest({
  ...LIVRE_DE_SCENE,
  'lightLevels.json': LIVRE_D_AMBIANCE['lightLevels.json'].filter((niveau) => niveau.id === 'jour'),
  'reglesOptionnelles.json': [...REGLES_DU_COMBAT,
    { id: 'magie-vdm-incantation', type: 'reglesOptionnelles', label: 'Incantation du témoin', citation: 'VDM 10 l.5-7',
      group: 'Magie', kind: 'flag', default: false },
  ],
  'regles.json': REGLES_DE_MAGIE,
  'etats.json': ETATS_DU_COMBAT,
  'skills.json': [{ id: 'langue', type: 'skills', label: 'Langue', characteristic: 'intelligence', acces: 'avancee', source: { book: 'livre-de-base', page: 1 } }],
  'spells.json': [{ id: 'projectile-du-balayage', type: 'spells', label: 'Projectile du témoin', famille: 'arcane',
    ecole: 'Fixture', subType: null, cn: 0, range: { kind: 'distance', value: 10, unite: 'm' },
    target: null, duration: null, desc: '', missile: true, damage: 3, source: { book: 'livre-de-base', page: 1 } }],
});

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc({ catalogue: CAT }); });

const arene = () => emptyScene('arene-du-balayage', 16, 12, CAT);

/** Le héros h1 en (6,6), un allié en (5,6) ; e1 et e2 à son contact, e3 loin. */
function combat() {
  const hero = combattantDeTest({
    id: 'h1', camp: 'groupe', pos: { x: 6, y: 6 },
    weapons: [{ uid: 'arme-du-balayage', type: 'melee', label: 'Lame du balayage', reach: 'Moyenne',
      damage: { plusBF: true, flat: 2 }, qualities: [] }],
  });
  const ally = combattantDeTest({ id: 'h2', camp: 'groupe', pos: { x: 5, y: 6 } });
  const ennemi = (id: string, x: number, y: number) =>
    combattantDeTest({ id, camp: 'ennemis', pos: { x, y }, porteurDeFiche: FICHE_DE_TEST });
  const e1 = ennemi('e1', 7, 6);
  const e2 = ennemi('e2', 6, 7);
  const e3 = ennemi('e3', 12, 6);
  const ids = ['h1', 'h2', 'e1', 'e2', 'e3'];
  const battle = {
    combatants: [hero, ally, e1, e2, e3], order: ids, baseOrder: ids,
    turn: 0, round: 1, action: null, selectedSpellId: null, reachable: new Map(),
    movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null,
  } as never;
  banc.setState({ battle, mode: 'battle', scene: arene(), gameTime: 12 * 60, lightLevel: 1, party: [hero, ally], pendingCleave: null, pendingDualStrike: null, pendingCascade: null, pendingSiegeAim: null, refus: null });
  return { hero, ally, e1, e2, e3 };
}

describe('Surincantation +Cible — LDB 47 l.28', () => {
  it('le réticule n’accroche que les cibles supplémentaires éligibles, jamais la cible principale ni un allié', () => {
    const { hero, ally, e1, e2 } = combat();
    banc.setState({ ...incantationPosee({ casterId: 'h1', targetId: 'e1', spellId: 'projectile-du-balayage', missile: true, pickingTargets: true, result: { cast: true } } as never) });
    const mode = currentTargetingMode(banc.getState);
    expect(mode.id).toBe('surincantation');
    const eligibles = mode.candidates!(banc.getState, hero).map((c) => c.id);
    expect(eligibles, 'fixture : e2 est une cible supplémentaire').toContain('e2');
    const vise = mode.affordance!(banc.getState, hero, e2);
    expect(vise.kind).toBe('ok');
    expect(mode.affordance!(banc.getState, hero, e1).kind).toBe('none');
    expect(mode.affordance!(banc.getState, hero, ally).kind).toBe('none');
  });
});

describe('Frappe Mortelle — LDB 14 l.9', () => {
  it('les candidats sont les adversaires au contact pas encore frappés par ce balayage', () => {
    const { hero } = combat();
    banc.setState({ pendingCleave: { attackerId: 'h1', hitIds: ['e1'], count: 1 } as never });
    const mode = currentTargetingMode(banc.getState);
    expect(mode.id).toBe('frappeMortelle');
    expect(mode.candidates!(banc.getState, hero).map((c) => c.id)).toEqual(['e2']);
  });

  it('sans balayage d’un attaquant présent, aucun candidat', () => {
    const { hero } = combat();
    banc.setState({ pendingCleave: { attackerId: 'absent', hitIds: [], count: 0 } as never });
    expect(currentTargetingMode(banc.getState).candidates!(banc.getState, hero)).toEqual([]);
  });
});

describe('pose de zone — portée et Ligne de vue (LDB 46 l.124)', () => {
  it('une case dans la portée est valide, une case au-delà ne l’est pas', () => {
    const { hero } = combat();
    banc.setState({ pendingSiegeAim: { gunnerId: 'h1', weaponUid: 'w', radius: 2, rangeTiles: 3 } as never });
    const mode = currentTargetingMode(banc.getState);
    expect(mode.id).toBe('poseDeLaZone');
    const valide = (pt: { x: number; y: number }) => (mode as { tileValidAt: (g: typeof banc.getState, a: typeof hero, p: typeof pt) => boolean }).tileValidAt(banc.getState, hero, pt);
    expect(valide({ x: 9, y: 6 })).toBe(true);
    expect(valide({ x: 10, y: 6 })).toBe(false);
  });
});
