/** Quel jet se SURFACE à qui : la modale d'un humain, le dé visible, le jet d'office. */
import type { Get } from './flowTypes';
import type { Jeu } from './etat';
import type { CascadeStep, BatchParticipant } from './pendings/cascade';
import { rangeeJetee, stepOpposedFreeze } from './jetDeLEtape';
import { porteursDeLEtape } from './cascade';
import { type GenreDeCascade } from './tablesPosees';
import { payeurDeLEtape, payeurHumain } from './relanceImposee';
import { piloteTientLeMonde, fondDOffice } from './netOwnership';
import { tenuParUnHumain, seatOwns, conduitParLeSiegeDuMonde } from './sieges';
import { WORLD_STEP_OWNER } from './pendings/cascade';
import { cadenceAuto, cadenceAutoCombat } from '../engine/cadence';
import { resoluSousOrdres } from './voyageCadence';
import type { BandSpec } from './bandes';

/** Trois surfaces (Décision 3) : Modale influençable / Visible-lançable MJ / Inline-PV. */
type Surface = 'M' | 'V' | 'I';

/**
 * LA SURFACE D'UN JET, DÉRIVÉE DE SES PORTEURS (#1479) — il n'existe plus de CLASSE de jet : « on n'a
 * pas 36 types de jets différents dans l'application ; à partir du moment où je dois faire un jet, il
 * doit apparaître » (utilisateur, 2026-08-24). Trois queues, dans cet ordre, toutes adossées aux
 * prédicats EXISTANTS :
 *  1. cadence déférée à un automate (`cadenceAuto`, GLOBALE) → I — posée par l'appelant qui la subit
 *     (`surfaceDesPorteurs` ; une SÉQUENCE ne la subit pas, cf. `surfaceDesEtapes`) ;
 *  2. politique d'ORDRES d'une traversée (`resoluSousOrdres` sur CHAQUE `kind` poussé — commandée =
 *     « sans fenêtre », attendu validé en recette #1426) → I ;
 *  3. sinon la TENUE des porteurs (`surfaceOf`, donc `sieges.tenuParUnHumain`) : aucun porteur
 *     tenu par un humain → I (le socle résout d'office, le bilan le montre) ; sinon la fenêtre s'ouvre
 *     — V quand le siège MJ tient ET CONDUIT tous les porteurs surfacés (monde, ennemi de bac-à-sable :
 *     il la voit et la lance), M sinon (le porteur a son propre joueur, ici ou à un autre siège).
 * Aucune branche par TYPE de porteur ni par situation : un héros, un ennemi, le monde, un Test subi
 * face à une maladie passent par CE calcul.
 */
function surfaceDesTenus(s: Jeu, tenus: readonly (string | undefined)[], kinds: readonly GenreDeCascade[], partage = false): Surface {
  // Politique d'ORDRES d'une traversée : COMMANDÉE, les `kind` qu'elle couvre se résolvent d'office
  // (attendu validé en recette #1426 « Traversée commandée sans fenêtre »). Une séquence MIXTE garde
  // sa fenêtre — un seul jet hors des ordres suffit à la rouvrir.
  if (kinds.length > 0 && kinds.every((k) => resoluSousOrdres(s, k))) return 'I';
  // MOMENT PARTAGÉ (cf. `surfaceDesEtapes`) : la possession DÉCLARÉE est « tous les sièges » — la
  // fenêtre est à la table entière, donc jamais celle du seul MJ.
  if (partage) return 'M';
  if (!tenus.length) return 'I';
  const gmSeat = s.net.gmSeat ?? null;
  // V : le siège MJ tient TOUS les porteurs surfacés ET les CONDUIT (monde, ennemi de bac-à-sable —
  // `sieges.conduitParLeSiegeDuMonde`, la route de possession, pas le TYPE lu au call-site) : il
  // voit et lance. Un héros est ATTRIBUÉ à un siège par `net.ownership` : il garde SA fenêtre (M) même
  // quand ce siège est aussi le siège MJ (hôte-MJ solo, `gmSeat === ownership[héros]`) — c'est son
  // joueur qui la roule.
  if (gmSeat != null && tenus.every((id) => seatOwns(s, gmSeat, id) && conduitParLeSiegeDuMonde(s, id))) return 'V';
  // SURFACE, pas affordance locale (#1262) : le héros d'un AUTRE siège garde sa fenêtre — c'est SON
  // joueur qui la roulera. `pilotedByHuman` répondent « qui a la main ICI » et
  // volaient donc le jet de l'invité, résolu en silence chez l'hôte.
  return 'M';
}

export function surfaceDesPorteurs(get: Get, porteurs: readonly (string | undefined)[], kinds: readonly GenreDeCascade[], surface: (id: string | undefined) => boolean = (id) => surfaceOf(get, id)): Surface {
  if (cadenceAuto()) return 'I';
  return surfaceDesTenus(get(), porteurs.filter(surface), kinds);
}

