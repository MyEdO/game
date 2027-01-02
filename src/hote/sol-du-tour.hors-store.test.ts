/**
 * Le sol d'un combat au déplacement libre, dans la rue du nᵒ 48 : les portées du tour à leur vraie forme, ce que montre le
 * curseur et ce que joue son clic, ce que voit le groupe, et ce qu'un invité reçoit d'une portée posée. MyEdO/game#7456
 */
import { describe, expect, it } from 'vitest';
import { dansLeContour, tileKey, porteesDuTour, etatInitialDuJeu, type Jeu } from '../noyau/index';
import { appliquerLInstantane, instantaneDeLaCoop } from '../noyau/coop';
import { naitreDOffice } from '../noyau/cascade.testkit';
import { casesDeLaFuite } from '../noyau/combat/deplacement';
import { computeStateVisible } from '../noyau/visionState';
import { effetsDeLAppel } from '../noyau/effetsDeLAppel';
import type { BattleZone, PartDeZone } from '../noyau/monde/zones';
import type { CatalogueDeLaPartie } from '../noyau/machinerieDuNoyau';
import { contenu } from '../scenes/fixtures/contenuDuCommun';
import { scenario } from '../scenes/test-scenarios/rue-du-48';
import { groupeDeScenario } from '../scenes/test-scenarios/_heros';
import { nouvelEntete, ouvrirLaPartie } from './partieDeTest';
import { solDuTourEnVue, terrainEnVue } from './projection';
import { incantationEnCours } from '../noyau/etapeDIncantation';
import { idDeLIncantation } from '../noyau/incantation.testkit';

const { partie } = ouvrirLaPartie([scenario], contenu, nouvelEntete([scenario], scenario.id, { graine: 1, cadence: 'manuel' }), () => {});
const depart = partie.etat();
const REZ = { x: 0, y: 0, z: 0 };
type Etat = Jeu & CatalogueDeLaPartie;
/** Le tour de `role`, sous `plus`. */
const auTourDe = (role: string, plus: Partial<Jeu> = {}): Etat => {
  const battle = depart.battle!;
  return { ...depart, battle: { ...battle, turn: battle.order.findIndex((id) => id.startsWith(role)) }, ...plus };
};
const actif = (e: Etat) => e.battle!.combatants.find((c) => c.id === e.battle!.order[e.battle!.turn])!;
/** Une grille de points au pas `pas`, à `portee` au plus de `p`. */
const autour = (p: { x: number; y: number }, portee: number, pas: number) => {
  const n = Math.floor(portee / pas), rangs = Array.from({ length: 2 * n + 1 }, (_, i) => (i - n) * pas);
  return rangs.flatMap((dx) => rangs.map((dy) => ({ x: p.x + dx, y: p.y + dy })));
};

describe('les portées du tour', () => {
  it.each(['soldat', 'chasseur'])('celle du %s, deux alliés au contact, couvre ce que son corps atteint, à cinq centimètres de son bord près', (role) => {
    const e = auTourDe(role), pos = actif(e).pos!, { marche } = porteesDuTour(() => e, true);
    const parts = [...solDuTourEnVue(e, true)!.portees(REZ)];
    expect([...new Set(parts.map((p) => p.zone))]).toEqual(['marche']);
    const [atteint, dessine] = [(p: { x: number; y: number }) => marche.has(tileKey(p.x, p.y, 0)), (p: { x: number; y: number }) => parts.some((s) => dansLeContour(p, s.contour))];
    const auBord = (p: { x: number; y: number }) => autour(p, 0.06, 0.06).some((q) => atteint(q) !== atteint(p));
    const points = autour(pos, 5.4, 0.23);
    expect(points.filter(atteint).length).toBeGreaterThan(400);
    expect(points.filter((p) => atteint(p) !== dessine(p) && !auBord(p))).toEqual([]);
  });

  it('la Course ne se dessine qu’armée, après la Marche', () => {
    const zones = (localIntent: Jeu['localIntent']) => [...new Set([...solDuTourEnVue(auTourDe('chasseur', { localIntent }), true)!.portees(REZ)].map((p) => p.zone))];
    expect(zones({ actionId: 'course' })).toEqual(['marche', 'course']);
  });

  it('la Course n’a pas de trou au large, derrière le coin de la maison', () => {
    const e = auTourDe('soldat', { localIntent: { actionId: 'course' } }), { course } = porteesDuTour(() => e, true);
    const parts = [...solDuTourEnVue(e, true)!.portees(REZ)];
    const dessine = (p: { x: number; y: number }) => parts.some((s) => dansLeContour(p, s.contour));
    const points = autour({ x: 23, y: 36.6 }, 1, 0.07).filter((p) => course.has(tileKey(p.x, p.y, 0)));
    expect(points.length).toBeGreaterThan(400);
    expect(points.filter((p) => !dessine(p) && !autour(p, 0.03, 0.03).some(dessine))).toEqual([]);
  });

  it('hors du tour du joueur, et sur une grille, rien ne se dessine', () => {
    const e = auTourDe('chasseur');
    expect(solDuTourEnVue(e, false)).toBeNull();
    expect(solDuTourEnVue({ ...e, scene: { ...e.scene!, deplacement: undefined } }, true)).toBeNull();
  });
});

