/** Les corps que le pont compose sur les modèles servis : combattants, véhicules et coques de la scène. */
import { type CompositionSurLaBase, composerSurLaBase } from './composition';
import { type DecorServi, type SelectionDeDecors, decorsServis } from './decors';
import {
  type CoqueDeLaScene,
  type EmblemeResolu,
  type EmprisesDesCases,
  type JeuDuNoyau,
  type Scene,
  type StationDeNavire,
  type VehiculeDuCombattant,
  coquesDeLaScene,
  coquesEnVue,
  currentSeason,
  estPoseParSesPonts,
  herosPlaces,
  porteeDuCombattant,
  stationsDuNavire,
} from '../../../src/noyau';
import { type AmeliorationMontee, type ModelesDeLAtelier, type PosteMonte, ameliorationsMontees, emblemeMonte, noeudsCaches, postesMontes } from './atelier';
import type { TableDeClips } from '../asset/clips';
import { estObjet } from '../../../src/lib/objet.mjs';
import type { EtatDuPont } from './etat';
import type { Projection } from '../../../src/hote/projection';

/**
 * @contrat Corps d'un combattant
 * Les corps du combat (`VueDuPont.corps`). La vue compose chaque combattant dessiné (`combat.voisins.liste` en combat,
 * `exploration.heros` hors combat) sur la base servie par le dernier `modeles`, par `composerSurLaBase`
 * (`composition.ts`), comme `composer` compose une composition à l'atelier : les modèles servis sont un état du pont,
 * que l'atelier et le combat lisent, et aucun index de combat ne double celui de l'atelier (`corpsDe`, `pont.ts`).
 * `modeles` s'appelle avant ou après `demarrer` ; chaque vue suivante compose sur le dernier.
 */
export interface CorpsDuCombat {
  /**
   * `[sans-modeles]` avant tout `modeles` ; `[base-ambigue]` quand le dernier `modeles` sert zéro ou plusieurs bases
   * (le message les compte et les nomme) ; `null` sinon. Avec un refus, chaque combattant vaut `null`.
   */
  refus: string | null;
  /**
   * Par id de combattant dessiné (`combat.voisins.liste`, sinon `exploration.heros`), puis de héros placé qu'elle ne
   * dessine pas (`herosPlaces` : le groupe et toute réserve, candidats compris), que son portrait montre (`Portrait`,
   * `src/hote/elements.ts`, résolu par `combattantDeLEcran`) : `null` pour un combattant sans
   * portée ; sinon sa composition sur la base (`CompositionSurLaBase`, section « Composition d'un personnage ») et
   * `base`, l'id de cette base. Sa portée se compose sur la base par `composerSurLaBase` ; sous refus, il vaut `null`.
   */
  combattants: Record<string, (CompositionSurLaBase & { base: string }) | null>;
  /**
   * Par id de combattant dessiné : pour un combattant dessiné qui est un véhicule ou un engin, hors d'une coque de
   * `coques`, (`vehicule` de sa projection) dont le dernier `modeles` sert un élément `vehicule` de même `definition`
   * (`vehicules` de sa réponse, section « Atelier 3D »), son corps (`corpsDuVehicule`, `pont.ts`, que `vehicule`
   * compose aussi pour l'atelier) (`CorpsDuVehicule`, `CombattantProjete.vehicule`). Un véhicule n'a pas de base :
   * `refus` ne le touche pas (#2987). Une ligne de grappin y a de même le corps du décor de sa `creature`
   * (`corpsDeLObjet`, #6616), que l'hôte tourne vers son `lanceur`, une corde tendue entre eux.
   */
  vehicules: Record<string, CorpsDuVehicule>;
  /**
   * pour chaque coque que la scène porte et qui se montre par le monde, que le groupe voit (`coquesEnVue`,
   * `src/noyau/visionDuGroupe.ts` : un navire dont elle pose les ponts, #3686, ou une coque terrestre, #4471, en vue) et
   * dont le dernier `modeles` sert un élément `vehicule` de même `definition`, par l'id de son entité : sa pose
   * (`CoqueServie`).
   */
  coques: Record<string, CoqueServie>;
  /**
   * par type de décor (`props.json`) posé dans la scène dont le dernier `modeles` sert un élément `decor` de même
   * `cle.prop` (`decors` de sa réponse, section « Atelier 3D ») : ce modèle et ses poses, en la saison de l'horloge du
   * jeu (`currentSeason`), l'éditeur en aucune (`DecorServi`). Le pont choisit ensemble ces modèles et les surfaces
   * que le noyau compile pour leur seule prise. Un décor sans modèle reste peint par le volume.
   */
  decors: Record<string, DecorServi>;
}

