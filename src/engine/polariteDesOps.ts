/**
 * POLARITÉ DES OPS ET DES SORTS, data-driven (jamais un nom) : une op est-elle de Dégâts, bénéfique ou hostile, et un sort
 * est-il hostile (`spellIsOffensive`), et par ce qu'il joue sur sa cible (`sortAttaqueSaCible`). Lue par l'IA (`noyau/monde/aiSpellValue`, `noyau/monde/ai`), le
 * ciblage du joueur (`noyau/targetingModes`) et le Destin avant les Dégâts d'un sort (`noyau/combat/`). CRB 025 l.25 ;
 * #6035 ; #6166
 */
import { ELAN_NUL } from './elan';
import { entreeDe, type Catalogue, type EntreeDuDataset } from '../data/schemas/catalogue/catalogue';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { tableTotale } from '../lib/tableTotale';
import { memoParIdentite } from '../lib/memoParIdentite';
import { CHAR_KEYS, type ArmourPoints, type Combatant } from './types';
import { blessuresPosees } from './characteristics';
import { formulaExpectation, type Formula } from './ops/formules';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { estNomDOpDuMonde, estNomDOpDuNavire, type NomDOpDesHerosVises, type NomDOpDuGroupe, type NomDOpDuNavire } from './famillesDOps';
import { opsContreUnAdversaire } from './marcheDuFlux';
import { spellFlowFor, spellEffectOps, spellOps, type Flow, EMPTY_FLOW, spellOpsVisees, walkFlow } from './flowCore';
import { attaqueSaCible } from './magic';
import type { Relation } from './relations';
import { psychResolution } from './psychology';

type SpellData = EntreeDuDataset<'spells'>;

/** L'adversaire de référence STABLE (carac. moyennes, arme à une main) des estimations sans adversaire connu : le signe d'un
 *  montant ici, le coup donné et le coup reçu que l'IA mesure. */
export const GENERIC_DUMMY = memoParIdentite((cat: Catalogue): Combatant => {
  const sansBlessures: Omit<Combatant, 'wounds'> = {
    id: '__ai-dummy__', label: 'cible', camp: 'ennemis',
    characteristics: tableTotale(CHAR_KEYS, () => 30),
    advantage: ELAN_NUL, conditions: [], weapons: [{ label: 'arme', type: 'melee', damage: { plusBF: true, flat: 4 }, qualities: [] }], armour: {} as ArmourPoints,
    skills: [], talents: [], movement: 4,
  };
  return { ...sansBlessures, wounds: blessuresPosees(sansBlessures, undefined, undefined, cat) };
});

/** Montant d'une op à quantité de base et quantité par DR (`parDR`) : son signe est celui de la quantité posée, une
 *  Formule à son espérance sur la cible neutre. */
function montantSigne(op: { amount: Formula; parDR?: { amount: number } }, cat: Catalogue): number {
  const cible = GENERIC_DUMMY(cat);
  return formulaExpectation(op.amount, cible, cat, cible) + (op.parDR?.amount ?? 0);
}

/** L'issue que donne `o` sert-elle son porteur : une réussite plus haute, l'échec empirât-il avec elle. DSLF 019 l.53 */
const issueFavorable = (o: Extract<GameOp, { op: 'issueDuTest' }>): boolean => o.plancher !== undefined || o.reussite !== undefined;

/** Une op `augmentWeapon` ôte-t-elle à l'arme ses Atouts, ou aggrave-t-elle ses Défauts ? VDM 33 l.96, l.179 */
const degradeLArme = (o: Extract<GameOp, { op: 'augmentWeapon' }>): boolean => o.removeType === 'atout' || o.empirerLesDefauts === true;

/** Les ops d'un COMBATTANT : toutes, hors celles du navire et du monde (`famillesDOps`), que rien ne joue sur lui en combat. */
export type NomDOpDuCombattant = Exclude<GameOp['op'], NomDOpDuNavire | NomDOpDuGroupe | NomDOpDesHerosVises>;
/** `o` s'applique-t-elle à un combattant, ni au navire ni au monde ? */
export const estOpDuCombattant = (o: GameOp): o is Extract<GameOp, { op: NomDOpDuCombattant }> => !estNomDOpDuNavire(o.op) && !estNomDOpDuMonde(o.op);

