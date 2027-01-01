/** L’éditeur de carte au poste : l’inspecteur, la création, la vocation et la liste. */
import { describe, expect, it } from 'vitest';
import { auPoste, refusDe, type Edition } from './auPoste.testkit';
import { type Scene, typesDeNavire } from '../noyau/index';
import paquetDeTest from '../scenes/fixtures/paquet-de-test.json';
import type { Bouton, Choix, Ligne, Plan } from './elements';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import type { Fragment } from '../data/schemas/source/decoupe/bloc';
import { boutonDe, CAMPAGNE, contenuDeLEditeur, point, reluDuDepot, valeursDe, valeursDeLInspecteur } from './editeurAuPoste.testkit';

describe('l’éditeur de carte au poste, l’inspecteur d’arête', () => {
  it('porte secrète : le brouillon attend difficulté et face, puis l’écrit fermée ; fenêtre franchissable : l’allège à la réglette', () => {
    const { editer } = auPoste(contenuDeLEditeur);
    const jouer = (edition: unknown) => editer({ edition });
    const presser = (b: Bouton) => editer(b.jeu);
    const auNord = { case: { x: 1, y: 1 }, f: { x: 1, y: 0.6 } };
    presser(boutonDe(editer({ ouvrir: CAMPAGNE }), 'outil/wall'));
    jouer({ geste: 'appui', point: auNord });
    presser(boutonDe(jouer({ geste: 'relache', point: auNord }), 'outil/select'));
    let e = jouer({ geste: 'appui', point: auNord });
    jouer({ geste: 'relache', point: auNord });
    const inspecte = (id: string) => e.vue.zones['editeur.inspecteur'].find((el) => el.id === id);
    expect(boutonDe(e, 'arete/cloison').presse).toBe(true);

    e = presser(boutonDe(e, 'arete/porte'));
    e = presser(boutonDe(e, 'arete/secrete'));
    expect(inspecte('arete/secreteIncomplete'), 'la porte secrète attend').toMatchObject({ ton: 'alerte' });
    expect(boutonDe(e, 'arete/fermee').presse, 'rien d’écrit au brouillon').toBe(false);
    e = presser(boutonDe(e, 'arete/perception/difficile'));
    e = presser(boutonDe(e, 'arete/face/porteuse'));
    expect([inspecte('arete/secreteIncomplete'), boutonDe(e, 'arete/fermee').presse, boutonDe(e, 'arete/fermee').refus])
      .toEqual([undefined, true, 'Une porte secrète est fermée au départ : décochez d’abord « Porte secrète »']);

    e = presser(boutonDe(e, 'arete/verrou/ajouter'));
    expect(inspecte('arete/verrou/0/solidite')).toMatchObject({ texte: 'Solidité : celle de sa Structure' });
    e = presser(boutonDe(e, 'arete/verrou/0/solidite/dire'));
    e = presser(boutonDe(e, 'arete/verrou/0/solidite/B/moins'));
    expect(inspecte('arete/verrou/0/solidite')).toMatchObject({ texte: 'Solidité : BE 2, B 7' });
    e = presser(boutonDe(e, 'arete/verrou/0/solidite/aucune'));
    expect(inspecte('arete/verrou/0/solidite')).toMatchObject({ texte: 'Solidité : celle de sa Structure' });

    e = presser(boutonDe(e, 'arete/cloison'));
    e = presser(boutonDe(e, 'arete/fenetre'));
    e = presser(boutonDe(e, 'arete/franchissable'));
    expect(inspecte('arete/allege')).toMatchObject({ ton: 'alerte' });
    expect(boutonDe(e, 'arete/allege/moins').refus).toBe('Déjà au minimum');
    e = presser(boutonDe(e, 'arete/allege/plus'));
    e = presser(boutonDe(e, 'arete/allege/plus'));
    expect(inspecte('arete/allege')).toMatchObject({ texte: 'Hauteur d’allège : 0.2 m', ton: 'neutre' });
    e = presser(boutonDe(e, 'arete/suspendu/plus'));
    expect(inspecte('arete/suspendu')).toMatchObject({ texte: 'Chute si l’on se suspend d’abord : 0.5 m' });

    e = presser(boutonDe(e, 'arete/structure/mur-en-bois'));
    expect(inspecte('arete/blessures')).toMatchObject({ texte: 'Blessures perdues : 0 sur 15' });
    expect(boutonDe(e, 'arete/blessures/moins').refus).toBe('Déjà au minimum');
    e = presser(boutonDe(e, 'arete/blessures/plus'));
    expect(inspecte('arete/blessures')).toMatchObject({ texte: 'Blessures perdues : 1 sur 15' });
    e = presser(boutonDe(e, 'arete/structure/defaut'));
    expect(inspecte('arete/blessures'), 'sans Structure, rien à perdre').toBeUndefined();

    e = presser(boutonDe(e, 'arete/supprimer'));
    expect(e.vue.zones['editeur.inspecteur'].map((el) => el.id).filter((id) => !id.startsWith('scene/') && !/^valeur\/(startMessage|magie|origineDuReleve|fleuve|quais|pontons|batiments|emprises|milieux|provenanceDesMilieux|courbesDeNiveau|terrasses|montees|sols)/.test(id) && !['nommer', 'identifier', 'decrire', 'drapeau'].includes(id)), 'l’arête supprimée, l’inspecteur de la scène').toEqual([]);
  });
});

