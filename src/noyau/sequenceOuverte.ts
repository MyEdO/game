/** La séquence ouverte : sa fenêtre, ses bornes et ses insertions. */
import type { Get, Set } from './flowTypes';
import type { Jeu } from './etat';
import type { CascadeStep, PendingCascade } from './pendings/cascade';
import type { CascadeStepMeta } from './pendings/metaDEtape';
import type { Suite } from './pendings/cloture';
import { defautInterne } from '../lib/defautInterne';
import { type RecapLine } from './recapLine';
import { pluriel } from '../i18n/index';

// DOCTRINE UNIQUE du slot `pendingCascade` — partagée par `pushStep` et `startCascade` (#942 L1) :
// il porte UNE séquence, et **rien n'y est jamais écrasé**.
//  - slot LIBRE → la séquence s'ouvre ;
//  - slot de MÊME `purpose` (en cours OU en BILAN, curseur en fin) → les étapes sont APPENDUES : le
//    mono est le cas N=1 d'une séquence, pas un cycle distinct. Appender sur un bilan le RÉOUVRE, donc
//    son dénouement (`travelHalt`/`combatEndBoundary`/… → `dispatchCascadeDone`) se joue au « Terminer »
//    de la séquence FUSIONNÉE, jamais perdu — c'est pourquoi les bornes des deux fragments sont RÉUNIES
//    et pourquoi ce dispatch est CUMULATIF (combat/clotureDeLaCascade.ts) ;
//  - slot d'un AUTRE `purpose` → il est SUSPENDU (pile LIFO `suspendedCascades`) avant que la nouvelle
//    séquence n'ouvre ; sa reprise est portée par la couture de CLÔTURE de cascade (`dispatchCascadeDone`,
//    slot libre et hors combat) et par le teardown de combat.

/**
 * L'ÉTAPE COURANTE pendant qu'un applier (et sa continuation) tournent — `null` hors de ce temps.
 * `apres` = l'id de l'étape en cours de validation ; `inseres` = les étapes que CE même applier a
 * poussées derrière elle ; `seqBase` = le compteur d'identité au moment de l'ouverture ; `dernier` =
 * l'id du dernier poussé (lu par la couture de continuation, qui doit confier sa suite à CETTE
 * étape-là et non à la dernière du tableau) ; `englobante` = la fenêtre de l'application qui a lancé celle-ci ;
 * `pile` = les séquences déjà parquées à son ouverture.
 *
 * Les étapes poussées pendant ce temps n'entrent PAS dans le store : elles sont COLLECTÉES ici, et
 * `commitStep` les fusionne sur SON tableau, par le chemin déjà honoré du retour d'applier
 * (`insert`). C'est ce qui les rend visibles des TROIS pilotes — l'interactif, « Tout résoudre » et
 * l'immédiat commitent sur un tableau LOCAL, et une écriture au store leur passait à côté (elle était
 * écrasée par « Tout résoudre », et jouée trop tard par l'immédiat).
 */
export let fenetreInsertion: { apres: string; inseres: CascadeStep[]; retires: string[]; seqBase: number; purpose?: PendingCascade['purpose']; dernier: string | null; bornes: BornesDuFragment | null; englobante: typeof fenetreInsertion; pile: number; immediat: boolean } | null = null;
/** Ouvre la fenêtre d'insertion `fenetre`, ou rend l'englobante ; `null` la clôt. */
export function poserLaFenetreDInsertion(fenetre: typeof fenetreInsertion): void { fenetreInsertion = fenetre; }

/**
 * Ce qu'un fragment APPENDU apporte à la séquence OUTRE ses étapes (doctrine du slot) : ses bornes de
 * dénouement. SOURCE UNIQUE des règles de fusion : les bornes booléennes
 * s'ADDITIONNENT (`||`), l'issue du combat et le `restNights` déjà en place l'emportent (`??`), les suites de séquence
 * (`apresSequence`) se CONCATÈNENT, celle en place d'abord.
 */
