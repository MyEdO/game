/**
 * Le Combat monté aux deux cœurs, porteurs déclarés en fixture : les lignes d'attaque et d'Esquive du cavalier, la source
 * de la monture sans Dressé (Guerre) à la porte des jets, la Charge montée, l'ordre d'initiative de la monture Nerveuse,
 * et le Mouvement du cavalier. LDB 14 l.177-182 ; LDB 10 l.30 ; CRB 036 l.237-246 ; CRB 032 l.55 ; CRB 115 l.274, l.354 ;
 * CRB 021 l.698-700
 */
import { describe, it, expect } from 'vitest';
import { chargeDmgProxy, mountedAttackMods, mountedDodgeMods, mountMovement, mountUp, mouvementDeMarche, sourcesDeMonture } from './mount';
import { optionsDeLaFrappe } from './monde/ai/frappe';
import { expectedDamage } from './monde/aiSpellValue';
import { combatOrder } from './combatSetup';
import type { BattleState } from './etat';
import { ouvrirLeBanc, JEU_DE_TEST_5E } from './banc.testkit';
import type { Combatant, LigneDeModificateur, LigneDeSource, Weapon } from '../engine/types';
import type { SizeCategory } from '../engine/size';
import { ligneDeRegle } from '../engine/reglesChiffrees';
import { avecSource, cibleDuTest, jeterLeDe, jetPose, rejeuSansLaLigne } from '../engine/tests';
import { getTestPolicy } from '../engine/testPolicy';
import { bonusDeForce } from '../engine/characteristics';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { blessuresSurLeProfil, blessuresDeBase } from '../engine/combattantDeTest.testkit';

const source = { book: 'livre-de-base', page: 1 };
const TALENT_ACROBATE = 'acrobate-du-banc';
const TRAIT_DE_GUERRE = 'guerre-du-banc';
const TRAIT_OMBRAGEUX = 'ombrageux-du-banc';
/** Les porteurs de la suite : un Talent qui ignore `esquive-montee`, un Trait `montureDeGuerre`, un Trait `skittishMount`
 *  que sa variante 5e retire. */
const PORTEURS = {
  'talents.json': [{ id: TALENT_ACROBATE, type: 'talents', label: 'Acrobate du banc', source, max: 1, specs: [], combat: { reglesIgnorees: ['esquive-montee'] } }],
  'traits.json': [
    { id: TRAIT_DE_GUERRE, type: 'traits', label: 'Guerre du banc', source, capabilities: { montureDeGuerre: true } },
    { id: TRAIT_OMBRAGEUX, type: 'traits', label: 'Ombrageux du banc', source, capabilities: { skittishMount: true },
      variants: [{ when: { coeur: '5e' }, source: { book: 'core-rulebook-5e', page: 1 }, capabilities: {} }] },
  ],
} as never;
const CAT_4E: Catalogue = catalogueAvec(PORTEURS, { regles: {} });
const CAT_5E: Catalogue = catalogueAvec(PORTEURS, JEU_DE_TEST_5E.composition);

const mk = (id: string, size: SizeCategory, extra: Partial<Combatant> = {}): Combatant =>
  (blessuresSurLeProfil({ id, name: id, label: id, camp: 'groupe', size, movement: 4, characteristics: { force: 30, endurance: 30, agilite: 40 }, talents: [], traits: [], items: [], weapons: [], wounds: blessuresDeBase(10), conditions: [], ...extra })) as unknown as Combatant;
const battle = (cs: Combatant[]): BattleState => ({ combatants: cs }) as unknown as BattleState;
const arme = (label: string, over: Partial<Weapon>): Weapon => ({ label, type: 'melee', damage: { plusBF: true, flat: 4 }, qualities: [], hand: 'main', hands: 1, ...over }) as Weapon;
const LANCE_DE_CAVALERIE = arme('Lance du banc', { subType: 'cavalerie', reach: 'Longue' });
const EPEE = arme('Épée du banc', { subType: 'base', reach: 'Moyenne' });
const HALLEBARDE = arme('Hallebarde du banc', { subType: 'arme-d-hast', reach: 'Longue' });
const GOURDIN = arme('Gourdin du banc', { reach: 'Variable' });
const ARC = arme('Arc du banc', { type: 'distance', subType: 'arc', range: 60, reach: undefined });
const montants = (l: LigneDeModificateur[]) => l.map((x) => ('value' in x ? x.value : 'dr' in x ? `DR ${x.dr}` : x.sens));
/** Un cavalier Moyen sur un cheval Grand, et la bataille qui les porte avec `autres`. */
const couple = (autres: Combatant[] = [], cheval: Partial<Combatant> = {}) => {
  const monture = mk('cheval', 'grande', { movement: 8, ...cheval });
  const cavalier = mk('cavalier', 'moyenne');
  mountUp(cavalier, monture, []);
  return { monture, cavalier, b: battle([monture, cavalier, ...autres]) };
};

