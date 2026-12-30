/**
 * L'Avantage en combat, par la porte de l'élan (`engine/elan`) : celui du combattant, ou la réserve de son camp en
 * mode groupe (`BattleState.advantagePools`), projetée sur chaque combattant (`mirrorPools`). LDB 14 l.191-217 ;
 * AA 84.
 */
import { resolveQualities } from '../../engine/qualities/dispatch';
import type { Combatant, EffectSource, Weapon } from '../../engine/types';
import type { OpsCtx } from '../../engine/ops/contexte';
import { rateSurLocalisationAbsente, type AttackResult } from '../../engine/combat';
import type { CompteDesCritiques } from '../../engine/critical';
import { isDoubleRoll } from '../../engine/tests';
import type { AttaqueDue } from '../pendings/attaque';
import { entreeDeFait, type FaitApplique, type FaitDAvantage } from '../../engine/faits';
import { campOf } from '../../engine/relations';
import type { Get, Set as SetFn } from '../flowTypes';
import type { ActionId } from './arme';
import { journaliser } from '../combatLog';
import type { Flow } from '../../data/schemas/defs-scenes/effets';
import type { Jeu } from '../etat';
import type { CatalogueDeLaPartie } from '../machinerieDuNoyau';
import {
  direLElan, elanApresGain, elanApresPerte, elanDe, faitDElan, perdreLElan, peutGagnerLElan, plafondDElan, priveDElan, poserLElan, regleDElanJoue, testDeCorpsACorpsRate, type IssueDOppose, type RegleDElan,
} from '../../engine/elan';
import { coeurDeLaPartie, type Catalogue } from '../../data/schemas/catalogue/catalogue';
import { catalogueDu } from '../../engine/catalogueDu';
import { isOutOfAction } from '../../engine/conditions';
import { estDistrait } from '../../engine/effetsActifs';
import {
  groupAdvantage, advantageCampOf, emptyPools, addToPool, mirrorPools, dominationTransfer,
  initialAdvantagePools, type AdvantageCamp, type AdvantagePools, type InitialAdvantageCircumstances,
} from '../../engine/advantagePool';
import { advantageTransferWeight, shieldAdvantageLevel, sourceDeLaCapacite } from '../../engine/combatFeatures/dispatch';
import type { EncounterDef } from '../monde/scene';
import { nomDe } from '../../engine/nom';
import { entreeDeCompte, type EntreeDuCoup, type EntreeDuJournal } from '../../engine/journal';

/** Réserve courante de la bataille (créée à la volée si absente). */
function poolsOf(battle: { advantagePools?: AdvantagePools }): AdvantagePools {
  return (battle.advantagePools ??= emptyPools());
}

/** Avantage DISPONIBLE pour dépense par `c` : en mode groupe, la réserve de SON camp (source de vérité) ;
 *  sinon son Avantage individuel (LDB). SOURCE UNIQUE des gardes d'abordabilité d'une dépense de camp.
 *  La monture privée d'élan n'en dépense pas. PUR : lit la bataille sans y créer de réserve. AA 67 l.42 */
export function spendableAdvantage(battle: { advantagePools?: AdvantagePools } | null | undefined, c: Combatant): number {
  if (!groupAdvantage() || !battle) return elanDe(c);
  return priveDElan(c) ? 0 : (battle.advantagePools ?? emptyPools())[advantageCampOf(c)];
}

/** La réserve des camps que lit un gain d'Avantage en mode groupe (copie), `null` hors de lui ou sans bataille. PUR. */
function reserveDe(battle: { advantagePools?: AdvantagePools } | null | undefined): AdvantagePools | null {
  return groupAdvantage() && battle ? { ...(battle.advantagePools ?? emptyPools()) } : null;
}

/** Le fait d'Avantage de `c` porté de `de` à `total`, `null` sans variation. */
function variation(c: Combatant, de: number, total: number, cat: Catalogue): FaitDAvantage | null {
  return total === de ? null : faitDElan(c, total - de, total, cat);
}

/** Le gain de `n` Avantages par `c`, qui en tient `avant`, par la règle `regle` : en mode groupe (`reserve`), à la
 *  réserve de son camp, `total` = la réserve ; `null` sans variation, ou quand la règle ne joue pas. LDB 10 l.362 ;
 *  AA 86 l.51 ; CRB 021 l.199 ; LDB 14 l.195-196 ; AA 84 l.11-13. PUR. */
