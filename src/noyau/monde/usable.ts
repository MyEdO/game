/**
 * UTILISABLE — dériveur UNIQUE des actions qu'une entité de scène OFFRE au joueur (#1687).
 *
 * MODÈLE UNIQUE : `estUtilisable(scene, ent, flags) = actionsDe(scene, ent, flags).length > 0`. Il
 * n'existe pas de drapeau « utilisable » à interroger : une entité est utilisable parce qu'elle a
 * quelque chose à offrir, et une capacité N+1 coûte UNE ligne de ce dériveur.
 *
 * CINQ gisements, réunis ici et nulle part ailleurs :
 *  1. les CAPACITÉS D'INSTANCE, qui vivent déjà sur l'entité et se dérivent sans rien activer —
 *     table `CAPACITES` (`dialogueId`, `merchant` ; leurs hôtes RESTENT) ;
 *  2. les ACTIONS AUTHORÉES de l'instance (`usable.actions`) — le vocabulaire OUVERT de l'auteur :
 *     un `id` stable, un `Flow`, et deux faits d'épuisement (`consume`, `unique`) ;
 *  3. l'ASSISE, si l'instance porte `usable.assise` et que son type a des places JOUABLES
 *     (`placesJouables`, `noyau/monde/seating.ts` — la seule capacité qui vive sur le TYPE, donc la seule
 *     qu'un opt-in d'instance ait à ouvrir) ;
 *  4. l'OBJET POSÉ AU SOL que le décor montre (`objetsAuSol`, #3741), à ramasser ;
 *  5. les VERROUS qui tiennent un contenant fermé (`verrousMis`), chacun de ses moyens d'ouverture (`moyensDOuverture`) : tant
 *     qu'il en reste un, il n'offre qu'eux.
 *
 * `jouer` (jeu de taverne) n'est PAS une offre : `ouvrirLesJeux` n'a aucun appelant hors du nœud
 * de dialogue `tavernGames` (`noyau/effets/`, mesuré) — une entrée ici serait une
 * affordance morte. Le rôle `tavernGame` reste sur l'entité et se joue par son dialogue.
 *
 * PUR et FEUILLE : aucune lecture de store, aucun rendu. L'ÉTAT de jeu qu'il lit (`EtatDesOffres` : drapeaux
 * d'épuisement, objets au sol) est un PARAMÈTRE, jamais une lecture — c'est ce qui garde ce module au bord du moteur. Les libellés
 * passent par `t()` (`MsgKey`) — jamais une chaîne joueur en dur.
 */
import { t, type MsgKey } from '../../i18n';
import { actionNommeeAuCatalogue, type Offre } from '../../data/schemas/grammaire/offre';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { itemLabel } from '../../engine/items/don';
import type { Combatant, ItemInstance } from '../../engine/types';
import { placesJouables } from './seating';
import { EMPTY_FLOW } from '../../engine/flowCore';
import { MOYENS_D_OUVERTURE, moyensDOuverture } from './moyensDOuverture';
import { enrolledEntityIds, verrousDe, verrousMis, type Scene, type SceneEntity, type ActionAuthoree } from './scene';

/** Les drapeaux de jeu (`state.flags`). */
export type Drapeaux = Readonly<Record<string, boolean | undefined>>;

/** L'ÉTAT de jeu que lisent les offres, seule entrée d'état de ce module pur : les drapeaux d'épuisement
 *  (`state.flags`), les objets posés au sol, par l'id du décor qui les montre (`state.objetsAuSol`), et le groupe, qui ouvre
 *  un contenant verrouillé. */
export interface EtatDesOffres {
  flags?: Drapeaux;
  objetsAuSol?: Readonly<Record<string, readonly ItemInstance[]>>;
  party?: readonly Combatant[];
}

/** Id de l'offre qui ramasse l'objet posé au sol qu'un décor montre. */
export const ACTION_RAMASSER = 'ramasser';

/** Ce que le décor `ent` donne à ramasser d'objet posé au sol : l'objet de son lot, par son uid ; son contenu part avec
 *  lui. Vide pour un décor sans objet au sol. */
