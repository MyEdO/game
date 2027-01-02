/**
 * Les REFUS ÉLÉMENTAIRES du tour, purs : chacun rend `null` (ouvert) ou sa raison. Les gates du registre
 * (`actionRegistry.ts`) et les verdicts de geste (`refusDeCourse`, `combat/desengagement.ts`) les composent :
 * chaque condition n'a qu'un site. Purs, ils ne lisent que l'acteur, son combat et sa scène ; imports du noyau :
 * `infraction.ts` (ce que le dieu d'un combattant lui interdit), `mount.ts` (`mountMovement`, `mountOf`, `sansTourPropre`, l'Action de la monture), `monde/combatants.ts` (`inBattleId`), `combat/surnombre.ts`
 * (`bouclierDuBinome`), `monde/porteurs.ts` et `monde/lineOfSight.ts` (qui est en vue, à quelle distance).
 */
import { isPrayerFamily } from '../engine/combatFeatures/types';
import { casterTalents } from '../engine/grimoire';
import { attaqueImposee, toursImposes } from '../engine/tourImpose';
import { vehiculeDeBord } from './monde/shipPostes';
import { sourceDuCodex, type Combatant, type EffectSource } from '../engine/types';
import { opsDuPorteur, passiveMods } from '../engine/trauma';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { entreeDe, type Catalogue, type EntreeDuDataset } from '../data/schemas/catalogue/catalogue';
import type { BattleState } from './etatDeBataille';
import type { Jeu } from './etat';
import { type Scene } from './monde/scene';
import { echelleDe } from '../geometry/grid';
import { detourneDe, isEngaged } from '../engine/engagement';
import { conditionGating } from '../engine/porteeDUnTest';
import { isActionLocked, refusVerrouDAction } from '../engine/conditions';
import { isOutOfAction } from '../engine/poseDesEtats';
import { isInanimate } from '../engine/structures';
import { isFrenzied, estSaProie } from '../engine/psychology';
import { campOf } from '../engine/relations';
import type { PorteeDAssaut } from '../data/schemas/grammaire/valeurs/enums';
import { sourcesEnVue } from './monde/porteurs';
import { distanceDeCombat, type VoileDeVue } from './monde/lineOfSight';
import { hasCapability } from '../engine/capabilities';
import { hasNoRun } from '../engine/traits/dispatch';
import { adversairesEngages, bouclierDuBinome } from './combat/surnombre';
import { isVehicle } from '../engine/coque';
import { castInfoIsPrayer, prayerForActionBy, type SpellLike } from '../engine/canauxDeMagie';
import {
  armesDuTirRapide,
  attaqueAvantLeRoundDe,
  momentumDIncantationLibre,
  niDIncantationLibre,
} from '../engine/combatFeatures/dispatch';
import { spendableAdvantage } from './combat/advantagePool';
import {
  mountMovement,
  refusDuMouvement,
  sansTourPropre,
  actionDeLaMonturePrise,
  courtSansAction,
  refusEnVol,
} from './mount';
import { corpsDuCouple, inBattleId } from './monde/combatants';
import { nomDe } from '../engine/nom';
import { degreDuCiel } from '../engine/ciel';
import { weatherMovementWalkOnly } from '../engine/travelStages';
import { agressionDe, enfreint } from './infraction';
import type { RaisonDuRefus } from '../engine/raisonsDuRefus';
import { dataLabel } from '../data/schemas/dataLabel';

/** Ce que l'action `def` prend à `c` dans l'économie du Tour : `coutDuCavalier` à qui est monté, sinon `coutAction`.
 *  SOURCE UNIQUE de ce coût, du verdict comme de l'affichage. CRB 036 l.239 */
export const coutDeLAction = (def: Pick<EntreeDuDataset<'actions'>, 'coutAction' | 'coutDuCavalier'>, c: Pick<Combatant, 'mountId'>): EntreeDuDataset<'actions'>['coutAction'] =>
  (c.mountId ? def.coutDuCavalier : undefined) ?? def.coutAction;

