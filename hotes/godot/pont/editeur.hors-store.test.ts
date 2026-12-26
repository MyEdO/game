/**
 * L'ÉDITEUR DE CARTE PAR LE PONT (#3508) : `editer` ouvre la première scène d'une campagne du jeu, joue les gestes que
 * ses zones offrent et les gestes du pointeur, rend la surcouche du geste en cours, et le monde à l'ouverture, au
 * changement de couche et à chaque écriture finie, jamais pendant le geste. Ouverte du texte que sert le dépôt, la carte
 * s'y enregistre : `editer` rend le texte à écrire, et la tient pour enregistrée à l'issue réussie de l'écriture. Les
 * entités et les entrées de la couche éditée se repèrent en surcouche ; le formulaire de l'inspecteur les nomme. Le
 * formulaire tiré du schéma écrit la condition d'entrée d'un déclencheur, le Test de traversée et les effets d'une zone d'effet (#3606).
 * Les écrivains dédiés de la scène y passent aussi : sa musique, son message d'introduction saisi sur plusieurs lignes,
 * ses ancres de bataille, ses groupes, et l'apparence d'une ouverture de façade (#3606). Le formulaire tiré du schéma
 * d'un personnage écrit son rôle au combat, ses options au contexte de sa fiche, et ses onglets se partagent ses
 * éléments (#3606 M1a). Une adresse de prose s'y désigne par des choix seuls, son chapitre demandé à l'hôte puis rendu,
 * chacun de ses fragments scellé par le noyau (#3606 M2g). La suite édite le paquet de test du commun
 * (`src/scenes/fixtures/paquet-de-test.json`, #4936), sa scène de l'éditeur en tête ; son dépôt est un dossier jetable.
 */
import { describe, expect, it } from 'vitest';
import { avecLeSaisonnier, avecLesSeulsDecors, enSaison, erreurDe, modelesCommites, morceauxDe, servirLesModeles, table, type Reponse } from './pont.testkit';
import type { CoqueServie, DecorServi, MondeDuPont, MorceauxDuPont } from './pont';
import {
  MOTIFS_DES_OUTILS,
  NATURE_DES_MOTIFS,
  UNITES_DU_PLAN_DE_CARTE,
  cotesDeMarchesDeLaCouche,
  type AreteDessinee,
  type CoteDeMarches,
  type IdDeMotif,
  type RetraitDuMonde,
  type Scene,
  typesDeNavire,
} from '../../../src/noyau/index';
import { campagneDuPaquet, paquetDuJeu, statblockDeLaCreature } from '../../../src/noyau/index';
import paquetDeTest from '../../../src/scenes/fixtures/paquet-de-test.json';
import { file } from '../../../src/data/schemas/defs-scenes/paquet-de-test';
import { contenu as contenuDuCommun } from '../../../src/scenes/fixtures/contenuDuCommun';
import type { Bouton, Choix, Formulaire, Ligne, Plan } from '../../../src/hote/elements';
import type { CalqueAffiche, SurcoucheDeLEdition, ZonesDeLEditeur } from '../../../src/hote/editeur';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { nomme, zonesDeLaScene } from '../scenes.testkit';
import { choixDeLaFeuilleDId, fabricationAtouts, findCreatureById, traits, vehicles } from '../../../src/data';
import { dotationsDuPnj, emplacementsDeDotation } from '../../../src/engine/trappingChoices';
import { adresseDeCreation } from '../../../src/engine/adresseDeCreation';
import { emptyScene } from '../../../src/noyau/monde/scene';
import { parseTraitInstance } from '../../../src/data/refFormatLivre';
import { idsDeLaSousListe } from '../../../src/data/schemas/catalogue/ids';
import { catalogueDuProcessus } from '../../../src/data/catalogueDuProcessus';
import { CIBLE_D_APPARTENANCE } from '../../../src/data/schemas/grammaire/sousListes';
import { VOCABULAIRES } from '../../../src/data/schemas/grammaire/vocabulaires';
import type { Fragment } from '../../../src/data/schemas/source/decoupe';
import { sourceDeLaGraine } from '../../../src/noyau/rollSeam';

interface Edition {
  vue: { zones: ZonesDeLEditeur; couche: number };
  surcouche: SurcoucheDeLEdition;
  monde?: NonNullable<MondeDuPont['monde']>;
  retrait?: RetraitDuMonde;
  aretes?: AreteDessinee[];
  cotesDeMarches?: CoteDeMarches[];
  coques?: Record<string, CoqueServie>;
  decors?: Record<string, DecorServi>;
  depot?: { id: string; texte: string };
  calque: CalqueAffiche | null;
  planche?: { image: string };
  chapitre?: { book: string; ch: string };
  memoire?: { calques: { version: string; scenes: Record<string, Record<string, Record<string, unknown>>>; carte: Record<string, unknown> | null }; oublier: string[]; deplacer: { de: string; vers: string }[] };
}

/** L'édition d'une réponse réussie, ou l'échec qui dit la réponse. */
function editionDe(r: Reponse): Edition {
  if (!r.ok || !r.vue || !('surcouche' in r)) throw new Error(`réponse sans édition : ${JSON.stringify(r).slice(0, 400)}`);
  return r as unknown as Edition;
}

/** Le bouton d'id `id` des zones de l'éditeur, posé seul ou parmi les valeurs d'un choix. */
function boutonDe(e: Edition, id: string): Bouton {
  const b = Object.values(e.vue.zones).flat().flatMap((el: Ligne | Choix | Bouton | Formulaire | Plan) => (el.type === 'bouton' ? [el] : el.type === 'choix' || el.type === 'liste' ? el.valeurs : [])).find((v) => v.id === id);
  if (!b) throw new Error(`aucun bouton ${id}`);
  return b;
}

/** Les valeurs du choix d'id `id` des options de l'outil. */
function valeursDe(e: Edition, id: string): Bouton[] {
  const c = e.vue.zones['editeur.options'].find((el) => el.id === id);
  if (c?.type !== 'choix' && c?.type !== 'liste') throw new Error(`aucun choix ${id}`);
  return c.valeurs;
}

/** Les valeurs du choix d'id `id` de l'inspecteur. */
function valeursDeLInspecteur(e: Edition, id: string): Bouton[] {
  const c = e.vue.zones['editeur.inspecteur'].find((el) => el.id === id);
  if (c?.type !== 'choix' && c?.type !== 'liste') throw new Error(`aucun choix ${id}`);
  return c.valeurs;
}

/** Le paquet de test, sa scène de l'éditeur en tête : la scène qu'`editer { ouvrir }` édite d'abord (`ouvrirLEdition`). */
const deLEditeur = (sc: { id: string }) => sc.id === 'scene-de-l-editeur';
const campagneDeLEditeur = campagneDuPaquet({ ...paquetDeTest, scenes: [...paquetDeTest.scenes.filter(deLEditeur), ...paquetDeTest.scenes.filter((sc) => !deLEditeur(sc))] }, file);
/** Le contenu du jeu de cette suite : la seule campagne de l'éditeur. */
const contenuDeLEditeur = { ...contenuDuCommun, campagnes: [campagneDeLEditeur] };
const CAMPAGNE = campagneDeLEditeur.id;
const COMMITES = await modelesCommites();
/** Le document que relit le dépôt jetable où s'écrit le texte `texte` d'un enregistrement. */
function reluDuDepot(texte: string): unknown {
  const depot = mkdtempSync(join(tmpdir(), 'editeur-3508-'));
  const fichier = join(depot, 'paquet-de-test.json');
  writeFileSync(fichier, texte);
  const relu: unknown = JSON.parse(readFileSync(fichier, 'utf8'));
  rmSync(depot, { recursive: true, force: true });
  return relu;
}
const point = (x: number, y: number) => ({ case: { x, y }, f: { x, y } });

describe('l’éditeur de carte par le pont', () => {
  it('sans carte ouverte, un geste se refuse ; une campagne inconnue aussi', () => {
    const { appel } = table(undefined, null, contenuDeLEditeur);
    expect(erreurDe(appel('editer', { edition: { geste: 'annuler' } })).message).toBe('editer : aucune carte ouverte, editer { ouvrir } d’abord');
    expect(erreurDe(appel('editer', { ouvrir: 'nulle-part' })).categorie).toBe('validation');
    expect(erreurDe(appel('editer', { ouvrir: CAMPAGNE, edition: { geste: 'annuler' } })).categorie).toBe('validation');
  });

  it('peindre une case : la surcouche pendant le trait, le monde au relâché, annuler le rend tel qu’à l’ouverture', () => {
    const { appel } = table(undefined, null, contenuDeLEditeur);
    const jouer = (edition: unknown) => editionDe(appel('editer', { edition }));
    const presser = (b: Bouton) => editionDe(appel('editer', b.jeu));
    const ouverte = editionDe(appel('editer', { ouvrir: CAMPAGNE }));
    expect(ouverte.vue.zones['editeur.titre']).toHaveLength(1);
    expect(boutonDe(ouverte, 'outil/select').presse).toBe(true);
    expect(ouverte.monde!.morceaux.length, 'le manifeste du monde de la scène, à l’ouverture').toBeGreaterThan(0);
    expect(ouverte.retrait, 'et le masque de la couche éditée').toMatchObject({ largeur: expect.any(Number), rangees: 2 * ouverte.monde!.hauteurs.length * ouverte.monde!.hauteurs[0].rangees.length });
    expect(boutonDe(ouverte, 'annuler').refus).toBe('Rien à annuler');

    const visee = jouer({ geste: 'appui', point: point(1, 1) });
    expect(visee.monde, 'un appui de sélection n’écrit rien').toBeUndefined();
    const avant = visee.vue.zones['editeur.pointee'][0].texte;
    expect(avant).toMatch(/^Case 1, 1 · couche 0 · /);
    jouer({ geste: 'relache', point: point(1, 1) });

    const terrain = presser(boutonDe(visee, 'outil/tile'));
    const autre = valeursDe(terrain, 'terrains').find((b) => !avant.includes(` · ${b.libelle} · `))!;
    presser(autre);
    const trait = jouer({ geste: 'appui', point: point(1, 1) });
    expect(trait.surcouche.cases, 'la case peinte, à la surcouche').toEqual([{ x: 1, y: 1, z: 0 }]);
    expect(trait.monde, 'pendant le trait, le monde ne se rend pas').toBeUndefined();
    expect(trait.vue.zones['editeur.pointee'][0].texte).toContain(` · ${autre.libelle} · `);
    const fini = jouer({ geste: 'relache', point: point(1, 1) });
    expect(fini.surcouche.cases).toEqual([]);
    expect(fini.monde, 'au relâché, le monde peint').toBeDefined();
    const empreinteAvant = new Map(ouverte.monde!.morceaux.map((m) => [m.cle, m.empreinte]));
    const bouges = fini.monde!.morceaux.filter((m) => empreinteAvant.get(m.cle) !== m.empreinte);
    expect(bouges.length, 'des morceaux ont bougé').toBeGreaterThan(0);
    expect(bouges.map((m) => m.cle).filter((cle) => !/^(sol|pose)\/0\/0\/0$/.test(cle)), 'seuls ceux du bloc de la case peinte').toEqual([]);
    const recus = appel('morceaux', { source: 'edition', volume: bouges.map((m) => m.cle), toits: [], couronnes: [] }) as unknown as MorceauxDuPont;
    expect(recus.volume.map((m) => [m.cle, m.empreinte]), 'morceaux, source edition, les rend tels qu’au manifeste').toEqual(bouges.map((m) => [m.cle, m.empreinte]));
    const cles = fini.monde!.morceaux.map((m) => m.cle);
    const tous = appel('morceaux', { source: 'edition', volume: ['sol/99/0/0', ...[...cles].reverse()], toits: [], couronnes: [] }) as unknown as MorceauxDuPont;
    expect(cles.length, 'plusieurs morceaux').toBeGreaterThan(1);
    expect(tous.volume.map((m) => m.cle), 'dans l’ordre du manifeste, l’inconnue omise').toEqual(cles);

    const annule = presser(boutonDe(fini, 'annuler'));
    expect(annule.monde).toEqual(ouverte.monde);
    expect(boutonDe(annule, 'retablir').refus).toBeNull();
  });

  it('pendant une glisse, morceaux source edition rend la scène du dernier manifeste ; au relâché, celle du neuf', () => {
    const { appel } = table(undefined, null, contenuDeLEditeur);
    const jouer = (edition: unknown) => editionDe(appel('editer', { edition }));
    const presser = (b: Bouton) => editionDe(appel('editer', b.jeu));
    const ouverte = editionDe(appel('editer', { ouvrir: CAMPAGNE }));
    const avant = jouer({ geste: 'appui', point: point(1, 1) }).vue.zones['editeur.pointee'][0].texte;
    jouer({ geste: 'relache', point: point(1, 1) });
    presser(valeursDe(presser(boutonDe(ouverte, 'outil/tile')), 'terrains').find((b) => !avant.includes(` · ${b.libelle} · `))!);
    jouer({ geste: 'appui', point: point(1, 1) });
    const glisse = jouer({ geste: 'glisse', point: point(2, 1) });
    expect([glisse.monde, glisse.surcouche.cases.length], 'la glisse ne rend que la surcouche').toEqual([undefined, 2]);
    const cles = ouverte.monde!.morceaux.map((m) => m.cle);
    const pendant = appel('morceaux', { source: 'edition', volume: cles, toits: [], couronnes: [] }) as unknown as MorceauxDuPont;
    expect(pendant.volume.map((m) => [m.cle, m.empreinte]), 'les morceaux de l’ouverture').toEqual(ouverte.monde!.morceaux.map((m) => [m.cle, m.empreinte]));
    const fini = jouer({ geste: 'relache', point: point(2, 1) });
    const bouges = fini.monde!.morceaux.filter((m) => ouverte.monde!.morceaux.find((o) => o.cle === m.cle)?.empreinte !== m.empreinte);
    expect(bouges.length, 'le trait relâché change des morceaux').toBeGreaterThan(0);
    const apres = appel('morceaux', { source: 'edition', volume: bouges.map((m) => m.cle), toits: [], couronnes: [] }) as unknown as MorceauxDuPont;
    expect(apres.volume.map((m) => [m.cle, m.empreinte]), 'ceux du manifeste neuf').toEqual(bouges.map((m) => [m.cle, m.empreinte]));
  });

  it('un geste que les zones n’offrent pas, ou un point mal formé, se refuse ; un bouton refusé se refuse en règle', () => {
    const { appel } = table(undefined, null, contenuDeLEditeur);
    appel('editer', { ouvrir: CAMPAGNE });
    expect(erreurDe(appel('editer', { edition: { geste: 'pinceau', taille: 3 } })).categorie, 'pas de pinceau en sélection').toBe('validation');
    expect(erreurDe(appel('editer', { edition: { geste: 'appui', point: { case: { x: 1.5, y: 1 }, f: { x: 1.5, y: 1 } } } })).categorie).toBe('validation');
    expect(erreurDe(appel('editer', { edition: { geste: 'couche', z: 4 } })).categorie, 'une couche absente').toBe('validation');
    expect(erreurDe(appel('editer', { edition: { geste: 'annuler' } }))).toEqual({ categorie: 'regle', message: 'Rien à annuler' });
    expect(erreurDe(appel('editer', { edition: { geste: 'retirerCouche' } }))).toEqual({ categorie: 'regle', message: 'Le rez ne se retire pas' });
  });

  it('les couches : en ajouter une l’édite, en changer rend le monde de la couche éditée, retirer l’éditée rend le rez', () => {
    const { appel } = table(undefined, null, contenuDeLEditeur);
    const presser = (b: Bouton) => editionDe(appel('editer', b.jeu));
    const rez = editionDe(appel('editer', { ouvrir: CAMPAGNE }));
    expect([boutonDe(rez, 'couche/0').presse, rez.vue.couche]).toEqual([true, 0]);
    const ajoutee = presser(boutonDe(rez, 'couche/ajouter'));
    const z = ajoutee.vue.couche;
    expect(z, 'la couche ajoutée, au-dessus de la plus haute, s’édite').toBeGreaterThan(0);
    expect([boutonDe(ajoutee, `couche/${z}`).presse, ajoutee.monde !== undefined]).toEqual([true, true]);
    const auRez = presser(boutonDe(ajoutee, 'couche/0'));
    expect([auRez.vue.couche, auRez.monde !== undefined]).toEqual([0, true]);
    expect(presser(boutonDe(auRez, 'outil/tile')).monde, 'un outil choisi ne rend pas le monde').toBeUndefined();
    const retiree = presser(boutonDe(presser(boutonDe(auRez, `couche/${z}`)), 'couche/retirer'));
    expect([boutonDe(retiree, 'couche/0').presse, retiree.vue.couche]).toEqual([true, 0]);
    expect(() => boutonDe(retiree, `couche/${z}`)).toThrow();
  });
});

describe('l’éditeur de carte par le pont, les côtés de marches (#4471)', () => {
  it('l’ouverture rend avec le monde les côtés des cases de marches de la couche éditée', () => {
    const { appel } = table(undefined, null, contenuDeLEditeur);
    const ouverte = editionDe(appel('editer', { ouvrir: CAMPAGNE }));
    expect(ouverte.cotesDeMarches!.length, 'la volée de la scène de l’éditeur').toBeGreaterThan(0);
    expect(ouverte.cotesDeMarches).toEqual(cotesDeMarchesDeLaCouche(paquetDuJeu(campagneDeLEditeur).scenes[0], ouverte.vue.couche));
  });
});