export type BornesDuFragment = Pick<PendingCascade, 'travelHalt' | 'turnBoundary' | 'repriseDuRound' | 'ouvertureDuCombat' | 'relanceDInitiative' | 'roundBoundary' | 'combatEndBoundary' | 'restNights' | 'apresSequence'>;

export function fusionnerLesBornes(cur: BornesDuFragment, f: Partial<BornesDuFragment>): BornesDuFragment {
  const travelHalt = cur.travelHalt || f.travelHalt;
  const turnBoundary = cur.turnBoundary || f.turnBoundary;
  const repriseDuRound = cur.repriseDuRound ?? f.repriseDuRound;
  const ouvertureDuCombat = cur.ouvertureDuCombat ?? f.ouvertureDuCombat;
  const relanceDInitiative = cur.relanceDInitiative ?? f.relanceDInitiative;
  const roundBoundary = cur.roundBoundary || f.roundBoundary;
  const combatEndBoundary = cur.combatEndBoundary ?? f.combatEndBoundary;
  const restNights = cur.restNights ?? f.restNights;
  const apresSequence = [...(cur.apresSequence ?? []), ...(f.apresSequence ?? [])];
  return {
    ...(travelHalt !== undefined ? { travelHalt } : {}),
    ...(turnBoundary !== undefined ? { turnBoundary } : {}),
    ...(repriseDuRound ? { repriseDuRound } : {}),
    ...(ouvertureDuCombat ? { ouvertureDuCombat } : {}),
    ...(relanceDInitiative ? { relanceDInitiative } : {}),
    ...(roundBoundary !== undefined ? { roundBoundary } : {}),
    ...(combatEndBoundary !== undefined ? { combatEndBoundary } : {}),
    ...(restNights !== undefined ? { restNights } : {}),
    ...(apresSequence.length ? { apresSequence } : {}),
  };
}

/**
 * L'APPEND SOUS FENÊTRE (#1508) — UNIQUE, pour les deux portes d'entrée (`pushStep`, `startCascade`) :
 * les étapes sont COLLECTÉES derrière l'étape en cours de validation, jamais écrites au store ; les
 * bornes du fragment voyagent avec elles jusqu'au pilote, qui les fusionne à SON écriture du slot.
 */
export function collecterSousFenetre(f: NonNullable<typeof fenetreInsertion>, steps: readonly CascadeStep[], bornes?: Partial<BornesDuFragment>): void {
  assertIdsUniques(steps, f.inseres);
  f.inseres.push(...steps);
  f.dernier = steps[steps.length - 1].id;
  if (bornes) f.bornes = fusionnerLesBornes(f.bornes ?? {}, bornes);
}

/**
 * LA BORNE QUI ATTEND LA SÉQUENCE QUI TIENT LA MAIN (#5167, #7587) : une halte de voyage (`travelHalt`), une borne de combat ou
 * la suite de l'appelant (`apresSequence`) rejoint la séquence en cours de validation (la fenêtre d'insertion), sinon celle du slot, et se
 * joue à sa clôture (`dispatchCascadeDone`). Rend `false` quand aucune séquence ne tient la main : l'appelant poursuit sur
 * place.
 */
export function confierLaBorne(get: Get, set: Set, borne: Omit<BornesDuFragment, 'restNights'>): boolean {
  if (fenetreInsertion) {
    fenetreInsertion.bornes = fusionnerLesBornes(fenetreInsertion.bornes ?? {}, borne);
    return true;
  }
  const ouverte = get().pendingCascade;
  if (ouverte) set({ pendingCascade: { ...ouverte, ...fusionnerLesBornes(ouverte, borne) } });
  return !!ouverte;
}

/** La BORNE de dénouement porte sur la séquence RÉELLEMENT ouverte, quels que soient son `purpose` et le site
 *  qui l'a ouverte (`startCascade` renonce sur `steps` vide, une révélation a pu l'ouvrir seule). Rend `false` quand
 *  aucune séquence n'est ouverte. */
