/**
 * LA MESURE DES EFFETS (#5042) : chaque effet qui agit dans une situation y vaut quelque chose, et rien là où il n'agit pas ;
 * une décision ne refait pas une mesure, et n'en change aucune.
 */
import { PASSE } from './laissezPasser.testkit';
import { describe, expect, it } from 'vitest';
import { collectionDuCatalogue, entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { blessuresDeBase, combattantDeTest, type SurchargeDeCombattant } from '../engine/combattantDeTest.testkit';
import { syncDerivedConditions } from '../engine/conditions';
import { contractDisease } from '../engine/disease';
import { regleDElanJoue } from '../engine/elan';
import { sensibleAuCharme } from '../engine/influence';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { recomputeLoadout } from '../engine/items/armesDuPorteur';
import { hydratePoste } from '../engine/items/postes';
import { applyOps } from '../engine/ops';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { ciblePsy, refDeCible } from '../engine/psych/ciblage';
import { opIsDamage, sortDansSaZone, spellAffinity } from '../engine/polariteDesOps';
import type { Flow } from '../engine/flowCore';
import type { Combatant } from '../engine/types';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { vehicleCombatant } from '../engine/vehicle';
import type { SpellData } from '../data';
import { garanti } from '../lib/garanti';
import { catalogueDuBanc, catalogueDuJeu5e, ouvrirLeBanc } from './banc.testkit';
import { poser } from './combatDeTest.testkit';
import { faitsDuLieu } from './faitsDuLieu';
import { applyCast } from './combat/resolutionDuSort';
import { buildAiInput } from './combat/vueIA';
import { drFixe } from '../engine/tests.testkit';
import { consumeAiRanking, setAiTrace } from './monde/ai/candidats';
import { decisionNotee } from './monde/ai';
import { expectedDamage, harmOfOps } from './monde/aiSpellValue';
import { spellActionValue, spellTargetHarm, valeurDeLaManoeuvre, valeurNetteDeZone } from './monde/valeurDUneManoeuvre';
import { type SpellEvalCtx } from './monde/pesees';
import { type Scene } from './monde/scene';
import { poserLInventaire } from '../engine/items/pose';
import { emptyScene } from './monde/sceneNeuve';

const CATALOGUES = { '4e': catalogueDuBanc(), '5e': catalogueDuJeu5e() };
type Coeur = keyof typeof CATALOGUES;

const PROFIL = { 'capacite-de-combat': 40, 'capacite-de-tir': 40, force: 40, endurance: 40, initiative: 40, agilite: 40, dexterite: 40, intelligence: 60, 'force-mentale': 60, sociabilite: 60 } as const;

/** Un auteur et son adversaire, armés d'`auteurArme` et d'`armes`, sur une scène de jour ou de nuit ; `sorts` : ceux que le
 *  catalogue compte en plus. */
function face(coeur: Coeur, { over = {}, auteurEst = {}, armes = ['epee', 'veste-de-cuir'], auteurArme = ['epee', 'veste-de-cuir'], nuit = false, sorts = [] }: { sorts?: readonly SpellData[]; over?: SurchargeDeCombattant; auteurEst?: SurchargeDeCombattant; armes?: string[]; auteurArme?: string[]; nuit?: boolean } = {}) {
  const cat = sorts.length ? catalogueAvec({ 'spells.json': [...sorts] }, CATALOGUES[coeur].composition) : CATALOGUES[coeur];
  const pion = (id: string, camp: 'groupe' | 'ennemis', x: number, porte: string[], reste: SurchargeDeCombattant = {}): Combatant => {
    const c = combattantDeTest({ id, label: id, camp, characteristics: PROFIL, wounds: blessuresDeBase(14, 9), pos: { x, y: 5 }, ...reste });
    poserLInventaire(c, porte.map((a) => ({ ...garanti(itemFromTrappingById(a, idsDeTest, undefined, undefined, cat), a, 'objet'), uid: `${a}-${id}`, equipped: true })));
    if (porte.length) { c.loadouts = [{ id: 'set', main: c.items![0].uid }]; c.activeLoadoutId = 'set'; }
    recomputeLoadout(c, cat);
    return c;
  };
  const auteur = pion('auteur', 'ennemis', 5, auteurArme, auteurEst);
  const adverse = pion('adverse', 'groupe', 6, armes, over);
  const banc = ouvrirLeBanc({ catalogue: cat });
  const scene: Scene = { ...emptyScene('mesure', 12, 12), ...(nuit ? { ambientLight: 'tenebres' } : {}) } as Scene;
  poser(banc, [auteur, adverse], auteur.id);
  banc.setState({ scene });
  const lieu = () => faitsDuLieu(banc.getState);
  return { banc, cat, auteur, adverse, lieu, ctx: (l = lieu()): SpellEvalCtx => ({ refEnemy: adverse, horizon: 3, catalogue: cat, lieu: l, landProb: 1, combatants: [auteur, adverse] }) };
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
  senseLoss: { ops: [{ op: 'senseLoss', sense: 'vue', entier: true }], agit: { over: { traumas: [{ id: 't', crb: true, kind: 'dechirure', localisation: 'jambeG', gravite: 'mineur', label: 'Déchirure' }] as unknown as Combatant['traumas'] } }, signe: 1, inerte: null },
  bonusMod: { ops: [{ op: 'bonusMod', characteristic: 'force', amount: 2 }], signe: -1, inerte: null },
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
    const ops: GameOp[] = [{ op: 'tantQue', when: { kind: 'eclairage', who: 'target', est: ['noir'] }, passive: [{ op: 'testMod', amount: -20 }] }] as GameOp[];
    const { auteur, adverse, cat, lieu } = face(coeur, { nuit: true });
    expect(harmOfOps(auteur, adverse, ops, cat, lieu())).toBeGreaterThan(0);
    const deJour = face(coeur);
    expect(harmOfOps(deJour.auteur, deJour.adverse, ops, cat, deJour.lieu())).toBe(0);
  });

  const pose = (id: string, value = 1): GameOp[] => [{ op: 'condition', id: { id }, value }] as GameOp[];
  /** Ce que valent les `ops` que l'auteur pose sur lui-même. */
  const surSoi = (ops: GameOp[], situation: Parameters<typeof face>[1] = {}): number => {
    const { auteur, ctx } = face(coeur, situation);
    return spellActionValue(auteur, sortDe(ops), { kind: 'self' }, ctx());
  };
  const trait = (id: string, value?: number): GameOp[] => [{ op: 'grantTrait', trait: { id, ...(value ? { value } : {}) } }] as GameOp[];

  it('un Trait octroyé vaut ce que valent ses effets, ses auras, son vol et la Peur qu’il inspire', () => {
    const blesse = { auteurEst: { wounds: blessuresDeBase(14, 9) } };
    const regeneration = garanti(entreeDe('traits', 'regeneration', CATALOGUES[coeur])?.effects, 'regeneration', 'effets') as Extract<GameOp, { op: 'effetsDeclenches' }>['effects'];
    expect(surSoi(trait('regeneration'), blesse)).toBeGreaterThan(0);
    expect(surSoi(trait('regeneration'), blesse)).toBeCloseTo(surSoi([{ op: 'effetsDeclenches', effects: regeneration }], blesse));
    for (const [id, indice] of [['vol', 40], ['perturbant'], ['sang-corrosif'], ['peur', 1], ['terreur', 1]] as const) expect(surSoi(trait(id, indice)), id).toBeGreaterThan(0);
  });

  it('un soin qui se répète ne rend pas plus que les Blessures qui manquent sur l’horizon', () => {
    const loin = { armes: [], auteurEst: { wounds: blessuresDeBase(14, 13) } };
    const parRound: GameOp[] = [{ op: 'perRound', ops: [{ op: 'heal', amount: 6 }] }];
    const recu = face(coeur, loin);
    const coups = 2 * Math.max(0, ...recu.adverse.weapons.map((w) => expectedDamage(recu.adverse, recu.auteur, w, { kind: 'melee' }, recu.cat)));
    expect(surSoi(parRound, loin)).toBeCloseTo(1 + coups);
  });

  it('un État vaut ce que sa donnée fait : ses malus, ses Tours perdus, ses Blessures, à la mesure de ses pions', () => {
    const malus = mal(coeur, [{ op: 'testMod', amount: -10 }]);
    expect(malus).toBeGreaterThan(0);
    if (coeur === '4e') expect(mal(coeur, pose('extenue'))).toBeCloseTo(malus);
    expect(mal(coeur, pose('brise'))).toBeGreaterThan(malus);
    expect(mal(coeur, pose('hemorragique', 3))).toBeCloseTo(3 * mal(coeur, pose('hemorragique')));
    for (const id of ['extenue', 'brise', 'sonne', 'surpris', 'empoisonne', 'en-flammes']) expect(mal(coeur, pose(id, 3)), id).toBeGreaterThan(mal(coeur, pose(id)));
  });

  it('les pions que pose chaque DR d’échec comptent', () => {
    const { auteur, ctx } = face(coeur);
    const flow: Flow = { kind: 'test', test: { skill: { id: 'resistance' }, difficulty: 'intermediaire' }, reussite: { kind: 'sequence', etapes: [] },
      echec: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'condition', id: { id: 'hemorragique' }, value: 0, valueParDR: { every: 1, amount: 1, enCasDEchec: true } }] } } };
    expect(valeurDeLaManoeuvre({ coutEnAvantage: 0, effects: [{ on: 'soi', flow }] }, auteur, [auteur], { ...ctx(), elan: 0 })).toBeLessThan(0);
  });

  it('retirer un État vaut ce que le poser coûte', () => {
    const { auteur, adverse, ctx } = face(coeur);
    const deJa = face(coeur, { over: { conditions: [{ id: 'en-flammes', value: 2 }] } });
    const soin = spellActionValue(deJa.auteur, sortDe([{ op: 'removeCondition', id: { id: 'en-flammes' }, all: true }] as GameOp[]), { kind: 'unit', subject: deJa.adverse }, deJa.ctx());
    expect(-soin).toBeCloseTo(spellActionValue(auteur, sortDe(pose('en-flammes', 2)), { kind: 'unit', subject: adverse }, ctx()));
  });

  it('écarter la Peur vaut ce que l’infliger vaut, à la chance qu’un adversaire l’inspire', () => {
    const effroi = { over: { traits: [{ id: 'peur', value: 1 }], causesPeur: 1 } };
    const immunite: GameOp[] = [{ op: 'immunitePsy', psychTypes: ['peur'] }];
    expect(surSoi([{ op: 'peurInspiree', indice: 1 }])).toBeGreaterThan(0);
    expect(surSoi(immunite)).toBeGreaterThan(0);
    expect(surSoi(immunite, effroi)).toBeCloseTo(-surSoi([{ op: 'beginPsych', psychType: { id: 'peur' }, indice: 1, sourceId: 'adverse' }], effroi));
    expect(surSoi(immunite, effroi)).toBeGreaterThan(surSoi(immunite));
  });

  it('ce qui tombe à une échéance d’horloge ne compte pas dans le combat', () => {
    const { auteur, ctx, cat } = face(coeur);
    const flow = garanti(entreeDe('trappings', 'elixir-de-bravoure', cat)?.consumable, 'elixir-de-bravoure', 'effets') as Flow;
    expect(valeurDeLaManoeuvre({ coutEnAvantage: 0, effects: [{ on: 'soi', flow }] }, auteur, [auteur], { ...ctx(), elan: 0 })).toBeGreaterThan(0);
    const terme: GameOp[] = [{ op: 'atExpiry', flow: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'kill' }] } } }];
    const quiDure = (duration: unknown) => { const f = face(coeur); const sort = { ...sortDe(terme), id: f.cat['spells.json']!.find((s) => JSON.stringify(s.duration) === JSON.stringify(duration))!.id }; return spellActionValue(f.auteur, sort, { kind: 'unit', subject: f.adverse }, f.ctx()); };
    expect(quiDure({ kind: 'clock', value: { bonusOf: 'force-mentale' }, unite: 'hours' })).toBeCloseTo(0);
    expect(quiDure({ kind: 'rounds', value: { bonusOf: 'force-mentale' } })).toBeGreaterThan(0);
  });

  it('un drain rend les Blessures de sa touche, avec ou sans arme', () => {
    const drain = (armes: 'arme' | 'nu') => {
      const { auteur, adverse, cat, ctx } = face(coeur, { auteurEst: { wounds: blessuresDeBase(30, 5) }, over: { characteristics: { ...PROFIL, 'force-mentale': 30 } } });
      if (armes === 'nu') { poserLInventaire(auteur, []); auteur.loadouts = []; recomputeLoadout(auteur, cat); }
      const sort = (ops: GameOp[]): SpellData => ({ ...sortDe([]), missile: true, damage: 6, effects: { kind: 'effet', effet: { type: 'ops', on: 'caster', ops } } }) as SpellData;
      const [avec, sans] = [[{ op: 'lifeSteal', num: 1, den: 2 }] as GameOp[], []].map((ops) => spellActionValue(auteur, sort(ops), { kind: 'unit', subject: adverse }, ctx()));
      return avec! - sans!;
    };
    expect(drain('arme')).toBeGreaterThan(0);
    expect(drain('nu')).toBeCloseTo(drain('arme'));
  });

  it('un Point de Chance vaut par ce que le DR en donne', () => {
    expect(surSoi([{ op: 'gainResource', resource: 'fortune', amount: 0, parDR: { every: 1, amount: 1 } }])).toBeGreaterThan(0);
  });

  it('la mise à mort ne compte que les Blessures : un coup qui étourdit sans tuer n’en reçoit pas la prime', () => {
    const effets: GameOp[] = [{ op: 'effetsDeclenches', effects: [{ trigger: 'onHit', on: 'victime', flow: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: pose('sonne', 2) } } }] }];
    const contre = (blessures: number) => {
      const { banc, adverse, cat } = face(coeur, { over: { wounds: blessuresDeBase(14, blessures) } });
      const auteur = banc.getState().battle!.combatants.find((c) => c.id === 'auteur')!;
      applyOps(auteur, effets, { idNeuf: idsDeTest, catalogue: cat, caster: auteur, auteurId: auteur.id, onTempsDeMaladie: () => {}, onTestImpose: () => {} });
      const arme = garanti(auteur.weapons.find((w) => w.type === 'melee'), 'epee', 'arme');
      const coup = (nue?: true) => expectedDamage(auteur, adverse, arme, { kind: 'melee', nue }, cat);
      setAiTrace(true);
      decisionNotee(buildAiInput(auteur, banc.getState));
      const utilite = garanti(consumeAiRanking()?.find((c) => c.kind === 'melee'), 'melee', 'candidat').utility;
      setAiTrace(false);
      return { nue: coup(true), pleine: coup(), utilite };
    };
    const { nue, pleine } = contre(14);
    const seuil = Math.floor(pleine);
    expect(seuil).toBeGreaterThan(nue);
    expect(contre(seuil).utilite - contre(seuil + 1).utilite).toBeLessThan(6);
    expect(contre(1).utilite - contre(seuil).utilite).toBeGreaterThan(6);
  });

  it('un Sort qui affine l’incantation vaut par les autres Sorts de qui le reçoit', () => {
    const esprit: GameOp[] = [{ op: 'charMod', characteristic: 'intelligence', mod: 20 }];
    const silence: GameOp[] = [{ op: 'castPenalty', blocked: true }];
    const seul = (connus: string[], ops = esprit) => {
      const { auteur, cat, ctx } = face(coeur, { auteurEst: { ...LANCEUR, spells: connus } });
      poserLInventaire(auteur, []); auteur.loadouts = []; recomputeLoadout(auteur, cat);
      return spellActionValue(auteur, { ...sortDe(ops), id: 'mauvais-oeil' }, { kind: 'self' }, ctx());
    };
    expect(seul(['mauvais-oeil'])).toBeCloseTo(0);
    expect(seul(['mauvais-oeil', 'choc'])).toBeGreaterThan(0);
    expect(seul(['mauvais-oeil'], silence)).toBeCloseTo(0);
    expect(seul(['mauvais-oeil', 'choc'], silence)).toBeLessThan(0);
  });

  it('un bonus qu’un seul jet consomme vaut un Round', () => {
    const bonus = (usage?: 'prochain'): number => surSoi([{ op: 'testMod', amount: 20, ...(usage ? { usage } : {}) }] as GameOp[]);
    expect(bonus('prochain')).toBeGreaterThan(0);
    expect(bonus('prochain')).toBeLessThan(bonus());
  });

  it('désarmer sans nommer le bras vaut contre qui tient une arme', () => {
    expect(mal(coeur, [{ op: 'disarm' }] as GameOp[])).toBeGreaterThan(0);
    expect(mal(coeur, [{ op: 'disarm' }] as GameOp[], NU)).toBeCloseTo(0);
  });

  it('le DR qu’un tir reçoit entre dans ses Dégâts', () => {
    const { auteur, adverse, cat } = face(coeur);
    poserLInventaire(auteur, [{ ...garanti(itemFromTrappingById('arc', idsDeTest, undefined, undefined, cat), 'arc', 'arme'), equipped: true }]);
    auteur.loadouts = [{ id: 'set', main: auteur.items![0].uid }];
    recomputeLoadout(auteur, cat);
    const arc = garanti(auteur.weapons.find((w) => w.type === 'distance'), 'arc', 'arme');
    const tir = (c: Combatant) => expectedDamage(c, adverse, arc, { kind: 'distance' }, cat);
    const vise = combattantDeTest({ ...auteur, activeEffects: [{ label: 'visée', bonus: 0, duration: { scale: 'rounds', left: 3 }, passive: [{ op: 'testMod', amount: 2, unite: 'dr' }] }] });
    expect(tir(vise)).toBeGreaterThan(tir(auteur));
    // Qui ne manque jamais ne gagne à ce DR que des Dégâts.
    const infaillible = (c: Combatant): Combatant => ({ ...c, characteristics: { ...c.characteristics, 'capacite-de-tir': 400 } });
    expect(tir(infaillible(vise))).toBeGreaterThan(tir(infaillible(auteur)));
  });

  it('les pions que compte le DR d’un échec se mesurent à cet échec', () => {
    const { auteur, adverse, ctx, cat } = face(coeur, { over: { characteristics: { ...PROFIL, 'force-mentale': 20 } } });
    expect(spellActionValue(auteur, garanti(entreeDe('spells', 'mauvais-oeil', cat), 'mauvais-oeil', 'sort'), { kind: 'unit', subject: adverse }, ctx())).toBeGreaterThan(0);
  });

  it('une zone offensive compte ce qu’elle rend aux siens', () => {
    const { auteur, adverse, cat, ctx } = face(coeur);
    const sort = garanti(entreeDe('spells', 'embrasser-son-destin', cat), 'embrasser-son-destin', 'sort');
    expect(valeurNetteDeZone(auteur, sort, [adverse], [auteur], ctx())).toBeGreaterThan(valeurNetteDeZone(auteur, sort, [adverse], [], ctx()));
  });

  it('mieux réussir un Test qu’un combat impose ou ouvre vaut', () => {
    const resistance = (bonus: number): GameOp[] => [{ op: 'skillDRBonus', skill: { id: 'resistance' }, bonus }] as GameOp[];
    expect(surSoi(resistance(2))).toBeGreaterThan(0);
    expect(surSoi(resistance(-2))).toBeLessThan(0);
    expect(surSoi(trait('immunite-psychologique'))).toBeGreaterThan(0);
    expect(surSoi([{ op: 'skillMod', skill: { id: 'intimidation' }, mod: 10 }] as GameOp[])).toBeGreaterThan(0);
    expect(surSoi([{ op: 'grantReverseToken', skill: { id: 'calme' } }] as GameOp[])).toBeGreaterThan(0);
  });

  it('la lumière d’une zone vaut à qui se bat dans le noir', () => {
    const eclaire = (nuit: boolean) => {
      const { auteur, ctx } = face(coeur, { nuit });
      const zone = { kind: 'effet', effet: { type: 'ops', on: 'caster', ops: [{ op: 'zone', shape: 'disc', radiusM: 5, lumiere: { radiusM: 5 } }] } };
      return spellActionValue(auteur, sortDansSaZone({ ...sortDe([]), effects: zone } as unknown as SpellData), { kind: 'self' }, ctx());
    };
    expect(eclaire(true)).toBeGreaterThan(0);
    expect(eclaire(false)).toBeCloseTo(0);
  });

  it('percer vaut contre qui se cache de cette façon, et là seulement', () => {
    const cache = (forme: 'invisible' | 'leurre') => ({ over: { activeEffects: [{ label: forme, bonus: 0, duration: { scale: 'rounds', left: 6 }, passive: [{ op: 'inapercu', forme }] }] } }) as Parameters<typeof face>[1];
    const percer: GameOp[] = [{ op: 'percer', quoi: ['illusion'] }];
    expect(surSoi(percer, cache('leurre'))).toBeGreaterThan(0);
    expect(surSoi(percer, cache('invisible'))).toBeCloseTo(0);
  });

  it('l’Action imposée ne coûte que ce qu’on aurait fait de mieux', () => {
    const attaquer: GameOp[] = [{ op: 'tourImpose', geste: 'attaquer', parmi: 'adversaires' }] as GameOp[];
    expect(surSoi(attaquer)).toBeCloseTo(0);
    expect(mal(coeur, attaquer, { ...NU, over: LANCEUR })).toBeGreaterThan(0);
  });

  it('l’allégeance au lanceur ne coûte qu’à son adversaire', () => {
    const allegeance: GameOp[] = [{ op: 'allegeance', conduite: 'lanceur' }] as GameOp[];
    expect(surSoi(allegeance)).toBeCloseTo(0);
    expect(mal(coeur, allegeance)).toBeGreaterThan(0);
  });

  it('la Haine d’un groupe vaut contre qui en est', () => {
    const haine: GameOp[] = [{ op: 'grantTrait', trait: { id: 'haine', arg: 'peau-verte' } }];
    expect(surSoi(haine, { over: { groups: ['peau-verte'] } })).toBeGreaterThan(0);
    expect(surSoi(haine)).toBeCloseTo(0);
  });

  it('un Trait psychologique vaut par la chance qu’il s’éveille face à qui l’éveille, et le lever vaut autant', () => {
    const phobie: GameOp[] = [{ op: 'grantPsychTrait', psychType: { id: 'phobie' }, target: refDeCible(ciblePsy.groupe('mort-vivant')) }] as GameOp[];
    const mortVivant = { over: { groups: ['mort-vivant'] } };
    expect(surSoi(phobie, mortVivant)).toBeLessThan(0);
    expect(surSoi(phobie)).toBeCloseTo(0);
    const phobique = { ...mortVivant, auteurEst: { psychTraits: [{ type: 'phobie', cible: ciblePsy.groupe('mort-vivant') }] } };
    expect(surSoi([{ op: 'removePsychTrait', psychType: { id: 'phobie' } }] as GameOp[], phobique)).toBeCloseTo(-surSoi(phobie, mortVivant));
    const animosite: GameOp[] = [{ op: 'grantPsychTrait', psychType: { id: 'animosite' }, target: refDeCible(ciblePsy.groupe('mort-vivant')) }] as GameOp[];
    const hostile = { ...mortVivant, auteurEst: { psychTraits: [{ type: 'animosite', cible: ciblePsy.groupe('mort-vivant') }] } };
    // CRB 116 l.3-35
    const auCoup = !!entreeDe('psychologies', 'animosite', CATALOGUES[coeur])?.attackDR;
    expect(surSoi(animosite, mortVivant) > 0).toBe(auCoup);
    expect(surSoi([{ op: 'removePsychTrait', psychType: { id: 'animosite' } }] as GameOp[], hostile)).toBeCloseTo(-surSoi(animosite, mortVivant));
  });

  it('un bonus au Test que sa Compétence, sa menace ou sa Psychologie nomme vaut là où ce Test se joue', () => {
    const calme = (groupes: string[]): GameOp[] => [{ op: 'testMod', amount: 1, unite: 'dr', skills: [{ id: 'calme' }], contexte: 'psych', psychTypes: ['peur', 'terreur'], groupes }] as GameOp[];
    const mortVivant = { over: { groups: ['mort-vivant'] } };
    expect(surSoi(calme(['mort-vivant']), mortVivant)).toBeGreaterThan(0);
    expect(surSoi(calme(['mort-vivant']))).toBeCloseTo(0);
    const de = (skill: string): GameOp[] => [{ op: 'testMod', amount: 10, skills: [{ id: skill }] }] as GameOp[];
    expect(surSoi(de('commandement'))).toBeGreaterThan(0);
    expect(surSoi(de('natation'))).toBeCloseTo(0);
  });

  it('une zone abrite qui s’y tient de l’assaut qu’elle retient ou ralentit, et des tirs qu’elle masque', () => {
    const zone = (reste: object, situation: Parameters<typeof face>[1] = {}) => {
      const { auteur, ctx } = face(coeur, situation);
      const effects = { kind: 'effet', effet: { type: 'ops', on: 'caster', ops: [{ op: 'zone', shape: 'disc', radiusM: 2, ...reste }] } };
      return spellActionValue(auteur, { ...sortDe([]), effects } as unknown as SpellData, { kind: 'self' }, ctx());
    };
    const contre = { who: { kind: 'has', who: 'target', what: 'group', ref: { id: 'mort-vivant' } }, barriere: {} };
    const mortVivant = { groups: ['mort-vivant'] };
    expect(zone(contre, { over: mortVivant })).toBeGreaterThan(0);
    expect(zone(contre)).toBe(0);
    expect(zone(contre, { over: mortVivant, auteurEst: { engagedWith: ['adverse'] } })).toBe(0);
    expect(zone({ ...contre, barriere: { test: { characteristic: 'force-mentale', difficulty: 'intermediaire' } } }, { over: mortVivant })).toBeLessThan(zone(contre, { over: mortVivant }));
    const boue = { sol: { terrain: { id: 'boue' } } };
    expect(zone(boue, { auteurArme: ['arc'] })).toBeGreaterThan(0);
    expect(zone(boue)).toBeCloseTo(0);
    expect(zone({ vueMaxM: 10 }, { armes: ['arc'] })).toBeGreaterThan(0);
    expect(zone({ vueMaxM: 10 })).toBe(0);
  });

  it('étouffer les sons coûte à qui n’entend plus d’ordre, et davantage à qui incante', () => {
    const silence = (sens: 'entree' | 'interieur'): GameOp[] => [{ op: 'sonEtouffe', sens }] as GameOp[];
    expect(mal(coeur, silence('entree'))).toBeGreaterThan(0);
    expect(mal(coeur, silence('interieur'), { over: LANCEUR })).toBeGreaterThan(mal(coeur, silence('entree'), { over: LANCEUR }));
  });

  it('une arme vaut contre qui ses qualités visent', () => {
    const huile: GameOp[] = [{ op: 'augmentWeapon', addQualities: ['huile-contre-les-spectres'] }] as GameOp[];
    const spectre = { over: { groups: ['morts-vivants-etheres'], traits: [{ id: 'ethere' }] } };
    expect(surSoi(huile, spectre)).toBeGreaterThan(0);
    expect(surSoi(huile)).toBeCloseTo(0);
  });

  it('perdre l’objet qu’on tient vaut le coup qu’il donnait', () => {
    const perte: GameOp[] = [{ op: 'objetPerdu', tirage: 'plusPrecieux' }];
    expect(mal(coeur, perte, { armes: ['epee'] })).toBeGreaterThan(0);
    expect(mal(coeur, perte, NU)).toBeCloseTo(0);
  });

  it('la Frénésie coûte à qui incante, et sert moins qui tire que qui se bat au contact', () => {
    const fureur: GameOp[] = [{ op: 'beginPsych', psychType: { id: 'frenesie' } }] as GameOp[];
    expect(mal(coeur, fureur, { armes: ['arc'] })).toBeGreaterThan(mal(coeur, fureur, { armes: ['epee'] }));
    expect(mal(coeur, fureur, { ...NU, over: LANCEUR })).toBeGreaterThan(0);
    expect(mal(coeur, fureur)).toBeLessThan(0);
  });

  it('parer les tirs vaut contre un tireur, porté par l’arme comme par la fiche', () => {
    const parade: GameOp[] = [ARME({ op: 'parerLesTirs' })];
    expect(surSoi(parade, { armes: ['arc'] })).toBeGreaterThan(0);
    expect(surSoi(parade)).toBeCloseTo(0);
  });

  it('qui ne peut qu’esquiver ne pare pas le coup attendu', () => {
    const recu = (traits: { id: string }[]): number => {
      const { auteur, adverse, cat } = face(coeur, { over: { characteristics: { ...PROFIL, 'capacite-de-combat': 80, agilite: 20 }, traits } });
      return expectedDamage(auteur, adverse, garanti(auteur.weapons[0], 'epee', 'arme'), { kind: 'melee' }, cat);
    };
    expect(recu([{ id: 'bestial' }])).toBeGreaterThan(recu([]));
  });

  it('ce qu’une manœuvre joue sur chaque adversaire après son Test le frappe, lui', () => {
    const { auteur, adverse, ctx } = face(coeur, { auteurEst: { engagedWith: ['adverse'] }, over: { engagedWith: ['auteur'] } });
    const flow = { kind: 'pourChaque', who: 'engages', faire: { kind: 'test', test: { characteristic: 'initiative', difficulty: 'intermediaire' }, reussite: { kind: 'sequence', etapes: [] },
      echec: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'wounds', amount: 10 }] } } } } as unknown as Flow;
    expect(valeurDeLaManoeuvre({ coutEnAvantage: 0, effects: [{ on: 'soi', flow }] }, auteur, [auteur], { ...ctx(), elan: 0 })).toBeGreaterThan(0);
    expect(adverse.wounds.current).toBe(9);
  });

  it('lever le Symptôme qui aveugle vaut', () => {
    const maladie = garanti(collectionDuCatalogue('maladies', CATALOGUES[coeur]).find((m) => m.symptoms?.some((y) => y.symptom === 'ecoulement-oculaire')), 'ecoulement-oculaire', 'maladie');
    const malade = { auteurEst: { diseases: [{ ...garanti(contractDisease(maladie.id, undefined, CATALOGUES[coeur]), maladie.id, 'maladie'), phase: 'active' as const }] } };
    const essuyer: GameOp[] = [{ op: 'suppressSymptom', symptom: { id: 'ecoulement-oculaire' }, durationRounds: 3 }] as GameOp[];
    const atteint = face(coeur, malade);
    syncDerivedConditions(atteint.auteur, atteint.cat);
    expect(spellActionValue(atteint.auteur, sortDe(essuyer), { kind: 'self' }, atteint.ctx())).toBeGreaterThan(0);
    expect(surSoi(essuyer)).toBeCloseTo(0);
  });

  it('l’immunité à des Dégâts, la sévérité d’une arme et une charge plus rude valent', () => {
    expect(surSoi([{ op: 'grantTrait', trait: { id: 'immunite', arg: 'froid' } }])).toBeGreaterThan(0);
    expect(surSoi([{ op: 'augmentWeapon', severiteDesCritiques: 20 }])).toBeGreaterThan(0);
    const charge: GameOp[] = [{ op: 'grantTalent', talent: { id: 'charge-berserk' }, enPlus: 1 }] as GameOp[];
    expect(surSoi(charge)).toBeGreaterThan(0);
    expect(surSoi(charge, { auteurEst: { engagedWith: ['adverse'] } })).toBeCloseTo(0);
  });

  it('la chance d’un Test lit ce que la fiche y apporte contre ce qui l’impose', () => {
    const resiste: Flow = { kind: 'test', test: { skill: { id: 'resistance' }, difficulty: 'intermediaire', menace: 'magie' }, reussite: { kind: 'sequence', etapes: [] },
      echec: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'wounds', amount: 6 }] } } } as unknown as Flow;
    const contre = (menace?: string): number => {
      const passive = [{ op: 'testMod', amount: -30, ...(menace ? { menace } : {}) }];
      const { auteur, adverse, ctx } = face(coeur, menace ? { over: { activeEffects: [{ label: 'essai', bonus: 0, duration: { scale: 'rounds', left: 6 }, passive }] as unknown as Combatant['activeEffects'] } } : {});
      return spellActionValue(auteur, { ...sortDe([]), effects: resiste } as unknown as SpellData, { kind: 'unit', subject: adverse }, ctx());
    };
    expect(contre('magie')).toBeGreaterThan(contre());
    expect(contre('maladie')).toBeCloseTo(contre());
  });

  it('un chef de guerre vaut par les siens', () => {
    const seigneur: GameOp[] = [{ op: 'grantTalent', talent: { id: 'seigneur-de-guerre' }, enPlus: 1 }] as GameOp[];
    const avec = (siens: (a: Combatant) => Combatant[]): number => {
      const { auteur, adverse, ctx } = face(coeur);
      return spellActionValue(auteur, sortDe(seigneur), { kind: 'self' }, { ...ctx(), combatants: [auteur, adverse, ...siens(auteur)] });
    };
    const allie = (a: Combatant): Combatant => ({ ...structuredClone(a), id: 'allie', characteristics: { ...a.characteristics, 'force-mentale': 30 } });
    expect(avec((a) => [allie(a)])).toBeGreaterThan(avec(() => []));
    expect(avec((a) => [{ ...allie(a), dead: true }])).toBeCloseTo(avec(() => []));
  });

  it('un bonus à une influence vaut contre qui y est sensible', () => {
    const a = (id: string): GameOp[] => [{ op: 'skillMod', skill: { id }, mod: 20 }] as GameOp[];
    const cat = CATALOGUES[coeur];
    const sensible = face(coeur);
    expect(surSoi(a('charme')) > 0).toBe(sensibleAuCharme(sensible.auteur, sensible.adverse, cat));
    expect(surSoi(a('charme'), { over: { groups: ['peau-verte'] } })).toBeCloseTo(0);
    expect(surSoi(a('emprise-sur-les-animaux'), { over: { groups: ['animaux-domestiques'] } }) > 0).toBe(regleDElanJoue('empriseDuLDB', cat));
    expect(surSoi(a('emprise-sur-les-animaux'))).toBeCloseTo(0);
    const calme = (contexte: string): GameOp[] => [{ op: 'testMod', amount: 10, skills: [{ id: 'calme' }], contexte }] as GameOp[];
    expect(surSoi(calme('influence'))).toBeGreaterThan(0);
    expect(surSoi(calme('incantation'))).toBeCloseTo(0);
  });

  it('les ténèbres d’une zone abritent qui se bat au jour, et là seulement', () => {
    const noircit = (nuit: boolean) => {
      const { auteur, ctx } = face(coeur, { nuit });
      const effects = { kind: 'effet', effet: { type: 'ops', on: 'caster', ops: [{ op: 'zone', shape: 'disc', radiusM: 5, lumiere: 'tenebres' }] } };
      return spellActionValue(auteur, sortDansSaZone({ ...sortDe([]), effects } as unknown as SpellData), { kind: 'self' }, ctx());
    };
    expect(noircit(false)).toBeGreaterThan(0);
    expect(noircit(true)).toBeCloseTo(0);
  });

  it('poser un État garde sa valeur quand le coup de l’auteur le pose aussi', () => {
    const enFeu: GameOp[] = pose('en-flammes', 1);
    const avec = (touche: GameOp[]): number => {
      const { auteur, adverse, cat, ctx } = face(coeur);
      applyOps(auteur, touche, { idNeuf: idsDeTest, catalogue: cat, caster: auteur, auteurId: auteur.id, onTempsDeMaladie: () => {}, onTestImpose: () => {} });
      return spellActionValue(auteur, sortDe(enFeu), { kind: 'unit', subject: adverse }, ctx());
    };
    const allume: GameOp[] = [{ op: 'effetsDeclenches', effects: [{ trigger: 'onHit', on: 'victime', flow: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: enFeu } } }] }];
    expect(avec(allume)).toBeCloseTo(avec([]));
    expect(avec([])).toBeGreaterThan(0);
  });

  it('un Sort qui répartit ses effets se mesure sur chacun, les siens compris, qu’il ne désigne pas à un mal', () => {
    const { auteur, adverse, cat, ctx, lieu } = face(coeur);
    const allie: Combatant = { ...structuredClone(auteur), id: 'allie', pos: { x: 6, y: 6 } };
    const repartis = collectionDuCatalogue('spells', cat).filter((s) => JSON.stringify(s.effects)?.includes('"repartition"'));
    expect(repartis.map((s) => s.id).sort()).toEqual(['cognez-les-les-gars', 'destin-de-bjuna', 'embrasement', 'geyser', 'main-de-gork', 'mork-sauve-nous', 'que-soufflent-les-quatre-vents', 'tempete-de-shemtek']);
    for (const s of repartis) {
      for (const sur of [allie, adverse]) expect(spellTargetHarm(auteur, sur, s, cat, undefined, lieu()), `${s.id} sur ${sur.id}`).toBeGreaterThanOrEqual(0);
      expect(valeurNetteDeZone(auteur, s, [adverse], [auteur, allie], ctx()), s.id).toEqual(expect.any(Number));
    }
    const designe: Flow = { kind: 'repartition', count: 1, effects: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'wounds', amount: 5 }] } } } as unknown as Flow;
    const mal = (sur: Combatant): number => spellTargetHarm(auteur, sur, { ...sortDe([]), effects: designe } as unknown as SpellData, cat, undefined, lieu());
    expect(mal(adverse)).toBeCloseTo(5);
    expect(mal(allie)).toBe(0);
  });

  it('un État que le premier coup lève sert encore qui le pose, moins que celui qui dure', () => {
    const SONNE: GameOp = { op: 'condition', id: { id: 'sonne' }, value: 3 };
    const leve = (trigger: 'onAttacked' | 'onRoundStart'): GameOp => ({ op: 'effetsDeclenches', effects: [{ trigger, on: 'soi', flow: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'removeCondition', id: { id: 'sonne' }, all: true }] } } }] });
    const jusquAuCoup = mal(coeur, [SONNE, leve('onAttacked')]);
    expect(jusquAuCoup).toBeGreaterThan(0);
    expect(jusquAuCoup).toBeLessThan(mal(coeur, [SONNE]));
    expect(mal(coeur, [SONNE, leve('onRoundStart')])).toBeGreaterThan(0);
  });

  it('ôter un combattant du combat vaut au moins l’arrêter, à toute Blessure', () => {
    for (const restantes of [14, 5, 1]) {
      const contre = (ops: GameOp[]): number => mal(coeur, ops, { over: { wounds: blessuresDeBase(14, restantes) } });
      const arrets = [contre(pose('sonne')), contre(pose('inconscient')), contre([{ op: 'retirerDuJeu' }]), contre([{ op: 'wounds', amount: restantes }])];
      for (const op of ['kill', 'reduceToZero', 'banish'] as const) expect(contre([{ op }]), `${op} à ${restantes}`).toBeGreaterThanOrEqual(Math.max(...arrets));
    }
    expect(opIsDamage({ op: 'kill' })).toBe(true);
    // Achever les souffrances d'un des siens reste offert. LDB 48 l.544
    for (const id of ['mort-rapide', 'rites-funeraires']) expect(spellAffinity(garanti(entreeDe('spells', id, CATALOGUES[coeur]), id, 'sort'), CATALOGUES[coeur]), id).toBe('tout');
  });

  it('l’Action perdue se compte une fois par Round, au plus fort', () => {
    const perdre: GameOp = { op: 'loseTurn' };
    const chaqueRound: GameOp = { op: 'effetsDeclenches', effects: [{ trigger: 'onRoundStart', on: 'soi', flow: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [perdre] } } }] };
    const retire: GameOp = { op: 'retirerDuJeu' };
    const inconscient = pose('inconscient');
    expect(mal(coeur, [retire, ...inconscient])).toBeCloseTo(Math.max(mal(coeur, [retire]), mal(coeur, inconscient)));
    expect(mal(coeur, [chaqueRound])).toBeCloseTo(3 * mal(coeur, [perdre]));
    expect(mal(coeur, [perdre, chaqueRound])).toBeCloseTo(mal(coeur, [chaqueRound]));
    expect(mal(coeur, [{ op: 'tourImpose', geste: 'errer' }, { op: 'testDAgir', test: { skill: { id: 'calme' }, difficulty: 'intermediaire' }, echec: 'action' }] as GameOp[])).toBeCloseTo(mal(coeur, [retire]));
    expect(valeur(coeur, 'lumiere-de-stase')).toBeLessThanOrEqual(mal(coeur, [{ op: 'kill' }]));
    expect(valeur(coeur, 'lumiere-de-stase')).toBeGreaterThan(0);
  });

  it('changer un guerrier en statue lui coûte ses Tours, sans lui rendre les Blessures d’un corps durci', () => {
    expect(valeur(coeur, 'contact-dore')).toBeGreaterThan(0);
  });

  it('un Tour imposé se compte sur l’Action que les autres effets donnent', () => {
    const fureur: GameOp = { op: 'beginPsych', psychType: { id: 'frenesie' } } as GameOp;
    const surTous: GameOp = { op: 'tourImpose', geste: 'attaquer', parmi: 'tous' } as GameOp;
    expect(mal(coeur, [fureur, surTous])).toBeGreaterThan(mal(coeur, [surTous]));
    expect(valeur(coeur, 'tourment-somptueux')).toBeGreaterThan(0);
  });

  it('une zone n’abrite que le lanceur qu’elle couvre', () => {
    const { auteur, adverse, ctx } = face(coeur, { armes: ['arc'] });
    const masque = { ...sortDe([]), target: { kind: 'area', span: 'diameter', metres: 4 }, effects: { kind: 'effet', effet: { type: 'ops', on: 'caster', ops: [{ op: 'zone', shape: 'disc', blocksLoS: true }] } } } as unknown as SpellData;
    expect(spellActionValue(auteur, masque, { kind: 'area', covered: [auteur] }, ctx())).toBeGreaterThan(0);
    expect(spellActionValue(auteur, masque, { kind: 'area', covered: [adverse] }, ctx())).toBe(0);
    const coup = sortDe([{ op: 'wounds', amount: 1 }]);
    const coupMasque = { ...coup, effects: { kind: 'sequence', etapes: [coup.effects, masque.effects] } } as unknown as SpellData;
    const gainDuMasque = (siens: Combatant[]): number => valeurNetteDeZone(auteur, coupMasque, [adverse], siens, ctx()) - valeurNetteDeZone(auteur, coup, [adverse], siens, ctx());
    expect(gainDuMasque([auteur])).toBeGreaterThan(0);
    expect(gainDuMasque([])).toBeCloseTo(0);
  });

  it('l’immunité à la Psychologie ne vaut jamais moins que l’aisance qu’elle remplace', () => {
    const sangFroid = { auteurEst: { characteristics: { ...PROFIL, 'force-mentale': 160 } } };
    expect(surSoi(trait('immunite-psychologique'), sangFroid)).toBeGreaterThanOrEqual(0);
    expect(surSoi(trait('immunite-psychologique'))).toBeGreaterThan(0);
  });

  it('les seuls Dégâts d’un Sort sont ceux du vrai lancer : ses tirages liés, ses choix et ses cibles décidés sur tout l’effet', () => {
    const { auteur, adverse, cat, ctx } = face(coeur);
    const degats = (sort: SpellData): number => spellActionValue(auteur, sort, { kind: 'unit', subject: adverse }, { ...ctx(), degatsSeuls: true });
    const joue = (...ops: GameOp[]) => ({ kind: 'effet', effet: { type: 'ops', on: 'target', ops } });
    const sous = (effects: unknown): SpellData => ({ ...sortDe([]), effects }) as SpellData;
    const [blesser, arreter] = [joue({ op: 'wounds', amount: 2 }), joue({ op: 'loseTurn' }, { op: 'condition', id: { id: 'inconscient' } })];
    expect(degats(garanti(entreeDe('spells', 'torpeur-soporifique', cat), 'torpeur-soporifique', 'sort'))).toBe(0);
    const lie = joue({ op: 'condition', id: { id: 'extenue' }, value: { tire: 'n', de: 9 } } as GameOp);
    const siLie = { kind: 'si', condition: { kind: 'compare', subject: { who: 'target', characteristic: 'force-mentale', bonus: true }, op: '<', value: { tire: 'n' } }, alors: blesser };
    expect(degats(sous({ kind: 'sequence', etapes: [lie, siLie] }))).toBe(2);
    expect(degats(sous({ kind: 'sequence', etapes: [blesser, arreter] }))).toBe(2);
    expect(degats(sous({ kind: 'choix', options: [{ label: 'Blesser', flow: blesser }, { label: 'Arrêter', flow: arreter }] }))).toBe(0);
  });

  /** Ce que vaut pour l'auteur de dissiper par `sort` les `ops` que l'adversaire lui a lancées. */
  const dissiper = (sort: string, ops: GameOp[], situation: Parameters<typeof face>[1] = {}): number => {
    const subi = { ...sortDe(ops), duration: { kind: 'rounds', value: 6 } } as SpellData;
    const { banc, auteur, adverse, cat, ctx } = face(coeur, { ...situation, sorts: [subi] });
    const enJeu = (id: string): Combatant => garanti(banc.getState().battle!.combatants.find((c) => c.id === id), id, 'combattant');
    if (ops.length) applyCast(banc.getState, banc.setState, PASSE, enJeu(adverse.id), [enJeu(auteur.id)], subi, { cast: true, roll: 44, target: 60, sl: drFixe(0), isCritical: false, isFumble: false }, false, undefined, {});
    const sujet = enJeu(auteur.id);
    return spellActionValue(sujet, garanti(entreeDe('spells', sort, cat), sort, 'sort'), { kind: 'unit', subject: sujet }, ctx());
  };
  const PERTE = { op: 'effetsDeclenches', effects: [{ trigger: 'onRoundStart', on: 'soi', flow: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'loseTurn' }] } } }] } satisfies GameOp;
  const GENE: GameOp = { op: 'skillMod', skill: { id: 'calme' }, mod: -20 };
  const envers = (id: 'haine' | 'phobie'): GameOp => ({ op: 'grantPsychTrait', psychType: { id }, envers: 'porteur', durationHours: 1 });

  // Table rase ne dissipe que les Maléfices. RM 48 l.49-51
  it.each([['table-rase', ['ses Tests']], ['drain-de-magie', ['son Tour à chaque Round', 'ses Tests', 'la Peur']]] as const)('dissiper le Sort d’autrui par %s vaut tout ce qu’il ôte à qui le subit, rien à qui n’en subit pas', (sort, dissipes) => {
    expect(dissiper(sort, [])).toBe(0);
    const maux = {
      'son Tour à chaque Round': PERTE,
      'ses Tests': GENE,
      'la Peur': envers('phobie'),
    } satisfies Record<string, GameOp>;
    for (const quoi of dissipes) expect(dissiper(sort, [maux[quoi]]), quoi).toBeGreaterThan(0);
    const autrePerte = { auteurEst: { activeEffects: [{ label: 'Torpeur', bonus: 0, duration: { scale: 'rounds' as const, left: 6 }, effects: PERTE.effects }] } };
    expect(dissiper(sort, [PERTE], autrePerte), 'un Tour qu’un autre effet prend encore').toBeCloseTo(0);
    // La Haine qu'il éveille affermit ses coups.
    expect(dissiper(sort, [GENE, envers('haine')])).toBeLessThan(dissiper(sort, [GENE]));
  });

  /** La cogue d'un camp, ses pièces et ce qu'elle porte. */
  const cogue = (cat: Catalogue, camp: 'groupe' | 'ennemis', reste: Partial<Combatant> = {}): Combatant =>
    ({ ...garanti(vehicleCombatant(garanti(entreeDe('vehicles', 'cogue', cat), 'cogue', 'véhicule'), `navire-${camp}`, 'maritime', cat), 'cogue', 'coque'), camp, pos: { x: 5, y: 5 }, ...reste });
  /** Ce que valent pour l'auteur les `ops` posées sur la coque de son camp, sur celle d'en face, et sur l'adversaire à terre. */
  const enMer = (ops: GameOp[], reste: Partial<Combatant> = {}): { sienne: number; adverse: number; aTerre: number } => {
    const { auteur, cat, ctx } = face(coeur);
    const sur = (camp: 'groupe' | 'ennemis'): number => spellActionValue(auteur, sortDe(ops), { kind: 'unit', subject: cogue(cat, camp, reste) }, ctx());
    return { sienne: sur('ennemis'), adverse: sur('groupe'), aTerre: mal(coeur, ops) };
  };
  const PRISE_D_EAU = { conditions: [{ id: 'voie-d-eau', value: 2 }] };
  const DES_PIECES = { postes: [hydratePoste({ engin: { id: 'canon-petit' }, side: 'babord' }, 'piece', CATALOGUES[coeur])] };
  const ENCALMINEE: Partial<Combatant> = { activeEffects: [{ label: 'calme', bonus: 0, duration: { scale: 'rounds', left: 6 }, passive: [{ op: 'vent', force: { id: 'calme-plat' } }] }] };
  it.each<[string, GameOp[], 1 | -1, Partial<Combatant>?]>([
    ['le calme plat', [{ op: 'vent', force: { id: 'calme-plat' } }], -1],
    ['un vent favorable sur une coque encalminée', [{ op: 'vent', favorable: true }], 1, ENCALMINEE],
    ['la manœuvre gênée', [{ op: 'skillDRBonus', crewTestType: { id: 'manoeuvre' }, bonus: -1 }], -1],
    ['la batterie de qui porte des pièces', [{ op: 'skillDRBonus', crewTestType: { id: 'batterie' }, bonus: 1 }], 1, DES_PIECES],
    ['la voie d’eau', [{ op: 'condition', id: { id: 'voie-d-eau' }, value: 2 }], -1, PRISE_D_EAU],
    ['la garde contre le naufrage', [{ op: 'conditionWard', etats: ['naufrage'] }], 1, { conditions: [{ id: 'inondation', value: 10 }] }],
  ])('en mer, %s sert ou dessert la coque, et rien à terre', (_nom, ops, signe, reste) => {
    const { sienne, adverse, aTerre } = enMer(ops, reste);
    expect([Math.sign(sienne), Math.sign(adverse)]).toEqual([signe, -signe]);
    expect(aTerre).toBeCloseTo(0);
  });

  it('la garde contre le naufrage ne vaut rien à une coque qui n’a pas pris l’eau, et plus à mesure qu’elle en prend', () => {
    const garde = (value: number): number => enMer([{ op: 'conditionWard', etats: ['naufrage'] }], value ? { conditions: [{ id: 'inondation', value }] } : {}).sienne;
    expect(garde(0)).toBeCloseTo(0);
    expect(garde(20)).toBeGreaterThan(garde(10));
  });

  it('un Sort qui ouvre un tourbillon vaut contre la coque qu’il prend, et davantage plus il est violent', () => {
    const { auteur, cat, ctx } = face(coeur);
    const prise = (id: 'rotation-lente' | 'maelstrom'): number => spellActionValue(auteur, sortDansSaZone({ ...sortDe([]), effects: { kind: 'effet', effet: { type: 'ops', on: 'caster', ops: [{ op: 'zone', shape: 'disc', tourbillon: { id } }] } } }), { kind: 'area', covered: [cogue(cat, 'groupe')] }, ctx());
    expect(prise('rotation-lente')).toBeGreaterThan(0);
    expect(prise('maelstrom')).toBeGreaterThan(prise('rotation-lente'));
  });

  it('en mer, un point de Mouvement de moins ralentit la coque, et rien celle qui n’avance déjà plus', () => {
    const ralentir: GameOp[] = [{ op: 'moveMod', mod: -1 }];
    expect(enMer(ralentir).adverse).toBeGreaterThan(0);
    expect(enMer(ralentir, ENCALMINEE).adverse).toBeCloseTo(0);
  });

  it('en mer, une coque sans pièces ne gagne rien à mieux tirer, et une voie d’eau plus large coule plus tôt', () => {
    expect(enMer([{ op: 'skillDRBonus', crewTestType: { id: 'batterie' }, bonus: 1 }]).sienne).toBeCloseTo(0);
    const eau = (value: number): number => enMer([{ op: 'condition', id: { id: 'voie-d-eau' }, value }]).adverse;
    expect(eau(4)).toBeGreaterThan(eau(2));
    expect(enMer([{ op: 'condition', id: { id: 'naufrage' } }]).adverse).toBeGreaterThan(eau(4));
  });

  /** Une bande `terrain`, de haut en bas de la scène, entre l'auteur en (3, 5) et l'adverse en (8, 5). */
  const separes = (terrain: string, situation: Parameters<typeof face>[1] = {}) => {
    const f = face(coeur, situation);
    f.auteur.pos = { x: 3, y: 5 };
    f.adverse.pos = { x: 8, y: 5 };
    const nue = emptyScene('separes', 12, 12);
    const scene: Scene = { ...nue, layers: nue.layers.map((c) => ({ ...c, tiles: c.tiles.map((t, i) => (i % 12 === 5 ? terrain : t)) })) } as Scene;
    f.banc.setState({ scene });
    return { ...f, ctx: () => ({ ...f.ctx(), scene }) };
  };

  it('fouler un terrain infranchissable vaut là où il barre la route, à qui se bat au contact', () => {
    const marcher = (terrain: string, situation?: Parameters<typeof face>[1]): number => {
      const { auteur, ctx } = separes(terrain, situation);
      return spellActionValue(auteur, sortDe([{ op: 'offTerrainMod', terrain: { id: 'eau' } }]), { kind: 'self' }, ctx());
    };
    expect(marcher('eau')).toBeGreaterThan(0);
    expect(marcher('herbe')).toBe(0);
    expect(marcher('vide')).toBe(0);
    expect(marcher('eau', { auteurArme: ['arc'] })).toBe(0);
  });

  it('un sol posé sur ce qui barre la route vaut la route qu’il ouvre, là où il tombe', () => {
    const pont = (terrain: string, x: number): number => {
      const { auteur, ctx } = separes(terrain);
      const effects = { kind: 'effet', effet: { type: 'ops', on: 'caster', ops: [{ op: 'zone', shape: 'disc', sol: { terrain: { id: 'planches' } } }] } };
      return spellActionValue(auteur, { ...sortDe([]), effects } as unknown as SpellData, { kind: 'area', covered: [] }, { ...ctx(), pose: [{ x, y: 5 }] });
    };
    expect(pont('eau', 5)).toBeGreaterThan(0);
    expect(pont('eau', 9)).toBe(0);
    expect(pont('herbe', 5)).toBe(0);
  });

  it('prêter sa vue vaut à qui ne voit pas l’adversaire que le lanceur voit', () => {
    const preter = (mur: boolean, contre: readonly number[] = [6]): number => {
      const { banc, auteur, adverse, ctx } = face(coeur);
      auteur.pos = { x: 3, y: 5 };
      adverse.pos = { x: 10, y: 5 };
      const allie: Combatant = { ...structuredClone(auteur), id: 'allie', pos: { x: 3, y: 6 } };
      const nue = emptyScene('masque', 12, 12);
      poser(banc, [auteur, allie, adverse], auteur.id);
      banc.setState({ scene: { ...nue, layers: nue.layers.map((c) => ({ ...c, tiles: c.tiles.map((t, i) => (mur && contre.some((y) => i === y * 12 + 4) ? 'mur' : t)) })) } as Scene });
      return spellActionValue(auteur, sortDe([{ op: 'regardDepuis', corps: 'lanceur' }]), { kind: 'unit', subject: allie }, ctx());
    };
    expect(preter(true)).toBeGreaterThan(0);
    expect(preter(false)).toBe(0);
    expect(preter(true, [5, 6])).toBe(0);
  });

  /** Un Sort de contact dont les `ops` jouent sur l'objet de métal qu'il vise. */
  const surLObjet = (...ops: GameOp[]): SpellData => ({ ...sortDe(ops), cibleObjet: { dans: 'possessions', matiere: 'metal' } }) as SpellData;
  it('un défaut posé sur l’arme de l’adversaire vaut les coups qu’elle rate mieux, et rien sans arme de métal', () => {
    const gater = (armes: string[]): number => {
      const { auteur, adverse, ctx } = face(coeur, { armes });
      return spellActionValue(auteur, surLObjet({ op: 'poserDesQualites', qualities: [{ id: 'peu-fiable' }] } as GameOp), { kind: 'unit', subject: adverse }, ctx());
    };
    expect(gater(['epee'])).toBeGreaterThan(0);
    expect(gater(['veste-de-cuir'])).toBe(0);
  });

  it('réparer l’arme d’un des siens vaut les Dégâts qu’elle retrouve, et rien intacte', () => {
    const reparer = (degats: number): number => {
      const { auteur, cat, ctx } = face(coeur);
      const allie: Combatant = { ...structuredClone(auteur), id: 'allie' };
      if (degats) allie.items![0].damageTaken = degats;
      recomputeLoadout(allie, cat);
      return spellActionValue(auteur, surLObjet({ op: 'reparerUnObjet' }), { kind: 'unit', subject: allie }, ctx());
    };
    expect(reparer(2)).toBeGreaterThan(0);
    expect(reparer(0)).toBe(0);
  });

  it('une mutation vaut l’attente de sa table, celle des Humains à qui n’a pas d’espèce (LDB 19 l.76-81)', () => {
    const muter = (over: SurchargeDeCombattant, table?: string): number => mal(coeur, [{ op: 'rollMutation', ...(table ? { table: { id: table } } : {}) } as GameOp], { over });
    const nature = (['physique', 'mentale'] as const).map((id) => muter({}, id));
    expect(muter({ species: 'humains-reiklander' })).toBeCloseTo((nature[0] + nature[1]) / 2);
    expect(muter({ species: 'humains-reiklander' })).not.toBe(0);
    expect(muter({})).toBeCloseTo(muter({ species: 'humains-reiklander' }));
  });

  it('dissiper compte les Sorts que le jeu lève, ceux qui servent l’adversaire compris', () => {
    const fixture = (id: string, op: GameOp): SpellData => ({ ...sortDe([op]), id, family: 'arcane', duration: { kind: 'rounds', value: 6 } }) as SpellData;
    const [faveur, malefice] = [fixture('faveur', { op: 'testMod', amount: 30 }), fixture('malefice', { op: 'testMod', amount: -30 })];
    const leve = (porte: SpellData, sorts: 'tous' | 'hostiles'): number => {
      const { banc, auteur, adverse, ctx } = face(coeur, { sorts: [faveur, malefice] });
      applyCast(banc.getState, banc.setState, PASSE, adverse, [adverse], porte, { cast: true, roll: 44, target: 60, sl: drFixe(0), isCritical: false, isFumble: false }, false, undefined, {});
      return spellActionValue(auteur, sortDe([{ op: 'dissiper', spells: sorts }]), { kind: 'unit', subject: adverse }, ctx());
    };
    expect(leve(faveur, 'tous')).toBeGreaterThan(0);
    expect(leve(faveur, 'hostiles')).toBe(0);
    expect(leve(malefice, 'tous')).toBeLessThan(0);
    expect(leve(malefice, 'hostiles')).toBeLessThan(0);
  });

  it('une créature invoquée vaut par le camp qu’elle sert, à la chance qu’un Test la rallie', () => {
    const rallier = (dur: boolean): GameOp => ({ op: 'effetsDeclenches', effects: [{ trigger: 'onInvocation', on: 'invocation', flow: {
      kind: 'test', test: { characteristic: 'force-mentale', difficulty: dur ? 'tresDifficile' : 'tresFacile' }, reussite: { kind: 'sequence', etapes: [] },
      echec: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'allegeance', conduite: 'lanceur' }] } },
    } }] }) as unknown as GameOp;
    const invoquer = (camp: 'lanceur' | 'adverse' | 'neutre', ...suite: GameOp[]): number => {
      const { auteur, ctx } = face(coeur);
      const effects = { kind: 'effet', effet: { type: 'ops', on: 'caster', ops: [{ op: 'summon', creature: { id: 'loup' }, count: 1, camp }, ...suite] } };
      return spellActionValue(auteur, { ...sortDe([]), effects } as unknown as SpellData, { kind: 'self' }, ctx());
    };
    expect(invoquer('lanceur')).toBeGreaterThan(0);
    expect(invoquer('neutre')).toBeCloseTo(0);
    expect(invoquer('adverse')).toBeCloseTo(-invoquer('lanceur'));
    expect(invoquer('adverse', rallier(true))).toBeGreaterThan(invoquer('adverse', rallier(false)));
    expect(invoquer('adverse', rallier(false))).toBeGreaterThan(invoquer('adverse'));
    const unOrdre = { op: 'donnerUnOrdre', once: true } as GameOp;
    expect(invoquer('lanceur', unOrdre)).toBeGreaterThan(0);
    expect(invoquer('lanceur', unOrdre)).toBeLessThan(invoquer('lanceur'));
  });

  it('l’incantation aux doubles funestes coûte à qui incante', () => {
    expect(mal(coeur, [{ op: 'castPenalty', doublesImparfaits: 'mineure' }], { over: LANCEUR })).toBeGreaterThan(0);
    expect(mal(coeur, [{ op: 'castPenalty', doublesImparfaits: 'mineure' }])).toBe(0);
  });

  it('un DR qui frappe une Caractéristique pèse sur les Tests qu’elle sert, et sur eux seuls', () => {
    const gener = (characteristic: string): number => mal(coeur, [{ op: 'testMod', amount: -4, unite: 'dr', characteristic } as GameOp]);
    expect(gener('force-mentale')).toBeGreaterThan(0);
    expect(gener('dexterite')).toBe(0);
  });

  it('en mer, une aura posée sur la coque sert ceux qui la montent, et un critique infligé la dessert', () => {
    const { auteur, cat, ctx } = face(coeur);
    const aura = sortDe([{ op: 'aura', rangeM: 20, affects: 'allies', passive: [{ op: 'charMod', characteristic: 'capacite-de-combat', mod: 20 }] } as GameOp]);
    const sur = (crewIds: string[]): number => spellActionValue(auteur, aura, { kind: 'unit', subject: cogue(cat, 'ennemis', { crewIds }) }, ctx());
    expect(sur([auteur.id])).toBeGreaterThan(sur([]));
    const { adverse, sienne } = enMer([{ op: 'shipCritical', localisation: { id: 'greement' }, count: 1 } as GameOp]);
    expect([Math.sign(sienne), Math.sign(adverse)]).toEqual([-1, 1]);
  });

  it('relever un mort des siens vaut ce que vaut son retour, et rien à qui vit', () => {
    const relever = (dead: boolean): number => {
      const { auteur, ctx } = face(coeur);
      const allie = { ...structuredClone(auteur), id: 'allie', ...(dead ? { dead: true, deces: { genre: 'hemorragie' as const }, wounds: { ...auteur.wounds, current: 0 } } : {}) };
      return spellActionValue(auteur, sortDe([{ op: 'ranimer', depuis: { minutes: 60 }, blessures: 5 }]), { kind: 'unit', subject: allie }, ctx());
    };
    expect(relever(true)).toBeGreaterThan(0);
    expect(relever(false)).toBe(0);
  });

  it('tenir en sommeil le seul Sort d’un lanceur vaut ses incantations, et rien à qui n’en porte aucun', () => {
    const taire = (over: SurchargeDeCombattant): number => mal(coeur, [{ op: 'suspendreLObjet', auChoix: true }], { over, armes: [] });
    expect(taire(LANCEUR)).toBeGreaterThan(0);
    expect(taire({})).toBe(0);
  });

  it('une porte magique vaut les Rounds d’approche qu’elle épargne à qui se bat au contact', () => {
    const ouvrir = (x: number, auteurArme?: string[]): number => {
      const { auteur, adverse, ctx } = face(coeur, { ...(auteurArme ? { auteurArme } : {}), armes: ['arc'] });
      auteur.pos = { x: 1, y: 5 };
      adverse.pos = { x: 28, y: 5 };
      const effects = { kind: 'effet', effet: { type: 'ops', on: 'caster', ops: [{ op: 'zone', shape: 'disc', jumelle: true }] } };
      return spellActionValue(auteur, { ...sortDe([]), effects } as unknown as SpellData, { kind: 'area', covered: [] }, { ...ctx(), scene: emptyScene('porte', 30, 12), pose: [{ x, y: 5 }] });
    };
    expect(ouvrir(27)).toBeGreaterThan(ouvrir(20));
    expect(ouvrir(20)).toBeGreaterThan(0);
    expect(ouvrir(6)).toBe(0);
    expect(ouvrir(27, ['arc'])).toBe(0);
  });

  it('une décision ne refait pas une mesure, et n’en change aucune', () => {
    const { auteur, adverse, cat, ctx, lieu } = face(coeur, { over: LANCEUR });
    const partage = ctx(lieu());
    const gene = (mod: number) => sortDe([{ op: 'charMod', characteristic: 'capacite-de-combat', mod }]);
    const duCatalogue = (cat['spells.json'] ?? []).filter((s) => ['armure-aethyrique', 'mauvais-oeil', 'defaut-metal', 'garde-du-wyrd', 'refraction-prismatique-de-habermas', 'degradation', 'choc', 'goinfre-costaud'].includes(s.id));
    const sorts = [...duCatalogue, gene(-10), gene(-30)];
    const mesurer = (c: () => SpellEvalCtx) => sorts.flatMap((s) => [auteur, adverse].map((subject) => spellActionValue(auteur, s, { kind: 'unit', subject }, c())));
    const seules = mesurer(() => ctx(lieu()));
    expect(mesurer(() => partage)).toEqual(seules);
    expect(mesurer(() => partage)).toEqual(seules);
  });
});
