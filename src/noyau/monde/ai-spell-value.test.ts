/**
 * Garde-fou de l'ÉVALUATEUR de sort op-driven (`src/noyau/monde/aiSpellValue.ts`) — la valeur d'un `GameOp`
 * pour le camp du lanceur, échelle « Blessures-équivalent ». EXHAUSTIF par classification (dégâts /
 * soin / buff marginal / contrôle / invocation), effets d'un sort joués ensemble + escompte d'opposition. PUR, déterministe.
 */
import { elanFixe } from '../../engine/elan.testkit';
import { BLESSURES_DU_BANC } from '../../engine/tailles.testkit';
import { describe, it, expect } from 'vitest';
import { brancherLeCatalogue, catalogueBranche } from '../../engine/policy';
import { attackModifiers } from '../../engine/modificateursDAttaque';
import { bibliothequeDe, composer, type EntreeDuDataset } from '../../data/schemas/catalogue/catalogue';
import {
  catalogueDeTest,
  idDeFixtureSousCatalogue,
  livreDe,
  REGLES_DE_MAGIE,
  TABLES_DE_SURINCANTATION,
} from '../../data/schemas/catalogue/catalogueDeTest.testkit';
import { cloneSousLesOps, expectedSpellOutput, type OpEvalCtx } from './pesees';
import { expectedDamage, issuesDeLaManoeuvre, opValue } from './aiSpellValue';
import { oppositionDiscount, spellActionValue, spellTargetHarm } from './valeurDUneManoeuvre';
import { blessuresDeLIncident, hitProbability } from './chanceDeToucher';
import { OUPS_DE_TEST } from '../../engine/oups.testkit';
import { spellIsOffensive } from '../../engine/polariteDesOps';
import { ETATS_DU_COMBAT, REGLES_DU_COMBAT } from '../../engine/armesDeTest.testkit';
import { REGLES_D_INCANTATION } from '../../engine/catalogueIncantation.testkit';
import type { Flow } from '../../engine/flowCore';
import type { GameOp } from '../../data/schemas/grammaire/mecanique/typesDesOps';
import { t } from '../../i18n';
import type { Combatant, Weapon } from '../../engine/types';
import { blessuresDeBase, blessuresSurLeProfil, combattantDeTest } from '../../engine/combattantDeTest.testkit';
import { LIVRE_DU_PERSONNAGE, PERSONNAGE_DE_SCENE } from './sceneCatalogue.testkit';
import { LIVRE_DES_ASSISES } from './seatingCatalogue.testkit';

type SpellData = EntreeDuDataset<'spells'>;
const SOURCE = { book: 'livre-de-base', page: 1 } as const;
const ETAT = { type: 'etats', marqueCouleur: '#885555', source: SOURCE } as const;
const CONTROLE = 'controle-du-score';
const MINEUR = 'controle-mineur-du-score';
const TAILLES = { minuscule: 1, tresPetite: 1, petite: 1, moyenne: 1, grande: 2, enorme: 3, monstrueuse: 4 };
const CAT = catalogueDeTest({
  ...LIVRE_DU_PERSONNAGE,
  'trappings.json': LIVRE_DES_ASSISES['trappings.json'].filter((entree) => entree.id === 'mains-nues'),
  'traits.json': [
    { id: 'protection', type: 'traits', label: 'Protection de test', capabilities: { wardSave: true }, source: SOURCE },
  ],
  'sizes.json': {
    id: 'sizes', type: 'sizes', value: {}, provenanceDeLaValeur: { maison: 'fixture' }, label: 'Tailles du score',
    blessures: BLESSURES_DU_BANC, cranCRB: TAILLES, compteAuSurnombre: TAILLES, shipboardEnc: TAILLES, vehicleEnc: TAILLES, footprintSide: TAILLES,
  },
  'reglesOptionnelles.json': [...REGLES_DU_COMBAT, ...REGLES_D_INCANTATION],
  'etats.json': [
    ...ETATS_DU_COMBAT,
    { ...ETAT, id: CONTROLE, label: 'Contrôle de test', gating: { action: 'none' } },
    { ...ETAT, id: MINEUR, label: 'État sans mécanique de test' },
    { ...ETAT, id: 'munition-logee', label: 'Munition logée' },
    { ...ETAT, id: 'extenue', label: 'Exténué de test', perStack: true, passive: [{ op: 'testMod', amount: -10 }] },
  ],
  'surincantation.json': TABLES_DE_SURINCANTATION,
  'regles.json': [...REGLES_DE_MAGIE, {
    id: 'main-secondaire', type: 'regles', label: 'Main secondaire de test', desc: '', source: { book: 'core-rulebook-5e', page: 166 },
    rangees: [
      { id: 'main-secondaire', label: 'Main du test', dr: -2, famille: 'circonstance' },
      { id: 'parade-main-secondaire', label: 'Parade à la main du test', dr: -2, famille: 'circonstance' },
    ],
  }, {
    id: 'sur-la-defensive', type: 'regles', label: 'Sur la défensive de test', desc: '', source: SOURCE,
    rangees: [{ id: 'sur-la-defensive', label: 'Sur la défensive du test', value: 20, famille: 'circonstance' }],
  }],
});
const CAT_5E = composer(bibliothequeDe(CAT), { regles: {}, coeur: '5e' });