export function objetDuSol(ent: SceneEntity, objetsAuSol: EtatDesOffres['objetsAuSol'] = {}, cat: Catalogue = catalogueDuProcessus()): { key: string; label: string }[] {
  const objet = objetsAuSol[ent.id]?.[0];
  return objet ? [{ key: objet.uid, label: itemLabel(objet, cat) }] : [];
}

/** Id CANONIQUE de l'action de fouille — celui que la migration de scène a posé sur tout ancien
 *  `interact`, et celui que l'éditeur pré-arme sur un décor fouillable (`PropData.searchable`). */
export const ACTION_FOUILLER = 'fouiller';

/** Le libellé affiché de l'offre `a` (`Offre`) : celui de l'auteur, sinon le catalogue i18n à la clé `usable.<id>`. */
export const libelleDAction = (a: Pick<ActionAuthoree, 'id' | 'label'>): string => a.label ?? t(`usable.${a.id}` as MsgKey);

/** L'offre `a` (action authorée comprise) sous l'identifiant `id`, qui garde le libellé qu'elle affichait quand le
 *  catalogue ne nomme pas `id` (`offreSchema`). */
export function sousLIdentifiant<O extends Offre>(a: O, id: string): O {
  return { ...a, id, ...(actionNommeeAuCatalogue(id) ? {} : { label: libelleDAction(a) }) };
}

/** Les offres `offres` d'un porteur (les actions authorées d'un décor, les offres d'un établissement) où l'offre `de`
 *  prend l'identifiant `vers`, trimé, qui garde le libellé qu'elle affichait (`sousLIdentifiant`) ; un identifiant vide,
 *  inchangé, absent, ou déjà porté par une autre offre du porteur rend la liste reçue, identique : l'appelant y lit le
 *  refus. L'unicité des identifiants est une règle du schéma (`listeCle`, `offresDEtablissementSchema`), gardée au geste. */
export function offresRenommees<O extends Offre>(offres: O[], de: string, vers: string): O[] {
  const id = vers.trim();
  if (!id || id === de || !offres.some((a) => a.id === de) || offres.some((a) => a.id === id)) return offres;
  return offres.map((a) => (a.id === de ? sousLIdentifiant(a, id) : a));
}

/** L'action authorée neuve d'un décor qui porte déjà `actions` : la fouille, sous le premier identifiant que ses
 *  actions laissent libre (`fouiller`, `fouiller-2`, `fouiller-3`…), sans enchaînement, jouable une fois. */
export function actionNeuve(actions: readonly ActionAuthoree[]): ActionAuthoree {
  const pris = new Set(actions.map((a) => a.id));
  let id = ACTION_FOUILLER;
  for (let n = 2; pris.has(id); n++) id = `${ACTION_FOUILLER}-${n}`;
  return sousLIdentifiant({ id: ACTION_FOUILLER, flow: EMPTY_FLOW, unique: true }, id);
}

/** Le préfixe de chaque marque d'épuisement du monde : un déclencheur `once` joué (`marqueDuDeclencheur`), une action
 *  `unique` jouée (`cleActionJouee`), une feuille ramassée (`cleFeuilleRamassee`), une rencontre ouverte (`marqueDeRencontre`), un corps relevé
 *  (`cleDuCorpsReleve`). */
export const MARQUES_DU_MONDE = { declencheur: '__trigger_', action: '__action_', feuille: '__ramasse_', rencontre: '__rencontre_', corps: '__corps_' } as const;

/** Les marques d'épuisement du monde (`MARQUES_DU_MONDE`) des drapeaux `flags` : communes à toutes les bandes. PUR.
 *  MyEdO/game#5325 */
export const marquesDuMonde = (flags: Record<string, boolean>): Record<string, boolean> =>
  Object.fromEntries(Object.entries(flags).filter(([flag]) => Object.values(MARQUES_DU_MONDE).some((prefixe) => flag.startsWith(prefixe))));

/** Clé du drapeau qui ÉPUISE une action authorée `unique` sur une entité donnée. SOURCE UNIQUE :
 *  l'exécuteur la pose, le dériveur et les halos la lisent. */
export const cleActionJouee = (entId: string, actionId: string): string => `${MARQUES_DU_MONDE.action}${entId}_${actionId}`;