describe('cible plus petite que la monture (LDB 14 l.178 ; CRB 036 l.240)', () => {
  const lignes = (cat: Catalogue, w: Weapon, taille: SizeCategory = 'moyenne') => {
    const { cavalier, b } = couple();
    return montants(mountedAttackMods(b, cavalier, mk('cible', taille), w, cat).filter((l) => l.label === ligneDeRegle('combat-monte', 'cible-plus-petite', undefined, cat)?.label));
  };

  it('5e : Avantage en mêlée avec une arme de Cavalerie ; rien avec une autre arme, à distance, contre une cible aussi grande', () => {
    expect(lignes(CAT_5E, LANCE_DE_CAVALERIE)).toEqual(['avantage']);
    expect(lignes(CAT_5E, EPEE)).toEqual([]);
    expect(lignes(CAT_5E, ARC)).toEqual([]);
    expect(lignes(CAT_5E, LANCE_DE_CAVALERIE, 'grande')).toEqual([]);
  });

  it('4e : +20 de toute arme, à distance comprise ; rien contre une cible aussi grande', () => {
    expect([lignes(CAT_4E, EPEE), lignes(CAT_4E, ARC), lignes(CAT_4E, EPEE, 'grande')]).toEqual([[20], [20], []]);
  });
});

describe('cibler le cavalier quand on est plus petit que sa monture (LDB 14 l.179 ; CRB 036 l.241)', () => {
  const lignes = (cat: Catalogue, w: Weapon, taille: SizeCategory = 'petite') => {
    const assaillant = mk('assaillant', taille);
    const { cavalier, b } = couple([assaillant]);
    return montants(mountedAttackMods(b, assaillant, cavalier, w, cat));
  };

  it('5e : Désavantage d’Allonge Moyenne ; une Allonge Longue l’annule ; une Allonge sans rang le garde', () => {
    expect([lignes(CAT_5E, EPEE), lignes(CAT_5E, HALLEBARDE), lignes(CAT_5E, GOURDIN)]).toEqual([['desavantage'], [], ['desavantage']]);
  });

  it('4e : −10 en mêlée, Allonge Longue comprise ; rien au tir ni pour un assaillant aussi grand que la monture', () => {
    expect([lignes(CAT_4E, EPEE), lignes(CAT_4E, HALLEBARDE), lignes(CAT_4E, ARC), lignes(CAT_4E, EPEE, 'grande')]).toEqual([[-10], [-10], [], []]);
  });

  it('aucune ligne quand personne n’est monté', () => {
    const a = mk('a', 'moyenne');
    const t = mk('t', 'petite');
    expect(mountedAttackMods(battle([a, t]), a, t, EPEE, CAT_5E)).toEqual([]);
  });
});

describe('Esquive montée (LDB 14 l.182 ; LDB 10 l.30 ; CRB 036 l.244 ; CRB 021 l.698-700)', () => {
  const acrobate = [{ talentId: TALENT_ACROBATE, times: 1 }] as Combatant['talents'];
  const esquive = (cat: Catalogue, extra: Partial<Combatant>) => montants(mountedDodgeMods([], mk('x', 'moyenne', extra), cat));

  it('5e : Désavantage à cheval, levé par qui ignore la règle ; rien à pied', () => {
    expect([esquive(CAT_5E, { mountId: 'h' }), esquive(CAT_5E, { mountId: 'h', talents: acrobate }), esquive(CAT_5E, {})]).toEqual([['desavantage'], [], []]);
  });

  it('4e : palier Difficile à cheval, levé par qui ignore la règle ; rien à pied', () => {
    expect([esquive(CAT_4E, { mountId: 'h' }), esquive(CAT_4E, { mountId: 'h', talents: acrobate }), esquive(CAT_4E, {})]).toEqual([[-20], [], []]);
  });
});

