/**
 * L'ÉDITEUR DE CAMPAGNE AU POSTE (#3508, #5004) : une campagne du jeu s'y ouvre à sa première scène, joue les gestes que ses
 * zones offrent et ceux du pointeur, rend la surcouche du geste en cours, et la scène à redessiner à l'ouverture, au
 * changement de couche et à chaque écriture finie, jamais pendant le geste. Ouverte du dépôt, elle s'y enregistre : le
 * texte à écrire se rend, et n'est tenu pour enregistré qu'à l'issue réussie. Le formulaire tiré du schéma écrit la
 * logique, les personnages et le narratif (#3606). La suite édite le paquet de test du commun
 * (`src/scenes/fixtures/paquet-de-test.json`, #4936), sa scène de l'éditeur en tête.
 */
import { describe, expect, it } from 'vitest';
import { auPoste, refusDe, type Edition } from './auPoste.testkit';
import {
  MOTIFS_DES_OUTILS,
  NATURE_DES_MOTIFS,
  UNITES_DU_PLAN_DE_CARTE,
  cotesDeMarchesDeLaCouche,
  type AreteDessinee,
  type IdDeMotif,
  type Scene,
} from '../noyau/index';
import { paquetDuJeu } from '../noyau/index';
import paquetDeTest from '../scenes/fixtures/paquet-de-test.json';
import type { Bouton, Choix, Formulaire, Ligne, Plan } from './elements';
import { vehicles } from '../data';
import { boutonDe, CAMPAGNE, campagneDeLEditeur, contenuDeLEditeur, point, valeursDe, valeursDeLInspecteur } from './editeurAuPoste.testkit';
import { emptyScene } from '../noyau/monde/sceneNeuve';

describe('l’éditeur de carte au poste', () => {
  it('peindre une case : la surcouche pendant le trait, le monde au relâché, annuler le rend tel qu’à l’ouverture', () => {
    const { editer } = auPoste(contenuDeLEditeur);
    const jouer = (edition: unknown) => editer({ edition });
    const presser = (b: Bouton) => editer(b.jeu);
    const ouverte = editer({ ouvrir: CAMPAGNE });
    expect(ouverte.vue.zones['editeur.titre']).toHaveLength(1);
    expect(boutonDe(ouverte, 'outil/select').presse).toBe(true);
    expect(ouverte.scene, 'la scène à dessiner, à l’ouverture').toBeDefined();
    expect(boutonDe(ouverte, 'annuler').refus).toBe('Rien à annuler');

    const visee = jouer({ geste: 'appui', point: point(1, 1) });
    expect(visee.scene, 'un appui de sélection n’écrit rien').toBeUndefined();
    const avant = visee.vue.zones['editeur.pointee'][0].texte;
    expect(avant).toMatch(/^Case 1, 1 · couche 0 · /);
    jouer({ geste: 'relache', point: point(1, 1) });

    const terrain = presser(boutonDe(visee, 'outil/tile'));
    const autre = valeursDe(terrain, 'terrains').find((b) => !avant.includes(` · ${b.libelle} · `))!;
    presser(autre);
    const trait = jouer({ geste: 'appui', point: point(1, 1) });
    expect(trait.surcouche.cases, 'la case peinte, à la surcouche').toEqual([{ x: 1, y: 1, z: 0 }]);
    expect(trait.scene, 'pendant le trait, la scène ne se redessine pas').toBeUndefined();
    expect(trait.vue.zones['editeur.pointee'][0].texte).toContain(` · ${autre.libelle} · `);
    const fini = jouer({ geste: 'relache', point: point(1, 1) });
    expect(fini.surcouche.cases).toEqual([]);
    const { layers: [sol] } = ouverte.scene!;
    const changees = fini.scene!.layers[0].tiles.flatMap((t, k) => (t === sol.tiles[k] ? [] : [k]));
    expect(changees, 'au relâché, la seule case peinte a changé').toEqual([ouverte.scene!.dimensions.w + 1]);

    const annule = presser(boutonDe(fini, 'annuler'));
    expect(annule.scene).toEqual(ouverte.scene);
    expect(boutonDe(annule, 'retablir').refus).toBeNull();
  });

  it('un geste que les zones n’offrent pas, ou un point mal formé, se refuse ; un bouton refusé se refuse en règle', () => {
    const { editer } = auPoste(contenuDeLEditeur);
    editer({ ouvrir: CAMPAGNE });
    expect(refusDe(() => editer({ edition: { geste: 'pinceau', taille: 3 } })).categorie, 'pas de pinceau en sélection').toBe('validation');
    expect(refusDe(() => editer({ edition: { geste: 'appui', point: { case: { x: 1.5, y: 1 }, f: { x: 1.5, y: 1 } } } })).categorie).toBe('validation');
    expect(refusDe(() => editer({ edition: { geste: 'couche', z: 4 } })).categorie, 'une couche absente').toBe('validation');
    expect(refusDe(() => editer({ edition: { geste: 'annuler' } }))).toEqual({ categorie: 'regle', message: 'Rien à annuler' });
    expect(refusDe(() => editer({ edition: { geste: 'retirerCouche' } }))).toEqual({ categorie: 'regle', message: 'Le rez ne se retire pas' });
  });

  it('les couches : en ajouter une l’édite, en changer redessine la scène à la couche éditée, retirer l’éditée rend le rez', () => {
    const { editer } = auPoste(contenuDeLEditeur);
    const presser = (b: Bouton) => editer(b.jeu);
    const rez = editer({ ouvrir: CAMPAGNE });
    expect([boutonDe(rez, 'couche/0').presse, rez.vue.couche]).toEqual([true, 0]);
    const ajoutee = presser(boutonDe(rez, 'couche/ajouter'));
    const z = ajoutee.vue.couche;
    expect(z, 'la couche ajoutée, au-dessus de la plus haute, s’édite').toBeGreaterThan(0);
    expect([boutonDe(ajoutee, `couche/${z}`).presse, ajoutee.scene !== undefined]).toEqual([true, true]);
    const auRez = presser(boutonDe(ajoutee, 'couche/0'));
    expect([auRez.vue.couche, auRez.scene !== undefined]).toEqual([0, true]);
    expect(presser(boutonDe(auRez, 'outil/tile')).scene, 'un outil choisi ne la redessine pas').toBeUndefined();
    const retiree = presser(boutonDe(presser(boutonDe(auRez, `couche/${z}`)), 'couche/retirer'));
    expect([boutonDe(retiree, 'couche/0').presse, retiree.vue.couche]).toEqual([true, 0]);
    expect(() => boutonDe(retiree, `couche/${z}`)).toThrow();
  });
});

describe('l’éditeur de carte au poste, les côtés de marches (#4471)', () => {
  it('l’ouverture rend avec le monde les côtés des cases de marches de la couche éditée', () => {
    const { editer } = auPoste(contenuDeLEditeur);
    const ouverte = editer({ ouvrir: CAMPAGNE });
    expect(ouverte.cotesDeMarches!.length, 'la volée de la scène de l’éditeur').toBeGreaterThan(0);
    expect(ouverte.cotesDeMarches).toEqual(cotesDeMarchesDeLaCouche(paquetDuJeu(campagneDeLEditeur).scenes[0], ouverte.vue.couche));
  });
});

describe('l’éditeur de carte au poste, les murs', () => {
  it('l’outil murs pose une porte du matériau choisi sur l’arête la plus proche ; la sélection la décrit ; annuler la retire', () => {
    const { editer } = auPoste(contenuDeLEditeur);
    const jouer = (edition: unknown) => editer({ edition });
    const presser = (b: Bouton) => editer(b.jeu);
    const ouverte = editer({ ouvrir: CAMPAGNE });
    const auNord = (aretes: AreteDessinee[]) => aretes.filter((a) => a.milieu.x === 1 && a.milieu.y === 0.5);
    expect(auNord(ouverte.aretes!), 'l’arête nord de la case 1, 1, libre à l’ouverture').toEqual([]);
    const murs = presser(boutonDe(ouverte, 'outil/wall'));
    expect(boutonDe(murs, 'arete/wall').presse).toBe(true);
    const portes = presser(boutonDe(murs, 'arete/door'));
    const materiau = valeursDe(portes, 'structures')[1];
    presser(materiau);
    const posee = jouer({ geste: 'appui', point: { case: { x: 1, y: 1 }, f: { x: 1, y: 0.6 } } });
    expect(auNord(posee.aretes!), 'la porte posée, au monde rendu').toEqual([{
      cle: '1,1,N,0', cases: [{ x: 1, y: 1, z: 0 }, { x: 1, y: 0, z: 0 }], milieu: { x: 1, y: 0.5 },
      sens: { x: -1, y: 0 }, pied: 0, piece: 'porte-ouverte', position: 'seule', famille: 'colombage',
      palette: expect.any(Object), hauteurM: 4, bloc: '0/0/0',
    }]);
    jouer({ geste: 'relache', point: { case: { x: 1, y: 1 }, f: { x: 1, y: 0.6 } } });

    presser(boutonDe(posee, 'outil/select'));
    const choisie = jouer({ geste: 'appui', point: { case: { x: 1, y: 1 }, f: { x: 1, y: 0.6 } } });
    expect(choisie.vue.zones['editeur.pointee'].map((l) => l.texte)).toContain(`Arête 1, 1 N · couche 0 · porte · ${materiau.libelle}`);
    expect(choisie.surcouche.arete).toEqual(auNord(posee.aretes!)[0]);
    jouer({ geste: 'relache', point: { case: { x: 1, y: 1 }, f: { x: 1, y: 0.6 } } });

    expect(auNord(presser(boutonDe(choisie, 'annuler')).aretes!)).toEqual([]);
  });
});