/** Le drapeau de la rencontre `id` dont les membres ont subi leur ouverture (`EncounterMember.ops`) : rouverte, elle ne la rejoue pas. */
export const marqueDeRencontre = (id: string): string => `${MARQUES_DU_MONDE.rencontre}${id}`;

/** Le drapeau du décor `entId` dont un Sort a relevé le corps. LDB 50 l.94 */
export const cleDuCorpsReleve = (entId: string): string => `${MARQUES_DU_MONDE.corps}${entId}`;

/**
 * Clé du drapeau qui ferme UNE feuille donneuse d'une action authorée : en combat, on ramasse un objet
 * à la fois (`ramassage` de `actions.json`), et ce qui est pris ne se redonne pas — ni au ramassage suivant, ni
 * à la fouille en exploration. `index` = rang de la feuille dans `flowEffects(action.flow)`, STABLE
 * parce que le document de scène n'est jamais réécrit : l'état de jeu vit dans les drapeaux.
 */
export const cleFeuilleRamassee = (entId: string, actionId: string, index: number): string =>
  `${MARQUES_DU_MONDE.feuille}${entId}_${actionId}_${index}`;

/** Les capacités D'INSTANCE, par id STABLE. Une capacité N+1 = une ligne de `CAPACITES` et une ligne
 *  de sa table d'exécution (`JOUER_CAPACITE`, `noyau/interactionsDExploration.ts`) — la seconde ne compile pas sans la première. */
export type CapaciteId = 'parler' | 'commercer' | 'consulter';

/** Ce qu'une capacité d'instance DÉCLARE : à quelle condition l'entité l'offre, et sous quel libellé
 *  (clé de catalogue — l'id est de la LOGIQUE, le libellé de l'AFFICHAGE). */
export interface Capacite {
  offerte: (ent: SceneEntity) => boolean;
  label: MsgKey;
  /** Ouvre la capacité depuis la fenêtre des achats d'interlude. */
  pendantLesAchatsDInterlude?: true;
}

/**
 * Table TOTALE des capacités d'instance — celles qui vivent DÉJÀ sur l'entité et se dérivent sans
 * rien activer. C'est le seul endroit où une capacité se déclare : `actionsDe` la lit, l'éditeur la
 * rend par `actionsDe`, et l'exécuteur du store est keyé par le MÊME `CapaciteId`.
 */
export const CAPACITES: Readonly<Record<CapaciteId, Capacite>> = {
  parler: { offerte: (ent) => !!ent.dialogueId, label: 'usable.parler' },
  commercer: { offerte: (ent) => !!ent.merchant, label: 'usable.commercer', pendantLesAchatsDInterlude: true },
  consulter: { offerte: (ent) => !!ent.etablissement, label: 'usable.consulter' },
};

/** L'id d'une offre est-il celui d'une capacité d'instance ? Lu par l'exécuteur pour indexer sa
 *  table TOTALE — l'appartenance se juge sur `CAPACITES`, jamais sur une seconde liste d'ids. */
export const estCapacite = (id: string): id is CapaciteId => id in CAPACITES;

/** Une action OFFERTE par une entité — ce que le joueur lira dans sa liste. */
export interface ActionOfferte {
  /** Identité STABLE : id de capacité (`parler`, `commercer`, `consulter`, `sasseoir`), id d'action authorée
   *  (`fouiller`, …), moyen d'ouverture (`MoyenDOuverture`) ou `ACTION_RAMASSER`. Le `label` est de l'AFFICHAGE. */
  id: string;
  label: string;
  /** D'où l'offre vient : capacité d'instance dérivée, action authorée de l'instance, assise, objet posé au sol, ou verrou à ouvrir. */
  origine: 'capacite' | 'authoree' | 'assise' | 'objet-pose' | 'verrou';
}

/**
 * Les actions AUTHORÉES encore JOUABLES de `ent` : celles qu'aucun drapeau d'épuisement ne ferme.
 * SOURCE UNIQUE de « ce décor a-t-il encore quelque chose à donner » — halo, ramassage en combat et
 * offre d'exploration la lisent, aucun ne recompte.
 *
 * Une action `unique` épuisée SORT d'ici, et le décor redevient MUET : plus de halo, plus de pastille,
 * plus de curseur. Ce n'est pas un refus escamoté — un refus PORTE une raison (arbitrage 2026-08-24) et
 * nomme une porte FERMÉE, celle dont les places sont toutes prises (`interactionsDExploration:porteDOffre`),
 * pas une offre qui n'existe plus. Un décor qui a tout donné ne promet rien : il est du décor.
 */
