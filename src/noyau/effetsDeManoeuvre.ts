/** Une manœuvre : ses coups, ses effets et ses frappes. */
import { traitsPortes } from '../engine/talentsPossedes';
import { campOf } from '../engine/relations';
import { garderLesBlessures } from '../engine/reportDesBlessures';
import type { Get, Set as SetFn } from './flowTypes';
import type { BattleState } from './etatDeBataille';
import { Combatant, type ActiveEffect, type ShipPoste } from '../engine/types';
import { nomDe } from '../engine/nom';
import { attelageComplet, marcheDe, routeDuTrace } from './conduiteDeCoque';
import { posteDeLaBataille, stationTenue, vehiculeDeBord } from './monde/shipPostes';
import { vehiculeHorsDUsage } from './problemeDeVehicule';
import { etatAZeroTenu } from '../engine/shipBuild';
import { etatDeLaJauge, jaugeDuCatalogue, tientLaJauge } from '../engine/jauges';
import { comptePorteursDeSuite, confierLaSuite } from './effets/suites';
import { enfilerAuJournal } from './effets/journal';
import { seDeplace } from '../engine/coque';
import { reverseRoll } from '../engine/tests';
import { issueDeMarge, type IssueDeTest } from '../engine/issueDeTest';
import { isOutOfAction } from '../engine/poseDesEtats';
import { peutPrendrePourCible, applyZeroWounds } from '../engine/conditions';
import { stacks } from '../engine/pionsDEtat';
import { type Applique } from '../engine/faits';
import { tetesDe } from '../engine/tetesMultiples';
import { maneuverPaidByMovement } from '../engine/traits/dispatch';
import { sourceCombattant, vise } from '../engine/psychology';
import {
  armeDesTentacules,
  attaqueDeCle,
  attaquesNaturelles,
  chargeOuvre,
  attaqueNaturelle,
  type AttackKind,
  type CreatureAttack,
  type ManoeuvreComposee,
  prixSurLElan,
} from '../engine/creatureAttacks';
import { libelleDeValeur } from '../data/schemas/grammaire/meta';
import { attackKindSchema } from '../data/schemas/grammaire/valeurs/enums';
import { ficheDeLaCoque } from '../engine/navalTraits';
import { entreeDe, regleActive, type Catalogue, type EntreeDuDataset } from '../data/schemas/catalogue/catalogue';
import { isMagicMissile } from '../engine/magic';
import { sourceDesDegatsDuSort } from '../engine/testDeMagie';
import { dataLabel } from '../data/schemas/dataLabel';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { garanti } from '../lib/garanti';
import { inBattleId } from './monde/combatants';
import type { ToucheDeManoeuvre } from './pendings/suiteDuCoup';
import {
  absorptionDeLaCible,
  destinAvantLesDegats,
  issueNiee,
  martyrGuardOf,
  ouvrirLaFenetreDuDestin,
  pousserAbsorption,
  pousserSauvegarde,
  seuilsContre,
  seuilsContreLeSort,
  seuilsDeSauvegarde,
} from './combat/hitModifiers';
import type { IconIdGenerated as IconId } from '../data/schemas/icones.generated';
import { sizeGap, tailleCourante } from '../engine/size';
import { typesDesFlux } from '../engine/typesDeDegats';
import type { SourceDeDegats } from '../engine/mitigation';
import { localisationTouchee } from '../engine/localisationDuCoup';
import { effetsAgissants, suspendSource, suspensionDe } from '../engine/suspension';
import { prendreToutLeMouvement } from './mount';
import { auContact } from './monde/footprint';
import { type Scene } from './monde/scene';
import type { NomDeDonnee } from '../i18n/playerText';
import { echelleDe } from '../geometry/grid';
import { adversairesEngages } from './combat/surnombre';
import { conditionLockCtx } from '../engine/actorView';
import { applyTriggeredEffects, maneuverEffects, riderDesAttributs } from './declenchement';
import { effetsDesTraits } from './triggeredEffects';
import { emitCombatEvent } from './combatEvents';
import {
  gratuitesDArmeRestantes,
  hasFreeWeaponAttack,
  refusActionDepensee,
  refusActionIndisponible,
  refusCoque,
  refusDAttaquer,
  refusHorsDEtatDAgir,
  refusPriereImposee,
  refusSansFrappeDArme,
  refusSansMouvementIntact,
  refusAttaqueDuRound,
} from './refusDuTour';
import { detourneDe, isEngagedWith, longerThanShort } from '../engine/engagement';
import { areGrappling, cleDeLaPriseResolue, membreDeLaPrise, voieDEmpoignade } from '../engine/grapple';
import { acheterUneAttaque, attaquePayable, spendableAdvantage } from './combat/advantagePool';
import { amortiDuPremierCoup, vientDeMagie } from '../engine/ops/passifs';
import { estUnDegat, opSansObjet } from '../engine/ops/sansObjet';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import type { OpsCtx } from '../engine/ops/contexte';
import { evalCondition } from '../engine/conditionsDuFlux';
import { flowHasFreeAttack } from '../engine/marcheDuFlux';
import {
  flowPorteUneOp,
  issuesDuFlow,
  walkFlow,
  repartitionHorsDuLancer,
  type BrancheOuverte,
  type Flow,
  type NoeudABranches,
  branchesDuTest,
} from '../engine/flowCore';
import { cibleDeRef } from '../engine/psych/ciblage';
import { bus, EVT } from './bus';
import { t } from '../i18n';
import { tablesPosees } from './tablesPosees';
import { entreeDeConsequencePerdue, type EntreeDuJournal } from '../engine/journal';
import { type RaisonDuRefus } from '../engine/raisonsDuRefus';
import { mannedPosteWeapon } from '../engine/items/postes';
import { piecesDuChef } from './monde/shipPostes';
import { COND } from '../engine/etatsNommes';
import { regleDElanJoue } from '../engine/elan';

export type ManeuverDef = EntreeDuDataset<'maneuvers'>;
export type ManeuverMeasure = NonNullable<ManeuverDef['range']>;

// ---------------------------------------------------------------------------
// Émission d'animation + énumération
// ---------------------------------------------------------------------------

/** Émet le coup d'une manœuvre à cible unique (`melee`, `distance`) de `attacker` sur `tgt` (`EVT.ANIM_ATTACK`), touché
 *  quand ses effets s'y appliquent (`touche`), manqué quand la cible l'évite ou y résiste. */
export function emitCoupDeManoeuvre(attacker: Combatant, def: ManeuverDef, tgt: Combatant, touche: boolean): void {
  if (def.ciblage !== 'melee' && def.ciblage !== 'distance') return;
  bus.emit(EVT.ANIM_ATTACK, { from: attacker.id, to: tgt.id, kind: 'creature', defense: 'aucune', result: { hit: touche }, creatureAttack: def.kind });
}

/** Chiffre flottant de Dégâts sur le pion touché — MÊME canal FX que les attaques/sorts (`useCombatFx`
 *  écoute `ANIM_FLOAT`). Sans ça, les Dégâts d'une manœuvre n'apparaissaient QUE dans le journal. */
function floatDamage(tgt: Combatant, wl: number): void {
  if (wl > 0) bus.emit(EVT.ANIM_FLOAT, { to: tgt.id, text: t('fx.blessures', { n: wl }), kind: 'blessures' });
}
/** Étiquette flottante d'ÉTAT/issue (Pétrifié, Esquivé…) sur le pion — feedback visuel de la manœuvre. */
export function floatTag(tgt: Combatant, text: string): void {
  bus.emit(EVT.ANIM_FLOAT, { to: tgt.id, text, kind: 'etat' });
}

