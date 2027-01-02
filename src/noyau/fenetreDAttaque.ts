/**
 * LA FENÊTRE D'ATTAQUE EN DONNÉES — ce que la modale du jet d'attaque montre, lu de l'état : l'intitulé, l'arme et
 * ses Dégâts, les options d'avant le jet (deux armes, arme, Localisation visée, postures de tir, corde, coups
 * retenus, Empoignade), la ligne de l'attaquant (aperçu ou jet), celle de la défense adverse, les entrées du cycle
 * d'influence, l'issue et l'attente d'une Défense surfacée. Lecteur PUR, partagé par l'écran
 * de jet et par tout hôte qui lit la partie sans écran ; ses textes sortent du
 * catalogue par `t()`, comme ceux de `jetsEnVue`.
 */
import { objetDuNarratif } from './monde/resolveursDuNarratif';
import { voileDuLieu } from './meteoDuLieu';
import type { Jeu } from './etat';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import { catalogueDu } from '../engine/catalogueDu';
import { issuesDuTest } from '../engine/porteeDUnTest';
import { attackModesFor } from '../engine/combatFeatures/dispatch';
import { attaqueDeLEtape, etapeDAttaqueCourante } from './etapeDAttaque';
import { refusDAnnulerLAttaque } from './combat/jetDAttaque';
import { FLOWS } from './rollFlowSpecs';
import { sansSesAcquis } from '../engine/suspension';
import { composeRollLabel, stepPrecision, type RollLabelRef } from './libellesDeJet';
import { oppositionDuCoup } from './jetsEnVue';
import { type OppositionEnVue } from './detailsDeJet';
import { echelleDe} from '../geometry/grid';
import { inBattleId, porteurParId } from './monde/combatants';
import type { AttaqueDue } from './pendings/attaque';
import { attaqueEnCours } from './combat/attaqueEnCours';
import {
  attackWeaponOf,
  crowdEligible,
  tireSansEquipe,
  tourbillonOffert,
  paireDeLaDoubleFrappe,
  manoeuvreOfferte,
  armesDuCoup,
  refusDeLArmeSansCible,
} from './combat/arme';
import { victimeEnVue, refusDeLApercu, localisationsAChoisir, critiqueALocaliser } from './combat/resolution';
import { previewAttack, previewDefense } from './combat/apercu';
import { distanceDeLAttaque, feinteDuCoupEnAttente, tirImposeEnAttente } from './combat/environnement';
import { surfacedDefensePending, heldGroundStanceBlock, intoCrowdStanceBlock } from './combat/defense';
import { faitsAuJet, opposantDuCoup, compteAuJet } from './combat/deroulementDesCritiques';
import { defenseDuPilote } from './altitudeDuVol';
import { quiDefend } from './conduiteDeCoque';
import { agitEnHeros, tenuParUnHumain } from './sieges';
import { avantageDiffere, coupDApresLElan } from './combat/advantagePool';
import { frappeEnRetourDue } from './combat/oups';
import type { FaitApplique } from '../engine/faits';
import {
  LOCALISATIONS_DE_COUP,
  montantAffiche,
  type Combatant,
  type Difficulty,
  type HitLocation,
  type LigneDeDR,
  type ModLine,
  type Weapon,
  type ShipPoste,
} from '../engine/types';
import type { AttackResult, RollBreakdown } from '../engine/modeDeCombat';
import type { CibleMesuree } from '../engine/tests';
import { crowdMod, isHelplessTarget, localisationDuCoup } from '../engine/modificateursDAttaque';
import { coupAuJet, coupAApplique } from '../engine/toucheResolue';
import { locationLabel, localisationsAbsentes, peutRetenirSesCoups, jetDAttaque } from '../engine/combat';
import { attackTestOf, substitutionJetee, type SubstitutionJetee } from '../engine/modeDeCombat';
import { collectionDuCatalogue, entreeDe, type Catalogue, type EntreeDuDataset } from '../data/schemas/catalogue/catalogue';
import { regimeDesBlessures } from '../engine/regimeDesBlessures';
import { isUnarmed } from '../engine/items/arme';
import { isInanimate, toucheeDOffice } from '../engine/structures';
import { etatNonCumulable } from '../engine/pionsDEtat';
import { hasCondition } from '../engine/conditions';
import { isVehicle } from '../engine/coque';
import { postesVises } from '../engine/shipCritical';
import { rigDuNavire, tableDeLaCoque } from '../engine/shipBuild';
import { critiquesDeLaTable, documentsDeCritiques, type ShipCritEntry } from '../data/schemas/catalogue/shipCriticals';
import { localisationsDeLaForme } from '../engine/localisationDuCoup';
import { coteDeCoqueSchema } from '../data/schemas/grammaire/localisation';
import { tableDeLocalisationDeNavire, tablesDeLocalisationDeNavire } from './tablesDeLocalisation';
import { peutEtreEmpoigne } from '../engine/grapple';
import { itemCapability } from '../engine/capabilities';
import { objetSourceDeLArme } from '../engine/weaponLoad';
import { effectiveWeapon, retraitsDits } from '../engine/weaponDamage';
import { immuniteAuCoup } from '../engine/immunites';
import { qualityRefLabel, refLabel, testSkillLabel } from '../data/schemas/catalogue/libelles';
import { dataLabel } from '../data/schemas/dataLabel';
import { atoutsAChoisir } from '../engine/atoutsOptionnels';
import { t } from '../i18n';
import { difficultyText } from './difficultyText';
import { nomDeLArmeTenue } from './fenetreDeDefense';
import { detailDesChances, ligneDeLApercu } from './ligneDeJet';
import { libelleDuReglage } from './libelles';
import { gesteDuReglage, type BasculeNommee, type ChoixNomme } from './reglages';
import type { ReglageDu } from './reglagesDuJet';
import { nomEnVue } from './visionDuGroupe';
import { garanti } from '../lib/garanti';
import type { EntreeDuCoup } from '../engine/journal';
import type { RaisonDuRefus } from '../engine/raisonsDuRefus';
import { contexteEnMelee, defenseAuTir, defenseChoisie } from './combat/choixDeDefense';