/** Ce qu'une op fait à qui la subit. `neutre` : ni un mal ni un bien par elle-même, ou selon ce qu'elle porte. */
type Polarite = 'degats' | 'benefique' | 'hostile' | 'neutre';

/** La polarité d'une grandeur bonne à qui la reçoit quand elle est positive. */
const signe = (n: number): Polarite => (n > 0 ? 'benefique' : n < 0 ? 'hostile' : 'neutre');

const toutes = (qualites: readonly { id: string }[] | undefined, polarite: 'atout' | 'defaut', cat: Catalogue): boolean =>
  !!qualites?.every((q) => entreeDe('qualities', q.id, cat)?.polarite === polarite);

/** La polarité de chaque op d'un combattant, lue au signe de son montant quand elle en porte un. Totale : une op neuve sans
 *  polarité ne compile pas. #6023 ; #6035 ; #5042 */
const POLARITE_DES_OPS: { readonly [K in NomDOpDuCombattant]: Polarite | ((op: Extract<GameOp, { op: K }>, cat: Catalogue) => Polarite) } = {
  wounds: 'degats', reduceToZero: 'degats', banish: 'degats',
  arrowWard: 'benefique', inattaquable: 'benefique', attackWardFM: 'benefique', remiseEnPx: 'benefique', avantageCompte: 'benefique', actionSupplementaire: 'benefique', critTwice: 'benefique', martyr: 'benefique',
  suppressPsych: 'benefique', weatherWard: 'benefique', assiseFerme: 'benefique', deathWard: 'benefique', disponibiliteAuTroc: 'benefique', reportDesBlessures: 'benefique',
  conditionWard: 'benefique', sequelleRefusee: 'benefique', ignoreStatePenalties: 'benefique', cureCriticalWound: 'benefique', abregerLaFracture: 'benefique', cureDisease: 'benefique', grantFreeAttack: 'benefique',
  echecDuSortHostile: 'benefique', briseALaPlaceDeLArmure: 'benefique', sentinelle: 'benefique', immunitePsy: 'benefique', peurInspiree: 'benefique', premierEvite: 'benefique', inapercu: 'benefique',
  percer: 'benefique', porteeDeVoix: (op) => (op.facteur < 1 ? 'hostile' : 'benefique'), amplifieLesLumieres: 'neutre', defenseParCaracteristique: 'benefique', porteeDuLien: 'benefique', regardDepuis: 'benefique', parerLesTirs: 'benefique', multiplieLesBlessures: 'benefique', heal: 'benefique', retirerLIvresse: 'benefique', grantNaturalWeapon: 'benefique',
  lifeSteal: 'benefique', removeCondition: 'benefique', healCaster: 'benefique', gainAdvantage: 'benefique', gainFocus: 'benefique', topUpAdvantage: 'benefique', consacrerLeCorps: 'benefique',
  ranimer: 'benefique', preventInfection: 'benefique', convalescenceAbregee: 'benefique', guerisonDuJour: 'benefique', aideMedicale: 'benefique', toilette: 'benefique', nourrir: 'benefique', noBreath: 'benefique',
  noHunger: 'benefique', subsisterAvecPeu: 'benefique', nourriParLeFourrage: 'benefique', competenceALaPlace: 'benefique', nourrirLesSiens: 'benefique',
  endPsych: 'benefique', removePsychTrait: 'benefique', domeWard: 'benefique', issueDeSeance: 'benefique', reserveDeChance: 'benefique', statutDouble: 'benefique', reussiteDOffice: 'benefique',
  disponibilite: 'benefique', statutAuxTests: 'benefique', piecesMaintenues: 'benefique', deplacerLaZone: 'benefique', fermerLeGesteOffert: 'benefique',
  premierCoupAmorti: 'benefique', multiplieLesSorts: 'benefique', imparfaiteMineureIgnoree: 'benefique', dissipeParForceMentale: 'benefique', dissipationSansPortee: 'benefique',
  imposeLeDe: 'benefique', maladresseEvitable: 'benefique', blessuresContreDR: 'benefique', grantCareerSkill: 'benefique', grantCareerTalent: 'benefique', ouvrirDesTalents: 'benefique',
  grantTalent: 'benefique', fuiteSansRiposte: 'benefique', reduceDiseaseDays: 'benefique', suppressSymptom: 'benefique', remedeDeMaladie: 'benefique', giveTrapping: 'benefique',
  castWard: 'benefique', gesteOffert: 'benefique', grantWeapon: 'benefique',
  manoeuvreOfferte: 'benefique', prolongerLEffet: 'benefique', donnerUnOrdre: 'benefique', localisationAbsente: 'benefique', localisationVisee: 'benefique', sensDeLaMagie: 'benefique', penitenceAchevee: 'benefique',
  ouvrageEnCours: 'benefique', magieSure: 'benefique', decalageDeMeteo: 'benefique', decalageDeSite: 'benefique', trouvaillesAuMaximum: 'benefique', coursMajore: 'benefique', determinationAuTestEtendu: 'benefique', drDeFocalisationDouble: 'benefique', relanceTenue: 'benefique',
  breakBlade: 'hostile', detruireLObjet: 'hostile', interruptFocus: 'hostile', quitterLaRencontre: 'hostile', incantationImparfaite: 'hostile', oups: 'hostile', desarconner: 'hostile',
  critiqueFatal: 'hostile', soulever: 'hostile', sansDefense: 'hostile', damageArmour: 'hostile', senseLoss: 'hostile', fracturer: 'hostile', blessureCritique: 'hostile',
  empriseDeLOccupant: 'hostile', sortDeLOccupant: 'hostile', revele: 'hostile', fall: 'hostile', push: 'hostile', armourPierce: 'hostile', condition: 'hostile', objetPerdu: 'hostile',
  kill: 'hostile', damageWornGear: 'hostile', loseTurn: 'hostile', suffocate: 'hostile', deuxJets: 'hostile', psychDevient: 'hostile', reserveFermee: 'hostile', relanceImposee: 'hostile',
  restriction: 'hostile', allegeance: 'hostile', tourImpose: 'hostile', detourneDeLAuteur: 'hostile', regainDeFortune: 'hostile', fortuneCorruptrice: 'hostile', oublierLeSort: 'hostile',
  suppressTalents: 'hostile', deityBan: 'hostile', prayerForAction: 'hostile', frappeEnDernier: 'hostile', exposeDisease: 'hostile', contractDisease: 'hostile', grantSymptom: 'hostile', retirerDuJeu: 'hostile', detournerLeSort: 'hostile',
  aLAutreEnSelle: 'hostile', augmentationsPerdues: 'hostile', difficulteEnversLesFideles: 'hostile', perdreUnAcquis: 'hostile', retraitDiffere: 'hostile',
  plafondDActivites: 'neutre', disarm: 'neutre', handGate: 'neutre', ignoreAnimosity: 'neutre', tenirEnSelle: 'neutre', ralentirLaCharge: 'neutre', removeShipPoste: 'neutre', attackKeyword: 'neutre',
  crewTestMod: 'neutre', endTransform: 'neutre', statusMod: 'neutre', attrMod: 'neutre', critOnRoll: 'neutre', tempsSuspendu: 'neutre', teamCommander: 'neutre', weaponDamageMod: 'neutre',
  weaponRollMod: 'neutre', narrative: 'neutre', corruptionExposure: 'neutre', poserLaSequelle: 'neutre', amputer: 'neutre', guerisonComplete: 'neutre', sinMod: 'neutre', teinter: 'neutre',
  moveScale: 'neutre', maxWeaponHands: 'neutre', moveMod: 'neutre', light: 'neutre', altitude: 'neutre', visionNocturne: 'neutre', visionLointaine: 'neutre',
  traverserLesObstacles: 'neutre', ralentitLAssaut: 'neutre', invisibleJusquAuTir: 'neutre', testInterdit: 'neutre', demasquerLeFaux: 'neutre', serrureDuGraveur: 'neutre', chatieLesProfanateurs: 'neutre', chain: 'neutre',
  teleport: 'neutre', rollMutation: 'neutre', money: 'neutre', rabaisDIntermede: 'neutre', revelerLeDefaut: 'neutre', taillerLObjet: 'neutre', confisquer: 'neutre', ecouler: 'neutre',
  dette: 'neutre', identiteDEmprunt: 'neutre', prixFeint: 'neutre', horsDuMonde: 'neutre', feuDuDecor: 'neutre', reveler: 'neutre', concevoir: 'neutre', jauge: 'neutre', avancerLaCoque: 'neutre', conduire: 'neutre', prendreLaSelle: 'neutre', remonterEnSurface: 'neutre', subirUnProbleme: 'hostile',
  attaquesSubies: 'neutre', spendAdvantage: 'neutre', assistance: 'neutre', grantPsychTrait: 'neutre', removeTrait: 'neutre', lierLaBete: 'neutre', naitreLeFamilier: 'neutre',
  desapprendreLeTrait: 'neutre', offTerrainMod: 'neutre', desertionALaRelache: 'neutre', etatTenace: 'neutre', marcheSousEtat: 'neutre', esquiveInterdite: 'neutre', refusDeServir: 'neutre',
  jetDeTraitDivise: 'neutre', traitSuspendu: 'neutre', charDRBonus: 'neutre', chanceInterdite: 'neutre', competenceDeBase: 'neutre', sortOuvert: 'neutre', retraitParDetermination: 'neutre',
  sansVoix: 'neutre', sonEtouffe: 'neutre', facteurDeTemps: 'neutre', etatRetenu: 'neutre', vivresAssures: 'neutre', leverLEffetDurable: 'neutre', maladresseIgnoree: 'neutre', penalitesDeStatutIgnorees: 'neutre',
  charDamage: 'neutre', copierCaracteristique: 'neutre', testDAgir: 'neutre', mouvementOuAction: 'neutre', ventsSurLesSorts: 'neutre', incomingSpellDRMod: 'neutre', forbidFlee: 'neutre', coupsDetournes: 'neutre', caracteristiqueNulle: 'hostile',
  grantReverseToken: 'neutre', muerLaMaladie: 'neutre', summon: 'neutre', scheduleRespawn: 'neutre', polymorph: 'neutre', incomingAttackMod: 'neutre', incomingTestMod: 'neutre',
  incomingAdvantage: 'neutre', aggravateSymptom: 'neutre', attenuateSymptom: 'neutre', intoxicate: 'neutre', transform: 'neutre', rollTable: 'neutre', perRound: 'neutre', atExpiry: 'neutre',
  effetsDeclenches: 'neutre', aura: 'neutre', delayed: 'neutre', zone: 'neutre', effetDurable: 'neutre', rollThreshold: 'neutre',
  charMod: (op, cat) => signe(montantSigne({ amount: op.mod || (op.plus ?? 0) }, cat)),
  bonusMod: (op) => signe(op.amount),
  testMod: (op, cat) => signe(montantSigne({ amount: op.amount }, cat)),
  ap: (op, cat) => signe(montantSigne({ amount: op.amount }, cat)),
  skillDRBonus: (op, cat) => signe(montantSigne({ amount: op.bonus }, cat)),
  gainResource: (op, cat) => signe(montantSigne(op, cat)),
  corruption: (op, cat) => signe(-montantSigne(op, cat)),
  indiceMod: (op, cat) => signe(montantSigne(op, cat) * (entreeDe('traits', op.trait.id, cat)?.value?.parPoint ?? 0)),
  grantTrait: (op, cat) => (traitNuisible(op.trait.id, cat) ? 'hostile' : 'benefique'),
  skillMod: (op) => signe(op.mod),
  deitySkillMod: (op) => signe(op.mod),
  diseaseTestMod: (op) => signe(op.amount),
  jaugeSurete: (op) => signe(op.amount),
  severiteSubie: (op) => signe(-op.amount),
  mitigateIncoming: (op, cat) => (op.mode === 'degats' ? signe(montantSigne({ amount: op.amount }, cat)) : 'benefique'),
  initiativeContre: (op) => (op.amount > 0 ? 'benefique' : 'neutre'),
  tailleEnForceOpposee: (op) => (op.crans > 0 ? 'benefique' : 'neutre'),
  castingNumberMod: (op) => ((op.modificateur.delta ?? 0) < 0 || (op.modificateur.divide ?? 1) > 1 ? 'benefique' : 'neutre'),
  castPenalty: (op) => (op.blocked || op.maxZeroDR || op.doublesImparfaits !== undefined || op.doublesRates !== undefined ? 'hostile' : signe(op.mod ?? 0)),
  augmentWeapon: (op) => (degradeLArme(op) ? 'hostile' : 'benefique'),
  issueDuTest: (op) => (issueFavorable(op) ? 'benefique' : 'hostile'),
  echecDExposition: (op) => (op.remove ? 'benefique' : 'hostile'),
  paliersDeCharge: (op) => (op.aucun ? 'benefique' : 'hostile'),
  gainMultiplie: (op) => (op.soin ? 'benefique' : 'hostile'),
  dissiper: (op) => (op.spell ? 'neutre' : op.spells === 'hostiles' ? 'benefique' : 'hostile'),
  suspendreLObjet: (op) => (op.origine || op.effetsDurables || op.sequels ? 'benefique' : 'hostile'),
  fouleComptee: (op) => (!op.isole && !op.brutAuxImparfaites ? 'benefique' : 'neutre'),
  freeReroll: (op) => (op.contreLui ? 'hostile' : 'benefique'),
  prendreLePiedDansLEtrier: 'hostile',
  agrandirLeDecor: 'neutre', bruit: 'neutre', fuiteDeCargaison: 'neutre', partagerLesTraitsPsy: 'neutre', phenomene: 'neutre', plafondDeVol: 'neutre', poserLEtatDeLObjet: 'neutre', prendreEnMain: 'neutre',
  transformerLObjet: 'neutre', porteDuDecor: 'neutre', piegeAlentour: 'neutre', poserLEtatDuLieu: 'neutre', meteoImposee: 'neutre', gardeDesCommandements: 'hostile',
  vent: (op) => (op.favorable ? 'benefique' : op.force !== undefined ? 'hostile' : 'neutre'),
  confereDesQualites: (op, cat) => (toutes(op.qualities, 'atout', cat) ? 'benefique' : 'neutre'),
  poserDesQualites: (op, cat) => (op.auChoix === 'atout' || op.auChoix === 'bienfait' || toutes(op.qualities, 'atout', cat) ? 'benefique'
    : op.auChoix === 'defaut' || op.auChoix === 'mefait' || toutes(op.qualities, 'defaut', cat) ? 'hostile' : 'neutre'),
  beginPsych: (op, cat) => (['terreur', 'etendu'].includes(psychResolution(op.psychType.id, cat).mode ?? 'simple') ? 'hostile' : 'neutre'),
  tantQue: (op, cat) => (op.passive.some((o) => opIsHostileControl(o, cat)) ? 'hostile'
    : op.passive.length > 0 && op.passive.every((o) => opIsBeneficial(o, cat)) ? 'benefique' : 'neutre'),
};

