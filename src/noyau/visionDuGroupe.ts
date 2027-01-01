/**
 * CE QUE LE GROUPE CONNAÎT (#3950) : les lecteurs de la loi de visibilité (`visibilityOf`, `src/noyau/visibility.ts`)
 * sur la vue du groupe (`computeStateVisible`) et la mémoire de carte de la scène (`explored`). Ils disent ce qui se
 * MONTRE : un combattant en vue, une entité connue, une coque montrée par le monde, un nom, le masque du monde et les
 * personnes déjà vues (#4017).
 */
import type { Combatant } from '../engine/types';
import type { Visibility } from '../data/schemas/ambiance.types';
import { accueilDuGroupe } from './accueil';
import { nomDeLAidant } from './entreprises';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { catalogueDu } from '../engine/catalogueDu';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { refLabel } from '../data/schemas/catalogue/libelles';
import { dataLabel } from '../data/schemas/dataLabel';
import { hash32AuMillieme } from '../lib/hash';
import { estVivante, possessionLabel } from '../engine/possession';
import { apercoit } from '../engine/perception';
import { cargaisonExposeeDe } from '../engine/navalTraits';
import { passifsAvecLesTraits } from '../engine/trauma';
import { isInanimate, isStructure, structureFaceCells } from '../engine/structures';
import { enBase64 } from '../lib/base64';
import { t } from '../i18n';
import type { NomDeDonnee, PlayerText } from '../i18n/playerText';
import type { EtatDeJeu, Jeu, EtatObserve } from './etat';
import { combatGeomOfList } from './mount';
import { objetsInapercus } from '../engine/items/inventaire';
import { inBattleId, porteurParId, possessionEnJeu, surLeTerrain } from './monde/combatants';
import { pointsDuCorps } from './monde/footprint';
import { pieceInvisible } from './monde/shipPostes';
import { abordsDeLaPart, discTiles, losBlockingTiles, zonesEnJeu, type PartDeZone, type PoseDeZone } from './monde/zones';
import { dansLaZoneJouable, wallOnSight, type Scene, type SceneEntity } from './monde/scene';
import { memoByRefDeps } from './monde/sceneMemo';
import { casesDuDecor, decorsEnCaseEtage } from './monde/decorIndex';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import { nomDEntite, pnjDeSceneHorsRencontre } from './monde/sceneNpc';
import { presetDuNarratif } from './monde/resolveursDuNarratif';
import { caseDansGrille } from './monde/opacite';
import { spaceCellKey } from './monde/volume/architectureVisibility';
import { resolveNappes } from './monde/volume/toits';
import { visibilityOf } from './visibility';
import { RAYON_DE_L_OEIL_M } from './monde/relief';
import { coquesDeLaScene, estPoseParSesPonts, type CoqueDeLaScene } from './planDeNavire';
import { garanti } from '../lib/garanti';
import { computeStateVisible, duCampDuGroupe, yeuxDe, yeuxDuGroupe, type VisionInput } from './visionState';
import { sourceDeLaGraine } from './rollSeam';
import { estDuBord } from './registresDuBord';
import { collecteDeLaFiche } from '../engine/fichesFigees';

/** La tranche d'état que lisent les lecteurs : les entrées de la vue du groupe et la mémoire de carte. */
export type EntreesDeLaConnaissance = VisionInput & Pick<EtatDeJeu, 'explored'>;

/** Ce qui dit les présents d'une scène : la vue du groupe, les fiches de ses PNJ et l'accueil qu'elle fait. */
type EtatDesPresents = EntreesDeLaConnaissance & Parameters<typeof pnjDeSceneHorsRencontre>[0] & Parameters<typeof accueilDuGroupe>[0];

/** L'état d'une case (clé `x,y,z`) pour le groupe. */
type Connaissance = (cle: string) => Visibility;

const RIEN_N_EST_CONNU: Connaissance = () => 'unknown';

const connaissanceDeLaScene = memoByRefDeps<Scene, Connaissance>();