export function bornerLaSequenceOuverte(get: Get, set: Set, borne: Pick<BornesDuFragment, 'combatEndBoundary' | 'roundBoundary'>): boolean {
  const ouverte = get().pendingCascade;
  if (ouverte) set({ pendingCascade: { ...ouverte, ...fusionnerLesBornes(ouverte, borne) } });
  return !!ouverte;
}

/** Les étapes COLLECTÉES par la fenêtre en cours — la couture de continuation doit pouvoir les COMPTER
 *  et les ANNOTER avant qu'elles n'entrent dans le tableau du pilote (#1508). */
export function etapesDeLaFenetre(): readonly CascadeStep[] {
  return fenetreInsertion?.inseres ?? [];
}

/** L'étape qui attend, à jouer ou jetée, que rien n'a validée et que `retenue` désigne : dans la séquence ouverte, poussée par
 *  l'étape en cours de validation, ou dans une séquence parquée. L'étape en cours de validation n'attend plus. */
export function etapeEnAttente({ pendingCascade, suspendedCascades }: Pick<Jeu, 'pendingCascade' | 'suspendedCascades'>, retenue: (st: CascadeStep) => boolean): CascadeStep | null {
  const validee = idDeLEtapeEnValidation();
  const aJouer = [
    ...(pendingCascade ? pendingCascade.participants.slice(pendingCascade.cursor) : []),
    ...etapesDeLaFenetre(),
    ...suspendedCascades.flatMap((pc) => pc.participants.slice(pc.cursor)),
  ];
  return aJouer.find((st) => !st.committed && st.id !== validee && retenue(st)) ?? null;
}

/** ANNOTE une étape collectée (son `meta` de continuation) — rend `false` si elle n'est pas dans la
 *  fenêtre, auquel cas l'appelant passe par le store. */
export function annoterEtapeDeLaFenetre(id: string, meta: CascadeStepMeta): boolean {
  const f = fenetreInsertion;
  const k = f ? f.inseres.findIndex((x) => x.id === id) : -1;
  if (!f || k < 0) return false;
  f.inseres[k] = { ...f.inseres[k], meta };
  return true;
}

/** CONFIE `suite` à la séquence dont une étape est en cours de validation, si c'est celle du slot, ou si le slot est
 *  libre et qu'aucune AUTRE séquence n'a été parquée depuis (#5904) : elle entre aux bornes de la fenêtre (`apresSequence`), que le pilote fusionne à SON écriture du slot
 *  — une écriture au store serait écrasée par lui. Rend `false` hors fenêtre, ou quand une autre
 *  séquence tient la main, au slot ou parquée pendant cette application, auquel cas l'appelant passe par le store. */
export function confierALaSequenceDeLaFenetre({ pendingCascade: slot, suspendedCascades }: Pick<Jeu, 'pendingCascade' | 'suspendedCascades'>, suite: Suite): boolean {
  const f = fenetreInsertion;
  if (!f) return false;
  const parquee = suspendedCascades.slice(f.pile).pop();
  if (slot ? fenetrePour(slot, slot.purpose) !== f : parquee && !parquee.participants.some((x) => x.id === f.apres)) return false;
  f.bornes = fusionnerLesBornes(f.bornes ?? {}, { apresSequence: suite });
  return true;
}

/** L'id de l'étape en cours de validation (#5904), ou `null` hors fenêtre : sa suite se rend à son commit, rien
 *  ne lui est plus confié. */
export function idDeLEtapeEnValidation(): string | null {
  return fenetreInsertion?.apres ?? null;
}

/**
 * ID de la DERNIÈRE étape poussée pendant l'application en cours (#1508), ou `null` hors fenêtre. La
 * couture de continuation (`noyau/effets/suites.confierLaSuite`) confie sa suite à CELLE-LÀ : « la
 * dernière étape ouverte » est un fait de POUSSÉE, pas de position — depuis que les étapes s'insèrent,
 * la dernière du tableau peut être une étape ANTÉRIEURE d'un autre porteur.
 */
