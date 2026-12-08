/**
 * LES RÉGIONS DE LA CARTE À L'ÉDITEUR (MyEdO/game#5490) : créées à la zone Logique ou tracées à l'outil Région, leur
 * tenant, leur parente et leur contour écrits, leur renommage propagé, leur retrait en cascade, joués par la session
 * d'édition (`editer`), comme le pont les joue.
 */
import { describe, expect, it } from 'vitest';
import { emptyNarratif } from '../monde/campaignNarratif';
import { emptyScene } from '../monde/scene';
import { emptyWorldMap, type WorldMap } from '../worldMap';
import { cadreDeLaSession, editer, ouvrirLEdition, projetEdite, type GesteDEdition, type SessionDEdition } from './session';
import { choixDuChamp, type ProjetDEdition } from '../sceneEditLecture';
import { lieuDeTest } from '../../engine/lieuDeTest.testkit';
import { GUILDE, bibliothequeAvecLesFactions } from '../../engine/factionsDeTest.testkit';
import { FORET, PRAIRIE, bibliothequeAvecLesMilieux } from '../../engine/milieuxDeTest.testkit';
import { EMPIRE, JUNGLE, avecLesProfils } from '../../engine/profilsDeVoyageDeTest.testkit';

const jouer = (s: SessionDEdition, ...gestes: GesteDEdition[]) => gestes.reduce(editer, s);

/** Deux lieux en haut du plan, reliés par une route, sans région. */
const CARTE: WorldMap = {
  ...emptyWorldMap('monde'),
  places: [{ id: lieuDeTest('x'), label: 'X', pos: { x: 50, y: 10 }, scene: { id: 'bourg' } }, { id: lieuDeTest('y'), label: 'Y', pos: { x: 90, y: 10 }, scene: { id: 'bourg' } }],
  routes: [{ id: 'xy', a: { id: lieuDeTest('x') }, b: { id: lieuDeTest('y') }, km: 5, modes: ['pied'] }],
};

/** La carte du monde ouverte à l'éditeur, sous un catalogue qui porte les factions de la fixture. */
const ouverte = (): SessionDEdition =>
  jouer(ouvrirLEdition({ scenes: [emptyScene('bourg', 6, 6)], narratif: emptyNarratif(), worldMap: CARTE } as ProjetDEdition, { duDepot: false }, bibliothequeAvecLesFactions()), { geste: 'document', document: 'carte' });

const pt = (x: number, y: number) => ({ case: { x: Math.floor(x), y: Math.floor(y) }, f: { x, y } });
const clic = (x: number, y: number): GesteDEdition[] => [{ geste: 'appui', point: pt(x, y) }, { geste: 'relache', point: pt(x, y) }];
const glisse = (x: number, y: number, x2: number, y2: number): GesteDEdition[] =>
  [{ geste: 'appui', point: pt(x, y) }, { geste: 'glisse', point: pt(x2, y2) }, { geste: 'relache', point: pt(x2, y2) }];

const carte = (s: SessionDEdition) => projetEdite(s).worldMap!;
const crans = (s: SessionDEdition) => s.historique.passe.length;
const valeur = (sorte: 'region' | 'lieu' | 'route', id: string, chemin: string[], v?: unknown): GesteDEdition =>
  ({ geste: 'valeur', porteur: { sorte, id }, chemin, ...(v === undefined ? {} : { valeur: v }) });

/** Le contour tracé, loin des lieux et de la route. */
const CONTOUR = [{ x: 20, y: 40 }, { x: 60, y: 40 }, { x: 40, y: 90 }];

