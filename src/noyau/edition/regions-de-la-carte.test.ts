/**
 * LES RÉGIONS DE LA CARTE À L'ÉDITEUR (MyEdO/game#5490) : créées à la zone Logique ou tracées à l'outil Région, leur
 * tenant, leur parente et leur contour écrits, leur renommage propagé, leur retrait en cascade, joués par la session
 * d'édition (`editer`), comme le pont les joue.
 */
import { describe, expect, it } from 'vitest';
import { emptyNarratif } from '../monde/campaignNarratif';
import { emptyWorldMap, type WorldMap } from '../worldMap';
import { cadreDeLaSession, ouvrirLEdition, projetEdite, type GesteDEdition, type SessionDEdition } from './session';
import { editer } from './gestes';
import { choixDuChamp, formeDuPorteur } from '../porteursDuProjet';
import { type ProjetDEdition } from '../sceneEditLecture';
import { COTE_D_UNE_VILLE } from '../worldMapEdit';
import { lieuDeTest, regionDeTest } from '../../engine/lieuDeTest.testkit';
import { planDuCadre } from '../carteEnVue';
import { worldMapSchema } from '../../data/schemas/defs-scenes/worldmap';
import { outilDuDecor } from './pointeur';
import { GUILDE, bibliothequeAvecLesFactions } from '../../engine/factionsDeTest.testkit';
import { FORET, PRAIRIE, bibliothequeAvecLesMilieux } from '../../engine/milieuxDeTest.testkit';
import { EMPIRE, JUNGLE, avecLesProfils } from '../../engine/profilsDeVoyageDeTest.testkit';
import { emptyScene } from '../monde/sceneNeuve';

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

  it('poser le chef-lieu de la région retire son tenant, et poser son tenant retire son chef-lieu (MyEdO/game#7563)', () => {
    const aChefLieu = jouer(POSEE, valeur('region', 'region-1', ['chefLieu'], { id: 'x' }));
    const tenue = (s: SessionDEdition) => (({ tenant, chefLieu }) => ({ tenant, chefLieu }))(carte(s).regions![1]);
    expect(tenue(aChefLieu)).toEqual({ tenant: undefined, chefLieu: { id: 'x' } });
    expect(tenue(jouer(aChefLieu, valeur('region', 'region-1', ['tenant'], { faction: { id: GUILDE } })))).toEqual({ tenant: { faction: { id: GUILDE } }, chefLieu: undefined });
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

  it('« Retirer le contour » le retire, la région gardée ; supprimer la région rend ses lieux et ses routes à sa parente, puis à aucune', () => {
    const sansContour = jouer(POSEE, { geste: 'selectionner', porteur: { sorte: 'region', id: 'region-1' } }, valeur('region', 'region-1', ['contour']));
    expect(carte(sansContour).regions![1]).toEqual({ id: 'region-1', label: 'Nouvelle région', parent: { id: 'region-0' }, tenant: { faction: { id: GUILDE } } });
    const retiree = jouer(sansContour, { geste: 'supprimer' });
    const province = { region: { id: 'region-0' } }, [x, y] = CARTE.places;
    expect([carte(retiree).regions, carte(retiree).places, carte(retiree).routes, retiree.sel])
      .toEqual([[{ id: 'region-0', label: 'Nouvelle région' }], [{ ...x, ...province }, y], CARTE.routes.map((r) => ({ ...r, ...province })), null]);
    const videe = jouer(retiree, { geste: 'selectionner', porteur: { sorte: 'region', id: 'region-0' } }, { geste: 'supprimer' });
    expect([carte(videe).regions, carte(videe).places, carte(videe).routes]).toEqual([undefined, CARTE.places, CARTE.routes]);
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

describe('l’éditeur montre un cadre de la carte à la fois, le monde ou une ville à plan (MyEdO/game#4277)', () => {
  /** Altdorf, ville du Reikland, son symbole au centre du monde ; le palais au centre de son plan, caché au monde sous ce
   *  symbole, les docks dans un coin ; le bourg du Reikland, au monde, relié aux docks. */
  const ALTDORF = regionDeTest('altdorf');
  const A_VILLE: WorldMap = {
    ...emptyWorldMap('monde'),
    regions: [{ id: regionDeTest('reikland'), label: 'Reikland' }, { id: ALTDORF, label: 'Altdorf', parent: { id: regionDeTest('reikland') }, plan: { pos: { x: 50, y: 50 } } }],
    places: [
      { id: lieuDeTest('bourg'), label: 'Bourg', pos: { x: 10, y: 10 }, scene: { id: 'bourg' }, region: { id: regionDeTest('reikland') } },
      { id: lieuDeTest('palais'), label: 'Palais', pos: { x: 50, y: 50 }, scene: { id: 'bourg' }, region: { id: ALTDORF } },
      { id: lieuDeTest('docks'), label: 'Docks', pos: { x: 80, y: 80 }, scene: { id: 'bourg' }, region: { id: ALTDORF } },
    ],
    routes: [
      { id: 'rue', a: { id: lieuDeTest('palais') }, b: { id: lieuDeTest('docks') }, km: 1, modes: ['pied'] },
      { id: 'chemin', a: { id: lieuDeTest('bourg') }, b: { id: lieuDeTest('docks') }, km: 20, modes: ['pied'] },
    ],
  };
  const AU_MONDE = jouer(ouvrirLEdition({ scenes: [emptyScene('bourg', 6, 6)], narratif: emptyNarratif(), worldMap: A_VILLE } as ProjetDEdition, { duDepot: false }), { geste: 'document', document: 'carte' });
  const EN_VILLE = jouer(AU_MONDE, { geste: 'cadreMontre', cadre: ALTDORF });
  const lieu = (s: SessionDEdition, id: string) => carte(s).places.find((p) => p.id === id);

  it('ouvrir le plan d’une ville le montre, la ville sélectionnée, sans cran ; revenir au monde garde la ville quittée sélectionnée ; une région sans plan, c’est sans objet', () => {
    expect([EN_VILLE.cadreMontre, EN_VILLE.sel, crans(EN_VILLE)]).toEqual([ALTDORF, { type: 'region', id: ALTDORF }, 0]);
    const revenu = jouer(EN_VILLE, { geste: 'cadreMontre', cadre: null });
    expect([revenu.cadreMontre, revenu.sel, crans(revenu)]).toEqual([null, { type: 'region', id: ALTDORF }, 0]);
    expect(jouer(AU_MONDE, { geste: 'cadreMontre', cadre: regionDeTest('reikland') })).toBe(AU_MONDE);
    expect(jouer(EN_VILLE, valeur('region', ALTDORF, ['plan'])).cadreMontre, 'sa ville sans plan, le cadre revient au monde').toBeNull();
  });

  it('renommer la ville ouverte garde son plan montré, sous son nouvel id', () => {
    const renommee = jouer(EN_VILLE, { geste: 'nommer', nom: 'altdorf-ville' });
    expect([renommee.cadreMontre, renommee.sel]).toEqual(['altdorf-ville', { type: 'region', id: 'altdorf-ville' }]);
  });

  it('sélectionner un porteur d’un autre cadre montre son cadre ; un porteur que le cadre montre le garde', () => {
    const cadreApres = (s: SessionDEdition, sorte: 'lieu' | 'route' | 'region', id: string) => jouer(s, { geste: 'selectionner', porteur: { sorte, id } }).cadreMontre;
    expect([cadreApres(AU_MONDE, 'lieu', 'palais'), cadreApres(AU_MONDE, 'route', 'rue'), cadreApres(AU_MONDE, 'region', ALTDORF), cadreApres(AU_MONDE, 'lieu', 'bourg')]).toEqual([ALTDORF, ALTDORF, null, null]);
    expect([cadreApres(EN_VILLE, 'lieu', 'bourg'), cadreApres(EN_VILLE, 'route', 'chemin'), cadreApres(EN_VILLE, 'region', ALTDORF)]).toEqual([null, ALTDORF, ALTDORF]);
  });

  it('sélectionner une route qu’aucun nœud du cadre ne montre montre la plus proche ville commune à ses deux bouts', () => {
    const [PORT, NULN, UBERSREIK] = [regionDeTest('port'), regionDeTest('nuln'), regionDeTest('ubersreik')];
    const m: WorldMap = {
      ...emptyWorldMap('monde'),
      regions: [{ id: ALTDORF, label: 'Altdorf', plan: { pos: { x: 30, y: 40 } } }, { id: PORT, label: 'Port', parent: { id: ALTDORF }, plan: { pos: { x: 90, y: 90 } } }, { id: UBERSREIK, label: 'Ubersreik', plan: { pos: { x: 70, y: 60 } } }, { id: NULN, label: 'Nuln', plan: { pos: { x: 10, y: 90 } } }],
      places: [{ id: lieuDeTest('quai'), label: 'Quai', pos: { x: 50, y: 50 }, scene: { id: 'bourg' }, region: { id: PORT } }, { id: lieuDeTest('marche'), label: 'Marché', pos: { x: 50, y: 50 }, scene: { id: 'bourg' }, region: { id: UBERSREIK } }],
      routes: [{ id: 'longue', a: { id: lieuDeTest('quai') }, b: { id: lieuDeTest('marche') }, km: 50, modes: ['pied'] }],
    };
    const aNuln = jouer(ouvrirLEdition({ scenes: [emptyScene('bourg', 6, 6)], narratif: emptyNarratif(), worldMap: m } as ProjetDEdition, { duDepot: false }), { geste: 'document', document: 'carte' }, { geste: 'cadreMontre', cadre: NULN });
    expect([aNuln.cadreMontre, jouer(aNuln, { geste: 'selectionner', porteur: { sorte: 'route', id: 'longue' } }).cadreMontre]).toEqual([NULN, null]);
  });

  it('sélectionner depuis le plan d’une ville une route qu’il ne trace pas, son bout du dehors au point même du symbole de la ville, montre le cadre qui la trace', () => {
    const m: WorldMap = {
      ...emptyWorldMap('monde'),
      regions: [{ id: ALTDORF, label: 'Altdorf', plan: { pos: { x: 30, y: 40 } } }],
      places: [
        { id: lieuDeTest('palais'), label: 'Palais', pos: { x: 20, y: 20 }, scene: { id: 'bourg' }, region: { id: ALTDORF } },
        { id: lieuDeTest('bourg'), label: 'Bourg', pos: { x: 30, y: 40 }, scene: { id: 'bourg' } },
      ],
      routes: [{ id: 'sortie', a: { id: lieuDeTest('palais') }, b: { id: lieuDeTest('bourg') }, km: 5, modes: ['pied'] }],
    };
    const enVille = jouer(ouvrirLEdition({ scenes: [emptyScene('bourg', 6, 6)], narratif: emptyNarratif(), worldMap: m } as ProjetDEdition, { duDepot: false }), { geste: 'document', document: 'carte' }, { geste: 'cadreMontre', cadre: ALTDORF });
    const sel = jouer(enVille, { geste: 'selectionner', porteur: { sorte: 'route', id: 'sortie' } });
    const tracees = (cadre: typeof sel.cadreMontre) => planDuCadre(m, cadre, m, () => undefined, sel.catalogue).routes.map((r) => r.route);
    expect([tracees(ALTDORF), sel.cadreMontre, tracees(sel.cadreMontre)]).toEqual([[], null, ['sortie']]);
  });

  it('le pointeur touche le cadre montré : au monde, le symbole de la ville, pas le lieu caché dessous, que son glissé déplace (`plan.pos`) sur un cran ; en ville, ce lieu', () => {
    expect(jouer(AU_MONDE, ...clic(50, 50)).sel).toEqual({ type: 'region', id: ALTDORF });
    const glissee = jouer(AU_MONDE, ...glisse(50, 50, 30.4, 70.6));
    expect([carte(glissee).regions![1].plan, lieu(glissee, 'palais')!.pos, crans(glissee)]).toEqual([{ pos: { x: 30, y: 71 } }, { x: 50, y: 50 }, 1]);
    expect(jouer(EN_VILLE, ...clic(50, 50)).sel).toEqual({ type: 'place', id: 'palais' });
  });

  it('en ville, le lieu posé au bord se sélectionne et sert de bout à l’outil Chemin, sans se glisser ; le symbole d’une ville n’est jamais un bout', () => {
    const bord = planDuCadre(A_VILLE, ALTDORF, A_VILLE, () => undefined, EN_VILLE.catalogue).noeuds.find((n) => n.id === 'bourg')!.pos;
    const glissee = jouer(EN_VILLE, ...glisse(bord.x, bord.y, bord.x - 20, bord.y + 20));
    expect([glissee.sel, carte(glissee)]).toEqual([{ type: 'place', id: 'bourg' }, A_VILLE]);
    const tiree = jouer(EN_VILLE, { geste: 'outil', outil: { mode: 'chemin' } }, { geste: 'appui', point: pt(bord.x, bord.y) }, { geste: 'relache', point: pt(50, 50) });
    expect(carte(tiree).routes.slice(-1)[0]).toMatchObject({ a: { id: 'bourg' }, b: { id: 'palais' } });
    const versLeSymbole = jouer(AU_MONDE, { geste: 'outil', outil: { mode: 'chemin' } }, { geste: 'appui', point: pt(10, 10) }, { geste: 'relache', point: pt(50, 50) });
    expect(carte(versLeSymbole)).toEqual(A_VILLE);
  });

  it('en ville, la sortie de mer d’un lieu que la piste rejoint aussi désigne ce lieu au pointeur : sélectionnée, et bout de l’outil Chemin (MyEdO/game#7300)', () => {
    const parMer: WorldMap = { ...A_VILLE, routes: [...A_VILLE.routes, { id: 'mer', a: { id: lieuDeTest('docks') }, b: { id: lieuDeTest('bourg') }, km: 30, modes: ['navire'], voie: { id: 'maritime' } }] };
    const enVille = jouer(ouvrirLEdition({ scenes: [emptyScene('bourg', 6, 6)], narratif: emptyNarratif(), worldMap: parMer } as ProjetDEdition, { duDepot: false }), { geste: 'document', document: 'carte' }, { geste: 'cadreMontre', cadre: ALTDORF });
    const sortie = planDuCadre(parMer, ALTDORF, parMer, () => undefined, enVille.catalogue).noeuds.find((n) => n.id === 'bourg/mer')!;
    const tiree = jouer(enVille, { geste: 'outil', outil: { mode: 'chemin' } }, { geste: 'appui', point: pt(sortie.pos.x, sortie.pos.y) }, { geste: 'relache', point: pt(50, 50) });
    expect([sortie.l.sortie?.lieu, jouer(enVille, ...clic(sortie.pos.x, sortie.pos.y)).sel, carte(tiree).routes.slice(-1)[0]])
      .toEqual(['bourg', { type: 'place', id: 'bourg' }, expect.objectContaining({ a: { id: 'bourg' }, b: { id: 'palais' } })]);
  });

  it('en ville, un lieu neuf prend la région de la ville et une région neuve la ville pour parente, au pointeur comme au bouton, hors des nœuds du cadre ; au monde, hors du symbole', () => {
    const pose = jouer(EN_VILLE, { geste: 'outil', outil: { mode: 'lieu' } }, ...clic(20, 30));
    expect(lieu(pose, pose.sel!.type === 'place' ? (pose.sel as { id: string }).id : '')).toMatchObject({ pos: { x: 20, y: 30 }, region: { id: ALTDORF } });
    const auBouton = jouer(EN_VILLE, { geste: 'ajouter', sorte: 'lieu' });
    expect(lieu(auBouton, (auBouton.sel as { id: string }).id)).toMatchObject({ pos: { x: 58, y: 50 }, region: { id: ALTDORF } });
    const auMonde = jouer(AU_MONDE, { geste: 'ajouter', sorte: 'lieu' });
    expect([lieu(auMonde, (auMonde.sel as { id: string }).id)!.pos, lieu(auMonde, (auMonde.sel as { id: string }).id)!.region]).toEqual([{ x: 58, y: 50 }, undefined]);
    const sousLesDocks = jouer(AU_MONDE, { geste: 'outil', outil: { mode: 'lieu' } }, ...clic(80, 80));
    expect(lieu(sousLesDocks, (sousLesDocks.sel as { id: string }).id)!.pos, 'un lieu d’une ville n’est pas un nœud du monde').toEqual({ x: 80, y: 80 });
    const tracee = jouer(EN_VILLE, ...clic(5, 95), { geste: 'outil', outil: { mode: 'region' } }, ...clic(10, 10), ...clic(30, 10), ...clic(20, 30), ...clic(10.5, 10.5));
    expect(carte(tracee).regions!.slice(-1)[0]).toMatchObject({ id: 'region-0', parent: { id: ALTDORF }, contour: [{ x: 10, y: 10 }, { x: 30, y: 10 }, { x: 20, y: 30 }] });
    expect(carte(jouer(EN_VILLE, { geste: 'ajouter', sorte: 'region' })).regions!.slice(-1)[0]).toMatchObject({ parent: { id: ALTDORF } });
  });

  it('en ville, le décor neuf va au décor de la ville, celui du monde intact', () => {
    const posee = jouer(EN_VILLE, { geste: 'outil', outil: outilDuDecor('motif') }, ...clic(20, 70));
    expect([carte(posee).regions![1].plan!.decor!.poses.map((p) => p.pos), carte(posee).decor]).toEqual([[{ x: 20, y: 70 }], undefined]);
  });
});

describe('un nœud qui change de cadre est reprojeté dans son nouveau cadre (MyEdO/game#4277)', () => {
  /** Le Reikland, sans plan, son bourg au monde ; Altdorf, ville du Reikland, son symbole au centre du monde, son palais
   *  au centre de son plan, ses docks dans un coin, une colline à son décor ; le faubourg du Reikland, son contour et
   *  sa ferme au monde. */
  const REIKLAND = regionDeTest('reikland');
  const ALTDORF = regionDeTest('altdorf');
  const FAUBOURG = regionDeTest('faubourg');
  const COLLINE = { poses: [{ id: 'colline', motif: 'relief/colline' as const, pos: { x: 60, y: 30 } }], zones: [], traces: [] };
  const CARTE_A_VILLE: WorldMap = {
    ...emptyWorldMap('monde'),
    regions: [
      { id: REIKLAND, label: 'Reikland' },
      { id: ALTDORF, label: 'Altdorf', parent: { id: REIKLAND }, plan: { pos: { x: 50, y: 50 }, decor: COLLINE } },
      { id: FAUBOURG, label: 'Faubourg', parent: { id: REIKLAND }, contour: [{ x: 20, y: 20 }, { x: 40, y: 20 }, { x: 30, y: 40 }] },
    ],
    places: [
      { id: lieuDeTest('bourg'), label: 'Bourg', pos: { x: 10, y: 10 }, scene: { id: 'bourg' }, region: { id: REIKLAND } },
      { id: lieuDeTest('palais'), label: 'Palais', pos: { x: 50, y: 50 }, scene: { id: 'bourg' }, region: { id: ALTDORF } },
      { id: lieuDeTest('docks'), label: 'Docks', pos: { x: 80, y: 80 }, scene: { id: 'bourg' }, region: { id: ALTDORF } },
      { id: lieuDeTest('ferme'), label: 'Ferme', pos: { x: 30, y: 30 }, scene: { id: 'bourg' }, region: { id: FAUBOURG } },
    ],
    routes: [],
  };
  const ouvrir = (m: WorldMap) => jouer(ouvrirLEdition({ scenes: [emptyScene('bourg', 6, 6)], narratif: emptyNarratif(), worldMap: m } as ProjetDEdition, { duDepot: false }), { geste: 'document', document: 'carte' });
  const AU_MONDE = ouvrir(CARTE_A_VILLE);
  const pos = (s: SessionDEdition, id: string) => carte(s).places.find((p) => p.id === id)!.pos;
  const region = (s: SessionDEdition, id: string) => carte(s).regions!.find((r) => r.id === id);
  const choisir = (id: string): GesteDEdition => ({ geste: 'selectionner', porteur: { sorte: 'region', id } });
  /** Le carré de côté `COTE_D_UNE_VILLE` autour du symbole d'Altdorf, où le cadre de la ville se porte au monde. */
  const dansLeCarre = (p: { x: number; y: number }) => Math.abs(p.x - 50) <= COTE_D_UNE_VILLE / 2 && Math.abs(p.y - 50) <= COTE_D_UNE_VILLE / 2;

  it('le plan sort du formulaire d’une région ; il s’y retire, déclaré, quand elle en a un', () => {
    const forme = (id: string) => formeDuPorteur('region', region(AU_MONDE, id)!, cadreDeLaSession(AU_MONDE));
    expect([forme(REIKLAND).champs.some((c) => c[0] === 'plan'), forme(ALTDORF).retraits, forme(REIKLAND).retraits]).toEqual([false, [['plan']], []]);
  });

  it('le motif du symbole d’une ville s’écrit à son formulaire, quand elle a un plan : posé, changé, retiré, chacun sur un cran (MyEdO/game#7024)', () => {
    const forme = (id: string) => formeDuPorteur('region', region(AU_MONDE, id)!, cadreDeLaSession(AU_MONDE));
    const offert = (id: string) => forme(id).champs.filter((c) => c[0] === 'plan');
    expect([offert(ALTDORF), offert(REIKLAND)]).toEqual([[['plan', 'motif'], ['plan', 'decor', 'milieu'], ['plan', 'decor', 'provenanceDuMilieu']], []]);
    const posee = jouer(AU_MONDE, choisir(ALTDORF), valeur('region', ALTDORF, ['plan', 'motif'], 'lieu/contree'));
    const changee = jouer(posee, valeur('region', ALTDORF, ['plan', 'motif'], 'lieu/port'));
    const retiree = jouer(changee, valeur('region', ALTDORF, ['plan', 'motif']));
    expect([posee, changee, retiree].map((s) => [region(s, ALTDORF)!.plan, crans(s)])).toEqual([
      [{ pos: { x: 50, y: 50 }, motif: 'lieu/contree', decor: COLLINE }, 1],
      [{ pos: { x: 50, y: 50 }, motif: 'lieu/port', decor: COLLINE }, 2],
      [{ pos: { x: 50, y: 50 }, decor: COLLINE }, 3],
    ]);
  });

  it('« Donner un plan » pose le symbole au centroïde de ce qu’il avale au monde, la boîte de ses descendants portée sur [10, 90] de son plan, sur un cran', () => {
    const donne = jouer(AU_MONDE, choisir(REIKLAND), { geste: 'donnerUnPlan' });
    expect([region(donne, REIKLAND)!.plan, pos(donne, 'bourg'), region(donne, ALTDORF)!.plan!.pos, pos(donne, 'palais'), region(donne, FAUBOURG)!.contour, pos(donne, 'ferme'), crans(donne)]).toEqual([
      { pos: { x: 30, y: 30 } }, { x: 10, y: 10 }, { x: 90, y: 90 }, { x: 50, y: 50 }, [{ x: 30, y: 30 }, { x: 70, y: 30 }, { x: 50, y: 70 }], { x: 50, y: 50 }, 1,
    ]);
    expect(jouer(donne, { geste: 'donnerUnPlan' }), 'une région à plan n’en reçoit pas un autre').toBe(donne);
  });

  it('« Donner un plan » décale le symbole hors des nœuds du monde', () => {
    const moulin = { id: lieuDeTest('moulin'), label: 'Moulin', pos: { x: 30, y: 30 }, scene: { id: 'bourg' } };
    const donne = jouer(ouvrir({ ...CARTE_A_VILLE, places: [...CARTE_A_VILLE.places, moulin] }), choisir(REIKLAND), { geste: 'donnerUnPlan' });
    expect([region(donne, REIKLAND)!.plan!.pos, pos(donne, 'moulin')]).toEqual([{ x: 38, y: 30 }, { x: 30, y: 30 }]);
  });

  it('« Donner un plan » à une région à contour seul pose le symbole au centroïde de son contour, que le plan reçoit sur [10, 90]', () => {
    const OST = regionDeTest('ost');
    const donne = jouer(ouvrir({ ...emptyWorldMap('monde'), routes: [], places: [], regions: [{ id: OST, label: 'Ost', contour: [{ x: 60, y: 10 }, { x: 90, y: 10 }, { x: 75, y: 40 }] }] }), choisir(OST), { geste: 'donnerUnPlan' });
    expect(region(donne, OST)).toEqual({ id: OST, label: 'Ost', contour: [{ x: 10, y: 10 }, { x: 90, y: 10 }, { x: 50, y: 90 }], plan: { pos: { x: 75, y: 20 } } });
  });

  it('un nœud décalé hors des nœuds de son cadre repart de la borne droite à la borne gauche : retirer le plan près du bord ne pose aucun lieu sur le symbole d’une autre ville', () => {
    const [A, C] = [regionDeTest('a'), regionDeTest('c')];
    const retire = jouer(ouvrir({ ...emptyWorldMap('monde'), routes: [], places: [{ id: lieuDeTest('u'), label: 'U', pos: { x: 90, y: 90 }, scene: { id: 'bourg' }, region: { id: A } }], regions: [{ id: A, label: 'A', plan: { pos: { x: 95, y: 92 } } }, { id: C, label: 'C', plan: { pos: { x: 98, y: 96 } } }] }), choisir(A), valeur('region', A, ['plan']));
    expect([pos(retire, 'u'), worldMapSchema.safeParse(carte(retire)).success]).toEqual([{ x: 2, y: 96 }, true]);
  });

  it('retirer le plan porte le cadre de la ville sur le carré autour de son symbole et jette son décor ; l’annulation le rend', () => {
    const retire = jouer(AU_MONDE, choisir(ALTDORF), valeur('region', ALTDORF, ['plan']));
    expect([region(retire, ALTDORF)!.plan, pos(retire, 'palais'), pos(retire, 'docks')]).toEqual([undefined, { x: 50, y: 50 }, { x: 56, y: 56 }]);
    expect([pos(retire, 'palais'), pos(retire, 'docks')].every(dansLeCarre)).toBe(true);
    expect(carte(jouer(retire, { geste: 'annuler' }))).toEqual(CARTE_A_VILLE);
  });

  it('un lieu qui change de région entre dans la ville, au centre de son plan hors de ses nœuds, ou en sort, dans le carré autour de son symbole', () => {
    const entre = jouer(AU_MONDE, valeur('lieu', 'bourg', ['region'], { id: ALTDORF }));
    expect(pos(entre, 'bourg')).toEqual({ x: 58, y: 50 });
    const sort = jouer(AU_MONDE, valeur('lieu', 'docks', ['region'], { id: REIKLAND }));
    expect([pos(sort, 'docks'), dansLeCarre(pos(sort, 'docks'))]).toEqual([{ x: 56, y: 56 }, true]);
  });

  it('une région qui change de parente emmène dans la ville son contour et ses lieux, leur boîte portée sur [10, 90] de son plan', () => {
    const rangee = jouer(AU_MONDE, valeur('region', FAUBOURG, ['parent'], { id: ALTDORF }));
    expect([region(rangee, FAUBOURG)!.contour, pos(rangee, 'ferme')]).toEqual([[{ x: 10, y: 10 }, { x: 90, y: 10 }, { x: 50, y: 90 }], { x: 58, y: 50 }]);
  });

  it('supprimer une ville rend ses lieux au monde, dans le carré autour de son symbole', () => {
    const supprimee = jouer(AU_MONDE, choisir(ALTDORF), { geste: 'supprimer' });
    expect([region(supprimee, ALTDORF), pos(supprimee, 'palais'), pos(supprimee, 'docks')]).toEqual([undefined, { x: 50, y: 50 }, { x: 56, y: 56 }]);
  });
});