export function idDeLaDernierePoussee(): string | null {
  return fenetreInsertion?.dernier ?? null;
}

/** La séquence du pilote immédiat qui applique son étape, `undefined` hors de lui : le slot ne la porte pas. */
export const sequenceDuPiloteImmediat = (): PendingCascade['purpose'] | undefined => (fenetreInsertion?.immediat ? fenetreInsertion.purpose : undefined);

/** Ancre d'une réaction qui rejoint la séquence de l'étape ou du geste en cours. */
export function ancreDeLaCascade(s: Pick<Jeu, 'pendingCascade'>): PendingCascade['purpose'] | undefined {
  return fenetreInsertion?.purpose ?? s.pendingCascade?.purpose;
}

/** L'accueil d'une étape du monde : la séquence en cours, sinon celle de l'arène en bataille, sinon une séquence neuve. MyEdO/game#7138 */
export const accueilDuMonde = (s: Pick<Jeu, 'pendingCascade' | 'battle'>): PendingCascade['purpose'] =>
  ancreDeLaCascade(s) ?? (s.battle ? 'combat' : 'sequence');

/**
 * La FENÊTRE qui accueille une poussée, ou `null` si elle doit aller au STORE (#1508). DEUX formes
 * d'ancrage, parce que le tableau en cours de validation n'est pas toujours dans le slot :
 *  - la séquence du STORE porte l'étape courante (pilotes interactif et « Tout résoudre ») ;
 *  - le tableau est LOCAL au pilote immédiat (`runCascadeImmediate`) : rien à trouver dans le store, et
 *    c'est le `purpose` déclaré par ce pilote qui reconnaît sa propre séquence.
 * Hors de ces deux cas il n'y a pas d'ancre, et la poussée s'appende en FIN de séquence : les dés
 * ouverts HORS applier (`ouvrirChute` d'un effondrement de passerelle, d'une chute de selle), et une
 * poussée d'un AUTRE `purpose` faite pendant une application (elle ouvre sa propre séquence, elle
 * n'est la suite de personne).
 */
export function fenetrePour(same: PendingCascade | null, purpose: PendingCascade['purpose']): typeof fenetreInsertion {
  const f = fenetreInsertion;
  if (!f) return null;
  if (same?.participants.some((x) => x.id === f.apres)) return f;
  return f.purpose !== undefined && f.purpose === purpose ? f : null;
}

export function purposeDeLaCascadeEnCours(s: Pick<Jeu, 'pendingCascade'>): PendingCascade['purpose'] {
  return fenetreInsertion?.purpose ?? s.pendingCascade?.purpose ?? 'affichage';
}

/**
 * LE RANG D'UNE ÉTAPE À NAÎTRE (#1852) — DÉRIVATION UNIQUE du compteur de la séquence d'accueil,
 * partagée par l'APPEND (`pushStep`, patron `pushDie`) et par tout mint qui forge son id en amont
 * (`rollSeam.idDansLaSequence` : hôtes de combat, manches de poursuite/taverne, orientation…).
 *
 * FENÊTRE-AWARE : une étape mintée PENDANT l'application d'une autre (Critique, Assaut féroce `onHit`
 * → `resolveFreeAttacks` → `maybeOpenDefense`) naît dans la fenêtre d'insertion, dont le rang part de
 * `seqBase` — lire `pendingCascade.seq` y rendrait un rang PÉRIMÉ, donc un id déjà pris (collision).
 * `purpose` absent = « la séquence en place, quelle qu'elle soit » (sous-jeux à séquence unique) : celle du store, à défaut celle
 * que son pilote applique hors du store.
 */