/** Le Trait `id` ne vaut-il à son porteur que du mal : parmi ce que ses passifs et ses effets déclenchés lui font, rien n'est un
 *  bienfait et quelque chose est hostile ? VDM 57 l.43 */
function traitNuisible(id: string, cat: Catalogue): boolean {
  const trait = entreeDe('traits', id, cat);
  const siennes = [...trait?.passive ?? [], ...(trait?.effects ?? []).flatMap((e) => (e.on === 'soi' ? spellEffectOps(e.flow) : []))];
  return siennes.some((op) => opIsHostileControl(op, cat)) && !siennes.some((op) => opIsBeneficial(op, cat));
}

function polariteDe(op: GameOp, cat: Catalogue): Polarite {
  if (!estOpDuCombattant(op)) return 'neutre';
  const polarite = POLARITE_DES_OPS[op.op] as Polarite | ((op: GameOp, cat: Catalogue) => Polarite);
  return typeof polarite === 'function' ? polarite(op, cat) : polarite;
}

/** L'op ôte-t-elle des Blessures : ce qui fait d'un sort une attaque ? Une mise à mort s'offre aussi à qui agonise. LDB 48 l.544 */
const oteDesBlessures = (op: GameOp): boolean => estOpDuCombattant(op) && POLARITE_DES_OPS[op.op] === 'degats';