/** Le lecteur de ce que le groupe connaît de la scène de `etat` : chaque case vue, explorée ou inconnue
 *  (`visibilityOf`), retenu sur l'identité de l'ensemble vu et de la liste explorée de la scène. Une case de la grille
 *  hors de la zone jouable (`dansLaZoneJouable`), comme toute case d'un champ où deux bandes s'affrontent
 *  (`Rencontre.adversaire`), est un paysage connu : au moins explorée, vue quand la vue l'atteint.
 *  Une case sous un décor opaque a l'état du pied de ce décor (`etatDuPied`). Au déplacement libre, tout lieu est connu : seuls les corps se cachent. */
export function connaissanceDuGroupe(etat: EntreesDeLaConnaissance): Connaissance {
  const { scene } = etat;
  if (!scene) return RIEN_N_EST_CONNU;
  const vu = computeStateVisible(etat);
  if (scene.deplacement === 'libre') return (cle) => (vu.has(cle) ? 'visible' : 'explored');
  const explorees = etat.explored[scene.id];
  const cat = etat.catalogue ?? catalogueDuProcessus();
  return connaissanceDeLaScene(scene, [vu, explorees, cat], () => {
    const memoire = new Set(explorees), champDeBataille = scene.encounters.some((e) => e.adversaire);
    const parLaVue: Connaissance = (cle) => {
      const v = visibilityOf(cle, vu, memoire);
      if (v !== 'unknown') return v;
      const [x, y] = cle.split(',').map(Number);
      return caseDansGrille(scene.dimensions, x, y) && (champDeBataille || !dansLaZoneJouable(scene, x, y)) ? 'explored' : v;
    };
    return (cle) => {
      const v = parLaVue(cle);
      if (v === 'visible') return v;
      const [x, y, z = 0] = cle.split(',').map(Number);
      const opaque = decorsEnCaseEtage(scene, x, y, z, cat).find((e) => entreeDe('props', e.decor?.id, cat)?.opaque);
      return opaque ? etatDuPied(z, casesDuDecor(scene, opaque, cat), parLaVue) : v;
    };
  });
}

/** Le groupe voit-il sur `etat` un corps à la case `c` (`x`, `y`, sa couche `z`, 0 sans elle), à son altitude (0 : au sol). LDB 85 l.437 */
export function caseEnVue(etat: EntreesDeLaConnaissance, c: PoseDeZone['centre']): boolean {
  return computeStateVisible(etat, c.altitude).has(spaceCellKey(c.x, c.y, c.z ?? 0));
}

/** Le corps de `c` parmi les combattants de `etat`, ancré en `ancre`, est-il sur une case vue : les faces de l'arête
 *  d'une structure de siège (`structureFaceCells`), qui ne se déplace pas et ne lit donc aucun ancrage ; sinon
 *  l'empreinte de sa géométrie de combat (`combatGeomOfList`) posée en `ancre`, à défaut à sa position. */
export function corpsEnVue(etat: EntreesDeLaConnaissance, c: Combatant, ancre?: { x: number; y: number; z?: number }): boolean {
  if (isStructure(c)) {
    const z = c.structureEdge?.z ?? 0;
    return structureFaceCells(c).some((f) => caseEnVue(etat, { x: f.x, y: f.y, z }));
  }
  const corps = combatGeomOfList(etat.battle?.combatants ?? [], c);
  const pos = ancre ?? corps.pos;
  return !!pos && pointsDuCorps(etat.scene, corps, pos, etat.catalogue ?? catalogueDuProcessus()).some((p) => caseEnVue(etat, { ...p, altitude: c.altitude }));
}

/** L'un des yeux du groupe (`yeuxDuGroupe`), à défaut l'un des siens, aperçoit-il `c` (`apercoit`) ; vrai hors combat. */
function apercuDuGroupe(etat: EntreesDeLaConnaissance, c: Combatant, comme: Parameters<typeof apercoit>[3]): boolean {
  const cat = etat.catalogue ?? catalogueDuProcessus();
  if (!etat.battle) return true;
  const yeux = yeuxDuGroupe(etat, cat).flatMap((x) => yeuxDe(etat, x, cat));
  return (yeux.length ? yeux : etat.battle.combatants.filter((x) => duCampDuGroupe(etat, x))).some((x) => apercoit(x, c, cat, comme));
}

