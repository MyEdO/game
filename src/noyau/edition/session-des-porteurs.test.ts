/** La session d'édition, le geste `valeur` : un champ de la scène, d'une entité, d'un navire, d'une coque. */
import { emptyStatblock } from '../../data/schemas/catalogue/valeursNeuves';
import { apparencesAdmissiblesDObjet } from '../../data/schemas/catalogue/apparences';
import { entreeDe, collectionDuCatalogue } from '../../data/schemas/catalogue/catalogue';
import { emplacementsDuGroupe, personnagesDeScene } from '../monde/acteurDeScene';
import { FICHE_DE_HEROS_DE_TEST } from '../../data/schemas/grammaire/ficheDeHeros.testkit';
import { describe, expect, it } from 'vitest';
import { isWalkable, type Scene } from '../monde/scene';
import { buildScene } from '../mapSpec';
import {
  avertissementsDeLaSession,
  cadreDeLaSession,
  idDeLaSceneEditee,
  ouvrirLEdition,
  planDeLaVolee,
  sceneEditee,
  vueDeLaScene,
  type GesteDEdition,
  type SessionDEdition,
} from './session';
import { editer, refusDuPatch } from './gestes';
import { poserLesNavires, provenanceDesNavires } from '../planDeNavire';
import { validateScene } from '../validateScene';
import { flowFromEffects } from '../monde/flow';
import { fauteDAppui } from '../monde/poseDuDecor';
import type { Effect } from '../../data/schemas/defs-scenes/effets';
import { garanti } from '../../lib/garanti';
import { avecLaValeurDuPorteur } from '../sceneEdit/porteurs';
import { capsOfferts, entiteDeLaSelection, type ProjetDEdition, type SorteDePorteur } from '../sceneEditLecture';
import { choixDuChamp, formulaireDe, porteurDeLaSel } from '../porteursDuProjet';
import { champsDeclares, champsDuRecord, choixDuNoeud, elementDuNoeud, recordDuNoeud } from '../codex/editFields';
import { apparencesDObjetsSchema } from '../../data/schemas/grammaire/valeurs/objets';
import { couleursSchema, slotSchema } from '../../data/schemas/grammaire/valeurs/apparence';
import { apparences, findTrappingById } from '../../data/apparencesObjets';
import { statblockDeLaCreature } from '../monde/spawn';
import { valeurNeuveDe } from '../valeursNeuves';
import { refusDeLaValeur } from './tirages';
import { refusDeLEntite, sceneEntitySchema, type EntiteAJuger } from '../../data/schemas/defs-scenes/scene';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { catalogueDeTest, livreDe } from '../../data/schemas/catalogue/catalogueDeTest.testkit';
import { rectangleDesPonts } from '../../data/schemas/catalogue/poseDesPonts';
import { massFootprintCells } from '../monde/buildings';
import { navire, navireDuLivreDeTest, vehiculeDuLivreDeTest } from '../navireDuLivreDeTest.testkit';
import { creatures, MERCHANT_ARCHETYPES, talents, traits, TAVERN_GAMES } from '../../data';
import type { Segment } from './formulaire';
import { gesteDuFormulaire } from '../../hote/editeur/gestes';
import { inspecteurDeLaSession } from '../../hote/editeur/scene';
import { parserSousCatalogue } from '../../data/schemas/catalogue/references';
import { catalogueDuBanc } from '../banc.testkit';
import { sourceDeLaGraine } from '../rollSeam';
import { cadre, eauDuBassin, NARRATIF_VIDE, ouverte, ouverteSur, point, SANS_SOURCE } from './session.testkit';
import { emptyScene } from '../monde/sceneNeuve';

/** Une rade : la cogue `cogue-pirate` (Amélioration `renforce` 1, un canon moyen chargé de boulets), une autre coque, deux
 *  personnages sans coque. */
