/**
 * Système de Faveurs (LDB 23 l.139-151, « FAITES-MOI UNE FAVEUR ! ») — TRANSVERSAL : contrepartie
 * future acceptée en échange d'une aide immédiate (Activité à contrepartie — Consulter un expert,
 * l.120 — ou événement du Tableau — « Allié inculpé », LDB 22 l.10-12 — ou authoring de scène,
 * Effet `grantFavor`), acquittée par Activités (Mineure : 1, l.147 ; Majeure : 2+ consécutives,
 * l.149) ou jamais par Activité (Importante, l.151 — « jouées comme des aventures complètes »),
 * et rompable au prix d'un Niveau de Carrière (l.141, canal existant `fenetreValider('interlude')`). La Faveur due au
 * mécène d'une colonie (Lustria 86 l.38) se pose par l'op `faveurAcquise` à `mecene` (`courtiserUnMecene`) ; la rompre
 * efface le mécène.
 */
import { ligneDeTexte, type EntreeDuJournal } from '../engine/journal';
import { dataLabel } from '../data/schemas/dataLabel';
import type { Get, Set } from './flowTypes';
import { rule } from '../engine/policy';
import { favorRequiredActivities, NIVEAUX_DE_FAVEUR, type Favor, type FavorLevel, type SensDeFaveur } from '../engine/favor';
import { t } from '../i18n';
import type { FabriqueDuNoyau } from './machinerieDuNoyau';
import { refusDeRompreUneFaveur, refuseSi } from './verrousDeFiche';
import { activiteDuVerbe, refusDAcquitterUneFaveur } from './verdictsDInterlude';
import { modeleDe } from '../engine/modeleDeProgression';
import { actorStatus } from '../engine/social';
import { libelleDuStatut } from '../engine/money';
import { depenserDesActivites } from './opsDIntermede';
import { nomDe, nomOuAbsence } from '../engine/nom';
import { ecrireAuLieu } from './etatsDesLieux';
import { lieuDuGroupe, nomDuLieu } from './worldMap';
import type { Jeu } from './etat';
import { garanti } from '../lib/garanti';

/** Crée une Faveur — primitive de création UNIQUE (contrepartie d'Activité/événement du Tableau,
 *  ou Effet d'éditeur `grantFavor`), contractée au lieu où se tient le groupe (`lieu`). Lustria 87 l.83 */
export function grantFavor(get: Get, set: Set, heroId: string, level: FavorLevel, owedTo: string, desc: string, sens: SensDeFaveur): Favor {
  const lieu = lieuDuGroupe(get())?.id;
  const favor: Favor = { id: get().forgerUnId('favor'), heroId, level, sens, owedTo, desc, progress: 0, ...(lieu === undefined ? {} : { lieu }) };
  set({ favors: [...(get().favors ?? []), favor] });
  const h = get().party.find((x) => x.id === heroId);
  get().ecrireAuJournal(ligneDeTexte(t(sens === 'due' ? 'favor.granted' : 'favor.acquise', { name: nomOuAbsence(h, 'heros', heroId), level, owedTo })));
  return favor;
}

/** La Faveur `favorId` changée de `patch` (progression ou niveau) : POINT UNIQUE d'écriture d'une Faveur en place. */
function changerLaFaveur(get: Get, set: Set, favorId: string, patch: Partial<Pick<Favor, 'progress' | 'level'>>): void {
  set({ favors: (get().favors ?? []).map((f) => (f.id === favorId ? { ...f, ...patch } : f)) });
}

/** « Acquitter une Faveur » (l.147/149 ; CRB 048 l.202-204) : consomme UNE Activité d'interlude du héros (celle de son
 *  édition, `activiteDuVerbe`), avance
 *  `progress` — Faveur retirée dès le seuil du Niveau atteint. Verdict `refusDAcquitterUneFaveur`. l.151 */
