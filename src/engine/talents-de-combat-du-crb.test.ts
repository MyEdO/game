/**
 * Les capacités de combat des Talents du CRB, un cas positif et un cas négatif par champ, sur des Talents de fixture :
 * `degatsEnPlus`, `localisationVisee`, `gainReduit`, `defautsIgnores`, `qualitesDesImprovisees`, `reglesIgnorees`, la
 * rangée qu'un mode de touche désigne, et le candidat d'un Test de groupe. Un champ qui sert les deux cœurs se joue aux
 * deux. CRB 021 ; LDB 10 ; #7376
 */
import { describe, expect, it } from 'vitest';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import type { LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { attackModifiers, defenseTargetMods, type AttackModOpts } from './combat';
import { defautsIgnoresDe, reglesIgnorees, talentDamageBonus, type CirconstancesDuCoup } from './combatFeatures/dispatch';
import { combattantDeTest } from './combattantDeTest.testkit';
import { poserLEtat, stacks, sourcesDAvantage } from './conditions';
import { jeuDeCritique, resolveCritique } from './critical';
import { makeRNG } from './dice';
import { ignoredArmourAP } from './items';
import type { Coeur } from './modeleDeProgression';
import { incomingAttackLines } from './ops';
import { dangerousNine, hasQuality } from './qualities/dispatch';
import { candidatsDuGroupe } from './testDeGroupe';
import type { Combatant, ItemInstance, Weapon } from './types';
import { effectiveWeapon } from './weaponDamage';

type Talent = NonNullable<LivreDeTest['talents.json']>[number];
type Combat = NonNullable<Talent['combat']>;

const TALENT = 'talent-de-fixture';
const COEURS = ['4e', '5e'] as const;
/** Le catalogue au cœur `coeur` où le Talent de fixture porte `combat`. */
const livre = (combat: Combat, coeur: Coeur = '5e', reste: Partial<Talent> = {}): Catalogue => catalogueAvec({
  'talents.json': [{ id: TALENT, type: 'talents', label: TALENT, source: { book: coeur === '5e' ? 'core-rulebook-5e' : 'livre-de-base', page: 1 }, max: 3, test: null, combat, ...reste }],
}, { regles: {}, coeur });
const porteur = (over: Parameters<typeof combattantDeTest>[0] = {}, times = 1): Combatant =>
  combattantDeTest({ id: 'porteur', kind: 'heros', size: 'moyenne', talents: [{ talentId: TALENT, times }], ...over });
const temoin = (over: Parameters<typeof combattantDeTest>[0] = {}): Combatant => porteur({ id: 'temoin', talents: [], ...over });

const EPEE: Weapon = { label: 'Épée', type: 'melee', damage: { plusBF: true, flat: 4 }, qualities: [], reach: 'Moyenne' };
const ARC: Weapon = { label: 'Arc', type: 'distance', damage: { plusBF: true, flat: 3 }, qualities: [], range: 50 };
const POINGS: Weapon = { label: 'Poings', type: 'melee', damage: { plusBF: true, flat: 0 }, qualities: [], weaponGroup: 'bagarre' };

describe('degatsEnPlus : au canal, au Groupe et dans la circonstance du coup', () => {
  type Cas = [string, NonNullable<Combat['degatsEnPlus']>, Weapon, CirconstancesDuCoup, number];
  it.each<Cas>([
    ['sans condition, à son canal', [{ canal: 'melee', degats: 1 }], EPEE, {}, 1],
    ['l’autre canal ne reçoit rien', [{ canal: 'melee', degats: 1 }], ARC, {}, 0],
    ['au Groupe nommé', [{ canal: 'melee', groupe: { id: 'bagarre' }, degats: 1 }], POINGS, {}, 1],
    ['hors du Groupe nommé, rien', [{ canal: 'melee', groupe: { id: 'bagarre' }, degats: 1 }], EPEE, {}, 0],
    ['en Charge', [{ canal: 'melee', quand: 'charge', degats: 2 }], EPEE, { charge: true }, 2],
    ['hors Charge, rien', [{ canal: 'melee', quand: 'charge', degats: 2 }], EPEE, { avantage: true, visee: true }, 0],
    ['en visant', [{ canal: 'distance', degats: 1 }, { canal: 'distance', quand: 'visee', degats: 1 }], ARC, { visee: true }, 2],
    ['sans viser, le seul bonus sans condition', [{ canal: 'distance', degats: 1 }, { canal: 'distance', quand: 'visee', degats: 1 }], ARC, {}, 1],
    ['avec l’Avantage', [{ canal: 'melee', degats: 1 }, { canal: 'melee', quand: 'avantage', degats: 1 }], EPEE, { avantage: true }, 2],
    ['sans l’Avantage', [{ canal: 'melee', degats: 1 }, { canal: 'melee', quand: 'avantage', degats: 1 }], EPEE, {}, 1],
  ])('%s (CRB 021 l.9, l.71, l.632 ; LDB 10 l.208)', (_cas, degatsEnPlus, arme, du, attendu) => {
    for (const coeur of COEURS) expect(talentDamageBonus(porteur(), arme, du, livre({ degatsEnPlus }, coeur)), coeur).toBe(attendu);
  });

  it('chaque Niveau en rajoute (LDB 10 l.285)', () => {
    expect(talentDamageBonus(porteur({}, 3), EPEE, {}, livre({ degatsEnPlus: [{ canal: 'melee', degats: 1 }] }, '4e'))).toBe(3);
  });
});

describe('localisationVisee : ce que le Talent laisse de la pénalité', () => {
  /** La pénalité de Localisation visée à la Tête, à sa colonne (`mods` au 4e, `modsDR` au 5e), 0 sans ligne. */
  const penalite = (c: Combatant, arme: Weapon, cat: Catalogue, solde?: number): number => {
    const opts: AttackModOpts = { kind: arme.type, location: 'tete', solde };
    const m = attackModifiers(c, temoin(), arme, opts, cat);
    const ref = (l: { ref?: { id: string } }) => l.ref?.id === 'viser-une-localisation';
    return m.mods.find(ref)?.value ?? m.modsDR.find(ref)?.dr ?? 0;
  };
  const FRAPPE: Combat = { localisationVisee: { canal: 'melee', dr: -1, sansPenaliteSi: 'avantage' } };
  const TIR: Combat = { localisationVisee: { canal: 'distance', dr: -1, sansPenaliteSi: 'visee' } };

  it('au Test de Mêlée : −1 DR, rien avec l’Avantage, la pénalité entière au Tir et sans le Talent (CRB 021 l.101)', () => {
    const cat = livre(FRAPPE);
    const entiere = penalite(temoin(), EPEE, cat);
    expect(entiere, 'prémisse : la règle coûte plus que le Talent').toBeLessThan(-1);
    expect([penalite(porteur(), EPEE, cat), penalite(porteur(), EPEE, cat, 1), penalite(porteur(), EPEE, cat, -1)]).toEqual([-1, 0, -1]);
    expect([penalite(porteur(), ARC, cat, 1), penalite(temoin(), EPEE, cat, 1)]).toEqual([penalite(temoin(), ARC, cat), entiere]);
  });

  it('au Tir : −1 DR, rien en visant ; l’Avantage seul n’y change rien (CRB 021 l.175)', () => {
    const cat = livre(TIR);
    expect([penalite(porteur(), ARC, cat), penalite(porteur({ aiming: true }), ARC, cat), penalite(porteur(), ARC, cat, 1)]).toEqual([-1, 0, -1]);
  });

  it('sans `dr`, la pénalité s’efface à son canal seul (LDB 10 « Tir mortel »)', () => {
    const cat = livre({ localisationVisee: { canal: 'distance' } }, '4e');
    expect([penalite(temoin(), ARC, cat), penalite(porteur(), ARC, cat), penalite(porteur(), EPEE, cat)]).toEqual([-20, 0, -20]);
  });
});

describe('gainReduit : un pion de moins', () => {
  const gagner = (c: Combatant, etat: string, n: number, cat: Catalogue): number => { poserLEtat(c, etat, n, cat, { auteur: null }); return stacks(c, etat, cat); };

  it.each(COEURS)('à chaque gain de l’État nommé, jamais d’un autre, au cœur %s (CRB 021 l.332)', (coeur) => {
    const cat = livre({ gainReduit: { etats: ['hemorragique'] } }, coeur);
    const c = porteur();
    expect([gagner(c, 'hemorragique', 1, cat), gagner(c, 'hemorragique', 3, cat)], 'un seul pion : rien ; trois : deux').toEqual([0, 2]);
    expect(gagner(c, 'hemorragique', 2, cat), 'le gain suivant est réduit aussi').toBe(3);
    expect(gagner(porteur(), 'extenue', 2, cat), 'un autre État').toBe(2);
    expect(gagner(temoin(), 'hemorragique', 2, cat), 'sans le Talent').toBe(2);
  });

  it('au premier gain de la rencontre seulement (CRB 021 l.624)', () => {
    const cat = livre({ gainReduit: { etats: ['hemorragique'], premier: true } });
    const c = porteur();
    expect([gagner(c, 'hemorragique', 2, cat), gagner(c, 'hemorragique', 2, cat)]).toEqual([1, 3]);
  });
});

describe('defautsIgnores : le Défaut de l’arme et celui de l’armure', () => {
  const DANGEREUSE = [{ id: 'dangereuse' }];
  const PISTOLET: Weapon = { ...ARC, label: 'Pistolet', weaponGroup: 'poudre-noire', qualities: DANGEREUSE };
  const ARTILLEUR: Combat = { defautsIgnores: [{ defaut: { id: 'dangereuse' }, groupes: ['poudre-noire'] }] };
  /** Le 9 d'un raté fait-il une Maladresse de `arme` aux mains de `c`. */
  const maladresse = (c: Combatant, arme: Weapon, cat: Catalogue): boolean =>
    dangerousNine(effectiveWeapon(arme, { defautsIgnores: defautsIgnoresDe(c, arme, cat) }, cat), 89, false, cat);

  it('l’arme Dangereuse du Groupe nommé ne l’est plus ; hors du Groupe ou sans le Talent, elle le reste (CRB 021 l.302)', () => {
    const cat = livre(ARTILLEUR);
    expect(maladresse(porteur(), PISTOLET, cat)).toBe(false);
    expect([maladresse(porteur(), { ...EPEE, qualities: DANGEREUSE, weaponGroup: 'base' }, cat), maladresse(temoin(), PISTOLET, cat)]).toEqual([true, true]);
  });

  it('au canal nommé et avec l’Atout exigé (CRB 021 l.676)', () => {
    const cat = livre({ defautsIgnores: [{ defaut: { id: 'partielle' }, canal: 'distance' }, { defaut: { id: 'points-faibles' }, canal: 'distance', avecAtout: { id: 'empaleuse' } }] });
    const empaleuse = { ...ARC, qualities: [{ id: 'empaleuse' }] };
    expect([ARC, empaleuse, EPEE].map((w) => defautsIgnoresDe(porteur(), w, cat))).toEqual([['partielle'], ['partielle', 'points-faibles'], []]);
    expect(defautsIgnoresDe(temoin(), empaleuse, cat)).toEqual([]);
  });

  it('les PA de la pièce au Défaut ignoré tombent à tout jet, les autres restent (CRB 021 l.676)', () => {
    const cat = livre({});
    const piece = (qualite: string): ItemInstance => ({ uid: 'p', label: 'Plastron', kind: 'armor', equipped: true, locs: ['corps'], pa: 2, enc: 1, qualities: [{ id: qualite }] }) as unknown as ItemInstance;
    const pa = (qualite: string, defautsIgnores?: string[]) => ignoredArmourAP(temoin({ items: [piece(qualite)] }), 'corps', { roll: 31, critical: false, empaleuse: false, defautsIgnores }, cat);
    expect([pa('points-faibles'), pa('points-faibles', ['points-faibles']), pa('points-faibles', ['partielle'])]).toEqual([0, 2, 0]);
  });
});

describe('qualitesDesImprovisees : l’arme employée improvisée', () => {
  const atouts = { atoutsDesImprovisees: ['assommante'] } as const;
  it('gagne l’Atout ; l’arme employée comme telle, non (CRB 021 l.640)', () => {
    const cat = livre({});
    const assomme = (ctx: Parameters<typeof effectiveWeapon>[1]) => hasQuality(effectiveWeapon(EPEE, ctx, cat), 'assommante', cat);
    expect([assomme({ ...atouts, improvised: true }), assomme(atouts), assomme({ improvised: true })]).toEqual([true, false, false]);
  });
});

describe('reglesIgnorees : la couverture et l’arme plus longue', () => {
  it('le tireur ignore la couverture que l’État de la cible lui donne (CRB 021 l.588)', () => {
    const cat = livre({ reglesIgnorees: ['cible-sous-couverture'] });
    const cible = temoin({ id: 'cible' });
    poserLEtat(cible, 'a-terre', 1, cat);
    const lignes = (sansCouvert?: boolean) => incomingAttackLines(cible, 'distance', { attaquant: porteur(), sansCouvert }, cat).length;
    expect(lignes(), 'prémisse : À Terre couvre du tir').toBe(1);
    expect(lignes(true)).toBe(0);
    const tir = (c: Combatant) => attackModifiers(c, cible, ARC, { kind: 'distance' }, cat).modsDR.reduce((n, l) => n + (l.dr ?? 0), 0);
    expect([tir(porteur()), tir(temoin())]).toEqual([0, -1]);
    expect(reglesIgnorees(temoin(), ARC, cat).has('cible-sous-couverture')).toBe(false);
  });

  it('le défenseur à l’arme plus longue perd son bonus contre qui ignore la règle (CRB 021 l.336 ; CRB 036 l.144)', () => {
    const cat = livre({});
    const LANCE: Weapon = { ...EPEE, label: 'Lance', reach: 'Très longue' };
    const bonus = (sansAllonge?: true, parade = LANCE) =>
      defenseTargetMods(temoin(), 'parade', { parade: [], esquive: [], ...(sansAllonge ? { sansAllonge } : {}) }, parade, EPEE, cat);
    const vide = bonus(undefined, EPEE);
    expect(bonus(), 'prémisse : l’arme plus longue aide la parade').not.toEqual(vide);
    expect(bonus(true)).toEqual(vide);
  });
});

describe('la rangée que le mode de touche désigne (CRB 021 l.191)', () => {
  it.each(COEURS)('au corps, sans dé ; sans mode, le tableau se lance, au cœur %s', (coeur) => {
    const cat = livre({}, coeur);
    const rng = makeRNG(3);
    const jeu = jeuDeCritique(false, cat);
    const crit = resolveCritique(jeu, temoin(), 'corps', rng, { modeDeTouche: 'coupBas' }, cat);
    expect(crit.naturel).toBeUndefined();
    const lance = resolveCritique(jeu, temoin(), 'corps', rng, { forcedRoll: 1 }, cat);
    expect(lance.naturel).toBe(1);
    expect(crit.critique).not.toEqual(lance.critique);
  });
});

describe('le candidat au plus de chances, Avantage compris (CRB 024 l.50-54 ; CRB 021 l.5)', () => {
  const PISTAGE = { skill: { id: 'pistage' } } as const;
  const cat = livre({}, '5e', { test: { matches: [{ ...PISTAGE, donne: 'avantage' }] } });
  const doue = (initiative: number) => porteur({ characteristics: { initiative }, skills: [{ id: 'pistage', characteristic: 'initiative', advances: 1 }] });
  const autre = (initiative: number) => temoin({ characteristics: { initiative }, skills: [{ id: 'pistage', characteristic: 'initiative', advances: 1 }] });
  const propose = (a: Combatant, b: Combatant, opts = {}) => candidatsDuGroupe([a, b], PISTAGE, { sansSoutien: true, ...opts }, cat)?.propose.actor.id;

  it('à valeur un peu moindre, l’Avantage l’emporte ; à valeur bien moindre, non', () => {
    expect(sourcesDAvantage(doue(40), PISTAGE, () => false, cat), 'prémisse').toHaveLength(1);
    expect([propose(autre(45), doue(40)), propose(autre(80), doue(20))]).toEqual(['porteur', 'temoin']);
  });

  it('la source que la ligne déclare compte aussi', () => {
    const [a, b] = [autre(45), { ...autre(40), id: 'aide' }];
    expect(propose(a, b)).toBe('temoin');
    expect(propose(a, b, { sources: (c: Combatant) => (c.id === 'aide' ? [{ label: 'Outil', famille: 'circonstance', sens: 'avantage', cause: 'outil' }] : []) })).toBe('aide');
  });
});
