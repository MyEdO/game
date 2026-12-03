/**
 * LE PROFIL DE CAMPAGNE d'une compagnie de l'IA (MyEdO/game#5214, design v3 D4) : ce qu'elle vise, effectif, recrues par
 * budget et plan, période et récompense, que le jeu déclare par id (`EtatDeJeu.profilsDeCompagnie`) et qu'une compagnie
 * désigne par son pilotage (`Compagnie.pilotage`) ; et le verdict qui le juge à l'ouverture de la partie.
 */
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import type { Id } from '../data/schemas/grammaire/ref';
import { refusDuTermeDeBareme, type TermeDeBareme } from '../engine/modeleDeProgression';
import { refusDuBudget, type BudgetDEngagement } from './creation/engagement';
import { especesQuiOffrent, newDraft } from './creation/brouillon';
import type { IdDeProfil } from './designations';

/** Une recrue visée : sa carrière, son espèce (absente : celle que la création choisit), le plan qu'elle suit et le
 *  budget qui la porte (`BudgetDEngagement`). */
export interface RecrueDuProfil {
  carriere: Id<'career'>;
  espece?: Id<'species'>;
  plan?: Id<'planDeCarriere'>;
  budget: BudgetDEngagement;
}

/** Un profil de compagnie : la taille visée (`effectif`), les recrues dans l'ordre, la durée d'une période en minutes de
 *  jeu et la récompense d'une période, un terme du barème de l'édition. LDB 51 l.232-249 ; CRB 076 l.127-138 */
export interface ProfilDeCompagnie {
  effectif: number;
  recrues: readonly RecrueDuProfil[];
  periode: number;
  recompense: TermeDeBareme;
}

/** Les profils de compagnie que le jeu déclare, par id. */
export type ProfilsDeCompagnie = Readonly<Record<IdDeProfil, ProfilDeCompagnie>>;

/** Ce qui refuse la recrue `r` sous `cat` : carrière, espèce ou plan inconnus, carrière qu'aucune espèce n'offre ou que
 *  son espèce n'offre pas sous la procédure de création du catalogue branché
 *  (`especesQuiOffrent`), plan d'une autre carrière, budget refusé
 *  (`refusDuBudget`) ; `null` si elle est admise. */
function refusDeLaRecrue(r: RecrueDuProfil, cat: Catalogue): string | null {
  if (!entreeDe('careers', r.carriere, cat)) return `carrière inconnue : ${r.carriere}`;
  if (r.espece !== undefined && !entreeDe('species', r.espece, cat)) return `espèce inconnue : ${r.espece}`;
  const offrent = especesQuiOffrent(newDraft(0), r.carriere);
  if (r.espece === undefined && offrent.length === 0) return `aucune espèce n'offre la carrière « ${r.carriere} »`;
  if (r.espece !== undefined && !offrent.some((e) => e.id === r.espece)) return `l'espèce « ${r.espece} » n'offre pas la carrière « ${r.carriere} »`;
  if (r.plan !== undefined) {
    const plan = entreeDe('plansDeCarriere', r.plan, cat);
    if (!plan) return `plan de carrière inconnu : ${r.plan}`;
    if (plan.carriere.id !== r.carriere) return `le plan « ${r.plan} » ne vise pas la carrière « ${r.carriere} »`;
  }
  const refus = refusDuBudget(r.budget);
  return refus === null ? null : `carrière « ${r.carriere} » : ${refus}`;
}

/** Ce qui refuse le profil `p` sous `cat` : une recrue refusée (`refusDeLaRecrue`), un effectif non entier, nul ou
 *  au-delà de ses recrues, chacune une place, une période non entière ou non positive, ou un terme de récompense refusé
 *  (`refusDuTermeDeBareme`) ; `null` s'il est admis. */
export function refusDuProfil(p: ProfilDeCompagnie, cat: Catalogue): string | null {
  return p.recrues.map((r) => refusDeLaRecrue(r, cat)).find((refus) => refus !== null)
    ?? (Number.isInteger(p.effectif) && p.effectif >= 1 && p.effectif <= p.recrues.length ? null : `effectif hors de 1 à ${p.recrues.length} recrues ou non entier : ${p.effectif}`)
    ?? (Number.isInteger(p.periode) && p.periode > 0 ? null : `période non entière ou non positive : ${p.periode}`)
    ?? refusDuTermeDeBareme(p.recompense);
}
