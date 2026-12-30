/**
 * LE DÉCOR DE LA CARTE À L'ÉDITEUR (MyEdO/game#5630) : ses outils (`OUTILS_DU_DECOR`), sa sélection, son glissé, son
 * inspecteur et son retrait, joués par la session d'édition (`editer`), comme le pont les joue.
 */
import { describe, expect, it } from 'vitest';
import { emptyNarratif } from '../monde/campaignNarratif';
import { emptyWorldMap, type WorldMap } from '../worldMap';
import { avertissementsDeLaSession, ouvrirLEdition, projetEdite, type GesteDEdition, type SessionDEdition } from './session';
import { editer } from './gestes';
import { MOTIFS_DES_OUTILS, outilDuDecor, type OutilDuDecor } from './pointeur';
import { FORMULAIRES, porteurDeLaSel } from '../porteursDuProjet';
import { type ProjetDEdition } from '../sceneEditLecture';
import { FORET, bibliothequeAvecLesMilieux } from '../../engine/milieuxDeTest.testkit';
import { NATURE_DES_MOTIFS, estDeNature, type IdDeMotif } from '../../data/schemas/motifs';
import { hash32 } from '../../lib/hash';
import { semerLaZone, type ZoneSemee } from '../decorDeCarte';
import { lieuDeTest, regionDeTest } from '../../engine/lieuDeTest.testkit';
import { emptyScene } from '../monde/sceneNeuve';

const jouer = (s: SessionDEdition, ...gestes: GesteDEdition[]) => gestes.reduce(editer, s);

/** Une carte d'un lieu, en haut du plan, sans route ni décor. */
const CARTE: WorldMap = { ...emptyWorldMap('monde'), places: [{ id: lieuDeTest('x'), label: 'X', pos: { x: 50, y: 10 }, scene: { id: 'bourg' } }], routes: [] };

/** La carte du monde ouverte à l'éditeur, à l'outil `outil`. */
const ouverte = (outil?: OutilDuDecor): SessionDEdition => {
  const s = jouer(ouvrirLEdition({ scenes: [emptyScene('bourg', 6, 6)], narratif: emptyNarratif(), worldMap: CARTE } as ProjetDEdition, { duDepot: false }), { geste: 'document', document: 'carte' });
  return outil ? jouer(s, { geste: 'outil', outil }) : s;
};

/** Le point `(x, y)` du plan de la carte, sa case la partie entière. */
const pt = (x: number, y: number) => ({ case: { x: Math.floor(x), y: Math.floor(y) }, f: { x, y } });

/** Le clic au point `(x, y)` : un appui et son relâché. */
const clic = (x: number, y: number): GesteDEdition[] => [{ geste: 'appui', point: pt(x, y) }, { geste: 'relache', point: pt(x, y) }];

/** Le glissé de `(x, y)` à `(x2, y2)`. */
const glisse = (x: number, y: number, x2: number, y2: number): GesteDEdition[] =>
  [{ geste: 'appui', point: pt(x, y) }, { geste: 'glisse', point: pt(x2, y2) }, { geste: 'relache', point: pt(x2, y2) }];

const decor = (s: SessionDEdition) => projetEdite(s).worldMap!.decor;
const crans = (s: SessionDEdition) => s.historique.passe.length;

/** Les motifs semés du registre, dans son ordre. */
const SEMES = (Object.keys(NATURE_DES_MOTIFS) as IdDeMotif[]).filter((id) => estDeNature(id, 'seme'));

/** Le contour d'une zone, loin du lieu. */
const CONTOUR = [{ x: 20, y: 40 }, { x: 60, y: 40 }, { x: 40, y: 90 }];