/** La Course de `c` ne lui prend-elle rien du Tour (`coutDeLAction` de l'action `course`) ? CRB 036 l.239 */
export function courseGratuite(c: Combatant, cat: Catalogue): boolean {
  const def = entreeDe('actions', 'course', cat);
  return !!def && coutDeLAction(def, c) === 'gratuit';
}

/** L'Action du Tour est dépensée. */
export function refusActionDepensee(battle: Pick<BattleState, 'acted'>): RaisonDuRefus | null {
  return battle.acted ? { motif: 'actionSpent' } : null;
}

/** Le set d'armes a déjà changé ce Tour (plafond MAISON de 1×/tour, `panoplie`, `actions.json`). */
export function refusSetDejaChange(battle: Pick<BattleState, 'loadoutSwapped'>): RaisonDuRefus | null {
  return battle.loadoutSwapped ? { motif: 'loadoutSwapped' } : null;
}

/** Le porteur est hors de combat (`isOutOfAction`) : la porte d'un geste gratuit, qu'un État qui prive d'Action laisse ouvert. LDB 13 l.106 */
export const refusHorsDAction = (c: Combatant, cat: Catalogue = catalogueDuProcessus()): RaisonDuRefus | null =>
  (isOutOfAction(c, cat) ? { motif: 'unableToAct' } : null);

/** Le porteur ne peut pas agir : hors de combat (`refusHorsDAction`), ou privé de son Action par une source que le refus nomme
 *  (`conditionGating`). La porte de tout geste qu'un héros accomplit lui-même sans Test ; un Test a la sienne
 *  (`peutTenter`). LDB 16 l.113, l.125 */
export function refusHorsDEtatDAgir(c: Combatant, cat: Catalogue = catalogueDuProcessus()): RaisonDuRefus | null {
  const source = conditionGating(c, cat).noAction;
  return refusHorsDAction(c, cat) ?? (source ? { motif: 'actionInterdite', qui: nomDe(c), source } : null);
}

/** Un statut ou un effet interdit à `c` l'attaque à la `portee`, toutes deux pour `all` (`conditionGating`), et le refus le
 *  nomme. CRB 042 l.61 ; VDM 51 l.310 */
export function refusDAttaquer(c: Combatant, portee: PorteeDAssaut, cat: Catalogue): Extract<RaisonDuRefus, { motif: 'attaqueInterdite' }> | null {
  const { interdit } = conditionGating(c, cat);
  const source = portee === 'all' ? interdit.get('melee') && interdit.get('distance') : interdit.get(portee);
  return source ? { motif: 'attaqueInterdite', qui: nomDe(c), portee, source } : null;
}

/** La cible que son tour impose à `c` (`attaqueImposee`) : celle que son invocateur désigne, ou la plus proche en Ligne de Vue, sous `proiesDAbord` l'une de ses proies s'il en voit (`estSaProie`), à distance égale celle que son dieu ne
 *  protège pas (`enfreint`), puis la plus blessée,
 *  parmi ses adversaires, ses alliés, ou toutes les créatures hors de son couple ; `null` sans contrainte, ou sans personne en vue. Un
 *  État qui impose la fuite (`doitFuir`) passe avant l'effet ; celle dont il est détourné (`detourneDe`) ne l'est jamais. LDB 09 l.219 ; LDB 21 l.33 ; LDB 40 l.25-31 ; LDB 16 l.52 ; AA 40 l.69 ; VDM 51 l.108 ; CRB 074 l.91 ; LSS 55 l.45 */