describe('l’éditeur de carte au poste, le crénelage et la gomme', () => {
  it('le crénelage pose sur l’arête appuyée une façade couronnée de l’apparence choisie, et reste en main ; la gomme n’a pas d’option (#6529)', () => {
    const { editer } = auPoste(contenuDeLEditeur);
    const jouer = (edition: unknown) => editer({ edition });
    const presser = (b: Bouton) => editer(b.jeu);
    const crenelage = presser(boutonDe(editer({ ouvrir: CAMPAGNE }), 'outil/crenellated'));
    const parapet = valeursDe(crenelage, 'parapets')[0];
    expect(parapet.presse, 'la première apparence à parapet, portée par l’outil').toBe(true);
    const posee = jouer({ geste: 'appui', point: { case: { x: 2, y: 2 }, f: { x: 2, y: 1.55 } } });
    expect(valeursDeLInspecteur(posee, 'facade/apparence').find((v) => v.presse)?.id, 'la façade posée, de l’apparence du crénelage').toBe(`facade/apparence/${parapet.id.slice('crenelage/'.length)}`);
    expect(boutonDe(posee, 'outil/crenellated').presse, 'le crénelage reste en main').toBe(true);

    expect(presser(boutonDe(crenelage, 'outil/erase')).vue.zones['editeur.options'], 'la gomme, sans option').toEqual([]);
  });
});

describe('l’éditeur de carte au poste, la volée', () => {
  it('l’outil volée trace ses cases en surcouche ; poser une volée que son plan refuse se refuse, sa raison en clair ; effacer vide le tracé', () => {
    const { editer } = auPoste(contenuDeLEditeur);
    const jouer = (edition: unknown) => editer({ edition });
    const presser = (b: Bouton) => editer(b.jeu);
    const volee = presser(boutonDe(editer({ ouvrir: CAMPAGNE }), 'outil/stair'));
    expect(boutonDe(volee, 'volee/effacer').refus).toBe('Aucune case tracée');
    const tracee = jouer({ geste: 'appui', point: point(1, 1) });
    jouer({ geste: 'relache', point: point(1, 1) });
    expect(tracee.surcouche.cases).toEqual([{ x: 1, y: 1, z: 0 }]);
    const ligneDes = (id: string) => tracee.vue.zones['editeur.options'].find((e) => e.id === id);
    expect(ligneDes('trace')).toMatchObject({ texte: 'Tracé : 1 case' });
    const poser = boutonDe(tracee, 'volee/poser');
    expect(poser.refus).toBeTruthy();
    expect(ligneDes('plan'), 'la raison du plan, en clair').toMatchObject({ texte: poser.refus });
    expect(refusDe(() => editer(poser.jeu))).toEqual({ categorie: 'regle', message: poser.refus });
    expect(presser(boutonDe(tracee, 'volee/effacer')).surcouche.cases).toEqual([]);
  });
});

