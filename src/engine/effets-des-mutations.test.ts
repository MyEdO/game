/**
 * Ce que porte une mutation, lu par les coutures génériques : Localisations tirées, armure et Allonge, Mouvement, Exposition,
 * cicatrices, coups détournés, Tests. LDB 19 l.122-163 ; EDOC 084 l.15-187. #8033
 */
import { traumaById } from './evolutionDesTraumas';
import { testDuLancement } from './canauxDeMagie';
import { stacks } from './pionsDEtat';
import { combatTestPenaltyParts, drPassifs } from './porteeDUnTest';
import { describe, expect, it } from 'vitest';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { combattantDeTest, type SurchargeDeCombattant } from './combattantDeTest.testkit';
import { charModLines } from './characteristics';
import { attachMutation, localisationsDeLaMutation, tablesDeCiblesDe, type Mutation } from './corruption';
import { effectiveMovement } from './encumbrance';
import { armePlusLongue, meleeReachTiles } from './engagement';
import { applyExposureFailure, echecsDExpositionPoses, isWeatherWarded } from './exposure';
import type { Applique } from './faits';
import { idsDeTest } from './idsDeTest.testkit';
import { recomputeLoadout, refusDeProtection } from './items/armesDuPorteur';
import { itemFromTrappingById } from './items/gabarit';
import { fixeeALaMain } from './items/naissance';
import { attacherLaMutation } from './items/usure';
import { localisationTouchee } from './localisationDuCoup';
import { incomingTestLines } from './ops/passifs';
import { testValue } from './skills';
import { echelleDeMouvement, poserLesSequelles } from './trauma';
import type { Combatant, HitLocation } from './types';

const cat = catalogueDuProcessus();
const mutation = (champs: Partial<Mutation>): Mutation => ({ id: 'mutation-de-test', label: 'Mutation de test', kind: 'physique', ...champs }) as Mutation;
const porteur = (champs: Partial<Mutation>, cibles: string[] = [], over: SurchargeDeCombattant = {}): Combatant => {
  const c = combattantDeTest({ characteristics: { endurance: 30, force: 30, dexterite: 40, 'force-mentale': 30, initiative: 30, intelligence: 30 }, ...over });
  attachMutation(c, mutation(champs), cibles, cat);
  return c;
};

describe('Les Localisations que tire une mutation', () => {
  const DEUX = { localisations: 2, passive: [{ op: 'ap', amount: 1 }] } as Partial<Mutation>;

  it('une table de Localisation par tirage, après celles des Cibles de ses Traits', () => {
    expect(tablesDeCiblesDe(mutation(DEUX))).toEqual(['localisations', 'localisations']);
    expect(tablesDeCiblesDe(mutation({}))).toEqual([]);
  });

  it('ses PA sans Localisation vont aux seules Localisations tirées (EDOC 084 l.27)', () => {
    const c = porteur(DEUX, ['tete', 'corps']);
    recomputeLoadout(c, cat);
    expect([c.armour.tete, c.armour.corps, c.armour.brasD, c.armour.jambeG]).toEqual([1, 1, 0, 0]);
  });

  it('une Localisation tirée deux fois reste double, ou cède la seconde à la suivante du Tableau quand la mutation les veut distinctes', () => {
    const lieux = (champs: Partial<Mutation>) => localisationsDeLaMutation(porteur({ ...DEUX, ...champs }, ['tete', 'tete']).mutations![0])!;
    expect(lieux({})).toEqual(['tete', 'tete']);
    expect([lieux({ localisationsDistinctes: true })[0], new Set(lieux({ localisationsDistinctes: true })).size]).toEqual(['tete', 2]);
  });

  it('le fait de la mutation gagnée dit ses Localisations', () => {
    const a: Applique = [];
    attacherLaMutation(combattantDeTest(), mutation(DEUX), ['tete', 'corps'], a, cat);
    expect(a.flatMap((e) => (e.sorte === 'fait' ? [e.fait] : []))).toContainEqual(expect.objectContaining({ genre: 'mutation', lieux: ['tete', 'corps'] }));
  });
});