/** Une op est-elle de DÉGÂTS directs, mise à mort comprise ? */
export const opIsDamage = (op: GameOp): boolean => oteDesBlessures(op) || op.op === 'kill';

/** Une op est-elle BÉNÉFIQUE à qui la reçoit ? Sert la polarité d'un sort (`spellAffinity`). #6023 #6035 */
export const opIsBeneficial = (op: GameOp, cat: Catalogue): boolean => polariteDe(op, cat) === 'benefique';

/** Une op est-elle HOSTILE sans dégât direct (État, montant qui dessert, suffocation, maladie, poussée…) ? #6023 #6035 */
export const opIsHostileControl = (op: GameOp, cat: Catalogue = catalogueDuProcessus()): boolean => polariteDe(op, cat) === 'hostile';

/** Polarité d'un sort, DATA-DRIVEN (jamais un nom) : OFFENSIF s'il est un Projectile magique ou un Souffle, OU si ses ops
 *  VISÉES (`opsContreUnAdversaire`) portent une op de DÉGÂT ou de CONTRÔLE hostile sur la cible. Sinon BÉNÉFIQUE
 *  (soin/buff/invocation). Sert l'énumération (cibles ennemies vs alliées) de l'IA. #6035 */
export function spellIsOffensive(spell: Pick<SpellData, 'missile'> & { effects?: Flow; breathAttack?: object }, cat: Catalogue = catalogueDuProcessus()): boolean {
  if (spell.missile === true || spell.breathAttack) return true;
  return opsContreUnAdversaire(spell.effects).some((o) => opIsDamage(o) || opIsHostileControl(o, cat));
}