/** Conséquence POST-TOUCHE d'une manœuvre (op IMPURE de géométrie, `TablesDuJeu.apresToucheDeManoeuvre`) —
 *  l'entraînement de la Langue préhensile (LDB 85 l.213 ; pathing impur qui vit dans combat/). Appelée
 *  par `applyManeuverEffects` avec le nombre de pions *Empêtré* AVANT l'application des effets, pour que la
 *  voie SILENCIEUSE (non-héros/Surpris) ET la voie CASCADE (héros influençable) tirent à l'identique. */
export type ManeuverPostHitHook = (get: Get, set: SetFn, attacker: Combatant, def: ManeuverDef, tgt: Combatant, hadEmpetre: number) => EntreeDuJournal[] | void;

/** Les effets d'une touche de `def` : les siens (`def.effects`) et ceux des Traits qu'elle confère. ZI 15 l.19 */
const effetsDeLaTouche = (def: ManoeuvreComposee, cat: Catalogue) => [...maneuverEffects(def), ...effetsDesTraits(def.confere ?? [], cat).flatMap((s) => s.effects)];

/** Les effets authorés d'une manœuvre (`def.effects`, et ceux des Traits qu'elle confère) sur UNE cible qui a perdu
 *  l'opposition ou n'en avait pas, à l'issue et à l'Indice de sa `touche`, contre ses `defenses`, puis ce que la touche en fait
 *  (`acheverLaManoeuvre`), confié au dé quand un effet en ouvre un. Lu par la voie silencieuse (`resolveManeuver`) et par
 *  l'applier `defenseDeManoeuvre`. */
function applyManeuverEffects(get: Get, set: SetFn, attacker: Combatant, touche: ToucheDeManoeuvre, tgt: Combatant, defenses: OpsCtx['defenses']): EntreeDuJournal[] {
  const { def, indice, issues } = touche;
  const cat = get().catalogue;
  const empetre = stacks(tgt, COND.empetre, cat);
  const avant = { pb: tgt.wounds.current, empetre };
  const porteurs = comptePorteursDeSuite(get());
  const lines = applyTriggeredEffects(get, attacker, effetsDeLaTouche(def, cat), 'onHit', { victim: tgt, issue: issues?.attaquant, indice, set, attackKind: def.kind, location: def.localisationDuCritique ?? 'corps', defenses });
  if (comptePorteursDeSuite(get()) > porteurs) {
    confierLaSuite(set, [{ verbe: 'acheverLaManoeuvre', touche, avant }]);
    return lines;
  }
  return [...lines, ...acheverLaManoeuvre(get, set, attacker, touche, tgt, avant)];
}

/** Le visé de `def` réagit à l'attaque, touché ou non, l'attaquant en `victim` ; une manœuvre de zone n'attaque personne en
 *  propre. LDB 48 l.134 ; VDM 63 l.93 */
export function reagirALaManoeuvre(get: Get, set: SetFn, attacker: Combatant, def: ManeuverDef, tgt: Combatant, issue: IssueDeTest | undefined = undefined, woundsDealt = 0): EntreeDuJournal[] {
  const lines: EntreeDuJournal[] = [];
  if (def.ciblage === 'melee' || def.ciblage === 'distance') emitCombatEvent('onAttacked', { get, set, battle: get().battle, self: tgt, audience: [tgt], sink: (entree) => lines.push(entree), triggerCtx: { victim: attacker, woundsDealt, issue, contactDuCorps: true, attackKind: def.kind, attackType: def.ciblage } });
  return lines;
}

/** Ce que joue la touche d'une manœuvre une fois ses effets appliqués, `avant` : les Blessures et l'État Empêtré de la
 *  cible avant eux (clôture `acheverLaManoeuvre` quand un dé les faisait attendre), l'attribut de Domaine du Sort qu'elle
 *  délivre (`riderDesAttributs`), puis les effets qui accordent des frappes (`FileDeFrappes`, #7491). */
export function acheverLaManoeuvre(
  get: Get, set: SetFn, attacker: Combatant, { def, indice, issues, sort }: ToucheDeManoeuvre, tgt: Combatant, avant: { pb: number; empetre: number },
): EntreeDuJournal[] {
  const cat = get().catalogue;
  const lines: EntreeDuJournal[] = [];
  const frappes = { key: cleDesFrappes(def), porteurs: comptePorteursDeSuite(get()) };
  const wl = avant.pb - tgt.wounds.current;
  garderLesBlessures(tgt, attacker, wl, cat);
  // Une manœuvre de mêlée touche du corps de la créature, sans arme. LRCC 23 l.245
  if (def.ciblage === 'melee') emitCombatEvent('onHitTaken', { get, set, battle: get().battle, self: tgt, audience: [tgt], location: 'corps', sink: (entree) => lines.push(entree), triggerCtx: { victim: attacker, woundsDealt: wl, issue: issues?.cible, contactDuCorps: true, attackKind: def.kind, attackType: 'melee' } });
  if (wl > 0) floatDamage(tgt, wl);
  const consequences: Applique = [];
  if (tgt.wounds.current <= 0) applyZeroWounds(tgt, attacker.id, consequences, cat);
  lines.push(...consequences);
  // LDB 47 l.505 ; LDB 48 l.201 ; CRB 070 l.441-453
  if (sort) {
    const { id, roll, marge, drDIncantation, ...duLancer } = sort;
    lines.push(...riderDesAttributs(get, set, attacker, garanti(entreeDe('spells', id, cat), id, 'Sort de la manœuvre'), tgt, {
      issue: issueDeMarge(marge), woundsDealt: Math.max(0, wl), drDIncantation, location: localisationTouchee(reverseRoll(roll), tgt, cat), sort: () => ({ ...duLancer, sourceSpellId: id }),
    }));
  }
  lines.push(...tablesPosees().apresToucheDeManoeuvre(get, set, attacker, def, tgt, avant.empetre) ?? []);
  lines.push(...reagirALaManoeuvre(get, set, attacker, def, tgt, issues?.cible, wl));
  const accordent = effetsDeLaTouche(def, cat).filter((e) => flowHasFreeAttack(e.flow));
  if (!accordent.length) return lines;
  enfilerAuJournal(get, set, lines, tgt.id);
  return applyTriggeredEffects(get, attacker, accordent, 'onHit', { victim: tgt, issue: issues?.attaquant, indice, set, location: 'corps', attackKind: def.kind, frappes });
}

/** La clé d'imputation (`freeAttacksThisRound`) des frappes qu'accorde la manœuvre `def`. */
export const cleDesFrappes = (def: Pick<ManeuverDef, 'id'>): string => `frappe:${def.id}`;

/** LA TOUCHE D'UNE MANŒUVRE SUR UNE CIBLE, RÉ-ENTRANTE (#6166) : la sauvegarde de la cible se jette contre une attaque, d'un
 *  Test ou magique (`seuilsDeSauvegarde`), ou contre la source de Dégâts qu'est la manœuvre (`seuilsContre`), puis son Destin s'offre, puis l'objet qu'elle porte absorbe, sauf sous Martyr, avant les effets, et la reprise de chaque fenêtre la rappelle avec la décision ;
 *  sauvée ou niée, la manœuvre n'a aucun effet sur elle, sinon `applyManeuverEffects`. Jumeau d'`appliquerLeSortSurCible`.
 *  Lu par la voie silencieuse et par l'applier `defenseDeManoeuvre`. LDB 85 l.98, l.278 ; LDB 47 l.408, l.505 ;
 *  ADE II 21 l.477, l.479 ; LSS 42 l.65 ; LDB 43 l.107 ; CRB 067 l.288 ; CRB 025 l.25 */