describe('l’éditeur de carte au poste, les entités', () => {
  it('l’outil décor pose le décor choisi, repéré et inspecté ; le formulaire le nomme ; il s’oriente, se copie, se colle sur la case pointée, se supprime', () => {
    const { editer } = auPoste(contenuDeLEditeur);
    const jouer = (edition: unknown) => editer({ edition });
    const presser = (b: Bouton) => editer(b.jeu);
    const ouverte = editer({ ouvrir: CAMPAGNE });
    const decors = presser(boutonDe(ouverte, 'outil/prop'));
    const decor = valeursDe(decors, 'decors')[1];
    presser(decor);
    const pose = jouer({ geste: 'appui', point: point(1, 1) });
    jouer({ geste: 'relache', point: point(1, 1) });
    const repere = pose.surcouche.reperes.find((r) => r.choisi)!;
    expect(repere).toMatchObject({ sorte: 'prop', x: 1, y: 1, z: 0, nom: decor.libelle });
    expect(pose.vue.zones['editeur.pointee'].map((l) => l.texte)).toContain(`Décor « ${decor.libelle} » · case 1, 1 · couche 0`);
    expect(pose.vue.zones['editeur.inspecteur'].find((e) => e.type === 'formulaire')).toMatchObject({ verbe: 'nommer', champs: [{ type: 'saisieTexte', nom: 'nom', valeur: decor.libelle }] });

    const nomme = editer({ type: 'nommer', args: ['Comptoir'] });
    expect(nomme.surcouche.reperes.find((r) => r.choisi)?.nom).toBe('Comptoir');
    expect(refusDe(() => editer({ type: 'nommer', args: [3] })).categorie).toBe('validation');
    expect(refusDe(() => editer({ type: 'renommer', args: ['x'] })).categorie).toBe('validation');
    const tourne = presser(boutonDe(nomme, 'entite/cap/E'));
    expect(boutonDe(tourne, 'entite/cap/E').presse).toBe(true);

    const copie = presser(boutonDe(tourne, 'copier'));
    expect(boutonDe(copie, 'coller').refus, 'la case pointée est celle du décor : le coller s’y pose').toBeNull();
    presser(boutonDe(copie, 'outil/select'));
    jouer({ geste: 'appui', point: point(3, 2) });
    const collee = presser(boutonDe(jouer({ geste: 'relache', point: point(3, 2) }), 'coller'));
    expect(collee.surcouche.reperes.filter((r) => r.nom === 'Comptoir').map((r) => [r.x, r.y, r.choisi])).toEqual([[1, 1, false], [3, 2, true]]);
    const supprimee = presser(boutonDe(collee, 'entite/supprimer'));
    expect(supprimee.surcouche.reperes.filter((r) => r.nom === 'Comptoir')).toHaveLength(1);
    expect(supprimee.scene, 'la scène suit l’écriture').toBeDefined();
  });

  it('l’outil entrée pose une entrée nommée, que le formulaire renomme et que la case pointée décrit', () => {
    const { editer } = auPoste(contenuDeLEditeur);
    const jouer = (edition: unknown) => editer({ edition });
    const presser = (b: Bouton) => editer(b.jeu);
    presser(boutonDe(editer({ ouvrir: CAMPAGNE }), 'outil/entry'));
    const posee = jouer({ geste: 'appui', point: point(1, 1) });
    const nom = posee.surcouche.reperes.find((r) => r.choisi && r.sorte === 'entree')!.nom;
    const renommee = editer({ type: 'nommer', args: ['cour-des-coches'] });
    expect(renommee.surcouche.reperes.find((r) => r.choisi)).toMatchObject({ sorte: 'entree', nom: 'cour-des-coches', x: 1, y: 1 });
    expect(renommee.vue.zones['editeur.pointee'].map((l) => l.texte)).toContain('Entrée « cour-des-coches » · case 1, 1 · couche 0');
    expect(nom).not.toBe('cour-des-coches');
  });
});

