/**
 * POLARITÉ DES OPS ET DES SORTS, data-driven (jamais un nom) : une op est-elle de Dégâts, bénéfique ou hostile, et un sort
 * est-il une attaque contre sa cible (`spellIsOffensive`). Lue par l'IA (`noyau/monde/aiSpellValue`, `noyau/monde/ai`), le
 * ciblage du joueur (`noyau/targetingModes`) et le Destin avant les Dégâts d'un sort (`noyau/combatFlow`). CRB 025 l.25 ;
 * #6035 ; #6166
 */
import { ELAN_NUL } from './elan';
import { entreeDe, type Catalogue, type EntreeDuDataset } from '../data/schemas/catalogue/catalogue';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { tableTotale } from '../lib/tableTotale';
import { memoParIdentite } from '../lib/memoParIdentite';
import { CHAR_KEYS, type ArmourPoints, type Combatant } from './types';
import { blessuresPosees } from './characteristics';
import { formulaExpectation, type Formula, type GameOp } from './ops';
import { spellOpsVisees } from './flowCore';
import { psychResolution } from './psychology';

type SpellData = EntreeDuDataset<'spells'>;

/** Cible neutre STABLE (carac. moyennes) des estimations sans cible : le signe d'un montant ici, l'EV d'attaque de l'IA
 *  sans ennemi de référence. */
const DUMMY_SANS_BLESSURES: Omit<Combatant, 'wounds'> = {
  id: '__ai-dummy__', label: 'cible', kind: 'ennemi',
  characteristics: tableTotale(CHAR_KEYS, () => 30),
  advantage: ELAN_NUL, conditions: [], weapons: [], armour: {} as ArmourPoints,
  skills: [], talents: [], movement: 4,
};
export const GENERIC_DUMMY = memoParIdentite((cat: Catalogue): Combatant => ({
  ...DUMMY_SANS_BLESSURES, wounds: blessuresPosees(DUMMY_SANS_BLESSURES, undefined, undefined, cat),
}));

/** Montant d'une op à quantité de base et quantité par DR (`perSL`) : son signe est celui de la quantité posée, une
 *  Formule à son espérance sur la cible neutre. */
function montantSigne(op: { amount: Formula; perSL?: { amount: number } }, cat: Catalogue): number {
  const cible = GENERIC_DUMMY(cat);
  return formulaExpectation(op.amount, cible, cat, cible) + (op.perSL?.amount ?? 0);
}

/** Une op est-elle de DÉGÂTS directs ? */
export function opIsDamage(op: GameOp): boolean {
  return op.op === 'wounds' || op.op === 'reduceToZero' || op.op === 'banish';
}

/** Une op est-elle BÉNÉFIQUE ? (data-driven, par `op` — pas de nom de sort.) Couvre octrois, soins et toute op
 *  à montant SIGNÉ lue à son signe. Sert le DÉFAUT signé de `opValue` (longue traîne des ops) et la polarité
 *  d'un sort (`spellAffinity`). #6023 #6035 */
