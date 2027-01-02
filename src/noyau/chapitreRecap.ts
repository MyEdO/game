/**
 * CADRE DE CAMPAGNE (#717) — la borne d'ouverture d'un chapitre et la DÉRIVATION de son récap.
 *
 * Rien n'est archivé au fil du jeu : le récap se déduit d'un INSTANTANÉ pris à l'acquittement de
 * l'ouverture (`chapitreDepuis`) et des objectifs soldés (`objectifsSoldes`, poussés par l'Effet
 * `clearObjective` ou le `when` d'un objectif). La dérivation est PURE et testable hors store ; seul `armChapterRecapIfDue`
 * touche l'état, depuis la couture UNIQUE de fin de verbe (`relireLesConditionsDEtat`).
 */
import type { Combatant } from '../engine/types';
import { evalCondition } from '../engine/conditionsDuFlux';
import type { ClotureBlock } from '../data/schemas/defs-scenes/narratif';
import type { Get, Set as SetFn } from './flowTypes';
import { objectifsDeLaPartie, relireLaTenue, type Objective } from './etatDeBataille';
import { type Jeu } from './etat';
import { conditionCtxDe } from './bourseFlow';
import { compagniesDuParticipant, effectifDeLaCompagnie, sansSurvivant } from './compagnies';
import { bandesDesJoueurs, type BandeDUnJoueur } from './sieges';
import { quitterLaPartie, vuDeLaBande } from './bandesDeJoueurs';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import { PARTICIPANT_LOCAL, type IdParticipantDeCampagne } from './participantsDeCampagne';
import { MINUTES_PER_DAY } from '../engine/clock';
import { visiblePlaces } from './routesDuPlan';
import type { SortiesDeFenetre } from './sortieDeFenetre';
import type { ValidationsDeFenetre } from './validationDeFenetre';
import { terminerLaSeance } from './paieDesAmbitions';
import { designeLePorteur, revelerLesObjectifs } from './effets/objectifs';
import { objectifsDesHeros } from './partyFlow';
import { nomDe } from '../engine/nom';
import type { PlayerText } from '../i18n/playerText';
import { dataLabel } from '../data/schemas/dataLabel';
import { refermer } from './stateFields';
import { catalogueDu } from '../engine/catalogueDu';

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
  /** Les objectifs soldés pendant le chapitre : leur texte de campagne, et le héros qui le portait. */
  objectifs: readonly { texte: PlayerText; porteur?: PlayerText }[];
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

/** Les héros dont la borne d'un chapitre retient les PX et la vie : le groupe, et l'effectif de chaque autre bande
 *  (`bandesDesJoueurs`). MyEdO/game#5325 */
const herosDesBandes = (s: Jeu): Combatant[] =>
  [...s.party, ...bandesDesJoueurs(s).flatMap(({ compagnie }) => (compagnie === s.compagnieDuGroupe ? [] : effectifDeLaCompagnie(s, compagnie)))];

/** Borne le chapitre ouvert pour les héros des bandes (`herosDesBandes`) que sa borne ne retient pas encore. */
export function bornerLesNouvellesBandes(set: SetFn): void {
  set((s) => {
    if (!s.chapitreDepuis) return {};
    const { xpParHeros, vivants, gameTime } = s.chapitreDepuis;
    const venus = snapshotChapitre(herosDesBandes(s).filter((h) => !(h.id in xpParHeros)), gameTime);
    return { chapitreDepuis: { gameTime, xpParHeros: { ...venus.xpParHeros, ...xpParHeros }, vivants: [...vivants, ...venus.vivants] } };
  });
}