export function cibleImposee({ scene, battle, gameTime }: Pick<Jeu, 'scene' | 'battle' | 'gameTime'>, voile: () => VoileDeVue, c: Combatant, cat: Catalogue): Combatant | null {
  const imposee = attaqueImposee(c, cat, battle?.combatants);
  if (!battle || !scene || !imposee || !c.pos || (!isFrenzied(c) && doitFuir(battle, c, cat))) return null;
  const couple = corpsDuCouple(battle, c);
  const enVue = [...sourcesEnVue(battle, scene, voile(), c, (e) => !isOutOfAction(e, cat) && !detourneDe(c, e, battle.combatants, cat)
    && (imposee.parmi === 'designee' ? e.id === imposee.designee : imposee.parmi === 'tous' ? !isInanimate(e) && !couple.includes(e) : imposee.parmi === 'allies' ? !isInanimate(e) && !couple.includes(e) && campOf(e) === campOf(c) : campOf(e) !== campOf(c)), cat)];
  const protegee = (e: Combatant): number => Number(enfreint(c, [agressionDe(e)], gameTime, cat));
  const autre = (e: Combatant): number => Number(!!imposee.proiesDAbord && !estSaProie(c, e, cat));
  return enVue.sort((a, b) => autre(a) - autre(b) || distanceDeCombat(scene, c, a, cat) - distanceDeCombat(scene, c, b, cat) || protegee(a) - protegee(b) || a.wounds.current - b.wounds.current)[0] ?? null;
}

/** Le refus de tout autre geste que l'attaque de `cible` (`cibleImposee`) : il nomme l'effet qui l'impose, ou dit la Frénésie
 *  par `sousLaFrenesie`. LDB 21 l.33 */
export function refusHorsDeLaCibleImposee(c: Combatant, cible: Combatant, sousLaFrenesie: 'frenzyMustAttack' | 'frenesieDoitCharger', cat: Catalogue): RaisonDuRefus {
  const source = attaqueImposee(c, cat)?.source;
  return source ? { motif: 'attaqueImposee', qui: nomDe(c), cible: nomDe(cible), source } : { motif: sousLaFrenesie, qui: nomDe(c), cible: nomDe(cible) };
}

/** Un sorcier tient-il `c` dans `battle` : l'un de son camp, hors Prière, debout ? Son camp n'en compte aucun : seul un invoqué est sans maître. LDB 85 l.140 */
const unSorcierLeTient = ({ combatants }: Pick<BattleState, 'combatants'>, c: Combatant, cat: Catalogue): boolean => {
  const sorciers = combatants.filter((x) => campOf(x) === campOf(c) && casterTalents(x, cat).some((t) => !isPrayerFamily(t.kind)));
  return sorciers.length ? sorciers.some((x) => !isOutOfAction(x, cat)) : !c.summon;
};

/** Le déplacement que son tour impose à `c` : `errer`, ou `rejoindre` (`toursImposes`) ; aucun sous un État qui impose la
 *  fuite (`doitFuir`), ni celui que retient un sorcier debout dans son camp (`sansSorcier`). LDB 16 l.52 ; VDM 51 l.107 ; PDTC 27 l.192 ; LDB 85 l.140 */
export const mouvementImpose = (battle: Pick<BattleState, 'combatants'>, c: Combatant, cat: Catalogue): ReturnType<typeof toursImposes>[number] | undefined =>
  (doitFuir(battle, c, cat) ? undefined : toursImposes(c, cat).find(({ op }) => op.geste !== 'attaquer' && !(op.geste === 'errer' && op.sansSorcier && unSorcierLeTient(battle, c, cat))));

/** Le Mouvement de `c` est à l'effet qui l'impose (`mouvementImpose`), que le refus nomme. */
export function refusDuMouvementImpose(battle: Pick<BattleState, 'combatants'>, c: Combatant, cat: Catalogue): RaisonDuRefus | null {
  const impose = mouvementImpose(battle, c, cat);
  return impose ? { motif: 'mouvementImpose', qui: nomDe(c), source: impose.source } : null;
}

