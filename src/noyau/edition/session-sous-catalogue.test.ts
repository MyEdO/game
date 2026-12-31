/**
 * La session d'édition juge chaque lecture sous le catalogue qu'elle porte (#5070, plan
 * `docs/plans/2026-11-25-composition-d-un-jeu.md` § 5.1, points 2 et 4) : la table d'écriture, la pose des
 * ponts d'`editer`, l'inspecteur de l'hôte, la fiche d'un personnage, les fiches que la palette et l'inspecteur offrent
 * et que l'outil pose, la fiche que le profil personnalisé copie et dont une option offre les notes, la validation et la
 * porte du projet ; un catalogue remis par l'hôte remplace le sien. Fixtures : un navire à ponts présent SEULEMENT dans le catalogue de la suite
 * (`navireDuLivreDeTest`), le même navire posé au seam du processus et sans ponts sous un catalogue déclaré, un catalogue
 * privé de toute créature, où la fiche se juge par son absence, des créatures à Blessures déclarées par la suite, dont
 * l'une, à Trait de sorts, est posée au seam, une espèce déclarée dont l'une est le profil standard, et une créature du
 * seul catalogue dont une affaire du narratif prend l'id (`renommer`, `refusDeRenommer`).
 */
import { ficheDeHerosDuPretire } from '../../data/schemas/catalogue/valeursNeuves';
import { afterEach, describe, expect, it } from 'vitest';
import { avertissementsDeLaSession, cadreDeLaSession, ouvrirLEdition, projetEdite, sceneEditee, type GesteDEdition, type SessionDEdition } from './session';
import { editer } from './gestes';
import { essaiDeLaScene, projetDuDepot, texteAEnregistrer } from './enregistrement';
import { refusDeLaValeur, refusDuRenommage } from './tirages';
import { choixDuChamp } from '../porteursDuProjet';
import { entiteDeLaSelection, fichesDePersonnage, type ProjetDEdition } from '../sceneEditLecture';
import { emptyNarratif } from '../monde/campaignNarratif';
import { buildScene } from '../mapSpec';
import type { Scene, SceneEntity } from '../monde/scene';
import { LIVRE_DU_PERSONNAGE } from '../monde/sceneCatalogue.testkit';
import { boutonDeLEdition, gesteDuFormulaire, gesteDuJeuDeLEdition } from '../../hote/editeur/gestes';
import { inspecteurDeLaSession } from '../../hote/editeur/scene';
import { zonesDeLEditeur } from '../../hote/editeur/vues';
import { t } from '../../i18n';
import { etablissementDeTest, lieuDeTest } from '../../engine/lieuDeTest.testkit';
import { catalogueAvec } from '../../data/catalogueAvec.testkit';
import { catalogueDeTest, type LivreDeTest } from '../../data/schemas/catalogue/catalogueDeTest.testkit';
import { resetData, setDataset } from '../../data/overrides';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { idDeFixture } from '../../data/idDeFixture.testkit';
import { NAVIRE, navire, navireDuLivreDeTest, vehiculeDuLivreDeTest } from '../navireDuLivreDeTest.testkit';
import { FICHE_DE_HEROS_DE_TEST } from '../../data/schemas/grammaire/ficheDeHeros.testkit';
import { levelsForCareer } from '../../data/schemas/catalogue/porteurs';
import { libelleDuStatut } from '../../engine/money';
import { cleDuTrait } from '../../engine/statEntry';
import { collectionDuCatalogue, entreeDe, type Catalogue } from '../../data/schemas/catalogue/catalogue';
import {
  AUTRE_MUTATION_PHYSIQUE, catalogueAVariantes, ESPECE, ESPECE_SANS_OFFRE, MUTATION, MUTATION_DE_LA_SOUS_TABLE, MUTATION_PHYSIQUE, ORDINAIRE, PRETIRE_A_VARIANTES, TAILLE, TAILLE_DU_TALENT,
} from '../../hote/varianteDEspece.testkit';
import { CARRIERE_DE_LA_RECRUE, ESPECE_DE_LA_RECRUE } from '../../hote/catalogue.testkit';
import { AGES, AUTRE_FOLIE, catalogueAOptions, DON, FOLIE, MOYEN, PEUPLE, RECENT, SCEAU, VIEUX } from '../../hote/optionDeCreation.testkit';

/** Le navire du seul catalogue de la suite, sur la base vivante, qui porte le terrain et les matières de la scène que
 *  juge la porte du projet. */
const CAT = catalogueAvec({ 'vehicles.json': [navireDuLivreDeTest()] });
const CHARRETTE = 'charrette-du-livre-de-test';
/** Le navire sans ses ponts, qu'aucun cap ne refuse, et un autre véhicule. */
const SANS_PONTS = catalogueDeTest({ 'vehicles.json': [vehiculeDuLivreDeTest(CHARRETTE), vehiculeDuLivreDeTest(NAVIRE)] });
/** Un catalogue qui ne porte aucune créature : aucune entité n'y a de fiche. */
const PALIERS = { 'encumbranceTiers.json': LIVRE_DU_PERSONNAGE['encumbranceTiers.json'] };
const SANS_CREATURE = catalogueDeTest({});
afterEach(() => resetData());

const CAP_NE = `navire « ${NAVIRE} » au cap NE — un navire à ponts ne prend qu'un cap cardinal (N/E/S/O)`;
/** Une fiche de personnage déclarée par la suite : une créature à Blessures (`char.B`), inconnue du processus. */
const fiche = (id: string): NonNullable<LivreDeTest['creatures.json']>[number] => ({
  id, type: 'creatures', label: id, source: { book: 'LDB', page: 1 }, titre: null, folder: null,
  char: { B: 10 }, traits: [], optionals: [], skills: [], talents: [], trappings: [], spells: [], appearance: { species: 'humain' },
});

/** Le bassin 24 × 24 à l'échelle du plan, aux entités `entites`. */
const bassin = (...entites: SceneEntity[]): Scene => ({ ...buildScene({ id: 'bassin', label: 'Bassin', size: [24, 24], terrain: 'eau', metresPerTile: 2 }), entities: entites });
/** Le projet du dépôt qui porte la seule scène `scene`. */
const projetDe = (scene: Scene): ProjetDEdition => ({ id: 'p', type: 'projet', label: 'P', versionContenu: 1, maison: 'catalogue', scenes: [scene], narratif: emptyNarratif() });
/** La session ouverte du dépôt sous `cat` (le catalogue du processus à défaut) sur la scène `scene`, son entité `id`
 *  sélectionnée. */