export function appliquerLaManoeuvreSurCible(get: Get, set: SetFn, touche: ToucheDeManoeuvre): EntreeDuJournal[] {
  const attacker = inBattleId(get().battle, touche.attackerId);
  const tgt = inBattleId(get().battle, touche.targetId);
  if (!attacker || !tgt) return [entreeDeConsequencePerdue({ libelle: dataLabel(touche.def.label) }, 'cible')];
  const { def } = touche;
  const { battle, scene, catalogue: cat } = get();
  if (touche.sauvegarde?.sauve) {
    return [{ sorte: 'coup', issue: { genre: 'touche', attaquant: nomDe(attacker), cible: nomDe(tgt), ...(touche.sort ? { sort: { id: touche.sort.id } } : {}), forme: tgt.bodyShape, mitigation: 'sans' }, chiffres: { relance: false, critique: false, degats: 0, blessures: 0 }, sansPrise: 'sauvegarde' }];
  }
  const sort = touche.sort && garanti(entreeDe('spells', touche.sort.id, cat), touche.sort.id, 'Sort de la manœuvre');
  const source: SourceDeDegats = sort ? sourceDesDegatsDuSort(attacker, sort, cat) : {
    types: typesDesFlux(effetsDeLaTouche(def, cat).map((e) => e.flow), cat), provenance: 'autre', attaquant: attacker,
    magique: !!def.magic || vientDeMagie(tgt, { caster: attacker }, cat),
  };
  if (!touche.sauvegarde) {

    const attaque = sort && isMagicMissile(sort) ? 'magique' : def.ciblage === 'melee' ? 'melee' : 'distance';

    const seuils = [
      ...(sort ? seuilsContreLeSort(tgt, sort, cat) : []),
      ...(def.stat || def.magic
        ? seuilsDeSauvegarde(battle?.combatants ?? [], attacker, tgt, attaque, scene, source, def.localisationDuCritique ?? 'corps', cat)
        : seuilsContre(tgt, source, cat)),
    ];
    if (seuils.length) {
      pousserSauvegarde(set, tgt.id, seuils, { mode: 'manoeuvre', touche });
      return [];
    }
  }
  const destin = destinAvantLesDegats(get(), tgt, touche.destin);
  if (destin === 'offert') {
    ouvrirLaFenetreDuDestin(get, set, { heroId: tgt.id, source: 'avantLesDegats', touche: { mode: 'manoeuvre', touche }, cause: { genre: 'coup', assaillantId: attacker.id } });
    return [];
  }
  if (destin === 'nie') return [{ sorte: 'coup', issue: issueNiee(attacker, tgt, touche.sort && { id: touche.sort.id }) }];
  const garde = martyrGuardOf(get(), tgt, cat) !== null;
  const blesse = effetsDeLaTouche(def, cat).some((e) => e.on === 'victime' && flowPorteUneOp(e.flow, (o) => o.op === 'wounds' && !(garde && estUnDegat(o))));
  if (!blesse || !(def.stat || def.magic)) return applyManeuverEffects(get, set, attacker, touche, tgt, undefined);
  const absorption = touche.absorption === undefined ? absorptionDeLaCible(get(), tgt, cat) : undefined;
  if (absorption) {
    pousserAbsorption(set, tgt.id, absorption, { mode: 'manoeuvre', touche });
    return [];
  }
  return applyManeuverEffects(get, set, attacker, touche, tgt, { absorption: touche.absorption, amorti: amortiDuPremierCoup(tgt, source, cat) });
}

/** Adversaire ADJACENT, encore actif, plus petit que `c` d'au moins `ecart` catégories de Taille.
 *  `targetId` borne la recherche à une cible précise (clic du joueur). LDB 85 l.387 */
export function cibleDEcartDeTaille(scene: Scene | null, battle: BattleState, c: Combatant, ecart: number, targetId: string | undefined = undefined, cat: Catalogue = catalogueDuProcessus()): Combatant | undefined {
  return battle.combatants.find(
    (t) =>
      (targetId ? t.id === targetId : true) &&
      campOf(t) !== campOf(c) &&
      !isOutOfAction(t, cat) &&
      !!t.pos &&
      !!c.pos &&
      auContact(scene, c, t, cat) &&
      sizeGap(tailleCourante(c), tailleCourante(t), cat) >= ecart,
  );
}

/** Les manœuvres qui se partagent les Attaques gratuites des têtes de `c`, quand `def` en est une. TOS 15 l.251 ; CRB 115 l.154 */
function manoeuvresDesTetes(c: Combatant, def: Pick<ManeuverDef, 'id'>, cat: Catalogue): string[] | undefined {
  const ids = tetesDe({ traits: traitsPortes(c, cat) }, cat)?.regle.manoeuvres;
  return ids?.includes(def.id) ? ids : undefined;
}

/** Les Attaques gratuites que `c` a jouées ce tour par les manœuvres `ids`. */
const gratuitesJouees = (c: Combatant, ids: readonly string[]): number => ids.reduce((n, id) => n + (c.freeAttacksThisTurn?.[id] ?? 0), 0);

/** PRIX de l'attaque `def` pour `c`, en Avantage et en Mouvement — SOURCE UNIQUE lue par `availableAttacks` (option du
 *  héros, débitée au commit) et par l'IA (`aiCreatureFreeAttacks`) ; une manœuvre offerte (`offreDeManoeuvre`) n'en coûte
 *  aucun. LDB 85 l.387 ; LDB 85 l.314 ; CRB 115 l.374 ; ZI 47 l.175 */
export function freeAttackCost(battle: BattleState, c: Combatant, def: ManeuverDef, cat: Catalogue = catalogueDuProcessus()): { advantage: number; movement: boolean } {
  if (maneuverPaidByMovement({ traits: traitsPortes(c, cat) }, def.id, cat) && battle.movementUsed === 0) return { advantage: 0, movement: true };
  const freres = manoeuvresDesTetes(c, def, cat);
  return { advantage: offreDeManoeuvre(c, def) || (freres && gratuitesJouees(c, freres) > 0) ? 0 : def.coutEnAvantage, movement: !!def.movement };
}

/** L'effet de `c` qui lui offre la manœuvre `def` sans dépenser d'Avantage (`ActiveEffect.manoeuvreOfferte`). ZI 47 l.175 */
export const offreDeManoeuvre = (c: Combatant, def: Pick<ManeuverDef, 'id'>): ActiveEffect | undefined =>
  effetsAgissants(c).find((e) => e.manoeuvreOfferte?.manoeuvre === def.id);

/** L'Avantage que débite `def` jouée par `c` dans `battle` : tout l'Avantage dépensable en mode `tout`, son prix sinon ;
 *  `null` sous son prix (`coutEnAvantage`, le minimum du mode `tout`). Lecteur UNIQUE du débit d'une manœuvre sans
 *  Test d'attaquant. AA 84 l.29-37 ; LDB 85 l.170, l.282 */
export function avantageDebite(battle: BattleState, c: Combatant, def: ManeuverDef, cat: Catalogue = catalogueDuProcessus()): number | null {
  const dispo = spendableAdvantage(battle, c, cat);
  return dispo < def.coutEnAvantage ? null : prixSurLElan(def, dispo);
}

/** La source que suspend le délai de la manœuvre `def` (`ManeuverDef.delaiHeures`). */
const sourceDeLaManoeuvre = (def: Pick<ManeuverDef, 'id'>) => ({ category: 'maneuvers', id: def.id }) as const;

/** Les manœuvres que la station `station` donne à qui la tient, par le Trait qu'elle lui pose. SWC 05 l.99-111 ; EW 16 l.17-31 */
const manoeuvresDeLaStation = (station: EntreeDuDataset<'stations'> | undefined, cat: Catalogue): string[] =>
  (station?.passive ?? []).flatMap((o) => (o.op === 'grantTrait' ? entreeDe('traits', o.trait.id, cat)?.grantsManeuvers?.map((m) => m.id) ?? [] : []));

