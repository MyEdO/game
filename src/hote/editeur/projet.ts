import { collectionDuCatalogue, entreeDe } from '../../data/schemas/catalogue/catalogue';
import {
  fichesDePersonnage,
  HAUTEURS,
  heightAt,
  idDeLaSceneEditee,
  projetEdite,
  sceneEditee,
  apparencesCrenelables,
  terrainIds,
  tileAt,
  ZONE_VARIANTS,
  CAPS_DES_PONTS,
  typesDeNavire,
  vueDeLaScene,
} from '../../noyau/index';
import type { SessionDEdition } from '../../noyau/index';
import { t } from '../../i18n';
import { choix, ligne } from '../elements';
import type { Bouton, Choix } from '../elements';
import { boutonDEdition, presse } from './champs';
import type { ZonesDeLEditeur } from './zones';
import { couchesDeLaVue } from './pion';
import { refusDuPersonnage, refusDuNavire } from './formulaires';
import { options } from './options';
import { ligneDeLArete } from './selection';
import { ligneDeLaSelection } from './zonesDeScene';
import { zoneDuCalque } from './calques';

/** Les scènes du projet de la session `s` : chacune en liste, l'éditée pressée, qui s'édite à sa pression ; en ajouter
 *  une vide, dupliquer l'éditée, la retirer, refusé pour la seule scène du projet. */
function scenesDuProjet(s: SessionDEdition): (Choix | Bouton)[] {
  const { scenes } = projetEdite(s);
  const ici = idDeLaSceneEditee(s);
  return [
    choix('scenes', t('ecran.editeur.scenes', { n: scenes.length }), scenes.map((sc) => boutonDEdition(`scenes/${sc.id}`, sc.label || sc.id, { geste: 'scenes', quoi: 'aller', id: sc.id }, sc.id === ici)), 'liste'),
    boutonDEdition('scenes/ajouter', t('ecran.editeur.scenes.ajouter'), { geste: 'scenes', quoi: 'ajouter' }),
    boutonDEdition('scenes/dupliquer', t('ecran.editeur.scenes.dupliquer'), { geste: 'scenes', quoi: 'dupliquer' }),
    boutonDEdition('scenes/retirer', t('ecran.editeur.scenes.retirer'), { geste: 'scenes', quoi: 'retirer' }, false, scenes.length > 1 ? null : t('ecran.editeur.scenes.seule')),
  ];
}

/** Pourquoi la session `s` ne s'enregistre pas : son projet vient du jeu, un enregistrement est en cours, ou son
 *  projet édité est celui que le dépôt porte. */
export function refusDEnregistrer(s: SessionDEdition): string | null {
  if (!s.depot) return t('ecran.editeur.enregistrer.horsDuDepot');
  if (s.depot.enCours) return t('ecran.editeur.enregistrer.enCours');
  return projetEdite(s) === s.depot.enregistre ? t('ecran.editeur.rien.enregistrer') : null;
}