const ouverteSous = (cat: Catalogue | undefined, scene: Scene, id?: string): SessionDEdition => {
  const s = ouvrirLEdition(projetDe(scene), { duDepot: true }, cat);
  return id ? editer(s, { geste: 'selectionner', porteur: { sorte: 'entite', id } }) : s;
};
const valeur = (id: string, chemin: (string | number)[], v: unknown): Extract<GesteDEdition, { geste: 'valeur' }> => ({ geste: 'valeur', porteur: { sorte: 'entite', id }, chemin, valeur: v });
const entite = (s: SessionDEdition) => entiteDeLaSelection(sceneEditee(s), s.sel)!;
/** Les ids des éléments de l'inspecteur de l'hôte, et de leurs valeurs. */
const idsDeLInspecteur = (s: SessionDEdition) => inspecteurDeLaSession(s).flatMap((el) => [el.id, ...('valeurs' in el ? el.valeurs.map((v) => v.id) : [])]);

it.each([false, true])('l’essai est une capacité de l’hôte, indépendante du dépôt (duDepot = %s)', (duDepot) => {
  const projet = projetDe(bassin());
  const edition = { geste: 'tester' } as const;
  const sans = ouvrirLEdition(projet, { duDepot });
  const raison = t('ecran.editeur.tester.indisponible');
  expect(boutonDeLEdition(zonesDeLEditeur(sans), edition)?.refus).toBe(raison);
  expect(() => gesteDuJeuDeLEdition(sans, { edition })).toThrow(raison);

  const avec = ouvrirLEdition(projet, { duDepot, tester: true });
  expect(boutonDeLEdition(zonesDeLEditeur(avec), edition)?.refus).toBeNull();
  expect(gesteDuJeuDeLEdition(avec, { edition })).toEqual(edition);
  expect(editer(avec, edition)).toBe(avec);
});

it('l’inspecteur offre un véhicule du catalogue de la session et le geste valeur l’écrit', () => {
  const id = 'vehicule-du-quai';
  const base = vehiculeDuLivreDeTest(CHARRETTE);
  const a = catalogueDeTest({ ...PALIERS, 'vehicles.json': [base, { ...vehiculeDuLivreDeTest(id), label: 'Véhicule du quai' }] });
  const b = catalogueDeTest({ ...PALIERS, 'vehicles.json': [base] });
  const ent = navire('NE', { vehicule: { id: CHARRETTE }, pos: { x: 12, y: 12 } });
  const scene = bassin(ent);
  const geste = valeur('n', ['vehicule', 'id'], id);
  const jeu = { type: 'valeur', args: [geste.porteur, geste.chemin, id] };
  const affichage = (s: SessionDEdition) => ({ 'editeur.inspecteur': inspecteurDeLaSession(s) });

  const sousA = ouverteSous(a, scene, 'n');
  const vueA = affichage(sousA);
  const choix = vueA['editeur.inspecteur'].find((e) => e.id === 'valeur/vehicule/id');
  expect(choix?.type).toBe('liste');
  if (choix?.type !== 'liste') throw new Error('Choix du véhicule absent');
  expect(choix.valeurs.find((v) => v.libelle === 'Véhicule du quai')?.jeu).toEqual(jeu);
  expect(gesteDuFormulaire(vueA, jeu)).toEqual(geste);
  expect(refusDeLaValeur(sousA, geste)).toBeNull();
  expect(entite(editer(sousA, geste)).vehicule).toEqual({ id });

  const sousB = ouverteSous(b, scene, 'n');
  expect(gesteDuFormulaire(affichage(sousB), jeu)).toBeUndefined();
  expect(refusDeLaValeur(sousB, geste)).not.toBeNull();
  expect(editer(sousB, geste)).toBe(sousB);
});

it('le pinceau d’arête propose les murs du seul catalogue de la session', () => {
  const id = 'mur-prive-du-quai';
  const mur = {
    id, type: 'structures', label: 'Mur du quai', kind: 'mur', char: { BE: 2, B: 8 }, traits: [], metier: { id: 'metier', spec: 'charpentier' }, size: 'grande',
    source: { book: 'livre-de-base', page: 294 },
  } satisfies NonNullable<LivreDeTest['structures.json']>[number];
  const a = catalogueDeTest({ 'structures.json': [mur] });
  const b = catalogueDeTest({ 'structures.json': [{ ...mur, id: 'mur-prive-de-la-rive', label: 'Mur de la rive' }] });
  const scene = { ...bassin(), walls: [{ x: 3, y: 3, side: 'N' as const, structure: id }] };
  const outils = (cat: Catalogue) => editer(ouverteSous(cat, scene), { geste: 'outil', outil: { mode: 'arete', paint: 'wall' } });
  const options = (cat: Catalogue) => zonesDeLEditeur(outils(cat))['editeur.options'].flatMap((el) => 'valeurs' in el ? el.valeurs.map((v) => v.id) : []);

  expect(options(a)).toContain(`structure/${id}`);
  expect(options(b)).toContain('structure/mur-prive-de-la-rive');
  expect(options(b)).not.toContain(`structure/${id}`);
  expect(options(a)).toContain(`structure/${id}`);
});

it('le redimensionnement conserve le sol présent et remplit les nouvelles cases avec la semence de la session', () => {
  const avecSemence = (id: 'bois' | 'dalle') => catalogueDeTest({
    'semences-de-scene.json': {
      id: 'semences-de-scene', type: 'semences-de-scene', label: 'Semences du bassin', maison: 'Catalogue du banc',
      ambiance: 'exterieur', metresPerTile: 2, terrain: { id },
      reliefDefaults: { cliff: { id: 'terre' }, ramp: { id: 'terre' }, deck: { id: 'pierre' }, pilier: { id: 'pilier' } },
      roofDefaults: { material: { id: 'toit-ardoise' }, pitchDeg: 45, riseMaxStoreys: 1 },
      facade: { id: 'mur-a-ossature-en-bois' }, lieu: 'Quai', carte: 'Rive', profil: 'Batelière',
    },
  });
  const scene = bassin();
  const jeu = { geste: 'scene', patch: { dimensions: { w: 25, h: 24 } } } as const;
  const bois = avecSemence('bois');
  const dalle = avecSemence('dalle');
  for (const [cat, id] of [[bois, 'bois'], [dalle, 'dalle'], [bois, 'bois']] as const) {
    const agrandie = sceneEditee(editer(ouverteSous(cat, scene), jeu));
    expect(agrandie.layers[0].tiles.slice(0, 24)).toEqual(scene.layers[0].tiles.slice(0, 24));
    expect(agrandie.layers[0].tiles[24]).toBe(id);
  }
});