const NOTE_DE_RETENUE = {
  ldb: 'attaque.retenir.noteLdb', aa: 'attaque.retenir.noteAa', crb: 'attaque.retenir.noteCrb',
} as const;

const [tete, brasG, brasD, corps, jambeG, jambeD] = LOCALISATIONS_DE_COUP;
/** Les 6 localisations dans l'ordre des fenêtres de coup : la liste du moteur, permutée. */
export const LOCALISATIONS_A_L_ECRAN: readonly HitLocation[] = [tete, corps, brasD, brasG, jambeD, jambeG];

/** Un lieu qu'une attaque peut viser : la Localisation d'un corps, ou l'emplacement d'une coque. */
type LieuVisable = { location: HitLocation; emplacement?: undefined; piece?: undefined } | { location?: undefined; emplacement: EntreeDuDataset<'localisationsDeCoque'>['id']; piece?: ShipPoste['item'] };

/** Une rangée de Critique qui ne change rien à `coque` : rien d'autre que des États non cumulables qu'elle porte déjà.
 *  EW 19 l.131 */
function rangeeDejaSubie(coque: Combatant, rangee: ShipCritEntry, cat: Catalogue): boolean {
  const { id: _id, label: _label, note: _note, desc: _desc, descRef: _descRef, sansAvarie, ops, ...autres } = rangee;
  return !!sansAvarie && !!ops?.length && !Object.keys(autres).length
    && ops.every((op) => op.op === 'condition' && etatNonCumulable(op.id.id, cat) && hasCondition(coque, op.id.id, cat));
}

/** Les Localisations que `c` a, dans l'ordre de l'écran. LDB 76 l.15-29 ; EERC 030 l.39 ; EDOC 084 l.51 */
const localisationsDe = (c: Combatant, cat: Catalogue): HitLocation[] => {
  const absentes = localisationsAbsentes(c, cat), forme = localisationsDeLaForme(c, cat);
  return LOCALISATIONS_A_L_ECRAN.filter((l) => forme.includes(l) && !absentes.has(l));
};

/** Les lieux qu'une attaque peut viser sur `cible` : les Localisations d'un corps, ou les emplacements dont la table de la
 *  coque écrit les Critiques, à la colonne de sa propulsion ou à celles de tous ses côtés quand elle se tire, hors d'une localisation `nonVisable`
 *  ou dont la coque a déjà tout subi (`rangeeDejaSubie`), et ceux que nomme une rangée de sa localisation par défaut
 *  (`siVise`), un par pièce qu'elle peut mettre hors service ; aucun sur un autre objet inanimé ni sur l'équipage.
 *  LDB 14 l.73 ; EDOC 047 l.5, l.25-38 ; MDG 68 l.7-20 ; EER 014 l.49-58 ; EW 19 l.126-131 */
