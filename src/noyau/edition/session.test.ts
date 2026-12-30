/**
 * La session d'édition (#3508) : la couche éditée suit l'historique (annuler l'ajout d'une couche ramène au rez), un
 * geste du pointeur s'arrête au changement d'outil ou de couche, le pinceau choisi quitte le rectangle, et
 * l'enregistrement au dépôt ne tient la scène pour enregistrée qu'à l'écriture réussie ; la volée se trace case à
 * case, se pose par son plan (`planStairFlight`) sur un cran, et son tracé s'efface avec la couche ; l'inspecteur écrit
 * sur l'arête sélectionnée, `null` retirant un champ, sans cran quand rien ne change, et son brouillon tombe avec la
 * sélection ; les entités se posent, se nomment, s'orientent parmi les caps de leur type, changent de type ou de
 * couche, se copient, se collent sur la case pointée de la couche éditée et se dupliquent sur leur couche ; une entrée
 * se renomme d'un nom libre et change de couche. La scène écrit par ses écrivains dédiés (#3606) sa musique, son
 * message d'introduction, ses ancres de bataille et ses groupes ; une ouverture de façade, son apparence ; un personnage, son inventaire d'auteur,
 * et sa troupe de copies posées en un cran. Une entité écrit au formulaire tiré du schéma de son type (geste `valeur`,
 * porteur `entite`, #3606 M1a) ce qu'il offre, ses options au contexte de sa fiche, et ses fautes croisées sont celles
 * de `refusDeLEntite`.
 */
import { describe, expect, it } from 'vitest';
import type { SourceDeLEdition } from './adresseDeProse';
import { emptyNarratif } from '../monde/campaignNarratif';
import { emptyScene, heightAt, isWalkable, type Scene, type SceneEntity } from '../monde/scene';
import { buildScene, type MapSpec } from '../mapSpec';
import {
  emptyWorldMap,
  couchagesDeLAubergeDeScene,
  parseProject,
  parseSceneDeProjet,
  placeServices,
  resolvePortRef,
  type PlaceService,
  type WorldMap,
} from '../worldMap';
import {
  avertissementsDeLaSession,
  cadreDeLaSession,
  calqueOuvert,
  editer,
  emplacementOuvert,
  groupesDuLieu,
  idDeLaSceneEditee,
  ouvrirLEdition,
  planDeLaVolee,
  planDuLieuOuvert,
  projetEdite,
  sceneEditee,
  texteAEnregistrer,
  vueDeLaScene,
  type GesteDEdition,
  type SessionDEdition,
} from './session';
import { jsonCanonique } from '../../lib/jsonCanonique.mjs';
import { poserLesNavires, provenanceDesNavires } from '../planDeNavire';
import { validateScene } from '../validateScene';
import { bumperDataset } from '../../data/versionDataset';
import { flowFromEffects } from '../monde/flow';
import { fauteDAppui } from '../monde/poseDuDecor';
import type { Effect } from '../../data/schemas/defs-scenes/effets';
import { garanti } from '../../lib/garanti';
import { addArchitectureBody, addFacadeFeature, addFacadeSection } from '../sceneEdit/architecture';
import { avecLaValeurDuPorteur } from '../sceneEdit/porteurs';
import { ECRITURES_DES_PORTEURS } from '../sceneEdit/registres';
import { peripetieNeuve, portNeuf } from '../worldMapEdit';
import { ciblesDAncreDeBataille } from '../massBattleFlow';
import { apparencesDeLOuverture } from '../monde/facades';
import { allMusicDefs } from '../../data/schemas/sons/musique';
import {
  capsOfferts,
  choixDuChamp,
  entiteDeLaSelection,
  ficheEditee,
  formulaireDe,
  porteurDeLaSel,
  segmentDeLaSelection,
  type CadreDuPorteur,
  type ProjetDEdition,
  type SorteDePorteur,
} from '../sceneEditLecture';
import { champsDeclares, champsDuRecord, choixDuNoeud, elementDuNoeud, recordDuNoeud } from '../codex/editFields';
import { apparencesDObjetsSchema } from '../../data/schemas/grammaire/valeurs/objets';
import { couleursSchema, slotSchema } from '../../data/schemas/grammaire/valeurs/apparence';
import { apparences, apparencesAdmissiblesDObjet, findTrappingById } from '../../data/apparencesObjets';
import { emptyStatblock } from '../../data/valeursNeuves';
import { statblockDeLaCreature } from '../monde/spawn';
import { valeurNeuveDe } from '../valeursNeuves';
import { refusDAccesSchema } from '../../data/schemas/grammaire/acces';
import { refusDeLaValeur, refusDeRetrait, refusDuPatch, refusDuRenommage } from './session';
import { identiteNeuve } from '../../data/schemas/defs-scenes/ecritures-du-narratif';
import { projetSchema } from '../../data/schemas/defs-scenes/projet';
import { objetDeCampagne } from '../../scenes/fixtures/objetDeCampagne.testkit';
import { refusDeForme } from '../narratifEdit';
import { ouvertureSchema } from '../../data/schemas/grammaire/campagne';
import { refusDeLEntite, sceneEntitySchema, sceneSchema, type EntiteAJuger } from '../../data/schemas/defs-scenes/scene';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { catalogueDeTest, livreDe, type LivreDeTest } from '../../data/schemas/catalogue/catalogueDeTest.testkit';
import { rectangleDesPonts } from '../../data/schemas/catalogue/poseDesPonts';
import { massFootprintCells } from '../monde/buildings';
import { navire, navireDuLivreDeTest, vehiculeDuLivreDeTest } from '../navireDuLivreDeTest.testkit';
import {
  creatures,
  findCreatureById,
  MERCHANT_ARCHETYPES,
  navalPorts,
  siegeEngines,
  spells,
  talents,
  traits,
  TAVERN_GAMES,
} from '../../data';
import { listesDeSorts, refusDesSortsChoisis } from '../../engine/sortsDuPnj';
import { humanizeRefus } from '../codex/refus';
import { inventaireApres } from '../../engine/items/rangement';
import type { Segment } from './formulaire';
import { seatSlotsOf } from '../monde/seating';
import { props } from '../../data';
import { adresseDeCreation } from '../../engine/adresseDeCreation';
import { ficheDEntite } from '../monde/sceneNpc';
import { presetDuNarratif } from '../monde/resolveursDuNarratif';
import { boutonDeLEdition, gesteDuFormulaire } from '../../hote/editeur/gestes';
import { inspecteurDeLaSession } from '../../hote/editeur/scene';
import { parserSousCatalogue } from '../../data/schemas/catalogue/references';
import { catalogueDuBanc } from '../banc.testkit';
import { FICHE_DE_HEROS_DE_TEST } from '../../data/schemas/grammaire/ficheDeHeros.testkit';
import { prixSchema } from '../../data/schemas/grammaire/mecanique/valeursDOp';
import { etablissementDeTest, lieuDeTest } from '../../engine/lieuDeTest.testkit';
import { sourceDeLaGraine } from '../rollSeam';

const CAT = catalogueDuBanc();

/** Un narratif vide : aucun preset de PNJ, aucune entrée à référencer. */
const NARRATIF_VIDE = emptyNarratif();

/** Aucun `Source/` servi : aucun chapitre. */
const SANS_SOURCE: SourceDeLEdition = { manifeste: null, chapitres: {} };

/** Le cadre d'un porteur d'une scène vide, au narratif `narratif`. */
const cadre = (narratif = NARRATIF_VIDE): CadreDuPorteur => ({ scene: emptyScene('c', 4, 4), projet: { scenes: [], narratif }, source: SANS_SOURCE, catalogue: catalogueDuProcessus() });

const ouverteSur = (scene: Scene, duDepot = false, narratif = NARRATIF_VIDE): SessionDEdition => ouvrirLEdition({ scenes: [scene], narratif } as ProjetDEdition, { duDepot });
const ouverte = (duDepot = false): SessionDEdition => ouverteSur(emptyScene('session', 4, 4), duDepot);
const point = (x: number, y: number) => ({ case: { x, y }, f: { x, y } });
/** Une rade : la cogue `cogue-pirate` (Amélioration `renforce` 1, un canon moyen chargé de boulets), une autre coque, deux
 *  personnages sans coque. */
const RADE: Scene = {
  ...emptyScene('rade', 24, 14),
  entities: [
    { id: 'cogue-pirate', kind: 'personnage', vehicule: { id: 'cogue' }, pos: { x: 18, y: 7 }, facing: 'O', upgrades: [{ id: 'renforce', value: 1 }], postes: [{ engin: { id: 'canon-moyen' }, side: 'tribord', crewIds: [], munitions: { 'boulet-et-poudre': 12 }, selectedAmmo: { id: 'boulet-et-poudre' } }] },
    { id: 'louve', kind: 'personnage', vehicule: { id: 'loup-imperial' }, pos: { x: 3, y: 7 }, facing: 'E' },
    { id: 'pirate-1', kind: 'personnage', creature: { id: 'humain' }, pos: { x: 11, y: 2 } },
    { id: 'pirate-2', kind: 'personnage', creature: { id: 'humain' }, pos: { x: 11, y: 11 } },
  ],
} as Scene;
/** La rade ouverte à l'édition, la cogue sélectionnée au pointeur. */
const laCogueSelectionnee = (): SessionDEdition => [{ geste: 'appui', point: point(18, 7) }, { geste: 'relache', point: point(18, 7) }]
  .reduce((s, g) => editer(s, g as GesteDEdition), ouverteSur(RADE));

describe('session d’édition', () => {
  it('ajouter une couche l’édite ; annuler l’ajout ramène au rez, rétablir garde le rez', () => {
    const s = editer(ouverte(), { geste: 'ajouterCouche' });
    expect([s.z, sceneEditee(s).layers.map((l) => l.z)]).toEqual([1, [0, 1]]);
    const annule = editer(s, { geste: 'annuler' });
    expect([annule.z, sceneEditee(annule).layers.map((l) => l.z)]).toEqual([0, [0]]);
    expect(editer(annule, { geste: 'retablir' }).z).toBe(0);
  });

  it('changer d’outil ou de couche arrête le geste en cours', () => {
    let s = editer(ouverte(), { geste: 'outil', outil: { mode: 'terrain', terrain: 'pierre' } });
    s = editer(s, { geste: 'rectangle', actif: true });
    s = editer(s, { geste: 'appui', point: point(1, 1) });
    expect(s.geste?.sorte).toBe('rectangle');
    expect(editer(s, { geste: 'outil', outil: { mode: 'selection' } }).geste).toBeNull();
    expect(editer(s, { geste: 'couche', z: 0 }).geste).toBeNull();
    expect(editer(s, { geste: 'couche', z: 3 }), 'une couche absente laisse la session').toBe(s);
  });

  it('choisir une taille de pinceau quitte le rectangle', () => {
    const s = editer(editer(ouverte(), { geste: 'rectangle', actif: true }), { geste: 'pinceau', taille: 3 });
    expect([s.pinceau, s.rectangle]).toEqual([3, false]);
  });

  it('enregistrer : hors du dépôt, rien ; au dépôt, le projet édité n’est enregistré qu’à l’écriture réussie', () => {
    expect(editer(ouverte(), { geste: 'enregistrer' }).depot).toBeNull();
    const ouv = ouverte(true);
    const modifiee = editer(ouv, { geste: 'ajouterCouche' });
    const enCours = editer(modifiee, { geste: 'enregistrer' });
    expect(enCours.depot!.enregistre).toBe(projetEdite(ouv));
    expect(enCours.depot!.enCours).toBe(projetEdite(modifiee));
    const reussi = editer(enCours, { geste: 'enregistrement', reussi: true }).depot!;
    expect([reussi.enregistre === projetEdite(modifiee), reussi.enCours]).toEqual([true, null]);
    const echoue = editer(enCours, { geste: 'enregistrement', reussi: false }).depot!;
    expect([echoue.enregistre === projetEdite(ouv), echoue.enCours]).toEqual([true, null]);
    expect(editer(modifiee, { geste: 'enregistrement', reussi: true }), 'aucun enregistrement en cours').toBe(modifiee);
  });

  it('la volée : tracée case à case (repasser retire), posée par son plan sur un cran, refusée sans plan ; la couche change, le tracé s’efface', () => {
    // Foyer coté 1 m (F), trois cases de volée (E), galerie cotée 4 m (G) sur la couche 1.
    const scene = buildScene({
      id: 's', label: 'S', size: [4, 3], terrain: 'mur',
      levels: { z0: ['....', 'FEEE', '....'].join('\n'), z1: ['...G', '....', '....'].join('\n') },
      elevate: { F: 1, G: 4 }, legend: { F: 'pave', G: 'pierre', E: 'pierre' },
    } as MapSpec);
    const jouer = (s: SessionDEdition, ...gestes: GesteDEdition[]) => gestes.reduce(editer, s);
    let s = jouer(ouverteSur(scene), { geste: 'outil', outil: { mode: 'escalier', toZ: 1 } }, { geste: 'appui', point: point(1, 1) }, { geste: 'glisse', point: point(2, 1) });
    expect(jouer(s, { geste: 'poserVolee' }), 'deux cases ne franchissent pas 3 m').toBe(s);
    expect(planDeLaVolee(s)).toMatchObject({ ok: false });
    s = jouer(s, { geste: 'glisse', point: point(3, 1) }, { geste: 'relache', point: point(3, 1) });
    expect(s.volee).toEqual([{ x: 1, y: 1 }, { x: 2, y: 1 }, { x: 3, y: 1 }]);
    expect(sceneEditee(s), 'le tracé n’écrit rien').toBe(scene);
    const posee = jouer(s, { geste: 'poserVolee' });
    expect([1, 2, 3].map((x) => heightAt(sceneEditee(posee), x, 1, 0))).toEqual([2, 3, 4]);
    expect([posee.volee, sceneEditee(jouer(posee, { geste: 'annuler' }))]).toEqual([[], scene]);
    expect(jouer(s, { geste: 'appui', point: point(2, 1) }).volee, 'repasser sur une case la retire').toEqual([{ x: 1, y: 1 }, { x: 3, y: 1 }]);
    expect(jouer(s, { geste: 'effacerVolee' }).volee).toEqual([]);
    expect(jouer(s, { geste: 'couche', z: 0 }).volee).toEqual([]);
  });

  it('l’inspecteur : écrit sur l’arête sélectionnée et la garde, null retire, rien ne change sans cran ; le brouillon tombe avec la sélection ; supprimer', () => {
    const auNord = { case: { x: 1, y: 1 }, f: { x: 1, y: 0.6 } };
    const jouer = (s: SessionDEdition, ...gestes: GesteDEdition[]) => gestes.reduce(editer, s);
    const choisie = jouer(ouverte(), { geste: 'outil', outil: { mode: 'arete', paint: 'wall' } }, { geste: 'appui', point: auNord }, { geste: 'relache', point: auNord },
      { geste: 'outil', outil: { mode: 'selection' } }, { geste: 'appui', point: auNord }, { geste: 'relache', point: auNord });
    const arete = (s: SessionDEdition) => segmentDeLaSelection(sceneEditee(s), s.sel);
    expect(arete(choisie)).toMatchObject({ x: 1, y: 1, side: 'N' });
    expect(jouer(choisie, { geste: 'arete', patch: { door: null } }), 'une cloison le reste : rien à écrire').toBe(choisie);
    const porte = jouer(choisie, { geste: 'arete', patch: { door: true, closed: true } });
    expect([arete(porte)?.door, arete(porte)?.closed, porte.historique.passe.length]).toEqual([true, true, choisie.historique.passe.length + 1]);
    expect(arete(jouer(porte, { geste: 'arete', patch: { closed: null } }))?.closed).toBeUndefined();
    const brouillon = jouer(porte, { geste: 'arete', brouillon: { secret: { face: 'porteuse' } } });
    expect([brouillon.brouillon, sceneEditee(brouillon)]).toEqual([{ secret: { face: 'porteuse' } }, sceneEditee(porte)]);
    expect(jouer(brouillon, { geste: 'appui', point: point(2, 2) }).brouillon, 'une autre sélection le lève').toBeNull();
    const supprimee = jouer(porte, { geste: 'supprimer' });
    expect([supprimee.sel, sceneEditee(supprimee).walls ?? []]).toEqual([null, []]);
  });

  it('les entités : posées sélectionnées, nommées puis rendues au nom de leur fiche, orientées parmi les caps de leur type, retypées, sur une autre couche', () => {
    const jouer = (s: SessionDEdition, ...gestes: GesteDEdition[]) => gestes.reduce(editer, s);
    const [decor, autre] = props;
    const pose = jouer(ouverte(), { geste: 'outil', outil: { mode: 'entite', kind: 'prop', ref: decor.id } }, { geste: 'appui', point: point(1, 1) });
    const ent = (s: SessionDEdition) => entiteDeLaSelection(sceneEditee(s), s.sel);
    expect(ent(pose)).toMatchObject({ kind: 'prop', decor: { id: decor.id }, pos: { x: 1, y: 1 }, label: decor.label });
    expect(ent(jouer(pose, { geste: 'nommer', nom: 'Comptoir' }))?.label).toBe('Comptoir');
    expect(ent(jouer(pose, { geste: 'nommer' }))?.label, 'sans nom, il n’en porte plus').toBeUndefined();
    const tourne = jouer(pose, { geste: 'entite', patch: { facing: 'E' } });
    expect([ent(tourne)?.facing, tourne.historique.passe.length]).toEqual(['E', pose.historique.passe.length + 1]);
    expect(jouer(tourne, { geste: 'entite', patch: { facing: 'E' } }), 'rien ne change : aucun cran').toBe(tourne);
    expect(ent(jouer(tourne, { geste: 'entite', patch: { ref: autre.id } })), 'retypé, il garde son cap cardinal').toMatchObject({ decor: { id: autre.id }, facing: 'E' });
    const etage = jouer(pose, { geste: 'ajouterCouche' }, { geste: 'couche', z: 0 }, { geste: 'appui', point: point(1, 1) }, { geste: 'entite', patch: { z: 1 } });
    expect(ent(etage)?.z).toBe(1);
    expect(ent(jouer(etage, { geste: 'entite', patch: { z: 0 } }))?.z).toBeUndefined();
  });

  it('copier, coller, dupliquer : la copie se colle sur la case pointée de la couche éditée, la duplication sur la couche de l’entité', () => {
    const jouer = (s: SessionDEdition, ...gestes: GesteDEdition[]) => gestes.reduce(editer, s);
    const pose = jouer(ouverte(),
      { geste: 'ajouterCouche' },
      { geste: 'outil', outil: { mode: 'terrain', terrain: 'pierre' } },
      { geste: 'rectangle', actif: true },
      { geste: 'appui', point: point(1, 1) },
      { geste: 'relache', point: point(3, 2) },
      { geste: 'outil', outil: { mode: 'entite', kind: 'heroStart' } },
      { geste: 'appui', point: point(1, 1) },
    );
    const ent = (s: SessionDEdition) => entiteDeLaSelection(sceneEditee(s), s.sel);
    expect(jouer(pose, { geste: 'coller' }), 'rien de copié').toBe(pose);
    const copiee = jouer(pose, { geste: 'copier' });
    expect(copiee.presse).toBe(ent(pose));
    const collee = jouer(copiee, { geste: 'outil', outil: { mode: 'selection' } }, { geste: 'appui', point: point(3, 2) }, { geste: 'coller' });
    expect(ent(collee)).toMatchObject({ kind: 'heroStart', pos: { x: 3, y: 2 }, z: 1 });
    expect(ent(collee)?.id).not.toBe(ent(pose)?.id);
    const ailleurs = jouer(copiee, { geste: 'outil', outil: { mode: 'selection' } }, { geste: 'appui', point: point(3, 2) }, { geste: 'couche', z: 0 });
    expect(jouer(ailleurs, { geste: 'coller' }), 'la case pointée est sur une autre couche').toBe(ailleurs);
    expect(ent(jouer(pose, { geste: 'dupliquer' }))).toMatchObject({ kind: 'heroStart', pos: { x: 2, y: 2 }, z: 1 });
  });

  it('coller une entité donnée la pose sur la case pointée de la couche éditée, sous un id neuf, et en remplit la presse ; fautive, elle est refusée (#6547)', () => {
    const jouer = (s: SessionDEdition, ...gestes: GesteDEdition[]) => gestes.reduce(editer, s);
    const venue: SceneEntity = { id: 'pnj-garde', kind: 'personnage', label: 'Gardé', statblock: { type: 'statblock', label: 'Gardé', char: { M: 4 } }, pos: { x: 0, y: 0 } };
    const fautive: SceneEntity = { ...venue, creature: { id: 'creature-absente' } };
    const ent = (s: SessionDEdition) => entiteDeLaSelection(sceneEditee(s), s.sel);
    const sansPointee = ouverte();
    expect(jouer(sansPointee, { geste: 'coller', entite: venue }), 'aucune case pointée').toBe(sansPointee);
    const pointee = jouer(ouverte(),
      { geste: 'ajouterCouche' },
      { geste: 'outil', outil: { mode: 'entite', kind: 'heroStart' } },
      { geste: 'appui', point: point(1, 1) },
      { geste: 'copier' },
      { geste: 'outil', outil: { mode: 'selection' } },
      { geste: 'appui', point: point(2, 3) },
    );
    expect(pointee.presse, 'la presse tient déjà une autre entité').toMatchObject({ kind: 'heroStart' });
    const collee = jouer(pointee, { geste: 'coller', entite: venue });
    expect(ent(collee)).toMatchObject({ kind: 'personnage', label: 'Gardé', statblock: venue.statblock, pos: { x: 2, y: 3 }, z: 1 });
    expect(ent(collee)?.id).not.toBe(venue.id);
    expect(collee.historique.passe.length, 'un cran').toBe(pointee.historique.passe.length + 1);
    expect(collee.presse, 'la presse garde l’entité donnée pour un second collage').toBe(venue);
    expect(jouer(pointee, { geste: 'coller', entite: fautive }), 'l’entité fautive est refusée').toBe(pointee);
    const ailleurs = jouer(pointee, { geste: 'couche', z: 0 });
    expect(jouer(ailleurs, { geste: 'coller', entite: venue }), 'la case pointée est sur une autre couche').toBe(ailleurs);
  });

  it('dupliquer évite la case sud-est occupée comme la troupe et conserve l’entité sur sa couche (#3709)', () => {
    const jouer = (s: SessionDEdition, ...gestes: GesteDEdition[]) => gestes.reduce(editer, s);
    const s = jouer(ouverte(),
      { geste: 'ajouterCouche' },
      { geste: 'outil', outil: { mode: 'terrain', terrain: 'pierre' } },
      { geste: 'rectangle', actif: true },
      { geste: 'appui', point: point(0, 0) },
      { geste: 'relache', point: point(3, 3) },
      { geste: 'outil', outil: { mode: 'entite', kind: 'personnage', ref: 'humain' } },
      { geste: 'appui', point: point(2, 2) },
      { geste: 'appui', point: point(1, 1) },
      { geste: 'nommer', nom: 'Éclaireur' },
    );
    const original = entiteDeLaSelection(sceneEditee(s), s.sel)!;
    const copie = jouer(s, { geste: 'dupliquer' });
    const ent = entiteDeLaSelection(sceneEditee(copie), copie.sel)!;
    const troupe = jouer(s, { geste: 'troupe', nombre: 1 });
    expect(ent.pos).toEqual(sceneEditee(troupe).entities[sceneEditee(s).entities.length]?.pos);
    expect(ent.pos).toEqual({ x: 0, y: 0 });
    expect(ent.id).not.toBe(original.id);
    expect(ent).toEqual({ ...original, id: ent.id, pos: ent.pos, z: 1 });
    expect(copie.historique.passe).toHaveLength(s.historique.passe.length + 1);
  });

  it('dupliquer au bord choisit une case libre et sur une carte pleine laisse la session intacte (#3709)', () => {
    const poser = (scene: Scene, x: number, y: number) => [
      { geste: 'outil', outil: { mode: 'entite', kind: 'heroStart' } } as const,
      { geste: 'appui', point: point(x, y) } as const,
    ].reduce<SessionDEdition>(editer, ouverteSur(scene));
    const bord = poser(emptyScene('bord', 2, 2), 1, 1);
    const copie = editer(bord, { geste: 'dupliquer' });
    expect(entiteDeLaSelection(sceneEditee(copie), copie.sel)?.pos).toEqual({ x: 0, y: 0 });
    const pleine = poser(emptyScene('pleine', 1, 1), 0, 0);
    expect(editer(pleine, { geste: 'dupliquer' })).toBe(pleine);
    expect(sceneEditee(pleine).entities).toHaveLength(1);
    expect(pleine.historique.passe).toHaveLength(1);
  });

  it('dupliquer un pur décor le pose aussi en dehors de la zone jouable (#3709)', () => {
    const scene = { ...emptyScene('decor-exterieur', 6, 6), zoneJouable: { x: 0, y: 0, w: 2, h: 2 } };
    const s = editer(ouverteSur(scene), { geste: 'outil', outil: { mode: 'entite', kind: 'prop', ref: 'brasero' } });
    const pose = editer(s, { geste: 'appui', point: point(4, 4) });
    const copie = editer(pose, { geste: 'dupliquer' });
    expect(entiteDeLaSelection(sceneEditee(copie), copie.sel)?.pos).toEqual({ x: 5, y: 5 });
  });

  it('une entrée : renommée, gardée sélectionnée ; un nom vide ou déjà pris la laisse ; sur une autre couche', () => {
    const jouer = (s: SessionDEdition, ...gestes: GesteDEdition[]) => gestes.reduce(editer, s);
    const posees = jouer(ouverte(), { geste: 'outil', outil: { mode: 'entree' } }, { geste: 'appui', point: point(0, 0) }, { geste: 'appui', point: point(2, 2) });
    expect(posees.sel).toEqual({ type: 'entry', id: 'entree-1' });
    const renommee = jouer(posees, { geste: 'nommer', nom: ' cour ' });
    expect([renommee.sel, Object.keys(sceneEditee(renommee).entryPoints ?? {})]).toEqual([{ type: 'entry', id: 'cour' }, ['entree-0', 'cour']]);
    expect(jouer(renommee, { geste: 'nommer', nom: 'entree-0' })).toBe(renommee);
    expect(jouer(renommee, { geste: 'nommer' })).toBe(renommee);
    const etage = jouer(renommee, { geste: 'ajouterCouche' }, { geste: 'couche', z: 0 }, { geste: 'outil', outil: { mode: 'selection' } }, { geste: 'appui', point: point(2, 2) }, { geste: 'entree', z: 1 });
    expect(sceneEditee(etage).entryPoints?.cour).toEqual({ x: 2, y: 2, z: 1 });
  });

  it('une entrée ancre d’adversaire : renommée, l’ancre la suit ; supprimée, l’ancre pendante fait refuser la scène (#5252)', () => {
    const jouer = (s: SessionDEdition, ...gestes: GesteDEdition[]) => gestes.reduce(editer, s);
    const scene: Scene = { ...emptyScene('camp', 4, 4), entryPoints: { adverse: { x: 2, y: 2 } }, encounters: [{ id: 'rencontre', adversaire: { id: 'adverse' } }] };
    const fautes = (s: SessionDEdition) => {
      const r = parserSousCatalogue(sceneSchema, sceneEditee(s), catalogueDuProcessus());
      return r.success ? [] : r.error.issues.map((i) => `${i.path.join('.')} ${i.message}`);
    };
    const selection = jouer(ouverteSur(scene), { geste: 'appui', point: point(2, 2) });
    expect(selection.sel).toEqual({ type: 'entry', id: 'adverse' });
    const renommee = jouer(selection, { geste: 'nommer', nom: 'lisiere' });
    expect(sceneEditee(renommee).encounters[0].adversaire).toEqual({ id: 'lisiere' });
    expect(fautes(renommee)).toEqual([]);
    expect(fautes(jouer(renommee, { geste: 'supprimer' }))).toEqual([
      'encounters.0.adversaire.id « lisiere » est absent du catalogue des points d’entrée de la scène (collection « entryPoints » du document).',
    ]);
  });

  it('un décor : sa lumière allumée, réglée, éteinte ; son assise ouverte ; ses places tenues, libérées, un corps à la fois', () => {
    const jouer = (s: SessionDEdition, ...gestes: GesteDEdition[]) => gestes.reduce(editer, s);
    const ent = (s: SessionDEdition, id?: string) => (id ? sceneEditee(s).entities.find((e) => e.id === id) : entiteDeLaSelection(sceneEditee(s), s.sel));
    const pnj = jouer(ouverteSur(emptyScene('session', 8, 8)), { geste: 'outil', outil: { mode: 'entite', kind: 'personnage', ref: 'humain' } }, { geste: 'appui', point: point(6, 6) });
    const pnjId = pnj.sel?.type === 'entity' ? pnj.sel.id : '';
    const table = jouer(pnj, { geste: 'outil', outil: { mode: 'entite', kind: 'prop', ref: 'table-ronde-4-tabourets' } }, { geste: 'appui', point: point(3, 3) });
    const tableId = table.sel?.type === 'entity' ? table.sel.id : '';
    const allumee = jouer(table, { geste: 'entite', patch: { light: { radiusM: 6, tone: { id: 'lanterne' } } } });
    expect(ent(allumee)?.light).toEqual({ radiusM: 6, tone: { id: 'lanterne' } });
    expect(ent(jouer(allumee, { geste: 'entite', patch: { light: null } }))?.light).toBeUndefined();
    const ouverte = jouer(table, { geste: 'entite', patch: { assise: true } });
    expect(ent(ouverte)?.usable).toEqual({ ...ent(table)?.usable, assise: true });
    expect(ent(jouer(ouverte, { geste: 'entite', patch: { assise: false } }))?.usable, 'les actions restent').toEqual(ent(table)?.usable);
    const [p1, p2] = seatSlotsOf(sceneEditee(table), tableId).map((p) => p.slotId);
    const assis = jouer(table, { geste: 'place', place: p1, occupant: { kind: 'entite', entityId: { id: pnjId } } });
    expect(sceneEditee(assis).seatAssignments?.[tableId]).toEqual({ [p1]: { kind: 'entite', entityId: { id: pnjId } } });
    expect(ent(assis, pnjId)?.pos, 'le corps se tient sur l’abord de sa place').not.toEqual({ x: 6, y: 6 });
    const deplace = jouer(assis, { geste: 'place', place: p2, occupant: { kind: 'entite', entityId: { id: pnjId } } });
    expect(sceneEditee(deplace).seatAssignments?.[tableId], 'un corps, une place').toEqual({ [p2]: { kind: 'entite', entityId: { id: pnjId } } });
    const heros = jouer(deplace, { geste: 'place', place: p2, occupant: { kind: 'groupe', rang: 1 } });
    expect(sceneEditee(heros).seatAssignments?.[tableId], 'le tenant cède sa place').toEqual({ [p2]: { kind: 'groupe', rang: 1 } });
    expect(sceneEditee(jouer(heros, { geste: 'place', place: p2, occupant: null })).seatAssignments?.[tableId] ?? {}).toEqual({});
    expect(jouer(table, { geste: 'place', place: p1, occupant: null }), 'une place vide qu’on vide : aucun cran').toBe(table);
  });

  it('un emplacement de siège : posé, son engin, son arc, ses servants et leur chef ; son équipage exposé', () => {
    const jouer = (s: SessionDEdition, ...gestes: GesteDEdition[]) => gestes.reduce(editer, s);
    const ent = (s: SessionDEdition) => entiteDeLaSelection(sceneEditee(s), s.sel);
    const pnjs = jouer(ouverte(), { geste: 'outil', outil: { mode: 'entite', kind: 'personnage', ref: 'humain' } }, { geste: 'appui', point: point(0, 0) }, { geste: 'appui', point: point(0, 1) });
    const [a, b] = sceneEditee(pnjs).entities.map((e) => e.id);
    const pose = jouer(pnjs, { geste: 'outil', outil: { mode: 'emplacement', trappingId: 'baliste' } }, { geste: 'appui', point: point(2, 2) });
    expect(ent(pose)?.postes?.[0]).toMatchObject({ engin: { id: 'baliste' } });
    const reglee = jouer(pose,
      { geste: 'poste', patch: { engin: 'catapulte-petite' } },
      { geste: 'poste', patch: { arc: 'tribord' } },
      { geste: 'poste', patch: { servants: [a, b] } },
      { geste: 'poste', patch: { servants: [b, a] } });
    expect(ent(reglee)).toMatchObject({ engin: { id: 'catapulte-petite' }, postes: [{ engin: { id: 'catapulte-petite' }, side: 'tribord', crewIds: [b, a] }] });
    expect(ent(jouer(reglee, { geste: 'poste', patch: { arc: null } }))?.postes?.[0].side, 'omni').toBeUndefined();
    const equipage = jouer(pose, { geste: 'entite', patch: { crewIds: [a] } });
    expect(ent(equipage)?.crewIds).toEqual([a]);
    expect(ent(jouer(equipage, { geste: 'entite', patch: { crewIds: [] } }))?.crewIds).toBeUndefined();
    expect(jouer(pnjs, { geste: 'poste', patch: { arc: 'proue' } }), 'un personnage sans poste').toBe(pnjs);
  });

  it('un personnage : embusqué ; enrôlé dans une rencontre neuve, allié piloté par l’IA, ennemi, retiré', () => {
    const jouer = (s: SessionDEdition, ...gestes: GesteDEdition[]) => gestes.reduce(editer, s);
    const pose = jouer(ouverte(), { geste: 'outil', outil: { mode: 'entite', kind: 'personnage', ref: 'humain' } }, { geste: 'appui', point: point(1, 1) });
    const id = pose.sel?.type === 'entity' ? pose.sel.id : '';
    const membre = (s: SessionDEdition) => sceneEditee(s).encounters[0]?.members?.find((m) => m.entityId.id === id);
    const embusque = jouer(pose, { geste: 'valeur', porteur: { sorte: 'entite', id }, chemin: ['combat'], valeur: {} }, { geste: 'valeur', porteur: { sorte: 'entite', id }, chemin: ['combat', 'hiddenUntilCombat'], valeur: true });
    expect(entiteDeLaSelection(sceneEditee(embusque), pose.sel)?.combat).toEqual({ hiddenUntilCombat: true });
    const enrole = jouer(pose, { geste: 'membre', patch: { rencontre: null, enrole: true } });
    const enc = sceneEditee(enrole).encounters[0].id;
    expect(membre(enrole)).toEqual({ entityId: { id: id } });
    const allie = jouer(enrole, { geste: 'membre', patch: { rencontre: enc, camp: 'groupe' } }, { geste: 'membre', patch: { rencontre: enc, ia: true } });
    expect(membre(allie)).toMatchObject({ camp: 'groupe', ai: true });
    expect(membre(jouer(allie, { geste: 'membre', patch: { rencontre: enc, camp: 'ennemis' } })), 'un ennemi n’est pas piloté').toMatchObject({ camp: undefined, ai: undefined });
    expect(membre(jouer(allie, { geste: 'membre', patch: { rencontre: enc, enrole: false } }))).toBeUndefined();
    expect(jouer(enrole, { geste: 'membre', patch: { rencontre: enc, enrole: true } }), 'déjà membre : aucun cran').toBe(enrole);
  });

  it('un personnage : son inventaire d’auteur s’écrit par intention, un objet ajouté non porté, porté, retiré ; vidé, le champ quitte l’entité (#3684)', () => {
    const jouer = (s: SessionDEdition, ...gestes: GesteDEdition[]) => gestes.reduce(editer, s);
    const pose = jouer(ouverte(), { geste: 'outil', outil: { mode: 'entite', kind: 'personnage', ref: 'humain' } }, { geste: 'appui', point: point(1, 1) });
    const ent = (s: SessionDEdition) => entiteDeLaSelection(sceneEditee(s), pose.sel);
    const equipe = jouer(pose, { geste: 'entite', patch: { objet: { ajouter: 'cotte-de-mailles' } } }, { geste: 'entite', patch: { objet: { ajouter: 'arme-simple' } } }, { geste: 'entite', patch: { objet: { porter: 'cotte-de-mailles' } } });
    expect(ent(equipe)?.inventaire).toEqual({ 'cotte-de-mailles': true, 'arme-simple': false });
    expect(ent(jouer(equipe, { geste: 'entite', patch: { objet: { retirer: 'cotte-de-mailles' } } }, { geste: 'entite', patch: { objet: { retirer: 'arme-simple' } } }))?.inventaire).toBeUndefined();
  });

  it('l’inspecteur ajoute, fait porter et retire une armure de la campagne', () => {
    const armure = objetDeCampagne({ ...findTrappingById('chemise-de-mailles'), id: 'mailles-du-relais', label: 'Mailles du relais' }, CAT);
    const service = objetDeCampagne({ id: 'prix-du-relais', service: true }, CAT);
    let s = ouverteSur(emptyScene('session', 4, 4), false, { ...NARRATIF_VIDE, objets: [armure, service] });
    s = editer(s, { geste: 'outil', outil: { mode: 'entite', kind: 'personnage', ref: 'humain' } });
    s = editer(s, { geste: 'appui', point: point(1, 1) });
    const bouton = (objet: NonNullable<Extract<GesteDEdition, { geste: 'entite' }>['patch']['objet']>) => {
      const geste = { geste: 'entite', patch: { objet } } as const;
      return boutonDeLEdition({ 'editeur.inspecteur': inspecteurDeLaSession(s) }, geste);
    };
    const presser = (objet: NonNullable<Extract<GesteDEdition, { geste: 'entite' }>['patch']['objet']>) => {
      const offre = bouton(objet);
      expect(offre?.refus).toBeFalsy();
      if (!offre || !('edition' in offre.jeu)) throw new Error('Geste d’inventaire absent');
      s = editer(s, offre.jeu.edition);
    };
    expect(bouton({ ajouter: service.id })).toBeUndefined();
    presser({ ajouter: 'cotte-de-mailles' });
    presser({ porter: 'cotte-de-mailles' });
    expect(bouton({ ajouter: armure.id })?.libelle).toBe(armure.label);
    presser({ ajouter: armure.id });
    presser({ porter: armure.id });
    const inventaire = () => entiteDeLaSelection(sceneEditee(s), s.sel)?.inventaire;
    expect(inventaire()).toEqual({ 'cotte-de-mailles': false, [armure.id]: true });
    presser({ retirer: armure.id });
    expect(inventaire()).toEqual({ 'cotte-de-mailles': false });
  });

  it('un objet devenu service reste retirable de l’inventaire du brouillon et ne naît plus dans sa fiche', () => {
    const objet = objetDeCampagne({}, CAT);
    const scene = emptyScene('inventaire-service', 4, 4);
    scene.entities.push({ id: 'pnj', kind: 'personnage', pos: { x: 1, y: 1 }, presetId: 'pnj-du-relais', inventaire: { [objet.id]: true } });
    const projet = parseProject({
      type: 'projet', id: 'test-inventaire-service', label: 'Inventaire du relais', versionContenu: 1, maison: 'fixture de test',
      scenes: [scene], narratif: {
        ...NARRATIF_VIDE,
        objets: [objet],
        presetsPnj: [{ id: 'pnj-du-relais', base: { id: 'humain' }, profil: { trappings: [{ id: objet.id }] } }],
      },
    });
    let s = editer(ouvrirLEdition(projet, { duDepot: false }), { geste: 'document', document: 'narratif' });
    const porteur = { sorte: 'objets', id: objet.id } as const;
    s = editer(s, { geste: 'selectionner', porteur });
    s = editer(s, { geste: 'valeur', porteur, chemin: ['service'], valeur: true });
    s = editer(s, { geste: 'document', document: 'scene' });
    s = editer(s, { geste: 'selectionner', porteur: { sorte: 'entite', id: 'pnj' } });

    const narratif = projetEdite(s).narratif;
    expect(narratif.objets[0].service).toBe(true);
    const entite = entiteDeLaSelection(sceneEditee(s), s.sel)!;
    const fiche = ficheEditee(entite, narratif, catalogueDuProcessus());
    expect(fiche?.label).toBeTruthy();
    expect(fiche?.items?.every((item) => item.trappingId !== objet.id) ?? true).toBe(true);
    expect(avertissementsDeLaSession(s).some((w) => w.level === 'error' && w.message.includes(objet.id))).toBe(true);
    expect(() => parseProject({ ...projet, ...projetEdite(s) })).toThrow(objet.id);

    const retrait = { geste: 'entite', patch: { objet: { retirer: objet.id } } } as const;
    const bouton = boutonDeLEdition({ 'editeur.inspecteur': inspecteurDeLaSession(s) }, retrait);
    expect(bouton).toBeDefined();
    expect(bouton?.refus).toBeFalsy();
    const repare = editer(s, retrait);
    expect(entiteDeLaSelection(sceneEditee(repare), repare.sel)?.inventaire).toBeUndefined();
  });

  it('une apparence locale caduque garde son diagnostic et la fiche projette la silhouette par défaut', () => {
    const objet = objetDeCampagne({}, CAT);
    const scene = emptyScene('inventaire-apparence', 4, 4);
    const apparence = { id: 'hache_naine' };
    const pnj = { id: 'pnj', kind: 'personnage' as const, pos: { x: 1, y: 1 }, creature: { id: 'humain' },
      inventaire: { [objet.id]: false }, appearance: { apparencesObjets: { [objet.id]: apparence } } };
    scene.entities.push(pnj);
    let s = editer(ouverteSur(scene, false, { ...NARRATIF_VIDE, objets: [objet] }), { geste: 'document', document: 'narratif' });
    const porteur = { sorte: 'objets', id: objet.id } as const;
    s = editer(s, { geste: 'selectionner', porteur });
    s = editer(s, { geste: 'valeur', porteur, chemin: ['formChoices'] });
    s = editer(s, { geste: 'document', document: 'scene' });
    s = editer(s, { geste: 'selectionner', porteur: { sorte: 'entite', id: pnj.id } });

    const narratif = projetEdite(s).narratif;
    expect(narratif.objets[0].formChoices).toBeUndefined();
    const entite = entiteDeLaSelection(sceneEditee(s), s.sel)!;
    expect(entite.appearance?.apparencesObjets?.[objet.id]).toEqual(apparence);
    const objetProjete = ficheEditee(entite, narratif, catalogueDuProcessus())?.items?.find((item) => item.trappingId === objet.id);
    expect(objetProjete).toMatchObject({ shape: objet.shape });
    expect(objetProjete?.apparence).toBeUndefined();
    expect(inspecteurDeLaSession(s).length).toBeGreaterThan(0);
    expect(avertissementsDeLaSession(s).some((w) => w.level === 'error' && w.message.includes(apparence.id))).toBe(true);
  });

  it('un objet porté ôte ceux qui sont en conflit de port avec lui ; porté, il s’ôte (`inventaireApres`, #3684)', () => {
    const mailles = { 'cotte-de-mailles': true, 'chemise-de-mailles': false, 'arme-simple': true };
    expect(inventaireApres(mailles, { porter: 'chemise-de-mailles' }), 'deux mailles sur le Corps ne se portent pas ensemble').toEqual({ 'cotte-de-mailles': false, 'chemise-de-mailles': true, 'arme-simple': true });
    expect(inventaireApres(mailles, { porter: 'cotte-de-mailles' })).toEqual({ ...mailles, 'cotte-de-mailles': false });
    expect(inventaireApres(mailles, { ajouter: 'corde' })).toEqual({ ...mailles, corde: false });
    expect(inventaireApres(mailles, { porter: 'absent' })).toBe(mailles);
  });

  it('un personnage de carrière : son parcours s’écrit en ses quatre champs ; sans carrière, ils quittent l’entité ; ses Caractéristiques tirées, à côté de son embuscade (#773)', () => {
    const jouer = (s: SessionDEdition, ...gestes: GesteDEdition[]) => gestes.reduce(editer, s);
    const pose = jouer(ouverte(), { geste: 'outil', outil: { mode: 'entite', kind: 'personnage', ref: 'humain' } }, { geste: 'appui', point: point(1, 1) });
    const ent = (s: SessionDEdition) => entiteDeLaSelection(sceneEditee(s), pose.sel);
    const parcours = { carrieres: { medecin: 2, soldat: 2 }, talentsDeCarriere: { medecin: [{ id: 'chirurgie' }] }, competencesDeCarriere: { soldat: [{ id: 'musicien', spec: 'fifre' }] }, dotationsDeCarriere: { [adresseDeCreation.dotation([3])]: 'hallebarde' } };
    const porte = jouer(pose, { geste: 'entite', patch: { parcours } });
    expect(ent(porte)).toMatchObject(parcours);
    const sansCarriere = ent(jouer(porte, { geste: 'entite', patch: { parcours: { carrieres: {} } } }))!;
    expect((['carrieres', 'talentsDeCarriere', 'competencesDeCarriere', 'dotationsDeCarriere'] as const).filter((k) => k in sansCarriere)).toEqual([]);
    const id = pose.sel?.type === 'entity' ? pose.sel.id : '';
    const valeur = (chemin: Segment[], v: unknown): GesteDEdition => ({ geste: 'valeur', porteur: { sorte: 'entite', id }, chemin, valeur: v });
    const tire = jouer(porte, valeur(['combat'], {}), valeur(['combat', 'hiddenUntilCombat'], true), valeur(['combat', 'randomChars'], true));
    expect(ent(tire)?.combat).toEqual({ hiddenUntilCombat: true, randomChars: true });
    expect(ent(jouer(tire, valeur(['combat', 'randomChars'], false)))?.combat).toEqual({ hiddenUntilCombat: true, randomChars: false });
  });

  it('les sorts choisis d’un personnage s’écrivent au formulaire à `combat.spells`, à côté de son embuscade ; vides, ils le quittent (#3715, #3606 étape S)', () => {
    const jouer = (s: SessionDEdition, ...gestes: GesteDEdition[]) => gestes.reduce(editer, s);
    const pose = jouer(ouverte(), { geste: 'outil', outil: { mode: 'entite', kind: 'personnage', ref: 'l-ombre-du-fleuve' } }, { geste: 'appui', point: point(1, 1) });
    const ent = (s: SessionDEdition) => entiteDeLaSelection(sceneEditee(s), pose.sel);
    const id = pose.sel?.type === 'entity' ? pose.sel.id : '';
    const valeur = (chemin: Segment[], v: unknown): GesteDEdition => ({ geste: 'valeur', porteur: { sorte: 'entite', id }, chemin, valeur: v });
    const choisis = jouer(pose, valeur(['combat'], {}), valeur(['combat', 'hiddenUntilCombat'], true), valeur(['combat', 'spells'], ['bondissant-comme-un-cerf']));
    expect(ent(choisis)?.combat).toEqual({ hiddenUntilCombat: true, spells: ['bondissant-comme-un-cerf'] });
    expect(ent(jouer(choisis, valeur(['combat', 'spells'], [])))?.combat).toEqual({ hiddenUntilCombat: true });
  });

  it('les sorts offerts à un personnage : ceux des listes qu’ouvre sa fiche, hors des autres choisis, la courante restant offerte, chacun refusé par ce qu’en dit `refusDesSortsChoisis` (#3715, #3606 étape S)', () => {
    const jouer = (s: SessionDEdition, ...gestes: GesteDEdition[]) => gestes.reduce(editer, s);
    const pose = jouer(ouverte(), { geste: 'outil', outil: { mode: 'entite', kind: 'personnage', ref: 'l-ombre-du-fleuve' } }, { geste: 'appui', point: point(1, 1) });
    const id = pose.sel?.type === 'entity' ? pose.sel.id : '';
    const valeur = (chemin: Segment[], v: unknown): GesteDEdition => ({ geste: 'valeur', porteur: { sorte: 'entite', id }, chemin, valeur: v });
    const choisis = jouer(pose, valeur(['combat'], {}), valeur(['combat', 'spells'], ['bondissant-comme-un-cerf']));
    const ent = entiteDeLaSelection(sceneEditee(choisis), choisis.sel)!;
    const offerts = (rang: number) => choixDuChamp('entite', ent, ['combat', 'spells', rang], cadre())!.map((o) => o.valeur);
    const fiche = ficheDEntite(ent, presetDuNarratif(NARRATIF_VIDE), sourceDeLaGraine);
    const listes = listesDeSorts(fiche);
    expect(offerts(1), 'au rang neuf : les sorts de ses listes, hors du choisi').toEqual(spells.filter((sp) => sp.id !== 'bondissant-comme-un-cerf' && listes.some((l) => l.admet(sp))).map((sp) => sp.id));
    expect(offerts(0), 'au rang du choisi : le choisi reste offert').toContain('bondissant-comme-un-cerf');
    expect(offerts(1), 'un Miracle d’un autre dieu n’est pas offert').not.toContain('feu-de-l-ame');
    expect(choixDuChamp('entite', ent, ['combat', 'spells', 1], cadre())!.every((o) => o.refus === humanizeRefus(refusDesSortsChoisis(fiche, ['bondissant-comme-un-cerf', o.valeur as string]) ?? null))).toBe(true);
  });

  it('une troupe : N copies sur les cases libres les plus proches, ids neufs, profils tirés, rencontres héritées, un seul cran (#3704)', () => {
    const jouer = (s: SessionDEdition, ...gestes: GesteDEdition[]) => gestes.reduce(editer, s);
    const poser = (outil: Extract<GesteDEdition, { geste: 'outil' }>['outil'], x: number, y: number): GesteDEdition[] =>
      [{ geste: 'outil', outil }, { geste: 'appui', point: point(x, y) }, { geste: 'relache', point: point(x, y) }];
    const decor = jouer(ouverteSur(emptyScene('troupe', 8, 8)),
      ...poser({ mode: 'terrain', terrain: 'mur' }, 2, 3), ...poser({ mode: 'entite', kind: 'prop', ref: 'brasero' }, 4, 3),
      ...poser({ mode: 'entite', kind: 'personnage', ref: 'humain' }, 3, 2), ...poser({ mode: 'entite', kind: 'personnage', ref: 'humain' }, 3, 3));
    const original = entiteDeLaSelection(sceneEditee(decor), decor.sel)!;
    const avant = jouer(decor, { geste: 'entite', patch: { objet: { ajouter: 'arme-simple' } } }, { geste: 'entite', patch: { objet: { porter: 'arme-simple' } } }, { geste: 'membre', patch: { rencontre: null, enrole: true } });
    const enc = sceneEditee(avant).encounters[0].id;
    const allie = jouer(avant, { geste: 'membre', patch: { rencontre: enc, camp: 'groupe' } });
    const troupe = jouer(allie, { geste: 'troupe', nombre: 5 });
    const scene = sceneEditee(troupe);
    const copies = scene.entities.filter((e) => !sceneEditee(allie).entities.some((a) => a.id === e.id));
    expect(copies.map((c) => [c.pos.x, c.pos.y]), 'l’anneau autour de l’original, hors du mur, du décor et de l’autre personnage').toEqual([[2, 2], [4, 2], [2, 4], [3, 4], [4, 4]]);
    expect(new Set([...scene.entities.map((e) => e.id)]).size).toBe(scene.entities.length);
    expect(copies.every((c) => c.creature?.id === 'humain' && c.inventaire?.['arme-simple'] && c.combat?.randomChars)).toBe(true);
    const profils = [original, ...copies].map((c) => JSON.stringify(ficheDEntite(c, () => undefined, sourceDeLaGraine).characteristics));
    expect(new Set(profils).size, 'chaque copie tire son profil sur son id').toBe(6);
    expect(scene.encounters[0].members?.filter((m) => copies.some((c) => c.id === m.entityId.id)).map((m) => m.camp)).toEqual(Array(5).fill('groupe'));
    expect(troupe.sel, 'l’original reste sélectionné').toEqual(allie.sel);
    expect(sceneEditee(jouer(troupe, { geste: 'annuler' })), 'une annulation défait la troupe entière').toBe(sceneEditee(allie));
    const serree = jouer(ouverte(), ...poser({ mode: 'entite', kind: 'personnage', ref: 'humain' }, 1, 1), { geste: 'troupe', nombre: 30 });
    expect(sceneEditee(serree).entities, 'la couche manque de cases : chacune reçoit sa copie').toHaveLength(16);
    expect(jouer(ouverte(), ...poser({ mode: 'entite', kind: 'heroStart' }, 1, 1), { geste: 'troupe', nombre: 2 }).historique.passe, 'un départ des héros ne fait pas de troupe').toHaveLength(1);
  });
});