/** La surface d'une étape ouverte SEULE (`ouvrirLEtape`) : ses porteurs (`porteursDeLEtape`) passés
 *  au calcul unique ci-dessus. */
export function surfaceDeLEtape(get: Get, step: CascadeStep): Surface {
  return surfaceDesPorteurs(get, porteursDeLEtape(step), [step.kind], (id) => surfaceDeLEtapeA(get, step, id));
}

/**
 * LA SURFACE D'UNE SÉQUENCE DÉJÀ MINTÉE (#1479) — MÊME calcul, porteurs et `kind` lus sur les étapes
 * elles-mêmes (`porteursDeLEtape`, rangées de bande comprises) : un émetteur POUSSE ce qu'il met en
 * jeu, il ne tranche plus.
 *
 * SEULE différence avec la surface d'une requête, et elle est la divergence 2 ASSUMÉE de la famille de
 * bandes (cf. `openBand`) : la cadence déférée (`cadenceAuto`) n'y entre pas — une séquence de
 * nuit/voyage garde sa fenêtre, que le pilote d'auto-cadence DÉROULE en montrant son bilan
 * (`combatAuto.willAutoResolve`), au lieu de l'effacer. La TENUE, elle, est le même prédicat
 * (`sieges.tenuParUnHumain`).
 */
export function surfaceDesEtapes(get: Get<Jeu>, steps: readonly CascadeStep[]): Surface {
  const s = get();
  const tenus = steps.flatMap((st) => (deDuMondeDOffice(s, st) || reperageDOffice(s, st) ? [] : porteursDeLEtape(st).filter((id) => tenuParUnHumain(s, id) || relanceOfferte(s, st, id))));
  // MOMENT PARTAGÉ : une étape qui DÉCLARE `groupOwner` SANS rangées (l'incantation d'un ennemi,
  // `combat/incantation.etapeDIncantation`) est possédée par TOUS les sièges (`modalArbiter` → `'*'`) : elle est
  // tenue par construction, quel que soit son porteur. Une BANDE, elle, répond par ses rangées.
  const partage = steps.some((st) => st.groupOwner && !st.participants);
  return surfaceDesTenus(s, tenus, steps.map((st) => st.kind), partage);
}

/**
 * LA DÉFINITION DE SURFACE (#1262) — un jet se surface (fenêtre/rangée à jouer) quand un siège humain
 * TIENT son porteur (`sieges.tenuParUnHumain`, SEAT-AGNOSTIQUE) ET que la cadence n'est pas déférée
 * à un automate (`cadenceAuto`, cadence GLOBALE : il n'existe pas de cadence par siège — #1264).
 *
 * SOURCE UNIQUE pour le MONO (`surfaceDeLEtape`) comme pour les RANGÉES
 * (`surfaceRow`) et pour les TIRAGES d'étape (`cascade.tirageSansSiege`). Ce qu'elle N'EST PAS : un
 * prédicat d'affordance LOCALE (`pilotedByHuman`) — ceux-là disent « qui a la main
 * devant CET écran », et bâtir le surfaçage dessus fait rouler en silence, chez l'hôte, le jet du
 * héros d'un invité.
 *
 * ELLE EST KEYÉE PAR LE PORTEUR (#1426), jamais par son TYPE — un héros (en combat comme hors
 * combat), un ennemi, le MONDE passent par le MÊME appel, et la RÉSOLUTION du porteur comme celle du
 * siège qui le tient appartiennent au module de tenue (`sieges.tenuParUnHumain`, qui y
 * route la sentinelle du monde). Cette fonction n'ajoute donc QUE la cadence et le pilote : la fenêtre s'ouvre si
 * un siège humain tient le porteur, que la cadence n'est pas déférée à un automate, et que le PILOTE IA ne joue pas
 * le geste du monde pour lui (`piloteTientLeMonde`, MyEdO/game#7625). L'option de
 * confort « Dés fixés » n'entre PAS dans la surface : elle ne gate que la POSE du dé
 * (`netOwnership.canFixDie`), jamais le fait de VOIR le jet.
 *
 * `isOutOfAction` n'entre PAS ici : « le sujet peut-il encore jouer » est un critère MÉTIER, tranché
 * au site ; les sites divergent (#1265).
 *
 * Elle vaut pour un JET ; un CHOIX lit `surfaceDuChoix`.
 */
export function surfaceOf(get: Get<Jeu>, porteurId: string | undefined): boolean {
  return !cadenceAuto() && surfaceDuChoix(get, porteurId);
}

/** Le choix offert à `porteurId` attend-il son joueur : la tenue et le pilote du monde de `surfaceOf`, sous la seule cadence
 *  Auto (`cadenceAutoCombat`). MyEdO/game#7854 */
export function surfaceDuChoix(get: Get<Jeu>, porteurId: string | undefined): boolean {
  if (cadenceAutoCombat() || piloteTientLeMonde(porteurId)) return false;
  return tenuParUnHumain(get(), porteurId);
}

/** Un JET de `porteurId` se surface aussi quand un siège humain peut le faire relancer (`payeurHumain`) : il s'ouvre à sa fenêtre.
 *  LDB 48 l.195 */