const MELEE: Weapon = { label: 'Épée', type: 'melee', damage: { plusBF: true, flat: 4 }, qualities: [] };

function combatant(over: Partial<Combatant> = {}): Combatant {
  return blessuresSurLeProfil({
    id: 'c', label: 'c', camp: 'ennemis',
    characteristics: { 'capacite-de-combat': 40, 'capacite-de-tir': 40, force: 40, endurance: 40, initiative: 40, agilite: 40, dexterite: 40, intelligence: 40, 'force-mentale': 40, sociabilite: 40 },
    wounds: blessuresDeBase(12), advantage: elanFixe(0), conditions: [], weapons: [],
    armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 },
    skills: [], talents: [], movement: 4, pos: { x: 0, y: 0 }, ...over,
  }) as Combatant;
}
const ctxOf = (refEnemy: Combatant | null = null): OpEvalCtx => ({ refEnemy, horizon: 3, catalogue: CAT });
const op = (o: object): never => o as never;

describe('opValue — DÉGÂTS (wounds), espérance mitigée correcte', () => {
  const caster = () => combatant();
  it('wounds par DÉFAUT ignore BE+PA → vaut le montant plein', () => {
    const target = combatant({ characteristics: { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 40, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 }, armour: { tete: 0, brasG: 0, brasD: 0, corps: 4, jambeG: 0, jambeD: 0 } });
    expect(opValue(op({ op: 'wounds', amount: 6 }), caster(), target, ctxOf())).toBe(6);
  });
  it('wounds ignoreTB:false & ignoreAP:false → DÉDUIT le Bonus d’Endurance et les PA Corps', () => {
    const target = combatant({ characteristics: { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 40, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 }, armour: { tete: 0, brasG: 0, brasD: 0, corps: 3, jambeG: 0, jambeD: 0 } });
    // 8 − BE(4) − PA(3) = 1
    expect(opValue(op({ op: 'wounds', amount: 8, ignoreTB: false, ignoreAP: false }), caster(), target, ctxOf())).toBe(1);
  });
});

describe('opValue — SOIN plafonné aux PB manquants', () => {
  it('heal 6 sur un allié qui n’a perdu que 3 PB → 3 (jamais du soin gâché)', () => {
    const ally = combatant({ wounds: blessuresDeBase(12, 9) });
    expect(opValue(op({ op: 'heal', amount: 6 }), combatant(), ally, ctxOf())).toBe(3);
  });
  it('heal 6 sur un allié à 2/12 → 6 (le soin entier est récupérable)', () => {
    const ally = combatant({ wounds: blessuresDeBase(12, 2) });
    expect(opValue(op({ op: 'heal', amount: 6 }), combatant(), ally, ctxOf())).toBe(6);
  });
});

