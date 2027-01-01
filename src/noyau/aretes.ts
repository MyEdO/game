/**
 * ARÊTES UTILISABLES — dériveur UNIQUE de ce qu'une ARÊTE de scène offre au joueur (#1687, lot 1b-1).
 *
 * Jumeau de `noyau/monde/usable.ts` (lot 2) pour les arêtes : là où `actionsDe` dérive les actions d'une
 * ENTITÉ, `aretesUtilisables` dérive les gestes portés par les arêtes — franchir une porte, grimper,
 * sauter en bas, enjamber. Une capacité N+1 = une fonction interne et une ligne de `PRIORITE_ARETES`.
 *
 * PUR et FEUILLE : aucune lecture de store, aucune géométrie d'écran, aucun libellé en dur (`t()`/`MsgKey`).
 * Le CONTEXTE (brouillard, contrôleur, couche active) est FOURNI par l'appelant.
 *
 * PORTEUR UNIQUE : toutes les capacités reçoivent le MÊME mobile (`ContexteAretes.controleur`). L'unité du porteur est
 * le contrat : deux capacités qui répondraient à deux mobiles différents offriraient deux gestes sur la même arête.
 *
 * BROUILLARD — porte et dénivelés ne bâtissent pas leur clé de visibilité de la même façon (`portal.from.z ?? portal.z`
 * contre la couche active). `AreteUtilisable.z` porte l'INDEX de couche, qui sert à la clé et au brouillard ;
 * l'élévation d'écran se lit chez l'hôte.
 *
 * PORTES : les accès du CONTRÔLEUR, `portalsForParty(scene, controleur)` (`roomPortals.ts`) — la même
 * réponse que la navigation d'exploration (`exploreNav.ts`) ; aucun contrôleur, aucun accès.
 */
import { t, type MsgKey } from '../i18n';
import { escaladeDuPas } from './monde/escalade';
import { heightAt, edgeOf, isWalkable, type Scene, type WallSide } from './monde/scene';
import { memoByRefDeps } from './monde/sceneMemo';
import { aretesA, cleArete } from './monde/wallIndex';
import { mouvementDeLEnjambee, mouvementDEscalade, planFranchissement, type CorpsQuiTombe } from './fallMove';
import { echelleDe, estContinue, type Echelle } from '../geometry/grid';
import { DIR8_DELTA, DIR8_ORDER } from '../geometry/dir8';
import { portalsForParty, type RoomPortal } from './monde/roomPortals';
import type { Pt } from './monde/path';
import { catalogueDu } from '../engine/catalogueDu';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import type { PlayerText } from '../i18n/playerText';

/** Ce qu'une arête OFFRE. Identité STABLE (le libellé est de l'affichage). */
export type CapaciteArete = 'chute' | 'enjamber' | 'escalade' | 'porte';

/** Les capacités d'arête qui DÉPLACENT le mobile, que joue `franchirLArete`, de l'ancrage à la case d'en face
 *  (`caseOpposee`). */
export const GESTES_DEPLACANTS = ['escalade', 'chute', 'enjamber'] as const satisfies readonly CapaciteArete[];
export type GesteDeplacant = (typeof GESTES_DEPLACANTS)[number];

export const estDeplacant = (c: CapaciteArete): c is GesteDeplacant => (GESTES_DEPLACANTS as readonly CapaciteArete[]).includes(c);

/**
 * ORDRE des capacités, du plus fort au plus faible. Il est ÉCRIT ici et nulle part ailleurs : ni l'ordre de peinture
 * ni l'ordre d'un `if` ne le disent. L'ordre de la liste rendue par `aretesUtilisables` EST cet ordre. Sur une MÊME
 * arête, il départage les familles : un geste déplaçant (`GESTES_DEPLACANTS`) masque la porte. Les gestes déplaçants
 * d'une arête se rendent tous, au choix du joueur : du haut d'une escalade, la chute et l'escalade. `enjamber` suit
 * `chute` : les deux sortent du MÊME plan (`planFranchissement`), exclusifs sur une arête.
 */
export const PRIORITE_ARETES: readonly CapaciteArete[] = ['chute', 'enjamber', 'escalade', 'porte'];