function gainDeCamp(reserve: AdvantagePools | null, c: Combatant, avant: number, n: number, regle: RegleDElan, cat: Catalogue): FaitDAvantage | null {
  if (n <= 0 || !peutGagnerLElan(c, cat) || !regleDElanJoue(regle, cat)) return null;
  if (reserve) return variation(c, reserve[advantageCampOf(c)], Math.max(0, reserve[advantageCampOf(c)] + n), cat);
  return variation(c, avant, elanApresGain(avant, n, plafondDElan(c, cat), regle, c, cat), cat);
}

/** Applique les faits d'Avantage `faits` (`null` : aucun) à leurs porteurs, pris dans `porteurs` : en mode groupe, la
 *  réserve du camp, re-projetée (`mirrorPools`) ; sinon l'Avantage du porteur. */
export function appliquerLAvantage(get: Get, faits: readonly (FaitDAvantage | null)[], porteurs: readonly Combatant[]): void {
  const battle = get().battle;
  for (const f of faits) {
    const c = f && porteurs.find((p) => p.id === f.cible);
    if (!f || !c) continue;
    if (groupAdvantage() && battle) {
      const pools = poolsOf(battle);
      pools[advantageCampOf(c)] = f.total;
      mirrorPools(pools, battle.combatants);
    } else poserLElan(c, f.total);
  }
}

/** Le coup que `victime` évite n'a pas porté : l'Avantage `faits` qu'il a déplacé se défait, celui que `victime` tient étant déjà
 *  rendu ; l'issue d'un coup qui n'avait pas touché (`touche` faux) reste acquise, celle de `victime` comprise. LDB 17 l.32 ;
 *  LDB 14 l.3, l.217 */
export function defaireLAvantage(get: Get, faits: readonly FaitDAvantage[], victime: string, touche: boolean, porteurs: readonly Combatant[]): void {
  const enReserve = !!reserveDe(get().battle);
  for (const f of faits) {
    const c = porteurs.find((p) => p.id === f.cible);
    if (!c || (enReserve ? !touche : touche === (f.cible === victime))) continue;
    const avant = reserveDe(get().battle)?.[advantageCampOf(c)] ?? elanDe(c);
    appliquerLAvantage(get, [{ ...f, total: Math.max(0, avant + (touche ? -f.valeur : f.valeur)) }], [c]);
  }
}

/**
 * SEUL point de GAIN d'Avantage en combat (`gainDeCamp`, appliqué), par la règle `regle` ; rend son fait, et un gain marque
 * `c` d'Avantage gagné ce Round. Sans bataille (tests unitaires du moteur), le gain est celui du combattant. LDB 14 l.217
 */
export function campGain(get: Get, c: Combatant, n: number, regle: RegleDElan): FaitDAvantage | null {
  const f = gainDeCamp(reserveDe(get().battle), c, elanDe(c), n, regle, catalogueDu(get()));
  appliquerLAvantage(get, [f], [c]);
  if (f) c.gainedAdvThisRound = true;
  return f;
}

/** Verse au journal le fait d'élan `f` de `c`, de l'entité `entite` s'il en vient ; rien sans fait. */
export const direAuJournal = (get: Get, set: SetFn, c: Combatant, f: FaitDAvantage | null, entite?: EffectSource): void =>
  journaliser(get, set, direLElan(c, f, entite), 'detail', { actorId: c.id });

/** `gagnant` gagne-t-il l'Avantage du Test opposé que `declencheur` a déclenché : en Avantage de groupe, le déclencheur seul. LDB 14 l.206 ; AA 84 l.24 */
const gainALOppose = (gagnant: Combatant, declencheur: Combatant, cat: Catalogue): boolean => gagnant.id === declencheur.id || !groupAdvantage(cat);

/** L'Avantage de `gagnant` au Test opposé que `declencheur` a déclenché, par la règle `regle` (`gainALOppose`). LDB 14 l.206 ; AA 84 l.24 */
export const gagnerALOppose = (get: Get, gagnant: Combatant, declencheur: Combatant, regle: RegleDElan): FaitDAvantage | null =>
  (gainALOppose(gagnant, declencheur, catalogueDu(get())) ? campGain(get, gagnant, 1, regle) : null);