describe('l’éditeur de carte au poste, les zones', () => {
  /** Une table ouverte sur la campagne, l'outil Zone pris à la sorte `sorte`, et la zone tracée du rectangle (2, 2)–(3, 3). */
  function tracee(sorte: string) {
    const { editer } = auPoste(contenuDeLEditeur);
    const jouer = (edition: unknown) => editer({ edition });
    const presser = (b: Bouton) => editer(b.jeu);
    const outil = presser(boutonDe(editer({ ouvrir: CAMPAGNE }), 'outil/zone'));
    expect(valeursDe(outil, 'zones').map((b) => b.id)).toEqual(['zone/room', 'zone/trigger', 'zone/rest', 'zone/effect', 'zone/jouable']);
    presser(boutonDe(outil, `zone/${sorte}`));
    jouer({ geste: 'appui', point: point(2, 2) });
    expect(jouer({ geste: 'glisse', point: point(3, 3) }).surcouche.cases, 'le rectangle tiré, en surcouche').toHaveLength(4);
    return { editer, jouer, presser, posee: jouer({ geste: 'relache', point: point(3, 3) }) };
  }

  it('une pièce tracée au rectangle est sélectionnée, nommée en surcouche ; sa poignée la redimensionne, que l’annulation défait', () => {
    const { jouer, presser, posee } = tracee('room');
    const choisie = posee.surcouche.zones.filter((z) => z.choisi);
    expect(choisie).toEqual([{ sorte: 'piece', nom: 'Pièce', cases: [{ x: 2, y: 2, z: 0 }, { x: 3, y: 2, z: 0 }, { x: 2, y: 3, z: 0 }, { x: 3, y: 3, z: 0 }], choisi: true }]);
    expect(posee.surcouche.poignee, 'la poignée, au coin sud-est').toEqual({ x: 3, y: 3, z: 0 });
    expect(posee.vue.zones['editeur.pointee'].map((l) => l.texte)).toContain('Pièce « Pièce » · 2 × 2 cases depuis 2, 2 · couche 0');
    expect(boutonDe(posee, 'zone/nature/interior').presse).toBe(true);

    presser(boutonDe(posee, 'outil/select'));
    jouer({ geste: 'appui', point: point(3, 3) });
    jouer({ geste: 'glisse', point: point(5, 4) });
    const agrandie = jouer({ geste: 'relache', point: point(5, 4) });
    expect(agrandie.vue.zones['editeur.pointee'].map((l) => l.texte)).toContain('Pièce « Pièce » · 4 × 3 cases depuis 2, 2 · couche 0');
    expect(agrandie.surcouche.poignee).toEqual({ x: 5, y: 4, z: 0 });
    expect(presser(boutonDe(agrandie, 'annuler')).surcouche.zones.find((z) => z.nom === 'Pièce')?.cases, 'annuler défait le redimensionnement').toHaveLength(4);
  });

  it('une zone d’effet : son nom, sa nature, sa forme, son emprise au pinceau puis toute son aire ; elle se supprime', () => {
    const { editer, jouer, presser, posee } = tracee('effect');
    expect(posee.surcouche.zones.find((z) => z.choisi)).toMatchObject({ sorte: 'zone', nom: 'Piège' });
    const nommee = editer({ type: 'nommer', args: ['Fosse'] });
    expect(nommee.surcouche.zones.find((z) => z.choisi)?.nom).toBe('Fosse');
    expect(boutonDe(nommee, 'zone/nature/aucune').presse).toBe(true);
    expect(presser(boutonDe(nommee, 'zone/nature/exterior')).surcouche.zones.find((z) => z.choisi)?.sorte, 'un piège reste une zone, à ciel ouvert').toBe('zone');
    expect(boutonDe(nommee, 'zone/pleine').refus).toBe('La zone occupe déjà toute son aire');

    const pinceau = presser(boutonDe(nommee, 'emprise/remove'));
    expect(boutonDe(pinceau, 'emprise/remove').presse).toBe(true);
    jouer({ geste: 'appui', point: point(2, 2) });
    const decoupee = jouer({ geste: 'relache', point: point(2, 2) });
    expect(decoupee.surcouche.zones.find((z) => z.choisi)?.cases, 'la case retirée de l’emprise').toHaveLength(3);
    const pleine = presser(boutonDe(decoupee, 'zone/pleine'));
    expect(pleine.surcouche.zones.find((z) => z.choisi)?.cases).toHaveLength(4);

    const disque = presser(boutonDe(presser(boutonDe(pleine, 'emprise/finir')), 'zone/forme/disc'));
    expect(boutonDe(disque, 'zone/forme/disc').presse).toBe(true);
    const supprimee = presser(boutonDe(disque, 'zone/supprimer'));
    expect(supprimee.surcouche.zones.some((z) => z.choisi)).toBe(false);
    expect(supprimee.surcouche.poignee).toBeNull();
  });

  it('la zone jouable tracée au rectangle borde la carte en surcouche ; « Toute la carte » ou un tracé de toute la grille l’efface (#4392)', () => {
    const { jouer, presser, posee } = tracee('jouable');
    expect(boutonDe(posee, 'zone/jouable/toute').presse, 'la zone posée : toute la carte ne se joue plus').toBe(false);
    jouer({ geste: 'appui', point: point(1, 1) });
    const posee3 = jouer({ geste: 'relache', point: point(3, 3) });
    expect(posee3.surcouche.zoneJouable, 'le bord du rectangle, sans la case du milieu').toEqual(
      [[1, 1], [2, 1], [3, 1], [1, 2], [3, 2], [1, 3], [2, 3], [3, 3]].map(([x, y]) => ({ x, y, z: 0 })));
    expect(posee3.vue.zones['editeur.options'].map((el) => el.id)).toContain('zone/jouable');
    const toute = presser(boutonDe(posee3, 'zone/jouable/toute'));
    expect([toute.surcouche.zoneJouable, boutonDe(toute, 'zone/jouable/toute').presse]).toEqual([[], true]);
    expect(presser(boutonDe(toute, 'annuler')).surcouche.zoneJouable, 'annuler la rend').toHaveLength(8);
    const { w, h } = paquetDuJeu(campagneDeLEditeur).scenes[0].dimensions;
    jouer({ geste: 'appui', point: point(0, 0) });
    expect(jouer({ geste: 'relache', point: point(w - 1, h - 1) }).surcouche.zoneJouable, 'toute la grille tracée : la zone s’efface').toEqual([]);
  });

  it('un déclencheur joue une fois, ou à chaque entrée ; une zone de repos offre ses lieux et sa qualité ; chacune change de couche', () => {
    const declencheur = tracee('trigger');
    expect(declencheur.posee.surcouche.zones.find((z) => z.choisi)?.sorte).toBe('declencheur');
    expect(boutonDe(declencheur.posee, 'zone/uneFois').presse, 'un déclencheur naît à usage unique').toBe(true);
    const rejouable = declencheur.presser(boutonDe(declencheur.posee, 'zone/uneFois'));
    expect(boutonDe(rejouable, 'zone/uneFois').presse).toBe(false);
    expect(boutonDe(declencheur.presser(boutonDe(rejouable, 'zone/uneFois')), 'zone/uneFois').presse).toBe(true);

    const repos = tracee('rest');
    expect(repos.posee.surcouche.zones.find((z) => z.choisi)).toMatchObject({ sorte: 'repos', nom: 'Zone de repos' });
    const camp = boutonDe(repos.posee, 'zone/lieux/camp').presse;
    const auberge = repos.presser(boutonDe(repos.posee, 'zone/lieux/auberge'));
    expect([boutonDe(auberge, 'zone/lieux/auberge').presse, boutonDe(auberge, 'zone/lieux/camp').presse]).toEqual([true, camp]);
    expect((['pietre', 'normale', 'grande'] as const).map((q) => valeursDeLInspecteur(repos.presser(boutonDe(auberge, `zone/qualite/${q}`)), 'zone/qualite').filter((b) => b.presse).map((b) => b.id)),
      'l’auteur pose chacune des trois qualités (LDB 66 l.5)').toEqual([['zone/qualite/pietre'], ['zone/qualite/normale'], ['zone/qualite/grande']]);

    const etage = repos.presser(boutonDe(repos.presser(boutonDe(auberge, 'couche/ajouter')), 'couche/0'));
    repos.presser(boutonDe(etage, 'outil/select'));
    const reprise = repos.jouer({ geste: 'appui', point: point(2, 2) });
    expect(reprise.surcouche.zones.find((z) => z.choisi)?.sorte, 'la sélection la reprend sur la carte').toBe('repos');
    const montee = repos.presser(boutonDe(reprise, 'zone/couche/1'));
    expect(montee.surcouche.zones.some((z) => z.choisi), 'montée d’une couche, elle quitte la surcouche du rez').toBe(false);
    expect(montee.surcouche.poignee).toBeNull();
    expect(etage.vue.couche).toBe(0);
  });

  it('une zone d’effet change d’identifiant, coupe la ligne de vue, barre le passage ; elle couvre une entrée de fiche, que sa pression retire', () => {
    const { editer, presser, posee } = tracee('effect');
    const inspecteur = (e: Edition) => e.vue.zones['editeur.inspecteur'];
    const identifiee = editer({ type: 'identifier', args: ['fosse-aux-loups'] });
    expect(inspecteur(identifiee).find((el) => el.id === 'identifier')).toMatchObject({ type: 'formulaire', champs: [{ valeur: 'fosse-aux-loups' }] });
    expect(refusDe(() => editer({ type: 'identifier', args: [] })).categorie, 'sans identifiant saisi').toBe('validation');

    const opaque = presser(boutonDe(identifiee, 'zone/blocksLoS'));
    expect(boutonDe(opaque, 'zone/blocksLoS').presse).toBe(true);
    const barree = presser(boutonDe(opaque, 'zone/barriere'));
    expect([boutonDe(barree, 'zone/barriere').presse, boutonDe(presser(boutonDe(barree, 'zone/barriere')), 'zone/barriere').presse]).toEqual([true, false]);
    expect(inspecteur(barree).some((el) => el.id.startsWith('valeur/barriere/deuxSens')), 'barrée, elle offre de retenir aussi qui veut sortir').toBe(true);
    expect(inspecteur(opaque).some((el) => el.id.startsWith('valeur/barriere')), 'ouverte, non').toBe(false);

    expect(inspecteur(posee).find((el) => el.id === 'zone/couvre')).toMatchObject({ type: 'ligne', texte: 'Aucune entrée de fiche couverte.' });
    const offerte = (inspecteur(barree).find((el) => el.id === 'zone/couvre/ajouter') as Choix).valeurs[0];
    const couverte = presser(offerte);
    const id = offerte.id.slice('zone/couvre/ajouter/'.length);
    expect(inspecteur(couverte).find((el) => el.id === `zone/couvre/${id}`)).toMatchObject({ type: 'ligne', texte: `Couvre ${offerte.libelle}` });
    expect((inspecteur(couverte).find((el) => el.id === 'zone/couvre/ajouter') as Choix).valeurs.some((v) => v.id === offerte.id), 'une entrée couverte ne s’offre plus').toBe(false);
    expect(inspecteur(presser(boutonDe(couverte, `zone/couvre/retirer/${id}`))).find((el) => el.id === 'zone/couvre')?.type, 'retirée, la zone n’en couvre aucune').toBe('ligne');
  });

  it('un déclencheur se renomme, sous un nom libre seulement, et couvre une entrée de fiche', () => {
    const { editer, presser, posee } = tracee('trigger');
    const renomme = editer({ type: 'nommer', args: ['arrivee-au-relais'] });
    expect(renomme.surcouche.zones.find((z) => z.choisi)).toMatchObject({ sorte: 'declencheur', nom: 'arrivee-au-relais' });
    const ancien = posee.surcouche.zones.find((z) => z.choisi)!.nom;
    expect(renomme.surcouche.zones.some((z) => z.nom === ancien), 'le déclencheur ne garde pas son ancien nom').toBe(false);
    const couvert = presser((renomme.vue.zones['editeur.inspecteur'].find((el) => el.id === 'zone/couvre/ajouter') as Choix).valeurs[0]);
    expect((couvert.vue.zones['editeur.inspecteur'].find((el) => el.id === 'zone/couvre/retirer') as Choix).valeurs).toHaveLength(1);
  });
});

