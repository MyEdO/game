import { traitsPortes } from '../../engine/talentsPossedes';
import { voileDuLieu } from '../meteoDuLieu';
import type { Jeu } from '../etat';
import type { Get, Set as SetFn } from '../flowTypes';
import type { TempsDApresCoup, QueueDuCoup } from '../pendings/suiteDuCoup';
import type { Combatant, Weapon, ItemInstance } from '../../engine/types';
import { journaliser } from '../combatLog';
import { t as tr } from '../../i18n';
import { entreeDeFait } from '../../engine/faits';
import { belowMinRangeBand } from '../../engine/toucheResolue';
import { armeDeMainPrincipale } from '../../engine/combat';
import type { AttackResult } from '../../engine/modeDeCombat';
import { resolveQualities } from '../../engine/qualities/dispatch';
import type { LaissezPasser } from '../../engine/actesReconnus';
import type { OpsCtx } from '../../engine/ops/contexte';
import type { TestResult } from '../../engine/tests';
import { dataLabel } from '../../data/schemas/dataLabel';
import { touchActors } from '../combatOrParty';
import { campOf } from '../../engine/relations';
import { loadRegister, objetSourceDeLArme } from '../../engine/weaponLoad';
import { porteeDeTir } from '../../engine/items/munitions';
import { isOutOfAction } from '../../engine/poseDesEtats';
import { attaqueDeCle } from '../../engine/creatureAttacks';
import type { CreatureAttack } from '../../engine/creatureAttacks';
import { consumeActiveFlag, hasActiveFlag } from '../../engine/activeFlags';
import { auteurDeLaCause } from '../../engine/fortune';
import {
  incidentDeTir,
  estATirer,
  explosionDeSurchauffe,
  rateATousSesEchecs,
  testMaladroit,
} from '../../engine/oups';
import type { Maladresse } from '../../engine/oups';
import type { CatalogueDeLaPartie } from '../machinerieDuNoyau';
import { echelleDe, sceneMetresPerTile } from '../../geometry/grid';
import { prendreToutLeMouvement } from '../mount';
import { distanceDeCombat } from '../monde/lineOfSight';
import { vehiculeDeBord } from '../monde/shipPostes';
import { opChargeeDesQualites } from '../../engine/consumables';
import type { OpChargee } from '../../engine/consumables';
import { jouerSurChacun } from '../integrite';
import { maladresseDeLAlea } from '../aleaDeBataille';
import { maladresseDuPassage } from '../monde/passages';
import { objetDuNarratif } from '../monde/resolveursDuNarratif';
import { confierLaSuite } from '../effets/suites';
import { payerDeLaReserve } from '../effets/ops';
import { MAIN_RENDUE } from '../effets/marche';
import { destinEnAttente } from './hitModifiers';
import { poserLeDelai, avantageDebite, offreDeManoeuvre } from '../effetsDeManoeuvre';
import { resolveManeuver } from '../combatManeuvers';
import { pushChoice } from '../rollSeam';
import type { EntreeDuJournal } from '../../engine/journal';
import { estLeCoupDe } from './critique';
import { applyOups, contexteDeLOups, OUPS, defenderFumbled } from './oups';
import { regleActive } from '../../data/schemas/catalogue/catalogue';
import { crochetDuSol } from '../objetsAuSol';
import { laisseUnObjet } from '../../engine/items/lacher';
import { fixeeALaMain } from '../../engine/items/naissance';
import { applyOps } from '../../engine/ops';
import { bus, EVT } from '../bus';
import { checkBattleOver } from './finDeCombat';
import { attackerFumbled } from './focalisation';
import { servirLeTir, suivreLaManoeuvreOfferte } from './gratuites';
import { markActed } from './tourPilote';

/** ÉCRIT la Maladresse de `porteur` sur `arme` (LDB 14 l.19) — ÉCRITURE UNIQUE des deux temps de
 *  Maladresse d'un coup. `maladresse` = le Tableau des Oups ! à tirer, ou l'Incident de Tir du tir qui l'a produite
 *  (`incidentDeTir`) : déjà résolu (LDB 14 l.34), ou à tirer sur sa table (CRB 036 l.102). Rend `true` quand un dé de sa
 *  grappe, ou le choix de l'annuler au temps de son `apresCoup`, tient la main (`applyOups`,
 *  `proposerDAnnulerLaMaladresse`). Celui dont le Destin tranche ce coup, ou l'a évité, n'en joue pas : évité, le coup
 *  ne laisse aucune pénalité ; sinon il est hors de combat. LDB 17 l.29-32 */