/** Le véhicule de `c`, et la station qu'il y tient quand elle ne se sert qu'une fois par Round (`unParRound`) et lui donne la
 *  manœuvre `def`. EW 16 l.17-31 */
function stationAUnGeste(battle: BattleState, c: Combatant, def: Pick<ManeuverDef, 'id'>, cat: Catalogue): { coque: Combatant; station: EntreeDuDataset<'stations'> } | undefined {
  const [coque, station] = [vehiculeDeBord(battle.combatants, c, cat), stationTenue(battle.combatants, c, cat)];
  const donnee = manoeuvresDeLaStation(station, cat).includes(def.id);
  return coque && station && donnee && ficheDeLaCoque(coque, cat)?.stations?.some((s) => s.unParRound && s.station.id === station.id) ? { coque, station } : undefined;
}

/** Pourquoi la réserve de `coque` ne paie pas `cout` : elle y passerait sous 0. Lu par l'offre, le geste, le tir et l'IA.
 *  EW 16 l.17-31 ; EW 19 l.7 */
function refusDuPrix(coque: Combatant | undefined, { en, points }: NonNullable<ShipPoste['cout']>, cat: Catalogue): RaisonDuRefus & { motif: 'reserveDuVehicule' } | null {
  const jauge = jaugeDuCatalogue(en.id, cat);
  const reserve = coque && tientLaJauge(coque, jauge, cat) ? etatDeLaJauge(coque.jauges, jauge).score : 0;
  return reserve < points ? { motif: 'reserveDuVehicule', jauge: dataLabel(jauge.label), cout: points, reserve } : null;
}

/** L'État de `coque` qui ferme sa conduite, par son nom : elle va sans son conducteur (`gating`) ou ne va plus (`moveScale` nulle).
 *  EDOC 044 l.103 ; EW 17 l.20 */
const etatQuiFerme = (coque: Combatant | undefined, cat: Catalogue): NomDeDonnee | undefined =>
  coque?.conditions.flatMap(({ id }) => { const e = entreeDe('etats', id, cat); return e?.gating?.action === 'none' || e?.passive?.some((o) => o.op === 'moveScale' && o.num === 0) ? [dataLabel(e.label)] : []; })[0];

/** Pourquoi `coque` ne sert plus : l'État que lui a posé sa dernière Blessure (`etatAZeroTenu`). EW 19 l.122 */
function refusDeLEpave(coque: Combatant | undefined, cat: Catalogue): RaisonDuRefus & { motif: 'vehiculeEpave' } | null {
  const etat = coque && entreeDe('etats', etatAZeroTenu(coque, cat), cat);
  return etat ? { motif: 'vehiculeEpave', etat: dataLabel(etat.label) } : null;
}

/** Pourquoi la pièce d'uid `uid` ne tire pas : son porteur est une épave (`refusDeLEpave`), elle est hors service ou détruite, un coup y est coincé (`minuterie`), elle a tiré ce Round (`unParRound`), ou la réserve de son porteur est sous son
 *  prix (`refusDuPrix`) ; `null` hors d'une pièce. EW 16 l.29 ; EW 17 l.32 ; EW 19 l.5-7, l.122 */
export function refusDeLaPiece(combatants: Combatant[], uid: string | undefined, cat: Catalogue): RaisonDuRefus & { motif: 'pieceDejaTiree' | 'pieceHorsService' | 'pieceCoincee' | 'vehiculeEpave' | 'reserveDuVehicule' } | null {
  const { porteur, poste } = (uid !== undefined && posteDeLaBataille(uid, combatants)) || {};
  if (!poste) return null;
  const epave = refusDeLEpave(porteur, cat);
  if (epave) return epave;
  if (poste.horsService || poste.item.destroyed) return { motif: 'pieceHorsService', arme: dataLabel(poste.item.label) };
  if (poste.minuterie) return { motif: 'pieceCoincee', arme: dataLabel(poste.item.label), rounds: poste.minuterie.rounds }; // DPG 30 l.165-167
  if (poste.unParRound && porteur!.servisCeRound?.includes(poste.item.uid)) return { motif: 'pieceDejaTiree', arme: dataLabel(poste.item.label) };
  return poste.cout ? refusDuPrix(porteur, poste.cout, cat) : null;
}

/** Suspend chez `c` la manœuvre `def` qu'il joue, le temps de son délai (`delaiHeures`), et compte servie pour ce Round la station
 *  qui la lui donne (`stationAUnGeste`). CRB 115 l.374 ; EW 16 l.17-31 */
export function poserLeDelai(get: Get, c: Combatant, def: ManeuverDef): void {
  const { battle, catalogue } = get();
  const servie = battle && stationAUnGeste(battle, c, def, catalogue);
  if (servie) servie.coque.servisCeRound = [...(servie.coque.servisCeRound ?? []), servie.station.id];
  if (def.delaiHeures) suspendSource(c, sourceDeLaManoeuvre(def), { scale: 'clock', until: get().gameTime + def.delaiHeures * 60 }, def.label);
}

/** L'op `o` conduit-elle un véhicule ? SWC 05 l.103-111 ; EW 18 l.31-35 */
const seConduitPar = (o: GameOp): boolean => o.op === 'avancerLaCoque' || o.op === 'conduire';

/** Toutes les branches d'un nœud, d'où naissent tous les chemins d'un Flow (`issuesDuFlow`). */
const toutesLesBranches = (n: NoeudABranches): BrancheOuverte[] =>
  (n.kind === 'pourChaque' || n.kind === 'repeter' ? [undefined] : n.kind === 'repartition' ? repartitionHorsDuLancer() : n.kind === 'quantite' ? [n.puis] : n.kind === 'si' ? [n.alors, n.sinon] : n.kind === 'test' ? branchesDuTest(n).map(([, branche]) => branche) : n.options.map((o) => o.flow)).map((flow) => ({ flow, poids: 1 }));

/** Les ops de chaque issue d'une manœuvre aux effets `effets` (`maneuverEffects`). */
const issuesDesEffets = (effets: ReturnType<typeof maneuverEffects>): GameOp[][] =>
  issuesDuFlow({ kind: 'sequence', etapes: effets.map((e) => e.flow) }, toutesLesBranches).map((i) => i.feuilles.flatMap((f) => f.effet.ops));

/** La station d'où se conduit la fiche `vehicleId` : la première dont une manœuvre conduit (`seConduitPar`). SWC 05 l.99-111 ; EW 18 l.31-35 */
export const stationDeConduite = (vehicleId: string, cat: Catalogue): string | undefined =>
  entreeDe('vehicles', vehicleId, cat)?.stations?.find(({ station }) => manoeuvresDeLaStation(entreeDe('stations', station.id, cat), cat).some((id) => {
    const def = entreeDe('maneuvers', id, cat);
    return !!def && issuesDesEffets(maneuverEffects(def)).some((ops) => ops.some(seConduitPar));
  }))?.station.id;

/** L'engin que `c` mène par la manœuvre `def`, et sa marche (`marcheDe`) ; `undefined` quand elle ne trace aucune route. EW 18 l.31-35 */
export function enginMene(battle: BattleState, c: Combatant, def: ManeuverDef, cat: Catalogue): { coque: Combatant; marche: NonNullable<ReturnType<typeof marcheDe>> } | undefined {
  const coque = vehiculeDeBord(battle.combatants, c, cat), marche = marcheDe(coque, cat);
  return coque && marche && issuesDesEffets(maneuverEffects(def)).some((ops) => ops.some((o) => o.op === 'avancerLaCoque')) ? { coque, marche } : undefined;
}