/**
 * @contrat Corps d'un combattant
 * Une coque de la scène servie (#3686, #4471) : son corps et où se pose l'origine de son modèle (`CoqueDeLaScene`) ;
 * navire posé par ses ponts, où se tient l'occupant de chaque case de ses ponts que son modèle rogne
 * (`stationsDuNavire`, des `cases` du manifeste de son élément, #3767) et la mer que borde sa coque.
 */
export interface CoqueServie {
  /**
   * le corps de son véhicule (`corpsDuVehicule`, comme `vehicules[id]`, du véhicule de sa fiche,
   * `vehiculeDuCombattant`, à son cap, `taille` `reelle`).
   */
  corps: CorpsDuVehicule;
  /**
   * le point de la scène, en cases continues (la case centrée sur l'entier), sous l'origine de son modèle, à la
   * hauteur 0 de la scène : pour un navire, le centre de l'emprise de ses ponts, le repère du plan de ses ponts étant
   * celui du modèle (`pontsDeLaFiche.ts`) ; pour une coque terrestre, le centre de son empreinte.
   */
  centre: CoqueDeLaScene['centre'];
  /**
   * pour chaque case de ses ponts que son modèle rogne (`cases` du manifeste de l'élément, l'emprise libre de
   * chacune, #3767), la case et son étage (`x`, `y`, `z`) et `point`, le centre de cette emprise, en cases continues
   * (`stationsDuNavire`) : l'occupant de la case s'y tient (`Monde.lieu`, que pose `Monde.poser_les_stations`), à sa
   * place au centre de toute autre case. Navire posé par ses ponts seulement.
   */
  stations?: StationDeNavire[];
  /**
   * la clé `flottaison` des surfaces de la mer que borde sa coque (section « Monde »), l'id de son entité. Navire posé
   * par ses ponts seulement.
   */
  flottaison?: string;
}

/**
 * @contrat Corps d'un combattant
 * Le corps d'un véhicule servi (#2987), que le combat (`corpsDe`) et l'atelier (`vehicule`) composent tous deux
 * (`corpsDuVehicule`).
 */
