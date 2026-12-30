/** Les ops des Sorts de village jouées par le moteur : fracture abrégée ou infligée, État changé, critiques aggravés, gain
 *  multiplié, réserve fermée, enchantement selon la magie de l'arme. RM 48 l.35, l.103, l.183, l.273, l.285, l.313, l.379-381 */
import { describe, expect, it } from 'vitest';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { combattantDeTest } from './combattantDeTest.testkit';
import { poserLEtat } from './poseDesEtats';
import { removeActiveEffects } from './conditions';
import { stacks } from './pionsDEtat';
import { testStatePenalty } from './porteeDUnTest';
import { jeuDeCritique, severiteDuPorteur } from './critical';
import type { RNG } from './dice';
import { deFixe, desDuTest } from './dice.testkit';
import { opsAuxDes } from './opsAuxDes.testkit';
import { idsDeTest } from './idsDeTest.testkit';
import { issueDeMarge } from './issueDeTest';
import { itemFromTrappingById } from './items/gabarit';
import { loadoutSetSlot } from './items/lots';
import { recomputeLoadout } from './items/armesDuPorteur';
import { opSansObjet } from './ops/sansObjet';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import type { OpsCtx } from './ops/contexte';
import { effectivePsychTraits } from './psychology';
import { estMagique, hasQuality } from './qualities/dispatch';
import { varierLaReserve } from './talentEffects';
import { dechirureFractureFicheId } from './evolutionDesTraumas';
import { traumaAuxDes } from './trauma.testkit';
import type { Combatant } from './types';
import type { MenaceId } from './menace';
import { effectiveWeapon } from './weaponDamage';
import { poserLInventaire } from './items/pose';

const source = { book: 'livre-du-banc', page: 1 };
const contre = (id: string, gain: 'magique' | 'devastatrice') => ({
  id, type: 'qualities' as const, label: id, polarite: 'atout' as const, subType: 'arme' as const, source, contre: { onlyGroups: ['spectres-du-banc' as never], qualities: [{ id: gain }] },
});
const cat = catalogueAvec({
  'groups.json': [{ id: 'spectres-du-banc', type: 'groups', label: 'Spectres' }],
  'traits.json': [{ id: 'pacte-du-banc', type: 'traits', label: 'Pacte du banc', source, passive: [
    { op: 'reserveFermee', reserve: 'fortune' }, { op: 'gainMultiplie', etat: { id: 'extenue' }, facteur: 2 }, { op: 'severiteSubie', amount: 20 },
  ] }] as never,
  'qualities.json': [contre('huile-du-banc', 'magique'), contre('huile-double-du-banc', 'devastatrice')],
});
const jouer = (c: Combatant, ops: GameOp[], { rng = desDuTest, ...ctx }: Partial<OpsCtx> & { rng?: RNG } = {}) =>
  opsAuxDes(c, ops, { catalogue: cat, auteurId: null, idNeuf: idsDeTest, label: 'Sort du banc', ...ctx }, rng);

describe('abréger une fracture (RM 48 l.35)', () => {
  const abreger: GameOp = { op: 'abregerLaFracture', dice: { n: 1, sides: 10 }, diceParDR: { every: 1, amount: 1 } };
  const blesse = (jours: number, total: number): Combatant => {
    const t = traumaAuxDes(dechirureFractureFicheId('fracture', 'mineur', 'brasD'), { be: 3, d10: 5 }, 'brasD', cat);
    return combattantDeTest({ traumas: [{ ...t, uid: 'os', recoveryDays: jours, recoveryTotal: total }] });
  };
  it('retire 1d10 jours et 1d10 de plus par DR, une seule fois', () => {
    const c = blesse(30, 30);
    jouer(c, [abreger], { rng: deFixe(6), issue: issueDeMarge(2) });
    expect(c.traumas![0].recoveryDays).toBe(12);
    expect(opSansObjet(c, abreger, { catalogue: cat })).toEqual({ op: 'abregerLaFracture' });
    jouer(c, [abreger], { rng: deFixe(6), issue: issueDeMarge(2) });
    expect(c.traumas![0].recoveryDays).toBe(12);
  });
  it('laisse un jour de convalescence', () => {
    const c = blesse(4, 4);
    jouer(c, [abreger], { rng: deFixe(10), issue: issueDeMarge(3) });
    expect(c.traumas![0].recoveryDays).toBe(1);
  });
  it('est sans objet passé la semaine de pose', () => {
    expect(opSansObjet(blesse(20, 30), abreger, { catalogue: cat })).toEqual({ op: 'abregerLaFracture' });
  });
});