/** `c` ne peut donner son élan à un allié : rien à donner, ou un effet le lui interdit. LDB 09 l.128 ; CRB 037 l.29 ; CRB 074 l.91 */
export function refusDeTransmettreLElan(battle: Parameters<typeof spendableAdvantage>[0], c: Combatant, cat: Catalogue): RaisonDuRefus | null {
  const source = conditionGating(c, cat).elanIntransmissible;
  if (source) return { motif: 'elanIntransmissible', qui: nomDe(c), source };
  return spendableAdvantage(battle, c) > 0 ? null : { motif: 'elanInsuffisant', qui: nomDe(c), cout: 1, avantage: 0 };
}

/** Les sources des attaques d'Arme gratuites « proposées » de `c` sur son tour (`grantFreeAttack when:'available'` en passif,
 *  `passiveMods`), une attaque chacune ; un effet peut lui ôter celles de ses États psychologiques (`gratuitesPerdues`).
 *  LDB 21 l.33 ; EDOC 084 l.59 ; CRB 067 l.436 */
export function sourcesDesGratuitesDArme(c: Combatant, cat: Catalogue): EffectSource[] {
  const { gratuitesPerdues } = conditionGating(c, cat);
  return passiveMods(c, cat).flatMap(({ op, src }) => {
    const source = op.op === 'grantFreeAttack' && op.when === 'available' && src ? sourceDuCodex(src) : undefined;
    return source && !(gratuitesPerdues && source.kind === 'psychologie') ? [source] : [];
  });
}

/** La clé d'imputation (`freeAttacksThisRound`) d'un Tir rapide qui prend l'unique attaque du Round. */
export const TIR_RAPIDE = 'tir-rapide';

/** `c` a pris avant le premier tour l'unique attaque de son Round (`attaqueAvantLeRound`). CRB 021 l.254 */
export const refusAttaqueDuRound = (c: Combatant): RaisonDuRefus | null =>
  (c.freeAttacksThisRound?.[TIR_RAPIDE] ? { motif: 'attaqueDuRoundPrise', qui: nomDe(c) } : null);

/** Pourquoi `c` ne fait pas de Tir rapide dans `battle`, `null` s'il le peut : hors d'état d'agir, son Action à venir déjà
 *  prise, sans arme qui le permette (`armesDuTirRapide`) ; sous `attaqueAvantLeRound`, Engagé. Verdict UNIQUE de l'offre, du geste et de l'IA. LDB 11 l.103 ; CRB 021 l.254 */
export function refusDeTirerAvantLeRound(battle: BattleState, c: Combatant, cat: Catalogue): RaisonDuRefus | null {
  const etat = refusHorsDEtatDAgir(c, cat);
  if (etat) return etat;
  if (c.loseNextAction) return { motif: 'actionSpent' };
  if (!armesDuTirRapide(c, cat).length) return { motif: 'tirRapideSansArme', qui: nomDe(c) };
  return attaqueAvantLeRoundDe(c, cat) && isEngaged(c, battle.combatants, cat) ? { motif: 'alreadyEngaged' } : null;
}

/** Celles de ces sources que `c` n'a pas encore jouées ce Round (compteur partagé `freeAttacksThisTurn['arme']`), la prochaine en
 *  tête. */
export const gratuitesDArmeRestantes = (c: Combatant, cat: Catalogue): EffectSource[] =>
  sourcesDesGratuitesDArme(c, cat).slice(c.freeAttacksThisTurn?.['arme'] ?? 0);

/** Une attaque d'Arme GRATUITE est-elle ENCORE disponible ce Round ? */
export const hasFreeWeaponAttack = (c: Combatant, cat: Catalogue = catalogueDuProcessus()): boolean =>
  !refusAttaqueDuRound(c) && gratuitesDArmeRestantes(c, cat).length > 0;

