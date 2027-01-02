/**
 * LA FENÊTRE DE DÉFENSE EN DONNÉES (#2928) — ce que la fenêtre de la Défense surfacée montre autour de ses lignes de
 * jet, lu de l'état : qui attaque qui et avec quelle arme, le Test de la réaction choisie et son jet avant le dé, ses
 * choix (la réaction, l'arme de parade, la réaction de Porte-Bouclier, la Riposte), chacun nommant le verbe qui le
 * règle (`reglages.ts`), et l'issue du coup. Lecteur PUR, partagé par l'écran de défense et par tout hôte
 * qui lit la partie sans écran.
 */
import type { Jeu } from './etat';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import { catalogueDu } from '../engine/catalogueDu';
import type { Combatant, Weapon } from '../engine/types';
import { porteurParId } from './monde/combatants';
import { vehiculeDeBord } from './monde/shipPostes';
import { avantageDiffere, coupDApresLElan, spendableAdvantage } from './combat/advantagePool';
import { frappeEnRetourDue } from './combat/oups';
import type { FaitApplique } from '../engine/faits';
import { cibleDeLaDefense, defenseEnCours, defenseSubOf, parryWeaponOf } from './combat/oppositionDuCoup';
import { ligneDeDefense } from './combat/apercu';
import { detailDesChances, type RollLineParts } from './ligneDeJet';
import { faitsAuJet, compteAuJet } from './combat/deroulementDesCritiques';
import { difficultyText } from './difficultyText';
import { DEFENSE_LABEL } from '../engine/modificateursDAttaque';
import { coupAApplique, coupAuJet } from '../engine/toucheResolue';
import {
  defenseRenoncable,
} from '../engine/combat';
import { type DefenseMode, type ModeDeDefenseArmee, testeSubstitue, type SujetSubstitue } from '../engine/modeDeCombat';
import { libelleDuTeste } from './rollSeam';
import { caracteristiquesDeDefense, combatSubstitute } from '../engine/skillCombatApps';
import { seuilDeReussite } from '../engine/probabilitesDeTest';
import { isUnarmed } from '../engine/items/arme';
import { t } from '../i18n';
import { libelleDuReglage } from './libelles';
import { defenseGagneeEnMelee } from './combat/coup';
import { shieldReactionCost, contreSurDefenseGagnee, contresEpuisees } from '../engine/combatFeatures/dispatch';
import { gesteDuReglage, type ChoixNomme } from './reglages';
import type { ReglageDu, ReglagesDuJet } from './reglagesDuJet';
import type { IdDeDefenseSubstituee } from './designations';
import type { ReactionDeBouclier } from './pendings/test';
import { bouclierDeLaDefense, reactionsDuBouclier, reactionSurDefenseGagnee } from './combat/porteBouclier';
import { nomEnVue } from './visionDuGroupe';
import { garanti } from '../lib/garanti';
import type { EntreeDuCoup } from '../engine/journal';
import type { RaisonDuRefus } from '../engine/raisonsDuRefus';
import { libelleDElan } from '../engine/elan';

/** Ce que le réglage `cascade.reaction` pose : un mode de défense, ou aucune. */
type Reaction = ReglagesDuJet['cascade']['reaction'];

/** La réaction de la Défense : chaque mode offert porte la cible de son jet (`ligneDeDefense`), réglé comme le réglage
 *  `cascade.reaction` le pose ; `null` pour qui renonce à s'opposer. */
export type ChoixDeReaction = Omit<ChoixNomme<Reaction>, 'options'> & { options: (ChoixNomme<Reaction>['options'][number] & { cible: number | null; sources?: RollLineParts['sources'] })[] };

/** La fenêtre de la Défense : ses combattants par id, l'arme de l'attaque, le Test de la réaction, et ses choix (l'arme
 *  de parade : `null` hors d'une parade à plusieurs armes ; Porte-Bouclier : `null` hors d'une parade qui la coûte ;
 *  Riposte : `null` sans Riposte au choix). */