export interface CorpsDuVehicule {
  /** l'id de cet élément, l'élément `vehicule` qui dessine sa fiche (`ModelesDeLAtelier.vehicules`). */
  element: string;
  /** le côté N des N×N cases qu'il couvre depuis sa case (coin nord-ouest). */
  empreinte: number;
  /** celle de sa projection. */
  taille: VehiculeDuCombattant['taille'];
  /** celui de sa projection. */
  cap: VehiculeDuCombattant['cap'];
  /** celle de sa projection (`VehiculeDuCombattant.palette`, résolue au noyau), vide sans couleur. */
  palette: Record<string, string>;
  /**
   * celui de sa projection si cet élément porte une surface `blason` (`emblemeMonte`, `atelier.ts`, la règle des
   * entrées de `montes`), absent sinon.
   */
  embleme?: EmblemeResolu;
  /**
   * les pièces montées à ses postes (`postesMontes`, `atelier.ts`) : chaque pièce de `postes` de sa projection dont le
   * dernier `modeles` sert un élément `vehicule` de même `definition`, à la position de son bord qui suit celles des
   * pièces précédentes de ce bord dans ses postes en vigueur (`postesEnVigueur`, `atelier.ts`) : `postes` du manifeste
   * de l'élément du véhicule (section « Atelier 3D »), chaque bord que nomme `selon.<amelioration>.postes` d'une
   * Amélioration de `ameliorations` de sa projection remplacé par les siens (MDG 12 l.364, Sabord), si ces postes
   * l'offrent ; chacune y porte `element`, l'id de son élément, `bord`, `position` et `palette`, celle du véhicule où
   * la palette de sa `teinte` colore (`findTeinteById`).
   */
  postes: PosteMonte[];
  /**
   * les pièces de ses Améliorations (`ameliorationsMontees`, `atelier.ts`) : pour chaque Amélioration de
   * `ameliorations` de sa projection dont le dernier `modeles` sert un élément `amelioration` de même
   * `cle.amelioration`, selon le `montage` de cet élément, une pièce à chacune des positions de `ancrages` de cette
   * Amélioration dans le manifeste du véhicule, ou une pièce à chaque position de `selon.<amelioration>.postes` de ce
   * manifeste, qui porte `poste` : son `bord`, `montre`, `ouvert` si une pièce de `postes` y est montée, `ferme` sinon,
   * et `cache`, l'autre (`ETATS_AU_POSTE`, `asset/element.ts`) ; chacune y porte `element` et `position`.
   */
  ameliorations: AmeliorationMontee[];
  /**
   * les noms des nœuds à cacher (`noeudsCaches`, `atelier.ts`) : pour chaque Amélioration que nomme le `selon` du
   * manifeste du véhicule ou celui d'une pièce de `ameliorations`, `sans-<amelioration>` si elle est dans
   * `ameliorations` de sa projection, `avec-<amelioration>` sinon (`noeudSelon`, `asset/element.ts`).
   */
  caches: string[];
  /** la table rôle → clip de cet élément (`clips` de son manifeste, `{}` sans clips). */
  clips: TableDeClips;
}