/** L'Avantage d'un coup, avant l'une de ses phases : celui de l'attaquant, de la cible, et la réserve des camps en mode
 *  groupe (`null` hors de lui). */
export interface EtatDAvantage { attaquant: number; cible: number; reserve: AdvantagePools | null }

/** L'état d'Avantage du coup de `attaquant` sur `cible`. PUR. */
export function etatDAvantage(battle: { advantagePools?: AdvantagePools } | null | undefined, attaquant: Combatant, cible: Combatant): EtatDAvantage {
  return { attaquant: elanDe(attaquant), cible: elanDe(cible), reserve: reserveDe(battle) };
}

/** Le Renversement joué au coup : l'entité qui le porte, et les faits qu'il pose, le gain du gagnant et la perte du
 *  perdant qu'aucune autre règle ne lui inflige. LDB 10 ; AA 86 l.87-93 */
export interface RenversementDuCoup { source: EffectSource; faits: FaitDAvantage[] }

/** Ce que l'Avantage d'une phase du coup devient : ses faits, l'état qu'ils laissent, le Renversement joué, et `aGagne`
 *  quand le générateur de la phase (l'attaquant à la touche, la cible après le coup) en prend la branche de gain. */
export interface AvantageDuCoup { faits: FaitDAvantage[]; etat: EtatDAvantage; renversement?: RenversementDuCoup; aGagne: boolean }

/**
 * L'AVANTAGE D'UN COUP, au jet comme à l'application ; ne tire rien. `touche` : celui de l'attaquant vainqueur, sauf
 * `differe` (Maniement de deux armes) ; `apresCoup` : celui du défenseur vainqueur, les pertes, le Porte-Bouclier.
 * Chaque mouvement lit l'état laissé par le précédent. LDB 13 l.123, l.125 ; LDB 10 ; AA 86 l.87-93 ; LDB 14 l.217 ;
 * AA 84 l.29-37 ; LDB 10 l.968 ; LDB 10 l.763-769 ; CRB 037 l.11, l.17. PUR.
 */
