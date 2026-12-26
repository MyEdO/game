/**
 * LA MESURE DES EFFETS (#5042) : chaque effet qui agit dans une situation y vaut quelque chose, et rien là où il n'agit pas ;
 * une décision ne refait pas une mesure, et n'en change aucune.
 */
import { describe, expect, it } from 'vitest';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { blessuresDeBase, combattantDeTest, type SurchargeDeCombattant } from '../engine/combattantDeTest.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { itemFromTrappingById, recomputeLoadout } from '../engine/items';
import type { GameOp } from '../engine/ops';
import type { Combatant } from '../engine/types';
import type { SpellData } from '../data';
import { garanti } from '../lib/garanti';
import { catalogueDuBanc, catalogueDuJeu5e, ouvrirLeBanc } from './banc.testkit';
import { poser } from './combatDeTest.testkit';
import { faitsDuLieu } from './faitsDuLieu';
import { harmOfOps, spellActionValue, type SpellEvalCtx } from './monde/aiSpellValue';
import { emptyScene, type Scene } from './monde/scene';

const CATALOGUES = { '4e': catalogueDuBanc(), '5e': catalogueDuJeu5e() };
type Coeur = keyof typeof CATALOGUES;

const PROFIL = { 'capacite-de-combat': 40, 'capacite-de-tir': 40, force: 40, endurance: 40, initiative: 40, agilite: 40, dexterite: 40, intelligence: 60, 'force-mentale': 60, sociabilite: 60 } as const;

/** Un auteur et son adversaire, chacun vêtu et armé d'`armes`, sur une scène de jour ou de nuit. */
function face(coeur: Coeur, { over = {}, auteurEst = {}, armes = ['epee', 'veste-de-cuir'], nuit = false }: { over?: SurchargeDeCombattant; auteurEst?: SurchargeDeCombattant; armes?: string[]; nuit?: boolean } = {}) {
  const cat = CATALOGUES[coeur];
  const pion = (id: string, kind: 'heros' | 'ennemi', x: number, porte: string[], reste: SurchargeDeCombattant = {}): Combatant => {
    const c = combattantDeTest({ id, label: id, kind, characteristics: PROFIL, wounds: blessuresDeBase(14, 9), pos: { x, y: 5 }, ...reste });
    c.items = porte.map((a) => ({ ...garanti(itemFromTrappingById(a, idsDeTest, undefined, undefined, cat), a, 'objet'), uid: `${a}-${id}`, equipped: true }));
    if (porte.length) { c.loadouts = [{ id: 'set', main: c.items[0].uid }]; c.activeLoadoutId = 'set'; }
    recomputeLoadout(c, cat);
    return c;
  };
  const auteur = pion('auteur', 'ennemi', 5, ['epee', 'veste-de-cuir'], auteurEst);
  const adverse = pion('adverse', 'heros', 6, armes, over);
  const banc = ouvrirLeBanc({ catalogue: cat });
  const scene: Scene = { ...emptyScene('mesure', 12, 12), ...(nuit ? { ambientLight: 'tenebres' } : {}) } as Scene;
  poser(banc, [auteur, adverse], auteur.id);
  banc.setState({ scene });
  const lieu = () => faitsDuLieu(banc.getState);
  return { cat, auteur, adverse, lieu, ctx: (l = lieu()): SpellEvalCtx => ({ refEnemy: adverse, horizon: 3, catalogue: cat, lieu: l, landProb: 1, combatants: [auteur, adverse] }) };
}

/** Un Sort de fixture dont les effets sont les `ops` sur sa cible. */
const sortDe = (ops: GameOp[]): SpellData => ({ id: 'essai', type: 'spells', label: 'Essai', cn: 0, target: { kind: 'count', n: 1 }, effects: { kind: 'effet', effet: { type: 'ops', on: 'target', ops } } }) as unknown as SpellData;
/** Ce que valent les `ops` posées sur l'adversaire, pour qui les pose. */
const mal = (coeur: Coeur, ops: GameOp[], situation: Parameters<typeof face>[1] = {}): number => {
  const { auteur, adverse, ctx } = face(coeur, situation);
  return spellActionValue(auteur, sortDe(ops), { kind: 'unit', subject: adverse }, ctx());
};
const valeur = (coeur: Coeur, sort: string, situation: Parameters<typeof face>[1] = {}): number => {
  const { auteur, adverse, cat, ctx } = face(coeur, situation);
  return spellActionValue(auteur, garanti(entreeDe('spells', sort, cat), sort, 'sort'), { kind: 'unit', subject: adverse }, ctx());
};

