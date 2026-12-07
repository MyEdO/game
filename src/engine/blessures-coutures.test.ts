import { idsDeTest } from './idsDeTest.testkit';
import { describe, it, expect } from 'vitest';
import { applyActiveEffect, applyOps, type OpsCtx } from './ops';
import { endOfRound, removeActiveEffects } from './conditions';
import type { ActiveEffect, Combatant } from './types';
import type { Applique } from './faits';
import { blesseDeTest, combattantDeTest, blessuresSurLeProfil } from './combattantDeTest.testkit';
import { livreDesPorteurs, PORTEURS_DU_CATALOGUE } from './porteursDuCatalogue.testkit';
import { desDuTest } from './dice.testkit';
import { blessuresPosees, blessuresReconciliees } from './characteristics';
import { catalogueDeTest, REGLES_DES_FLUX } from '../data/schemas/catalogue/catalogueDeTest.testkit';

/**
 * Le maximum des Blessures suit ses porteurs (LDB 05 l.1001, LDB 48 l.23) aux coutures du moteur : fin
 * d'`applyOps`, `applyActiveEffect`, `removeActiveEffects`, toutes par `reconcilierLesBlessures` ; les
 * Points perdus demeurent, plancher 0 (LDB 48 l.27).
 */

const PLUS_3 = [{ op: 'attrMod' as const, attr: 'wounds' as const, mod: 3 }];

const source = { book: 'livre-de-base', page: 1 } as const;
const porteurs = livreDesPorteurs(PLUS_3);
const cat = catalogueDeTest({
  ...porteurs,
  'reglesOptionnelles.json': REGLES_DES_FLUX,
  'etats.json': [
    ...porteurs['etats.json'],
    { id: 'a-terre', type: 'etats', label: 'À Terre', source, marqueCouleur: '#808080', nonCumulable: true },
    { id: 'inconscient', type: 'etats', label: 'Inconscient', source, marqueCouleur: '#808080', nonCumulable: true },
    { id: 'munition-logee', type: 'etats', label: 'Munition logée', source, marqueCouleur: '#808080' },
  ],
  'talents.json': [
    ...porteurs['talents.json'],
    { id: 'plus-cinq-endurance', type: 'talents', label: 'Plus cinq en Endurance', source, max: 1, test: null, passive: [{ op: 'charMod', characteristic: 'endurance', mod: 5 }] },
  ],
  'traits.json': [
    ...porteurs['traits.json'],
    { id: 'plus-dix-e-fm', type: 'traits', label: 'Plus dix en E et FM', source, passive: [{ op: 'charMod', characteristic: 'endurance', mod: 10 }, { op: 'charMod', characteristic: 'force-mentale', mod: 10 }] },
  ],
});
const ctx = (over: Partial<OpsCtx> = {}): OpsCtx => ({ auteurId: null, idNeuf: idsDeTest, rng: desDuTest, catalogue: cat, ...over });

/** Profil à 30 partout : B = 3 + 2×3 + 3 = 12 ; blessé de 2. */
const blesse = (): Combatant => blesseDeTest(10, { kind: 'heros' });

const effet = (over: Partial<ActiveEffect>): ActiveEffect => ({ label: 'Effet de test', bonus: 0, duration: { scale: 'permanent' }, ...over });

describe('fin d’`applyOps` : tout porteur écrit avant l’application y est réconcilié', () => {
  it.each(PORTEURS_DU_CATALOGUE)('%s : posé, +3 au maximum et au courant ; retiré, rendu ; rejoué, rien ne bouge', (_, champ, poser) => {
    const c = blesse();
    const avant = c[champ];
    poser(c, PLUS_3);
    applyOps(c, [], ctx());
    expect(c.wounds).toMatchObject({ max: 15, current: 13 });
    const reconcilie = c.wounds;
    applyOps(c, [], ctx());
    expect(c.wounds).toBe(reconcilie);
    Object.assign(c, { [champ]: avant });
    applyOps(c, [], ctx());
    expect(c.wounds).toMatchObject({ max: 12, current: 10 });
  });

  it('une op exécutée qui pose un porteur (`attrMod` de Blessures) : le maximum suit dans la même application', () => {
    const c = blesse();
    applyOps(c, [{ op: 'attrMod', attr: 'wounds', mod: 3 }], ctx({ label: 'Source', defaultDurationRounds: 1 }));
    expect(c.wounds).toMatchObject({ max: 15, current: 13 });
  });
});

