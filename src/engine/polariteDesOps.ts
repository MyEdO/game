/**
 * POLARITÉ DES OPS ET DES SORTS, data-driven (jamais un nom) : une op est-elle de Dégâts, bénéfique ou hostile, et un sort
 * est-il hostile (`spellIsOffensive`), et par ce qu'il joue sur sa cible (`sortAttaqueSaCible`). Lue par l'IA (`noyau/monde/aiSpellValue`, `noyau/monde/ai`), le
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
import { opsContreUnAdversaire, spellFlowFor, spellOps, type Flow } from './flowCore';
import { psychResolution } from './psychology';

type SpellData = EntreeDuDataset<'spells'>;

/** Cible neutre STABLE (carac. moyennes) des estimations sans cible : le signe d'un montant ici, l'EV d'attaque de l'IA
 *  sans ennemi de référence. */
export const GENERIC_DUMMY = memoParIdentite((cat: Catalogue): Combatant => {
  const sansBlessures: Omit<Combatant, 'wounds'> = {
    id: '__ai-dummy__', label: 'cible', kind: 'ennemi',
    characteristics: tableTotale(CHAR_KEYS, () => 30),
    advantage: ELAN_NUL, conditions: [], weapons: [], armour: {} as ArmourPoints,
    skills: [], talents: [], movement: 4,
  };
  return { ...sansBlessures, wounds: blessuresPosees(sansBlessures, undefined, undefined, cat) };
});

/** Montant d'une op à quantité de base et quantité par DR (`perSL`) : son signe est celui de la quantité posée, une
 *  Formule à son espérance sur la cible neutre. */
function montantSigne(op: { amount: Formula; perSL?: { amount: number } }, cat: Catalogue): number {
  const cible = GENERIC_DUMMY(cat);
  return formulaExpectation(op.amount, cible, cat, cible) + (op.perSL?.amount ?? 0);
}

/** L'issue que donne `o` sert-elle son porteur : une réussite plus haute, l'échec empirât-il avec elle. DSLF 019 l.53 */
const issueFavorable = (o: Extract<GameOp, { op: 'issueDuTest' }>): boolean => o.plancher !== undefined || o.reussite !== undefined;

/** Une op `augmentWeapon` ôte-t-elle à l'arme ses Atouts, ou aggrave-t-elle ses Défauts ? VDM 05 l.326, l.411 */
const degradeLArme = (o: Extract<GameOp, { op: 'augmentWeapon' }>): boolean => o.removeType === 'atout' || o.empirerLesDefauts === true;

/** Une op est-elle de DÉGÂTS directs ? */
export function opIsDamage(op: GameOp): boolean {
  return op.op === 'wounds' || op.op === 'reduceToZero' || op.op === 'banish';
}

/** Une op est-elle BÉNÉFIQUE ? (data-driven, par `op` — pas de nom de sort.) Couvre octrois, soins et toute op
 *  à montant SIGNÉ lue à son signe. Sert le DÉFAUT signé de `opValue` (longue traîne des ops) et la polarité
 *  d'un sort (`spellAffinity`). #6023 #6035 */