describe('session d’édition, les écrivains dédiés de la scène (#3606)', () => {
  const jouer = (s: SessionDEdition, ...gestes: GesteDEdition[]) => gestes.reduce(editer, s);
  const sur = (patch: Extract<GesteDEdition, { geste: 'scene' }>['patch']): GesteDEdition => ({ geste: 'scene', patch });

  it('la musique : une piste du registre, le silence, puis la piste du contexte ; sans aucune piste posée, elle quitte la scène', () => {
    const [piste] = allMusicDefs();
    const posee = jouer(ouverte(), sur({ musique: { piste: 'ambient', id: piste.id } }), sur({ musique: { piste: 'combat', id: null } }));
    expect(sceneEditee(posee).music).toEqual({ ambient: piste.id, combat: null });
    const auto = jouer(posee, sur({ musique: { piste: 'ambient' } }));
    expect(sceneEditee(auto).music).toEqual({ combat: null });
    expect('music' in sceneEditee(jouer(auto, sur({ musique: { piste: 'combat' } }))), 'aucune piste : le champ quitte la scène').toBe(false);
  });

  it('les ancres de bataille : ajoutées vers une Scène de Round, repointées, posées à une case, retirées ; la dernière retirée, le champ quitte la scène ; un rang absent laisse la session', () => {
    const [a, b] = ciblesDAncreDeBataille();
    const posee = jouer(ouverte(), sur({ stations: { ajouter: a.id } }), sur({ stations: { ajouter: a.id } }));
    expect(sceneEditee(posee).stations).toEqual([{ sceneId: a.id, pos: { x: 0, y: 0 } }, { sceneId: a.id, pos: { x: 0, y: 0 } }]);
    const reglee = jouer(posee, sur({ stations: { rang: 1, sceneId: b.id } }), sur({ stations: { rang: 1, pos: { x: 2, y: 3 } } }));
    expect(sceneEditee(reglee).stations?.[1]).toEqual({ sceneId: b.id, pos: { x: 2, y: 3 } });
    expect(jouer(reglee, sur({ stations: { rang: 5, sceneId: a.id } })), 'un rang absent ne se patche pas').toBe(reglee);
    expect(jouer(reglee, sur({ stations: { retirer: 5 } })), 'un rang absent ne se retire pas').toBe(reglee);
    const une = jouer(reglee, sur({ stations: { retirer: 0 } }));
    expect(sceneEditee(une).stations).toEqual([{ sceneId: b.id, pos: { x: 2, y: 3 } }]);
    expect('stations' in sceneEditee(jouer(une, sur({ stations: { retirer: 0 } }))), 'la dernière retirée : le champ quitte la scène').toBe(false);
  });

  it('les groupes du lieu : choisis parmi ceux qu’un porteur déclare, puis retirés', () => {
    const groupes = groupesDuLieu().map((g) => g.valeur);
    expect(groupes, 'un groupe relatif ne se déclare pas').not.toContain('etranger');
    const [g] = groupes as string[];
    const declares = jouer(ouverte(), sur({ scalaires: { groupes: [g] } }));
    expect(sceneEditee(declares).groupes).toEqual([g]);
    expect('groupes' in sceneEditee(jouer(declares, sur({ scalaires: { groupes: null } })))).toBe(false);
  });

  it('une ouverture de façade : son apparence parmi celles de sa sorte, puis le défaut du rendu ; une ouverture absente laisse la session', () => {
    const corps = addArchitectureBody(emptyScene('session', 6, 6), { id: 'maison' }, { x: 1, y: 1, w: 2, h: 2 });
    const pan = addFacadeSection(corps.scene, corps.id, { x: 1, y: 1, side: 'N' })!;
    const pose = addFacadeFeature(pan.scene, corps.id, pan.id)!;
    const s = { ...ouverteSur(pose.scene), sel: { type: 'facadeSection' as const, bodyId: corps.id, id: pan.id } };
    const ouverture = (x: SessionDEdition) => sceneEditee(x).architecture![0].facades[0].features![0];
    const [apparence] = apparencesDeLOuverture(ouverture(s).kind);
    const habillee = jouer(s, { geste: 'baie', id: pose.id, patch: { apparence: apparence.id } });
    expect(ouverture(habillee).appearance).toBe(apparence.id);
    expect('appearance' in ouverture(jouer(habillee, { geste: 'baie', id: pose.id, patch: { apparence: null } }))).toBe(false);
    expect(jouer(habillee, { geste: 'baie', id: 'absente', patch: { apparence: apparence.id } })).toBe(habillee);
    const decor = (['sign', 'belfry', 'faitage'] as const).find((k) => !apparencesDeLOuverture(k).some((a) => a.id === apparence.id))!;
    expect('appearance' in ouverture(jouer(habillee, { geste: 'baie', id: pose.id, patch: { sorte: decor } })), 'une sorte d’un autre catalogue retire l’apparence').toBe(false);
  });
});

describe('les couchages d’auberge de la scène (#5149)', () => {
  const jouer = (s: SessionDEdition, ...gestes: GesteDEdition[]) => gestes.reduce(editer, s);
  const sur = (patch: Extract<GesteDEdition, { geste: 'scene' }>['patch']): GesteDEdition => ({ geste: 'scene', patch });
  const couchages = (s: SessionDEdition) => sceneEditee(s).rest?.couchages?.map((o) => o.id);

  it('l’auberge de la scène cesse de vendre le repas puis le revend, chacun sur un cran ; vidée, sa liste reste ; ses champs s’écrivent par le geste valeur, sauf l’identifiant ; sans auberge ou sans objet, la session reste', () => {
    const sansAuberge = ouverteSur(emptyScene('session', 4, 4));
    expect(jouer(sansAuberge, sur({ repos: { couchage: { retirer: 'repas' } } })), 'sans auberge : sans objet').toBe(sansAuberge);
    const s = jouer(sansAuberge, sur({ repos: { lieux: { auberge: true } } }));
    const sansRepas = jouer(s, sur({ repos: { couchage: { retirer: 'repas' } } }));
    expect([couchages(sansRepas), sansRepas.historique.passe.length]).toEqual([['commune', 'chambre', 'grande'], s.historique.passe.length + 1]);
    const revendu = jouer(sansRepas, sur({ repos: { couchage: { ajouter: 'repas' } } }));
    expect(sceneEditee(revendu).rest?.couchages?.[3]).toEqual({ id: 'repas', source: couchagesDeLAubergeDeScene().find((o) => o.id === 'repas')!.source });
    expect([jouer(revendu, sur({ repos: { couchage: { ajouter: 'repas' } } })), jouer(sansRepas, sur({ repos: { couchage: { retirer: 'repas' } } }))], 'déjà vendu, ou pas vendu : sans objet').toEqual([revendu, sansRepas]);
    const vide = (['commune', 'chambre', 'grande', 'repas'] as const).reduce((x, couchage) => jouer(x, sur({ repos: { couchage: { retirer: couchage } } })), revendu);
    expect(couchages(vide), 'la liste vidée reste, qui ne retombe pas sur celles du catalogue').toEqual([]);
    const porteur = porteurDeLaSel(revendu.sel, 'scene', idDeLaSceneEditee(revendu))!;
    const prix = (...cle: string[]) => ['rest', 'couchages', 3, 'price', ...cle];
    const note = jouer(revendu, { geste: 'valeur', porteur, chemin: prix(), valeur: {} }, { geste: 'valeur', porteur, chemin: prix('brass'), valeur: 0 });
    expect(sceneEditee(note).rest?.couchages?.[3].price).toEqual({ brass: 0 });
    expect(refusDeLaValeur(revendu, { geste: 'valeur', porteur, chemin: ['rest', 'couchages', 3, 'id'], valeur: 'commune' }), 'son identifiant ne s’écrit que par son écrivain').toBe('nonOffert');
  });
});

describe('les couchages déclarées de la scène se retirent dès qu’elles existent, celles du catalogue revenant (#5149, R3)', () => {
  const jouer = (s: SessionDEdition, ...gestes: GesteDEdition[]) => gestes.reduce(editer, s);
  const sur = (patch: Extract<GesteDEdition, { geste: 'scene' }>['patch']): GesteDEdition => ({ geste: 'scene', patch });
  const BOURG = emptyScene('bourg', 6, 6);
  const HEBERGEMENT: PlaceService[] = [{ id: etablissementDeTest('auberge'), kind: { id: 'auberge' } }];
  const monde = (services?: typeof HEBERGEMENT): WorldMap => ({ ...emptyWorldMap('monde'), places: [{ id: lieuDeTest('x'), label: 'X', pos: { x: 50, y: 50 }, scene: { id: 'bourg' }, ...(services ? { services } : {}) }], routes: [] });
  const ouvrirSur = (scene: Scene, worldMap: WorldMap) => ouvrirLEdition({ scenes: [scene], narratif: NARRATIF_VIDE, worldMap } as ProjetDEdition, { duDepot: false });
  /** Les erreurs R3 des couchages : celles d'une scène de lieu à hébergement qui porte `rest.couchages`. */
  const fautesDesCouchages = (s: SessionDEdition) => validateScene(projetEdite(s).scenes, projetEdite(s).worldMap, NARRATIF_VIDE)
    .filter((w) => w.level === 'error' && w.message.includes('les couchages d’auberge se règlent sur l’établissement'));
  const auberge = (oui: boolean) => sur({ repos: { lieux: { auberge: oui } } });
  const retirer = (couchage: 'commune' | 'chambre' | 'grande' | 'repas') => sur({ repos: { couchage: { retirer: couchage } } });
  const auCatalogue = sur({ repos: { couchages: null } });
  const couchages = (s: SessionDEdition) => sceneEditee(s).rest?.couchages?.map((o) => o.id);

  it('(a) l’auberge d’une scène de lieu à hébergement retire sa dernière offre : la liste vide fautive se retire, sur un cran', () => {
    const vide = jouer(ouvrirSur(BOURG, monde(HEBERGEMENT)), auberge(true), retirer('commune'), retirer('chambre'), retirer('grande'), retirer('repas'));
    expect([couchages(vide), fautesDesCouchages(vide).length]).toEqual([[], 1]);
    const retiree = jouer(vide, auCatalogue);
    expect(['couchages' in sceneEditee(retiree).rest!, fautesDesCouchages(retiree), retiree.historique.passe.length]).toEqual([false, [], vide.historique.passe.length + 1]);
    expect(jouer(retiree, auCatalogue), 'sans couchages déclarées : sans objet').toBe(retiree);
  });

  it('(b) les couchages écrites survivent au retrait de l’auberge, de la scène ou de sa zone de repos ; elles se retirent sans elle', () => {
    const sansAuberge = jouer(ouvrirSur(BOURG, monde(HEBERGEMENT)), auberge(true), retirer('repas'), auberge(false));
    expect([couchages(sansAuberge), fautesDesCouchages(sansAuberge).length]).toEqual([['commune', 'chambre', 'grande'], 1]);
    expect(fautesDesCouchages(jouer(sansAuberge, auCatalogue))).toEqual([]);
    const enZone = jouer(ouvrirSur({ ...BOURG, restZones: [{ rect: { x: 0, y: 0, w: 2, h: 2 }, places: { auberge: true } }] }, monde(HEBERGEMENT)), retirer('repas'));
    const zoneRetiree = jouer({ ...enZone, sel: { type: 'restZone', idx: 0 } }, { geste: 'supprimer' });
    expect([sceneEditee(zoneRetiree).restZones ?? [], couchages(zoneRetiree), fautesDesCouchages(zoneRetiree).length]).toEqual([[], ['commune', 'chambre', 'grande'], 1]);
    expect(fautesDesCouchages(jouer(zoneRetiree, auCatalogue))).toEqual([]);
  });

  it('(c) des couchages écrites sur la scène, puis un hébergement ajouté à son lieu : elles se retirent de la scène', () => {
    const ecrites = jouer(ouvrirSur(BOURG, monde()), auberge(true), retirer('repas'), auberge(false));
    expect(fautesDesCouchages(ecrites), 'sans hébergement au lieu, aucune faute').toEqual([]);
    const heberge = jouer(ecrites, { geste: 'document', document: 'carte' }, { geste: 'selectionner', porteur: { sorte: 'lieu', id: 'x' } }, { geste: 'ajouterEtablissement', kind: 'auberge' });
    expect(fautesDesCouchages(heberge)).toHaveLength(1);
    expect(fautesDesCouchages(jouer(heberge, { geste: 'document', document: 'scene' }, auCatalogue))).toEqual([]);
  });

  it('les couchages écrites survivent à la qualité changée puis au camp basculé', () => {
    const s = jouer(ouvrirSur(BOURG, monde()), auberge(true), retirer('repas'), sur({ repos: { qualite: 'pietre' } }), sur({ repos: { lieux: { camp: false } } }));
    expect([couchages(s), sceneEditee(s).rest?.qualiteDuRepos, sceneEditee(s).rest?.camp]).toEqual([['commune', 'chambre', 'grande'], 'pietre', false]);
  });
});