it('le catalogue de session nomme l’établissement et autorise ses couchages sur la carte', () => {
  const etablissement = etablissementDeTest('auberge-du-quai');
  const lieu = lieuDeTest('quai');
  const repas = { id: 'repas' as const, source: { book: 'livre-de-base', page: 66 } };
  const a = catalogueDeTest({ 'lieux-services.json': [
    { type: 'lieux-services', id: 'auberge', label: 'Auberge du quai', hebergement: true, couchages: [repas] },
  ] });
  const b = catalogueDeTest({ 'lieux-services.json': [
    { type: 'lieux-services', id: 'auberge', label: 'Auberge de la rive', hebergement: true, couchages: [] },
  ] });
  const projet: ProjetDEdition = {
    ...projetDe(bassin()),
    worldMap: {
      id: 'carte-du-quai', label: 'Carte du quai', routes: [],
      places: [{
        id: lieu, label: 'Quai', pos: { x: 50, y: 50 }, scene: { id: 'bassin' },
        services: [{ id: etablissement, kind: { id: 'auberge' }, rest: { couchages: [] } }],
      }],
    },
  };
  const ouvrir = (cat: Catalogue) => editer(ouvrirLEdition(projet, { duDepot: true }, cat), { geste: 'selectionner', porteur: { sorte: 'lieu', id: lieu } });
  const geste = { geste: 'ajouterCouchage', etablissement, couchage: 'repas' } as const;
  const inspecteur = (s: SessionDEdition) => ({ 'editeur.inspecteur': inspecteurDeLaSession(s) });

  const sousA = ouvrir(a);
  expect(JSON.stringify(inspecteur(sousA))).toContain('Auberge du quai');
  expect(boutonDeLEdition(inspecteur(sousA), geste)?.libelle).toBe('Repas');
  expect(projetEdite(editer(sousA, geste)).worldMap?.places[0].services?.[0].rest?.couchages).toEqual([repas]);

  const sousB = ouvrir(b);
  expect(JSON.stringify(inspecteur(sousB))).toContain('Auberge de la rive');
  expect(boutonDeLEdition(inspecteur(sousB), geste)).toBeUndefined();
  expect(editer(sousB, geste)).toBe(sousB);
});

it('l’inspecteur offre l’ajout et le port d’une armure sous le seul catalogue qui la contient', () => {
  const id = 'chemise-de-mailles-de-la-suite';
  const ficheDuPorteur = fiche('porteur-de-la-suite');
  const porteur = { id: 'p', kind: 'personnage', creature: { id: ficheDuPorteur.id }, pos: { x: 1, y: 1 } } satisfies SceneEntity;
  const source = { book: 'livre-de-base', page: 300 };
  const commun = {
    'creatures.json': [ficheDuPorteur],
    'encumbranceTiers.json': [{ id: 'palier-0', type: 'encumbranceTiers', label: 'Palier 0', tier: 0, movePenalty: 0, moveFloor: 0, agilityPenalty: 0, agilityFloor: null, travelFatigue: 0, extenueSupplementaire: 0, immobile: false, source }],
    'planDeBestiaire.json': [{ id: 'humain', type: 'planDeBestiaire', label: 'Humain de la fixture', omis: 'fixture', localisations: 'humanoide', source }],
    'trappings.json': [{
      id: 'mains-nues', type: 'trappings', label: 'Mains nues de la fixture', accord: 'femininPluriel', categorie: 'melee',
      subType: null, availability: null, qualities: [], price: null, unarmed: true,
      damage: { plusBF: true, flat: 0 }, source: { ...source, page: 294 },
    }],
  } satisfies LivreDeTest;
  const a = catalogueDeTest({
    ...commun,
    'weaponGroups.json': [{ id: 'mailles', type: 'weaponGroups', label: 'Mailles', kind: 'armour', matiere: 'metal', couche: 2, seuil: 2, source }],
    'trappings.json': [
      ...commun['trappings.json'],
      {
        id, type: 'trappings', label: 'Chemise de mailles de la suite', accord: 'feminin', categorie: 'armor', subType: { id: 'mailles' },
        localisation: 'Corps', pa: 2, availability: null, qualities: [], price: null, source,
      },
    ],
  });
  const b = catalogueDeTest(commun);
  const ajouter = { geste: 'entite', patch: { objet: { ajouter: id } } } as const;
  const porter = { geste: 'entite', patch: { objet: { porter: id } } } as const;
  const bouton = (s: SessionDEdition, geste: GesteDEdition) =>
    boutonDeLEdition({ 'editeur.inspecteur': inspecteurDeLaSession(s) }, geste);
  const presser = (s: SessionDEdition, geste: GesteDEdition) => {
    const action = bouton(s, geste);
    if (!action || !('edition' in action.jeu)) throw new Error('Bouton d’édition absent');
    expect(action.refus).toBeNull();
    return editer(s, action.jeu.edition);
  };

  const sousA = ouverteSous(a, bassin(porteur), porteur.id);
  expect(bouton(sousA, ajouter)?.id).toBe(`inventaire/ajouter/${id}`);
  const ajoutee = presser(sousA, ajouter);
  expect(entite(ajoutee).inventaire).toEqual({ [id]: false });
  expect(entite(presser(ajoutee, porter)).inventaire).toEqual({ [id]: true });

  const videSousB = { ...sousA, catalogue: b };
  expect(bouton(videSousB, ajouter)).toBeUndefined();
  const ajouteeSousB = { ...ajoutee, catalogue: b };
  expect(bouton(ajouteeSousB, porter)).toBeUndefined();
  expect(editer(ajouteeSousB, porter)).toBe(ajouteeSousB);

  expect(bouton({ ...videSousB, catalogue: a }, ajouter)?.id).toBe(`inventaire/ajouter/${id}`);
  const portee = presser({ ...ajouteeSousB, catalogue: a }, porter);
  expect(entite(portee).inventaire).toEqual({ [id]: true });
  expect(bouton(portee, porter)?.presse).toBe(true);
});