export function avantageDuCoup(
  phase: 'touche' | 'apresCoup',
  res: Pick<AttackResult, 'advantageTo' | 'hit' | 'woundsLost' | 'parryWeapon' | 'opposant'>
    & { attackerDetail?: { success: boolean }; defenderDetail?: { success: boolean } },
  arme: Weapon,
  attaquant: Combatant, cible: Combatant, etat: EtatDAvantage, differe: boolean, cat: Catalogue,
): AvantageDuCoup {
  const e: EtatDAvantage = { ...etat, reserve: etat.reserve && { ...etat.reserve } };
  const faits: FaitDAvantage[] = [];
  let renversement: RenversementDuCoup | undefined;
  const avantDe = (c: Combatant): number => (c === attaquant ? e.attaquant : e.cible);
  const sansAvantage = resolveQualities(arme, cat).some((q) => q.caps?.sansAvantage); // EW 19 l.66
  const poser = (f: FaitDAvantage | null): void => {
    if (!f || (sansAvantage && f.cible === attaquant.id)) return;
    faits.push(f);
    if (e.reserve) {
      e.reserve[advantageCampOf(f.cible === attaquant.id ? attaquant : cible)] = f.total;
      e.attaquant = e.reserve[advantageCampOf(attaquant)];
      e.cible = e.reserve[advantageCampOf(cible)];
    } else if (f.cible === attaquant.id) e.attaquant = f.total;
    else e.cible = f.total;
  };
  // AA 86 l.87-93 ; LDB 10 ; #4785 (arbitrage 2026-11-23).
  const perdre = (c: Combatant, regle: RegleDElan): void => poser(variation(c, avantDe(c), elanApresPerte(avantDe(c), 'tout', regle, c, cat, (c === attaquant ? cible : attaquant).id), cat));
  const vaincre = (gagnant: Combatant, perdant: Combatant, regle: RegleDElan): void => {
    const renverse = arme.type === 'melee' && !estDistrait(gagnant);
    const voler = (source: EffectSource, vol: () => void): void => {
      const debut = faits.length;
      vol();
      renversement = { source, faits: faits.slice(debut) };
    };
    const volDUn = renverse ? sourceDeLaCapacite(gagnant, 'stealOne') : undefined;
    if (volDUn) {
      const reserve = e.reserve;
      if (!reserve) return poser(gainDeCamp(null, gagnant, avantDe(gagnant), 1, regle, cat));
      const de = advantageCampOf(perdant);
      const vers = advantageCampOf(gagnant);
      const gagner = (): void => poser(variation(gagnant, reserve[vers], elanApresGain(reserve[vers], 1, Number.POSITIVE_INFINITY, regle, gagnant, cat), cat));
      if (reserve[de] > 0 && de !== vers) {
        return voler(volDUn, () => {
          poser(variation(perdant, reserve[de], elanApresPerte(reserve[de], 1, 'opposeDeMeleePerdu', perdant, cat), cat));
          gagner();
        });
      }
      return gagner();
    }
    const pris = avantDe(perdant);
    const volTotal = renverse && pris > 1 ? sourceDeLaCapacite(gagnant, 'stealAdvantage') : undefined;
    if (volTotal) {
      return voler(volTotal, () => {
        poser(variation(gagnant, avantDe(gagnant), elanApresGain(avantDe(gagnant), pris, plafondDElan(gagnant, cat), regle, gagnant, cat), cat));
        if (gagnant === attaquant) perdre(perdant, 'opposeDeMeleePerdu');
      });
    }
    if (gainALOppose(gagnant, attaquant, cat)) poser(gainDeCamp(e.reserve, gagnant, avantDe(gagnant), 1, regle, cat));
  };
  // Le coup est un Test opposé de Corps à corps, ou une touche sans opposition.
  const oppose = arme.type === 'melee' && !!res.defenderDetail;
  let aGagne = false;
  if (phase === 'touche') {
    if (res.advantageTo === 'attaquant' && !differe) {
      vaincre(attaquant, cible, oppose ? 'opposeDeMeleeGagne' : 'toucheSansOpposition');
      aGagne = !sansAvantage;
    }
  } else {
    if (res.advantageTo === 'defenseur') {
      // LDB 13 l.125 ; CRB 037 l.11
      if (arme.type === 'melee' || coeurDeLaPartie(cat) === '5e') {
        vaincre(cible, attaquant, res.parryWeapon ? 'opposeDeMeleeGagne' : 'opposeGagneParEsquive');
        aGagne = true;
      }
      if (!groupAdvantage()) perdre(attaquant, 'opposeDeMeleePerdu');
    }
    const ad = res.attackerDetail;
    const dd = res.defenderDetail;
    const issueDe = (camp: 'attaquant' | 'defenseur'): IssueDOppose | null =>
      (!dd ? null : res.advantageTo === null ? 'egalite' : res.advantageTo === camp ? 'gagne' : 'perdu');
    if (arme.type === 'melee' && ad && testDeCorpsACorpsRate(ad.success, issueDe('attaquant'))) perdre(attaquant, 'meleeRate');
    if (res.parryWeapon && dd && testDeCorpsACorpsRate(dd.success, issueDe('defenseur'))) perdre(cible, 'meleeRate');
    if (arme.type === 'melee' && issueDe('defenseur') === 'perdu' && !groupAdvantage()) perdre(cible, 'opposeDeMeleePerdu');
    if (res.hit && res.woundsLost && res.opposant === undefined && !groupAdvantage()) perdre(cible, 'degats');
    const bouclier = res.advantageTo === 'attaquant' ? shieldAdvantageLevel(cible, res.parryWeapon) : 0;
    if (bouclier) {
      poser(gainDeCamp(e.reserve, cible, e.cible, bouclier, 'contenu', cat));
      aGagne = true;
    }
  }
  return { faits, etat: e, ...(renversement ? { renversement } : {}), aGagne };
}

/** Les faits du Renversement de `coup`, chacun à son porteur pris dans `porteurs`, à la source de l'entité qui le porte ;
 *  rien sans Renversement. LDB 10 ; AA 86 l.87-93 */
export function faitsDuRenversement(coup: AvantageDuCoup, porteurs: readonly Combatant[]): EntreeDuJournal[] {
  const r = coup.renversement;
  if (!r) return [];
  return r.faits.flatMap((f) => porteurs.filter((p) => p.id === f.cible).map((p) => entreeDeFait(p, f, { entite: r.source })));
}