export function ecrireLaMaladresse(get: Get, set: SetFn, porteur: Combatant, arme: Weapon, maladresse: Maladresse, apresCoup?: { temps: TempsDApresCoup; suivant: QueueDuCoup }): boolean {
  const suivant = apresCoup?.suivant;
  const destin = destinEnAttente(get(), porteur.id);
  if (suivant && (suivant.evitePar?.includes(porteur.id) || (destin?.source === 'hit' && estLeCoupDe(suivant, porteur.id, auteurDeLaCause(destin.cause))))) return false;
  const ignoree = maladresseIgnoree(get, set, porteur);
  if (ignoree) { journaliser(get, set, [ignoree], 'information', { actorId: porteur.id }); return false; }
  if (apresCoup && !apresCoup.suivant.maladresseDecidee && proposerDAnnulerLaMaladresse(get, set, porteur, arme, { ...apresCoup.suivant, depuis: apresCoup.temps, maladresseDecidee: true })) return true;
  const deLAlea = maladresseDeLAlea(get(), porteur);
  if (deLAlea) jouerSurChacun(get, set, [porteur], { kind: 'effet', effet: { type: 'ops', on: 'target', ops: deLAlea.ops } }, deLAlea.source); // ADE II 29 l.209
  if (estATirer(maladresse) && maladresse.tableau === 'oups' && (maladresseAuPassage(get, set, porteur) || (!maladresse.nomme && armeLacheeParMaladresse(get, set, porteur, arme)))) return false;
  return applyOups(get, set, porteur, arme, maladresse, new Map(), suivant) === MAIN_RENDUE;
}

/** Sous le réglage `arme-lachee`, `porteur` lâche au sol l'arme `arme` de sa Maladresse (op `disarm`) ; `false` hors du
 *  réglage, ou sans arme qui laisse un objet à ramasser (`laisseUnObjet`) ni que la main fixe (`fixeeALaMain`) : le Tableau
 *  se tire. CRB 036 l.80 ; ADE II 12 l.93 */
function armeLacheeParMaladresse(get: Get, set: SetFn, porteur: Combatant, arme: Weapon): boolean {
  const cat = get().catalogue;
  if (regleActive('combat-maladresse', cat) !== 'arme-lachee') return false;
  const sol = crochetDuSol(get, set);
  const tenue = porteur.weapons.find((w) => w.uid !== undefined && w.uid === arme.uid);
  if (!porteur.pos || !tenue || !laisseUnObjet(porteur, tenue) || fixeeALaMain(porteur, tenue, sol.resolveTrapping, cat)) return false;
  const faits = applyOps(porteur, [{ op: 'disarm' }], { ...contexteDeLOups(get().forgerUnId, cat), armeVisee: tenue, ...sol });
  journaliser(get, set, faits, 'information', { actorId: porteur.id, entite: OUPS });
  set(touchActors(get()));
  bus.emit(EVT.SCENE_DIRTY);
  return true;
}

/** La Qualité connue et chargée de `objet` qui annule une Maladresse ou un raté. DPG 34 l.383 */
export const annulationDeMaladresse = (s: Jeu & CatalogueDeLaPartie, objet: ItemInstance): OpChargee<'maladresseEvitable'> | undefined =>
  opChargeeDesQualites(objet, resolveQualities(objet, s.catalogue), 'maladresseEvitable', s.gameTime);

/** Offre à `porteur` d'annuler la Maladresse de `arme` (étape `maladresseAAnnuler`), dont la `queue` reprend le même temps.
 *  `true` quand l'étape attend. DPG 34 l.383 */
function proposerDAnnulerLaMaladresse(get: Get, set: SetFn, porteur: Combatant, arme: Weapon, queue: QueueDuCoup): boolean {
  const objet = objetSourceDeLArme(porteur, arme);
  if (!objet || !annulationDeMaladresse(get(), objet)) return false;
  pushChoice(set, (index) => ({
    id: `maladresseAAnnuler-${porteur.id}-${index}`, kind: 'maladresseAAnnuler', actorId: porteur.id, icon: 'feu/explosif',
    label: tr('step.maladresseAAnnuler', { arme: arme.label }),
    options: [{ key: 'annuler', label: tr('step.maladresseAAnnuler.annuler') }, { key: 'subir', label: tr('step.maladresseAAnnuler.subir') }],
    defaultChoice: 'annuler',
    meta: { differeLaSuite: true, objetMaladroit: objet.uid },
  }));
  confierLaSuite(set, [{ verbe: 'apresCoup', queue }]);
  return true;
}