/**
 * @contrat Corps d'un combattant
 * Chaque combattant (`combat.actif`, `combat.voisins.liste` et `exploration.heros`) porte `vehicule`
 * (`vehiculeDuCombattant`, `src/noyau/apparence/combattant.ts`) : `null`, sauf pour une coque de `vehicles.json` ou un
 * engin de `siege-engines.json` (`findFicheDeVehicule`), qui y porte `definition`, l'id de sa fiche,
 * `empreinte`, le côté de son empreinte (`footprintN`), `taille`, `reelle` pour un engin, `empreinte` pour une coque,
 * dont la taille réelle à terre est le plateau de son pont (arbitrage du 2026-11-08, #2987), `cap`, son cap (`facing`
 * de l'état, `N` sans cap, comme au combat), `palette`, la couleur `#rrggbb` de chaque emplacement que colorent les couleurs de son apparence
 * d'auteur (`paletteDesCouleurs`), `postes`, la pièce de
 * chacun de ses postes à un bord (`postes` du combattant, MDG 12), dans leur ordre : `definition`, l'id de sa fiche
 * (`trappingId` de la pièce), `bord` (`FIRE_ARCS`) et `teinte`, celle de la pièce (`teinteDeLObjet`), `ameliorations`,
 * les ids des Améliorations de sa coque, celles de sa fiche puis celles installées (`hullNavalTraits`), sans ses Traits
 * (`kind` de `naval-traits.json`), et `embleme`, son emblème (`emblemeDe`, comme celui d'une portée ci-dessous), absent
 * sans emblème. Il porte aussi `portee`, ce qu'il porte (`porteeDuCombattant`, `src/noyau/apparence/combattant.ts`) :
 * une portée de composition, `null` quand son espèce n'a aucune race de rendu (la race d'apparence d'une espèce
 * jouable, `refChar`, sinon l'espèce si elle est une race de `raceAppearance.json`). Elle porte la tête de sa race ;
 * ses armes tenues, chacune à sa main (`prise`), puis rangées, chacune par ses apparences candidates
 * (`apparencesCandidates`), la première et, si elle est une variante, sa racine, sans les attaques naturelles ni les mains nues ; les
 * objets équipés qui revêtent des pièces (`piecesDeLObjet`) ; son armure : ses armures équipées, chacune par ses
 * localisations (`locs`), sinon les pièces que le profil de son porteur décrit par son Trait Armure
 * (`decritLeTraitArmure`, #6487), chacune par les localisations et le Groupe d'armure de son trapping, sinon, si son
 * armure de statbloc est portée (`armurePortee` de son apparence d'auteur, sinon de sa créature, #774 ; sans
 * déclaration, quand la matière lue de son Trait Armure n'est pas la peau), un objet par Groupe d'armure atteint,
 * couvrant les localisations dont les PA ont ce Groupe pour palier (`seuil` le plus haut atteint), de la `couche` la
 * plus haute à la plus basse ; chaque objet par le seul assembleur d'objet (`porteesDesObjets`), à sa teinte (`teinte` de l'arme ou de
 * l'objet, à défaut celle de son Groupe d'armure) ; puis la tenue et la coiffure de sa carrière et de son culte
 * (`tenueDeLaCarriere`, #3456, #5408), hors les pièces que masque la tenue (`sansLesPiecesMasquees`). Une pièce n'y est
 * portée qu'une fois, par le premier qui la revêt (sa pièce racine). Le couvre-chef de la tenue cède devant un objet de tête ou une armure portée à la tête.
 * Les mains s'attribuent en un seul lieu (`armesDuCombattant`,
 * `src/noyau/equipementDessine.ts`) : les mains explicites du set passent avant les armes sans main du statbloc, qui
 * prennent `main` puis `secondaire` ; un bouclier demande `secondaire` ; une arme à deux mains réserve les deux mains ; une attaque
 * naturelle ou les mains nues n'en réservent aucune ; le surplus est rangé, après les objets des sets non tenus, sans modifier les armes
 * persistées ni leurs règles de combat. Son emblème est celui de son apparence d'auteur (`EntityAppearance.embleme`,
 * une référence `{ id }` à un emblème de la garde-robe, que le schéma refuse inconnue ou d'une autre catégorie), sinon
 * celui de sa créature (`emblemeDe`). Son sexe est celui de son apparence, `M` par défaut : le corps neutre de la base,
 * clé `feminin` à 0. Sa `palette`, absente si aucune couleur ne colore un emplacement, est la couleur `#rrggbb`
 * de chaque emplacement que colorent les couleurs de sa race de rendu (`raceAppearance.json › couleurs`, une couleur
 * du nuancier par emplacement de palette, `couleursSchema`), chacune remplacée par celle de sa tenue, puis de sa
 * créature et de son apparence d'auteur (`EntityAppearance.couleurs`), résolues une fois au noyau
 * (`paletteDesCouleurs`). Une surface prend la palette de la teinte de l'objet qui l'apporte, sinon cette palette,
 * sinon garde la matière du modèle.
 */
/** Le corps du véhicule `vehicule` (`vehiculeDuCombattant`) sur les modèles servis `servis`, `null` si aucun élément
 *  `vehicule` de sa fiche n'est servi. Le combat (`corpsDe`) et l'atelier (`vehicule`) le composent tous deux ici. */
export function corpsDuVehicule(vehicule: VehiculeDuCombattant, servis: { manifestes: Record<string, unknown>; modeles: ModelesDeLAtelier }): CorpsDuVehicule | null {
  const element = servis.modeles.vehicules[vehicule.definition];
  if (!element) return null;
  const palette = { ...vehicule.palette };
  const manifeste = servis.manifestes[element];
  const postes = postesMontes(manifeste, vehicule.ameliorations, vehicule.postes, servis.modeles.vehicules, palette);
  const ameliorations = ameliorationsMontees(manifeste, vehicule.ameliorations, postes, servis.modeles.ameliorations, servis.manifestes);
  const caches = noeudsCaches(manifeste, vehicule.ameliorations, ameliorations, servis.manifestes);
  const clips = estObjet(manifeste) && estObjet(manifeste.clips) ? manifeste.clips as TableDeClips : {};
  return { element, empreinte: vehicule.empreinte, taille: vehicule.taille, cap: vehicule.cap, palette, ...emblemeMonte(vehicule.embleme, manifeste), postes, ameliorations, caches, clips };
}