const LANCEUR = { spells: ['mauvais-oeil'], skills: [{ id: 'langue', spec: 'magick', characteristic: 'intelligence' as const, advances: 20 }, { id: 'focalisation', characteristic: 'force-mentale' as const, advances: 20 }] };
const ARME = (...passive: Extract<GameOp, { op: 'augmentWeapon' }>['passive'] & object): GameOp => ({ op: 'augmentWeapon', passive });

/** Un effet, la situation où il agit et le signe de son mal, et celle où il n'agit pas. */
interface Cas { ops: GameOp[]; agit?: Parameters<typeof face>[1]; signe: 1 | -1; inerte: Parameters<typeof face>[1] | null }
const NU = { armes: [] };
const CAS: Record<string, Cas> = {
  weaponRollMod: { ops: [ARME({ op: 'weaponRollMod', phase: 'attaque', drMod: -1 })], signe: 1, inerte: NU },
  weaponDamageMod: { ops: [{ op: 'augmentWeapon', addQualities: ['rune-de-penetration'] }], signe: -1, inerte: NU },
  armourPierce: { ops: [ARME({ op: 'armourPierce', amount: 1 })], signe: -1, inerte: NU },
  multiplieLesBlessures: { ops: [ARME({ op: 'multiplieLesBlessures', facteur: 2 })], signe: -1, inerte: NU },
  attackKeyword: { ops: [{ op: 'grantTrait', trait: { id: 'magique' } }], agit: { auteurEst: { traits: [{ id: 'ethere' }] } }, signe: -1, inerte: {} },
  maxWeaponHands: { ops: [{ op: 'maxWeaponHands', hands: 1 }], agit: { armes: ['hallebarde'] }, signe: 1, inerte: {} },
  senseLoss: { ops: [{ op: 'senseLoss', sense: 'vue', entier: true }], agit: { over: { traumas: [{ id: 't', crb: true, kind: 'dechirure', location: 'jambeG', severity: 'mineur', label: 'Déchirure' }] as unknown as Combatant['traumas'] } }, signe: 1, inerte: null },
  sbBonus: { ops: [{ op: 'sbBonus', amount: 2 }], signe: -1, inerte: null },
  premierCoupAmorti: { ops: [{ op: 'premierCoupAmorti', durationHours: 1 }], signe: -1, inerte: null },
  blessuresContreDR: { ops: [{ op: 'blessuresContreDR', plafond: 3 }], agit: { over: LANCEUR }, signe: -1, inerte: {} },
  avantageCompte: { ops: [{ op: 'avantageCompte', amount: 2 }], signe: -1, inerte: null },
  jetDeTraitDivise: { ops: [{ op: 'jetDeTraitDivise', trait: { id: 'regeneration' }, parTranche: 2 }], agit: { over: { traits: [{ id: 'regeneration' }] } }, signe: -1, inerte: {} },
  tailleEnForceOpposee: { ops: [{ op: 'tailleEnForceOpposee', crans: 1 }], signe: -1, inerte: null },
  critOnRoll: { ops: [{ op: 'critOnRoll', mod: 10, equals: 0 }], signe: -1, inerte: null },
  light: { ops: [{ op: 'light', radiusM: 10 }], agit: { nuit: true }, signe: -1, inerte: {} },
  visionNocturne: { ops: [{ op: 'visionNocturne', facteur: 2 } as GameOp], agit: { nuit: true }, signe: -1, inerte: {} },
  altitude: { ops: [{ op: 'altitude', m: 20 }], agit: { armes: ['arc'] }, signe: -1, inerte: null },
  forbidFlee: { ops: [{ op: 'forbidFlee' }], signe: 1, inerte: null },
  ralentitLAssaut: { ops: [{ op: 'ralentitLAssaut', metres: 4 }], signe: 1, inerte: null },
  briseALaPlaceDeLArmure: { ops: [{ op: 'briseALaPlaceDeLArmure' }], signe: -1, inerte: null },
  assiseFerme: { ops: [{ op: 'assiseFerme' }], signe: -1, inerte: null },
  deitySkillMod: { ops: [{ op: 'deitySkillMod', pick: 'all', mod: -10, durationHours: 1 }], agit: { over: { ...LANCEUR, talents: [{ talentId: 'beni', spec: 'ulric', times: 1 }] } }, signe: 1, inerte: {} },
};