describe('l’éditeur de carte au poste, l’adresse de prose (#3606 M2g)', () => {
  /** Un chapitre de fixture : une section à un paragraphe et une table légendée, une autre section. */
  const TEXTE = [
    '# Les Armes', '', 'Les armes du Vieux Monde sont nombreuses et variées, de la dague à l’arquebuse.', '',
    '**TABLE DES ARMES**', '', '| Arme | Dégâts | Prix |', '|---|---|---|', '| Dague | BF+2 | 1 pa |', '| Épée | BF+4 | 10 co |', '',
    '# Les Armures', '', 'Une armure protège son porteur des coups, au prix de sa discrétion.', '',
  ].join('\n');
  const MANIFESTE = { 'livre-de-base': { abbr: 'LDB', chapitres: [{ ch: '01', fichier: '01 - Armes.md', titre: 'Les Armes', octets: TEXTE.length }] } };
  const D = 'valeur/flow/etapes/0/effet/descRef';
  const jeuDe = (b: Bouton) => (b.jeu as { args: unknown[] }).args[2];

  /** La première campagne du jeu ouverte, avec ou sans le `Source/` servi, un déclencheur tracé dont la première étape
   *  écrit au journal, sans adresse. */
  function auJournal(manifeste?: object) {
    const { editer } = auPoste(contenuDeLEditeur);
    const presser = (b: Bouton) => editer(b.jeu);
    const choisir = (e: Edition, id: string, voulu: (v: unknown) => boolean) => presser(valeursDeLInspecteur(e, id).find((b) => voulu(jeuDe(b)))!);
    let e = editer({ ouvrir: CAMPAGNE, ...(manifeste ? { manifeste } : {}) });
    presser(boutonDe(presser(boutonDe(e, 'outil/zone')), 'zone/trigger'));
    editer({ edition: { geste: 'appui', point: point(2, 2) } });
    e = presser(boutonDe(editer({ edition: { geste: 'relache', point: point(2, 2) } }), 'valeur/flow/etapes/ajouter'));
    e = choisir(e, 'valeur/flow/etapes/0/kind', (v) => (v as { kind: string }).kind === 'effet');
    e = choisir(e, 'valeur/flow/etapes/0/effet/type', (v) => (v as { type: string }).type === 'journal');
    return { editer, choisir, e };
  }

  it('une cellule de table se désigne par des choix seuls : le livre, le chapitre que l’hôte charge à la demande, la cellule, sa table, sa ligne, sa colonne ; l’empreinte n’est jamais offerte', () => {
    const { editer, choisir, e: journal } = auJournal(MANIFESTE);
    const livre = choisir(journal, `${D}/ajouter`, (v) => (v as { book: string }).book === 'livre-de-base');
    expect(livre.chapitre, 'sans chapitre choisi, rien ne se charge').toBeUndefined();
    const demande = choisir(livre, `${D}/ch`, (v) => v === '01');
    expect(demande.chapitre).toEqual({ book: 'livre-de-base', ch: '01' });
    expect(demande.vue.zones['editeur.inspecteur'].find((el) => el.id === `${D}/etat`)).toMatchObject({ texte: 'Chargement du chapitre…' });
    expect(refusDe(() => editer({ edition: { geste: 'chapitre', book: 'livre-de-base', ch: '02', texte: TEXTE } })).message, 'un autre chapitre que l’attendu se refuse').toBe('editer : chapitre, livre-de-base ch.02 n’est pas le chapitre attendu');
    const charge = editer({ edition: { geste: 'chapitre', book: 'livre-de-base', ch: '01', texte: TEXTE } });
    expect(charge.chapitre, 'reçu, il ne se redemande pas').toBeUndefined();
    let e = choisir(charge, `${D}/parts/ajouter`, (v) => (v as Fragment).kind === 'cellule');
    e = choisir(e, `${D}/parts/0/row`, (v) => v === 'Épée');
    e = choisir(e, `${D}/parts/0/table`, (v) => v === 'table des armes#1');
    e = choisir(e, `${D}/parts/0/col`, (v) => v === 'Prix');
    const ids = e.vue.zones['editeur.inspecteur'].map((el) => el.id);
    expect(ids.filter((id) => id.startsWith(`${D}/parts/0/`) && !id.includes('/', `${D}/parts/0/`.length)), 'l’empreinte n’est jamais offerte').toEqual([`${D}/parts/0/kind`, `${D}/parts/0/sec`, `${D}/parts/0/secOcc`, `${D}/parts/0/row`, `${D}/parts/0/col`, `${D}/parts/0/table`, `${D}/parts/0/retirer`]);
    expect(e.vue.zones['editeur.inspecteur'].find((el) => el.id === `${D}/etat`)).toMatchObject({ texte: 'Passage : 10 co' });
  });

  it('sans Source servi, l’adresse le dit et ne se compose pas ; aucun chapitre ne s’attend, un chapitre rendu se refuse', () => {
    const { editer, e } = auJournal();
    expect(e.vue.zones['editeur.inspecteur'].find((el) => el.id.startsWith(D))).toMatchObject({ id: `${D}/etat`, texte: 'Le Source n’est pas servi : l’adresse s’édite sur le poste de développement.' });
    expect(refusDe(() => editer({ edition: { geste: 'chapitre', book: 'livre-de-base', ch: '01', texte: TEXTE } })).categorie).toBe('validation');
  });
});