describe('le chemin sous le curseur', () => {
  const e = auTourDe('chasseur'), sol = solDuTourEnVue(e, true)!;
  const vers = (x: number, y: number) => {
    const v = sol.viser({ x, y }, REZ);
    return v?.genre === 'chemin' ? v : null;
  };

  it('se marque Marche, Course ou hors de portée, son coût en mètres', () => {
    const [marche, course, loin] = [vers(31.5, 41), vers(36.5, 42.5), vers(30, 57)];
    expect([marche, course, loin].map((v) => v?.mots.replace(/[\d,]+/, 'n'))).toEqual(['Marche · n m', 'Course · n m', 'Hors de portée · n m']);
    expect(marche!.mots).toBe(`Marche · ${(Math.round(marche!.cout * 20) / 10).toLocaleString('fr-FR')} m`);
    expect(marche!.reste).toEqual([]);
  });

  it('hors de portée, il s’arrête où le Mouvement s’épuise, et le clic y va', () => {
    const loin = vers(30, 57)!, { marche } = porteesDuTour(() => e, true);
    expect(loin.couru[loin.couru.length - 1]).toEqual(loin.arret);
    expect(loin.reste[0]).toEqual(loin.arret);
    expect(marche.get(tileKey(loin.arret!.x, loin.arret!.y, 0))! * 2).toBeCloseTo(10, 1);
    expect(loin.jeu).toEqual({ type: 'cliquerLaCase', args: [loin.arret, null, { confirm: true }] });
  });

  it('derrière la porte fermée, sur un mur, il n’y en a pas', () => {
    expect([vers(30.4, 37.5)?.arret ?? null, vers(29.1, 39.05)?.arret ?? null]).toEqual([null, null]);
  });

  it('un adversaire de la rue montre l’approche à son contact ; celui que cache la porte, aucune', () => {
    const [dehors, dedans] = e.battle!.combatants.filter((c) => c.camp !== 'groupe');
    const v = sol.approcher(dehors.id);
    const fin = v?.genre === 'chemin' ? [...v.couru, ...v.reste].pop()! : null;
    expect(2 * Math.hypot(fin!.x - dehors.pos!.x, fin!.y - dehors.pos!.y)).toBeLessThan(2.8);
    expect(sol.approcher(dedans.id)).toBeNull();
  });

  it('la Charge armée se montre Charge', () => {
    const charge = auTourDe('chasseur', { localIntent: { actionId: 'charge' } });
    const v = solDuTourEnVue(charge, true)!.approcher(e.battle!.combatants.find((c) => c.camp !== 'groupe')!.id);
    expect(v?.genre === 'chemin' && v.mots).toMatch(/^Charge · /);
  });
});