/** Le sort s'en prend-il à sa cible par ce qu'il joue sur elle au lancer (`spellFlowFor`), hors ce que ses zones feront ensuite à
 *  qui les voit ? CRB 025 l.25 ; ADE II 21 l.477 */
export const sortAttaqueSaCible = (spell: Parameters<typeof spellIsOffensive>[0], cat: Catalogue): boolean =>
  spellIsOffensive({ ...spell, effects: spellFlowFor(spell.effects, 'target') }, cat);

/** Le camp qu'un sort sert à viser. */
export type SpellAffinity = 'ennemi' | 'allie' | 'tout';

/** Côté qu'un sort VISE, DÉRIVÉ de ses effets modélisés (aucun champ manuel) : un sort qui déclare un effet pour
 *  chaque relation au lanceur (opposition gardée `opposed.garde`, ou `si` sur `relation` aux deux branches
 *  porteuses, `effetParRelation`) → 'tout' ; Projectile / Test opposé / Souffle / Attaques en chaîne, ou une op VISÉE
 *  (`spellOpsVisees`) de dégâts → 'ennemi' ; sinon des ops visées hostiles seules → 'ennemi', bénéfiques seules →
 *  'allie' ; mixtes, narratives ou sans op classée → 'tout'. Polarité des ops : les classificateurs signés du moteur (`oteDesBlessures`, `opIsHostileControl`,
 *  `opIsBeneficial`), source unique. #6035 */