describe('la session écrit et pose un navire sous son catalogue', () => {
  it('la table d’écriture juge le véhicule écrit sous le catalogue de la session : le navire au cap NE, refusé sous le processus où il a ses ponts, s’écrit sous un catalogue où il n’en a pas', () => {
    setDataset('vehicles', [...collectionDuCatalogue('vehicles', catalogueDuProcessus()), vehiculeDuLivreDeTest(CHARRETTE), navireDuLivreDeTest()]);
    const charrette = navire('NE', { pos: { x: 12, y: 12 }, vehicule: { id: CHARRETTE } });
    const ecrireLeNavire = valeur('n', ['vehicule', 'id'], NAVIRE);
    const sansPonts = ouverteSous(SANS_PONTS, bassin(charrette), 'n');
    expect(refusDeLaValeur(sansPonts, ecrireLeNavire)).toBeNull();
    const ecrite = editer(sansPonts, ecrireLeNavire);
    expect(entite(ecrite).vehicule).toEqual({ id: NAVIRE });
    const duVehicule = avertissementsDeLaSession(ecrite).map((w) => w.message).filter((m) => m.includes(NAVIRE) || /véhicule|vehicles/.test(m));
    expect(duVehicule, 'la validation de la session ne dit rien du véhicule écrit').toEqual([]);
    const sousLeProcessus = ouverteSous(undefined, bassin(charrette), 'n');
    expect(refusDeLaValeur(sousLeProcessus, ecrireLeNavire)).toEqual({ regle: CAP_NE });
    expect(editer(sousLeProcessus, ecrireLeNavire)).toBe(sousLeProcessus);
  });

  it('`editer` refuse la pose de ponts qui déborde de la carte, sous le catalogue de la session seul à porter le navire', () => {
    const auBord = bassin(navire('N', { pos: { x: 6, y: 12 } }));
    const ouest = { geste: 'entite', patch: { facing: 'O' } } as const;
    const sous = ouverteSous(CAT, auBord, 'n');
    expect(editer(sous, ouest)).toBe(sous);
    const sousLeProcessus = ouverteSous(undefined, auBord, 'n');
    expect(entite(editer(sousLeProcessus, ouest)).facing, 'le navire inconnu du processus n’a pas de ponts').toBe('O');
  });

  it('l’inspecteur de l’hôte offre au navire du seul catalogue exactement les caps cardinaux', () => {
    const s = ouverteSous(CAT, bassin(navire('N', { pos: { x: 12, y: 12 } })), 'n');
    expect(idsDeLInspecteur(s).filter((i) => i.startsWith('entite/cap/'))).toEqual(['entite/cap/N', 'entite/cap/E', 'entite/cap/S', 'entite/cap/O']);
  });
});

describe('la fiche d’un personnage se juge sous le catalogue de la session (`ficheEditee`)', () => {
  const A_SORTS = 'fiche-a-sorts-de-la-suite';
  /** La fiche déclarée par la suite, à Trait de sorts, posée au seam du processus ; la base vivante porte la définition
   *  du Trait et ses sorts (`listesDeSorts`, `findTraitById`). */
  const poserLaFiche = () => setDataset('creatures', [...collectionDuCatalogue('creatures', catalogueDuProcessus()), { ...fiche(A_SORTS), traits: [{ id: 'miracles', arg: 'taal' }] }]);
  const porteur: SceneEntity = { id: 'o', kind: 'personnage', creature: { id: A_SORTS }, pos: { x: 1, y: 1 }, combat: {} };
  const sansCreature = () => ouverteSous(SANS_CREATURE, bassin(porteur), 'o');
  const sousLeProcessus = () => ouverteSous(undefined, bassin(porteur), 'o');

  it('l’inspecteur ne montre ni profil porté ni sorts sous un catalogue sans sa créature ; sous le processus, il les montre', () => {
    poserLaFiche();
    const ids = (s: SessionDEdition) => idsDeLInspecteur(s).filter((i) => i === 'profil/caracteristiques' || i === 'sorts/connus');
    expect(ids(sansCreature())).toEqual([]);
    expect(ids(sousLeProcessus())).toEqual(['profil/caracteristiques', 'sorts/connus']);
  });

  it('le formulaire n’offre ses sorts choisis, ni de sort à choisir, que si sa fiche se juge sous le catalogue de la session', () => {
    poserLaFiche();
    const offre = (s: SessionDEdition) => idsDeLInspecteur(s).includes('valeur/combat/spells/ajouter');
    const choix = (s: SessionDEdition) => choixDuChamp('entite', entite(s), ['combat', 'spells', 0], cadreDeLaSession(s))!.length;
    expect([offre(sansCreature()), choix(sansCreature())]).toEqual([false, 0]);
    expect(offre(sousLeProcessus())).toBe(true);
    expect(choix(sousLeProcessus())).toBeGreaterThan(0);
  });
});