export function lieuxVisables(cible: Combatant, cat: Catalogue): readonly LieuVisable[] {
  if (!isInanimate(cible)) return localisationsDe(cible, cat).map((location) => ({ location }));
  const table = isVehicle(cible) ? tableDeLaCoque(cible, cat) : undefined;
  if (!table) return [];
  const vehicule = entreeDe('vehicles', cible.creatureId, cat);
  const greement = vehicule ? rigDuNavire(vehicule, cat) : null;
  const tirees = table.tirage && coteDeCoqueSchema.options.flatMap((cote) => {
    const tirage = tableDeLocalisationDeNavire(table, greement, cote);
    return (tirage && tablesDeLocalisationDeNavire(cat).get(tirage)?.rows) || [];
  });
  const rangees = (table.parDefaut && critiquesDeLaTable(table.id, table.parDefaut.id, cat)?.document.entries) || [];
  const visees = collectionDuCatalogue('localisationsDeCoque', cat).flatMap(({ id }): LieuVisable[] => {
    const parLaVisee = rangees.flatMap((r) => r.siVise?.filter((v) => v.localisation.id === id) ?? []);
    const pose = rangees.find((r) => parLaVisee.some((v) => v.par === r.id))?.crewHit?.crewTarget;
    if (!pose || !('poste' in pose) || !pose.poste.horsService) return parLaVisee.length ? [{ emplacement: id }] : [];
    return postesVises(cible, pose.poste, cat).map(({ item }) => ({ emplacement: id, piece: item }));
  });
  return [...visees, ...documentsDeCritiques(cat).filter(({ document: { tables, entries, localisation: { id } } }) => {
    const lieu = entreeDe('localisationsDeCoque', id, cat);
    return tables.some((t) => t === table.id) && (!tirees || tirees.some((r) => r.id === id)) && !lieu?.frappeEquipage && !lieu?.nonVisable
      && !entries.every((r) => rangeeDejaSubie(cible, r, cat));
  }).map(({ document }) => ({ emplacement: document.localisation.id }))];
}

/** Une posture de tir, AFFICHÉE en lecture seule (son contrôle vit dans la console, spec HUD §1a G5) : armée sur ce
 *  coup, armée à la console mais sans objet sur ce coup, ou non armée. */
interface PostureDeTir { armee: boolean; sansObjet: RaisonDuRefus | null; etat: string; note: string | null }

/** La ligne de l'attaquant avant le dé : le Test, sa fiche Codex, la valeur et la cible, la Difficulté composée et son
 *  texte (`difficultyText`). */
interface AttaqueAJeter extends Pick<CibleMesuree, 'sources'> {
  label: string;
  labelRef: RollLabelRef;
  base: number;
  target: number;
  mods: ModLine[];
  modsDR?: LigneDeDR[];
  difficulty: Difficulty;
  difficulte: string;
  difficultyCombined?: number;
  difficultyParts?: ModLine[];
  clamped?: number;
}

/** La défense adverse annoncée avant le jet : la compétence probable et ses modificateurs, sans la valeur, et le texte
 *  de sa Difficulté (`difficultyText`). */
type DefenseAnnoncee = NonNullable<ReturnType<typeof defenseAttendueDe>> & { difficulte: string };

/** La vue désigne les combattants par id, comme `jetsEnVue` ; ses valeurs sont explicites (`null`, jamais une clé
 *  `undefined`) pour qu'elle traverse le JSON intacte. Chaque choix et chaque bascule nomme le verbe qui le règle
 *  (`reglages.ts`) ; une option `null` est l'argument `null` de ce verbe (au hasard, l'arme par défaut). */