export function spellAffinity(spell: SpellData, cat: Catalogue): SpellAffinity {
  if (spell.opposed?.garde || effetParRelation(spell.effects)) return 'tout';
  if (attaqueSaCible(spell) || spell.opposed) return 'ennemi';
  // Attaques en chaîne porte son rebond en op `on:'caster'`, invisible au scan 'target' mais OFFENSIF → ciblage ennemi.
  if (spellOps(spell.effects, 'caster').some((o) => o.op === 'chain')) return 'ennemi';
  const contre = opsContreUnAdversaire(spell.effects);
  if (contre.some(oteDesBlessures)) return 'ennemi';
  const hostile = contre.some((op) => opIsHostileControl(op, cat));
  const benefique = spellOpsVisees(spell.effects, 'target').some((op) => opIsBeneficial(op, cat));
  return hostile === benefique ? 'tout' : hostile ? 'ennemi' : 'allie';
}

const RELATIONS: readonly Relation[] = ['soi', 'allie', 'adversaire'];

/** Le Flow déclare-t-il, par ses `si` sur la `relation` de la cible au lanceur, des ops visées pour un allié ET
 *  pour un adversaire ? Une branche `alors` vaut pour la relation nommée, une branche `sinon` pour les autres. */
function effetParRelation(flow: SpellData['effects']): boolean {
  const couvertes = new Set<Relation>();
  if (flow) walkFlow(flow, (n) => {
    if (n.kind !== 'si' || n.condition.kind !== 'relation' || n.condition.who !== 'target') return;
    const { is } = n.condition;
    const nommee = RELATIONS.find((r) => r === is);
    if (!nommee) return; // camp absolu (`groupe`, `neutre`, `hostile`) : aucune relation au lanceur
    if (spellOpsVisees(n.alors, 'target').length) couvertes.add(nommee);
    if (n.sinon && spellOpsVisees(n.sinon, 'target').length) RELATIONS.filter((r) => r !== nommee).forEach((r) => couvertes.add(r));
  });
  return couvertes.has('allie') && couvertes.has('adversaire');
}

