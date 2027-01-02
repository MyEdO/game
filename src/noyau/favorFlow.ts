/**
 * Les Faveurs : création (Activité, événement du Tableau, Effet `grantFavor`), acquittement par Activités, rupture ; la
 * Faveur due au mécène d'une colonie se pose par l'op `faveurAcquise` à `mecene` (`courtiserUnMecene`), et la rompre
 * efface le mécène. LDB 23 l.118, l.137-149 ; LDB 22 l.10-12 ; Lustria 86 l.38
 */
import type { EntreeDuJournal } from '../engine/journal';
import type { RaisonDuRefus } from '../engine/raisonsDuRefus';
import { entreeDeFait } from '../engine/faits';
import { campOf } from '../engine/relations';
import { premierNiveau } from '../data/schemas/catalogue/porteurs';
import { dataLabel } from '../data/schemas/dataLabel';
import type { Get, Set } from './flowTypes';
import { regle } from '../data/schemas/catalogue/catalogue';
import { favorRequiredActivities, NIVEAUX_DE_FAVEUR, type Favor, type FavorLevel, type SensDeFaveur } from '../engine/favor';
import { t } from '../i18n';
import type { FabriqueDuNoyau } from './machinerieDuNoyau';
import { refusDeRompreUneFaveur, refuseSi } from './verrousDeFiche';
import { activiteDeLEdition } from './verdictsDInterlude/accueil';
import { brouillonDe, refusDAcquitterUneFaveur } from './verdictsDInterlude/composition';
import { modeleDe } from '../engine/modeleDeProgression';
import { actorStatus } from '../engine/social';
import { conclureLaPratique } from './interlude/pratique';
import { enGardantSonStatut } from '../engine/trainDeVie';
import { noterALInterlude } from './opsDIntermede';
import { nomDe, nomOuAbsence } from '../engine/nom';
import { ecrireAuLieu } from './etatsDesLieux';
import { lieuDuGroupe, nomDuLieu } from './worldMap';
import { trahir } from './accords';
import { compagnieDeLaPlace, herosDeLInterlude, placeDuHeros } from './compagnies';
import { noterLEntente, partiesDe } from './ententes';
import { touchActors } from './combatOrParty';
import type { Jeu } from './etat';
import { garanti } from '../lib/garanti';
import type { IdDeFaveur, IdDeHeros } from './designations';
import type { GestesDe } from './classesDesActions';

/** Crée une Faveur — primitive de création UNIQUE (contrepartie d'Activité/événement du Tableau,
 *  ou Effet d'éditeur `grantFavor`), contractée au lieu où se tient le groupe (`lieu`), due à la compagnie ou à
 *  la faction que nomme `envers`. Lustria 87 l.83 */
export function grantFavor(get: Get, set: Set, heroId: string, level: FavorLevel, owedTo: string, desc: string, sens: SensDeFaveur, envers: Pick<Favor, 'creancier' | 'faction'> = {}): Favor {
  const lieu = lieuDuGroupe(get())?.id;
  const favor: Favor = { id: get().forgerUnId('favor'), heroId, niveau: level, sens, owedTo, desc, progress: 0, ...(lieu === undefined ? {} : { lieu }), ...envers };
  set({ favors: [...(get().favors ?? []), favor] });
  const h = herosDeLInterlude(get()).find((x) => x.id === heroId);
  get().ecrireAuJournal({ sorte: 'faveur', issue: sens === 'due' ? 'contractee' : 'acquise', nom: nomOuAbsence(h, 'heros', heroId), niveau: level, owedTo: dataLabel(owedTo) });
  return favor;
}

/** La Faveur `favorId` changée de `patch` (progression ou niveau) : POINT UNIQUE d'écriture d'une Faveur en place. */
function changerLaFaveur(get: Get, set: Set, favorId: string, patch: Partial<Pick<Favor, 'progress' | 'niveau'>>): void {
  set({ favors: (get().favors ?? []).map((f) => (f.id === favorId ? { ...f, ...patch } : f)) });
}

/** Le héros `heroId` consacre une Activité de son édition à acquitter la Faveur `favorId` (Effet `acquitterLaFaveur`). Verdict
 *  `refusDAcquitterUneFaveur`. LDB 23 l.147-151 ; CRB 048 l.202-204 */
export function settleFavorActivity(get: Get, set: Set, heroId: string, favorId: string): void {
  if (refuseSi(get, set, (s) => refusDAcquitterUneFaveur(s, heroId, favorId))) return;
  const h = garanti(herosDeLInterlude(get()).find((x) => x.id === heroId), heroId, 'héros de l’interlude');
  conclureLaPratique(get, set, heroId, { ...brouillonDe(undefined, activiteDeLEdition(h, 'acquitterLaFaveur', get().catalogue).id), faveur: favorId });
}