/** Les formes de l'op `inapercu` sous lesquelles un corps se tient à la carte. */
const FORMES_VUES = ['invisible', 'tapi', 'leurre'] as const;
export type FormeInapercue = (typeof FORMES_VUES)[number];
const estUneFormeVue = (forme: string): forme is FormeInapercue => (FORMES_VUES as readonly string[]).includes(forme);

/** Ce que le groupe sait de ce qui cache `c` (op `inapercu`) : sa forme, `null` s'il n'est pas caché ou que nul du groupe ne
 *  l'a percé. */
export function formeInapercue(etat: EntreesDeLaConnaissance, c: Combatant): FormeInapercue | null {
  const passifs = [...passifsAvecLesTraits(c, etat.catalogue ?? catalogueDuProcessus()), ...(c.passifsProjetes ?? [])].map(({ op }) => op);
  if (passifs.some((o) => o.op === 'revele') || !(duCampDuGroupe(etat, c) || apercuDuGroupe(etat, c, 'adversaire'))) return null;
  return passifs.flatMap((o) => (o.op === 'inapercu' && o.objet === undefined && !o.groupes && estUneFormeVue(o.forme) ? [o.forme] : []))[0] ?? null;
}

/** `c` est-il en vue du groupe : tout combattant l'est sans héros au groupe (`party` vide, la partie dérivée d'une
 *  rencontre du tour, plan `docs/plans/2026-12-03-tour-de-campagne.md` § 3.16), et un navire posé par ses ponts, qui est
 *  le plateau (`coquesEnVue`) ; sinon du camp du groupe (`duCampDuGroupe`), ou son corps (`corpsEnVue`), hors une pièce que sa rune cache (`pieceInvisible`). */
export function combattantEnVue(etat: EntreesDeLaConnaissance, c: Combatant): boolean {
  return etat.party?.length === 0 || estPoseParSesPonts(etat.scene, c.id, etat.catalogue ?? catalogueDuProcessus())
    || duCampDuGroupe(etat, c) || (!pieceInvisible(c, etat.catalogue ?? catalogueDuProcessus()) && corpsEnVue(etat, c) && apercuDuGroupe(etat, c, 'corps'));
}

/** Le porteur `id` est-il en vue : un combattant du champ (`inBattleId`) l'est par `combattantEnVue`, tout autre
 *  porteur l'est. */
export function porteurEnVue(etat: Pick<Jeu, 'battle'> & EntreesDeLaConnaissance, id: string): boolean {
  const c = inBattleId(etat.battle, id);
  return !c || combattantEnVue(etat, c);
}

/** Le lecteur des cases de zone que le groupe voit sur `etat` : une case vue (`caseEnVue`), ou d'une zone qui coupe la
 *  vue (`blocksLoS`, en `x,y` comme `fumeeSurLeRayon`) montrée entière dès que le groupe en voit le bord : l'une de ses cases,
 *  ou l'une des huit voisines de même couche (`discTiles`) de l'une d'elles qu'aucune arête opaque n'en sépare
 *  (`wallOnSight`). Au déplacement libre, une forme se montre dès que le groupe en voit les abords (`abordsDeLaPart`). */
export function caseDeZoneEnVue(etat: Pick<Jeu, 'battle'> & EntreesDeLaConnaissance): (c: PartDeZone) => boolean {
  const { scene } = etat;
  if (scene?.deplacement === 'libre') return (c) => abordsDeLaPart(c, RAYON_DE_L_OEIL_M).some((p) => caseEnVue(etat, { ...p, altitude: c.altitude }));
  const cat = etat.catalogue ?? catalogueDuProcessus();
  const bordVu = (t: PartDeZone) => !!scene && discTiles(t, 1, t.z).some((v) => caseEnVue(etat, { ...v, altitude: t.altitude }) && !wallOnSight(scene, v, t, t.z ?? 0, undefined, cat));
  const montrees = new Set(zonesEnJeu(etat).map((z) => losBlockingTiles([z], null)).filter((parts) => parts.some(bordVu)).flatMap((parts) => parts.map((t) => `${t.x},${t.y},${t.altitude ?? 0}`)));
  return (c) => caseEnVue(etat, c) || montrees.has(`${c.x},${c.y},${c.altitude ?? 0}`);
}