describe('les fiches qu’un personnage nomme se lisent sous le catalogue de la session (`fichesDePersonnage`)', () => {
  const FICHE = 'fiche-de-la-suite';
  /** La seule fiche de personnage que la suite déclare (`fiche`). */
  const SOUS_LA_FICHE = catalogueAvec({ 'creatures.json': [fiche(FICHE)] });
  const posee: SceneEntity = { id: 'f', kind: 'personnage', creature: { id: FICHE }, pos: { x: 1, y: 1 } };
  /** Les ids des fiches de la palette de l'outil personnage. */
  const palette = (cat: Catalogue | undefined) => {
    const s = editer(ouverteSous(cat, bassin()), { geste: 'outil', outil: { mode: 'entite', kind: 'personnage', ref: FICHE } });
    return zonesDeLEditeur(s)['editeur.options'].flatMap((el) => ('valeurs' in el ? el.valeurs.map((v) => v.id) : [])).filter((i) => i.startsWith('personnage/'));
  };
  const auChoixFiche = (cat: Catalogue | undefined) => idsDeLInspecteur(ouverteSous(cat, bassin(posee), 'f')).includes(`entite/type/${FICHE}`);

  it('la palette et le choix « Fiche » de l’inspecteur offrent la fiche du seul catalogue de la session ; sous le processus, ni l’un ni l’autre', () => {
    expect(palette(SOUS_LA_FICHE)).toContain(`personnage/${FICHE}`);
    expect(auChoixFiche(SOUS_LA_FICHE)).toBe(true);
    expect(palette(undefined)).not.toContain(`personnage/${FICHE}`);
    expect(auChoixFiche(undefined)).toBe(false);
  });

  it('l’outil Personnage pose la fiche du seul catalogue de la session, que la palette offre', () => {
    const point = { case: { x: 2, y: 2 }, f: { x: 2, y: 2 } };
    const enMain = editer(ouverteSous(SOUS_LA_FICHE, bassin()), { geste: 'outil', outil: { mode: 'entite', kind: 'personnage', ref: FICHE } });
    const posee = editer(editer(enMain, { geste: 'appui', point }), { geste: 'relache', point });
    expect(sceneEditee(posee).entities.map((e) => e.creature)).toEqual([{ id: FICHE }]);
  });

  it('le profil personnalisé offre la copie de la fiche du seul catalogue de la session ; sous le processus, le profil neuf seul', () => {
    const profils = (cat: Catalogue | undefined) => {
      const s = ouverteSous(cat, bassin(posee), 'f');
      return choixDuChamp('entite', entite(s), ['statblock'], cadreDeLaSession(s))!.map((c) => c.libelle);
    };
    expect(profils(SOUS_LA_FICHE)).toEqual([t('ecran.editeur.profil.neuf'), t('ecran.editeur.profil.copie', { fiche: FICHE })]);
    expect(profils(undefined)).toEqual([t('ecran.editeur.profil.neuf')]);
  });

  it('la copie de la fiche en profil personnalisé se juge sous le catalogue de la session : son talent admis sous le catalogue qui le porte, refusé sous un catalogue sans lui', () => {
    const TALENT = 'talent-de-la-suite';
    const talent: NonNullable<LivreDeTest['talents.json']>[number] = { id: TALENT, type: 'talents', label: TALENT, max: null, test: null, specs: [], source: { book: 'LDB', page: 1 } };
    const aTalent = { ...fiche(FICHE), talents: [{ id: TALENT }] };
    const refusDeLaCopie = (cat: Catalogue) => {
      const s = ouverteSous(cat, bassin(posee), 'f');
      return choixDuChamp('entite', entite(s), ['statblock'], cadreDeLaSession(s))!.find((c) => c.libelle === t('ecran.editeur.profil.copie', { fiche: FICHE }))!.refus;
    };
    expect(refusDeLaCopie(catalogueAvec({ 'creatures.json': [aTalent], 'talents.json': [talent] }))).toBeNull();
    expect(refusDeLaCopie(catalogueAvec({ 'creatures.json': [aTalent] }))).toContain(TALENT);
  });

  it('la fiche de héros offre la copie du prétiré du seul catalogue de la session, écrite seule : le corps et ce qu’elle exclut se retirent (#5704)', () => {
    const PRETIRE = 'pretire-de-la-suite';
    const ficheDuPretire = { ...FICHE_DE_HEROS_DE_TEST, trappings: [{ id: 'dague' as const }] };
    const pretire: NonNullable<LivreDeTest['pregens.json']>[number] = {
      ...ficheDuPretire, id: PRETIRE, type: 'pregens', label: PRETIRE, desc: 'Prétiré de la suite.', source: { book: 'LDB', page: 1 },
      xp: 0, motivation: { id: 'curieux' }, age: 29, sex: 'M', richesse: { monnaie: 'brass', count: { fixed: 1 } },
    };
    const cat = catalogueAvec({ 'creatures.json': [fiche(FICHE)], 'pregens.json': [pretire] });
    const s = ouverteSous(cat, bassin({ ...posee, statblock: { type: 'statblock', label: 'P', char: { B: 10 } }, combat: { randomChars: true, hiddenUntilCombat: true } }), 'f');
    const copie = choixDuChamp('entite', entite(s), ['heros'], cadreDeLaSession(s))!.find((c) => c.libelle === t('ecran.editeur.profil.copie', { fiche: PRETIRE }))!;
    expect(copie.refus).toBeNull();
    const ecrite = entite(editer(s, valeur('f', ['heros'], copie.valeur)));
    expect(ecrite).toEqual({ id: 'f', kind: 'personnage', pos: posee.pos, heros: ficheDuPretire, combat: { hiddenUntilCombat: true } });
  });

  it('la fiche de héros écrite sur le seul champ de combat qu’elle exclut retire le combat vidé (#5704)', () => {
    const s = ouverteSous(undefined, bassin({ ...posee, creature: { id: 'humain' }, combat: { randomChars: true } }), 'f');
    const copie = choixDuChamp('entite', entite(s), ['heros'], cadreDeLaSession(s))!.find((c) => c.refus === null)!;
    expect(entite(editer(s, valeur('f', ['heros'], copie.valeur)))).toEqual({ id: 'f', kind: 'personnage', pos: posee.pos, heros: copie.valeur });
  });

  it('un personnage créé façon PJ quitte sa fiche de héros pour un profil personnalisé ou un preset du narratif (#5704)', () => {
    const PRESET = 'preset-de-la-suite';
    const heros: SceneEntity = { id: 'h', kind: 'personnage', pos: { x: 1, y: 1 }, heros: FICHE_DE_HEROS_DE_TEST };
    const projet = { ...projetDe(bassin(heros)), narratif: { ...emptyNarratif(), presetsPnj: [{ id: PRESET, base: { id: 'humain' } }] } };
    const s = editer(ouvrirLEdition(projet as ProjetDEdition, { duDepot: true }), { geste: 'selectionner', porteur: { sorte: 'entite', id: 'h' } });
    const [neuf] = choixDuChamp('entite', entite(s), ['statblock'], cadreDeLaSession(s))!;
    expect(entite(editer(s, valeur('h', ['statblock'], neuf.valeur)))).toEqual({ id: 'h', kind: 'personnage', pos: heros.pos, statblock: neuf.valeur });
    expect(entite(editer(s, valeur('h', ['presetId'], PRESET)))).toEqual({ id: 'h', kind: 'personnage', pos: heros.pos, presetId: PRESET });
  });

  it('les mutations choisies d’un personnage se créent, s’allongent d’un rang et se suppriment au formulaire (#5704)', () => {
    const [m0, m1] = collectionDuCatalogue('mutations', catalogueDuProcessus()).map((m) => m.id);
    const s = ouverteSous(undefined, bassin({ id: 'h', kind: 'personnage', pos: { x: 1, y: 1 }, heros: FICHE_DE_HEROS_DE_TEST }), 'h');
    const creees = editer(s, valeur('h', ['mutations'], [m0]));
    const allongees = editer(creees, valeur('h', ['mutations', 1], m1));
    const supprimees = editer(allongees, valeur('h', ['mutations'], undefined));
    expect([entite(creees).mutations, entite(allongees).mutations, entite(supprimees)]).toEqual([[m0], [m0, m1], entite(s)]);
  });

  it('le profil porté d’un personnage créé façon PJ dit le Niveau atteint de sa carrière actuelle, lu sur sa fiche de héros (#5704)', () => {
    const [id, niveau] = Object.entries(FICHE_DE_HEROS_DE_TEST.carrieres).slice(-1)[0];
    const s = ouverteSous(undefined, bassin({ id: 'h', kind: 'personnage', pos: { x: 1, y: 1 }, heros: FICHE_DE_HEROS_DE_TEST }), 'h');
    const statut = inspecteurDeLaSession(s).find((el) => el.id === 'profil/statut');
    const atteint = levelsForCareer(id, catalogueDuProcessus()).find((l) => l.niveau === niveau)!;
    expect(statut && 'texte' in statut ? statut.texte : undefined).toBe(t('ecran.editeur.profil.statut', { niveau: atteint.label, statut: libelleDuStatut(atteint.statut) }));
  });

  it('une option offre les notes de la fiche du seul catalogue de la session ; sous le processus, la courante seule', () => {
    const note = { note: 'swap' as const, label: 'Note de la fiche de la suite', remove: [], grant: [{ characteristic: 'sociabilite' as const, value: 20 }] };
    const SOUS_LA_FICHE_A_NOTE = catalogueAvec({ 'creatures.json': [{ ...fiche(FICHE), optionals: [note] }] });
    const aLaNote: SceneEntity = { ...posee, combat: { optionals: [{ ...note, label: 'Note de la scène' }] } };
    const notes = (cat: Catalogue | undefined) => {
      const s = ouverteSous(cat, bassin(aLaNote), 'f');
      return choixDuChamp('entite', entite(s), ['combat', 'optionals', 0], cadreDeLaSession(s))!.map((c) => c.libelle).filter((l) => l.startsWith('Note '));
    };
    expect(notes(SOUS_LA_FICHE_A_NOTE)).toEqual(['Note de la fiche de la suite', 'Note de la scène']);
    expect(notes(undefined)).toEqual(['Note de la scène']);
  });
});