export const surfaceDuJet = (get: Get<Jeu>, porteurId: string | undefined): boolean => surfaceOf(get, porteurId) || !!payeurHumain(get(), porteurId);

/** Le jeu `s` jette-t-il sans fenêtre les dés qui ne sont à aucun personnage (`ReglageDuTour.desDuMondeDOffice`), sans meneur pour les
 *  jeter ? MyEdO/game#7875 */
const jetteLesDesDuMonde = (s: Pick<Jeu, 'reglageDuTour' | 'net'>): boolean => !!s.reglageDuTour?.desDuMondeDOffice && s.net.gmSeat == null;

/** Le dé de l'étape `step`, tombé ou non, n'est-il à aucun personnage dans un jeu qui le jette sans fenêtre (`jetteLesDesDuMonde`) ? MyEdO/game#7875 */
export const deDuMondeDOffice = (s: Pick<Jeu, 'reglageDuTour' | 'net'>, step: CascadeStep): boolean =>
  !step.actorId && !!(step.table ?? step.de ?? (step.target != null)) && jetteLesDesDuMonde(s);

/** Le Test de l'étape `step` repère-t-il un adversaire inaperçu dans un jeu qui le joue sans fenêtre (`fondDOffice`) ? MyEdO/game#7875 */
const reperageDOffice = (s: Pick<Jeu, 'net' | 'cadenceHote' | 'reglageDuTour'>, step: CascadeStep): boolean => step.kind === 'reperage' && fondDOffice(s, 'reperageDOffice');

/** La table ou le dé nu de l'étape `step`, tombé ou non, se tire-t-il à l'arrivée de la séquence d'une bataille, son porteur tenu ou non ? Un Test
 *  reste à qui le passe. MyEdO/game#7875 */
export const deNuDOffice = (s: Pick<Jeu, 'reglageDuTour' | 'net' | 'battle'>, step: CascadeStep): boolean =>
  !!s.battle && !!(step.table ?? step.de) && jetteLesDesDuMonde(s);

/** Les dés du monde se montrent-ils à qui le tient (`surfaceOf`) ? MyEdO/game#7875 */
export const surfaceDuMonde = (get: Get<Jeu>): boolean => !jetteLesDesDuMonde(get()) && surfaceOf(get, WORLD_STEP_OWNER);

/** L'étape `step` se surface-t-elle : son jet (`surfaceDuJet`, une relance déjà payée comprise), sinon son porteur
 *  (`surfaceOf`), ou, à la main de son joueur (`CascadeStep.aLaMain`), comme un choix (`surfaceDuChoix`). */
export const surfaceDeLEtapeA = (get: Get<Jeu>, step: CascadeStep, porteurId: string | undefined): boolean =>
  !deDuMondeDOffice(get(), step) && !reperageDOffice(get(), step) && ((step.aLaMain ? surfaceDuChoix : surfaceOf)(get, porteurId) || (!cadenceAuto() && relanceOfferte(get(), step, porteurId)));

/** Un siège humain peut-il faire relancer le jet de `step`, ou de sa rangée `porteurId`, ou l'a-t-il déjà payé ? */
const relanceOfferte = (s: Jeu, step: CascadeStep, porteurId: string | undefined): boolean =>
  (step.target != null || !!step.meta?.incantation || !!step.participants || !!step.meta?.defense || !!step.meta?.coup) && (!!payeurHumain(s, porteurId) || !!payeurDeLEtape(s, step));

/**
 * CONSTRUCTEUR de rangée surfacée ou TÉMOIN (#1262) — patron possédé par le socle (calque
 * `coureurs.rangeeDeCourse`) : une rangée qu'aucun siège ne tient NAÎT roulée (`interactive:false` +
 * son `result`), sinon elle naît à jouer (`interactive:true`, `result` encore nul). Un témoin né sans
 * résultat suspendrait sa bande (`stepReady` n'attend jamais un témoin, mais l'agrégat le compte).
 *
 * Une rangée qui porte DÉJÀ un résultat (bande restaurée d'une sauvegarde) le garde : pas de second
 * dé, pas de seconde voie de témoin. `meta` : celle de la bande qui l'accueille (`BandSpec.meta`), dont le témoin
 * d'une bande opposée se roule contre le jet figé (`stepOpposedFreeze`) ; `aLaMain` : la bande garde sa fenêtre en cadence rapide.
 */
export function surfaceRow(get: Get, porteurId: string | undefined, row: BatchParticipant, { meta, aLaMain, dOffice }: Pick<BandSpec, 'meta' | 'aLaMain' | 'dOffice'> = {}): BatchParticipant {
  if (!dOffice && (surfaceDuJet(get, porteurId) || (aLaMain && surfaceDuChoix(get, porteurId)))) return { ...row, interactive: true, result: row.result ?? null };
  return { ...row, interactive: false, result: row.result ?? rangeeJetee(row, stepOpposedFreeze({ meta }), get().catalogue) };
}