/** Une arête et le geste qu'elle offre au contrôleur. */
export interface AreteUtilisable {
  /** Clé canonique de l'arête (`wallIndex.cleArete`) — l'identité qui départage les capacités. */
  cle: string;
  x: number;
  y: number;
  side: WallSide;
  z: number;
  capacite: CapaciteArete;
  /** La case QUE LE GESTE VISE, et le pied de sa géométrie d'écran : `from` du portail, case du mobile
   *  pour un dénivelé. TOUJOURS posée : une arête sans case à viser n'est pas une offre, et tous les
   *  dériveurs la construisent avant de rendre l'offre. */
  ancrage: Pt;
  /** Le point d'en face au déplacement libre, où l'arête n'est pas de la grille. */
  vers?: Pt;
  /** Texte JOUEUR déjà résolu. */
  libelle: PlayerText;
  /** Accès de pièce que le geste FRANCHIT (ouvrir la porte, marcher jusqu'à `to`), pour la capacité `porte` : la clé
   *  d'arête dit OÙ, ce champ dit avec QUOI le geste s'exécute (`kind` et `to` ne se retrouvent pas depuis l'arête). */
  portail?: RoomPortal;
}

/** Tout ce que le dériveur lit — aucun store, aucune dimension d'écran. */
export interface ContexteAretes {
  scene: Scene;
  catalogue?: Catalogue;
  /** Cases éclaircies, clés `x,y,z` (brouillard de guerre). */
  visible: ReadonlySet<string>;
  /** Case du mobile qui joue les gestes (groupe hors combat, mobile du tour en combat), `null` sans mobile — le MÊME
   *  porteur pour toutes les capacités. */
  controleur: Pt | null;
  /** Le corps de ce mobile, un homme par défaut. */
  corps?: CorpsQuiTombe;
  activeZ: number;
}

const CARDINAUX: ReadonlyArray<readonly [number, number]> = [[1, 0], [-1, 0], [0, 1], [0, -1]];

/** Les deux cases que sépare l'arête (x, y, side) — l'ordre est celui des overlays. */
const cotes = (x: number, y: number, side: WallSide): [Pt, Pt] => [
  { x, y },
  side === 'E' ? { x: x + 1, y } : { x, y: y - 1 },
];

const vue = (visible: ReadonlySet<string>, a: Pt, b: Pt, z: number): boolean =>
  visible.has(`${a.x},${a.y},${z}`) || visible.has(`${b.x},${b.y},${z}`);

/**
 * La case D'EN FACE, vue depuis l'ancrage, à la couche de l'arête : la case que vise le pas du geste (grimper vers elle,
 * sauter vers elle), l'argument de `franchirLArete`. Son arrivée, le geste la relit : l'escalade par `escaladeDuPas`, la
 * chute et l'enjambée par `planFranchissement`. Dérivée des deux cases que l'arête sépare (`cotes`) plutôt que portée en
 * champ de plus, qui dirait deux fois la même géométrie. TOUJOURS définie : tous les dériveurs ancrent sur l'un des
 * deux côtés de l'arête (case de départ du portail, case du mobile) — un ancrage qui ne
 * la borde pas est une invariante VIOLÉE, qui LÈVE en se nommant au lieu de rendre un `null` qu'un
 * appelant avalerait en silence.
 */
export function caseOpposee(arete: Pick<AreteUtilisable, 'ancrage' | 'x' | 'y' | 'side' | 'z' | 'cle' | 'vers'>): Pt {
  if (arete.vers) return arete.vers;
  const de = arete.ancrage;
  const [c1, c2] = cotes(arete.x, arete.y, arete.side);
  const memeCase = (c: Pt) => c.x === de.x && c.y === de.y;
  const vers = memeCase(c1) ? c2 : memeCase(c2) ? c1 : null;
  if (!vers) {
    throw new Error(`caseOpposee : l'ancrage (${de.x},${de.y}) ne borde pas l'arête ${arete.cle}`);
  }
  return { x: vers.x, y: vers.y, z: arete.z };
}

/**
 * Libellé JOUEUR d'un accès de pièce — SOURCE UNIQUE, celle que le peintre affiche en `aria-label` et
 * en `<title>` : sept formes selon la nature de l'accès et le sens du franchissement.
 */
export const libellePortail = (portal: RoomPortal): PlayerText =>
  (portal.verrous ? t('arete.porteVerrouillee') : portal.kind === 'door-closed'
    ? portal.exterior ? t('arete.porteExterieureFermee') : t('arete.porteFermee')
    : portal.exterior
      ? portal.fromZoneId === null ? t('arete.entreeInterieure') : t('arete.sortieExterieure')
      : portal.kind === 'door-open'
        ? t('arete.porteOuverte')
        : t('arete.passage'));

