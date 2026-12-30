/** La pose de PNJ dans la session d'une rencontre : sur chaque plateau de projet, toute l'empreinte de chacun tient
 *  debout, hors des autres, d'où l'on rejoint l'autre camp à pied. MyEdO/game#6553 */
import { describe, expect, it } from 'vitest';
import { lireLesPaquets } from '../../../scripts/source/projetLivre.mjs';
import { plateauxDesProjets } from '../../../src/hote/plateauxDesProjets';
import { chebyshev, coteDeLEmpreinte, entiteFootTiles, sceneEnJeu, sceneMetresPerTile, startOf, tientDebout } from '../../../src/noyau';
import { catalogue, editionDeLaRencontre, personnageDuProfil, sceneEditee, type Scene } from '../atelier';
import { mesurerLaRencontre } from '../combatDeRencontre';
import { rencontreNeuve } from '../mesPnj';
import { auCoinNordOuest, faceALAutreCamp, poser, type Ancrage } from '../pose';
import { candidatsDuMilieu, milieuxATirer } from '../tirage';

const cat = catalogue();
const profils = milieuxATirer().flatMap((m) => candidatsDuMilieu(m.id)).map((c) => personnageDuProfil(c.profil));
const auCote = (n: number) => profils.find((e) => coteDeLEmpreinte(e, cat) === n)!;
const [petit, grand] = [auCote(1), auCote(2)];
const arene = rencontreNeuve('Essai').scene;
const plateaux = [arene, ...plateauxDesProjets(lireLesPaquets()).flatMap((p) => p.plateaux.map((x) => x.scene))];
/** Les plateaux dont le départ est sur la couche du placement, le rez. */
const auRez = plateaux.filter((scene) => !startOf(scene)!.z);
/** Le premier de `auRez` de chaque taille : l'ancrage au coin ne sert qu'à la conversion des anciens documents (`remplir`,
 *  `conversion-v4.ts`). */
const unParTaille = auRez.filter((s, i) => auRez.findIndex((x) => x.dimensions.w === s.dimensions.w && x.dimensions.h === s.dimensions.h) === i);

/** Quatre alliés posés au départ de `scene`, les mêmes sous chaque ancrage. */
const alliesAuDepart = new Map<Scene, ReturnType<typeof poser>>();
function alliesDe(scene: Scene): ReturnType<typeof poser> {
  const auDepart: Ancrage = (s) => startOf(sceneEditee(s))!;
  const allies = alliesAuDepart.get(scene) ?? poser(editionDeLaRencontre('Essai', scene), [{ entite: petit, fois: 4 }], { combat: null, camp: 'groupe', ancrage: auDepart });
  alliesAuDepart.set(scene, allies);
  return allies;
}

/** Les alliés de `alliesDe`, puis quatre petits et un grand ennemis à l'ancrage `ancrage`. */
function rencontre(scene: Scene, ancrage: Ancrage) {
  const allies = alliesDe(scene);
  const ennemis = poser(allies.session, [{ entite: petit, fois: 4 }, { entite: grand, fois: 1 }], { combat: allies.combat, camp: 'ennemis', ancrage });
  return { allies, ennemis, scene: sceneEditee(ennemis.session) };
}

describe.each([['face à l’autre camp', faceALAutreCamp, auRez], ['au coin nord-ouest', auCoinNordOuest, unParTaille]] as const)('la pose %s', (_, ancrage, lesPlateaux) => {
  it.each(lesPlateaux.map((s) => [s.id, s] as const))('%s : chacun debout, sans chevauchement, joignable à pied', (_id, plateau) => {
    const { allies, ennemis, scene } = rencontre(plateau, ancrage);
    expect([allies.refus, ennemis.refus, ennemis.ids.length]).toEqual([[], [], 5]);
    const vue = sceneEnJeu(scene, cat);
    const cases = (id: string) => entiteFootTiles(scene.entities.find((e) => e.id === id)!, sceneMetresPerTile(scene), cat);
    const debout = tientDebout(vue, cases(allies.ids[0])[0], new Set(), cat);
    const poses = [...allies.ids, ...ennemis.ids].flatMap(cases);
    const autres = plateau.entities.filter((e) => e.kind === 'personnage' && !e.z).flatMap((e) => cases(e.id));
    expect(poses.filter((c) => !debout(c.x, c.y))).toEqual([]);
    expect(new Set([...poses, ...autres].map((c) => `${c.x},${c.y}`)).size).toBe(poses.length + autres.length);
    expect(scene.encounters.find((r) => r.id === ennemis.combat)!.members!.map((m) => [m.entityId.id, m.camp ?? 'ennemis']))
      .toEqual([...allies.ids.map((id) => [id, 'groupe']), ...ennemis.ids.map((id) => [id, 'ennemis'])]);
    expect(scene.entities.length).toBe(plateau.entities.length + 9);
  });
});