export function opIsBeneficial(op: GameOp, cat: Catalogue): boolean {
  switch (op.op) {
    case 'heal': case 'healCaster': case 'cureCriticalWound': case 'cureDisease': case 'abregerLaFracture': case 'dissiperLesMalefices':
    case 'reduceDiseaseDays': case 'suppressSymptom': case 'suspendreLObjet': case 'rachat': case 'fermerLeRachat': case 'preventInfection': case 'aideMedicale': case 'nourrir': case 'removeCondition': case 'endPsych':
    case 'grantTalent': case 'grantTrait': case 'augmentWeapon': case 'grantWeapon':
    case 'grantNaturalWeapon': case 'gainAdvantage': case 'topUpAdvantage':
    case 'freeReroll': case 'critTwice': case 'ignoreStatePenalties': case 'suppressPsych':
    case 'noBreath': case 'noHunger': case 'subsisterAvecPeu': case 'competenceALaPlace': case 'nourriParLeFourrage': case 'nourrirLesSiens': case 'weatherWard': case 'assiseFerme': case 'deathWard': case 'conditionWard': case 'castWard': case 'arrowWard':
    case 'domeWard': case 'attackWardFM': case 'avantageCompte': case 'multiplieLesBlessures': case 'parerLesTirs': case 'actionSupplementaire': case 'martyr': case 'giveTrapping':
    case 'lifeSteal': case 'grantFreeAttack': case 'mitigateIncoming': case 'removePsychTrait':
    case 'echecDuSortHostile': case 'briseALaPlaceDeLArmure': case 'immunitePsy': case 'peurInspiree': case 'piecesMaintenues': case 'premierEvite': case 'sentinelle':
    case 'grantCareerSkill': case 'grantCareerTalent': case 'multiplieLesSorts': case 'imparfaiteMineureIgnoree': case 'blessuresContreDR': case 'statutAuxTests': case 'ouvrirDesTalents': case 'premierCoupAmorti':
      return true;
    case 'poserDesQualites': return op.auChoix === 'atout' || !!op.qualites?.every((q) => entreeDe('qualities', q.id, cat)?.polarite === 'atout');
    case 'castingNumberMod': return (op.modificateur.delta ?? 0) < 0 || (op.modificateur.divide ?? 1) > 1;
    case 'skillDRBonus': return montantSigne({ amount: op.bonus }, cat) > 0;
    case 'indiceMod': return montantSigne(op, cat) * (entreeDe('traits', op.trait.id, cat)?.valeur?.parPoint ?? 0) > 0;
    case 'charMod': return op.mod > 0;
    case 'tailleEnForceOpposee': return op.crans > 0;
    case 'skillMod': case 'deitySkillMod': return op.mod > 0;
    case 'testMod': case 'diseaseTestMod': return op.amount > 0;
    case 'gainResource': return montantSigne(op, cat) > 0;
    case 'corruption': return montantSigne(op, cat) < 0;
    case 'ap': return montantSigne({ amount: op.amount }, cat) > 0;
    case 'echecDExposition': return op.retire === true;
    case 'castPenalty': return (op.mod ?? 0) > 0 && !op.blocked && !op.maxZeroDR;
    default: return false;
  }
}

/** Une op est-elle HOSTILE sans dégât direct ? (État, op à montant SIGNÉ lue à son signe, suffocation,
 *  maladie, poussée…). Les dégâts (`opIsDamage`) sont exclus ici. #6023 #6035 */
export function opIsHostileControl(op: GameOp, cat: Catalogue = catalogueDuProcessus()): boolean {
  switch (op.op) {
    case 'condition': return true;
    case 'beginPsych': return psychResolution(op.type.id, cat).mode === 'terreur';
    case 'corruption': return montantSigne(op, cat) > 0;
    case 'suffocate': case 'exposeDisease': case 'contractDisease':
    case 'blessureCritique': case 'fracturer': case 'damageArmour': case 'damageWornGear': case 'deityBan': case 'prayerForAction': case 'push':
    case 'senseLoss': case 'loseTurn': case 'breakBlade': case 'armourPierce': case 'suppressTalents': case 'incantationImparfaite': case 'oups': case 'empriseDeLOccupant': case 'sortDeLOccupant':
    case 'psychDevient': case 'gainMultiplie': case 'reserveFermee': case 'detourneDuLanceur':
      return true;
    case 'echecDExposition': return !op.retire;
    case 'poserDesQualites': return op.auChoix === 'defaut' || !!op.qualites?.every((q) => entreeDe('qualities', q.id, cat)?.polarite === 'defaut');
    case 'severiteSubie': return op.amount > 0;
    case 'skillDRBonus': return montantSigne({ amount: op.bonus }, cat) < 0;
    case 'indiceMod': return montantSigne(op, cat) * (entreeDe('traits', op.trait.id, cat)?.valeur?.parPoint ?? 0) < 0;
    case 'charMod': return op.mod < 0;
    case 'skillMod': case 'deitySkillMod': return op.mod < 0;
    case 'testMod': case 'diseaseTestMod': return op.amount < 0;
    case 'gainResource': return montantSigne(op, cat) < 0;
    case 'ap': return montantSigne({ amount: op.amount }, cat) < 0;
    case 'castPenalty': return (op.mod ?? 0) < 0 || op.blocked === true || op.maxZeroDR === true;
    default: return false;
  }
}

/** Polarité d'un sort, DATA-DRIVEN (jamais un nom) : OFFENSIF s'il est un Projectile magique OU si ses ops
 *  VISÉES (`spellOpsVisees`) portent une op de DÉGÂT ou de CONTRÔLE hostile sur la cible. Sinon BÉNÉFIQUE
 *  (soin/buff/invocation). Sert l'énumération (cibles ennemies vs alliées) de l'IA. #6035 */
export function spellIsOffensive(spell: SpellData, cat: Catalogue = catalogueDuProcessus()): boolean {
  if (spell.missile === true) return true;
  return spellOpsVisees(spell.effects, 'target').some((o) => opIsDamage(o) || opIsHostileControl(o, cat));
}