/** La Maladresse de `porteur` dans un passage qui la remplace (`maladresseDuPassage`), à la place du Tableau des Oups !.
 *  LSS 38 l.23 */
function maladresseAuPassage(get: Get, set: SetFn, porteur: Combatant): boolean {
  const { scene, catalogue } = get();
  const subie = scene && maladresseDuPassage(scene, porteur, catalogue);
  if (!subie) return false;
  jouerSurChacun(get, set, [porteur], { kind: 'effet', effet: { type: 'ops', on: 'target', ops: subie.ops } }, { kind: 'regle', id: subie.regle });
  set(touchActors(get()));
  checkBattleOver(get, set);
  return true;
}

/** CRB 047 l.21 */
export function maladresseIgnoree(get: Get, set: SetFn, porteur: Combatant): EntreeDuJournal | null {
  const src = consumeActiveFlag(porteur, 'maladresseIgnoree');
  if (src === null) return null;
  set(touchActors(get()));
  return entreeDeFait(porteur, { genre: 'effet', cible: porteur.id, camp: campOf(porteur), op: { op: 'maladresseIgnoree' }, valeur: -1 }, { libelle: dataLabel(src) });
}

/** L'Incident de Tir du coup sur `target` : la Maladresse du jet en cause un, celui de l'attaquant ou celui d'une pièce de bordée
 *  (`JetDePiece`), qu'aucun effet n'ignore, ou, d'une arme qui le veut, tout tir manqué, ou l'arme au bout de sa surchauffe. LDB 14 l.34 ; CRB 036 l.102 ; DPG 27 l.42 ; MDG 73 l.73 ; LRCC 21 l.167 */
export function incidentDuCoup(s: ReturnType<Get>, attacker: Combatant, target: Combatant, weapon: Weapon, res: AttackResult): ReturnType<typeof incidentDeTir> {
  const cat = s.catalogue;
  const { attackerDetail } = res.echangeVise ?? res;
  const jet = attackerDetail ?? res.jetDePiece;
  const { surchauffe } = loadRegister(attacker, weapon);
  if (jet && surchauffe?.emplois === 0) return explosionDeSurchauffe(weapon, jet.roll, cat);
  const maladroit = attackerDetail ? attackerFumbled(res, weapon, attacker, cat) : !!jet && testMaladroit(jet, weapon, undefined, cat);
  if (!jet || !((maladroit && !hasActiveFlag(attacker, 'maladresseIgnoree')) || (!res.hit && rateATousSesEchecs(weapon, cat)))) return null;
  const portee = weapon.type === 'distance' ? porteeDeTir(objetDuNarratif(s.campaignNarratif, cat), attacker, weapon, cat) : null;
  const auLoin = portee != null && !!attacker.pos && !!target.pos && !belowMinRangeBand(distanceDeCombat(s.scene, attacker, target, cat, voileDuLieu(s, attacker)), portee, 'longue', sceneMetresPerTile(s.scene), attacker, target, cat);
  return incidentDeTir(weapon, jet.roll, cat, auLoin);
}

/** Maladresse de l'ATTAQUANT : son Test d'attaque raté sur un double (LDB 14 l.19), sur l'arme du coup. Une pièce de
 *  bordée ne tire que son Incident de Tir. */
export function maladresseDeLAttaquant(get: Get, set: SetFn, attacker: Combatant, target: Combatant, weapon: Weapon, res: AttackResult, suivant: QueueDuCoup): boolean {
  const maladresse = incidentDuCoup(get(), attacker, target, weapon, res)
    ?? (attackerFumbled(res, weapon, attacker, get().catalogue) ? { tableau: 'oups' as const, jetDuTest: (res.echangeVise ?? res).attackerDetail!.roll } : null);
  return !!maladresse && ecrireLaMaladresse(get, set, attacker, weapon, maladresse, { temps: 'oupsAttaquant', suivant });
}

/** Maladresse du DÉFENSEUR (Test opposé, LDB 14 l.13) : sa Parade/Esquive ratée sur un double, sur
 *  l'arme qui a PARÉ, à l'Esquive celle de la main principale ; son jet ne tire pas, aucun Incident de Tir (LDB 14 l.34). Une Compétence
 *  substituée n'en fait aucune. */
export function maladresseDuDefenseur(get: Get, set: SetFn, target: Combatant, res: AttackResult, suivant: QueueDuCoup): boolean {
  const arme = res.parryWeapon ?? target.weapons[0];
  if (!arme || !res.defenderDetail || res.defenderDetail.mode === 'substituee' || isOutOfAction(target, get().catalogue)) return false;
  if (!defenderFumbled(res, target, get().catalogue)) return false;
  return ecrireLaMaladresse(get, set, target, arme, { tableau: 'oups', jetDuTest: res.defenderDetail.roll }, { temps: 'oupsDefenseur', suivant });
}