/** L'Avantage de l'attaquant du coup de `pa` est différé : Maniement de deux armes. LDB 10 l.763-769. */
export const avantageDiffere = (pa: Pick<AttaqueDue, 'dualMode' | 'dualSecond'>): boolean => !!pa.dualMode || !!pa.dualSecond;

/** Un dé reste-t-il à tirer avant l'après-coup du coup `res` : une Blessure critique au compte, le Critique de
 *  l'attaquant qui perd le Test opposé, le double défensif d'une Parade. LDB 13 l.183 ; LDB 14 l.3 ; LDB 62 l.276. */
function deAvantLApresCoup(res: AttackResult, arme: Weapon, compte: CompteDesCritiques): boolean {
  if (compte.critiques.length) return true;
  const ad = res.attackerDetail;
  const dd = res.defenderDetail;
  if (arme.type !== 'melee' || !dd) return false;
  return (!!ad?.success && isDoubleRoll(ad.roll) && !res.hit && !rateSurLocalisationAbsente(res)) || (dd.success && isDoubleRoll(dd.roll) && !!res.parryWeapon);
}

/** L'entrée du coup `entree` dite d'après l'élan qu'il a fait gagner à sa cible `cible` (`faits`) : un coup `rate`, sans
 *  chiffres de touche, dont la cible gagne devient « rate, et la cible gagne », dans l'unité du fait, avec ses incidents.
 *  LDB 13 l.123 ; CRB 037 l.11 */
export function coupDApresLElan(entree: EntreeDuCoup, rate: boolean, faits: readonly FaitApplique[], cible: Combatant): EntreeDuCoup {
  if (!rate || 'chiffres' in entree) return entree;
  const { issue, incidents } = entree;
  const gain = faits.find((f): f is FaitDAvantage => f.genre === 'avantage' && f.cible === cible.id && f.valeur > 0);
  return gain && 'cible' in issue
    ? { sorte: 'coup', issue: { genre: 'rateEtAvantage', attaquant: issue.attaquant, cible: nomDe(cible), unite: gain.unite, n: gain.valeur }, ...(incidents ? { incidents } : {}) }
    : entree;
}

/** L'Avantage du coup `res` au jet (`avantageDuCoup`) : la touche, puis l'après-coup tant qu'aucun dé non tiré ne le
 *  précède (`deAvantLApresCoup`) ; rien d'une mort automatique. `compte` : celui du déroulé des Blessures critiques (`faitsAuJet`).
 *  LDB 16 l.113. PUR. */
export function avantagesAuJet(
  battle: { advantagePools?: AdvantagePools } | null | undefined, res: AttackResult, arme: Weapon,
  attaquant: Combatant, cible: Combatant, compte: CompteDesCritiques, differe: boolean, cat: Catalogue,
): FaitDAvantage[] {
  if (res.hit && res.autoKill) return [];
  const touche = avantageDuCoup('touche', res, arme, attaquant, cible, etatDAvantage(battle, attaquant, cible), differe, cat);
  if (deAvantLApresCoup(res, arme, compte)) return touche.faits;
  const woundsLost = res.hit && (compte.blessures || compte.mortSubite) ? compte.blessures : res.woundsLost;
  return [...touche.faits, ...avantageDuCoup('apresCoup', { ...res, woundsLost }, arme, attaquant, cible, touche.etat, differe, cat).faits];
}

/**
 * SEUL point de DÉPENSE d'Avantage en combat — symétrique de `campGain` : `n` Avantages débités de la réserve du camp
 * de `c`, re-projetée, en mode groupe ; de `c` sinon, et sans bataille. Rend le fait de la variation réelle, `null` sans
 * elle. AA 84 l.29 ; LDB 14 l.217
 */
export function campSpend(get: Get, c: Combatant, n: number): FaitDAvantage | null {
  if (n <= 0) return null;
  const battle = get().battle;
  const avant = spendableAdvantage(battle, c);
  if (!groupAdvantage() || !battle) perdreLElan(c, n, 'contenu', catalogueDu(get()));
  else {
    const pools = poolsOf(battle);
    pools[advantageCampOf(c)] = avantageApresDepense(get, c, n);
    mirrorPools(pools, battle.combatants);
  }
  return variation(c, avant, spendableAdvantage(battle, c), catalogueDu(get()));
}