/** PORTES : accès du contrôleur, de la couche active, dont une extrémité est éclaircie. */
function portes(ctx: ContexteAretes): AreteUtilisable[] {
  if (!ctx.controleur) return [];
  const out: AreteUtilisable[] = [];
  for (const p of portalsForParty(ctx.scene, ctx.controleur, catalogueDu(ctx))) {
    if (p.z !== ctx.activeZ) continue;
    const cle = (pt: Pt) => `${pt.x},${pt.y},${pt.z ?? p.z}`;
    if (!ctx.visible.has(cle(p.from)) && !ctx.visible.has(cle(p.to))) continue;
    out.push({
      cle: cleArete(p.edge.x, p.edge.y, p.edge.side, p.z),
      x: p.edge.x, y: p.edge.y, side: p.edge.side, z: p.z,
      capacite: 'porte',
      ancrage: { ...p.from, z: p.z },
      libelle: libellePortail(p),
      portail: p,
    });
  }
  return out;
}

/** Un dénivelé du mobile, hors brouillard : l'arête qu'il lui offre sans son texte, la clé de message qui le dit
 *  et ses variables. */
interface Denivele {
  arete: Omit<AreteUtilisable, 'libelle'>;
  libelle: MsgKey;
  vars?: Record<string, number>;
}

/** Au déplacement libre, la chute que chacun des huit caps offre du bord le plus proche, à une unité au plus. LDB 15 l.82 */
const chutesEnLibre = (scene: Scene, de: Pt & { z: number }, cat: Catalogue, corps?: CorpsQuiTombe): Denivele[] => DIR8_ORDER.flatMap((cap) => {
  const { gx, gy } = DIR8_DELTA[cap], l = Math.hypot(gx, gy);
  for (const d of [0.25, 0.5, 0.75, 1]) {
    const vers = { x: de.x + gx * d / l, y: de.y + gy * d / l, z: de.z }, plan = planFranchissement(scene, de, vers, cat, corps);
    if (plan.kind === 'fall') return [{ arete: { cle: `${de.x},${de.y},${de.z}|${cap}`, x: de.x, y: de.y, side: 'N', z: de.z, capacite: 'chute', ancrage: de, vers }, libelle: 'arete.sauterEnBas', vars: { m: Math.round(plan.metres) } }];
    if (plan.kind === 'none' && plan.raison === 'muree') return [];
  }
  return [];
});

/**
 * Les DÉNIVELÉS du mobile posé en (x, y, z), hors brouillard. FRANCHISSEMENTS : ses quatre cardinaux, sondés par
 * `planFranchissement` — un plan `fall` (dénivelé descendant, arête franchissable comprise) donne une CHUTE, un plan
 * `enjamber` (arête franchissable de plain-pied) une ENJAMBÉE, et le pas qui s'escalade (`escaladeDuPas`) une ESCALADE,
 * le texte disant le sens du dénivelé jusqu'à son arrivée. Au déplacement libre, ses seules chutes (`chutesEnLibre`).
 */
function denivelesDuMobile(scene: Scene, x: number, y: number, z: number, cat: Catalogue, corps?: CorpsQuiTombe): Denivele[] {
  if (scene.deplacement === 'libre') return chutesEnLibre(scene, { x, y, z }, cat, corps);
  const offre = (e: { x: number; y: number; side: WallSide }, capacite: CapaciteArete, libelle: MsgKey, vars?: Record<string, number>): Denivele => ({
    arete: { cle: cleArete(e.x, e.y, e.side, z), x: e.x, y: e.y, side: e.side, z, capacite, ancrage: { x, y, z } },
    libelle,
    vars,
  });
  const out: Denivele[] = [];
  for (const [dx, dy] of CARDINAUX) {
    const e = edgeOf(x, y, x + dx, y + dy);
    if (!e) continue;
    const plan = planFranchissement(scene, { x, y, z }, { x: x + dx, y: y + dy, z }, cat);
    if (plan.kind === 'fall') out.push(offre(e, 'chute', 'arete.sauterEnBas', { m: Math.round(plan.metres) }));
    if (plan.kind === 'enjamber') out.push(offre(e, 'enjamber', aretesA(scene, e.x, e.y, e.side, z).some((w) => w.window) ? 'arete.enjamberFenetre' : 'arete.enjamber'));
    const arrivee = escaladeDuPas(scene, { x, y, z }, { x: x + dx, y: y + dy }, cat)?.arrivee;
    if (arrivee) out.push(offre(e, 'escalade', heightAt(scene, arrivee.x, arrivee.y, arrivee.z ?? 0) > heightAt(scene, x, y, z) ? 'arete.escalader' : 'arete.descendreEnEscalade'));
  }
  return out;
}