describe('l’éditeur de carte au poste, le calque de référence', () => {
  /** Le pont d'une carte ouverte, ses calques gardés `calques` s'ils sont donnés, et ses gestes. */
  const ouvrirLaCarte = (calques?: string) => {
    const { editer } = auPoste(contenuDeLEditeur);
    const ouverte = editer({ ouvrir: CAMPAGNE, ...(calques === undefined ? {} : { calques }) });
    return { editer, ouverte, jouer: (edition: unknown) => editer({ edition }), presser: (b: Bouton) => editer(b.jeu) };
  };
  const lignes = (e: Edition) => Object.fromEntries(e.vue.zones['editeur.calque'].flatMap((el) => (el.type === 'ligne' ? [[el.id, el.texte]] : [])));

  it('charger une planche : la demande rend son chemin, son issue pose le calque neuf sur toute la carte, à garder', () => {
    const { editer, ouverte, jouer, presser } = ouvrirLaCarte();
    expect([ouverte.calque, ouverte.memoire]).toEqual([null, undefined]);
    expect(lignes(ouverte)).toEqual({ calque: 'Calque de référence · couche 0', 'calque/aucun': 'Décalquer une planche de livre (image locale) sur cette couche.' });
    expect(refusDe(() => editer({ edition: { geste: 'chargement', image: null } })).message).toBe('editer : aucun chargement de planche en cours');
    const demande = presser(boutonDe(ouverte, 'calque/charger'));
    expect(demande.planche?.image).toMatch(new RegExp(`^calques/${CAMPAGNE}/[^/]+/0$`));
    expect(lignes(demande)['calque/chargement']).toBe('Choisissez l’image de la planche.');
    expect(refusDe(() => editer({ edition: { geste: 'chargement', image: { largeur: 0, hauteur: 10 } } })).categorie, 'une image sans pixel').toBe('validation');
    const renonce = jouer({ geste: 'chargement', image: null });
    expect([renonce.calque, renonce.memoire, lignes(renonce)['calque/aucun']], 'l’auteur renonce : rien de posé').toEqual([null, undefined, expect.any(String)]);

    presser(boutonDe(renonce, 'calque/charger'));
    const charge = jouer({ geste: 'chargement', image: { largeur: 200, hauteur: 100 } });
    expect(charge.calque).toMatchObject({ sur: 'scene', image: demande.planche!.image, plan: 0, opacite: 0.6, dessus: true });
    const [hg, hd, bd, bg] = charge.calque!.coins;
    expect(hg, 'le coin haut-gauche de l’image au coin de la case 0, 0').toEqual({ x: -0.5, y: -0.5 });
    expect([hd.y, bd.x - hd.x, bg.x, (hd.x - hg.x) / (bg.y - hg.y)], 'l’image droite, sans déformation').toEqual([-0.5, 0, -0.5, 2]);
    const sceneId = demande.planche!.image.split('/')[2];
    expect(charge.memoire).toEqual({ calques: { version: expect.any(String), scenes: { [sceneId]: { 0: expect.objectContaining({ largeur: 200, hauteur: 100 }) } }, carte: null }, oublier: [], deplacer: [] });
  });

  it('la scène renommée garde son calque : sa planche se déplace sous son nouvel identifiant ; la scène retirée le garde pour une annulation', () => {
    const { editer, ouverte, jouer, presser } = ouvrirLaCarte();
    presser(boutonDe(ouverte, 'calque/charger'));
    const charge = jouer({ geste: 'chargement', image: { largeur: 200, hauteur: 100 } });
    const renommee = editer({ type: 'identifier', args: ['cour'] });
    expect(renommee.calque?.image).toBe(`calques/${CAMPAGNE}/cour/0`);
    expect(renommee.memoire).toEqual({ calques: { version: expect.any(String), scenes: { cour: { 0: expect.objectContaining({ largeur: 200 }) } }, carte: null }, oublier: [], deplacer: [{ de: charge.calque!.image, vers: `calques/${CAMPAGNE}/cour/0` }] });
    const retiree = presser(boutonDe(renommee, 'scenes/retirer'));
    expect(retiree.memoire, 'le retrait s’annule : rien d’oublié').toBeUndefined();
    expect(presser(boutonDe(retiree, 'annuler')).calque?.image).toBe(`calques/${CAMPAGNE}/cour/0`);
  });

  it('caler par deux points : un point de l’image, son nœud, un second point, son nœud ; la planche se pose sur la grille', () => {
    const { ouverte, jouer, presser } = ouvrirLaCarte();
    presser(boutonDe(ouverte, 'calque/charger'));
    const charge = jouer({ geste: 'chargement', image: { largeur: 100, hauteur: 100 } });
    const [hg, hd] = charge.calque!.coins;
    const auPixel = (px: number, py: number) => ({ case: { x: 0, y: 0 }, f: { x: hg.x + ((hd.x - hg.x) * px) / 100, y: hg.y + ((hd.x - hg.x) * py) / 100 } });
    const enCalage = presser(boutonDe(charge, 'calque/caler'));
    expect(lignes(enCalage)['calque/calage']).toBe('Cliquez un 1ᵉʳ coin repérable sur l’image (angle de mur, coin de bâtiment)');
    const pas = [
      { geste: 'appui', point: auPixel(10, 10) },
      { geste: 'appui', point: { case: { x: 2, y: 3 }, f: { x: 2.2, y: 3.1 } } },
      { geste: 'appui', point: auPixel(60, 10) },
    ].map((g) => lignes(jouer(g))['calque/calage']);
    expect(pas).toEqual([
      'Cliquez l’intersection de la grille qui correspond à ce coin',
      'Cliquez un 2ᵉ coin repérable sur l’image, loin du premier',
      'Cliquez l’intersection de la grille qui correspond à ce 2ᵉ coin',
    ]);
    expect(jouer({ geste: 'glisse', point: point(4, 4) }).surcouche.cases, 'le glissé n’ouvre aucun geste pendant le calage').toEqual([]);
    const cale = jouer({ geste: 'appui', point: { case: { x: 7, y: 3 }, f: { x: 7.3, y: 3.2 } } });
    expect(lignes(cale)['calque/echelle'], 'cinquante pixels pour cinq cases').toBe('10 px par case');
    expect(cale.calque!.coins[0], 'le pixel 10, 10 sur le nœud 2,5 · 3,5').toEqual({ x: 1.5, y: 2.5 });
    expect(cale.vue.zones['editeur.pointee'], 'les clics du calage ne pointent aucune case').toEqual([]);
  });

  it('régler, cacher, retirer : chaque changement gardé, la planche retirée oubliée ; changer de couche abandonne le calage', () => {
    const { ouverte, jouer, presser } = ouvrirLaCarte();
    presser(boutonDe(ouverte, 'calque/charger'));
    const charge = jouer({ geste: 'chargement', image: { largeur: 100, hauteur: 100 } });
    const plus = presser(boutonDe(charge, 'calque/opacite/plus'));
    expect([plus.calque!.opacite, lignes(plus)['calque/opacite']]).toEqual([0.7, 'Opacité : 70 %']);
    expect(presser(boutonDe(plus, 'calque/dessous')).calque!.dessus).toBe(false);
    const cache = presser(boutonDe(plus, 'calque/visible'));
    expect([cache.calque, boutonDe(cache, 'calque/caler').refus]).toEqual([null, 'Un calque caché ne se cale pas']);
    expect(cache.memoire?.calques.scenes[charge.calque!.image.split('/')[2]][0]).toMatchObject({ visible: false, dessus: false, opacite: 0.7 });
    const visible = presser(boutonDe(cache, 'calque/visible'));
    presser(boutonDe(visible, 'calque/caler'));
    const ajoutee = presser(boutonDe(visible, 'couche/ajouter'));
    expect(lignes(ajoutee).calque).toBe(`Calque de référence · couche ${ajoutee.vue.couche}`);
    const rez = presser(boutonDe(ajoutee, 'couche/0'));
    expect(lignes(rez)['calque/calage'], 'revenue au rez, le calage abandonné').toBeUndefined();
    const retire = presser(boutonDe(rez, 'calque/retirer'));
    expect([retire.calque, retire.memoire?.oublier]).toEqual([null, [charge.calque!.image]]);
  });

  it('rouverte avec les calques gardés, le calque revient ; d’un autre format ou illisibles, ils sont retirés et dits', () => {
    const premiere = ouvrirLaCarte();
    premiere.presser(boutonDe(premiere.ouverte, 'calque/charger'));
    const charge = premiere.jouer({ geste: 'chargement', image: { largeur: 100, hauteur: 50 } });
    const gardes = JSON.stringify(charge.memoire!.calques);
    const rouverte = ouvrirLaCarte(gardes).ouverte;
    expect([rouverte.calque, rouverte.memoire]).toEqual([charge.calque, undefined]);
    const { scenes, version } = charge.memoire!.calques;
    for (const autre of [JSON.stringify({ ...charge.memoire!.calques, version: 'ancien' }), JSON.stringify({ version, calques: scenes }), '{']) {
      const ecartee = ouvrirLaCarte(autre).ouverte;
      expect(ecartee.calque).toBeNull();
      expect(ecartee.memoire, 'les calques retirés, à garder vides').toEqual({ calques: { version: charge.memoire!.calques.version, scenes: {}, carte: null }, oublier: [], deplacer: [] });
      expect(lignes(ecartee)['calque/ecartes']).toBe('Calques d’un autre format : ils ont été retirés.');
    }
  });

  it('sur la carte du monde : la planche se charge sous `calques/<projet>/carte`, se pose dans le cadre de la carte, se cale par quatre appuis du plan sans déformation, rouverte revient, retirée s’oublie', () => {
    const { ouverte, jouer, presser } = ouvrirLaCarte();
    const carte = presser(boutonDe(ouverte, 'document/carte'));
    expect([carte.calque, lignes(carte)]).toEqual([null, { calque: 'Calque de référence · carte du monde', 'calque/aucun': 'Décalquer une carte (image locale) sur la carte du monde.' }]);
    expect((({ cadre, emprise }) => ({ cadre, emprise }))(carte.vue.zones['editeur.carte'][0] as Plan), 'le cadre du plan de la carte, 100 × 64, montré entier').toEqual({ cadre: { w: 100, h: 64 }, emprise: { x: 0, y: 0, largeur: 1, hauteur: 1 } });
    const demande = presser(boutonDe(carte, 'calque/charger'));
    expect(demande.planche).toEqual({ image: `calques/${CAMPAGNE}/carte` });
    const charge = jouer({ geste: 'chargement', image: { largeur: 100, hauteur: 100 } });
    expect(charge.calque, 'une image carrée, carrée dans le cadre 100 × 64 : 64 % de sa largeur, toute sa hauteur').toEqual({
      sur: 'carte', image: `calques/${CAMPAGNE}/carte`, coins: [{ x: 0, y: 0 }, { x: 0.64, y: 0 }, { x: 0.64, y: 1 }, { x: 0, y: 1 }], opacite: 0.6, dessus: true,
    });
    expect([lignes(charge)['calque/echelle'], charge.memoire?.calques.carte, charge.memoire?.calques.scenes]).toEqual(['L’image couvre 64 % de la largeur de la carte', expect.objectContaining({ largeur: 100 }), {}]);

    /** L'appui au point du plan où tombe le pixel (`px`, `py`) du calque posé, ses coins en fractions du plan. */
    const auPixel = (c: NonNullable<Edition['calque']>, px: number, py: number) => {
      const [hg, hd, , bg] = c.coins;
      return { geste: 'appui', point: { case: { x: 0, y: 0 }, f: { x: (hg.x + ((hd.x - hg.x) * px) / 100) * 100, y: (hg.y + ((bg.y - hg.y) * py) / 100) * 100 } } };
    };
    const enCalage = presser(boutonDe(charge, 'calque/caler'));
    const pas = [auPixel(charge.calque!, 0, 0), { geste: 'appui', point: { case: { x: 10, y: 10 }, f: { x: 10, y: 10 } } }, auPixel(charge.calque!, 100, 0)].map((g) => lignes(jouer(g))['calque/calage']);
    expect([lignes(enCalage)['calque/calage'], ...pas]).toEqual([
      'Cliquez un 1ᵉʳ point repérable sur l’image (ville, confluent)',
      'Cliquez le point de la carte qui correspond à ce point',
      'Cliquez un 2ᵉ point repérable sur l’image, loin du premier',
      'Cliquez le point de la carte qui correspond à ce 2ᵉ point',
    ]);
    const cale = jouer({ geste: 'appui', point: { case: { x: 30, y: 10 }, f: { x: 30, y: 10 } } });
    const [hg, hd, bd, bg] = cale.calque!.coins;
    expect(hg, 'le pixel 0, 0 au point appuyé').toEqual({ x: 0.1, y: 0.1 });
    expect([(hd.x - hg.x) * 100, (bg.y - hg.y) * 64, bd.x - hd.x], 'un carré de l’image, carré dans le repère du cadre (100 × 64)').toEqual([20, 20, 0].map((v) => expect.closeTo(v)));
    expect([lignes(cale)['calque/echelle'], (cale.vue.zones['editeur.carte'][0] as Plan).points.map((p) => p.ton)], 'les appuis du calage ne sélectionnent aucun lieu')
      .toEqual(['L’image couvre 20 % de la largeur de la carte', (carte.vue.zones['editeur.carte'][0] as Plan).points.map((p) => p.ton)]);

    const rouverte = ouvrirLaCarte(JSON.stringify(cale.memoire!.calques));
    expect(rouverte.presser(boutonDe(rouverte.ouverte, 'document/carte')).calque, 'rouverte, la carte retrouve son calque').toEqual(cale.calque);
    expect(presser(boutonDe(cale, 'document/scene')).calque, 'la scène ouverte n’a pas celui de la carte').toBeNull();
    const retire = presser(boutonDe(presser(boutonDe(cale, 'document/carte')), 'calque/retirer'));
    expect([retire.calque, retire.memoire?.oublier, retire.memoire?.calques.carte]).toEqual([null, [`calques/${CAMPAGNE}/carte`], null]);
  });
});