describe('le porteur singulier `scene` du geste `valeur` (#3606)', () => {
  const jouer = (s: SessionDEdition, ...gestes: GesteDEdition[]) => gestes.reduce(editer, s);
  const surLaScene = (s: SessionDEdition, chemin: (string | number)[], ...valeur: unknown[]): GesteDEdition =>
    ({ geste: 'valeur', porteur: porteurDeLaSel(s.sel, 'scene', idDeLaSceneEditee(s))!, chemin, ...(valeur.length ? { valeur: valeur[0] } : {}) });

  it('sans sélection, le porteur édité est la scène ouverte, sous son identifiant ; nommer, identifier et supprimer y restent ceux de la scène', () => {
    const s = ouverteSur(emptyScene('session', 4, 4));
    expect(porteurDeLaSel(s.sel, 'scene', idDeLaSceneEditee(s))).toEqual({ sorte: 'scene', id: 'session' });
    expect(sceneEditee(jouer(s, { geste: 'nommer', nom: 'Le relais' })).label).toBe('Le relais');
    expect(idDeLaSceneEditee(jouer(s, { geste: 'identifier', id: 'relais' }))).toBe('relais');
    expect(jouer(s, { geste: 'supprimer' }), 'rien à supprimer').toBe(s);
  });

  it('le message de départ : son texte saisi sur plusieurs lignes tel quel, sa provenance gardée ; vidé, il se retire avec elle', () => {
    const texte = '  Le relais est désert.\n\nUne lanterne bat au vent.';
    const adapteDe = { book: 'ldb', page: 12 };
    const s = ouverteSur({ ...emptyScene('session', 4, 4), startMessage: { texte: 'Ancien.', adapteDe } } as Scene);
    const saisi = jouer(s, surLaScene(s, ['startMessage', 'texte'], texte));
    expect(sceneEditee(saisi).startMessage).toEqual({ texte, adapteDe });
    expect('startMessage' in sceneEditee(jouer(saisi, surLaScene(saisi, ['startMessage', 'texte']))), 'vidé : le message quitte la scène, provenance comprise').toBe(false);
    expect(jouer(saisi, surLaScene(saisi, ['desc'], 'Une salle.')), 'un champ que le formulaire n’offre pas ne s’écrit pas').toBe(saisi);
  });

  it('l’état magique : ses axes se posent puis se retirent un à un ; le dernier champ retiré, la scène ne porte plus `magie`', () => {
    const s = ouverteSur(emptyScene('session', 4, 4));
    const { saturationLevels, phenomena } = s.catalogue['arcane-phenomena.json'];
    const poser = (x: SessionDEdition, chemin: (string | number)[], ...valeur: unknown[]) => jouer(x, surLaScene(x, ['magie', ...chemin], ...valeur));
    const un = poser(poser(poser(s, [], {}), ['phenomena'], []), ['phenomena', 0], { id: phenomena[0].id });
    const pose = poser(poser(un, ['phenomena', 0, 'dr'], 2), ['saturationLevelId'], saturationLevels[0].id);
    expect(sceneEditee(pose).magie).toEqual({ phenomena: [{ id: phenomena[0].id, dr: 2 }], saturationLevelId: saturationLevels[0].id });
    const sansPhenomene = poser(pose, ['phenomena', 0]);
    expect(sceneEditee(sansPhenomene).magie?.phenomena ?? []).toEqual([]);
    const vide = poser(poser(sansPhenomene, ['phenomena']), ['saturationLevelId']);
    expect('magie' in sceneEditee(vide)).toBe(false);
  });

  it('une emprise s’ajoute à l’offre de l’inspecteur sous un identifiant frais, se renomme à son formulaire, sauf vers un identifiant vide ou pris, et se retire à son bouton', () => {
    const zones = (s: SessionDEdition) => ({ 'editeur.inspecteur': inspecteurDeLaSession(s) });
    const element = (s: SessionDEdition, id: string) => zones(s)['editeur.inspecteur'].find((e) => e.id === id);
    const ajouter = (s: SessionDEdition) => {
      const offre = element(s, 'valeur/emprises/ajouter');
      if (offre?.type === 'bouton' && 'edition' in offre.jeu) return editer(s, offre.jeu.edition);
      return editer(s, gesteDuFormulaire(zones(s), offre?.type === 'choix' ? offre.valeurs[0].jeu : undefined)!);
    };
    const ids = (s: SessionDEdition) => sceneEditee(s).emprises?.map((e) => e.id);
    const deux = ajouter(ajouter(ouverteSur(emptyScene('session', 4, 4))));
    expect([ids(deux), sceneEditee(deux).emprises?.[0].contour.length]).toEqual([['emprise-1', 'emprise-2'], 4]);
    const identifier = (s: SessionDEdition, de: string, vers: string) => editer(s, gesteDuFormulaire(zones(s), { type: 'identifier', args: [de, vers] })!);
    const renomme = identifier(deux, 'emprise-1', 'aile-3304');
    expect([ids(renomme), idDeLaSceneEditee(renomme)]).toEqual([['aile-3304', 'emprise-2'], 'session']);
    expect([identifier(renomme, 'emprise-2', 'aile-3304'), identifier(renomme, 'emprise-2', '  ')]).toEqual([renomme, renomme]);
    const bouton = element(renomme, 'emprise/aile-3304/supprimer');
    const retire = editer(renomme, bouton?.type === 'bouton' && 'edition' in bouton.jeu ? bouton.jeu.edition : { geste: 'supprimer' });
    expect(ids(retire)).toEqual(['emprise-2']);
    expect('emprises' in sceneEditee(jouer(retire, { geste: 'supprimer', element: 'emprise-2' })), 'la dernière retirée, la scène n’en porte plus la clé').toBe(false);
  });

  /** L'inspecteur de la session, où se lisent ses gestes. */
  const zones = (s: SessionDEdition) => ({ 'editeur.inspecteur': inspecteurDeLaSession(s) });
  /** Le bouton `id` de l'inspecteur, ou le rang `rang` d'un choix, pressé. */
  const ajouter = (s: SessionDEdition, id: string, rang = 0) => {
    const offre = zones(s)['editeur.inspecteur'].find((e) => e.id === id);
    const jeu = offre?.type === 'choix' ? offre.valeurs[rang].jeu : offre?.type === 'bouton' ? offre.jeu : undefined;
    return jeu && 'edition' in jeu ? editer(s, jeu.edition) : editer(s, gesteDuFormulaire(zones(s), jeu)!);
  };

  it('un bâtiment naît de la première emprise libre, reçoit ses pièces et ses passages, et suit son emprise renommée puis retirée', () => {
    const contour = [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 1, y: 1 }, { x: 0, y: 1 }];
    const s = ouverteSur({ ...emptyScene('session', 4, 4), emprises: ['a', 'b'].map((id) => ({ id, style: { id: 'maison' }, graine: 1, contour })) } as unknown as Scene);
    const batie = ['locaux', 'pieces', 'pieces', 'passages', 'limites'].reduce((x, liste) => ajouter(x, `valeur/batiments/0/${liste}/ajouter`), ajouter(s, 'valeur/batiments/ajouter'));
    expect(sceneEditee(batie).batiments).toMatchObject([{
      id: 'batiment-1', emprises: ['a'], locaux: [{ id: 'local-1' }], pieces: [{ id: 'piece-1', niveau: 0 }, { id: 'piece-2' }],
      passages: [{ type: 'baie', id: 'baie-1', largeurM: 0.95 }], limites: [{ forme: 'ouverte', entre: ['piece-1', 'piece-2'] }],
    }]);
    const enEscalier = ajouter(batie, 'valeur/batiments/0/passages/0/type', 1);
    expect(sceneEditee(enEscalier).batiments?.[0].passages, 'la porte devenue escalier garde son identifiant').toMatchObject([{ type: 'volee', id: 'baie-1', niveau: 0, trajet: [{ x: 0, z: 0 }, {}] }]);
    const renommee = editer(batie, gesteDuFormulaire(zones(batie), { type: 'identifier', args: ['a', 'halle'] })!);
    expect(sceneEditee(renommee).batiments?.map((b) => b.emprises)).toEqual([['halle']]);
    expect('batiments' in sceneEditee(jouer(renommee, { geste: 'supprimer', element: 'halle' })), 'sans emprise, plus de bâtiment').toBe(false);
  });

  it('un quai et un ponton se renomment à leur formulaire, chacun dans sa liste, la traversée qui y mène avec lui, sauf vers un identifiant vide ou pris par l’un ou l’autre ; une emprise homonyme garde le sien', () => {
    const zones = (s: SessionDEdition) => ({ 'editeur.inspecteur': inspecteurDeLaSession(s) });
    const identifier = (s: SessionDEdition, ...args: string[]) => editer(s, gesteDuFormulaire(zones(s), { type: 'identifier', args })!);
    const ids = (s: SessionDEdition) => (['quais', 'pontons', 'emprises'] as const).map((liste) => sceneEditee(s)[liste]?.map((e) => e.id));
    const contour = [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 1, y: 1 }, { x: 0, y: 1 }];
    const s = ouverteSur({
      ...emptyScene('session', 4, 4),
      quais: [{ id: 'teubrucke', bord: [{ x: 0, z: 0 }, { x: 4, z: 0 }], arriere: [{ x: 0, z: 2 }, { x: 4, z: 2 }] }],
      pontons: [
        { id: 'bac', passerelle: [{ x: 0, z: 0 }, { x: 4, z: 0 }], largeurM: 2.4 },
        { id: 'rive', passerelle: [{ x: 0, z: 9 }, { x: 4, z: 9 }], largeurM: 2.4, traversee: { vers: 'bac', vehicule: { id: 'barque-fluviale' } } },
      ],
      emprises: [{ id: 'teubrucke', style: { id: 'maison' }, graine: 1, contour }],
    } as unknown as Scene);
    const quai = identifier(s, 'quais', 'teubrucke', ' halage ');
    expect(ids(quai)).toEqual([['halage'], ['bac', 'rive'], ['teubrucke']]);
    const ponton = identifier(quai, 'pontons', 'bac', 'passeur');
    expect(ids(ponton)).toEqual([['halage'], ['passeur', 'rive'], ['teubrucke']]);
    expect(sceneEditee(ponton).pontons?.[1].traversee?.vers, 'la traversée suit le nom du ponton où elle mène').toBe('passeur');
    expect([identifier(ponton, 'quais', 'halage', 'passeur'), identifier(ponton, 'pontons', 'passeur', 'halage'), identifier(ponton, 'quais', 'halage', ' ')]).toEqual([ponton, ponton, ponton]);
    expect(ids(identifier(ponton, 'teubrucke', 'halage'))).toEqual([['halage'], ['passeur', 'rive'], ['halage']]);
  });

  it.each([
    ['courbesDeNiveau', { altitudeM: 3 }, 'courbe-2', { altitudeM: 0 }],
    ['terrasses', { altitudeM: 3 }, 'terrasse-2', { altitudeM: 0 }],
    ['montees', { marches: true }, 'montee-2', {}],
    ['sols', { terrain: { id: 'dalle' }, usure: 0 }, 'sol-2', { usure: 0.5 }],
  ] as const)('un tracé du terrain s’ajoute au formulaire de la scène à sa valeur neuve, et se renomme sauf vers l’identifiant d’un autre : %s', (liste, premier, id, neuf) => {
    const identifier = (s: SessionDEdition, de: string, vers: string) => editer(s, gesteDuFormulaire(zones(s), { type: 'identifier', args: [liste, de, vers] })!);
    const contour = [{ x: 2, y: 2 }, { x: 3, y: 2 }, { x: 3, y: 3 }, { x: 2, y: 3 }];
    const s = ajouter(ouverteSur({ ...emptyScene('session', 4, 4), [liste]: [{ id: 'premier', ...premier, contour }] }), `valeur/${liste}/ajouter`);
    expect(sceneEditee(s)[liste]).toMatchObject([{ id: 'premier', ...premier }, { id, ...neuf }]);
    expect(sceneEditee(identifier(s, id, 'autre'))[liste]?.map((x) => x.id)).toEqual(['premier', 'autre']);
    expect(identifier(s, id, 'premier')).toEqual(s);
  });
});

describe('le retrait d’un champ que son objet exige (#3606)', () => {
  const retrait = (sorte: SorteDePorteur, id: string, chemin: Segment[]): Extract<GesteDEdition, { geste: 'valeur' }> => ({ geste: 'valeur', porteur: { sorte, id }, chemin });
  const FLUX = { kind: 'si', condition: { kind: 'flag', expr: 'porte_ouverte' }, alors: { kind: 'effet', effet: { type: 'setFlag', flag: 'entre' } }, sinon: { kind: 'effet', effet: { type: 'setFlag', flag: 'refoule' } } };

  it('vidé, le drapeau de la condition d’un flux `si` est requis : le flux, qui exige encore sa suite, reste entier', () => {
    const dialogue = { id: 'dlg1', start: { id: 'n1' }, nodes: [{ id: 'n1', desc: 'Une porte close.', choix: [{ id: 'choix1', label: 'Entrer', flow: FLUX }] }] };
    const s = ouverteSur({ ...emptyScene('retrait', 6, 6), dialogues: [dialogue] } as unknown as Scene);
    const g = retrait('dialogue', 'dlg1', ['nodes', 0, 'choix', 0, 'flow', 'condition', 'expr']);
    expect(refusDeLaValeur(s, g)).toBe('requis');
    expect(editer(s, g), 'la session telle quelle').toBe(s);
  });

  it('vidé, le nom d’un profil personnalisé copié du Bestiaire est requis : le profil, qui exige encore ses Caractéristiques, reste', () => {
    const pose = [{ geste: 'outil', outil: { mode: 'entite', kind: 'personnage', ref: 'l-ombre-du-fleuve' } }, { geste: 'appui', point: point(1, 1) }, { geste: 'relache', point: point(1, 1) }] satisfies GesteDEdition[];
    const posee = pose.reduce<SessionDEdition>(editer, ouverteSur(emptyScene('retrait', 6, 6)));
    const id = posee.sel?.type === 'entity' ? posee.sel.id : '';
    const s = editer(posee, { geste: 'valeur', porteur: { sorte: 'entite', id }, chemin: ['statblock'], valeur: statblockDeLaCreature(findCreatureById('l-ombre-du-fleuve')!, id, sourceDeLaGraine) });
    expect(sceneEditee(s).entities.find((e) => e.id === id)?.statblock, 'le profil copié').toBeDefined();
    const g = retrait('entite', id, ['statblock', 'label']);
    expect(refusDeLaValeur(s, g)).toBe('requis');
    expect(editer(s, g), 'la session telle quelle').toBe(s);
  });

  it('vidé, le drapeau de la porte d’un Test de traversée retire la porte, qui ne portait rien d’autre ; le Test reste', () => {
    const zone = { id: 'z1', label: 'Pont-levis', area: { kind: 'rect', x: 0, y: 0, w: 2, h: 2 }, crossTest: { skill: { id: 'athletisme' }, difficulty: 'intermediaire', when: { kind: 'flag', expr: 'pont_baisse' } } };
    const s = ouverteSur({ ...emptyScene('retrait', 6, 6), effectZones: [zone] } as unknown as Scene);
    const g = retrait('zone', 'z1', ['crossTest', 'when', 'expr']);
    expect(refusDeLaValeur(s, g)).toBeNull();
    expect(sceneEditee(editer(s, g)).effectZones?.[0].crossTest).toEqual({ skill: { id: 'athletisme' }, difficulty: 'intermediaire' });
  });
});

describe('le porteur `entite` du geste `valeur` (#3606 M1a à M1d)', () => {
  const jouer = (s: SessionDEdition, ...gestes: GesteDEdition[]) => gestes.reduce(editer, s);
  const poser = (ref: string, x: number, narratif = NARRATIF_VIDE, scene = emptyScene('m1a', 6, 6)) => jouer(ouverteSur(scene, false, narratif), { geste: 'outil', outil: { mode: 'entite', kind: 'personnage', ref } }, { geste: 'appui', point: point(x, 1) }, { geste: 'relache', point: point(x, 1) });
  const idDe = (s: SessionDEdition) => (s.sel?.type === 'entity' ? s.sel.id : '');
  const valeur = (id: string, chemin: Segment[], v?: unknown): Extract<GesteDEdition, { geste: 'valeur' }> => ({ geste: 'valeur', porteur: { sorte: 'entite', id }, chemin, ...(v === undefined ? {} : { valeur: v }) });

  it('écrit le rôle au combat, l’amateur des arts et les Améliorations d’une coque ; l’entité reste sélectionnée', () => {
    const griffon = poser('griffon-zoo-imperial', 1);
    const id = idDe(griffon);
    const ecrite = jouer(griffon, valeur(id, ['combat'], {}), valeur(id, ['combat', 'randomChars'], true), valeur(id, ['combat', 'optionals'], [{ id: 'rapide' }]), valeur(id, ['combat', 'optionals', 0, 'value'], 2), valeur(id, ['amateur'], 'amateurDArt'));
    expect(entiteDeLaSelection(sceneEditee(ecrite), ecrite.sel), 'la sélection désigne toujours l’entité écrite').toMatchObject({ id, combat: { randomChars: true, optionals: [{ id: 'rapide', value: 2 }] }, amateur: 'amateurDArt' });
    expect(ecrite.historique.passe.length - griffon.historique.passe.length, 'chaque écriture sur un cran').toBe(5);
    const cogue = laCogueSelectionnee();
    const coque = idDe(cogue);
    expect(entiteDeLaSelection(sceneEditee(cogue), cogue.sel), 'la cogue de la rade').toMatchObject({ vehicule: { id: 'cogue' }, upgrades: [{ id: 'renforce', value: 1 }] });
    const amelioree = jouer(cogue, valeur(coque, ['upgrades', 0, 'value'], 2));
    expect(entiteDeLaSelection(sceneEditee(amelioree), amelioree.sel)?.upgrades).toEqual([{ id: 'renforce', value: 2 }]);
    expect(refusDeLaValeur(griffon, valeur(id, ['upgrades'], [{ id: 'renforce' }])), 'seule une coque porte des Améliorations').toBe('nonOffert');
  });

  it('refuse un chemin que le formulaire n’offre pas : un preset sans preset au narratif, et les sorts d’un personnage qu’aucune liste n’ouvre', () => {
    const griffon = poser('griffon-zoo-imperial', 1);
    const id = idDe(griffon);
    const combat = jouer(griffon, valeur(id, ['combat'], {}));
    expect([refusDeLaValeur(griffon, valeur(id, ['presetId'], 'x')), refusDeLaValeur(combat, valeur(id, ['combat', 'spells'], []))]).toEqual(['nonOffert', 'nonOffert']);
  });

  it('l’apparence s’écrit champ par champ ; ses couleurs, un record, par emplacement de palette, chacun posé à la première couleur du nuancier, puis choisi ; le dernier retiré emporte le record (#3606 M1c)', () => {
    const griffon = poser('griffon-zoo-imperial', 1);
    const id = idDe(griffon);
    const apparence = (s: SessionDEdition) => entiteDeLaSelection(sceneEditee(s), s.sel)?.appearance;
    const ecrite = jouer(griffon, valeur(id, ['appearance'], {}), valeur(id, ['appearance', 'sex'], 'F'), valeur(id, ['appearance', 'tenue'], 'nu'), valeur(id, ['appearance', 'couleurs'], {}));
    const couleurs = champsDuRecord({ key: 'couleurs', label: 'couleurs', kind: 'object', nullable: true, noeud: couleursSchema }, {}, ['appearance', 'couleurs']);
    expect(couleurs.map((c) => c.key), 'chaque emplacement de palette').toEqual(slotSchema.options);
    const [premiere, seconde] = choixDuNoeud(champsDeclares(couleurs[0].noeud)!.find(([cle]) => cle === 'id')![1])!;
    const peau = jouer(ecrite, valeur(id, ['appearance', 'couleurs', 'peau'], { id: premiere.valeur }), valeur(id, ['appearance', 'couleurs', 'peau', 'id'], seconde.valeur));
    expect(apparence(peau)).toEqual({ sex: 'F', tenue: 'nu', couleurs: { peau: { id: seconde.valeur } } });
    expect(refusDeLaValeur(peau, valeur(id, ['appearance', 'couleurs', 'plumage'], { id: premiere.valeur })), 'une clé hors des emplacements').toBe('nonOffert');
    expect(apparence(jouer(peau, valeur(id, ['appearance', 'couleurs', 'peau'])))).toEqual({ sex: 'F', tenue: 'nu' });
  });

  it('l’apparence des objets d’un personnage enrôlé : chacune de ses armes qui admet une autre apparence que sa forme, l’une de ces apparences ; non enrôlé, aucune (#3606 M1c, #2948)', () => {
    const pose = poser('sergent-du-guet', 1);
    const id = idDe(pose);
    const ent = entiteDeLaSelection(sceneEditee(pose), pose.sel)!;
    expect(choixDuChamp('entite', ent, ['appearance', 'apparencesObjets'], cadreDeLaSession(pose)), 'non enrôlé, il ne tient aucune arme').toEqual([]);
    const enrole = jouer(pose, { geste: 'membre', patch: { rencontre: null, enrole: true } }, valeur(id, ['appearance'], {}), valeur(id, ['appearance', 'apparencesObjets'], {}));
    const cles = choixDuChamp('entite', ent, ['appearance', 'apparencesObjets'], cadreDeLaSession(enrole))!;
    expect(cles.map((c) => c.valeur)).toEqual(['arme-simple']);
    const autres = apparencesAdmissiblesDObjet({ trappingId: 'arme-simple' }).filter((a) => a.id !== findTrappingById('arme-simple')!.shape!.id);
    expect(choixDuChamp('entite', ent, ['appearance', 'apparencesObjets', 'arme-simple'], cadreDeLaSession(enrole))!.map((c) => c.valeur)).toEqual(autres.map((a) => ({ id: a.id })));
    const choisie = jouer(enrole, valeur(id, ['appearance', 'apparencesObjets', 'arme-simple'], { id: autres[0].id }), valeur(id, ['appearance', 'apparencesObjets', 'arme-simple', 'id'], autres[1].id));
    expect(entiteDeLaSelection(sceneEditee(choisie), choisie.sel)?.appearance).toEqual({ apparencesObjets: { 'arme-simple': { id: autres[1].id } } });
    const etrangere = apparences.find((a) => !apparencesAdmissiblesDObjet({ trappingId: 'arme-simple' }).some((b) => b.id === a.id))!;
    expect(refusDeLaValeur(choisie, valeur(id, ['appearance', 'apparencesObjets', 'arme-simple'], { id: etrangere.id })), 'une apparence que l’objet n’admet pas').toBe('horsSorte');
    expect(refusDeLaValeur(choisie, valeur(id, ['appearance', 'apparencesObjets', 'arme-simple'], valeurNeuveDe(recordDuNoeud(apparencesDObjetsSchema)!.valeur))), 'la valeur neuve hors des choix').toBe('horsSorte');
    expect(refusDeLaValeur(enrole, valeur(id, ['appearance', 'apparencesObjets', 'dague'], { id: autres[0].id })), 'un objet hors de ses armes').toBe('nonOffert');
    expect(refusDeLaValeur(enrole, valeur(id, ['appearance', 'apparencesObjets'], 'arme-simple')), 'une clé n’est pas sa valeur').toEqual({ regle: 'Entrée invalide : record attendu, chaîne de caractères reçu' });
  });

  it('le marchand s’écrit champ par champ, son archétype choisi au catalogue, sa majoration positive, son taux de rachat entre 0 et 1, ses jours de réassort entiers ; une valeur hors des choix ou des bornes est refusée (#3606 M1d)', () => {
    const pose = poser('humain', 1);
    const id = idDe(pose);
    const marchand = (s: SessionDEdition) => entiteDeLaSelection(sceneEditee(s), s.sel)?.merchant;
    const [, second] = MERCHANT_ARCHETYPES;
    const merchant = formulaireDe('entite', entiteDeLaSelection(sceneEditee(pose), pose.sel)!, cadre()).find((f) => f.key === 'merchant')!;
    const archetype = champsDeclares(champsDeclares(merchant.noeud)!.find(([cle]) => cle === 'merchantArchetype')![1])!.find(([cle]) => cle === 'id')![1];
    expect(choixDuNoeud(archetype)!.map((o) => o.valeur), 'chaque archétype de marchand du catalogue').toEqual(MERCHANT_ARCHETYPES.map((a) => a.id));
    const ecrit = jouer(pose, valeur(id, ['merchant'], valeurNeuveDe(merchant.noeud)), valeur(id, ['merchant', 'merchantArchetype', 'id'], second.id),
      valeur(id, ['merchant', 'settlement'], 'ville'), valeur(id, ['merchant', 'resaleRate'], 0.25), valeur(id, ['merchant', 'buyMarkup'], 1.5), valeur(id, ['merchant', 'restockDays'], 3),
      valeur(id, ['merchant', 'guild'], true), valeur(id, ['merchant', 'marketMode'], 'simplifie'), valeur(id, ['merchant', 'tenirComptes'], false));
    expect(marchand(ecrit)).toEqual({ merchantArchetype: { id: second.id }, settlement: 'ville', resaleRate: 0.25, buyMarkup: 1.5, restockDays: 3, guild: true, marketMode: 'simplifie', tenirComptes: false });
    expect([
      refusDeLaValeur(ecrit, valeur(id, ['merchant', 'merchantArchetype', 'id'], 'inconnu')),
      refusDeLaValeur(ecrit, valeur(id, ['merchant', 'settlement'], 'hameau')),
      refusDeLaValeur(ecrit, valeur(id, ['merchant', 'resaleRate'], 1.5)),
      refusDeLaValeur(ecrit, valeur(id, ['merchant', 'buyMarkup'], 0)),
      refusDeLaValeur(ecrit, valeur(id, ['merchant', 'restockDays'], -1)),
      refusDeLaValeur(ecrit, valeur(id, ['merchant', 'restockDays'], 1.5)),
    ]).toEqual([
      { regle: '« inconnu » est absent du catalogue des archétypes de marchand (merchants.json).' },
      { regle: 'Option invalide : une valeur parmi "village"|"ville"|"cite" attendue' },
      { regle: 'Trop grand : nombre doit être <=1' },
      { regle: 'Trop petit : nombre doit être >0' },
      { regle: 'Trop petit : nombre doit être >=0' },
      { regle: 'Entrée invalide : entier attendu, nombre reçu' },
    ]);
    expect(marchand(jouer(ecrit, valeur(id, ['merchant'])))).toBeUndefined();
  });

  it('le jeu de taverne se choisit au catalogue des jeux, sa mise de départ en sous (NADJ 14 l.84), entière et jamais négative ; un jeu hors du catalogue ou une mise négative ou fractionnaire est refusé (#3606 M1d)', () => {
    const pose = poser('humain', 1);
    const id = idDe(pose);
    const [premier, second] = TAVERN_GAMES;
    const ecrit = jouer(pose, valeur(id, ['tavernGame'], { id: premier.id }), valeur(id, ['tavernGame', 'id'], second.id), valeur(id, ['tavernGame', 'stakeBrass'], 20));
    expect(entiteDeLaSelection(sceneEditee(ecrit), ecrit.sel)?.tavernGame).toEqual({ id: second.id, stakeBrass: 20 });
    expect([refusDeLaValeur(ecrit, valeur(id, ['tavernGame', 'id'], 'inconnu')), refusDeLaValeur(ecrit, valeur(id, ['tavernGame', 'stakeBrass'], -1)), refusDeLaValeur(ecrit, valeur(id, ['tavernGame', 'stakeBrass'], 0.5))]).toEqual([
      { regle: '« inconnu » est absent du catalogue des jeux de taverne (tavernGames.json).' },
      { regle: 'Trop petit : nombre doit être >=0' },
      { regle: 'Entrée invalide : entier attendu, nombre reçu' },
    ]);
  });

  it('le dialogue se choisit parmi exactement ceux que sa scène déclare, entier ou par son identifiant ; une scène sans dialogue ne l’offre pas (#3606 M1d)', () => {
    const dialogue = (id: string) => ({ id, start: { id: 'n1' }, nodes: [{ id: 'n1', choix: [] }] });
    const scene = { ...emptyScene('m1d', 6, 6), dialogues: [dialogue('dlg-a'), dialogue('dlg-b')] };
    const pose = poser('humain', 1, NARRATIF_VIDE, scene);
    const id = idDe(pose);
    const ent = entiteDeLaSelection(sceneEditee(pose), pose.sel)!;
    expect(choixDuChamp('entite', ent, ['dialogueId'], cadreDeLaSession(pose))!.map((c) => c.valeur)).toEqual([{ id: 'dlg-a' }, { id: 'dlg-b' }]);
    expect(choixDuChamp('entite', ent, ['dialogueId', 'id'], cadreDeLaSession(pose))!.map((c) => c.valeur)).toEqual(['dlg-a', 'dlg-b']);
    const choisi = jouer(pose, valeur(id, ['dialogueId'], { id: 'dlg-a' }), valeur(id, ['dialogueId', 'id'], 'dlg-b'));
    expect(entiteDeLaSelection(sceneEditee(choisi), choisi.sel)?.dialogueId).toEqual({ id: 'dlg-b' });
    expect([refusDeLaValeur(choisi, valeur(id, ['dialogueId', 'id'], 'dlg-z')), refusDeLaValeur(pose, valeur(id, ['dialogueId'], { id: 'dlg-z' }))]).toEqual(['horsSorte', 'horsSorte']);
    const sansDialogue = poser('humain', 1);
    expect(formulaireDe('entite', entiteDeLaSelection(sceneEditee(sansDialogue), sansDialogue.sel)!, cadreDeLaSession(sansDialogue)).map((f) => f.key)).not.toContain('dialogueId');
    expect(refusDeLaValeur(sansDialogue, valeur(idDe(sansDialogue), ['dialogueId'], { id: 'dlg-a' }))).toBe('nonOffert');
  });

  it('la référence locale d’un effet se choisit parmi exactement sa portée : les scènes du projet, les personnages de la scène, ses marchands (#3606 M2d)', () => {
    const place: Scene = {
      ...emptyScene('place', 6, 6),
      entities: [
        { id: 'medecin', kind: 'personnage', creature: { id: 'humain' }, pos: { x: 1, y: 1 }, merchant: { merchantArchetype: { id: 'medecin' } } },
        { id: 'badaud', kind: 'personnage', creature: { id: 'humain' }, pos: { x: 2, y: 1 } },
        { id: 'brasero', kind: 'prop', decor: { id: 'brasero' }, pos: { x: 3, y: 3 } },
      ],
    } as Scene;
    const projet = { scenes: [place, emptyScene('ruelle', 4, 4)] };
    const offerts = (effect: Effect, champ: string) => {
      const declencheur = { id: 't', rect: { x: 0, y: 0, w: 1, h: 1 }, flow: { kind: 'sequence' as const, etapes: [{ kind: 'effet' as const, effet: effect }] } };
      return choixDuChamp('declencheur', declencheur, ['flow', 'etapes', 0, 'effet', champ, 'id'], { scene: place, projet: { scenes: projet.scenes, narratif: NARRATIF_VIDE }, source: SANS_SOURCE, catalogue: catalogueDuProcessus() })!.map((c) => c.valeur);
    };
    expect(offerts({ type: 'transition', scene: { id: 'place' } }, 'scene')).toEqual(['place', 'ruelle']);
    expect(offerts({ type: 'medicalAid', acts: [{ act: 'blessures' }], entityId: { id: 'medecin' } }, 'entityId')).toEqual(['medecin', 'badaud']);
    expect(offerts({ type: 'openMerchant', entityId: { id: 'medecin' } }, 'entityId')).toEqual(['medecin']);
  });

  it.each([
    [{ type: 'setVessel', navire: { id: 'cogue' } }, 'navire', 'loup-imperial', ['diligence', 'navire-inconnu']],
    [{ type: 'castSpell', casterId: 'lanceur', spell: { id: 'chute' } }, 'spell', 'flechette', ['sort-inconnu']],
    [{ type: 'learnSpell', spell: { id: 'chute' } }, 'spell', 'flechette', ['sort-inconnu']],
  ] as const satisfies readonly (readonly [Effect, string, string, readonly string[]])[])(
    'la référence de l’effet %j se choisit et s’écrit dans son catalogue',
    (effet, champ, cible, refuses) => {
      const declencheur = { id: 't', rect: { x: 0, y: 0, w: 1, h: 1 }, flow: { kind: 'effet', effet } } as const;
      const chemin = ['flow', 'effet', champ, 'id'];
      const porteur = { sorte: 'declencheur', id: declencheur.id } as const;
      const s = jouer(ouverteSur({ ...emptyScene('effet', 4, 4), triggers: [declencheur] }), { geste: 'selectionner', porteur });
      const zones = { 'editeur.inspecteur': inspecteurDeLaSession(s) };
      const jeu = (valeur: string) => ({ type: 'valeur', args: [porteur, chemin, valeur] });
      const geste = gesteDuFormulaire(zones, jeu(cible));
      expect(geste?.geste).toBe('valeur');
      const ecrite = jouer(s, geste!);
      expect(sceneEditee(ecrite).triggers[0].flow).toEqual({ kind: 'effet', effet: { ...effet, [champ]: { id: cible } } });
      for (const id of refuses) expect(gesteDuFormulaire(zones, jeu(id))).toBeUndefined();
    },
  );

  it('un profil personnalisé s’ajoute neuf au nom du personnage ou copié de sa créature du Bestiaire, puis s’écrit champ par champ, l’identifiant d’un Talent au catalogue ; une autre valeur entière est refusée (#3606 M1b)', () => {
    const ombre = poser('l-ombre-du-fleuve', 1);
    const id = idDe(ombre);
    const ent = entiteDeLaSelection(sceneEditee(ombre), ombre.sel)!;
    const creature = findCreatureById('l-ombre-du-fleuve')!;
    expect(choixDuChamp('entite', ent, ['statblock'], cadre())!.map((c) => c.valeur)).toEqual([emptyStatblock(creature.label), statblockDeLaCreature(creature, id, sourceDeLaGraine)]);
    const copie = jouer(ombre, valeur(id, ['statblock'], statblockDeLaCreature(creature, id, sourceDeLaGraine)), valeur(id, ['statblock', 'char', 'force'], 42), valeur(id, ['statblock', 'talents'], [{ id: 'affable' }]));
    expect(entiteDeLaSelection(sceneEditee(copie), copie.sel)?.statblock).toEqual({ ...statblockDeLaCreature(creature, id, sourceDeLaGraine), char: { ...statblockDeLaCreature(creature, id, sourceDeLaGraine).char, force: 42 }, talents: [{ id: 'affable' }] });
    const talent = formulaireDe('entite', entiteDeLaSelection(sceneEditee(copie), copie.sel)!, cadre()).find((f) => f.key === 'statblock')!;
    const idDuTalent = champsDeclares(elementDuNoeud(champsDeclares(talent.noeud)!.find(([cle]) => cle === 'talents')![1]))!.find(([cle]) => cle === 'id')![1];
    expect(choixDuNoeud(idDuTalent)!.map((o) => o.valeur), 'l’identifiant d’un Talent : chaque Talent du catalogue').toEqual(talents.map((t) => t.id));
    expect(refusDeLaValeur(ombre, valeur(id, ['statblock'], { type: 'statblock', label: 'autre', char: {} })), 'ni neuf ni copié').toBe('horsSorte');
  });

  it('un preset du narratif se choisit parmi ceux qu’il déclare, par son nom ; sans preset au narratif ni posé, il n’est pas offert (#3606 M1b)', () => {
    const narratif = { ...NARRATIF_VIDE, presetsPnj: [{ id: 'aubergiste', base: { id: 'humain' }, profil: { label: 'Aubergiste' } }] };
    const pose = poser('humain', 1, narratif as typeof NARRATIF_VIDE);
    const id = idDe(pose);
    const ent = entiteDeLaSelection(sceneEditee(pose), pose.sel)!;
    expect(choixDuChamp('entite', ent, ['presetId'], cadre(narratif as typeof NARRATIF_VIDE))).toEqual([{ valeur: 'aubergiste', libelle: 'Aubergiste', refus: null }]);
    expect(entiteDeLaSelection(sceneEditee(jouer(pose, valeur(id, ['presetId'], 'aubergiste'))), pose.sel)?.presetId).toBe('aubergiste');
    expect(formulaireDe('entite', ent, cadre()).map((f) => f.key)).not.toContain('presetId');
  });

  it('pour chaque créature du Bestiaire, chaque profil offert, sans refus, s’écrit en une entité que le schéma admet (#3606 M1b, #5766)', () => {
    const fautives: string[] = [];
    for (const c of creatures) {
      const ent = { id: 'e1', kind: 'personnage', pos: { x: 1, y: 1 }, creature: { id: c.id } } as const;
      for (const choix of choixDuChamp('entite', ent, ['statblock'], cadre()) ?? []) {
        if (choix.refus !== null) { fautives.push(`${c.id} : ${choix.libelle} — ${choix.refus}`); continue; }
        const ecrite = avecLaValeurDuPorteur('entite', ent, ['statblock'], choix.valeur, cadre());
        if (!ecrite.ok || !parserSousCatalogue(sceneEntitySchema, ecrite.valeur, catalogueDuProcessus()).success) fautives.push(`${c.id} : ${choix.libelle}`);
      }
    }
    expect(fautives).toEqual([]);
  });

  it('un PNJ de carrière ne se voit offrir ni profil personnalisé, ni preset, ni tenue, qu’il ne porte pas ; le reste de son apparence, si (#3606 M1b, M1c)', () => {
    const narratif = { ...NARRATIF_VIDE, presetsPnj: [{ id: 'aubergiste', base: { id: 'humain' }, profil: { label: 'Aubergiste' } }] } as typeof NARRATIF_VIDE;
    const pnj = { id: 'p', kind: 'personnage', pos: { x: 1, y: 1 }, creature: { id: 'humain' }, carrieres: { medecin: 3 } } as const;
    expect(refusDeLEntite(pnj, catalogueDuProcessus())).toEqual([]);
    const champs = formulaireDe('entite', pnj, cadre(narratif)).map((f) => f.key);
    expect([champs.includes('statblock'), champs.includes('presetId')]).toEqual([false, false]);
    const s = ouverteSur({ ...emptyScene('m1b', 4, 4), entities: [pnj] }, false, narratif);
    expect([refusDeLaValeur(s, valeur('p', ['statblock'], emptyStatblock()))]).toEqual(['nonOffert']);
    const habille = jouer(s, valeur('p', ['appearance'], {}));
    expect([refusDeLaValeur(habille, valeur('p', ['appearance', 'tenue'], 'nu')), refusDeLaValeur(habille, valeur('p', ['appearance', 'sex'], 'F'))]).toEqual(['nonOffert', null]);
  });

  it('les options : tous les Traits, ceux de la fiche en tête puis les Traits standard (LDB 76 l.11, l.35) ; une note « swap » de la fiche se pose entière', () => {
    const griffon = poser('griffon-zoo-imperial', 1);
    const id = idDe(griffon);
    const avecTrait = jouer(griffon, valeur(id, ['combat'], {}), valeur(id, ['combat', 'optionals'], [{ id: 'rapide' }]));
    const ent = entiteDeLaSelection(sceneEditee(avecTrait), avecTrait.sel)!;
    const offerts = choixDuChamp('entite', ent, ['combat', 'optionals', 0, 'id'], cadre())!.map((o) => o.valeur);
    const facultatifs = findCreatureById('griffon-zoo-imperial')!.optionals.flatMap((o) => ('id' in o && offerts.includes(o.id) ? [o.id] : []));
    const standard = traits.filter((t) => t.standard && !facultatifs.includes(t.id)).map((t) => t.id);
    expect(offerts).toHaveLength(traits.length);
    expect(offerts.slice(0, facultatifs.length + standard.length)).toEqual([...facultatifs, ...standard]);
    const note = findCreatureById('griffon-zoo-imperial')!.optionals.find((o) => 'note' in o && o.note === 'swap');
    const variantes = choixDuChamp('entite', ent, ['combat', 'optionals', 0], cadre())!;
    expect(variantes.map((v) => v.valeur)).toEqual([{ id: 'rapide' }, note]);
    const posee = jouer(avecTrait, valeur(id, ['combat', 'optionals', 0], note));
    expect(entiteDeLaSelection(sceneEditee(posee), posee.sel)?.combat?.optionals).toEqual([note]);
    const editee = jouer(posee, valeur(id, ['combat', 'optionals', 0, 'blessures'], 30));
    expect(entiteDeLaSelection(sceneEditee(editee), editee.sel)?.combat?.optionals?.[0], 'posée, la note s’édite').toEqual({ ...note, blessures: 30 });
  });

  it('les fautes croisées d’une entité (`refusDeLEntite`) : le type non nommé, deux corps, le PNJ de carrière fautif, le calage et le cap d’un décor, que le `superRefine` de `sceneEntitySchema` dit à leur champ (#1882)', () => {
    const fixtures = {
    sansPorteur: { id: 'p', kind: 'personnage', pos: { x: 0, y: 0 } },
    deuxCorps: { id: 'p', kind: 'personnage', pos: { x: 0, y: 0 }, creature: { id: 'humain' }, vehicule: { id: 'cogue' } },
    carriereSurStatbloc: { id: 'p', kind: 'personnage', pos: { x: 0, y: 0 }, creature: { id: 'humain' }, carrieres: { soldat: 1 }, appearance: { tenue: 'soldat' } },
    volumiqueEnDiagonale: { id: 'd', kind: 'prop', pos: { x: 0, y: 0 }, decor: { id: 'brasero' }, facing: 'NE' },
    decorHorsDeSaCase: { id: 'd', kind: 'prop', pos: { x: 0, y: 0 }, decor: { id: 'brasero' }, calage: { x: 2, y: 0 } },
    admise: { id: 'p', kind: 'personnage', pos: { x: 0, y: 0 }, creature: { id: 'humain' } },
    } as const;
    const fautes = (ent: (typeof fixtures)[keyof typeof fixtures]) => refusDeLEntite(ent as EntiteAJuger, catalogueDuProcessus());
    expect(fautes(fixtures.sansPorteur).map((f) => f.chemin)).toEqual([['creature']]);
    expect(fautes(fixtures.deuxCorps).map((f) => f.chemin)).toEqual([['vehicule']]);
    expect(fautes(fixtures.carriereSurStatbloc)).toEqual([{ chemin: ['carrieres'], message: 'un PNJ de carrière porte la tenue de sa carrière actuelle, sans tenue d’auteur' }]);
    expect(fautes(fixtures.volumiqueEnDiagonale).map((f) => f.chemin)).toEqual([['facing']]);
    expect(fautes(fixtures.decorHorsDeSaCase).map((f) => f.chemin), 'le calage d’un décor dans sa case (#3731)').toEqual([['calage', 'x']]);
    expect(fautes(fixtures.admise)).toEqual([]);

    // Accord : le parse dit exactement ces fautes, à leur champ.
    for (const [nom, ent] of Object.entries(fixtures)) {
      const issues = parserSousCatalogue(sceneEntitySchema, ent, catalogueDuProcessus()).error?.issues.filter((i) => i.code === 'custom') ?? [];
      expect(issues.map((i) => ({ chemin: i.path, message: i.message })), nom).toEqual(fautes(ent));
    }
  });
});

