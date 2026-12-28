/**
 * LE COUP OPPOSÉ : la défense que joue une étape de la cascade (`CascadeStepMeta.defense`), son arme de parade, sa Compétence
 * substituée, et l'issue qu'elle donne au coup contre le jet d'attaque figé. Rien ici ne tire de dé hors du rejet d'un jet
 * figé (`rejeter`). LDB 13 l.123, l.161-167 ; LDB 12 l.160
 */
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { catalogueDu } from '../../engine/catalogueDu';
import {
  attackTestOf,
  attaqueSansOpposition,
  defaultParryWeapon,
  defenseTestOf,
  finishMelee,
  finishRanged,
  hydrateAttackTR,
  porteeDuTir,
  rederivePassiveAttack,
  substitutionJetee,
  tueDOffice,
  type AttackResult,
  type SubstitutionJetee,
} from '../../engine/combat';
import { reglesIgnorees } from '../../engine/combatFeatures/dispatch';
import { porteeDeTir } from '../../engine/items/munitions';
import type { TestDesigne } from '../../engine/skills';
import { bumpSL, cibleDe, estJete, jeterLeTest, relancer, sommeDesDRComptes, type JetDeTest, type JetPose, type TestResult } from '../../engine/tests';
import { sommeDesModificateursDR, type Combatant, type Weapon } from '../../engine/types';
import { sceneMetresPerTile } from '../../geometry/grid';
import { garanti } from '../../lib/garanti';
import { defenseDuPilote } from '../airVoyageFlow';
import { battleRng } from '../battleRng';
import { etapesDeLaFenetre, idDeLEtapeEnValidation } from '../cascade';
import type { Jeu } from '../etat';
import { designeGaranti } from '../ligneDeJet';
import type { CatalogueDeLaPartie } from '../machinerieDuNoyau';
import { porteurParId } from '../monde/combatants';
import { objetDuNarratif } from '../monde/resolveursDuNarratif';
import type { PendingAttack } from '../pendings/attaque';
import type { CascadeStep } from '../pendings/cascade';
import type { DefenseDue, DefenseEnCours } from '../pendings/defense';
import { provenanceDuCoup } from '../planDeNavire';
import { bouclierDuBinomeEnJeu } from './surnombre';

type Partie = Jeu & Partial<CatalogueDeLaPartie>;
type LectureDuCoup = Pick<Jeu, 'scene' | 'battle' | 'facing' | 'campaignNarratif'> & Partial<CatalogueDeLaPartie>;

/** L'étape qui joue une défense, à jouer ou jetée, que rien n'a validée : dans la séquence ouverte, une séquence parquée, ou
 *  poussée par l'étape en cours de validation. Celle-ci ne l'est plus : son coup se porte. */
export function etapeDeLaDefense(s: Pick<Jeu, 'pendingCascade' | 'suspendedCascades'>): CascadeStep | null {
  const { pendingCascade, suspendedCascades } = s;
  const validee = idDeLEtapeEnValidation();
  const aJouer = [
    ...(pendingCascade ? pendingCascade.participants.slice(pendingCascade.cursor) : []),
    ...etapesDeLaFenetre(),
    ...suspendedCascades.flatMap((pc) => pc.participants.slice(pc.cursor)),
  ];
  return aJouer.find((st) => st.meta?.defense && !st.committed && st.id !== validee) ?? null;
}

/** La défense en cours (`etapeDeLaDefense`), lue de son étape ; `null` : aucune. PUR. */
export function defenseEnCours(s: Partie): DefenseEnCours | null {
  const etape = etapeDeLaDefense(s);
  return etape && defenseDeLEtape(s, etape);
}

