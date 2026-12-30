/**
 * LES CHANCES D'UN COUP, AVANT SON DÉ (MyEdO/game#5215) : celle de toucher une cible, celle d'éviter une attaque, au Test opposé quand
 * quelqu'un répond. LDB 12 l.160 ; LDB 13 l.123 ; CRB 024 l.81-83
 */
import {
  bestRangedDefense, combatBaseValue, defaultParryWeapon, defenseTestOf, drDuCoupOppose, isHelplessTarget, jetDAttaque, substitutionJetee,
  type DefenseMode, type DerivationDeTouche, type LignesDeDefense, type ModeDeDefenseArmee, type SubstitutionJetee,
} from '../../engine/combat';
import { catalogueDu } from '../../engine/catalogueDu';
import { toucheeDOffice } from '../../engine/structures';
import { sansSesAcquis } from '../../engine/suspension';
import { avecDR, cibleDe, cibleMesuree, sommeDesDRComptes } from '../../engine/tests';
import type { Combatant, HitLocation, Weapon } from '../../engine/types';
import { sceneMetresPerTile } from '../../geometry/grid';
import { defenseDuPilote } from '../airVoyageFlow';
import { bestDefenseMode, defenseDeMelee } from '../combatManeuvers';
import { quiDefend } from '../conduiteDeCoque';
import type { Jeu } from '../etat';
import { designeGaranti, type RollLineParts } from '../ligneDeJet';
import type { CatalogueDeLaPartie } from '../machinerieDuNoyau';
import { campDuCoup, chanceDEmporter, chancesDeToucher, type CampDuCoup } from '../monde/chanceDeToucher';
import { inBattleId } from '../monde/combatants';
import { objetDuNarratif } from '../monde/resolveursDuNarratif';
import type { DefenseDue } from '../pendings/defense';
import { modulationDuJet } from '../soldeDuJet';
import { ligneDeDefense, type AttackPreview } from './apercu';
import { activeCombatant } from './arme';
import { defenseEnv, distanceDeLAttaque } from './environnement';
import { parryWeaponOf } from './oppositionDuCoup';
import { bouclierDuBinomeEnJeu } from './surnombre';

type Partie = Jeu & Partial<CatalogueDeLaPartie>;

/** Ce qui répond à un coup : qui jette, au mode `mode` ou au meilleur des siens, son arme, ce que le contexte y ajoute. */
export interface ReponseAuCoup {
  jeteur: Combatant;
  ctx: { mode?: ModeDeDefenseArmee; parryWeapon?: Weapon; vsWeapon: Weapon; defenseEnv?: LignesDeDefense; sub?: SubstitutionJetee };
}

/** La réponse que `cible` opposera au coup de `arme` que `attaquant` prépare, `sub` la Compétence qu'une feinte lui impose, à
 *  défaut celle de sa station (`defenseDeMelee`) ; pour un véhicule, celle de qui se défend à sa place (`quiDefend`) ;
 *  `undefined` quand rien ne s'y oppose. LDB 13 l.135 ; EDOC 07 l.314 ; DPG 28 l.23 ; EW 19 l.116 */
export function reponseAttendue(s: Partie, attaquant: Combatant, visee: Combatant, arme: Weapon, sub?: SubstitutionJetee): ReponseAuCoup | undefined {
  const cat = catalogueDu(s);
  const cible = arme.manoeuvre?.acquisAdversesSuspendus ? sansSesAcquis(visee, arme.manoeuvre) : visee; // AA 12 l.30
  const auTir = arme.type === 'distance'
    ? bestRangedDefense(objetDuNarratif(s.campaignNarratif, cat), attaquant, cible, arme, distanceDeLAttaque(s, attaquant, cible, arme, cat),
      true, sceneMetresPerTile(s.scene), bouclierDuBinomeEnJeu(s, cible, cat), cat)
    : undefined;
  const defenseur = auTir ? cible : quiDefend(s, attaquant, cible);
  if (arme.type === 'distance' ? !auTir : !defenseur) return undefined;
  if (defenseur && defenseur.id !== cible.id) return { jeteur: defenseur, ctx: { vsWeapon: arme, sub: defenseDuPilote(s, defenseur, cible) } };
  const station = auTir || sub ? undefined : defenseDeMelee(cible, undefined, cat, s.battle?.combatants ?? []).competenceSubstituee;
  const substitut = sub ?? (station && substitutionJetee(cible, station, cat));
  return {
    jeteur: cible,
    ctx: {
      ...(auTir && { mode: auTir.mode, parryWeapon: auTir.parryWeapon }), vsWeapon: arme, ...(substitut && { sub: substitut }),
      defenseEnv: defenseEnv(s, cible, attaquant, parryWeaponOf(cible, { parryWeaponUid: auTir?.parryWeapon?.uid }, cat)),
    },
  };
}