/** Aucune attaque d'Arme jouable : l'unique attaque du Round prise (`refusAttaqueDuRound`), ou ni l'Action du Tour (`refusActionIndisponible`), ni une attaque d'Arme gratuite qui
 *  reste (`hasFreeWeaponAttack`). LDB 13 l.14 ; LDB 21 l.33 */
export function refusSansFrappeDArme(battle: Pick<BattleState, 'acted'>, c: Combatant, cat: Catalogue = catalogueDuProcessus()): RaisonDuRefus | null {
  return refusAttaqueDuRound(c) ?? (hasFreeWeaponAttack(c, cat) ? null : refusActionIndisponible(battle, c, cat));
}

/** L'Action du Tour n'est pas à prendre : dépensée, ou le porteur hors d'état d'agir. LDB 13 l.14 ; LDB 16 l.125 */
export function refusActionIndisponible(battle: Pick<BattleState, 'acted'>, c: Combatant, cat: Catalogue = catalogueDuProcessus()): RaisonDuRefus | null {
  return refusActionDepensee(battle) ?? refusHorsDEtatDAgir(c, cat);
}

/** Le porteur doit effectuer des Tests de Prière pour son Action (`prayerForActionBy`) : un geste qui
 *  coûte l'Action sans être une Prière est refusé. LDB 40 l.71 */
export function refusPriereImposee(c: Combatant): RaisonDuRefus | null {
  const source = prayerForActionBy(c);
  return source ? { motif: 'priereImposee', qui: nomDe(c), source: dataLabel(source) } : null;
}

/** Un Test de magie est clos ce Tour : l'actif a incanté en Action gratuite ; `spell`, une Prière, reste ouvert.
 *  CRB 021 l.728 */
export function refusDeMagieDuTour(battle: Pick<BattleState, 'magieDuTour'>, spell?: SpellLike): RaisonDuRefus | null {
  return battle.magieDuTour === 'libre' && !(spell && castInfoIsPrayer(spell)) ? { motif: 'magieDuTourClose' } : null;
}

/** `spell` est-il de ceux que `c` incante en Action gratuite : ni Prière ni Rituel, d'un NI au plus celui de sa capacité ?
 *  CRB 021 l.728 */
export const sIncanteEnActionGratuite = (c: Combatant, spell: SpellLike & { isRitual?: boolean }, cat: Catalogue): boolean =>
  !castInfoIsPrayer(spell) && !spell.isRitual && (spell.cn ?? 0) <= niDIncantationLibre(c, cat) && niDIncantationLibre(c, cat) > 0;

/** Verdict UNIQUE de l'incantation de `spell` par `c` en Action gratuite : l'offre, le geste et l'IA. CRB 021 l.728 */
export function refusDIncantationLibre(battle: BattleState, c: Combatant, spell: SpellLike & { isRitual?: boolean }, cat: Catalogue): RaisonDuRefus | null {
  if (!sIncanteEnActionGratuite(c, spell, cat)) return { motif: 'sortHorsDeLActionGratuite', ni: niDIncantationLibre(c, cat) };
  if (battle.magieDuTour) return { motif: 'magieDuTourClose' };
  if (isFrenzied(c)) return { motif: 'frenzyOnly' };
  return refusHorsDAction(c, cat) ?? (spendableAdvantage(battle, c) >= momentumDIncantationLibre(c, cat) ? null : { motif: 'noMomentum' });
}

/** Une coque n'a pas de corps de fantassin (`engine/vehicle.ts`). */
export function refusCoque(c: Combatant): RaisonDuRefus | null {
  return isVehicle(c) ? { motif: 'hullHasNoBody' } : null;
}

/** Le porteur ou l'autre corps de son couple est déjà Engagé (`adversairesEngages`). LDB 15 l.43-49 ; CRB 035 l.45-51 */
export function refusEngage(roster: readonly Combatant[], c: Combatant): RaisonDuRefus | null {
  return adversairesEngages({ active: c, battle: { combatants: roster } }).length ? { motif: 'alreadyEngaged' } : null;
}

