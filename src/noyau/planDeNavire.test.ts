import { HORS_PROJET } from './monde/idsDEntites';
import { describe, it, expect, vi } from 'vitest';
import * as mapSpec from './mapSpec';
import { buildScene } from './mapSpec';
import {
  pontsDuNavire,
  typesDeNavire,
  coquesDeLaScene,
  estPoseParSesPonts,
  poserLesNavires,
  poserUnNavire,
  provenanceDesNavires,
  seMontreParLeMonde,
  stationsDuNavire,
} from './planDeNavire';
import { bassinDeLaCaraque } from './planDeNavire.testkit';
import { heightAt, isWalkable, plafondDe, tileAt, wallBetween, type Scene } from './monde/scene';
import { sceneMetresPerTile } from '../geometry/grid';
import { ancreDuDecor, propFootTiles } from './monde/footprint';
import { piedDuDecor } from './monde/poseDuDecor';
import { facesDuDecor } from './monde/volume/propVolumes';
import { walkReachableFrom } from './monde/path';
import { catalogueBranche } from '../engine/policy';
import { bibliothequeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { catalogueDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { estAbsent, terrainsElectifs } from './monde/terrain';
import { sceneDeScenarioPosee } from '../scenes/fixtures/scenesPosees.testkit';
import { edgeKey } from './monde/facades';
import { aretesDeLaCouche, aretesDeLaScene, masqueDuRegard, plateauDeLaScene } from './monde/aretes';
import { parseSceneDeProjet } from './documentDeProjet';
import { volumeDuMonde } from './monde/volume/volume';
import { removeEntities } from './combatPlacement';
import { casesMontrees, trianglesDuVolume } from './monde/volume/volume.testkit';
import { ficheDEntite } from './monde/sceneNpc';
import { placeCombatant } from './monde/spawn';
import { casesTenues, combatantAtTile, moveEnv } from './monde/combatGeometry';
import { footprintN } from './monde/footprint';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { registerScene, resetSceneRegistry, sceneDuRegistre } from './monde/registreDesScenes';
import { catalogueDuBanc, ouvrirLeBanc } from './banc.testkit';
import { instantaneDeLaCoop, appliquerLInstantane } from './coop';
import { lireSave, chargerLaSave } from './persistance/save';
import { sauverLeBanc } from './persistance/save.testkit';
import { coteTenu, reachable, walkNeighbors } from './monde/path';
import { garanti } from '../lib/garanti';
import { dimensionsDesPonts } from '../data/schemas/grammaire/carte-ascii';
import { validateScene } from './validateScene';
import type { Dir4 } from '../geometry/dir8';
import { capsOfferts } from './sceneEditLecture';
import { sourceDeLaGraine } from './rollSeam';

const CAT = catalogueDuBanc();
const pontsDeCaraque = pontsDuNavire('caraque', [], CAT);
const plan = buildScene(pontsDeCaraque, CAT);

/** Un bassin sans ses ponts : la caraque `c1` depuis (10, 2), au cap `facing`, à l'échelle `metresPerTile`. */
const authored = (facing: 'N' | 'NE' | 'E' | 'O', metresPerTile?: number) => buildScene({
  id: 'bassin', label: 'Bassin', size: [24, 24], terrain: 'eau', ...(metresPerTile ? { metresPerTile } : {}),
  entities: [{ id: 'c1', kind: 'personnage', vehicule: { id: 'caraque' }, pos: { x: 10, y: 2 }, facing }],
});

const catalogueAvecLaHuneMontee = () => catalogueDeTest({
  ...bibliothequeDe(CAT), regles: CAT.composition.regles,
  'vehicles.json': CAT['vehicles.json'].map((fiche) => {
    if (fiche.id !== 'caraque') return fiche;
    const [cartes, hauteurs] = garanti(fiche.ponts, fiche.id, 'ponts de la caraque');
    return { ...fiche, ponts: [cartes, { ...hauteurs, n: hauteurs.n + 0.125 }] };
  }),
});

describe('les ponts se dérivent de l’entité du navire (#3686)', () => {
  it('la même scène reçoit le grand mât et son décor sous le catalogue qui compile la caraque', () => {
    const bassin = authored('E');
    const source = { ...bassin, entities: bassin.entities.map((e) => ({ ...e, upgrades: [{ id: 'nid-de-pie' }] })) };
    const catB = catalogueAvecLaHuneMontee();
    const poses = [CAT, catB, CAT].map((cat) => poserLesNavires(source, cat));
    expect(poses.map((pose) => heightAt(pose, 11, 4, 2))).toEqual([23.9, 24.025, 23.9]);
    expect(poses[1].entities.filter((e) => e.kind === 'prop')).toEqual(poses[0].entities.filter((e) => e.kind === 'prop'));
  });

  it('à l’échelle de son plan, la caraque garde son entité et ses ponts s’en dérivent ; les dériver de nouveau rend la même scène', () => {
    const s = poserLesNavires(authored('O'));
    expect(s.entities.filter((e) => e.kind === 'personnage')).toEqual(authored('O').entities.filter((e) => e.kind === 'personnage'));
    expect(provenanceDesNavires(s).cases.size).toBeGreaterThan(0);
    expect(poserLesNavires(s)).toEqual(s);
  });

  it('à une autre échelle, celle de la mer, aucun pont ne se pose', () => {
    const enMer = authored('O', 10);
    expect(poserLesNavires(enMer)).toEqual(enMer);
    expect(coquesDeLaScene(enMer)).toEqual([]);
  });

  /** `scene` dont la caraque `c1` est au cap `NE`, comme un JSON écrit hors de l'éditeur la porterait. */
  const deBiais = (scene: Scene): Scene => ({ ...scene, entities: scene.entities.map((e) => (e.id === 'c1' ? { ...e, facing: 'NE' as const } : e)) });

  it('à un cap non cardinal, le schéma refuse le navire, la validation nomme la faute et ses ponts ne se posent pas (#3772)', () => {
    expect(() => authored('NE')).toThrow(/c1.*navire « caraque » au cap NE — un navire à ponts ne prend qu'un cap cardinal/);
    const scene = deBiais(authored('O'));
    expect(validateScene([scene]).filter((w) => w.refId === 'c1').map((w) => [w.level, w.message])).toEqual([
      ['error', expect.stringContaining("navire « caraque » au cap NE — un navire à ponts ne prend qu'un cap cardinal (N/E/S/O)")],
    ]);
    expect(poserLesNavires(scene)).toEqual(scene);
  });

  it('un navire à ponts n’est offert qu’aux caps cardinaux, à toute échelle : changer d’échelle ne fait pas un navire de biais', () => {
    expect(capsOfferts(authored('O').entities[0], CAT)).toEqual(['N', 'E', 'S', 'O']);
    expect(capsOfferts(authored('O', 10).entities[0], CAT)).toEqual(['N', 'E', 'S', 'O']);
    expect(() => authored('NE', 10)).toThrow(/navire « caraque » au cap NE/);
  });

  it('ses ponts se centrent sur son empreinte de combattant, au plus près d’une demi-case en travers', () => {
    // empreinte 4 × 4 depuis (10, 2) : centre (11.5, 3.5) ; ponts 18 × 5 au cap O : coin (3, 2), centre (11.5, 4)
    expect(footprintN(ficheDEntite(authored('O').entities[0], () => undefined, sourceDeLaGraine))).toBe(4);
    const { cases } = provenanceDesNavires(poserLesNavires(authored('O')));
    const xs = [...cases.keys()].map((k) => Number(k.split(',')[0]));
    const ys = [...cases.keys()].map((k) => Number(k.split(',')[1]));
    expect([Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]).toEqual([3, 20, 2, 6]);
  });

  it('chaque case de sol et chaque arête des ponts porte son navire ; l’eau du bassin, non', () => {
    const { cases, aretes } = provenanceDesNavires(bassinDeLaCaraque('O'));
    const solsDuPlan = plan.layers.flatMap(({ z }) => Array.from({ length: 18 * 5 }, (_, i) => ({ x: i % 18, y: Math.floor(i / 18), z })))
      .filter((c) => !estAbsent(tileAt(plan, c.x, c.y, c.z)));
    expect(cases.size).toBe(solsDuPlan.length);
    for (const c of solsDuPlan) expect(cases.get(`${3 + c.x},${2 + c.y},${c.z}`), `${c.x},${c.y},${c.z}`).toBe('c1');
    expect(cases.has('0,0,0')).toBe(false);
    expect(aretes.size).toBe((plan.walls ?? []).length);
    expect([...aretes.values()].every((id) => id === 'c1')).toBe(true);
  });

  it('le document de la scène garde le navire seul : sa porte n’en dérive aucun pont, que l’éditeur ne dessine ni la forme dépôt n’écrit', () => {
    const lue = parseSceneDeProjet(JSON.parse(JSON.stringify(authored('O'))));
    expect(lue.entities.map((e) => e.id)).toEqual(['c1']);
    expect(lue.walls ?? []).toEqual([]);
    expect([0, 1, 2, 3].flatMap((z) => aretesDeLaCouche(lue, z))).toEqual([]);
  });

  it.each([
    ['O', { x: 7, y: 2 }, { x: 6, y: 2 }, [0, 2, 17, 6]],
    ['E', { x: 13, y: 2 }, { x: 14, y: 2 }, [6, 2, 23, 6]],
    ['N', { x: 2, y: 7 }, { x: 2, y: 6 }, [2, 0, 6, 17]],
    ['S', { x: 2, y: 13 }, { x: 2, y: 14 }, [2, 6, 6, 23]],
  ] as const)('au cap %s, chargement et pose admettent le bord exact et refusent la case de trop (#3994)', (cap: Dir4, exact, dehors, limites) => {
    const nue = { ...authored('O'), entities: [] };
    const posee = poserUnNavire(nue, HORS_PROJET, 'caraque', exact, 0, cap)!.scene;
    expect(parseSceneDeProjet(posee).entities[0]).toMatchObject({ pos: exact, facing: cap });
    const flottaison = [...provenanceDesNavires(posee).flottaison.keys()].map((k) => k.split(',').map(Number));
    const xs = flottaison.map(([x]) => x);
    const ys = flottaison.map(([, y]) => y);
    expect([Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]).toEqual(limites);
    const fautive = { ...posee, entities: [{ ...posee.entities[0], pos: dehors }] };
    expect(poserUnNavire(nue, HORS_PROJET, 'caraque', dehors, 0, cap)).toBeNull();
    expect(() => parseSceneDeProjet(fautive)).toThrow(/navire-0.*position.*ponts du navire hors de la carte/);
    expect(validateScene([fautive])).toContainEqual(expect.objectContaining({
      level: 'error', scope: 'entity', refId: 'navire-0', message: expect.stringContaining('ponts du navire hors de la carte'),
    }));
  });

  it('la scène d’entrée et le reste du projet sont inscrits sous le catalogue du propriétaire', () => {
    const banc = ouvrirLeBanc({ catalogue: CAT });
    ouvrirLeBanc({ catalogue: CAT });
    const bassin = authored('E');
    const source = { ...bassin, entities: bassin.entities.map((e) => ({ ...e, upgrades: [{ id: 'nid-de-pie' }] })) };
    const autre = { ...source, id: 'autre-bassin' };
    const catB = catalogueAvecLaHuneMontee();
    for (const [cat, hauteur] of [[CAT, 23.9], [catB, 24.025], [CAT, 23.9]] as const) {
      banc.recomposer(cat);
      expect(catalogueBranche()).toBe(CAT);
      banc.getState().chargerLeProjet({ scenes: [source, autre], entryId: source.id, projet: null });
      const arrivee = garanti(banc.getState().scene, source.id, 'scène d’entrée');
      const inscrite = garanti(sceneDuRegistre(autre.id), autre.id, 'seconde scène au registre');
      expect(heightAt(arrivee, 11, 4, 2)).toBe(hauteur);
      expect(heightAt(inscrite, 11, 4, 2)).toBe(hauteur);
    }
  });

  it('le paquet repris d’une save ou reçu en coop réinscrit ses ponts sous le catalogue local', () => {
    const hote = ouvrirLeBanc({ catalogue: CAT });
    const bassin = authored('E');
    const source = { ...bassin, entities: bassin.entities.map((e) => ({ ...e, upgrades: [{ id: 'nid-de-pie' }] })) };
    const autre = { ...source, id: 'autre-bassin' };
    hote.getState().chargerLeProjet({ scenes: [source, autre], entryId: source.id, projet: null });
    const hauteurAuRegistre = () => heightAt(garanti(sceneDuRegistre(autre.id), autre.id, 'scène réinscrite'), 11, 4, 2);
    expect(hauteurAuRegistre()).toBe(23.9);
    const catB = catalogueAvecLaHuneMontee();
    const save = lireSave(sauverLeBanc(hote), null, catB);
    if (typeof save === 'string') throw new Error(save);
    resetSceneRegistry();
    const { etat } = chargerLaSave(save, catB);
    const invite = ouvrirLeBanc({ etat, catalogue: catB });
    expect(hauteurAuRegistre()).toBe(24.025);

    const instantane = JSON.parse(JSON.stringify(instantaneDeLaCoop(hote.getState()))) as Record<string, unknown>;
    ouvrirLeBanc({ catalogue: CAT });
    expect(catalogueBranche()).toBe(CAT);
    resetSceneRegistry();
    appliquerLInstantane(instantane, invite.getState());
    expect(hauteurAuRegistre()).toBe(24.025);
  });

  it('la validation du départ sur un pont lit les navires offerts par son catalogue', () => {
    const bassin = authored('E');
    const catSansPonts = catalogueDeTest({
      ...bibliothequeDe(CAT), regles: CAT.composition.regles,
      'vehicles.json': CAT['vehicles.json'].map((fiche) => fiche.id === 'caraque' ? { ...fiche, ponts: undefined } : fiche),
    });
    const posee = poserLesNavires(bassin, CAT);
    const cellule = [...provenanceDesNavires(posee, CAT).cases.keys()].map((cle) => cle.split(',').map(Number))
      .find(([x, y, z]) => z === 2 && isWalkable(posee, x, y, z));
    const [x, y, z] = garanti(cellule, bassin.id, 'case marchable du pont supérieur');
    const scene: Scene = { ...bassin, entities: [...bassin.entities, { id: 'depart-sur-pont', kind: 'heroStart', pos: { x, y }, z }] };
    const codes = [CAT, catSansPonts, CAT].map((cat) => validateScene([scene], undefined, undefined, cat)
      .some((avis) => avis.refId === 'depart-sur-pont' && avis.message.includes("la case n'est pas marchable")));
    expect(codes).toEqual([false, true, false]);
  });

  it('une scène entre en jeu ses ponts posés (`registerScene`)', () => {
    resetSceneRegistry();
    expect(registerScene(authored('O'))).toEqual(poserLesNavires(authored('O')));
  });
});

describe('ce qu’un hôte dessine d’une scène qui porte un navire', () => {
  const s = bassinDeLaCaraque('O', ['embarcation-de-bord']);
  const { cases, aretes, flottaison } = provenanceDesNavires(s);

  it('le volume garde le sol des ponts sous le navire, pour le pointage ; les décors restent peints', () => {
    const triangles = trianglesDuVolume(volumeDuMonde(s)).map(({ surface, case: cell }) => ({ surface, cell }));
    const duNavire = triangles.filter((t) => t.surface.navire !== undefined);
    expect(duNavire.length).toBeGreaterThan(0);
    for (const { surface, cell } of duNavire) {
      expect(surface.navire).toBe('c1');
      expect(cases.has(cell.join(',')), cell.join(',')).toBe(true);
      expect(surface.matiere.startsWith('prop--'), surface.matiere).toBe(false);
    }
    const sols = triangles.filter((t) => t.surface.navire === undefined && t.surface.flottaison === undefined && !t.surface.matiere.startsWith('prop--'));
    for (const { cell } of sols) expect(cases.has(cell.join(',')) || flottaison.has(cell.join(',')), cell.join(',')).toBe(false);
    expect(triangles.some((t) => t.surface.navire === undefined && t.surface.matiere.startsWith('prop--'))).toBe(true);
  });

  it('la mer borde le navire sur l’emprise de ses ponts, à la hauteur 0, à la place du sol de la scène', () => {
    expect(flottaison.size).toBe(pontsDeCaraque.size[0] * pontsDeCaraque.size[1]);
    expect(new Set(flottaison.values())).toEqual(new Set(['c1']));
    const mer = trianglesDuVolume(volumeDuMonde(s)).filter((t) => t.surface.flottaison !== undefined);
    expect(new Set(mer.map(({ surface }) => `${surface.matiere} ${surface.flottaison}`))).toEqual(new Set(['terrain--eau c1']));
    expect(mer.length).toBe(2 * flottaison.size);
    for (const t of mer) for (const y of t.ys) expect(y).toBeCloseTo(0, 2);
    expect(new Set(mer.map((t) => t.case.join(',')))).toEqual(new Set(flottaison.keys()));
  });

  it('le plateau coupe le modèle du navire sous le pont du groupe, et retire du volume les ponts au-dessus de la coupe', () => {
    const coupes = (z: number, regard: 'tactique' | 'plateau' | 'immersion', x = 11) => plateauDeLaScene(s, {}, [{ x, y: 4, z }], regard).coupesDesNavires;
    expect([coupes(0, 'tactique'), coupes(0, 'plateau'), coupes(0, 'immersion')]).toEqual([{ c1: heightAt(s, 11, 4, 1) }, { c1: heightAt(s, 11, 4, 1) }, {}]);
    expect([coupes(1, 'tactique'), coupes(1, 'plateau'), coupes(1, 'immersion')]).toEqual([{ c1: heightAt(s, 11, 4, 2) }, { c1: heightAt(s, 11, 4, 2) }, {}]);
    expect(coupes(2, 'tactique', 18)).toEqual({ c1: heightAt(s, 11, 4, 3) });
    expect(coupes(3, 'plateau')).toEqual({});
    const montrees = casesMontrees(volumeDuMonde(s), masqueDuRegard(s, [{ x: 11, y: 4, z: 1 }], 'tactique'));
    const couches = new Set([...montrees].filter((c) => cases.has(c)).map((c) => Number(c.split(',')[2])));
    expect(couches).toEqual(new Set([0, 1]));
  });

  it('au plateau, la hune du Nid-de-pie, d’une couche plus basse, ne couvre pas la passerelle sous elle : retirée, le navire coupé à son plancher (#4040)', () => {
    // la caraque du scénario `a-bord-de-la-caraque`, en (9, 2) au cap E : ici en (10, 2), la passerelle sous la hune en (11, 4, 3)
    const n = bassinDeLaCaraque('E', ['nid-de-pie']);
    const [hune, passerelle, embelle] = [{ x: 11, y: 4, z: 2 }, { x: 11, y: 4, z: 3 }, { x: 12, y: 4, z: 2 }];
    expect(heightAt(n, hune.x, hune.y, hune.z)).toBeGreaterThan(heightAt(n, passerelle.x, passerelle.y, passerelle.z));
    const montree = (depuis: typeof hune, regard: 'plateau' | 'tactique') => casesMontrees(volumeDuMonde(n), masqueDuRegard(n, [depuis], regard)).has('11,4,2');
    expect(montree(passerelle, 'plateau')).toBe(false);
    expect(plateauDeLaScene(n, {}, [passerelle], 'plateau').coupesDesNavires).toEqual({ c1: heightAt(n, hune.x, hune.y, hune.z) });
    expect(montree(embelle, 'plateau')).toBe(true);
    expect(montree(passerelle, 'tactique')).toBe(true);
    expect(plateauDeLaScene(n, {}, [passerelle], 'tactique').coupesDesNavires).toEqual({});
  });

  it('au plateau, un allié debout dans la hune y reste montré quand un autre se tient sur la passerelle, le navire non coupé (#4040)', () => {
    const n = bassinDeLaCaraque('E', ['nid-de-pie']);
    const allies = [{ x: 11, y: 4, z: 2 }, { x: 7, y: 2, z: 3 }];
    expect(heightAt(n, 7, 2, 3)).toBeLessThan(heightAt(n, 11, 4, 2));
    expect(casesMontrees(volumeDuMonde(n), masqueDuRegard(n, allies, 'plateau')).has('11,4,2')).toBe(true);
    expect(plateauDeLaScene(n, {}, allies, 'plateau').coupesDesNavires).toEqual({});
  });

  it('au plateau, le groupe seul dans la hune la voit, voit sous ses pieds la passerelle et les gaillards, le navire non coupé (#4040)', () => {
    const n = bassinDeLaCaraque('E', ['nid-de-pie']);
    const hune = { x: 11, y: 4, z: 2 };
    const marchables3 = [...provenanceDesNavires(n).cases.keys()].map((cle) => cle.split(',').map(Number))
      .filter(([x, y, z]) => z === 3 && isWalkable(n, x, y, z)).map((c) => c.join(','));
    expect(marchables3.every((cle) => { const [x, y, z] = cle.split(',').map(Number); return heightAt(n, x, y, z) < heightAt(n, hune.x, hune.y, hune.z); })).toBe(true);
    const montrees = casesMontrees(volumeDuMonde(n), masqueDuRegard(n, [hune], 'plateau'));
    expect(montrees.has('11,4,2'), 'la hune où se tient le groupe').toBe(true);
    expect(marchables3.filter((cle) => !montrees.has(cle)), 'les cases marchables de la couche 3, sous le pied du groupe').toEqual([]);
    expect(plateauDeLaScene(n, {}, [hune], 'plateau').coupesDesNavires, 'aucune coupe sous le plancher de la hune').toEqual({});
  });

  it('du haut d’une échelle de trappe, au niveau du pont du dessus, ce pont reste montré à ce niveau et coupé au-dessus de lui', () => {
    const hauts = [...cases.keys()].map((cle) => cle.split(',').map(Number)).map(([x, y, z]) => ({ x, y, z }))
      .filter((p) => walkNeighbors(s, p).some((n) => (n.z ?? 0) > p.z && heightAt(s, n.x, n.y, n.z ?? 0) <= heightAt(s, p.x, p.y, p.z)));
    expect(hauts.length).toBeGreaterThan(0);
    for (const haut of hauts) {
      const dessus = Math.max(...walkNeighbors(s, haut).map((n) => n.z ?? 0));
      const pont = [...cases.keys()].map((cle) => cle.split(',').map(Number))
        .filter(([x, y, z]) => z === dessus && heightAt(s, x, y, z) <= heightAt(s, haut.x, haut.y, haut.z)).map((c) => c.join(','));
      expect(pont.length).toBeGreaterThan(0);
      for (const regard of ['tactique', 'plateau'] as const) {
        const montrees = casesMontrees(volumeDuMonde(s), masqueDuRegard(s, [haut], regard));
        expect(pont.filter((cle) => !montrees.has(cle)), `${regard} depuis ${JSON.stringify(haut)}`).toEqual([]);
        const coupe = plateauDeLaScene(s, {}, [haut], regard).coupesDesNavires.c1;
        expect(coupe === undefined || coupe > heightAt(s, haut.x, haut.y, haut.z), `${regard} depuis ${JSON.stringify(haut)} : coupe ${coupe}`).toBe(true);
      }
    }
  });

  it('la clé du monde change quand le navire bouge', () => {
    const deplace = (x: number) => poserLesNavires({ ...authored('O'), entities: authored('O').entities.map((e) => (e.id === 'c1' ? { ...e, pos: { x, y: 2 } } : e)) });
    expect(plateauDeLaScene(deplace(11), {}, [], 'immersion').cleDuMonde).not.toBe(plateauDeLaScene(deplace(10), {}, [], 'immersion').cleDuMonde);
  });

  it('le navire vaincu qui quitte la scène emporte ses ponts et ce que sa fiche y pose : la clé du monde change (#6523)', () => {
    resetSceneRegistry();
    const auteur = authored('O');
    const enJeu = registerScene(auteur, CAT);
    let scene: Scene = structuredClone(enJeu);
    const get = (() => ({ scene, party: [], objetsAuSol: {}, fichesDesPnj: [], catalogue: CAT })) as never;
    const set = ((patch: { scene: Scene }) => { scene = patch.scene; }) as never;
    removeEntities(get, set, ['c1']);
    expect(provenanceDesNavires(scene).cases.size).toBe(0);
    expect(scene.layers).toEqual(auteur.layers);
    expect(scene.entities).toEqual([]);
    expect(plateauDeLaScene(scene, {}, [], 'immersion').cleDuMonde).not.toBe(plateauDeLaScene(enJeu, {}, [], 'immersion').cleDuMonde);
  });

  it('le plateau ne dessine aucune arête des ponts, que la marche garde', () => {
    expect(aretesDeLaScene(s).filter((a) => aretes.has(a.cle))).toEqual([]);
    expect((s.walls ?? []).filter((w) => aretes.has(edgeKey(w)))).toHaveLength(aretes.size);
    expect(wallBetween(s, 9, 2, 9, 1, 2)).toBe(true);
  });

  it('la projection d’une coque se calcule aussi quand son inventaire désigne un objet de campagne', () => {
    const id = 'arme-de-campagne';
    const avecInventaire = {
      ...s,
      entities: s.entities.map((e) => e.id !== 'c1' ? e : {
        ...e,
        inventaire: { [id]: false },
        appearance: { ...e.appearance, apparencesObjets: { [id]: { id: 'hache_naine' } } },
      }),
    };
    expect(coquesDeLaScene(avecInventaire)).toEqual(coquesDeLaScene(s));
  });

  it('le navire se montre par son modèle : le véhicule de sa fiche à sa taille réelle, au centre de ses ponts', () => {
    expect(coquesDeLaScene(s)).toEqual([{ id: 'c1', vehicule: expect.objectContaining({ definition: 'caraque', taille: 'reelle', cap: 'O', ameliorations: expect.arrayContaining(['embarcation-de-bord']) }), centre: { x: 11.5, y: 4 } }]);
    expect(coquesDeLaScene(bassinDeLaCaraque('N'))).toMatchObject([{ centre: { x: 5, y: 10.5 }, vehicule: { cap: 'N' } }]);
  });
});

describe('une coque terrestre que la scène porte se montre par le monde (#4471)', () => {
  const pre = (facing?: Dir4): Scene => buildScene({
    id: 'pre', label: 'Pré', size: [12, 8], terrain: 'herbe', heroStart: [1, 1],
    entities: [
      { id: 'dil', kind: 'personnage', vehicule: { id: 'diligence' }, pos: { x: 6, y: 3 }, ...(facing ? { facing } : {}) },
      { id: 'pnj', kind: 'personnage', creature: { id: 'humain' }, pos: { x: 2, y: 2 } },
    ],
  });

  it('au centre de son empreinte, le véhicule de sa fiche à sa taille réelle et à son cap, le nord sans cap', () => {
    expect(coquesDeLaScene(pre('E'))).toEqual([{ id: 'dil', vehicule: expect.objectContaining({ definition: 'diligence', empreinte: 2, taille: 'reelle', cap: 'E' }), centre: { x: 6.5, y: 3.5 } }]);
    expect(coquesDeLaScene(pre())).toMatchObject([{ vehicule: { cap: 'N' } }]);
  });

  it('elle seule se montre par le monde, sans être posée par des ponts', () => {
    const s = pre('E');
    expect(s.entities.filter((e) => seMontreParLeMonde(s, e.id)).map((e) => e.id)).toEqual(['dil']);
    expect(estPoseParSesPonts(s, 'dil')).toBe(false);
  });
});

describe('les ponts d’un navire se compilent une fois par scène (#3975)', () => {
  /** Les compilations de scène (`buildScene`, espionnée sur son namespace) pendant `f`. */
  const compilations = (f: () => void): number => {
    let n = 0;
    const vrai = mapSpec.buildScene;
    vi.spyOn(mapSpec as unknown as Record<string, unknown>, 'buildScene', 'get').mockReturnValue((...a: Parameters<typeof vrai>) => (n++, vrai(...a)));
    f();
    vi.restoreAllMocks();
    return n;
  };
  /** Tous les lecteurs des ponts posés de `scene`. */
  const lireLesPonts = (scene: Scene, cat: Catalogue) => {
    poserLesNavires(scene, cat);
    provenanceDesNavires(scene, cat);
    coquesDeLaScene(scene, cat);
    stationsDuNavire(scene, 'c1', {}, cat);
  };

  it('une scène neuve compile les ponts de son navire ; relue, aucun de leurs lecteurs ne les recompile', () => {
    const s = bassinDeLaCaraque('O');
    expect(compilations(() => lireLesPonts(s, CAT))).toBeGreaterThan(0);
    expect(compilations(() => lireLesPonts(s, CAT))).toBe(0);
  });

  it('un nouveau catalogue recompile les ponts pour la même scène', () => {
    const s = bassinDeLaCaraque('O');
    lireLesPonts(s, CAT);
    const posee = poserLesNavires(s, CAT);
    const suivant = catalogueAvecLaHuneMontee();
    expect(compilations(() => lireLesPonts(s, suivant))).toBeGreaterThan(0);
    expect(poserLesNavires(s, suivant)).not.toBe(posee);
    expect(compilations(() => lireLesPonts(s, suivant))).toBe(0);
    expect(poserLesNavires(s, CAT)).toEqual(posee);
  });
});

describe('le navire combattant ne tient pas ses propres ponts', () => {
  /** La caraque `c1` de `scene` en combattant, placée à sa case. */
  const combattant = (scene: Scene) => {
    const ent = garanti(scene.entities.find((e) => e.id === 'c1'), 'c1', 'caraque');
    const c = ficheDEntite(ent, () => undefined, sourceDeLaGraine);
    placeCombatant(c, scene, ent.pos);
    return c;
  };

  it('sur ses ponts, son empreinte ne tient aucune case et aucune n’est sous lui : on y marche', () => {
    const c = combattant(bassinDeLaCaraque('O'));
    expect(c.surSesPonts).toBe(true);
    expect(casesTenues([c], undefined, () => true).size).toBe(0);
    expect(combatantAtTile(null, [c], 11, 3, 0)).toBeUndefined();
  });

  it('en mer, il tient les 4 × 4 cases de son empreinte', () => {
    const c = combattant(authored('O', 10));
    expect(c.surSesPonts).toBeUndefined();
    expect(casesTenues([c], undefined, () => true).size).toBe(16);
    expect(combatantAtTile(null, [c], 11, 3, 0)?.id).toBe('c1');
  });
});

describe('chaque navire à ponts se parcourt d’un bout à l’autre (#3772)', () => {
  const navires = CAT['vehicles.json'].filter((v) => v.ponts).map((v) => v.id);
  /** Le navire `ref` posé au cap `cap` au centre d'un bassin carré qui borde de deux cases le plus long côté de ses
   *  ponts (`dimensionsDesPonts`) : il y tient à chaque cap. */
  const bassin = (ref: string, cap: 'N' | 'E' | 'S' | 'O') => {
    const fiche = garanti(CAT['vehicles.json'].find((v) => v.id === ref), ref, 'navire à ponts');
    const { w, h } = dimensionsDesPonts(garanti(fiche.ponts, ref, 'ponts du navire')[0]);
    const cote = Math.max(w, h) + 4;
    const centre = Math.floor((cote - (fiche.hull?.footprint ?? 1)) / 2);
    return poserLesNavires(buildScene({
      id: 'bassin', label: 'Bassin', size: [cote, cote], terrain: 'eau',
      entities: [{ id: 'n1', kind: 'personnage', vehicule: { id: ref }, pos: { x: centre, y: centre }, facing: cap }],
    }));
  };
  const k = (p: { x: number; y: number; z?: number }) => `${p.x},${p.y},${p.z ?? 0}`;
  /** Les cases que joignent, de proche en proche depuis `depart`, la marche (`walkReachableFrom`) et les arêtes
   *  escaladables (`climb`) des échelles. */
  const reseau = (scene: Scene, depart: { x: number; y: number; z: number }) => {
    const vus = new Set<string>();
    const file = [depart];
    while (file.length) {
      const c = garanti(file.pop(), 'file', 'case');
      if (vus.has(k(c))) continue;
      for (const p of walkReachableFrom(scene, c)) vus.add(k(p));
      for (const w of scene.walls ?? []) {
        if (!w.climb || (w.side !== 'N' && w.side !== 'E')) continue;
        const z = w.z ?? 0;
        const [a, b] = [{ x: w.x, y: w.y, z }, w.side === 'N' ? { x: w.x, y: w.y - 1, z } : { x: w.x + 1, y: w.y, z }];
        if (vus.has(k(a)) && !vus.has(k(b))) file.push(b);
        if (vus.has(k(b)) && !vus.has(k(a))) file.push(a);
      }
    }
    return vus;
  };

  it.each(typesDeNavire(CAT).map(({ id }) => pontsDuNavire(id, [], CAT)))('$id : aucun décor ne monte au-dessus du sol du pont qui le couvre (#4040)', (ponts) => {
    const scene = buildScene(ponts);
    const mpt = sceneMetresPerTile(scene);
    const fautifs = scene.entities.flatMap((e) => {
      if (e.kind !== 'prop') return [];
      const z = e.z ?? 0;
      const plafonds = propFootTiles(e.decor?.id, e.pos, e, mpt).flatMap(({ x, y }) => {
        const dessus = scene.layers.map((l) => l.z).filter((lz) => lz > z && !estAbsent(tileAt(scene, x, y, lz)));
        return dessus.length ? [heightAt(scene, x, y, Math.min(...dessus))] : [];
      });
      if (!plafonds.length) return [];
      const faces = facesDuDecor(e.decor?.id, { ancre: ancreDuDecor(e, mpt), ...(e.facing ? { facing: e.facing } : {}), baseHeightM: piedDuDecor(scene, e) }, mpt) ?? [];
      const haut = Math.max(...faces.flatMap((f) => f.poly.map((p) => p.h)));
      const plafond = Math.min(...plafonds);
      return haut > plafond ? [`${e.id} (${e.decor?.id}) : haut ${haut.toFixed(3)} m, sol du pont du dessus ${plafond} m`] : [];
    });
    expect(fautifs).toEqual([]);
  });

  it.each(navires)('%s : posé à chaque cap, ses cases marchables forment un seul réseau, par la marche et ses échelles', (ref) => {
    for (const cap of ['N', 'E', 'S', 'O'] as const) {
      const scene = bassin(ref, cap);
      const marchables = [...provenanceDesNavires(scene).cases.keys()].map((cle) => cle.split(',').map(Number))
        .filter(([x, y, z]) => isWalkable(scene, x, y, z)).map(([x, y, z]) => ({ x, y, z }));
      expect(marchables.length, `${ref} au cap ${cap}`).toBeGreaterThan(0);
      const atteint = reseau(scene, marchables[0]);
      expect(marchables.filter((c) => !atteint.has(k(c))).map(k), `${ref} au cap ${cap}`).toEqual([]);
    }
  });
});

/** #4106 : la coque d'un navire posé est un volume où l'on ne se tient pas, sous des ponts qui restent des planchers. */
describe('la coque d’un navire posé, sous ses ponts (#4106)', () => {
  const CAT = catalogueDuBanc();
  const vide = (s: Scene, p: { x: number; y: number; z: number }) => plafondDe(s, p, CAT) - heightAt(s, p.x, p.y, p.z);

  it.each(['embuscade-fluviale', 'a-bord-de-la-barge', 'a-bord-de-la-caraque'])('%s : sous le pont le plus haut de chaque colonne de ses ponts, aucune case hors des ponts ne se tient, à pied ni à la nage', (id) => {
    const s = sceneDeScenarioPosee(id, CAT);
    const nage = new Set(terrainsElectifs(CAT).map((t) => t.id));
    const ponts = [...provenanceDesNavires(s, CAT).cases.keys()];
    const hautDeColonne = new Map<string, number>();
    for (const [x, y, z] of ponts.map((cle) => cle.split(',').map(Number)))
      hautDeColonne.set(`${x},${y}`, Math.max(hautDeColonne.get(`${x},${y}`) ?? -Infinity, heightAt(s, x, y, z)));
    const posees = new Set(ponts);
    const tenables = s.layers.flatMap(({ z }) => [...hautDeColonne].flatMap(([colonne, haut]) => {
      const [x, y] = colonne.split(',').map(Number);
      return !posees.has(`${x},${y},${z}`) && heightAt(s, x, y, z) < haut && isWalkable(s, x, y, z, nage, CAT) ? [`${x},${y},${z}`] : [];
    }));
    expect(hautDeColonne.size, id).toBeGreaterThan(0);
    expect(tenables).toEqual([]);
  });

  it('a-bord-de-la-barge : un humain en (7,3,0) atteint chaque case de la cale sous le pont, un pas par case (ADE II 11 l.29)', () => {
    const s = sceneDeScenarioPosee('a-bord-de-la-barge', CAT);
    const atteintes = reachable(s, { x: 7, y: 3, z: 0 }, 2, { blocked: new Set<string>(), foot: 1 }, CAT);
    const cale = { '7,3': 0, '8,3': 1, '7,4': 1, '7,2': 1, '9,3': 2, '6,4': 2, '6,2': 2 };
    expect(Object.fromEntries([...atteintes].filter(([k]) => k.split(',').length === 2))).toEqual(cale);
    const plusBasQueLHumain = Object.keys(cale).map((k) => k.split(',').map(Number)).filter(([x, y]) => vide(s, { x, y, z: 0 }) < 1.75); // LDB 06 l.408
    expect(plusBasQueLHumain).toHaveLength(Object.keys(cale).length);
  });

  it('a-bord-de-la-barge : un ogre se tient dans la cale et la parcourt, serré où elle est trop étroite pour ses quatre cases (#5855, ADE II 11 l.29)', () => {
    const s = sceneDeScenarioPosee('a-bord-de-la-barge', CAT), ogre = combattantDeTest({ id: 'ogre', size: 'grande' });
    placeCombatant(ogre, s, { x: 7, y: 3, z: 0 }, CAT);
    const env = moveEnv(s, { combatants: [ogre], zones: [] }, ogre, CAT);
    const cale = [...reachable(s, { x: 7, y: 3, z: 0 }, 2, env, CAT).keys()].filter((k) => k.split(',').length === 2);
    expect(cale.sort()).toEqual(['6,2', '6,4', '7,2', '7,3', '7,4', '8,3', '9,3']);
    expect(coteTenu(s, { x: 6, y: 2, z: 0 }, env, CAT)).toBe(1);
  });
});