export function compteurDeSequence(s: Pick<Jeu, 'pendingCascade'>, purpose?: PendingCascade['purpose']): number {
  const cur = s.pendingCascade;
  const same = cur && (purpose === undefined || cur.purpose === purpose) ? cur : null;
  const p = purpose ?? cur?.purpose ?? fenetreInsertion?.purpose;
  const fenetre = p ? fenetrePour(same, p) : null;
  if (fenetre) return fenetre.seqBase + fenetre.inseres.length;
  return same ? same.seq : 0;
}

/** Les `etapes`, la première depuis le rang `des` que `joindre` réunit à `neuve` remplacée par leur réunion ; `null` si aucune. */
export function jointe(etapes: readonly CascadeStep[], des: number, neuve: CascadeStep, joindre: (tenue: CascadeStep, neuve: CascadeStep) => CascadeStep | null): CascadeStep[] | null {
  for (let i = des; i < etapes.length; i++) {
    const reunie = joindre(etapes[i], neuve);
    if (reunie) return [...etapes.slice(0, i), reunie, ...etapes.slice(i + 1)];
  }
  return null;
}

/** Les `etapes`, celles à jouer depuis le rang `des` qui attendent la fin (`CascadeStep.attendLaFin`) derrière les autres, dans leur ordre. Une étape
 *  dont un dé est tombé garde son rang. */
export function enFinDeSequence(etapes: readonly CascadeStep[], des: number): CascadeStep[] {
  const entamee = etapes[des] && (!!etapes[des].result || !!etapes[des].participants?.some((r) => r.result));
  const tete = etapes.slice(0, entamee ? des + 1 : des), reste = etapes.slice(tete.length);
  return [...tete, ...reste.filter((e) => !e.attendLaFin), ...reste.filter((e) => e.attendLaFin)];
}

/**
 * INVARIANT DE POSSESSION D'UNE BANDE (#1262 V2 L4, verdict de palier) : une étape À RANGÉES DÉCLARE
 * à qui elle appartient — plus d'UN porteur ⇒ `groupOwner` (owner `'*'` : chaque siège voit la fenêtre
 * où se tient SA rangée) ; un SEUL porteur ⇒ `actorId` = ce porteur. Sans l'un des deux, l'arbitre
 * (`modalArbiter`, entrée `cascade`) rend `undefined`, donc la fenêtre au siège du monde (`siegeDe`) — et le siège du
 * porteur ne voit jamais sa rangée (`netOwnership.ownsLocal`).
 *
 * Les mints (`bandes.bandStep`, `buildBatchStep`) POSENT cette possession : la garde ne corrige
 * rien, elle FERME la forme — un montage manuscrit qui la perdrait n'entre pas dans une séquence.
 *
 * PORTÉE EXACTE, dite (garde de FORME : elle lit l'étape, jamais un call-site) — les DEUX portes
 * d'ENTRÉE d'étapes dans le slot, `startCascade` et `pushStep`. Ce qu'elle ne voit PAS :
 *  - une séquence RESTAURÉE d'une sauvegarde (`chargerLaSave`) écrit le slot en direct. La save
 *    chargée est toujours à `FORMAT_SAVE` (toute autre forme est refusée, `persistance/save.ts`) : ses bandes
 *    sont donc celles que les FABRIQUES du jeu ont mintées avant la sauvegarde ;
 *  - `runCascadeImmediate` bloqué sur un CHOIX sans défaut authoré : il installe `pendingCascade` en
 *    direct pour surfacer l'impasse (#351) — les étapes qu'il porte viennent de son appelant ;
 *  - les REMPLACEMENTS d'étape courante en vol : insertion de conséquence (`commitStep`), reminte du
 *    `cast` partagé (`combat/`) et du désengagement à deux joués (`combat/desengagement.ts`) — ils réécrivent
 *    une étape DÉJÀ entrée, sans repasser par une porte.
 * DEV : la violation THROW ; en PROD elle se journalise et la séquence s'ouvre (même politique).
 */