describe('l’éditeur de carte au poste, au dépôt', () => {
  const servi = paquetDeTest;
  const ouvrir = (doc: unknown = servi) => ({ ouvrir: servi.id, projet: doc });

  it('ouverte du jeu, elle ne s’enregistre pas ; ouverte du dépôt, rien à enregistrer tant qu’elle n’a pas changé', () => {
    const { editer } = auPoste();
    expect(boutonDe(editer({ ouvrir: servi.id }), 'enregistrer').refus).toBe('Ouverte du jeu, hors du dépôt : elle ne s’enregistre pas');
    const ouverte = editer(ouvrir());
    expect(boutonDe(ouverte, 'enregistrer').refus).toBe('Rien à enregistrer');
    const scenes = ouverte.vue.zones['editeur.scenes'][0] as Choix;
    expect(boutonDe(editer(scenes.valeurs[1].jeu), 'enregistrer').refus, 'une autre scène éditée, rien de changé').toBe('Rien à enregistrer');
    expect(boutonDe(editer({ edition: { geste: 'scenes', quoi: 'ajouter' } }), 'enregistrer').refus, 'une scène ajoutée est à enregistrer').toBeNull();
  });

  it('un projet que la porte refuse ne s’ouvre pas', () => {
    const { editer } = auPoste();
    expect(refusDe(() => editer(ouvrir({ ...servi, scenes: [] }))).message).toMatch(/^Ouverture refusée/);
  });

  it('enregistrer rend le texte du dépôt, la case peinte comprise ; l’issue réussie le tient pour enregistré, l’échouée non', () => {
    const { editer } = auPoste();
    const jouer = (edition: unknown) => editer({ edition });
    const presser = (b: Bouton) => editer(b.jeu);
    const ouverte = editer(ouvrir());
    expect(refusDe(() => editer({ edition: { geste: 'enregistrement', reussi: true } })).message).toBe('editer : aucun enregistrement en cours');
    const terrain = presser(boutonDe(ouverte, 'outil/tile'));
    const avant = jouer({ geste: 'appui', point: point(1, 1) });
    const autre = valeursDe(terrain, 'terrains').find((b) => !b.presse)!;
    jouer({ geste: 'relache', point: point(1, 1) });
    presser(autre);
    jouer({ geste: 'appui', point: point(1, 1) });
    const peinte = jouer({ geste: 'relache', point: point(1, 1) });
    expect(avant.vue.zones['editeur.pointee'][0].texte).not.toContain(` · ${autre.libelle} · `);

    const enCours = presser(boutonDe(peinte, 'enregistrer'));
    expect(enCours.depot!.id).toBe(servi.id);
    expect(boutonDe(enCours, 'enregistrer').refus).toBe('Enregistrement en cours');
    expect(boutonDe(jouer({ geste: 'enregistrement', reussi: false }), 'enregistrer').refus, 'l’écriture échouée laisse la carte à enregistrer').toBeNull();
    presser(boutonDe(peinte, 'enregistrer'));
    expect(boutonDe(jouer({ geste: 'enregistrement', reussi: true }), 'enregistrer').refus).toBe('Rien à enregistrer');

    const { editer: rouvrir } = auPoste();
    rouvrir(ouvrir(reluDuDepot(enCours.depot!.texte)));
    const relue = editer({ edition: { geste: 'appui', point: point(1, 1) } });
    expect(relue.vue.zones['editeur.pointee'][0].texte, 'rouverte, la case porte le terrain peint').toContain(` · ${autre.libelle} · `);
  });
});