/** Avance d'une Activité la Faveur `favorId` de `heroId`, acquittée dès le seuil de son niveau. LDB 23 l.147-151 ; CRB 048 l.202-204 */
export function avancerLaFaveur(get: Get, set: Set, heroId: string, favorId: string): void {
  const h = garanti(herosDeLInterlude(get()).find((x) => x.id === heroId), heroId, 'héros de l’interlude');
  const favor = garanti((get().favors ?? []).find((f) => f.id === favorId && f.heroId === heroId), favorId, 'Faveur à acquitter');
  const required = garanti(favorRequiredActivities(favor.niveau) ?? undefined, favor.niveau, 'Activités qui acquittent la Faveur');
  const progress = favor.progress + 1;
  noterALInterlude(get, set, heroId, ({ favorProgress = [] }) => ({ favorProgress: [...favorProgress, favorId] }));
  if (progress >= required) return void get().ecrireAuJournal(acquitterLaFaveur(get, set, favor));
  changerLaFaveur(get, set, favorId, { progress });
  get().ecrireAuJournal({ sorte: 'faveur', issue: 'avancee', nom: nomDe(h), niveau: favor.niveau, owedTo: dataLabel(favor.owedTo), progress, required });
}

/** Acquitte la Faveur `favor` : retirée des Faveurs de la partie ; le mécène qu'elle paie reste (Lustria 86 l.38). Rend
 *  l'entrée du journal qui le dit. Seul chemin d'acquittement : par Activités (`settleFavorActivity`) ou rappelée par son
 *  créancier (`faveurAcquittee`). LDB 23 l.145-147 ; Lustria 87 l.83 */
export function acquitterLaFaveur(get: Get, set: Set, favor: Favor): EntreeDuJournal {
  retirerLaFaveur(get, set, favor.id);
  const h = herosDeLInterlude(get()).find((x) => x.id === favor.heroId);
  return { sorte: 'faveur', issue: 'acquittee', nom: nomOuAbsence(h, 'heros', favor.heroId), niveau: favor.niveau, owedTo: dataLabel(favor.owedTo) };
}

/** Rabaisse la Faveur `favorId` d'un niveau : une Mineure, ou une Faveur dont la progression atteint le seuil de son
 *  nouveau niveau, est acquittée (`acquitterLaFaveur`). Rend l'entrée du journal qui le dit. ADE3 16 l.31 */
export function rabaisserLaFaveur(get: Get, set: Set, favorId: string): EntreeDuJournal {
  const favor = garanti((get().favors ?? []).find((f) => f.id === favorId), favorId, 'Faveur à rabaisser');
  const level = NIVEAUX_DE_FAVEUR[NIVEAUX_DE_FAVEUR.indexOf(favor.niveau) - 1];
  const requis = level && favorRequiredActivities(level);
  if (!level || (requis != null && favor.progress >= requis)) return acquitterLaFaveur(get, set, favor);
  changerLaFaveur(get, set, favorId, { niveau: level });
  return { sorte: 'faveur', issue: 'rabaissee', nom: nomOuAbsence(herosDeLInterlude(get()).find((x) => x.id === favor.heroId), 'heros', favor.heroId), niveau: level, owedTo: dataLabel(favor.owedTo) };
}

/** Retire la Faveur `favorId` des Faveurs de la partie : acquittée (`acquitterLaFaveur`) ou rompue (`breakFavor`). */
function retirerLaFaveur(get: Get, set: Set, favorId: string): void {
  set({ favors: (get().favors ?? []).filter((f) => f.id !== favorId) });
}

/** Remet à 0 la progression des Faveurs qui n'ont PAS reçu d'Activité cet interlude — appelé par
 *  `fenetreValider('interlude')`, AVANT que l'interlude ne soit refermé. « Activités consécutives » est RAW
 *  (LDB 23 l.147) ; la rupture par CHOIX SEUL est maison (#509 ; arbitrage utilisateur 2026-08-03,
 *  verbatim au ticket #1040) [entériné 2026-08-03] : la chaîne ne casse que si le héros AVAIT au
 *  moins un emplacement d'Activité cet interlude (`InterludeHeroState.granted`) et ne l'a pas
 *  consacré à la Faveur. Un interlude qui ne lui en octroie AUCUN (événement, devoir elfique), ou dont le lieu ne lui
 *  ouvre pas ce rachat (`activitesPermises`), ne rompt rien. */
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
    const h = get().party.find((x) => x.id === f.heroId);
    if (h && st?.activitesPermises && !st.activitesPermises.some((id) => id === activiteDeLEdition(h, 'acquitterLaFaveur', get().catalogue).id)) return f;
    changed = true;
    return { ...f, progress: 0 };
  });
  if (changed) set({ favors: next });
}