/** Pourquoi la manœuvre `def` est fermée à `c` : sa Condition d'ouverture (`ouverte`), jugée sur la vue de `c`
 *  (`conditionLockCtx`), son Engagement et celui où son Tour l'a trouvé (`engageAuDebutDuTour`), est fausse ; son délai court
 *  (`poserLeDelai`) ; la station qui la donne a servi ce Round (`stationAUnGeste`) ; la réserve du véhicule est sous son prix (`refusDuPrix`) ; elle conduit un véhicule hors d'usage (`vehiculeHorsDUsage`) ou dont un État ferme la conduite (`etatQuiFerme`) ; elle conduit une épave ou touche à sa réserve (`refusDeLEpave`) ; elle suit la route d'un véhicule sans attelage en ligne, à l'arrêt ou déjà avancé (`routeVers`), ou frappe du choc d'un véhicule qui n'en a pas (`vehicles.json › choc`) ; un effet interdit l'attaque qu'elle porte (`refusDAttaquer`), sans jet ni contact seulement quand il
 *  interdit toute attaque ; l'unique attaque du Round est prise (`refusAttaqueDuRound`) ; elle mène un engin (`enginMene`) déjà avancé, dont la réserve ne paie pas chaque point de `trace`, ou qu'elle ne peut pas suivre (`routeDuTrace`) ; ou elle prend le Mouvement, qui n'est pas intact. Prédicat UNIQUE du gate `manoeuvre-ouverte`, du
 *  verbe, d'`availableAttacks` et de la file des gratuites. #7491 ; CRB 042 l.61 ; CRB 115 l.374 ; VDM 51 l.310 ; SWC 05 l.141 ; EW 18 l.31-35 */
export function refusDeLaManoeuvre(scene: Scene | null, battle: BattleState, c: Combatant, def: ManeuverDef, cat: Catalogue = catalogueDuProcessus(), trace = ''): RaisonDuRefus | null {
  if (def.ouverte && !evalCondition(def.ouverte, { ...conditionLockCtx(c, cat), faitsDuLieu: () => ({ engaged: adversairesEngages({ active: c, battle }, cat).length > 0 }), engageAuDebutDuTour: battle.engageAuDebutDuTour === c.id }, cat))
    return { motif: 'manoeuvreFermee', manoeuvre: dataLabel(def.label), condition: def.ouverte };
  const delai = suspensionDe(c, sourceDeLaManoeuvre(def))?.duration;
  if (delai?.scale === 'clock') return { motif: 'manoeuvreEnDelai', manoeuvre: dataLabel(def.label), minute: delai.until };
  const coque = vehiculeDeBord(battle.combatants, c, cat);
  const joue = (quoi: (o: GameOp) => boolean): boolean => issuesDesEffets(maneuverEffects(def)).some((ops) => ops.some(quoi));
  const epave = refusDeLEpave(coque, cat);
  if (epave && (def.cout || joue((o) => o.op === 'jauge' || seConduitPar(o)))) return epave;
  if (vehiculeHorsDUsage(coque, cat) && joue(seConduitPar)) return { motif: 'vehiculeHorsDUsage' };
  const ferme = etatQuiFerme(coque, cat);
  if (ferme && joue(seConduitPar)) return { motif: 'vehiculeArrete', etat: ferme };
  const servie = stationAUnGeste(battle, c, def, cat);
  if (servie?.coque.servisCeRound?.includes(servie.station.id)) return { motif: 'stationDejaServie', station: dataLabel(servie.station.label) };
  const cher = def.cout && refusDuPrix(coque, def.cout, cat);
  if (cher) return cher;
  const engin = enginMene(battle, c, def, cat);
  if (engin?.coque.conduite?.avanceAuRound === battle.round) return { motif: 'vehiculeDejaAvance' };
  const route = engin && routeDuTrace(scene, battle, engin.coque, trace, cat);
  if (route === null || (trace && !engin)) return { motif: 'sansCandidatDuContexte' };
  const pas = engin && refusDuPrix(engin.coque, { en: engin.marche.reserve, points: Math.max(1, route!.points) }, cat);
  if (pas) return pas;
  if (def.ciblage === 'surLaRoute') {
    if (!coque || !attelageComplet(battle, coque, cat)) return { motif: 'attelageIncomplet' };
    if (!entreeDe('vehicles', coque.creatureId, cat)?.choc && issuesDesEffets(maneuverEffects(def)).some((ops) => ops.some((o) => o.op === 'grantFreeAttack' && o.weapon === 'choc'))) return { motif: 'vehiculeSansChoc' };
    if (!seDeplace(coque)) return { motif: 'vehiculeALArret' };
    if (coque.conduite?.avanceAuRound === battle.round) return { motif: 'vehiculeDejaAvance' };
  }
  const interdite = def.ciblage === 'soi' ? null : refusDAttaquer(c, def.ciblage === 'melee' ? 'melee' : def.stat ? 'distance' : 'all', cat);
  if (interdite) return interdite;
  const prise = def.ciblage === 'soi' ? null : refusAttaqueDuRound(c);
  if (prise) return prise;
  if (def.ciblage === 'surLeTrajet' && !battle.trajetDuTour?.length) return { motif: 'sansCandidatDuContexte' };
  return def.movement ? refusSansMouvementIntact(scene, battle, c, cat) : null;
}


/** `c` peut-il jouer la manœuvre sur soi `def` dans `battle` ? Son Avantage en paie le prix (`avantageDebite`), une
 *  gratuite sans prix lui reste ce tour (`gratuitesRestantes`), et une de ses issues au moins (`issuesDuFlow`) n'a que des ops
 *  avec objet, ou l'une vise des adversaires (`pourChaque`) : aucune sans objet pour qui la reçoit, lui ou son véhicule (`opSansObjet`), la Cible de chaque pose psychologique ayant un membre en action, une au moins des ops de conduite d'un véhicule attelé
 *  (`attelageComplet`) y changeant quelque chose, ou menant un engin que meut sa réserve (`enginMene`), ou qu'il ne se conduit plus, que `refusDeLaManoeuvre` dit. Prédicat UNIQUE de l'offre, du verbe et, par l'offre, de l'IA. LDB 21 l.39 ; LDB 85 l.282 */
export function manoeuvreSurSoiJouable(battle: BattleState, c: Combatant, def: ManeuverDef, cat: Catalogue = catalogueDuProcessus()): boolean {
  if (avantageDebite(battle, c, def, cat) == null) return false;
  if (def.activation === 'free' && def.coutEnAvantage === 0 && gratuitesRestantes(c, { def }, cat) === 0) return false; // LDB 85 l.237
  const coque = vehiculeDeBord(battle.combatants, c, cat);
  const effets = maneuverEffects(def);
  // Un effet sur le véhicule atteint d'abord le véhicule : ses `pourChaque` n'offrent rien sans lui. EW 20 l.64-66, l.74-76
  const versLesAdversaires: Flow = { kind: 'sequence', etapes: effets.filter((e) => e.on !== 'sonVehicule').map((e) => e.flow) };
  if (!walkFlow(versLesAdversaires, (n) => (n.kind === 'pourChaque' ? 'stop' : undefined))) return true;
  const auVehicule = new Set<GameOp>();
  for (const e of effets) if (e.on === 'sonVehicule') walkFlow(e.flow, (n) => { if (n.kind === 'effet' && n.effet.on !== 'caster') n.effet.ops.forEach((o) => auVehicule.add(o)); });
  const aObjet = (o: GameOp): boolean => (auVehicule.has(o) ? !!coque && !opSansObjet(coque, o, { catalogue: cat }) : !opSansObjet(c, o, { catalogue: cat }))
    && (o.op !== 'beginPsych' || o.target === undefined || battle.combatants.some((f) => !isOutOfAction(f, cat) && vise(cibleDeRef(o.target!), sourceCombattant(f), 'appartenance', c, cat)));
  const attele = !!coque && attelageComplet(battle, coque, cat);
  const lancee = seDeplace(coque), fermee = vehiculeHorsDUsage(coque, cat) || !!etatQuiFerme(coque, cat);
  const seConduit = (ops: readonly GameOp[]): boolean => {
    const conduites = ops.filter(seConduitPar);
    return !conduites.length || fermee || !!enginMene(battle, c, def, cat) || (attele && conduites.some((o) => (o.op === 'conduire' && (o.virage || o.allure || o.ecart || (lancee && o.arret)))
      || (o.op === 'avancerLaCoque' && lancee && coque!.conduite!.avanceAuRound !== battle.round)));
  };
  const jouees = issuesDesEffets(effets).filter((ops) => ops.length);
  return !jouees.length || jouees.some((ops) => ops.every(aObjet) && seConduit(ops));
}

