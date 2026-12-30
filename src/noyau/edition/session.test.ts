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
import { heightAt, type Scene, type SceneEntity } from '../monde/scene';
import { buildScene, type MapSpec } from '../mapSpec';
import { emptyWorldMap, couchagesDeLAubergeDeScene, type PlaceService, type WorldMap } from '../worldMap';
import { parseProject } from '../documentDeProjet';
import {
  avertissementsDeLaSession,
  calqueOuvert,
  groupesDuLieu,
  idDeLaSceneEditee,
  ouvrirLEdition,
  planDeLaVolee,
  projetEdite,
  sceneEditee,
  type GesteDEdition,
  type SessionDEdition,
} from './session';
import { editer } from './gestes';
import { validateScene } from '../validateScene';
import { bumperDataset } from '../../data/versionDataset';
import { addArchitectureBody, addFacadeFeature, addFacadeSection } from '../sceneEdit/architecture';
import { ciblesDAncreDeBataille } from '../massBattleFlow';
import { apparencesDeLOuverture } from '../monde/facades';
import { allMusicDefs } from '../../data/schemas/sons/musique';
import { choixDuChamp, porteurDeLaSel } from '../porteursDuProjet';
import { entiteDeLaSelection, ficheEditee, segmentDeLaSelection, type ProjetDEdition } from '../sceneEditLecture';
import { findTrappingById } from '../../data/apparencesObjets';
import { refusDeLaValeur } from './tirages';
import { objetDeCampagne } from '../../scenes/fixtures/objetDeCampagne.testkit';
import { sceneSchema } from '../../data/schemas/defs-scenes/scene';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { spells } from '../../data';
import { listesDeSorts, refusDesSortsChoisis } from '../../engine/sortsDuPnj';
import { humanizeRefus } from '../codex/refus';
import { inventaireApres } from '../../engine/items/rangement';
import type { Segment } from './formulaire';
import { seatSlotsOf } from '../monde/seating';
import { props } from '../../data';
import { adresseDeCreation } from '../../engine/adresseDeCreation';
import { ficheDEntite } from '../monde/sceneNpc';
import { presetDuNarratif } from '../monde/resolveursDuNarratif';
import { boutonDeLEdition } from '../../hote/editeur/gestes';
import { inspecteurDeLaSession } from '../../hote/editeur/scene';
import { parserSousCatalogue } from '../../data/schemas/catalogue/references';
import { etablissementDeTest, lieuDeTest } from '../../engine/lieuDeTest.testkit';
import { sourceDeLaGraine } from '../rollSeam';
import { cadre, CAT, NARRATIF_VIDE, ouverte, ouverteSur, point } from './session.testkit';
import { emptyScene } from '../monde/sceneNeuve';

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