it('fracturer : une Fracture mineure à la Localisation touchée (RM 48 l.273)', () => {
  const c = combattantDeTest();
  jouer(c, [{ op: 'fracturer', gravite: 'mineur' }], { location: 'jambeG' });
  expect(c.traumas).toMatchObject([{ kind: 'fracture', severity: 'mineur', location: 'jambeG' }]);
});

describe('retirer un État qui en devient un autre (RM 48 l.285)', () => {
  const coaguler: GameOp = { op: 'removeCondition', id: { id: 'aveugle' }, value: 1, valueParDR: { every: 1, amount: 1 }, devient: { id: 'extenue' } };
  it('chaque pion retiré devient un pion de l’autre, ceux qui restent demeurent', () => {
    const c = combattantDeTest();
    poserLEtat(c, 'aveugle', 4, cat);
    jouer(c, [coaguler], { issue: issueDeMarge(1) });
    expect([stacks(c, 'aveugle'), stacks(c, 'extenue')]).toEqual([2, 2]);
  });
  it('pas plus que de pions portés', () => {
    const c = combattantDeTest();
    poserLEtat(c, 'aveugle', 1, cat);
    jouer(c, [coaguler], { issue: issueDeMarge(4) });
    expect([stacks(c, 'aveugle'), stacks(c, 'extenue')]).toEqual([0, 1]);
  });
});

it('severiteSubie : le jet du Tableau des critiques subis monte d’autant (RM 48 l.183, l.381)', () => {
  const ajout = (ops: GameOp[]): number => {
    const c = combattantDeTest();
    jouer(c, ops);
    return severiteDuPorteur(jeuDeCritique(false, cat), c, 0, cat);
  };
  expect(ajout([{ op: 'severiteSubie', amount: 20 }, { op: 'severiteSubie', amount: 40 }]) - ajout([])).toBe(60);
});

it('gainMultiplie : chaque gain de l’État visé double, les autres non (RM 48 l.380)', () => {
  const c = combattantDeTest();
  jouer(c, [{ op: 'gainMultiplie', etat: { id: 'extenue' }, facteur: 2 }]);
  poserLEtat(c, 'extenue', 1, cat);
  poserLEtat(c, 'aveugle', 1, cat);
  expect([stacks(c, 'extenue'), stacks(c, 'aveugle')]).toEqual([2, 1]);
});

it('reserveFermee : la réserve se dépense et ne se regagne plus (RM 48 l.313)', () => {
  const c = combattantDeTest({ camp: 'groupe', fate: 3, fortune: 2 });
  jouer(c, [{ op: 'reserveFermee', reserve: 'fortune' }]);
  varierLaReserve(c, 'fortune', 1, cat);
  expect(c.fortune).toBe(2);
  varierLaReserve(c, 'fortune', -1, cat);
  expect(c.fortune).toBe(1);
});

it('un Trait inhérent ferme la réserve, double le gain et aggrave les critiques comme un effet (RM 48 l.379-381)', () => {
  const c = combattantDeTest({ camp: 'groupe', fate: 3, fortune: 1, traits: [{ id: 'pacte-du-banc' }] as never });
  varierLaReserve(c, 'fortune', 1, cat);
  poserLEtat(c, 'extenue', 1, cat);
  const nu = severiteDuPorteur(jeuDeCritique(false, cat), combattantDeTest(), 0, cat);
  expect([c.fortune, stacks(c, 'extenue'), severiteDuPorteur(jeuDeCritique(false, cat), c, 0, cat) - nu]).toEqual([1, 2, 20]);
});