/** Dérive le récap du chapitre — PURE (aucun accès au store). */
export function deriveChapterRecap(args: {
  cloture: ClotureBlock;
  depuis: ChapitreDepuis | null;
  objectifs: ChapterRecap['objectifs'];
  party: Combatant[];
  lieux: string[];
}): ChapterRecap {
  const { cloture, depuis, objectifs, party, lieux } = args;
  const px = party.reduce((n, h) => n + ((h.xp ?? 0) - (depuis?.xpParHeros[h.id] ?? h.xp ?? 0)), 0);
  const tombes = party
    .filter((h) => h.dead && (depuis == null || depuis.vivants.includes(h.id)))
    .map((h) => ({ id: h.id, label: nomDe(h) }));
  return { titre: cloture.titre, sousTitre: cloture.sousTitre?.texte, px, objectifs, tombes, lieux };
}

/** Les bandes que des joueurs mènent encore (`bandesDesJoueurs`), celle d'un groupe sans bande exceptée. PUR. MyEdO/game#5325 */
const bandesEnJeu = (s: Jeu): BandeDUnJoueur[] => bandesDesJoueurs(s).filter((b) => compagniesDuParticipant(s, b.participant).length > 0);

/** La relecture de chaque fin de campagne pour la bande `bande` : sa Condition au monde qu'elle lit (`vuDeLaBande`),
 *  tenue `pendantJours` depuis sa minute de `finsTenues` (`relireLaTenue`). */
function finsRelues(s: Jeu & Partial<CatalogueDeLaPartie>, bande: BandeDUnJoueur): { fin: ClotureBlock; depuis?: number; atteinte: boolean }[] {
  const clotures = s.campaignNarratif?.clotures ?? [];
  if (!clotures.length) return [];
  const contexte = conditionCtxDe(vuDeLaBande(s, bande.compagnie, catalogueDu(s)));
  return clotures.map((fin) => ({
    fin, ...relireLaTenue(evalCondition(fin.when, contexte, catalogueDu(s)), { minutes: (fin.pendantJours ?? 0) * MINUTES_PER_DAY, depuis: s.finsTenues[bande.participant]?.[fin.id] }, s.gameTime),
  }));
}

/** La fin de campagne due à la bande `bande` : celle qu'elle a atteinte (`Jeu.finsAtteintes`), sinon la première atteinte
 *  dans l'ordre de `narratif.clotures`, consommée ou non ; `undefined` sans elle. */
function finDeLaBande(s: Jeu, bande: BandeDUnJoueur): ClotureBlock | undefined {
  const atteinte = s.finsAtteintes[bande.participant];
  return atteinte === undefined ? finsRelues(s, bande).find((r) => r.atteinte)?.fin : s.campaignNarratif?.clotures.find((fin) => fin.id === atteinte);
}

/** Une bande au terme de la partie : sa fin de campagne, absente si elle est anéantie sans fin due, et si elle ferme la
 *  partie à tous (`ferme`) : une fin que l'auteur ne dit pas `perdue` et qu'aucune autre bande n'a encore à lire, ou celle
 *  de la dernière bande (`bandesEnJeu`). */
export interface TermeDUneBande { bande: BandeDUnJoueur; fin?: ClotureBlock; ferme: boolean }

/** La bande de joueur (`bandesEnJeu`) au terme de la partie qui passe la première : une fin perdue, puis, dans une partie à
 *  plusieurs joueurs (`bandesDesJoueurs`), un joueur sans vivant dans aucune de ses compagnies, puis toute autre fin dont le récap n'est pas lu
 *  (`Jeu.victoiresLues`), dans l'ordre des participants ; `undefined` sans elle.
 *  PUR. MyEdO/game#7432 ; MyEdO/game#5325 */
export function termeDUneBande(s: Jeu): TermeDUneBande | undefined {
  const plusieurs = bandesDesJoueurs(s).length > 1;
  const bandes = bandesEnJeu(s).map((bande) => ({ bande, fin: finDeLaBande(s, bande) }));
  const aneantie = ({ bande, fin }: (typeof bandes)[number]): boolean => !fin && plusieurs && sansSurvivant(s, bande.participant);
  const gagnantes = bandes.filter(({ bande, fin }) => fin && !fin.perdue && !s.victoiresLues.includes(bande.participant));
  const terme = bandes.find(({ fin }) => fin?.perdue) ?? bandes.find(aneantie) ?? gagnantes[0];
  return terme && { ...terme, ferme: bandes.length === 1 || (terme === gagnantes[0] && gagnantes.length === 1) };
}