/** Rompt la Faveur due `favorId` de `heroId`, choix explicite du joueur ; son prix suit le modèle (`faveurRompue`) et la
 *  règle maison `faveur-rumeur-se-repand` (#509) [entériné 2026-08-03]. Rend au journal la rupture, puis le Niveau de
 *  carrière perdu. LDB 23 l.139 ; CRB 048 l.206 */
export function breakFavor(get: Get, set: Set, heroId: string, favorId: string): void {
  if (refuseSi(get, set, (s) => refusDeRompreUneFaveur(s))) return;
  const favor = (get().favors ?? []).find((f) => f.id === favorId && f.heroId === heroId && f.sens === 'due');
  const h = herosDeLInterlude(get()).find((x) => x.id === heroId);
  if (!favor || !h) return;
  retirerLaFaveur(get, set, favorId);
  const compagnie = placeDuHeros(get(), heroId);
  const emporte = get().accords.find((x) => x.faveur === favorId);
  if (emporte) trahir(get, set, emporte, 'compagnie' in emporte.entre[0] ? 0 : 1);
  else if (favor.faction && compagnie) noterLEntente(get, set, [favor.faction], partiesDe(get(), [compagnieDeLaPlace(get(), compagnie)]), 'parjure');
  // Lustria 86 l.38
  for (const { id } of get().worldMap?.places ?? []) if (get().mecenes[id]?.faveur === favorId) ecrireAuLieu(get, set, 'mecenes', id, () => undefined);
  const rompue = { sorte: 'faveur', issue: 'rompue', nom: nomDe(h), niveau: favor.niveau, owedTo: dataLabel(favor.owedTo) } as const;
  if (modeleDe(h).intermede.faveurRompue === 'echelon') {
    h.activeEffects = [...(h.activeEffects ?? []), { label: t('favor.parjure'), bonus: 0, duration: { scale: 'permanent' }, echelonMod: -1 }];
    set(touchActors(get()));
    return void get().ecrireAuJournal({ ...rompue, statut: actorStatus(h, get().catalogue) });
  }
  const avant = h.careerLevel ?? 1;
  if (regle('faveur-rumeur-se-repand', get().catalogue)) enGardantSonStatut(h, () => { h.careerLevel = Math.max((premierNiveau(h.career ?? '', get().catalogue)?.niveau ?? 1) - 1, avant - 1); }, get().catalogue);
  set(touchActors(get()));
  get().ecrireAuJournal(rompue);
  const niveau = h.careerLevel ?? 1;
  if (niveau < avant) get().ecrireAuJournal(entreeDeFait(h, { genre: 'niveauDeCarriere', cible: h.id, camp: campOf(h), valeur: -1, niveau, raison: 'parjure' }));
}

/** Le refus de la Faveur due au mécène du lieu où se tient le groupe (op `faveurAcquise` à `mecene`) : il ne se tient en
 *  aucun lieu, ou le lieu a déjà son mécène ; `null` : elle se pose. Lustria 86 l.38 */
export function refusDeCourtiserUnMecene(s: Pick<Jeu, 'compagnies' | 'compagnieDuGroupe' | 'worldMap' | 'mecenes'>): RaisonDuRefus | null {
  const ici = lieuDuGroupe(s);
  if (!ici) return { motif: 'horsDesLieux' };
  return s.mecenes[ici.id] ? { motif: 'meceneDejaPose', qui: nomDuLieu(s.worldMap, ici.id) } : null;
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

/** Les actions que `creerActionsDesFaveurs` joue. */
export interface ActionsDesFaveurs {
  /** « Acquitter une Faveur » (LDB 23 l.145/147) : consomme une Activité d'interlude du héros. */
  solderLaFaveur: (heroId: IdDeHeros, favorId: IdDeFaveur) => void;
  /** Rompt une Faveur — Niveau de Carrière −1 (min 0) si la rumeur se répand (LDB 23 l.139). */
  rompreLaFaveur: (heroId: IdDeHeros, favorId: IdDeFaveur) => void;
}

/** La classe coop de chacun, le siège qui le joue et ce qu'il touche. */
export const gestes = {
  solderLaFaveur: { classe: 'invité', qui: 'arg0' },
  rompreLaFaveur: { classe: 'invité', qui: 'arg0' },
} as const satisfies GestesDe<ActionsDesFaveurs>;

export function creerActionsDesFaveurs(get: Get, set: Set) {
  return {
    accorderLaFaveur: (heroId, level, owedTo, desc, sens) => grantFavor(get, set, heroId, level, owedTo, desc, sens),
    solderLaFaveur: (heroId, favorId) => settleFavorActivity(get, set, heroId, favorId),
    rompreLaFaveur: (heroId, favorId) => breakFavor(get, set, heroId, favorId),
  } satisfies FabriqueDuNoyau;
}