const denivelesParCase = memoByRefDeps<Scene, Map<string, readonly Denivele[]>>();

/** Les dénivelés du mobile posé en (x, y, z) (`denivelesDuMobile`) : ils ne tiennent qu'à la scène, au catalogue, à sa
 *  case et à son `corps`, et se calculent une fois pour chacun. */
function denivelesDe(scene: Scene, x: number, y: number, z: number, cat: Catalogue, corps?: CorpsQuiTombe): readonly Denivele[] {
  const parCase = denivelesParCase(scene, [cat], () => new Map());
  const k = `${x},${y},${z}|${corps?.size ?? ''}|${corps?.footprint ?? ''}`;
  let deniveles = parCase.get(k);
  if (!deniveles) parCase.set(k, (deniveles = denivelesDuMobile(scene, x, y, z, cat, corps)));
  return deniveles;
}

const casesADeniveleParCouche = memoByRefDeps<Scene, Map<number, readonly { x: number; y: number }[]>>();

/** Les cases de la couche `z` de `scene` où un mobile peut se tenir (`isWalkable`) et d'où il a un dénivelé
 *  (`denivelesDe`), rangée par rangée ; aucune au déplacement libre. Calculées une fois par scène et par couche. */
export function casesADenivele(scene: Scene, z: number, cat: Catalogue = catalogueDuProcessus()): readonly { x: number; y: number }[] {
  const parCouche = casesADeniveleParCouche(scene, [cat], () => new Map());
  let cases = parCouche.get(z);
  if (scene.deplacement === 'libre') return [];
  if (!cases) {
    const { w, h } = scene.dimensions;
    const trouvees: { x: number; y: number }[] = [];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (isWalkable(scene, x, y, z, undefined, cat) && denivelesDe(scene, x, y, z, cat).length) trouvees.push({ x, y });
    parCouche.set(z, (cases = trouvees));
  }
  return cases;
}

/** Un franchissement que le geste `franchirLArete` joue depuis la case `de` : ses arguments `vers` et `geste`, la case
 *  d'arrivée et le Mouvement (cases) qu'il coûte à un mobile sans Trait de grimpe (LDB 15 l.55). */
export interface Franchissement {
  de: Pt;
  vers: Pt;
  geste: 'escalade' | 'enjamber';
  arrivee: Pt;
  mouvement: number;
  /** Une paroi : le Test prend l'Action, pas le Mouvement. LDB 15 l.57 */
  parAction?: true;
}

const franchissementsParScene = memoByRefDeps<Scene, Map<string, readonly Franchissement[]>>();

/** Les franchissements de `scene` qu'un mobile mène de lui-même, d'une case où il se tient (`casesADenivele`) : enjamber
 *  et escalader, chacun un geste que le pas offre (`capacitesDuPas`). La chute ouvre la chaîne des déclarations de ses tombants (`gesteDArete`, LDB 15 l.82). `echelle` : celle de la Marche de son
 *  Mouvement (`echelleDeMarche`, `mount.ts`). Calculés une fois par scène et par échelle. PUR. */
export function franchissementsDeLaScene(scene: Scene, cat: Catalogue = catalogueDuProcessus(), echelle: Echelle = echelleDe(scene)): readonly Franchissement[] {
  const parEchelle = franchissementsParScene(scene, [cat], () => new Map());
  const cle = estContinue(echelle) ? `continue|${echelle.metresParUnite}` : `cases|${echelle}`;
  const connus = parEchelle.get(cle);
  if (connus) return connus;
  const trouves = scene.layers.flatMap(({ z }) => casesADenivele(scene, z, cat).flatMap(({ x, y }) =>
    denivelesDe(scene, x, y, z, cat).flatMap(({ arete }): Franchissement[] => {
      const de = { x, y, z };
      const vers = caseOpposee(arete);
      if (!capacitesDuPas(scene, de, vers, cat).some((geste) => geste === arete.capacite)) return [];
      const escalade = arete.capacite === 'escalade' ? escaladeDuPas(scene, de, vers, cat) : undefined;
      if (escalade) return [{ de, vers, geste: 'escalade', arrivee: escalade.arrivee, mouvement: mouvementDEscalade(scene, de, escalade.arrivee, echelle), ...(escalade.seg.climb?.kind === 'surface' ? { parAction: true as const } : {}) }];
      const plan = arete.capacite === 'enjamber' ? planFranchissement(scene, de, vers, cat) : null;
      return plan?.kind === 'enjamber' ? [{ de, vers, geste: 'enjamber', arrivee: { ...plan.to, z: plan.to.z ?? z }, mouvement: mouvementDeLEnjambee(plan.allege, echelle) }] : [];
    })));
  parEchelle.set(cle, trouves);
  return trouves;
}