describe('l’éditeur de carte au poste, la logique (#3606 M3b2)', () => {
  /** Une table ouverte sur la campagne et le dialogue neuf que la zone Logique y ajoute, sélectionné. */
  function ajoute() {
    const { editer } = auPoste(contenuDeLEditeur);
    const jouer = (edition: unknown) => editer({ edition });
    const presser = (b: Bouton) => editer(b.jeu);
    const ouverte = editer({ ouvrir: CAMPAGNE });
    const avant = ouverte.vue.zones['editeur.logique'].find((el) => el.id === 'logique/dialogue') as Ligne;
    const ajoutee = presser(boutonDe(ouverte, 'logique/dialogue/ajouter'));
    return { editer, jouer, presser, ouverte, avant, ajoutee };
  }
  const inspecte = (e: Edition, id: string) => e.vue.zones['editeur.inspecteur'].find((el) => el.id === id);

  it('la zone liste les déclencheurs et les dialogues de la scène, comptés ; « Ajouter un dialogue » le crée sélectionné, son inspecteur à son formulaire', () => {
    const { ouverte, avant, ajoutee } = ajoute();
    const lignes = ouverte.vue.zones['editeur.logique'].filter((el): el is Ligne => el.type === 'ligne');
    expect(lignes.map((el) => el.id)).toEqual(expect.arrayContaining(['logique/declencheur', 'logique/dialogue']));
    expect(lignes.filter((el) => el.texte.startsWith('ecran.')).map((el) => el.id), 'chaque sorte listée a son texte').toEqual([]);
    const n = Number(/\((\d+)\)/.exec(avant.texte)![1]);
    expect((ajoutee.vue.zones['editeur.logique'].find((el) => el.id === 'logique/dialogue') as Ligne).texte).toBe(`Dialogues (${n + 1})`);
    const liste = ajoutee.vue.zones['editeur.logique'].find((el) => el.id === 'logique/dialogue/liste') as Choix;
    const choisi = liste.valeurs.filter((b) => b.presse);
    expect(choisi).toHaveLength(1);
    expect(choisi[0].jeu).toEqual({ edition: { geste: 'selectionner', porteur: { sorte: 'dialogue', id: choisi[0].libelle } } });
    expect(inspecte(ajoutee, 'nommer')).toMatchObject({ type: 'formulaire', champs: [{ valeur: choisi[0].libelle }] });
    expect(inspecte(ajoutee, 'dialogue/noeud/n1')).toMatchObject({ type: 'ligne', texte: '▶ n1' });
    expect(inspecte(ajoutee, 'valeur/nodes/0')).toMatchObject({ type: 'ligne', texte: 'nœuds 1 « n1 »' });
    expect(ajoutee.vue.zones['editeur.inspecteur'].map((el) => el.id).filter((id) => /^valeur\/nodes\/0\/[^/]+$/.test(id)), 'l’identité d’un nœud, clé de sa liste, ne se saisit pas : elle se change par son geste dédié (#4234)').toEqual(['valeur/nodes/0/relu', 'valeur/nodes/0/mensonge', 'valeur/nodes/0/choix', 'valeur/nodes/0/desc', 'valeur/nodes/0/retirer']);
    expect(boutonDe(ajoutee, 'dialogue/supprimer').refus, 'un dialogue que rien ne désigne se retire').toBeNull();
  });

  it('sélectionner un porteur de la liste ouvre son inspecteur ; un déclencheur s’y sélectionne aussi', () => {
    const { presser, ajoutee, editer } = ajoute();
    const id = ((inspecte(ajoutee, 'nommer') as Formulaire).champs[0] as { valeur: string }).valeur;
    const scene = presser(boutonDe(editer({ edition: { geste: 'outil', outil: { mode: 'selection' } } }), 'logique/dialogue/ajouter'));
    expect(inspecte(scene, 'nommer')).not.toMatchObject({ champs: [{ valeur: id }] });
    const reprise = presser(boutonDe(scene, `logique/dialogue/${id}`));
    expect(boutonDe(reprise, `logique/dialogue/${id}`).presse).toBe(true);
    expect(inspecte(reprise, 'nommer')).toMatchObject({ champs: [{ valeur: id }] });
    const declencheurs = reprise.vue.zones['editeur.logique'].find((el) => el.id === 'logique/declencheur/liste') as Choix | undefined;
    if (declencheurs) expect(inspecte(presser(declencheurs.valeurs[0]), 'zone/uneFois')?.type, 'le déclencheur s’inspecte comme sur la carte').toBe('bouton');
  });

  it('un dialogue se renomme ; un nœud ajouté porte son identifiant, se renomme, et le départ le suit', () => {
    const { editer, presser, ajoutee } = ajoute();
    const renomme = editer({ type: 'nommer', args: ['accueil-du-relais'] });
    expect(boutonDe(renomme, 'logique/dialogue/accueil-du-relais').presse).toBe(true);
    const noeud = valeursDeLInspecteur(renomme, 'valeur/nodes/ajouter').find((b) => b.libelle === 'n2')!;
    const deux = presser(noeud);
    expect(inspecte(deux, 'dialogue/noeud/n2')).toMatchObject({ type: 'ligne', texte: 'n2' });
    expect((inspecte(deux, 'identifier/noeud/n2') as Formulaire).champs.map((c) => c.type)).toEqual(['fixe', 'saisieTexte']);
    const depart = presser(valeursDeLInspecteur(deux, 'valeur/start/id').find((b) => b.libelle === 'n2')!);
    expect(inspecte(depart, 'dialogue/noeud/n2')).toMatchObject({ texte: '▶ n2' });
    const renommee = editer({ type: 'identifier', args: ['n2', 'salut'] });
    expect(inspecte(renommee, 'dialogue/noeud/salut')).toMatchObject({ texte: '▶ salut' });
    expect(inspecte(renommee, 'valeur/nodes/1')).toMatchObject({ texte: 'nœuds 2 « salut »' });
    expect(ajoutee.vue.zones['editeur.inspecteur'].some((el) => el.id === 'identifier/noeud/salut')).toBe(false);
  });

  it('chaque réponse d’un nœud porte le formulaire de son identifiant, adressée par son nœud ; le doublon dans le nœud se refuse dit, libre dans un autre (#4234)', () => {
    const { presser, editer } = ajoute();
    const reponse = (e: Edition, noeud: number) => presser(valeursDeLInspecteur(e, `valeur/nodes/${noeud}/choix/ajouter`)[0]);
    const deuxNoeuds = presser(valeursDeLInspecteur(editer({ type: 'nommer', args: ['reponses'] }), 'valeur/nodes/ajouter')[0]);
    const pleines = reponse(reponse(reponse(deuxNoeuds, 0), 0), 1);
    expect((inspecte(pleines, 'identifier/choix/n1/choix-0') as Formulaire).champs.map((c) => [c.type, c.type === 'fixe' ? c.valeur : null])).toEqual([['fixe', 'n1'], ['fixe', 'choix-0'], ['saisieTexte', null]]);
    expect(inspecte(pleines, 'identifier/choix/n2/choix-0')).toMatchObject({ type: 'formulaire', libelle: 'Identifier la réponse « choix-0 »' });
    const renommee = editer({ type: 'identifier', args: ['n1', 'choix-0', 'accepter'] });
    expect(['identifier/choix/n1/accepter', 'identifier/choix/n1/choix-1', 'identifier/choix/n2/choix-0'].map((id) => inspecte(renommee, id)?.type)).toEqual(['formulaire', 'formulaire', 'formulaire']);
    expect(refusDe(() => editer({ type: 'identifier', args: ['n1', 'choix-1', 'accepter'] }))).toMatchObject({ categorie: 'regle', message: 'Identifiant « accepter » déjà porté par la réponse 1' });
    expect(refusDe(() => editer({ type: 'identifier', args: ['n2', 'choix-1', 'x'] })).categorie, 'la réponse d’un autre nœud ne s’adresse pas par celui-ci').toBe('validation');
    const ailleurs = editer({ type: 'identifier', args: ['n2', 'choix-0', 'accepter'] });
    expect(inspecte(ailleurs, 'identifier/choix/n2/accepter')?.type).toBe('formulaire');
  });

  it('un dialogue qu’un personnage désigne ne se supprime pas, la raison dite ; désigné ailleurs, il se supprime', () => {
    const { editer, jouer, presser, ajoutee } = ajoute();
    const id = ((inspecte(ajoutee, 'nommer') as Formulaire).champs[0] as { valeur: string }).valeur;
    const outil = presser(boutonDe(ajoutee, 'outil/personnage'));
    presser(valeursDe(outil, 'fiches')[0]);
    jouer({ geste: 'appui', point: point(1, 1) });
    const pose = jouer({ geste: 'relache', point: point(1, 1) });
    const offre = pose.vue.zones['editeur.inspecteur'].find((el) => el.id.startsWith('valeur/dialogueId') && el.type !== 'ligne') as Choix;
    const designe = presser(offre.valeurs.find((b) => b.libelle === id)!);
    const dialogue = presser(boutonDe(designe, `logique/dialogue/${id}`));
    const refus = boutonDe(dialogue, 'dialogue/supprimer').refus;
    expect(refus, 'la raison du retrait refusé').toMatch(/\S/);
    expect(refusDe(() => editer(boutonDe(dialogue, 'dialogue/supprimer').jeu))).toMatchObject({ categorie: 'regle', message: refus });
    const libre = presser(boutonDe(dialogue, 'annuler'));
    const retenu = presser(boutonDe(libre, `logique/dialogue/${id}`));
    expect(boutonDe(retenu, 'dialogue/supprimer').refus, 'plus désigné, il se retire').toBeNull();
    const supprime = presser(boutonDe(retenu, 'dialogue/supprimer'));
    expect((supprime.vue.zones['editeur.logique'].find((el) => el.id === 'logique/dialogue/liste') as Choix | undefined)?.valeurs.some((b) => b.libelle === id) ?? false).toBe(false);
  });
});