/** Joue et paie la manœuvre `def` d'`attaquant` : sa gratuite comptée à son id, `avantage` dépensé, son Mouvement donné
 *  (`mouvement`), son délai posé (`poserLeDelai`), son prix pris à la réserve du véhicule (`cout`), le tir de sa pièce servi (`servirLeTir`), l'Action prise si elle est la sienne, avant ce qu'elle accorde, et la Maladresse de ce tir ensuite. `atk` : son Test jeté, `null` sans
 *  Test. Une manœuvre offerte (`offreDeManoeuvre`) consume son offre, puis joue le Flow qui la suit. Clôt par `checkBattleOver`, que la fermeture d'une fenêtre ouverte porte. LDB 85 l.237, l.290, l.318 ; CRB 115 l.374 ;
 *  EW 19 l.5-7, l.66 ; LDB 14 l.19 ; ZI 47 l.175 */
export function jouerLaManoeuvre(get: Get, set: SetFn, passe: LaissezPasser, attaquant: Combatant, { def, indice }: Pick<CreatureAttack, 'def' | 'indice'>, atk: TestResult | null, avantage: number, cible?: Combatant): void {
  if (def.activation !== 'action') attaquant.freeAttacksThisTurn = { ...attaquant.freeAttacksThisTurn, [def.id]: (attaquant.freeAttacksThisTurn?.[def.id] ?? 0) + 1 };
  if (def.movement) set({ battle: { ...get().battle!, ...prendreToutLeMouvement(get().battle!, attaquant, echelleDe(get().scene), get().catalogue) } });
  poserLeDelai(get, attaquant, def);
  const coque = def.cout && vehiculeDeBord(get().battle!.combatants, attaquant, get().catalogue);
  if (def.cout && coque) journaliser(get, set, payerDeLaReserve(get, set, attaquant, coque, def.cout), 'detail');
  const piece = def.arme === undefined ? undefined : attaquant.weapons.find((w) => w.uid === def.arme);
  const tir: EntreeDuJournal[] = [];
  if (piece) servirLeTir(get, set, attaquant, piece, tir);
  if (tir.length) journaliser(get, set, tir, 'tir', { actorId: attaquant.id });
  if (def.activation === 'action') set({ battle: markActed(get, set) });
  const offre = offreDeManoeuvre(attaquant, def);
  const suspendue = resolveManeuver(get, set, passe, attaquant, def, indice, atk, avantage, cible);
  if (piece && atk && testMaladroit(atk, piece, attaquant, get().catalogue)) ecrireLaMaladresse(get, set, attaquant, piece, incidentDeTir(piece, atk.roll, get().catalogue) ?? { tableau: 'oups', jetDuTest: atk.roll });
  if (offre) suivreLaManoeuvreOfferte(get, set, attaquant, offre);
  if (!suspendue) checkBattleOver(get, set);
}

/** L'attaque de clé `cle` (`attaqueDeCle`) dont la manœuvre ne porte aucun Test d'attaquant (`stat`), sur `cible` ou, sans
 *  elle, ceux que son `ciblage` rend : elle se résout sur-le-champ, l'Avantage qu'elle débite (`avantageDebite`) payé.
 *  LDB 85 l.170 ; #7491 */
export function jouerLaManoeuvreSansTest(get: Get, set: SetFn, passe: LaissezPasser, attacker: Combatant, cle: string, cible?: Combatant): void {
  const cat = get().catalogue;
  const a = attaqueDeCle(traitsPortes(attacker, cat), cle, cat, attacker);
  const debit = a && avantageDebite(get().battle!, attacker, a.def, cat);
  if (!attacker.pos || !a || debit == null) return;
  jouerLaManoeuvre(get, set, passe, attacker, a, null, debit, cible);
}

/** Le crochet d'`applyOps` qui JOUE l'op `oups` (`OpsCtx.onOups`) : la Maladresse de `cible` à l'arme de sa main principale, au
 *  d100 du Test manqué. HEPG 30 l.17 ; LDB 14 l.19 */
export function crochetDeLOups(get: Get, set: SetFn): Required<Pick<OpsCtx, 'onOups'>> {
  return { onOups: (cible, jetDuTest) => { ecrireLaMaladresse(get, set, cible, armeDeMainPrincipale(cible, get().catalogue), { tableau: 'oups', jetDuTest, nomme: true }); return []; } };
}