/** SEUL transfert d'élan, d'1 à chacun des `receveurs` par élan que `donneur` perd, à l'action `action` : sans `apresReussite`, il le perd
 *  tout de suite (`campSpend`), une fois, et le Flow rendu le donne ; avec, le Flow rendu, joué à la réussite du Test, le
 *  transfère une fois, puis une fois de plus par DR, tant que l'élan dépensable de `donneur` le paie. CRB 037 l.29 ;
 *  CRB 021 l.228 ; LDB 09 l.128 */
export function cederLeMomentum(get: Get, set: SetFn, donneur: Combatant, receveurs: readonly Combatant[], action: ActionId, apresReussite = false): Flow {
  const don: Flow[] = receveurs.map((r) => ({ kind: 'effet', effet: { type: 'ops', on: 'heros', heroId: r.id, ops: [{ op: 'gainAdvantage', amount: 1 }] } }));
  if (!apresReussite) {
    direAuJournal(get, set, donneur, campSpend(get, donneur, 1), { kind: 'action', id: action });
    return { kind: 'sequence', etapes: don };
  }
  const transfert: Flow = { kind: 'sequence', etapes: [{ kind: 'effet', effet: { type: 'ops', on: 'heros', heroId: donneur.id, ops: [{ op: 'spendAdvantage', amount: 1 }] } }, ...don] };
  return {
    kind: 'sequence',
    etapes: Array.from({ length: spendableAdvantage(get().battle, donneur) }, (_, dr): Flow => (dr ? { kind: 'si', condition: { kind: 'slThreshold', op: '>=', value: dr }, alors: transfert } : transfert)),
  };
}

/** La clé de `freeAttacksThisTurn` de l'attaque achetée du Turn. CRB 037 l.21 */
const ATTAQUE_ACHETEE = 'momentum';

/** `c` peut-il acheter une attaque au prix `cout` : gratuite, ou `ATTAQUE_ACHETEE` non posée ce Turn sous
 *  `uneAttaqueAcheteeParTour` et payée par son Avantage dépensable. Prédicat unique des offres et d'`acheterUneAttaque`.
 *  CRB 037 l.21 ; CRB 116 l.15 */
export const attaquePayable = (battle: Parameters<typeof spendableAdvantage>[0], c: Combatant, cout: number, cat: Catalogue): boolean =>
  cout <= 0 || ((!regleDElanJoue('uneAttaqueAcheteeParTour', cat) || !c.freeAttacksThisTurn?.[ATTAQUE_ACHETEE]) && spendableAdvantage(battle, c) >= cout);

/** `c` n'a plus d'attaque achetée ce Turn. */
function oublierLAchat(c: Combatant): void {
  if (!c.freeAttacksThisTurn?.[ATTAQUE_ACHETEE]) return;
  const { [ATTAQUE_ACHETEE]: _achetee, ...reste } = c.freeAttacksThisTurn;
  c.freeAttacksThisTurn = reste;
}

/** `c` achète une attaque, que nomme `entite`, au prix de `cout` d'Avantage : `false` sans rien changer quand il ne le peut plus ce Turn
 *  ou que son Avantage ne le paie pas (`attaquePayable`) ; sinon la dépense (`campSpend`) au journal, et l'achat du Turn
 *  compté sous `uneAttaqueAcheteeParTour`. Un prix nul n'achète rien. Seul point de dépense d'une attaque achetée.
 *  CRB 037 l.21 ; CRB 116 l.15 */
export function acheterUneAttaque(get: Get, set: SetFn, c: Combatant, cout: number, entite?: EffectSource): boolean {
  if (cout <= 0) return true;
  const cat = catalogueDu(get());
  if (!attaquePayable(get().battle, c, cout, cat)) return false;
  direAuJournal(get, set, c, campSpend(get, c, cout), entite);
  if (regleDElanJoue('uneAttaqueAcheteeParTour', cat)) c.freeAttacksThisTurn = { ...c.freeAttacksThisTurn, [ATTAQUE_ACHETEE]: 1 };
  return true;
}

/** L'achat d'une attaque (`acheterUneAttaque`) défait avant d'être joué : l'Avantage rendu (`campRestitue`)
 *  et l'attaque du Turn de nouveau achetable. CRB 037 l.21 */
export function rendreLAttaqueAchetee(get: Get, c: Combatant, cout: number): void {
  if (cout <= 0) return;
  campRestitue(get, c, cout);
  oublierLAchat(c);
}