describe('l’éditeur de carte au poste, la rencontre (#3606 M4c)', () => {
  /** Une table ouverte sur la campagne, sa première scène éditée. */
  function ouverte() {
    const { editer } = auPoste(contenuDeLEditeur);
    const jouer = (edition: unknown) => editer({ edition });
    const presser = (b: Bouton) => editer(b.jeu);
    return { editer, jouer, presser, e: editer({ ouvrir: CAMPAGNE }) };
  }
  const inspecte = (e: Edition, id: string) => e.vue.zones['editeur.inspecteur'].find((el) => el.id === id);
  /** Les ids des éléments de l'inspecteur, et des valeurs de ses choix, sous `prefixe`. */
  const idsSous = (e: Edition, prefixe: string) => e.vue.zones['editeur.inspecteur']
    .flatMap((el) => (el.type === 'choix' || el.type === 'liste' ? [el.id, ...el.valeurs.map((v) => v.id)] : [el.id])).filter((id) => id.startsWith(prefixe));

  it('« Ajouter une rencontre » la crée sélectionnée, son inspecteur à son formulaire ; un personnage s’y enrôle à son inspecteur, et la liste des membres n’écrit que leur monture et leurs effets à l’ouverture', () => {
    const { jouer, presser, e } = ouverte();
    const ajoutee = presser(boutonDe(e, 'logique/rencontre/ajouter'));
    const choisi = (ajoutee.vue.zones['editeur.logique'].find((el) => el.id === 'logique/rencontre/liste') as Choix).valeurs.filter((b) => b.presse);
    expect(choisi.map((b) => b.jeu)).toEqual([{ edition: { geste: 'selectionner', porteur: { sorte: 'rencontre', id: choisi[0].libelle } } }]);
    const id = choisi[0].libelle;
    expect(inspecte(ajoutee, 'nommer')).toMatchObject({ type: 'formulaire', refus: null, champs: [{ valeur: id }] });
    expect(inspecte(ajoutee, 'rencontre/membres')).toMatchObject({ type: 'ligne', texte: 'Membres (0) — un personnage s’enrôle à son inspecteur' });
    expect(boutonDe(ajoutee, 'rencontre/supprimer').refus, 'une rencontre que rien ne désigne se retire').toBeNull();
    presser(valeursDe(presser(boutonDe(ajoutee, 'outil/personnage')), 'fiches')[0]);
    jouer({ geste: 'appui', point: point(1, 1) });
    const pose = jouer({ geste: 'relache', point: point(1, 1) });
    const enrole = presser(valeursDeLInspecteur(pose, `rencontre/${id}`).find((b) => b.id === `rencontre/${id}/enrole`)!);
    const inspectee = presser(boutonDe(enrole, `logique/rencontre/${id}`));
    const membres = inspectee.vue.zones['editeur.inspecteur'].filter((el): el is Ligne => el.id.startsWith('rencontre/membre'));
    expect(membres.map((l) => l.texte)).toEqual(['Membres (1) — un personnage s’enrôle à son inspecteur', expect.stringMatching(/ — Ennemi$/)]);
    expect(idsSous(inspectee, 'valeur/members')).toEqual(['valeur/members', 'valeur/members/0', 'valeur/members/0/mount', 'valeur/members/0/mount/false', 'valeur/members/0/mount/true', 'valeur/members/0/mount/aucune', 'valeur/members/0/ops/ajouter']);
  });

  it('une rencontre renommée l’est dans le « Démarrer un combat » du déclencheur qui la lance', () => {
    const { editer, presser, e } = ouverte();
    presser(boutonDe(e, 'logique/rencontre/rencontre-de-l-editeur'));
    const renommee = editer({ type: 'nommer', args: ['enc-cour'] });
    expect(boutonDe(renommee, 'logique/rencontre/enc-cour').presse).toBe(true);
    const declencheur = presser(boutonDe(renommee, 'logique/declencheur/combat-de-l-editeur'));
    const lance = declencheur.vue.zones['editeur.inspecteur'].flatMap((el) => (el.type === 'choix' || el.type === 'liste') && el.id.endsWith('/encounter/id') ? el.valeurs.filter((v) => v.presse).map((v) => v.libelle) : []);
    expect(lance).toEqual(['enc-cour']);
  });

  it('une rencontre qu’une embuscade de route lance se renomme, à cette embuscade aussi ; la supprimer reste refusé, la route dite à l’auteur', () => {
    const { editer, presser, e } = ouverte();
    const choisie = presser(boutonDe(e, 'logique/rencontre/rencontre-de-l-editeur'));
    expect((inspecte(choisie, 'nommer') as Formulaire).refus).toBeNull();
    const renommee = editer({ type: 'nommer', args: ['enc-bois'] });
    expect(boutonDe(renommee, 'logique/rencontre/enc-bois').presse).toBe(true);
    const supprimer = boutonDe(renommee, 'rencontre/supprimer');
    expect([supprimer.refus?.includes('« enc-bois »'), supprimer.refus?.includes('« route-a-c »')]).toEqual([true, true]);
    expect(refusDe(() => editer(supprimer.jeu))).toEqual(expect.objectContaining({ categorie: 'regle', message: supprimer.refus }));
  });

  /** La rencontre `enc` d'une scène à deux zones, choisie : les gestes de son objectif, et l'objectif enregistré. */
  function objectifOuvert() {
    const zone = (id: string, x: number) => ({ id, label: id, area: { kind: 'rect', x, y: 1, w: 1, h: 1 } });
    const scene = { ...emptyScene('buts', 6, 6), encounters: [{ id: 'enc' }], effectZones: [zone('puits', 1), zone('porche', 3)] };
    const { editer } = auPoste();
    let e = editer({ ouvrir: paquetDeTest.id, projet: { ...paquetDeTest, scenes: [scene, ...paquetDeTest.scenes] } });
    const presser = (b: Bouton) => { e = editer(b.jeu); };
    const options = (champ: string) => valeursDeLInspecteur(e, `valeur/victoryCondition/${champ}`);
    const choisir = (champ: string, libelle: string) => presser(options(champ).find((b) => b.libelle === libelle)!);
    const saisir = (champ: string, valeur: number) => {
      const [porteur, chemin] = (inspecte(e, `valeur/victoryCondition/${champ}`) as Formulaire).champs.map((c) => (c.type === 'fixe' ? c.valeur : undefined));
      e = editer({ type: 'valeur', args: [porteur, chemin, valeur] });
    };
    const objectif = () => (JSON.parse(editer(boutonDe(e, 'enregistrer').jeu).depot!.texte) as { scenes: Scene[] }).scenes[0].encounters[0].victoryCondition;

    presser(boutonDe(e, 'logique/rencontre/enc'));
    return { presser, options, choisir, saisir, objectif, dansLInspecteur: (champ: string) => boutonDe(e, `valeur/victoryCondition/${champ}`) };
  }

  it('chaque arrivée d’un objectif se saisit, son camp compris (MyEdO/game#5215)', () => {
    const { presser, options, choisir, saisir, objectif, dansLInspecteur } = objectifOuvert();
    choisir('type', 'Atteindre une zone');
    for (let n = 0; n < 2; n++) presser(dansLInspecteur('arrivees/ajouter'));
    choisir('arrivees/1/camp', 'les ennemis');
    saisir('arrivees/1/rect/x', 4);
    saisir('arrivees/1/count', 2);
    presser(options('arrivees/1/avecLObjet').find((b) => b.id.endsWith('/true'))!);
    expect(objectif()).toEqual({ type: 'reachZone', arrivees: [
      { camp: 'groupe', rect: { x: 0, y: 0, w: 1, h: 1 }, count: 1 }, { camp: 'ennemis', rect: { x: 4, y: 0, w: 1, h: 1 }, count: 2, avecLObjet: true },
    ] });
  });

  it('les zones de la scène à tenir, le Round et le camp d’une égalité se saisissent (MyEdO/game#5215)', () => {
    const { choisir, saisir, objectif } = objectifOuvert();
    choisir('type', 'Tenir des zones');
    choisir('zones/ajouter', 'porche');
    choisir('zones/ajouter', 'puits');
    saisir('auRound', 6);
    choisir('egalite', 'les ennemis');
    expect(objectif()).toEqual({ type: 'tenirLesZones', zones: ['porche', 'puits'], auRound: 6, egalite: 'ennemis' });
  });

  it('la cible d’un objectif « seuil de dommage » se choisit parmi les membres ; la monture chevauchée, parmi les seules montures', () => {
    const { presser, e } = ouverte();
    const choisie = presser(boutonDe(e, 'logique/rencontre/rencontre-de-l-editeur'));
    const membres = idsSous(choisie, 'rencontre/membre/').map((id) => id.slice('rencontre/membre/'.length));
    expect(membres).toEqual(['membre-de-l-editeur-1', 'membre-de-l-editeur-2']);
    const seuil = presser(valeursDeLInspecteur(choisie, 'valeur/victoryCondition/type').find((b) => b.libelle === 'Sortie à seuil de dommage')!);
    expect(valeursDeLInspecteur(seuil, 'valeur/victoryCondition/targetId/ajouter').map((b) => b.libelle)).toEqual(membres);
    const monture = presser(boutonDe(choisie, 'valeur/members/1/mount/true'));
    expect(inspecte(monture, `rencontre/membre/${membres[1]}`)).toMatchObject({ texte: expect.stringMatching(/ — Ennemi, monture$/) });
    expect(valeursDeLInspecteur(monture, 'valeur/members/0/ridesEntityId/ajouter').map((b) => b.libelle)).toEqual([membres[1]]);
  });
});