describe('l’éditeur de carte au poste, une scène bâtie de bout en bout', () => {
  const servi = paquetDeTest;

  it('une scène neuve reçoit sols, murs, pièce, corps, volée, décor, départ et déclencheur ; enregistrée, rouverte du dépôt, sa validation ne dit aucune erreur', { timeout: 240_000 }, () => {
    const { editer } = auPoste();
    let e = editer({ ouvrir: servi.id, projet: servi });
    const jouer = (edition: unknown) => (e = editer({ edition }));
    const presser = (id: string) => (e = editer(boutonDe(e, id).jeu));
    const pres = (x: number, y: number, fx = x, fy = y) => ({ case: { x, y }, f: { x: fx, y: fy } });
    const cliquer = (x: number, y: number, fx = x, fy = y) => { jouer({ geste: 'appui', point: pres(x, y, fx, fy) }); jouer({ geste: 'relache', point: pres(x, y, fx, fy) }); };
    const tirer = (cases: [number, number][]) => {
      jouer({ geste: 'appui', point: point(...cases[0]) });
      for (const c of cases.slice(1)) jouer({ geste: 'glisse', point: point(...c) });
      jouer({ geste: 'relache', point: point(...cases[cases.length - 1]) });
    };
    const pointee = () => e.vue.zones['editeur.pointee'].map((l) => (l as Ligne).texte);

    const [ox, oy] = [3, 3];
    const ici = (dx: number, dy: number) => ({ x: ox + dx, y: oy + dy });
    const cliquerLaCase = (dx: number, dy: number) => cliquer(ox + dx, oy + dy);
    /** Un clic sur la case (`dx`, `dy`), tout près de son côté qui la sépare de sa voisine (`vx`, `vy`). */
    const cliquerLeCote = ([dx, dy]: [number, number], [vx, vy]: [number, number]) => cliquer(ox + dx, oy + dy, ox + dx + 0.45 * (vx - dx), oy + dy + 0.45 * (vy - dy));
    const tirerPar = (chemin: [number, number][]) => tirer(chemin.map(([dx, dy]) => [ox + dx, oy + dy]));
    const palier: [number, number][] = [[8, 0], [8, 1], [8, 2]];

    presser('scenes/ajouter');
    presser('couche/ajouter');
    presser('outil/tile'); presser('pinceau/1'); presser('terrain/dalle');
    for (const c of palier) cliquerLaCase(...c);
    presser('outil/height'); presser('pinceau/1'); presser('hauteur/haute');
    for (const c of palier) cliquerLaCase(...c);
    presser('couche/0');

    presser('outil/wall'); presser('structure/mur-a-ossature-en-bois');
    for (const d of [0, 1, 2]) {
      cliquerLeCote([d, 0], [d, -1]);
      cliquerLeCote([d, 2], [d, 3]);
      cliquerLeCote([0, d], [-1, d]);
      cliquerLeCote([2, d], [3, d]);
    }
    presser('arete/door'); cliquerLeCote([1, 0], [1, -1]);
    presser('outil/select'); cliquerLeCote([2, 2], [2, 3]); presser('arete/fenetre');
    expect(pointee()[1]).toBe(`Arête ${ox + 2}, ${oy + 3} N · couche 0 · fenêtre · Mur à ossature en bois`);

    presser('outil/zone'); presser('zone/room'); tirerPar([[0, 0], [1, 1], [2, 2]]);
    presser('outil/architecture'); cliquerLaCase(0, 0); presser('batir/corps'); presser('batir/etage');
    expect(e.vue.couche, 'l’étage bâti s’édite').toBe(1);
    presser('couche/0'); presser('architecture/facade'); cliquerLeCote([2, 0], [2, -1]); presser('ornement/ajouter');

    presser('outil/stair'); presser('etage/1'); tirerPar([[4, 1], [5, 1], [6, 1], [7, 1]]);
    expect(e.vue.zones['editeur.options'].filter((l) => l.type === 'ligne').map((l) => (l as Ligne).texte)).toEqual(['Tracé : 4 cases', '0 m → 4 m · cotes 1 · 2 · 3 · 4 m']);
    presser('volee/poser');

    presser('outil/prop'); cliquerLaCase(5, 4); presser('outil/select'); cliquerLaCase(5, 4); presser('entite/cap/E');
    presser('outil/heroStart'); cliquerLaCase(3, 5);
    presser('outil/zone'); presser('zone/trigger'); tirerPar([[6, 4], [7, 5], [8, 6]]);
    expect((e.vue.zones['editeur.validation'][0] as Ligne).texte).toMatch(/^Validation : 0 erreur\(s\)/);
    expect(editer(boutonDe(e, 'tester').jeu).essai, 'la scène bâtie se met à l’essai').toBeDefined();

    const enregistree = editer(boutonDe(e, 'enregistrer').jeu);
    const projet = JSON.parse(enregistree.depot!.texte) as typeof servi;
    const neuve = projet.scenes.find((sc) => !servi.scenes.some((d) => d.id === sc.id)) as unknown as Scene;
    expect(neuve.layers.map((l) => l.z), 'deux couches').toEqual([0, 1]);
    expect([4, 5, 6, 7].map((dx) => neuve.layers[0].height![(oy + 1) * neuve.dimensions.w + ox + dx]), 'la volée cotée de cran en cran').toEqual([1, 2, 3, 4]);
    expect(neuve.walls!.filter((w) => w.structure === 'mur-a-ossature-en-bois'), 'onze murs à ossature en bois').toHaveLength(11);
    expect(neuve.walls!.filter((w) => w.door).map((w) => [w.x, w.y, w.side])).toEqual([[ox + 1, oy, 'N']]);
    expect(neuve.walls!.filter((w) => w.window).map((w) => [w.x, w.y, w.side])).toEqual([[ox + 2, oy + 3, 'N']]);
    const [corps] = neuve.architecture!;
    expect(corps.storeys.map((st) => st.z), 'un corps de deux étages').toEqual([0, 1]);
    expect(corps.facades!.flatMap((f) => f.features ?? []).map((f) => f.kind), 'une façade et son ornement').toEqual(['sign']);
    expect(neuve.effectZones!.map((z) => [z.presentation, z.area]), 'la pièce').toEqual([['interior', { kind: 'rect', ...ici(0, 0), w: 3, h: 3 }]]);
    expect(neuve.entities.map((en) => [en.kind, en.pos, en.facing])).toEqual([['prop', ici(5, 4), 'E'], ['heroStart', ici(3, 5), undefined]]);
    expect(neuve.triggers.map((tr) => [tr.rect, tr.flow]), 'le déclencheur tiré, au flux vide').toEqual([[{ ...ici(6, 4), w: 3, h: 3 }, { kind: 'sequence', etapes: [] }]]);

    const { editer: rouvrir } = auPoste();
    const rouverte = rouvrir({ ouvrir: servi.id, projet: reluDuDepot(enregistree.depot!.texte) });
    const relue = editer(boutonDe(rouverte, `scenes/${neuve.id}`).jeu);
    expect((relue.vue.zones['editeur.validation'][0] as Ligne).texte, 'rouverte du dépôt, la porte la lit et la validation ne dit aucune erreur').toMatch(/^Validation : 0 erreur\(s\)/);
  });
});