/** Le sort tel que le vit qui se tient dans sa zone : sa lumière, ses passifs, ce qu'elle joue à sa traversée, à chaque Round ou sur qui la voit, son tourbillon et l'arrêt d'une
 *  barrière à deux sens comptent comme des effets à la cible, sur ceux que la zone trie (`who`) ; de même la garde qu'il pose autour de son lanceur (`domeWard`, `arrowWard`). LDB 47 l.354, l.408 ; LDB 48 l.250, l.284, l.556 ; CRB 071 l.177 ; VDM 51 l.136 */
export function sortDansSaZone<S extends Pick<SpellData, 'effects'>>(spell: S): S {
  const vecues = spellOps(spell.effects, 'caster').flatMap((o) => (o.op === 'zone' ? vecuDansLaZone(o) : o.op === 'domeWard' || o.op === 'arrowWard' ? [surUnAutre([o])] : []));
  return vecues.length && spell.effects ? { ...spell, effects: { kind: 'sequence', etapes: [spell.effects, ...vecues] } } : spell;
}

/** `ops` jouées sur la cible, si elle n'est pas le lanceur. */
const surUnAutre = (ops: GameOp[]): Flow => ({ kind: 'si', condition: { kind: 'not', of: { kind: 'relation', who: 'target', is: 'soi' } }, alors: { kind: 'effet', effet: { type: 'ops', on: 'target', ops } } });

/** Ce que joue la zone `o` sur qui s'y tient ; rien d'une zone qui n'y fait rien. */
function vecuDansLaZone(o: Extract<GameOp, { op: 'zone' }>): Flow[] {
  const surLui = (ops: readonly GameOp[]): Flow[] => (ops.length ? [{ kind: 'effet', effet: { type: 'ops', on: 'target', ops: [...ops] } }] : []);
  const retenu = o.barriere?.deuxSens ? surLui([{ op: 'restriction', gating: { movement: 'none' } }])[0] : undefined;
  const { when: si, test } = o.barriere ?? {};
  const arret: Flow | undefined = retenu && test ? { kind: 'test', test, reussite: EMPTY_FLOW, echec: retenu } : retenu;
  // Au lanceur, la clarté compte dans l'abri de sa zone (`abriDeLaZone`).
  const clarte: Flow[] = typeof o.lumiere === 'object' ? [surUnAutre([{ op: 'light', radiusM: o.lumiere.radiusM }])] : [];
  const etapes: Flow[] = [
    ...clarte, ...surLui([...(o.passive ?? []), ...(o.passiveDesPris ?? [])]), ...(o.onCross ? [o.onCross] : []), ...(o.perRound ? [o.perRound] : []), ...(o.quiLaVoit ? [o.quiLaVoit] : []), ...(o.quiLEntend ? [o.quiLEntend] : []), ...(o.vortex?.dirige?.effects ? [o.vortex.dirige.effects] : []),
    ...(o.tourbillon ? surLui([{ op: 'perilDeMer', tourbillon: o.tourbillon }]) : []),
    ...(arret ? [si ? { kind: 'si' as const, condition: si, alors: arret } : arret] : []),
  ];
  if (!etapes.length) return [];
  return o.who ? [{ kind: 'si', condition: o.who, alors: { kind: 'sequence', etapes } }] : etapes;
}