/** PLAFOND par tour d'une attaque gratuite de créature, DÉRIVÉ de la donnée : `count` pour une attaque
 *  `perTentacle`, sinon 1 (Piétinement, toute attaque sans donnée de compte). SOURCE UNIQUE lue par
 *  `availableAttacks` (héros) et `aiCreatureFreeAttacks` (IA). LDB 85 l.237 ; LDB 85 l.47 ; LDB 85 l.387 ; LDB 85 l.405 */
export const plafondParTour = (a: Pick<CreatureAttack, 'perTentacle' | 'count'>): number => (a.perTentacle ? (a.count ?? 1) : 1);

/** Gratuites de la manœuvre d'`a` qu'il RESTE à `c` ce tour : `plafondParTour(a)` moins le compteur partagé
 *  `freeAttacksThisTurn`, à l'id de la manœuvre ; celles des têtes se partagent leur nombre. TOS 15 l.251 ; CRB 115 l.154 */
export const gratuitesRestantes = (c: Combatant, a: Pick<CreatureAttack, 'def' | 'perTentacle' | 'count'>, cat: Catalogue = catalogueDuProcessus()): number => {
  const freres = manoeuvresDesTetes(c, a.def, cat);
  return freres
    ? Math.max(0, tetesDe({ traits: traitsPortes(c, cat) }, cat)!.tetes - gratuitesJouees(c, freres))
    : Math.max(0, plafondParTour(a) - gratuitesJouees(c, [a.def.id]));
};

/** L'attaque de Tentacule par laquelle `c` tient `foe` en Empoignade, quand il lui en reste une gratuite et son prix :
 *  elle résout l'Empoignade au lieu de l'Action. LDB 85 l.405 */
export function gratuiteDeLaPrise(scene: Scene | null, battle: BattleState, c: Combatant, foe: Combatant, cat: Catalogue = catalogueDuProcessus()): CreatureAttack | undefined {
  if (membreDeLaPrise(c, foe) !== 'tentacules') return undefined;
  const a = attaquesNaturelles(traitsPortes(c, cat), cat).find((x) => x.kind === 'tentacules');
  if (!a || refusDeLaManoeuvre(scene, battle, c, a.def, cat) || gratuitesRestantes(c, a, cat) === 0) return undefined;
  const prix = freeAttackCost(battle, c, a.def, cat).advantage;
  return attaquePayable(battle, c, prix, cat) ? a : undefined;
}

/** Pourquoi `c` ne peut pas payer le Test opposé de l'Empoignade avec `foe` : la prise déjà résolue ce tour
 *  (`cleDeLaPriseResolue`), la mêlée interdite (`refusDAttaquer`), l'Action (`refusActionIndisponible`, `refusPriereImposee`), que la
 *  prise d'un Tentacule peut fermer (`priseDuTentaculeParLAction`), ou la gratuite `membre` du Tentacule qui le tient
 *  (`gratuiteDeLaPrise`). LDB 14 l.159 ; LDB 40 l.71 ; LDB 85 l.405 ; CRB 115 l.316 */
export function refusDuPrixDeLEmpoignade(scene: Scene | null, battle: BattleState, c: Combatant, foe: Combatant, membre: string | undefined, cat: Catalogue = catalogueDuProcessus()): RaisonDuRefus | null {
  if (c.freeAttacksThisTurn?.[cleDeLaPriseResolue(foe)]) return { motif: 'grappleResolved' };
  const interdite = refusDAttaquer(c, 'melee', cat);
  if (interdite) return interdite;
  if (!membre) {
    if (membreDeLaPrise(c, foe) === 'tentacules' && !regleDElanJoue('priseDuTentaculeParLAction', cat)) return { motif: 'sansCandidatDuContexte' };
    return refusActionIndisponible(battle, c, cat) ?? refusPriereImposee(c);
  }
  return gratuiteDeLaPrise(scene, battle, c, foe, cat)?.kind === membre ? refusHorsDEtatDAgir(c, cat) : { motif: 'sansCandidatDuContexte' };
}

/** Pourquoi `c` ne peut pas ouvrir l'Empoignade avec `foe` par l'offre `membre` : `foe` n'est pas son partenaire
 *  (`grappleActionEligible`), ou ni briser (`voieDEmpoignade`) ni le prix du Test (`refusDuPrixDeLEmpoignade`) ne lui
 *  sont ouverts. Verdict de l'offre, du survol et du clic. LDB 14 l.159 ; CRB 036 l.225 */
export function refusDEmpoignade(scene: Scene | null, battle: BattleState, c: Combatant, foe: Combatant, membre: string | undefined, cat: Catalogue = catalogueDuProcessus()): RaisonDuRefus | null {
  if (!grappleActionEligible(c, foe, cat)) return { motif: 'sansCandidatDuContexte' };
  return voieDEmpoignade(c, foe, !!refusActionDepensee(battle), false, cat) ? null : refusDuPrixDeLEmpoignade(scene, battle, c, foe, membre, cat);
}

/** Paie la gratuite `a` qui résout l'Empoignade (`gratuiteDeLaPrise`) : son prix (`freeAttackCost`), son
 *  délai (`poserLeDelai`), son compteur du tour. CRB 037 l.21 */
export function payerLaGratuiteDeLaPrise(get: Get, set: SetFn, c: Combatant, a: CreatureAttack): void {
  const prix = freeAttackCost(get().battle!, c, a.def, get().catalogue);
  acheterUneAttaque(get, set, c, prix.advantage, { kind: 'manoeuvre', id: a.def.id });
  if (prix.movement) set({ battle: { ...get().battle!, ...prendreToutLeMouvement(get().battle!, c, echelleDe(get().scene), get().catalogue) } });
  poserLeDelai(get, c, a.def);
  c.freeAttacksThisTurn = { ...c.freeAttacksThisTurn, [a.def.id]: (c.freeAttacksThisTurn?.[a.def.id] ?? 0) + 1 };
}

/** `target` est-elle une cible VALIDE de l'attaque gratuite `maneuverId` de `c` ? SOURCE UNIQUE du survol, du
 *  clic et de l'IA. LDB 85 l.387 ; LDB 09 l.219 */
export function freeAttackTargetOk(scene: Scene | null, battle: BattleState, c: Combatant, maneuverId: string, target: Combatant, cat: Catalogue = catalogueDuProcessus()): boolean {
  const def = attaqueNaturelle(traitsPortes(c, cat), maneuverId, cat)?.def;
  if (detourneDe(c, target, battle.combatants, cat, def?.id)) return false;
  const ecart = def?.ecartDeTailleMin;
  return ecart == null || !!cibleDEcartDeTaille(scene, battle, c, ecart, target.id, cat);
}

/** Icône par type de manœuvre (id du registre `src/data/schemas/icons/` — la hotbar rend `<Icon id>`).
 *  Typé par l'union GÉNÉRÉE `IconId` (`src/data/schemas/icones.generated.ts`, hors de `ui`). */