const eauDuBassin = {
  id: 'eau', type: 'terrains', label: 'Eau du bassin', maison: 'Bassin du banc',
  ascii: '~', swatch: '#224466', stops: {}, walkable: false, priority: 0,
} satisfies NonNullable<LivreDeTest['terrains.json']>[number];

describe('le navire de la scène éditée (#3772)', () => {
  const bassin = (metresPerTile = 2) => ({ ...emptyScene('bassin', 24, 24), metresPerTile });
  const poserLaCaraque = (s: SessionDEdition, cap: 'N' | 'E' | 'S' | 'O' = 'E') =>
    [{ geste: 'outil', outil: { mode: 'navire', ref: 'caraque', cap } }, { geste: 'appui', point: point(10, 6) }].reduce<SessionDEdition>((t, g) => editer(t, g as GesteDEdition), s);
  const caraque: Scene['entities'][number] = { id: 'navire-0', kind: 'personnage', vehicule: { id: 'caraque' }, pos: { x: 10, y: 6 }, facing: 'E', label: 'Caraque' };

  it('l’outil navire pose la caraque à la case visée, à son cap, sélectionnée : la scène éditée ne porte que son entité', () => {
    const s = poserLaCaraque(ouverteSur(bassin()));
    expect(sceneEditee(s)).toEqual({ ...bassin(), entities: [caraque] });
    expect(s.sel).toEqual({ type: 'entity', id: 'navire-0' });
    expect(s.historique.passe).toHaveLength(1);
  });

  it('ses ponts sont des couches de la vue, où l’on vise : une case de pont désigne le navire, un personnage s’y pose', () => {
    const s = poserLaCaraque(ouverteSur(bassin()));
    expect(vueDeLaScene(s).layers.map((l) => l.z)).toEqual([0, 1, 2, 3]);
    const surLePont = editer(editer(s, { geste: 'outil', outil: { mode: 'selection' } }), { geste: 'couche', z: 2 });
    expect(surLePont.z).toBe(2);
    const [x, y] = garanti([...provenanceDesNavires(vueDeLaScene(s)).cases.keys()].find((cle) => cle.endsWith(',2')), 'pont', 'case du pont 2').split(',').map(Number);
    const vise = editer(surLePont, { geste: 'appui', point: point(x, y) });
    expect([vise.sel, vise.pointee]).toEqual([{ type: 'entity', id: 'navire-0' }, { x, y, z: 2 }]);
    const marin = editer(editer(surLePont, { geste: 'outil', outil: { mode: 'entite', kind: 'personnage', ref: 'humain' } }), { geste: 'appui', point: point(x, y) });
    expect(sceneEditee(marin).entities.find((e) => e.creature?.id === 'humain')).toMatchObject({ pos: { x, y }, z: 2 });
    const duplique = editer(marin, { geste: 'dupliquer' });
    const copie = entiteDeLaSelection(sceneEditee(duplique), duplique.sel)!;
    expect(sceneEditee(duplique).entities).toHaveLength(sceneEditee(marin).entities.length + 1);
    expect(copie.z).toBe(2);
    expect(isWalkable(vueDeLaScene(duplique), copie.pos.x, copie.pos.y, 2)).toBe(true);
    expect(sceneEditee(duplique).layers.map((l) => l.z)).toEqual([0]);
    expect(avertissementsDeLaSession(marin).map((w) => w.message).filter((m) => m.includes('inexistant'))).toEqual([]);
    expect(sceneEditee(marin).layers.map((l) => l.z), 'la scène éditée ne reçoit aucune couche des ponts').toEqual([0]);
  });

  const coqueSurLEau = (metresPerTile: number) => {
    const eau = buildScene({ id: 'eau', label: 'Eau', size: [48, 32], terrain: 'eau', metresPerTile });
    const coque = { ...caraque, pos: { x: 14, y: 14 } } satisfies Scene['entities'][number];
    const s = ouverteSur({ ...eau, entities: [coque] });
    return editer(s, { geste: 'selectionner', porteur: { sorte: 'entite', id: coque.id } });
  };

  it('dupliquer une coque à l’échelle du pas réserve toute sa flottaison (#3709)', () => {
    const s = coqueSurLEau(2);
    const empreinte = provenanceDesNavires(sceneEditee(s)).flottaison;
    expect(empreinte.size).toBeGreaterThan(1);
    const duplique = editer(s, { geste: 'dupliquer' });
    expect(sceneEditee(duplique).entities).toHaveLength(2);
    const occupees = provenanceDesNavires(sceneEditee(duplique)).flottaison;
    expect(occupees.size).toBe(2 * empreinte.size);
    for (const [caseOriginale, id] of empreinte) expect(occupees.get(caseOriginale)).toBe(id);
  });

  it('le duplicata sur l’eau réserve les ponts du véhicule sous le catalogue de la session', () => {
    const fiche = navireDuLivreDeTest();
    const banc = catalogueDuBanc();
    const catA = catalogueDeTest({
      // Les ponts du navire se posent dans la vue de l'éditeur : les documents qu'une pose lit sont ceux du banc.
      ...livreDe(banc),
      'terrains.json': [eauDuBassin, ...banc['terrains.json'].filter((t) => t.id !== eauDuBassin.id)],
      'books.json': [...banc['books.json'], { id: 'livre-du-navire-de-test', type: 'books', label: 'Livre du navire', abbr: 'NAV', langue: 'VF', folder: null }],
      'vehicles.json': [fiche],
    });
    const catB = catalogueDeTest({ ...livreDe(catA), 'vehicles.json': [vehiculeDuLivreDeTest(fiche.id)] });
    const eau = buildScene({ id: 'eau', label: 'Eau', size: [48, 32], terrain: 'eau', metresPerTile: 2 });
    const coque = navire('E', { pos: { x: 14, y: 14 } });
    const projet = { scenes: [{ ...eau, entities: [coque] }], narratif: NARRATIF_VIDE } as ProjetDEdition;
    for (const [cat, nombre] of [[catA, 2], [catB, 1], [catA, 2]] as const) {
      const session = ouvrirLEdition(projet, { duDepot: false }, cat);
      const choisie = editer(session, { geste: 'selectionner', porteur: { sorte: 'entite', id: coque.id } });
      const scene = sceneEditee(editer(choisie, { geste: 'dupliquer' }));
      expect(scene.entities).toHaveLength(nombre);
      if (cat === catA) {
        const rectangles = scene.entities.map((e) => garanti(rectangleDesPonts(scene, e, cat), e.id, 'rectangle de flottaison'));
        expect(rectangles.map(({ w, h }) => [w, h])).toEqual([[17, 1], [17, 1]]);
        expect(massFootprintCells(rectangles).size).toBe(34);
      }
    }
  });

  it('dupliquer une coque à l’échelle de la mer la pose sur l’eau hors de l’empreinte 4 × 4 de l’original (#3709)', () => {
    const s = coqueSurLEau(10);
    const duplique = editer(s, { geste: 'dupliquer' });
    expect(sceneEditee(duplique).entities).toHaveLength(2);
    const copie = entiteDeLaSelection(sceneEditee(duplique), duplique.sel);
    expect(copie).toMatchObject({ vehicule: { id: 'caraque' }, pos: { x: 10, y: 10 } });
  });

  it('une couche que seuls les ponts posent ne se retire pas ; ajouter une couche la pose au-dessus des ponts', () => {
    const s = editer(poserLaCaraque(ouverteSur(bassin())), { geste: 'couche', z: 3 });
    expect(editer(s, { geste: 'retirerCouche' })).toBe(s);
    const ajoutee = editer(s, { geste: 'ajouterCouche' });
    expect([ajoutee.z, sceneEditee(ajoutee).layers.map((l) => l.z)]).toEqual([4, [0, 4]]);
  });

  it('le cap change à l’inspecteur : ses ponts tournent avec lui, la scène éditée ne porte toujours que son entité', () => {
    const s = poserLaCaraque(ouverteSur(bassin()));
    expect(editer(s, { geste: 'entite', patch: { facing: 'N' } })).toBe(s);
    const selection = editer(s, { geste: 'outil', outil: { mode: 'selection' } });
    const prise = editer(selection, { geste: 'appui', point: point(10, 6) });
    expect(editer(prise, { geste: 'glisse', point: point(6, 7) })).toBe(prise);
    const glisse = editer(prise, { geste: 'glisse', point: point(10, 7) });
    const fin = editer(glisse, { geste: 'relache', point: point(10, 7) });
    const tourne = editer(fin, { geste: 'entite', patch: { facing: 'N' } });
    expect(sceneEditee(tourne)).toEqual({ ...bassin(), entities: [{ ...caraque, pos: { x: 10, y: 7 }, facing: 'N' }] });
    const empriseDe = (t: SessionDEdition) => [...provenanceDesNavires(vueDeLaScene(t)).cases.keys()].map((cle) => cle.split(',').map(Number));
    const etendue = (cases: number[][], axe: 0 | 1) => Math.max(...cases.map((c) => c[axe])) - Math.min(...cases.map((c) => c[axe])) + 1;
    expect([etendue(empriseDe(s), 0), etendue(empriseDe(s), 1)]).toEqual([18, 5]);
    expect([etendue(empriseDe(tourne), 0), etendue(empriseDe(tourne), 1)]).toEqual([5, 18]);
  });

  it('une scène qui n’est pas à l’échelle de son plan refuse le navire', () => {
    const s = poserLaCaraque(ouverteSur(bassin(10)));
    expect(sceneEditee(s).entities).toEqual([]);
    expect(s.historique.passe).toEqual([]);
  });

  it('un navire chargé de biais ne fait pas tomber la vue : ses ponts ne s’y posent pas, et l’avertissement le dit', () => {
    const s = ouverteSur({ ...bassin(), entities: [{ ...caraque, facing: 'NE' }] } as Scene);
    expect(vueDeLaScene(s).layers.map((l) => l.z)).toEqual([0]);
    expect(avertissementsDeLaSession(s).filter((w) => w.refId === 'navire-0').map((w) => [w.level, w.message])).toEqual([
      ['error', expect.stringContaining("navire « caraque » au cap NE — un navire à ponts ne prend qu'un cap cardinal (N/E/S/O)")],
    ]);
  });

  it('le formulaire tiré du schéma n’écrit pas le cap d’un navire : seul le choix du cap le tourne, aux cardinaux', () => {
    const s = poserLaCaraque(ouverteSur(bassin()));
    expect(refusDeLaValeur(s, { geste: 'valeur', porteur: { sorte: 'entite', id: 'navire-0' }, chemin: ['facing'], valeur: 'NE' })).toBe('nonOffert');
    expect(capsOfferts(garanti(sceneEditee(s).entities[0], 'navire', 'entité'), s.catalogue)).toEqual(['N', 'E', 'S', 'O']);
  });

  it('la validation lit le monde sur la vue : un départ, une empreinte, une chute, un appui sur un pont de la caraque, sans faux avertissement', () => {
    const vue = poserLesNavires({ ...bassin(), entities: [caraque] } as Scene);
    const [x, y] = garanti([...provenanceDesNavires(vue).cases.keys()].map((cle) => cle.split(',').map(Number))
      .find(([cx, cy, cz]) => cz === 2 && isWalkable(vue, cx, cy, 2)), 'pont', 'case marchable du pont 2');
    const depart = (p: { x: number; y: number }) => ({ ...bassin(), entities: [caraque, { id: 'depart', kind: 'heroStart', pos: p, z: 2 }] } as Scene);
    expect(validateScene([depart({ x, y })]).filter((w) => w.refId === 'depart' || w.message.includes('inatteignable'))).toEqual([]);
    const [bx, by] = garanti([...provenanceDesNavires(vue).cases.keys()].map((cle) => cle.split(',').map(Number))
      .find(([cx, cy, cz]) => cz === 2 && !isWalkable(vue, cx, cy, 2)), 'pont', 'case barrée du pont 2');
    expect(validateScene([depart({ x: bx, y: by })]).filter((w) => w.refId === 'depart').map((w) => w.message), 'une case barrée du pont se dit')
      .toEqual([expect.stringContaining("la case n'est pas marchable")]);
    const abordage = (p: { x: number; y: number }) => validateScene([{ ...bassin(), entities: [caraque, { id: 'marin', kind: 'personnage', creature: { id: 'humain' }, pos: p, z: 2 }],
      encounters: [{ id: 'abordage', members: [{ entityId: { id: 'marin' } }] }] } as Scene]).filter((w) => w.refId === 'marin' && w.message.includes('non marchable'));
    expect([abordage({ x, y }).length, abordage({ x: bx, y: by }).length], 'l’empreinte d’un membre se juge sur le pont').toEqual([0, 1]);
    const chute = (to: { x: number; y: number }) => validateScene([{ ...bassin(), entities: [caraque],
      triggers: [{ id: 'saut', rect: { x: 0, y: 0, w: 1, h: 1 }, flow: flowFromEffects([{ type: 'fall', target: 'groupe', metres: 2, to: { ...to, z: 2 } }] as Effect[]) }] } as Scene])
      .filter((w) => w.refId === 'saut' && w.message.startsWith('Chute')).length;
    expect([chute({ x, y }), chute({ x: bx, y: by })], 'l’atterrissage d’une chute se juge sur le pont').toEqual([0, 1]);
    const lettre = garanti(vue.entities.filter((e) => e.kind === 'prop' && e.id.startsWith('navire-0-'))
      .map((sup) => ({ id: 'lettre', kind: 'prop' as const, decor: { id: 'lettre' }, pos: sup.pos, z: sup.z, sur: sup.id })).find((e) => !fauteDAppui(vue, e)), 'pont', 'décor du pont qui porte');
    expect(validateScene([{ ...bassin(), entities: [caraque, lettre] } as Scene]).filter((w) => w.refId === 'lettre'), 'un décor posé sur un décor du pont tient').toEqual([]);
  });

  it('la volée lit la vue : ses étages comptent les ponts, et une couche que seuls les ponts posent la refuse', () => {
    const s = editer(editer(poserLaCaraque(ouverteSur(bassin())), { geste: 'outil', outil: { mode: 'escalier', toZ: 2 } }), { geste: 'appui', point: point(2, 2) });
    expect(s.volee).toHaveLength(1);
    expect(planDeLaVolee(s)).not.toEqual({ ok: false, reason: 'étage to=z2 inexistant' });
    const surLePont = editer(editer(s, { geste: 'couche', z: 2 }), { geste: 'outil', outil: { mode: 'escalier', toZ: 3 } });
    expect(planDeLaVolee(surLePont)).toEqual({ ok: false, reason: "couche z2 des seuls ponts d'un navire : la volée ne s'y écrit pas" });
  });

  it('changer d’échelle vers celle du plan pose les ponts d’un navire, toujours à un cap cardinal', () => {
    const s = editer(ouverteSur({ ...bassin(3), entities: [caraque] } as Scene), { geste: 'scene', patch: { scalaires: { metresPerTile: 2 } } });
    expect(vueDeLaScene(s).layers.map((l) => l.z)).toEqual([0, 1, 2, 3]);
  });
});

describe('les actions d’un décor au formulaire tiré du schéma (#3606 M1e)', () => {
  const jouer = (s: SessionDEdition, ...gestes: GesteDEdition[]) => gestes.reduce(editer, s);
  const poser = (ref: string) => jouer(ouverte(), { geste: 'outil', outil: { mode: 'entite', kind: 'prop', ref } }, { geste: 'appui', point: point(1, 1) }, { geste: 'relache', point: point(1, 1) });
  const decor = (s: SessionDEdition) => entiteDeLaSelection(sceneEditee(s), s.sel)!;
  const valeur = (s: SessionDEdition, chemin: Segment[], v?: unknown): Extract<GesteDEdition, { geste: 'valeur' }> => ({ geste: 'valeur', porteur: { sorte: 'entite', id: decor(s).id }, chemin, ...(v === undefined ? {} : { valeur: v }) });
  const choixDuDecor = (s: SessionDEdition, chemin: Segment[]) => choixDuChamp('entite', decor(s), chemin, cadreDeLaSession(s))?.map((c) => c.valeur);
  const fouille = (id: string) => ({ id, flow: { kind: 'sequence', etapes: [] }, unique: true });

  it('la surélévation du décor se relit après réouverture, se corrige et s’efface', () => {
    const pose = poser('brasero');
    const haut = jouer(pose, valeur(pose, ['sureleveM'], 1.25));
    const rouvert = jouer(ouverteSur(sceneEditee(haut)), { geste: 'selectionner', porteur: { sorte: 'entite', id: decor(haut).id } });
    expect(decor(rouvert).sureleveM).toBe(1.25);
    expect(refusDeLaValeur(rouvert, valeur(rouvert, ['sureleveM'], -1))).not.toBeNull();
    const corrige = jouer(rouvert, valeur(rouvert, ['sureleveM'], 0.8));
    expect(decor(corrige).sureleveM).toBe(0.8);
    expect(decor(jouer(corrige, valeur(corrige, ['sureleveM'])))).not.toHaveProperty('sureleveM');
  });

  it('une action s’ajoute sous le premier identifiant libre, s’écrit champ par champ, se renomme par son geste dédié sous un identifiant libre seulement ; la dernière retirée, l’utilisable part', () => {
    const pose = poser('brasero');
    expect(formulaireDe('entite', decor(pose), cadreDeLaSession(pose)).map((f) => f.key)).toEqual(['biaisDeg', 'echelle', 'sureleveM', 'verrous', 'usable']);
    expect(decor(jouer(pose, valeur(pose, ['biaisDeg'], 20))).biaisDeg, 'le biais au-delà du cap s’écrit').toBe(20);
    expect(refusDeLaValeur(pose, valeur(pose, ['biaisDeg'], 45)), 'un demi-cran se dit par le cap').not.toBeNull();
    expect(choixDuDecor(pose, ['usable']), 'l’utilisable absent se pose avec sa première action').toEqual([{ actions: [fouille('fouiller')] }]);
    const une = jouer(pose, valeur(pose, ['usable'], { actions: [fouille('fouiller')] }));
    const seconde = { ...fouille('fouiller-2'), label: 'Fouiller' };
    expect(choixDuDecor(une, ['usable', 'actions', 1]), 'hors de l’identifiant du catalogue, l’action neuve porte son libellé').toEqual([seconde]);
    const deux = jouer(une, valeur(une, ['usable', 'actions'], [fouille('fouiller'), seconde]));
    const ecrite = jouer(deux, valeur(deux, ['usable', 'actions', 1, 'label'], 'Ouvrir le coffre'), valeur(deux, ['usable', 'actions', 1, 'consume'], true),
      valeur(deux, ['usable', 'actions', 1, 'unique'], false), valeur(deux, ['usable', 'actions', 1, 'temps'], { minutes: 0 }), valeur(deux, ['usable', 'actions', 1, 'temps', 'minutes'], 5));
    expect(decor(ecrite).usable?.actions?.[1]).toEqual({ id: 'fouiller-2', label: 'Ouvrir le coffre', flow: { kind: 'sequence', etapes: [] }, consume: true, unique: false, temps: { minutes: 5 } });
    expect(refusDeLaValeur(ecrite, valeur(ecrite, ['usable', 'actions', 1, 'id'], 'coffre')), 'l’identifiant ne s’écrit qu’à son geste dédié').toBe('nonOffert');
    const pas = flowFromEffects([{ type: 'endDialogue' }]);
    const enchainee = jouer(ecrite, valeur(ecrite, ['usable', 'actions', 1, 'flow'], pas));
    expect(decor(enchainee).usable?.actions?.[1].flow, 'l’enchaînement s’écrit entier').toEqual(pas);
    expect(refusDeLaValeur(ecrite, valeur(ecrite, ['usable', 'actions', 1, 'flow', 'etapes'], [null])), 'un pas que son schéma ne bâtit pas').toEqual({ regle: 'Entrée invalide : objet attendu, null reçu' });
    const renommee = jouer(ecrite, { geste: 'identifier', element: 'fouiller-2', id: ' coffre ' });
    expect(decor(renommee).usable?.actions?.map((a) => a.id)).toEqual(['fouiller', 'coffre']);
    expect(jouer(renommee, { geste: 'identifier', element: 'coffre', id: 'fouiller' }), 'un identifiant déjà porté : aucun cran').toBe(renommee);
    expect(jouer(renommee, { geste: 'identifier', element: 'coffre', id: ' ' }), 'un identifiant vide : aucun cran').toBe(renommee);
    const retiree = jouer(renommee, valeur(renommee, ['usable', 'actions'], [decor(renommee).usable!.actions![1]]), valeur(renommee, ['usable', 'actions'], []));
    expect(decor(retiree).usable).toBeUndefined();
  });

  it('le prix d’une action se crée, se modifie et se supprime ; un montant à dé est refusé (MyEdO/game#5468)', () => {
    const brasero = poser('brasero');
    const une = jouer(brasero, valeur(brasero, ['usable'], { actions: [fouille('fouiller')] }));
    const prix = (s: SessionDEdition) => decor(s).usable?.actions?.[0].price;
    const pose = jouer(une, valeur(une, ['usable', 'actions', 0, 'price'], valeurNeuveDe(prixSchema)));
    expect(prix(pose), 'le prix absent se pose vide').toEqual(valeurNeuveDe(prixSchema));
    const cree = jouer(pose, valeur(pose, ['usable', 'actions', 0, 'price', 'montant', 'brass'], 12));
    expect(prix(cree)).toEqual({ montant: { brass: 12 }, payeur: 'groupe' });
    const modifie = jouer(cree, valeur(cree, ['usable', 'actions', 0, 'price', 'montant', 'brass'], { bonusOf: 'sociabilite' }),
      valeur(cree, ['usable', 'actions', 0, 'price', 'payeur'], 'compagnie'));
    expect(prix(modifie)).toEqual({ montant: { brass: { bonusOf: 'sociabilite' } }, payeur: 'compagnie' });
    expect(refusDeLaValeur(modifie, valeur(modifie, ['usable', 'actions', 0, 'price', 'montant', 'brass'], { dice: { n: 1, sides: 10 } })), 'un prix se lit avant tout jet').not.toBeNull();
    const supprime = jouer(modifie, valeur(modifie, ['usable', 'actions', 0, 'price']));
    expect(decor(supprime).usable?.actions?.[0]).toEqual(fouille('fouiller'));
  });

  it('l’utilisable ne s’écrit entier, retrait compris, que s’il n’emporte que ce que le formulaire offre : avec l’assise posée à ses places, refusé ; sans elle, admis', () => {
    const table = jouer(poser('table-ronde-4-tabourets'), { geste: 'entite', patch: { assise: true } });
    const actions = decor(table).usable?.actions ?? [];
    const assise = jouer(table, valeur(table, ['usable', 'actions'], [...actions, ...choixDuDecor(table, ['usable', 'actions', actions.length])!]));
    const usable = (s: SessionDEdition) => formulaireDe('entite', decor(s), cadreDeLaSession(s)).find((f) => f.key === 'usable')!;
    expect(usable(assise).contexte!.ecrivable(['usable'], decor(assise).usable)).toBe(false);
    expect([refusDeLaValeur(assise, valeur(assise, ['usable'])), refusDeLaValeur(assise, valeur(assise, ['usable'], {}))]).toEqual(['nonOffert', 'nonOffert']);
    const brasero = poser('brasero');
    const sansAssise = jouer(brasero, valeur(brasero, ['usable'], { actions: [fouille('fouiller')] }));
    expect(usable(sansAssise).contexte!.ecrivable(['usable'], decor(sansAssise).usable)).toBe(true);
    expect(decor(jouer(sansAssise, valeur(sansAssise, ['usable']))).usable).toBeUndefined();
  });

  it('l’assise posée à ses places reste quand la dernière action part', () => {
    const table = jouer(poser('table-ronde-4-tabourets'), { geste: 'entite', patch: { assise: true } });
    const actions = decor(table).usable?.actions ?? [];
    const neuve = choixDuDecor(table, ['usable', 'actions', actions.length])!;
    const avec = jouer(table, valeur(table, ['usable', 'actions'], [...actions, ...neuve]));
    expect(decor(avec).usable?.actions).toHaveLength(actions.length + 1);
    expect(decor(jouer(avec, valeur(avec, ['usable', 'actions'], []))).usable).toEqual({ assise: true });
  });
});

describe('les postes d’une coque au formulaire tiré du schéma (#3606 M1f)', () => {
  const jouer = (s: SessionDEdition, ...gestes: GesteDEdition[]) => gestes.reduce(editer, s);
  const cogue = laCogueSelectionnee();
  const coque = (s: SessionDEdition) => entiteDeLaSelection(sceneEditee(s), s.sel)!;
  const valeur = (chemin: Segment[], v: unknown): Extract<GesteDEdition, { geste: 'valeur' }> => ({ geste: 'valeur', porteur: { sorte: 'entite', id: coque(cogue).id }, chemin, valeur: v });
  const choix = (s: SessionDEdition, chemin: Segment[]) => choixDuChamp('entite', coque(s), chemin, cadreDeLaSession(s))?.map((c) => c.valeur);
  const engins = siegeEngines().map((e) => e.id);

  it('une coque offre ses postes, et son altitude quand elle vole ou en porte une', () => {
    const offerts = (s: SessionDEdition) => formulaireDe('entite', coque(s), cadreDeLaSession(s)).map((f) => f.key).filter((k) => k === 'postes' || k === 'altitude').sort();
    const dirigeable = jouer(cogue, valeur(['vehicule', 'id'], 'dirigeable-petit'));
    expect([cogue, dirigeable, jouer(dirigeable, valeur(['altitude'], 90), valeur(['vehicule', 'id'], coque(cogue).vehicule!.id))].map(offerts))
      .toEqual([['postes'], ['altitude', 'postes'], ['altitude', 'postes']]);
  });

  it('un poste s’ajoute par son engin de siège, sa pièce se choisit parmi eux, ses servants parmi les personnages de la scène sans coque ni autre poste, son coffre parmi les munitions de sa pièce, sa munition dans son coffre, qu’elle ne quitte pas', () => {
    const postes = coque(cogue).postes!;
    expect(choix(cogue, ['postes', postes.length])).toEqual(engins.map((id) => ({ engin: { id } })));
    const ajoute = jouer(cogue, valeur(['postes'], [...postes, { engin: { id: engins[0] } }]), valeur(['postes', postes.length, 'engin', 'id'], engins[1]));
    expect(coque(ajoute).postes?.[postes.length]).toEqual({ engin: { id: engins[1] } });
    expect(choix(ajoute, ['postes', postes.length, 'engin', 'id'])).toEqual(engins);
    expect(refusDeLaValeur(ajoute, valeur(['postes', postes.length, 'engin', 'id'], 'dague')), 'un objet existant hors catalogue des engins').toEqual({ regle: '« dague » est absent du catalogue des engins de siège (siege-engines.json).' });
    const entites = sceneEditee(cogue).entities;
    expect(entites.some((e) => e.vehicule && e.id !== coque(cogue).id), 'la scène pose une autre coque').toBe(true);
    const equipage = entites.filter((e) => e.kind === 'personnage' && !e.vehicule).map((e) => e.id);
    expect(equipage.length, 'la scène pose des personnages sans coque').toBeGreaterThan(1);
    expect(choix(ajoute, ['postes', postes.length, 'crewIds', 0])).toEqual(equipage);
    const servi = jouer(ajoute, valeur(['postes', postes.length, 'crewIds'], [equipage[0]]));
    expect(choix(servi, ['postes', postes.length, 'crewIds', 1]), 'un servant ne sert qu’une fois le poste').toEqual(equipage.slice(1));
    expect(choix(servi, ['postes', 0, 'crewIds', 0]), 'ni un autre poste de la coque').toEqual(equipage.slice(1));
    expect(choix(servi, ['postes', postes.length, 'crewIds', 0]), 'le servant courant reste offert').toEqual(equipage);
    expect(coque(cogue).postes![0].engin.id).toBe('canon-moyen');
    expect([...(choix(cogue, ['postes', 0, 'munitions']) as string[])].sort(), 'canon → boulet et mitraille seulement').toEqual(['boulet-et-poudre', 'mitraille-et-poudre']);
    expect(choix(jouer(ajoute, valeur(['postes', postes.length, 'engin', 'id'], 'belier-ade2')), ['postes', postes.length, 'munitions']), 'bélier → aucune').toEqual([]);
    expect(refusDeLaValeur(cogue, valeur(['postes', 0, 'munitions', 'carreau-de-baliste'], 2)), 'un carreau n’est pas offert au coffre d’un canon').toBe('nonOffert');
    const canonACarreaux = { ...coque(cogue), postes: [{ engin: { id: 'canon-moyen' }, munitions: { 'carreau-de-baliste': 2, 'boulet-et-poudre': 4 } }] };
    expect(refusDeLEntite(canonACarreaux as EntiteAJuger, catalogueDuProcessus()), 'le parse refuse un carreau au coffre d’un canon')
      .toEqual([{ chemin: ['postes', 0, 'munitions', 'carreau-de-baliste'], message: expect.stringContaining('ne charge pas') }]);
    const dote = jouer(cogue, valeur(['postes', 0, 'munitions', 'mitraille-et-poudre'], 3));
    expect(coque(dote).postes![0].munitions).toMatchObject({ 'mitraille-et-poudre': 3 });
    expect(refusDeLaValeur(dote, valeur(['postes', 0, 'munitions', 'mitraille-et-poudre'], 0)), 'une quantité nulle').toEqual({ regle: 'Trop petit : nombre doit être >=1' });
    expect(choix(dote, ['postes', 0, 'selectedAmmo', 'id'])).toEqual(Object.keys(coque(dote).postes![0].munitions!));
    const choisie = jouer(dote, valeur(['postes', 0, 'selectedAmmo', 'id'], 'mitraille-et-poudre'));
    expect(coque(choisie).postes![0].selectedAmmo).toEqual({ id: 'mitraille-et-poudre' });
    expect(refusDeLaValeur(choisie, valeur(['postes', 0, 'munitions', 'mitraille-et-poudre'], undefined)), 'la munition choisie quitte le coffre')
      .toEqual({ regle: expect.stringContaining('hors du coffre') });
  });

  it('le patch de l’inspecteur passe par le juge du schéma : ni créature sur une coque ou une fiche de héros, ni pièce qui ne charge pas son coffre (MyEdO/game#5723)', () => {
    const { vehicule: _coque, postes: _postes, ...nu } = coque(cogue);
    const scene = sceneEditee(cogue);
    const heros = editer(ouverteSur({ ...scene, entities: scene.entities.map((e) => (e.id === nu.id ? { ...nu, heros: FICHE_DE_HEROS_DE_TEST } : e)) }), { geste: 'selectionner', porteur: { sorte: 'entite', id: nu.id } });
    const creature = { geste: 'entite', patch: { ref: 'humain' } } as const;
    for (const [s, regle] of [[cogue, 'corps EXCLUSIFS'], [heros, 'fiche de héros EXCLUSIVE']] as const) {
      expect(refusDuPatch(s, creature)).toEqual({ regle: expect.stringContaining(regle) });
      expect(editer(s, creature)).toBe(s);
    }
    const dote = jouer(cogue, valeur(['postes', 0, 'munitions', 'mitraille-et-poudre'], 3));
    const baliste = { geste: 'poste', patch: { engin: 'baliste' } } as const;
    expect(refusDuPatch(dote, baliste)).toEqual({ regle: expect.stringContaining('ne charge pas') });
    expect(editer(dote, baliste)).toBe(dote);
    const [poste, ...autres] = coque(cogue).postes!;
    const videe = jouer(cogue, valeur(['postes'], [{ ...poste, munitions: undefined, selectedAmmo: undefined }, ...autres]));
    expect(coque(jouer(videe, baliste)), 'la pièce change, la coque reste la même').toEqual({ ...coque(videe), postes: [{ ...coque(videe).postes![0], engin: { id: 'baliste' } }, ...autres] });
    expect(refusDuPatch(cogue, { geste: 'entite', patch: { facing: 'E' } })).toBeNull();
  });

  it('seule une coque offre ses postes', () => {
    const pnj = jouer(ouverte(), { geste: 'outil', outil: { mode: 'entite', kind: 'personnage', ref: 'griffon-zoo-imperial' } }, { geste: 'appui', point: point(1, 1) }, { geste: 'relache', point: point(1, 1) });
    const id = entiteDeLaSelection(sceneEditee(pnj), pnj.sel)!.id;
    expect(refusDeLaValeur(pnj, { geste: 'valeur', porteur: { sorte: 'entite', id }, chemin: ['postes'], valeur: [{ engin: { id: engins[0] } }] })).toBe('nonOffert');
  });
});