describe('opValue — BUFF de combat = bénéfice marginal (armé > 0, désarmé = 0)', () => {
  const buff = op({ op: 'charMod', characteristic: 'capacite-de-combat', mod: 10 });
  const ref = combatant({ id: 'h', camp: 'groupe', pos: { x: 2, y: 0 } });
  it('subject ARMÉ → +10 CC améliore l’EV d’attaque → > 0', () => {
    expect(opValue(buff, combatant(), combatant({ id: 's', weapons: [MELEE] }), ctxOf(ref))).toBeGreaterThan(0);
  });
  it('subject SANS arme → aucune attaque à améliorer → 0', () => {
    expect(opValue(buff, combatant(), combatant({ id: 's', weapons: [] }), ctxOf(ref))).toBe(0);
  });
  it('charMod NÉGATIF (débuff) sur un ennemi → valeur de contrôle > 0 (magnitude)', () => {
    expect(opValue(op({ op: 'charMod', characteristic: 'capacite-de-combat', mod: -20 }), combatant(), combatant({ id: 'h', weapons: [MELEE] }), ctxOf())).toBeGreaterThan(0);
  });
});

describe('opValue — CONTRÔLE (condition) = ce que la donnée de l’État fait', () => {
  it('un État qui prend l’Action vaut les coups que sa cible ne donne plus, rien contre qui n’en donne pas', () => {
    const controle = op({ op: 'condition', id: { id: CONTROLE } });
    const armee = combatant({ id: 'h', camp: 'groupe', weapons: [MELEE] });
    expect(opValue(controle, combatant(), armee, ctxOf())).toBeCloseTo(3 * expectedDamage(armee, combatant(), MELEE, { kind: 'melee' }, CAT), 10);
    expect(opValue(controle, combatant(), combatant({ id: 'h', camp: 'groupe' }), ctxOf())).toBe(0);
  });
  it('un État CONNU sans mécanique ne vaut rien ; un id hors du registre lève (#1463 LD.1)', () => {
    expect(opValue(op({ op: 'condition', id: { id: MINEUR } }), combatant(), combatant({ id: 'h', camp: 'groupe', weapons: [MELEE] }), ctxOf())).toBe(0);
    expect(() => opValue(op({ op: 'condition', id: { id: 'id-hors-registre' } }), combatant(), combatant({ id: 'h' }), ctxOf())).toThrow(t('etats.inconnu', { id: 'id-hors-registre' }));
  });
});

describe('opValue — INVOCATION', () => {
  it('summon ALLIÉ → > 0 (vaut la créature invoquée)', () => {
    expect(opValue(op({ op: 'summon', creature: { id: PERSONNAGE_DE_SCENE }, count: 1, camp: 'lanceur' }), combatant(), combatant(), ctxOf())).toBeGreaterThan(6);
  });
  it('summon HORS DE CONTRÔLE (camp adverse, démon non lié) → 0 pour le lanceur', () => {
    expect(opValue(op({ op: 'summon', creature: { id: 'hors-de-controle-du-score' }, count: 1, camp: 'adverse' }), combatant(), combatant(), ctxOf())).toBe(0);
  });
  it('summon à réf IRRÉSOLUBLE → le proxy borné (6 par créature), sans lever (#2097)', () => {
    expect(opValue(op({ op: 'summon', creature: { id: 'creature-absente' }, count: 2, camp: 'lanceur' }), combatant(), combatant(), ctxOf())).toBe(12);
  });
});

