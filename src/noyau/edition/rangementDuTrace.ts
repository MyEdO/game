/** Le rangement d'une maison tracée dans l'Atelier des villes : ce que le dedans signale, ou qui barre un passage, va à la place libre la plus proche. PUR.
 *  MyEdO/game#7949 */
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import type { Batiment } from '../../data/schemas/grammaire/batiment';
import type { DecorPose } from '../../data/schemas/grammaire/entiteDeScene';
import { aireOrientee, dansLeContour } from '../../geometry/contour';
import type { RepereTrace } from '../monde/bati/tracerEmprise';
import { boucheLaVitre } from '../monde/bati/vitres';
import { passagesDuPlan, plancherSous, pointDansLeContour, type Point } from '../monde/batiment/plan';
import type { Emprise } from '../monde/scene';
import { interieurDuTrace, type SecteurDuTrace } from './interieurDuTrace';
import { contourDuMeuble, hauteurDuDecor, poseAdossee, poseDuMeuble, poserLeMeuble } from './meublesDuTrace';
import { DEVANT_UN_PASSAGE_M, milieuDe, type PoseDeMeuble, seGenent } from '../monde/batiment/mobilier';

/** Le jeu (m) d'un meuble rangé avec ses voisins, et avec le mur. */
const JEU_M = 0.03;
/** Sous cette hauteur (m), un tapis, sur quoi l'on marche ; au-dessus de l'autre, un lustre, sous quoi l'on passe. */
const TAPIS_M = 0.08, LUSTRE_M = 1.95;
/** Le dos (m) d'un meuble adossé est à cet écart du mur, au plus. */
const ADOSSE_M = 0.3;
/** Le siège qu'une table emmène : son aire (m²) et son écart (m), au plus. */
const SIEGE_M2 = 0.45, A_TABLE_M = 0.4;
/** Le pas (m) des places essayées, et ce que coûte un quart de tour. */
const PAS_M = 0.15, TOUR_M = 0.6;
/** Jusqu'où (m) un meuble du milieu d'une pièce se cherche une place. */
const PORTEE_M = 6;
/** Les tours de rangement, tant que le dedans se plaint. */
const TOURS = 6;
/** Ce que gagne (m) à chaque tour l'espace libre devant un passage que le dedans signale encore. */
const ELAN_M = 0.15;

interface Corps { id: string; pose: PoseDeMeuble; contour: readonly Point[]; bas: number; haut: number }

/** `corps`, déplacé en `vers`. */
function deplace(corps: Corps, vers: PoseDeMeuble): Corps {
  const a = (vers.lacet - corps.pose.lacet) * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
  return { ...corps, pose: vers, contour: corps.contour.map(({ x, y }) => ({ x: vers.x + c * (x - corps.pose.x) - s * (y - corps.pose.z), y: vers.z + s * (x - corps.pose.x) + c * (y - corps.pose.z) })) };
}

/** Les `decors`, moins ceux posés exactement dans un autre du même modèle et qui ne portent rien. */
function sansDoublons(decors: readonly DecorPose[]): DecorPose[] {
  const vus = new Set<string>(), portants = new Set(decors.flatMap((d) => d.sur ?? []));
  return decors.filter((d) => {
    const { id, ...pose } = d, place = JSON.stringify(pose);
    if (vus.has(place)) return portants.has(id);
    vus.add(place);
    return true;
  });
}