describe('`applyActiveEffect` et `removeActiveEffects`', () => {
  it.each([
    ['Blessures plates', effet({ attrMods: { wounds: 3 } }), 3],
    ['Endurance +10 (BE 4)', effet({ characteristic: 'endurance', bonus: 10 }), 2],
    ['passif porté', effet({ passive: PLUS_3 }), 3],
  ] as const)('%s : la pose déplace le maximum et le courant, le retrait les rend', (_, e, n) => {
    const c = blesse();
    applyActiveEffect(c, { ...e }, [], cat);
    expect(c.wounds).toMatchObject({ max: 12 + n, current: 10 + n });
    removeActiveEffects(c, () => true, undefined, cat);
    expect(c.wounds).toMatchObject({ max: 12, current: 10 });
  });

  it('le courant suit le delta, plancher 0', () => {
    const c = blesse();
    applyActiveEffect(c, effet({ attrMods: { wounds: -3 } }), [], cat);
    expect(c.wounds).toMatchObject({ max: 9, current: 7 });
    c.wounds = { ...c.wounds, current: 2 };
    removeActiveEffects(c, () => true, undefined, cat);
    expect(c.wounds).toMatchObject({ max: 12, current: 5 });
    applyActiveEffect(c, effet({ attrMods: { wounds: -6 } }), [], cat);
    expect(c.wounds).toMatchObject({ max: 6, current: 0 });
  });

  it('l’expiration d’une durée en Rounds (`endOfRound`) rend le maximum à la frontière de Round', () => {
    const c = blesse();
    applyActiveEffect(c, effet({ attrMods: { wounds: 3 }, duration: { scale: 'rounds', left: 1 } }), [], cat);
    expect(c.wounds.max).toBe(15);
    endOfRound(c, desDuTest, idsDeTest, undefined, cat);
    expect(c.wounds).toMatchObject({ max: 12, current: 10 });
  });
});

describe('le maximum suit le profil courant : Talent, Caractéristique, Trait (LDB 05 l.1001, LDB 85)', () => {
  /** E 35 (BE 3) : B = 3 + 2×3 + 3 = 12, à 12/12. */
  const heros = (): Combatant => combattantDeTest({ kind: 'heros', characteristics: { endurance: 35 } });

  it('Talent acquis par une op (`grantTalent` +5 E, E 35 → 40) : 12 → 14, le courant suit', () => {
    const c = heros();
    applyOps(c, [{ op: 'grantTalent', talent: { id: 'plus-cinq-endurance' } }], ctx());
    expect(c.wounds).toMatchObject({ max: 14, current: 14 });
  });

  it('Augmentation d’Endurance écrite au profil : le maximum suit à la couture', () => {
    const c = blesse();
    c.characteristics.endurance = 40;
    applyOps(c, [], ctx());
    expect(c.wounds).toMatchObject({ max: 14, current: 12 });
  });

  it('Dégâts de Caractéristique (`charDamage` E −20, E 35 → 15) : 12 → 8', () => {
    const c = heros();
    applyOps(c, [{ op: 'charDamage', characteristic: 'endurance', amount: 20 }], ctx());
    expect(c.wounds).toMatchObject({ max: 8, current: 8 });
  });

  it('Trait appliqué (`liveTraits`, +10 E et FM) : 12 → 15', () => {
    const c = heros();
    c.liveTraits = [{ id: 'plus-dix-e-fm' }];
    applyOps(c, [], ctx());
    expect(c.wounds).toMatchObject({ max: 15, current: 15 });
  });
});

