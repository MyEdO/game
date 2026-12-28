import { collectionDuCatalogue } from '../../data/schemas/catalogue/catalogue';
import type { Id } from '../../data/schemas/grammaire/ref';
import { GENRES_DU_TERRAIN, LISTES_DU_TERRAIN } from '../../data/schemas/grammaire/terrain';
import { libelleDeValeur } from '../../data/schemas/grammaire/meta';
import { environnementDeSceneSchema } from '../../data/schemas/grammaire/valeurs/enums';
import { choixDeLaFeuilleDId } from '../../data/schemas/catalogue/choix';
import { matieresDuCatalogue } from '../../data/schemas/catalogue/matieres';
import {
  entiteDeLaSelection,
  idDeLaSceneEditee,
  projetEdite,
  sceneEditee,
  AMBIANCES,
  ENVIRONNEMENTS,
  QUALITES_DE_REPOS,
  PARTS_RELIEF,
  lightLevels,
  reposDeScene,
  sceneMetresPerTile,
  sameSel,
  ECRITURES_DES_PORTEURS,
  accesDe,
  porteurDeLaSel,
  porteurDuProjet,
  refusDeRetrait,
  allMusicDefs,
  ciblesDAncreDeBataille,
  groupesDuLieu,
  couchagesAuChoix,
  couchagesDeLaScene,
  idsDuBatiment,
  integritesDeLieu,
} from '../../noyau/index';
import type { GesteDEdition, PatchDeScene, Scene, SessionDEdition, SorteDePorteur } from '../../noyau/index';
import { t } from '../../i18n';
import { choix, ligne } from '../elements';
import type { Bouton, Choix, Formulaire, Ligne } from '../elements';
import { dessine } from '../formulaire';
import { entreeDeLaSelection } from './selection';
import { zonesLues, inspecteurDeZone, LIEUX } from './zonesDeScene';
import { inspecteurDEntite, inspecteurDEntree } from './pion';
import { inspecteurDeLaLogique, boutonsDesCouchages } from './logique';
import { inspecteurDArchitecture, reglette, choixDeCouverture, PAS_DE_PENTE, PAS_D_ETAGE } from './architecture';
import { inspecteurDArete } from './arete';
import { boutonDEdition, formulaireDuPorteur } from './champs';
import { inspecteurDeLaCarte } from './carte';
import type { Pas } from './architecture';
import { formulaireDuNom, formulaireDeLIdentifiant, formulaireAUnChamp, couverture, listeDIds, identifiantsDesElements } from './formulaires';

/** L'inspecteur de la sélection de la session `s` (`editeur.inspecteur`) : de l'entité, de l'entrée, de la zone, d'un
 *  autre porteur de formulaire du projet (`inspecteurDeLaLogique`), d'un ouvrage d'architecture ou de l'arête
 *  sélectionnée ; sans elle, celui du porteur singulier du document ouvert (`porteurDeLaSel`), le sien propre quand
 *  sa sorte en a un (`propres` : de la scène, `inspecteurDeScene` ; de la carte du monde, `inspecteurDeLaCarte`), sinon
 *  son formulaire tiré du schéma (`formulaireDuPorteur`), puis, quand sa sorte se retire par la table (la carte du
 *  monde), le bouton qui le retire du projet, refusé avec sa raison (`refusDeRetrait`) ; rien sans lui. Chaque
 *  inspecteur propre s'appelle par son nom dans la table : la fermeture d'appels de la garde #841 le suit depuis
 *  `editer`. `retraitDuPorteurLogique` inclut le bouton de retrait du porteur entier dans l'inspecteur de la zone Logique ;
 *  `branches` ne rend que les éléments sous ces préfixes d'id (`dessine`). */