/**
 * @contrat Éditeur
 * La réponse porte `zones`, ci-dessus, et `couche`, la couche éditée. `surcouche.cases` porte les cases `{ x, y, z }`
 * que trace le geste en cours (`surcoucheDeLEdition`) : le rectangle tiré, ou les cases que le pinceau a couvertes,
 * puis le tracé de la volée, dont chaque case appuyée ou glissée bascule ; `surcouche.arete`, l'arête sélectionnée
 * (`areteDessinee`), `null` sans elle ; `surcouche.zones`, chaque zone de la couche éditée, déclencheurs, zones de
 * repos puis zones d'effet, `{ sorte, nom, cases, choisi }` (`declencheur`, `repos`, `piece` (`isRoomZone`) ou `zone` ;
 * son nom, l'id d'un déclencheur ou le libellé d'une zone d'effet ; ses cases `{ x, y, z }`, l'emprise d'une zone
 * d'effet (`sceneZoneTiles`) ; et si elle est sélectionnée), puis, à l'outil d'architecture, chaque partie du corps
 * actif et chacune de ses masses de toiture posées à la main (`partie`, `masse`, nommées de leur id), puis le défaut de
 * plan suivi, tant que la validation le relève (`defaut`, « Défaut », ses cases sur la couche éditée, `casesDuDefaut`,
 * choisi) ; `surcouche.poignee`, la case `{ x, y, z }` du coin sud-est du rectangle de la sélection sur la couche
 * éditée (`poigneeDeLaSelection`), `null` sans elle : l'appui de la sélection sur elle redimensionne la sélection au
 * glissé (`resizeSel`) ; `surcouche.zoneJouable`, les cases `{ x, y, z }` du bord de la zone jouable sur la couche
 * éditée, aucune sans elle ; `surcouche.reperes`, chaque entité puis chaque entrée de la couche éditée, `{ sorte, id, x, y,
 * z, nom, choisi }` (plusieurs peuvent tenir dans une case : deux décors calés, un objet posé sur une table ; l'hôte y
 * montre la plaque de la sélection et joint leurs noms) (`prop`, `personnage`, `heroStart` ou `entree`, son nom comme à
 * `editeur.pointee`, et si elle est sélectionnée). `aretes` porte les arêtes de la couche éditée hors des ponts des
 * navires (`aretesDeLaCouche`, chacune comme la méthode `aretes` la sert), `cotesDeMarches` les côtés des cases de
 * marches de la couche éditée (`cotesDeMarchesDeLaCouche`, chacun comme la méthode `aretes` le sert), rendues avec
 * `monde`, comme `coques`, les coques de la scène sous la forme de `corps.coques`, et `decors`, ses décors servis sous celle de `corps.decors` (section « Corps
 * d'un combattant »). `monde` porte le manifeste du volume du monde de
 * la vue de la scène éditée, les ponts de ses navires posés (`vueDeLaScene`), comme `monde.monde` (section « Monde ») ;
 * `morceaux`, source `edition`, en sert la géométrie. `retrait` porte le masque des couches au-dessus de la couche
 * éditée (`retraitDuMonde(scene, z)`, section « Monde »). Tous deux ne sont rendus qu'à l'ouverture, et sans geste en
 * cours quand la scène ou la couche a changé depuis le dernier rendu : jamais pendant un glissé, dont la surcouche
 * tient lieu. Le
 * geste « Enregistrer » rend `depot: { id, texte }`, le texte du projet édité (`projetEdite`), passé par la porte, en
 * forme dépôt (`texteAEnregistrer`) ; l'enregistrement est en cours jusqu'à son issue, et le projet écrit n'est tenu
 * pour enregistré qu'à l'issue réussie, qui oublie les calques des scènes retirées.
 *
 * Le calque de référence (#830, #5630) est une planche posée sur le plan édité pour la décalquer, un par couche de
 * chaque scène et un pour la carte du monde : une aide d'auteur que l'hôte garde chez lui, jamais une donnée du projet.
 * `calque` porte celui du plan ouvert, `null` sans lui, caché ou sur le plan d'un lieu (`CalqueAffiche`, ci-dessus).
 * Le geste « Charger une planche… » rend `planche: { image }`, le chemin où l'hôte écrit l'image que l'auteur choisit
 * (`cheminDeLaPlanche`), celui du plan ouvert à la demande ; le chargement est en cours jusqu'à son issue, qui pose le
 * calque neuf sur ce plan, même quitté entre-temps : l'image entière dans son cadre, sans déformation, son coin
 * haut-gauche au coin de la case 0, 0 d'une scène ou au coin haut-gauche de la carte, à 60 %. Pendant le calage, l'appui
 * du plan ouvert cale le calque au point touché (`caler`, `src/noyau/edition/calque.ts` ; `advanceCalibration`,
 * `src/noyau/edition/calage.ts`), le glissé et le relâché n'ouvrent aucun geste : deux points de l'image, chacun suivi
 * de son nœud, le coin de case le plus proche du point touché sur une scène, le point touché sur la carte ; au second
 * nœud, la similitude qui les y envoie, à angle nul sans la rotation, isotrope dans le cadre de la carte (`CADRE`).
 * Changer de couche, de document ou ouvrir le plan d'un lieu l'abandonne. Chaque geste qui change les calques rend
 * `memoire: { calques, oublier, deplacer }` (`memoireDesCalques`) : tous les calques de la campagne dans la forme que
 * l'hôte garde (`{ version, scenes, carte }`), les chemins des planches des calques retirés, et ceux des planches de la
 * scène renommée, `{ de, vers }`, le chemin quitté et le chemin pris ; l'ouverture le rend aussi quand elle a retiré
 * des calques d'un autre format.
 */
