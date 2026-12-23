/** Les niveaux et les balcons que les emprises donnent au plan d'un bâtiment, et les plans de toutes les maisons où l'on monte. MyEdO/game#7260 */
import type { Batiment } from '../../../data/schemas/grammaire/batiment';
import { emprisesDuBati, normaleDehors, planAuNiveau, type Emprise3 } from '../bati/angles';
import { type Comble, combleDuPlan, interieursDesTourelles } from '../bati/combleHabitable';
import { toursDeLEnceinte } from '../bati/enceinte';
import { desservirLesTourelles, type EscalierDeTour, estTourAVis, tourellesAGravir } from '../bati/escaliersDuBati';
import { lotDe } from '../bati/lot';
import type { PorteDuBati } from '../bati/portesDuBati';
import type { Emprise, Scene } from '../scene';
import { pendreLesPortesDuRez } from './batir';
import { type BalconDuCorps, boutsDeVolee, type CorpsDuNiveau, dansUn, planDuBatiment, type PlanDuBatiment, PlanRefuse, tremiesDe } from './plan';
import { desservir, type Vitre } from './volees';

const enPoints = (plan: Emprise3) => plan.anneau.map(([x, y]) => ({ x, y }));

/** Les balcons des ajouts de `e` où l'on sort, leur dalle au pied de la baie. */
function balconsDe(e: Emprise, reference: Emprise3): BalconDuCorps[] {
  return (e.ajouts ?? []).flatMap((dalle, rang) => {
    if (dalle.type !== 'boite' || !dalle.acces || dalle.cote === undefined) return [];
    const { niveau, largeurM, hauteurM } = dalle.acces, p = planAuNiveau(reference, niveau);
    const [x, y] = p.anneau[dalle.cote], [u, v] = p.anneau[(dalle.cote + 1) % p.anneau.length], [nx, , ny] = normaleDehors(p, dalle.cote);
    const longueur = Math.hypot(u - x, v - y), axe = longueur / 2 - dalle.x, saillie = dalle.z * p.sens + dalle.d / 2;
    const point = (t: number, d = 0) => ({ x: x + (axe + t) * (u - x) / longueur + d * nx, y: y + (axe + t) * (v - y) / longueur + d * ny });
    return [{ id: `${e.id}|balcon-${rang}`, emprise: e.id, niveau, baie: point(0), largeurM, hauteurM,
      contour: [point(-dalle.w / 2), point(dalle.w / 2), point(dalle.w / 2, saillie), point(-dalle.w / 2, saillie)] }];
  });
}

const refuser = (batiment: string, emprise: string): never => { throw new PlanRefuse(`Bâtiment « ${batiment} » : l’emprise « ${emprise} » n’est pas une maison où l’on entre, ou garde sa vis.`); };

interface Maison { emprise: Emprise; corps: CorpsDuNiveau[]; balcons: BalconDuCorps[]; comble?: Comble }

function maisonDe(e: Emprise, scene: Scene, plan: Emprise3): Maison | undefined {
  const maison = e.batisseur;
  if (maison?.type !== 'maisonMarchande') return;
  const tourelles = interieursDesTourelles(e, scene), comble = combleDuPlan(plan, lotDe(e, scene), tourelles);
  const corps = Array.from({ length: maison.floors }, (_, niveau): CorpsDuNiveau => ({
    emprise: e.id, niveau, sol: niveau * maison.story, plafond: niveau === maison.floors - 1 ? maison.h : (niveau + 1) * maison.story, contour: enPoints(planAuNiveau(plan, niveau)),
  }));
  if (comble) corps.push({
    emprise: e.id, niveau: maison.floors, sol: maison.h, plafond: maison.h + maison.rise, contour: enPoints(plan), comble: true,
    ...(tourelles.length && { tourelles: tourelles.map((t) => t.contour) }),
  });
  return { emprise: e, corps, balcons: balconsDe(e, plan), comble };
}

/** Le bâtiment dit-il son dedans ? */
const estDecrit = (b: Batiment) => !!(b.pieces?.length || b.passages?.length);