/** Le porteur tient une station à bord d'un véhicule sans ponts (`vehiculeDeBord`) : il n'y marche pas. #7491 */
export function refusABord(roster: readonly Combatant[], c: Combatant, cat: Catalogue = catalogueDuProcessus()): RaisonDuRefus | null {
  return vehiculeDeBord(roster, c, cat) ? { motif: 'piedATerreRequis', action: { id: 'pied-a-terre' } } : null;
}

/** Aucun Mouvement à dépenser ce Tour (`mountMovement`, celui de la monture si cavalier), ou la monture l'emporte
 *  (`refusDeLaMontureEmportee`). */
export function refusSansMouvement(scene: Scene | null, battle: BattleState, c: Combatant, cat: Catalogue = catalogueDuProcessus()): RaisonDuRefus | null {
  return mountMovement(battle, c, echelleDe(scene), cat) <= 0 ? { motif: 'cannotMove' } : refusDeLaMontureEmportee(battle, c, cat);
}

/** La monture du cavalier `c`, qui joue son propre tour (`sansTourPropre`), est sous un État qui lui impose de fuir
 *  (`isActionLocked`) : le cavalier ne mène pas le couple. CRB 032 l.55 ; CRB 042 l.67 ; #6793 */
export function refusDeLaMontureEmportee(battle: Pick<BattleState, 'combatants'>, c: Combatant, cat: Catalogue = catalogueDuProcessus()): RaisonDuRefus | null {
  const monture = inBattleId(battle, c.mountId);
  return monture && !sansTourPropre(battle.combatants, monture, cat) && isActionLocked(monture, cat) ? { motif: 'montureEmportee', qui: nomDe(c) } : null;
}

/** `c`, ou la monture qui partage son tour (`sansTourPropre`), est sous un État qui lui impose de fuir (`isActionLocked`).
 *  LDB 16 l.52 ; AA 67 l.48 */
export function doitFuir(battle: Pick<BattleState, 'combatants'>, c: Combatant, cat: Catalogue): boolean {
  const monture = inBattleId(battle, c.mountId);
  return isActionLocked(c, cat) || (!!monture && sansTourPropre(battle.combatants, monture, cat) && isActionLocked(monture, cat));
}

/** Le porteur ne peut pas marcher maintenant : à bord (`refusABord`), emporté par sa monture (`refusDeLaMontureEmportee`), ou
 *  sans Mouvement à prendre (`refusDuMouvement`). */
export function refusDeMarcher(scene: Scene | null, battle: BattleState, c: Combatant, cat: Catalogue): RaisonDuRefus | null {
  const mouvement = refusDuMouvement(battle, c, echelleDe(scene), cat);
  return refusABord(battle.combatants, c, cat) ?? refusDuMouvementImpose(battle, c, cat) ?? refusDeLaMontureEmportee(battle, c, cat)
    ?? (mouvement && mouvement !== 'piedATerreRequis' ? { motif: mouvement, qui: nomDe(c) } : null);
}

/** Un effet ou une capacité retient le porteur au combat (op `forbidFlee`), sauf, `volontaire`, de la fuite qu'un État impose
 *  (`doitFuir`). VDM 57 l.117 ; EDOC 084 l.171 ; LDB 16 l.52 */
export function refusDeFuirSousEffet(battle: Pick<BattleState, 'combatants'>, c: Combatant, cat: Catalogue): RaisonDuRefus | null {
  return opsDuPorteur(c, 'forbidFlee', cat).some((o) => !o.volontaire || !doitFuir(battle, c, cat)) ? { motif: 'retenuAuCombat' } : null;
}

/** Le Mouvement du Tour est déjà entamé. */
export function refusMouvementEntame(battle: Pick<BattleState, 'movementUsed'>): RaisonDuRefus | null {
  return (battle.movementUsed ?? 0) > 0 ? { motif: 'movementStarted' } : null;
}