/** Ceux de `objectifs` de la bande `bande` : ceux de la partie si elle est au groupe (`objectifsDeLaPartie`), sinon ceux que sa
 *  compagnie porte ; et ceux de ses héros (`objectifsDesHeros`). */
const objectifsDeLaBande = <O extends Objective>(s: Jeu, { compagnie }: BandeDUnJoueur, objectifs: readonly O[]): O[] => [
  ...(compagnie === s.compagnieDuGroupe ? objectifsDeLaPartie(objectifs)
    : objectifs.filter(({ porteur }) => porteur && 'compagnie' in porteur && porteur.compagnie === compagnie)),
  ...objectifsDesHeros(s, effectifDeLaCompagnie(s, compagnie), objectifs),
];

/** Le récap de `terme` termine-t-il la séance, celle du groupe : le sien, ou celui qui ferme la partie avant que le groupe
 *  ait lu le sien (`Jeu.victoiresLues`). PUR. MyEdO/game#5325 */
const termineLaSeance = (s: Jeu, { bande, ferme }: TermeDUneBande): boolean =>
  bande.compagnie === s.compagnieDuGroupe || (ferme && !s.victoiresLues.includes(PARTICIPANT_LOCAL));

/** Relit la tenue de chaque fin de campagne pour chaque bande (`Jeu.finsTenues`), l'état écrit seulement quand une minute
 *  change. */
function tenirLesFins(get: Get, set: SetFn): void {
  const s = get();
  const fins = s.campaignNarratif?.clotures ?? [];
  const tenues = bandesEnJeu(s).map((bande): [IdParticipantDeCampagne, Record<string, number>] =>
    [bande.participant, Object.fromEntries(finsRelues(s, bande).flatMap(({ fin, depuis }) => (depuis === undefined ? [] : [[fin.id, depuis]])))]);
  if (tenues.every(([participant, tenue]) => fins.every(({ id }) => tenue[id] === s.finsTenues[participant]?.[id]))) return;
  set({ finsTenues: Object.fromEntries(tenues.filter(([, tenue]) => Object.keys(tenue).length > 0)) });
}

/**
 * Relit les fins de la campagne (`tenirLesFins`), garde celle que chaque bande atteint, et arme le récap de la bande au
 * terme (`termeDUneBande`), ou, anéantie sans fin due, l'écran de son anéantissement (`Jeu.partyWiped`) — couture UNIQUE, appelée à la fin de chaque verbe
 * (`relireLesConditionsDEtat`). Les objectifs secrets de cette bande s'y révèlent (`revelerLesObjectifs`), ceux de tous quand elle
 * ferme la partie (MyEdO/game#5278). Idempotente (un récap déjà armé ne se re-dérive pas) et
 * neutre sans fin due ou récap ajourné (`recapAjourne`). Une CASCADE active (jour de voyage, psychologie…) tient l'écran :
 * le récap attend le verbe suivant plutôt que de s'ouvrir par-dessus elle.
 *
 * Une clôture CONSOMMÉE (`clotureConsommee`, posé par la validation du récap, `fenetreValider('finDeChapitre')`) n'arme plus rien : la Condition
 * reste vraie après la séance close, si bien que sans ce fait le verbe suivant — et chacun de
 * ceux d'après — rouvrirait un récap VIDE (archive vidée, borne re-posée : 0 PX, aucun objectif).
 */