describe('l’éditeur de carte au poste, le navire (#3772)', () => {
  it('l’outil navire pose la caraque à son cap ; ses ponts sont des couches', () => {
    const { editer } = auPoste(contenuDeLEditeur);
    const presser = (b: Bouton) => editer(b.jeu);
    const ouverte = editer({ ouvrir: CAMPAGNE });
    const outil = presser(boutonDe(ouverte, 'outil/navire'));
    const navires = valeursDe(outil, 'navires').map((b) => [b.id, b.libelle, b.refus]);
    expect(navires).toEqual(typesDeNavire(catalogueDuProcessus()).map(({ id, label }) => [`navire/${id}`, label, null]));
    expect(navires.map(([id]) => id)).toContain('navire/caraque');
    expect(valeursDe(outil, 'navire/cap').map((b) => b.id)).toEqual(['navire/cap/N', 'navire/cap/E', 'navire/cap/S', 'navire/cap/O']);
    presser(boutonDe(presser(boutonDe(outil, 'navire/caraque')), 'navire/cap/E'));
    const essayer = (x: number) => editer({ edition: { geste: 'appui', point: point(x, 6) } });
    const refusee = essayer(6);
    expect(refusee.scene).toBeUndefined();
    expect(boutonDe(refusee, 'annuler').refus).toBe('Rien à annuler');
    const posee = essayer(7);
    expect(posee.scene!.entities.filter((en) => en.vehicule).map((en) => en.id)).toEqual(['navire-0']);
    const capNord = boutonDe(posee, 'entite/cap/N');
    expect(capNord.refus).toMatch(/ponts du navire hors de la carte/);
    expect(refusDe(() => editer(capNord.jeu)).categorie).toBe('regle');
    expect(posee.scene!.entities.find((en) => en.id === 'navire-0')).toMatchObject({ vehicule: { id: 'caraque' }, facing: 'E' });
    const couches = posee.vue.zones['editeur.couches'].find((el) => el.id === 'couches') as Choix;
    expect(couches.valeurs.map((b) => b.id)).toEqual(['couche/0', 'couche/1', 'couche/2', 'couche/3']);
    const pont = presser(boutonDe(posee, 'couche/2'));
    expect([pont.vue.couche, boutonDe(pont, 'couche/retirer').refus]).toEqual([2, 'Seuls les ponts d’un navire posent cette couche']);
    expect(pont.aretes!.filter(({ cases: [{ x, y }] }) => x >= 0 && x <= 17 && y >= 6 && y <= 10), 'aucune arête de ses ponts, que son modèle montre').toEqual([]);
  });

  it('l’inspecteur du navire : son cap parmi ceux de ses ponts, qui le tourne ; son équipage et ses Améliorations restent offerts', () => {
    const { editer } = auPoste(contenuDeLEditeur);
    const presser = (b: Bouton) => editer(b.jeu);
    const outil = presser(boutonDe(editer({ ouvrir: CAMPAGNE }), 'outil/navire'));
    presser(boutonDe(outil, 'navire/barge-fluviale'));
    const posee = editer({ edition: { geste: 'appui', point: point(10, 6) } });
    expect(valeursDeLInspecteur(posee, 'entite/cap').map((b) => [b.id, b.presse])).toEqual([['entite/cap/N', true], ['entite/cap/E', false], ['entite/cap/S', false], ['entite/cap/O', false]]);
    expect(posee.vue.zones['editeur.inspecteur'].some((el) => el.id === 'equipage'), 'son équipage exposé').toBe(true);
    expect(JSON.stringify(posee.vue.zones['editeur.inspecteur']), 'ses Améliorations, au formulaire tiré du schéma').toContain('"upgrades"');
    const tournee = presser(boutonDe(posee, 'entite/cap/O'));
    expect(tournee.scene!.entities.find((en) => en.id === 'navire-0')!.facing).toBe('O');
    expect(refusDe(() => editer({ edition: { geste: 'entite', patch: { facing: 'NE' } } })).categorie, 'aucun bouton n’offre un cap de biais').toBe('validation');
  });

  it('une scène qui n’est pas à l’échelle des ponts refuse l’outil navire et chaque type, la raison dite', () => {
    const { editer } = auPoste(contenuDeLEditeur);
    const presser = (b: Bouton) => editer(b.jeu);
    const ouverte = editer({ ouvrir: CAMPAGNE });
    const outil = presser(boutonDe(ouverte, 'outil/navire'));
    const echelle = presser(boutonDe(editer({ edition: { geste: 'outil', outil: { mode: 'selection' } } }), 'scene/echelle/plus'));
    expect(boutonDe(echelle, 'outil/navire').refus).toBe('Ses ponts ne se posent pas dans une scène à 3 m par case');
    expect(refusDe(() => editer(boutonDe(echelle, 'outil/navire').jeu)).categorie).toBe('regle');
    expect(boutonDe(outil, 'navire/caraque').refus).toBeNull();
  });
});