it('psychDevient : le Préjugé éprouvé devient Haine le temps de l’effet, puis redevient Préjugé (RM 48 l.19)', () => {
  const cible = { kind: 'groupe', id: 'spectres-du-banc' };
  const c = combattantDeTest({ psychTraits: [{ type: 'prejuge', cible }] as never, psychState: [{ type: 'prejuge', cible, active: true }] as never });
  jouer(c, [{ op: 'psychDevient', de: { id: 'prejuge' }, vers: { id: 'haine' } }]);
  expect(c.psychState).toMatchObject([{ type: 'haine', cible }]);
  removeActiveEffects(c, () => true, [], cat);
  expect(c.psychState).toMatchObject([{ type: 'prejuge', cible }]);
});

it('psychDevient : le Préjugé se joue comme une Haine de la même cible (RM 48 l.19)', () => {
  const c = combattantDeTest({ psychTraits: [{ type: 'prejuge', cible: { kind: 'groupe', id: 'spectres-du-banc' } } as never] });
  jouer(c, [{ op: 'psychDevient', de: { id: 'prejuge' }, vers: { id: 'haine' } }]);
  expect(effectivePsychTraits(c, cat)).toMatchObject([{ type: 'haine', cible: { id: 'spectres-du-banc' } }]);
});

it('testMod à menace : seul le Test qui résiste à cette menace en est changé (RM 48 l.183)', () => {
  const c = combattantDeTest();
  jouer(c, [{ op: 'testMod', amount: -10, menace: 'magie' }]);
  const malus = (menace?: MenaceId) => testStatePenalty(c, undefined, { characteristic: 'force-mentale', ...(menace ? { menace } : {}) }, cat);
  expect([malus('magie'), malus('poison'), malus()]).toEqual([-10, 0, 0]);
});

describe('enchanter selon la magie de l’arme (RM 48 l.103)', () => {
  const enduire = [
    { op: 'augmentWeapon', magie: 'absente', addQualities: ['huile-du-banc'] },
    { op: 'augmentWeapon', magie: 'requise', addQualities: ['huile-double-du-banc'] },
  ] as unknown as GameOp[];
  const arme = (magique: boolean) => {
    const c = combattantDeTest({ camp: 'groupe' });
    const epee = itemFromTrappingById('epee', idsDeTest)!;
    poserLInventaire(c, [{ ...epee, uid: 'lame', qualities: magique ? [...epee.qualities, { id: 'magique' }] : epee.qualities }]);
    recomputeLoadout(c, cat);
    loadoutSetSlot(c, c.loadouts![0].id, 'main', 'lame', cat);
    jouer(c, enduire);
    const contreUn = (groups: string[]) => effectiveWeapon(c.weapons[0], { cible: combattantDeTest({ groups } as never) } as never, cat);
    return { spectre: contreUn(['spectres-du-banc']), autre: contreUn([]) };
  };
  it('l’arme sans magie devient magique contre le Groupe visé, lui seul', () => {
    const { spectre, autre } = arme(false);
    expect([estMagique(spectre, cat), hasQuality(spectre, 'devastatrice', cat), estMagique(autre, cat)]).toEqual([true, false, false]);
  });
  it('une dose enduit une seule arme', () => {
    const c = combattantDeTest({ camp: 'groupe' });
    const lame = (uid: string, id: string, magique: boolean) => {
      const it = itemFromTrappingById(id, idsDeTest)!;
      return { ...it, uid, qualities: magique ? [...it.qualities, { id: 'magique' }] : it.qualities };
    };
    poserLInventaire(c, [lame('une', 'epee', false), lame('deux', 'dague', true)] as never);
    recomputeLoadout(c, cat);
    loadoutSetSlot(c, c.loadouts![0].id, 'main', 'une', cat);
    loadoutSetSlot(c, c.loadouts![0].id, 'secondaire', 'deux', cat);
    jouer(c, enduire);
    const contreUnSpectre = c.weapons.map((w) => effectiveWeapon(w, { cible: combattantDeTest({ groups: ['spectres-du-banc'] } as never) } as never, cat));
    expect(contreUnSpectre.filter((w) => hasQuality(w, 'devastatrice', cat))).toEqual([]);
    expect(estMagique(contreUnSpectre[0], cat)).toBe(true);
  });
  it('l’arme déjà magique y gagne Dévastatrice', () => {
    const { spectre, autre } = arme(true);
    expect([hasQuality(spectre, 'devastatrice', cat), hasQuality(autre, 'devastatrice', cat)]).toEqual([true, false]);
  });
});