/** La défense que joue l'étape `step`, son jet et l'issue du coup dérivés de lui. PUR. */
export function defenseDeLEtape(s: Partie, step: CascadeStep): DefenseEnCours {
  const due = garanti(step.meta?.defense, step.id, 'défense de l’étape');
  const { relanceImposee, rerolled, forcee, fixed } = step;
  const def = jetDuCoup(step, catalogueDu(s));
  const [attaquant, jeteur] = [porteurParId(s, due.attackerId), porteurParId(s, due.defenderId)];
  const en: DefenseEnCours = {
    ...due, etapeId: step.id, def, result: null,
    ...(relanceImposee ? { relanceImposee } : {}), ...(rerolled ? { rerolled } : {}), ...(forcee ? { forcee } : {}), ...(fixed ? { fixed } : {}),
  };
  if (!attaquant || !jeteur) return en;
  if (def) return { ...en, result: coupOppose(s, attaquant, jeteur, en, def, sommeDesDRComptes(def, step.modsDR)) };
  return due.sansOpposition ? { ...en, result: coupNonOppose(s, attaquant, jeteur, due) } : en;
}

/** Le Test qu'a jeté l'étape `step`, tel que le Test opposé d'un coup le reçoit : sans les DR que ses `modsDR` y ajoutent, à sa
 *  valeur nue ; `null` sans jet. LDB 12 l.160 ; CRB 024 l.58-63 */
export function jetDuCoup({ result, base, modsDR, decidee }: Pick<CascadeStep, 'result' | 'base' | 'modsDR' | 'decidee'>, cat: Catalogue): TestResult | null {
  return estJete(result) ? { ...hydrateAttackTR({ ...result, nue: base, modsDR }, cat), ...(decidee ? { dOffice: true as const } : {}) } : null;
}

/** Arme avec laquelle cette Défense pare : la DÉCLARÉE (réglage `cascade.armeDeParade`), sinon celle de `defaultParryWeapon`. Lue par le jet et par sa fenêtre,
 *  et par les sites qui figent les lignes de contexte de la Parade (`defenseEnv`) avant que l'étape existe. */
export function parryWeaponOf(defender: Combatant, p: Pick<DefenseDue, 'parryWeaponUid'>, cat: Catalogue): Weapon {
  return defaultParryWeapon(defender, cat, p.parryWeaponUid);
}

/** Le coup de l'attaque figée de `p` contre `def`, le jet de `jeteur`, dont le DR compte `drDefense` de plus au Test opposé
 *  (`modsDR` de son étape). LDB 14 l.40, l.44 ; LDB 62 l.296 */
function coupOppose(s: Partie, attacker: Combatant, jeteur: Combatant, p: DefenseEnCours, def: TestResult, drDefense: number): AttackResult {
  const cat = catalogueDu(s);
  const defender = cibleDeLaDefense(s, p) ?? jeteur;
  const binome = bouclierDuBinomeEnJeu(s, defender, cat);
  const sub = defenseSubOf(s, jeteur, p);
  const parry = parryWeaponOf(jeteur, p, cat);
  const atk = attaqueEmportee(p, def.sl + drDefense);
  // LDB 18 l.53 ; AA 07 l.32 ; ADE3 27 l.15
  const tirage = { fige: p.critLocation, ...provenanceDuCoup(s, attacker, defender) };
  return p.weapon.type === 'distance'
    ? finishRanged(objetDuNarratif(s.campaignNarratif, cat), attacker, defender, p.weapon, atk, def, p.mode, tirage, p.distanceTiles, p.location ?? undefined, p.env ?? [], parry, p.defenseEnv, sceneMetresPerTile(s.scene), p.atkCompo, !!p.withhold, binome, cat)
    : finishMelee(attacker, defender, p.weapon, atk, def, p.mode, tirage, p.location ?? undefined, p.env ?? [], p.defenseEnv, p.dmgProxy, parry, !!(p.withhold || s.battle?.coupsRetenus), sub, p.atkCompo, binome, cat);
}

/** Le coup de l'attaque figée de `p` contre `defender` qui renonce à s'opposer (`attaqueSansOpposition`), de bout portant
 *  ou non selon la portée du tir (`porteeDuTir`). CRB 036 l.187 */