export const MANEUVER_ICON: Record<AttackKind, IconId> = {
  arme: 'action/attaquer', morsure: 'creature/morsure', caudale: 'creature/caudale', cornes: 'creature/cornes',
  souffle: 'creature/souffle', vomi: 'creature/vomi', tentacules: 'creature/tentacules',
  etreinte: 'creature/etreinte', regard: 'creature/regard', langue: 'creature/langue', hurlement: 'creature/hurlement',
  pietinement: 'journal/charge', empoignade: 'melee/empoignade', technique: 'drapeau/frenesie',
};

/** Manœuvres de mêlée résolues comme un COUP D'ARME (via `AttaqueDue.freeManeuverId` →
 *  `applyAttackResult` : localisation/critique/FX/défense). Les autres (zone) passent par l'étape `manoeuvre`
 *  (`resolveManeuver`). Classifieur partagé : `availableAttacks` (targeting melee/zone) + le survol. */
export const MELEE_MANEUVER_KINDS: AttackKind[] = ['morsure', 'caudale', 'tentacules', 'pietinement', 'cornes'];

/** L'offre d'Empoignade que paie la gratuite du Tentacule qui tient l'adversaire (`gratuiteDeLaPrise`). LDB 85 l.405 */
export const OFFRE_D_EMPOIGNADE_PAR_TENTACULE = 'grapple-tentacules';

/** ATTAQUE activable par le héros actif — descripteur UNIFIÉ (arme tenue + attaques gratuites/zone),
 *  SOURCE UNIQUE de la liste d'attaques (hotbar) ET de la résolution (`cliquerLeCombattant`). `targeting`
 *  pilote la résolution : 'melee' → approche-puis-frappe (`attackPlan`, puis l'étape d'attaque) ; 'zone' →
 *  l'étape `manoeuvre` puis `resolveManeuver`. `cost.action` = coûte l'Action (Arme), sinon gratuite ;
 *  `cost.movement` = paie l'Action de Mouvement (`freeAttackCost`). `reach`/`forceMelee` = Allonge de
 *  l'attaque (gratuites de mêlée = 1 ; Arme absente → attackPlan lit l'arme tenue). `freeManeuverId`/`weaponUid`
 *  = charge utile de frappe (mêlée). */
export interface AttackOption {
  id: string;
  kind?: AttackKind;
  label: string;
  /** Id d'icône du registre `src/data/schemas/icons/` (la hotbar rend `<Icon id>`). */
  icon: IconId;
  targeting: 'melee' | 'zone' | 'aucontact' | 'grapple';
  reach?: number;
  forceMelee?: boolean;
  cost: { action: boolean; advantage: number; movement?: boolean };
  weaponUid?: string;
  /** La pièce que l'attaquant laisse la sienne pour tenir (`tenirLaPiece`). DPG 29 l.40 */
  pieceATenir?: string;
  freeManeuverId?: string;
  /** Pièce d'artillerie SERVIE à TIR INDIRECT (mortier/catapulte, `Weapon.indirect`) : le tir vise une CASE
   *  au sol (placeur de zone) au lieu d'un combattant. Absent/false = tir DIRECT (cible = combattant). */
  indirect?: boolean;
  def?: ManoeuvreComposee;
  modeDAvantage?: ManeuverDef['modeDAvantage'];
  /** Ce qui ferme l'attaque (`refusDeLaManoeuvre`) : elle se montre avec sa raison, et ne se joue pas. */
  refus?: RaisonDuRefus;
}

/** Les attaques d'Arme que le tour donne encore à `c`, chacune gratuite ou non : celle de l'Action du Tour si elle est
 *  disponible et utilisable (`refusDuTour.ts`), et chaque attaque d'Arme gratuite qui reste. LDB 13 l.14 ; LDB 21 l.33 */
export function frappesDArmeDuTour(battle: BattleState, c: Combatant, cat: Catalogue = catalogueDuProcessus()): { gratuite?: true }[] {
  if (refusAttaqueDuRound(c)) return [];
  return [...(refusActionIndisponible(battle, c, cat) ? [] : [{}]), ...gratuitesDArmeRestantes(c, cat).map(() => ({ gratuite: true as const }))];
}

/** L'attaque d'Arme de `c` est-elle jouable (`refusSansFrappeDArme`) ? Prédicat de l'offre `arme` et du budget de la
 *  frappe de l'IA. */
export function frappeDArmeJouable(battle: BattleState, c: Combatant, cat: Catalogue = catalogueDuProcessus()): boolean {
  return refusSansFrappeDArme(battle, c, cat) === null;
}

/** Pourquoi `mover` ne peut pas passer au contact de `foe`, `null` s'il le peut : l'option `combat-longueur-arme`
 *  éteinte, ou aucun ennemi Engagé dont l'arme de mêlée, ou la sienne, est plus longue que Courte. Verdict de l'offre,
 *  du survol et du clic. LDB 62 l.170, l.174 */
export function refusAuContact(mover: Combatant, foe: Combatant, cat: Catalogue): RaisonDuRefus | null {
  if (!regleActive('combat-longueur-arme', cat)) return { motif: 'regleEteinte', regle: { id: 'combat-longueur-arme' } };
  const longer = (c: Combatant) => longerThanShort(c.weapons.find((x) => x.type === 'melee'));
  const eligible = campOf(foe) !== campOf(mover) && isEngagedWith(mover, foe, cat) && (longer(mover) || longer(foe));
  return eligible ? null : { motif: 'sansCandidatDuContexte' };
}

/** Adversaire VALIDE pour l'action d'Empoignade d'un héros (LDB 14 l.159) : un combattant avec qui
 *  `mover` est déjà Empoigné, encore en action. Source UNIQUE de l'éligibilité (option de la hotbar +
 *  clic). Pure. */
export function grappleActionEligible(mover: Combatant, foe: Combatant, cat: Catalogue = catalogueDuProcessus()): boolean {
  return areGrappling(mover, foe) && !isOutOfAction(foe, cat); // `areGrappling` d'abord : ne sonde l'état que des partenaires
}

/** Attaques que le héros ACTIF peut lancer MAINTENANT — UNE liste à coût (Arme d'abord, puis gratuites/
 *  zone abordables, mutation Tentacule). Subsume l'attaque d'arme implicite ET la garde de Frénésie.
 *  Source : `active.weapons` (Arme) + `attaquesNaturelles` (gratuites) + les prédicats existants. */