/** Une entité posée en embuscade (`combat.hiddenUntilCombat`). */
export const enEmbuscade = (e: Pick<SceneEntity, 'combat'>): boolean => !!e.combat?.hiddenUntilCombat;

/** Le décor `e`, ou l'objet au sol qu'il montre, est-il fondu dans l'ombre par un effet d'un acteur en jeu (`objetsInapercus`) : nul ne le voit, ne le
 *  touche ni ne le ramasse. VDM 51 l.292-296 */
export const decorInapercu = (s: Partial<Pick<VisionInput, 'battle' | 'party' | 'catalogue'>>, e: Pick<SceneEntity, 'id' | 'kind'>): boolean =>
  e.kind === 'prop' && surLeTerrain(s).some((c) => collecteDeLaFiche(c, 'objetsInapercus', s.catalogue ?? catalogueDuProcessus(), () => [...objetsInapercus(c)]).includes(e.id));

/** L'entité `e` est-elle connue du groupe : jamais en embuscade ni inaperçue (`decorInapercu`) ; un navire posé par ses ponts, qui est le plateau,
 *  toujours ; un `personnage` sur une case vue, toute autre entité sur une case vue ou explorée. */
export function entiteConnue(etat: EntreesDeLaConnaissance, e: SceneEntity): boolean {
  if (enEmbuscade(e) || decorInapercu(etat, e)) return false;
  if (estPoseParSesPonts(etat.scene, e.id, etat.catalogue ?? catalogueDuProcessus())) return true;
  const v = connaissanceDuGroupe(etat)(spaceCellKey(e.pos.x, e.pos.y, e.z ?? 0));
  return e.kind === 'personnage' ? v === 'visible' : v !== 'unknown';
}

/** Les coques que `scene` montre par le monde (`coquesDeLaScene`) que le groupe voit : un navire posé par ses ponts,
 *  qui est le plateau, toujours ; une coque terrestre par son combattant en vue (`combattantEnVue`) au combat, sinon
 *  connue (`entiteConnue`), jamais en embuscade. */
export function coquesEnVue(etat: Pick<Jeu, 'battle'> & EntreesDeLaConnaissance, scene: Scene): CoqueDeLaScene[] {
  const cat = etat.catalogue ?? catalogueDuProcessus();
  return coquesDeLaScene(scene, cat).filter(({ id }) => {
    if (estPoseParSesPonts(scene, id, cat)) return true;
    const c = inBattleId(etat.battle, id);
    return c ? combattantEnVue(etat, c) : entiteConnue(etat, garanti(scene.entities.find((e) => e.id === id), id, 'entité de coque'));
  });
}

/** Le nom du porteur que le groupe voit. */
export function nomObserve(c: Combatant): NomDeDonnee {
  // eslint-disable-next-line murs/marques -- #4017 #6853 : minteur de `NomDeDonnee` pour un combattant que le groupe voit.
  return c.label as NomDeDonnee;
}

/** L'entité `id` de la scène que le groupe connaît (`entiteConnue`). */
const entiteEnVue = (etat: EntreesDeLaConnaissance, id: string): SceneEntity | undefined =>
  etat.scene?.entities.find((e) => e.id === id && entiteConnue(etat, e));

/** Le PNJ de la scène `id` hors rencontre (`pnjDeSceneHorsRencontre`) que le groupe connaît (`entiteEnVue`), sous l'accueil fait au groupe. */
export function pnjDeSceneEnVue(etat: EtatDesPresents, id: string): Combatant | undefined {
  return entiteEnVue(etat, id) && pnjDeSceneHorsRencontre(etat, id, accueilDuGroupe(etat));
}

/** Les PNJ de la scène hors rencontre que le groupe connaît (`pnjDeSceneEnVue`). */
export const pnjsEnVue = (etat: EtatDesPresents): Combatant[] =>
  (etat.scene?.entities ?? []).flatMap((e) => (e.kind === 'personnage' && pnjDeSceneEnVue(etat, e.id)) || []);

