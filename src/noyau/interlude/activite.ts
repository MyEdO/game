import type { CibleNommee } from '../../data/schemas/grammaire/cibleDesignee';
import type { Jeu } from '../etat';
import type { CibleMesuree, DR, Verdict } from '../../engine/tests';
import type { RollLineParts } from '../ligneDeJet';
import type { MetaDuPrix } from '../bourseFlow';
import type { IdDeSource } from '../entreprises';
import type { IdDeDepot, IdDeNiveauDeCarriere, IdDeTalent, IdDeTalentAApprendre } from '../designations';
import type { CibleDeDressage } from '../verdictsDInterlude/confirmation';
import type { TestDesigne } from '../../engine/skills';
import type { ContexteDeTest, Difficulty, EffectSource } from '../../engine/types';
import type { PendingBase } from '../rollFlowFactory';
import type { Id } from '../../data/schemas/grammaire/ref';

// ── Activités (LDB 23) — flux de jet par modale (fabrique rollFlow) ────────────────────────────

/** Jet d'Activité en attente (modale) : Revenus / lancer d'Artisanat (Test étendu) / Apprentissage /
 *  Identification d'artefact (ADE II 4) / Activité du CATALOGUE data-driven (`activities.json` —
 *  Convalescence ADE II, Activités d'Altdorf ACE Annexe I). */
export interface PendingActivity extends PendingBase, CibleMesuree, MetaDuPrix {
  heroId: string;
  /** TOUTES les Activités à jet passent par le CATALOGUE data-driven (`activities.json` + `resolver`). */
  kind: 'catalog';
  label: string;
  skillLabel: string;
  skillValue: number;
  difficulty: Difficulty;
  /** Ligne du Test montée à l'ouverture (`rollLine` : pré-jet d'Activité, Test de bataille) — lue par la fenêtre. */
  ligne: RollLineParts;
  roll: number | null;
  target: number;
  sl: DR;
  success: Verdict;
  /** DR que les modificateurs de la période ajoutent au Test (`modificateursDeLActivite`). CRB 046 l.29 */
  dr?: number;
  /** L'ouvrage que le Test avance, et le héros qui l'a engagé (`Chantier`). */
  chantier?: { heroId: string; uid: string };
  /** La cible que l'Activité désigne. LDB 23 l.240 ; CRB 048 l.129 */
  designee?: CibleNommee;
  /** L'invention dont le Test tranche le Plan. CRB 048 l.165 */
  invention?: Id<'trapping'>;
  /** Son Test étendu : progression (avant ce jet) et cible. */
  drBefore?: number;
  drTarget?: number;
  /** Le héros y ignore ses pénalités de Critique (`testEtenduSansCritiques`). HEPG 45 l.73 */
  critiquesIgnorees?: true;
  /** Apprentissage particulier (LDB 23 l.66-72) : clé du Talent visé (`cleDuTalentAApprendre`) + coûts (débités MÊME sur échec), le prix
   *  du tuteur porté en `MetaDuPrix`. */
  talent?: IdDeTalentAApprendre;
  xpCost?: number;
  /** Identifier un artefact (ADE II) / Tester un objet magique / Entraînement d'arme (ACE) : objet visé
   *  dans l'inventaire du héros. */
  itemUid?: string;
  /** Activité du CATALOGUE (`kind:'catalog'`) : id de l'`ActivityDef` (`activities.json`). */
  activityId?: string;
  /** Recherche universitaire (ACE 12 l.55) : sort à mémoriser IMMÉDIATEMENT (remise = DR × 100 PX). */
  spellId?: string;
  /** Retrait de Mécénat (ACE 12 l.49) : le dépôt `bank` soldé par le Test d'Évaluation. */
  depotId?: IdDeDepot;
  /** Revenus par une Source de revenu de l'Entreprise du héros, à son Statut quand il passe le sien. ADE3 06 l.40 */
  sourceId?: IdDeSource;
  /** Revenus sous une identité d'emprunt, à son Statut (`identitesDuTalent`). CRB 021 l.576 */
  identite?: IdDeNiveauDeCarriere;
  /** Revenus par la voie d'un Talent (`voiesDeGainParTalent`). CRB 021 l.236 */
  parTalent?: IdDeTalent;
  /** Le Talent qui mène sans atelier l'ouvrage poursuivi (`OuvrageEnCours.objet`). CRB 021 l.149 */
  concoction?: string;
  /** Le contexte du Test (`PreJetDActivite.contexte`). CRB 021 l.460 */
  contexte?: ContexteDeTest;
  /** Modificateurs NOMMÉS du pré-jet (`preJetDActivite`), fondus en UNE ligne de mod de la fenêtre. */
  mod?: number;
  modLabel?: string;
  /** Coût en sous de cuivre engagé par CETTE Activité (Réputation, LDB 23 l.228-234 : « le maximum de
   *  vos revenus standards », dépensé MÊME sur échec — calculé à l'ouverture, débité à la résolution). */
  costBrass?: number;
  /** L'animal possédé et la discipline arrêtés au pré-jet. LDB 23 l.130 ; CRB 048 l.49 */
  dressage?: CibleDeDressage;
  /** Ce que teste le jet, retenu par le pré-jet (`preJetDActivite`) ou par l'ouverture d'un Test de
   *  bataille : l'Entraînement au Combat (LDB 23 l.205-209) en SCOPE son jeton d'inversion, l'inversion
   *  (LDB 12 l.42) la lit, la modale en décompose la valeur. */
  teste: TestDesigne;
}

export const heroState = (s: Jeu, heroId: string) => s.interlude?.perHero[heroId];

/** Ancrage de regle des effets d'une Activite d'interlude — l'`ActivityDef` du catalogue
 *  (`activities.json`), par id STABLE. Absent quand la demande n'en porte pas : on n'en fabrique pas. */
export const activitySource = (pa: PendingActivity): EffectSource | undefined =>
  (pa.activityId ? { kind: 'activite', id: pa.activityId } : undefined);