/** Le Turn change : l'attaque achetée se rachète, pour tous les combattants. CRB 037 l.21 ; #6163 (arbitrage
 *  2026-12-07 : « Le Turn en cours, quel qu'il soit ») */
export function remettreLesAttaquesAchetees(combatants: readonly Combatant[], cat: Catalogue): void {
  if (!regleDElanJoue('uneAttaqueAcheteeParTour', cat)) return;
  for (const c of combatants) oublierLAchat(c);
}

/** Fournisseur des hooks d'Avantage d'`OpsCtx` (`engine/ops/contexte.ts`) : l'op `gainAdvantage` gagne par
 *  `campGain`, l'op `spendAdvantage` dépense par `campSpend`. CRB 116 l.15 */
export function campAdvantageHooks(get: Get): Required<Pick<OpsCtx, 'onGainAdvantage' | 'onSpendAdvantage'>> {
  return {
    onGainAdvantage: (c, n) => campGain(get, c, n, 'contenu'),
    onSpendAdvantage: (c, n) => campSpend(get, c, n === 'tout' ? spendableAdvantage(get().battle, c) : n),
  };
}

/** Les pertes d'élan d'une manche de séquence (`sequenceRoundOps`) : tout, par chaque règle de `pertes`, et le fait
 *  d'Avantage de la perte réelle ; 1 par `finDeRound` à chacun des `autres`. LDB 14 l.217 ; CRB 037 l.17 ; AA 84 l.41-43 */
export function perdreLElanDeLaManche(
  get: Get<Jeu & Partial<CatalogueDeLaPartie>>,
  pertes: readonly { c: Combatant; regles: readonly RegleDElan[] }[],
  autres: readonly Combatant[],
  source: EffectSource | undefined,
): EntreeDuJournal[] {
  const cat = catalogueDu(get());
  const faits: EntreeDuJournal[] = [];
  for (const { c, regles } of pertes) {
    for (const regle of regles) faits.push(...direLElan(c, perdreLElan(c, 'tout', regle, cat), source));
  }
  for (const c of autres) faits.push(...direLElan(c, perdreLElan(c, 1, 'finDeRound', cat)));
  return faits;
}

/** Avantage que `c` lira APRÈS `campSpend(get, c, n)` — le solde que le débit pose, SOURCE UNIQUE du
 *  débit et de l'aperçu d'un geste qui le paie (le jet se tire sur l'Avantage restant). */
export function avantageApresDepense(get: Get<Jeu & Partial<CatalogueDeLaPartie>>, c: Combatant, n: number): number {
  return elanApresPerte(spendableAdvantage(get().battle, c), Math.max(0, n), 'contenu', c, catalogueDu(get()));
}

/**
 * RESTITUTION d'Avantage dépensé pour un geste ANNULÉ avant d'être joué — l'inverse exact de
 * `campSpend` (même réserve, même projection). Ce n'est pas un GAIN : ni Distraire ni le plafond de
 * gain ne s'y appliquent, l'Avantage rendu sortait déjà de cette réserve.
 */
function campRestitue(get: Get, c: Combatant, n: number): void {
  if (n <= 0) return;
  const battle = get().battle;
  if (!groupAdvantage() || !battle) {
    poserLElan(c, elanDe(c) + n);
    return;
  }
  const pools = poolsOf(battle);
  addToPool(pools, advantageCampOf(c), n);
  mirrorPools(pools, battle.combatants);
}

/**
 * Réconcilie la réserve du camp de `c` avec son élan après une op qui l'a complété sans passer par
 * `campGain`/`campSpend` (`topUpAdvantage`), puis re-projette ; sans effet hors mode groupe. Idempotent. MDG 82 l.11
 */
export function reconcileAdvantageToPool(get: Get, c: Combatant): void {
  const battle = get().battle;
  if (!groupAdvantage() || !battle || priveDElan(c)) return;
  const pools = poolsOf(battle);
  const camp = advantageCampOf(c);
  if (elanDe(c) !== pools[camp]) {
    pools[camp] = Math.max(0, elanDe(c));
    mirrorPools(pools, battle.combatants);
  }
}