export function actionsAuthorees(ent: SceneEntity, flags: Drapeaux = {}): ActionAuthoree[] {
  return (ent.usable?.actions ?? []).filter((a) => !flags[cleActionJouee(ent.id, a.id)]);
}

/**
 * Les actions offertes par `ent` dans l'état `etat`, dans l'ordre où le joueur les lira : capacités d'instance,
 * actions authorées, assise, puis l'objet posé au sol à ramasser ; d'un contenant verrouillé, ses seuls moyens d'ouverture.
 *
 * LIBELLÉ d'une action authorée : celui de l'auteur s'il en a posé un, sinon le catalogue i18n à la
 * clé `usable.<id>` — l'id est de la LOGIQUE, le libellé de l'AFFICHAGE. Une action sans libellé dont
 * le catalogue n'a pas la clé est refusée à la porte (`actionAuthoreeSchema`).
 */
export function actionsDe(scene: Scene, ent: SceneEntity, { flags = {}, objetsAuSol = {}, party = [] }: EtatDesOffres = {}, cat: Catalogue = catalogueDuProcessus()): ActionOfferte[] {
  const verrous = verrousDe(ent);
  if (verrousMis(scene, verrous).length) return moyensDOuverture(scene, verrous, party, false, cat).map((id) => ({ id, label: t(MOYENS_D_OUVERTURE[id]), origine: 'verrou' }));
  const out: ActionOfferte[] = [];
  for (const [id, cap] of Object.entries(CAPACITES))
    if (cap.offerte(ent)) out.push({ id, label: t(cap.label), origine: 'capacite' });
  for (const a of actionsAuthorees(ent, flags))
    out.push({ id: a.id, label: libelleDAction(a), origine: 'authoree' });
  // ASSISE : l'auteur l'ACTIVE sur l'instance (`usable.assise`) et `placesJouables` porte la
  // géométrie du TYPE — deux faits, deux gardes, aucune ne redit l'autre.
  if (ent.usable?.assise && placesJouables(scene, ent.id, cat).length)
    out.push({ id: 'sasseoir', label: t('usable.sasseoir'), origine: 'assise' });
  if (objetsAuSol[ent.id]?.[0]) out.push({ id: ACTION_RAMASSER, label: t('usable.ramasser'), origine: 'objet-pose' });
  return out;
}

/** Une entité APPELLE-t-elle un geste ? SOURCE UNIQUE de l'affordance (curseur main, halo), du choix
 *  de l'entité qu'un clic sur la CASE traite, et de ce que l'éditeur montre à l'auteur — trois
 *  lectures qui mentiraient séparément. Un décor est utilisable parce qu'il OFFRE quelque chose, ou parce qu'un verrou le tient fermé. */
export const estUtilisable = (scene: Scene, ent: SceneEntity, etat: EtatDesOffres = {}, cat: Catalogue = catalogueDuProcessus()): boolean =>
  verrousMis(scene, verrousDe(ent)).length > 0 || actionsDe(scene, ent, etat, cat).length > 0;

/** L'entité `ent` a-t-elle un rôle en JEU : départ du groupe, membre d'une rencontre (`enrolledEntityIds` : une monture
 *  chevauchée en est membre, le spawn n'appaire que celles du roster), ou ce qu'elle offre à la scène neuve
 *  (`estUtilisable` : dialogue, marchand, actions, assise). Une telle entité vit dans la zone jouable
 *  (`dansLaZoneJouable`) ; un pur décor peut vivre dehors. Lu par la pose de l'éditeur (`borneALaCarte`) et par la
 *  validation (`validateScene`). #4392 */
export const aUnRoleEnJeu = (scene: Scene, ent: SceneEntity, cat: Catalogue = catalogueDuProcessus()): boolean =>
  ent.kind === 'heroStart' || enrolledEntityIds(scene).has(ent.id) || estUtilisable(scene, ent, undefined, cat);
