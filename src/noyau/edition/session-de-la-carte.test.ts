/** La session d'édition, la carte du monde et les renommages du projet. */
import { describe, expect, it } from 'vitest';
import { type Scene } from '../monde/scene';
import { emptyWorldMap, placeServices, resolvePortRef, type WorldMap } from '../worldMap';
import { parseProject } from '../documentDeProjet';
import {
  avertissementsDeLaSession,
  cadreDeLaSession,
  calqueOuvert,
  emplacementOuvert,
  idDeLaSceneEditee,
  ouvrirLEdition,
  planDuLieuOuvert,
  projetEdite,
  sceneEditee,
  type GesteDEdition,
  type SessionDEdition,
} from './session';
import { editer } from './gestes';
import { texteAEnregistrer } from './enregistrement';
import { validateScene } from '../validateScene';
import { flowFromEffects } from '../monde/flow';
import type { Effect } from '../../data/schemas/defs-scenes/effets';
import { ECRITURES_DES_PORTEURS } from '../sceneEdit/registres';
import { peripetieNeuve, portNeuf } from '../worldMapEdit';
import { choixDuChamp, porteurDeLaSel } from '../porteursDuProjet';
import { type ProjetDEdition, type SorteDePorteur } from '../sceneEditLecture';
import { valeurNeuveDe } from '../valeursNeuves';
import { refusDAccesSchema } from '../../data/schemas/grammaire/acces';
import { refusDeLaValeur, refusDeRetrait, refusDuRenommage } from './tirages';
import { objetDeCampagne } from '../../scenes/fixtures/objetDeCampagne.testkit';
import { catalogueDeTest, livreDe } from '../../data/schemas/catalogue/catalogueDeTest.testkit';
import { vehiculeDuLivreDeTest } from '../navireDuLivreDeTest.testkit';
import { navalPorts } from '../../data';
import type { Segment } from './formulaire';
import { gesteDuFormulaire } from '../../hote/editeur/gestes';
import { inspecteurDeLaSession } from '../../hote/editeur/scene';
import { lieuDeTest } from '../../engine/lieuDeTest.testkit';
import { CAT, NARRATIF_VIDE, point } from './session.testkit';
import { emptyScene } from '../monde/sceneNeuve';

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