describe.each(['4e', '5e'] as const)('la mesure des effets, %s', (coeur) => {
  it.each(Object.entries(CAS))('%s vaut là où il agit, et là seulement', (_op, { ops, agit, signe, inerte }) => {
    expect(Math.sign(mal(coeur, ops, agit))).toBe(signe);
    if (inerte) expect(mal(coeur, ops, inerte)).toBeCloseTo(0);
  });

  it('gêner un lanceur vaut par les Sorts qu’il ne lance plus', () => {
    const sorts = { 'garde-du-wyrd': valeur(coeur, 'garde-du-wyrd', { over: LANCEUR }), 'refraction-prismatique-de-habermas': valeur(coeur, 'refraction-prismatique-de-habermas', { over: LANCEUR }) };
    for (const [id, v] of Object.entries(sorts)) expect(v, id).toBeGreaterThan(0);
    expect(valeur(coeur, 'refraction-prismatique-de-habermas')).toBe(0);
    expect(mal(coeur, [{ op: 'charMod', characteristic: 'intelligence', mod: -20 }], { over: LANCEUR })).toBeGreaterThan(0);
  });

  it('l’arme gâtée vaut par le coup qu’elle ne donne plus', () => {
    expect(valeur(coeur, 'defaut-metal')).toBeGreaterThan(0);
    expect(valeur(coeur, 'defaut-metal', NU)).toBe(0);
  });

  it('un effet que tire chaque Round, ou chaque coup reçu, vaut par qui se bat au contact', () => {
    const auContact = face(coeur);
    const sort = (id: string) => garanti(entreeDe('spells', id, auContact.cat), id, 'sort');
    const surSoi = (id: string) => spellActionValue(auContact.auteur, sort(id), { kind: 'self' }, auContact.ctx());
    expect(surSoi('lames-d-azur')).toBeGreaterThan(0);
    expect(surSoi('corps-de-feu')).toBeGreaterThan(0);
  });

  it('pourrir le cuir vaut contre qui en porte', () => {
    expect(valeur(coeur, 'putrefaction')).toBeGreaterThan(0);
    expect(valeur(coeur, 'putrefaction', { armes: ['epee'] })).toBe(0);
  });

  it('un effet sous Condition de lieu se mesure au lieu de la cible', () => {
    const ops: GameOp[] = [{ op: 'tantQue', si: { kind: 'eclairage', who: 'target', est: ['noir'] }, passive: [{ op: 'testMod', amount: -20 }] }] as GameOp[];
    const { auteur, adverse, cat, lieu } = face(coeur, { nuit: true });
    expect(harmOfOps(auteur, adverse, ops, cat, lieu())).toBeGreaterThan(0);
    const deJour = face(coeur);
    expect(harmOfOps(deJour.auteur, deJour.adverse, ops, cat, deJour.lieu())).toBe(0);
  });

  it('une décision ne refait pas une mesure, et n’en change aucune', () => {
    const { auteur, adverse, cat, ctx, lieu } = face(coeur, { over: LANCEUR });
    const partage = ctx(lieu());
    const gene = (mod: number) => sortDe([{ op: 'charMod', characteristic: 'capacite-de-combat', mod }]);
    const duCatalogue = (cat['spells.json'] ?? []).filter((s) => ['armure-aethyrique', 'mauvais-oeil', 'defaut-metal', 'garde-du-wyrd', 'refraction-prismatique-de-habermas', 'degradation', 'dard', 'goinfre-costaud'].includes(s.id));
    const sorts = [...duCatalogue, gene(-10), gene(-30)];
    const mesurer = (c: () => SpellEvalCtx) => sorts.flatMap((s) => [auteur, adverse].map((subject) => spellActionValue(auteur, s, { kind: 'unit', subject }, c())));
    const seules = mesurer(() => ctx(lieu()));
    expect(mesurer(() => partage)).toEqual(seules);
    expect(mesurer(() => partage)).toEqual(seules);
  });
});