describe('l’éditeur de carte au poste, la carte du monde (#3606 M5)', () => {
  it('le menu Fichier ouvre la carte du monde, son inspecteur au formulaire de la carte, sans cran ; il rend la scène, à son inspecteur', () => {
    const { editer } = auPoste(contenuDeLEditeur);
    const presser = (b: Bouton) => editer(b.jeu);
    const e = editer({ ouvrir: CAMPAGNE });
    expect(boutonDe(e, 'document/scene').presse).toBe(true);
    const carte = presser(boutonDe(e, 'document/carte'));
    const ids = (x: Edition) => x.vue.zones['editeur.inspecteur'].map((el) => el.id);
    expect([boutonDe(carte, 'document/carte').presse, boutonDe(carte, 'annuler').refus !== null]).toEqual([true, true]);
    expect(ids(carte).filter((id) => /^valeur\/[^/]+(\/ajouter)?$/.test(id))).toEqual(['valeur/label', 'valeur/params/ajouter', 'valeur/echelle', 'valeur/depart/ajouter', 'valeur/enceinteBatie/ajouter', 'valeur/activeAxes/ajouter']);
    const scene = presser(boutonDe(carte, 'document/scene'));
    expect([boutonDe(scene, 'document/scene').presse, ids(scene)]).toEqual([true, ids(e)]);
  });

  it('le menu Fichier ouvre les réglages sur un projet sans carte du monde', () => {
    const { editer } = auPoste(contenuDeLEditeur);
    const { worldMap: _carte, ...projet } = paquetDeTest;
    const scene = editer({ ouvrir: projet.id, projet: projet });
    const bouton = scene.vue.zones['editeur.fichier'].find(({ id }) => id === 'document/projet');
    expect(bouton).toMatchObject({ libelle: 'Réglages du projet', presse: false });
    const reglages = editer(bouton!.jeu);
    expect(boutonDe(reglages, 'document/projet').presse).toBe(true);
    expect(boutonDe(reglages, 'annuler').refus).not.toBeNull();
    expect(reglages.vue.zones['editeur.carte']).toEqual([]);
    expect(reglages.vue.zones['editeur.inspecteur'].map(({ id }) => id).filter((id) => /^valeur\/[^/]+(\/ajouter)?$/.test(id))).toEqual(['valeur/activeAxes/ajouter']);
  });

  /** Le geste du pointeur au point `(u, v)` du cadre du plan de la carte (`UNITES_DU_PLAN_DE_CARTE`). */
  const surLePlan = (geste: 'appui' | 'glisse' | 'relache', u: number, v: number) =>
    ({ edition: { geste, point: { case: { x: Math.floor(u * 100), y: Math.floor(v * 100) }, f: { x: u * 100, y: v * 100 } } } });
  const planDe = (x: Edition) => x.vue.zones['editeur.carte'][0] as Plan;
  const choisi = (x: Edition) => planDe(x).points.find((p) => p.ton === 'alerte')?.id;

  it('la carte ouverte montre son plan, ses outils, ses lieux et ses routes à la zone Logique, les zones de la scène vides ; l’outil Lieu pose un lieu au point appuyé', () => {
    const { editer } = auPoste(contenuDeLEditeur);
    const presser = (b: Bouton) => editer(b.jeu);
    const e = editer({ ouvrir: CAMPAGNE });
    const logique = (x: Edition) => x.vue.zones['editeur.logique'].map((el) => el.id);
    expect([e.vue.zones['editeur.carte'], logique(e).filter((id) => /^logique\/(lieu|route)/.test(id))]).toEqual([[], []]);
    const carte = presser(boutonDe(e, 'document/carte'));
    const z = carte.vue.zones;
    expect([z['editeur.scenes'], z['editeur.options'], z['editeur.couches'], z['editeur.presse'], z['editeur.pointee']]).toEqual([[], [], [], [], []]);
    expect((z['editeur.outils'][0] as Choix).valeurs.map((b) => [b.id, b.presse])).toEqual([['outil/select', true], ['outil/lieu', false], ['outil/chemin', false], ['outil/motif', false], ['outil/etendue', false], ['outil/trace', false], ['outil/region', false]]);
    expect(logique(carte).filter((id) => !/^logique\/(lieu|route|pose|etendue|trace|region)/.test(id)), 'la logique de la scène ne s’y liste pas').toEqual([]);
    const lieux = (z['editeur.logique'].find((el) => el.id === 'logique/lieu/liste') as Choix).valeurs.map((b) => b.libelle);
    const plan = planDe(carte);
    expect([plan.id, plan.unites], 'le plan publie les unités de son pointeur').toEqual(['carte/plan', UNITES_DU_PLAN_DE_CARTE]);
    expect(plan.points.map((p) => p.id), 'chaque lieu de la liste est un point du plan').toEqual(lieux);
    expect(plan.traits.every((tr) => lieux.includes(tr.de) && lieux.includes(tr.vers))).toBe(true);
    const lieu = presser(boutonDe(carte, 'outil/lieu'));
    const pose = editer(surLePlan('appui', 0.85, 0.15));
    const neuf = choisi(pose)!;
    expect([lieux.includes(neuf), planDe(pose).points.find((p) => p.id === neuf)]).toEqual([false, { type: 'point', id: neuf, nom: expect.any(String), x: 0.85, y: 0.15, ton: 'alerte', elements: [] }]);
    expect([boutonDe(lieu, 'outil/lieu').presse, boutonDe(pose, 'annuler').refus]).toEqual([true, null]);
  });

  it('à l’outil Chemin, la route tirée se montre au plan jusqu’au pointeur puis se pose sur le lieu relâché ; son sens s’oriente à l’inspecteur ; « Relier à » la double depuis un lieu ; sans sélection, la carte se retire du projet', () => {
    const { editer } = auPoste(contenuDeLEditeur);
    const presser = (b: Bouton) => editer(b.jeu);
    const pointer = (geste: 'appui' | 'glisse' | 'relache', u: number, v: number) => editer(surLePlan(geste, u, v));
    const carte = presser(boutonDe(editer({ ouvrir: CAMPAGNE }), 'document/carte'));
    presser(boutonDe(carte, 'outil/lieu'));
    pointer('appui', 0.85, 0.15);
    const neuf = choisi(pointer('relache', 0.85, 0.15))!;
    const depart = planDe(carte).points[0];
    presser(boutonDe(carte, 'outil/chemin'));
    pointer('appui', depart.x, depart.y);
    const tiree = pointer('glisse', 0.7, 0.2);
    expect([planDe(tiree).points.find((p) => p.id === 'brouillon/route'), planDe(tiree).traits.find((tr) => tr.id === 'brouillon/route')])
      .toEqual([{ type: 'point', id: 'brouillon/route', nom: '', x: 0.7, y: 0.2, ton: 'neutre', elements: [] }, { id: 'brouillon/route', de: depart.id, vers: 'brouillon/route', ton: 'reussite', trace: [{ x: depart.x, y: depart.y }, { x: 0.7, y: 0.2 }] }]);
    const posee = pointer('relache', 0.85, 0.15);
    const route = planDe(posee).traits.find((tr) => tr.ton === 'reussite')!;
    expect([route.de, route.vers, planDe(posee).points.some((p) => p.id === 'brouillon/route')]).toEqual([depart.id, neuf, false]);
    expect(valeursDeLInspecteur(posee, 'route/sens').map((b) => [b.id, b.presse])).toEqual([['route/sens/deux', true], [`route/sens/${depart.id}`, false], [`route/sens/${neuf}`, false]]);
    const orientee = presser(boutonDe(posee, `route/sens/${neuf}`));
    expect(valeursDeLInspecteur(orientee, 'route/sens').find((b) => b.presse)?.id).toBe(`route/sens/${neuf}`);
    const depuis = presser(boutonDe(orientee, `logique/lieu/${depart.id}`));
    const retour = presser(boutonDe(depuis, `logique/route/ajouter/${neuf}`));
    expect(planDe(retour).traits.filter((tr) => [tr.de, tr.vers].sort().join() === [depart.id, neuf].sort().join())).toHaveLength(2);
    const sans = presser(boutonDe(retour, 'route/supprimer'));
    expect(sans.vue.zones['editeur.inspecteur'].map((el) => el.id).filter((id) => id.endsWith('/supprimer') || id.endsWith('/retirer'))).toEqual(['carte/retirer']);
    const identifiee = editer({ type: 'identifier', args: ['reikland'] });
    expect(identifiee.vue.zones['editeur.inspecteur'].find((el) => el.id === 'identifier'), 'la carte s’identifie à son inspecteur').toMatchObject({ type: 'formulaire', champs: [{ valeur: 'reikland' }] });
    const retiree = presser(boutonDe(identifiee, 'carte/retirer'));
    expect([boutonDe(retiree, 'document/scene').presse, retiree.vue.zones['editeur.carte']]).toEqual([true, []]);
  });

  it('à l’outil Chemin, la route tirée entre deux lieux de même nom se pose, choisie, son inspecteur rendu', () => {
    const { editer } = auPoste(contenuDeLEditeur);
    const presser = (b: Bouton) => editer(b.jeu);
    const pointer = (geste: 'appui' | 'glisse' | 'relache', u: number, v: number) => editer(surLePlan(geste, u, v));
    const carte = presser(boutonDe(editer({ ouvrir: CAMPAGNE }), 'document/carte'));
    presser(boutonDe(carte, 'outil/lieu'));
    pointer('appui', 0.9, 0.9);
    const premier = planDe(pointer('relache', 0.9, 0.9)).points.find((p) => p.ton === 'alerte')!;
    const ajoute = presser(boutonDe(carte, 'logique/lieu/ajouter'));
    const second = planDe(ajoute).points.find((p) => p.ton === 'alerte')!;
    expect([second.id !== premier.id, second.nom], 'deux lieux neufs, de même nom').toEqual([true, premier.nom]);
    presser(boutonDe(ajoute, 'outil/select'));
    pointer('appui', premier.x, premier.y);
    pointer('glisse', 0.5, 0.5);
    pointer('relache', 0.1, 0.1);
    const rendu = presser(boutonDe(ajoute, 'annuler'));
    expect(planDe(rendu).points.find((p) => p.id === premier.id)).toMatchObject({ x: premier.x, y: premier.y });
    presser(boutonDe(ajoute, 'outil/chemin'));
    pointer('appui', premier.x, premier.y);
    for (const t of [1 / 3, 2 / 3, 1]) pointer('glisse', premier.x + t * (second.x - premier.x), premier.y + t * (second.y - premier.y));
    const posee = pointer('relache', second.x, second.y);
    const route = planDe(posee).traits.find((tr) => tr.ton === 'reussite');
    expect([route?.de, route?.vers]).toEqual([premier.id, second.id]);
    expect(valeursDeLInspecteur(posee, 'route/sens').map((b) => b.id)).toEqual(['route/sens/deux', `route/sens/${premier.id}`, `route/sens/${second.id}`]);
  });

  it('à l’outil Étendue, ses options sont les motifs d’une zone, son esquisse se montre au plan jusqu’à sa fermeture sur le premier sommet, puis la zone au décor du plan (#5630)', () => {
    const { editer } = auPoste(contenuDeLEditeur);
    const presser = (b: Bouton) => editer(b.jeu);
    const cliquer = (u: number, v: number) => { editer(surLePlan('appui', u, v)); return editer(surLePlan('relache', u, v)); };
    const carte = presser(boutonDe(editer({ ouvrir: CAMPAGNE }), 'document/carte'));
    const etendue = presser(boutonDe(carte, 'outil/etendue'));
    const motifs = (etendue.vue.zones['editeur.options'][0] as Choix).valeurs;
    expect(motifs.map((b) => b.id)).toEqual(MOTIFS_DES_OUTILS.etendue.options.map((m) => `motif/${m}`));
    const lac = motifs.find((b) => NATURE_DES_MOTIFS[b.id.slice('motif/'.length) as IdDeMotif] === 'aplat')!;
    presser(lac);
    cliquer(0.2, 0.6);
    const esquissee = cliquer(0.5, 0.6);
    expect(planDe(esquissee).esquisse).toEqual({ outil: 'etendue', motif: lac.id.slice('motif/'.length), points: [{ x: 0.2, y: 0.6 }, { x: 0.5, y: 0.6 }] });
    cliquer(0.35, 0.9);
    const fermee = cliquer(0.2, 0.6);
    expect([planDe(fermee).esquisse, planDe(fermee).decor.fragments.length - planDe(carte).decor.fragments.length]).toEqual([null, 1]);
  });

  it('l’élément du décor sélectionné se surligne au plan, en fragment `<path>` au cadre ; désélectionné, plus rien (#5630)', () => {
    const { editer } = auPoste(contenuDeLEditeur);
    const presser = (b: Bouton) => editer(b.jeu);
    const cliquer = (u: number, v: number) => { editer(surLePlan('appui', u, v)); return editer(surLePlan('relache', u, v)); };
    const carte = presser(boutonDe(editer({ ouvrir: CAMPAGNE }), 'document/carte'));
    expect(planDe(carte).surligne).toBeNull();
    presser(boutonDe(carte, 'outil/etendue'));
    for (const [u, v] of [[0.2, 0.6], [0.5, 0.6], [0.35, 0.9]]) cliquer(u, v);
    const fermee = cliquer(0.2, 0.6);
    expect(planDe(fermee).surligne).toMatch(/^<path d="M[^"]+Z" fill="none" stroke="var\(--or-eclat\)"/);
    presser(boutonDe(fermee, 'outil/select'));
    const deselectionnee = cliquer(0.97, 0.05);
    expect([planDe(deselectionnee).surligne, planDe(deselectionnee).points.some((p) => p.ton !== 'neutre')]).toEqual([null, false]);
    expect(planDe(cliquer(0.35, 0.7)).surligne).toBe(planDe(fermee).surligne);
  });

  it('la région sélectionnée se surligne au plan, sur sa zone (MyEdO/game#5490)', () => {
    const { editer } = auPoste(contenuDeLEditeur);
    const presser = (b: Bouton) => editer(b.jeu);
    const cliquer = (u: number, v: number) => { editer(surLePlan('appui', u, v)); return editer(surLePlan('relache', u, v)); };
    const carte = presser(boutonDe(editer({ ouvrir: CAMPAGNE }), 'document/carte'));
    presser(boutonDe(carte, 'outil/region'));
    for (const [u, v] of [[0.2, 0.6], [0.5, 0.6], [0.35, 0.9]]) cliquer(u, v);
    const tracee = cliquer(0.2, 0.6);
    const zone = /^<path d="([^"]+)"/.exec(planDe(tracee).decor.fragments.find((f) => f.includes('var(--carte-encre)') && f.includes('fill="none"'))!)![1];
    expect(planDe(tracee).surligne).toMatch(/^<path d="[^"]+" fill="none" stroke="var\(--or-eclat\)"/);
    expect(planDe(tracee).surligne).toContain(`d="${zone}"`);
  });

  it('une pose qu’un lieu glissé recouvre, que l’appui au plan ne désigne plus, se choisit à la zone Logique, s’inspecte et se supprime (#5630)', () => {
    const { editer } = auPoste(contenuDeLEditeur);
    const presser = (b: Bouton) => editer(b.jeu);
    const pointer = (geste: 'appui' | 'glisse' | 'relache', u: number, v: number) => editer(surLePlan(geste, u, v));
    const poses = (x: Edition) => (x.vue.zones['editeur.logique'].find((el) => el.id === 'logique/pose/liste') as Choix | undefined)?.valeurs ?? [];
    const carte = presser(boutonDe(editer({ ouvrir: CAMPAGNE }), 'document/carte'));
    const lieu = planDe(carte).points[0];
    presser(valeursDe(presser(boutonDe(carte, 'outil/motif')), 'motifs')[0]);
    pointer('appui', 0.9, 0.9);
    const posee = pointer('relache', 0.9, 0.9);
    const [pose] = poses(posee).filter((b) => b.presse);
    expect(posee.vue.zones['editeur.logique'].find((el) => el.id === 'logique/pose')).toMatchObject({ texte: 'Poses (1)' });
    presser(boutonDe(posee, 'outil/select'));
    pointer('appui', lieu.x, lieu.y);
    pointer('glisse', 0.9, 0.9);
    pointer('relache', 0.9, 0.9);
    pointer('appui', 0.9, 0.9);
    const recouverte = pointer('relache', 0.9, 0.9);
    expect([choisi(recouverte), poses(recouverte).some((b) => b.presse)], 'l’appui sur la pose désigne le lieu qui la recouvre').toEqual([lieu.id, false]);
    const choisie = presser(boutonDe(recouverte, pose.id));
    expect([boutonDe(choisie, pose.id).presse, choisie.vue.zones['editeur.inspecteur'].map((el) => el.id)]).toEqual([true, expect.arrayContaining(['valeur/motif', 'pose/supprimer'])]);
    const supprimee = presser(boutonDe(choisie, 'pose/supprimer'));
    expect([poses(supprimee), planDe(supprimee).decor.poses.length - planDe(carte).decor.poses.length]).toEqual([[], 0]);
  });

  it('« Plan du lieu » montre au plan les points d’intérêt du lieu, aux outils du plan : Épingler en pose un au point, le glissé le déplace, « Retirer le point d’intérêt » l’ôte ; le refermer rend la carte', () => {
    const { editer } = auPoste(contenuDeLEditeur);
    const presser = (b: Bouton) => editer(b.jeu);
    const pointer = (geste: 'appui' | 'glisse' | 'relache', u: number, v: number) => editer(surLePlan(geste, u, v));
    const carte = presser(boutonDe(editer({ ouvrir: CAMPAGNE }), 'document/carte'));
    const lieu = planDe(carte).points[0].id;
    const choisi = presser(boutonDe(carte, `logique/lieu/${lieu}`));
    expect([boutonDe(choisi, 'lieu/plan').presse, choisi.vue.zones['editeur.inspecteur'].some((el) => el.id === 'lieu/poi/retirer')]).toEqual([false, false]);
    const ouvert = presser(boutonDe(choisi, 'lieu/plan'));
    expect([planDe(ouvert).id, planDe(ouvert).unites, planDe(ouvert).decor, boutonDe(ouvert, 'lieu/plan').presse, boutonDe(ouvert, 'lieu/poi/retirer').refus !== null])
      .toEqual(['lieu/plan', UNITES_DU_PLAN_DE_CARTE, { fragments: [], poses: [] }, true, true]);
    expect((ouvert.vue.zones['editeur.outils'][0] as Choix).valeurs.map((b) => [b.id, b.presse])).toEqual([['outil/select', true], ['outil/epingler', false]]);
    const avant = planDe(ouvert).points.length;
    presser(boutonDe(ouvert, 'outil/epingler'));
    const pose = pointer('appui', 0.3, 0.4);
    const neuf = planDe(pose).points.find((p) => p.ton === 'alerte')!;
    expect([planDe(pose).points.length, neuf.x, neuf.y, boutonDe(pose, 'lieu/poi/retirer').refus]).toEqual([avant + 1, 0.3, 0.4, null]);
    pointer('relache', 0.3, 0.4);
    presser(boutonDe(pose, 'outil/select'));
    pointer('appui', 0.3, 0.4);
    pointer('glisse', 0.55, 0.6);
    const glisse = pointer('relache', 0.55, 0.6);
    expect(planDe(glisse).points.find((p) => p.id === neuf.id)).toEqual({ ...neuf, x: 0.55, y: 0.6 });
    const retire = presser(boutonDe(glisse, 'lieu/poi/retirer'));
    expect(planDe(retire).points.map((p) => p.id)).toEqual(planDe(ouvert).points.map((p) => p.id));
    const annule = presser(boutonDe(retire, 'annuler'));
    expect([planDe(annule).id, planDe(annule).points.some((p) => p.id === neuf.id), boutonDe(annule, 'lieu/plan').presse], '« Annuler » au plan du lieu le garde ouvert, son lieu à l’inspecteur').toEqual(['lieu/plan', true, true]);
    const ferme = presser(boutonDe(annule, 'lieu/plan'));
    expect([planDe(ferme).id, boutonDe(ferme, 'lieu/plan').presse]).toEqual(['carte/plan', false]);
  });

  it('un billet se pose au clic sur un mode payant de la route : son prix par classe, son départ parmi ses extrémités, sa suite parmi les autres routes du mode, son vendeur parmi les PNJ (#3606 L6)', () => {
    const { editer } = auPoste(contenuDeLEditeur);
    const presser = (b: Bouton) => editer(b.jeu);
    const ecrire = (chemin: (string | number)[], valeur: unknown) => editer({ type: 'valeur', args: [{ sorte: 'route', id: 'route-a-c' }, chemin, valeur] });
    const ids = (x: Edition) => x.vue.zones['editeur.inspecteur'].map((el) => el.id);
    const narratif = presser(boutonDe(editer({ ouvrir: CAMPAGNE }), 'document/narratif'));
    const carte = presser(boutonDe(presser(boutonDe(narratif, 'logique/presetsPnj/ajouter')), 'document/carte'));
    const diligence = (x: Edition) => presser(valeursDeLInspecteur(x, 'valeur/modes/ajouter').find((b) => b.libelle === 'Diligence')!);
    const route = presser(boutonDe(carte, 'logique/route/route-a-c'));
    expect(ids(route).filter((id) => id.startsWith('valeur/billets')), 'à pied seulement, aucun billet ne s’offre').toEqual([]);
    const modes = [{ id: 'monture', label: 'En selle' }, { id: 'mer', label: 'En mer' }, ...vehicles];
    expect(valeursDeLInspecteur(route, 'valeur/modes/ajouter').map((b) => [b.id, b.libelle]), 'les modes s’ajoutent parmi ceux qu’elle n’offre pas')
      .toEqual(modes.map(({ id, label }) => [`valeur/modes/ajouter/${JSON.stringify(id)}`, label]));
    const deuxModes = diligence(route);
    const billets = presser(boutonDe(deuxModes, 'valeur/billets/ajouter'));
    expect(ids(billets).filter((id) => /^valeur\/billets\/[^/]+\/ajouter$/.test(id)), 'seul le mode payant s’offre').toEqual(['valeur/billets/diligence/ajouter']);
    const billet = presser(boutonDe(billets, 'valeur/billets/diligence/ajouter'));
    expect(ids(billet).filter((id) => /^valeur\/billets\/diligence\/price\//.test(id))).toEqual(['valeur/billets/diligence/price/interieur', 'valeur/billets/diligence/price/exterieur']);
    const prix = ecrire(['billets', 'diligence', 'price', 'interieur'], 30);
    const departs = valeursDeLInspecteur(prix, 'valeur/billets/diligence/depuis/ajouter');
    expect(departs.map((b) => b.libelle)).toEqual(['Lieu A', 'Lieu C']);
    const depuis = presser(departs[0]);
    const suites = valeursDeLInspecteur(depuis, 'valeur/billets/diligence/suite/ajouter');
    expect(suites.map((b) => b.id), 'les autres routes du mode seules').toEqual([`valeur/billets/diligence/suite/ajouter/${JSON.stringify('route-a-b')}`]);
    const suite = presser(suites[0]);
    const vendu = presser(boutonDe(suite, 'valeur/billets/diligence/marchandage/ajouter'));
    const vendeurs = valeursDeLInspecteur(vendu, 'valeur/billets/diligence/marchandage/presetId');
    expect(vendeurs, 'chaque PNJ du narratif, l’ajouté compris').toHaveLength(paquetDeTest.narratif.presetsPnj.length + 1);
    const fini = presser(vendeurs[0]);
    const champ = (id: string) => fini.vue.zones['editeur.inspecteur'].find((el) => el.id === id);
    expect([
      (champ('valeur/billets/diligence/price/interieur') as Formulaire).champs[2],
      valeursDeLInspecteur(fini, 'valeur/billets/diligence/depuis/id').find((b) => b.presse)?.libelle,
      valeursDeLInspecteur(fini, 'valeur/billets/diligence/suite/0').find((b) => b.presse)?.id,
      valeursDeLInspecteur(fini, 'valeur/billets/diligence/marchandage/presetId').find((b) => b.presse)?.id,
    ]).toEqual([expect.objectContaining({ valeur: 30 }), 'Lieu A', `valeur/billets/diligence/suite/0/${JSON.stringify('route-a-b')}`, vendeurs[0].id]);
    expect(refusDe(() => editer({ type: 'valeur', args: [{ sorte: 'route', id: 'route-a-c' }, ['modes'], ['pied']] })).categorie, 'le mode qui porte le billet ne se retire pas').toBe('validation');
  });

  it('sur la carte sans sélection, les axes actifs du projet s’ajoutent parmi ceux du catalogue, et se retirent', () => {
    const { editer } = auPoste(contenuDeLEditeur);
    const presser = (b: Bouton) => editer(b.jeu);
    const carte = presser(boutonDe(editer({ ouvrir: CAMPAGNE }), 'document/carte'));
    const offerts = valeursDeLInspecteur(carte, 'valeur/activeAxes/ajouter');
    expect(offerts.map((b) => b.libelle)).toContain('Mêlée');
    const ajoute = presser(offerts.find((b) => b.libelle === 'Mêlée')!);
    const retirer = ajoute.vue.zones['editeur.inspecteur'].flatMap((el) => (el.type === 'bouton' && el.id.startsWith('valeur/activeAxes/') && el.id.endsWith('/retirer') ? [el] : []));
    expect(retirer).toHaveLength(1);
    const retire = presser(retirer[0]);
    expect(valeursDeLInspecteur(retire, 'valeur/activeAxes/ajouter').map((b) => b.libelle)).toEqual(offerts.map((b) => b.libelle));
  });
});