describe('spellActionValue — la valeur réelle de tout effet, sur une seule échelle (#5042)', () => {
  const sortDe = (ops: readonly GameOp[], over: Partial<SpellData> = {}): SpellData => ({
    id: idDeFixtureSousCatalogue('spell', 'effets-du-score', undefined, CAT), type: 'spells', label: 'Effets du score', famille: 'arcane', ecole: 'fixture',
    subType: null, cn: 0, range: null, target: null, duration: null, desc: '', source: SOURCE,
    effects: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [...ops] } } satisfies Flow as SpellData['effects'], ...over,
  });
  const arme = (id: string, camp: Combatant['camp'], over: Partial<Combatant> = {}) => combatant({ id, camp, weapons: [MELEE], ...over });
  const valeur = (ops: readonly GameOp[], subject: Combatant, over: Partial<SpellData> = {}, caster = arme('lanceur', 'groupe'), refEnemy = arme('adverse', 'ennemis')): number =>
    spellActionValue(caster, sortDe(ops, over), { kind: 'unit', subject }, { ...ctxOf(refEnemy), landProb: 1 });
  const allie = () => arme('allie', 'groupe');
  const FORCE = { op: 'charMod', characteristic: 'force', mod: 20 } satisfies GameOp;
  const COMBAT = { op: 'charMod', characteristic: 'capacite-de-combat', mod: 20 } satisfies GameOp;

  it('un sort sans effet pendant un combat vaut 0', () => {
    expect(valeur([{ op: 'narrative', texte: 'Une odeur de rose.' }, { op: 'noHunger' }], allie())).toBe(0);
  });
  it('une armure et une meilleure défense valent contre un adversaire armé, rien contre un adversaire désarmé', () => {
    const armure = { op: 'ap', amount: 3 } satisfies GameOp;
    const esquive = { op: 'charMod', characteristic: 'agilite', mod: 30 } satisfies GameOp;
    for (const garde of [armure, esquive]) {
      expect(valeur([garde], allie())).toBeGreaterThan(0);
      expect(valeur([garde], allie(), {}, undefined, combatant({ id: 'adverse' }))).toBe(0);
    }
  });
  it('« Sur la défensive » baisse le coup attendu', () => {
    const coup = (cible: Combatant) => expectedDamage(arme('adverse', 'ennemis'), cible, MELEE, { kind: 'melee' }, CAT);
    expect(coup({ ...allie(), defensiveStance: { id: 'corps-a-corps' } })).toBeLessThan(coup(allie()));
  });
  it('les effets d’un sort se jouent ensemble : toucher plus souvent et frapper plus fort valent plus que leur somme', () => {
    expect(valeur([FORCE, COMBAT], allie())).toBeGreaterThan(valeur([FORCE], allie()) + valeur([COMBAT], allie()));
  });
  it('un renfort coûte sur un adversaire, un mal coûte sur les siens', () => {
    const adverse = () => arme('adverse', 'ennemis');
    const mal = { op: 'charMod', characteristic: 'capacite-de-combat', mod: -20 } satisfies GameOp;
    expect(valeur([COMBAT], allie())).toBeGreaterThan(0);
    expect(valeur([COMBAT], adverse())).toBeLessThan(0);
    expect(valeur([mal], adverse())).toBeGreaterThan(0);
    expect(valeur([mal], allie())).toBeLessThan(0);
  });
  it('un passif que l’effet fait porter compte sur la fiche', () => {
    const passif = { op: 'tantQue', when: { kind: 'compare', subject: { who: 'target', characteristic: 'force' }, op: '>', value: 0 }, passive: [{ op: 'bonusMod', characteristic: 'force', amount: 2 }] } satisfies GameOp;
    expect(valeur([passif], allie())).toBeGreaterThan(0);
  });
  it('une sauvegarde de Trait baisse le coup attendu', () => {
    const coup = (value: number) => expectedDamage(arme('adverse', 'ennemis'), { ...allie(), traits: [{ id: 'protection', value }] }, MELEE, { kind: 'melee' }, CAT);
    expect(coup(6)).toBeCloseTo(coup(11) / 2, 10);
  });
  it('un effet vaut le temps qu’il dure', () => {
    const [un, trois] = [1, 3].map((value) => valeur([COMBAT], allie(), { duration: { kind: 'rounds', value } }));
    expect(trois).toBeCloseTo(3 * un!, 10);
  });
  it('la mesure laisse l’auteur et sa cible tels quels', () => {
    const [caster, cible, adverse] = [arme('lanceur', 'groupe', { wounds: blessuresDeBase(12, 5) }), arme('cible', 'ennemis'), arme('adverse', 'ennemis')];
    const avant = structuredClone([caster, cible, adverse]);
    const ops: GameOp[] = [FORCE, { op: 'disarm' }, { op: 'condition', id: { id: CONTROLE } }, { op: 'loseTurn' }, { op: 'healCaster', amount: 4 }, { op: 'lifeSteal', num: 1, den: 2 }];
    expect(valeur(ops, cible, {}, caster, adverse)).not.toBe(0);
    expect([caster, cible, adverse]).toEqual(avant);
  });
});