/** Les zones propres à la scène ouverte de la session `s`. Le terrain s'ouvre sur le premier terrain, ou garde celui de
 *  l'outil ; le navire, sur le premier type et le premier cap. Les couches et la case pointée se lisent sur la vue de
 *  la scène (`vueDeLaScene`), ses navires posés par leurs ponts. */
export function zonesDeLaScene(s: SessionDEdition): Partial<ZonesDeLEditeur> {
  const scene = sceneEditee(s);
  const terrain = s.outil.mode === 'terrain' ? s.outil.terrain : terrainIds(s.catalogue)[0];
  const outil = s.outil;
  const kindDeLOutil = (kind: 'prop' | 'personnage') => (outil.mode === 'entite' && outil.kind === kind ? outil.ref : undefined);
  const etages = couchesDeLaVue(s);
  const navires = typesDeNavire(s.catalogue);
  const typeDeNavire = (outil.mode === 'navire' ? navires.find(({ id }) => id === outil.ref) : undefined) ?? navires[0];
  const navire = typeDeNavire && { ref: typeDeNavire.id, cap: outil.mode === 'navire' ? outil.cap : CAPS_DES_PONTS[0] };
  const decor = kindDeLOutil('prop') ?? collectionDuCatalogue('props', s.catalogue)[0]?.id;
  const engin = outil.mode === 'emplacement' ? outil.trappingId : collectionDuCatalogue('siegeEngines', s.catalogue)[0]?.id;
  const fiche = kindDeLOutil('personnage') ?? fichesDePersonnage(s.catalogue)[0]?.id ?? null;
  const parapet = outil.mode === 'crenelage' ? outil.apparence : apparencesCrenelables(s.catalogue)[0]?.id;
  const outils = [
    boutonDEdition('outil/select', t('ecran.editeur.outil.select'), { geste: 'outil', outil: { mode: 'selection' } }, s.outil.mode === 'selection'),
    ...(terrain ? [boutonDEdition('outil/tile', t('ecran.editeur.outil.tile'), { geste: 'outil', outil: { mode: 'terrain', terrain } }, s.outil.mode === 'terrain')] : []),
    boutonDEdition('outil/height', t('ecran.editeur.outil.height'), { geste: 'outil', outil: { mode: 'hauteur', metres: HAUTEURS[0].metres } }, s.outil.mode === 'hauteur'),
    boutonDEdition('outil/wall', t('ecran.editeur.outil.wall'), { geste: 'outil', outil: { mode: 'arete', paint: 'wall' } }, s.outil.mode === 'arete'),
    boutonDEdition('outil/stair', t('ecran.editeur.outil.stair'), { geste: 'outil', outil: { mode: 'escalier', toZ: etages.find((z) => z > s.z) ?? s.z } }, s.outil.mode === 'escalier'),
    ...(parapet ? [boutonDEdition('outil/crenellated', t('ecran.editeur.outil.crenellated'), { geste: 'outil', outil: { mode: 'crenelage', apparence: parapet } }, s.outil.mode === 'crenelage')] : []),
    ...(decor ? [boutonDEdition('outil/prop', t('ecran.editeur.outil.prop'), { geste: 'outil', outil: { mode: 'entite', kind: 'prop', ref: decor } }, kindDeLOutil('prop') !== undefined)] : []),
    boutonDEdition('outil/personnage', t('ecran.editeur.outil.personnage'), { geste: 'outil', outil: { mode: 'entite', kind: 'personnage', ref: fiche } }, kindDeLOutil('personnage') !== undefined, refusDuPersonnage(s)),
    ...(navire ? [boutonDEdition('outil/navire', t('ecran.editeur.outil.navire'), { geste: 'outil', outil: { mode: 'navire', ...navire } }, outil.mode === 'navire', refusDuNavire(scene))] : []),
    ...(engin ? [boutonDEdition('outil/emplacement', t('ecran.editeur.outil.emplacement'), { geste: 'outil', outil: { mode: 'emplacement', trappingId: engin } }, outil.mode === 'emplacement')] : []),
    boutonDEdition('outil/heroStart', t('ecran.editeur.outil.heroStart'), { geste: 'outil', outil: { mode: 'entite', kind: 'heroStart' } }, s.outil.mode === 'entite' && s.outil.kind === 'heroStart'),
    boutonDEdition('outil/entry', t('ecran.editeur.outil.entry'), { geste: 'outil', outil: { mode: 'entree' } }, s.outil.mode === 'entree'),
    boutonDEdition('outil/architecture', t('ecran.editeur.outil.architecture'), { geste: 'outil', outil: { mode: 'architecture', action: 'selection' } }, outil.mode === 'architecture'),
    boutonDEdition('outil/zone', t('ecran.editeur.outil.zone'), { geste: 'outil', outil: { mode: 'zone', zone: outil.mode === 'zone' ? outil.zone : ZONE_VARIANTS[0] } }, outil.mode === 'zone'),
    boutonDEdition('outil/erase', t('ecran.editeur.outil.erase'), { geste: 'outil', outil: { mode: 'gomme' } }, s.outil.mode === 'gomme'),
  ];
  const couches = etages.map((z) => boutonDEdition(`couche/${z}`, t('ecran.editeur.couche', { z }), { geste: 'couche', z }, s.z === z));
  const p = s.pointee;
  const vue = vueDeLaScene(s);
  const terrainPointe = p ? tileAt(vue, p.x, p.y, p.z, s.catalogue) : '';
  return {
    'editeur.titre': [ligne('scene', scene.label || scene.id)],
    'editeur.scenes': scenesDuProjet(s),
    'editeur.outils': [choix('outils', t('ecran.editeur.outils'), outils)],
    'editeur.options': options(s),
    'editeur.couches': [
      choix('couches', t('ecran.editeur.couches'), couches),
      boutonDEdition('couche/ajouter', t('ecran.editeur.couche.ajouter'), { geste: 'ajouterCouche' }),
      boutonDEdition('couche/retirer', t('ecran.editeur.couche.retirer'), { geste: 'retirerCouche' }, false,
        s.z === 0 ? t('ecran.editeur.couche.rez') : scene.layers.some((l) => l.z === s.z) ? null : t('ecran.editeur.couche.ponts')),
    ],
    'editeur.presse': presse(s),
    'editeur.pointee': [
      ...(p ? [ligne('pointee', t('ecran.editeur.pointee', { x: p.x, y: p.y, z: p.z, terrain: entreeDe('terrains', terrainPointe || undefined, s.catalogue)?.label ?? terrainPointe, hauteur: heightAt(vue, p.x, p.y, p.z) }))] : []),
      ...ligneDeLArete(s),
      ...ligneDeLaSelection(s),
    ],
    'editeur.calque': zoneDuCalque(s),
  };
}