export function opIsBeneficial(op: GameOp, cat: Catalogue): boolean {
  switch (op.op) {
    case 'dissiper': return op.sorts === 'hostiles';
    case 'heal': case 'healCaster': case 'cureCriticalWound': case 'cureDisease': case 'remedeDeMaladie': case 'abregerLaFracture':
    case 'reduceDiseaseDays': case 'suppressSymptom': case 'gesteOffert': case 'fermerLeGesteOffert': case 'deplacerLaZone': case 'manoeuvreOfferte': case 'prolongerLEffet': case 'donnerUnOrdre': case 'preventInfection': case 'convalescenceAbregee': case 'guerisonDuJour': case 'aideMedicale': case 'nourrir': case 'removeCondition': case 'endPsych':
    case 'grantTalent': case 'grantTrait': case 'grantWeapon':
    case 'grantNaturalWeapon': case 'gainAdvantage': case 'topUpAdvantage': case 'gainFocus':
    case 'reserveDeChance': case 'critTwice': case 'ignoreStatePenalties': case 'suppressPsych':
    case 'noBreath': case 'noHunger': case 'subsisterAvecPeu': case 'competenceALaPlace': case 'nourriParLeFourrage': case 'nourrirLesSiens': case 'weatherWard': case 'assiseFerme': case 'localisationAbsente': case 'deathWard': case 'ranimer': case 'retirerLIvresse': case 'consacrerLeCorps': case 'conditionWard': case 'castWard': case 'arrowWard':
    case 'domeWard': case 'attackWardFM': case 'avantageCompte': case 'multiplieLesBlessures': case 'parerLesTirs': case 'actionSupplementaire': case 'martyr': case 'giveTrapping':
    case 'lifeSteal': case 'grantFreeAttack': case 'removePsychTrait':
    case 'echecDuSortHostile': case 'briseALaPlaceDeLArmure': case 'immunitePsy': case 'localisationVisee': case 'peurInspiree': case 'piecesMaintenues': case 'premierEvite': case 'sentinelle': case 'inapercu': case 'percer': case 'sensDeLaMagie': case 'regardDepuis':
    case 'grantCareerSkill': case 'grantCareerTalent': case 'fuiteSansRiposte': case 'reportDesBlessures': case 'disponibiliteAuTroc': case 'multiplieLesSorts': case 'imparfaiteMineureIgnoree': case 'dissipeParForceMentale': case 'dissipationSansPortee': case 'imposeLeDe': case 'maladresseEvitable': case 'blessuresContreDR': case 'statutAuxTests': case 'statutDouble': case 'disponibilite': case 'reussiteDOffice': case 'ouvrirDesTalents': case 'remiseEnPx': case 'premierCoupAmorti': case 'issueDeSeance': case 'penitenceAchevee':
    case 'ouvrageEnCours': case 'magieSure': case 'decalageDeMeteo': case 'determinationAuTestEtendu': case 'drDeFocalisationDouble': case 'relanceTenue':
      return true;
    case 'issueDuTest': return issueFavorable(op);
    case 'mitigateIncoming': return op.mode !== 'degats' || typeof op.amount !== 'number' || op.amount > 0;
    case 'augmentWeapon': return !degradeLArme(op);
    case 'tantQue': return op.passive.length > 0 && op.passive.every((o) => opIsBeneficial(o, cat));
    case 'confereDesQualites': return op.qualites.every((q) => entreeDe('qualities', q.id, cat)?.polarite === 'atout');
    case 'poserDesQualites': return op.auChoix === 'atout' || !!op.qualites?.every((q) => entreeDe('qualities', q.id, cat)?.polarite === 'atout');
    case 'castingNumberMod': return (op.modificateur.delta ?? 0) < 0 || (op.modificateur.divide ?? 1) > 1;
    case 'skillDRBonus': return montantSigne({ amount: op.bonus }, cat) > 0;
    case 'indiceMod': return montantSigne(op, cat) * (entreeDe('traits', op.trait.id, cat)?.valeur?.parPoint ?? 0) > 0;
    case 'charMod': return montantSigne({ amount: op.mod }, cat) > 0;
    case 'suspendreLObjet': return !!op.origine;
    case 'fouleComptee': return !op.isole && !op.brutAuxImparfaites;
    case 'freeReroll': return !op.contreLui;
    case 'initiativeContre': return op.amount > 0;
    case 'tailleEnForceOpposee': return op.crans > 0;
    case 'vent': return op.favorable === true;
    case 'severiteSubie': return op.amount < 0;
    case 'paliersDeCharge': return !!op.aucun;
    case 'gainMultiplie': return !!op.soin;
    case 'skillMod': case 'deitySkillMod': return op.mod > 0;
    case 'testMod': return montantSigne({ amount: op.amount }, cat) > 0;
    case 'diseaseTestMod': return op.amount > 0;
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
    case 'beginPsych': {
      const { mode } = psychResolution(op.type.id, cat);
      return mode === 'terreur' || mode === 'etendu';
    }
    case 'corruption': return montantSigne(op, cat) > 0;
    case 'kill': case 'sansDefense':
    case 'suffocate': case 'exposeDisease': case 'contractDisease':
    case 'blessureCritique': case 'fracturer': case 'damageArmour': case 'damageWornGear': case 'objetPerdu': case 'deityBan': case 'prayerForAction': case 'push':
    case 'fall': case 'aLAutreEnSelle': case 'retirerDuJeu': case 'critiqueFatal': case 'soulever': case 'interruptFocus':
    case 'senseLoss': case 'loseTurn': case 'breakBlade': case 'detruireLObjet': case 'desarconner': case 'quitterLaRencontre': case 'armourPierce': case 'suppressTalents': case 'augmentationsPerdues': case 'difficulteEnversLesFideles': case 'frappeEnDernier':
    case 'regainDeFortune': case 'fortuneCorruptrice': case 'oublierLeSort': case 'perdreUnAcquis':
    case 'incantationImparfaite': case 'oups': case 'empriseDeLOccupant': case 'sortDeLOccupant':
    case 'psychDevient': case 'retraitDiffere': case 'reserveFermee': case 'restriction': case 'tourImpose': case 'detourneDeLAuteur': case 'allegeance': case 'revele': case 'deuxJets': case 'relanceImposee':
      return true;
    case 'gainMultiplie': return !op.soin;
    case 'tantQue': return op.passive.some((o) => opIsHostileControl(o, cat));
    case 'echecDExposition': return !op.retire;
    case 'poserDesQualites': return op.auChoix === 'defaut' || !!op.qualites?.every((q) => entreeDe('qualities', q.id, cat)?.polarite === 'defaut');
    case 'severiteSubie': return op.amount > 0;
    case 'dissiper': return op.sorts !== 'hostiles';
    case 'issueDuTest': return !issueFavorable(op);
    case 'augmentWeapon': return degradeLArme(op);
    case 'vent': return op.force !== undefined;
    case 'skillDRBonus': return montantSigne({ amount: op.bonus }, cat) < 0;
    case 'indiceMod': return montantSigne(op, cat) * (entreeDe('traits', op.trait.id, cat)?.valeur?.parPoint ?? 0) < 0;
    case 'charMod': return montantSigne({ amount: op.mod }, cat) < 0;
    case 'suspendreLObjet': return !op.origine;
    case 'freeReroll': return op.contreLui !== undefined;
    case 'paliersDeCharge': return !op.aucun;
    case 'skillMod': case 'deitySkillMod': return op.mod < 0;
    case 'testMod': return montantSigne({ amount: op.amount }, cat) < 0;
    case 'diseaseTestMod': return op.amount < 0;
    case 'mitigateIncoming': return op.mode === 'degats' && montantSigne({ amount: op.amount }, cat) < 0;
    case 'gainResource': return montantSigne(op, cat) < 0;
    case 'ap': return montantSigne({ amount: op.amount }, cat) < 0;
    case 'castPenalty': return (op.mod ?? 0) < 0 || op.blocked === true || op.maxZeroDR === true || op.doublesImparfaits !== undefined || op.doublesRates !== undefined;
    default: return false;
  }
}