describe('oppositionDiscount — Sorts de Contact / résistés (LDB 46 l.106-108)', () => {
  const caster = () => combatant({ characteristics: { 'capacite-de-combat': 40, 'capacite-de-tir': 40, force: 40, endurance: 40, initiative: 40, agilite: 40, dexterite: 40, intelligence: 40, 'force-mentale': 40, sociabilite: 40 } });
  const target = () => combatant({ id: 'h', characteristics: { 'capacite-de-combat': 40, 'capacite-de-tir': 40, force: 40, endurance: 40, initiative: 40, agilite: 40, dexterite: 40, intelligence: 40, 'force-mentale': 40, sociabilite: 40 } });
  const spell = (opposed?: SpellData['opposed']): SpellData => ({ id: idDeFixtureSousCatalogue('spell', 'opposition-du-score', undefined, CAT), type: 'spells', label: 'Sort', ecole: 'sort', subType: null, famille: 'arcane', cn: 0, range: null, target: null, duration: null, desc: '', opposed, source: SOURCE });

  const contact = (opposed?: SpellData['opposed']): SpellData => ({ ...spell(opposed), range: { kind: 'touch' } });
  it('Sort de Contact sur un adversaire → une chance sur deux à valeurs égales, et moitié moins s’il résiste aussi', () => {
    const adverse = { ...target(), camp: 'ennemis' as const };
    expect(oppositionDiscount(contact(), { ...caster(), camp: 'groupe' }, adverse, CAT)).toBe(0.5);
    expect(oppositionDiscount(contact({ characteristic: 'force-mentale' }), { ...caster(), camp: 'groupe' }, adverse, CAT)).toBe(0.25);
  });
  it('Sort résisté → 0.5', () => {
    expect(oppositionDiscount(spell({ characteristic: 'force-mentale' }), caster(), target(), CAT)).toBe(0.5);
  });
  it('Sort NON opposé → ×1 (passe à coup sûr)', () => {
    expect(oppositionDiscount(spell(undefined), caster(), target(), CAT)).toBe(1);
  });
});

/**
 * MONOTONIE DU SCORING — `hitProbability` est la grandeur par où l'IA ÉVALUE le vrai jet
 * (`combatValue + combineMods`). Aucune garde ne l'observait : un changement de règle de combinaison
 * déplaçait ses probabilités en silence (mesuré : 0,20 → 0,10 à 4 pions Exténué, l'espérance de
 * dégâts divisée par deux). Ici la marche est EXIGÉE, pion par pion : chaque État coûte ses 10 points
 * de cible (`LDB 16 l.11`), jamais absorbés par le plafond des Difficultés (`LDB 14 l.48/93`).
 */
describe('hitProbability — chaque pion d’État coûte sa marche à l’IA (CC 40, monotone)', () => {
  const cible = () => combatant({ id: 'B', camp: 'groupe', pos: { x: 1, y: 0 } });
  const use = (pions: number) => combatant({ id: 'A', pos: { x: 0, y: 0 }, weapons: [MELEE], ...(pions ? { conditions: [{ id: 'extenue', value: pions }] } : {}) } as Partial<Combatant>);

  it('0 à 5 pions Exténué : 0,40 → 0,05 par marches de 0,10 (plancher 5 %)', () => {
    const p = [0, 1, 2, 3, 4, 5].map((n) => hitProbability(use(n), cible(), MELEE, { kind: 'melee' }, CAT));
    expect(p).toEqual([0.4, 0.3, 0.2, 0.1, 0.05, 0.05]);
    // Non-vacuité : la série doit VRAIMENT décroître (une grandeur constante passerait toute
    // comparaison « ≤ » sans rien prouver), et le 4ᵉ pion doit peser (le plafond l'aurait mangé).
    expect(p[0]).toBeGreaterThan(p[5]);
    for (let i = 1; i < 4; i++) expect(p[i - 1]! - p[i]!).toBeCloseTo(0.1, 10);
  });
});