export interface FenetreDAttaque {
  attaquantId: string;
  cibleId: string;
  /** Celui dont le corps reçoit le coup : la cible, ou qui le tir a désigné (`victimeEnVue`). */
  victimeId: string;
  intitule: string;
  sousTitre: string;
  /** L'arme RÉELLEMENT employée (`attackWeaponOf`). */
  arme: string;
  /** Les Dégâts de l'arme avant le jet, `null` sans aperçu. */
  degats: number | null;
  jete: boolean;
  /** L'arme et la Localisation visée se règlent avant le jet ; `null` une fois jeté. */
  deuxArmes: BasculeNommee | null;
  choixDArme: ChoixNomme | null;
  choixDAtout: ChoixNomme | null;
  localisation: ChoixNomme | null;
  tirDansLeTas: PostureDeTir | null;
  tirImmobile: PostureDeTir | null;
  sansLaCorde: BasculeNommee | null;
  /** La mêlée touche d'office (`toucheeDOffice`), `null` sinon. EDOC 047 l.5 */
  toucheDOffice: string | null;
  /** Ce que l'arme perd, tirée sans équipe (`tireSansEquipe`), `null` sinon. AA 78 l.15 ; ZI 44 l.53 */
  sansEquipe: string | null;
  /** L'Immunité de la victime qui annulera le coup (`immuniteAuCoup`), `null` sinon. LDB 85 l.174 ; CRB 115 l.142 */
  sansEffet: string | null;
  retenirSesCoups: BasculeNommee | null;
  /** La feinte, offerte avant le jet (`feinteDuCoupEnAttente`), `null` sinon. CRB 021 l.262 */
  feinte: BasculeNommee | null;
  /** Le dé imposé au tir, offert avant le jet (`tirImposeEnAttente`), `null` sinon. DPG 34 l.437 */
  imposerLeDe: BasculeNommee | null;
  empoigner: BasculeNommee | null;
  /** Le tourbillon, offert avant le jet (`tourbillonOffert`), `null` sinon. DPG 21 l.203 */
  tourbillon: BasculeNommee | null;
  /** La manœuvre à déclarer avant le jet (`manoeuvreOfferte`), à son nom, `null` sinon. AA 85 l.9, l.28 */
  manoeuvre: BasculeNommee | null;
  /** Pourquoi aucun jet n'est possible (`refusDeLApercu` : ligne de vue, temps, portée), `null` sinon. */
  bloque: RaisonDuRefus | null;
  /** La ligne de l'attaquant : le jet tombé, ou l'aperçu à jeter ; `null` quand le coup est bloqué ou que le jet
   *  n'a pas de détail. */
  jet: { d: RollBreakdown } | { pending: AttaqueAJeter } | null;
  /** La ligne de la défense adverse : le jet subi, ou l'annonce d'avant le jet ; `null` sans défense. */
  defense: { d: RollBreakdown } | { pending: DefenseAnnoncee } | null;
  /** Les entrées du cycle d'influence de l'attaquant ; ses fenêtres se jugent par les prédicats de
   *  `fluxDeJet/fermetures.ts` (`fermetureDeLaRelance`, `fermetureDuPacte`, `fermetureDeLaResilience`). */
  influences: {
    relancee: boolean;
    /** Le Sombre Pacte est offert : le jet n'est pas imposé (`FLOWS.cascade.fermetures`). */
    sombrePacte: boolean;
    /** La rangée n'offre aucun dé forcé (`noForcedDie` du web). LDB 16 l.113 ; LDB 17 l.68 */
    sansDeForce: boolean;
    /** L'inversion offerte et son issue (`FLOWS.cascade.reversePreview`), `null` sinon. LDB 23 l.207 ; LDB 10 */
    inversion: { apercu: ReturnType<typeof FLOWS.cascade.reversePreview> } | null;
  };
  /** Test opposé tranché (`oppositionDuCoup`). */
  opposition: OppositionEnVue | null;
  /** L'issue du coup, son entrée au jet (`coupAuJet`) et ses faits prévus (`faitsAuJet`) ;
   *  `null` avant le jet, quand une Défense surfacée va s'interposer (#1004) ou qu'un dé désignera la victime du tir (`victimeEnVue`). */
  issue: { genre: 'critique' | 'degats' | 'attaque'; coup: EntreeDuCoup; faits: FaitApplique[] } | null;
  /** Une Défense surfacée va s'interposer avant l'application (`surfacedDefensePending`). */
  defenseAttendue: boolean;
  /** Ce que l'issue attend : la Défense surfacée, ou la victime qu'un dé désignera. */
  attente: string | null;
  /** La Localisation du Coup Critique d'un jet forcé, à choisir ; `null` sinon. LDB 17 l.68 */
  critiqueALocaliser: ChoixNomme<HitLocation> | null;
  /** La Localisation de la touche laissée à l'attaquant par le palier atteint ou par son Talent (`localisationsAChoisir`), `null` sinon.
   *  AA 85 l.13 ; LDB 10 l.492 */
  localisationChoisie: ChoixNomme<HitLocation> | null;
  /** Pourquoi l'Annuler d'avant le jet est refusé (`refusDAnnulerLAttaque`), `null` s'il est offert. */
  annulation: RaisonDuRefus | null;
}

/** Fiche Codex du NOM du jet d'attaque, même source que son libellé (`attackTestOf`) : la Caractéristique qui
 *  résout une Résolution alternative, sinon la Compétence lancée. */
function refDuNomDuJet(attaquant: Combatant, arme: Weapon | undefined, kind: 'melee' | 'distance', cat: Catalogue): RollLabelRef {
  const test = attackTestOf(attaquant, arme, kind, { cat });
  const label = testSkillLabel(test, cat);
  return test.skill
    ? { category: 'skills', id: test.skill.id, label }
    : { category: 'characteristics', id: test.characteristic, label };
}

/** Qui s'opposera au coup de `arme` que `attaquant` prépare sur `cible`, et sous quel contexte : `sub` la Compétence qu'une feinte
 *  lui impose, à défaut celle qu'il choisit (`defenseChoisie`) ; `undefined` quand rien ne s'y oppose. AA 85 l.30 ; LDB 13 l.135 */