describe('la pose', () => {
  it('l’ancrage face à l’autre camp garde huit cases où le plateau les offre', () => {
    const depart = startOf(arene)!;
    expect(chebyshev(faceALAutreCamp(editionDeLaRencontre('Essai', arene), null, 'ennemis')!, depart)).toBe(8);
  });

  it('un allié posé, l’ancrage se compte de lui, plus du départ', () => {
    const coin = { x: 0, y: 0 };
    const { session, combat, ids } = poser(editionDeLaRencontre('Essai', arene), [{ entite: petit, fois: 1 }], { combat: null, camp: 'groupe', ancrage: () => coin });
    const allie = sceneEditee(session).entities.find((e) => e.id === ids[0])!;
    expect(chebyshev(faceALAutreCamp(session, combat, 'ennemis')!, allie.pos)).toBe(8);
  });

  it('un départ sur le pont d’un navire pose les deux camps sur ce pont, joignables à pied, et le combat s’y joue', () => {
    const plateau = plateaux.find((s) => s.id === 'combat-fleuve')!;
    const depart = startOf(plateau)!;
    expect(depart.z).toBeGreaterThan(0);
    const allies = poser(editionDeLaRencontre('Essai', plateau), [{ entite: petit, fois: 3 }], { combat: null, camp: 'groupe', ancrage: faceALAutreCamp });
    const ennemis = poser(allies.session, [{ entite: petit, fois: 3 }], { combat: allies.combat, camp: 'ennemis', ancrage: faceALAutreCamp });
    const scene = sceneEditee(ennemis.session);
    expect([allies.refus, ennemis.refus]).toEqual([[], []]);
    const poses = [...allies.ids, ...ennemis.ids].map((id) => scene.entities.find((e) => e.id === id)!);
    const debout = tientDebout(sceneEnJeu(plateau, cat), depart, new Set(), cat);
    expect(poses.filter((e) => !debout(e.pos.x, e.pos.y, e.z ?? 0))).toEqual([]);
    expect(new Set(poses.map((e) => `${e.pos.x},${e.pos.y},${e.z}`)).size).toBe(6);
    expect([...mesurerLaRencontre(scene, ennemis.combat!, 1, 3)].map((m) => m.impasses)).toEqual([0, 0, 0]);
  });

  it('un plateau plein dit combien ont tenu', () => {
    const fois = arene.dimensions.w * arene.dimensions.h + 1;
    const { ids, refus } = poser(editionDeLaRencontre('Essai', arene), [{ entite: petit, fois }], { combat: null, camp: 'ennemis', ancrage: faceALAutreCamp });
    expect(ids.length).toBeLessThan(fois);
    expect(refus).toEqual([expect.stringContaining(`posé ${ids.length} fois sur ${fois}`)]);
  });

  it('la rencontre posée se joue jusqu’à une issue, là où le coin du plateau ne se marche pas', () => {
    const plateau = auRez.find((s) => !tientDebout(s, startOf(s)!, new Set(), cat)(0, 0))!;
    const { scene, ennemis } = rencontre(plateau, faceALAutreCamp);
    expect([...mesurerLaRencontre(scene, ennemis.combat!, 1, 3)].map((m) => m.impasses)).toEqual([0, 0, 0]);
  });
});
