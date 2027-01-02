import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { listerDossier } from '../../../scripts/guards/lib/lister.mjs';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { dansLeContour } from '../../geometry/contour';
import { sceneMetresPerTile } from '../../geometry/grid';
import { refusDesCourtines } from '../../noyau/monde/bati/ronde';
import { ajoutsAvales } from '../../noyau/edition/ajoutsAvales';
import { decorsGenantLaRue, decorsSansRaison, decorsSurLesMarches } from '../../noyau/edition/habillageDesMaisons';
import { ancreDuDecor } from '../../noyau/monde/footprint';
import { maisonsConfondues } from '../../noyau/monde/batiment/verifications';
import { boiteDe, indexDeBoites } from '../../geometry/indexDeBoites';
import { lireVille, scenarioDeVille } from './ville';

const villes = listerDossier(import.meta.dirname).filter((f) => f.endsWith('.json'))
  .map((fichier): [string, ReturnType<typeof lireVille>] => [fichier, lireVille(JSON.parse(readFileSync(`${import.meta.dirname}/${fichier}`, 'utf8')), catalogueDuProcessus())]);

it.each(villes)('%s : ne pose aucun décor d’un secteur dans une maison d’un autre', (_fichier, { secteurs }) => {
  const pres = indexDeBoites(secteurs.flatMap(({ id: secteur, emprises, batiments = [] }) => emprises.map(({ id, contour }) => [boiteDe(contour), { secteur, id, contour, cave: batiments.some((b) => b.caveM && b.emprises.includes(id)) }] as const)), 10);
  const cat = catalogueDuProcessus(), intrus: string[] = [];
  for (const { id, decors } of secteurs) for (const d of decors) {
    const ancre = ancreDuDecor(d, sceneMetresPerTile(cat['semences-de-scene.json']), cat);
    pres(ancre, ancre, (m) => {
      if (m.secteur !== id && ((d.z ?? 0) >= 0 || m.cave) && dansLeContour(ancre, m.contour)) intrus.push(`${d.id} dans ${m.id}`);
      return false;
    });
  }
  expect(intrus).toEqual([]);
});

it.each(villes)('%s : ne trace pas deux maisons à la même place', (_fichier, { secteurs }) => {
  expect(maisonsConfondues(secteurs.flatMap((q) => q.emprises), sceneMetresPerTile(catalogueDuProcessus()['semences-de-scene.json'])).map(([a, b]) => `${a.id} et ${b.id}`)).toEqual([]);
});

it.each(villes)('%s : ne loge aucun ajout de façade dans une maison voisine', (_fichier, { scene, secteurs }) => {
  const emprises = secteurs.flatMap((q) => q.emprises), repere = { origineDuReleve: scene.origineDuReleve ?? { x: 0, z: 0 }, metresPerTile: sceneMetresPerTile(catalogueDuProcessus()['semences-de-scene.json']) };
  const avales = ajoutsAvales(emprises, repere);
  expect(emprises.flatMap((e) => avales(e).map(({ rang, voisin }) => `${e.id} n° ${rang + 1} dans ${voisin.id}`))).toEqual([]);
});

it.each(villes)('%s : ne tient au pied d’une maison que ce que son métier, ou un logis, y a', (_fichier, { scene, secteurs }) => {
  const cat = catalogueDuProcessus(), repere = { origineDuReleve: scene.origineDuReleve ?? { x: 0, z: 0 }, metresPerTile: sceneMetresPerTile(cat['semences-de-scene.json']) };
  expect(secteurs.flatMap((s) => decorsSansRaison(s, { emprises: secteurs.filter((v) => v !== s).flatMap((v) => v.emprises) }, repere, cat).map((d) => `${d.id} dans ${s.id}`))).toEqual([]);
});

it.each(villes)('%s : ne laisse dans une rue ni objet de métier loin des murs, ni objet en travers du passage', (_fichier, { scene, secteurs }) => {
  const cat = catalogueDuProcessus(), repere = { origineDuReleve: scene.origineDuReleve ?? { x: 0, z: 0 }, metresPerTile: sceneMetresPerTile(cat['semences-de-scene.json']) };
  expect(decorsGenantLaRue(secteurs.flatMap((s) => s.decors), secteurs.flatMap((s) => s.emprises), repere, cat).map(({ decor, faute }) => `${decor.id} : ${faute}`)).toEqual([]);
});

it.each(villes)('%s : ne pose rien sur les marches d’un escalier', (_fichier, { scene, secteurs }) => {
  const cat = catalogueDuProcessus(), repere = { origineDuReleve: scene.origineDuReleve ?? { x: 0, z: 0 }, metresPerTile: sceneMetresPerTile(cat['semences-de-scene.json']) };
  expect(decorsSurLesMarches(secteurs.flatMap((s) => s.decors), secteurs.flatMap((s) => s.montees ?? []), repere, cat).map((d) => d.id)).toEqual([]);
});