describe('les outils du décor de la carte (#5630)', () => {
  it('chaque outil du décor prend le premier motif de sa nature ; ses motifs sont ceux de l’élément qu’il pose', () => {
    for (const mode of ['motif', 'etendue', 'trace'] as const) {
      const outil = outilDuDecor(mode);
      expect([outil.mode, MOTIFS_DES_OUTILS[mode].options.includes(outil.motif as never)]).toEqual([mode, true]);
    }
    expect(new Set(MOTIFS_DES_OUTILS.motif.options.map((m) => NATURE_DES_MOTIFS[m]))).toEqual(new Set(['seme', 'symbole']));
    expect(new Set(MOTIFS_DES_OUTILS.etendue.options.map((m) => NATURE_DES_MOTIFS[m]))).toEqual(new Set(['seme', 'aplat']));
    expect(new Set(MOTIFS_DES_OUTILS.trace.options.map((m) => NATURE_DES_MOTIFS[m]))).toEqual(new Set(['trace']));
  });

  it('à l’outil Motif, un clic pose une pose du motif de l’outil au point, sélectionnée, sur un cran', () => {
    const outil: OutilDuDecor = { mode: 'motif', motif: SEMES[1] };
    const s = ouverte(outil);
    const posee = jouer(s, ...clic(30.5, 70.25));
    expect([decor(posee), posee.sel, crans(posee)]).toEqual([
      { poses: [{ id: 'pose-0', motif: SEMES[1], pos: { x: 30.5, y: 70.25 } }], zones: [], traces: [] },
      { type: 'pose', id: 'pose-0' }, crans(s) + 1,
    ]);
  });

  it('à tout outil du décor, un appui sous le rayon d’un lieu sélectionne le lieu et ouvre son glissé, sans rien poser ni esquisser', () => {
    for (const mode of ['motif', 'etendue', 'trace'] as const) {
      const s = jouer(ouverte(outilDuDecor(mode)), ...(mode === 'motif' ? [] : clic(20, 40)));
      const appui = jouer(s, { geste: 'appui', point: pt(50.5, 10.5) });
      expect([appui.sel, appui.geste], mode).toEqual([{ type: 'place', id: lieuDeTest('x') }, { sorte: 'lieu', id: lieuDeTest('x'), depuis: { x: 50.5, y: 10.5 }, deplace: false }]);
      const deplace = jouer(appui, { geste: 'glisse', point: pt(55, 20) }, { geste: 'relache', point: pt(55, 20) });
      expect([projetEdite(deplace).worldMap!.places[0].pos, decor(deplace)], mode).toEqual([{ x: 55, y: 20 }, undefined]);
    }
  });

  it('à l’outil Étendue, chaque clic ajoute un sommet à l’esquisse hors de la carte ; le clic sur le premier sommet la ferme en zone à trois sommets, sa graine tirée de son id', () => {
    const s = ouverte(outilDuDecor('etendue'));
    const deux = jouer(s, ...clic(20, 40), ...clic(60, 40), ...clic(20.5, 40.5));
    expect([deux.geste, deux.historique], 'deux sommets ne se ferment pas').toEqual([{ sorte: 'esquisse', points: [{ x: 20, y: 40 }, { x: 60, y: 40 }] }, s.historique]);
    const trois = jouer(deux, ...clic(40, 90));
    expect([trois.geste, trois.historique]).toEqual([{ sorte: 'esquisse', points: CONTOUR }, s.historique]);
    const fermee = jouer(trois, ...clic(20.5, 40.5));
    expect([decor(fermee)!.zones, fermee.sel, fermee.geste, crans(fermee)]).toEqual([
      [{ id: 'zone-0', motif: outilDuDecor('etendue').motif, contour: CONTOUR, graine: hash32('zone-0') }],
      { type: 'etendue', id: 'zone-0' }, null, crans(s) + 1,
    ]);
  });

  it('à l’outil Tracé, chaque clic ajoute un point ; le second clic sur le dernier point finit le tracé dès deux points', () => {
    const s = ouverte(outilDuDecor('trace'));
    const un = jouer(s, ...clic(10, 50), ...clic(10, 50));
    expect([un.geste, un.historique], 'un point ne se finit pas').toEqual([{ sorte: 'esquisse', points: [{ x: 10, y: 50 }] }, s.historique]);
    const fini = jouer(un, ...clic(50, 60), ...clic(90, 95), ...clic(90.5, 95));
    expect([decor(fini)!.traces, fini.sel, fini.geste, crans(fini)]).toEqual([
      [{ id: 'trace-0', motif: outilDuDecor('trace').motif, points: [{ x: 10, y: 50 }, { x: 50, y: 60 }, { x: 90, y: 95 }] }],
      { type: 'trace', id: 'trace-0' }, null, crans(s) + 1,
    ]);
  });

  it('changer d’outil, ou de motif, abandonne l’esquisse', () => {
    const esquisse = jouer(ouverte(outilDuDecor('trace')), ...clic(10, 50), ...clic(50, 60));
    expect(jouer(esquisse, { geste: 'outil', outil: { mode: 'selection' } }).geste).toBeNull();
    expect(jouer(esquisse, { geste: 'outil', outil: outilDuDecor('etendue') }).geste).toBeNull();
    const contour = jouer(ouverte(outilDuDecor('etendue')), ...clic(20, 40), ...clic(60, 40));
    const second = MOTIFS_DES_OUTILS.etendue.options[1];
    expect(contour.geste?.sorte).toBe('esquisse');
    expect(jouer(contour, { geste: 'outil', outil: { mode: 'etendue', motif: second } }).geste).toBeNull();
  });
});