describe('la zone d’un sort en pose', () => {
  it('se montre au curseur dans sa forme, sans portée de marche, et le clic l’y pose', () => {
    const sorcier: typeof scenario = { ...scenario, construire: (idNeuf, cat) => ({ ...scenario.construire(idNeuf, cat), party: groupeDeScenario(idNeuf, ['sorcier']).map((h) => ({ ...h, spells: ['explosion'] })) }) };
    const { partie: jeu } = ouvrirLaPartie([sorcier], contenu, nouvelEntete([sorcier], sorcier.id, { graine: 1, cadence: 'manuel', desFixes: true }), () => {});
    const jouer = (type: string, ...args: unknown[]) => jeu.envoyer({ type, args } as never);
    naitreDOffice(() => jeu.etat());
    jouer('fenetreValider', 'debutDuRound');
    jouer('incanterLeSort', jeu.etat().battle!.combatants[0].id, 'explosion');
    jouer('jetLancer', 'cascade', idDeLIncantation(jeu.etat()));
    jouer('jetImposerLeResultat', 'cascade', 2, idDeLIncantation(jeu.etat()));
    jouer('jetValider', 'cascade');
    const sol = solDuTourEnVue(jeu.etat())!, visee = sol.viser({ x: 33, y: 41 }, REZ)!;
    expect([...sol.portees(REZ)]).toEqual([]);
    expect(visee).toMatchObject({ genre: 'zone', valide: true });
    expect(visee.genre === 'zone' && dansLeContour({ x: 33.7, y: 41 }, visee.contours[0])).toBe(true);
    jouer(visee.jeu!.type, ...visee.jeu!.args);
    expect(incantationEnCours(jeu.etat())?.zone?.placing ?? false).toBe(false);
    expect(solDuTourEnVue(jeu.etat())?.viser({ x: 33, y: 41 }, REZ)?.genre).not.toBe('zone');
  });
});

describe('ce que voit le groupe', () => {
  it('ses parts couvrent les points que voit la vue du groupe, et eux seuls', () => {
    const vue = computeStateVisible(depart), parts = [...terrainEnVue(depart).sol!.vu(0)];
    const vu = (p: { x: number; y: number }) => vue.has(tileKey(p.x, p.y, 0));
    const dessine = (p: { x: number; y: number }) => parts.some((s) => dansLeContour(p, s.contour));
    const auBord = (p: { x: number; y: number }) => autour(p, 0.12, 0.06).some((q) => vu(q) !== vu(p));
    const points = autour({ x: 31, y: 38 }, 9, 0.83);
    expect(new Set(points.map(vu)).size).toBe(2);
    expect(points.filter((p) => vu(p) !== dessine(p) && !auBord(p))).toEqual([]);
  });

  it('une zone de ténèbres y fait le trou qu’elle fait dans la vue du groupe', () => {
    const tenebres = (x: number, y: number): BattleZone => ({ label: 'Ténèbres', tiles: [{ x, y, forme: { kind: 'disque', rayon: 1.5 } }], duration: { scale: 'rounds', left: 2 }, lumiere: 'tenebres' });
    const e = { ...depart, battle: { ...depart.battle!, zones: [tenebres(31, 41), tenebres(29, 36)] } };
    const [sans, vue, parts] = [computeStateVisible(depart), computeStateVisible(e), [...terrainEnVue(e).sol!.vu(0)]];
    const vu = (p: { x: number; y: number }) => vue.has(tileKey(p.x, p.y, 0));
    const dessine = (p: { x: number; y: number }) => parts.some((s) => dansLeContour(p, s.contour));
    const auBord = (p: { x: number; y: number }) => autour(p, 0.12, 0.06).some((q) => vu(q) !== vu(p));
    const points = autour({ x: 31, y: 38 }, 9, 0.83);
    expect(points.filter((p) => sans.has(tileKey(p.x, p.y, 0)) && !vu(p)).length).toBeGreaterThan(5);
    expect(points.filter((p) => vu(p) !== dessine(p) && !auBord(p))).toEqual([]);
  });

  it('se retient d’un relevé à l’autre, et change quand un héros bouge', () => {
    const avant = terrainEnVue(depart).sol;
    expect(terrainEnVue({ ...depart }).sol).toBe(avant);
    const battle = { ...depart.battle!, combatants: depart.battle!.combatants.map((c, i) => (i ? c : { ...c, pos: { x: 31, y: 42 } })) };
    expect(terrainEnVue({ ...depart, battle }).sol).not.toBe(avant);
  });

  it('une zone qui dure et la visée d’un adversaire se posent au sol dans leur forme', () => {
    const disque = { x: 31, y: 41, forme: { kind: 'disque' as const, rayon: 1.5 } };
    const zones: BattleZone[] = [{ label: 'Fumée', tiles: [disque], duration: { scale: 'rounds', left: 2 }, rendu: { id: 'souffle-de-fumee' } }];
    const { nappes } = terrainEnVue({ ...depart, battle: { ...depart.battle!, zones }, actorAoe: { casterId: 'x', cases: [{ ...disque, y: 43 }] } }).sol!;
    expect(nappes.map((n) => [n.couleur === null, Math.max(...n.contour.map((p) => p.x))])).toEqual([[false, 32.5], [true, 32.5]]);
  });

  it('l’effet d’une zone se sème dans sa forme, une nappe par unité', () => {
    const de = actif(auTourDe('chasseur')), p = { x: 31, y: 41 };
    const semis = (tuile: PartDeZone) => effetsDeLAppel(depart, [{ type: 'emis', evt: 'anim_aoe', payload: { de: de.id, centre: p, tiles: [tuile], rendu: 'souffle-de-fumee' } }]).flatMap((e) => (e.quoi === 'zone' ? e.cases : []));
    const disque = semis({ ...p, forme: { kind: 'disque', rayon: 1.5 } });
    expect(disque).toHaveLength(9);
    const [ouest, est] = [-1, 1].map((sens) => semis({ ...p, vers: { x: p.x + sens, y: p.y }, forme: { kind: 'ligne', longueur: 3, largeur: 1 } }).map((c) => (c.x - p.x) * sens).sort());
    expect([ouest, est]).toEqual([[1, 2, 3], [1, 2, 3]]);
  });
});

