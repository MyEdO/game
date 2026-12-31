import type { CibleNommee } from '../../data/schemas/grammaire/cibleDesignee';
import type { Jeu } from '../etat';
import type { GENRES_D_ETAPE } from './tables';
import type { MetaDuPrix } from '../bourseFlow';
import type { IdDeSource } from '../entreprises';
import type { IdDeDepot, IdDeNiveauDeCarriere, IdDeTalent, IdDeTalentAApprendre } from '../designations';
import type { CibleDeDressage } from '../verdictsDInterlude/confirmation';
import type { TestDesigne } from '../../engine/skills';
import type { EffectSource } from '../../engine/types';
import type { Id } from '../../data/schemas/grammaire/ref';
import type { CascadeRoll, CascadeStep } from '../pendings/cascade';

// ── Activités (LDB 23) — le Test d'une Activité est une étape de la cascade ─────────────────────

/** Le genre d'étape du Test d'une Activité du catalogue (`openCatalogActivity`). LDB 23 l.5 */
export const ACTIVITE_KIND = 'activite' satisfies (typeof GENRES_D_ETAPE)[number];

/** Ce que l'étape du Test d'une Activité porte jusqu'à son application (`appliquerLActivite`). */
export interface ActiviteEnCours extends MetaDuPrix {
  heroId: string;
  /** L'Activité du catalogue (`activities.json`). */
  activityId: string;
  label: string;
  /** L'ouvrage que le Test avance, et le héros qui l'a engagé (`Chantier`). */
  chantier?: { heroId: string; uid: string };
  /** La cible que l'Activité désigne. LDB 23 l.238 ; CRB 048 l.129 */
  designee?: CibleNommee;
  /** L'invention dont le Test tranche le Plan. CRB 048 l.165 */
  invention?: Id<'trapping'>;
  /** Le héros y ignore ses pénalités de Critique (`testEtenduSansCritiques`). HEPG 45 l.73 */
  critiquesIgnorees?: true;
  /** Apprentissage particulier (LDB 23 l.64-70) : clé du Talent visé (`cleDuTalentAApprendre`) + coûts (débités MÊME sur échec), le prix
   *  du tuteur porté en `MetaDuPrix`. */
  talent?: IdDeTalentAApprendre;
  xpCost?: number;
  /** Identifier un artefact (ADE II) / Tester un objet magique / Entraînement d'arme (ACE) : objet visé
   *  dans l'inventaire du héros. */
  itemUid?: string;
  /** Recherche universitaire (ACE 93 l.55) : sort à mémoriser IMMÉDIATEMENT (remise = DR × 100 PX). */
  spellId?: string;
  /** Retrait de Mécénat (ACE 93 l.49) : le dépôt `bank` soldé par le Test d'Évaluation. */
  depotId?: IdDeDepot;
  /** Revenus par une Source de revenu de l'Entreprise du héros, à son Statut quand il passe le sien. ADE3 06 l.40 */
  sourceId?: IdDeSource;
  /** Revenus sous une identité d'emprunt, à son Statut (`identitesDuTalent`). CRB 021 l.576 */
  identite?: IdDeNiveauDeCarriere;
  /** Revenus par la voie d'un Talent (`voiesDeGainParTalent`). CRB 021 l.236 */
  parTalent?: IdDeTalent;
  /** Le Talent qui mène sans atelier l'ouvrage poursuivi (`OuvrageEnCours.objet`). CRB 021 l.149 */
  concoction?: string;
  /** Coût en sous de cuivre de la Réputation, dépensé même sur échec. LDB 23 l.226-232 */
  costBrass?: number;
  /** L'animal possédé et la discipline arrêtés au pré-jet. LDB 23 l.128 ; CRB 048 l.49 */
  dressage?: CibleDeDressage;
}

/** L'Activité dont le Test est jeté : ce qu'il teste et son issue. */
export interface ActiviteJetee extends ActiviteEnCours {
  teste: TestDesigne;
  jet: CascadeRoll;
  sl: number;
  success: boolean;
}

export const heroState = (s: Jeu, heroId: string) => s.interlude?.perHero[heroId];

/** L'étape courante quand c'est le Test d'une Activité (`ACTIVITE_KIND`), avec ce qu'elle porte. */
export function etapeDActivite(s: Pick<Jeu, 'pendingCascade'>): { etape: CascadeStep; activite: ActiviteEnCours } | undefined {
  const etape = s.pendingCascade?.participants[s.pendingCascade.cursor];
  const activite = etape?.kind === ACTIVITE_KIND ? etape.meta?.activiteEnCours : undefined;
  return etape && activite ? { etape, activite } : undefined;
}

/** Ancrage de règle des effets d'une Activité d'interlude — l'`ActivityDef` du catalogue (`activities.json`), par id STABLE. */
export const activitySource = (pa: Pick<ActiviteEnCours, 'activityId'>): EffectSource => ({ kind: 'activite', id: pa.activityId });