export function reactionAttendue(s: Jeu & Partial<CatalogueDeLaPartie>, attaquant: Combatant, cible: Combatant, arme: Weapon, sub?: SubstitutionJetee): { defenseur: Combatant; ctx: NonNullable<Parameters<typeof previewDefense>[1]> } | undefined {
  const cat = catalogueDu(s);
  if (arme.manoeuvre?.acquisAdversesSuspendus) cible = sansSesAcquis(cible, arme.manoeuvre); // AA 85 l.30
  const tir = arme.type === 'distance' ? defenseAuTir(s, attaquant, cible, arme, distanceDeLAttaque(s, attaquant, cible, arme, cat)) : undefined;
  const defenseur = tir ? tir.meilleure && cible : quiDefend(s, attaquant, cible);
  if (!defenseur) return undefined;
  if (tir?.meilleure) return { defenseur: cible, ctx: { mode: tir.meilleure.mode, parryWeapon: tir.meilleure.parryWeapon, vsWeapon: arme, defenseEnv: tir.lignes, ...(sub && { sub }) } };
  const contre = contexteEnMelee(s, defenseur, attaquant, arme);
  if (defenseur.id !== cible.id) return { defenseur, ctx: { ...contre, sub: defenseDuPilote(s, defenseur, cible) } };
  const { mode, sub: station } = sub ? { mode: undefined, sub } : defenseChoisie(cible, cat, contre, s.battle?.combatants);
  return { defenseur: cible, ctx: { ...contre, ...(station ? { sub: station } : mode && mode !== 'substituee' ? { mode } : {}) } };
}

/** La Compétence que la feinte déclarée sur l'attaque `pa` impose à la défense de `cible`, `undefined` sans elle. CRB 021 l.262 */
export function feinteImposee(s: Jeu & Partial<CatalogueDeLaPartie>, pa: Pick<AttaqueDue, 'feinte'>, attaquant: Combatant, cible: Combatant): SubstitutionJetee | undefined {
  const feinte = pa.feinte && agitEnHeros(s, attaquant) ? feinteDuCoupEnAttente(s) : undefined;
  return feinte && substitutionJetee(cible, feinte, catalogueDu(s));
}

/** La défense que `cible` opposera au coup de `arme` que `attaquant` prépare (`previewDefense`, ses lignes de contexte
 *  comprises), `sub` la Compétence qu'une feinte lui impose, à défaut celle qu'elle choisit (`defenseChoisie`) ;
 *  pour un véhicule, celle de qui se défend à sa place (`quiDefend`) ; `undefined` quand rien ne s'y oppose. LDB 13 l.135 ;
 *  EDOC 047 l.5 ; DPG 28 l.23 ; EW 19 l.116 */
export function defenseAttendueDe(...[s, attaquant, cible, arme, sub]: Parameters<typeof reactionAttendue>): (ReturnType<typeof previewDefense> & Pick<AttackResult, 'opposant'>) | undefined {
  const r = reactionAttendue(s, attaquant, cible, arme, sub);
  return r && { ...previewDefense(r.defenseur, r.ctx, catalogueDu(s)), ...(r.defenseur.id === cible.id ? {} : { opposant: r.defenseur.id }) };
}