export function inspecteurDeLaSession(
  s: SessionDEdition,
  { retraitDuPorteurLogique = true, branches }: { retraitDuPorteurLogique?: boolean; branches?: readonly string[] } = {},
): (Choix | Ligne | Bouton | Formulaire)[] {
  const scene = sceneEditee(s);
  const ent = entiteDeLaSelection(scene, s.sel);
  const entree = entreeDeLaSelection(s);
  const zone = zonesLues(scene).find((z) => sameSel(z.sel, s.sel));
  const porteur = porteurDeLaSel(s.sel, s.document, idDeLaSceneEditee(s));
  const donnee = porteur && porteurDuProjet(accesDe(porteur.sorte), projetEdite(s), idDeLaSceneEditee(s), porteur.id)?.donnee;
  if (ent) return inspecteurDEntite(s, ent, branches);
  if (entree) return inspecteurDEntree(s, entree);
  if (zone) return inspecteurDeZone(s, zone, branches);
  if (s.sel && porteur && donnee) return inspecteurDeLaLogique(s, porteur.sorte, donnee, retraitDuPorteurLogique, branches);
  const architecture = inspecteurDArchitecture(s);
  if (architecture.length) return architecture;
  if (s.sel) return inspecteurDArete(s);
  if (!porteur || !donnee) return [];
  const retrait = ECRITURES_DES_PORTEURS[porteur.sorte].retirer && dessine(branches, `${porteur.sorte}/retirer`)
    ? [boutonDEdition(`${porteur.sorte}/retirer`, t('ecran.editeur.singulier.retirer'), { geste: 'supprimer' }, false, refusDeRetrait(s))] : [];
  const propres: { readonly [S in SorteDePorteur]?: () => (Choix | Ligne | Bouton | Formulaire)[] } = { scene: () => inspecteurDeScene(s, branches), carte: () => inspecteurDeLaCarte(s, branches) };
  return [...(propres[porteur.sorte]?.() ?? formulaireDuPorteur(s, porteur, donnee, branches)), ...retrait];
}

/** Les pas des réglettes de la grille, en cases, de l'échelle, en mètres par case, et du nord, en degrés. */
const PAS_DE_GRILLE: Pas = { pas: 1, unite: '', min: 5, max: Infinity };
const PAS_D_ECHELLE: Pas = { pas: 1, unite: ' m', min: 1, max: Infinity };
const PAS_DU_NORD: Pas = { pas: 15, unite: '°', min: 0, max: 345 };

/** Le plafond de la scène `scene`, si elle dit son Intégrité : déjà tombé ou non. LSS 38 l.102-104 */
const effondrementDeLaScene = ({ integrite }: Scene): Bouton[] => {
  if (!integrite) return [];
  const { effondre, ...debout } = integrite;
  const sur: PatchDeScene = { scalaires: { integrite: effondre ? debout : { ...debout, effondre: true } } };
  return [boutonDEdition('scene/effondre', t('ecran.editeur.scene.effondre'), { geste: 'scene', patch: sur }, !!effondre)];
};

/** Les pistes de la musique de la scène `scene`, chacune en liste : automatique, le silence ou chaque piste du
 *  registre (`allMusicDefs`), la courante pressée. */
const musiqueDeLaScene = (scene: Scene): Choix[] => (['ambient', 'combat'] as const).map((piste) => {
  const v = scene.music?.[piste];
  const sur = (id?: string | null): GesteDEdition => ({ geste: 'scene', patch: { musique: { piste, ...(id === undefined ? {} : { id }) } } });
  return choix(`scene/musique/${piste}`, t(`ecran.editeur.scene.musique.${piste}`), [
    boutonDEdition(`scene/musique/${piste}/auto`, t('ecran.editeur.scene.musique.auto'), sur(), v === undefined),
    boutonDEdition(`scene/musique/${piste}/silence`, t('ecran.editeur.scene.musique.silence'), sur(null), v === null),
    ...allMusicDefs().map((d) => boutonDEdition(`scene/musique/${piste}/${d.id}`, d.id, sur(d.id), v === d.id)),
  ], 'liste');
});

/** Les ancres de bataille de la scène éditée de la session `s` : la ligne qui dit qu'elle n'en a aucune, ou de chacune
 *  sa Scène de Round en liste (`ciblesDAncreDeBataille`), sa case, la poser à la case pointée (refusé sans case
 *  pointée), la retirer ; puis en liste, chaque Scène de Round à ancrer. */