describe('la sélection, le glissé, l’inspecteur et le retrait du décor de la carte (#5630)', () => {
  /** Une pose, une zone semée et un tracé, posés à leur outil. */
  const POSEE = jouer(
    ouverte({ mode: 'motif', motif: SEMES[0] }), ...clic(80, 20),
    { geste: 'outil', outil: { mode: 'etendue', motif: SEMES[0] } }, ...clic(20, 40), ...clic(60, 40), ...clic(40, 90), ...clic(20, 40),
    { geste: 'outil', outil: outilDuDecor('trace') }, ...clic(70, 50), ...clic(95, 95), ...clic(95, 95),
    { geste: 'outil', outil: { mode: 'selection' } },
  );

  it('un clic sur une pose, sur le trait d’un tracé ou dans une zone la sélectionne, sans écrire ; hors d’eux, rien', () => {
    for (const [x, y, sel] of [[80, 20, { type: 'pose', id: 'pose-0' }], [82.5, 72.5, { type: 'trace', id: 'trace-0' }], [40, 55, { type: 'etendue', id: 'zone-0' }], [5, 95, null]] as const) {
      const s = jouer(POSEE, ...clic(x, y));
      expect([s.sel, s.historique], `${x}, ${y}`).toEqual([sel, POSEE.historique]);
    }
  });

  it('une pose, un sommet du contour d’une zone et un point d’un tracé se glissent sur un cran chacun ; la zone garde son id et sa graine', () => {
    const pose = jouer(POSEE, ...glisse(80, 20, 85.5, 25));
    expect([decor(pose)!.poses[0].pos, pose.sel, crans(pose)]).toEqual([{ x: 85.5, y: 25 }, { type: 'pose', id: 'pose-0' }, crans(POSEE) + 1]);
    const avant = decor(POSEE)!.zones[0];
    const sommet = jouer(POSEE, ...glisse(60, 40, 65, 35));
    const zone = decor(sommet)!.zones[0];
    expect([zone, sommet.sel, crans(sommet)]).toEqual([{ ...avant, contour: [{ x: 20, y: 40 }, { x: 65, y: 35 }, { x: 40, y: 90 }] }, { type: 'etendue', id: 'zone-0' }, crans(POSEE) + 1]);
    const point = jouer(POSEE, ...glisse(70, 50, 72, 45));
    expect([decor(point)!.traces[0].points, point.sel]).toEqual([[{ x: 72, y: 45 }, { x: 95, y: 95 }], { type: 'trace', id: 'trace-0' }]);
  });

  it('l’inspecteur change le motif d’une zone sans changer sa graine ni la place de ses poses semées ; sa densité s’écrit', () => {
    const avant = decor(POSEE)!.zones[0];
    const porteur = { sorte: 'etendue' as const, id: 'zone-0' };
    const changee = jouer(POSEE, { geste: 'selectionner', porteur }, { geste: 'valeur', porteur, chemin: ['motif'], valeur: SEMES[1] });
    const apres = decor(changee)!.zones[0];
    expect([apres.motif, apres.graine, apres.contour]).toEqual([SEMES[1], avant.graine, avant.contour]);
    const places = (z: typeof avant) => semerLaZone(z as ZoneSemee).map(({ x, y }) => [x, y]);
    expect(places(apres)).toEqual(places(avant));
    const dense = jouer(changee, { geste: 'valeur', porteur, chemin: ['densite'], valeur: 20 });
    expect([decor(dense)!.zones[0], crans(dense)]).toEqual([{ ...apres, densite: 20 }, crans(changee) + 1]);
  });

  it('le milieu d’une zone et celui du terrain nu s’écrivent avec leur provenance ; sans décor, la carte n’offre pas de terrain nu (MyEdO/game#7466)', () => {
    const milieu = { id: FORET };
    const provenanceDuMilieu = { maison: 'fixture' };
    const zone = { sorte: 'etendue' as const, id: 'zone-0' };
    const carte = { sorte: 'carte' as const, id: porteurDeLaSel(null, 'carte', 'bourg')!.id };
    const poser = (porteur: typeof zone | typeof carte, decor: string[] = []): GesteDEdition[] => [
      { geste: 'valeur', porteur, chemin: [...decor, 'provenanceDuMilieu'], valeur: {} }, { geste: 'valeur', porteur, chemin: [...decor, 'provenanceDuMilieu', 'maison'], valeur: provenanceDuMilieu.maison },
      { geste: 'valeur', porteur, chemin: [...decor, 'milieu'], valeur: milieu },
    ];
    const s = jouer(ouvrirLEdition(projetEdite(POSEE), { duDepot: false }, bibliothequeAvecLesMilieux()), { geste: 'document', document: 'carte' },
      ...poser(carte, ['decor']), { geste: 'selectionner', porteur: zone }, ...poser(zone));
    expect(decor(s)).toEqual({ ...decor(POSEE), milieu, provenanceDuMilieu, zones: [{ ...decor(POSEE)!.zones[0], milieu, provenanceDuMilieu }] });
    const champs = (map: WorldMap) => FORMULAIRES.carte.champs(map, {} as never).map((c) => c.join('.'));
    expect([champs(CARTE), champs(projetEdite(s).worldMap!)].map((c) => c.filter((x) => x.startsWith('decor')))).toEqual([[], ['decor.milieu', 'decor.provenanceDuMilieu']]);
  });

  it('supprimer retire l’élément sélectionné sur un cran ; le dernier retiré, la carte n’a plus de décor', () => {
    const sans = jouer(POSEE, { geste: 'selectionner', porteur: { sorte: 'pose', id: 'pose-0' } }, { geste: 'supprimer' });
    expect([decor(sans)!.poses, sans.sel, crans(sans)]).toEqual([[], null, crans(POSEE) + 1]);
    const vide = jouer(sans, { geste: 'selectionner', porteur: { sorte: 'etendue', id: 'zone-0' } }, { geste: 'supprimer' },
      { geste: 'selectionner', porteur: { sorte: 'trace', id: 'trace-0' } }, { geste: 'supprimer' });
    expect(projetEdite(vide).worldMap).toEqual(CARTE);
  });
});