export interface FenetreDeDefense {
  attaquantId: string;
  defenseurId: string;
  /** Celui que le coup touche : la coque dont le pilote s'oppose, sinon le défenseur. DPG 28 l.23 */
  cibleId: string;
  arme: string;
  test: string;
  jete: boolean;
  /** Les défenses dans une Compétence substituée : l'imposée (feinte, pilote d'une coque), ou celles qui s'offrent à la place de
   *  Corps à corps (`combatSubstitute`), chacune avec la condition qui l'ouvre, `null` pour l'imposée et pour une Caractéristique (VDM 67 l.19). */
  substituees: { valeur: IdDeDefenseSubstituee; competence: SujetSubstitue; libelle: string; gate: ReturnType<typeof combatSubstitute>[number]['gate'] | null }[];
  /** Les armes de mêlée qui parent (hors Mains nues) et celle du jet (`parryWeaponOf`). */
  armesDeParade: Weapon[];
  parade: Weapon;
  /** La réaction et l'arme de parade se règlent avant le jet ; `null` une fois jeté. */
  reaction: ChoixDeReaction | null;
  armeDeParade: ChoixNomme | null;
  /** AA 86 l.79 : son coût en Avantages dans son libellé. */
  porteBouclier: ChoixNomme<ReactionDeBouclier> | null;
  /** LDB 10 l.1033 : aucune valeur retenue quand les Ripostes du Round sont portées. */
  riposte: ChoixNomme<boolean> | null;
  /** Le défenseur renonce à s'opposer : aucun jet. CRB 036 l.187 */
  renonce: boolean;
  /** Le jet de la réaction avant le dé, monté comme le flux le jette (`ligneDeDefense`), et le texte de sa
   *  Difficulté (`difficultyText`) ; `null` une fois jeté, ou sans jet (`renonce`). */
  jet: (ReturnType<typeof ligneDeDefense> & { difficulte: string }) | null;
  /** L'issue du coup une fois jeté : son genre, `attaque` quand il ne touche pas sans que la défense l'emporte (LDB 12 l.160 ;
   *  EERC 030 l.39), son entrée au jet (`coupAuJet`) et ses faits prévus (`faitsAuJet`) ; `null` avant le dé. */
  issue: { genre: 'critique' | 'degats' | 'attaque' | 'parade' | 'esquive'; coup: EntreeDuCoup; faits: FaitApplique[] } | null;
}

/** Le libellé d'une arme de parade : la main secondaire se dit. */
export const nomDeLArmeTenue = (w: Weapon): string => (w.hand === 'secondaire' ? t('defense.secondaire', { arme: w.label }) : w.label);