/** Les présents que le groupe connaît : les combattants au combat, sinon le groupe et les PNJ en vue de la scène (`pnjsEnVue`). */
export const presentsConnus = (etat: EtatDesPresents): readonly Combatant[] =>
  (etat.battle ? etat.battle.combatants : [...etat.party, ...pnjsEnVue(etat).filter((c) => !etat.party.some((h) => h.id === c.id))]);

/** Le nom du porteur `id` tel que le groupe le connaît : son `label` s'il est en vue (`porteurEnVue`), sinon le nom
 *  neutre `vision.horsDeVue` ; sans porteur, celui de l'employé d'une Entreprise (`nomDeLAidant`) ou de l'entité de la scène qu'il connaît (`nomDEntite`), sinon `null`.
 *  Une bête ou un serviteur possédé se nomme par le registre (`possessionLabel`), jamais par sa projection : `projeterLaBete` nomme sa
 *  bête en la projetant. Le nommeur du jeu le lit pendant qu'une fiche se bâtit : aucune fiche ne s'y bâtit. #7465 */
export function nomEnVue(etat: Jeu & Partial<CatalogueDeLaPartie>, id: string): NomDeDonnee | null {
  // eslint-disable-next-line murs/marques -- #4017 #6853 : minteur de `NomDeDonnee` — le nom neutre de qui est hors de vue.
  if (!porteurEnVue(etat, id)) return t('vision.horsDeVue') as NomDeDonnee;
  const p = possessionEnJeu(etat, id);
  if (p && estVivante(p)) return dataLabel(possessionLabel(p, catalogueDu(etat)));
  const c = porteurParId(etat, id);
  if (c) return nomObserve(c);
  const employe = nomDeLAidant(etat, id);
  if (employe) return employe;
  const entite = entiteEnVue(etat, id);
  // eslint-disable-next-line murs/marques -- #4017 #6853 : minteur de `NomDeDonnee` — l'entité de la scène que le groupe connaît.
  return (entite && nomDEntite(entite, presetDuNarratif(etat.campaignNarratif), sourceDeLaGraine, catalogueDu(etat)) as NomDeDonnee) || null;
}

/** Le nom du membre `h` de la compagnie du groupe : `nomEnVue`, sinon, en réserve, son nom (`nomObserve`).
 *  MyEdO/game#5251 */
export const nomDuMembre = (etat: Jeu, h: Combatant): PlayerText => nomEnVue(etat, h.id) ?? nomObserve(h);

/** Les faces du dé qui tranche entre les `victimes` d'un tir, chacune à son nom en vue ; la `coque` y est sa Cargaison. MDG 68 l.20 */
export const facesDesVictimes = (etat: Jeu & Partial<CatalogueDeLaPartie>, victimes: readonly Combatant[], coque?: Combatant): string => {
  const cat = catalogueDu(etat), lieu = coque && cargaisonExposeeDe(coque, cat)?.localisation;
  return victimes.map((c, i) => `${i + 1} : ${lieu && c.id === coque.id ? refLabel('localisationsDeCoque', lieu, undefined, cat) : nomEnVue(etat, c.id)}`).join(', ');
};

type EtatDesPersonnesVues = EntreesDeLaConnaissance & Pick<EtatObserve, 'personnesVues' | 'campaignNarratif'>;

function memoireDesPersonnes(etat: Pick<EtatDesPersonnesVues, 'scene' | 'personnesVues'>): Record<string, PlayerText> | undefined {
  const { scene, personnesVues } = etat;
  return scene && Object.prototype.hasOwnProperty.call(personnesVues, scene.id) ? personnesVues[scene.id] : undefined;
}

/** Le groupe a-t-il déjà observé cette personne sur cette scène (#4017) ? */
export function personneDejaVue(etat: Pick<EtatDesPersonnesVues, 'scene' | 'personnesVues'>, id: string): boolean {
  const noms = memoireDesPersonnes(etat);
  return !!noms && Object.prototype.hasOwnProperty.call(noms, id);
}