/**
 * Fournisseur de `OpsCtx.onOpposingAdvantage` (`engine/ops/contexte.ts`), appelé par l'op `topUpAdvantage{feedOpposingPool}`
 * quand elle s'exécute : crédite de `n` la réserve du camp opposé à `c`, après y avoir réconcilié la réserve du camp de
 * `c` avec l'élan que l'op vient de compléter (`reconcileAdvantageToPool` passe après), re-projette et journalise ; sans
 * effet hors mode groupe. MDG 82 l.11-13 ; AA 84 l.11-13
 */
export function creditOpposingAdvantage(get: Get, c: Combatant, n: number): EntreeDuJournal[] {
  if (n <= 0) return [];
  const battle = get().battle;
  if (!groupAdvantage() || !battle) return [];
  const pools = poolsOf(battle);
  const own = advantageCampOf(c);
  if (!priveDElan(c) && elanDe(c) !== pools[own]) pools[own] = Math.max(0, elanDe(c));
  const opposing: AdvantageCamp = own === 'allies' ? 'adversaires' : 'allies';
  addToPool(pools, opposing, n);
  mirrorPools(pools, battle.combatants);
  return [entreeDeCompte({ flux: 'combat', quoi: 'reserveAlimentee', par: { id: c.id, nom: nomDe(c) }, camp: opposing, n, total: pools[opposing] })];
}

/** Le transfert de domination de fin de Round, en mode groupe (`dominationTransfer`), pondéré par
 *  `advantageTransferWeight` ; mute les réserves, re-projette et rend son entrée de journal. AA 84 l.43 ; AA 86 l.43 */
export function roundEndAdvantageTransfer(battle: { advantagePools?: AdvantagePools; combatants: Combatant[] }): EntreeDuJournal[] {
  const pools = poolsOf(battle);
  const issue = dominationTransfer(pools, battle.combatants, (c) => !isOutOfAction(c), (c) => advantageTransferWeight(c));
  mirrorPools(pools, battle.combatants);
  return issue ? [entreeDeCompte({ flux: 'combat', quoi: 'domination', camp: issue.dominant, pris: issue.pris, reserves: { ...pools } })] : [];
}

/** Marqueurs de rencontre (AA 84 l.45-65) qui dérivent une circonstance d'Avantage initial — `EncounterDef`
 *  les porte en camp 'groupe'/'ennemis' (comme `surprise`) ; `startAdvantagePools` les convertit en `AdvantageCamp`. */
type EncounterAdvantageMarkers = Pick<EncounterDef, 'maneuverability' | 'threat' | 'terrain'>;

/** 'groupe'/'ennemis' (naming éditeur, cf. `EncounterDef.surprise`) → `AdvantageCamp` du moteur. */
function markerCamp(side: 'groupe' | 'ennemis'): AdvantageCamp {
  return side === 'groupe' ? 'allies' : 'adversaires';
}

/** Réserves de départ (AA 84 l.45-65). AUTO-dérivé de ce que le moteur/la rencontre connaissent au
 *  lancement : Surnombre (ratio de combattants actifs), Surprise (embuscade), et — via les marqueurs
 *  éditables de la rencontre (`EncounterDef.maneuverability`/`.threat`/`.terrain`) — Manœuvrabilité /
 *  Menace / Terrain. Marqueur absent → circonstance non applicable pour cette rencontre. */
export function startAdvantagePools(all: Combatant[], doSurprise: boolean, markers?: EncounterAdvantageMarkers): AdvantagePools {
  const allies = all.filter((c) => campOf(c) === 'groupe' && !isOutOfAction(c)).length;
  const foes = all.filter((c) => campOf(c) !== 'groupe' && !isOutOfAction(c)).length;
  const circ: InitialAdvantageCircumstances = {};
  if (allies > foes && foes > 0) circ.outnumber = { camp: 'allies', ratio: allies / foes };
  else if (foes > allies && allies > 0) circ.outnumber = { camp: 'adversaires', ratio: foes / allies };
  if (doSurprise) circ.surprise = 'adversaires'; // l'embuscade de rencontre surprend le groupe (camp adverse)
  if (markers?.maneuverability) circ.maneuverability = markerCamp(markers.maneuverability);
  if (markers?.threat) circ.threat = { camp: markerCamp(markers.threat.camp), tier: markers.threat.tier };
  if (markers?.terrain) circ.terrain = { camp: markerCamp(markers.terrain.camp), heavy: !!markers.terrain.heavy };
  return initialAdvantagePools(circ);
}