describe('monture sans Dressé (Guerre) : Désavantage aux Tests du couple (CRB 032 l.55 ; CRB 115 l.354 ; CRB 036 l.242)', () => {
  const CAUSE = 'regles/combat-monte/monture-non-dressee';
  /** Le Test d'Agilité de `porteur`, dé 14 contre 40 qui porte `sources`, jeté par la porte des jets du banc sous `cat`. */
  const jet = (cat: Catalogue, porteur: string, cheval: Partial<Combatant> = {}, enBataille = true, sources: LigneDeSource[] = []) => {
    const banc = ouvrirLeBanc({ catalogue: cat });
    const { monture, cavalier } = couple([], cheval);
    banc.setState(enBataille ? { battle: { combatants: [monture, cavalier], order: [], turn: 0, round: 1, log: [] } as never, party: [] } : { battle: null, party: [cavalier, monture] });
    const policy = getTestPolicy(cat);
    return jeterLeDe({ porteur, teste: { characteristic: 'agilite' } }, 14, sources.reduce(avecSource, cibleDuTest(40, 'intermediaire', 0, policy)), undefined, policy, cat);
  };
  const causes = (t: ReturnType<typeof jet>) => (t.sources ?? []).map((s) => s.cause);

  it('5e : la source est sur le Test du cavalier et sur celui de la monture, en bataille', () => {
    expect([causes(jet(CAT_5E, 'cavalier')), causes(jet(CAT_5E, 'cheval'))]).toEqual([[CAUSE], [CAUSE]]);
  });

  it('5e : le Désavantage empire le dé, et le rejeu sans la ligne le rend', () => {
    const t = jet(CAT_5E, 'cavalier');
    expect({ roll: t.roll, deNaturel: t.deNaturel, solde: t.soldeDAvantage, success: t.success }).toEqual({ roll: 41, deNaturel: 14, solde: -1, success: false });
    const sans = rejeuSansLaLigne(jetPose(t), ligneDeRegle('combat-monte', 'monture-non-dressee', undefined, CAT_5E) as never, getTestPolicy(CAT_5E));
    expect({ roll: sans.roll, success: sans.success }).toEqual({ roll: 14, success: true });
  });

  it('5e : à solde nul contre une Aide, la source reste sur le Test avec celle de l’Aide', () => {
    const aide: LigneDeSource = { label: 'Aide du banc', famille: 'circonstance', sens: 'avantage', cause: 'banc/aide' };
    const t = jet(CAT_5E, 'cavalier', {}, true, [aide]);
    expect({ causes: causes(t), solde: t.soldeDAvantage ?? 0, roll: t.roll }).toEqual({ causes: ['banc/aide', CAUSE], solde: 0, roll: 14 });
  });

  it('5e : l’estimation de la frappe du cavalier compte la source', () => {
    const { monture, cavalier } = couple();
    cavalier.characteristics = { ...cavalier.characteristics, 'capacite-de-combat': 40 };
    cavalier.skills = [];
    const combattants = [monture, cavalier];
    const cible = mk('cible', 'moyenne', { armour: {} as never, skills: [] });
    const estime = (sources: LigneDeSource[]) => expectedDamage(cavalier, cible, EPEE, { kind: 'melee', monture: sources }, CAT_5E);
    expect(estime(sourcesDeMonture(combattants, cavalier, CAT_5E))).toBeLessThan(estime([]));
    expect(optionsDeLaFrappe({ combattants, scene: null, resolveTrapping: () => undefined }, cavalier, cible, EPEE).monture).toEqual(sourcesDeMonture(combattants, cavalier));
  });

  it('l’estimation compte aussi les lignes de l’attaque d’un cavalier et de qui le vise (LDB 14 l.178-179)', () => {
    const [cible, assaillant] = [mk('cible', 'moyenne'), mk('assaillant', 'petite')];
    const { cavalier, b } = couple([cible, assaillant]);
    const env = (attaquant: Combatant, vise: Combatant) => optionsDeLaFrappe({ combattants: b.combatants, scene: null, resolveTrapping: () => undefined }, attaquant, vise, EPEE, undefined, CAT_4E).env;
    for (const [a, v] of [[cavalier, cible], [assaillant, cavalier]] as const) {
      const lignes = mountedAttackMods(b, a, v, EPEE, CAT_4E);
      expect(lignes).toHaveLength(1);
      expect(env(a, v)).toEqual(expect.arrayContaining(lignes));
    }
  });

  it('rien sous une monture de guerre, hors bataille, ni au 4e', () => {
    expect([
      causes(jet(CAT_5E, 'cavalier', { traits: [{ id: TRAIT_DE_GUERRE }] as Combatant['traits'] })),
      causes(jet(CAT_5E, 'cavalier', {}, false)),
      causes(jet(CAT_4E, 'cavalier')),
    ]).toEqual([[], [], []]);
  });
});

