/**
 * CADRE DE CAMPAGNE (#717) — la borne d'ouverture d'un chapitre et la DÉRIVATION de son récap.
 *
 * Rien n'est archivé au fil du jeu : le récap se déduit d'un INSTANTANÉ pris à l'acquittement de
 * l'ouverture (`chapitreDepuis`) et des objectifs soldés (`objectifsSoldes`, poussés par l'Effet
 * `clearObjective` ou le `quand` d'un objectif). La dérivation est PURE et testable hors store ; seul `armChapterRecapIfDue`
 * touche l'état, depuis la couture UNIQUE de fin de verbe (`relireLesConditionsDEtat`).
 */
import type { Combatant } from '../engine/types';
import { evalCondition } from '../engine/flowCore';
import type { ClotureBlock } from '../data/schemas/defs-scenes/narratif';
import type { Get, Set as SetFn } from './flowTypes';
import { objectifsDeLaPartie, relireLaTenue, type Jeu, type Objective } from './etat';
import { condCtx, conditionCtxDe } from './bourseFlow';
import { MINUTES_PER_DAY } from '../engine/clock';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import { visiblePlaces } from './worldMap';
import type { SortiesDeFenetre } from './sortieDeFenetre';
import type { ValidationsDeFenetre } from './validationDeFenetre';
import { ouvrirLaFinDeSeance, seanceEnFenetre, terminerLaSeance } from './partyFlow';
import { nomDe } from '../engine/nom';
import type { PlayerText } from '../i18n/playerText';
import { dataLabel } from '../data/schemas/dataLabel';

/** Borne d'ouverture du chapitre courant (#717) — instantané pris quand le joueur prend la route :
 *  le récap DÉRIVE de la différence, il n'écrit aucun événement au fil du jeu. */
export interface ChapitreDepuis {
  /** PX DISPONIBLES par héros à la borne (`Combatant.xp`) — le delta compte donc le gagné NET du
   *  chapitre : ce qui a été dépensé en Augmentations entre-temps n'est plus à répartir. */
  xpParHeros: Record<string, number>;
  /** Ids des héros VIVANTS à la borne — un mort d'AVANT n'est pas « tombé en chemin ». */
  vivants: string[];
  gameTime: number;
}

/** Le récap d'un chapitre CLOS (#717) — donnée d'affichage, dérivée, jamais persistée à part. */
export interface ChapterRecap {
  titre: string;
  sousTitre?: string;
  /** PX gagnés pendant le chapitre (somme des deltas de `Combatant.xp`). */
  px: number;
  /** Textes de campagne des objectifs soldés pendant le chapitre. */
  objectifs: readonly PlayerText[];
  /** Héros tombés PENDANT le chapitre (vivants à la borne, morts à la clôture). */
  tombes: { id: string; label: PlayerText }[];
  /** Libellés des lieux VISIBLES de la carte à la clôture (gating narratif `MapPlace.when`). */
  lieux: string[];
}

/** Instantané de borne pris à l'acquittement de l'ouverture (et re-pris à la clôture de séance). */
export function snapshotChapitre(party: Combatant[], gameTime: number): ChapitreDepuis {
  const xpParHeros: Record<string, number> = {};
  for (const h of party) xpParHeros[h.id] = h.xp ?? 0;
  return { xpParHeros, vivants: party.filter((h) => !h.dead).map((h) => h.id), gameTime };
}

/** Dérive le récap du chapitre — PURE (aucun accès au store). */
export function deriveChapterRecap(args: {
  cloture: ClotureBlock;
  depuis: ChapitreDepuis | null;
  objectifsSoldes: Objective[];
  party: Combatant[];
  lieux: string[];
}): ChapterRecap {
  const { cloture, depuis, objectifsSoldes, party, lieux } = args;
  const px = party.reduce((n, h) => n + ((h.xp ?? 0) - (depuis?.xpParHeros[h.id] ?? h.xp ?? 0)), 0);
  const tombes = party
    .filter((h) => h.dead && (depuis == null || depuis.vivants.includes(h.id)))
    .map((h) => ({ id: h.id, label: nomDe(h) }));
  return { titre: cloture.titre, sousTitre: cloture.sousTitre?.texte, px, objectifs: objectifsSoldes.map((o) => dataLabel(o.text)), tombes, lieux };
}

/** La relecture de la fin `fin` au monde `s` : sa Condition au contexte de la compagnie du groupe, tenue `pendantJours`
 *  depuis sa minute de `finsTenues` (`relireLaTenue`). */
const finRelue = (s: Jeu & Partial<CatalogueDeLaPartie>, fin: ClotureBlock) =>
  relireLaTenue(evalCondition(fin.when, conditionCtxDe(s), s.catalogue), { minutes: (fin.pendantJours ?? 0) * MINUTES_PER_DAY, depuis: s.finsTenues[fin.id] }, s.gameTime);