describe('les régions de la carte à l’éditeur (MyEdO/game#5490)', () => {
  /** Une province ajoutée à la zone Logique, puis, la sélection levée, un fief tracé à l'outil Région, rangé dans la province, tenu par la
   *  guilde, le lieu x et la route dans le fief. */
  const PROVINCE = jouer(ouverte(), { geste: 'ajouter', sorte: 'region' });
  const TRACEE = jouer(PROVINCE, { geste: 'outil', outil: { mode: 'selection' } }, ...clic(5, 95), { geste: 'outil', outil: { mode: 'region' } }, ...clic(20, 40), ...clic(60, 40), ...clic(40, 90), ...clic(20.5, 40.5));
  const POSEE = jouer(TRACEE,
    valeur('region', 'region-1', ['tenant'], { faction: { id: GUILDE } }),
    valeur('region', 'region-1', ['parent'], { id: 'region-0' }),
    valeur('lieu', 'x', ['region'], { id: 'region-1' }),
    valeur('route', 'xy', ['region'], { id: 'region-1' }),
    { geste: 'outil', outil: { mode: 'selection' } },
  );

  it('« Ajouter » de la zone Logique déclare une région libellée sans contour, sélectionnée, sur un cran', () => {
    expect([carte(PROVINCE).regions, PROVINCE.sel, crans(PROVINCE)]).toEqual([[{ id: 'region-0', label: 'Nouvelle région' }], { type: 'region', id: 'region-0' }, 1]);
  });

  it('l’outil Région esquisse un contour hors de la carte et le ferme sur son premier sommet en région neuve, sélectionnée, sur un cran', () => {
    const esquisse = jouer(PROVINCE, { geste: 'outil', outil: { mode: 'region' } }, ...clic(20, 40), ...clic(60, 40), ...clic(40, 90));
    expect([esquisse.geste, carte(esquisse)]).toEqual([{ sorte: 'esquisse', points: CONTOUR }, carte(PROVINCE)]);
    expect([carte(TRACEE).regions![1], TRACEE.sel, TRACEE.geste, crans(TRACEE)]).toEqual([
      { id: 'region-1', label: 'Nouvelle région', contour: CONTOUR }, { type: 'region', id: 'region-1' }, null, crans(PROVINCE) + 1,
    ]);
  });

  it('l’outil Région ferme son contour sur la région sélectionnée qui n’en a pas, sur un cran, sans région neuve', () => {
    const contournee = jouer(PROVINCE, { geste: 'outil', outil: { mode: 'region' } }, ...clic(20, 40), ...clic(60, 40), ...clic(40, 90), ...clic(20.5, 40.5));
    expect([carte(contournee).regions, contournee.sel, crans(contournee)]).toEqual([
      [{ id: 'region-0', label: 'Nouvelle région', contour: CONTOUR }], { type: 'region', id: 'region-0' }, crans(PROVINCE) + 1,
    ]);
  });

  it('l’inspecteur pose le tenant et la parente de la région ; un lieu et une route s’y rangent', () => {
    const m = carte(POSEE);
    expect([m.regions![1], m.places[0].region, m.routes[0].region]).toEqual([
      { id: 'region-1', label: 'Nouvelle région', parent: { id: 'region-0' }, tenant: { faction: { id: GUILDE } }, contour: CONTOUR },
      { id: 'region-1' }, { id: 'region-1' },
    ]);
  });

  it('la parente d’une région se choisit parmi les régions de la carte qu’elle ne contient pas : ni elle-même, ni ses sous-régions', () => {
    const parentes = (id: string) => choixDuChamp('region', carte(POSEE).regions!.find((r) => r.id === id)!, ['parent'], cadreDeLaSession(POSEE))!.map((c) => c.valeur);
    expect([parentes('region-0'), parentes('region-1')]).toEqual([[], [{ id: 'region-0' }]]);
  });

  it('à la sélection, un clic dans son contour sélectionne la région ; un sommet de son contour se glisse sur un cran', () => {
    expect(jouer(POSEE, ...clic(40, 55)).sel).toEqual({ type: 'region', id: 'region-1' });
    const glissee = jouer(POSEE, ...glisse(60, 40, 65, 35));
    expect([carte(glissee).regions![1].contour, glissee.sel, crans(glissee)]).toEqual([[{ x: 20, y: 40 }, { x: 65, y: 35 }, { x: 40, y: 90 }], { type: 'region', id: 'region-1' }, crans(POSEE) + 1]);
  });

  it('son renommage se propage à la parente de ses sous-régions, aux lieux et aux routes qui la désignent', () => {
    const province = jouer(POSEE, { geste: 'selectionner', porteur: { sorte: 'region', id: 'region-0' } }, { geste: 'nommer', nom: 'reikland' });
    const fief = jouer(province, { geste: 'selectionner', porteur: { sorte: 'region', id: 'region-1' } }, { geste: 'nommer', nom: 'fief' });
    const m = carte(fief);
    expect([m.regions!.map((r) => [r.id, r.parent?.id]), m.places[0].region, m.routes[0].region, fief.sel]).toEqual([
      [['reikland', undefined], ['fief', 'reikland']], { id: 'fief' }, { id: 'fief' }, { type: 'region', id: 'fief' },
    ]);
  });

  it('« Retirer le contour » le retire, la région gardée ; supprimer la région efface la région des lieux et des routes', () => {
    const sansContour = jouer(POSEE, { geste: 'selectionner', porteur: { sorte: 'region', id: 'region-1' } }, valeur('region', 'region-1', ['contour']));
    expect(carte(sansContour).regions![1]).toEqual({ id: 'region-1', label: 'Nouvelle région', parent: { id: 'region-0' }, tenant: { faction: { id: GUILDE } } });
    const retiree = jouer(sansContour, { geste: 'supprimer' });
    expect([carte(retiree).regions, carte(retiree).places, carte(retiree).routes, retiree.sel]).toEqual([[{ id: 'region-0', label: 'Nouvelle région' }], CARTE.places, CARTE.routes, null]);
  });

  it('l’inspecteur pose les milieux d’une région et leur provenance, les modifie et les retire (MyEdO/game#5491)', () => {
    const projet = { scenes: [emptyScene('bourg', 6, 6)], narratif: emptyNarratif(), worldMap: CARTE } as ProjetDEdition;
    const region = jouer(ouvrirLEdition(projet, { duDepot: false }, bibliothequeAvecLesMilieux()), { geste: 'document', document: 'carte' }, { geste: 'ajouter', sorte: 'region' });
    const maison = { maison: 'la campagne le décide' };
    const posee = jouer(region, valeur('region', 'region-0', ['provenanceDesMilieux'], {}), valeur('region', 'region-0', ['provenanceDesMilieux', 'maison'], maison.maison),
      valeur('region', 'region-0', ['milieux'], [FORET]));
    const modifiee = jouer(posee, valeur('region', 'region-0', ['milieux'], [FORET, PRAIRIE]));
    const retiree = jouer(modifiee, valeur('region', 'region-0', ['milieux']), valeur('region', 'region-0', ['provenanceDesMilieux']));
    expect([posee, modifiee, retiree].map((x) => carte(x).regions![0])).toEqual([
      { id: 'region-0', label: 'Nouvelle région', milieux: [FORET], provenanceDesMilieux: maison },
      { id: 'region-0', label: 'Nouvelle région', milieux: [FORET, PRAIRIE], provenanceDesMilieux: maison },
      { id: 'region-0', label: 'Nouvelle région' },
    ]);
  });

  it('l’inspecteur pose le profil de voyage d’une région et sa provenance, le modifie et le retire (MyEdO/game#6498)', () => {
    const projet = { scenes: [emptyScene('bourg', 6, 6)], narratif: emptyNarratif(), worldMap: CARTE } as ProjetDEdition;
    const region = jouer(ouvrirLEdition(projet, { duDepot: false }, avecLesProfils(bibliothequeAvecLesFactions())), { geste: 'document', document: 'carte' }, { geste: 'ajouter', sorte: 'region' });
    const maison = { maison: 'la campagne le décide' };
    const posee = jouer(region, valeur('region', 'region-0', ['provenanceDuProfilDeVoyage'], {}), valeur('region', 'region-0', ['provenanceDuProfilDeVoyage', 'maison'], maison.maison),
      valeur('region', 'region-0', ['profilDeVoyage'], { id: EMPIRE }));
    const modifiee = jouer(posee, valeur('region', 'region-0', ['profilDeVoyage', 'id'], JUNGLE));
    const retiree = jouer(modifiee, valeur('region', 'region-0', ['profilDeVoyage']), valeur('region', 'region-0', ['provenanceDuProfilDeVoyage']));
    expect([posee, modifiee, retiree].map((x) => carte(x).regions![0])).toEqual([
      { id: 'region-0', label: 'Nouvelle région', profilDeVoyage: { id: EMPIRE }, provenanceDuProfilDeVoyage: maison },
      { id: 'region-0', label: 'Nouvelle région', profilDeVoyage: { id: JUNGLE }, provenanceDuProfilDeVoyage: maison },
      { id: 'region-0', label: 'Nouvelle région' },
    ]);
  });
});