describe('la part perdue sous 0 s’éteint dès que le courant remonte au-dessus de 0 (LDB 48 l.27)', () => {
  /** 1/12 ; la baisse du maximum le porte à 0 ; soigné à 2 puis frappé à 0 ; la baisse prend fin. */
  const soigneEtFrappe = (c: Combatant) => {
    applyOps(c, [{ op: 'heal', amount: 2 }], ctx());
    expect(c.wounds).toEqual({ current: 2, max: c.wounds.max, ecart: 0 });
    applyOps(c, [{ op: 'wounds', amount: 5 }], ctx());
    expect(c.wounds).toEqual({ current: 0, max: c.wounds.max, ecart: 0 });
  };

  it('transformation −6 : 0/6, soigné à 2, frappé à 0, sa fin rend 6/12 et non 1/12', () => {
    const c = blesseDeTest(1, { kind: 'heros' });
    applyActiveEffect(c, effet({ attrMods: { wounds: -6 } }), [], cat);
    expect(c.wounds).toEqual({ current: 0, max: 6, ecart: 0, perduesSousZero: 5 });
    soigneEtFrappe(c);
    removeActiveEffects(c, () => true, undefined, cat);
    expect(c.wounds).toEqual({ current: 6, max: 12, ecart: 0 });
  });

  it('effet E −20 (BE 1) sur 3/12 : la baisse du courant est une perte dite, et 0 PB couche le porteur (#6093, LDB 18 l.15)', () => {
    const c = blesseDeTest(3, { kind: 'heros' });
    const a: Applique = [];
    applyActiveEffect(c, effet({ characteristic: 'endurance', bonus: -20 }), a, cat);
    expect(c.wounds).toEqual({ current: 0, max: 8, ecart: 0, perduesSousZero: 1 });
    expect(a.map((e) => (e.sorte === 'fait' ? e.fait : e.sorte))).toEqual([
      expect.objectContaining({ genre: 'blessures', cible: c.id, valeur: -3 }),
      expect.objectContaining({ genre: 'etat', cible: c.id, id: 'a-terre', valeur: 1 }),
    ]);
  });

  it('effet E −20 (BE 1) : 0/8, soigné à 2, frappé à 0, son expiration en fin de Round rend 4/12', () => {
    const c = blesseDeTest(1, { kind: 'heros' });
    applyActiveEffect(c, effet({ characteristic: 'endurance', bonus: -20, duration: { scale: 'rounds', left: 1 } }), [], cat);
    expect(c.wounds).toEqual({ current: 0, max: 8, ecart: 0, perduesSousZero: 3 });
    soigneEtFrappe(c);
    endOfRound(c, desDuTest, idsDeTest, undefined, cat);
    expect(c.wounds).toEqual({ current: 4, max: 12, ecart: 0 });
  });
});

describe('`blessuresReconciliees` : rien de neuf quand le maximum calculé est le courant (`Object.is`)', () => {
  it('un maximum NaN (profil incomplet) se rend tel quel, sans être masqué : la réconciliation ne se rejoue pas', () => {
    const c = combattantDeTest({ characteristics: { endurance: Number.NaN } });
    expect(c.wounds.max).toBeNaN();
    expect(blessuresReconciliees(c, cat)).toBe(c.wounds);
  });
});

describe('le maximum ne s’écrit que par ses fabriques (#1463)', () => {
  it('un nombre posé à la main n’est pas un maximum : ni au littéral, ni à l’affectation', () => {
    const c = blesse();
    // @ts-expect-error — un maximum se forge par ses fabriques (`blessuresPosees`, `blessuresReconciliees`)
    const forge: Combatant['wounds'] = { ...c.wounds, max: 99 };
    // @ts-expect-error — `max` est en lecture seule
    c.wounds.max = 99;
    expect([forge.max, c.wounds.max]).toEqual([99, 99]);
  });

  it('`blessuresPosees` pose un B imprimé sur le profil : l’écart est figé, un porteur s’y ajoute à la couture', () => {
    const sansBlessures = combattantDeTest();
    const c = blessuresSurLeProfil({ ...sansBlessures, wounds: blessuresPosees(sansBlessures, 99, 90, cat) });
    expect(c.wounds).toEqual({ current: 90, max: 99, ecart: 87 });
    applyActiveEffect(c, effet({ attrMods: { wounds: 3 } }), [], cat);
    expect(c.wounds).toEqual({ current: 93, max: 102, ecart: 87 });
  });
});