/** La fenêtre de l'attaque que joue l'étape courante (`etapeDAttaqueCourante`), `null` hors d'elle. PUR. */
export function fenetreDAttaque(s: Jeu & Partial<CatalogueDeLaPartie>): FenetreDAttaque | null {
  const etape = etapeDAttaqueCourante(s);
  const pa = attaqueDeLEtape(etape);
  const battle = s.battle;
  if (!etape || !pa) return null;
  const attaquant = porteurParId(s, pa.attackerId);
  const cible = porteurParId(s, pa.targetId);
  if (!attaquant || !cible) return null;
  const get = () => s;
  const cat = catalogueDu(s);
  const resolveTrapping = objetDuNarratif(s.campaignNarratif, cat);
  const arme = attackWeaponOf(resolveTrapping, s.scene, battle, attaquant, cible, pa, cat, voileDuLieu(s, attaquant));
  const armeTenue = !pa.freeManeuverId;
  const intitule = armeTenue ? t('jet.attaque') : arme.label;
  const res = pa.result;
  const jete = !!res;
  const tir = arme.type === 'distance';
  // LDB 14 l.41
  const armesAuChoix = res || !armeTenue ? [] : armesDuCoup(attaquant, pa, cat).filter((w) => !isUnarmed(w) || previewAttack(get, attaquant, cible, undefined, { weapon: w }).inRange);
  const vue = res ? victimeEnVue(s, attaquant, cible, arme, pa, res) : undefined;
  const hasard = vue?.eligibles;
  // Entre plusieurs éligibles, le coup se compte sur la cible.
  const { victime, lance } = vue && !vue.eligibles ? vue : { victime: cible, lance: res };
  const auJet = lance && coupAApplique(lance, pa.grapple, victime);
  const coup = auJet ? coupAuJet(victime, auJet, arme, attaquant, cat, compteAuJet(s, auJet, arme, attaquant, victime)) : null;
  // AA 78 l.33, l.35
  const faits = lance && !hasard && !(pa.siege && pa.center) ? faitsAuJet(s, lance, arme, attaquant, victime, pa.grapple, avantageDiffere(pa), frappeEnRetourDue(s, attaquant, victime, { weapon: arme, res: lance, suite: pa })) : [];
  const heros = agitEnHeros(s, attaquant);
  // LDB 10 l.763-769
  const deuxArmesPossibles = !res && armeTenue && tenuParUnHumain(s, attaquant.id) && attackModesFor(attaquant, cat).includes('dual-wield') && !!paireDeLaDoubleFrappe(get, attaquant)
    && !pa.cleave && !pa.dualSecond && !pa.suite && !pa.interrupt;
  // LDB 14 l.104
  const auContact = battle && !res && tir ? crowdEligible(s.scene, battle, attaquant, cible, cat) : [];
  const bonusDuTas = crowdMod(auContact.length, cat);
  // LDB 14 l.70 ; l.104 ; l.114
  const immobileALaConsole = !!battle?.stances?.[attaquant.id]?.tirImmobile;
  const raisonImmobile = battle && !res && tir ? heldGroundStanceBlock(battle, attaquant, echelleDe(s.scene), arme, cat) : null;
  const immobileSansObjet = !pa.tirImmobile && immobileALaConsole && !!raisonImmobile;
  const tasALaConsole = !!battle?.stances?.[attaquant.id]?.dansLeTas;
  const raisonTas = battle && !res && tir ? intoCrowdStanceBlock(s.scene, battle, attaquant, arme, cible, cat) : null;
  const tasSansObjet = !pa.dansLeTas && tasALaConsole && !!raisonTas;
  // ADE II 12 l.75
  const objetSource = objetSourceDeLArme(attaquant, arme);
  const atouts = atoutsAChoisir(attaquant, arme, cat);
  const corde = !res && !pa.suite && tir && heros && !!objetSource && itemCapability(objetSource, 'ropeMode');
  // LDB 18 l.30 ; AA 45 l.37, l.39
  const retenir = !res && heros && !s.battle?.coupsRetenus && peutRetenirSesCoups(arme, cat);
  // LDB 14 l.157
  const empoigne = !res && !pa.suite && arme.type === 'melee' && isUnarmed(arme) && heros && peutEtreEmpoigne(cible);
  const apercuA = (location: HitLocation | undefined, emplacement: typeof pa.emplacement, weapon = arme) =>
    previewAttack(get, attaquant, cible, location, { dansLeTas: pa.dansLeTas, tirImmobile: pa.tirImmobile, weaponUid: pa.weaponUid, harpoonRopeCut: pa.harpoonRopeCut, weapon, tirIndirect: pa.siege, emplacement });
  const apercu = !res ? apercuA(pa.location ?? undefined, pa.emplacement) : null;
  const chancesA = (...a: Parameters<typeof apercuA>) => {
    const p = apercuA(...a);
    return !p.inRange || p.blocked ? {} : detailDesChances(ligneDeLApercu(p, cat), cat);
  };
  // CRB 021 l.262
  const feinte = !res && heros ? feinteDuCoupEnAttente(s) : undefined;
  const impose = !res && heros ? tirImposeEnAttente(s) : undefined;
  const tourbillon = !res && heros ? tourbillonOffert(s) : undefined;
  const manoeuvre = !res && heros ? manoeuvreOfferte(s) : undefined;
  const annonce = res || pa.sansOpposition ? undefined : defenseAttendueDe(s, attaquant, cible, arme, feinteImposee(s, pa, attaquant, cible));
  const defenseAnnoncee: DefenseAnnoncee | undefined = annonce && { ...annonce, difficulte: difficultyText(annonce.difficulty) };
  // VDM 57 l.125
  const plancher = apercu && pa.grapple
    ? issuesDuTest(attaquant, { ...jetDAttaque(attaquant, apercu.weapon, apercu.kind, cat), attaque: { contre: cible.id, mode: apercu.kind } }, cat, 'empoignade') : [];
  const inversion = FLOWS.cascade.reverseAvailable(get, etape.id) ? { apercu: FLOWS.cascade.reversePreview(get, etape.id) } : null;
  const bloque = apercu && refusDeLApercu(apercu, cible);
  const immunite = res ? undefined : immuniteAuCoup(victime, effectiveWeapon(arme, undefined, cat), cat);
  const defenseAttendue = !!res && surfacedDefensePending(s, attaquant, cible, arme, pa);
  const bascule = (reglage: ReglageDu<'cascade'>, active: boolean, note: string | null): BasculeNommee => ({ geste: gesteDuReglage('cascade', reglage), libelle: libelleDuReglage('cascade', reglage, cat), active, note });
  const choix = <V extends string>(reglage: ReglageDu<'cascade'>, choisie: V | null, options: ChoixNomme<V>['options']): ChoixNomme<V> => ({ geste: gesteDuReglage('cascade', reglage), libelle: libelleDuReglage('cascade', reglage, cat), choisie, options });
  const lieux = res ? [] : lieuxVisables(cible, cat);
  const visee = pa.emplacement?.piece ?? pa.emplacement?.id ?? (isInanimate(cible) ? null : localisationDuCoup(attaquant, arme, pa.location) ?? null);
  const optionDuLieu = ({ location, emplacement, piece }: LieuVisable): ChoixNomme['options'][number] => {
    const nom = location ? locationLabel(location, cible.bodyShape) : refLabel('localisationsDeCoque', { id: emplacement }, undefined, cat);
    const lieu = piece ? stepPrecision(nom, dataLabel(piece.label)) : nom;
    return { valeur: location ?? piece?.uid ?? emplacement, libelle: lieu, ...chancesA(location, emplacement && { id: emplacement, ...(piece ? { piece: piece.uid } : {}) }) };
  };
  const aLocaliser = critiqueALocaliser(s, pa, attaquant, cible, arme);
  const lieuxAChoisir = localisationsAChoisir(s, pa, attaquant, cible);

  return {
    attaquantId: attaquant.id,
    cibleId: cible.id,
    victimeId: victime.id,
    intitule,
    sousTitre: composeRollLabel(attaquant, intitule, attackTestOf(attaquant, arme, tir ? 'distance' : 'melee', { cat }), cat),
    arme: arme.label,
    degats: apercu ? apercu.dmg : null,
    jete,
    deuxArmes: deuxArmesPossibles ? bascule('deuxArmes', !!pa.dualMode, null) : null,
    choixDArme: !pa.suite && armesAuChoix.length >= 2 && !pa.dualMode
      ? choix('arme', pa.weaponUid ?? arme.uid ?? null, armesAuChoix.map((w) => ({
          valeur: w.uid!, libelle: nomDeLArmeTenue(w), refus: refusDeLArmeSansCible(get, attaquant, w), ...chancesA(pa.location ?? undefined, pa.emplacement, w),
        })))
      : null,
    choixDAtout: !res && !pa.weapon && arme.uid && arme.atoutOptionnel !== undefined && atouts.length > 1
      ? choix('atoutOptionnel', arme.atoutOptionnel, atouts.map(({ id, qualite, payant }) => ({
          valeur: id,
          libelle: !qualite ? t('attaque.sansAtoutPayant') : payant ? t('attaque.atoutPayant', { atout: qualityRefLabel(qualite, cat) }) : qualityRefLabel(qualite, cat),
        })))
      : null,
    localisation: lieux.length
      ? choix('localisation', visee, [{ valeur: null, libelle: t('attaque.auHasard'), ...chancesA(undefined, undefined) }, ...lieux.map(optionDuLieu)])
      : null,
    tirDansLeTas: battle && !res && !pa.suite && tir && (!!pa.dansLeTas || !raisonTas || tasSansObjet)
      ? {
          armee: !!pa.dansLeTas,
          sansObjet: tasSansObjet ? raisonTas : null,
          etat: pa.dansLeTas
            ? (bonusDuTas ? t('attaque.tas.armeeBonus', { bonus: montantAffiche(bonusDuTas) }) : t('attaque.tas.armee'))
            : t(tasSansObjet ? 'attaque.tas.sansObjet' : 'attaque.tas.nonArmee'),
          note: pa.dansLeTas
            ? t('attaque.tas.noteArmee', { n: auContact.length })
            : tasSansObjet ? null : t('attaque.tas.noteNonArmee'),
        }
      : null,
    tirImmobile: battle && !res && tir && (!!pa.tirImmobile || (!pa.suite && !pa.interrupt && !raisonImmobile) || (!pa.suite && immobileSansObjet))
      ? {
          armee: !!pa.tirImmobile,
          sansObjet: immobileSansObjet ? raisonImmobile : null,
          etat: t(pa.tirImmobile ? 'attaque.immobile.arme' : immobileSansObjet ? 'attaque.immobile.sansObjet' : 'attaque.immobile.nonArme'),
          note: pa.tirImmobile
            ? t('attaque.immobile.noteArme')
            : immobileSansObjet ? null : t('attaque.immobile.noteNonArme'),
        }
      : null,
    sansLaCorde: corde
      ? bascule('sansLaCorde', !!pa.harpoonRopeCut, t(pa.harpoonRopeCut ? 'attaque.sansLaCorde.noteCoupee' : 'attaque.sansLaCorde.noteTenue'))
      : null,
    toucheDOffice: !res && !tir && toucheeDOffice(cible, pa.emplacement, cat) ? t('attaque.toucheDOffice') : null,
    sansEquipe: !res && arme.perteSansEquipe && tireSansEquipe(s.scene, attaquant, arme, battle?.combatants ?? [], cat)
      ? t('attaque.sansEquipe', { pertes: retraitsDits(arme.perteSansEquipe, cat).join(', ') })
      : null,
    sansEffet: immunite ? t('attaque.sansEffet', { type: refLabel('damageTypes', { id: immunite }, undefined, cat) }) : null,
    retenirSesCoups: retenir
      ? bascule('retenirSesCoups', !!pa.withhold, pa.withhold ? t(NOTE_DE_RETENUE[regimeDesBlessures(cat).regime]) : null)
      : null,
    feinte: feinte ? bascule('feinte', !!pa.feinte, null) : null,
    imposerLeDe: impose ? bascule('imposerLeDe', pa.deImpose !== undefined, t('attaque.imposerLeDe.note', { de: String(impose.op.de).padStart(2, '0') })) : null,
    empoigner: empoigne ? bascule('empoigner', !!pa.grapple, pa.grapple ? t('attaque.empoigner.note') : null) : null,
    tourbillon: tourbillon === undefined ? null : bascule('tourbillon', !!pa.tourbillon, t('attaque.tourbillon.note', { prix: tourbillon })),
    manoeuvre: manoeuvre ? { ...bascule('manoeuvre', !!pa.manoeuvre, t(`attaque.manoeuvre.note.${manoeuvre.def.surLAttaque!.apres}`)), libelle: manoeuvre.def.label } : null,
    bloque,
    jet: res
      ? (res.attackerDetail ? { d: res.attackerDetail } : null)
      : bloque || !apercu
        ? null
        : {
            pending: {
              label: testSkillLabel(attackTestOf(attaquant, apercu.weapon, apercu.kind, { cat }), cat),
              labelRef: refDuNomDuJet(attaquant, apercu.weapon, apercu.kind, cat),
              base: apercu.base,
              target: Math.max(0, Math.min(100, apercu.target)),
              mods: apercu.mods,
              ...(apercu.modsDR ? { modsDR: apercu.modsDR } : {}),
              ...(apercu.sources || plancher.length ? { sources: [...(apercu.sources ?? []), ...plancher] } : {}),
              difficulty: apercu.difficulty, // LDB 13 l.118 ; palier composé LDB 14 l.89-94
              difficulte: difficultyText(apercu.difficulty, apercu.difficultyCombined ?? undefined),
              ...(apercu.difficultyCombined != null ? { difficultyCombined: apercu.difficultyCombined } : {}),
              ...(apercu.difficultyParts ? { difficultyParts: apercu.difficultyParts } : {}),
              ...(apercu.clamped ? { clamped: apercu.clamped } : {}),
            },
          },
    defense: res
      ? (res.defenderDetail ? { d: res.defenderDetail } : null)
      : (!bloque && defenseAnnoncee ? { pending: defenseAnnoncee } : null),
    influences: {
      relancee: !!pa.rerolled,
      sombrePacte: FLOWS.cascade.fermetures(get, etape.id).pactiser !== 'jetImpose',
      sansDeForce: isHelplessTarget(cible, cat),
      inversion,
    },
    opposition: res ? oppositionDuCoup(res) : null,
    issue: lance && coup && !defenseAttendue && !hasard
      ? { genre: coup.compte.critiques.length ? 'critique' : lance.hit ? 'degats' : 'attaque', coup: coupDApresLElan(coup.entree, !lance.hit, faits, opposantDuCoup(s, victime, lance)), faits }
      : null,
    defenseAttendue,
    attente: hasard ? t('attaque.toucheAuHasard', { victimes: hasard.map((c) => garanti(nomEnVue(s, c.id), c.id, 'victime possible du tir')).join(', ') })
      : res && defenseAttendue ? t('defense.awaiting', { cible: garanti(nomEnVue(s, cible.id), cible.id, 'cible de l’attaque') }) : null,
    critiqueALocaliser: aLocaliser
      ? choix('localisationDuCritique', aLocaliser.lieu, localisationsDe(victime, cat).map((l) => ({ valeur: l, libelle: locationLabel(l, victime.bodyShape) })))
      : null,
    localisationChoisie: lieuxAChoisir.size
      ? choix('localisationChoisie', pa.localisationChoisie ?? lance?.location ?? null, LOCALISATIONS_A_L_ECRAN.filter((l) => lieuxAChoisir.has(l)).map((l) => ({ valeur: l, libelle: locationLabel(l, victime.bodyShape) })))
      : null,
    annulation: refusDAnnulerLAttaque(s, pa),
  };
}

/** Les lieux visables de la cible de l'attaque en attente ; sans attaque, ceux d'un corps. LDB 14 l.73 ; EDOC 047 l.5 */
export const lieuxDeLattaque = (s: Jeu & Partial<CatalogueDeLaPartie>) => {
  const cat = catalogueDu(s);
  const cible = inBattleId(s.battle, attaqueEnCours(s)?.targetId);
  const lieux = cible ? lieuxVisables(cible, cat) : LOCALISATIONS_A_L_ECRAN.map((location) => ({ location }));
  return lieux.map((l) => {
    if (l.location !== undefined) return { id: l.location, label: locationLabel(l.location, cible?.bodyShape) };
    const lieu = refLabel('localisationsDeCoque', { id: l.emplacement }, undefined, cat);
    return l.piece ? { id: l.piece.uid, label: stepPrecision(lieu, dataLabel(l.piece.label)) } : { id: l.emplacement, label: lieu };
  });
};