/** Le Mouvement du Tour n'est pas à donner tout entier : aucun à dépenser, ou déjà entamé. */
export function refusSansMouvementIntact(scene: Scene | null, battle: BattleState, c: Combatant, cat: Catalogue): RaisonDuRefus | null {
  return (isVehicle(c) ? null : refusSansMouvement(scene, battle, c, cat)) ?? refusMouvementEntame(battle);
}

/** Un statut ne laisse que ramper (`gating.movement: 'crawl'`, LDB 16 l.35). */
export function refusRampe(c: Combatant, cat: Catalogue = catalogueDuProcessus()): RaisonDuRefus | null {
  return conditionGating(c, cat).movement === 'crawl' ? { motif: 'prone' } : null;
}

/** Un trait interdit la Course, celui du corps qui court, la monture d'un cavalier (`hasNoRun`, Rampant : MSRC 52 l.41), ou celui de la monture que son
 *  cavalier ne presse pas (`monturePasPressee`, DPG 26 l.21). */
export function refusSansCourse(roster: readonly Combatant[], c: Combatant, cat: Catalogue = catalogueDuProcessus()): RaisonDuRefus | null {
  const monture = c.mountId ? roster.find((m) => m.id === c.mountId) : undefined;
  return hasNoRun(monture ?? c, cat) || (monture && hasCapability(monture, 'monturePasPressee', cat)) ? { motif: 'cannotRun' } : null;
}

/** Le temps que `c` subit ne laisse que marcher : ni Course, ni Charge à sa distance. EDOC 052 l.37, l.78 */
function refusSousLeTemps(c: Combatant, cat: Catalogue): RaisonDuRefus | null {
  const temps = c.ciel?.temps;
  return temps !== undefined && weatherMovementWalkOnly(temps, cat) ? { motif: 'marcheSeulement', temps: dataLabel(degreDuCiel('temps', temps, cat).label) } : null;
}

/** Le porteur est en binôme au bouclier (`bouclierDuBinome`) : ni Course ni Fuite volontaires, sauf fuite forcée par un
 *  État (`isActionLocked`, LDB 16 l.52). ZI 44 l.53 ; #4202 */
export function refusDuBinome(scene: Scene | null, battle: Pick<BattleState, 'combatants'>, c: Combatant, cat: Catalogue = catalogueDuProcessus()): RaisonDuRefus | null {
  const bouclier = bouclierDuBinome(scene, battle.combatants, c, cat);
  if (!bouclier || isActionLocked(c, cat)) return null;
  return { motif: 'binomeAuBouclier', bouclier: dataLabel(bouclier.label), tientLeBouclier: c.weapons.includes(bouclier) };
}

/** Ce que la Course exige du PORTEUR (LDB 15 l.41 ; Brisé : LDB 16 l.52), et du corps qui court, sa monture s'il est
 *  monté, hors de l'économie du Tour ; `gratuite` : elle ne prend pas l'Action qu'une Prière imposée retient. */
function refusDeCourseDuPorteur(battle: BattleState, c: Combatant, gratuite: boolean, cat: Catalogue): RaisonDuRefus | null {
  return refusCoque(c) ?? refusDuMouvementImpose(battle, c, cat) ?? refusHorsDEtatDAgir(c, cat) ?? (gratuite ? null : refusPriereImposee(c)) ?? refusABord(battle.combatants, c, cat) ?? refusEngage(battle.combatants, c) ?? refusRampe(c, cat) ?? refusSousLeTemps(c, cat) ?? refusSansCourse(battle.combatants, c, cat);
}

/** Une Course gratuite a déjà été courue ce Tour : une seule par Tour (`maison`, action `course`). CRB 034 l.39 */
const refusCourseCourue = (battle: Pick<BattleState, 'reserveDeMouvement'>): RaisonDuRefus | null =>
  battle.reserveDeMouvement ? { motif: 'courseDejaCourue' } : null;