describe('le décor du plan d’une ville, à son vrai chemin, quel que soit le cadre (MyEdO/game#4277)', () => {
  /** La carte d'un lieu, une pose à son décor, et la ville d'Altdorf dont le plan porte une pose, une zone et un tracé. */
  const A_VILLE: WorldMap = {
    ...CARTE,
    decor: { poses: [{ id: 'pose-0', motif: SEMES[0], pos: { x: 10, y: 90 } }], zones: [], traces: [] },
    regions: [{
      id: regionDeTest('altdorf'), label: 'Altdorf', plan: {
        pos: { x: 30, y: 30 },
        decor: {
          poses: [{ id: 'pose-1', motif: SEMES[0], pos: { x: 80, y: 20 } }],
          zones: [{ id: 'zone-0', motif: SEMES[0], contour: CONTOUR, graine: hash32('zone-0') }],
          traces: [{ id: 'trace-0', motif: MOTIFS_DES_OUTILS.trace.options[0], points: [{ x: 70, y: 50 }, { x: 95, y: 95 }] }],
        },
      },
    }],
  };
  const ouverteA = (carte: WorldMap): SessionDEdition =>
    jouer(ouvrirLEdition({ scenes: [emptyScene('bourg', 6, 6)], narratif: emptyNarratif(), worldMap: carte } as ProjetDEdition, { duDepot: false }), { geste: 'document', document: 'carte' });
  const VILLE = ouverteA(A_VILLE);
  const decorDeLaVille = (s: SessionDEdition) => projetEdite(s).worldMap!.regions![0].plan!.decor;

  it('un élément du décor de la ville se sélectionne, se glisse, s’édite au formulaire et se retire dans son décor ; celui du monde ne bouge pas', () => {
    const glissee = jouer(VILLE, { geste: 'cadreMontre', cadre: regionDeTest('altdorf') }, ...glisse(80, 20, 85.5, 25));
    expect([glissee.sel, decorDeLaVille(glissee)!.poses, decor(glissee)]).toEqual([{ type: 'pose', id: 'pose-1' }, [{ ...A_VILLE.regions![0].plan!.decor!.poses[0], pos: { x: 85.5, y: 25 } }], A_VILLE.decor]);
    const porteur = { sorte: 'etendue' as const, id: 'zone-0' };
    const changee = jouer(VILLE, { geste: 'selectionner', porteur }, { geste: 'valeur', porteur, chemin: ['motif'], valeur: SEMES[1] });
    expect([changee.sel, decorDeLaVille(changee)!.zones[0].motif, decor(changee), crans(changee)]).toEqual([{ type: 'etendue', id: 'zone-0' }, SEMES[1], A_VILLE.decor, crans(VILLE) + 1]);
    const retiree = jouer(VILLE, { geste: 'selectionner', porteur: { sorte: 'trace', id: 'trace-0' } }, { geste: 'supprimer' });
    expect([retiree.sel, decorDeLaVille(retiree)!.traces, decorDeLaVille(retiree)!.poses, decor(retiree)]).toEqual([null, [], A_VILLE.regions![0].plan!.decor!.poses, A_VILLE.decor]);
  });

  it('un élément neuf prend un id qu’aucun élément d’aucun décor de la carte ne porte', () => {
    const posee = jouer(VILLE, { geste: 'outil', outil: { mode: 'motif', motif: SEMES[0] } }, ...clic(50, 60));
    expect([posee.sel, decor(posee)!.poses.map((p) => p.id), decorDeLaVille(posee)]).toEqual([{ type: 'pose', id: 'pose-2' }, ['pose-0', 'pose-2'], A_VILLE.regions![0].plan!.decor]);
  });

  it('le validateur refuse un id d’un décor que porte déjà un autre décor de la carte ; sa faute sélectionne l’élément du décor de la ville', () => {
    const doublon: WorldMap = { ...A_VILLE, regions: [{ ...A_VILLE.regions![0], plan: { ...A_VILLE.regions![0].plan!, decor: { ...A_VILLE.regions![0].plan!.decor!, poses: [{ id: 'pose-0', motif: SEMES[0], pos: { x: 80, y: 20 } }] } } }] };
    const s = ouverteA(doublon);
    const fautes = avertissementsDeLaSession(s);
    const rang = fautes.findIndex((w) => w.message.includes('un id de décor est unique sur la carte'));
    expect(fautes[rang]).toMatchObject({ scope: 'worldMap', refId: 'pose-0' });
    const horsCadre: WorldMap = { ...A_VILLE, regions: [{ ...A_VILLE.regions![0], plan: { ...A_VILLE.regions![0].plan!, decor: { ...A_VILLE.regions![0].plan!.decor!, zones: [{ id: 'zone-0', motif: SEMES[0], contour: [{ x: 20, y: 40 }, { x: 160, y: 40 }, { x: 40, y: 90 }], graine: 0 }] } } }] };
    const t = jouer(ouverteA(horsCadre), { geste: 'document', document: 'scene' });
    const faute = avertissementsDeLaSession(t).findIndex((w) => w.message.includes('du cadre du plan de la ville'));
    const vers = jouer(t, { geste: 'avertissement', rang: faute });
    expect([vers.document, vers.sel]).toEqual(['carte', { type: 'etendue', id: 'zone-0' }]);
  });
});