describe('blessuresDeLIncident — ce que l’Incident de Tir coûte au tireur (LDB 14 l.34)', () => {
  const poudre = (coeur: '4e' | '5e') => composer({
    ...bibliothequeDe(CAT), 'oups.json': OUPS_DE_TEST,
    'weaponGroups.json': [{ id: 'poudre-noire', type: 'weaponGroups', label: 'Poudre noire', source: SOURCE, kind: 'weapon', combat: 'distance', poudre: true }],
  }, { regles: {}, coeur });
  const pistolet: Weapon = { label: 'Pistolet', type: 'distance', damage: { plusBF: false, flat: 9 }, qualities: [], subType: 'poudre-noire', range: 20 };
  const cible = () => combatant({ id: 'B', camp: 'groupe', pos: { x: 1, y: 0 } });
  const cout = (tireur: Combatant, arme: Weapon, kind: 'melee' | 'distance' = 'distance', coeur: '4e' | '5e' = '4e') => blessuresDeLIncident(tireur, cible(), arme, { kind }, poudre(coeur));

  it('les doubles pairs ratés à 40 (44, 66, 88, 00) explosent à leurs unités, moins l’Endurance', () => {
    expect(cout(combatant(), pistolet)).toBeCloseTo((9 + 11 + 13 + 5) / 100, 10);
  });
  it('un tireur sûr de son coup ne craint plus que le 00', () => {
    const sur = combatant(); sur.characteristics['capacite-de-tir'] = 95;
    expect(cout(sur, pistolet)).toBeCloseTo(5 / 100, 10);
  });
  it('l’incident qui se tire sur sa table pèse la part de ses rangées qui explosent (CRB 036 l.102)', () => {
    expect(cout(combatant(), pistolet, 'distance', '5e')).toBeCloseTo(2 * (2 / 10) * 5 / 100, 10);
  });
  it('ni une arme sans poudre ni une frappe de mêlée ne coûtent rien', () => {
    expect([cout(combatant(), { ...pistolet, subType: undefined }), cout(combatant(), pistolet, 'melee')]).toEqual([0, 0]);
  });
});

describe('hitProbability — les modificateurs de DR de l’attaque, au cœur 5e (CRB 036 l.170 ; CRB 024 l.58-63)', () => {
  it('la main secondaire (−2 DR) baisse la probabilité de toucher', () => {
    const cible = combatant({ id: 'B', camp: 'groupe', pos: { x: 1, y: 0 } });
    const avec = (hand: 'main' | 'secondaire') => hitProbability(combatant({ id: 'A' }), cible, { ...MELEE, hand, hands: 1 } as Weapon, { kind: 'melee' }, CAT_5E);
    expect(attackModifiers(combatant({ id: 'A' }), cible, { ...MELEE, hand: 'secondaire', hands: 1 } as Weapon, { kind: 'melee' }, CAT_5E).modsDR.map((l) => l.dr)).toEqual([-2]);
    expect(avec('secondaire')).toBeLessThan(avec('main'));
  });
});

it('le tour perdu par le clone nomme la manœuvre et laisse la fiche simulée intacte', () => {
  const c = combattantDeTest({ id: 'simule' });
  const source = { kind: 'manoeuvre' as const, id: 'manoeuvre-de-la-fixture-5876' };
  const clone = cloneSousLesOps(c, [{ op: 'loseTurn', what: 'action' }], source, CAT);
  expect(clone.loseNextAction).toEqual({ ...source, cause: 'perdue' });
  expect(c.loseNextAction).toBeUndefined();
});

// #5900
it('le clone porte l’effet d’horloge d’une op, sans l’heure de la partie', () => {
  const clone = cloneSousLesOps(combattantDeTest({ id: 'simule' }), [{ op: 'charMod', characteristic: 'force', mod: 10, durationHours: 1 }], undefined, CAT);
  expect(clone.activeEffects?.map((e) => e.duration)).toEqual([{ scale: 'clock', until: 60 }]);
});

it('la valeur du sort et le signe de son armure suivent la règle du catalogue passé au score', () => {
  const sous = (valeur: number) => catalogueDeTest({ ...livreDe(CAT), regles: { 'combat-plafond-malus-difficulte': valeur } });
  const a = sous(2), b = sous(8), c = sous(5);
  const armure = { op: 'ap', amount: { sum: [{ rule: 'combat-plafond-malus-difficulte' }, -5] } } satisfies GameOp;
  const sort: SpellData = {
    id: idDeFixtureSousCatalogue('spell', 'armure-du-score', undefined, CAT), type: 'spells', label: 'Armure du score',
    famille: 'arcane', ecole: 'fixture', subType: null, cn: 0, range: null, target: null, duration: null, desc: '', source: SOURCE,
    effects: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [armure] } },
  };
  const caster = combatant({ id: 'lanceur', camp: 'groupe' });
  const subject = combatant({ id: 'allie', camp: 'groupe', armour: { tete: 0, brasG: 0, brasD: 0, corps: 1, jambeG: 0, jambeD: 0 } });
  const avant = catalogueBranche();
  brancherLeCatalogue(() => c);
  try {
    const scores = [a, b, a].map((catalogue) => [
      Math.sign(opValue(armure, caster, subject, { ...ctxOf(), catalogue })),
      spellIsOffensive(sort, catalogue),
      Math.sign(spellTargetHarm(caster, subject, sort, catalogue)),
      Math.sign(spellActionValue(caster, sort, { kind: 'unit', subject }, { ...ctxOf(), landProb: 1, catalogue })),
    ]);
    expect(scores).toEqual([[1, true, 1, -1], [1, false, 0, 1], [1, true, 1, -1]]);
    expect(catalogueBranche()).toBe(c);
  } finally {
    brancherLeCatalogue(avant ? () => avant : null);
  }
});