export function armChapterRecapIfDue(get: Get, set: SetFn): void {
  if (get().partyWiped && bandesDesJoueurs(get()).length <= 1) revelerLesObjectifs(get, set, () => true);
  if (get().clotureConsommee) return;
  tenirLesFins(get, set);
  let s = get();
  if (s.pendingChapterRecap || s.recapAjourne || s.pendingOuverture || s.pendingCascade) return;
  const atteintes = bandesEnJeu(s).flatMap((bande) => {
    const fin = finDeLaBande(s, bande);
    return fin && s.finsAtteintes[bande.participant] === undefined ? [[bande.participant, fin.id]] : [];
  });
  if (atteintes.length) set({ finsAtteintes: { ...s.finsAtteintes, ...Object.fromEntries(atteintes) } });
  const terme = termeDUneBande(s);
  if (!terme) return;
  const { bande, fin: cloture, ferme } = terme;
  const siens = objectifsDeLaBande(s, bande, [...s.objectives, ...s.objectifsSoldes]);
  revelerLesObjectifs(get, set, (o) => ferme || siens.includes(o));
  s = get();
  if (!cloture) return set({ partyWiped: true });
  const lieux = s.worldMap ? visiblePlaces(s.worldMap, conditionCtxDe(s, bande.compagnie)).map((p) => p.label) : [];
  set({
    pendingChapterRecap: deriveChapterRecap({
      cloture,
      depuis: s.chapitreDepuis,
      objectifs: objectifsDeLaBande(s, bande, s.objectifsSoldes).filter((o) => o.issue === undefined)
        .map(({ texte, porteur }) => ({ texte: dataLabel(texte), ...(porteur && 'heros' in porteur ? { porteur: dataLabel(designeLePorteur(s, porteur).nom) } : {}) })),
      party: bande.compagnie === s.compagnieDuGroupe ? s.party : effectifDeLaCompagnie(s, bande.compagnie),
      lieux,
    }),
  });
}

/** Les validations du cadre de campagne, gestes de l'HÔTE (`validation: 'hote'`, #717) : « Prendre la route » ferme
 *  l'ouverture et BORNE le chapitre (instantané PX/vivants/date) ; « Terminer la séance » termine la séance
 *  (`terminerLaSeance`), ferme le récap, vide l'archive des soldes de la bande (`objectifsDeLaBande`), ceux
 *  d'un autre porteur restant, consomme la clôture et re-borne le chapitre suivant ; la fin perdue d'une bande que d'autres suivent
 *  la fait seule quitter la partie (`quitterLaPartie`), et la victoire d'une bande n'y ferme rien tant qu'une autre a la
 *  sienne à lire (`Jeu.victoiresLues`). MyEdO/game#7017 ; MyEdO/game#5325 */
export function validationsDuChapitre(get: Get, set: SetFn) {
  return {
    ouverture: () => set((s) => ({ ...refermer('pendingOuverture'), chapitreDepuis: snapshotChapitre(herosDesBandes(s), s.gameTime) })),
    finDeChapitre: () => {
      const terme = termeDUneBande(get());
      if (!terme || termineLaSeance(get(), terme)) terminerLaSeance(get, set);
      if (terme && !terme.ferme && terme.fin?.perdue) {
        set(refermer('pendingChapterRecap'));
        return quitterLaPartie(get, set, terme.bande);
      }
      set((s) => {
        const montres = terme ? objectifsDeLaBande(s, terme.bande, s.objectifsSoldes) : objectifsDeLaPartie(s.objectifsSoldes);
        return {
          ...refermer('pendingChapterRecap'), objectifsSoldes: s.objectifsSoldes.filter((o) => !montres.includes(o)),
          ...(terme && !terme.ferme ? { victoiresLues: [...s.victoiresLues, terme.bande.participant] }
            : { chapitreDepuis: snapshotChapitre(herosDesBandes(s), s.gameTime), clotureConsommee: true }),
        };
      });
    },
  } satisfies Partial<ValidationsDeFenetre>;
}

/** AJOURNE le récap (Échap / « Plus tard ») : le chapitre reste clos en donnée, donc le récap se
 *  re-pose à la prochaine intention (`recapAjourne`) — rien n'est appliqué, rien n'est forcé. Sortie de l'hôte (`HORS_MODAL.finDeChapitre`). */
export function sortiesDuChapitre(_get: Get, set: SetFn) {
  return { finDeChapitre: () => set({ ...refermer('pendingChapterRecap'), recapAjourne: true }) } satisfies Partial<SortiesDeFenetre>;
}