/** Le dedans de toutes les maisons où l'on monte : les bâtiments décrits, et ceux dont l'escalier se calcule, que leurs
 *  emprises soient ou non réunies par un bâtiment. Une porte qui barrerait l'escalier y change de gond. `sansAcces` nomme les niveaux qu'aucune volée n'atteint. */
export function dedansDesMaisons(scene: Scene, portes: readonly PorteDuBati[], { vitres, souches }: {
  vitres: ReadonlyMap<string, readonly Vitre[]>; souches: readonly { emprise: string; centre: readonly [number, number] }[];
}) {
  const enceinte = toursDeLEnceinte(scene), decrits = (scene.batiments ?? []).filter(estDecrit), dites = new Set(decrits.flatMap((b) => b.emprises));
  const maisons = new Map<string, Maison>(), plansDuBati = emprisesDuBati(scene);
  const batiments: Batiment[] = [], plans: PlanDuBatiment[] = [], tourelles: EscalierDeTour[] = [], sansAcces: { emprise: string; niveaux: number[] }[] = [];
  for (const e of scene.emprises ?? []) {
    const plan = plansDuBati.get(e.id), maison = plan && !estTourAVis(e, enceinte) && maisonDe(e, scene, plan);
    if (maison && (maison.corps.length > 1 || dites.has(e.id))) maisons.set(e.id, maison);
  }
  const portesDe = (b: Batiment) => portes.filter((p) => b.emprises.includes(p.emprise) || (p.voisine && b.emprises.includes(p.voisine.emprise)));
  const seuls = [...maisons.keys()].filter((id) => !dites.has(id)).map((id): Batiment => ({ id, emprises: [id] }));
  for (const b of [...decrits, ...seuls]) {
    const siennes = b.emprises.map((id) => maisons.get(id) ?? refuser(b.id, id)), seuils = portesDe(b);
    const corps = siennes.flatMap((m) => m.corps), balcons = siennes.flatMap((m) => m.balcons);
    let complet = b;
    for (const { emprise: e, corps: niveaux, comble } of siennes) {
      const rez = niveaux[0].contour;
      if (niveaux.length < 2 || b.passages?.some((p) => p.type === 'volee' && dansUn({ x: p.trajet[0].x, y: p.trajet[0].z }, [rez]))) continue;
      const { passages, manque, gondOppose } = desservir({
        base: complet, emprise: e.id, corps, balcons, portes: seuils, vitres: vitres.get(e.id) ?? [], aveugles: e.cotesAveugles ?? [], comble,
        souches: souches.filter((s) => s.emprise === e.id).map(({ centre: [x, y] }) => ({ x, y })),
        ...(comble && tourellesAGravir(e, scene) && { tourelles: {
          attendues: tourellesAGravir(e, scene), servies: (arrivee, tremies) => desservirLesTourelles(e, scene, comble, arrivee, tremies).length,
        } }),
        tournante: e.batisseur?.type === 'maisonMarchande' && e.batisseur.escalier === 'tournante',
      });
      complet = { ...complet, passages: [...complet.passages ?? [], ...passages] };
      if (gondOppose?.gondADroite) delete gondOppose.gondADroite;
      else if (gondOppose) gondOppose.gondADroite = true;
      if (manque.length) sansAcces.push({ emprise: e.id, niveaux: manque });
    }
    if (!complet.passages?.length && !complet.pieces?.length) continue;
    const plan = planDuBatiment(complet, corps, seuils, balcons);
    if (complet.pieces?.length) pendreLesPortesDuRez(plan, seuils.filter((p) => b.emprises.includes(p.emprise)));
    batiments.push(complet);
    plans.push(plan);
    for (const { emprise: e, comble } of siennes) {
      const grenier = plan.planchers.find((c) => c.comble && c.emprise === e.id && c.tourelles);
      const arrivee = grenier && plan.volees.find((v) => v.haut === grenier.sol && dansUn(v.troncons[v.troncons.length - 1].b, [grenier.contour]));
      if (grenier && arrivee && comble) tourelles.push(...desservirLesTourelles(e, scene, comble, boutsDeVolee(arrivee).tete, tremiesDe(arrivee, grenier.sol)));
    }
  }
  return { batiments, plans, tourelles, sansAcces };
}