/** L'Action de la monture de `c` est déjà prise ce Round (`actionDeLaMonturePrise`). AA 67 l.13-15 */
function refusDeLActionDeLaMonture(battle: Pick<BattleState, 'combatants'>, c: Combatant): RaisonDuRefus | null {
  const monture = inBattleId(battle, c.mountId);
  return monture && actionDeLaMonturePrise(monture) ? { motif: 'actionDeLaMonturePrise', qui: nomDe(monture) } : null;
}

/** La raison qu'a `c` de ne pas pouvoir diriger l'attaque de sa monture : elle joue son propre tour, son Action est prise, ou elle
 *  n'est pas en état d'agir. AA 67 l.13-15, l.29-31 */
export function refusDeDirigerLaMonture(battle: BattleState, c: Combatant, cat: Catalogue): RaisonDuRefus | null {
  const monture = inBattleId(battle, c.mountId);
  if (!monture) return { motif: 'notMounted' };
  if (!sansTourPropre(battle.combatants, monture, cat)) return { motif: 'montureASonTour', qui: nomDe(monture) };
  return refusDeLActionDeLaMonture(battle, c) ?? refusHorsDEtatDAgir(monture, cat) ?? refusVerrouDAction(monture, cat);
}

/** Verdict de la Course (LDB 15 l.41 ; LDB 85 l.435 ; EDOC 052 l.37 ; AA 67 l.13-15 ; CRB 035 l.37 ; CRB 036 l.239), lu par le gate `course-possible`, `ouvrirLaCourse` et `computeRunReach`. */
export function refusDeCourse(scene: Scene | null, battle: BattleState, c: Combatant, cat: Catalogue = catalogueDuProcessus()): RaisonDuRefus | null {
  const gratuite = courseGratuite(c, cat);
  return refusEnVol(battle, c) ?? refusCourseCourue(battle) ?? (gratuite || courtSansAction(battle, c, cat) ? null : refusActionDepensee(battle)) ?? refusDeLActionDeLaMonture(battle, c)
    ?? refusDeCourseDuPorteur(battle, c, gratuite, cat) ?? refusDuBinome(scene, battle, c, cat) ?? refusSansMouvement(scene, battle, c, cat);
}

/** Verdict de la Charge (LDB 15 l.35-37 ; EDOC 052 l.37), une attaque de mêlée que `conditionGating` peut interdire, lu par le gate `charge-possible`, `computeChargeReach` et `attackPlan`. */
export function refusDeCharge(scene: Scene | null, battle: BattleState, c: Combatant, cat: Catalogue = catalogueDuProcessus()): RaisonDuRefus | null {
  return refusABord(battle.combatants, c, cat) ?? refusEngage(battle.combatants, c) ?? refusRampe(c, cat) ?? refusSousLeTemps(c, cat) ?? refusHorsDEtatDAgir(c, cat) ?? refusDAttaquer(c, 'melee', cat) ?? refusDuMouvementImpose(battle, c, cat) ?? refusSansFrappeDArme(battle, c, cat) ?? refusPriereImposee(c) ?? refusSansMouvementIntact(scene, battle, c, cat)
    ?? (doitFuir(battle, c, cat) ? { motif: 'montureEmportee', qui: nomDe(c) } : null);
}

/** Les budgets d'allure `budgets` que la porte du joueur laisse à `c` : la Charge et la Course, `null` quand elle les
 *  refuse (`refusDeCharge`, `refusDeCourse`). LDB 15 l.35-41 */
export function budgetsDAllure(scene: Scene | null, battle: BattleState, c: Combatant, budgets: { charge: number; course: number }, cat: Catalogue = catalogueDuProcessus()): { charge: number | null; course: number | null } {
  return { charge: refusDeCharge(scene, battle, c, cat) ? null : budgets.charge, course: refusDeCourse(scene, battle, c, cat) ? null : budgets.course };
}