/** Le camp de `jeteur` qui répond au mode `mode`, son jet monté en `ligne` ; `null` quand sa fiche le fait échouer. */
function campDeLaReponse(s: Partie, jeteur: Combatant, mode: DefenseMode, arme: Weapon, sub: SubstitutionJetee | undefined, ligne: RollLineParts): CampDuCoup | null {
  const cat = catalogueDu(s);
  const cible = cibleDe(cibleMesuree(ligne));
  const teste = designeGaranti(defenseTestOf(jeteur, mode, arme, sub?.competence, cat), jeteur.id);
  const modulation = modulationDuJet(s, { porteur: jeteur.id, teste, enDefense: true, ...(mode === 'parade' ? { arme } : {}) }, cible);
  return modulation && campDuCoup(ligne.base, cible, modulation, cat);
}

const enPourCent = (chance: number): number => Math.round(100 * chance);

/** Les chances, en pour cent, que le coup `p` de `attaquant` touche `cible` à l'endroit `vise`, sa `reponse` comptée. */
export function chancesDeLAttaque(
  s: Partie, attaquant: Combatant, cible: Combatant, p: AttackPreview, reponse: ReponseAuCoup | undefined,
  vise: { location?: HitLocation; emplacement?: DerivationDeTouche['emplacement'] } = {},
): number {
  const cat = catalogueDu(s), { weapon, kind } = p;
  const visee = avecDR(cibleDe(p), sommeDesDRComptes(p, p.modsDR));
  const modulation = modulationDuJet(s, {
    ...jetDAttaque(attaquant, weapon, kind, cat), attaque: { mode: kind, contre: cible.id, ...(vise.location ? { visee: vise.location } : {}) },
  }, visee);
  const dOffice = kind === 'melee' && (toucheeDOffice(cible, vise.emplacement, cat) || isHelplessTarget(cible, cat));
  if (dOffice || !modulation || !reponse) return enPourCent(chancesDeToucher({ cible: visee, modulation, dOffice }, cat));
  const { jeteur, ctx } = reponse;
  const mode = ctx.sub ? 'substituee' : ctx.mode ?? bestDefenseMode(jeteur, cat);
  const parryWeapon = ctx.parryWeapon ?? defaultParryWeapon(jeteur, cat);
  const defense = campDeLaReponse(s, jeteur, mode, parryWeapon, ctx.sub, ligneDeDefense(jeteur, { ...ctx, mode, parryWeapon }, cat));
  if (!defense) return enPourCent(chancesDeToucher({ cible: visee, modulation, dOffice }, cat));
  const ajouts = drDuCoupOppose(attaquant, cible, weapon, { jeteur, mode, parryWeapon, bouclierDuBinome: bouclierDuBinomeEnJeu(s, cible, cat) }, cat);
  return enPourCent(chanceDEmporter(campDuCoup(p.base, visee, modulation, cat), defense, ajouts, cat));
}

/** Les chances, en pour cent, que `jeteur` évite le coup figé de `pd` en répondant au mode `mode`, son jet monté en `ligne` : l'attaque
 *  y compte à son dé quand il est `revele`, à ses cent dés sinon ; aucune contre un jet que « Je ne faillirai pas ! » a forcé. LDB 17 l.68 */
export function chancesDEviter(
  s: Partie, attaquant: Combatant, jeteur: Combatant, cible: Combatant, pd: DefenseDue,
  { mode, parryWeapon, sub, ligne, revele }: { mode: DefenseMode; parryWeapon: Weapon; sub: SubstitutionJetee | undefined; ligne: RollLineParts; revele: boolean },
): number {
  const cat = catalogueDu(s), { atk, weapon } = pd;
  if (atk.forcee) return 0;
  const base = atk.base ?? combatBaseValue(attaquant, weapon.type === 'distance' ? 'distance' : 'melee', weapon, { cat });
  const enPlus = sommeDesDRComptes(atk, pd.atkCompo?.modsDR);
  const attaque: CampDuCoup = revele
    ? { base, issues: [{ issue: atk, part: 1 }] }
    : campDuCoup(base, avecDR(cibleDe(atk), enPlus), { solde: atk.soldeDAvantage ?? 0, dr: atk.drDeSequelle ?? 0, reussite: atk.drDeReussite ?? 0 }, cat);
  const defense = campDeLaReponse(s, jeteur, mode, parryWeapon, sub, ligne);
  if (!defense) return enPourCent(attaque.issues.reduce((n, { issue, part }) => n + (issue.success ? 0 : part), 0));
  const ajouts = drDuCoupOppose(attaquant, cible, weapon, { jeteur, mode, parryWeapon, bouclierDuBinome: bouclierDuBinomeEnJeu(s, cible, cat) }, cat);
  return enPourCent(1 - chanceDEmporter(attaque, defense, revele ? { ...ajouts, attaque: (reussi) => ajouts.attaque(reussi) + enPlus } : ajouts, cat));
}

/** Les chances, en pour cent, que l'attaque armée de l'actif, d'aperçu `p`, touche le combattant `id` ; `null` quand elle ne l'atteint pas. */
export function chancesSurLaCible(s: Partie, id: string, p: AttackPreview): number | null {
  const actif = s.battle && activeCombatant(s.battle), cible = s.battle && inBattleId(s.battle, id);
  return !actif || !cible || !p.inRange || p.blocked ? null : chancesDeLAttaque(s, actif, cible, p, reponseAttendue(s, actif, cible, p.weapon));
}