it('une ville dont deux courbes de niveau se croisent d’un secteur à l’autre ne se lit pas', () => {
  const cat = catalogueDuProcessus();
  const brut = JSON.parse(readFileSync(`${import.meta.dirname}/${villes[0][0]}`, 'utf8'));
  const avec = (x: number) => [0, 1].map((i) => ({ ...brut.secteurs[0], id: `s${i}`, emprises: [], batiments: [], decors: [], courbesDeNiveau: [{ id: `c${i}`, altitudeM: 2, contour: [[0, 0], [10, 0], [10, 10], [0, 10]].map(([u, v]) => ({ x: u + i * x, y: v + i * x })) }] }));
  expect(() => lireVille({ ...brut, secteurs: avec(5) }, cat)).toThrow('Deux courbes de niveau se croisent : c0 et c1.');
  expect(lireVille({ ...brut, secteurs: avec(20) }, cat).secteurs[1].courbesDeNiveau).toHaveLength(1);
});

it.each(villes)('%s : ne donne qu’une pierre à chaque muraille, d’un seul tenant', (_fichier, { secteurs }) => {
  const pierres = new Map<string, string>(), liaisons: [string, string][] = [];
  for (const { id, batisseur: b } of secteurs.flatMap((s) => s.emprises)) if (b?.type === 'maisonMarchande') {
    pierres.set(id, b.pierre);
    for (const vers of [...(b.courtines ?? []).map((c) => c.vers), b.tourDeTreuil?.riveVers, b.tourDeTreuil?.chenalVers]) if (vers) liaisons.push([id, vers]);
  }
  const reliees = new Set(liaisons.flat());
  expect(secteurs.map((s) => [s.id, ...new Set(s.emprises.filter((e) => reliees.has(e.id)).map((e) => pierres.get(e.id)!))]).filter((l) => l.length > 2)).toEqual([]);

  /** La première tour de la suite où se trouve chaque tour, de liaison en liaison. */
  const suites = (gardees: [string, string][]) => {
    const tete = new Map([...reliees].map((id) => [id, id]));
    for (const [a, b] of gardees) { const de = tete.get(b), vers = tete.get(a)!; for (const [id, t] of tete) if (t === de) tete.set(id, vers); }
    return tete;
  };
  const enceintes = suites(liaisons), troncons = new Set(suites(liaisons.filter(([a, b]) => pierres.get(a) === pierres.get(b))).values());
  const murailles = [...troncons].map((id) => `enceinte de ${enceintes.get(id)}, en ${pierres.get(id)}`);
  expect(murailles.filter((m, i) => murailles.indexOf(m) < i)).toEqual([]);
});

const courtinesRefusees = (ville: ReturnType<typeof lireVille>, secteur?: string) => {
  let n = 0;
  return refusDesCourtines(scenarioDeVille(ville, secteur).construire(() => `e${n++}`, catalogueDuProcessus()).scene);
};

it.each(villes)('%s : trace chaque courtine écrite', (_fichier, ville) => {
  expect(courtinesRefusees(ville)).toEqual([]);
});

it('une courtine qui ne se trace pas se refuse, ses deux tours nommées', () => {
  const ville = villes.find(([fichier]) => fichier === 'ubersreik.json')![1];
  type Tour = (typeof ville)['secteurs'][number]['emprises'][number];
  const avec = (changer: (nord: Tour) => Tour[]) => courtinesRefusees({ ...ville, secteurs: ville.secteurs.map((s) => ({ ...s, emprises: s.emprises.flatMap((e) => (e.id === 'tour-de-magnus-p-e' ? changer(e) : [e])) })) }, 'tour-de-magnus');
  const portee = (e: Tour, x: number, z: number) => [{ ...e, contour: e.contour.map((p) => ({ x: p.x + x / 2, y: p.y + z / 2 })), repere: { ...e.repere!, x: e.repere!.x + x, z: e.repere!.z + z } }];
  const aplatie = (e: Tour) => { const axe = (e.repere!.x - ville.scene.origineDuReleve!.x) / 2; return [{ ...e, contour: e.contour.map((p) => ({ ...p, x: axe + (p.x - axe) / 2 })) }]; };
  const porte = 'La liaison de tour-de-magnus-p à tour-de-magnus-p-e ne se trace pas : ', nord = 'La liaison de tour-de-magnus-p-e à tour-de-magnus-t25 ne se trace pas : ';
  expect(avec((e) => [e])).toEqual([]);
  expect(avec(() => [])).toEqual([`${porte}tour-de-magnus-p-e n’existe pas.`]);
  expect(() => lireVille({ ...ville, secteurs: ville.secteurs.map((s) => ({ ...s, emprises: s.emprises.filter((e) => e.id !== 'tour-de-magnus-p-e') })) }, catalogueDuProcessus())).toThrow('tour-de-magnus-p-e n’existe pas.');
  expect(avec((e) => portee(e, 0, 3))).toEqual([`${porte}les deux tours sont à moins de 4,7 m l’une de l’autre.`]);
  expect(avec((e) => portee(e, 4, -1))).toEqual([`${nord}les deux tours se touchent.`]);
  expect(avec(aplatie)).toEqual([`${porte}le mur, large de 4,4 m, déborde de tour-de-magnus-p-e.`]);
});