/** DÉNIVELÉS de capacité `capacite` : ceux du contrôleur posé sur la couche active (`denivelesDe`) dont une des
 *  deux cases est éclaircie. */
const deniveles = (capacite: CapaciteArete) => ({ scene, catalogue, visible, controleur, corps, activeZ }: ContexteAretes): AreteUtilisable[] =>
  !controleur || (controleur.z ?? 0) !== activeZ
    ? []
    : denivelesDe(scene, controleur.x, controleur.y, activeZ, catalogueDu({ catalogue }), corps)
      .filter(({ arete }) => arete.capacite === capacite && (!!arete.vers || vue(visible, ...cotes(arete.x, arete.y, arete.side), activeZ)))
      .map(({ arete, libelle, vars }) => ({ ...arete, ancrage: { ...arete.ancrage }, libelle: t(libelle, vars) }));

const DERIVEURS: Readonly<Record<CapaciteArete, (ctx: ContexteAretes) => AreteUtilisable[]>> = {
  chute: deniveles('chute'),
  enjamber: deniveles('enjamber'),
  escalade: deniveles('escalade'),
  porte: portes,
};

/**
 * Les arêtes utilisables du contexte, DANS L'ORDRE DE PRIORITÉ (`PRIORITE_ARETES`) : sur une arête qui porte des
 * capacités de familles différentes, la plus forte masque les autres ; les gestes déplaçants d'une arête sortent tous
 * (`estDeplacant`). `capacites` borne la dérivation à celles qu'il nomme.
 */
export function aretesUtilisables(ctx: ContexteAretes, capacites: readonly CapaciteArete[] = PRIORITE_ARETES): AreteUtilisable[] {
  const out: AreteUtilisable[] = [];
  /** Clé d'arête → la capacité qui l'a prise est-elle déplaçante ? */
  const prises = new Map<string, boolean>();
  for (const capacite of PRIORITE_ARETES) {
    if (!capacites.includes(capacite)) continue;
    for (const arete of DERIVEURS[capacite](ctx)) {
      const prise = prises.get(arete.cle);
      if (prise !== undefined && !(prise && estDeplacant(capacite))) continue;
      prises.set(arete.cle, estDeplacant(capacite));
      out.push(arete);
    }
  }
  return out;
}

/** Les gestes déplaçants de l'arête que franchit le pas `de` → `vers` (case cardinale d'en face), tels que le dériveur
 *  les rend au mobile posé en `de`, à sa couche, sans brouillard, dans l'ordre de priorité ; vide sans arête qui en
 *  offre. Au déplacement libre, la chute de ce `corps` d'un bord vers n'importe quel point (`planFranchissement`). */
export function capacitesDuPas(scene: Scene, de: Pt, vers: Pt, cat: Catalogue = catalogueDuProcessus(), corps?: CorpsQuiTombe): GesteDeplacant[] {
  if (scene.deplacement === 'libre') return planFranchissement(scene, de, vers, cat, corps).kind === 'fall' ? ['chute'] : [];
  const z = de.z ?? 0;
  const ctx: ContexteAretes = { scene, catalogue: cat, visible: new Set([`${de.x},${de.y},${z}`]), controleur: { ...de, z }, activeZ: z };
  const borde = (p: Pt, q: Pt) => p.x === de.x && p.y === de.y && q.x === vers.x && q.y === vers.y;
  return aretesUtilisables(ctx, GESTES_DEPLACANTS).flatMap((a) => {
    const [c1, c2] = cotes(a.x, a.y, a.side);
    return estDeplacant(a.capacite) && (borde(c1, c2) || borde(c2, c1)) ? [a.capacite] : [];
  });
}