/** La fenêtre de la défense en cours (`defenseEnCours`), `null` sans défense. PUR. */
export function fenetreDeDefense(s: Jeu & Partial<CatalogueDeLaPartie>): FenetreDeDefense | null {
  const pd = defenseEnCours(s);
  if (!pd) return null;
  const attaquant: Combatant | undefined = porteurParId(s, pd.attackerId);
  const defenseur: Combatant | undefined = porteurParId(s, pd.defenderId);
  const cible = cibleDeLaDefense(s, pd);
  if (!attaquant || !defenseur || !cible) return null;
  const cat = catalogueDu(s);
  const jete = !!pd.result;
  const imposee = pd.feinte || pd.cibleId !== undefined;
  const ouvert = (m: ModeDeDefenseArmee) => !imposee && (!pd.modes || pd.modes.includes(m));
  // LDB 09 l.103-105, l.207, l.287 ; LDB 85 l.59 ; CRB 021 l.262 ; EDOC 047 l.5 ; DPG 28 l.23 ; EW 19 l.116
  const substituts = imposee ? (pd.competenceSubstituee ? [{ competence: pd.competenceSubstituee, gate: null }] : [])
    : pd.weapon.type === 'melee' && ouvert('parade')
      ? combatSubstitute(defenseur, attaquant, 'defense', cat, vehiculeDeBord(s.battle?.combatants ?? [], defenseur, cat)).filter(({ gate }) => gate !== 'sensible' || !!s.battle).map(({ skillId, gate }) => ({ competence: { id: skillId } as SujetSubstitue, gate: gate as typeof gate | null })).concat(caracteristiquesDeDefense(defenseur, attaquant, cat).map(({ characteristic }) => ({ competence: { characteristic }, gate: null }))) : [];
  const enCompetence = (competence: SujetSubstitue) => ({ valeur: `substituee:${competence.id ?? competence.characteristic}` as const, competence, libelle: libelleDuTeste(testeSubstitue(competence), cat) });
  const substituees = substituts.map(({ competence, gate }) => ({ ...enCompetence(competence), gate }));
  const armesDeParade = defenseur.weapons.filter((w) => w.type === 'melee' && !isUnarmed(w) && !!w.uid);
  const parade = parryWeaponOf(defenseur, pd, cat);
  // Le jet du mode `mode`, sa Compétence substituée `competence` posée comme le réglage `cascade.reaction` la pose.
  const ligneDu = (mode: DefenseMode, competence = pd.competenceSubstituee) => ligneDeDefense(defenseur, {
    mode, parryWeapon: parade, vsWeapon: pd.weapon, defenseEnv: pd.defenseEnv,
    sub: defenseSubOf(s, defenseur, { ...pd, mode, competenceSubstituee: competence }),
  }, cat);
  const auDe = (l: RollLineParts) => {
    const vue = { cible: seuilDeReussite(l, undefined, cat), ...(l.sources?.length ? { sources: l.sources } : {}) };
    return { ...vue, ...detailDesChances(vue, cat) };
  };
  const reactions: ChoixDeReaction['options'] = [
    ...(['parade', 'esquive'] as const).filter(ouvert).map((m) => ({ valeur: m, libelle: DEFENSE_LABEL[m], ...auDe(ligneDu(m)) })),
    ...substituees.map(({ valeur, libelle, competence }) => ({ valeur, libelle, ...auDe(ligneDu('substituee', competence)) })),
    ...(pd.cibleId === undefined && defenseRenoncable(cat) ? [{ valeur: 'renoncement' as const, libelle: t('valeur.renoncement'), cible: null }] : []), // CRB 036 l.187
  ];
  const choix = <V extends string | boolean>(reglage: ReglageDu<'cascade'>, choisie: V | null, options: ChoixNomme<V>['options'], libelle = libelleDuReglage('cascade', reglage, cat)): ChoixNomme<V> => ({ geste: gesteDuReglage('cascade', reglage), libelle, choisie, options });
  const res = pd.result;
  const gagnee = !!res && defenseGagneeEnMelee(attaquant, cible, pd.weapon, res, cat);
  const jetLance: RaisonDuRefus = { motif: 'jetFerme', fermeture: 'jetLance' };
  // AA 86 l.79 ; LDB 13 l.123 ; CRB 021 l.592
  const coutDuBouclier = pd.cibleId !== undefined ? 0 : shieldReactionCost(defenseur, bouclierDeLaDefense(defenseur, pd.mode === 'parade' ? parade : undefined, cat), cat);
  const refusDuBouclier = (genre: ReactionDeBouclier): RaisonDuRefus | null => {
    if (res) return reactionSurDefenseGagnee(genre, cat) && !gagnee ? { motif: 'defenseNonGagnee', geste: genre } : jetLance;
    if (pd.shieldReaction === genre) return null;
    if (defenseur.usedShieldReactionRound) return { motif: 'bouclierUtilise' };
    const avantage = spendableAdvantage(s.battle, defenseur, cat);
    return avantage < coutDuBouclier ? { motif: 'elanInsuffisant', qui: garanti(nomEnVue(s, defenseur.id), defenseur.id, 'défenseur'), cout: coutDuBouclier, avantage } : null;
  };
  // LDB 10 l.1033 ; CRB 021 l.526
  const contre = pd.cibleId !== undefined ? undefined : contreSurDefenseGagnee(defenseur, pd.mode === 'parade' ? parade : undefined, cat);
  const portees = contre ? contresEpuisees(defenseur, contre) : null;
  const plafond = contre?.plafond;
  const refusDeLaRiposte: RaisonDuRefus | null = portees != null && plafond != null ? { motif: 'ripostesPortees', n: portees, plafond } : null;
  const grapple = pd.suite.mode === 'pilotee' ? pd.suite.pa.grapple : pd.suite.coup.grapple;
  const auJet = res && coupAApplique(res, grapple, cible);
  const coup = auJet ? coupAuJet(cible, auJet, pd.weapon, attaquant, cat, compteAuJet(s, auJet, pd.weapon, attaquant, cible)) : null;
  const differe = pd.suite.mode === 'pilotee' ? avantageDiffere(pd.suite.pa) : !!pd.suite.coup.deferAttackerAdvantage;
  const faits = res ? faitsAuJet(s, res, pd.weapon, attaquant, cible, grapple, differe, frappeEnRetourDue(s, attaquant, cible, { weapon: pd.weapon, res, suite: { riposte: pd.riposte, reaction: pd.shieldReaction } })) : [];
  const ligne = res || pd.renonce ? null : ligneDu(pd.mode);
  const choisie = pd.mode === 'substituee'
    ? enCompetence(garanti(pd.competenceSubstituee, defenseur.id, 'Compétence substituée'))
    : { valeur: pd.mode, libelle: DEFENSE_LABEL[pd.mode] };
  return {
    attaquantId: attaquant.id,
    defenseurId: defenseur.id,
    cibleId: cible.id,
    arme: pd.weapon.label,
    test: choisie.libelle,
    jete,
    substituees,
    armesDeParade,
    parade,
    reaction: res ? null : { geste: gesteDuReglage('cascade', 'reaction'), libelle: libelleDuReglage('cascade', 'reaction', cat), choisie: pd.renonce ? 'renoncement' : choisie.valeur, options: reactions },
    armeDeParade: !res && !pd.renonce && pd.mode === 'parade' && armesDeParade.length >= 2
      ? choix('armeDeParade', pd.parryWeaponUid ?? parade.uid ?? null, armesDeParade.map((w) => ({ valeur: w.uid!, libelle: nomDeLArmeTenue(w) })))
      : null,
    porteBouclier: coutDuBouclier > 0 && !pd.renonce
      ? choix('porteBouclier', pd.shieldReaction ?? null, [
        { valeur: null, libelle: t('valeur.aucun'), refus: res ? jetLance : null },
        ...reactionsDuBouclier(cat).map((genre) => ({ valeur: genre, libelle: t(`valeur.${genre}`), refus: refusDuBouclier(genre) })),
      ], t('defense.porteBouclier', { cout: libelleDElan('cout', { cout: coutDuBouclier }, cat) }))
      : null,
    riposte: contre?.choisie && !pd.renonce
      ? choix('riposte', refusDeLaRiposte ? null : pd.riposte !== false, [
        { valeur: true, libelle: t('valeur.oui'), refus: refusDeLaRiposte ?? (res ? (gagnee ? jetLance : { motif: 'defenseNonGagnee', geste: 'riposte' }) : null) },
        { valeur: false, libelle: t('valeur.non'), refus: refusDeLaRiposte ?? (res ? jetLance : null) },
      ])
      : null,
    renonce: !!pd.renonce,
    jet: ligne && { ...ligne, difficulte: difficultyText(ligne.difficulty, ligne.difficultyCombined, cat) },
    issue: res && coup ? { genre: coup.compte.critiques.length ? 'critique' : res.hit ? 'degats' : res.advantageTo !== 'defenseur' ? 'attaque' : pd.mode === 'parade' ? 'parade' : 'esquive', coup: coupDApresLElan(coup.entree, !res.hit, faits, defenseur), faits } : null,
  };
}