/** La fin de campagne due au monde `s` : celle dont le récap s'est armé (`Jeu.finAtteinte`), sinon la première atteinte
 *  dans l'ordre de `narratif.clotures`, consommée ou non ; `undefined` sans elle. PUR. MyEdO/game#7432 */
export const clotureDue = (s: Jeu & Partial<CatalogueDeLaPartie>): ClotureBlock | undefined =>
  s.campaignNarratif?.clotures.find((fin) => (s.finAtteinte === null ? finRelue(s, fin).atteinte : fin.id === s.finAtteinte));

/** Relit la tenue de chaque fin de campagne (`Jeu.finsTenues`), l'état écrit seulement quand une minute change. */
function tenirLesFins(get: Get, set: SetFn): void {
  const s = get();
  const fins = s.campaignNarratif?.clotures ?? [];
  const finsTenues = Object.fromEntries(fins.flatMap((fin) => {
    const { depuis } = finRelue(s, fin);
    return depuis === undefined ? [] : [[fin.id, depuis]];
  }));
  if (fins.some(({ id }) => finsTenues[id] !== s.finsTenues[id])) set({ finsTenues });
}

/**
 * Relit les fins de la campagne (`tenirLesFins`) et arme le récap de celle qui est due (`clotureDue`) — couture UNIQUE, appelée à la fin de chaque verbe
 * (`relireLesConditionsDEtat`). Idempotente (un récap déjà armé ne se re-dérive pas) et
 * neutre sans fin due ou récap ajourné (`recapAjourne`). Une CASCADE active (jour de voyage, psychologie…) tient l'écran :
 * le récap attend le verbe suivant plutôt que de s'ouvrir par-dessus elle.
 *
 * Une clôture CONSOMMÉE (`clotureConsommee`, posé par la validation du récap, `fenetreValider('finDeChapitre')`) n'arme plus rien : la Condition
 * reste vraie après la séance close, si bien que sans ce fait le verbe suivant — et chacun de
 * ceux d'après — rouvrirait un récap VIDE (archive vidée, borne re-posée : 0 PX, aucun objectif).
 */
export function armChapterRecapIfDue(get: Get, set: SetFn): void {
  if (get().clotureConsommee) return;
  tenirLesFins(get, set);
  const s = get();
  if (s.pendingChapterRecap || s.recapAjourne || s.pendingOuverture || s.pendingCascade) return;
  const cloture = clotureDue(s);
  if (!cloture) return;
  const lieux = s.worldMap ? visiblePlaces(s.worldMap, condCtx(get)).map((p) => p.label) : [];
  if (seanceEnFenetre(s)) ouvrirLaFinDeSeance(set);
  set({
    finAtteinte: cloture.id,
    pendingChapterRecap: deriveChapterRecap({
      cloture,
      depuis: s.chapitreDepuis,
      objectifsSoldes: objectifsDeLaPartie(s.objectifsSoldes).filter((o) => o.issue === undefined),
      party: s.party,
      lieux,
    }),
  });
}

/** Les validations du cadre de campagne, gestes de l'HÔTE (`validation: 'hote'`, #717) : « Prendre la route » ferme
 *  l'ouverture et BORNE le chapitre (instantané PX/vivants/date) ; « Terminer la séance » termine la séance, à la
 *  fenêtre que le récap a ouverte ou sans elle (`terminerLaSeance`), ferme le récap, vide l'archive des soldes de la partie (`objectifsDeLaPartie`), ceux
 *  d'un porteur restant, consomme la clôture et re-borne le chapitre suivant. MyEdO/game#7017 */
export function validationsDuChapitre(get: Get, set: SetFn) {
  return {
    ouverture: () => set((s) => ({ pendingOuverture: null, chapitreDepuis: snapshotChapitre(s.party, s.gameTime) })),
    finDeChapitre: () => {
      terminerLaSeance(get, set);
      set((s) => {
        const montres = objectifsDeLaPartie(s.objectifsSoldes);
        return { pendingChapterRecap: null, objectifsSoldes: s.objectifsSoldes.filter((o) => !montres.includes(o)), chapitreDepuis: snapshotChapitre(s.party, s.gameTime), clotureConsommee: true };
      });
    },
  } satisfies Partial<ValidationsDeFenetre>;
}

/** AJOURNE le récap (Échap / « Plus tard ») et sa fin de séance : le chapitre reste clos en donnée, donc le récap se
 *  re-pose à la prochaine intention (`recapAjourne`) — rien n'est appliqué, rien n'est forcé. Sortie de l'hôte (`HORS_MODAL.finDeChapitre`). */
export function sortiesDuChapitre(_get: Get, set: SetFn) {
  return { finDeChapitre: () => set({ pendingChapterRecap: null, finDeSeance: null, recapAjourne: true }) } satisfies Partial<SortiesDeFenetre>;
}