/** Les décors du secteur, sans doublon, où les meubles fautifs du bâtiment `b` sont rangés, un siège suivant sa table et un meuble adossé restant contre un mur ; un meuble sans place libre garde la sienne. */
export function rangerLesMeubles(emprises: readonly Emprise[], b: Batiment, secteur: SecteurDuTrace, rep: RepereTrace, cat: Catalogue): DecorPose[] {
  let decors = sansDoublons(secteur.decors), mieux: { decors: DecorPose[]; dits: number } | undefined;
  const essayees = new Map<string, Set<string>>(), elans = new Map<string, number>();
  for (let tour = 0; tour <= TOURS; tour++) {
    const { plan, vitres = [], conduits = [], meubles, refus, signalements } = interieurDuTrace(emprises, b, { ...secteur, decors }, rep, cat);
    if (!plan) throw new Error(refus ?? 'Cette maison n’a pas de dedans à ranger.');
    const seuils = passagesDuPlan(plan, 0).flatMap(({ id, chaine, cotes }) => {
      if (signalements.some((s) => s.includes(`« ${id} »`))) elans.set(id, (elans.get(id) ?? DEVANT_UN_PASSAGE_M) + ELAN_M);
      return chaine.map((p, i) => ({ p, y: cotes[i], m: elans.get(id) ?? DEVANT_UN_PASSAGE_M }));
    });
    const deplaces = new Map<string, PoseDeMeuble>();
    let dits = signalements.length;
    for (const c of plan.planchers) for (const { contour } of c.pieces.length ? c.pieces : [c]) {
      const { sol } = plancherSous(plan.planchers, pointDansLeContour(contour), c.niveau) ?? c;
      const corps = meubles.filter((q) => !q.dehors && !q.enFacade && q.niveau === c.niveau && dansLeContour(milieuDe(q.contour), contour)).flatMap(({ id, signale }) => {
        const d = decors.find((x) => x.id === id)!, bas = sol + (d.sureleveM ?? 0);
        return d.sur || !d.decor ? [] : [{ id, signale, pose: poseDuMeuble(d, rep, cat), contour: contourDuMeuble(d, rep, cat), bas, haut: bas + hauteurDuDecor(d.decor.id, cat) }];
      });
      const murs = c.parois.filter(({ nature }) => nature !== 'gardeCorps'), pas = seuils.filter(({ y }) => Math.abs(y - sol) < 1);
      const marches = plan.volees.flatMap((v) => v.troncons).filter((t) => t.bas < sol + LUSTRE_M && t.haut > sol + TAPIS_M).map((t) => t.contour);
      const aPlat = (m: Corps) => m.haut < sol + TAPIS_M, enHaut = (m: Corps) => m.bas > sol + LUSTRE_M;
      /** Vrai d'un corps à sa place parmi les murs, les vitres, les passages et les escaliers. */
      const tient = (m: Corps) => m.contour.every((p) => dansLeContour(p, contour)) && !murs.some((w) => seGenent(m.contour, [w.a, w.b], w.epaisseur / 2 - JEU_M))
        && !conduits.some((k) => k.bas < m.haut - 0.05 && k.haut > m.bas + 0.05 && seGenent(m.contour, k.contour, 0))
        && !vitres.some((v) => boucheLaVitre(v, { ...m, contour: [...m.contour] }))
        && (enHaut(m) || (!c.trous.some((t) => seGenent(t, m.contour, 0)) && (aPlat(m) || (!marches.some((t) => seGenent(t, m.contour, 0)) && !pas.some(({ p, m: libre }) => seGenent(m.contour, [p], libre))))));
      const adosse = (m: Corps) => murs.find((w) => Math.min(...m.contour.map((p) => seGenent([p], [w.a, w.b], w.epaisseur / 2 + ADOSSE_M) ? 0 : 1)) === 0
        && Math.abs(Math.sin(m.pose.lacet * Math.PI / 180) * (w.b.x - w.a.x) - Math.cos(m.pose.lacet * Math.PI / 180) * (w.b.y - w.a.y)) < 0.35 * Math.hypot(w.b.x - w.a.x, w.b.y - w.a.y));
      /** Vrai de deux corps l'un dans l'autre. */
      const seChevauchent = (g: Corps, q: Corps) => !aPlat(q) && q.bas < g.haut - JEU_M && q.haut > g.bas + JEU_M && seGenent(q.contour, g.contour, JEU_M);
      // Un meuble rangé là où un autre, qui n'a pas trouvé sa place, est resté.
      const fautifs = corps.filter((m) => m.signale || (essayees.has(m.id) && corps.some((q) => q !== m && seChevauchent(m, q))) || !(tient(m) || (aPlat(m) && !c.trous.some((t) => seGenent(t, m.contour, 0)))));
      dits += fautifs.filter((m) => !m.signale && corps.some((q) => q !== m && seChevauchent(m, q))).length;
      const poses = new Map(corps.map((m) => [m.id, m as Corps]));
      for (const m of fautifs.sort((p, q) => Math.abs(aireOrientee([...q.contour])) - Math.abs(aireOrientee([...p.contour])))) {
        if (deplaces.has(m.id)) continue;
        const prop = decors.find((d) => d.id === m.id)!.decor!.id, mur = adosse(m), grand = Math.abs(aireOrientee([...m.contour])) > SIEGE_M2;
        const suite = mur || !grand ? [] : corps.filter((q) => q !== m && !adosse(q) && !aPlat(q) && Math.abs(aireOrientee([...q.contour])) < SIEGE_M2 && seGenent(q.contour, m.contour, A_TABLE_M));
        const autres = [...poses.values()].filter((q) => q.id !== m.id && !suite.some((x) => x.id === q.id) && !aPlat(q) && !fautifs.some((f) => f.id === q.id && !deplaces.has(f.id)));
        const places: { vers: PoseDeMeuble; cout: number }[] = [], niveau = c.niveau;
        const offrir = (vers: PoseDeMeuble) => places.push({ vers, cout: Math.hypot(vers.x - m.pose.x, vers.z - m.pose.z) + TOUR_M * Math.abs(Math.sin((vers.lacet - m.pose.lacet) * Math.PI / 360)) });
        const auMur = () => { for (const w of murs) {
          const l = Math.hypot(w.b.x - w.a.x, w.b.y - w.a.y), n = { x: -(w.b.y - w.a.y) / l, y: (w.b.x - w.a.x) / l };
          for (let u = PAS_M / 2; u < l; u += PAS_M) for (const s of [-1, 1]) {
            const e = s * (w.epaisseur / 2 + 0.05), p = { x: w.a.x + (w.b.x - w.a.x) * u / l + n.x * e, y: w.a.y + (w.b.y - w.a.y) * u / l + n.y * e };
            if (dansLeContour(p, contour)) offrir(poseAdossee(prop, { x: p.x, z: p.y }, niveau, w, Infinity, cat));
          }
        } };
        const auSol = () => { for (let r = 0; r < PORTEE_M; r += PAS_M) for (let k = 0, n = Math.max(1, Math.round(Math.PI * r / PAS_M)); k < n; k++) for (const quart of [0, 90]) {
          const x = m.pose.x + r * Math.cos(k / n * 2 * Math.PI), z = m.pose.z + r * Math.sin(k / n * 2 * Math.PI);
          if (dansLeContour({ x, y: z }, contour)) offrir({ x, z, lacet: (m.pose.lacet + quart) % 360, niveau });
        } };
        const faites = essayees.get(m.id) ?? essayees.set(m.id, new Set()).get(m.id)!, cle = (v: PoseDeMeuble) => `${v.x.toFixed(2)},${v.z.toFixed(2)},${Math.round(v.lacet)}`;
        const libre = () => places.sort((p, q) => p.cout - q.cout).find(({ vers }) => {
          if (faites.has(cle(vers))) return false;
          const seul = deplace(m, vers), groupe = [seul, ...suite.map((q) => deplace(q, { ...q.pose, x: vers.x + Math.cos((vers.lacet - m.pose.lacet) * Math.PI / 180) * (q.pose.x - m.pose.x) - Math.sin((vers.lacet - m.pose.lacet) * Math.PI / 180) * (q.pose.z - m.pose.z),
            z: vers.z + Math.sin((vers.lacet - m.pose.lacet) * Math.PI / 180) * (q.pose.x - m.pose.x) + Math.cos((vers.lacet - m.pose.lacet) * Math.PI / 180) * (q.pose.z - m.pose.z), lacet: (q.pose.lacet + vers.lacet - m.pose.lacet + 360) % 360 }))];
          if (!groupe.every((g) => tient(g) && (aPlat(g) || !autres.some((q) => seChevauchent(g, q))))) return false;
          faites.add(cle(vers));
          for (const g of groupe) { deplaces.set(g.id, g.pose); poses.set(g.id, g); }
          return true;
        });
        if (mur) auMur(); else auSol();
        if (libre() || mur) continue;
        places.length = 0;
        auMur();
        libre();
      }
    }
    if (!mieux || dits < mieux.dits) mieux = { decors, dits };
    if (!dits || !deplaces.size) break;
    for (const [id, vers] of deplaces) {
      const { decor, sureleveM } = decors.find((d) => d.id === id)!;
      decors = poserLeMeuble(decors, id, decor!.id, vers, rep, cat).map(({ sur, ...d }) => (d.id === id ? { ...d, ...(sureleveM ? { sureleveM } : {}) } : { ...d, ...(sur ? { sur } : {}) }));
    }
  }
  return mieux!.decors;
}