describe('les dialogues de la scène éditée, par la table d’écriture de leur sorte (#3606 M3b1b)', () => {
  const jouer = (s: SessionDEdition, ...gestes: GesteDEdition[]) => gestes.reduce(editer, s);
  const dialogue = (id: string, nodes: Scene['dialogues'][number]['nodes'] = [{ id: 'n1', choix: [] }]) => ({ id, start: { id: nodes[0].id }, nodes });
  /** Le dialogue `accueil`, ouvert par le PNJ `aubergiste` ; `rumeurs`, par le déclencheur `seuil` ; `libre`, par personne. */
  const AUBERGE: Scene = {
    ...emptyScene('auberge', 6, 6),
    entities: [{ id: 'aubergiste', kind: 'personnage', pos: { x: 2, y: 2 }, creature: { id: 'humain' }, dialogueId: { id: 'accueil' } }],
    triggers: [{ id: 'seuil', rect: { x: 0, y: 0, w: 1, h: 1 }, flow: flowFromEffects([{ type: 'startDialogue', dialogue: { id: 'rumeurs' } }] as Effect[]) }],
    dialogues: [dialogue('accueil'), dialogue('rumeurs'), dialogue('libre')],
  };
  const choisi = (sorte: 'dialogue' | 'declencheur', id: string) => jouer(ouverteSur(AUBERGE), { geste: 'selectionner', porteur: { sorte, id } });

  it('ajouter crée un dialogue sur un cran et le sélectionne ; une sorte qui ne se crée pas par la table est sans objet', () => {
    const s = ouverteSur(AUBERGE);
    const ajoute = jouer(s, { geste: 'ajouter', sorte: 'dialogue' });
    const neuf = sceneEditee(ajoute).dialogues[sceneEditee(ajoute).dialogues.length - 1];
    expect([ajoute.sel, sceneEditee(ajoute).dialogues.length, ajoute.historique.passe.length]).toEqual([{ type: 'dialogue', id: neuf.id }, 4, s.historique.passe.length + 1]);
    expect(jouer(s, { geste: 'ajouter', sorte: 'zone' })).toBe(s);
  });

  it('sélectionner pose la sélection du porteur ; un porteur absent est sans objet', () => {
    expect(choisi('dialogue', 'libre').sel).toEqual({ type: 'dialogue', id: 'libre' });
    const s = ouverteSur(AUBERGE);
    expect(jouer(s, { geste: 'selectionner', porteur: { sorte: 'dialogue', id: 'absent' } })).toBe(s);
  });

  it('nommer un dialogue le renomme, propagé au dialogue du PNJ et à « Ouvrir un dialogue », resélectionné ; un nom pris est sans objet', () => {
    const accueil = jouer(choisi('dialogue', 'accueil'), { geste: 'nommer', nom: ' bienvenue ' });
    expect([accueil.sel, sceneEditee(accueil).entities[0].dialogueId]).toEqual([{ type: 'dialogue', id: 'bienvenue' }, { id: 'bienvenue' }]);
    const rumeurs = jouer(choisi('dialogue', 'rumeurs'), { geste: 'nommer', nom: 'ragots' });
    expect([rumeurs.sel, JSON.stringify(sceneEditee(rumeurs).triggers[0].flow).includes('"ragots"')]).toEqual([{ type: 'dialogue', id: 'ragots' }, true]);
    const pris = choisi('dialogue', 'rumeurs');
    expect(jouer(pris, { geste: 'nommer', nom: 'libre' })).toBe(pris);
  });

  it('supprimer un dialogue référencé est sans objet, et son refus se dit ; un dialogue libre se retire sur un cran, annulable', () => {
    for (const id of ['accueil', 'rumeurs']) {
      const s = choisi('dialogue', id);
      expect(jouer(s, { geste: 'supprimer' }), id).toBe(s);
      expect(refusDeRetrait(s), id).toContain(`« ${id} »`);
    }
    const s = choisi('dialogue', 'libre');
    expect(refusDeRetrait(s)).toBeNull();
    const retire = jouer(s, { geste: 'supprimer' });
    expect([retire.sel, sceneEditee(retire).dialogues.map((d) => d.id), retire.historique.passe.length]).toEqual([null, ['accueil', 'rumeurs'], s.historique.passe.length + 1]);
    expect(sceneEditee(jouer(retire, { geste: 'annuler' })).dialogues.map((d) => d.id)).toEqual(['accueil', 'rumeurs', 'libre']);
  });

  it('identifier un nœud du dialogue sélectionné le renomme, propagé au départ et à chaque suite ; un nom pris est sans objet', () => {
    const scene = { ...AUBERGE, dialogues: [dialogue('libre', [{ id: 'n1', choix: [{ id: 'c1', label: 'Et ?', next: { id: 'n2' } }] }, { id: 'n2', choix: [{ id: 'c2', label: 'Encore', next: { id: 'n2' } }] }])] };
    const s = jouer(ouverteSur(scene), { geste: 'selectionner', porteur: { sorte: 'dialogue', id: 'libre' } });
    const suite = sceneEditee(jouer(s, { geste: 'identifier', element: 'n2', id: ' suite ' })).dialogues[0];
    expect([suite.nodes.map((n) => n.id), suite.nodes.map((n) => n.choix[0].next?.id)]).toEqual([['n1', 'suite'], ['suite', 'suite']]);
    expect(sceneEditee(jouer(s, { geste: 'identifier', element: 'n1', id: 'tete' })).dialogues[0].start).toEqual({ id: 'tete' });
    expect(jouer(s, { geste: 'identifier', element: 'n1', id: 'n2' })).toBe(s);
    expect([refusDuRenommage(s, { geste: 'identifier', element: 'n1', id: 'n2' }), refusDuRenommage(s, { geste: 'identifier', element: 'n1', id: ' ' })]).toEqual(['Identifiant « n2 » déjà porté par le nœud 2', 'Identifiant vide']);
  });

  it('identifier une réponse d’un nœud, adressée par son nœud, la renomme sur un cran ; vide ou déjà portée dans le nœud, le refus se dit ; libre dans un autre nœud (#4234)', () => {
    const scene = { ...AUBERGE, dialogues: [dialogue('libre', [
      { id: 'n1', choix: [{ id: 'choix-1', label: 'Oui', next: { id: 'n2' } }, { id: 'choix-2', label: 'Non' }] },
      { id: 'n2', choix: [{ id: 'choix-1', label: 'Fin' }] },
    ])] };
    const s = jouer(ouverteSur(scene), { geste: 'selectionner', porteur: { sorte: 'dialogue', id: 'libre' } });
    const accepter: GesteDEdition = { geste: 'identifier', parent: 'n1', element: 'choix-1', id: ' accepter ' };
    const renomme = jouer(s, accepter);
    expect(sceneEditee(renomme).dialogues[0].nodes.map((n) => n.choix.map((c) => c.id))).toEqual([['accepter', 'choix-2'], ['choix-1']]);
    expect(sceneEditee(renomme).dialogues[0].nodes[0].choix[0]).toEqual({ id: 'accepter', label: 'Oui', next: { id: 'n2' } });
    expect(renomme.historique.passe.length, 'un seul cran').toBe(s.historique.passe.length + 1);
    expect(sceneEditee(jouer(renomme, { geste: 'annuler' }))).toEqual(sceneEditee(s));
    const doublon: GesteDEdition = { geste: 'identifier', parent: 'n1', element: 'choix-2', id: 'accepter' };
    expect([jouer(renomme, doublon), refusDuRenommage(renomme, doublon)]).toEqual([renomme, 'Identifiant « accepter » déjà porté par la réponse 1']);
    const vide: GesteDEdition = { geste: 'identifier', parent: 'n1', element: 'choix-2', id: ' ' };
    expect([jouer(renomme, vide), refusDuRenommage(renomme, vide)]).toEqual([renomme, 'Identifiant vide']);
    const ailleurs: GesteDEdition = { geste: 'identifier', parent: 'n2', element: 'choix-1', id: 'accepter' };
    expect(refusDuRenommage(renomme, ailleurs), 'l’identité d’une réponse est unique dans son nœud').toBeNull();
    expect(sceneEditee(jouer(renomme, ailleurs)).dialogues[0].nodes.map((n) => n.choix.map((c) => c.id))).toEqual([['accepter', 'choix-2'], ['accepter']]);
  });

  it('le déclencheur se renomme et se retire par la table de sa sorte, comme avant elle', () => {
    const renomme = jouer(choisi('declencheur', 'seuil'), { geste: 'nommer', nom: ' porte ' });
    expect([renomme.sel, sceneEditee(renomme).triggers.map((t) => t.id)]).toEqual([{ type: 'trigger', id: 'porte' }, ['porte']]);
    const s = choisi('declencheur', 'seuil');
    expect(refusDeRetrait(s)).toBeNull();
    const retire = jouer(s, { geste: 'supprimer' });
    expect([retire.sel, sceneEditee(retire).triggers]).toEqual([null, []]);
  });

  it('un avertissement d’un dialogue sélectionne ce dialogue', () => {
    const casse = { ...AUBERGE, dialogues: [...AUBERGE.dialogues, { id: 'casse', start: { id: 'absent' }, nodes: [{ id: 'n1', choix: [] }] }] };
    const s = ouverteSur(casse);
    const rang = avertissementsDeLaSession(s).findIndex((w) => w.scope === 'dialogue' && w.refId === 'casse');
    expect(rang).toBeGreaterThanOrEqual(0);
    expect(jouer(s, { geste: 'avertissement', rang }).sel).toEqual({ type: 'dialogue', id: 'casse' });
  });
});

describe('les rencontres de la scène éditée, par la table d’écriture de leur sorte (#3606 M4b)', () => {
  const jouer = (s: SessionDEdition, ...gestes: GesteDEdition[]) => gestes.reduce(editer, s);
  const personnage = (id: string): Scene['entities'][number] => ({ id, kind: 'personnage', pos: { x: 1, y: 1 }, creature: { id: 'humain' } });
  /** `enc-bois`, lancée par le déclencheur `lisiere` et l'embuscade de la route `route-bois` ; `enc-pont`, par la
   *  poursuite du déclencheur `pont` ; `enc-libre`, par personne. Dans `enc-bois`, `cavalier` chevauche `cheval`. */
  const CLAIRIERE: Scene = {
    ...emptyScene('clairiere', 6, 6),
    entities: ['cavalier', 'cheval', 'archer', 'badaud'].map(personnage),
    triggers: [
      { id: 'lisiere', rect: { x: 0, y: 0, w: 1, h: 1 }, flow: flowFromEffects([{ type: 'startCombat', encounter: { id: 'enc-bois' } }] as Effect[]) },
      { id: 'pont', rect: { x: 1, y: 0, w: 1, h: 1 }, flow: flowFromEffects([{ type: 'startPursuit', partyRole: 'fleeing', distance: 4, skill: { id: 'athletisme' }, foes: [{ id: 'humain' }], encounter: { id: 'enc-pont' } }] as Effect[]) },
    ],
    encounters: [
      { id: 'enc-bois', members: [{ entityId: { id: 'cavalier' }, ridesEntityId: { id: 'cheval' } }, { entityId: { id: 'cheval' }, mount: true }, { entityId: { id: 'archer' } }] },
      { id: 'enc-pont', members: [] },
      { id: 'enc-libre', members: [] },
    ],
  };
  const CARTE = {
    ...emptyWorldMap('carte'),
    routes: [{ id: 'route-bois', a: { id: lieuDeTest('x') }, b: { id: lieuDeTest('y') }, km: 1, modes: ['pied'], ambush: { scene: { id: 'clairiere' }, encounter: 'enc-bois' } }],
  } satisfies WorldMap;
  const ouverteSurLaCarte = (worldMap: WorldMap) => ouvrirLEdition({ scenes: [CLAIRIERE], narratif: NARRATIF_VIDE, worldMap } as ProjetDEdition, { duDepot: false });
  const choisie = (id: string, worldMap: WorldMap = CARTE) => jouer(ouverteSurLaCarte(worldMap), { geste: 'selectionner', porteur: { sorte: 'rencontre', id } });
  const ids = (s: SessionDEdition) => sceneEditee(s).encounters.map((e) => e.id);

  it('ajouter crée une rencontre sans membre sur un cran et la sélectionne', () => {
    const s = ouverteSurLaCarte(CARTE);
    const ajoute = jouer(s, { geste: 'ajouter', sorte: 'rencontre' });
    const neuve = sceneEditee(ajoute).encounters[3];
    expect([ajoute.sel, neuve.members, ajoute.historique.passe.length]).toEqual([{ type: 'encounter', id: neuve.id }, [], s.historique.passe.length + 1]);
  });

  it('nommer une rencontre la renomme, propagé à « Démarrer un combat » et à la poursuite, resélectionnée ; un nom pris est sans objet', () => {
    const bois = jouer(choisie('enc-bois', emptyWorldMap('carte')), { geste: 'nommer', nom: ' enc-foret ' });
    expect([bois.sel, ids(bois), JSON.stringify(sceneEditee(bois).triggers[0].flow).includes('"enc-foret"')]).toEqual([{ type: 'encounter', id: 'enc-foret' }, ['enc-foret', 'enc-pont', 'enc-libre'], true]);
    const pont = jouer(choisie('enc-pont'), { geste: 'nommer', nom: 'enc-gue' });
    expect(JSON.stringify(sceneEditee(pont).triggers[1].flow).includes('"enc-gue"')).toBe(true);
    expect(validateScene([sceneEditee(pont)]).filter((w) => w.level === 'error' && w.message.includes('catalogue des rencontres'))).toEqual([]);
    const pris = choisie('enc-pont');
    expect(jouer(pris, { geste: 'nommer', nom: 'enc-libre' })).toBe(pris);
  });

  it('renomme la rencontre désignée par une bataille de masse et refuse de la retirer tant qu’elle reste désignée', () => {
    const bataille = (id: string) => flowFromEffects([{
      type: 'startMassBattle',
      battle: {
        puissanceAlliee: 50,
        puissanceEnnemie: 50,
        plannedRounds: 1,
        sceneEncounters: { duel: { id }, percee: { id: 'enc-pont' } },
      },
    }]);
    const scene = parseSceneDeProjet({
      ...CLAIRIERE,
      triggers: [...CLAIRIERE.triggers, { id: 'bataille', rect: { x: 2, y: 0, w: 1, h: 1 }, flow: bataille('enc-libre') }],
    });
    const s = jouer(ouverteSur(scene), { geste: 'selectionner', porteur: { sorte: 'rencontre', id: 'enc-libre' } });
    const renommee = jouer(s, { geste: 'nommer', nom: 'enc-duel-sur-le-pont' });
    expect(parseSceneDeProjet(sceneEditee(renommee)).triggers[2].flow).toEqual(bataille('enc-duel-sur-le-pont'));
    expect(refusDeRetrait(renommee)).toContain('« enc-duel-sur-le-pont » est absent du catalogue des rencontres');
    expect(jouer(renommee, { geste: 'supprimer' })).toBe(renommee);
    const annulee = jouer(renommee, { geste: 'annuler' });
    expect(parseSceneDeProjet(sceneEditee(annulee)).triggers[2].flow).toEqual(bataille('enc-libre'));
  });

  it('nommer une rencontre qu’une embuscade de route du projet lance la renomme à l’embuscade de chaque route qui vise sa scène, sur un cran ; son retrait reste refusé, la route dite (#3606)', () => {
    const ailleurs = { id: 'route-ailleurs', a: { id: lieuDeTest('x') }, b: { id: lieuDeTest('y') }, km: 1, modes: ['pied'], ambush: { scene: { id: 'autre' }, encounter: 'enc-bois' } } satisfies WorldMap['routes'][number];
    const s = choisie('enc-bois', { ...CARTE, routes: [...CARTE.routes, ailleurs] });
    const renomme = jouer(s, { geste: 'nommer', nom: ' enc-foret ' });
    expect([renomme.sel, ids(renomme), renomme.historique.passe.length]).toEqual([{ type: 'encounter', id: 'enc-foret' }, ['enc-foret', 'enc-pont', 'enc-libre'], s.historique.passe.length + 1]);
    expect(projetEdite(renomme).worldMap!.routes.map((r) => [r.id, r.ambush?.encounter])).toEqual([['route-bois', 'enc-foret'], ['route-ailleurs', 'enc-bois']]);
    expect(projetEdite(jouer(renomme, { geste: 'annuler' })).worldMap!.routes[0].ambush?.encounter).toBe('enc-bois');
    expect(refusDeRetrait(renomme)).toBe('La rencontre « enc-foret » est l’embuscade de la route « route-bois » de la carte du monde.');
    expect(jouer(renomme, { geste: 'supprimer' })).toBe(renomme);
  });

  it('supprimer une rencontre qu’un effet de la scène lance est sans objet, et son refus se dit ; une rencontre libre se retire sur un cran', () => {
    const s = choisie('enc-pont');
    expect(jouer(s, { geste: 'supprimer' })).toBe(s);
    expect(refusDeRetrait(s)).toContain('« enc-pont »');
    const libre = choisie('enc-libre');
    expect(refusDeRetrait(libre)).toBeNull();
    const retire = jouer(libre, { geste: 'supprimer' });
    expect([retire.sel, ids(retire), retire.historique.passe.length]).toEqual([null, ['enc-bois', 'enc-pont'], libre.historique.passe.length + 1]);
  });

  it('la cible de la victoire s’écrit parmi les membres, la monture chevauchée parmi les montures ; la liste des membres ne s’écrit pas entière (#3606)', () => {
    const s = choisie('enc-bois');
    const valeur = (chemin: Segment[], v?: unknown): Extract<GesteDEdition, { geste: 'valeur' }> => ({ geste: 'valeur', porteur: { sorte: 'rencontre', id: 'enc-bois' }, chemin, ...(v === undefined ? {} : { valeur: v }) });
    const offerts = (chemin: Segment[]) => choixDuChamp('rencontre', sceneEditee(s).encounters[0], chemin, cadreDeLaSession(s))?.map((c) => c.valeur);
    expect(offerts(['victoryCondition', 'targetId'])).toEqual([{ id: 'cavalier' }, { id: 'cheval' }, { id: 'archer' }]);
    expect(offerts(['members', 2, 'ridesEntityId'])).toEqual([{ id: 'cheval' }]);
    const seuil = jouer(s, valeur(['victoryCondition'], { type: 'woundsThreshold', atOrBelowPercent: 50 }), valeur(['victoryCondition', 'targetId'], { id: 'archer' }));
    expect(sceneEditee(seuil).encounters[0].victoryCondition).toEqual({ type: 'woundsThreshold', targetId: { id: 'archer' }, atOrBelowPercent: 50 });
    expect(refusDeLaValeur(seuil, valeur(['victoryCondition', 'targetId'], { id: 'badaud' })), 'un personnage hors de la rencontre').toBe('horsSorte');
    expect(sceneEditee(jouer(s, valeur(['members', 2, 'ridesEntityId'], { id: 'cheval' }))).encounters[0].members![2]).toEqual({ entityId: { id: 'archer' }, ridesEntityId: { id: 'cheval' } });
    const membres = sceneEditee(s).encounters[0].members!;
    expect(refusDeLaValeur(s, valeur(['members'], [...membres, { entityId: { id: 'badaud' } }])), 'enrôler passe par `addMember`').toBe('nonOffert');
    expect(refusDeLaValeur(s, valeur(['members'], [])), 'retirer passe par `removeMember`').toBe('nonOffert');
    expect(refusDeLaValeur(s, valeur(['members', 0, 'entityId'], 'badaud'))).toBe('nonOffert');
  });

  describe('#4227 — désignation du navire de campagne', () => {
    const fiche = vehiculeDuLivreDeTest('navire-du-quai');
    const routier = vehiculeDuLivreDeTest('charrette');
    const ship = { crew: 1, longueurM: 5, capacity: 1, oars: { m: 2, crew: 1 }, traits: [] };
    const catA = catalogueDeTest({
      'terrains.json': [...CAT['terrains.json'].filter((t) => t.id !== eauDuBassin.id), eauDuBassin],
      'books.json': [{ id: 'livre-du-navire-de-test', type: 'books', label: 'Livre du quai', abbr: 'QUAI', langue: 'VF', folder: null }],
      'vehicles.json': [{ ...fiche, manoeuvre: 0, ship }, routier],
    });
    const catB = catalogueDeTest({ ...livreDe(catA), 'vehicles.json': [{ ...fiche, hull: undefined, manoeuvre: 0, ship }, routier] });
    const scene: Scene = {
      ...emptyScene('quai', 18, 18, CAT),
      entities: [
        { id: 'coque-a', kind: 'personnage', vehicule: { id: fiche.id }, pos: { x: 5, y: 5 } },
        { id: 'coque-b', kind: 'personnage', vehicule: { id: fiche.id }, pos: { x: 12, y: 12 } },
      ],
      encounters: [{ id: 'enc-quai', members: [
        { entityId: { id: 'coque-a' }, camp: 'groupe', navireDeCampagne: true },
        { entityId: { id: 'coque-b' }, camp: 'groupe' },
      ] }],
    };
    const designes = (s: SessionDEdition) => sceneEditee(s).encounters[0].members!.filter((m) => m.navireDeCampagne).map((m) => m.entityId.id);
    const ouverteAuQuai = (cat = catA) => ouvrirLEdition({ scenes: [scene], narratif: NARRATIF_VIDE } as ProjetDEdition, { duDepot: false }, cat);
    const coqueChoisie = () => jouer(ouverteAuQuai(), { geste: 'selectionner', porteur: { sorte: 'entite', id: 'coque-a' } });

    it('désigner une autre coque transfère la désignation sur un seul cran', () => {
      const porteur = { sorte: 'rencontre', id: 'enc-quai' } as const;
      const transfert = { geste: 'valeur', porteur, chemin: ['members', 1, 'navireDeCampagne'], valeur: true } satisfies GesteDEdition;
      for (const cat of [catA, catB, catA]) {
        const avant = jouer(ouverteAuQuai(cat), { geste: 'selectionner', porteur });
        const permis = cat === catA;
        expect(refusDeLaValeur(avant, transfert)).toBe(permis ? null : 'nonOffert');
        const apres = jouer(avant, transfert);
        expect(designes(apres)).toEqual([permis ? 'coque-b' : 'coque-a']);
        expect(apres.historique.passe).toHaveLength(avant.historique.passe.length + (permis ? 1 : 0));
        if (permis) expect(designes(jouer(apres, { geste: 'annuler' }))).toEqual(['coque-a']);
      }
    });

    it('dupliquer sur un bassin à 10 m exige une coque navale dans le catalogue de la session', () => {
      const coque = scene.entities[0];
      const eau = buildScene({ id: 'eau', label: 'Eau', size: [48, 32], terrain: 'eau', metresPerTile: 10 });
      const projet = { scenes: [{ ...eau, entities: [coque] }], narratif: NARRATIF_VIDE } as ProjetDEdition;
      for (const [cat, nombre] of [[catA, 2], [catB, 1], [catA, 2]] as const) {
        const ouverte = ouvrirLEdition(projet, { duDepot: false }, cat);
        const choisie = jouer(ouverte, { geste: 'selectionner', porteur: { sorte: 'entite', id: coque.id } });
        const apres = jouer(choisie, { geste: 'dupliquer' });
        expect(sceneEditee(apres).entities.map((e) => e.vehicule?.id)).toEqual(Array(nombre).fill(fiche.id));
      }
    });

    it('le duplicata, les membres de la troupe et la scène dupliquée ne reprennent pas la désignation', () => {
      const avant = coqueChoisie();
      const copie = jouer(avant, { geste: 'dupliquer' });
      expect(sceneEditee(copie).entities).toHaveLength(3);
      expect(designes(copie)).toEqual(['coque-a']);
      const troupe = jouer(avant, { geste: 'troupe', nombre: 2 });
      expect(sceneEditee(troupe).encounters[0].members).toHaveLength(4);
      expect(designes(troupe)).toEqual(['coque-a']);
      const sceneDupliquee = jouer(avant, { geste: 'scenes', quoi: 'dupliquer' });
      expect(sceneEditee(sceneDupliquee).id).not.toBe(scene.id);
      expect(designes(sceneDupliquee)).toEqual([]);
    });

    it('un changement de camp ou de véhicule qui disqualifie la coque libère la désignation', () => {
      const avant = coqueChoisie();
      const pilotee = jouer(avant, { geste: 'membre', patch: { rencontre: 'enc-quai', ia: true } });
      expect(sceneEditee(pilotee).encounters[0].members![0]).toMatchObject({ ai: true, navireDeCampagne: true });
      const hostile = jouer(avant, { geste: 'membre', patch: { rencontre: 'enc-quai', camp: 'ennemis' } });
      expect(sceneEditee(hostile).encounters[0].members![0]).toEqual({ entityId: { id: 'coque-a' } });
      const remplacerLaCoque = {
        geste: 'valeur', porteur: { sorte: 'entite', id: 'coque-a' }, chemin: ['vehicule', 'id'], valeur: routier.id,
      } satisfies GesteDEdition;
      expect(refusDeLaValeur(avant, remplacerLaCoque)).toBeNull();
      const route = jouer(avant, remplacerLaCoque);
      expect(sceneEditee(route).entities[0].vehicule?.id).toBe(routier.id);
      expect(designes(route)).toEqual([]);
    });
  });

  it('un avertissement d’une rencontre sélectionne cette rencontre', () => {
    const casse = { ...CLAIRIERE, encounters: [...CLAIRIERE.encounters, { id: 'enc-casse', members: [{ entityId: { id: 'fantome' } }] }] };
    const s = ouverteSur(casse);
    const rang = avertissementsDeLaSession(s).findIndex((w) => w.scope === 'encounter' && w.refId === 'enc-casse');
    expect(rang).toBeGreaterThanOrEqual(0);
    expect(jouer(s, { geste: 'avertissement', rang }).sel).toEqual({ type: 'encounter', id: 'enc-casse' });
  });
});

describe('la validation de la session ne se refait que quand le projet change (#3993)', () => {
  it('deux sessions au même projet rendent les mêmes avertissements ; une scène écrite ou un dataset re-daté les refait, au contenu de `validateScene`', () => {
    const projet = { scenes: [{ ...emptyScene('valide', 4, 4), walls: [{ x: 1, y: 1, side: 'N' }] }], narratif: NARRATIF_VIDE } as ProjetDEdition;
    const direct = (s: SessionDEdition) => validateScene([sceneEditee(s)], undefined, NARRATIF_VIDE).filter((w) => w.sceneId === idDeLaSceneEditee(s) || w.scope === 'worldMap');
    const a = avertissementsDeLaSession(ouvrirLEdition(projet, { duDepot: false }));
    expect(a.length, 'le mur en impasse est averti').toBeGreaterThan(0);
    const b = avertissementsDeLaSession(ouvrirLEdition(projet, { duDepot: false }));
    b.forEach((w, i) => expect(w).toBe(a[i]));
    expect(b).toEqual(direct(ouvrirLEdition(projet, { duDepot: false })));

    const ecrite = editer(ouvrirLEdition(projet, { duDepot: false }), { geste: 'ajouterCouche' });
    const c = avertissementsDeLaSession(ecrite);
    expect(c[0]).not.toBe(a[0]);
    expect(c).toEqual(direct(ecrite));

    bumperDataset('criticalsTete');
    const d = avertissementsDeLaSession(ecrite);
    expect(d[0]).not.toBe(c[0]);
    expect(d).toEqual(c);
  });
});

describe('l’historique de l’éditeur tient le projet et sa scène montrée (#3606)', () => {
  const projet = { scenes: [emptyScene('a', 4, 4), emptyScene('b', 4, 4)], narratif: NARRATIF_VIDE } as ProjetDEdition;
  const jouer = (s: SessionDEdition, ...gestes: GesteDEdition[]) => gestes.reduce(editer, s);
  const vers = (id: string): GesteDEdition => ({ geste: 'scenes', quoi: 'aller', id });
  const couches = (s: SessionDEdition, id: string) => projetEdite(s).scenes.find((sc) => sc.id === id)!.layers.map((l) => l.z);
  const ANNULER: GesteDEdition = { geste: 'annuler' };
  const RETABLIR: GesteDEdition = { geste: 'retablir' };
  const COUCHE: GesteDEdition = { geste: 'ajouterCouche' };

  it('écrire dans A, aller en B sans cran, écrire, annuler deux fois rend le projet d’origine, chaque cran montrant sa scène ; rétablir aussi', () => {
    const ouv = ouvrirLEdition(projet, { duDepot: false });
    const enB = jouer(ouv, COUCHE, vers('b'));
    expect([enB.historique.passe.length, idDeLaSceneEditee(enB), enB.z], 'aller est une navigation').toEqual([1, 'b', 0]);
    const ecrite = jouer(enB, COUCHE, { geste: 'outil', outil: { mode: 'terrain', terrain: 'pierre' } });
    const une = jouer(ecrite, ANNULER);
    expect([idDeLaSceneEditee(une), couches(une, 'a'), couches(une, 'b')]).toEqual(['b', [0, 1], [0]]);
    const deux = jouer(une, ANNULER);
    expect([idDeLaSceneEditee(deux), deux.z, deux.outil], 'une autre scène montrée remet à zéro').toEqual(['a', 0, { mode: 'selection' }]);
    expect(projetEdite(deux)).toBe(projetEdite(ouv));
    const r1 = jouer(deux, RETABLIR);
    expect([idDeLaSceneEditee(r1), couches(r1, 'a'), couches(r1, 'b')]).toEqual(['a', [0, 1], [0]]);
    const r2 = jouer(r1, RETABLIR);
    expect(idDeLaSceneEditee(r2)).toBe('b');
    expect(projetEdite(r2)).toBe(projetEdite(ecrite));
  });

  it('annuler depuis A un cran posé sur B montre B ; rétablir aussi', () => {
    const depuisA = jouer(ouvrirLEdition(projet, { duDepot: false }), vers('b'), COUCHE, vers('a'));
    const annule = jouer(depuisA, ANNULER);
    expect([idDeLaSceneEditee(annule), couches(annule, 'b')]).toEqual(['b', [0]]);
    const retabli = jouer(jouer(annule, vers('a')), RETABLIR);
    expect([idDeLaSceneEditee(retabli), couches(retabli, 'b')]).toEqual(['b', [0, 1]]);
  });

  it('ajouter, dupliquer et retirer une scène posent un cran ; annulés, la scène montrée est au projet', () => {
    const ouv = ouvrirLEdition(projet, { duDepot: false });
    const ids = (s: SessionDEdition) => projetEdite(s).scenes.map((sc) => sc.id);
    for (const quoi of ['ajouter', 'dupliquer'] as const) {
      const neuve = jouer(ouv, { geste: 'scenes', quoi });
      expect([neuve.historique.passe.length, idDeLaSceneEditee(neuve)]).toEqual([1, 'scene-0']);
      const annule = jouer(neuve, ANNULER);
      expect([idDeLaSceneEditee(annule), projetEdite(annule)], `annuler ${quoi} pendant qu’on édite la scène neuve`).toEqual(['a', projetEdite(ouv)]);
      expect(idDeLaSceneEditee(jouer(annule, RETABLIR))).toBe('scene-0');
    }
    const retiree = jouer(ouv, { geste: 'scenes', quoi: 'retirer' });
    expect([ids(retiree), idDeLaSceneEditee(retiree)]).toEqual([['b'], 'b']);
    const ressuscitee = jouer(retiree, ANNULER);
    expect([idDeLaSceneEditee(ressuscitee), projetEdite(ressuscitee)]).toEqual(['a', projetEdite(ouv)]);
    expect(idDeLaSceneEditee(jouer(ressuscitee, RETABLIR)), 'rétablir le retrait montre la scène qui reste').toBe('b');
    expect(idDeLaSceneEditee(jouer(ouv, { geste: 'scenes', quoi: 'ajouter' }, { geste: 'scenes', quoi: 'retirer' }, { geste: 'scenes', quoi: 'ajouter' })), 'un id neuf ne reprend aucun id d’un cran').toBe('scene-1');
  });

  it('l’enregistrement voit une écriture faite sur une scène quittée', () => {
    const enCours = jouer(ouvrirLEdition(projet, { duDepot: true }), COUCHE, vers('b'), { geste: 'enregistrer' });
    expect(enCours.depot!.enCours!.scenes.find((sc) => sc.id === 'a')!.layers.map((l) => l.z)).toEqual([0, 1]);
  });

  it('renommer la scène réécrit chaque cran, sa scène montrée comprise ; un id d’un cran se refuse', () => {
    const renommee = jouer(ouvrirLEdition(projet, { duDepot: false }), vers('b'), COUCHE, vers('a'), { geste: 'identifier', id: 'aa' });
    expect(projetEdite(renommee).scenes.map((sc) => sc.id)).toEqual(['aa', 'b']);
    const annule = jouer(renommee, ANNULER);
    expect([idDeLaSceneEditee(annule), projetEdite(annule).scenes.map((sc) => sc.id)]).toEqual(['b', ['aa', 'b']]);
    const sansB = jouer(ouvrirLEdition(projet, { duDepot: false }), { geste: 'scenes', quoi: 'retirer' }, vers('b'));
    expect(jouer(sansB, { geste: 'identifier', id: 'a' }), 'a vit dans un cran passé').toBe(sansB);
  });

  it('renommée, la scène qu’un cran passé ou futur montrait revient sous son nouvel id', () => {
    const passee = jouer(ouvrirLEdition(projet, { duDepot: false }), COUCHE, { geste: 'identifier', id: 'aa' }, ANNULER);
    expect([idDeLaSceneEditee(passee), sceneEditee(passee).id, couches(passee, 'aa')], 'annuler').toEqual(['aa', 'aa', [0]]);
    const future = jouer(ouvrirLEdition(projet, { duDepot: false }), COUCHE, ANNULER, { geste: 'identifier', id: 'aa' }, RETABLIR);
    expect([idDeLaSceneEditee(future), sceneEditee(future).id, couches(future, 'aa')], 'rétablir').toEqual(['aa', 'aa', [0, 1]]);
  });

  it('agrandie par son bord ouest et nord, la scène pousse sa grille et ses calques d’autant (#4392)', () => {
    const calee = jouer(ouvrirLEdition(projet, { duDepot: true }), { geste: 'planche' }, { geste: 'chargement', image: { largeur: 20, hauteur: 10 } });
    const agrandie = jouer(calee, { geste: 'scene', patch: { dimensions: { w: 6, h: 5, decalage: { x: 2, y: 1 } } } });
    const avant = calqueOuvert(calee)!.calage;
    expect([sceneEditee(agrandie).dimensions, calqueOuvert(agrandie)!.calage]).toEqual([{ w: 6, h: 5 }, { ...avant, tx: avant.tx + 2, ty: avant.ty + 1 }]);    expect(calqueOuvert(jouer(agrandie, ANNULER))!.calage, 'annuler l’agrandissement rend le calage').toEqual(avant);
    expect(calqueOuvert(jouer(agrandie, ANNULER, RETABLIR))!.calage, 'le rétablir le redécale').toEqual(calqueOuvert(agrandie)!.calage);
    const renommee = jouer(agrandie, { geste: 'identifier', id: 'zz' }, ANNULER);
    expect(calqueOuvert(renommee)!.calage, 'renommée, la scène garde le décalage à défaire').toEqual(avant);
  });

  it('les calques d’une scène retirée ressuscitent avec elle ; l’enregistrement réussi les oublie', () => {
    const calee = jouer(ouvrirLEdition(projet, { duDepot: true }), { geste: 'planche' }, { geste: 'chargement', image: { largeur: 20, hauteur: 10 } });
    expect(calqueOuvert(calee)).toBeDefined();
    const retiree = jouer(calee, { geste: 'scenes', quoi: 'retirer' });
    expect(calqueOuvert(jouer(retiree, ANNULER)), 'annuler le retrait rend le calque').toBe(calqueOuvert(calee));
    const enregistree = jouer(retiree, { geste: 'enregistrer' }, { geste: 'enregistrement', reussi: true });
    expect(Object.keys(enregistree.calques.scenes)).toEqual([]);
    expect(Object.keys(jouer(retiree, { geste: 'enregistrer' }, { geste: 'enregistrement', reussi: false }).calques.scenes)).toEqual(['a']);
  });

  it('le calque neuf se pose au cadre de la scène où sa planche fut demandée, même quittée pendant le chargement', () => {
    const p = { scenes: [emptyScene('a', 4, 4), emptyScene('b', 40, 40)], narratif: NARRATIF_VIDE } as ProjetDEdition;
    const charge = jouer(ouvrirLEdition(p, { duDepot: false }), { geste: 'planche' }, vers('b'), { geste: 'chargement', image: { largeur: 100, hauteur: 100 } });
    expect([charge.calques.scenes.a?.[0]?.calage, charge.calques.scenes.b, calqueOuvert(charge)]).toEqual([{ tx: -0.5, ty: -0.5, scale: 0.04, rotateDeg: 0 }, undefined, undefined]);
  });

  it('le calque neuf se pose sur la scène renommée pendant le chargement de sa planche, sous son nouvel identifiant', () => {
    const p = { scenes: [emptyScene('a', 4, 4)], narratif: NARRATIF_VIDE } as ProjetDEdition;
    const charge = jouer(ouvrirLEdition(p, { duDepot: false }), { geste: 'planche' }, { geste: 'identifier', id: 'zz' }, { geste: 'chargement', image: { largeur: 100, hauteur: 100 } });
    expect([Object.keys(charge.calques.scenes), calqueOuvert(charge)?.calage.scale]).toEqual([['zz'], 0.04]);
  });
});