describe('l’éditeur de carte par le pont, les murs', () => {
  it('l’outil murs pose une porte du matériau choisi sur l’arête la plus proche ; la sélection la décrit ; annuler la retire', () => {
    const { appel } = table(undefined, null, contenuDeLEditeur);
    const jouer = (edition: unknown) => editionDe(appel('editer', { edition }));
    const presser = (b: Bouton) => editionDe(appel('editer', b.jeu));
    const ouverte = editionDe(appel('editer', { ouvrir: CAMPAGNE }));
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

describe('l’éditeur de carte par le pont, les entités', () => {
  it('l’outil décor pose le décor choisi, repéré et inspecté ; le formulaire le nomme ; il s’oriente, se copie, se colle sur la case pointée, se supprime', () => {
    const { appel } = table(undefined, null, contenuDeLEditeur);
    const jouer = (edition: unknown) => editionDe(appel('editer', { edition }));
    const presser = (b: Bouton) => editionDe(appel('editer', b.jeu));
    const ouverte = editionDe(appel('editer', { ouvrir: CAMPAGNE }));
    const decors = presser(boutonDe(ouverte, 'outil/prop'));
    const decor = valeursDe(decors, 'decors')[1];
    presser(decor);
    const pose = jouer({ geste: 'appui', point: point(1, 1) });
    jouer({ geste: 'relache', point: point(1, 1) });
    const repere = pose.surcouche.reperes.find((r) => r.choisi)!;
    expect(repere).toMatchObject({ sorte: 'prop', x: 1, y: 1, z: 0, nom: decor.libelle });
    expect(pose.vue.zones['editeur.pointee'].map((l) => l.texte)).toContain(`Décor « ${decor.libelle} » · case 1, 1 · couche 0`);
    expect(pose.vue.zones['editeur.inspecteur'].find((e) => e.type === 'formulaire')).toMatchObject({ verbe: 'nommer', champs: [{ type: 'saisieTexte', nom: 'nom', valeur: decor.libelle }] });

    const nomme = editionDe(appel('editer', { type: 'nommer', args: ['Comptoir'] }));
    expect(nomme.surcouche.reperes.find((r) => r.choisi)?.nom).toBe('Comptoir');
    expect(erreurDe(appel('editer', { type: 'nommer', args: [3] })).categorie).toBe('validation');
    expect(erreurDe(appel('editer', { type: 'renommer', args: ['x'] })).categorie).toBe('validation');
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
    expect(supprimee.monde, 'le monde suit l’écriture').toBeDefined();
  });

  it('l’outil entrée pose une entrée nommée, que le formulaire renomme et que la case pointée décrit', () => {
    const { appel } = table(undefined, null, contenuDeLEditeur);
    const jouer = (edition: unknown) => editionDe(appel('editer', { edition }));
    const presser = (b: Bouton) => editionDe(appel('editer', b.jeu));
    presser(boutonDe(editionDe(appel('editer', { ouvrir: CAMPAGNE })), 'outil/entry'));
    const posee = jouer({ geste: 'appui', point: point(1, 1) });
    const nom = posee.surcouche.reperes.find((r) => r.choisi && r.sorte === 'entree')!.nom;
    const renommee = editionDe(appel('editer', { type: 'nommer', args: ['cour-des-coches'] }));
    expect(renommee.surcouche.reperes.find((r) => r.choisi)).toMatchObject({ sorte: 'entree', nom: 'cour-des-coches', x: 1, y: 1 });
    expect(renommee.vue.zones['editeur.pointee'].map((l) => l.texte)).toContain('Entrée « cour-des-coches » · case 1, 1 · couche 0');
    expect(nom).not.toBe('cour-des-coches');
  });
});

describe('l’éditeur de carte par le pont, les zones', () => {
  /** Une table ouverte sur la campagne, l'outil Zone pris à la sorte `sorte`, et la zone tracée du rectangle (2, 2)–(3, 3). */
  function tracee(sorte: string) {
    const { appel } = table(undefined, null, contenuDeLEditeur);
    const jouer = (edition: unknown) => editionDe(appel('editer', { edition }));
    const presser = (b: Bouton) => editionDe(appel('editer', b.jeu));
    const outil = presser(boutonDe(editionDe(appel('editer', { ouvrir: CAMPAGNE })), 'outil/zone'));
    expect(valeursDe(outil, 'zones').map((b) => b.id)).toEqual(['zone/room', 'zone/trigger', 'zone/rest', 'zone/effect', 'zone/jouable']);
    presser(boutonDe(outil, `zone/${sorte}`));
    jouer({ geste: 'appui', point: point(2, 2) });
    expect(jouer({ geste: 'glisse', point: point(3, 3) }).surcouche.cases, 'le rectangle tiré, en surcouche').toHaveLength(4);
    return { appel, jouer, presser, posee: jouer({ geste: 'relache', point: point(3, 3) }) };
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
    const { appel, jouer, presser, posee } = tracee('effect');
    expect(posee.surcouche.zones.find((z) => z.choisi)).toMatchObject({ sorte: 'zone', nom: 'Piège' });
    const nommee = editionDe(appel('editer', { type: 'nommer', args: ['Fosse'] }));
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
    const { appel, presser, posee } = tracee('effect');
    const inspecteur = (e: Edition) => e.vue.zones['editeur.inspecteur'];
    const identifiee = editionDe(appel('editer', { type: 'identifier', args: ['fosse-aux-loups'] }));
    expect(inspecteur(identifiee).find((el) => el.id === 'identifier')).toMatchObject({ type: 'formulaire', champs: [{ valeur: 'fosse-aux-loups' }] });
    expect(erreurDe(appel('editer', { type: 'identifier', args: [] })).categorie, 'sans identifiant saisi').toBe('validation');

    const opaque = presser(boutonDe(identifiee, 'zone/blocksLoS'));
    expect(boutonDe(opaque, 'zone/blocksLoS').presse).toBe(true);
    const barree = presser(boutonDe(opaque, 'zone/barrier'));
    expect([boutonDe(barree, 'zone/barrier').presse, boutonDe(presser(boutonDe(barree, 'zone/barrier')), 'zone/barrier').presse]).toEqual([true, false]);
    expect(valeursDeLInspecteur(barree, 'valeur/barrier/blockGroups/ajouter').map((v) => (v.jeu as { args: unknown[] }).args.slice(1)), 'barrée, elle offre les groupes qu’elle bloque, au catalogue des Groupes d’appartenance').toEqual(idsDeLaSousListe('groupe', CIBLE_D_APPARTENANCE, catalogueDuProcessus()).map((id) => [['barrier', 'blockGroups', 0], id]));
    expect(inspecteur(opaque).some((el) => el.id.startsWith('valeur/barrier')), 'ouverte, aucun').toBe(false);

    expect(inspecteur(posee).find((el) => el.id === 'zone/couvre')).toMatchObject({ type: 'ligne', texte: 'Aucune entrée de fiche couverte.' });
    const offerte = (inspecteur(barree).find((el) => el.id === 'zone/couvre/ajouter') as Choix).valeurs[0];
    const couverte = presser(offerte);
    const id = offerte.id.slice('zone/couvre/ajouter/'.length);
    expect(inspecteur(couverte).find((el) => el.id === `zone/couvre/${id}`)).toMatchObject({ type: 'ligne', texte: `Couvre ${offerte.libelle}` });
    expect((inspecteur(couverte).find((el) => el.id === 'zone/couvre/ajouter') as Choix).valeurs.some((v) => v.id === offerte.id), 'une entrée couverte ne s’offre plus').toBe(false);
    expect(inspecteur(presser(boutonDe(couverte, `zone/couvre/retirer/${id}`))).find((el) => el.id === 'zone/couvre')?.type, 'retirée, la zone n’en couvre aucune').toBe('ligne');
  });

  it('un déclencheur se renomme, sous un nom libre seulement, et couvre une entrée de fiche', () => {
    const { appel, presser, posee } = tracee('trigger');
    const renomme = editionDe(appel('editer', { type: 'nommer', args: ['arrivee-au-relais'] }));
    expect(renomme.surcouche.zones.find((z) => z.choisi)).toMatchObject({ sorte: 'declencheur', nom: 'arrivee-au-relais' });
    const ancien = posee.surcouche.zones.find((z) => z.choisi)!.nom;
    expect(renomme.surcouche.zones.some((z) => z.nom === ancien), 'le déclencheur ne garde pas son ancien nom').toBe(false);
    const couvert = presser((renomme.vue.zones['editeur.inspecteur'].find((el) => el.id === 'zone/couvre/ajouter') as Choix).valeurs[0]);
    expect((couvert.vue.zones['editeur.inspecteur'].find((el) => el.id === 'zone/couvre/retirer') as Choix).valeurs).toHaveLength(1);
  });
});

describe('l’éditeur de carte par le pont, la logique (#3606 M3b2)', () => {
  /** Une table ouverte sur la campagne et le dialogue neuf que la zone Logique y ajoute, sélectionné. */
  function ajoute() {
    const { appel } = table(undefined, null, contenuDeLEditeur);
    const jouer = (edition: unknown) => editionDe(appel('editer', { edition }));
    const presser = (b: Bouton) => editionDe(appel('editer', b.jeu));
    const ouverte = editionDe(appel('editer', { ouvrir: CAMPAGNE }));
    const avant = ouverte.vue.zones['editeur.logique'].find((el) => el.id === 'logique/dialogue') as Ligne;
    const ajoutee = presser(boutonDe(ouverte, 'logique/dialogue/ajouter'));
    return { appel, jouer, presser, ouverte, avant, ajoutee };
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
    expect(ajoutee.vue.zones['editeur.inspecteur'].map((el) => el.id).filter((id) => /^valeur\/nodes\/0\/[^/]+$/.test(id)), 'l’identité d’un nœud, clé de sa liste, ne se saisit pas : elle se change par son geste dédié (#4234)').toEqual(['valeur/nodes/0/choices', 'valeur/nodes/0/desc', 'valeur/nodes/0/retirer']);
    expect(boutonDe(ajoutee, 'dialogue/supprimer').refus, 'un dialogue que rien ne désigne se retire').toBeNull();
  });

  it('sélectionner un porteur de la liste ouvre son inspecteur ; un déclencheur s’y sélectionne aussi', () => {
    const { presser, ajoutee, appel } = ajoute();
    const id = ((inspecte(ajoutee, 'nommer') as Formulaire).champs[0] as { valeur: string }).valeur;
    const scene = presser(boutonDe(editionDe(appel('editer', { edition: { geste: 'outil', outil: { mode: 'selection' } } })), 'logique/dialogue/ajouter'));
    expect(inspecte(scene, 'nommer')).not.toMatchObject({ champs: [{ valeur: id }] });
    const reprise = presser(boutonDe(scene, `logique/dialogue/${id}`));
    expect(boutonDe(reprise, `logique/dialogue/${id}`).presse).toBe(true);
    expect(inspecte(reprise, 'nommer')).toMatchObject({ champs: [{ valeur: id }] });
    const declencheurs = reprise.vue.zones['editeur.logique'].find((el) => el.id === 'logique/declencheur/liste') as Choix | undefined;
    if (declencheurs) expect(inspecte(presser(declencheurs.valeurs[0]), 'zone/uneFois')?.type, 'le déclencheur s’inspecte comme sur la carte').toBe('bouton');
  });

  it('un dialogue se renomme ; un nœud ajouté porte son identifiant, se renomme, et le départ le suit', () => {
    const { appel, presser, ajoutee } = ajoute();
    const renomme = editionDe(appel('editer', { type: 'nommer', args: ['accueil-du-relais'] }));
    expect(boutonDe(renomme, 'logique/dialogue/accueil-du-relais').presse).toBe(true);
    const noeud = valeursDeLInspecteur(renomme, 'valeur/nodes/ajouter').find((b) => b.libelle === 'n2')!;
    const deux = presser(noeud);
    expect(inspecte(deux, 'dialogue/noeud/n2')).toMatchObject({ type: 'ligne', texte: 'n2' });
    expect((inspecte(deux, 'identifier/noeud/n2') as Formulaire).champs.map((c) => c.type)).toEqual(['fixe', 'saisieTexte']);
    const depart = presser(valeursDeLInspecteur(deux, 'valeur/start/id').find((b) => b.libelle === 'n2')!);
    expect(inspecte(depart, 'dialogue/noeud/n2')).toMatchObject({ texte: '▶ n2' });
    const renommee = editionDe(appel('editer', { type: 'identifier', args: ['n2', 'salut'] }));
    expect(inspecte(renommee, 'dialogue/noeud/salut')).toMatchObject({ texte: '▶ salut' });
    expect(inspecte(renommee, 'valeur/nodes/1')).toMatchObject({ texte: 'nœuds 2 « salut »' });
    expect(ajoutee.vue.zones['editeur.inspecteur'].some((el) => el.id === 'identifier/noeud/salut')).toBe(false);
  });

  it('chaque réponse d’un nœud porte le formulaire de son identifiant, adressée par son nœud ; le doublon dans le nœud se refuse dit, libre dans un autre (#4234)', () => {
    const { presser, appel } = ajoute();
    const reponse = (e: Edition, noeud: number) => presser(valeursDeLInspecteur(e, `valeur/nodes/${noeud}/choices/ajouter`)[0]);
    const deuxNoeuds = presser(valeursDeLInspecteur(editionDe(appel('editer', { type: 'nommer', args: ['reponses'] })), 'valeur/nodes/ajouter')[0]);
    const pleines = reponse(reponse(reponse(deuxNoeuds, 0), 0), 1);
    expect((inspecte(pleines, 'identifier/choix/n1/choix-0') as Formulaire).champs.map((c) => [c.type, c.type === 'fixe' ? c.valeur : null])).toEqual([['fixe', 'n1'], ['fixe', 'choix-0'], ['saisieTexte', null]]);
    expect(inspecte(pleines, 'identifier/choix/n2/choix-0')).toMatchObject({ type: 'formulaire', libelle: 'Identifier la réponse « choix-0 »' });
    const renommee = editionDe(appel('editer', { type: 'identifier', args: ['n1', 'choix-0', 'accepter'] }));
    expect(['identifier/choix/n1/accepter', 'identifier/choix/n1/choix-1', 'identifier/choix/n2/choix-0'].map((id) => inspecte(renommee, id)?.type)).toEqual(['formulaire', 'formulaire', 'formulaire']);
    expect(erreurDe(appel('editer', { type: 'identifier', args: ['n1', 'choix-1', 'accepter'] }))).toMatchObject({ categorie: 'regle', message: 'Identifiant « accepter » déjà porté par la réponse 1' });
    expect(erreurDe(appel('editer', { type: 'identifier', args: ['n2', 'choix-1', 'x'] })).categorie, 'la réponse d’un autre nœud ne s’adresse pas par celui-ci').toBe('validation');
    const ailleurs = editionDe(appel('editer', { type: 'identifier', args: ['n2', 'choix-0', 'accepter'] }));
    expect(inspecte(ailleurs, 'identifier/choix/n2/accepter')?.type).toBe('formulaire');
  });

  it('un dialogue qu’un personnage désigne ne se supprime pas, la raison dite ; désigné ailleurs, il se supprime', () => {
    const { appel, jouer, presser, ajoutee } = ajoute();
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
    expect(erreurDe(appel('editer', boutonDe(dialogue, 'dialogue/supprimer').jeu))).toMatchObject({ categorie: 'regle', message: refus });
    const libre = presser(boutonDe(dialogue, 'annuler'));
    const retenu = presser(boutonDe(libre, `logique/dialogue/${id}`));
    expect(boutonDe(retenu, 'dialogue/supprimer').refus, 'plus désigné, il se retire').toBeNull();
    const supprime = presser(boutonDe(retenu, 'dialogue/supprimer'));
    expect((supprime.vue.zones['editeur.logique'].find((el) => el.id === 'logique/dialogue/liste') as Choix | undefined)?.valeurs.some((b) => b.libelle === id) ?? false).toBe(false);
  });
});

describe('l’éditeur de carte par le pont, la rencontre (#3606 M4c)', () => {
  /** Une table ouverte sur la campagne, sa première scène éditée. */
  function ouverte() {
    const { appel } = table(undefined, null, contenuDeLEditeur);
    const jouer = (edition: unknown) => editionDe(appel('editer', { edition }));
    const presser = (b: Bouton) => editionDe(appel('editer', b.jeu));
    return { appel, jouer, presser, e: editionDe(appel('editer', { ouvrir: CAMPAGNE })) };
  }
  const inspecte = (e: Edition, id: string) => e.vue.zones['editeur.inspecteur'].find((el) => el.id === id);
  /** Les ids des éléments de l'inspecteur, et des valeurs de ses choix, sous `prefixe`. */
  const idsSous = (e: Edition, prefixe: string) => e.vue.zones['editeur.inspecteur']
    .flatMap((el) => (el.type === 'choix' || el.type === 'liste' ? [el.id, ...el.valeurs.map((v) => v.id)] : [el.id])).filter((id) => id.startsWith(prefixe));

  it('« Ajouter une rencontre » la crée sélectionnée, son inspecteur à son formulaire ; un personnage s’y enrôle à son inspecteur, et la liste des membres n’écrit que leur monture', () => {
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
    expect(idsSous(inspectee, 'valeur/members')).toEqual(['valeur/members', 'valeur/members/0', 'valeur/members/0/mount', 'valeur/members/0/mount/false', 'valeur/members/0/mount/true', 'valeur/members/0/mount/aucune']);
  });

  it('une rencontre renommée l’est dans le « Démarrer un combat » du déclencheur qui la lance', () => {
    const { appel, presser, e } = ouverte();
    presser(boutonDe(e, 'logique/rencontre/rencontre-de-l-editeur'));
    const renommee = editionDe(appel('editer', { type: 'nommer', args: ['enc-cour'] }));
    expect(boutonDe(renommee, 'logique/rencontre/enc-cour').presse).toBe(true);
    const declencheur = presser(boutonDe(renommee, 'logique/declencheur/combat-de-l-editeur'));
    const lance = declencheur.vue.zones['editeur.inspecteur'].flatMap((el) => (el.type === 'choix' || el.type === 'liste') && el.id.endsWith('/encounter/id') ? el.valeurs.filter((v) => v.presse).map((v) => v.libelle) : []);
    expect(lance).toEqual(['enc-cour']);
  });

  it('une rencontre qu’une embuscade de route lance se renomme, à cette embuscade aussi ; la supprimer reste refusé, la route dite à l’auteur', () => {
    const { appel, presser, e } = ouverte();
    const choisie = presser(boutonDe(e, 'logique/rencontre/rencontre-de-l-editeur'));
    expect((inspecte(choisie, 'nommer') as Formulaire).refus).toBeNull();
    const renommee = editionDe(appel('editer', { type: 'nommer', args: ['enc-bois'] }));
    expect(boutonDe(renommee, 'logique/rencontre/enc-bois').presse).toBe(true);
    const supprimer = boutonDe(renommee, 'rencontre/supprimer');
    expect([supprimer.refus?.includes('« enc-bois »'), supprimer.refus?.includes('« route-a-c »')]).toEqual([true, true]);
    expect(erreurDe(appel('editer', supprimer.jeu))).toEqual(expect.objectContaining({ categorie: 'regle', message: supprimer.refus }));
  });

  /** La rencontre `enc` d'une scène à deux zones, choisie : les gestes de son objectif, et l'objectif enregistré. */
  function objectifOuvert() {
    const zone = (id: string, x: number) => ({ id, label: id, area: { kind: 'rect', x, y: 1, w: 1, h: 1 } });
    const scene = { ...emptyScene('buts', 6, 6), encounters: [{ id: 'enc' }], effectZones: [zone('puits', 1), zone('porche', 3)] };
    const { appel } = table();
    let e = editionDe(appel('editer', { ouvrir: paquetDeTest.id, projet: JSON.stringify({ ...paquetDeTest, scenes: [scene, ...paquetDeTest.scenes] }) }));
    const presser = (b: Bouton) => { e = editionDe(appel('editer', b.jeu)); };
    const options = (champ: string) => valeursDeLInspecteur(e, `valeur/victoryCondition/${champ}`);
    const choisir = (champ: string, libelle: string) => presser(options(champ).find((b) => b.libelle === libelle)!);
    const saisir = (champ: string, valeur: number) => {
      const [porteur, chemin] = (inspecte(e, `valeur/victoryCondition/${champ}`) as Formulaire).champs.map((c) => (c.type === 'fixe' ? c.valeur : undefined));
      e = editionDe(appel('editer', { type: 'valeur', args: [porteur, chemin, valeur] }));
    };
    const objectif = () => (JSON.parse(editionDe(appel('editer', boutonDe(e, 'enregistrer').jeu)).depot!.texte) as { scenes: Scene[] }).scenes[0].encounters[0].victoryCondition;

    presser(boutonDe(e, 'logique/rencontre/enc'));
    return { presser, options, choisir, saisir, objectif, dansLInspecteur: (champ: string) => boutonDe(e, `valeur/victoryCondition/${champ}`) };
  }

  it('chaque arrivée d’un objectif se saisit, son camp compris (MyEdO/game#5215)', () => {
    const { presser, options, choisir, saisir, objectif, dansLInspecteur } = objectifOuvert();
    choisir('type', 'Atteindre une zone');
    for (let n = 0; n < 2; n++) presser(dansLInspecteur('arrivees/ajouter'));
    choisir('arrivees/1/camp', 'ennemis');
    saisir('arrivees/1/rect/x', 4);
    saisir('arrivees/1/nombre', 2);
    presser(options('arrivees/1/avecLObjet').find((b) => b.id.endsWith('/true'))!);
    expect(objectif()).toEqual({ type: 'reachZone', arrivees: [
      { camp: 'groupe', rect: { x: 0, y: 0, w: 1, h: 1 }, nombre: 1 }, { camp: 'ennemis', rect: { x: 4, y: 0, w: 1, h: 1 }, nombre: 2, avecLObjet: true },
    ] });
  });

  it('les zones de la scène à tenir, le Round et le camp d’une égalité se saisissent (MyEdO/game#5215)', () => {
    const { choisir, saisir, objectif } = objectifOuvert();
    choisir('type', 'Tenir des zones');
    choisir('zones/ajouter', 'porche');
    choisir('zones/ajouter', 'puits');
    saisir('auRound', 6);
    choisir('egalite', 'ennemis');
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

describe('l’éditeur de carte par le pont, la carte du monde (#3606 M5)', () => {
  it('le menu Fichier ouvre la carte du monde, son inspecteur au formulaire de la carte, sans cran ; il rend la scène, à son inspecteur', () => {
    const { appel } = table(undefined, null, contenuDeLEditeur);
    const presser = (b: Bouton) => editionDe(appel('editer', b.jeu));
    const e = editionDe(appel('editer', { ouvrir: CAMPAGNE }));
    expect(boutonDe(e, 'document/scene').presse).toBe(true);
    const carte = presser(boutonDe(e, 'document/carte'));
    const ids = (x: Edition) => x.vue.zones['editeur.inspecteur'].map((el) => el.id);
    expect([boutonDe(carte, 'document/carte').presse, boutonDe(carte, 'annuler').refus !== null]).toEqual([true, true]);
    expect(ids(carte).filter((id) => /^valeur\/[^/]+(\/ajouter)?$/.test(id))).toEqual(['valeur/label', 'valeur/params/ajouter', 'valeur/depart/ajouter', 'valeur/activeAxes/ajouter']);
    const scene = presser(boutonDe(carte, 'document/scene'));
    expect([boutonDe(scene, 'document/scene').presse, ids(scene)]).toEqual([true, ids(e)]);
  });

  it('le menu Fichier ouvre les réglages sur un projet sans carte du monde', () => {
    const { appel } = table(undefined, null, contenuDeLEditeur);
    const { worldMap: _carte, ...projet } = paquetDeTest;
    const scene = editionDe(appel('editer', { ouvrir: projet.id, projet: JSON.stringify(projet) }));
    const bouton = scene.vue.zones['editeur.fichier'].find(({ id }) => id === 'document/projet');
    expect(bouton).toMatchObject({ libelle: 'Réglages du projet', presse: false });
    const reglages = editionDe(appel('editer', bouton!.jeu));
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
    const { appel } = table(undefined, null, contenuDeLEditeur);
    const presser = (b: Bouton) => editionDe(appel('editer', b.jeu));
    const e = editionDe(appel('editer', { ouvrir: CAMPAGNE }));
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
    const pose = editionDe(appel('editer', surLePlan('appui', 0.85, 0.15)));
    const neuf = choisi(pose)!;
    expect([lieux.includes(neuf), planDe(pose).points.find((p) => p.id === neuf)]).toEqual([false, { type: 'point', id: neuf, nom: expect.any(String), x: 0.85, y: 0.15, ton: 'alerte', elements: [] }]);
    expect([boutonDe(lieu, 'outil/lieu').presse, boutonDe(pose, 'annuler').refus]).toEqual([true, null]);
  });

  it('à l’outil Chemin, la route tirée se montre au plan jusqu’au pointeur puis se pose sur le lieu relâché ; son sens s’oriente à l’inspecteur ; « Relier à » la double depuis un lieu ; sans sélection, la carte se retire du projet', () => {
    const { appel } = table(undefined, null, contenuDeLEditeur);
    const presser = (b: Bouton) => editionDe(appel('editer', b.jeu));
    const pointer = (geste: 'appui' | 'glisse' | 'relache', u: number, v: number) => editionDe(appel('editer', surLePlan(geste, u, v)));
    const carte = presser(boutonDe(editionDe(appel('editer', { ouvrir: CAMPAGNE })), 'document/carte'));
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
    const identifiee = editionDe(appel('editer', { type: 'identifier', args: ['reikland'] }));
    expect(identifiee.vue.zones['editeur.inspecteur'].find((el) => el.id === 'identifier'), 'la carte s’identifie à son inspecteur').toMatchObject({ type: 'formulaire', champs: [{ valeur: 'reikland' }] });
    const retiree = presser(boutonDe(identifiee, 'carte/retirer'));
    expect([boutonDe(retiree, 'document/scene').presse, retiree.vue.zones['editeur.carte']]).toEqual([true, []]);
  });

  it('à l’outil Chemin, la route tirée entre deux lieux de même nom se pose, choisie, son inspecteur rendu', () => {
    const { appel } = table(undefined, null, contenuDeLEditeur);
    const presser = (b: Bouton) => editionDe(appel('editer', b.jeu));
    const pointer = (geste: 'appui' | 'glisse' | 'relache', u: number, v: number) => editionDe(appel('editer', surLePlan(geste, u, v)));
    const carte = presser(boutonDe(editionDe(appel('editer', { ouvrir: CAMPAGNE })), 'document/carte'));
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
    const { appel } = table(undefined, null, contenuDeLEditeur);
    const presser = (b: Bouton) => editionDe(appel('editer', b.jeu));
    const cliquer = (u: number, v: number) => { editionDe(appel('editer', surLePlan('appui', u, v))); return editionDe(appel('editer', surLePlan('relache', u, v))); };
    const carte = presser(boutonDe(editionDe(appel('editer', { ouvrir: CAMPAGNE })), 'document/carte'));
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
    const { appel } = table(undefined, null, contenuDeLEditeur);
    const presser = (b: Bouton) => editionDe(appel('editer', b.jeu));
    const cliquer = (u: number, v: number) => { editionDe(appel('editer', surLePlan('appui', u, v))); return editionDe(appel('editer', surLePlan('relache', u, v))); };
    const carte = presser(boutonDe(editionDe(appel('editer', { ouvrir: CAMPAGNE })), 'document/carte'));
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
    const { appel } = table(undefined, null, contenuDeLEditeur);
    const presser = (b: Bouton) => editionDe(appel('editer', b.jeu));
    const cliquer = (u: number, v: number) => { editionDe(appel('editer', surLePlan('appui', u, v))); return editionDe(appel('editer', surLePlan('relache', u, v))); };
    const carte = presser(boutonDe(editionDe(appel('editer', { ouvrir: CAMPAGNE })), 'document/carte'));
    presser(boutonDe(carte, 'outil/region'));
    for (const [u, v] of [[0.2, 0.6], [0.5, 0.6], [0.35, 0.9]]) cliquer(u, v);
    const tracee = cliquer(0.2, 0.6);
    const zone = /^<path d="([^"]+)"/.exec(planDe(tracee).decor.fragments.find((f) => f.includes('var(--carte-encre)') && f.includes('fill="none"'))!)![1];
    expect(planDe(tracee).surligne).toMatch(/^<path d="[^"]+" fill="none" stroke="var\(--or-eclat\)"/);
    expect(planDe(tracee).surligne).toContain(`d="${zone}"`);
  });

  it('une pose qu’un lieu glissé recouvre, que l’appui au plan ne désigne plus, se choisit à la zone Logique, s’inspecte et se supprime (#5630)', () => {
    const { appel } = table(undefined, null, contenuDeLEditeur);
    const presser = (b: Bouton) => editionDe(appel('editer', b.jeu));
    const pointer = (geste: 'appui' | 'glisse' | 'relache', u: number, v: number) => editionDe(appel('editer', surLePlan(geste, u, v)));
    const poses = (x: Edition) => (x.vue.zones['editeur.logique'].find((el) => el.id === 'logique/pose/liste') as Choix | undefined)?.valeurs ?? [];
    const carte = presser(boutonDe(editionDe(appel('editer', { ouvrir: CAMPAGNE })), 'document/carte'));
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
    const { appel } = table(undefined, null, contenuDeLEditeur);
    const presser = (b: Bouton) => editionDe(appel('editer', b.jeu));
    const pointer = (geste: 'appui' | 'glisse' | 'relache', u: number, v: number) => editionDe(appel('editer', surLePlan(geste, u, v)));
    const carte = presser(boutonDe(editionDe(appel('editer', { ouvrir: CAMPAGNE })), 'document/carte'));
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
    const { appel } = table(undefined, null, contenuDeLEditeur);
    const presser = (b: Bouton) => editionDe(appel('editer', b.jeu));
    const ecrire = (chemin: (string | number)[], valeur: unknown) => editionDe(appel('editer', { type: 'valeur', args: [{ sorte: 'route', id: 'route-a-c' }, chemin, valeur] }));
    const ids = (x: Edition) => x.vue.zones['editeur.inspecteur'].map((el) => el.id);
    const narratif = presser(boutonDe(editionDe(appel('editer', { ouvrir: CAMPAGNE })), 'document/narratif'));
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
    expect(ids(billet).filter((id) => /^valeur\/billets\/diligence\/prix\//.test(id))).toEqual(['valeur/billets/diligence/prix/interieur', 'valeur/billets/diligence/prix/exterieur']);
    const prix = ecrire(['billets', 'diligence', 'prix', 'interieur'], 30);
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
      (champ('valeur/billets/diligence/prix/interieur') as Formulaire).champs[2],
      valeursDeLInspecteur(fini, 'valeur/billets/diligence/depuis/id').find((b) => b.presse)?.libelle,
      valeursDeLInspecteur(fini, 'valeur/billets/diligence/suite/0').find((b) => b.presse)?.id,
      valeursDeLInspecteur(fini, 'valeur/billets/diligence/marchandage/presetId').find((b) => b.presse)?.id,
    ]).toEqual([expect.objectContaining({ valeur: 30 }), 'Lieu A', `valeur/billets/diligence/suite/0/${JSON.stringify('route-a-b')}`, vendeurs[0].id]);
    expect(refusDuRetraitDuMode(appel), 'le mode qui porte le billet ne se retire pas').toBe(true);
  });

  /** Le retrait du mode `diligence` de la route `route-a-c`, qui porte un billet, est-il refusé ? */
  const refusDuRetraitDuMode = (appel: ReturnType<typeof table>['appel']) => !appel('editer', { type: 'valeur', args: [{ sorte: 'route', id: 'route-a-c' }, ['modes'], ['pied']] }).ok;

  it('sur la carte sans sélection, les axes actifs du projet s’ajoutent parmi ceux du catalogue, et se retirent', () => {
    const { appel } = table(undefined, null, contenuDeLEditeur);
    const presser = (b: Bouton) => editionDe(appel('editer', b.jeu));
    const carte = presser(boutonDe(editionDe(appel('editer', { ouvrir: CAMPAGNE })), 'document/carte'));
    const offerts = valeursDeLInspecteur(carte, 'valeur/activeAxes/ajouter');
    expect(offerts.map((b) => b.libelle)).toContain('Mêlée');
    const ajoute = presser(offerts.find((b) => b.libelle === 'Mêlée')!);
    const retirer = ajoute.vue.zones['editeur.inspecteur'].flatMap((el) => (el.type === 'bouton' && el.id.startsWith('valeur/activeAxes/') && el.id.endsWith('/retirer') ? [el] : []));
    expect(retirer).toHaveLength(1);
    const retire = presser(retirer[0]);
    expect(valeursDeLInspecteur(retire, 'valeur/activeAxes/ajouter').map((b) => b.libelle)).toEqual(offerts.map((b) => b.libelle));
  });
});

describe('l’éditeur de carte par le pont, l’architecture', () => {
  it('un corps bâti sur la case pointée se nomme et se type ; un étage au-dessus devient la couche éditée, où se bâtit une partie ; le dernier étage ne se supprime pas', () => {
    const { appel } = table(undefined, null, contenuDeLEditeur);
    const jouer = (edition: unknown) => editionDe(appel('editer', { edition }));
    const presser = (b: Bouton) => editionDe(appel('editer', b.jeu));
    const outil = presser(boutonDe(editionDe(appel('editer', { ouvrir: CAMPAGNE })), 'outil/architecture'));
    expect(boutonDe(outil, 'batir/corps').refus).toBe('Appuyez d’abord sur une case de cette couche');
    jouer({ geste: 'appui', point: point(2, 2) });
    const pointee = jouer({ geste: 'relache', point: point(2, 2) });
    const bati = presser(boutonDe(pointee, 'batir/corps'));
    const corps = valeursDe(bati, 'corps').find((b) => b.presse)!;
    expect(bati.surcouche.zones.find((z) => z.sorte === 'partie')?.cases, 'sa partie de départ, la case pointée').toEqual([{ x: 2, y: 2, z: 0 }]);
    const nomme = editionDe(appel('editer', { type: 'nommer', args: ['Relais'] }));
    expect(valeursDe(nomme, 'corps').find((b) => b.presse)?.libelle).toBe('Relais');
    const style = (nomme.vue.zones['editeur.inspecteur'].find((el) => el.id === 'corps/style') as Choix).valeurs[1];
    expect(boutonDe(presser(style), style.id).presse).toBe(true);
    expect(boutonDe(nomme, 'architecture/supprimer').refus).toBeNull();

    const etage = presser(boutonDe(nomme, 'batir/etage'));
    expect(etage.vue.couche).toBe(1);
    expect(etage.vue.zones['editeur.inspecteur'].find((el) => el.id === 'etage')).toMatchObject({ type: 'ligne' });
    expect(boutonDe(etage, 'batir/partie').refus, 'la case pointée est au rez').toBe('Appuyez d’abord sur une case de cette couche');
    jouer({ geste: 'appui', point: point(4, 4) });
    const partie = presser(boutonDe(jouer({ geste: 'relache', point: point(4, 4) }), 'batir/partie'));
    expect(partie.surcouche.zones.find((z) => z.choisi)).toMatchObject({ sorte: 'partie', cases: [{ x: 4, y: 4, z: 1 }] });
    expect(partie.surcouche.poignee).toEqual({ x: 4, y: 4, z: 1 });

    const rez = presser(boutonDe(presser(boutonDe(partie, 'couche/0')), corps.id));
    expect(rez.vue.zones['editeur.inspecteur'].find((el) => el.id === 'corps/etages')).toMatchObject({ texte: '2 étages' });
  });

  it('une façade posée sur l’arête appuyée : son apparence, une ouverture à sa sorte, à sa position, retirée', () => {
    const { appel } = table(undefined, null, contenuDeLEditeur);
    const jouer = (edition: unknown) => editionDe(appel('editer', { edition }));
    const presser = (b: Bouton) => editionDe(appel('editer', b.jeu));
    presser(boutonDe(editionDe(appel('editer', { ouvrir: CAMPAGNE })), 'outil/architecture'));
    jouer({ geste: 'appui', point: point(2, 2) });
    const bati = presser(boutonDe(jouer({ geste: 'relache', point: point(2, 2) }), 'batir/corps'));
    presser(boutonDe(bati, 'architecture/facade'));
    const posee = jouer({ geste: 'appui', point: { case: { x: 2, y: 2 }, f: { x: 2, y: 1.55 } } });
    const inspecteur = (e: Edition) => e.vue.zones['editeur.inspecteur'];
    expect(boutonDe(posee, 'architecture/selection').presse, 'la façade posée, le clic revient à la sélection').toBe(true);
    expect(inspecteur(posee).find((el) => el.id === 'facade/apparence')).toMatchObject({ type: 'liste' });
    const apparence = (inspecteur(posee).find((el) => el.id === 'facade/apparence') as Choix).valeurs.find((v) => !v.presse)!;
    expect(boutonDe(presser(apparence), apparence.id).presse).toBe(true);

    const ouverte = presser(boutonDe(posee, 'baie/ajouter'));
    const sorte = inspecteur(ouverte).find((el) => el.id.startsWith('baie/') && el.id.endsWith('/sorte')) as Choix;
    const id = sorte.id.slice(0, -'/sorte'.length);
    expect(inspecteur(ouverte).find((el) => el.id === `${id}/position`)).toMatchObject({ texte: 'Position : 50 % de l’arête (défaut)' });
    const decalee = presser(boutonDe(ouverte, `${id}/position/plus`));
    expect(inspecteur(decalee).find((el) => el.id === `${id}/position`)).toMatchObject({ texte: 'Position : 55 % de l’arête' });
    const autre = sorte.valeurs.find((v) => !v.presse)!;
    expect(boutonDe(presser(boutonDe(decalee, autre.id)), autre.id).presse).toBe(true);
    const retiree = presser(boutonDe(decalee, `${id}/retirer`));
    expect(inspecteur(retiree).some((el) => el.id.startsWith(`${id}/`))).toBe(false);
  });

  it('la toiture d’un corps : son profil, sa pente réglée puis suivie, sa couverture ; une exclusion tirée sur la couche, puis retirée', () => {
    const { appel } = table(undefined, null, contenuDeLEditeur);
    const jouer = (edition: unknown) => editionDe(appel('editer', { edition }));
    const presser = (b: Bouton) => editionDe(appel('editer', b.jeu));
    const inspecteur = (e: Edition) => e.vue.zones['editeur.inspecteur'];
    presser(boutonDe(editionDe(appel('editer', { ouvrir: CAMPAGNE })), 'outil/architecture'));
    jouer({ geste: 'appui', point: point(2, 2) });
    const bati = presser(boutonDe(jouer({ geste: 'relache', point: point(2, 2) }), 'batir/corps'));
    expect(boutonDe(bati, 'toiture/profil/suit').presse, 'sans intention, le profil suit la portée').toBe(true);
    expect(boutonDe(presser(boutonDe(bati, 'toiture/profil/shed')), 'toiture/egout/aucun').presse, 'un appentis déclare son égout').toBe(true);

    const pente = (e: Edition) => inspecteur(e).find((el) => el.id === 'toiture/pente');
    const avant = pente(bati);
    const relevee = presser(boutonDe(bati, 'toiture/pente/plus'));
    expect(pente(relevee)).not.toEqual(avant);
    expect(boutonDe(relevee, 'toiture/pente/defaut').presse).toBe(false);
    expect(pente(presser(boutonDe(relevee, 'toiture/pente/defaut')))).toEqual(avant);
    const couverture = (inspecteur(bati).find((el) => el.id === 'toiture/couverture') as Choix).valeurs.find((v) => !v.presse && v.id !== 'toiture/couverture/suit')!;
    const couverte = presser(couverture);
    expect(boutonDe(couverte, couverture.id).presse).toBe(true);
    expect(boutonDe(couverte, 'toiture/couverture/suit').presse).toBe(false);

    presser(boutonDe(couverte, 'architecture/exclusion'));
    jouer({ geste: 'appui', point: point(3, 3) });
    jouer({ geste: 'glisse', point: point(4, 5) });
    const exclue = jouer({ geste: 'relache', point: point(4, 5) });
    expect(boutonDe(exclue, 'architecture/selection').presse, 'l’exclusion tirée, le clic revient à la sélection').toBe(true);
    expect(inspecteur(exclue).find((el) => el.id === 'toiture/exclusion/0')).toMatchObject({ texte: 'Exclusion de toiture : 2 × 3 cases depuis 3, 3 · couche 0' });
    expect(inspecteur(presser(boutonDe(exclue, 'toiture/exclusion/0/retirer'))).some((el) => el.id.startsWith('toiture/exclusion/'))).toBe(false);
  });

  it('une masse bâtie sur la case pointée : ses niveaux bornés à un, son profil, son faîtage, sa pente', () => {
    const { appel } = table(undefined, null, contenuDeLEditeur);
    const jouer = (edition: unknown) => editionDe(appel('editer', { edition }));
    const presser = (b: Bouton) => editionDe(appel('editer', b.jeu));
    const inspecteur = (e: Edition) => e.vue.zones['editeur.inspecteur'];
    presser(boutonDe(editionDe(appel('editer', { ouvrir: CAMPAGNE })), 'outil/architecture'));
    jouer({ geste: 'appui', point: point(2, 2) });
    const bati = presser(boutonDe(jouer({ geste: 'relache', point: point(2, 2) }), 'batir/corps'));
    const masse = presser(boutonDe(bati, 'batir/masse'));
    expect(masse.surcouche.zones.find((z) => z.choisi)).toMatchObject({ sorte: 'masse', cases: [{ x: 2, y: 2, z: 0 }] });
    expect(boutonDe(masse, 'masse/couche/0').presse).toBe(true);
    expect(inspecteur(masse).find((el) => el.id === 'masse/niveaux')).toMatchObject({ texte: 'Niveaux : 1' });
    expect(boutonDe(masse, 'masse/niveaux/moins').refus).toBe('Déjà au minimum');
    const haute = presser(boutonDe(masse, 'masse/niveaux/plus'));
    expect(inspecteur(haute).find((el) => el.id === 'masse/niveaux')).toMatchObject({ texte: 'Niveaux : 2' });
    expect(boutonDe(presser(boutonDe(haute, 'masse/faitage/y')), 'masse/faitage/y').presse).toBe(true);
    const appentis = presser(boutonDe(haute, 'masse/profil/shed'));
    expect(boutonDe(appentis, 'masse/egout/aucun').presse).toBe(true);
    expect(boutonDe(presser(boutonDe(appentis, 'masse/egout/S')), 'masse/egout/S').presse).toBe(true);
    expect(boutonDe(presser(boutonDe(appentis, 'masse/egout/cour')), 'masse/egout/cour')).toMatchObject({ libelle: 'Cour', presse: true });
    const pente = inspecteur(appentis).find((el) => el.id === 'masse/pente');
    expect(inspecteur(presser(boutonDe(appentis, 'masse/pente/moins'))).find((el) => el.id === 'masse/pente')).not.toEqual(pente);
  });

  it('sans corps, la façade et les ouvrages d’un corps se refusent', () => {
    const { appel } = table(undefined, null, contenuDeLEditeur);
    const outil = editionDe(appel('editer', boutonDe(editionDe(appel('editer', { ouvrir: CAMPAGNE })), 'outil/architecture').jeu));
    expect(boutonDe(outil, 'architecture/facade').refus).toBe('Aucun corps dans la scène');
    expect(['etage', 'partie', 'masse'].map((o) => boutonDe(outil, `batir/${o}`).refus)).toEqual(Array(3).fill('Aucun corps dans la scène'));
  });
});

describe('l’éditeur de carte par le pont, la scène', () => {
  it('sans sélection, l’inspecteur règle la scène : son nom, sa description, sa grille, son nord, sa météo, son relief, sa toiture, son repos, ses drapeaux', () => {
    const { appel } = table(undefined, null, contenuDeLEditeur);
    const presser = (b: Bouton) => editionDe(appel('editer', b.jeu));
    const inspecteur = (e: Edition) => e.vue.zones['editeur.inspecteur'];
    const champ = (e: Edition, verbe: string) => (inspecteur(e).find((el) => el.type === 'formulaire' && el.verbe === verbe) as Formulaire).champs[0];
    const ouverte = editionDe(appel('editer', { ouvrir: CAMPAGNE }));
    const texte = (e: Edition, id: string) => (inspecteur(e).find((el) => el.id === id) as Ligne).texte;
    const nombre = (e: Edition, id: string) => Number(/-?\d+/.exec(texte(e, id))![0]);
    expect(champ(ouverte, 'nommer')).toMatchObject({ valeur: ouverte.vue.zones['editeur.titre'][0].texte });
    expect(editionDe(appel('editer', { type: 'nommer', args: ['Relais de poste'] })).vue.zones['editeur.titre'][0]).toMatchObject({ texte: 'Relais de poste' });
    expect(champ(editionDe(appel('editer', { type: 'decrire', args: ['Une note'] })), 'decrire')).toMatchObject({ valeur: 'Une note' });
    expect(champ(editionDe(appel('editer', { type: 'decrire', args: [] })), 'decrire')).toMatchObject({ valeur: '' });

    const large = presser(boutonDe(ouverte, 'scene/bord/ouest/plus'));
    expect(nombre(large, 'scene/bord/est')).toBe(nombre(ouverte, 'scene/bord/est') + 1);
    expect(nombre(presser(boutonDe(large, 'scene/bord/nord/moins')), 'scene/bord/sud')).toBe(nombre(large, 'scene/bord/sud') - 1);
    expect(texte(large, 'scene/nord'), 'la scène ouverte ne déclare pas son nord').toBe('Nord : vers le haut du plan');
    const tourne = presser(boutonDe(large, 'scene/nord/plus'));
    expect(texte(tourne, 'scene/nord')).toBe('Nord : 15° dans le sens horaire');
    expect(boutonDe(presser(boutonDe(tourne, 'scene/nord/defaut')), 'scene/nord/defaut').presse).toBe(true);

    const meteo = valeursDeLInspecteur(tourne, 'scene/meteo').find((b) => !b.presse && b.id !== 'scene/meteo/aucune')!;
    expect(boutonDe(presser(meteo), meteo.id).presse).toBe(true);
    const falaise = valeursDeLInspecteur(tourne, 'scene/relief/cliff').find((b) => !b.presse)!;
    expect(boutonDe(presser(falaise), falaise.id).presse).toBe(true);
    const pente = presser(boutonDe(tourne, 'scene/toiture/pente/plus'));
    expect(nombre(pente, 'scene/toiture/pente')).toBe(nombre(tourne, 'scene/toiture/pente') + 5);
    const camp = boutonDe(pente, 'scene/repos/camp');
    expect(boutonDe(presser(camp), 'scene/repos/camp').presse).toBe(!camp.presse);
    expect((['grande', 'pietre', 'normale'] as const).map((q) => valeursDeLInspecteur(presser(boutonDe(pente, `scene/repos/qualite/${q}`)), 'scene/repos/qualite').filter((b) => b.presse).map((b) => b.id)),
      'l’auteur pose chacune des trois qualités de la scène (LDB 66 l.5)').toEqual([['scene/repos/qualite/grande'], ['scene/repos/qualite/pietre'], ['scene/repos/qualite/normale']]);
    const couchagesAuBouton = (e: Edition) => inspecteur(e).map((el) => el.id).filter((id) => id.startsWith('scene/repos/couchage/'));
    const auberge = boutonDe(pente, 'scene/repos/auberge');
    const [sansAuberge, aubergiste] = auberge.presse ? [presser(auberge), pente] : [pente, presser(auberge)];
    expect(couchagesAuBouton(sansAuberge), 'sans auberge, la scène ne vend rien').toEqual([]);
    expect(couchagesAuBouton(aubergiste), 'l’auberge de la scène vend celles du catalogue (#5149)').toEqual(['commune', 'chambre', 'grande', 'repas'].map((o) => `scene/repos/couchage/${o}/retirer`));
    const sansRepas = presser(boutonDe(aubergiste, 'scene/repos/couchage/repas/retirer'));
    expect([couchagesAuBouton(sansRepas), valeursDeLInspecteur(sansRepas, 'scene/repos/couchage/ajouter').map((b) => b.id)])
      .toEqual([[...['commune', 'chambre', 'grande'].map((o) => `scene/repos/couchage/${o}/retirer`), 'scene/repos/couchage/ajouter'], ['scene/repos/couchage/ajouter/repas']]);
    const revendu = presser(valeursDeLInspecteur(sansRepas, 'scene/repos/couchage/ajouter')[0]);
    expect(couchagesAuBouton(revendu), 'le repas revendu, la liste d’ajout se retire').toEqual(['commune', 'chambre', 'grande', 'repas'].map((o) => `scene/repos/couchage/${o}/retirer`));
    const auCatalogue = (e: Edition) => inspecteur(e).some((el) => el.id === 'scene/repos/couchages/retirer');
    expect([auCatalogue(aubergiste), auCatalogue(sansRepas)], 'le retour au catalogue n’apparaît qu’avec des couchages déclarés').toEqual([false, true]);
    const sansLAuberge = presser(boutonDe(sansRepas, 'scene/repos/auberge'));
    expect([couchagesAuBouton(sansLAuberge), auCatalogue(sansLAuberge)], 'sans auberge, ses couchages déclarés se retirent encore').toEqual([[], true]);
    const rendue = presser(boutonDe(sansLAuberge, 'scene/repos/couchages/retirer'));
    expect([auCatalogue(rendue), couchagesAuBouton(presser(boutonDe(rendue, 'scene/repos/auberge')))], 'retirées, l’auberge revend celles du catalogue')
      .toEqual([false, ['commune', 'chambre', 'grande', 'repas'].map((o) => `scene/repos/couchage/${o}/retirer`)]);
    const videe = ['commune', 'chambre', 'grande', 'repas'].reduce((e, o) => presser(boutonDe(e, `scene/repos/couchage/${o}/retirer`)), aubergiste);
    expect([couchagesAuBouton(videe), auCatalogue(videe)], 'vidée par clics, la liste déclarée se retire encore')
      .toEqual([['scene/repos/couchage/ajouter'], true]);
    const sansListe = presser(boutonDe(videe, 'scene/repos/couchages/retirer'));
    expect([auCatalogue(sansListe), couchagesAuBouton(sansListe)], 'retirée, le champ quitte la scène : celles du catalogue reviennent')
      .toEqual([false, ['commune', 'chambre', 'grande', 'repas'].map((o) => `scene/repos/couchage/${o}/retirer`)]);

    const drapeau = editionDe(appel('editer', { type: 'drapeau', args: ['pont-leve'] }));
    expect(boutonDe(drapeau, 'scene/drapeau/pont-leve').presse).toBe(true);
    expect(boutonDe(presser(boutonDe(drapeau, 'scene/drapeau/pont-leve')), 'scene/drapeau/pont-leve').presse).toBe(false);
    const retire = presser(boutonDe(drapeau, 'scene/drapeau/retirer/pont-leve'));
    expect(() => boutonDe(retire, 'scene/drapeau/pont-leve')).toThrow();
    expect(erreurDe(appel('editer', { type: 'drapeau', args: [' '] })).categorie).toBe('validation');
  });

  it('la validation relève le défaut que l’édition pose ; « Y aller » le suit en surcouche, à l’outil de sélection ; corrigé, il s’efface', () => {
    const { appel } = table(undefined, null, contenuDeLEditeur);
    const jouer = (edition: unknown) => editionDe(appel('editer', { edition }));
    const presser = (b: Bouton) => editionDe(appel('editer', b.jeu));
    const defaut = (e: Edition) => e.surcouche.zones.filter((z) => z.sorte === 'defaut');
    const releve = (e: Edition, rang: number) => (e.vue.zones['editeur.validation'][rang] as Ligne).texte;
    const ouverte = editionDe(appel('editer', { ouvrir: CAMPAGNE }));
    expect(releve(ouverte, 0)).toMatch(/^Validation : aucun défaut détecté/);

    const porte = { case: { x: 1, y: 1 }, f: { x: 1, y: 0.6 } };
    presser(boutonDe(presser(boutonDe(ouverte, 'outil/wall')), 'arete/door'));
    jouer({ geste: 'appui', point: porte });
    const isolee = jouer({ geste: 'relache', point: porte });
    const releves = isolee.vue.zones['editeur.validation'].filter((el): el is Ligne => el.type === 'ligne' && /^validation\/\d+$/.test(el.id)).map((l) => l.texte);
    expect(releves, 'chaque défaut de la porte posée seule, sur l’herbe').toEqual([
      expect.stringMatching(/^Avertissement : Mur en impasse à l’intérieur de la carte — le mur N de \(1,1\)/),
      expect.stringMatching(/^Avertissement : Mur en impasse à l’intérieur de la carte — le mur N de \(1,1\)/),
      expect.stringMatching(/^Avertissement : Porte posée sur une arête isolée — la porte N de \(1,1\)/),
    ]);
    expect(defaut(isolee), 'aucun défaut suivi avant « Y aller »').toEqual([]);

    const suivie = presser(boutonDe(isolee, `validation/${releves.findIndex((t) => t.includes('Porte posée'))}/aller`));
    expect(boutonDe(suivie, 'outil/select').presse).toBe(true);
    expect(defaut(suivie)).toEqual([{ sorte: 'defaut', nom: 'Défaut', cases: [{ x: 1, y: 1, z: 0 }], choisi: true }]);

    const corrigee = presser(boutonDe(suivie, 'annuler'));
    expect(releve(corrigee, 0)).toMatch(/^Validation : aucun défaut détecté/);
    expect(defaut(corrigee), 'le défaut corrigé ne se suit plus').toEqual([]);
  });
});

describe('l’éditeur de carte par le pont, les scènes du projet', () => {
  it('chaque scène du projet s’édite à sa pression, ses changements gardés ; une scène s’ajoute vide, se duplique, se retire, se renomme', () => {
    const { appel } = table(undefined, null, contenuDeLEditeur);
    const presser = (b: Bouton) => editionDe(appel('editer', b.jeu));
    const scenes = (e: Edition) => valeursDe({ ...e, vue: { ...e.vue, zones: { ...e.vue.zones, 'editeur.options': e.vue.zones['editeur.scenes'] } } }, 'scenes');
    const titre = (e: Edition) => e.vue.zones['editeur.titre'][0].texte;
    const derniere = (e: Edition) => scenes(e)[scenes(e).length - 1];
    const ouverte = editionDe(appel('editer', { ouvrir: CAMPAGNE }));
    const [premiere, seconde] = scenes(ouverte);
    expect(scenes(ouverte).length, 'les scènes de la campagne, la première éditée').toBeGreaterThan(1);
    expect([premiere.presse, seconde.presse]).toEqual([true, false]);

    editionDe(appel('editer', { type: 'nommer', args: ['Relais de poste'] }));
    const ailleurs = presser(seconde);
    expect([titre(ailleurs), scenes(ailleurs)[0].libelle, scenes(ailleurs)[1].presse]).toEqual([seconde.libelle, 'Relais de poste', true]);
    const revenue = presser(scenes(ailleurs)[0]);
    expect(titre(revenue), 'revenue, la scène garde son nom').toBe('Relais de poste');
    expect(titre(presser(boutonDe(presser(seconde), 'annuler'))), 'annuler depuis une autre scène montre la scène du cran').toBe(premiere.libelle);
    expect(titre(presser(boutonDe(revenue, 'retablir')))).toBe('Relais de poste');

    const neuve = presser(boutonDe(ailleurs, 'scenes/ajouter'));
    expect([titre(neuve), scenes(neuve).length, derniere(neuve).id]).toEqual(['Nouvelle scène', scenes(ouverte).length + 1, 'scenes/scene-0']);
    const copie = presser(boutonDe(neuve, 'scenes/dupliquer'));
    expect([titre(copie), derniere(copie).id]).toEqual(['Nouvelle scène (copie)', 'scenes/scene-1']);
    const retiree = presser(boutonDe(copie, 'scenes/retirer'));
    expect([titre(retiree), scenes(retiree).length], 'la copie retirée, sa précédente éditée').toEqual(['Nouvelle scène', scenes(neuve).length]);

    const renommee = editionDe(appel('editer', { type: 'identifier', args: ['cour'] }));
    expect(derniere(renommee)).toMatchObject({ id: 'scenes/cour', presse: true });
    const pris = premiere.id.slice('scenes/'.length);
    expect(erreurDe(appel('editer', { type: 'identifier', args: [pris] }))).toMatchObject({
      categorie: 'regle', message: expect.stringContaining(`« ${pris} »`),
    });
    const apresRefus = editionDe(appel('editer', { type: 'identifier', args: ['cour'] }));
    expect(scenes(apresRefus)).toEqual(scenes(renommee));
  });
});

describe('l’éditeur de carte par le pont, l’essai', () => {
  it('« Tester la scène » met la scène éditée à l’essai : demarrer { essai } la joue, à jour, par le groupe vitrine', () => {
    const { appel } = table(undefined, null, contenuDeLEditeur);
    expect(erreurDe(appel('demarrer', { essai: true })).message).toBe('demarrer : essai, aucune scène mise à l’essai par editer');
    const ouverte = editionDe(appel('editer', { ouvrir: CAMPAGNE }));
    const seconde = (ouverte.vue.zones['editeur.scenes'][0] as Choix).valeurs[1];
    const ailleurs = editionDe(appel('editer', seconde.jeu));
    editionDe(appel('editer', { type: 'nommer', args: ['Relais de poste'] }));
    const testee = appel('editer', boutonDe(ailleurs, 'tester').jeu) as Reponse & { essai?: boolean };
    expect(testee.essai).toBe(true);
    const partie = appel('demarrer', { essai: true }) as Reponse & { vue?: { projection: { scene: { id: string } | null } } };
    expect(partie.ok).toBe(true);
    expect(partie.vue!.projection.scene, 'la partie s’ouvre sur la scène éditée, à jour').toEqual({ id: seconde.id.slice('scenes/'.length), nom: 'Relais de poste' });
    expect(erreurDe(appel('demarrer', { essai: true })).message).toBe('demarrer : une partie est ouverte ; quitter d’abord');
  });
});

describe('l’éditeur de carte par le pont, le combat et l’ameublement', () => {
  it('un emplacement de siège posé à l’outil : son engin, son arc, ses servants et leur chef ; un personnage enrôlé dans une rencontre neuve, allié piloté', () => {
    const { appel } = table(undefined, null, contenuDeLEditeur);
    const jouer = (edition: unknown) => editionDe(appel('editer', { edition }));
    const presser = (b: Bouton) => editionDe(appel('editer', b.jeu));
    const ouverte = editionDe(appel('editer', { ouvrir: CAMPAGNE }));
    presser(boutonDe(ouverte, 'outil/personnage'));
    const pnj = jouer({ geste: 'appui', point: point(1, 1) });
    jouer({ geste: 'relache', point: point(1, 1) });
    const pnjId = pnj.surcouche.reperes.find((r) => r.choisi)!.id;
    const enrole = presser(boutonDe(pnj, 'rencontre/neuve'));
    const choixDeRencontre = enrole.vue.zones['editeur.inspecteur'].find((el) => el.type === 'choix' && el.id.startsWith('rencontre/') && el.valeurs.some((v) => v.id.endsWith('/enrole') && v.presse)) as Choix;
    const enc = choixDeRencontre.id;
    const allie = presser(boutonDe(enrole, `${enc}/allie`));
    expect(boutonDe(presser(boutonDe(allie, `${enc}/ia`)), `${enc}/ia`).presse).toBe(true);

    const engins = presser(boutonDe(allie, 'outil/emplacement'));
    const engin = valeursDe(engins, 'engins')[1];
    presser(engin);
    const pose = jouer({ geste: 'appui', point: point(3, 3) });
    jouer({ geste: 'relache', point: point(3, 3) });
    expect(boutonDe(pose, `poste/engin/${engin.id.slice('engin/'.length)}`).presse).toBe(true);
    const tribord = presser(boutonDe(pose, 'poste/arc/tribord'));
    expect([boutonDe(tribord, 'poste/arc/tribord').presse, boutonDe(tribord, 'poste/arc/omni').presse]).toEqual([true, false]);
    const servi = presser(boutonDe(tribord, `poste/servants/${pnjId}`));
    expect(boutonDe(servi, `poste/chef/${pnjId}`).presse).toBe(true);
    expect(boutonDe(servi, `equipage/${pnjId}`).presse, 'l’équipage exposé est une autre liste').toBe(false);
  });

  it('un personnage : son inventaire d’auteur, un objet ajouté du catalogue, porté, une seconde pièce de la même couche l’ôte, retiré (#3684)', () => {
    const { appel } = table(undefined, null, contenuDeLEditeur);
    const jouer = (edition: unknown) => editionDe(appel('editer', { edition }));
    const presser = (b: Bouton) => editionDe(appel('editer', b.jeu));
    const ouverte = editionDe(appel('editer', { ouvrir: CAMPAGNE }));
    presser(boutonDe(ouverte, 'outil/personnage'));
    jouer({ geste: 'appui', point: point(1, 1) });
    const pnj = jouer({ geste: 'relache', point: point(1, 1) });
    expect(pnj.vue.zones['editeur.inspecteur'].some((el) => el.id === 'inventaire'), 'sans objet, une ligne le dit').toBe(true);
    const cotte = presser(boutonDe(pnj, 'inventaire/ajouter/cotte-de-mailles'));
    const chemise = presser(boutonDe(cotte, 'inventaire/ajouter/chemise-de-mailles'));
    expect(valeursDeLInspecteur(chemise, 'inventaire/cotte-de-mailles').map((b) => [b.id, b.presse])).toEqual([['inventaire/cotte-de-mailles/porte', false], ['inventaire/cotte-de-mailles/retirer', false]]);
    expect(valeursDeLInspecteur(chemise, 'inventaire/ajouter').some((b) => b.id === 'inventaire/ajouter/chemise-de-mailles'), 'un objet de l’inventaire ne s’y ajoute plus').toBe(false);
    const portee = presser(boutonDe(chemise, 'inventaire/cotte-de-mailles/porte'));
    expect(boutonDe(portee, 'inventaire/cotte-de-mailles/porte').presse).toBe(true);
    const otee = presser(boutonDe(portee, 'inventaire/chemise-de-mailles/porte'));
    expect([boutonDe(otee, 'inventaire/cotte-de-mailles/porte').presse, boutonDe(otee, 'inventaire/chemise-de-mailles/porte').presse], 'deux mailles sur le Corps ne se portent pas ensemble').toEqual([false, true]);
    const retiree = presser(boutonDe(otee, 'inventaire/cotte-de-mailles/retirer'));
    expect([boutonDe(retiree, 'inventaire/chemise-de-mailles/porte').presse, retiree.vue.zones['editeur.inspecteur'].some((el) => el.id === 'inventaire/cotte-de-mailles')]).toEqual([true, false]);
  });

  it('un personnage de carrière : une carrière ajoutée, son Niveau, un Talent désigné, une dotation choisie, son profil porté (#773)', () => {
    const { appel } = table(undefined, null, contenuDeLEditeur);
    const jouer = (edition: unknown) => editionDe(appel('editer', { edition }));
    const presser = (b: Bouton) => editionDe(appel('editer', b.jeu));
    const ligneDe = (e: Edition, id: string) => (e.vue.zones['editeur.inspecteur'].find((el) => el.id === id) as Ligne | undefined)?.texte;
    presser(boutonDe(editionDe(appel('editer', { ouvrir: CAMPAGNE })), 'outil/personnage'));
    jouer({ geste: 'appui', point: point(1, 1) });
    const pnj = jouer({ geste: 'relache', point: point(1, 1) });
    expect(ligneDe(pnj, 'profil/statut'), 'sans carrière, aucun profil').toBeUndefined();
    const medecin = presser(boutonDe(pnj, 'carriere/ajouter/medecin'));
    const doktor = presser(boutonDe(medecin, 'carriere/medecin/niveau/3'));
    expect(boutonDe(doktor, 'carriere/medecin/niveau/3').presse).toBe(true);
    expect(ligneDe(doktor, 'profil/statut')).toMatch(/Argent 5/);
    expect(ligneDe(doktor, 'profil/mentions/personne'), 'ses mentions, une ligne par nature').toBe('Personnes : Apprenti');
    const chirurgien = presser(boutonDe(doktor, 'carriere/medecin/talents/2/chirurgie'));
    expect(boutonDe(chirurgien, 'carriere/medecin/talents/2/chirurgie').presse).toBe(true);
    expect(ligneDe(chirurgien, 'profil/talents')).toMatch(/Chirurgie/);
    const soldat = presser(boutonDe(presser(boutonDe(chirurgien, 'carriere/medecin/retirer')), 'carriere/ajouter/soldat'));
    const hallebardier = presser(boutonDe(presser(boutonDe(soldat, 'carriere/soldat/niveau/2')), 'carriere/dotation/dotation:3/hallebarde'));
    expect([boutonDe(hallebardier, 'carriere/dotation/dotation:3/hallebarde').presse, boutonDe(hallebardier, 'carriere/dotation/dotation:3/tiree').presse]).toEqual([true, false]);
    expect(ligneDe(hallebardier, 'profil/possessions')).toMatch(/Hallebarde/);
    const tirees = (e: Edition) => valeursDeLInspecteur(e, 'valeur/combat/randomChars').find((b) => (b.jeu as { args: unknown[] }).args[2] === true)!;
    expect(tirees(presser(tirees(presser(boutonDe(hallebardier, 'valeur/combat/ajouter'))))).presse, 'ses Caractéristiques tirées au formulaire de son rôle au combat').toBe(true);
    expect(ligneDe(presser(boutonDe(hallebardier, 'carriere/soldat/retirer')), 'profil/statut'), 'sa seule carrière retirée, le profil part').toBeUndefined();
  });

  it('un personnage de carrière : l’Atout au choix d’une arme au choix paraît comme un choix de plus, à son adresse', () => {
    const { appel } = table(undefined, null, contenuDeLEditeur);
    const jouer = (edition: unknown) => editionDe(appel('editer', { edition }));
    const presser = (b: Bouton) => editionDe(appel('editer', b.jeu));
    presser(boutonDe(editionDe(appel('editer', { ouvrir: CAMPAGNE })), 'outil/personnage'));
    jouer({ geste: 'appui', point: point(1, 1) });
    const pnj = jouer({ geste: 'relache', point: point(1, 1) });
    const duelliste = presser(boutonDe(presser(boutonDe(pnj, 'carriere/ajouter/duelliste')), 'carriere/duelliste/niveau/4'));
    const atout = emplacementsDeDotation(dotationsDuPnj('duelliste', 4)).find((e) => e.sorte === 'atout' && e.chemin.length === 2)!;
    const joker = `carriere/dotation/${adresseDeCreation.dotation(atout.chemin.slice(0, 1))}`;
    const id = `carriere/dotation/${atout.adresse}`;
    expect(valeursDeLInspecteur(duelliste, joker).length, 'le choix de l’arme').toBeGreaterThan(1);
    expect(valeursDeLInspecteur(duelliste, id).map((b) => b.id)).toEqual([`${id}/tiree`, ...fabricationAtouts().map((q) => `${id}/${q}`)]);
    const solide = presser(boutonDe(duelliste, `${id}/solide`));
    expect([boutonDe(solide, `${id}/solide`).presse, boutonDe(solide, `${id}/tiree`).presse]).toEqual([true, false]);
  });

  it('un personnage du Bestiaire : son profil porté, son rôle au combat au formulaire tiré du schéma, ses options au contexte de sa fiche, ses onglets sans id commun (#3606 M1a)', () => {
    const { appel } = table(undefined, null, contenuDeLEditeur);
    const jouer = (edition: unknown) => editionDe(appel('editer', { edition }));
    const presser = (b: Bouton) => editionDe(appel('editer', b.jeu));
    const ligneDe = (e: Edition, id: string) => (e.vue.zones['editeur.inspecteur'].find((el) => el.id === id) as Ligne | undefined)?.texte;
    const valeurJouee = (b: Bouton) => (b.jeu as { args: unknown[] }).args[2];
    presser(boutonDe(presser(boutonDe(editionDe(appel('editer', { ouvrir: CAMPAGNE })), 'outil/personnage')), 'personnage/griffon-zoo-imperial'));
    jouer({ geste: 'appui', point: point(1, 1) });
    const griffon = jouer({ geste: 'relache', point: point(1, 1) });
    expect(ligneDe(griffon, 'profil/caracteristiques'), 'le profil porté se lit sans carrière').toMatch(/Blessures/);
    expect(ligneDe(griffon, 'profil/statut')).toBeUndefined();
    const ajouter = boutonDe(presser(boutonDe(griffon, 'valeur/combat/ajouter')), 'valeur/combat/optionals/ajouter');
    expect(ajouter.libelle).toBe('Ajouter : options');
    const option = presser(ajouter);
    const offerts = valeursDeLInspecteur(option, 'valeur/combat/optionals/0/id').map(valeurJouee);
    const fiche = findCreatureById('griffon-zoo-imperial')!;
    const facultatifs = fiche.optionals.flatMap((o) => ('id' in o && offerts.includes(o.id) ? [o.id] : []));
    const standard = traits.filter((t) => t.standard && !facultatifs.includes(t.id)).map((t) => t.id);
    expect([...offerts].sort(), 'chaque Trait du catalogue, une fois').toEqual(traits.map((t) => t.id).sort());
    expect(facultatifs.length, 'la fiche a des Traits facultatifs').toBeGreaterThan(0);
    expect(offerts.slice(0, facultatifs.length + standard.length), 'les Facultatifs de la fiche, puis les Traits standard (LDB 76 l.35)').toEqual([...facultatifs, ...standard]);
    const note = fiche.optionals.find((o) => 'note' in o);
    const variantes = valeursDeLInspecteur(option, 'valeur/combat/optionals/0/note');
    expect(variantes.map((b) => [b.presse, valeurJouee(b)]), 'le Trait posé, ou la note « swap » de la fiche, entière').toEqual([[true, { id: 'a-distance' }], [false, note]]);
    const swap = presser(variantes[1]);
    expect(ligneDe(swap, 'valeur/combat/optionals/0/remove'), 'posée, la note s’édite').toBeDefined();
    const zones = zonesDeLaScene('scenes/Editeur.tscn').filter((z) => z.source === 'editeur.inspecteur').map((z) => z.ids);
    expect(zones.filter((ids) => ids === null), 'un onglet montre le reste').toHaveLength(1);
    for (const e of [griffon, option, swap].flatMap((x) => x.vue.zones['editeur.inspecteur'])) {
      expect(zones.filter((ids) => ids && nomme(ids, e.id)).length, e.id).toBeLessThanOrEqual(1);
    }
    expect(zones.filter((ids) => ids && nomme(ids, 'valeur/combat/optionals/0/id')).length).toBe(1);
  });

  it('un personnage : « PNJ important » se choisit à l’onglet Combat, puis se retire (#7426)', () => {
    const { appel } = table(undefined, null, contenuDeLEditeur);
    const jouer = (edition: unknown) => editionDe(appel('editer', { edition }));
    const presser = (b: Bouton) => editionDe(appel('editer', b.jeu));
    presser(boutonDe(editionDe(appel('editer', { ouvrir: CAMPAGNE })), 'outil/personnage'));
    jouer({ geste: 'appui', point: point(1, 1) });
    const pnj = jouer({ geste: 'relache', point: point(1, 1) });
    const presses = (e: Edition) => ['true', 'aucune'].map((v) => boutonDe(e, `valeur/important/${v}`).presse);
    expect(boutonDe(pnj, 'valeur/important/true').libelle).toBe('PNJ important');
    expect(presses(pnj)).toEqual([false, true]);
    const important = presser(boutonDe(pnj, 'valeur/important/true'));
    expect(presses(important)).toEqual([true, false]);
    expect(presses(presser(boutonDe(important, 'valeur/important/aucune')))).toEqual([false, true]);
    const onglets = zonesDeLaScene('scenes/Editeur.tscn').filter((z) => z.source === 'editeur.inspecteur' && z.ids && nomme(z.ids, 'valeur/important')).map((z) => z.noeud);
    expect(onglets).toEqual([expect.stringMatching(/Inspecteur\/Combat\/Zone$/)]);
  });

  it('l’Indice d’un Trait posé s’écrit à l’écran en nombre ou par les formes de sa formule : « Arme (BF +4) » (LDB 76 l.35 ; #3606 M1a)', () => {
    const { appel } = table(undefined, null, contenuDeLEditeur);
    const jouer = (edition: unknown) => editionDe(appel('editer', { edition }));
    const presser = (b: Bouton) => editionDe(appel('editer', b.jeu));
    const forme = (e: Edition, id: string, libelle: string) => valeursDeLInspecteur(e, `${id}/forme`).find((b) => b.libelle === libelle)!;
    const saisie = (e: Edition, id: string) => e.vue.zones['editeur.inspecteur'].find((el) => el.id === id) as Formulaire;
    const ecrire = (e: Edition, id: string, v: unknown) => { const f = saisie(e, id); return editionDe(appel('editer', { type: 'valeur', args: [(f.champs[0] as { valeur: unknown }).valeur, (f.champs[1] as { valeur: unknown }).valeur, v] })); };
    presser(boutonDe(editionDe(appel('editer', { ouvrir: CAMPAGNE })), 'outil/personnage'));
    jouer({ geste: 'appui', point: point(1, 1) });
    const pnj = jouer({ geste: 'relache', point: point(1, 1) });
    const option = presser(boutonDe(presser(boutonDe(pnj, 'valeur/combat/ajouter')), 'valeur/combat/optionals/ajouter'));
    const V = 'valeur/combat/optionals/0/value';
    expect(valeursDeLInspecteur(option, `${V}/forme`).map((b) => b.libelle), 'Indice absent : le nombre et chaque forme de la formule').toEqual(expect.arrayContaining(['nombre', 'somme', 'bonus de caractéristique']));
    const trois = ecrire(presser(forme(option, V, 'nombre')), V, 3);
    expect(saisie(trois, V).champs.map((c) => c.type), 'un Indice chiffré se saisit en nombre').toEqual(['fixe', 'fixe', 'saisieNombre']);
    expect(valeursDeLInspecteur(trois, `${V}/forme`).find((b) => b.presse)?.libelle, 'et garde le choix de sa forme').toBe('nombre');
    const somme = presser(boutonDe(presser(forme(trois, V, 'somme')), `${V}/sum/ajouter`));
    const bonus = presser(valeursDeLInspecteur(presser(forme(somme, `${V}/sum/0`, 'bonus de caractéristique')), `${V}/sum/0/bonusOf`).find((b) => (b.jeu as { args: unknown[] }).args[2] === 'force')!);
    const arme = ecrire(presser(boutonDe(bonus, `${V}/sum/ajouter`)), `${V}/sum/1`, 4);
    expect(valeursDeLInspecteur(arme, `${V}/forme`).find((b) => b.presse)?.libelle).toBe('somme');
    expect((valeursDeLInspecteur(arme, `${V}/forme`).find((b) => b.presse)!.jeu as { args: unknown[] }).args[2], 'la valeur écrite est celle de « Arme (BF +4) »').toEqual(parseTraitInstance('Arme (BF +4)', catalogueDuProcessus()).value);
  });

  it('le PNJ d’un générateur se tire sur le personnage posé, une étape se relance, le tirage se fige ; trois annulations les défont (#7489)', () => {
    const { appel } = table(undefined, null, contenuDeLEditeur);
    const jouer = (edition: unknown) => editionDe(appel('editer', { edition }));
    const presser = (e: Edition, id: string) => editionDe(appel('editer', boutonDe(e, id).jeu));
    const etapes = (e: Edition) => e.vue.zones['editeur.inspecteur'].flatMap((el) => (el.type === 'ligne' && el.id.startsWith('tirage/etape/') ? [el.texte] : []));
    presser(editionDe(appel('editer', { ouvrir: CAMPAGNE })), 'outil/personnage');
    jouer({ geste: 'appui', point: point(1, 1) });
    const pose = jouer({ geste: 'relache', point: point(1, 1) });
    for (const edition of [{ geste: 'relancer', etape: 'niveau' }, { geste: 'tirer', generateur: 'absent' }]) expect(erreurDe(appel('editer', { edition })).categorie, JSON.stringify(edition)).toBe('validation');

    const tire = presser(pose, 'tirage/tirer/pnj-de-l-empire');
    expect(etapes(tire).map((l) => l.split(' : ')[0])).toEqual(['Espèce', 'Carrière', 'Niveau', 'Sexe', 'Trait de caractère', 'Motivation', 'Ambition', 'Manie']);
    const relance = presser(tire, 'tirage/etape/niveau/relancer');
    expect(etapes(relance).map((l, i) => l === etapes(tire)[i]), 'le Niveau seul change').toEqual([true, true, false, true, true, true, true, true]);
    const fige = presser(relance, 'tirage/figer');
    expect(etapes(fige)).toEqual([]);
    expect(erreurDe(appel('editer', { edition: { geste: 'relancer', etape: 'niveau' } })).categorie).toBe('validation');
    const annulee = [1, 2, 3].reduce((e) => presser(e, 'annuler'), fige);
    expect(annulee.surcouche.reperes.map((r) => r.nom)).toEqual(pose.surcouche.reperes.map((r) => r.nom));
  });

  it('une durée en formule d’une op de zone s’écrit de même : nombre, dés, somme (#3606 M1a)', () => {
    const { appel } = table(undefined, null, contenuDeLEditeur);
    const presser = (b: Bouton) => editionDe(appel('editer', b.jeu));
    const jouer = (edition: unknown) => editionDe(appel('editer', { edition }));
    const ouverte = editionDe(appel('editer', { ouvrir: CAMPAGNE }));
    presser(boutonDe(presser(boutonDe(ouverte, 'outil/zone')), 'zone/effect'));
    jouer({ geste: 'appui', point: point(2, 2) });
    const zone = jouer({ geste: 'relache', point: point(3, 3) });
    const op = presser(valeursDeLInspecteur(presser(boutonDe(zone, 'valeur/onCross/ajouter')), 'valeur/onCross/0/op').find((b) => (b.jeu as { args: unknown[] }).args[2] && ((b.jeu as { args: { op: string }[] }).args[2]).op === 'charMod')!);
    const formes = valeursDeLInspecteur(op, 'valeur/onCross/0/durationRounds/forme').map((b) => b.libelle);
    expect(formes, 'une durée absente : le nombre, les dés et chaque forme').toEqual(expect.arrayContaining(['nombre', 'dés', 'somme']));
    const des = presser(valeursDeLInspecteur(op, 'valeur/onCross/0/durationRounds/forme').find((b) => b.libelle === 'dés')!);
    expect(des.vue.zones['editeur.inspecteur'].some((el) => el.id.startsWith('valeur/onCross/0/durationRounds/dice')), 'les dés posés se décomposent').toBe(true);
  });

  it('une troupe : le formulaire borné pose N copies sur des cases libres, ids neufs, profils tirés, rencontre héritée ; une annulation la défait (#3704)', () => {
    const { appel } = table(undefined, null, contenuDeLEditeur);
    const jouer = (edition: unknown) => editionDe(appel('editer', { edition }));
    const presser = (b: Bouton) => editionDe(appel('editer', b.jeu));
    const ouverte = editionDe(appel('editer', { ouvrir: CAMPAGNE }));
    presser(boutonDe(ouverte, 'outil/personnage'));
    jouer({ geste: 'appui', point: point(1, 1) });
    const pnj = presser(boutonDe(jouer({ geste: 'relache', point: point(1, 1) }), 'rencontre/neuve'));
    const original = pnj.surcouche.reperes.find((r) => r.choisi)!;
    const enc = (pnj.vue.zones['editeur.inspecteur'].find((el) => el.type === 'choix' && el.id.startsWith('rencontre/') && el.valeurs.some((v) => v.id.endsWith('/enrole') && v.presse)) as Choix).id;
    expect(pnj.vue.zones['editeur.inspecteur'].find((el) => el.id === 'troupe')).toMatchObject({ type: 'formulaire', verbe: 'troupe', champs: [{ type: 'saisieNombre', nom: 'nombre', min: 2, max: 30, pas: 1 }] });
    for (const args of [[1], [31], [2.5], ['4'], [4, 1]]) expect(erreurDe(appel('editer', { type: 'troupe', args })).categorie, JSON.stringify(args)).toBe('validation');

    const troupe = editionDe(appel('editer', { type: 'troupe', args: [4] }));
    const avant = pnj.surcouche.reperes;
    const copies = troupe.surcouche.reperes.filter((r) => !avant.some((a) => a.id === r.id));
    expect(copies.map((c) => [c.sorte, c.z]), 'quatre personnages neufs, sur la couche de l’original').toEqual(Array(4).fill(['personnage', original.z]));
    const cases = troupe.surcouche.reperes.map((r) => `${r.x},${r.y}`);
    expect(new Set(cases).size, 'aucune copie ne chevauche une entité').toBe(cases.length);
    expect(troupe.surcouche.reperes.find((r) => r.choisi)?.id, 'l’original reste sélectionné').toBe(original.id);
    jouer({ geste: 'appui', point: point(copies[0].x, copies[0].y) });
    const copie = jouer({ geste: 'relache', point: point(copies[0].x, copies[0].y) });
    expect(copie.surcouche.reperes.find((r) => r.choisi)?.id).toBe(copies[0].id);
    const tirees = valeursDeLInspecteur(copie, 'valeur/combat/randomChars').find((b) => b.presse);
    expect([(tirees?.jeu as { args: unknown[] } | undefined)?.args[2], boutonDe(copie, `${enc}/enrole`).presse], 'ses Caractéristiques tirées, enrôlée dans la rencontre de l’original').toEqual([true, true]);
    const annulee = presser(boutonDe(copie, 'annuler'));
    expect(annulee.surcouche.reperes.map((r) => r.id), 'un seul cran : l’annulation retire les quatre').toEqual(avant.map((r) => r.id));
  });

  it('un personnage de carrière : un Talent qu’ajoute un Talent choisi est offert aux Niveaux suivants (LDB 10 l.467 ; #773)', () => {
    const { appel } = table(undefined, null, contenuDeLEditeur);
    const jouer = (edition: unknown) => editionDe(appel('editer', { edition }));
    const presser = (b: Bouton) => editionDe(appel('editer', b.jeu));
    presser(boutonDe(editionDe(appel('editer', { ouvrir: CAMPAGNE })), 'outil/personnage'));
    jouer({ geste: 'appui', point: point(1, 1) });
    const pnj = jouer({ geste: 'relache', point: point(1, 1) });
    const flagellant = presser(boutonDe(presser(boutonDe(pnj, 'carriere/ajouter/flagellant')), 'carriere/flagellant/niveau/2'));
    const soldat = presser(boutonDe(flagellant, 'carriere/ajouter/soldat'));
    expect(() => boutonDe(soldat, 'carriere/soldat/talents/1/frenesie'), 'sans Flagellant, Frénésie n’est pas offerte au Soldat').toThrow();
    const voue = presser(boutonDe(soldat, 'carriere/flagellant/talents/2/flagellant'));
    expect(boutonDe(presser(boutonDe(voue, 'carriere/soldat/talents/1/frenesie')), 'carriere/soldat/talents/1/frenesie').presse).toBe(true);
  });

  it('un personnage lanceur de sorts : un sort choisi au formulaire, retiré ; au-delà du quota de Magie mineure, refusé ; les sorts au combat (#3715, #3606 étape S)', () => {
    const { appel } = table(undefined, null, contenuDeLEditeur);
    const jouer = (edition: unknown) => editionDe(appel('editer', { edition }));
    const presser = (b: Bouton) => editionDe(appel('editer', b.jeu));
    const ligneDe = (e: Edition, id: string) => (e.vue.zones['editeur.inspecteur'].find((el) => el.id === id) as Ligne | undefined)?.texte;
    const ajout = (e: Edition, id: string) => valeursDeLInspecteur(e, 'valeur/combat/spells/ajouter').find((b) => (b.jeu as { args: unknown[] }).args[2] === id);
    presser(boutonDe(editionDe(appel('editer', { ouvrir: CAMPAGNE })), 'outil/personnage'));
    jouer({ geste: 'appui', point: point(1, 1) });
    const pnj = presser(boutonDe(jouer({ geste: 'relache', point: point(1, 1) }), 'valeur/combat/ajouter'));
    expect(ligneDe(pnj, 'sorts/connus'), 'sans Talent de lanceur, aucune section').toBeUndefined();
    expect(pnj.vue.zones['editeur.inspecteur'].some((el) => el.id.startsWith('valeur/combat/spells')), 'ni sorts à choisir').toBe(false);
    const niveau2 = presser(boutonDe(presser(boutonDe(pnj, 'carriere/ajouter/pyromancien')), 'carriere/pyromancien/niveau/2'));
    const pyromancien = presser(boutonDe(presser(boutonDe(niveau2, 'carriere/pyromancien/talents/1/magie-mineure')), 'carriere/pyromancien/talents/2/magie-des-arcanes|feu'));
    expect(ligneDe(pyromancien, 'sorts/connus'), 'les Sorts mineurs du quota, tirés').toMatch(/^Sorts au combat : [^,]+(, [^,]+)*$/);
    expect(ajout(pyromancien, 'cauteriser')?.libelle).toBe('Cautériser');
    const cauterise = presser(ajout(pyromancien, 'cauteriser')!);
    expect(ligneDe(cauterise, 'sorts/connus')).toMatch(/Cautériser/);
    expect(valeursDeLInspecteur(cauterise, 'valeur/combat/spells/0').find((b) => b.presse)?.libelle, 'le sort choisi se lit à son rang').toBe('Cautériser');
    const retire = presser(boutonDe(cauterise, 'valeur/combat/spells/0/retirer'));
    expect(ligneDe(retire, 'sorts/connus')).not.toMatch(/Cautériser/);
    expect(retire.vue.zones['editeur.inspecteur'].some((el) => el.id === 'valeur/combat'), 'son seul sort retiré, le rôle au combat vide part').toBe(false);
    let e = presser(boutonDe(retire, 'valeur/combat/ajouter'));
    const choisis: string[] = [];
    for (const id of ['alerte', 'bruits', 'choc', 'conservation', 'drain', 'flechette']) {
      if (ajout(e, id)!.refus) break;
      e = presser(ajout(e, id)!);
      choisis.push(id);
    }
    const refus = ajout(e, 'flechette')!.refus;
    expect(refus).toMatch(/Magie mineure : \d/);
    expect(choisis).toHaveLength(Number(refus!.match(/: (\d)/)![1]));
    expect(ajout(e, 'destrier-d-ombre'), 'un sort d’aucune liste ouverte n’est pas offert').toBeUndefined();
  });

  it('un décor : sa lumière allumée, son rayon au pas, son ton ; son assise ouverte, une place tenue par un emplacement du groupe', () => {
    const { appel } = table(undefined, null, contenuDeLEditeur);
    const jouer = (edition: unknown) => editionDe(appel('editer', { edition }));
    const presser = (b: Bouton) => editionDe(appel('editer', b.jeu));
    const decors = presser(boutonDe(editionDe(appel('editer', { ouvrir: CAMPAGNE })), 'outil/prop'));
    presser(valeursDe(decors, 'decors').find((b) => b.id === 'prop/table-ronde-4-tabourets')!);
    const pose = jouer({ geste: 'appui', point: point(5, 5) });
    jouer({ geste: 'relache', point: point(5, 5) });
    const texte = (e: Edition, id: string) => e.vue.zones['editeur.inspecteur'].find((el) => el.id === id && el.type === 'ligne') as Ligne | undefined;
    expect(texte(pose, 'lumiere/rayon'), 'éteinte, pas de rayon').toBeUndefined();
    const allumee = presser(boutonDe(pose, 'lumiere'));
    expect(texte(allumee, 'lumiere/rayon')?.texte).toBe('Rayon d’éclairage : 6 m');
    const plus = presser(boutonDe(allumee, 'lumiere/plus'));
    expect(texte(plus, 'lumiere/rayon')?.texte).toBe('Rayon d’éclairage : 7 m');
    expect(boutonDe(presser(boutonDe(plus, 'lumiere/ton/lanterne')), 'lumiere/ton/lanterne').presse).toBe(true);
    expect(boutonDe(presser(boutonDe(plus, 'assise')), 'assise').presse).toBe(true);
    const place = pose.vue.zones['editeur.inspecteur'].find((el) => el.type === 'liste' && el.id.startsWith('place/')) as Choix;
    expect(boutonDe(pose, `${place.id}/personne`).presse).toBe(true);
    const rangs = (e: Edition) => (e.vue.zones['editeur.inspecteur'].find((el) => el.id === place.id) as Choix).valeurs.map((b) => b.id).filter((id) => id.includes('/heros-'));
    expect(rangs(pose), 'aucun emplacement assis : le premier').toEqual([`${place.id}/heros-1`]);
    const tenue = presser(boutonDe(pose, `${place.id}/heros-1`));
    expect([boutonDe(tenue, `${place.id}/heros-1`).presse, boutonDe(tenue, `${place.id}/personne`).presse]).toEqual([true, false]);
    const troisieme = presser(boutonDe(presser(boutonDe(tenue, `${place.id}/heros-2`)), `${place.id}/heros-3`));
    expect(rangs(troisieme), 'le rang qui suit le plus haut assis, sans plafond').toEqual([1, 2, 3, 4].map((r) => `${place.id}/heros-${r}`));
  });

  it('un décor : une action ajoutée sous son identifiant libre, renommée à son formulaire, écrite au formulaire tiré du schéma, à l’onglet Rôles (#3606 M1e)', () => {
    const { appel } = table(undefined, null, contenuDeLEditeur);
    const jouer = (edition: unknown) => editionDe(appel('editer', { edition }));
    const presser = (b: Bouton) => editionDe(appel('editer', b.jeu));
    const decors = presser(boutonDe(editionDe(appel('editer', { ouvrir: CAMPAGNE })), 'outil/prop'));
    presser(valeursDe(decors, 'decors').find((b) => b.id === 'prop/brasero')!);
    jouer({ geste: 'appui', point: point(5, 5) });
    const pose = jouer({ geste: 'relache', point: point(5, 5) });
    const [fouiller] = valeursDeLInspecteur(pose, 'valeur/usable/ajouter');
    expect(fouiller.libelle).toBe('fouiller');
    const une = presser(fouiller);
    expect(boutonDe(une, 'valeur/usable/retirer').libelle, 'sans assise, l’utilisable se retire entier').toBe('Retirer : utilisable');
    const deux = presser(valeursDeLInspecteur(une, 'valeur/usable/actions/ajouter')[0]);
    const formulaire = (e: Edition, id: string) => e.vue.zones['editeur.inspecteur'].find((el) => el.id === id) as Formulaire | undefined;
    expect(formulaire(deux, 'identifier/action/fouiller-2')?.champs.map((c) => c.type)).toEqual(['fixe', 'saisieTexte']);
    expect(boutonDe(deux, 'valeur/usable/actions/1/flow/etapes/ajouter').libelle, 'les pas de l’enchaînement s’ajoutent au formulaire (#3606 M2b)').toMatch(/^Ajouter/);
    const renommee = editionDe(appel('editer', { type: 'identifier', args: ['fouiller-2', 'coffre'] }));
    expect(formulaire(renommee, 'identifier/action/coffre')?.champs[1]).toMatchObject({ valeur: 'coffre' });
    expect(erreurDe(appel('editer', { type: 'identifier', args: ['coffre'] })).categorie, 'sans action désignée').toBe('validation');
    expect(erreurDe(appel('editer', { type: 'identifier', args: ['absente', 'x'] })).categorie, 'une action que l’inspecteur ne montre pas').toBe('validation');
    const consommee = presser(valeursDeLInspecteur(renommee, 'valeur/usable/actions/1/consume').find((b) => (b.jeu as { args: unknown[] }).args[2] === true)!);
    expect(valeursDeLInspecteur(consommee, 'valeur/usable/actions/1/consume').find((b) => b.presse)?.jeu).toMatchObject({ args: [{ sorte: 'entite' }, ['usable', 'actions', 1, 'consume'], true] });
    const roles = zonesDeLaScene('scenes/Editeur.tscn').find((z) => z.noeud.endsWith('Inspecteur/Rôles/Zone'))!.ids;
    expect(roles).toEqual(expect.arrayContaining(['valeur/usable', 'valeur/usable/', 'identifier/action/']));
  });

  it('une table à l’assise posée : « Retirer : utilisable », qui l’emporterait, n’est pas offert ; ses actions se retirent une à une, l’assise reste (#3606 M1e)', () => {
    const { appel } = table(undefined, null, contenuDeLEditeur);
    const jouer = (edition: unknown) => editionDe(appel('editer', { edition }));
    const presser = (b: Bouton) => editionDe(appel('editer', b.jeu));
    const decors = presser(boutonDe(editionDe(appel('editer', { ouvrir: CAMPAGNE })), 'outil/prop'));
    presser(valeursDe(decors, 'decors').find((b) => b.id === 'prop/table-ronde-4-tabourets')!);
    jouer({ geste: 'appui', point: point(5, 5) });
    const assise = presser(boutonDe(jouer({ geste: 'relache', point: point(5, 5) }), 'assise'));
    const avec = presser(valeursDeLInspecteur(assise, 'valeur/usable/actions/ajouter')[0]);
    const ids = (e: Edition) => e.vue.zones['editeur.inspecteur'].map((el) => el.id);
    expect(ids(avec)).toContain('valeur/usable/actions/0/retirer');
    expect(ids(avec)).not.toContain('valeur/usable/retirer');
    const { porteur } = (boutonDe(avec, 'valeur/usable/actions/0/retirer').jeu as { edition: { porteur: unknown } }).edition;
    expect(erreurDe(appel('editer', { type: 'valeur', args: [porteur, ['usable']] })).categorie, 'un retrait que l’inspecteur ne montre pas').toBe('validation');
    let retiree = avec;
    while (ids(retiree).includes('valeur/usable/actions/0/retirer')) retiree = presser(boutonDe(retiree, 'valeur/usable/actions/0/retirer'));
    expect(ids(retiree).filter((id) => id.startsWith('valeur/usable')), 'l’utilisable reste, sans action').toEqual(['valeur/usable', 'valeur/usable/actions/ajouter']);
    expect(boutonDe(retiree, 'assise').presse, 'l’assise reste').toBe(true);
  });
});

describe('l’éditeur de carte par le pont, l’inspecteur d’arête', () => {
  it('porte secrète : le brouillon attend difficulté et face, puis l’écrit fermée ; fenêtre franchissable : l’allège à la réglette', () => {
    const { appel } = table(undefined, null, contenuDeLEditeur);
    const jouer = (edition: unknown) => editionDe(appel('editer', { edition }));
    const presser = (b: Bouton) => editionDe(appel('editer', b.jeu));
    const auNord = { case: { x: 1, y: 1 }, f: { x: 1, y: 0.6 } };
    presser(boutonDe(editionDe(appel('editer', { ouvrir: CAMPAGNE })), 'outil/wall'));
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

    e = presser(boutonDe(e, 'arete/supprimer'));
    expect(e.vue.zones['editeur.inspecteur'].map((el) => el.id).filter((id) => !id.startsWith('scene/') && !/^valeur\/(startMessage|magie|origineDuReleve|fleuve|quais|pontons|batiments|emprises|milieux|provenanceDesMilieux|courbesDeNiveau|terrasses|montees|sols)/.test(id) && !['nommer', 'identifier', 'decrire', 'drapeau'].includes(id)), 'l’arête supprimée, l’inspecteur de la scène').toEqual([]);
  });
});

describe('l’éditeur de carte par le pont, le crénelage et la gomme', () => {
  it('le crénelage pose sur l’arête appuyée une façade couronnée de l’apparence choisie, et reste en main ; la gomme n’a pas d’option (#6529)', () => {
    const { appel } = table(undefined, null, contenuDeLEditeur);
    const jouer = (edition: unknown) => editionDe(appel('editer', { edition }));
    const presser = (b: Bouton) => editionDe(appel('editer', b.jeu));
    const crenelage = presser(boutonDe(editionDe(appel('editer', { ouvrir: CAMPAGNE })), 'outil/crenellated'));
    const parapet = valeursDe(crenelage, 'parapets')[0];
    expect(parapet.presse, 'la première apparence à parapet, portée par l’outil').toBe(true);
    const posee = jouer({ geste: 'appui', point: { case: { x: 2, y: 2 }, f: { x: 2, y: 1.55 } } });
    expect(valeursDeLInspecteur(posee, 'facade/apparence').find((v) => v.presse)?.id, 'la façade posée, de l’apparence du crénelage').toBe(`facade/apparence/${parapet.id.slice('crenelage/'.length)}`);
    expect(boutonDe(posee, 'outil/crenellated').presse, 'le crénelage reste en main').toBe(true);

    expect(presser(boutonDe(crenelage, 'outil/erase')).vue.zones['editeur.options'], 'la gomme, sans option').toEqual([]);
  });
});

describe('l’éditeur de carte par le pont, la volée', () => {
  it('l’outil volée trace ses cases en surcouche ; poser une volée que son plan refuse se refuse, sa raison en clair ; effacer vide le tracé', () => {
    const { appel } = table(undefined, null, contenuDeLEditeur);
    const jouer = (edition: unknown) => editionDe(appel('editer', { edition }));
    const presser = (b: Bouton) => editionDe(appel('editer', b.jeu));
    const volee = presser(boutonDe(editionDe(appel('editer', { ouvrir: CAMPAGNE })), 'outil/stair'));
    expect(boutonDe(volee, 'volee/effacer').refus).toBe('Aucune case tracée');
    const tracee = jouer({ geste: 'appui', point: point(1, 1) });
    jouer({ geste: 'relache', point: point(1, 1) });
    expect(tracee.surcouche.cases).toEqual([{ x: 1, y: 1, z: 0 }]);
    const ligneDes = (id: string) => tracee.vue.zones['editeur.options'].find((e) => e.id === id);
    expect(ligneDes('trace')).toMatchObject({ texte: 'Tracé : 1 case' });
    const poser = boutonDe(tracee, 'volee/poser');
    expect(poser.refus).toBeTruthy();
    expect(ligneDes('plan'), 'la raison du plan, en clair').toMatchObject({ texte: poser.refus });
    expect(erreurDe(appel('editer', poser.jeu))).toEqual({ categorie: 'regle', message: poser.refus });
    expect(presser(boutonDe(tracee, 'volee/effacer')).surcouche.cases).toEqual([]);
  });
});

describe('l’éditeur de carte par le pont, l’adresse de prose (#3606 M2g)', () => {
  /** Un chapitre de fixture : une section à un paragraphe et une table légendée, une autre section. */
  const TEXTE = [
    '# Les Armes', '', 'Les armes du Vieux Monde sont nombreuses et variées, de la dague à l’arquebuse.', '',
    '**TABLE DES ARMES**', '', '| Arme | Dégâts | Prix |', '|---|---|---|', '| Dague | BF+2 | 1 pa |', '| Épée | BF+4 | 10 co |', '',
    '# Les Armures', '', 'Une armure protège son porteur des coups, au prix de sa discrétion.', '',
  ].join('\n');
  const MANIFESTE = JSON.stringify({ 'livre-de-base': { abbr: 'LDB', chapitres: [{ ch: '01', fichier: '01 - Armes.md', titre: 'Les Armes', octets: TEXTE.length }] } });
  const D = 'valeur/flow/etapes/0/effet/descRef';
  const jeuDe = (b: Bouton) => (b.jeu as { args: unknown[] }).args[2];

  /** La première campagne du jeu ouverte, avec ou sans le `Source/` servi, un déclencheur tracé dont la première étape
   *  écrit au journal, sans adresse. */
  function auJournal(manifeste?: string) {
    const { appel } = table(undefined, null, contenuDeLEditeur);
    const presser = (b: Bouton) => editionDe(appel('editer', b.jeu));
    const choisir = (e: Edition, id: string, voulu: (v: unknown) => boolean) => presser(valeursDeLInspecteur(e, id).find((b) => voulu(jeuDe(b)))!);
    let e = editionDe(appel('editer', { ouvrir: CAMPAGNE, ...(manifeste ? { manifeste } : {}) }));
    presser(boutonDe(presser(boutonDe(e, 'outil/zone')), 'zone/trigger'));
    editionDe(appel('editer', { edition: { geste: 'appui', point: point(2, 2) } }));
    e = presser(boutonDe(editionDe(appel('editer', { edition: { geste: 'relache', point: point(2, 2) } })), 'valeur/flow/etapes/ajouter'));
    e = choisir(e, 'valeur/flow/etapes/0/kind', (v) => (v as { kind: string }).kind === 'effet');
    e = choisir(e, 'valeur/flow/etapes/0/effet/type', (v) => (v as { type: string }).type === 'journal');
    return { appel, choisir, e };
  }

  it('une cellule de table se désigne par des choix seuls : le livre, le chapitre que l’hôte charge à la demande, la cellule, sa table, sa ligne, sa colonne ; l’empreinte n’est jamais offerte', () => {
    const { appel, choisir, e: journal } = auJournal(MANIFESTE);
    const livre = choisir(journal, `${D}/ajouter`, (v) => (v as { book: string }).book === 'livre-de-base');
    expect(livre.chapitre, 'sans chapitre choisi, rien ne se charge').toBeUndefined();
    const demande = choisir(livre, `${D}/ch`, (v) => v === '01');
    expect(demande.chapitre).toEqual({ book: 'livre-de-base', ch: '01' });
    expect(demande.vue.zones['editeur.inspecteur'].find((el) => el.id === `${D}/etat`)).toMatchObject({ texte: 'Chargement du chapitre…' });
    expect(erreurDe(appel('editer', { edition: { geste: 'chapitre', book: 'livre-de-base', ch: '02', texte: TEXTE } })).message, 'un autre chapitre que l’attendu se refuse').toBe('editer : chapitre, livre-de-base ch.02 n’est pas le chapitre attendu');
    const charge = editionDe(appel('editer', { edition: { geste: 'chapitre', book: 'livre-de-base', ch: '01', texte: TEXTE } }));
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
    const { appel, e } = auJournal();
    expect(e.vue.zones['editeur.inspecteur'].find((el) => el.id.startsWith(D))).toMatchObject({ id: `${D}/etat`, texte: 'Le Source n’est pas servi : l’adresse s’édite sur le poste de développement.' });
    expect(erreurDe(appel('editer', { edition: { geste: 'chapitre', book: 'livre-de-base', ch: '01', texte: TEXTE } })).categorie).toBe('validation');
  });
});

describe('l’éditeur de carte par le pont, le calque de référence', () => {
  /** Le pont d'une carte ouverte, ses calques gardés `calques` s'ils sont donnés, et ses gestes. */
  const ouvrirLaCarte = (calques?: string) => {
    const { appel } = table(undefined, null, contenuDeLEditeur);
    const ouverte = editionDe(appel('editer', { ouvrir: CAMPAGNE, ...(calques === undefined ? {} : { calques }) }));
    return { appel, ouverte, jouer: (edition: unknown) => editionDe(appel('editer', { edition })), presser: (b: Bouton) => editionDe(appel('editer', b.jeu)) };
  };
  const lignes = (e: Edition) => Object.fromEntries(e.vue.zones['editeur.calque'].flatMap((el) => (el.type === 'ligne' ? [[el.id, el.texte]] : [])));

  it('charger une planche : la demande rend son chemin, son issue pose le calque neuf sur toute la carte, à garder', () => {
    const { appel, ouverte, jouer, presser } = ouvrirLaCarte();
    expect([ouverte.calque, ouverte.memoire]).toEqual([null, undefined]);
    expect(lignes(ouverte)).toEqual({ calque: 'Calque de référence · couche 0', 'calque/aucun': 'Décalquer une planche de livre (image locale) sur cette couche.' });
    expect(erreurDe(appel('editer', { edition: { geste: 'chargement', image: null } })).message).toBe('editer : aucun chargement de planche en cours');
    const demande = presser(boutonDe(ouverte, 'calque/charger'));
    expect(demande.planche?.image).toMatch(new RegExp(`^calques/${CAMPAGNE}/[^/]+/0$`));
    expect(lignes(demande)['calque/chargement']).toBe('Choisissez l’image de la planche.');
    expect(erreurDe(appel('editer', { edition: { geste: 'chargement', image: { largeur: 0, hauteur: 10 } } })).categorie, 'une image sans pixel').toBe('validation');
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
    const { appel, ouverte, jouer, presser } = ouvrirLaCarte();
    presser(boutonDe(ouverte, 'calque/charger'));
    const charge = jouer({ geste: 'chargement', image: { largeur: 200, hauteur: 100 } });
    const renommee = editionDe(appel('editer', { type: 'identifier', args: ['cour'] }));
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

describe('l’éditeur de carte par le pont, au dépôt', () => {
  const servi = paquetDeTest;
  const ouvrir = (doc: unknown = servi) => ({ ouvrir: servi.id, projet: JSON.stringify(doc) });

  it('ouverte du jeu, elle ne s’enregistre pas ; ouverte du dépôt, rien à enregistrer tant qu’elle n’a pas changé', () => {
    const { appel } = table();
    expect(boutonDe(editionDe(appel('editer', { ouvrir: servi.id })), 'enregistrer').refus).toBe('Ouverte du jeu, hors du dépôt : elle ne s’enregistre pas');
    const ouverte = editionDe(appel('editer', ouvrir()));
    expect(boutonDe(ouverte, 'enregistrer').refus).toBe('Rien à enregistrer');
    const scenes = ouverte.vue.zones['editeur.scenes'][0] as Choix;
    expect(boutonDe(editionDe(appel('editer', scenes.valeurs[1].jeu)), 'enregistrer').refus, 'une autre scène éditée, rien de changé').toBe('Rien à enregistrer');
    expect(boutonDe(editionDe(appel('editer', { edition: { geste: 'scenes', quoi: 'ajouter' } })), 'enregistrer').refus, 'une scène ajoutée est à enregistrer').toBeNull();
  });

  it('un projet servi illisible, d’un autre id ou refusé par la porte se refuse', () => {
    const { appel } = table();
    expect(erreurDe(appel('editer', { ouvrir: servi.id, projet: '{' })).message).toBe('editer : projet, JSON illisible');
    expect(erreurDe(appel('editer', ouvrir({ ...servi, id: 'autre-projet' }))).categorie).toBe('validation');
    expect(erreurDe(appel('editer', ouvrir({ ...servi, scenes: [] }))).message).toMatch(/^editer : Ouverture refusée/);
  });

  it('enregistrer rend le texte du dépôt, la case peinte comprise ; l’issue réussie le tient pour enregistré, l’échouée non', () => {
    const { appel } = table();
    const jouer = (edition: unknown) => editionDe(appel('editer', { edition }));
    const presser = (b: Bouton) => editionDe(appel('editer', b.jeu));
    const ouverte = editionDe(appel('editer', ouvrir()));
    expect(erreurDe(appel('editer', { edition: { geste: 'enregistrement', reussi: true } })).message).toBe('editer : aucun enregistrement en cours');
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

    const { appel: rouvrir } = table();
    rouvrir('editer', ouvrir(reluDuDepot(enCours.depot!.texte)));
    const relue = editionDe(rouvrir('editer', { edition: { geste: 'appui', point: point(1, 1) } }));
    expect(relue.vue.zones['editeur.pointee'][0].texte, 'rouverte, la case porte le terrain peint').toContain(` · ${autre.libelle} · `);
  });
});

describe('l’éditeur de carte par le pont, une scène bâtie de bout en bout', () => {
  const servi = paquetDeTest;

  it('une scène neuve reçoit sols, murs, pièce, corps, volée, décor, départ et déclencheur ; enregistrée, rouverte du dépôt, sa validation ne dit aucune erreur', { timeout: 240_000 }, () => {
    const { appel } = table();
    let e = editionDe(appel('editer', { ouvrir: servi.id, projet: JSON.stringify(servi) }));
    const jouer = (edition: unknown) => (e = editionDe(appel('editer', { edition })));
    const presser = (id: string) => (e = editionDe(appel('editer', boutonDe(e, id).jeu)));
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
    presser('couche/0'); presser('architecture/facade'); cliquerLeCote([2, 0], [2, -1]); presser('baie/ajouter');

    presser('outil/stair'); presser('etage/1'); tirerPar([[4, 1], [5, 1], [6, 1], [7, 1]]);
    expect(e.vue.zones['editeur.options'].filter((l) => l.type === 'ligne').map((l) => (l as Ligne).texte)).toEqual(['Tracé : 4 cases', '0 m → 4 m · cotes 1 · 2 · 3 · 4 m']);
    presser('volee/poser');

    presser('outil/prop'); cliquerLaCase(5, 4); presser('outil/select'); cliquerLaCase(5, 4); presser('entite/cap/E');
    presser('outil/heroStart'); cliquerLaCase(3, 5);
    presser('outil/zone'); presser('zone/trigger'); tirerPar([[6, 4], [7, 5], [8, 6]]);
    expect((e.vue.zones['editeur.validation'][0] as Ligne).texte).toMatch(/^Validation : 0 erreur\(s\)/);
    expect((appel('editer', boutonDe(e, 'tester').jeu) as Reponse & { essai?: boolean }).essai, 'la scène bâtie se met à l’essai').toBe(true);

    const enregistree = editionDe(appel('editer', boutonDe(e, 'enregistrer').jeu));
    const projet = JSON.parse(enregistree.depot!.texte) as typeof servi;
    const neuve = projet.scenes.find((sc) => !servi.scenes.some((d) => d.id === sc.id)) as unknown as Scene;
    expect(neuve.layers.map((l) => l.z), 'deux couches').toEqual([0, 1]);
    expect([4, 5, 6, 7].map((dx) => neuve.layers[0].height![(oy + 1) * neuve.dimensions.w + ox + dx]), 'la volée cotée de cran en cran').toEqual([1, 2, 3, 4]);
    expect(neuve.walls!.filter((w) => w.structure === 'mur-a-ossature-en-bois'), 'onze murs à ossature en bois').toHaveLength(11);
    expect(neuve.walls!.filter((w) => w.door).map((w) => [w.x, w.y, w.side])).toEqual([[ox + 1, oy, 'N']]);
    expect(neuve.walls!.filter((w) => w.window).map((w) => [w.x, w.y, w.side])).toEqual([[ox + 2, oy + 3, 'N']]);
    const [corps] = neuve.architecture!;
    expect(corps.storeys.map((st) => st.z), 'un corps de deux étages').toEqual([0, 1]);
    expect(corps.facades!.flatMap((f) => f.features ?? []).map((f) => f.kind), 'une façade et son ouverture').toEqual(['gable']);
    expect(neuve.effectZones!.map((z) => [z.presentation, z.area]), 'la pièce').toEqual([['interior', { kind: 'rect', ...ici(0, 0), w: 3, h: 3 }]]);
    expect(neuve.entities.map((en) => [en.kind, en.pos, en.facing])).toEqual([['prop', ici(5, 4), 'E'], ['heroStart', ici(3, 5), undefined]]);
    expect(neuve.triggers.map((tr) => [tr.rect, tr.flow]), 'le déclencheur tiré, au flux vide').toEqual([[{ ...ici(6, 4), w: 3, h: 3 }, { kind: 'sequence', etapes: [] }]]);

    const { appel: rouvrir } = table();
    const rouverte = editionDe(rouvrir('editer', { ouvrir: servi.id, projet: JSON.stringify(reluDuDepot(enregistree.depot!.texte)) }));
    const relue = editionDe(rouvrir('editer', boutonDe(rouverte, `scenes/${neuve.id}`).jeu));
    expect((relue.vue.zones['editeur.validation'][0] as Ligne).texte, 'rouverte du dépôt, la porte la lit et la validation ne dit aucune erreur').toMatch(/^Validation : 0 erreur\(s\)/);
  });
});

describe('l’éditeur de carte par le pont, le navire (#3772)', () => {
  it('l’outil navire pose la caraque à son cap ; la réponse sert son corps, le monde le sol de ses ponts sans le peindre, et ses ponts sont des couches', () => {
    const { appel } = table(undefined, null, contenuDeLEditeur);
    servirLesModeles(appel, COMMITES);
    const presser = (b: Bouton) => editionDe(appel('editer', b.jeu));
    const ouverte = editionDe(appel('editer', { ouvrir: CAMPAGNE }));
    expect(ouverte.coques).toEqual({});
    const outil = presser(boutonDe(ouverte, 'outil/navire'));
    const navires = valeursDe(outil, 'navires').map((b) => [b.id, b.libelle, b.refus]);
    expect(navires).toEqual(typesDeNavire(catalogueDuProcessus()).map(({ id, label }) => [`navire/${id}`, label, null]));
    expect(navires.map(([id]) => id)).toContain('navire/caraque');
    expect(valeursDe(outil, 'navire/cap').map((b) => b.id)).toEqual(['navire/cap/N', 'navire/cap/E', 'navire/cap/S', 'navire/cap/O']);
    presser(boutonDe(presser(boutonDe(outil, 'navire/caraque')), 'navire/cap/E'));
    const essayer = (x: number) => editionDe(appel('editer', { edition: { geste: 'appui', point: point(x, 6) } }));
    const refusee = essayer(6);
    expect(refusee.monde).toBeUndefined();
    expect(boutonDe(refusee, 'annuler').refus).toBe('Rien à annuler');
    const posee = essayer(7);
    expect(Object.keys(posee.coques!)).toEqual(['navire-0']);
    expect(posee.coques!['navire-0'].centre).toEqual({ x: 8.5, y: 8 });
    const capNord = boutonDe(posee, 'entite/cap/N');
    expect(capNord.refus).toMatch(/ponts du navire hors de la carte/);
    expect(erreurDe(appel('editer', capNord.jeu)).categorie).toBe('regle');
    expect(posee.coques!['navire-0']).toMatchObject({ corps: { element: 'vehicule--caraque', cap: 'E', taille: 'reelle' } });
    const surfaces = morceauxDe(appel, 'edition', posee.monde!).flatMap((m) => m.surfaces);
    expect(surfaces.filter((sf) => sf.navire === 'navire-0').length, 'le sol de ses ponts, touché sans être peint').toBeGreaterThan(0);
    expect(surfaces.filter((sf) => sf.flottaison === 'navire-0').length, 'sa mer').toBeGreaterThan(0);
    const couches = posee.vue.zones['editeur.couches'].find((el) => el.id === 'couches') as Choix;
    expect(couches.valeurs.map((b) => b.id)).toEqual(['couche/0', 'couche/1', 'couche/2', 'couche/3']);
    const pont = presser(boutonDe(posee, 'couche/2'));
    expect([pont.vue.couche, boutonDe(pont, 'couche/retirer').refus]).toEqual([2, 'Seuls les ponts d’un navire posent cette couche']);
    expect(pont.aretes!.filter(({ cases: [{ x, y }] }) => x >= 0 && x <= 17 && y >= 6 && y <= 10), 'aucune arête de ses ponts, que son modèle montre').toEqual([]);
  });

  it('la réponse sert les décors de la scène dont un élément `decor` est servi, comme la vue (#4335)', () => {
    const { appel } = table(undefined, null, contenuDeLEditeur);
    const ouverte = editionDe(appel('editer', { ouvrir: CAMPAGNE }));
    const [prop] = morceauxDe(appel, 'edition', ouverte.monde!).flatMap((m) => m.surfaces.flatMap((sf) => (sf.decor === undefined ? [] : [sf.decor])));
    expect(prop, 'la scène ouverte pose au moins un décor').toBeDefined();
    expect(ouverte.decors).toEqual({});
    servirLesModeles(appel, COMMITES, avecLesSeulsDecors(COMMITES, prop));
    const servie = editionDe(appel('editer', { ouvrir: CAMPAGNE }));
    expect(Object.keys(servie.decors!)).toEqual([prop]);
    expect(servie.decors![prop].element).toBe(`decor--${prop}`);
    expect(servie.decors![prop].poses.length).toBeGreaterThan(0);
    servirLesModeles(appel, COMMITES, avecLeSaisonnier(COMMITES, prop));
    expect(editionDe(appel('editer', { ouvrir: CAMPAGNE })).decors![prop], 'sans horloge, le décor saisonnier tel que bâti').toMatchObject(enSaison(null));
  });

  it('une réindexation pendant le trait renouvelle le manifeste et ses décors au relâché', () => {
    const { appel } = table(undefined, null, contenuDeLEditeur);
    const jouer = (edition: unknown) => editionDe(appel('editer', { edition }));
    const ouverte = editionDe(appel('editer', { ouvrir: CAMPAGNE }));
    const initial = morceauxDe(appel, 'edition', ouverte.monde!);
    const prop = initial.flatMap((m) => m.surfaces).find((s) => s.decor)!.decor!;
    editionDe(appel('editer', boutonDe(ouverte, 'outil/tile').jeu));
    jouer({ geste: 'appui', point: point(1, 1) });
    servirLesModeles(appel, COMMITES, avecLesSeulsDecors(COMMITES, prop));

    expect(jouer({ geste: 'glisse', point: point(2, 1) }).monde).toBeUndefined();
    expect(morceauxDe(appel, 'edition', ouverte.monde!)).toEqual(initial);
    const relachee = jouer({ geste: 'relache', point: point(2, 1) });
    expect(Object.keys(relachee.decors!)).toEqual([prop]);
    const manifeste = relachee.monde!;
    expect(manifeste.secoursDecors).toMatchObject({ source: 'edition', revision: expect.any(Number) });
    const volume = morceauxDe(appel, 'edition', manifeste);
    expect(volume.map(({ cle, empreinte }) => ({ cle, empreinte }))).toEqual(manifeste.morceaux);
    expect(volume.flatMap((m) => m.surfaces).some((s) => s.decor === prop && s.priseSeulement)).toBe(true);
    const secours = appel('retablirDecors', { ...manifeste.secoursDecors, prop }) as unknown as MorceauxDuPont & { ok: boolean };
    expect(secours.ok).toBe(true);
    expect(secours.toits).toEqual([]);
    expect(secours.volume.some((m) => m.surfaces.some((s) => s.decor === prop && !s.priseSeulement))).toBe(true);
  });

  it('l’inspecteur du navire : son cap parmi ceux de ses ponts, qui le tourne ; son équipage et ses Améliorations restent offerts', () => {
    const { appel } = table(undefined, null, contenuDeLEditeur);
    servirLesModeles(appel, COMMITES);
    const presser = (b: Bouton) => editionDe(appel('editer', b.jeu));
    const outil = presser(boutonDe(editionDe(appel('editer', { ouvrir: CAMPAGNE })), 'outil/navire'));
    presser(boutonDe(outil, 'navire/barge-fluviale'));
    const posee = editionDe(appel('editer', { edition: { geste: 'appui', point: point(10, 6) } }));
    expect(valeursDeLInspecteur(posee, 'entite/cap').map((b) => [b.id, b.presse])).toEqual([['entite/cap/N', true], ['entite/cap/E', false], ['entite/cap/S', false], ['entite/cap/O', false]]);
    expect(posee.vue.zones['editeur.inspecteur'].some((el) => el.id === 'equipage'), 'son équipage exposé').toBe(true);
    expect(JSON.stringify(posee.vue.zones['editeur.inspecteur']), 'ses Améliorations, au formulaire tiré du schéma').toContain('"upgrades"');
    const tournee = presser(boutonDe(posee, 'entite/cap/O'));
    expect(tournee.coques!['navire-0'].corps.cap).toBe('O');
    expect(erreurDe(appel('editer', { edition: { geste: 'entite', patch: { facing: 'NE' } } })).categorie, 'aucun bouton n’offre un cap de biais').toBe('validation');
  });

  it('une scène qui n’est pas à l’échelle des ponts refuse l’outil navire et chaque type, la raison dite', () => {
    const { appel } = table(undefined, null, contenuDeLEditeur);
    const presser = (b: Bouton) => editionDe(appel('editer', b.jeu));
    const ouverte = editionDe(appel('editer', { ouvrir: CAMPAGNE }));
    const outil = presser(boutonDe(ouverte, 'outil/navire'));
    const echelle = presser(boutonDe(editionDe(appel('editer', { edition: { geste: 'outil', outil: { mode: 'selection' } } })), 'scene/echelle/plus'));
    expect(boutonDe(echelle, 'outil/navire').refus).toBe('Ses ponts ne se posent pas dans une scène à 3 m par case');
    expect(erreurDe(appel('editer', boutonDe(echelle, 'outil/navire').jeu)).categorie).toBe('regle');
    expect(boutonDe(outil, 'navire/caraque').refus).toBeNull();
  });
});

describe('l’éditeur de carte par le pont, le formulaire tiré du schéma (#3606)', () => {
  const servi = paquetDeTest;

  it('la condition d’entrée et le flux d’un déclencheur, le Test de traversée et les listes d’ops d’une zone d’effet s’écrivent au formulaire, variante par variante, élément par élément ; enregistrés, rouverts du dépôt, ils sont relus et la validation ne dit aucune erreur', { timeout: 120_000 }, () => {
    const { appel } = table();
    let e = editionDe(appel('editer', { ouvrir: servi.id, projet: JSON.stringify(servi) }));
    const jouer = (edition: unknown) => (e = editionDe(appel('editer', { edition })));
    const presser = (id: string) => (e = editionDe(appel('editer', boutonDe(e, id).jeu)));
    /** La valeur de libellé `libelle` du choix d'id `id` de l'inspecteur : le bouton qui la joue. */
    const option = (id: string, libelle: string) => valeursDeLInspecteur(e, id).find((b) => b.libelle === libelle) ?? (() => { throw new Error(`aucune valeur ${libelle} sous ${id}`); })();
    const choisir = (id: string, libelle: string) => (e = editionDe(appel('editer', option(id, libelle).jeu)));
    const inspecteur = () => e.vue.zones['editeur.inspecteur'];
    const formulaire = (id: string) => inspecteur().find((el): el is Formulaire => el.type === 'formulaire' && el.id === id) ?? (() => { throw new Error(`aucun formulaire ${id}`); })();
    const saisir = (id: string, valeur: unknown) => {
      const [porteur, chemin] = formulaire(id).champs.map((c) => (c.type === 'fixe' ? c.valeur : undefined));
      return (e = editionDe(appel('editer', { type: 'valeur', args: [porteur, chemin, valeur] })));
    };
    const tracer = (sorte: string, de: [number, number], a: [number, number]) => {
      presser('outil/zone'); presser(`zone/${sorte}`);
      jouer({ geste: 'appui', point: point(...de) });
      jouer({ geste: 'relache', point: point(...a) });
    };
    const porteurDe = (id: string) => ((boutonDe(e, id).jeu as { edition: { porteur: { sorte: string; id: string } } }).edition.porteur);
    const validation = () => (e.vue.zones['editeur.validation'][0] as Ligne).texte;
    const sansErreur = /^Validation : (aucun défaut|0 erreur\(s\))/;
    expect(validation()).toMatch(sansErreur);

    presser('scenes/ajouter');
    tracer('trigger', [0, 0], [1, 1]);
    const declencheur = porteurDe('valeur/when/kind/aucune');
    expect(declencheur.sorte).toBe('declencheur');
    expect(boutonDe(e, 'valeur/when/kind/aucune').presse, 'sans condition d’entrée').toBe(true);
    expect(valeursDeLInspecteur(e, 'valeur/flow/kind').map((b) => [b.libelle, b.presse]), 'le flux requis : ses cinq branches, la séquence neuve pressée, aucun retrait').toEqual([
      ['Séquence', true], ['Effet', false], ['Si', false], ['Test', false], ['Choix', false],
    ]);
    presser('valeur/flow/etapes/ajouter');
    choisir('valeur/flow/etapes/0/kind', 'Effet');
    saisir('valeur/flow/etapes/0/effet/flag', 'porte');
    expect(erreurDe(appel('editer', { type: 'valeur', args: [declencheur, ['once'], false] })).categorie, 'un champ qu’un geste dédié écrit, hors du formulaire').toBe('validation');
    choisir('valeur/when/kind', 'TOUS (ET)');
    expect(option('valeur/when/kind', 'TOUS (ET)').presse).toBe(true);
    expect(inspecteur().some((el) => el.id.startsWith('valeur/when/of/0')), 'TOUS de « Toujours » : une liste vide').toBe(false);
    presser('valeur/when/of/ajouter');
    choisir('valeur/when/of/0/kind', 'Drapeaux');
    saisir('valeur/when/of/0/expr', 'porte');
    presser('valeur/when/of/ajouter');
    choisir('valeur/when/of/1/kind', 'NON');
    choisir('valeur/when/of/1/of/kind', 'Ennemi en Ligne de Vue');
    expect(boutonDe(e, 'valeur/when/of/1/monter').libelle).toMatch(/^Monter/);
    expect(inspecteur().some((el) => el.id === 'valeur/when/of/0/monter'), 'le premier ne monte pas').toBe(false);

    tracer('effect', [2, 2], [3, 3]);
    const zone = porteurDe('valeur/onCross/ajouter');
    expect(zone.sorte).toBe('zone');
    expect(option('valeur/onCross/0/op', 'Blessures (ignore BE/PA)').presse, 'la zone posée porte l’op de sa graine').toBe(true);
    expect(['amount', 'onlyGroups/ajouter', 'ignoreTB', 'ignoreAP', 'apFrom', 'min'].every((champ) => inspecteur().some((el) => el.id === `valeur/onCross/0/${champ}`)), 'l’op typée offre ses champs (#3606 M2a)').toBe(true);
    expect(inspecteur().some((el) => el.id === 'valeur/onCross/0/motif'), 'sans repli JSON').toBe(false);
    saisir('valeur/onCross/0/amount', 3);
    choisir('valeur/onCross/0/ignoreTB', 'Non');
    choisir('valeur/onCross/0/apFrom', 'la Localisation la moins protégée');
    expect(formulaire('valeur/onCross/0/amount').champs[2], 'sa quantité écrite').toMatchObject({ valeur: 3 });
    expect([option('valeur/onCross/0/ignoreTB', 'Non').presse, option('valeur/onCross/0/apFrom', 'la Localisation la moins protégée').presse], 'ses choix écrits').toEqual([true, true]);
    choisir('valeur/onCross/0/op', 'Poser un État');
    expect(['id/id', 'value', 'perRound', 'onlyGroups/ajouter', 'grapple', 'carried'].every((champ) => inspecteur().some((el) => el.id === `valeur/onCross/0/${champ}`)), 'l’op `condition` offre ses champs (#3606 M2a2)').toBe(true);
    expect(inspecteur().some((el) => el.id === 'valeur/onCross/0/motif'), 'sans repli JSON').toBe(false);
    expect(['Sonné', 'Pétrifié'].map((libelle) => (valeursDeLInspecteur(e, 'valeur/onCross/0/id/id').find((b) => b.libelle === libelle)?.jeu as { args: unknown[] } | undefined)?.args[2]), 'l’État se choisit au catalogue et parmi les marqueurs narratifs, chacun à son libellé').toEqual(['sonne', 'petrifie']);
    choisir('valeur/onCross/0/id/id', 'Sonné');
    saisir('valeur/onCross/0/value', 2);
    expect([option('valeur/onCross/0/id/id', 'Sonné').presse, formulaire('valeur/onCross/0/value').champs[2]], 'son État et ses pions écrits').toMatchObject([true, { valeur: 2 }]);
    choisir('valeur/onCross/0/op', 'Modificateur de Statut');
    expect(inspecteur().some((el) => el.id === 'valeur/onCross/0/motif'), 'le modificateur de statut dispose d’une forme déclarée').toBe(false);
    saisir('valeur/onCross/0/amount', 1);
    expect(formulaire('valeur/onCross/0/amount').champs[2]).toMatchObject({ type: 'saisieNombre', valeur: 1 });
    const opInconnue = { op: 'pas-une-op' };
    expect(erreurDe(appel('editer', { type: 'valeur', args: [zone, ['onCross', 0], opInconnue] })).categorie,
      'le formulaire offre le choix de variante et ses champs, sans saisie de l’objet entier').toBe('validation');
    presser('valeur/onCross/0/retirer');
    expect(inspecteur().some((el) => el.id === 'valeur/onCross'), 'vidée, la liste quitte la zone').toBe(false);
    presser('valeur/crossTest/ajouter');
    choisir('valeur/crossTest/characteristic', 'Force');
    presser('valeur/crossTest/stake/ajouter');
    expect(inspecteur().filter((el) => el.id.startsWith('valeur/crossTest/stake')).map((el) => [el.id.slice('valeur/crossTest/stake'.length), el.type]), 'l’enjeu du Test de traversée est la phrase que le document écrit, sans clé de catalogue à choisir (#4056 E7)').toEqual([['', 'ligne'], ['/source/ajouter', 'bouton'], ['/authored', 'formulaire'], ['/adapteDe/ajouter', 'bouton'], ['/retirer', 'bouton']]);
    presser('valeur/crossTest/stake/retirer');
    presser('valeur/onCross/ajouter');
    choisir('valeur/onCross/0/op', 'Points de Corruption');
    saisir('valeur/onCross/0/amount', 2);
    presser('valeur/onCross/ajouter');
    choisir('valeur/onCross/1/op', 'Modif. de caractéristique');
    choisir('valeur/onCross/1/characteristic', 'Agilité');
    saisir('valeur/onCross/1/mod', -5);
    presser('valeur/onCross/1/monter');
    expect(option('valeur/onCross/0/op', 'Modif. de caractéristique').presse, 'montée, la seconde op passe première').toBe(true);
    expect(option('valeur/onCross/1/op', 'Points de Corruption').presse).toBe(true);
    expect(erreurDe(appel('editer', { type: 'valeur', args: [zone, ['label'], 'Fosse'] })).categorie, 'un champ que le formulaire n’offre pas').toBe('validation');
    const horsSorte = erreurDe(appel('editer', { type: 'valeur', args: [zone, ['onCross', 0, 'mod'], 'cinq'] }));
    expect([horsSorte.categorie, horsSorte.message], 'une valeur hors de la sorte de son champ, refusée avec sa raison').toEqual(['regle', expect.stringContaining('onCross/0/mod')]);
    expect(validation()).toMatch(sansErreur);

    const enregistree = editionDe(appel('editer', boutonDe(e, 'enregistrer').jeu));
    const { appel: rouvrir } = table();
    const rouverte = editionDe(rouvrir('editer', { ouvrir: servi.id, projet: JSON.stringify(reluDuDepot(enregistree.depot!.texte)) }));
    const projetEnregistre = JSON.parse(enregistree.depot!.texte) as { scenes: Scene[] };
    const neuve = projetEnregistre.scenes.find((sc) => sc.effectZones?.some((z) => z.id === zone.id))!;
    const projetInvalide = { ...projetEnregistre, scenes: projetEnregistre.scenes.map((sc) => sc.id !== neuve.id ? sc : {
      ...sc, effectZones: sc.effectZones?.map((z) => z.id !== zone.id ? z : { ...z, onCross: [opInconnue, ...z.onCross!.slice(1)] }),
    }) };
    expect(erreurDe(rouvrir('editer', { ouvrir: servi.id, projet: JSON.stringify(projetInvalide) })),
      'le pont refuse à l’ouverture un projet dont une seule op est inconnue').toMatchObject({ categorie: 'validation', message: expect.stringContaining('Ouverture refusée') });
    expect(neuve.triggers.find((t) => t.id === declencheur.id)).toMatchObject({
      when: { kind: 'all', of: [{ kind: 'flag', expr: 'porte' }, { kind: 'not', of: { kind: 'foeInLoS' } }] },
      flow: { kind: 'sequence', etapes: [{ kind: 'effet', effet: { type: 'setFlag', flag: 'porte' } }] },
    });
    expect(neuve.effectZones!.find((z) => z.id === zone.id)).toMatchObject({
      crossTest: { characteristic: 'force' },
      onCross: [{ op: 'charMod', characteristic: 'agilite', mod: -5 }, { op: 'corruption', amount: 2 }],
    });
    rouvrir('editer', boutonDe(rouverte, `scenes/${neuve.id}`).jeu);
    rouvrir('editer', { edition: { geste: 'appui', point: point(0, 0) } });
    e = editionDe(rouvrir('editer', { edition: { geste: 'relache', point: point(0, 0) } }));
    expect(option('valeur/when/kind', 'TOUS (ET)').presse, 'rouverte, la condition du déclencheur').toBe(true);
    expect(option('valeur/when/of/1/of/kind', 'Ennemi en Ligne de Vue').presse).toBe(true);
    expect(formulaire('valeur/when/of/0/expr').champs[2]).toMatchObject({ valeur: 'porte' });
    expect(formulaire('valeur/flow/etapes/0/effet/flag').champs[2], 'rouvert, le flux du déclencheur').toMatchObject({ valeur: 'porte' });
    rouvrir('editer', { edition: { geste: 'appui', point: point(3, 3) } });
    e = editionDe(rouvrir('editer', { edition: { geste: 'relache', point: point(3, 3) } }));
    expect(option('valeur/onCross/0/characteristic', 'Agilité').presse, 'rouverte, les ops de la zone').toBe(true);
    expect(formulaire('valeur/onCross/1/amount').champs[2]).toMatchObject({ valeur: 2 });
    expect(validation(), 'rouverte du dépôt, la validation ne dit aucune erreur').toMatch(sansErreur);
  });

  it('un flux s’écrit branche par branche : l’action d’un décor et le flux d’une op de son Effet reçoivent une séquence, un pas « Effet » et un pas « Si » ; enregistrés, la validation ne dit aucune erreur (#3606 M2b, #5663)', { timeout: 120_000 }, () => {
    const { appel } = table();
    let e = editionDe(appel('editer', { ouvrir: servi.id, projet: JSON.stringify(servi) }));
    const jouer = (edition: unknown) => (e = editionDe(appel('editer', { edition })));
    const presser = (id: string) => (e = editionDe(appel('editer', boutonDe(e, id).jeu)));
    const option = (id: string, libelle: string) => valeursDeLInspecteur(e, id).find((b) => b.libelle === libelle) ?? (() => { throw new Error(`aucune valeur ${libelle} sous ${id}`); })();
    const choisir = (id: string, libelle: string) => (e = editionDe(appel('editer', option(id, libelle).jeu)));
    const formulaire = (id: string) => e.vue.zones['editeur.inspecteur'].find((el): el is Formulaire => el.type === 'formulaire' && el.id === id) ?? (() => { throw new Error(`aucun formulaire ${id}`); })();
    const saisir = (id: string, valeur: unknown) => {
      const [porteur, chemin] = formulaire(id).champs.map((c) => (c.type === 'fixe' ? c.valeur : undefined));
      return (e = editionDe(appel('editer', { type: 'valeur', args: [porteur, chemin, valeur] })));
    };
    /** Le flux d'id `flux` reçoit une séquence, où s'écrit un pas « Effet » par `effet`, puis un pas « Si » de condition
     *  « Drapeaux » `drapeau` ; un troisième pas ajouté se retire. */
    const ecrireLeFlux = (flux: string, effet: (pas: string) => void, drapeau: string) => {
      expect(option(`${flux}/kind`, 'Séquence').presse, 'le flux neuf est une séquence').toBe(true);
      presser(`${flux}/etapes/ajouter`);
      choisir(`${flux}/etapes/0/kind`, 'Séquence');
      presser(`${flux}/etapes/0/etapes/ajouter`);
      choisir(`${flux}/etapes/0/etapes/0/kind`, 'Effet');
      effet(`${flux}/etapes/0/etapes/0/effet`);
      presser(`${flux}/etapes/ajouter`);
      choisir(`${flux}/etapes/1/kind`, 'Si');
      choisir(`${flux}/etapes/1/condition/kind`, 'Drapeaux');
      saisir(`${flux}/etapes/1/condition/expr`, drapeau);
      presser(`${flux}/etapes/ajouter`);
      presser(`${flux}/etapes/2/retirer`);
    };
    const validation = () => (e.vue.zones['editeur.validation'][0] as Ligne).texte;

    presser('scenes/ajouter');
    presser('outil/prop');
    presser(valeursDe(e, 'decors').find((b) => b.id === 'prop/brasero')!.id);
    jouer({ geste: 'appui', point: point(5, 5) });
    jouer({ geste: 'relache', point: point(5, 5) });
    e = editionDe(appel('editer', valeursDeLInspecteur(e, 'valeur/usable/ajouter')[0].jeu));
    ecrireLeFlux('valeur/usable/actions/0/flow', (pas) => {
      choisir(`${pas}/type`, 'Effets mécaniques');
      choisir(`${pas}/on/forme`, 'Cible désignée');
      choisir(`${pas}/on`, 'Le navire');
      presser(`${pas}/ops/ajouter`);
      choisir(`${pas}/ops/0/op`, 'Infestation du navire');
      e = editionDe(appel('editer', valeursDeLInspecteur(e, `${pas}/ops/0/test/crewTestType`)[0].jeu));
      ecrireLeFlux(`${pas}/ops/0/chaqueNuit`, (nuit) => {
        presser(`${nuit}/ops/ajouter`);
        choisir(`${nuit}/ops/0/op`, 'Points de Corruption');
        saisir(`${nuit}/ops/0/amount`, 1);
      }, 'rats');
    }, 'braise');
    expect(validation()).toMatch(/^Validation : (aucun défaut|0 erreur\(s\))/);

    const enregistree = editionDe(appel('editer', boutonDe(e, 'enregistrer').jeu));
    const scene = (JSON.parse(enregistree.depot!.texte) as { scenes: Scene[] }).scenes.find((sc) => sc.entities?.some((en) => en.usable))!;
    const si = (drapeau: string) => ({ kind: 'si', condition: { kind: 'flag', expr: drapeau }, alors: { kind: 'sequence', etapes: [] } });
    expect(scene.entities!.find((en) => en.usable)!.usable!.actions![0].flow).toMatchObject({ kind: 'sequence', etapes: [
      { kind: 'sequence', etapes: [{ kind: 'effet', effet: { type: 'ops', on: 'navire', ops: [{ op: 'infestation', chaqueNuit: { kind: 'sequence', etapes: [
        { kind: 'sequence', etapes: [{ kind: 'effet', effet: { type: 'ops', ops: [{ op: 'corruption', amount: 1 }] } }] },
        si('rats'),
      ] } }] } }] },
      si('braise'),
    ] });
  });

  it('une référence d’un flux se choisit dans la liste de sa portée, exactement : nul marchand parmi les décors de SA scène, les scènes du projet pour une transition ; choisie, elle s’écrit (#3606 M2d)', { timeout: 120_000 }, () => {
    const { appel } = table();
    let e = editionDe(appel('editer', { ouvrir: servi.id, projet: JSON.stringify(servi) }));
    const jouer = (edition: unknown) => (e = editionDe(appel('editer', { edition })));
    const presser = (id: string) => (e = editionDe(appel('editer', boutonDe(e, id).jeu)));
    const choisir = (id: string, libelle: string) => (e = editionDe(appel('editer', valeursDeLInspecteur(e, id).find((b) => b.libelle === libelle)!.jeu)));
    const valeurDe = (b: Bouton) => (b.jeu as { args: unknown[] }).args[2];

    presser('scenes/ajouter');
    presser('outil/prop');
    presser(valeursDe(e, 'decors').find((b) => b.id === 'prop/brasero')!.id);
    jouer({ geste: 'appui', point: point(5, 5) });
    jouer({ geste: 'relache', point: point(5, 5) });
    presser('outil/zone'); presser('zone/trigger');
    jouer({ geste: 'appui', point: point(0, 0) });
    jouer({ geste: 'relache', point: point(1, 1) });
    presser('valeur/flow/etapes/ajouter');
    choisir('valeur/flow/etapes/0/kind', 'Effet');
    choisir('valeur/flow/etapes/0/effet/type', 'Ouvrir une boutique');
    expect(valeursDeLInspecteur(e, 'valeur/flow/etapes/0/effet/entityId/id'), 'le brasero posé n’est pas un marchand de la scène').toEqual([]);
    choisir('valeur/flow/etapes/0/effet/type', 'Transition de scène');
    const offertes = valeursDeLInspecteur(e, 'valeur/flow/etapes/0/effet/scene/id');
    e = editionDe(appel('editer', offertes[0].jeu));
    expect(valeursDeLInspecteur(e, 'valeur/flow/etapes/0/effet/scene/id')[0].presse, 'la scène choisie est écrite').toBe(true);

    const enregistree = editionDe(appel('editer', boutonDe(e, 'enregistrer').jeu));
    const projet = JSON.parse(enregistree.depot!.texte) as { scenes: Scene[] };
    expect(offertes.map(valeurDe), 'les scènes du projet, exactement').toEqual(projet.scenes.map((sc) => sc.id));
    const scene = projet.scenes.find((sc) => sc.triggers.some((t) => JSON.stringify(t.flow).includes('"transition"')))!;
    expect(scene.triggers[0].flow).toEqual({ kind: 'sequence', etapes: [{ kind: 'effet', effet: { type: 'transition', scene: { id: valeurDe(offertes[0]) } } }] });
  });

  it('la musique, les ancres de bataille, les groupes du lieu et l’apparence d’une ouverture s’écrivent par leurs écrivains dédiés, le message de départ sur plusieurs lignes au formulaire tiré du schéma de la scène, vidé, retiré avec sa provenance ; enregistrés, rouverts du dépôt, ils sont relus et la validation ne dit aucune erreur', { timeout: 120_000 }, () => {
    const { appel } = table();
    let e = editionDe(appel('editer', { ouvrir: servi.id, projet: JSON.stringify(servi) }));
    const jouer = (edition: unknown) => (e = editionDe(appel('editer', { edition })));
    const presser = (id: string) => (e = editionDe(appel('editer', boutonDe(e, id).jeu)));
    const inspecteur = () => e.vue.zones['editeur.inspecteur'];
    const liste = (id: string) => valeursDeLInspecteur(e, id);
    const choisir = (id: string, rang = 0) => (e = editionDe(appel('editer', liste(id).filter((b) => !b.presse)[rang].jeu)));
    const formulaireDuMessage = () => inspecteur().find((el): el is Formulaire => el.type === 'formulaire' && el.id === 'valeur/startMessage/texte');
    const message = () => formulaireDuMessage()?.champs[2];
    const ecrireLeMessage = (...valeur: unknown[]) => {
      const [porteur, chemin] = formulaireDuMessage()!.champs.map((c) => (c.type === 'fixe' ? c.valeur : undefined));
      e = editionDe(appel('editer', { type: 'valeur', args: [porteur, chemin, ...valeur] }));
    };
    const validation = () => (e.vue.zones['editeur.validation'][0] as Ligne).texte;
    const sansErreur = /^Validation : (aucun défaut|0 erreur\(s\))/;
    presser('scenes/ajouter');

    const piste = liste('scene/musique/ambient').find((b) => !['scene/musique/ambient/auto', 'scene/musique/ambient/silence'].includes(b.id))!;
    presser(piste.id);
    presser('scene/musique/combat/silence');
    expect([boutonDe(e, piste.id).presse, boutonDe(e, 'scene/musique/combat/silence').presse], 'ambiance choisie, combat au silence').toEqual([true, true]);
    presser('scene/musique/ambient/auto');
    presser('scene/musique/combat/auto');
    expect([boutonDe(e, 'scene/musique/ambient/auto').presse, boutonDe(e, 'scene/musique/combat/auto').presse], 'retirées, les deux suivent le contexte').toEqual([true, true]);

    expect(message(), 'sans message de départ, il s’ajoute').toBeUndefined();
    presser('valeur/startMessage/ajouter');
    expect(message(), 'le message de départ, une prose, se saisit sur plusieurs lignes ; laissé vide, il part absent').toMatchObject({ type: 'saisieMultiligne', valeur: '', optionnel: true });
    const texte = 'Le relais est désert.\n\nUne lanterne bat au vent.';
    ecrireLeMessage('Brouillon');
    presser('valeur/startMessage/adapteDe/ajouter');
    ecrireLeMessage();
    expect([message(), boutonDe(e, 'valeur/startMessage/ajouter').libelle], 'vidé, il se retire avec sa provenance').toEqual([undefined, expect.stringMatching(/^Ajouter/)]);
    presser('valeur/startMessage/ajouter');
    ecrireLeMessage(texte);
    expect(message()).toMatchObject({ valeur: texte });

    expect(inspecteur().find((el) => el.id === 'scene/stations')).toMatchObject({ texte: 'Aucune ancre de bataille : les Scènes de Round s’étalent d’office.' });
    choisir('scene/stations/ajouter');
    choisir('scene/stations/ajouter', 1);
    expect(boutonDe(e, 'scene/stations/0/pointee').refus, 'sans case pointée').toBe('Appuyez d’abord sur une case de la carte');
    jouer({ geste: 'appui', point: point(1, 2) });
    jouer({ geste: 'relache', point: point(1, 2) });
    presser('scene/stations/1/pointee');
    expect(inspecteur().find((el) => el.id === 'scene/stations/1/position')).toMatchObject({ texte: 'Ancre 2 : case (1, 2), couche 0' });
    presser('scene/stations/0/retirer');
    const ancre = liste('scene/stations/0').find((b) => b.presse)!;

    choisir('scene/groupes/ajouter');
    const groupe = (inspecteur().find((el) => el.id === 'scene/groupes/retirer') as Choix).valeurs[0].libelle;

    presser('outil/architecture');
    jouer({ geste: 'appui', point: point(2, 2) });
    jouer({ geste: 'relache', point: point(2, 2) });
    presser('batir/corps');
    presser('architecture/facade');
    jouer({ geste: 'appui', point: { case: { x: 2, y: 2 }, f: { x: 2, y: 1.55 } } });
    presser('baie/ajouter');
    const baie = inspecteur().find((el) => el.id.startsWith('baie/') && el.id.endsWith('/apparence'))!.id;
    expect(boutonDe(e, `${baie}/defaut`).presse, 'sans apparence, le défaut du rendu').toBe(true);
    choisir(baie);
    const apparence = liste(baie).find((b) => b.presse)!;
    expect(apparence.id).not.toBe(`${baie}/defaut`);
    expect(validation()).toMatch(sansErreur);

    const enregistree = editionDe(appel('editer', boutonDe(e, 'enregistrer').jeu));
    const { appel: rouvrir } = table();
    const rouverte = editionDe(rouvrir('editer', { ouvrir: servi.id, projet: JSON.stringify(reluDuDepot(enregistree.depot!.texte)) }));
    const neuve = (JSON.parse(enregistree.depot!.texte) as { scenes: Scene[] }).scenes.find((sc) => sc.architecture?.length && sc.startMessage)!;
    expect(neuve.music, 'retirée, la musique quitte la scène').toBeUndefined();
    expect(neuve.startMessage).toEqual({ texte });
    expect(neuve.stations).toEqual([{ sceneId: ancre.id.split('/').pop(), pos: { x: 1, y: 2 } }]);
    expect(neuve.groups).toEqual([groupe]);
    expect(neuve.architecture![0].facades[0].features![0].appearance).toBe(apparence.id.split('/').pop());
    e = editionDe(rouvrir('editer', boutonDe(rouverte, `scenes/${neuve.id}`).jeu));
    expect(message(), 'rouverte du dépôt, le message sur ses lignes').toMatchObject({ type: 'saisieMultiligne', valeur: texte });
    expect(validation(), 'rouverte du dépôt, la validation ne dit aucune erreur').toMatch(sansErreur);
  });
});

describe('le retrait d’un champ que son objet exige, par le pont (#3606)', () => {
  const servi = paquetDeTest;
  const FLUX = { kind: 'si', condition: { kind: 'flag', expr: 'porte_ouverte' }, alors: { kind: 'effet', effet: { type: 'setFlag', flag: 'entre' } }, sinon: { kind: 'effet', effet: { type: 'setFlag', flag: 'refoule' } } };
  const scene = {
    ...emptyScene('retrait', 6, 6),
    dialogues: [{ id: 'dlg-flux', start: { id: 'n1' }, nodes: [{ id: 'n1', desc: 'Une porte close.', choices: [{ id: 'choix1', label: 'Entrer', flow: FLUX }] }] }],
    entities: [{ id: 'ombre', kind: 'personnage', pos: { x: 1, y: 1 }, creature: { id: 'l-ombre-du-fleuve' }, statblock: statblockDeLaCreature(findCreatureById('l-ombre-du-fleuve')!, 'ombre', sourceDeLaGraine) }],
    effectZones: [{ id: 'z-porte', label: 'Pont-levis', area: { kind: 'rect', x: 3, y: 1, w: 1, h: 1 }, crossTest: { skill: { id: 'athletisme' }, difficulty: 'intermediaire', gate: { kind: 'flag', expr: 'pont_baisse' } } }],
  };
  const projet = { ...servi, scenes: [scene, ...servi.scenes] };

  it('vidés, le drapeau d’un flux `si` et le nom d’un profil copié sont requis, leur saisie requise et le geste refusé, dit ; celui de la porte d’un Test de traversée la retire', () => {
    const { appel } = table();
    let e = editionDe(appel('editer', { ouvrir: servi.id, projet: JSON.stringify(projet) }));
    const jouer = (edition: unknown) => (e = editionDe(appel('editer', { edition })));
    const presser = (id: string) => (e = editionDe(appel('editer', boutonDe(e, id).jeu)));
    const cliquer = (x: number, y: number) => { jouer({ geste: 'appui', point: { case: { x, y }, f: { x, y } } }); jouer({ geste: 'relache', point: { case: { x, y }, f: { x, y } } }); };
    const formulaire = (id: string) => e.vue.zones['editeur.inspecteur'].find((el): el is Formulaire => el.type === 'formulaire' && el.id === id)!;
    const vider = (id: string) => {
      const [porteur, chemin] = formulaire(id).champs.map((c) => (c.type === 'fixe' ? c.valeur : undefined));
      return appel('editer', { type: 'valeur', args: [porteur, chemin] });
    };
    const ecrite = () => (JSON.parse(editionDe(appel('editer', boutonDe(e, 'enregistrer').jeu)).depot!.texte) as { scenes: Scene[] }).scenes[0];

    presser('logique/dialogue/dlg-flux');
    const expr = 'valeur/nodes/0/choices/0/flow/condition/expr';
    expect(formulaire(expr).champs[2], 'le drapeau, requis, ne se laisse pas vide').toMatchObject({ type: 'saisieTexte', optionnel: false });
    expect(erreurDe(vider(expr))).toEqual({ categorie: 'regle', message: 'le champ « nodes/0/choices/0/flow/condition/expr » est requis' });

    cliquer(1, 1);
    const nom = 'valeur/statblock/label';
    expect(formulaire(nom).champs[2], 'le nom du profil, requis, ne se laisse pas vide').toMatchObject({ type: 'saisieTexte', optionnel: false });
    expect(erreurDe(vider(nom))).toEqual({ categorie: 'regle', message: 'le champ « statblock/label » est requis' });

    cliquer(3, 1);
    const porte = 'valeur/crossTest/gate/expr';
    expect(formulaire(porte).champs[2], 'le drapeau de la porte se laisse vide').toMatchObject({ type: 'saisieTexte', optionnel: true });
    e = editionDe(vider(porte));
    const lue = ecrite();
    expect([lue.dialogues?.find((d) => d.id === 'dlg-flux')?.nodes[0].choices[0].flow, lue.entities.find((x) => x.id === 'ombre')?.statblock?.label, lue.effectZones?.find((z) => z.id === 'z-porte')?.crossTest], 'le flux et le profil entiers, la porte retirée')
      .toEqual([FLUX, findCreatureById('l-ombre-du-fleuve')!.label, { skill: { id: 'athletisme' }, difficulty: 'intermediaire' }]);
  });
});

describe('l’éditeur de carte par le pont, le narratif (#3606 M6)', () => {
  type Servi = { id: string; scenes: { triggers?: unknown[] }[]; narratif: { affaires: unknown[]; indices: unknown[] } };
  const servi: Servi = paquetDeTest;
  /** Le projet servi, son narratif enrichi d'une affaire et d'un indice à deux stades, que révèle un déclencheur de sa
   *  première scène. */
  const SERVI: Servi = {
    ...servi,
    scenes: servi.scenes.map((sc, i) => (i ? sc : {
      ...sc,
      triggers: [...(sc.triggers ?? []), { id: 't-pont', rect: { x: 0, y: 0, w: 1, h: 1 }, once: true, flow: { kind: 'sequence', etapes: [{ kind: 'effet', effet: { type: 'revealClue', indiceId: 'ind-pont', stade: 'lu' } }] } }],
    })),
    narratif: {
      ...servi.narratif,
      affaires: [...servi.narratif.affaires, { id: 'aff-pont', titre: 'L’affaire du pont' }],
      indices: [...servi.narratif.indices, { id: 'ind-pont', affaireId: 'aff-pont', kind: 'indice', titre: 'La lettre', stades: [{ id: 'lu', prose: 'a' }, { id: 'vu', prose: 'b' }] }],
    },
  };
  /** Une table ouverte sur ce projet, le narratif ouvert. */
  function surLeNarratif() {
    const { appel } = table();
    const presser = (b: Bouton) => editionDe(appel('editer', b.jeu));
    const ouverte = editionDe(appel('editer', { ouvrir: SERVI.id, projet: JSON.stringify(SERVI) }));
    return { appel, presser, ouverte, narratif: presser(boutonDe(ouverte, 'document/narratif')) };
  }
  const inspecte = (e: Edition, id: string) => e.vue.zones['editeur.inspecteur'].find((el) => el.id === id);
  const liste = (e: Edition, sorte: string) => ((e.vue.zones['editeur.logique'].find((el) => el.id === `logique/${sorte}/liste`) as Choix | undefined)?.valeurs ?? []).map((b) => b.libelle);
  /** Le déclencheur `t-pont` du projet que rend l'enregistrement de l'édition `e`. */
  function revele(presser: (b: Bouton) => Edition, e: Edition): unknown {
    const depot = presser(boutonDe(e, 'enregistrer')).depot!;
    const projet = JSON.parse(depot.texte) as { scenes: { triggers: { id: string; flow: { etapes: { effet: unknown }[] } }[] }[] };
    return projet.scenes[0].triggers.find((tr) => tr.id === 't-pont')!.flow.etapes[0].effet;
  }

  it('le menu Fichier ouvre le narratif, sans cran : ses registres à la zone Logique, comptés, les zones de la scène vides, son inspecteur à son ouverture ; il rend la scène', () => {
    const { presser, ouverte, narratif } = surLeNarratif();
    const z = narratif.vue.zones;
    expect([boutonDe(narratif, 'document/narratif').presse, boutonDe(narratif, 'annuler').refus !== null]).toEqual([true, true]);
    expect([z['editeur.scenes'], z['editeur.outils'], z['editeur.options'], z['editeur.couches'], z['editeur.carte']]).toEqual([[], [], [], [], []]);
    expect(z['editeur.logique'].filter((el) => el.type === 'ligne').map((el) => el.id)).toEqual(['logique/affaires', 'logique/indices', 'logique/presetsPnj', 'logique/documents', 'logique/etats', 'logique/ambitions', 'logique/origines', 'logique/clotures', 'logique/objets', 'logique/ecart']);
    expect(z['editeur.logique'].filter((el): el is Ligne => el.type === 'ligne' && el.texte.startsWith('ecran.')), 'chaque registre a son texte').toEqual([]);
    expect([...new Set(z['editeur.inspecteur'].map((el) => el.id.split('/').slice(0, 2).join('/')))]).toEqual(['valeur/ouverture', 'valeur/recits']);
    const scene = presser(boutonDe(narratif, 'document/scene'));
    expect([boutonDe(scene, 'document/scene').presse, scene.vue.zones['editeur.titre']]).toEqual([true, ouverte.vue.zones['editeur.titre']]);
  });

  it('« Ajouter » crée une entrée de chaque registre créable, sélectionnée, son inspecteur à son nom et à son formulaire ; un champ s’y écrit', () => {
    const { appel, presser, narratif } = surLeNarratif();
    let e = narratif;
    for (const sorte of ['affaires', 'indices', 'presetsPnj', 'documents', 'etats', 'objets']) {
      const avant = liste(e, sorte);
      e = presser(boutonDe(e, `logique/${sorte}/ajouter`));
      const neuve = liste(e, sorte).filter((id) => !avant.includes(id));
      expect([neuve.length, boutonDe(e, `logique/${sorte}/${neuve[0]}`).presse, inspecte(e, 'nommer')], sorte).toEqual([1, true, expect.objectContaining({ champs: [expect.objectContaining({ valeur: neuve[0] })] })]);
    }
    const affaire = presser(boutonDe(e, 'logique/affaires/aff-pont'));
    const ecrite = editionDe(appel('editer', { type: 'valeur', args: [{ sorte: 'affaires', id: 'aff-pont' }, ['titre'], 'La route d’Altdorf'] }));
    expect([inspecte(affaire, 'valeur/titre'), inspecte(ecrite, 'valeur/titre')]).toMatchObject([{ type: 'formulaire' }, { type: 'formulaire', champs: [{}, {}, { valeur: 'La route d’Altdorf' }] }]);
  });

  it('un indice que désigne une scène se renomme, la scène suit, une annulation défait les deux ; un identifiant pris se refuse, dit ; le supprimer se refuse, dit', () => {
    const { appel, presser, narratif } = surLeNarratif();
    const indice = presser(boutonDe(narratif, 'logique/indices/ind-pont'));
    expect(erreurDe(appel('editer', { type: 'nommer', args: ['aff-pont'] }))).toMatchObject({ categorie: 'regle', message: 'Identifiant « aff-pont » déjà porté par l\'affaire « L’affaire du pont »' });
    const refus = boutonDe(indice, 'indices/supprimer').refus;
    expect(refus).toMatch(/^Encore désigné par : scène/);
    expect(erreurDe(appel('editer', boutonDe(indice, 'indices/supprimer').jeu))).toMatchObject({ categorie: 'regle', message: refus });
    const renomme = editionDe(appel('editer', { type: 'nommer', args: ['ind-missive'] }));
    expect([boutonDe(renomme, 'logique/indices/ind-missive').presse, revele(presser, renomme)]).toEqual([true, { type: 'revealClue', indiceId: 'ind-missive', stade: 'lu' }]);
    editionDe(appel('editer', { edition: { geste: 'enregistrement', reussi: false } }));
    const annule = editionDe(appel('editer', { edition: { geste: 'annuler' } }));
    expect([liste(annule, 'indices').includes('ind-pont'), boutonDe(annule, 'enregistrer').refus], 'le projet, scène comprise, est celui du dépôt').toEqual([true, 'Rien à enregistrer']);
  });

  it('un stade s’ajoute, se renomme, se retire ; un stade désigné, comme le dernier, ne se retire pas, dit', () => {
    const { appel, presser, narratif } = surLeNarratif();
    const indice = presser(boutonDe(narratif, 'logique/indices/ind-pont'));
    const ajoute = presser(boutonDe(indice, 'valeur/stades/ajouter'));
    expect(inspecte(ajoute, 'identifier/stade/stade-3')).toMatchObject({ type: 'formulaire' });
    const renomme = editionDe(appel('editer', { type: 'identifier', args: ['stade-3', 'releve'] }));
    expect(erreurDe(appel('editer', { type: 'identifier', args: ['releve', 'vu'] }))).toMatchObject({ categorie: 'regle', message: 'Identifiant « vu » déjà porté par le stade 2' });
    expect(boutonDe(renomme, 'stade/lu/supprimer').refus).toMatch(/^Encore désigné par : scène/);
    const retire = presser(boutonDe(renomme, 'stade/releve/supprimer'));
    expect(retire.vue.zones['editeur.inspecteur'].some((el) => el.id === 'identifier/stade/releve')).toBe(false);
    const seul = presser(boutonDe(presser(boutonDe(retire, 'logique/indices/ajouter')), 'logique/indices/ajouter'));
    const id = liste(seul, 'indices').slice(-1)[0];
    expect(boutonDe(presser(boutonDe(seul, `logique/indices/${id}`)), 'stade/stade-1/supprimer').refus).toBe('Un indice garde au moins un stade.');
  });

  it('un écart s’ajoute par la liste des entrées libres de la zone Logique ; son entrée se change au choix parmi la sienne et les libres', () => {
    const { appel, presser, narratif } = surLeNarratif();
    const offre = narratif.vue.zones['editeur.logique'].find((el) => el.id === 'logique/ecart/ajouter') as Choix;
    expect([offre.type, offre.valeurs.every((b) => b.id.startsWith('logique/ecart/ajouter/'))]).toEqual(['liste', true]);
    const [premiere, seconde] = offre.valeurs.map((b) => b.id.slice('logique/ecart/ajouter/'.length));
    const ecarte = presser(offre.valeurs[0]);
    const reste = (ecarte.vue.zones['editeur.logique'].find((el) => el.id === 'logique/ecart/ajouter') as Choix).valeurs.map((b) => b.id);
    expect([liste(ecarte, 'ecart'), boutonDe(ecarte, `logique/ecart/${premiere}`).presse, reste.includes(offre.valeurs[0].id)]).toEqual([[premiere], true, false]);
    expect(inspecte(ecarte, 'valeur/motif')).toMatchObject({ type: 'formulaire' });
    const nom = (inspecte(ecarte, 'nommer') as Formulaire).champs[0];
    expect(nom.type === 'saisieChoix' && [nom.valeurs.find((v) => v.presse)?.valeur, nom.valeurs.length, nom.valeurs.some((v) => v.valeur === seconde)]).toEqual([premiere, reste.length + 1, true]);
    const deplace = editionDe(appel('editer', { type: 'nommer', args: [seconde] }));
    expect([liste(deplace, 'ecart'), boutonDe(deplace, `logique/ecart/${seconde}`).presse]).toEqual([[seconde], true]);
  });

  it('une faute du narratif se lit à la zone de validation avant l’enregistrement : « Y aller », depuis la scène, rouvre le narratif sur son porteur ; corrigée, elle s’efface', () => {
    const { appel, presser, narratif } = surLeNarratif();
    const offre = narratif.vue.zones['editeur.logique'].find((el) => el.id === 'logique/ecart/ajouter') as Choix;
    const entree = offre.valeurs[0].id.slice('logique/ecart/ajouter/'.length);
    const ecarte = presser(offre.valeurs[0]);
    const releves = (e: Edition) => e.vue.zones['editeur.validation'].filter((el): el is Ligne => el.type === 'ligne' && /^validation\/\d+$/.test(el.id) && el.texte.includes(entree));
    const [faute] = releves(ecarte);
    expect(faute?.texte).toMatch(/motif vide/);
    const scene = presser(boutonDe(ecarte, 'document/scene'));
    const vu = presser(boutonDe(scene, `${faute.id}/aller`));
    expect([boutonDe(vu, 'document/narratif').presse, boutonDe(vu, `logique/ecart/${entree}`).presse]).toEqual([true, true]);
    const corrige = editionDe(appel('editer', { type: 'valeur', args: [{ sorte: 'ecart', id: entree }, ['motif'], 'Hors du chapitre'] }));
    expect(releves(corrige)).toEqual([]);
  });

  it('un état change de forme par les boutons de son inspecteur, la courante pressée ; avec une identité, l’autre forme se refuse, dite', () => {
    const { appel, presser, narratif } = surLeNarratif();
    const etat = presser(boutonDe(narratif, 'logique/etats/ajouter'));
    expect([boutonDe(etat, 'etat/forme/heros').presse, boutonDe(etat, 'etat/forme/enum').refus]).toEqual([true, null]);
    const enumere = presser(boutonDe(etat, 'etat/forme/enum'));
    expect([boutonDe(enumere, 'etat/forme/enum').presse, inspecte(enumere, 'identifier/valeur/valeur-1')?.type]).toEqual([true, 'formulaire']);
    const heros = presser(boutonDe(enumere, 'etat/forme/heros'));
    const ajout = inspecte(heros, 'valeur/forme/identite/ajouter') as Choix;
    const identite = presser(ajout.valeurs[0]);
    const refus = boutonDe(identite, 'etat/forme/enum').refus;
    expect(refus).toBe('Retirez d’abord l’identité de l’état : une autre forme n’en porte pas.');
    expect(erreurDe(appel('editer', boutonDe(identite, 'etat/forme/enum').jeu))).toMatchObject({ categorie: 'regle', message: refus });
  });

  it('l’identité d’un état héros : ses repères s’ajoutent, s’identifient et se retirent par leurs gestes, le dernier refusé, dit', () => {
    const { appel, presser, narratif } = surLeNarratif();
    const etat = presser(boutonDe(narratif, 'logique/etats/ajouter'));
    const identite = presser((inspecte(etat, 'valeur/forme/identite/ajouter') as Choix).valeurs[0]);
    expect(boutonDe(identite, 'repere/repere-1/supprimer').refus).toBe('Une identité garde au moins un repère.');
    const ajoute = presser(boutonDe(identite, 'valeur/forme/identite/reperes/ajouter'));
    expect(inspecte(ajoute, 'identifier/repere/repere-2')).toMatchObject({ type: 'formulaire' });
    const renomme = editionDe(appel('editer', { type: 'identifier', args: ['repere-2', 'titre'] }));
    expect(erreurDe(appel('editer', { type: 'identifier', args: ['titre', 'repere-1'] }))).toMatchObject({ categorie: 'regle', message: 'Identifiant « repere-1 » déjà porté par le repère 1' });
    const retire = presser(boutonDe(renomme, 'repere/titre/supprimer'));
    expect([inspecte(renomme, 'identifier/repere/titre')?.type, inspecte(retire, 'identifier/repere/titre')]).toEqual(['formulaire', undefined]);
  });

  it('l’identité d’un état héros : une ligne s’ajoute par son espèce et son sexe, se retire par son bouton, l’identité aussi, et l’état change alors de forme ; ni les repères ni le repère d’une valeur ne s’écrivent au formulaire', () => {
    const { presser, narratif } = surLeNarratif();
    const etat = presser(boutonDe(narratif, 'logique/etats/ajouter'));
    const identite = presser((inspecte(etat, 'valeur/forme/identite/ajouter') as Choix).valeurs[0]);
    const deux = presser((inspecte(presser((inspecte(identite, 'valeur/forme/identite/lignes/ajouter') as Choix).valeurs[0]), 'valeur/forme/identite/lignes/ajouter') as Choix).valeurs[0]);
    const ids = deux.vue.zones['editeur.inspecteur'].map((el) => el.id);
    expect(ids.filter((id) => /^valeur\/forme\/identite\/(reperes|lignes)\/\d+\/retirer$|^valeur\/forme\/identite\/retirer$|valeurs\/\d+\/repere/.test(id)), 'les retraits déclarés, seuls')
      .toEqual(['valeur/forme/identite/lignes/0/retirer', 'valeur/forme/identite/lignes/1/retirer', 'valeur/forme/identite/retirer']);
    const une = presser(boutonDe(deux, 'valeur/forme/identite/lignes/0/retirer'));
    expect(une.vue.zones['editeur.inspecteur'].filter((el) => /^valeur\/forme\/identite\/lignes\/\d+\/retirer$/.test(el.id)).map((el) => el.id)).toEqual(['valeur/forme/identite/lignes/0/retirer']);
    const sans = presser(boutonDe(une, 'valeur/forme/identite/retirer'));
    expect([boutonDe(sans, 'etat/forme/enum').refus, inspecte(sans, 'valeur/forme/identite/ajouter')?.type]).toEqual([null, 'choix']);
    expect(boutonDe(presser(boutonDe(sans, 'etat/forme/enum')), 'etat/forme/enum').presse).toBe(true);
  });

  it('un choix parmi des entrées se rend en liste quel que soit son compte : la scène d’un lieu ; un choix parmi un ensemble fermé garde ses boutons : la catégorie d’un objet (#4171)', () => {
    const { presser, ouverte, narratif } = surLeNarratif();
    const objet = inspecte(presser(boutonDe(narratif, 'logique/objets/ajouter')), 'valeur/categorie') as Choix;
    expect([objet.type, objet.valeurs.length], 'la catégorie d’un objet, une énumération fermée').toEqual(['choix', 5]);
    const carte = presser(boutonDe(narratif, 'document/carte'));
    const [lieu] = (carte.vue.zones['editeur.logique'].find((el) => el.id === 'logique/lieu/liste') as Choix).valeurs;
    const scene = inspecte(presser(boutonDe(carte, lieu.id)), 'valeur/scene/id') as Choix;
    const scenes = (ouverte.vue.zones['editeur.scenes'].find((el) => el.id === 'scenes') as Choix).valeurs;
    expect([scene.type, scene.valeurs.map((b) => b.libelle)], 'la scène d’un lieu, parmi les scènes du projet').toEqual(['liste', scenes.map((b) => b.libelle)]);
  });

  it('un objet s’ajoute, s’écrit, se renomme ; choisi au don d’un déclencheur, il suit son renommage ; le retirer se refuse, le lieu dit ; sans référence, il se retire, une annulation le rend (#4171)', () => {
    const { appel, presser, narratif } = surLeNarratif();
    const choisir = (e: Edition, id: string, voulue: (v: unknown) => boolean) => presser(valeursDeLInspecteur(e, id).find((b) => voulue((b.jeu as { args: unknown[] }).args[2]))!);
    const nommer = (nom: string) => editionDe(appel('editer', { type: 'nommer', args: [nom] }));
    const compte = (e: Edition) => (e.vue.zones['editeur.logique'].find((el) => el.id === 'logique/objets') as Ligne).texte;
    const avant = liste(narratif, 'objets');
    let e = presser(boutonDe(narratif, 'logique/objets/ajouter'));
    const [objet] = liste(e, 'objets').filter((id) => !avant.includes(id));
    expect([compte(e), boutonDe(e, `logique/objets/${objet}`).presse, inspecte(e, 'valeur/categorie')?.type]).toEqual([`Objets (${avant.length + 1})`, true, 'choix']);
    choisir(editionDe(appel('editer', { type: 'valeur', args: [{ sorte: 'objets', id: objet }, ['label'], 'Lanterne'] })), 'valeur/categorie', (v) => v === 'ammunition');
    e = nommer('lumignon');
    expect([(inspecte(e, 'valeur/label') as Formulaire).champs[2], valeursDeLInspecteur(e, 'valeur/categorie').find((b) => b.presse)?.libelle, liste(e, 'objets').includes('lumignon')]).toEqual([expect.objectContaining({ valeur: 'Lanterne' }), 'Munitions', true]);
    e = presser(boutonDe(presser(boutonDe(e, 'document/scene')), 'logique/declencheur/t-pont'));
    e = choisir(choisir(e, 'valeur/flow/kind', (v) => (v as { kind: string }).kind === 'effet'), 'valeur/flow/effet/type', (v) => (v as { type: string }).type === 'giveTrapping');
    e = choisir(presser(boutonDe(e, 'valeur/flow/effet/objet/ajouter')), 'valeur/flow/effet/objet/id', (v) => v === 'lumignon');
    const choisi = (e: Edition) => { const b = valeursDeLInspecteur(e, 'valeur/flow/effet/objet/id').find((v) => v.presse); return [b?.libelle, (b?.jeu as { args: unknown[] } | undefined)?.args[2]]; };
    expect(choisi(e), 'l’objet de campagne, offert au choix sous son libellé, choisi').toEqual(['Lanterne', 'lumignon']);
    presser(boutonDe(presser(boutonDe(e, 'document/narratif')), 'logique/objets/lumignon'));
    e = nommer('falot');
    const refus = boutonDe(e, 'objets/supprimer').refus;
    expect(refus).toContain(`scène « ${(presser(boutonDe(e, 'document/scene')).vue.zones['editeur.titre'][0]).texte} »`);
    expect(erreurDe(appel('editer', boutonDe(presser(boutonDe(presser(boutonDe(e, 'document/narratif')), 'logique/objets/falot')), 'objets/supprimer').jeu))).toMatchObject({ categorie: 'regle', message: refus });
    e = presser(boutonDe(presser(boutonDe(e, 'document/scene')), 'logique/declencheur/t-pont'));
    expect(choisi(e), 'le don suit le renommage').toEqual(['Lanterne', 'falot']);
    e = choisir(e, 'valeur/flow/kind', (v) => (v as { kind: string }).kind === 'sequence');
    e = presser(boutonDe(presser(boutonDe(e, 'document/narratif')), 'logique/objets/falot'));
    expect(boutonDe(e, 'objets/supprimer').refus, 'sans référence').toBeNull();
    e = presser(boutonDe(e, 'objets/supprimer'));
    expect([compte(e), liste(e, 'objets')]).toEqual([`Objets (${avant.length})`, avant]);
    e = presser(boutonDe(e, 'annuler'));
    expect([compte(e), liste(e, 'objets').includes('falot')], 'une annulation rend l’objet').toEqual([`Objets (${avant.length + 1})`, true]);
    /** Le narratif tel que l'auteur le voit sans sélection, comme la recette le lit : les comptes de la zone Logique et le titre de l'ouverture. */
    const vu = (x: Edition) => JSON.stringify([x.vue.zones['editeur.logique'].filter((el): el is Ligne => el.type === 'ligne').map((el) => el.texte), (inspecte(x, 'valeur/ouverture/titre') as Formulaire | undefined)?.champs.map((c) => (c as { valeur?: unknown }).valeur) ?? null]);
    for (let n = 0; vu(e) !== vu(narratif); n++) {
      expect([n < 20, boutonDe(e, 'document/narratif').presse], 'chaque annulation garde le narratif ouvert').toEqual([true, true]);
      e = presser(boutonDe(e, 'annuler'));
    }
    expect(boutonDe(e, 'enregistrer').refus, 'annulé jusqu’à l’ajout, le projet, scène comprise, est celui du dépôt').toBe('Rien à enregistrer');
  });

  it('l’objectif qu’efface l’Effet d’un déclencheur, une désignation hors de toute liste-clé, se saisit et s’écrit ; les mains d’un objet se choisissent parmi 1 et 2, écrites en nombre (#4234)', () => {
    const { appel, presser, narratif } = surLeNarratif();
    const choisir = (e: Edition, id: string, voulue: (v: unknown) => boolean) => presser(valeursDeLInspecteur(e, id).find((b) => voulue((b.jeu as { args: unknown[] }).args[2]))!);
    let e = presser(boutonDe(presser(boutonDe(narratif, 'document/scene')), 'logique/declencheur/t-pont'));
    e = choisir(choisir(e, 'valeur/flow/kind', (v) => (v as { kind: string }).kind === 'effet'), 'valeur/flow/effet/type', (v) => (v as { type: string }).type === 'clearObjective');
    const objectif = inspecte(e, 'valeur/flow/effet/id') as Formulaire;
    const [porteur, chemin] = objectif.champs.map((c) => (c.type === 'fixe' ? c.valeur : undefined));
    e = editionDe(appel('editer', { type: 'valeur', args: [porteur, chemin, 'obj-pont'] }));
    const depot = JSON.parse(presser(boutonDe(e, 'enregistrer')).depot!.texte) as { scenes: { triggers: { id: string; flow: { effet?: unknown } }[] }[] };
    expect([objectif.type, depot.scenes[0].triggers.find((tr) => tr.id === 't-pont')!.flow.effet]).toEqual(['formulaire', { type: 'clearObjective', id: 'obj-pont' }]);
    const objet = presser(boutonDe(presser(boutonDe(e, 'document/narratif')), 'logique/objets/ajouter'));
    const valeurs = (x: Edition) => (inspecte(x, 'valeur/hands') as Choix).valeurs.map((b) => [(b.jeu as { args: unknown[] }).args[2], b.presse]);
    expect([inspecte(objet, 'valeur/hands')?.type, valeurs(objet)]).toEqual(['choix', [[1, false], [2, false]]]);
    expect(valeurs(choisir(objet, 'valeur/hands', (v) => v === 2)), 'le nombre écrit, jamais la chaîne').toEqual([[1, false], [2, true]]);
  });

  it('le son d’un Effet se choisit au registre des sons ; la rencontre d’une activité d’une bataille rangée se choisit parmi celles de la scène (#4234)', () => {
    const { appel, presser, narratif } = surLeNarratif();
    const choisir = (e: Edition, id: string, voulue: (v: unknown) => boolean) => presser(valeursDeLInspecteur(e, id).find((b) => voulue((b.jeu as { args: unknown[] }).args[2]))!);
    const scene = presser(boutonDe(narratif, 'document/scene'));
    const ajoutee = presser(boutonDe(scene, 'logique/rencontre/ajouter'));
    const rencontre = (ajoutee.vue.zones['editeur.logique'].find((el) => el.id === 'logique/rencontre/liste') as Choix).valeurs.find((b) => b.presse)!.libelle;
    const effet = (type: string) => choisir(choisir(presser(boutonDe(ajoutee, 'logique/declencheur/t-pont')), 'valeur/flow/kind', (v) => (v as { kind: string }).kind === 'effet'), 'valeur/flow/effet/type', (v) => (v as { type: string }).type === type);
    const son = inspecte(effet('playSfx'), 'valeur/flow/effet/id') as Choix;
    expect([son.type, son.valeurs.map((b) => [(b.jeu as { args: unknown[] }).args[2], b.libelle])]).toEqual(['liste', Object.entries(VOCABULAIRES.sons)]);
    const RENCONTRES = 'valeur/flow/effet/battle/sceneEncounters';
    const ouvert = presser(boutonDe(effet('startMassBattle'), `${RENCONTRES}/ajouter`));
    const charge = valeursDeLInspecteur(ouvert, `${RENCONTRES}/charge/ajouter`);
    const rencontres = (ajoutee.vue.zones['editeur.logique'].find((el) => el.id === 'logique/rencontre/liste') as Choix).valeurs.map((b) => b.libelle);
    expect(charge.map((b) => [b.libelle, (b.jeu as { args: unknown[] }).args[2]]), 'chaque rencontre de la scène, l’ajoutée comprise').toEqual(rencontres.map((id) => [id, { id }]));
    const [porteur, chemin] = (charge[0].jeu as { args: unknown[] }).args;
    expect(appel('editer', { type: 'valeur', args: [porteur, chemin, { id: 'enc-absente' }] }), 'une rencontre absente de la scène est refusée').toMatchObject({ ok: false, erreur: { categorie: 'validation' } });
    const depot = JSON.parse(presser(boutonDe(presser(charge.find((b) => b.libelle === rencontre)!), 'enregistrer')).depot!.texte) as { scenes: { triggers: { id: string; flow: { effet?: { battle?: unknown } } }[] }[] };
    expect(depot.scenes[0].triggers.find((tr) => tr.id === 't-pont')!.flow.effet!.battle).toEqual(expect.objectContaining({ sceneEncounters: { charge: { id: rencontre } } }));
  });

  it('la Carrière d’une Condition de clôture se choisit au catalogue des carrières (#4234)', () => {
    const { presser, narratif } = surLeNarratif();
    const ouverte = presser(boutonDe(narratif, 'logique/clotures/ajouter'));
    const variante = ouverte.vue.zones['editeur.inspecteur'].flatMap((el) => (el.type === 'choix' || el.type === 'liste' ? el.valeurs : el.type === 'bouton' ? [el] : []))
      .find((b) => b.id.startsWith('valeur/when') && (b.jeu as { args?: { kind?: string }[] }).args?.[2]?.kind === 'career')!;
    const carrieres = valeursDeLInspecteur(presser(variante), 'valeur/when/id').map((b) => (b.jeu as { args: unknown[] }).args[2]);
    expect(carrieres).toEqual(choixDeLaFeuilleDId({ type: 'career' }).map((e) => e.id));
  });

  it('le choix d’une spécialisation au profil d’un PNJ se choisit par variante nommée ; la liste des spécialisations parmi lesquelles choisir s’écrit élément par élément (#3606 L6)', () => {
    const { appel } = table();
    const presser = (b: Bouton) => editionDe(appel('editer', b.jeu));
    const preset = { id: 'pnj-metier', base: { id: 'humain' }, profil: { skills: [{ id: 'metier', choix: true, value: 40 }] } };
    const projet = { ...SERVI, narratif: { ...SERVI.narratif, presetsPnj: [...((SERVI.narratif as { presetsPnj?: unknown[] }).presetsPnj ?? []), preset] } };
    const ouverte = editionDe(appel('editer', { ouvrir: SERVI.id, projet: JSON.stringify(projet) }));
    const pnj = presser(boutonDe(presser(boutonDe(ouverte, 'document/narratif')), 'logique/presetsPnj/pnj-metier'));
    const CHOIX = 'valeur/profil/skills/0/choix';
    const variantes = (inspecte(pnj, `${CHOIX}/forme`) as Choix).valeurs;
    expect(variantes.map((b) => [b.libelle, b.presse])).toEqual([['spécialisation au choix', true], ['spécialisation parmi', false], ['toutes les spécialisations', false]]);
    const parmi = presser(variantes[1]);
    const ajoutee = presser(boutonDe(parmi, `${CHOIX}/ajouter`));
    const ecrite = editionDe(appel('editer', { type: 'valeur', args: [{ sorte: 'presetsPnj', id: 'pnj-metier' }, ['profil', 'skills', 0, 'choix', 0], 'forgeron'] }));
    expect([inspecte(ajoutee, `${CHOIX}/0`)?.type, (inspecte(ecrite, `${CHOIX}/0`) as Formulaire).champs[2]]).toEqual(['formulaire', expect.objectContaining({ valeur: 'forgeron' })]);
  });
});