it('le clone conserve la limite de pions de son propre catalogue', () => {
  const base = livreDe(CAT);
  const sous = (nonCumulable: boolean) => catalogueDeTest({
    ...base,
    'etats.json': base['etats.json']?.map((etat) => etat.id === CONTROLE ? { ...etat, nonCumulable } : etat),
  });
  const a = sous(false), b = sous(true), c = sous(true);
  const porteur = combattantDeTest({ id: 'porteur-de-test' });
  const pose = { op: 'condition', id: { id: idDeFixtureSousCatalogue('etat', CONTROLE, undefined, a) }, value: 2 } satisfies GameOp;
  const avant = catalogueBranche();
  brancherLeCatalogue(() => c);
  try {
    const pions = [a, b, a].map((cat) => cloneSousLesOps(porteur, [pose], undefined, cat).conditions[0]?.value);
    expect(pions).toEqual([2, 1, 2]);
    expect(porteur.conditions).toEqual([]);
    expect(catalogueBranche()).toBe(c);
  } finally {
    brancherLeCatalogue(avant ? () => avant : null);
  }
});

describe('expectedSpellOutput — Projectile magique (LDB 46 l.104 ; CRB 070 l.31, l.77)', () => {
  it('le DR moyen pèse sur l’espérance au Livre de base, jamais au cœur 5e, faute de DR versé', () => {
    const projectile = { id: idDeFixtureSousCatalogue('spell', 'projectile-du-score', undefined, CAT), type: 'spells', label: 'Projectile', ecole: 'sort', subType: null, famille: 'arcane', cn: 0, range: null, target: null, duration: null, desc: '', source: SOURCE, missile: true, damage: 5 } satisfies SpellData;
    const L = combatant(); // BFM 4
    expect(expectedSpellOutput(L, null, projectile, CAT_5E)).toBe(5 + 4);
    expect(expectedSpellOutput(L, null, projectile, CAT)).toBeGreaterThan(5 + 4);
  });
});

describe('manœuvre contre chacun des adversaires Engagés, `aPortee` (HEPG 30)', () => {
  const debout = (id: string, camp: 'groupe' | 'ennemis', x: number, plus: Partial<Combatant> = {}): Combatant => combattantDeTest({
    id, label: id, camp, pos: { x, y: 0 }, wounds: blessuresDeBase(10),
    weapons: [{ uid: `epee-${id}`, label: 'Épée', type: 'melee', damage: { flat: 4, plusBF: true }, qualities: [], hand: 'main' }], ...plus,
  });
  const vises = (aPortee?: true): string[] => {
    const auteur = debout('auteur', 'ennemis', 0, { engagedWith: ['proche', 'loin'] });
    const combatants = [auteur, debout('proche', 'groupe', 1, { engagedWith: ['auteur'] }), debout('loin', 'groupe', 4, { engagedWith: ['auteur'] })];
    const flow = { kind: 'pourChaque', who: 'engages', ...(aPortee ? { aPortee } : {}), faire: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'wounds', amount: 3 }] } } } as unknown as Flow;
    return issuesDeLaManoeuvre({ effects: [{ on: 'soi', flow }] }, auteur, auteur, 0, CAT, { combatants }).flatMap(({ ops }) => ops.map(({ sujet }) => sujet.id));
  };
  it('l’IA ne compte sous `aPortee` que ceux que son arme atteint', () => expect([vises(), vises(true)]).toEqual([['proche', 'loin'], ['proche']]));
});