/** Le corps de l'objet `creature` en combat, sans portée (une ligne de grappin, `grappins.ts`) : l'élément `decor` servi à son
 *  id, sur sa case, tel que bâti ; `null` si aucun n'est servi. MyEdO/game#6616 */
const corpsDeLObjet = (creature: string, servis: { modeles: ModelesDeLAtelier }): CorpsDuVehicule | null => {
  const element = servis.modeles.decors[creature];
  return element ? { element, empreinte: 1, taille: 'reelle', cap: 'S', palette: {}, postes: [], ameliorations: [], caches: [], clips: {} } : null;
};

/** Par id de son entité, chaque coque `coques` de `scene` dont un élément `vehicule` est servi (`CoqueServie`), un
 *  navire posé par ses ponts avec ses stations et sa flottaison : le jeu celles que le groupe voit (`coquesEnVue`),
 *  l'éditeur toutes (`coquesDeLaScene`). */
export const coquesServies = (pont: EtatDuPont, scene: Scene, coques: readonly CoqueDeLaScene[]): Record<string, CoqueServie> => Object.fromEntries(coques.flatMap(({ id, vehicule, centre }) => {
  const corps = pont.modeles && corpsDuVehicule(vehicule, pont.modeles);
  if (!pont.modeles || !corps) return [];
  if (!estPoseParSesPonts(scene, id)) return [[id, { corps, centre }]];
  const manifeste = pont.modeles.manifestes[corps.element];
  const emprises = estObjet(manifeste) && estObjet(manifeste.cases) ? manifeste.cases as EmprisesDesCases : {};
  return [[id, { corps, centre, stations: stationsDuNavire(scene, id, emprises), flottaison: id }]];
}));

/** Les corps des combattants dessinés de `projection`, puis des héros placés de `etat` (`herosPlaces` : le groupe et
 *  toute réserve, ce que `combattantDeLEcran` résout hors des dessinés) qu'elle ne dessine pas, chacun
 *  sa portée composée sur l'unique base servie, leurs véhicules servis, hors des coques que la scène montre par le
 *  monde, et ces coques servies. */
export const corpsDe = (pont: EtatDuPont, projection: Projection, etat: JeuDuNoyau, selection: SelectionDeDecors | null): CorpsDuCombat => {
  const { scene } = etat;
  const dessines = projection.combat?.voisins.liste ?? projection.exploration?.heros ?? [];
  const portees = [
    ...dessines.map(({ id, portee }) => ({ id, portee })),
    ...herosPlaces(etat).filter((h) => !dessines.some((d) => d.id === h.id)).map((h) => ({ id: h.id, portee: porteeDuCombattant(h, etat.catalogue) })),
  ];
  const coques = scene ? coquesDeLaScene(scene, etat.catalogue) : [];
  const bases = pont.modeles?.modeles.bases ?? [];
  const refus = !pont.modeles
    ? '[sans-modeles] aucun modeles appelé'
    : bases.length !== 1 ? `[base-ambigue] ${bases.length} base(s) servie(s)${bases.length ? ` (${bases.map((b) => b.id).join(', ')})` : ''}, une attendue` : null;
  const base = refus === null ? bases[0] : null;
  return {
    refus,
    combattants: Object.fromEntries(portees.map(({ id, portee }) => [id, base && portee ? { base: base.id, ...composerSurLaBase(base, pont.modeles!.manifestes, portee) } : null])),
    vehicules: Object.fromEntries(dessines.flatMap(({ id, vehicule, creature, portee }) => {
      const corps = pont.modeles && (vehicule ? !coques.some((n) => n.id === id) && corpsDuVehicule(vehicule, pont.modeles) : creature && !portee && corpsDeLObjet(creature, pont.modeles));
      return corps ? [[id, corps]] : [];
    })),
    coques: scene ? coquesServies(pont, scene, coquesEnVue(etat, scene)) : {},
    decors: scene && selection ? decorsServis(scene, selection, currentSeason(etat.gameTime, etat.catalogue), etat.catalogue) : {},
  };
};