describe('les renommages de scène, d’entrée et de dialogue du projet (#3483)', () => {
  const transition = (id: string, entry = 'quai'): Effect => ({ type: 'transition', scene: { id }, entry });
  const dialogue = (id: string) => ({ id, start: { id: 'debut' }, nodes: [{ id: 'debut', desc: 'Bienvenue sur les deux rives.', choix: [] }] });
  const objet = objetDeCampagne({}, CAT);
  const bourg: Scene = {
    ...emptyScene('charge', 4, 4),
    entryPoints: { quai: { x: 1, y: 1 }, porte: { x: 1, y: 2 } },
    encounters: [{ id: 'embuscade', members: [] }],
    dialogues: [dialogue('accueil'), dialogue('adieu')],
    entities: [{ id: 'groupe', kind: 'heroStart', pos: { x: 0, y: 0 } }],
    triggers: [
      { id: 'accueil', rect: { x: 1, y: 1, w: 1, h: 1 }, flow: flowFromEffects([
        { type: 'startDialogue', dialogue: { id: 'accueil' } },
        { type: 'giveTrapping', objet: { id: objet.id } },
      ]) },
      { id: 'adieu', rect: { x: 1, y: 3, w: 1, h: 1 }, flow: flowFromEffects([
        { type: 'startDialogue', dialogue: { id: 'adieu' } },
      ]) },
    ],
  };
  const val: Scene = {
    ...emptyScene('val', 4, 4),
    entryPoints: { quai: { x: 1, y: 1 } },
    stations: [{ sceneId: 'charge', pos: { x: 2, y: 2 } }],
    dialogues: [dialogue('accueil')],
    triggers: [{ id: 'passage', rect: { x: 1, y: 2, w: 1, h: 1 }, flow: flowFromEffects([
      transition('charge'), transition('val'), { type: 'startDialogue', dialogue: { id: 'accueil' } },
    ]) }],
  };
  const monde: WorldMap = {
    ...emptyWorldMap('monde'),
    places: [
      { id: lieuDeTest('lieu-bourg'), label: 'Bourg', pos: { x: 20, y: 20 }, scene: { id: 'charge' }, entry: 'quai' },
      { id: lieuDeTest('lieu-val'), label: 'Val', pos: { x: 60, y: 20 }, scene: { id: 'val' }, entry: 'quai',
        poi: [{ id: 'pont', label: 'Pont', pos: { x: 30, y: 25 }, sceneId: { id: 'charge' } }] },
    ],
    routes: [{
      id: 'route', a: { id: lieuDeTest('lieu-bourg') }, b: { id: lieuDeTest('lieu-val') }, km: 12, modes: ['pied'],
      ambush: { scene: { id: 'charge' }, entry: 'quai', encounter: 'embuscade' },
      perils: [{ label: 'Détour', chance: 10, effects: [transition('charge')] }],
    }],
  };
  const campagne = {
    type: 'projet', id: 'campagne-renommage', label: 'Les deux rives', versionContenu: 1, maison: 'Campagne de test',
    scenes: [bourg, val], worldMap: monde, narratif: { ...NARRATIF_VIDE, objets: [objet] },
  };
  const ouverte = () => ouvrirLEdition(parseProject(campagne), { duDepot: false });
  const valider = (s: SessionDEdition) => {
    const { scenes, worldMap, narratif } = parseProject(projetEdite(s));
    expect(validateScene(scenes, worldMap, narratif)).toEqual([]);
    expect(texteAEnregistrer(s)).toMatchObject({ ok: true });
  };
  const formulaire = (s: SessionDEdition, type: 'identifier' | 'nommer', texte: string) => {
    const geste = gesteDuFormulaire({ 'editeur.inspecteur': inspecteurDeLaSession(s) }, { type, args: [texte] });
    if (geste?.geste !== 'identifier' && geste?.geste !== 'nommer') throw new Error('Le formulaire de renommage ne produit aucun geste.');
    return geste;
  };
  const references = (s: SessionDEdition, cible: string, entree: string) => {
    const { scenes, worldMap } = projetEdite(s);
    const [destination, voisine] = scenes;
    expect(destination.id).toBe(cible);
    expect(voisine.triggers[0].flow).toEqual(flowFromEffects([
      transition(cible, entree), transition('val'), { type: 'startDialogue', dialogue: { id: 'accueil' } },
    ]));
    expect(voisine.stations).toEqual(val.stations);
    const [lieu, autreLieu] = worldMap!.places;
    expect(lieu).toMatchObject({ scene: { id: cible }, entry: entree });
    expect(autreLieu).toMatchObject({ scene: { id: 'val' }, entry: 'quai', poi: [{ sceneId: { id: cible } }] });
    expect(worldMap!.routes[0]).toMatchObject({
      ambush: { scene: { id: cible }, entry: entree, encounter: 'embuscade' },
      perils: [{ effects: [transition(cible, entree)] }],
    });
  };

  it('identifier une scène propage dans chaque cran et refuse une collision sans changer le projet', () => {
    const avant = ouverte();
    valider(avant);
    const avecCran = editer(avant, { geste: 'ajouterCouche' });
    const collision = formulaire(avecCran, 'identifier', 'val');
    expect(editer(avecCran, collision)).toBe(avecCran);
    const renommee = editer(avecCran, formulaire(avecCran, 'identifier', ' relais '));
    references(renommee, 'relais', 'quai');
    expect(refusDuRenommage(avecCran, collision)).toContain('val');
    expect(renommee.historique.passe).toHaveLength(avecCran.historique.passe.length);
    valider(renommee);
    const annulee = editer(renommee, { geste: 'annuler' });
    references(annulee, 'relais', 'quai');
    valider(annulee);
    references(editer(annulee, { geste: 'retablir' }), 'relais', 'quai');
    references(avant, 'charge', 'quai');
  });

  it('nommer l’entrée propage seulement les références à cette scène, en un cran annulable', () => {
    const avant = ouverte();
    valider(avant);
    const selection = editer(avant, { geste: 'appui', point: point(1, 1) });
    expect(selection.sel).toEqual({ type: 'entry', id: 'quai' });
    const collision = formulaire(selection, 'nommer', 'porte');
    expect(editer(selection, collision)).toBe(selection);
    const renommee = editer(selection, formulaire(selection, 'nommer', ' débarcadère '));
    expect(renommee.sel).toEqual({ type: 'entry', id: 'débarcadère' });
    references(renommee, 'charge', 'débarcadère');
    expect(refusDuRenommage(selection, collision)).toContain('porte');
    expect(sceneEditee(renommee).entryPoints).toEqual({ débarcadère: { x: 1, y: 1 }, porte: { x: 1, y: 2 } });
    expect(renommee.historique.passe).toHaveLength(selection.historique.passe.length + 1);
    valider(renommee);
    expect(projetEdite(editer(renommee, { geste: 'annuler' }))).toBe(projetEdite(selection));
  });

  it('nommer le dialogue propage ses ouvreurs de la scène, garde son homonyme ailleurs et le projet valide', () => {
    const avant = ouverte();
    valider(avant);
    const selection = editer(avant, { geste: 'selectionner', porteur: { sorte: 'dialogue', id: 'accueil' } });
    const collision = formulaire(selection, 'nommer', 'adieu');
    expect(editer(selection, collision)).toBe(selection);
    const renommee = editer(selection, formulaire(selection, 'nommer', 'arrivée'));
    expect(sceneEditee(renommee).triggers[0].flow).toEqual(flowFromEffects([
      { type: 'startDialogue', dialogue: { id: 'arrivée' } }, { type: 'giveTrapping', objet: { id: objet.id } },
    ]));
    expect(refusDuRenommage(selection, collision)).toContain('adieu');
    expect(renommee.historique.passe).toHaveLength(selection.historique.passe.length + 1);
    expect(projetEdite(renommee).narratif).toBe(projetEdite(avant).narratif);
    expect(projetEdite(renommee).scenes[1]).toBe(projetEdite(avant).scenes[1]);
    valider(renommee);
  });
});

describe('la carte du monde, document ouvert du menu Fichier, ses lieux et ses routes par la table d’écriture de leur sorte (#3606 M5)', () => {
  const jouer = (s: SessionDEdition, ...gestes: GesteDEdition[]) => gestes.reduce(editer, s);
  const BOURG: Scene = { ...emptyScene('bourg', 6, 6), entryPoints: { porte: { x: 0, y: 0 }, quai: { x: 1, y: 0 } }, encounters: [{ id: 'enc-a', members: [] }, { id: 'enc-b', members: [] }] };
  const VAL: Scene = emptyScene('val', 6, 6);
  const ouvert = (worldMap?: WorldMap) => ouvrirLEdition({ scenes: [BOURG, VAL], narratif: NARRATIF_VIDE, ...(worldMap ? { worldMap } : {}) } as ProjetDEdition, { duDepot: false });
  const valeur = (sorte: SorteDePorteur, id: string, chemin: Segment[], v?: unknown): Extract<GesteDEdition, { geste: 'valeur' }> =>
    ({ geste: 'valeur', porteur: { sorte, id }, chemin, ...(v === undefined ? {} : { valeur: v }) });
  const carte = (s: SessionDEdition) => projetEdite(s).worldMap!;
  /** `x` et `y`, reliés par `r`, à pied et en diligence, le billet de diligence vendu depuis `x`. */
  const RELIEE: WorldMap = {
    ...emptyWorldMap('monde'),
    places: [{ id: lieuDeTest('x'), label: 'X', pos: { x: 20, y: 20 }, scene: { id: 'bourg' } }, { id: lieuDeTest('y'), label: 'Y', pos: { x: 60, y: 20 }, scene: { id: 'val' } }],
    routes: [{ id: 'r', a: { id: lieuDeTest('x') }, b: { id: lieuDeTest('y') }, km: 12, modes: ['pied', 'diligence'], billets: { diligence: { price: {}, depuis: { id: lieuDeTest('x') } } } }],
  };

  it('ouvrir la carte d’un projet qui n’en a pas la crée vide sur un cran, son singulier édité sans sélection ; annuler la retire et rend la scène ; rouvrir le document ouvert est sans objet', () => {
    const s = ouvert();
    const sur = jouer(s, { geste: 'document', document: 'carte' });
    expect([sur.document, carte(sur), sur.historique.passe.length, porteurDeLaSel(sur.sel, sur.document, idDeLaSceneEditee(sur))])
      .toEqual(['carte', emptyWorldMap('carte-0'), s.historique.passe.length + 1, { sorte: 'carte', id: 'carte' }]);
    expect(jouer(sur, { geste: 'document', document: 'carte' })).toBe(sur);
    const annule = jouer(sur, { geste: 'annuler' });
    expect([annule.document, projetEdite(annule).worldMap]).toEqual(['scene', undefined]);
  });

  it('la session sème sa carte et ses lieux, offre son port privé et l’enregistre par référence', () => {
    const port = {
      ...navalPorts[0], id: 'port-de-la-session-privee', label: 'Port privé', taille: 2,
      production: [], surplus: undefined, demande: undefined,
    };
    const catalogue = catalogueDeTest({
      ...livreDe(CAT),
      'naval-ports.json': [port],
      'semences-de-scene.json': { ...CAT['semences-de-scene.json'], carte: 'Carte privée', lieu: 'Lieu privé' },
    });
    const projet = parseProject({
      type: 'projet', id: 'projet-cartographique', label: 'Projet cartographique', versionContenu: 1, maison: 'Fixture',
      narratif: NARRATIF_VIDE, scenes: [BOURG],
    }, catalogue);
    const s = ouvrirLEdition(projet, { duDepot: false }, catalogue);
    const posee = jouer(s, { geste: 'document', document: 'carte' }, { geste: 'ajouter', sorte: 'lieu' },
      { geste: 'outil', outil: { mode: 'lieu' } }, { geste: 'appui', point: point(80, 80) });
    const lieux = carte(posee).places;
    expect(carte(posee).label).toBe('Carte privée');
    expect(lieux.map(({ label, pos }) => [label, pos])).toEqual([
      ['Lieu privé', { x: 50, y: 50 }], ['Lieu privé', { x: 80, y: 80 }],
    ]);
    const ports = choixDuChamp('lieu', lieux[0], ['port'], cadreDeLaSession(posee));
    expect(ports?.map((choix) => choix.valeur)).toEqual([portNeuf(), expect.objectContaining({ navalPort: { id: port.id }, taille: 2 })]);
    const ecrite = jouer(posee, valeur('lieu', lieux[0].id, ['port'], ports?.[1].valeur));
    const texte = texteAEnregistrer(ecrite);
    expect(texte).toMatchObject({ ok: true });
    if (!texte.ok) throw new Error(texte.refus);
    expect(JSON.parse(texte.valeur).worldMap.places[0].port).toEqual({ navalPort: { id: port.id } });
  });

  it('ouvrir la carte d’un projet qui en a une, puis revenir à la scène, navigue sans cran et remet la session à zéro', () => {
    const s = jouer(ouvert(RELIEE), { geste: 'selectionner', porteur: { sorte: 'entite', id: 'absent' } }, { geste: 'outil', outil: { mode: 'gomme' } });
    const sur = jouer(s, { geste: 'document', document: 'carte' });
    expect([sur.document, sur.historique, sur.outil, sur.sel]).toEqual(['carte', s.historique, { mode: 'selection' }, null]);
    const retour = jouer(sur, { geste: 'selectionner', porteur: { sorte: 'lieu', id: 'x' } }, { geste: 'document', document: 'scene' });
    expect([retour.document, retour.sel, retour.historique, porteurDeLaSel(retour.sel, retour.document, idDeLaSceneEditee(retour))]).toEqual(['scene', null, s.historique, { sorte: 'scene', id: 'bourg' }]);
  });

  it('la carte écrit son libellé et ses réglages, sur un cran ; sa liste de lieux ne s’écrit pas par elle', () => {
    const s = jouer(ouvert(RELIEE), { geste: 'document', document: 'carte' });
    const ecrite = jouer(s, valeur('carte', 'carte', ['label'], 'Le Reikland'), valeur('carte', 'carte', ['params'], {}), valeur('carte', 'carte', ['params', 'hoursPerDay'], 8));
    expect([carte(ecrite).label, carte(ecrite).params, ecrite.historique.passe.length]).toEqual(['Le Reikland', { hoursPerDay: 8 }, s.historique.passe.length + 3]);
    expect(refusDeLaValeur(s, valeur('carte', 'carte', ['places'], []))).toBe('nonOffert');
  });

  it('la carte s’identifie comme une scène, sur un cran : ni vide, ni l’identifiant d’une scène, qu’une scène ne prend pas non plus', () => {
    const s = jouer(ouvert(RELIEE), { geste: 'document', document: 'carte' });
    const identifiee = jouer(s, { geste: 'identifier', id: ' reikland ' });
    expect([carte(identifiee).id, identifiee.historique.passe.length]).toEqual(['reikland', s.historique.passe.length + 1]);
    expect([jouer(identifiee, { geste: 'identifier', id: 'val' }), jouer(identifiee, { geste: 'identifier', id: ' ' })]).toEqual([identifiee, identifiee]);
    const surLaScene = jouer(identifiee, { geste: 'document', document: 'scene' });
    expect(jouer(surLaScene, { geste: 'identifier', id: 'reikland' }), 'l’identifiant de la carte').toBe(surLaScene);
    expect(jouer(surLaScene, { geste: 'identifier', id: 'monde' }), 'celui qu’annuler lui rend').toBe(surLaScene);
  });

  it('ajouter un lieu le pose au centre des bornes, décalé s’il en chevauche un, sous un identifiant frais, sélectionné sur un cran ; sa position ne s’écrit pas au formulaire', () => {
    const s = jouer(ouvert(), { geste: 'document', document: 'carte' });
    const un = jouer(s, { geste: 'ajouter', sorte: 'lieu' });
    const deux = jouer(un, { geste: 'ajouter', sorte: 'lieu' });
    expect([deux.sel, carte(deux).places.map((p) => [p.id, p.pos, p.scene.id]), deux.historique.passe.length])
      .toEqual([{ type: 'place', id: 'lieu-1' }, [['lieu-0', { x: 50, y: 50 }, 'bourg'], ['lieu-1', { x: 58, y: 50 }, 'bourg']], s.historique.passe.length + 2]);
    expect([refusDeLaValeur(deux, valeur('lieu', 'lieu-1', ['pos'], { x: 10, y: 10 })), refusDeLaValeur(deux, valeur('lieu', 'lieu-1', ['id'], 'autre'))]).toEqual(['nonOffert', 'nonOffert']);
    expect(carte(jouer(deux, { geste: 'annuler' })).places.map((p) => p.id)).toEqual(['lieu-0']);
  });

  it('un lieu écrit son libellé, son port neuf ; son entrée parmi celles de sa scène ; ses établissements ne s’écrivent pas en bloc ; chaque écriture s’annule', () => {
    const s = jouer(ouvert(RELIEE), { geste: 'document', document: 'carte' }, { geste: 'selectionner', porteur: { sorte: 'lieu', id: 'x' } });
    const ecrit = jouer(s,
      valeur('lieu', 'x', ['label'], 'Ubersreik'),
      valeur('lieu', 'x', ['port'], portNeuf()),
      { geste: 'ajouterEtablissement', kind: 'auberge' },
      valeur('lieu', 'x', ['entry'], 'quai'));
    expect(carte(ecrit).places[0]).toEqual({ ...RELIEE.places[0], label: 'Ubersreik', port: portNeuf(), services: [{ id: 'auberge', kind: { id: 'auberge' } }], entry: 'quai' });
    expect(refusDeLaValeur(s, valeur('lieu', 'x', ['services'], [{ id: 'auberge', kind: { id: 'auberge' } }])), 'une seule voie : l’outil dédié').toBe('nonOffert');
    expect(choixDuChamp('lieu', carte(s).places[0], ['entry'], cadreDeLaSession(s))?.map((c) => c.valeur)).toEqual(['porte', 'quai']);
    const ports = choixDuChamp('lieu', carte(s).places[0], ['port'], cadreDeLaSession(s));
    expect([ports?.map((c) => c.valeur), choixDuChamp('lieu', carte(ecrit).places[0], ['port'], cadreDeLaSession(ecrit))]).toEqual([[portNeuf(), ...navalPorts.map((p) => resolvePortRef({ navalPort: { id: p.id } }))], undefined]);
    const duCatalogue = resolvePortRef({ navalPort: { id: navalPorts[0].id } });
    expect(carte(jouer(s, valeur('lieu', 'x', ['port'], duCatalogue))).places[0].port, 'un port du catalogue se pose avec son profil').toEqual(duCatalogue);
    expect(refusDeLaValeur(s, valeur('lieu', 'x', ['entry'], 'nulle-part'))).toBe('horsSorte');
    expect(jouer(s, { geste: 'nommer', nom: 'z' }), 'un lieu ne se renomme pas : aucun écrivain ne propage son identifiant').toBe(s);
    const annule = jouer(ecrit, { geste: 'annuler' }, { geste: 'annuler' }, { geste: 'annuler' }, { geste: 'annuler' });
    expect(carte(annule)).toEqual(RELIEE);
  });

  it('un lieu écrit sa taille, de 1 à 4, et l’écriture s’annule', () => {
    // MSRC 40 l.43-49
    const s = jouer(ouvert(RELIEE), { geste: 'document', document: 'carte' }, { geste: 'selectionner', porteur: { sorte: 'lieu', id: 'x' } });
    const ecrit = jouer(s, valeur('lieu', 'x', ['taille'], 3));
    expect([carte(ecrit).places[0].taille, ecrit.historique.passe.length]).toEqual([3, s.historique.passe.length + 1]);
    expect(carte(jouer(ecrit, { geste: 'annuler' }))).toEqual(RELIEE);
    expect([0, 5, 2.5].map((n) => refusDeLaValeur(s, valeur('lieu', 'x', ['taille'], n)))).toEqual([
      { regle: 'Trop petit : nombre doit être >=1' },
      { regle: 'Trop grand : nombre doit être <=4' },
      { regle: 'Entrée invalide : entier attendu, nombre reçu' },
    ]);
    expect(carte(jouer(ecrit, valeur('lieu', 'x', ['taille']))).places[0].taille, 'un lieu sans marché la retire').toBeUndefined();
    const marchand = { ...RELIEE, places: [{ ...RELIEE.places[0], taille: 3, richesse: 3, market: { produits: [] } }, RELIEE.places[1]] };
    const surMarche = jouer(ouvert(marchand), { geste: 'document', document: 'carte' }, { geste: 'selectionner', porteur: { sorte: 'lieu', id: 'x' } });
    expect(refusDeLaValeur(surMarche, valeur('lieu', 'x', ['taille'])), 'un marché garde la taille de son lieu').toEqual({ regle: 'un marché exige la taille du lieu : posez « taille », ou un port.' });
    expect(jouer(surMarche, valeur('lieu', 'x', ['taille']))).toBe(surMarche);
  });

  it('un lieu écrit sa richesse, de 1 à 5, et l’écriture s’annule ; un marché la garde ; posée sous un port, la validation la refuse', () => {
    // MSRC 40 l.51-59
    const s = jouer(ouvert(RELIEE), { geste: 'document', document: 'carte' }, { geste: 'selectionner', porteur: { sorte: 'lieu', id: 'x' } });
    const ecrit = jouer(s, valeur('lieu', 'x', ['richesse'], 5));
    expect([carte(ecrit).places[0].richesse, ecrit.historique.passe.length]).toEqual([5, s.historique.passe.length + 1]);
    expect(carte(jouer(ecrit, { geste: 'annuler' }))).toEqual(RELIEE);
    expect([0, 6, 2.5].map((n) => refusDeLaValeur(s, valeur('lieu', 'x', ['richesse'], n)))).toEqual([
      { regle: 'Trop petit : nombre doit être >=1' },
      { regle: 'Trop grand : nombre doit être <=5' },
      { regle: 'Entrée invalide : entier attendu, nombre reçu' },
    ]);
    expect(carte(jouer(ecrit, valeur('lieu', 'x', ['richesse']))).places[0].richesse, 'un lieu sans marché la retire').toBeUndefined();
    const marchand = { ...RELIEE, places: [{ ...RELIEE.places[0], taille: 3, richesse: 3, market: { produits: [] } }, RELIEE.places[1]] };
    const surMarche = jouer(ouvert(marchand), { geste: 'document', document: 'carte' }, { geste: 'selectionner', porteur: { sorte: 'lieu', id: 'x' } });
    expect(refusDeLaValeur(surMarche, valeur('lieu', 'x', ['richesse'])), 'un marché garde la richesse de son lieu').toEqual({ regle: 'un marché exige la richesse du lieu : posez « richesse », ou un port.' });
    const erreurs = (m: WorldMap) => validateScene(projetEdite(s).scenes, m, NARRATIF_VIDE).filter((w) => w.level === 'error').map((w) => w.message);
    const aPort = jouer(s, valeur('lieu', 'x', ['port'], portNeuf()));
    const neuves = erreurs(carte(jouer(aPort, valeur('lieu', 'x', ['richesse'], 3)))).filter((e) => !erreurs(carte(aPort)).includes(e));
    expect(neuves, 'un lieu à port tient sa richesse de son port').toEqual([expect.stringContaining('un lieu à port tient sa richesse de son port')]);
  });

  it('relier deux lieux pose une route depuis le lieu sélectionné vers l’un de ceux qu’il rejoint, sélectionnée sur un cran ; sans lieu offert, c’est sans objet', () => {
    const s = jouer(ouvert(), { geste: 'document', document: 'carte' }, { geste: 'ajouter', sorte: 'lieu' }, { geste: 'ajouter', sorte: 'lieu' }, { geste: 'selectionner', porteur: { sorte: 'lieu', id: 'lieu-0' } });
    expect(ECRITURES_DES_PORTEURS.route.avecs!(projetEdite(s), idDeLaSceneEditee(s), s.sel, s.entreesDeFiche)).toEqual(['lieu-1']);
    expect(jouer(s, { geste: 'ajouter', sorte: 'route' }), 'sans l’autre lieu').toBe(s);
    expect(jouer(s, { geste: 'ajouter', sorte: 'route', avec: 'lieu-0' }), 'une boucle').toBe(s);
    const reliee = jouer(s, { geste: 'ajouter', sorte: 'route', avec: 'lieu-1' });
    expect([reliee.sel, carte(reliee).routes, reliee.historique.passe.length]).toEqual([{ type: 'route', id: 'trajet-0' }, [{ id: 'trajet-0', a: { id: 'lieu-0' }, b: { id: 'lieu-1' }, km: 10, modes: ['pied'] }], s.historique.passe.length + 1]);
    const depuis = jouer(reliee, { geste: 'selectionner', porteur: { sorte: 'lieu', id: 'lieu-0' } });
    expect(ECRITURES_DES_PORTEURS.route.avecs!(projetEdite(depuis), idDeLaSceneEditee(depuis), depuis.sel, depuis.entreesDeFiche), 'la paire est reliée dans les deux sens').toEqual([]);
    expect(carte(jouer(reliee, { geste: 'annuler' })).routes).toEqual([]);
  });

  it('une route écrit sa distance et gagne une péripétie neuve ; remplacer le mode qui porte un billet est refusé, dit ; ses modes vidés retombent à pied', () => {
    const s = jouer(ouvert(RELIEE), { geste: 'document', document: 'carte' }, { geste: 'selectionner', porteur: { sorte: 'route', id: 'r' } });
    expect(carte(jouer(s, valeur('route', 'r', ['km'], 25))).routes[0].km).toBe(25);
    expect(carte(jouer(s, valeur('route', 'r', ['perils'], [peripetieNeuve()]))).routes[0].perils).toEqual([peripetieNeuve()]);
    const remplace = valeur('route', 'r', ['modes'], ['pied', 'monture']);
    expect(refusDeLaValeur(s, remplace)).toEqual({ regle: 'La route « r » garde ses modes : un billet y est posé sur le mode que vous retirez. Retirez d’abord le billet.' });
    expect(jouer(s, remplace)).toBe(s);
    const libre = jouer(s, valeur('route', 'r', ['billets']), valeur('route', 'r', ['modes'], []));
    expect([carte(libre).routes[0].billets, carte(libre).routes[0].modes]).toEqual([undefined, ['pied']]);
  });

  it('les modes de la route et les classes de ses billets viennent du véhicule privé', () => {
    const vehicule = {
      ...vehiculeDuLivreDeTest('navette-privee'), label: 'Navette privée',
      travel: { movement: 4, classes: [{ id: 'pont', label: 'Pont', brassPerKm: 1 }] },
    };
    const catalogue = catalogueDeTest({ ...livreDe(CAT), 'vehicles.json': [vehicule] });
    const route = {
      ...RELIEE.routes[0], modes: ['pied', vehicule.id],
      billets: { [vehicule.id]: { price: {}, depuis: RELIEE.routes[0].a, maison: 'Fixture' } },
    };
    const projet = parseProject({
      type: 'projet', id: 'projet-cartographique', label: 'Projet cartographique', versionContenu: 1, maison: 'Fixture',
      narratif: NARRATIF_VIDE, scenes: [BOURG, VAL], worldMap: { ...RELIEE, routes: [route] },
    }, catalogue);
    const s = jouer(ouvrirLEdition(projet, { duDepot: false }, catalogue), { geste: 'document', document: 'carte' });
    const choix = (chemin: Segment[]) => choixDuChamp('route', carte(s).routes[0], chemin, cadreDeLaSession(s))?.map(({ valeur, libelle }) => [valeur, libelle]);
    expect(choix(['modes', 1])).toContainEqual([vehicule.id, vehicule.label]);
    expect(choix(['speed'])).toContainEqual([vehicule.id, vehicule.label]);
    expect(choix(['billets'])).toEqual([[vehicule.id, vehicule.label]]);
    expect(choix(['billets', vehicule.id, 'price'])).toEqual([['pont', 'Pont']]);
  });

  it('le départ d’un billet ne s’offre qu’aux extrémités de sa route à double sens, chacune à son nom : un autre lieu de la carte est refusé', () => {
    const TROIS: WorldMap = { ...RELIEE, places: [...RELIEE.places, { id: lieuDeTest('z'), label: 'Z', pos: { x: 80, y: 80 }, scene: { id: 'val' } }] };
    const s = jouer(ouvert(TROIS), { geste: 'document', document: 'carte' }, { geste: 'selectionner', porteur: { sorte: 'route', id: 'r' } });
    const choix = (chemin: Segment[]) => choixDuChamp('route', carte(s).routes[0], chemin, cadreDeLaSession(s))?.map((c) => [c.valeur, c.libelle]);
    expect([choix(['billets', 'diligence', 'depuis']), choix(['billets', 'diligence', 'depuis', 'id'])]).toEqual([[[{ id: 'x' }, 'X'], [{ id: 'y' }, 'Y']], [['x', 'X'], ['y', 'Y']]]);
    expect(refusDeLaValeur(s, valeur('route', 'r', ['billets', 'diligence', 'depuis'], { id: 'z' }))).toBe('horsSorte');
    expect(carte(jouer(s, valeur('route', 'r', ['billets', 'diligence', 'depuis'], { id: 'y' }))).routes[0].billets?.diligence?.depuis).toEqual({ id: 'y' });
  });

  it('l’embuscade d’une route prend sa scène, puis sa rencontre parmi celles de cette scène ; la rencontre ne se retire plus tant que l’embuscade la lance', () => {
    const s = jouer(ouvert(RELIEE), { geste: 'document', document: 'carte' }, { geste: 'selectionner', porteur: { sorte: 'route', id: 'r' } });
    const scene = jouer(s, valeur('route', 'r', ['ambush'], { scene: { id: '' }, encounter: '' }), valeur('route', 'r', ['ambush', 'scene'], { id: 'bourg' }));
    expect(choixDuChamp('route', carte(scene).routes[0], ['ambush', 'encounter'], cadreDeLaSession(scene))?.map((c) => c.valeur)).toEqual(['enc-a', 'enc-b']);
    expect(choixDuChamp('route', carte(scene).routes[0], ['ambush', 'entry'], cadreDeLaSession(scene))?.map((c) => c.valeur)).toEqual(['porte', 'quai']);
    const rencontre = jouer(scene, valeur('route', 'r', ['ambush', 'encounter'], 'enc-b'));
    expect(carte(rencontre).routes[0].ambush).toEqual({ scene: { id: 'bourg' }, encounter: 'enc-b' });
    expect(refusDeLaValeur(scene, valeur('route', 'r', ['ambush', 'encounter'], 'enc-ailleurs'))).toBe('horsSorte');
    const visee = jouer(rencontre, { geste: 'document', document: 'scene' }, { geste: 'selectionner', porteur: { sorte: 'rencontre', id: 'enc-b' } });
    expect(refusDeRetrait(visee)).toBe('La rencontre « enc-b » est l’embuscade de la route « r » de la carte du monde.');
  });

  it('supprimer un lieu retire ses routes avec lui, sur un cran ; annuler les rend', () => {
    const s = jouer(ouvert(RELIEE), { geste: 'document', document: 'carte' }, { geste: 'selectionner', porteur: { sorte: 'lieu', id: 'x' } });
    const retire = jouer(s, { geste: 'supprimer' });
    expect([retire.sel, carte(retire).places.map((p) => p.id), carte(retire).routes, retire.historique.passe.length]).toEqual([null, ['y'], [], s.historique.passe.length + 1]);
    expect(carte(jouer(retire, { geste: 'annuler' }))).toEqual(RELIEE);
    const route = jouer(s, { geste: 'selectionner', porteur: { sorte: 'route', id: 'r' } }, { geste: 'supprimer' });
    expect([carte(route).places.length, carte(route).routes]).toEqual([2, []]);
  });

  it('un avertissement d’un lieu de la carte ouvre la carte et sélectionne ce lieu', () => {
    const casse: WorldMap = { ...RELIEE, places: [{ ...RELIEE.places[0], scene: { id: 'absente' } }, RELIEE.places[1]] };
    const s = ouvert(casse);
    const rang = avertissementsDeLaSession(s).findIndex((w) => w.scope === 'worldMap' && w.refId === 'x');
    expect(rang).toBeGreaterThanOrEqual(0);
    const vu = jouer(s, { geste: 'avertissement', rang });
    expect([vu.document, vu.sel]).toEqual(['carte', { type: 'place', id: 'x' }]);
  });

  /** Le point `(x, y)` du plan de la carte, en unités de la position d'un lieu, sa case la partie entière. */
  const pt = (x: number, y: number) => ({ case: { x: Math.floor(x), y: Math.floor(y) }, f: { x, y } });
  /** `x` et `y`, sans route. */
  const DEUX_LIEUX: WorldMap = { ...RELIEE, routes: [] };
  const lieuxDe = (s: SessionDEdition) => carte(s).places.map((p) => [p.id, p.pos]);

  it('à la sélection, l’appui sur un lieu le sélectionne, son glissé le pose au point, borné, sur un seul cran ; un clic sans glissé n’écrit rien ; l’appui sur une route la sélectionne, sur le fond plus rien', () => {
    const s = jouer(ouvert(RELIEE), { geste: 'document', document: 'carte' });
    const clic = jouer(s, { geste: 'appui', point: pt(20.5, 20.5) }, { geste: 'relache', point: pt(20.5, 20.5) });
    expect([clic.sel, clic.historique]).toEqual([{ type: 'place', id: 'x' }, s.historique]);
    const glisse = jouer(s, { geste: 'appui', point: pt(20.5, 20.5) }, { geste: 'glisse', point: pt(30.4, 25) });
    expect([lieuxDe(glisse), glisse.historique.passe.length]).toEqual([[['x', { x: 30, y: 25 }], ['y', { x: 60, y: 20 }]], s.historique.passe.length + 1]);
    const loin = jouer(glisse, { geste: 'glisse', point: pt(150, -5) }, { geste: 'relache', point: pt(150, -5) });
    expect([lieuxDe(loin)[0], loin.historique.passe.length, loin.geste]).toEqual([['x', { x: 98, y: 4 }], s.historique.passe.length + 1, null]);
    expect(carte(jouer(loin, { geste: 'annuler' }))).toEqual(RELIEE);
    expect(jouer(s, { geste: 'appui', point: pt(40, 20.5) }).sel).toEqual({ type: 'route', id: 'r' });
    expect(jouer(s, { geste: 'appui', point: pt(20, 20) }, { geste: 'relache', point: pt(20, 20) }, { geste: 'appui', point: pt(40, 60) }).sel).toBeNull();
  });

  it('à l’outil Lieu, l’appui sur le fond pose un lieu neuf au point, lié à la première scène, sélectionné sur un cran ; sur un lieu, il le sélectionne', () => {
    const s = jouer(ouvert(DEUX_LIEUX), { geste: 'document', document: 'carte' }, { geste: 'outil', outil: { mode: 'lieu' } });
    const pose = jouer(s, { geste: 'appui', point: pt(70.6, 80.2) });
    expect([pose.sel, carte(pose).places[2], pose.historique.passe.length]).toEqual([{ type: 'place', id: 'lieu-0' }, { id: 'lieu-0', label: expect.any(String), pos: { x: 71, y: 80 }, scene: { id: 'bourg' } }, s.historique.passe.length + 1]);
    const sur = jouer(s, { geste: 'appui', point: pt(60, 20) });
    expect([sur.sel, sur.historique]).toEqual([{ type: 'place', id: 'y' }, s.historique]);
  });

  it('à l’outil Chemin, une route se tire d’un lieu à un autre : son bout suit le pointeur, le relâché sur l’autre lieu la pose, sélectionnée sur un cran ; relâchée sur le fond, rien', () => {
    const s = jouer(ouvert(DEUX_LIEUX), { geste: 'document', document: 'carte' }, { geste: 'outil', outil: { mode: 'chemin' } });
    const tiree = jouer(s, { geste: 'appui', point: pt(20, 20) }, { geste: 'glisse', point: pt(45, 33) });
    expect([tiree.geste, tiree.historique]).toEqual([{ sorte: 'liaison', depuis: 'x', bout: { x: 45, y: 33 } }, s.historique]);
    const posee = jouer(tiree, { geste: 'relache', point: pt(60.5, 19.5) });
    expect([posee.sel, carte(posee).routes, posee.historique.passe.length, posee.geste]).toEqual([{ type: 'route', id: 'trajet-0' }, [{ id: 'trajet-0', a: { id: 'x' }, b: { id: 'y' }, km: 10, modes: ['pied'] }], s.historique.passe.length + 1, null]);
    const perdue = jouer(tiree, { geste: 'relache', point: pt(40, 60) });
    expect([perdue.historique, perdue.geste]).toEqual([s.historique, null]);
  });

  it('sans sélection sur la carte, nommer est sans objet et identifier change l’identifiant de la carte : la scène garde les siens ; supprimer retire la carte du projet sur un cran, la scène redevenant ouverte', () => {
    const s = jouer(ouvert(RELIEE), { geste: 'document', document: 'carte' });
    expect(jouer(s, { geste: 'nommer', nom: 'Autre' })).toBe(s);
    const identifiee = jouer(s, { geste: 'identifier', id: 'autre' });
    expect([carte(identifiee).id, sceneEditee(identifiee)]).toEqual(['autre', sceneEditee(s)]);
    const retiree = jouer(s, { geste: 'supprimer' });
    expect([retiree.document, projetEdite(retiree).worldMap, retiree.historique.passe.length]).toEqual(['scene', undefined, s.historique.passe.length + 1]);
    expect(carte(jouer(retiree, { geste: 'annuler' }))).toEqual(RELIEE);
  });

  it('le sens d’une route s’oriente depuis l’une de ses extrémités ou dans les deux sens, sur un cran, refusé quand une autre route de la paire l’offre déjà', () => {
    const s = jouer(ouvert(RELIEE), { geste: 'document', document: 'carte' }, { geste: 'selectionner', porteur: { sorte: 'route', id: 'r' } });
    const depuisX = jouer(s, { geste: 'sens', depuis: 'x' });
    expect([carte(depuisX).routes[0].from, depuisX.historique.passe.length, depuisX.sel]).toEqual([{ id: 'x' }, s.historique.passe.length + 1, { type: 'route', id: 'r' }]);
    expect(jouer(depuisX, { geste: 'sens', depuis: 'x' }), 'déjà dans ce sens').toBe(depuisX);
    const retour = jouer(depuisX, { geste: 'selectionner', porteur: { sorte: 'lieu', id: 'y' } }, { geste: 'ajouter', sorte: 'route', avec: 'x' }, { geste: 'selectionner', porteur: { sorte: 'route', id: 'r' } });
    expect(carte(retour).routes[1].from).toEqual({ id: 'y' });
    expect(jouer(retour, { geste: 'sens', depuis: null }), 'le retour est déjà offert').toBe(retour);
    expect(jouer(retour, { geste: 'sens', depuis: 'y' })).toBe(retour);
    expect(carte(jouer(depuisX, { geste: 'sens', depuis: null })).routes[0].from).toBeUndefined();
  });

  it('le calque de la carte se charge au cadre de la carte, se cale par l’appui de son plan, isotrope, sans rien écrire, puis se retire ; son renommage annulé le garde', () => {
    const surLaCarte = jouer(ouvert(RELIEE), { geste: 'document', document: 'carte' });
    expect(emplacementOuvert(surLaCarte)).toEqual({ sur: 'carte' });
    const charge = jouer(surLaCarte, { geste: 'planche' }, { geste: 'chargement', image: { largeur: 200, hauteur: 100 } });
    expect([charge.calques.scenes, calqueOuvert(charge)?.calage], 'l’image entière dans le cadre de la carte, 100 × 64').toEqual([{}, { tx: 0, ty: 0, scale: 0.5, rotateDeg: 0 }]);
    const pt = (x: number, y: number) => ({ case: { x: Math.floor(x), y: Math.floor(y) }, f: { x, y } });
    const enCalage = jouer(charge, { geste: 'caler', actif: true });
    expect(jouer(enCalage, { geste: 'glisse', point: pt(40, 40) }), 'le glissé n’ouvre aucun geste pendant le calage').toBe(enCalage);
    const cale = jouer(enCalage, ...[pt(0, 0), pt(10, 10), pt(50, 0), pt(30, 10)].map((point): GesteDEdition => ({ geste: 'appui', point })));
    expect([cale.calage, calqueOuvert(cale)?.calage], 'le pixel 0, 0 sur le point 10, 10 du pointeur, au cadre 10, 6.4').toEqual([{ step: 'idle' }, { tx: 10, ty: 6.4, scale: 0.2, rotateDeg: 0 }]);
    expect([cale.historique, cale.sel, cale.geste], 'les appuis du calage n’écrivent ni ne sélectionnent rien').toEqual([charge.historique, charge.sel, null]);
    expect(jouer(cale, { geste: 'identifier', id: 'reikland' }, { geste: 'annuler' }).calques, 'la carte renommée puis rendue garde son calque').toBe(cale.calques);
    expect(jouer(cale, { geste: 'retirerCalque' }).calques).toEqual({ scenes: {}, carte: null });
  });

  it('demandée sur la carte, la planche s’y pose même la carte quittée ; le plan d’un lieu ouvert n’a ni calque ni calage', () => {
    const surLaCarte = jouer(ouvert(RELIEE), { geste: 'document', document: 'carte' });
    const quittee = jouer(surLaCarte, { geste: 'planche' }, { geste: 'document', document: 'scene' }, { geste: 'chargement', image: { largeur: 100, hauteur: 100 } });
    expect([quittee.calques.carte?.calage.scale, quittee.calques.scenes, calqueOuvert(quittee)]).toEqual([0.64, {}, undefined]);
    const enCalage = jouer(quittee, { geste: 'document', document: 'carte' }, { geste: 'caler', actif: true });
    const plan = jouer(enCalage, { geste: 'planDuLieu', lieu: 'x' });
    expect([enCalage.calage, plan.calage, emplacementOuvert(plan), calqueOuvert(plan)], 'ouvrir le plan d’un lieu abandonne le calage').toEqual([{ step: 'image1' }, { step: 'idle' }, undefined, undefined]);
    expect([jouer(plan, { geste: 'planche' }), jouer(plan, { geste: 'caler', actif: true }), jouer(plan, { geste: 'retirerCalque' })]).toEqual([plan, plan, plan]);
  });

  it('l’enregistrement réussi oublie le calque de la carte retirée du projet, et lui seul', () => {
    const s = jouer(ouvrirLEdition({ scenes: [BOURG, VAL], narratif: NARRATIF_VIDE, worldMap: RELIEE } as ProjetDEdition, { duDepot: true }),
      { geste: 'document', document: 'carte' }, { geste: 'planche' }, { geste: 'chargement', image: { largeur: 100, hauteur: 100 } });
    const enregistrer = (x: SessionDEdition, reussi: boolean) => jouer(x, { geste: 'enregistrer' }, { geste: 'enregistrement', reussi });
    expect(enregistrer(jouer(s, { geste: 'ajouter', sorte: 'lieu' }), true).calques, 'la carte gardée garde son calque').toBe(s.calques);
    const retiree = jouer(s, { geste: 'supprimer' });
    expect([enregistrer(retiree, true).calques, enregistrer(retiree, false).calques]).toEqual([{ scenes: {}, carte: null }, s.calques]);
  });
});