describe('Ce que tient et porte le mutant', () => {
  const epee = { label: 'Lame', type: 'melee', damage: { plusBF: true, flat: 4 }, qualities: [], reach: 'moyenne' } as unknown as Combatant['weapons'][number];

  it('deux rangs d’Allonge de plus à son seul bénéfice, ou la primauté à Allonge égale (EDOC 084 l.34, l.56)', () => {
    expect(armePlusLongue(epee, epee)).toBe(false);
    expect(armePlusLongue({ ...epee, allongeEnPlus: 2 }, epee)).toBe(true);
    expect([armePlusLongue({ ...epee, allongeAEgalite: true }, epee), armePlusLongue(epee, { ...epee, allongeAEgalite: true })]).toEqual([true, false]);
    expect(armePlusLongue({ ...epee, allongeAEgalite: true }, { ...epee, allongeAEgalite: true }), 'deux longs bras').toBe(false);
  });

  it('ses armes tenues portent l’Allonge que donne la mutation', () => {
    const armes = (champs: Partial<Mutation>) => {
      const c = porteur(champs, [], { items: [{ ...itemFromTrappingById('arme-simple', idsDeTest)!, equipped: true }] });
      recomputeLoadout(c, cat);
      return c.weapons.find((w) => w.uid !== undefined && w.uid === c.items![0].uid);
    };
    expect(armes({ passive: [{ op: 'augmentWeapon', allongeEnPlus: 2 }] })?.allongeEnPlus).toBe(2);
    expect(armes({ passive: [{ op: 'augmentWeapon', allongeAEgalite: true }] })?.allongeAEgalite).toBe(true);
    expect(armes({})?.allongeEnPlus).toBeUndefined();
  });

  it('l’armure interdite à une Localisation ne ferme que celle-là (EDOC 084 l.64)', () => {
    const c = porteur({ passive: [{ op: 'restriction', gating: { armure: ['tete'] } }] });
    const refus = (locs: HitLocation[]) => refusDeProtection(c, { ...itemFromTrappingById('plastron', idsDeTest)!, locs }, cat)?.motif ?? null;
    expect([refus(['tete']), refus(['corps']), refus(['corps', 'tete'])]).toEqual(['armureInterditeLa', null, 'armureInterditeLa']);
  });

  it('nul ne le désarme quand sa mutation l’interdit (EDOC 084 l.20)', () => {
    const tient = (champs: Partial<Mutation>) => fixeeALaMain(porteur(champs), epee, () => undefined, cat);
    expect([tient({}), tient({ passive: [{ op: 'restriction', gating: { desarmement: 'impossible' } }] })]).toEqual([false, true]);
  });

  it('sa Caractéristique reste à 0, quoi qui la hausse ensuite (EDOC 084 l.20)', () => {
    const c = porteur({ passive: [{ op: 'caracteristiqueNulle', characteristic: 'dexterite' }] });
    const dexterite = () => testValue(c, { characteristic: 'dexterite' }, undefined, cat);
    expect(dexterite()).toBe(0);
    c.characteristics.dexterite += 5;
    attachMutation(c, mutation({ id: 'autre', passive: [{ op: 'charMod', characteristic: 'dexterite', mod: 10 }] }), [], cat);
    c.activeEffects = [{ label: 'Aide', characteristic: 'dexterite', bonus: 20, duration: { scale: 'permanent' } }];
    expect(dexterite()).toBe(0);
    expect(charModLines(c, 'dexterite', cat).reduce((n, l) => n + l.value, c.characteristics.dexterite)).toBe(0);
    expect(testValue(c, { characteristic: 'force' }, undefined, cat)).toBe(30);
  });

  it('ses deux rangs d’Allonge de plus portent plus loin (EDOC 084 l.34)', () => {
    const portee = (arme: Combatant['weapons'][number]) => meleeReachTiles([arme], 2);
    expect(portee({ ...epee, allongeEnPlus: 2 })).toBeGreaterThan(portee(epee));
  });
});

describe('Son corps', () => {
  it('Mouvement réduit que rien n’augmente (EDOC 084 l.52)', () => {
    const avecAilleurs = (sansHausse: boolean) => {
      const c = porteur({ passive: [{ op: 'moveMod', mod: -2, ...(sansHausse ? { sansHausse: true as const } : {}) }] });
      attachMutation(c, mutation({ id: 'autre', passive: [{ op: 'moveMod', mod: 3 }] }), [], cat);
      return effectiveMovement(c, cat) - effectiveMovement(combattantDeTest(), cat);
    };
    expect([avecAilleurs(false), avecAilleurs(true)]).toEqual([1, -2]);
    const fraction = (...passive: object[]) => echelleDeMouvement(porteur({ passive } as Partial<Mutation>), cat).augmente;
    const DOUBLE = { op: 'moveScale', num: 2, den: 1 };
    expect([fraction(DOUBLE), fraction(DOUBLE, { op: 'moveMod', mod: -2, sansHausse: true })]).toEqual([2, 1]);
  });

  it('la moitié basse de la plage du corps devient la tête, et rien d’autre ne bouge (EDOC 084 l.58)', () => {
    const cou = porteur({ passive: [{ op: 'coupsDetournes', de: 'corps', vers: 'tete' }] });
    const nu = combattantDeTest();
    const compte = (c: Combatant, lieu: string) => Array.from({ length: 100 }, (_, i) => localisationTouchee(i + 1, c, cat)).filter((l) => l === lieu).length;
    const corps = compte(nu, 'corps');
    expect([compte(cou, 'corps'), compte(cou, 'tete') - compte(nu, 'tete')]).toEqual([Math.floor(corps / 2), Math.ceil(corps / 2)]);
    expect(compte(cou, 'jambeD')).toBe(compte(nu, 'jambeD'));
  });

  it('il ne garde pas les cicatrices que sa mutation refuse (LDB 19 l.127)', () => {
    const recue = traumaById('cicatrice-spectaculaire', 'tete', cat);
    const beau = porteur({ passive: [{ op: 'sequelleRefusee', traumas: ['cicatrice-spectaculaire'] }] }), nu = combattantDeTest();
    for (const c of [beau, nu]) poserLesSequelles(c, [recue], cat);
    expect([beau, nu].map((c) => (c.traumas ?? []).length)).toEqual([0, 1]);
  });

  it('à l’abri du froid seul, les effets de la chaleur doublés (EDOC 084 l.42)', () => {
    const velu = porteur({ passive: [{ op: 'weatherWard', volet: 'froid' }, { op: 'gainMultiplie', exposition: 'chaleur', facteur: 2 }] });
    expect([isWeatherWarded(velu, 'froid', cat), isWeatherWarded(velu, 'chaleur', cat)]).toEqual([true, false]);
    const penalites = (c: Combatant, volet: 'froid' | 'chaleur') => {
      applyExposureFailure(c, 1, null, volet, 0, cat, () => 0);
      return echecsDExpositionPoses(c, volet, cat).map((e) => e.bonus);
    };
    expect(new Set(penalites(velu, 'chaleur'))).toEqual(new Set([-20]));
    expect(new Set(penalites(combattantDeTest(), 'chaleur'))).toEqual(new Set([-10]));
    expect(new Set(penalites(porteur({ passive: [{ op: 'gainMultiplie', exposition: 'chaleur', facteur: 2 }] }), 'froid'))).toEqual(new Set([-10]));
    const DOUBLE: Partial<Mutation> = { passive: [{ op: 'gainMultiplie', exposition: 'chaleur', facteur: 2 }] };
    const troisieme = (c: Combatant) => { const { wounds } = applyExposureFailure(c, 3, 10, 'chaleur', 0, cat, () => 0); return wounds; };
    expect(troisieme(porteur(DOUBLE))).toBe(2 * troisieme(porteur({})));
    const extenue = (c: Combatant) => { penalites(c, 'chaleur'); return stacks(c, 'extenue'); };
    expect([extenue(porteur(DOUBLE)), extenue(porteur({}))]).toEqual([2, 1]);
  });
});