export function coupSansOpposition(s: LectureDuCoup, attacker: Combatant, defender: Combatant, p: DefenseDue): AttackResult {
  const cat = catalogueDu(s);
  const portee = p.weapon.type === 'distance' ? porteeDuCoup(s, attacker, defender, p, p.weapon, cat) : 'melee';
  return attaqueSansOpposition(attacker, defender, p.weapon, p.atk, portee, { fige: p.critLocation, ...provenanceDuCoup(s, attacker, defender), catalogue: cat }, p.location ?? undefined, !!(p.withhold || s.battle?.coupsRetenus), p.atkCompo, p.dmgProxy);
}

/** Le jet posé `t` rejeté pour `jet`, sur la même cible. LDB 12 l.40 */
export const rejeter = (jet: JetDeTest, t: JetPose & Pick<TestResult, 'base'>, cat: Catalogue): TestResult =>
  relancer(() => jeterLeTest(jet, cibleDe({ ...t, drDAvantage: undefined }), battleRng(), t.base, undefined, cat));

/** Le coup de l'attaque figée de `p` contre `defender`, qu'aucune défense n'oppose : le jet tel qu'il est tombé. LDB 14 l.40 ;
 *  LDB 16 l.113 */
export function coupNonOppose(s: LectureDuCoup, attacker: Combatant, defender: Combatant, p: DefenseDue): AttackResult {
  const cat = catalogueDu(s);
  const portee = p.weapon.type === 'distance' ? porteeDuCoup(s, attacker, defender, p, p.weapon, cat) : 'melee';
  const res = rederivePassiveAttack(attacker, defender, p.weapon, p.atk, p.weapon.type === 'distance' ? 'distance' : 'melee', { fige: p.critLocation, ...provenanceDuCoup(s, attacker, defender), catalogue: cat }, p.location ?? undefined, !!p.withhold, p.atkCompo, p.dmgProxy);
  return res.hit && tueDOffice(defender, portee, cat) ? { ...res, autoKill: true } : res;
}

/** La portée du tir de `attaquant` sur `cible` à l'arme `arme`, à la distance figée par `p`. CRB 036 l.183 */
export const porteeDuCoup = (s: Pick<Jeu, 'scene' | 'campaignNarratif'>, attaquant: Combatant, cible: Combatant, p: Pick<PendingAttack, 'distanceTiles'>, arme: Weapon, cat: Catalogue): ReturnType<typeof porteeDuTir> =>
  porteeDuTir(p.distanceTiles, porteeDeTir(objetDuNarratif(s.campaignNarratif, cat), attaquant, arme, cat), sceneMetresPerTile(s.scene), attaquant, cible, cat, reglesIgnorees(attaquant, arme, cat));

/** L'attaquant a-t-il dépensé « Je ne faillirai pas ! » sur l'attaque figée de `p` ? Seule l'attaque pilotée le porte. LDB 17 l.68 */
const attaquantForce = (p: Pick<DefenseDue, 'suite'>): boolean => p.suite.mode === 'pilotee' && !!p.suite.pa.forcee;

/** Les deux camps ont-ils forcé le Test opposé de `p` : leurs garanties s'annulent, il se résout aux dés posés. LDB 17 l.68 ;
 *  arbitrage utilisateur 2026-07-31 [entériné 2026-08-03], verbatim au ticket #1000 */
const forcagesAnnules = (p: DefenseEnCours): boolean => attaquantForce(p) && !!p.forcee;

/** Plancher de DR du dé forcé en Test OPPOSÉ. Garantie ACTIVE (LDB 17 l.68 : « S'il s'agit d'un Test
 *  opposé, vous l'emportez avec au moins DR +1 ») → DR de l'opposant + 1, au minimum 1 : c'est la
 *  garantie elle-même qui fonde ce minimum. Garanties ANNULÉES (#1000) → plancher NUL : le dé posé
 *  s'évalue au naturel, DR 0 compris (LDB 12 l.94). */
export function plancherOpposeForce(opponentSL: number, cancelled: boolean): number {
  return cancelled ? 0 : Math.max(opponentSL + 1, 1);
}