describe('les points d’intérêt d’un lieu, sur le plan du lieu de la carte du monde (#3606 M5)', () => {
  const jouer = (s: SessionDEdition, ...gestes: GesteDEdition[]) => gestes.reduce(editer, s);
  const BOURG: Scene = emptyScene('bourg', 6, 6);
  const ouvert = (worldMap: WorldMap) => ouvrirLEdition({ scenes: [BOURG, emptyScene('val', 6, 6)], narratif: NARRATIF_VIDE, worldMap } as ProjetDEdition, { duDepot: false });
  const carte = (s: SessionDEdition) => projetEdite(s).worldMap!;
  const pt = (x: number, y: number) => ({ case: { x: Math.floor(x), y: Math.floor(y) }, f: { x, y } });
  /** `x`, au point d'intérêt `forge` (20, 30) de son plan, et `y`, à la position (20, 30) de la carte. */
  const CARTE: WorldMap = {
    ...emptyWorldMap('monde'),
    places: [
      { id: lieuDeTest('x'), label: 'X', pos: { x: 60, y: 60 }, scene: { id: 'bourg' }, poi: [{ id: 'forge', pos: { x: 20, y: 30 }, service: { id: 'forgeron' } }] },
      { id: lieuDeTest('y'), label: 'Y', pos: { x: 20, y: 30 }, scene: { id: 'val' } },
    ],
    routes: [],
  };
  const surLePlan = (s = ouvert(CARTE)) => jouer(s, { geste: 'document', document: 'carte' }, { geste: 'planDuLieu', lieu: 'x' });
  const poiDe = (s: SessionDEdition) => carte(s).places[0].poi;

  it('ouvrir le plan d’un lieu le sélectionne, sans cran ; le refermer rend le plan de la carte ; un lieu inconnu, ou la scène ouverte, c’est sans objet', () => {
    const s = surLePlan();
    expect([s.sel, s.planDuLieu, planDuLieuOuvert(s)?.lieu.id, s.historique.passe.length]).toEqual([{ type: 'place', id: 'x' }, { poi: null }, 'x', 0]);
    expect(jouer(s, { geste: 'planDuLieu', lieu: null }).planDuLieu).toBeNull();
    const surLaCarte = jouer(ouvert(CARTE), { geste: 'document', document: 'carte' });
    expect(jouer(surLaCarte, { geste: 'planDuLieu', lieu: 'absent' })).toBe(surLaCarte);
    const surLaScene = ouvert(CARTE);
    expect(jouer(surLaScene, { geste: 'planDuLieu', lieu: 'x' })).toBe(surLaScene);
    expect(jouer(s, { geste: 'document', document: 'scene' }).planDuLieu, 'changer de document le ferme').toBeNull();
  });

  it('le plan ouvert reçoit le pointeur, pas la carte : l’appui y désigne le point d’intérêt touché, son glissé le pose au point, borné, sur un seul cran', () => {
    const s = surLePlan();
    const clic = jouer(s, { geste: 'appui', point: pt(20.5, 30.5) }, { geste: 'relache', point: pt(20.5, 30.5) });
    expect([clic.planDuLieu, clic.sel, clic.historique]).toEqual([{ poi: 'forge' }, { type: 'place', id: 'x' }, s.historique]);
    const glisse = jouer(s, { geste: 'appui', point: pt(20.5, 30.5) }, { geste: 'glisse', point: pt(44.6, 51) }, { geste: 'glisse', point: pt(130, -4) }, { geste: 'relache', point: pt(130, -4) });
    expect([poiDe(glisse)?.[0].pos, glisse.historique.passe.length, glisse.geste, carte(glisse).places[1].pos]).toEqual([{ x: 100, y: 0 }, 1, null, { x: 20, y: 30 }]);
    expect(carte(jouer(glisse, { geste: 'annuler' }))).toEqual(CARTE);
    expect(jouer(clic, { geste: 'appui', point: pt(70, 70) }).planDuLieu, 'le fond ne désigne aucun point').toEqual({ poi: null });
  });

  it('à l’outil Épingler, l’appui sur le fond pose un point d’intérêt neuf au point, menant à la première scène dont il prend le nom, désigné sur un cran ; ses champs s’écrivent au formulaire du lieu', () => {
    const s = jouer(surLePlan(), { geste: 'outil', outil: { mode: 'epingler' } });
    const pose = jouer(s, { geste: 'appui', point: pt(70.4, 80.6) });
    expect([poiDe(pose)?.[1], pose.planDuLieu, pose.historique.passe.length]).toEqual([{ id: 'poi-0', label: BOURG.label, pos: { x: 70, y: 81 }, sceneId: { id: 'bourg' } }, { poi: 'poi-0' }, s.historique.passe.length + 1]);
    const nomme = jouer(pose, { geste: 'valeur', porteur: { sorte: 'lieu', id: 'x' }, chemin: ['poi', 1, 'label'], valeur: 'Auberge' });
    expect(poiDe(nomme)?.[1].label).toBe('Auberge');
    expect(refusDeLaValeur(pose, { geste: 'valeur', porteur: { sorte: 'lieu', id: 'x' }, chemin: ['poi', 1, 'pos'], valeur: { x: 1, y: 1 } }), 'sa position ne s’écrit qu’au plan').toBe('nonOffert');
    expect(refusDeLaValeur(pose, { geste: 'valeur', porteur: { sorte: 'lieu', id: 'x' }, chemin: ['poi', 1, 'sceneId'], valeur: { id: 'val' } }), 'sa cible ne s’écrit que par son écrivain').toBe('nonOffert');
  });

  it('le point désigné vise une scène ou un service résolu du lieu, sur un cran : vers un service, son nom part, il prend celui du service ; vers une scène, il prend le nom de la scène ; une cible absente, c’est sans objet', () => {
    const s = jouer(surLePlan(), { geste: 'appui', point: pt(20, 30) }, { geste: 'relache', point: pt(20, 30) }, { geste: 'ajouterEtablissement', kind: 'forgeron' });
    const versLaScene = jouer(s, { geste: 'ciblerPoi', cible: { scene: 'val' } });
    expect([poiDe(versLaScene)?.[0], versLaScene.historique.passe.length]).toEqual([{ id: 'forge', pos: { x: 20, y: 30 }, label: emptyScene('val', 6, 6).label, sceneId: { id: 'val' } }, s.historique.passe.length + 1]);
    const versLeService = jouer(versLaScene, { geste: 'ciblerPoi', cible: { service: 'forgeron' } });
    expect(poiDe(versLeService)?.[0]).toEqual({ id: 'forge', pos: { x: 20, y: 30 }, service: { id: 'forgeron' } });
    expect([jouer(s, { geste: 'ciblerPoi', cible: { service: 'temple' } }), jouer(s, { geste: 'ciblerPoi', cible: { scene: 'absente' } }), jouer(s, { geste: 'ciblerPoi', cible: { service: 'forgeron' } })]).toEqual([s, s, s]);
    expect(jouer(surLePlan(), { geste: 'ciblerPoi', cible: { scene: 'val' } }), 'sans point désigné').toEqual(surLePlan());
  });

  it('un établissement s’ajoute au lieu sélectionné par son type, sous un identifiant dérivé du type et libre au lieu ; son nom s’écrit au formulaire, vidé il reprend celui du catalogue ; il se retire, refusé tant qu’un point d’intérêt le vise', () => {
    const s = jouer(surLePlan(), { geste: 'ajouterEtablissement', kind: 'auberge' }, { geste: 'ajouterEtablissement', kind: 'auberge' });
    expect(carte(s).places[0].services).toEqual([{ id: 'auberge', kind: { id: 'auberge' } }, { id: 'auberge-2', kind: { id: 'auberge' } }]);
    expect([jouer(s, { geste: 'ajouterEtablissement', kind: 'port' }), jouer(s, { geste: 'ajouterEtablissement', kind: 'inconnu' })], 'le port et le marché sont des profils du lieu').toEqual([s, s]);
    const nomme = jouer(s, { geste: 'valeur', porteur: { sorte: 'lieu', id: 'x' }, chemin: ['services', 1, 'label'], valeur: 'Le Cerf blanc' });
    expect(placeServices(carte(nomme).places[0]).map((sv) => sv.label)).toEqual(['Auberge', 'Le Cerf blanc']);
    const vide = jouer(nomme, { geste: 'valeur', porteur: { sorte: 'lieu', id: 'x' }, chemin: ['services', 1, 'label'] });
    expect(carte(vide).places[0].services?.[1]).toEqual({ id: 'auberge-2', kind: { id: 'auberge' } });
    expect(refusDeLaValeur(s, { geste: 'valeur', porteur: { sorte: 'lieu', id: 'x' }, chemin: ['services', 1, 'id'], valeur: 'autre' }), 'son identifiant est posé à sa création').toBe('nonOffert');
    const vise = jouer(s, { geste: 'appui', point: pt(20, 30) }, { geste: 'relache', point: pt(20, 30) }, { geste: 'ciblerPoi', cible: { service: 'auberge-2' } });
    expect([jouer(vise, { geste: 'supprimer', element: 'auberge-2' }), refusDeRetrait(vise, 'auberge-2')]).toEqual([vise, 'Le point d’intérêt « Auberge » mène à cet établissement : retirez-le ou changez sa cible d’abord.']);
    const retire = jouer(vise, { geste: 'supprimer', element: 'auberge' });
    expect([carte(retire).places[0].services, retire.sel]).toEqual([[{ id: 'auberge-2', kind: { id: 'auberge' } }], { type: 'place', id: 'x' }]);
    expect(carte(jouer(retire, { geste: 'annuler' }))).toEqual(carte(vise));
  });

  it('l’offre d’un établissement se crée au rang qui suit ses offres, s’écrit champ par champ, se renomme par son geste dédié adressée par son établissement, se retire de la liste, vidée retirée (#5476)', () => {
    const s = jouer(surLePlan(), { geste: 'ajouterEtablissement', kind: 'auberge' });
    const lieu = (x: SessionDEdition) => carte(x).places[0];
    const offres = (x: SessionDEdition) => lieu(x).services?.[0].offres;
    const valeur = (chemin: Segment[], v?: unknown): Extract<GesteDEdition, { geste: 'valeur' }> => ({ geste: 'valeur', porteur: { sorte: 'lieu', id: 'x' }, chemin: ['services', 0, 'offres', ...chemin], ...(v === undefined ? {} : { valeur: v }) });
    const choix = (x: SessionDEdition, chemin: Segment[]) => choixDuChamp('lieu', lieu(x), ['services', 0, 'offres', ...chemin], cadreDeLaSession(x))?.map((c) => c.valeur);
    const neuve = (id: string) => ({ id, label: 'Offre', flow: { kind: 'sequence', etapes: [] } });
    expect(choix(s, []), 'les offres absentes se posent avec la première').toEqual([[neuve('offre')]]);
    const une = jouer(s, valeur([], [neuve('offre')]));
    expect(choix(une, [1]), 'l’offre neuve prend le premier identifiant libre').toEqual([neuve('offre-2')]);
    const ecrite = jouer(une, valeur([0, 'label'], 'Boire un verre'), valeur([0, 'temps'], { minutes: 0 }), valeur([0, 'temps', 'minutes'], 30));
    expect(offres(ecrite)).toEqual([{ ...neuve('offre'), label: 'Boire un verre', temps: { minutes: 30 } }]);
    expect(refusDeLaValeur(ecrite, valeur([0, 'id'], 'boire')), 'l’identifiant ne s’écrit qu’à son geste dédié').toBe('nonOffert');
    const renommee = jouer(ecrite, { geste: 'identifier', element: 'offre', parent: 'auberge', id: ' boire ' });
    expect(offres(renommee)?.map((o) => o.id)).toEqual(['boire']);
    expect(jouer(renommee, { geste: 'identifier', element: 'boire', parent: 'absente', id: 'autre' }), 'un établissement absent : aucun cran').toBe(renommee);
    expect(jouer(renommee, { geste: 'identifier', element: 'boire', parent: 'auberge', id: ' ' }), 'un identifiant vide : aucun cran').toBe(renommee);
    const retiree = jouer(renommee, valeur([], []));
    expect(offres(retiree), 'la liste vidée retirée').toBeUndefined();
  });

  it('une auberge du lieu sélectionné cesse de vendre le repas du livre puis le revend, chacun sur un cran ; ses couchages déclarées s’écrivent au formulaire sauf leur identifiant ; la carte écrite passe la validation, une offre doublée non (#4277)', () => {
    const s = jouer(surLePlan(), { geste: 'ajouterEtablissement', kind: 'auberge' }, { geste: 'ajouterEtablissement', kind: 'forgeron' }, { geste: 'valeur', porteur: { sorte: 'lieu', id: 'x' }, chemin: ['taille'], valeur: 3 });
    const sansRepas = jouer(s, { geste: 'retirerCouchage', etablissement: 'auberge', couchage: 'repas' });
    expect([carte(sansRepas).places[0].services?.[0].rest?.couchages?.map((o) => o.id), sansRepas.historique.passe.length]).toEqual([['commune', 'chambre', 'grande'], s.historique.passe.length + 1]);
    const revendu = jouer(sansRepas, { geste: 'ajouterCouchage', etablissement: 'auberge', couchage: 'repas' });
    expect(carte(revendu).places[0].services?.[0].rest?.couchages?.map((o) => o.id)).toEqual(['commune', 'chambre', 'grande', 'repas']);
    expect([
      jouer(revendu, { geste: 'ajouterCouchage', etablissement: 'auberge', couchage: 'repas' }),
      jouer(revendu, { geste: 'ajouterCouchage', etablissement: 'forgeron', couchage: 'repas' }),
      jouer(revendu, { geste: 'retirerCouchage', etablissement: 'absent', couchage: 'repas' }),
    ], 'un couchage déjà vendu, un établissement qui n’héberge pas ou absent : sans objet').toEqual([revendu, revendu, revendu]);
    const prix = jouer(revendu, { geste: 'valeur', porteur: { sorte: 'lieu', id: 'x' }, chemin: ['services', 0, 'rest', 'couchages', 3, 'price'], valeur: {} });
    expect(carte(prix).places[0].services?.[0].rest?.couchages?.[3].price).toEqual({});
    expect(refusDeLaValeur(revendu, { geste: 'valeur', porteur: { sorte: 'lieu', id: 'x' }, chemin: ['services', 0, 'rest', 'couchages', 3, 'id'], valeur: 'commune' }), 'son identifiant ne s’écrit que par ses écrivains').toBe('nonOffert');
    expect(refusDeLaValeur(revendu, { geste: 'valeur', porteur: { sorte: 'lieu', id: 'x' }, chemin: ['services', 1, 'rest'], valeur: {} }), 'un forgeron n’héberge pas').toBe('nonOffert');
    const erreurs = (m: WorldMap) => validateScene(projetEdite(revendu).scenes, m, NARRATIF_VIDE).filter((w) => w.level === 'error').map((w) => w.message);
    expect(erreurs(carte(revendu))).toEqual([]);
    const doublee = { ...carte(revendu), places: carte(revendu).places.map((p, i) => (i ? p : { ...p, services: p.services!.map((sv, j) => (j ? sv : { ...sv, rest: { couchages: [...sv.rest!.couchages!, sv.rest!.couchages![0]] } })) })) };
    expect(erreurs(doublee).length, 'témoin : la validation lit les couchages').toBeGreaterThan(0);
  });

  it('l’accès réservé d’un établissement se pose, se modifie et se retire au formulaire du lieu ; la carte écrite passe la validation ; une condition sans raison du refus est refusée, à la validation comme au retrait de la raison (#4277)', () => {
    const s = jouer(surLePlan(), { geste: 'ajouterEtablissement', kind: 'auberge' });
    const surClub = (chemin: Segment[], v?: unknown) => ({ geste: 'valeur' as const, porteur: { sorte: 'lieu' as const, id: 'x' }, chemin: ['services', 0, ...chemin], ...(v === undefined ? {} : { valeur: v }) });
    const membre = { kind: 'flag', expr: 'membre-du-club' } as const;
    const erreurs = (m: WorldMap) => validateScene(projetEdite(s).scenes, m, NARRATIF_VIDE).filter((w) => w.level === 'error').map((w) => w.message);
    const avant = erreurs(carte(s));
    const neuves = (m: WorldMap) => erreurs(m).filter((e) => !avant.includes(e));
    expect(neuves(carte(jouer(s, surClub(['when'], membre)))), 'une condition sans raison du refus : refusée à la validation').toEqual([expect.stringContaining('« when » posé sans « refus »')]);
    const pose = jouer(s, surClub(['refus'], valeurNeuveDe(refusDAccesSchema)), surClub(['refus', 'texte'], 'Réservé aux membres.'), surClub(['when'], membre));
    expect([carte(pose).places[0].services?.[0], pose.historique.passe.length]).toEqual([{ id: 'auberge', kind: { id: 'auberge' }, refus: { texte: 'Réservé aux membres.' }, when: membre }, s.historique.passe.length + 3]);
    const modifie = jouer(pose, surClub(['refus', 'texte'], 'Le portier vous toise.'));
    expect(carte(modifie).places[0].services?.[0].refus).toEqual({ texte: 'Le portier vous toise.' });
    expect(refusDeLaValeur(modifie, surClub(['refus'])), 'la raison ne se retire pas sous une condition posée').toMatchObject({ regle: expect.stringContaining('« when » posé sans « refus »') });
    expect(neuves(carte(modifie))).toEqual([]);
    const retire = jouer(modifie, surClub(['when']), surClub(['refus']));
    expect(carte(retire).places[0].services?.[0]).toEqual({ id: 'auberge', kind: { id: 'auberge' } });
  });

  it('retirer le point d’intérêt désigné l’ôte du lieu sur un cran, la liste vidée retirée ; sans point désigné, c’est sans objet', () => {
    const s = surLePlan();
    expect(jouer(s, { geste: 'retirerPoi' })).toBe(s);
    const designe = jouer(s, { geste: 'appui', point: pt(20, 30) }, { geste: 'relache', point: pt(20, 30) });
    const retire = jouer(designe, { geste: 'retirerPoi' });
    expect([carte(retire).places[0], retire.planDuLieu, retire.historique.passe.length]).toEqual([{ id: 'x', label: 'X', pos: { x: 60, y: 60 }, scene: { id: 'bourg' } }, { poi: null }, 1]);
    expect(carte(jouer(retire, { geste: 'annuler' }))).toEqual(CARTE);
  });

  it('le plan ouvert est celui du lieu sélectionné : annuler ou rétablir sur son plan gardent ce lieu sélectionné, son point désigné s’il y est encore ; sélectionner un autre porteur le ferme', () => {
    const s = jouer(surLePlan(), { geste: 'outil', outil: { mode: 'epingler' } }, { geste: 'appui', point: pt(70, 80) }, { geste: 'relache', point: pt(70, 80) });
    const annule = jouer(s, { geste: 'annuler' });
    expect([annule.sel, planDuLieuOuvert(annule)?.lieu.id, planDuLieuOuvert(annule)?.poi, poiDe(annule)]).toEqual([{ type: 'place', id: 'x' }, 'x', null, CARTE.places[0].poi]);
    const retabli = jouer(annule, { geste: 'retablir' });
    expect([retabli.sel, planDuLieuOuvert(retabli)?.lieu.id, poiDe(retabli)?.length]).toEqual([{ type: 'place', id: 'x' }, 'x', 2]);
    const ailleurs = jouer(s, { geste: 'selectionner', porteur: { sorte: 'lieu', id: 'y' } }, { geste: 'selectionner', porteur: { sorte: 'lieu', id: 'x' } });
    expect([planDuLieuOuvert(ailleurs)?.lieu.id, ailleurs.sel], 'le plan suit le lieu sélectionné').toEqual(['x', { type: 'place', id: 'x' }]);
    const route = jouer(ouvert({ ...CARTE, routes: [{ id: 'r', a: { id: lieuDeTest('x') }, b: { id: lieuDeTest('y') }, km: 1, modes: ['pied'] }] }), { geste: 'document', document: 'carte' }, { geste: 'planDuLieu', lieu: 'x' }, { geste: 'selectionner', porteur: { sorte: 'route', id: 'r' } });
    expect([route.sel, route.planDuLieu, planDuLieuOuvert(route)], 'une route sélectionnée ferme le plan').toEqual([{ type: 'route', id: 'r' }, null, undefined]);
    expect(planDuLieuOuvert(jouer(route, { geste: 'selectionner', porteur: { sorte: 'lieu', id: 'x' } })), 'resélectionner le lieu ne le rouvre pas').toBeUndefined();
  });

  it('annuler la pose du lieu dont le plan est ouvert ferme ce plan, la sélection tombée : jamais un plan sans son lieu à l’inspecteur', () => {
    const pose = jouer(ouvert(CARTE), { geste: 'document', document: 'carte' }, { geste: 'outil', outil: { mode: 'lieu' } }, { geste: 'appui', point: pt(80, 80) }, { geste: 'relache', point: pt(80, 80) });
    const neuf = carte(pose).places[2]?.id;
    expect(neuf, 'un lieu neuf est posé').toBeDefined();
    const plan = jouer(pose, { geste: 'planDuLieu', lieu: neuf! });
    expect(planDuLieuOuvert(plan)?.lieu.id).toBe(neuf);
    const annule = jouer(plan, { geste: 'annuler' });
    expect([annule.sel, annule.planDuLieu, planDuLieuOuvert(annule), carte(annule).places.length]).toEqual([null, null, undefined, 2]);
  });
});

describe('les axes actifs du projet, réglés sur l’écran de la carte du monde (#3606 M5, #409)', () => {
  const jouer = (s: SessionDEdition, ...gestes: GesteDEdition[]) => gestes.reduce(editer, s);
  const axes = (v?: unknown): Extract<GesteDEdition, { geste: 'valeur' }> => ({ geste: 'valeur', porteur: { sorte: 'projet', id: 'projet' }, chemin: ['activeAxes'], ...(v === undefined ? {} : { valeur: v }) });
  const surLaCarte = () => jouer(ouvrirLEdition({ id: 'p', scenes: [emptyScene('bourg', 4, 4)], narratif: NARRATIF_VIDE, worldMap: emptyWorldMap('monde') } as ProjetDEdition, { duDepot: false }), { geste: 'document', document: 'carte' });

  it('ils s’écrivent au projet parmi les axes du catalogue, chacun sur un cran, la carte gardée ; un axe hors catalogue est refusé', () => {
    const s = surLaCarte();
    const deux = jouer(s, axes(['melee']), axes(['melee', 'tir']));
    expect([projetEdite(deux).activeAxes, projetEdite(deux).worldMap, deux.historique.passe.length]).toEqual([['melee', 'tir'], projetEdite(s).worldMap, s.historique.passe.length + 2]);
    expect(refusDeLaValeur(s, axes(['plongee-sous-marine']))).toEqual({ regle: '« plongee-sous-marine » est absent du catalogue des axes (axes.json).' });
    expect(jouer(deux, axes(['melee', 'tir'])), 'les mêmes axes : rien ne change').toBe(deux);
  });

  it('vidés, ils sont absents du projet, qui vaut le socle', () => {
    const vides = jouer(surLaCarte(), axes(['melee']), axes([]));
    expect(['activeAxes' in projetEdite(vides), vides.historique.passe.length]).toEqual([false, 2]);
    expect('activeAxes' in projetEdite(jouer(surLaCarte(), axes(['melee']), axes()))).toBe(false);
  });
});