const RADE: Scene = {
  ...emptyScene('rade', 24, 14),
  entities: [
    { id: 'cogue-pirate', kind: 'personnage', vehicule: { id: 'cogue' }, pos: { x: 18, y: 7 }, facing: 'O', upgrades: [{ id: 'renforce', value: 1 }], postes: [{ engin: { id: 'canon-moyen' }, side: 'tribord', munitions: { 'boulet-et-poudre': 12 }, selectedAmmo: { id: 'boulet-et-poudre' } }] },
    { id: 'louve', kind: 'personnage', vehicule: { id: 'loup-imperial' }, pos: { x: 3, y: 7 }, facing: 'E' },
    { id: 'pirate-1', kind: 'personnage', creature: { id: 'humain' }, pos: { x: 11, y: 2 } },
    { id: 'pirate-2', kind: 'personnage', creature: { id: 'humain' }, pos: { x: 11, y: 11 } },
  ],
} as Scene;
/** La rade ouverte à l'édition, la cogue sélectionnée au pointeur. */
const laCogueSelectionnee = (): SessionDEdition => [{ geste: 'appui', point: point(18, 7) }, { geste: 'relache', point: point(18, 7) }]
  .reduce((s, g) => editer(s, g as GesteDEdition), ouverteSur(RADE));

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
    const s = editer(posee, { geste: 'valeur', porteur: { sorte: 'entite', id }, chemin: ['statblock'], valeur: statblockDeLaCreature(entreeDe('creatures', 'l-ombre-du-fleuve', catalogueDuProcessus())!, id, sourceDeLaGraine) });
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
    const autres = apparencesAdmissiblesDObjet({ trappingId: 'arme-simple' }, findTrappingById, catalogueDuProcessus()).filter((a) => a.id !== findTrappingById('arme-simple')!.shape!.id);
    expect(choixDuChamp('entite', ent, ['appearance', 'apparencesObjets', 'arme-simple'], cadreDeLaSession(enrole))!.map((c) => c.valeur)).toEqual(autres.map((a) => ({ id: a.id })));
    const choisie = jouer(enrole, valeur(id, ['appearance', 'apparencesObjets', 'arme-simple'], { id: autres[0].id }), valeur(id, ['appearance', 'apparencesObjets', 'arme-simple', 'id'], autres[1].id));
    expect(entiteDeLaSelection(sceneEditee(choisie), choisie.sel)?.appearance).toEqual({ apparencesObjets: { 'arme-simple': { id: autres[1].id } } });
    const etrangere = apparences.find((a) => !apparencesAdmissiblesDObjet({ trappingId: 'arme-simple' }, findTrappingById, catalogueDuProcessus()).some((b) => b.id === a.id))!;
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

  it('le jeu de taverne se choisit au catalogue des jeux, sa mise de départ en sous (NADJ 14 l.82), entière et jamais négative ; un jeu hors du catalogue ou une mise négative ou fractionnaire est refusé (#3606 M1d)', () => {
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
    [{ type: 'castSpell', caster: { kind: 'entite', entityId: { id: 'lanceur' } }, spell: { id: 'chute' } }, 'spell', 'flechette', ['sort-inconnu']],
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
    const creature = entreeDe('creatures', 'l-ombre-du-fleuve', catalogueDuProcessus())!;
    expect(choixDuChamp('entite', ent, ['statblock'], cadre())!.map((c) => c.valeur)).toEqual([emptyStatblock(creature.label, catalogueDuProcessus()), statblockDeLaCreature(creature, id, sourceDeLaGraine)]);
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
    expect([refusDeLaValeur(s, valeur('p', ['statblock'], emptyStatblock(undefined, catalogueDuProcessus())))]).toEqual(['nonOffert']);
    const habille = jouer(s, valeur('p', ['appearance'], {}));
    expect([refusDeLaValeur(habille, valeur('p', ['appearance', 'tenue'], 'nu')), refusDeLaValeur(habille, valeur('p', ['appearance', 'sex'], 'F'))]).toEqual(['nonOffert', null]);
  });

  it('les options : tous les Traits, ceux de la fiche en tête puis les Traits standard (LDB 76 l.11, l.35) ; une note « swap » de la fiche se pose entière', () => {
    const griffon = poser('griffon-zoo-imperial', 1);
    const id = idDe(griffon);
    const avecTrait = jouer(griffon, valeur(id, ['combat'], {}), valeur(id, ['combat', 'optionals'], [{ id: 'rapide' }]));
    const ent = entiteDeLaSelection(sceneEditee(avecTrait), avecTrait.sel)!;
    const offerts = choixDuChamp('entite', ent, ['combat', 'optionals', 0, 'id'], cadre())!.map((o) => o.valeur);
    const facultatifs = entreeDe('creatures', 'griffon-zoo-imperial', catalogueDuProcessus())!.optionals.flatMap((o) => ('id' in o && offerts.includes(o.id) ? [o.id] : []));
    const standard = traits.filter((t) => t.standard && !facultatifs.includes(t.id)).map((t) => t.id);
    expect(offerts).toHaveLength(traits.length);
    expect(offerts.slice(0, facultatifs.length + standard.length)).toEqual([...facultatifs, ...standard]);
    const note = entreeDe('creatures', 'griffon-zoo-imperial', catalogueDuProcessus())!.optionals.find((o) => 'note' in o && o.note === 'swap');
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

describe('les postes d’une coque au formulaire tiré du schéma (#3606 M1f)', () => {
  const jouer = (s: SessionDEdition, ...gestes: GesteDEdition[]) => gestes.reduce(editer, s);
  const cogue = laCogueSelectionnee();
  const coque = (s: SessionDEdition) => entiteDeLaSelection(sceneEditee(s), s.sel)!;
  const valeur = (chemin: Segment[], v: unknown): Extract<GesteDEdition, { geste: 'valeur' }> => ({ geste: 'valeur', porteur: { sorte: 'entite', id: coque(cogue).id }, chemin, valeur: v });
  const choix = (s: SessionDEdition, chemin: Segment[]) => choixDuChamp('entite', coque(s), chemin, cadreDeLaSession(s))?.map((c) => c.valeur);
  const engins = collectionDuCatalogue('siegeEngines', catalogueDuProcessus()).map((e) => e.id);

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
    const personnages = entites.filter((e) => e.kind === 'personnage' && !e.vehicule);
    expect(personnages.length, 'la scène pose des personnages sans coque').toBeGreaterThan(1);
    const equipage = [...personnagesDeScene(...personnages.map((e) => e.id)), ...emplacementsDuGroupe(1)];
    expect(choix(ajoute, ['postes', postes.length, 'servants', 0])).toEqual(equipage);
    const servi = jouer(ajoute, valeur(['postes', postes.length, 'servants'], [equipage[0]]));
    expect(choix(servi, ['postes', postes.length, 'servants', 1]), 'un servant ne sert qu’une fois le poste').toEqual(equipage.slice(1));
    expect(choix(servi, ['postes', 0, 'servants', 0]), 'ni un autre poste de la coque').toEqual(equipage.slice(1));
    expect(choix(servi, ['postes', postes.length, 'servants', 0]), 'le servant courant reste offert').toEqual(equipage);
    expect(coque(cogue).postes![0].engin.id).toBe('canon-moyen');
    expect([...(choix(cogue, ['postes', 0, 'munitions']) as string[])].sort(), 'canon → boulets et mitraille seulement').toEqual(['boulet-chaine-et-poudre', 'boulet-et-poudre', 'mitraille-et-poudre']);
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