/** Le plancher de DR du jet de défense que son porteur force : à emporter contre l'attaque figée, nul quand l'attaquant l'a forcée
 *  aussi (#1000). LDB 17 l.68 */
export const plancherDeLaDefense = (p: DefenseDue): number =>
  plancherOpposeForce(p.atk.sl + sommeDesDRComptes(p.atk, p.atkCompo?.modsDR), attaquantForce(p));

/** L'attaque figée de `p`, qui l'emporte sur une défense à `drDefense` quand son porteur l'a forcée et que la défense ne l'est
 *  pas (`forcagesAnnules`) ; sinon telle quelle. LDB 17 l.68 */
function attaqueEmportee(p: DefenseEnCours, drDefense: number): TestResult {
  if (!attaquantForce(p) || forcagesAnnules(p)) return p.atk;
  const minimum = plancherOpposeForce(drDefense, false) - sommeDesModificateursDR(p.atkCompo?.modsDR);
  return p.atk.sl >= minimum ? p.atk : bumpSL(p.atk, minimum - p.atk.sl);
}

/** Le jet d'attaque figé qui fait face à la défense `p` : son porteur, ce qui ferme déjà sa relance, et la défense due une fois ce
 *  jet rejeté (`rejeter`). LDB 48 l.197 ; LDB 12 l.40 */
export function attaqueEnFace(s: Partie, p: DefenseDue): { porteur: string; fermeture: 'jetImpose' | 'dejaRelance' | null; rejeter: () => DefenseDue | null } {
  return {
    porteur: p.attackerId,
    fermeture: attaquantForce(p) ? 'jetImpose' : p.suite.mode === 'pilotee' && p.suite.pa.rerolled ? 'dejaRelance' : null,
    rejeter: () => {
      const attaquant = porteurParId(s, p.attackerId);
      if (!attaquant) return null;
      const cat = catalogueDu(s);
      const mode = p.weapon.type === 'distance' ? 'distance' : 'melee';
      return { ...p, atk: rejeter({ porteur: attaquant.id, teste: attackTestOf(attaquant, p.weapon, mode, { cat }), attaque: { mode, contre: p.defenderId } }, p.atk, cat) };
    },
  };
}

/** Celui que touche le coup de la défense `p` : la coque dont le pilote s'oppose, sinon qui se défend. DPG 28 l.23 ; EW 19 l.116 */
export const cibleDeLaDefense = (s: Jeu, p: Pick<DefenseDue, 'cibleId' | 'defenderId'>): Combatant | undefined => porteurParId(s, p.cibleId ?? p.defenderId);

/** La défense de `defender` dans `p` par une Compétence substituée, celle du pilote de la coque visée comprise ; `undefined`
 *  hors du mode `substituee`. LDB 09 l.207, l.287 ; CRB 021 l.262 ; DPG 28 l.23 ; EW 19 l.116 */
export function defenseSubOf(s: Partie, defender: Combatant, p: Pick<DefenseDue, 'mode' | 'competenceSubstituee' | 'cibleId' | 'defenderId'>): SubstitutionJetee | undefined {
  if (p.mode !== 'substituee' || !p.competenceSubstituee) return undefined;
  return p.cibleId === undefined ? substitutionJetee(defender, p.competenceSubstituee, catalogueDu(s)) : defenseDuPilote(s, defender, garanti(cibleDeLaDefense(s, p), p.cibleId, 'coque attaquée'));
}

/** Ce que teste la défense de `defender` dans `p` : la Compétence substituée, sinon Parade ou Esquive (`defenseTestOf`,
 *  la même source que `rollMeleeDefender`). LDB 13 l.161-167 ; LDB 09 l.207/287 */
export function testeDeLaDefense(defender: Combatant, p: Pick<DefenseDue, 'mode' | 'parryWeaponUid' | 'competenceSubstituee'>, cat: Catalogue): TestDesigne {
  return designeGaranti(defenseTestOf(defender, p.mode, parryWeaponOf(defender, p, cat), p.competenceSubstituee, cat), defender.id);
}