describe('Charge montée (LDB 14 l.181 ; CRB 036 l.243)', () => {
  const charge = (cat: Catalogue, forceCavalier: number, forceMonture: number) => {
    const { monture, cavalier, b } = couple([], { characteristics: { force: forceMonture, endurance: 30 } as Combatant['characteristics'] });
    cavalier.characteristics = { ...cavalier.characteristics, force: forceCavalier };
    return { proxy: chargeDmgProxy(b.combatants, cavalier, true, cat), monture, cavalier };
  };

  it('5e : le meilleur Bonus de Force du couple, la Taille du cavalier', () => {
    const forte = charge(CAT_5E, 30, 45);
    const fort = charge(CAT_5E, 52, 45);
    expect([forte.proxy, fort.proxy]).toEqual([{ sb: bonusDeForce(forte.monture, CAT_5E), size: 'moyenne' }, { sb: bonusDeForce(fort.cavalier, CAT_5E), size: 'moyenne' }]);
    expect([bonusDeForce(forte.monture, CAT_5E), bonusDeForce(fort.cavalier, CAT_5E)]).toEqual([4, 5]);
  });

  it('4e : le Bonus de Force et la Taille de la monture ; rien hors Charge', () => {
    const { proxy, monture, cavalier } = charge(CAT_4E, 52, 45);
    expect(proxy).toEqual({ sb: bonusDeForce(monture, CAT_4E), size: 'grande' });
    expect(chargeDmgProxy([monture, cavalier], cavalier, false, CAT_4E)).toBeUndefined();
  });
});

describe('ordre d’initiative de la monture Nerveuse chevauchée (LDB 14 l.180 ; CRB 115 l.274)', () => {
  const ordre = (cat: Catalogue) => {
    const { monture, cavalier } = couple([], { traits: [{ id: TRAIT_OMBRAGEUX }] as Combatant['traits'], initiative: 30 });
    cavalier.initiative = 50;
    return combatOrder([monture, cavalier], false, cat);
  };

  it('5e : elle garde son tour ; 4e : elle sort de l’ordre', () => {
    expect([ordre(CAT_5E), ordre(CAT_4E)]).toEqual([['cavalier', 'cheval'], ['cavalier']]);
  });
});

describe('Mouvement du cavalier (LDB 14 l.177)', () => {
  it('le cavalier se déplace avec le Mouvement de sa monture', () => {
    const { monture, cavalier, b } = couple();
    expect(mountMovement(b, cavalier, 2)).toBe(8);
    expect(mountMovement(b, monture, 2)).toBe(8);
    expect(mountMovement(battle([cavalier]), mk('pied', 'moyenne', { movement: 4 }), 2)).toBe(4);
  });
});

describe('la charge de la monture (LDB 61 l.17, l.35-40)', () => {
  const mouvement = (enc: number, monture: Partial<Combatant> = { creatureId: 'cheval-de-monte' }): number => {
    const { b, cavalier } = couple([], { ...monture, items: [{ uid: 'sac', label: 'Sac', kind: 'misc', qualities: [], enc, equipped: false }] });
    return mouvementDeMarche(b, cavalier, CAT_4E);
  };

  it('le cavalier (10) et les fontes pèsent sur son port (16) : au-delà, le Mouvement baisse', () => {
    expect([6, 7, 23].map((enc) => mouvement(enc))).toEqual([8, 7, 6]);
  });

  it('le cavalier ne pèse pas sur une bête dont le livre ne dit pas le port', () => {
    expect(mouvement(0, {})).toBe(8);
  });
});