export function availableAttacks(scene: Scene | null, active: Combatant, battle: BattleState, cat: Catalogue = catalogueDuProcessus()): AttackOption[] {
  // KIND-AGNOSTIQUE (un ennemi conduit par le MJ a le MÊME jeu d'attaques qu'un héros — bac-à-sable). Seul un
  // NAVIRE (`camp: 'groupe'`, `'ennemis'`, MDG 59-70) est exclu : il n'a PAS d'attaque-arme PERSONNELLE (`active.weapons`
  // vide → l'option 'arme' planterait `attackPlan`) — ses « attaques » sont la Manœuvre + la Bordée via ses postes.
  // (Un combattant sans arme reste armé de ses poings/Bagarre : `attackPlan` gère l'arme vide, cf. player-maneuvers.)
  if (refusCoque(active)) return [];
  const out: AttackOption[] = [];
  // L'Action du Tour est disponible et utilisable (`refusDuTour.ts`).
  const actionDispo = !(refusAttaqueDuRound(active) ?? refusActionDepensee(battle) ?? refusHorsDEtatDAgir(active, cat));
  // (0) ARME du Set actif — attaque-Action de base ET attaque d'Arme GRATUITE (`gratuitesDArmeRestantes`), tant que
  //     l'une des deux est dispo. `reach` absent → attackPlan lit l'arme tenue (Allonge,
  //     branche distance pour une arme à distance).
  if (frappeDArmeJouable(battle, active, cat))
    out.push({ id: 'arme', kind: 'arme', label: libelleDeValeur(attackKindSchema, 'arme'), icon: MANEUVER_ICON.arme, targeting: 'melee', cost: { action: !hasFreeWeaponAttack(active, cat), advantage: 0 } });
  // (1) Attaques naturelles (`attaquesNaturelles`) : gratuites de MÊLÉE ou SPÉCIALES de zone. 'arme'
  //     (ci-dessus) exclue ; celle de Charge seulement quand sa Charge l'ouvre (`chargeOuvre`). Mêmes prédicats d'abordabilité (Avantage RAW ou 1 si
  //     variable ; Action si trigger='action') ; une manœuvre d'écart de Taille exige sa cible au contact.
  for (const a of attaquesNaturelles(traitsPortes(active, cat), cat)) {
    if (a.kind === 'arme' || chargeOuvre(active, a.trigger) === false) continue;
    if (a.def.ecartDeTailleMin != null && !cibleDEcartDeTaille(scene, battle, active, a.def.ecartDeTailleMin, undefined, cat)) continue; // LDB 85 l.387
    const cout = freeAttackCost(battle, active, a.def, cat); // LDB 85 l.387 ; LDB 85 l.314
    const prix = cout.advantage;
    const minAdv = a.modeDAvantage === 'variable' ? 1 : prix;
    if (a.trigger === 'free' ? !attaquePayable(battle, active, minAdv, cat) : spendableAdvantage(battle, active, cat) < minAdv) continue; // CRB 037 l.21
    if (a.trigger === 'action' && !actionDispo) continue;
    if (a.trigger !== 'action' && gratuitesRestantes(active, a, cat) === 0) continue; // LDB 85 l.237 ; LDB 85 l.405 ; LDB 85 l.83
    const melee = MELEE_MANEUVER_KINDS.includes(a.kind);
    // LDB 85 l.405 ; #1765
    const repliTentacule = a.kind === 'tentacules' && !a.bfInclus;
    const arme = armeDesTentacules(active, a);
    const refus = refusDeLaManoeuvre(scene, battle, active, a.def, cat);
    if (repliTentacule && (arme?.uid == null || !active.pos ||
        !battle.combatants.some((c) => peutPrendrePourCible(active, c, cat) && c.pos))) continue;
    out.push({
      id: repliTentacule && a.cle === a.def.id ? 'tentacule' : a.cle,
      kind: a.kind, label: repliTentacule && arme ? arme.label : a.def.label, icon: MANEUVER_ICON[a.kind],
      targeting: melee ? 'melee' : 'zone', def: a.def,
      ...(melee ? { reach: 1, forceMelee: true, freeManeuverId: a.def.id } : { modeDAvantage: a.modeDAvantage }),
      ...(refus ? { refus } : {}),
      ...(arme?.uid != null ? { weaponUid: arme.uid } : {}),
      cost: { action: a.trigger === 'action', advantage: prix, ...(cout.movement ? { movement: true } : {}) },
    });
  }
  // (2) Poste d'artillerie SERVI (`mannedPoste`, MDG 54-70) : « servir la pièce » = attaque DÉDIÉE portant
  //     l'arme du poste (`weaponUid` → canon ÉPINGLÉ, même si le servant porte une arme perso de mêlée pour
  //     l'abordage). Arc + portée INTRINSÈQUES (firedAttackBlock garde déjà l'arc de `w.mountSide`). Coûte
  //     l'Action ; `targeting:'melee'` = chemin approche-puis-frappe commun (une arme à distance y tire en
  //     place, comme l'option 'arme'). KIND-AGNOSTIQUE côté donnée (l'IA ennemie a son propre chemin). RÉSERVÉ
  //     au CHEF (`crewIds[0]`) : les membres SUPPORT (Arme d'équipe) occupent la pièce mais ne tirent pas.
  //     Premier servant de plusieurs pièces : une option par pièce, la tenue sous l'id `poste`. DPG 29 l.40
  const pieces = actionDispo ? piecesDuChef(scene, active, battle.combatants, cat) : [];
  for (const [i, { poste }] of pieces.entries()) {
    const tenue = poste.item.uid === active.mannedPoste?.item.uid;
    const w = tenue ? active.weapons.find((x) => x.uid === poste.item.uid) : mannedPosteWeapon(active, poste, cat);
    const rang = pieces.length > 1 ? ` (${i + 1})` : '';
      const piece = w && attaqueDeCle(traitsPortes(active, cat), 'poste', cat, tenue ? active : { weapons: [w], mannedPoste: poste }); // EW 19 l.66
      const { cout } = poste;
      const refus = w && refusDeLaPiece(battle.combatants, w.uid, cat);
    // Pièce INDIRECTE (mortier/catapulte, `w.indirect`) : vise une CASE (placeur de zone), pas un combattant
    // (AA 78 l.33/35). DIRECTE (canon/baliste) : ciblage de combattant classique. Flag DONNÉE, zéro liste en dur.
      if (w) out.push({ id: tenue ? 'poste' : `poste:${poste.item.uid}`, label: `Servir ${w.label}${rang}${cout ? ` (${cout.points} ${jaugeDuCatalogue(cout.en.id, cat).label})` : ''}`, icon: 'action/servir-l-engin', ...(piece ? { targeting: 'zone', kind: piece.kind, def: piece.def, modeDAvantage: piece.modeDAvantage } : { targeting: 'melee' }), weaponUid: w.uid, ...(tenue ? {} : { pieceATenir: poste.item.uid }), ...(refus ? { refus } : {}), cost: { action: true, advantage: piece?.avantage ?? 0 }, ...(w.indirect && !piece ? { indirect: true } : {}) });
  }
  // (3) « Au Contact » (`refusAuContact`). LDB 62 l.174
  if (actionDispo && !refusDAttaquer(active, 'all', cat) && battle.combatants.some((c) => !refusAuContact(active, c, cat)))
    out.push({ id: 'aucontact', label: 'Au contact', icon: 'action/attaquer', targeting: 'aucontact', cost: { action: true, advantage: 0 } });
  // (4) Empoignade EN COURS : Test opposé de Force pour l'Action, ou « Briser » (Avantage supérieur, sans Action). LDB 14 l.159
  if (battle.combatants.some((c) => !refusDEmpoignade(scene, battle, active, c, undefined, cat)))
    out.push({ id: 'grapple', label: 'Empoignade', icon: 'creature/etreinte', targeting: 'grapple', cost: { action: true, advantage: 0 } });
  // La même, résolue par la gratuite du Tentacule qui tient l'adversaire, au lieu de l'Action. LDB 85 l.405
  const parTentacule = battle.combatants.map((c) => gratuiteDeLaPrise(scene, battle, active, c, cat)).find((a, i) => !!a && !refusDEmpoignade(scene, battle, active, battle.combatants[i]!, a.kind, cat));
  if (parTentacule)
    out.push({ id: OFFRE_D_EMPOIGNADE_PAR_TENTACULE, label: `Empoignade (${parTentacule.label})`, icon: 'creature/etreinte', targeting: 'grapple', kind: parTentacule.kind, cost: { action: false, advantage: freeAttackCost(battle, active, parTentacule.def, cat).advantage } });
  return out.filter((m, i) => out.findIndex((n) => n.id === m.id) === i);
}


/** L'attaque se lance-t-elle sans cible ni placement ? Sa manœuvre vise tous ceux d'alentour, de son trajet ou tous les ennemis
 *  (`ManeuverDef.ciblage`, le Hurlement, LDB 85 l.170) ; toute autre se désigne (une cible, un point). */
export function attaqueImmediate(a: AttackOption): boolean {
  return a.def?.ciblage === 'toutAutour' || a.def?.ciblage === 'adversairesAutour' || a.def?.ciblage === 'surLeTrajet';
}