describe('l’outil personnage se lit sous le catalogue de la session (`fichesDePersonnage`)', () => {
  const ORDINAIRE = 'fiche-ordinaire-de-la-suite';
  const STANDARD = 'fiche-standard-de-la-suite';
  /** Une espèce déclarée par la suite, aux valeurs neutres, dont le profil standard (`LDB 77 l.7`) est `STANDARD`. */
  const espece: NonNullable<LivreDeTest['species.json']>[number] = {
    id: 'espece-de-la-suite', type: 'species', label: 'Espèce de la suite', source: { book: 'LDB', page: 1 },
    refChar: { id: 'humain' }, refCareer: { id: 'humain' }, movement: 4,
    fate: { fate: 0, resilience: 0, extra: 0 }, skills: [], talents: [], grantGroups: [],
    baseChar: { 'capacite-de-combat': 0, 'capacite-de-tir': 0, force: 0, endurance: 0, initiative: 0, agilite: 0, dexterite: 0, intelligence: 0, 'force-mentale': 0, sociabilite: 0 },
    profilStandard: { id: idDeFixture('creature', STANDARD) },
  };
  const SOUS_DEUX_FICHES = catalogueDeTest({ 'creatures.json': [fiche(ORDINAIRE), fiche(STANDARD)], 'species.json': [espece] });
  const outilPersonnage = (s: SessionDEdition) =>
    zonesDeLEditeur(s)['editeur.outils'].flatMap((el) => ('valeurs' in el ? el.valeurs : [])).find((b) => b.id === 'outil/personnage');

  it('sous un catalogue sans fiche, le bouton Personnage est refusé, et son geste joué rend ce refus', () => {
    const s = ouverteSous(SANS_CREATURE, bassin());
    const bouton = outilPersonnage(s);
    expect(bouton?.refus).toBe(t('ecran.editeur.personnage.sansFiche'));
    expect(bouton?.jeu).toEqual({ edition: { geste: 'outil', outil: { mode: 'entite', kind: 'personnage', ref: null } } });
    expect(boutonDeLEdition(zonesDeLEditeur(s), { geste: 'outil', outil: { mode: 'entite', kind: 'personnage', ref: null } })).toMatchObject({ id: 'outil/personnage', refus: bouton?.refus });
    const enMain = editer(s, { geste: 'outil', outil: { mode: 'entite', kind: 'personnage', ref: ORDINAIRE } });
    expect(outilPersonnage(enMain)?.refus, 'l’outil personnage déjà en main ne lève pas le refus').toBe(t('ecran.editeur.personnage.sansFiche'));
  });

  it('sous un catalogue qui porte une fiche, le bouton Personnage est offert, sa référence par défaut la première fiche', () => {
    const bouton = outilPersonnage(ouverteSous(catalogueDeTest({ 'creatures.json': [fiche(ORDINAIRE)] }), bassin()));
    expect(bouton?.refus).toBeNull();
    expect(bouton?.jeu).toEqual({ edition: { geste: 'outil', outil: { mode: 'entite', kind: 'personnage', ref: ORDINAIRE } } });
  });

  it('le profil standard d’une espèce du catalogue vient en tête des fiches, et de la référence par défaut', () => {
    expect(fichesDePersonnage(SOUS_DEUX_FICHES).map((c) => c.id)).toEqual([STANDARD, ORDINAIRE]);
    expect(outilPersonnage(ouverteSous(SOUS_DEUX_FICHES, bassin()))?.jeu).toEqual({ edition: { geste: 'outil', outil: { mode: 'entite', kind: 'personnage', ref: STANDARD } } });
  });
});