function ancresDeBataille(s: SessionDEdition): (Choix | Ligne | Bouton)[] {
  const stations = sceneEditee(s).stations ?? [];
  const cibles = ciblesDAncreDeBataille(s.catalogue);
  const sur = (p: NonNullable<PatchDeScene['stations']>): GesteDEdition => ({ geste: 'scene', patch: { stations: p } });
  const p = s.pointee;
  return [
    ligne('scene/stations', t(stations.length ? 'ecran.editeur.scene.stations' : 'ecran.editeur.scene.stations.aucune')),
    ...stations.flatMap((st, rang) => {
      const id = `scene/stations/${rang}`;
      const n = rang + 1;
      return [
        choix(id, t('ecran.editeur.scene.station', { rang: n }), cibles.map((c) => boutonDEdition(`${id}/${c.id}`, c.label, sur({ rang, sceneId: c.id }), st.sceneId === c.id)), 'liste'),
        ligne(`${id}/position`, t('ecran.editeur.scene.station.position', { rang: n, x: st.pos.x, y: st.pos.y, z: st.pos.z ?? 0 })),
        boutonDEdition(`${id}/pointee`, t('ecran.editeur.scene.station.pointee', { rang: n }), sur({ rang, pos: p ? { x: p.x, y: p.y, ...(p.z ? { z: p.z } : {}) } : st.pos }), false, p ? null : t('ecran.editeur.scene.station.sansCase')),
        boutonDEdition(`${id}/retirer`, t('ecran.editeur.scene.station.retirer', { rang: n }), sur({ retirer: rang })),
      ];
    }),
    choix('scene/stations/ajouter', t('ecran.editeur.scene.stations.ajouter'), cibles.map((c) => boutonDEdition(`scene/stations/ajouter/${c.id}`, c.label, sur({ ajouter: c.id }))), 'liste'),
  ];
}

/** L'inspecteur de la scène éditée de la session `s`, sans sélection : le formulaire qui la nomme, celui qui la décrit ;
 *  sa grille, largeur et hauteur à la réglette ; les entrées de fiche qu'elle couvre ; les groupes du lieu
 *  (`groupesDuLieu`) ; son ambiance, son échelle, son déplacement (par cases ou libre), sa lumière ambiante, son nord, son environnement, son temps, sa visibilité et son Intégrité ; sa
 *  musique ; le formulaire tiré du schéma de son porteur singulier (`formulaireDe`), son message de départ et ses emprises ; de
 *  chacune de ses emprises, le formulaire qui change son identifiant (`identifiantsDesElements`) et le bouton qui la retire ; de
 *  chacun de ses bâtiments, de ses quais, de ses pontons et de ses tracés du terrain, celui qui change son identifiant ; la matière de chaque partie de son relief ; sa toiture par
 *  défaut ; son repos sur place, et, s'il offre l'auberge, ses couchages (`boutonsDesCouchages`), ses couchages déclarés à retirer ;
 *  ses drapeaux de départ, et le
 *  formulaire qui en ajoute un ; ses ancres de bataille. */