describe('le narratif, document ouvert du menu Fichier, ses registres par la table d’écriture de leur sorte (#3606 M6)', () => {
  const jouer = (s: SessionDEdition, ...gestes: GesteDEdition[]) => gestes.reduce(editer, s);
  const valeur = (sorte: SorteDePorteur, id: string, chemin: Segment[], v?: unknown): Extract<GesteDEdition, { geste: 'valeur' }> =>
    ({ geste: 'valeur', porteur: { sorte, id }, chemin, ...(v === undefined ? {} : { valeur: v }) });
  /** Une affaire, deux indices (la lettre à deux stades, le sceau qui la recoupe, à un stade), un état énuméré. */
  const NARRATIF = {
    ...emptyNarratif(),
    affaires: [{ id: 'aff', titre: 'La route' }],
    indices: [
      { id: 'ind-lettre', affaireId: 'aff', kind: 'indice', titre: 'La lettre', stades: [{ id: 'lue', prose: 'a' }, { id: 'dechiffree', prose: 'b' }] },
      { id: 'ind-sceau', affaireId: 'aff', kind: 'indice', titre: 'Le sceau', refs: ['ind-lettre'], stades: [{ id: 'vu', prose: 'c' }] },
    ],
    etats: [{ id: 'humeur', label: 'Humeur', maison: 'fixture', forme: { kind: 'enum', valeurs: [{ id: 'calme', label: 'Calme' }] } }],
  } as ReturnType<typeof emptyNarratif>;
  /** Le relais, dont le déclencheur révèle le stade déchiffré de la lettre. */
  const RELAIS: Scene = {
    ...emptyScene('relais', 4, 4),
    label: 'Le relais',
    triggers: [{ id: 't0', rect: { x: 0, y: 0, w: 1, h: 1 }, once: true, flow: { kind: 'sequence', etapes: [{ kind: 'effet', effet: { type: 'revealClue', indiceId: 'ind-lettre', stade: 'dechiffree' } }] } }],
  } as Scene;
  const ouvert = (narratif = NARRATIF) => jouer(ouvrirLEdition({ scenes: [RELAIS], narratif } as ProjetDEdition, { duDepot: false }), { geste: 'document', document: 'narratif' });
  const narratif = (s: SessionDEdition) => projetEdite(s).narratif;
  const revele = (s: SessionDEdition) => (projetEdite(s).scenes[0].triggers[0].flow as { etapes: { effet: unknown }[] }).etapes[0].effet;
  const choisir = (s: SessionDEdition, sorte: SorteDePorteur, id: string) => jouer(s, { geste: 'selectionner', porteur: { sorte, id } });

  it('ouvrir le narratif navigue sans cran, son singulier édité sans sélection ; revenir à la scène la rend', () => {
    const s = ouvrirLEdition({ scenes: [RELAIS], narratif: NARRATIF } as ProjetDEdition, { duDepot: false });
    const sur = jouer(s, { geste: 'document', document: 'narratif' });
    expect([sur.document, sur.historique, porteurDeLaSel(sur.sel, sur.document, idDeLaSceneEditee(sur))]).toEqual(['narratif', s.historique, { sorte: 'narratif', id: 'narratif' }]);
    const retour = jouer(choisir(sur, 'affaires', 'aff'), { geste: 'document', document: 'scene' });
    expect([retour.document, retour.sel, porteurDeLaSel(retour.sel, retour.document, idDeLaSceneEditee(retour))]).toEqual(['scene', null, { sorte: 'scene', id: 'relais' }]);
  });

  it('ajouter une entrée de chaque registre créable pose le corps neuf de l’éditeur web sous un identifiant frais, sélectionnée sur un cran ; l’indice sans affaire est refusé, dit', () => {
    const s = ouvert(emptyNarratif());
    expect(jouer(s, { geste: 'ajouter', sorte: 'indices' }), 'aucune affaire à rattacher').toBe(s);
    expect(ECRITURES_DES_PORTEURS.indices.refusDeCreer?.(projetEdite(s), idDeLaSceneEditee(s), null)).toBe('Créez d’abord une affaire.');
    const crees = (['affaires', 'indices', 'presetsPnj', 'documents', 'etats', 'objets'] as const).reduce((acc, sorte) => jouer(acc, { geste: 'ajouter', sorte }), s);
    const n = narratif(crees);
    expect([n.affaires, n.indices, n.documents, n.etats]).toEqual([
      [{ id: 'affaire-1', titre: 'Nouvelle affaire' }],
      [{ id: 'indice-1', affaireId: 'affaire-1', kind: 'indice', titre: 'Nouvel indice', stades: [{ id: 'stade-1', prose: '' }] }],
      [{ id: 'document-1', titre: 'Nouveau document', prose: '' }],
      [{ id: 'etat-1', label: 'Nouvel état', forme: { kind: 'membre' } }],
    ]);
    expect(n.presetsPnj).toEqual([{ id: 'pnj-1', base: { id: [...creatures].sort((a, b) => a.label.localeCompare(b.label))[0].id } }]);
    expect(n.objets).toEqual([{ id: 'objet-1', type: 'trappings', label: 'Nouvel objet', accord: 'masculin', categorie: 'trapping', subType: null, availability: null, qualities: [], price: null }]);
    expect([crees.sel, crees.historique.passe.length]).toEqual([{ type: 'objets', id: 'objet-1' }, s.historique.passe.length + 6]);
  });

  it('une entrée écrit ses champs, sur un cran ; son identifiant et la liste de ses stades ne s’écrivent pas au formulaire', () => {
    const s = choisir(ouvert(), 'affaires', 'aff');
    const ecrite = jouer(s, valeur('affaires', 'aff', ['titre'], 'La route d’Altdorf'));
    expect([narratif(ecrite).affaires[0].titre, ecrite.historique.passe.length]).toEqual(['La route d’Altdorf', s.historique.passe.length + 1]);
    expect([
      refusDeLaValeur(s, valeur('affaires', 'aff', ['id'], 'autre')),
      refusDeLaValeur(s, valeur('indices', 'ind-lettre', ['stades'], [{ id: 'lue', prose: 'a' }])),
      refusDeLaValeur(s, valeur('indices', 'ind-lettre', ['stades', 0, 'id'], 'autre')),
    ]).toEqual(['nonOffert', 'nonOffert', 'nonOffert']);
  });

  it('renommer un indice que désigne une scène la suit, sur un seul cran qu’une annulation défait ; un identifiant pris ou vide est refusé, dit', () => {
    const s = choisir(ouvert(), 'indices', 'ind-lettre');
    expect([refusDuRenommage(s, { geste: 'nommer', nom: 'aff' }), refusDuRenommage(s, { geste: 'nommer' }), refusDuRenommage(s, { geste: 'nommer', nom: 'ind-missive' })])
      .toEqual(['Identifiant « aff » déjà porté par l\'affaire « La route »', 'Identifiant vide', null]);
    expect(jouer(s, { geste: 'nommer', nom: 'aff' })).toBe(s);
    const renomme = jouer(s, { geste: 'nommer', nom: 'ind-missive' });
    expect([revele(renomme), narratif(renomme).indices[1].refs, renomme.sel, renomme.historique.passe.length])
      .toEqual([{ type: 'revealClue', indiceId: 'ind-missive', stade: 'dechiffree' }, ['ind-missive'], { type: 'indices', id: 'ind-missive' }, s.historique.passe.length + 1]);
    const annule = jouer(renomme, { geste: 'annuler' });
    expect([revele(annule), narratif(annule).indices.map((i) => i.id)]).toEqual([revele(s), ['ind-lettre', 'ind-sceau']]);
  });

  it('retirer un indice que désigne une scène est refusé, dit ; libre, il se retire sur un cran, ses recoupements avec lui', () => {
    const s = choisir(ouvert(), 'indices', 'ind-lettre');
    expect(refusDeRetrait(s)).toMatch(/^Encore désigné par : scène « Le relais »/);
    expect(jouer(s, { geste: 'supprimer' })).toBe(s);
    const sceau = jouer(choisir(s, 'indices', 'ind-sceau'), { geste: 'supprimer' });
    expect([narratif(sceau).indices.map((i) => i.id), sceau.sel]).toEqual([['ind-lettre'], null]);
  });

  it('un stade s’ajoute au rang neuf, se renomme en suivant la scène, se retire par son geste ; un stade désigné, comme le dernier, ne se retire pas, dit', () => {
    const s = choisir(ouvert(), 'indices', 'ind-lettre');
    const ajoute = jouer(s, valeur('indices', 'ind-lettre', ['stades', 2], { id: 'stade-3', prose: '' }));
    expect(narratif(ajoute).indices[0].stades.map((x) => x.id)).toEqual(['lue', 'dechiffree', 'stade-3']);
    const renomme = jouer(ajoute, { geste: 'identifier', element: 'dechiffree', id: 'traduite' });
    expect([revele(renomme), narratif(renomme).indices[0].stades.map((x) => x.id)]).toEqual([{ type: 'revealClue', indiceId: 'ind-lettre', stade: 'traduite' }, ['lue', 'traduite', 'stade-3']]);
    expect(refusDuRenommage(renomme, { geste: 'identifier', element: 'lue', id: 'traduite' })).toBe('Identifiant « traduite » déjà porté par le stade 2');
    expect(refusDeRetrait(renomme, 'traduite')).toMatch(/^Encore désigné par : scène « Le relais »/);
    const retire = jouer(renomme, { geste: 'supprimer', element: 'lue' });
    expect([narratif(retire).indices[0].stades.map((x) => x.id), retire.sel, retire.historique.passe.length]).toEqual([['traduite', 'stade-3'], s.sel, s.historique.passe.length + 3]);
    const sceau = choisir(retire, 'indices', 'ind-sceau');
    expect([refusDeRetrait(sceau, 'vu'), jouer(sceau, { geste: 'supprimer', element: 'vu' })]).toEqual(['Un indice garde au moins un stade.', sceau]);
  });

  it('une valeur d’un état énuméré s’ajoute, se renomme ; la dernière ne se retire pas', () => {
    const s = choisir(ouvert(), 'etats', 'humeur');
    const ajoute = jouer(s, valeur('etats', 'humeur', ['forme', 'valeurs', 1], { id: 'valeur-2', label: 'Valeur 2' }), { geste: 'identifier', element: 'valeur-2', id: 'furieux' });
    expect(narratif(ajoute).etats[0].forme).toEqual({ kind: 'enum', valeurs: [{ id: 'calme', label: 'Calme' }, { id: 'furieux', label: 'Valeur 2' }] });
    expect(refusDeRetrait(s, 'calme')).toBe('Un état énuméré garde au moins une valeur.');
  });

  /** Les entrées de fiche que l'hôte sert à la session, comme il sert le manifeste du `Source/`. */
  const ENTREES = ['EDO-01#i1', 'EDO-01#i2'];
  const SERVIES = ENTREES.map((id) => ({ famille: 'indices' as const, id, libelle: `Indice ${id}` }));
  const servie = (narratif = NARRATIF) => jouer(ouvrirLEdition({ scenes: [RELAIS], narratif } as ProjetDEdition, { duDepot: false, entreesDeFiche: SERVIES }), { geste: 'document', document: 'narratif' });

  it('un écart s’ajoute avec son entrée parmi les entrées libres que l’hôte sert, écrit son motif, change d’entrée vers une libre, se retire', () => {
    const [premiere, seconde] = ENTREES;
    const s = servie();
    expect(ECRITURES_DES_PORTEURS.ecart.avecs?.(projetEdite(s), idDeLaSceneEditee(s), null, s.entreesDeFiche)).toEqual(ENTREES);
    const ecarte = jouer(s, { geste: 'ajouter', sorte: 'ecart', avec: premiere }, valeur('ecart', premiere, ['motif'], 'Hors du chapitre'));
    expect([narratif(ecarte).ecartes, ecarte.sel]).toEqual([[{ entree: premiere, motif: 'Hors du chapitre' }], { type: 'ecart', id: premiere }]);
    expect(ECRITURES_DES_PORTEURS.ecart.avecs?.(projetEdite(ecarte), idDeLaSceneEditee(ecarte), null, ecarte.entreesDeFiche)).toEqual([seconde]);
    expect(refusDuRenommage(ecarte, { geste: 'nommer', nom: 'XX-99#rien' })).toBe('L’entrée « XX-99#rien » n’est dans aucune fiche de dossier commitée.');
    const deplace = jouer(ecarte, { geste: 'nommer', nom: seconde });
    expect(narratif(deplace).ecartes).toEqual([{ entree: seconde, motif: 'Hors du chapitre' }]);
    expect('ecartes' in narratif(jouer(deplace, { geste: 'supprimer' }))).toBe(true);
    expect(narratif(jouer(deplace, { geste: 'supprimer' })).ecartes).toBeUndefined();
  });

  it('sans entrée de fiche servie par l’hôte, l’écart n’en offre aucune, ne se crée pas, et son renommage vers une entrée est refusé, dit', () => {
    const [premiere, seconde] = ENTREES;
    const s = choisir(ouvert({ ...NARRATIF, ecartes: [{ entree: premiere, motif: 'Hors du chapitre' }] } as typeof NARRATIF), 'ecart', premiere);
    expect(ECRITURES_DES_PORTEURS.ecart.avecs?.(projetEdite(s), idDeLaSceneEditee(s), null, s.entreesDeFiche)).toEqual([]);
    expect(jouer(s, { geste: 'ajouter', sorte: 'ecart', avec: seconde })).toBe(s);
    expect([refusDuRenommage(s, { geste: 'nommer', nom: seconde }), jouer(s, { geste: 'nommer', nom: seconde })]).toEqual([`L’entrée « ${seconde} » n’est dans aucune fiche de dossier commitée.`, s]);
  });

  it('sélectionner un PNJ dont le profil porte une adresse à chapitre demande ce chapitre, comme un porteur de la scène', () => {
    const manifeste = { 'livre-de-base': { abbr: 'LDB', chapitres: [{ ch: '01', fichier: '01 - Armures.md', titre: 'Les Armures', octets: 1 }] } };
    const avecPnj = { ...NARRATIF, presetsPnj: [{ id: 'pnj-1', base: { id: creatures[0].id }, profil: { descRef: { book: 'livre-de-base', ch: '01', parts: [] } } }] } as unknown as typeof NARRATIF;
    const s = jouer(ouvrirLEdition({ scenes: [RELAIS], narratif: avecPnj } as ProjetDEdition, { duDepot: false, manifeste }), { geste: 'document', document: 'narratif' });
    expect([s.source.chapitreEnAttente, choisir(s, 'presetsPnj', 'pnj-1').source.chapitreEnAttente]).toEqual([null, { book: 'livre-de-base', ch: '01' }]);
  });

  it('la forme d’un état change par son geste, à la forme neuve de l’éditeur web, sur un cran ; refusée tant qu’une référence le désigne ou qu’il porte une identité, dite', () => {
    const s = choisir(ouvert(), 'etats', 'humeur');
    const heros = jouer(s, { geste: 'forme', kind: 'membre' });
    expect([narratif(heros).etats[0].forme, heros.sel, heros.historique.passe.length]).toEqual([{ kind: 'membre' }, s.sel, s.historique.passe.length + 1]);
    expect(narratif(jouer(heros, { geste: 'forme', kind: 'enum' })).etats[0].forme).toEqual({ kind: 'enum', valeurs: [{ id: 'valeur-1', label: 'Valeur 1' }] });
    expect(jouer(s, { geste: 'forme', kind: 'enum' }), 'sa forme').toBe(s);
    const avecIdentite = jouer(heros, valeur('etats', 'humeur', ['forme', 'identite'], identiteNeuve()));
    expect([refusDeForme(projetEdite(avecIdentite), 'humeur', avecIdentite.catalogue), jouer(avecIdentite, { geste: 'forme', kind: 'enum' })]).toEqual(['Retirez d’abord l’identité de l’état : une autre forme n’en porte pas.', avecIdentite]);
    const pose: Scene = { ...RELAIS, triggers: [{ ...RELAIS.triggers[0], id: 't1', flow: { kind: 'sequence', etapes: [{ kind: 'effet', effet: { type: 'poserEtat', etat: 'humeur', value: 'calme' } }] } }] } as Scene;
    const designe = choisir(jouer(ouvrirLEdition({ scenes: [pose], narratif: NARRATIF } as ProjetDEdition, { duDepot: false }), { geste: 'document', document: 'narratif' }), 'etats', 'humeur');
    expect(refusDeForme(projetEdite(designe), 'humeur', designe.catalogue)).toMatch(/^Encore désigné par : scène « Le relais »/);
    expect(jouer(designe, { geste: 'forme', kind: 'membre' })).toBe(designe);
  });

  it('l’identité d’un état héros : neuve, celle de l’éditeur web ; une ligne neuve par espèce et sexe libres, couverte ; un repère s’ajoute couvert, se renomme et se retire dans chaque ligne ; saisi ou dernier, il ne se retire pas, dit', () => {
    const s = jouer(choisir(ouvert(), 'etats', 'humeur'), { geste: 'forme', kind: 'membre' });
    const etat = (x: SessionDEdition) => narratif(x).etats[0];
    const identite = (x: SessionDEdition) => (etat(x).forme as { identite: ReturnType<typeof identiteNeuve> }).identite;
    const ici = (...chemin: Segment[]) => ['forme', 'identite', ...chemin];
    expect(choixDuChamp('etats', etat(s), ici(), cadreDeLaSession(s))?.map((c) => c.valeur)).toEqual([identiteNeuve()]);
    const pose = jouer(s, valeur('etats', 'humeur', ici(), identiteNeuve()));
    const lignes = choixDuChamp('etats', etat(pose), ici('lignes', 0), cadreDeLaSession(pose))!;
    expect(lignes.slice(0, 2)).toEqual([
      { valeur: { race: 'humain', sex: 'M', valeurs: [] }, libelle: 'Humain masculin', refus: null },
      { valeur: { race: 'humain', sex: 'F', valeurs: [] }, libelle: 'Humain féminin', refus: null },
    ]);
    const ligne = jouer(pose, valeur('etats', 'humeur', ici('lignes', 0), lignes[0].valeur));
    expect(identite(ligne).lignes).toEqual([{ race: 'humain', sex: 'M', valeurs: [{ repere: 'repere-1', value: '' }] }]);
    expect(choixDuChamp('etats', etat(ligne), ici('lignes', 1), cadreDeLaSession(ligne))!.some((c) => jsonCanonique(c.valeur) === jsonCanonique(lignes[0].valeur)), 'une espèce et un sexe pris').toBe(false);
    const repere = jouer(ligne, valeur('etats', 'humeur', ici('reperes', 1), { id: 'repere-2', fragment: '' }));
    expect(identite(repere).lignes[0].valeurs).toEqual([{ repere: 'repere-1', value: '' }, { repere: 'repere-2', value: '' }]);
    const renomme = jouer(repere, { geste: 'identifier', element: 'repere-2', id: 'titre' });
    expect([identite(renomme).reperes.map((r) => r.id), identite(renomme).lignes[0].valeurs.map((v) => v.repere)]).toEqual([['repere-1', 'titre'], ['repere-1', 'titre']]);
    expect(refusDuRenommage(renomme, { geste: 'identifier', element: 'titre', id: 'repere-1' })).toBe('Identifiant « repere-1 » déjà porté par le repère 1');
    const saisi = jouer(renomme, valeur('etats', 'humeur', ici('lignes', 0, 'valeurs', 1, 'value'), 'Baron'));
    expect([refusDeRetrait(saisi, 'titre'), jouer(saisi, { geste: 'supprimer', element: 'titre' })]).toEqual(['Valeur saisie pour : Humain masculin — videz-la d’abord.', saisi]);
    const retire = jouer(renomme, { geste: 'supprimer', element: 'titre' });
    expect([identite(retire).reperes.map((r) => r.id), identite(retire).lignes[0].valeurs]).toEqual([['repere-1'], [{ repere: 'repere-1', value: '' }]]);
    expect(refusDeRetrait(retire, 'repere-1')).toBe('Une identité garde au moins un repère.');
  });

  it('une ligne de l’identité se retire seule, puis l’identité entière, chacune sur un cran ; l’état change alors de forme', () => {
    const s = jouer(choisir(ouvert(), 'etats', 'humeur'), { geste: 'forme', kind: 'membre' });
    const ici = (...chemin: Segment[]) => ['forme', 'identite', ...chemin];
    const forme = (x: SessionDEdition) => narratif(x).etats[0].forme as { kind: string; identite?: ReturnType<typeof identiteNeuve> };
    const pose = jouer(s, valeur('etats', 'humeur', ici(), identiteNeuve()), valeur('etats', 'humeur', ici('lignes', 0), { race: 'humain', sex: 'M', valeurs: [] }), valeur('etats', 'humeur', ici('lignes', 1), { race: 'humain', sex: 'F', valeurs: [] }));
    const sansLigne = jouer(pose, valeur('etats', 'humeur', ici('lignes', 0)));
    expect([forme(sansLigne).identite?.lignes, sansLigne.historique.passe.length]).toEqual([[{ race: 'humain', sex: 'F', valeurs: [{ repere: 'repere-1', value: '' }] }], pose.historique.passe.length + 1]);
    expect(refusDeLaValeur(sansLigne, valeur('etats', 'humeur', ici('lignes', 0, 'valeurs', 0, 'repere'), 'autre'))).toBe('nonOffert');
    const sansIdentite = jouer(sansLigne, valeur('etats', 'humeur', ici()));
    expect([forme(sansIdentite), refusDeForme(projetEdite(sansIdentite), 'humeur', sansIdentite.catalogue)]).toEqual([{ kind: 'membre' }, undefined]);
    expect(forme(jouer(sansIdentite, { geste: 'forme', kind: 'enum' }))).toEqual({ kind: 'enum', valeurs: [{ id: 'valeur-1', label: 'Valeur 1' }] });
  });

  it('un stade se couple à son document comme à l’éditeur web : sa prose vidée, le document croisé, se retire ; son document retiré sans prose lui rend une prose vide, que le narratif admet', () => {
    const avecDocument = { ...NARRATIF, documents: [{ id: 'doc-lettre', titre: 'La lettre', prose: 'x' }] } as typeof NARRATIF;
    const s = choisir(ouvert(avecDocument), 'indices', 'ind-lettre');
    const croise = jouer(s, valeur('indices', 'ind-lettre', ['stades', 0, 'documentId'], 'doc-lettre'), valeur('indices', 'ind-lettre', ['stades', 0, 'prose'], ''));
    expect(narratif(croise).indices[0].stades[0]).toEqual({ id: 'lue', documentId: 'doc-lettre' });
    const sans = jouer(croise, valeur('indices', 'ind-lettre', ['stades', 0, 'documentId']));
    expect([narratif(sans).indices[0].stades[0], avertissementsDeLaSession(sans)]).toEqual([{ id: 'lue', prose: '' }, avertissementsDeLaSession(s)]);
  });

  it('l’apparence des objets d’un PNJ se choisit parmi les armes de son profil fusionné à sa créature de base, comme celle d’un personnage (#2948)', () => {
    const avecPnj = { ...NARRATIF, presetsPnj: [{ id: 'pnj-guet', base: { id: 'sergent-du-guet' } }] } as unknown as typeof NARRATIF;
    const s = choisir(ouvert(avecPnj), 'presetsPnj', 'pnj-guet');
    const preset = () => narratif(s).presetsPnj[0];
    expect(choixDuChamp('presetsPnj', preset(), ['appearance', 'apparencesObjets'], cadreDeLaSession(s))?.map((c) => c.valeur)).toEqual(['arme-simple']);
    const autres = apparencesAdmissiblesDObjet({ trappingId: 'arme-simple' }).filter((a) => a.id !== findTrappingById('arme-simple')!.shape!.id);
    expect(choixDuChamp('presetsPnj', preset(), ['appearance', 'apparencesObjets', 'arme-simple'], cadreDeLaSession(s))?.map((c) => c.valeur)).toEqual(autres.map((a) => ({ id: a.id })));
    const choisie = jouer(s, valeur('presetsPnj', 'pnj-guet', ['appearance'], {}), valeur('presetsPnj', 'pnj-guet', ['appearance', 'apparencesObjets'], {}), valeur('presetsPnj', 'pnj-guet', ['appearance', 'apparencesObjets', 'arme-simple'], { id: autres[0].id }));
    expect(narratif(choisie).presetsPnj[0].appearance).toEqual({ apparencesObjets: { 'arme-simple': { id: autres[0].id } } });
    expect(refusDeLaValeur(choisie, valeur('presetsPnj', 'pnj-guet', ['appearance', 'apparencesObjets', 'dague'], { id: autres[0].id })), 'un objet hors de ses armes').toBe('nonOffert');
  });

  it('une faute du narratif se lit à la validation de la session avant l’enregistrement et mène à son porteur : son document ouvert, lui sélectionné', () => {
    const [premiere] = ENTREES;
    const fautif = { ...NARRATIF, etats: [{ id: 'humeur', label: 'Humeur', forme: { kind: 'enum', valeurs: [{ id: 'calme', label: 'Calme' }] } }], ecartes: [{ entree: premiere, motif: ' ' }] } as typeof NARRATIF;
    const s = ouvrirLEdition({ scenes: [RELAIS], narratif: fautif } as ProjetDEdition, { duDepot: false });
    const fautes = avertissementsDeLaSession(s).filter((w) => w.scope === 'narratif');
    expect(fautes.map((w) => [w.level, w.refId])).toEqual([['error', 'humeur'], ['error', premiere]]);
    const vers = (refId: string) => jouer(s, { geste: 'avertissement', rang: avertissementsDeLaSession(s).findIndex((w) => w.scope === 'narratif' && w.refId === refId) });
    expect([vers('humeur').document, vers('humeur').sel]).toEqual(['narratif', { type: 'etats', id: 'humeur' }]);
    expect([vers(premiere).document, vers(premiere).sel]).toEqual(['narratif', { type: 'ecart', id: premiere }]);
    const corrige = jouer(vers(premiere), valeur('ecart', premiere, ['motif'], 'Hors du chapitre'));
    expect(avertissementsDeLaSession(corrige).filter((w) => w.scope === 'narratif').map((w) => w.refId), 'le compteur baisse').toEqual(['humeur']);
  });

  it('le narratif écrit son ouverture, sans sélection', () => {
    const s = ouvert();
    const neuve = valeurNeuveDe(ouvertureSchema) as Record<string, unknown>;
    const ecrit = jouer(s, valeur('narratif', 'narratif', ['ouverture'], neuve), valeur('narratif', 'narratif', ['ouverture', 'titre'], 'Prologue'));
    expect([narratif(ecrit).ouverture, ecrit.historique.passe.length]).toEqual([{ ...neuve, titre: 'Prologue' }, s.historique.passe.length + 2]);
    expect(refusDeLaValeur(s, valeur('narratif', 'narratif', ['affaires'], []))).toBe('nonOffert');
  });

  it('la clôture qui lit un état compare une de ses valeurs déclarées, choisie ; le stade d’un indice révélé, un de ses stades', () => {
    const cloture = { id: 'fin', when: { kind: 'etat', etat: 'humeur' }, titre: 'Fin' } as (typeof NARRATIF.clotures)[number];
    const lit = ouvert({ ...NARRATIF, clotures: [cloture] });
    expect(choixDuChamp('clotures', cloture, ['when', 'value'], cadreDeLaSession(lit))).toEqual([{ valeur: 'calme', libelle: 'Calme', refus: null }]);
    expect(narratif(jouer(lit, valeur('clotures', 'fin', ['when', 'value'], 'calme'))).clotures).toEqual([{ ...cloture, when: { kind: 'etat', etat: 'humeur', value: 'calme' } }]);
    const scene = jouer(lit, { geste: 'document', document: 'scene' }, { geste: 'selectionner', porteur: { sorte: 'declencheur', id: 't0' } });
    const declencheur = sceneEditee(scene).triggers[0];
    expect(choixDuChamp('declencheur', declencheur, ['flow', 'etapes', 0, 'effet', 'stade'], cadreDeLaSession(scene))?.map((c) => c.valeur)).toEqual(['lue', 'dechiffree']);
  });
  /** Le cas canonique de #4171 : l'objet de campagne référencé aux quatre positions (Effet et GameOp `giveTrapping`
   *  d'un décor, clé `apparencesObjets` d'un personnage, devant une clé du catalogue, et du PNJ `pnj-de-sonde`), plus un
   *  état neuf sans provenance : le projet est FAUTIF. */
  const OBJET = objetDeCampagne({}, CAT);
  const apparencesVers = (id: string) => ({ [id]: { id: 'epee' }, 'arme-simple': { id: 'epee' } });
  const CAMPAGNE = {
    type: 'projet', id: 'campagne', label: 'Campagne', versionContenu: 1, maison: 'fixture de test — aucun livre ne publie cette campagne',
    narratif: {
      ...emptyNarratif(),
      objets: [OBJET],
      presetsPnj: [{ id: 'pnj-de-sonde', base: { id: 'gobelin' }, appearance: { apparencesObjets: apparencesVers(OBJET.id) } }],
      etats: [{ id: 'etat-1', label: 'Nouvel état', forme: { kind: 'membre' } }],
    },
    scenes: [{ ...emptyScene('relais', 4, 4), label: 'Le relais', entities: [
      { id: 'coffre', kind: 'prop', decor: { id: 'coffre' }, pos: { x: 1, y: 1 }, usable: { actions: [
        { id: 'fouiller', flow: { kind: 'effet', effet: { type: 'giveTrapping', objet: { id: OBJET.id } } } },
        { id: 'ouvrir', label: 'Ouvrir', flow: { kind: 'effet', effet: { type: 'ops', ops: [{ op: 'giveTrapping', objet: { id: OBJET.id } }] } } },
      ] } },
      { id: 'pnj', kind: 'personnage', creature: { id: 'humain' }, pos: { x: 2, y: 2 }, appearance: { apparencesObjets: apparencesVers(OBJET.id) } },
    ] }],
  };
  const campagne = () => jouer(ouvrirLEdition(structuredClone(CAMPAGNE) as ProjetDEdition, { duDepot: false }), { geste: 'document', document: 'narratif' });
  /** Les fautes du projet de la session `s` au parse de son schéma, sous l'enveloppe de `CAMPAGNE`. */
  const fautesDuProjet = (s: SessionDEdition) => {
    const r = parserSousCatalogue(projetSchema, { ...CAMPAGNE, ...projetEdite(s) }, s.catalogue);
    return r.success ? [] : r.error.issues.map((i) => i.path.join('.'));
  };
  /** Les quatre positions de l'objet dans le projet de `s` : deux valeurs, puis les clés des deux records d'apparence. */
  const positions = (s: SessionDEdition) => {
    const [coffre, pnj] = projetEdite(s).scenes[0].entities as unknown as [
      { usable: { actions: { flow: { effet: { objet?: { id: string }; ops?: { objet: { id: string } }[] } } }[] } },
      { appearance: { apparencesObjets: Record<string, unknown> } },
    ];
    const [fouiller, ouvrir] = coffre.usable.actions.map((a) => a.flow.effet);
    const preset = narratif(s).presetsPnj[0] as { appearance: { apparencesObjets: Record<string, unknown> } };
    return [fouiller.objet?.id, ouvrir.ops![0].objet.id, pnj.appearance.apparencesObjets, preset.appearance.apparencesObjets];
  };

  it('un objet de campagne référencé aux quatre positions (#4171) : le retrait est refusé, ses lieux nommés ; le renommage réécrit les deux valeurs et les deux clés sur un cran, le projet fautif, sans autre faute que la sienne ; annuler le rend', () => {
    const s = choisir(campagne(), 'objets', OBJET.id);
    expect(fautesDuProjet(s), 'le projet de départ ne porte que la faute de l’état neuf').toEqual(['narratif.etats.0.source']);
    expect(refusDeRetrait(s)).toBe('Encore désigné par : le PNJ « Gobelin », scène « Le relais » — changez ou retirez ces références d\'abord.');
    expect(jouer(s, { geste: 'supprimer' })).toBe(s);
    const renomme = jouer(s, { geste: 'nommer', nom: 'hache-du-projet' });
    expect([narratif(renomme).objets.map((o) => o.id), renomme.sel, renomme.historique.passe.length]).toEqual([['hache-du-projet'], { type: 'objets', id: 'hache-du-projet' }, s.historique.passe.length + 1]);
    expect(positions(renomme)).toEqual(['hache-du-projet', 'hache-du-projet', apparencesVers('hache-du-projet'), apparencesVers('hache-du-projet')]);
    expect(positions(renomme).slice(2).map((r) => Object.keys(r as object)), 'la clé renommée garde son rang').toEqual([['hache-du-projet', 'arme-simple'], ['hache-du-projet', 'arme-simple']]);
    expect(fautesDuProjet(renomme)).toEqual(['narratif.etats.0.source']);
    const annule = jouer(renomme, { geste: 'annuler' });
    expect(projetEdite(annule)).toEqual(projetEdite(s));
  });

  it('un objet de campagne se crée par son geste, sans provenance : seule faute du projet ; son formulaire écrit son nom et sa catégorie (#4171)', () => {
    const cree = jouer(campagne(), { geste: 'ajouter', sorte: 'objets' });
    expect([narratif(cree).objets.map((o) => o.id), cree.sel]).toEqual([[OBJET.id, 'objet-2'], { type: 'objets', id: 'objet-2' }]);
    expect(fautesDuProjet(cree).sort()).toEqual(['narratif.etats.0.source', 'narratif.objets.1.source']);
    const ecrit = jouer(cree, valeur('objets', 'objet-2', ['label'], 'Hache du relais'), valeur('objets', 'objet-2', ['categorie'], 'melee'));
    expect([narratif(ecrit).objets[1].label, narratif(ecrit).objets[1].categorie, ecrit.historique.passe.length]).toEqual(['Hache du relais', 'melee', cree.historique.passe.length + 2]);
    expect([refusDeLaValeur(cree, valeur('objets', 'objet-2', ['id'], 'x')), refusDeLaValeur(cree, valeur('objets', 'objet-2', ['type'], 'trappings'))]).toEqual(['nonOffert', 'nonOffert']);
  });

  it('le sélecteur d’objet d’un Effet `giveTrapping` d’un déclencheur offre le catalogue des possessions puis les objets de la campagne, chacun sous son libellé, sinon son id (#4171)', () => {
    const SANS_NOM = { ...OBJET, id: 'objet-sans-nom', label: '' };
    const avecSansNom = { ...CAMPAGNE, narratif: { ...CAMPAGNE.narratif, objets: [OBJET, SANS_NOM] } };
    const s = jouer(ouvrirLEdition(structuredClone(avecSansNom) as ProjetDEdition, { duDepot: false }), { geste: 'document', document: 'scene' });
    const declencheur = { id: 'don', rect: { x: 0, y: 0, w: 1, h: 1 }, flow: { kind: 'effet', effet: { type: 'giveTrapping', objet: { id: OBJET.id } } } } as Scene['triggers'][number];
    const offerts = choixDuChamp('declencheur', declencheur, ['flow', 'effet', 'objet', 'id'], cadreDeLaSession(s))!;
    expect(offerts.find((c) => c.valeur === 'arme-simple')?.libelle, 'une entrée du catalogue, sous son libellé').toBe('Arme simple');
    expect(offerts.slice(-2)).toEqual([
      { valeur: OBJET.id, libelle: 'Arme de campagne', refus: null },
      { valeur: SANS_NOM.id, libelle: SANS_NOM.id, refus: null },
    ]);
  });
});