describe('la validation et la porte du projet se jugent sous le catalogue de la session', () => {
  const auNord = bassin(navire('N', { pos: { x: 12, y: 12 } }));
  const auNordEst = bassin(navire('NE', { pos: { x: 12, y: 12 } }));

  it('la validation dit le cap NE du navire du seul catalogue sous lui ; sous le processus, le navire est inconnu', () => {
    const messages = (s: SessionDEdition) => avertissementsDeLaSession(s).map((w) => w.message);
    expect(messages(ouverteSous(CAT, auNordEst))).toEqual([`entité « n » › orientation : ${CAP_NE}`]);
    expect(messages(ouverteSous(undefined, auNordEst))).toEqual([`entité « n » › coque › identifiant : « ${NAVIRE} » est absent du catalogue des véhicules (vehicles.json).`]);
  });

  it('l’ouverture du dépôt, l’enregistrement et l’essai passent la porte sous le catalogue reçu', () => {
    expect(projetDuDepot(projetDe(auNord), CAT).ok).toBe(true);
    expect(projetDuDepot(projetDe(auNord)).ok).toBe(false);
    const sous = ouverteSous(CAT, auNord);
    const sousLeProcessus = ouverteSous(undefined, auNord);
    expect([texteAEnregistrer(sous).ok, essaiDeLaScene(sous).ok]).toEqual([true, true]);
    expect([texteAEnregistrer(sousLeProcessus).ok, essaiDeLaScene(sousLeProcessus).ok]).toEqual([false, false]);
  });
});

describe('la session au catalogue que l’hôte lui remet', () => {
  it('sous un autre catalogue, elle juge le geste suivant et sa validation sous lui', () => {
    const s = ouverteSous(undefined, bassin(navire('N', { pos: { x: 6, y: 12 } })), 'n');
    const reposee = { ...s, catalogue: CAT };
    const ouest = { geste: 'entite', patch: { facing: 'O' } } as const;
    expect(entite(editer(s, ouest)).facing).toBe('O');
    expect(editer(reposee, ouest)).toBe(reposee);

    const deBiais = ouverteSous(undefined, bassin(navire('NE', { pos: { x: 12, y: 12 } })));
    const caps = (t: SessionDEdition) => avertissementsDeLaSession(t).map((w) => w.message).filter((m) => m.endsWith(CAP_NE));
    expect(caps(deBiais), 'le navire inconnu du processus n’a pas de cap jugé').toEqual([]);
    expect(caps({ ...deBiais, catalogue: CAT }), 'mêmes scènes, autre catalogue : la validation le relit').toHaveLength(1);
  });
});

describe('le renommage d’une entrée du narratif se juge sous le catalogue de la session (`renommer`, `refusDeRenommer`)', () => {
  const FICHE = 'fiche-renommee-de-la-suite';
  const SOUS_LA_FICHE = catalogueDeTest({ 'creatures.json': [fiche(FICHE)] });
  const nommer = { geste: 'nommer', nom: FICHE } as const;
  /** L'affaire du narratif, sélectionnée dans la session ouverte sous `cat`. */
  const affaireSous = (cat: Catalogue): SessionDEdition => {
    const projet = { scenes: [bassin()], narratif: { ...emptyNarratif(), affaires: [{ id: 'aff', titre: 'La route' }] } } as ProjetDEdition;
    const s = editer(ouvrirLEdition(projet, { duDepot: false }, cat), { geste: 'document', document: 'narratif' });
    return editer(s, { geste: 'selectionner', porteur: { sorte: 'affaires', id: 'aff' } });
  };

  it('renommer une affaire en l’id d’une créature du seul catalogue est refusé, dit, sous lui ; retenu sous un catalogue sans elle', () => {
    const sous = affaireSous(SOUS_LA_FICHE);
    expect(refusDuRenommage(sous, nommer)).toBe(`Identifiant « ${FICHE} » déjà porté par la règle globale (créature, possession, véhicule ou structure)`);
    expect(editer(sous, nommer)).toBe(sous);
    const sansElle = affaireSous(SANS_CREATURE);
    expect(refusDuRenommage(sansElle, nommer)).toBeNull();
    expect(projetEdite(editer(sansElle, nommer)).narratif.affaires.map((a) => a.id)).toEqual([FICHE]);
  });
});

describe('les Caractéristiques aléatoires d’un individu nommé sont sans objet à l’inspecteur (LDB 77 l.83, MyEdO/game#5883)', () => {
  const NOMME = 'nomme-de-la-suite';
  const ANONYME = 'anonyme-de-la-suite';
  const CAT_NOMME = catalogueAvec({ 'creatures.json': [{ ...fiche(NOMME), named: true }, fiche(ANONYME)] });
  /** Les valeurs de la bascule `combat.randomChars` de l'entité posée sur la fiche `fiche`, chacune `[valeur, refusée]`. */
  const bascule = (fiche: Pick<SceneEntity, 'creature' | 'statblock'>) => {
    const s = ouverteSous(CAT_NOMME, bassin({ id: 'p', kind: 'personnage', ...fiche, pos: { x: 1, y: 1 }, combat: {} }), 'p');
    const el = inspecteurDeLaSession(s).find((e) => e.id === 'valeur/combat/randomChars');
    return el && 'valeurs' in el ? el.valeurs.map((b) => [(b.jeu as { args: unknown[] }).args[2], b.refus !== null]) : undefined;
  };

  it('sur la fiche nommée, le tirage est refusé, sa raison dite ; sur la fiche anonyme, offert', () => {
    expect(bascule({ creature: { id: NOMME } })).toEqual([[false, false], [true, true]]);
    expect(bascule({ creature: { id: ANONYME } })).toEqual([[false, false], [true, false]]);
  });

  it('sur un statbloc d’auteur, le tirage est refusé s’il est nommé, offert sinon', () => {
    const statblock = (named: boolean) => ({ type: 'statblock' as const, label: 'P', char: { B: 10 }, ...(named ? { named } : {}) });
    expect(bascule({ statblock: statblock(true) })).toEqual([[false, false], [true, true]]);
    expect(bascule({ statblock: statblock(false) })).toEqual([[false, false], [true, false]]);
  });
});