function inspecteurDeScene(s: SessionDEdition, branches?: readonly string[]): (Choix | Ligne | Bouton | Formulaire)[] {
  const scene = sceneEditee(s);
  const sur = (patch: PatchDeScene): GesteDEdition => ({ geste: 'scene', patch });
  const scalaire = (patch: NonNullable<PatchDeScene['scalaires']>) => sur({ scalaires: patch });
  const { w, h } = scene.dimensions;
  const echelle = sceneMetresPerTile(scene);
  const toit = scene.roofDefaults;
  const repos = reposDeScene(scene);
  const aubergeDeScene = couchagesDeLaScene(scene, s.catalogue);
  const nonDit = t('ecran.editeur.scene.nonDit');
  return [
    formulaireDuNom(scene.label, false),
    formulaireDeLIdentifiant(scene.id),
    formulaireAUnChamp('decrire', t('ecran.editeur.scene.decrire'), 'desc', t('ecran.editeur.scene.description'), scene.desc ?? '', true),
    ...reglette('scene/bord/ouest', t('ecran.editeur.scene.bord.ouest', { v: w }), w, PAS_DE_GRILLE, (v) => sur({ dimensions: { w: v, h, decalage: { x: v - w, y: 0 } } })),
    ...reglette('scene/bord/est', t('ecran.editeur.scene.bord.est', { v: w }), w, PAS_DE_GRILLE, (v) => sur({ dimensions: { w: v, h } })),
    ...reglette('scene/bord/nord', t('ecran.editeur.scene.bord.nord', { v: h }), h, PAS_DE_GRILLE, (v) => sur({ dimensions: { w, h: v, decalage: { x: 0, y: v - h } } })),
    ...reglette('scene/bord/sud', t('ecran.editeur.scene.bord.sud', { v: h }), h, PAS_DE_GRILLE, (v) => sur({ dimensions: { w, h: v } })),
    ...couverture(s, 'scene/couvre', scene.couvre, (couvre) => scalaire({ couvre })),
    ...listeDIds('scene/groupes', 'scene.groupes', scene.groupes, new Map(groupesDuLieu(s.catalogue).map((g) => [String(g.valeur), g.libelle])), (groupes) => scalaire({ groupes })),
    choix('scene/ambiance', t('ecran.editeur.scene.ambiance'), AMBIANCES.map((a) => boutonDEdition(`scene/ambiance/${a}`, t(`ecran.editeur.scene.ambiance.${a}`), scalaire({ ambiance: a }), (scene.ambiance ?? 'exterieur') === a))),
    ...reglette('scene/echelle', t('ecran.editeur.scene.echelle', { v: echelle }), echelle, PAS_D_ECHELLE, (v) => scalaire({ metresPerTile: v })),
    choix('scene/deplacement', t('ecran.editeur.scene.deplacement'), [
      boutonDEdition('scene/deplacement/cases', t('ecran.editeur.scene.deplacement.cases'), scalaire({ deplacement: null }), scene.deplacement === undefined),
      boutonDEdition('scene/deplacement/libre', t('ecran.editeur.scene.deplacement.libre'), scalaire({ deplacement: 'libre' }), scene.deplacement === 'libre'),
    ]),
    choix('scene/lumiere', t('ecran.editeur.scene.lumiere'), [
      boutonDEdition('scene/lumiere/auto', t('ecran.editeur.scene.lumiere.auto'), scalaire({ ambientLight: null }), scene.ambientLight === undefined),
      ...lightLevels.map((l) => boutonDEdition(`scene/lumiere/${l.id}`, l.label, scalaire({ ambientLight: l.id }), scene.ambientLight === l.id)),
    ], 'liste'),
    ...reglette('scene/nord', scene.northDeg === undefined ? t('ecran.editeur.scene.nord.haut') : t('ecran.editeur.scene.nord', { v: scene.northDeg }), scene.northDeg ?? 0, PAS_DU_NORD,
      (v) => sur({ nord: v }), { libelle: t('ecran.editeur.scene.nord.defaut'), jeu: sur({ nord: null }), presse: scene.northDeg === undefined }),
    choix('scene/environnement', t('ecran.editeur.scene.environnement'), [null, ...ENVIRONNEMENTS].map((e) =>
      boutonDEdition(`scene/environnement/${e ?? 'aucun'}`, e ? libelleDeValeur(environnementDeSceneSchema, e) : nonDit, scalaire({ environment: e }), (scene.environment ?? null) === e))),
    choix('scene/meteo', t('ecran.editeur.scene.meteo'), [
      boutonDEdition('scene/meteo/aucune', nonDit, scalaire({ weather: null }), scene.weather === undefined),
      ...collectionDuCatalogue('weatherConditions', s.catalogue).map((m) => boutonDEdition(`scene/meteo/${m.id}`, m.label, scalaire({ weather: { id: m.id as Id<'weatherCondition'> } }), scene.weather?.id === m.id)),
    ], 'liste'),
    choix('scene/visibilite', t('ecran.editeur.scene.visibilite'), [
      boutonDEdition('scene/visibilite/aucune', nonDit, scalaire({ visibilite: null }), scene.visibilite === undefined),
      ...choixDeLaFeuilleDId({ type: 'visibilite' }, s.catalogue).map((v) => boutonDEdition(`scene/visibilite/${v.id}`, v.label, scalaire({ visibilite: { id: v.id } }), scene.visibilite?.id === v.id)),
    ], 'liste'),
    choix('scene/integrite', t('ecran.editeur.scene.integrite'), [
      boutonDEdition('scene/integrite/aucune', nonDit, scalaire({ integrite: null }), scene.integrite === undefined),
      ...integritesDeLieu(s.catalogue, scene.integrite).map(({ integrite, palier, tenu }) => boutonDEdition(`scene/integrite/${integrite.rule.id}/${palier.id}`, palier.label, scalaire({ integrite }), tenu)),
    ], 'liste'),
    ...effondrementDeLaScene(scene),
    ...musiqueDeLaScene(scene),
    ...formulaireDuPorteur(s, { sorte: 'scene', id: scene.id }, scene, branches),
    ...(scene.emprises ?? []).flatMap(({ id }) => [
      ...identifiantsDesElements('emprise', [id], (el) => t('ecran.editeur.emprise.identifier', { id: el })),
      boutonDEdition(`emprise/${id}/supprimer`, t('ecran.editeur.emprise.supprimer', { id }), { geste: 'supprimer', element: id }, false, refusDeRetrait(s, id)),
    ]),
    ...identifiantsDesElements('batiment', (scene.batiments ?? []).map((b) => b.id), (id) => t('ecran.editeur.batiment.identifier', { id }), 'batiments'),
    ...(scene.batiments ?? []).flatMap((b) => identifiantsDesElements('batiment', idsDuBatiment(b), (id) => t('ecran.editeur.batiment.element.identifier', { id, batiment: b.id }), b.id)),
    ...identifiantsDesElements('quai', (scene.quais ?? []).map((q) => q.id), (id) => t('ecran.editeur.quai.identifier', { id }), 'quais'),
    ...identifiantsDesElements('ponton', (scene.pontons ?? []).map((p) => p.id), (id) => t('ecran.editeur.ponton.identifier', { id }), 'pontons'),
    ...LISTES_DU_TERRAIN.flatMap((liste) => identifiantsDesElements(GENRES_DU_TERRAIN[liste], (scene[liste] ?? []).map((c) => c.id), (id) => t(`ecran.editeur.${GENRES_DU_TERRAIN[liste]}.identifier`, { id }), liste)),
    ...PARTS_RELIEF.map((part) => choix(`scene/relief/${part}`, t(`ecran.editeur.scene.relief.${part}`), matieresDuCatalogue('relief', s.catalogue).map((m) => {
      const matiere: Scene['reliefDefaults'][typeof part] = { id: m.id };
      return boutonDEdition(`scene/relief/${part}/${m.id}`, m.label, sur({ relief: { [part]: matiere } }), scene.reliefDefaults[part].id === m.id);
    }), 'liste')),
    ligne('scene/toiture', t('ecran.editeur.scene.toiture')),
    choixDeCouverture('scene/toiture/couverture', toit.material, (m) => sur({ toiture: { material: m } }), null, s.catalogue),
    ...reglette('scene/toiture/pente', t('ecran.editeur.toiture.pente', { v: toit.pitchDeg }), toit.pitchDeg, PAS_DE_PENTE, (v) => sur({ toiture: { pitchDeg: v } })),
    ...reglette('scene/toiture/comble', t('ecran.editeur.toiture.comble', { v: toit.riseMaxStoreys }), toit.riseMaxStoreys, PAS_D_ETAGE, (v) => sur({ toiture: { riseMaxStoreys: v } })),
    choix('scene/repos', t('ecran.editeur.scene.repos'), LIEUX.map((l) => boutonDEdition(`scene/repos/${l}`, t(`ecran.editeur.zone.lieu.${l}`), sur({ repos: { lieux: { [l]: !repos[l] } } }), !!repos[l]))),
    choix('scene/repos/qualite', t('ecran.editeur.zone.qualite'), QUALITES_DE_REPOS.map(([q, libelle]) => boutonDEdition(`scene/repos/qualite/${q}`, libelle, sur({ repos: { qualite: q } }), (repos.qualiteDuRepos ?? 'normale') === q))),
    ...(aubergeDeScene ? boutonsDesCouchages('scene/repos', couchagesAuChoix(aubergeDeScene, s.catalogue), (couchage) => sur({ repos: { couchage } })) : []),
    ...(scene.rest?.couchages === undefined ? [] : [boutonDEdition('scene/repos/couchages/retirer', t('ecran.editeur.couchage.retirerDeclarees'), sur({ repos: { couchages: null } }))]),
    ...(Object.keys(scene.flags).length ? [
      choix('scene/drapeau', t('ecran.editeur.scene.drapeaux'), Object.entries(scene.flags).map(([cle, valeur]) => boutonDEdition(`scene/drapeau/${cle}`, cle, sur({ drapeaux: { [cle]: !valeur } }), valeur))),
      choix('scene/drapeau/retirer', t('ecran.editeur.scene.drapeau.retirer'), Object.keys(scene.flags).map((cle) => boutonDEdition(`scene/drapeau/retirer/${cle}`, cle, sur({ drapeaux: { [cle]: null } }))), 'liste'),
    ] : []),
    formulaireAUnChamp('drapeau', t('ecran.editeur.scene.drapeau.ajouter'), 'cle', t('ecran.editeur.scene.drapeau.cle'), '', false),
    ...ancresDeBataille(s),
  ];
}