describe('Ses Tests et ceux qu’on fait contre lui', () => {
  const total = (parts: readonly { value: number }[]) => parts.reduce((n, p) => n + p.value, 0);

  it('+10 pour blesser autrui, −10 à tout autre Test (LDB 19 l.163)', () => {
    const cruel = porteur({ kind: 'mentale', passive: [{ op: 'testMod', amount: 10, contexte: 'blesser' }, { op: 'testMod', amount: -10, saufContexte: 'blesser' }] });
    const au = (ctx: Parameters<typeof combatTestPenaltyParts>[1]) => total(combatTestPenaltyParts(cruel, ctx, cat));
    expect([au({ attaque: 'melee' }), au({ contexte: 'incantationBlessante' }), au({ contexte: 'incantation' }), au({ skill: { id: 'charme' } })]).toEqual([10, 10, -10, -10]);
  });

  it('+1 DR pour blesser autrui, −1 DR à tout autre Test (CRB 043 l.134)', () => {
    const cruel = porteur({ kind: 'mentale', passive: [{ op: 'testMod', amount: 1, unite: 'dr', contexte: 'blesser' }, { op: 'testMod', amount: -1, unite: 'dr', saufContexte: 'blesser' }] });
    const au = (ctx: Parameters<typeof drPassifs>[1]) => drPassifs(cruel, ctx, cat).reduce((n, l) => n + l.dr, 0);
    expect([au({ attaque: 'melee' }), au({ contexte: 'incantationBlessante' }), au({ contexte: 'incantation' }), au({ skill: { id: 'charme' } })]).toEqual([1, 1, -1, -1]);
  });

  it('une Prière qui blesse en est, une autre non (LDB 19 l.163)', () => {
    const contexte = (op: object) => testDuLancement(porteur({}), { label: 'Prière', famille: 'beni', effects: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [op] } } } as never, cat).contexte;
    expect([contexte({ op: 'wounds', amount: 4 }), contexte({ op: 'heal', amount: 4 })]).toEqual(['blesser', undefined]);
  });

  it('+10 à la Perception par la vue seule (LDB 19 l.122)', () => {
    const c = porteur({ passive: [{ op: 'skillMod', skill: { id: 'perception' }, mod: 10, sense: 'vue' }] });
    const [vue, ouie] = (['vue', 'ouie'] as const).map((s) => testValue(c, { skill: { id: 'perception' } }, s, cat));
    expect(vue - ouie).toBe(10);
  });

  it('−20 à l’Intuition de qui cherche s’il ment, à elle seule (EDOC 084 l.65)', () => {
    const c = porteur({ passive: [{ op: 'incomingTestMod', skills: [{ id: 'intuition' }], amount: -20, contexte: 'mensonge' }] });
    const contre = (sujet: Parameters<typeof incomingTestLines>[1]) => total(incomingTestLines(c, sujet, undefined, cat).surLaCible);
    expect([contre({ skill: { id: 'intuition' }, contexte: 'mensonge' }), contre({ skill: { id: 'intuition' } }), contre({ skill: { id: 'charme' }, contexte: 'mensonge' })]).toEqual([-20, 0, 0]);
  });
});