describe('une portée posée chez un invité', () => {
  const recu = (e: Etat) => appliquerLInstantane(JSON.parse(JSON.stringify(instantaneDeLaCoop(e))), { ...etatInitialDuJeu(), catalogue: e.catalogue }).etat.battle!.reachable;
  it('se lit en tout point que l’hôte accepte', () => {
    const e = auTourDe('chasseur'), { marche } = porteesDuTour(() => e, true);
    const chezLInvite = recu({ ...e, battle: { ...e.battle!, reachable: marche } });
    const points = autour(actif(e).pos!, 5, 0.7).map((p) => tileKey(p.x, p.y, 0));
    expect(points.filter((k) => marche.has(k)).length).toBeGreaterThan(50);
    expect(points.filter((k) => marche.has(k) !== chezLInvite.has(k))).toEqual([]);
  });
  it('d’une Fuite, refuse comme chez l’hôte tout point qui rapproche de l’adversaire fui (#7607)', () => {
    const e = auTourDe('chasseur'), moi = actif(e), foe = e.battle!.combatants.find((c) => c.camp === 'ennemis')!;
    const { marche } = porteesDuTour(() => e, true), fuite = casesDeLaFuite(e.scene!, e.battle!, moi, foe, e.catalogue);
    const chezLInvite = recu({ ...e, battle: { ...e.battle!, reachable: fuite } });
    const points = autour(moi.pos!, 5, 0.7).map((p) => tileKey(p.x, p.y, 0));
    expect(points.filter((k) => fuite.has(k)).length).toBeGreaterThan(20);
    expect(points.filter((k) => marche.has(k) && !fuite.has(k)).length).toBeGreaterThan(20);
    expect(points.filter((k) => fuite.has(k) !== chezLInvite.has(k))).toEqual([]);
  });
  it('sur une grille, garde ses cases et leurs coûts', () => {
    const e = auTourDe('chasseur'), cases = new Map([['3,4,0', 2], ['3,5,0', 3]]);
    expect(recu({ ...e, scene: { ...e.scene!, deplacement: undefined }, battle: { ...e.battle!, reachable: cases } })).toEqual(cases);
  });
});