export function settleFavorActivity(get: Get, set: Set, heroId: string, favorId: string): void {
  if (refuseSi(get, set, (s) => refusDAcquitterUneFaveur(s, heroId, favorId))) return;
  const itl = get().interlude;
  const st = itl?.perHero[heroId];
  const h = get().party.find((x) => x.id === heroId);
  const favor = (get().favors ?? []).find((f) => f.id === favorId && f.heroId === heroId);
  const required = favor && favorRequiredActivities(favor.level);
  if (!itl || !st || !h || !favor || required == null) return;
  const progress = favor.progress + 1;
  depenserDesActivites(get, set, heroId, activiteDuVerbe(h, 'rachatDeFaveur'), { favorProgress: [...(st.favorProgress ?? []), favorId] });
  if (progress >= required) return void get().ecrireAuJournal(acquitterLaFaveur(get, set, favor));
  changerLaFaveur(get, set, favorId, { progress });
  get().ecrireAuJournal(ligneDeTexte(t('favor.progressed', { name: nomDe(h), level: favor.level, owedTo: favor.owedTo, progress, required })));
}

/** Acquitte la Faveur `favor` : retirée des Faveurs de la partie ; le mécène qu'elle paie reste (Lustria 86 l.38). Rend
 *  l'entrée du journal qui le dit. Seul chemin d'acquittement : par Activités (`settleFavorActivity`) ou rappelée par son
 *  créancier (`faveurAcquittee`). LDB 23 l.147-149 ; Lustria 87 l.83 */
export function acquitterLaFaveur(get: Get, set: Set, favor: Favor): EntreeDuJournal {
  retirerLaFaveur(get, set, favor.id);
  const h = get().party.find((x) => x.id === favor.heroId);
  return { sorte: 'faveurAcquittee', nom: nomOuAbsence(h, 'heros', favor.heroId), level: favor.level, owedTo: dataLabel(favor.owedTo) };
}

/** Rabaisse la Faveur `favorId` d'un niveau : une Mineure, ou une Faveur dont la progression atteint le seuil de son
 *  nouveau niveau, est acquittée (`acquitterLaFaveur`). Rend l'entrée du journal qui le dit. ADE3 16 l.31 */
export function rabaisserLaFaveur(get: Get, set: Set, favorId: string): EntreeDuJournal {
  const favor = garanti((get().favors ?? []).find((f) => f.id === favorId), favorId, 'Faveur à rabaisser');
  const level = NIVEAUX_DE_FAVEUR[NIVEAUX_DE_FAVEUR.indexOf(favor.level) - 1];
  const requis = level && favorRequiredActivities(level);
  if (!level || (requis != null && favor.progress >= requis)) return acquitterLaFaveur(get, set, favor);
  changerLaFaveur(get, set, favorId, { level });
  return { sorte: 'faveurRabaissee', nom: nomOuAbsence(get().party.find((x) => x.id === favor.heroId), 'heros', favor.heroId), level, owedTo: dataLabel(favor.owedTo) };
}

/** Retire la Faveur `favorId` des Faveurs de la partie : acquittée (`acquitterLaFaveur`) ou rompue (`breakFavor`). */
function retirerLaFaveur(get: Get, set: Set, favorId: string): void {
  set({ favors: (get().favors ?? []).filter((f) => f.id !== favorId) });
}

/** Remet à 0 la progression des Faveurs qui n'ont PAS reçu d'Activité cet interlude — appelé par
 *  `fenetreValider('interlude')`, AVANT que l'interlude ne soit refermé. « Activités consécutives » est RAW
 *  (LDB 23 l.149) ; la rupture par CHOIX SEUL est maison (#509 ; arbitrage utilisateur 2026-08-03,
 *  verbatim au ticket #1040) [entériné 2026-08-03] : la chaîne ne casse que si le héros AVAIT au
 *  moins un emplacement d'Activité cet interlude (`InterludeHeroState.granted`) et ne l'a pas
 *  consacré à la Faveur. Un interlude qui ne lui en octroie AUCUN (événement, devoir elfique) ne
 *  rompt rien. */
export function resetInterruptedFavorProgress(get: Get, set: Set): void {
  const itl = get().interlude;
  if (!itl) return;
  const favors = get().favors ?? [];
  let changed = false;
  const next = favors.map((f) => {
    if (f.progress <= 0) return f;
    const st = itl.perHero[f.heroId];
    if (st?.favorProgress?.includes(f.id)) return f;
    if ((st?.granted ?? 0) <= 0) return f;
    changed = true;
    return { ...f, progress: 0 };
  });
  if (changed) set({ favors: next });
}

