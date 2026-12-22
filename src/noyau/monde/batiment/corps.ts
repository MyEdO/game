/** Les niveaux que les emprises d'un bâtiment donnent à son plan, et les plans des bâtiments dont le dedans est décrit. MyEdO/game#7260 */
import type { Batiment } from '../../../data/schemas/grammaire/batiment';
import { emprisesDuBati, planAuNiveau, type Emprise3 } from '../bati/angles';
import { combleHabitable } from '../bati/escaliersDuBati';
import type { PorteDuBati } from '../bati/portesDuBati';
import type { Scene } from '../scene';
import { type CorpsDuNiveau, planDuBatiment, type PlanDuBatiment, PlanRefuse } from './plan';

function corpsDuBatiment(b: Batiment, scene: Scene, plans: ReadonlyMap<string, Emprise3>): CorpsDuNiveau[] {
  return b.emprises.flatMap((id) => {
    const e = scene.emprises?.find((emprise) => emprise.id === id), plan = plans.get(id), maison = e?.batisseur;
    if (!e || !plan || maison?.type !== 'maisonMarchande') throw new PlanRefuse(`Bâtiment « ${b.id} » : l’emprise « ${id} » n’est pas une maison où l’on entre.`);
    if (maison.visExterieure) throw new PlanRefuse(`Bâtiment « ${b.id} » : la tour « ${id} » garde sa vis extérieure.`);
    const contour = (niveau: number) => planAuNiveau(plan, niveau).anneau.map(([x, y]) => ({ x, y }));
    const niveaux = Array.from({ length: maison.floors }, (_, niveau): CorpsDuNiveau => ({
      emprise: id, niveau, sol: niveau * maison.story, plafond: niveau === maison.floors - 1 ? maison.h : (niveau + 1) * maison.story, contour: contour(niveau),
    }));
    if (combleHabitable(e, scene)) niveaux.push({ emprise: id, niveau: maison.floors, sol: maison.h, plafond: maison.h + maison.rise, contour: contour(maison.floors), comble: true });
    return niveaux;
  });
}

/** Un bâtiment dont les pièces ou les passages sont tracés : son dedans se lit de son plan. */
export const estDecrit = (b: Batiment) => !!(b.pieces?.length || b.passages?.length);

export function plansDesBatiments(scene: Scene, portes: readonly PorteDuBati[]): PlanDuBatiment[] {
  const decrits = (scene.batiments ?? []).filter(estDecrit);
  if (!decrits.length) return [];
  const ids = new Set(decrits.flatMap((b) => b.emprises));
  const plans = emprisesDuBati({ ...scene, emprises: scene.emprises?.filter((e) => ids.has(e.id)) });
  return decrits.map((b) => planDuBatiment(b, corpsDuBatiment(b, scene, plans),
    portes.filter((p) => b.emprises.includes(p.emprise) || (p.voisine && b.emprises.includes(p.voisine.emprise)))));
}