/** Polarité d'un sort, DATA-DRIVEN (jamais un nom) : OFFENSIF s'il est un Projectile magique ou un Souffle, OU si ses ops
 *  VISÉES (`opsContreUnAdversaire`) portent une op de DÉGÂT ou de CONTRÔLE hostile sur la cible. Sinon BÉNÉFIQUE
 *  (soin/buff/invocation). Sert l'énumération (cibles ennemies vs alliées) de l'IA. #6035 */
export function spellIsOffensive(spell: Pick<SpellData, 'missile'> & { effects?: Flow; breathAttack?: object }, cat: Catalogue = catalogueDuProcessus()): boolean {
  if (spell.missile === true || spell.breathAttack) return true;
  return opsContreUnAdversaire(spell.effects).some((o) => opIsDamage(o) || opIsHostileControl(o, cat));
}

/** Le sort s'en prend-il à sa cible par ce qu'il joue sur elle au lancer (`spellFlowFor`), hors ce que ses zones feront ensuite à
 *  qui les voit ? CRB 025 l.25 ; ADE II 04 l.479 */
export const sortAttaqueSaCible = (spell: Parameters<typeof spellIsOffensive>[0], cat: Catalogue): boolean =>
  spellIsOffensive({ ...spell, effects: spellFlowFor(spell.effects, 'target') }, cat);

/** Le sort tel que le vit qui se tient dans sa zone : ses passifs, ce qu'elle joue à sa traversée, à chaque Round ou sur qui la voit compte
 *  comme un effet à la cible. Une zone qui trie qui elle gêne (`barriere`, `qui`) n'y ajoute rien. LDB 48 l.252, l.286 ; CRB 071 l.177 ; VDM 08 l.374 */
export function sortDansSaZone<S extends Pick<SpellData, 'effects'>>(spell: S): S {
  const zones = spellOps(spell.effects, 'caster').flatMap((o) => (o.op === 'zone' && !o.barriere && !o.qui ? [o] : []));
  const ops = zones.flatMap((o) => [...spellOps(o.onCross, 'target'), ...(o.passive ?? []), ...(o.passiveDesPris ?? []), ...spellOps(o.perRound, 'target')]);
  const vues = zones.flatMap((o) => o.quiLaVoit ?? []);
  if (!(ops.length || vues.length) || !spell.effects) return spell;
  return { ...spell, effects: { kind: 'sequence', etapes: [spell.effects, ...(ops.length ? [{ kind: 'effet' as const, effet: { type: 'ops' as const, on: 'target' as const, ops } }] : []), ...vues] } };
}