/** Rompt une Faveur (choix explicite du joueur, avec confirmation côté UI) — « votre Niveau est
 *  toujours réduit de 1, jusqu'à un minimum de 0, si la rumeur de la perfidie se répand » (l.141).
 *  La source (l.141) ne modélise aucune mécanique de propagation de rumeur (silence total) :
 *  arbitrage maison [entériné 2026-08-03] paramétrable (`faveur-rumeur-se-repand`, défaut actif
 *  — au plus simple, la rumeur se répand toujours ; #509). */
export function breakFavor(get: Get, set: Set, heroId: string, favorId: string): void {
  if (refuseSi(get, set, refusDeRompreUneFaveur)) return;
  const favor = (get().favors ?? []).find((f) => f.id === favorId && f.heroId === heroId && f.sens === 'due');
  const h = get().party.find((x) => x.id === heroId);
  if (!favor || !h) return;
  retirerLaFaveur(get, set, favorId);
  // Lustria 86 l.38
  for (const { id } of get().worldMap?.places ?? []) if (get().mecenes[id]?.faveur === favorId) ecrireAuLieu(get, set, 'mecenes', id, () => undefined);
  const faveur = { name: nomDe(h), level: favor.level, owedTo: favor.owedTo };
  let ligne = t('favor.brokenSilent', faveur);
  if (modeleDe(h).intermede.faveurRompue === 'echelon') {
    h.activeEffects = [...(h.activeEffects ?? []), { label: t('favor.parjure'), bonus: 0, duration: { scale: 'permanent' }, echelonMod: -1 }];
    ligne = t('favor.brokenTier', { ...faveur, status: libelleDuStatut(actorStatus(h)) });
  } else if (rule('faveur-rumeur-se-repand')) {
    h.careerLevel = Math.max(0, (h.careerLevel ?? 1) - 1);
    ligne = t('favor.brokenRumor', { ...faveur, lvl: h.careerLevel });
  }
  set({ party: [...get().party] });
  get().ecrireAuJournal(ligneDeTexte(ligne));
}

/** Le refus de la Faveur due au mécène du lieu où se tient le groupe (op `faveurAcquise` à `mecene`) : il ne se tient en
 *  aucun lieu, ou le lieu a déjà son mécène ; `null` : elle se pose. Lustria 86 l.38 */
export function refusDeCourtiserUnMecene(s: Pick<Jeu, 'compagnies' | 'compagnieDuGroupe' | 'worldMap' | 'mecenes'>): string | null {
  const ici = lieuDuGroupe(s);
  if (!ici) return t('favor.mecene.sansLieu');
  return s.mecenes[ici.id] ? t('favor.mecene.deja', { lieu: nomDuLieu(s.worldMap, ici.id) }) : null;
}

/** Le héros `heroId` doit au mécène du lieu où se tient le groupe une Faveur de niveau `level` (`grantFavor`), que l'état
 *  des mécènes garde pour ce lieu (op `faveurAcquise` à `mecene`) ; refusé (`refusDeCourtiserUnMecene`), rien ne se pose.
 *  Lustria 86 l.38 */
export function courtiserUnMecene(get: Get, set: Set, heroId: string, level: FavorLevel): void {
  const ici = lieuDuGroupe(get());
  if (refusDeCourtiserUnMecene(get()) || !ici) return;
  const favor = grantFavor(get, set, heroId, level, t('favor.mecene.owedTo', { lieu: ici.label }), t('favor.mecene.desc', { lieu: ici.label }), 'due');
  ecrireAuLieu(get, set, 'mecenes', ici.id, () => ({ faveur: favor.id }));
}

export function creerActionsDesFaveurs(get: Get, set: Set) {
  return {
    accorderLaFaveur: (heroId, level, owedTo, desc, sens) => grantFavor(get, set, heroId, level, owedTo, desc, sens),
    solderLaFaveur: (heroId, favorId) => settleFavorActivity(get, set, heroId, favorId),
    rompreLaFaveur: (heroId, favorId) => breakFavor(get, set, heroId, favorId),
  } satisfies FabriqueDuNoyau;
}