/** Le dernier nom d'une personne observée sur cette scène (#4017). */
export function nomDejaVu(etat: Pick<EtatDesPersonnesVues, 'scene' | 'personnesVues'>, id: string): PlayerText | undefined {
  return personneDejaVue(etat, id) ? memoireDesPersonnes(etat)![id] : undefined;
}

/** Les textes que lit qui connaît `connus` et non `inconnus` : le nom neutre `vision.horsDeVue` pour chaque nom qu'aucun connu
 *  ne porte, et ceux de `autres`. PUR. */
export function sansLesNoms(inconnus: readonly { label: string }[], connus: readonly { label: string }[], autres: Iterable<readonly [string, string]> = []): ReadonlyMap<string, string> {
  const [tus, lus] = [inconnus, connus].map((l) => l.map((c) => c.label));
  return new Map([...tus.filter((nom) => !lus.includes(nom)).map((nom) => [nom, t('vision.horsDeVue')] as const), ...autres]);
}

/** `valeur` pour un lecteur, dans ses listes et ses objets : chaque chaîne remplacée par celle que lui donne `textes`, et les
 *  entrées dont la clé est un des ids `tus` retirées. PUR. MyEdO/game#6358 */
export function pourLeLecteur<T>(valeur: T, textes: ReadonlyMap<string, string>, tus: ReadonlySet<string> = new Set()): T {
  if (typeof valeur === 'string') return (textes.get(valeur) ?? valeur) as T;
  if (Array.isArray(valeur)) return valeur.map((v: unknown) => pourLeLecteur(v, textes, tus)) as T;
  if (valeur === null || typeof valeur !== 'object' || Object.getPrototypeOf(valeur) !== Object.prototype) return valeur;
  return Object.fromEntries(Object.entries(valeur).flatMap(([cle, v]) => (tus.has(cle) ? [] : [[cle, pourLeLecteur(v, textes, tus)]]))) as T;
}

/** Les personnes vues sur cette écriture, hors des gens du bord, jointes à la mémoire de la scène (#4017). */
export function memoriserLesPersonnesVues(etat: EtatDesPersonnesVues): EtatDeJeu['personnesVues'] | undefined {
  const { scene, battle, personnesVues } = etat;
  if (!scene) return undefined;
  const anciensNoms = memoireDesPersonnes(etat);
  const observations: [string, PlayerText][] = [];
  const noter = (id: string, nom: PlayerText) => {
    if (anciensNoms?.[id] !== nom && !estDuBord(id)) observations.push([id, nom]);
  };
  if (battle) {
    for (const c of battle.combatants) {
      if (!isInanimate(c) && combattantEnVue(etat, c)) noter(c.id, nomObserve(c));
    }
  } else {
    const presetDe = presetDuNarratif(etat.campaignNarratif);
    const cat = etat.catalogue ?? catalogueDuProcessus();
    for (const e of scene.entities) {
      if (e.kind !== 'personnage' || !entiteConnue(etat, e)) continue;
      const nom = nomDEntite(e, presetDe, sourceDeLaGraine, cat);
      if (nom !== undefined) noter(e.id, dataLabel(nom));
    }
  }
  return observations.length
    ? { ...personnesVues, [scene.id]: { ...anciensNoms, ...Object.fromEntries(observations) } }
    : undefined;
}

/** L'octet d'une case au masque de la vision. */
const OCTET: Record<Visibility, number> = { unknown: 0, explored: 128, visible: 255 };

/**
 * La vision du monde (`visionDuMonde`) : ce que le groupe connaît de chaque case de la scène.
 */