export function assertBandeDeclarePossession(steps: readonly CascadeStep[]): void {
  for (const st of steps) {
    const rows = st.participants;
    if (!rows?.length) continue;
    const porteurs = new Set(rows.map((r) => r.id)).size;
    if (st.groupOwner) continue;               // possession de GROUPE : toute forme
    if (porteurs <= 1 && st.actorId) continue; // porteur UNIQUE : nommé
    defautInterne(`[cascade] bande « ${st.id} » (${st.kind}) : ${porteurs} porteur${pluriel(porteurs)} et AUCUNE possession déclarée `
      + '(`groupOwner` au-delà d\'un porteur, `actorId` pour un seul) — la fenêtre échoirait au siège du monde, '
      + 'et le siège du porteur ne verrait jamais sa rangée.');
  }
}

/**
 * INVARIANT DE `dejaDites` (#1508) : le drapeau dit « ces lignes-là sont déjà au journal » — il DOIT
 * donc désigner des lignes. Sans conclusion à désigner, il ne dit plus rien : il COUPE le journal du
 * goulot pour une étape qui n'a rien écrit, et la conclusion disparaît des deux surfaces à la fois.
 * MÊME POLITIQUE que `assertBandeDeclarePossession` : DEV throw, PROD journalise et poursuit.
 */
export function assertDejaDitesPorteSesLignes(step: CascadeStep, lines: readonly RecapLine[]): void {
  if (lines.length) return;
  defautInterne(`[cascade] étape « ${step.id} » (${step.kind}) : « dejaDites » sans conclusion à désigner — `
    + 'le drapeau COUPE le journal du goulot, il ne remplace pas une conclusion absente '
    + '(applier qui a déjà écrit ses lignes : il les rend en `applique`).');
}

/**
 * INVARIANT D'IDENTITÉ D'ÉTAPE (#1298, #1852) : dans UNE séquence, deux étapes ne portent jamais le
 * même `id`. L'id est l'ADRESSE de l'étape — `jetRegler('cascade', 'choix')`, les grappes de dés
 * (`effets/ops.groupeDe`), les insertions de conséquence et la recette la visent par lui. Deux
 * étapes homonymes rendent la première in-adressable : c'est ainsi qu'une seconde DÉFENSE (attaque
 * gratuite) se glissait derrière la première sans que rien ne les distingue (#1852).
 *
 * PORTÉE EXACTE, dite : les DEUX portes d'entrée d'étapes dans le slot (`startCascade`, `pushStep`) —
 * ouverture, append au fragment en place, et collecte d'insertion. Elle ne voit NI une séquence
 * restaurée d'une sauvegarde, NI les remplacements d'étape en vol (mêmes exceptions que
 * `assertBandeDeclarePossession` ci-dessus, pour les mêmes raisons).
 *
 * Une porte qui appende N étapes de même nature dérive son id du COMPTEUR MONOTONE de la séquence
 * (`rollSeam.idDansLaSequence`, patron `pushDie`) — jamais de la longueur du tableau, qui recule à
 * chaque troncature.
 *
 * COUVERTURE : TOUTE collision, quel que soit le genre d'étape — un id est une ADRESSE, jamais un
 * porteur de donnée (le rang d'une manche vit sur `meta.round`, pas dans `pursuit-N`). En DEV elle
 * JETTE, en PROD elle se journalise et la séquence s'ouvre (politique de la possession de bande).
 */
export function assertIdsUniques(steps: readonly CascadeStep[], dejaLa: readonly CascadeStep[]): void {
  const vus = new Set(dejaLa.map((x) => x.id));
  for (const st of steps) {
    if (!vus.has(st.id)) { vus.add(st.id); continue; }
    defautInterne(`[cascade] étape « ${st.id} » (${st.kind}) : une étape de CE même id est déjà dans la `
      + 'séquence — l\'id est l\'adresse d\'une étape, deux homonymes en rendent une in-adressable '
      + '(dériver l\'id du compteur `seq` : `rollSeam.idDansLaSequence`, patron `pushDie`).');
  }
}