describe('la variante de la fiche de héros se choisit parmi celles que son espèce offre, sous le catalogue de la session (#6003)', () => {
  const VARIANTES = catalogueAVariantes(true);
  const pretire = entreeDe('pregens', PRETIRE_A_VARIANTES, VARIANTES)!;
  /** La session sous `cat`, son personnage portant la fiche du prétiré à variantes, d'espèce `species` et de variante `variante`. */
  const sous = (cat: Catalogue, variante?: { facultatif: string; mutation?: string }, species = ESPECE) => {
    const heros = { ...ficheDeHerosDuPretire(pretire), species: { id: species }, ...(variante ? { variante } : {}) } as SceneEntity['heros'];
    return ouverteSous(cat, bassin({ id: 'h', kind: 'personnage', pos: { x: 1, y: 1 }, heros }), 'h');
  };
  const choix = (s: SessionDEdition, ...reste: string[]) => choixDuChamp('entite', entite(s), ['heros', 'variante', ...reste], cadreDeLaSession(s))!;
  const cle = (pose: object) => cleDuTrait(pose)!;
  const [ordinaire, taille, mutation] = [{ id: ORDINAIRE }, { id: TAILLE, arg: TAILLE_DU_TALENT }, { id: MUTATION }].map(cle);

  it('absente, elle offre EXACTEMENT chaque variante offerte, celle d’un Trait de mutation à chaque mutation feuille de son Tableau (sous-table dépliée, EDOC 084 l.19), et l’écrit', () => {
    const s = sous(VARIANTES);
    const offertes = choix(s);
    expect(offertes.map((c) => [c.valeur, c.refus])).toEqual([
      [{ facultatif: ordinaire }, null], [{ facultatif: taille }, null],
      [{ facultatif: mutation, mutation: MUTATION_PHYSIQUE }, null], [{ facultatif: mutation, mutation: AUTRE_MUTATION_PHYSIQUE }, null],
      [{ facultatif: mutation, mutation: MUTATION_DE_LA_SOUS_TABLE }, null],
    ]);
    expect(entite(editer(s, valeur('h', ['heros', 'variante'], offertes[3].valeur))).heros?.variante).toEqual({ facultatif: mutation, mutation: AUTRE_MUTATION_PHYSIQUE });
  });

  it('son Facultatif se choisit parmi les clés offertes ; sa mutation parmi les feuilles du Tableau du Facultatif choisi, aucune sans lui', () => {
    expect(choix(sous(VARIANTES, { facultatif: ordinaire }), 'facultatif').map((c) => c.valeur)).toEqual([ordinaire, taille, mutation]);
    expect(choix(sous(VARIANTES, { facultatif: mutation, mutation: MUTATION_PHYSIQUE }), 'mutation').map((c) => [c.valeur, c.refus])).toEqual([[MUTATION_PHYSIQUE, null], [AUTRE_MUTATION_PHYSIQUE, null], [MUTATION_DE_LA_SOUS_TABLE, null]]);
    expect(choix(sous(VARIANTES, { facultatif: ordinaire }), 'mutation')).toEqual([]);
  });

  it('le Facultatif d’un Trait de mutation choisi sans mutation est refusé de la faute de la fiche', () => {
    const [, , deMutation] = choix(sous(VARIANTES, { facultatif: ordinaire }), 'facultatif');
    expect(deMutation.refus).toContain('variante');
  });

  it('un Facultatif qui ne porte pas de mutation, choisi sur une variante qui en porte une, s’écrit sans la mutation du précédent (#6048)', () => {
    const s = sous(VARIANTES, { facultatif: mutation, mutation: MUTATION_PHYSIQUE });
    const [deOrdinaire] = choix(s, 'facultatif');
    expect([deOrdinaire.valeur, deOrdinaire.refus]).toEqual([ordinaire, null]);
    expect(entite(editer(s, valeur('h', ['heros', 'variante', 'facultatif'], ordinaire))).heros?.variante).toEqual({ facultatif: ordinaire });
  });

  it('sans offre, d’une espèce qui ne l’offre pas ou sans la règle, aucune variante ne s’offre', () => {
    expect(choix(sous(VARIANTES, undefined, ESPECE_SANS_OFFRE))).toEqual([]);
    expect(choix(sous(catalogueAVariantes(false)))).toEqual([]);
  });
});

describe('les options de création de la fiche de héros se choisissent parmi celles que son espèce offre (#7492)', () => {
  const [ouvertes, fermees] = [catalogueAOptions(), catalogueAOptions(false)];
  const sous = (cat: Catalogue, options?: object[], species: string = PEUPLE) => {
    const heros = { ...FICHE_DE_HEROS_DE_TEST, species: { id: species }, carrieres: { [CARRIERE_DE_LA_RECRUE]: 1 }, ...(options ? { options } : {}) } as SceneEntity['heros'];
    return ouverteSous(cat, bassin({ id: 'h', kind: 'personnage', pos: { x: 1, y: 1 }, heros }), 'h');
  };
  const choix = (s: SessionDEdition, rang: number) => choixDuChamp('entite', entite(s), ['heros', 'options', rang], cadreDeLaSession(s))!;
  const age = (rangee: string) => ({ id: AGES, rangee });
  const [sceau, dons, ages] = [{ id: SCEAU, rangee: RECENT }, [FOLIE, AUTRE_FOLIE].map((mutation) => ({ id: DON, rangee: DON, mutation })), [RECENT, MOYEN, VIEUX].map(age)];

  it('à un rang libre, chaque rangée offerte, celle qui tire une mutation à chaque feuille de son Tableau, et l’écrit', () => {
    const s = sous(ouvertes);
    expect(choix(s, 0).map((c) => [c.valeur, c.refus])).toEqual([sceau, ...dons, ...ages].map((v) => [v, null]));
    expect(entite(editer(s, valeur('h', ['heros', 'options', 0], dons[0]))).heros?.options).toEqual([dons[0]]);
  });

  it('une option prise ne s’offre qu’à son rang', () => {
    const s = sous(ouvertes, [ages[0]]);
    expect([choix(s, 0), choix(s, 1)].map((cs) => cs.map((c) => c.valeur))).toEqual([[sceau, ...dons, ...ages], [sceau, ...dons]]);
  });

  it('d’une option prise, chaque clé s’offre aux valeurs que ses autres clés admettent', () => {
    const s = sous(ouvertes, [ages[0], dons[0]]);
    const sousCle = (rang: number, cle: string) => choixDuChamp('entite', entite(s), ['heros', 'options', rang, cle], cadreDeLaSession(s))!.map((c) => [c.valeur, c.refus]);
    expect([sousCle(0, 'id'), sousCle(0, 'rangee'), sousCle(0, 'mutation'), sousCle(1, 'mutation')])
      .toEqual([[[SCEAU, null], [AGES, null]], [RECENT, MOYEN, VIEUX].map((r) => [r, null]), [], [[FOLIE, null], [AUTRE_FOLIE, null]]]);
  });

  it('sans offre, d’une autre espèce ou sans la règle, aucune ne s’offre', () => {
    expect([choix(sous(ouvertes, undefined, ESPECE_DE_LA_RECRUE), 0), choix(sous(fermees), 0)]).toEqual([[], []]);
  });
});