export interface VisionDuMonde {
  /** en base64, deux suites de plans de `h` rangées de `w` octets, un plan par couche dans l'ordre de
   *  `scene.layers`, un octet par case, 0 inconnue, 128 explorée, 255 vue. D'abord le plan `sol` de chaque couche :
   *  la couche d'indice `i` aux rangées `i·h` à `i·h + h − 1`, l'état de chaque case. Puis, `n` étant le nombre de
   *  couches, le plan `toit` de chaque couche, aux rangées `(n + i)·h` à `(n + i)·h + h − 1`, celui que lit une
   *  nappe de toit ou une couronne : sur l'emprise d'une nappe de cette couche, l'état de son pied (`etatDuPied`),
   *  ailleurs celui du plan `sol`. */
  masque: string;
  /** `w`, les cases d'une rangée. */
  largeur: number;
  /** `2 × h` × le nombre de couches : les plans `sol`, puis les plans `toit`. */
  rangees: number;
  /** `h`, les rangées d'un plan. */
  rangeesParPlan: number;
  /** la part de lumière de chaque état (`ambiance.fogTint`). */
  teintes: Record<Visibility, number>;
}

/** Un état dont la scène est posée. */
type AvecScene = EntreesDeLaConnaissance & { scene: Scene };

const masqueDeLaScene = memoByRefDeps<Scene, { masque: string; cle: string }>();

const retenir = (octets: Uint8Array) => ({ masque: enBase64(octets), cle: hash32AuMillieme(octets).toString(36) });

/** Le masque de la vision de la scène de `etat` et son empreinte, retenus sur l'identité de l'ensemble vu et de la
 *  liste explorée de la scène, ainsi que du catalogue qui donne le plancher de ses nappes. Tout se voit au déplacement
 *  libre, où seuls les corps se cachent (`connaissanceDuGroupe`). */
function masqueDe(etat: AvecScene, cat: Catalogue): { masque: string; cle: string } {
  const { scene } = etat;
  return masqueDeLaScene(scene, [computeStateVisible(etat), etat.explored[scene.id], cat], () => {
    const { w, h } = scene.dimensions;
    const n = scene.layers.length;
    const octets = new Uint8Array(2 * n * h * w);
    if (scene.deplacement === 'libre') return retenir(octets.fill(OCTET.visible));
    const connue = connaissanceDuGroupe(etat);
    scene.layers.forEach(({ z }, i) => {
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) octets[(i * h + y) * w + x] = OCTET[connue(spaceCellKey(x, y, z))];
    });
    octets.copyWithin(n * h * w, 0, n * h * w);
    const toits = new Map<number, number>();
    for (const { z, cells } of resolveNappes(scene, cat).values()) {
      const i = scene.layers.findIndex((l) => l.z === z);
      if (i < 0) continue;
      const octet = OCTET[etatDuPied(z, cells, connue)];
      for (const key of cells) {
        const [x, y] = key.split(',').map(Number);
        if (!caseDansGrille(scene.dimensions, x, y)) continue;
        const rang = ((n + i) * h + y) * w + x;
        toits.set(rang, Math.max(toits.get(rang) ?? 0, octet));
      }
    }
    for (const [rang, octet] of toits) octets[rang] = octet;
    return retenir(octets);
  });
}

/** La vision du monde de la scène de `etat` (`VisionDuMonde`). PUR. */
export function visionDuMonde(etat: AvecScene): VisionDuMonde {
  const { w, h } = etat.scene.dimensions;
  const cat = etat.catalogue ?? catalogueDuProcessus();
  return { masque: masqueDe(etat, cat).masque, largeur: w, rangees: 2 * h * etat.scene.layers.length, rangeesParPlan: h, teintes: cat['ambiance.json'].fogTint };
}

/** L'état du PIED d'une masse de niveau `z` et d'emprise `cells` (#950) : le meilleur des cases de son emprise élargie
 *  d'1 (on voit un bâtiment quand on voit le sol à son pied, l'intérieur restant derrière ses murs), aux niveaux 0 à
 *  `z`. */
function etatDuPied(z: number, cells: ReadonlySet<string>, connue: (cle: string) => Visibility): Visibility {
  let explore = false;
  for (const key of cells) {
    const [x, y] = key.split(',').map(Number);
    for (let dy = -1; dy <= 1; dy++)
      for (let dx = -1; dx <= 1; dx++)
        for (let lvl = 0; lvl <= z; lvl++) {
          const etat = connue(spaceCellKey(x + dx, y + dy, lvl));
          if (etat === 'visible') return 'visible';
          explore ||= etat === 'explored';
        }
  }
  return explore ? 'explored' : 'unknown';
}
