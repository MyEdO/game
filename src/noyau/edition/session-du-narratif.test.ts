/** La session d'édition, les dialogues, les rencontres et le narratif. */
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { apparencesAdmissiblesDObjet } from '../../data/schemas/catalogue/apparences';
import { describe, expect, it } from 'vitest';
import { emptyNarratif } from '../monde/campaignNarratif';
import { type Scene } from '../monde/scene';
import { buildScene } from '../mapSpec';
import { emptyWorldMap, type WorldMap } from '../worldMap';
import { parseSceneDeProjet } from '../documentDeProjet';
import {
  avertissementsDeLaSession,
  cadreDeLaSession,
  idDeLaSceneEditee,
  ouvrirLEdition,
  projetEdite,
  sceneEditee,
  type GesteDEdition,
  type SessionDEdition,
} from './session';
import { editer } from './gestes';
import { jsonCanonique } from '../../lib/jsonCanonique.mjs';
import { validateScene } from '../validateScene';
import { flowFromEffects } from '../monde/flow';
import type { Effect } from '../../data/schemas/defs-scenes/effets';
import { ECRITURES_DES_PORTEURS } from '../sceneEdit/registres';
import { choixDuChamp, formulaireDe, porteurDeLaSel } from '../porteursDuProjet';
import { entiteDeLaSelection, type ProjetDEdition, type SorteDePorteur } from '../sceneEditLecture';
import { findTrappingById } from '../../data/apparencesObjets';
import { valeurNeuveDe } from '../valeursNeuves';
import { refusDeLaValeur, refusDeRetrait, refusDuRenommage } from './tirages';
import { identiteNeuve } from '../../data/schemas/defs-scenes/ecritures-du-narratif';
import { projetSchema } from '../../data/schemas/defs-scenes/projet';
import { objetDeCampagne } from '../../scenes/fixtures/objetDeCampagne.testkit';
import { refusDeForme } from '../narratifEdit';
import { ouvertureSchema } from '../../data/schemas/grammaire/campagne';
import { catalogueDeTest, livreDe } from '../../data/schemas/catalogue/catalogueDeTest.testkit';
import { vehiculeDuLivreDeTest } from '../navireDuLivreDeTest.testkit';
import { creatures } from '../../data';
import type { Segment } from './formulaire';
import { parserSousCatalogue } from '../../data/schemas/catalogue/references';
import { prixSchema } from '../../data/schemas/grammaire/mecanique/valeursDOp';
import { lieuDeTest } from '../../engine/lieuDeTest.testkit';
import { CAT, eauDuBassin, NARRATIF_VIDE, ouverte, ouverteSur, point } from './session.testkit';
import { emptyScene } from '../monde/sceneNeuve';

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
    const autres = apparencesAdmissiblesDObjet({ trappingId: 'arme-simple' }, findTrappingById, catalogueDuProcessus()).filter((a) => a.id !== findTrappingById('arme-simple')!.shape!.id);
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
