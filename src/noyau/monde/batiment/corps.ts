/** Les niveaux et les balcons que les emprises donnent au plan d'un bâtiment, et les plans de toutes les maisons où l'on monte. MyEdO/game#7260 */
import { corpsDEchauguette, PORTE_D_ECHAUGUETTE } from '../../../data/schemas/grammaire/encombrementDesAjouts';
import type { Batiment } from '../../../data/schemas/grammaire/batiment';
import { carreDeLaDistanceAuSegment, cordesDuContour } from '../../../geometry/contour';
import { moitiesDeLaTremie } from '../bati/escalierEnBois';
import { emprisesDuBati, normaleDehors, planAuNiveau, type Emprise3 } from '../bati/angles';
import { type Comble, combleDuPlan, interieursDesTourelles } from '../bati/combleHabitable';
import { toursDeLEnceinte } from '../bati/enceinte';
import { desservirLesTourelles, type EscalierDeTour, type EscalierDuBati, estTourAVis, tourellesAGravir } from '../bati/escaliersDuBati';
import { lotDe } from '../bati/lot';
import type { PorteDuBati } from '../bati/portesDuBati';
import { HAUTEUR_DE_BAIE_M, PARAPET, type PlanDeRonde, type TraveeDeRonde } from '../bati/ronde';
import { gueritesDeLaPorte } from '../bati/tetesDePorte';
import { largeurDeBaie } from '../bati/visExterieure';
import { enTerrasse, type MaisonMarchande } from '../bati/comble';
import { PARAPET_M } from '../bati/couronnes';
import { PORTE_DE_TOURELLE, tourellesDePlainPied } from '../bati/tourelles';
import type { Vitre } from '../bati/vitres';
import type { Emprise, Scene } from '../scene';
import { pendreLesPortesDuRez } from './batir';
import {
  type BalconDuCorps,
  boutsDeVolee,
  type CorpsDuNiveau,
  dansUn,
  percer,
  planDuBatiment,
  type PlancherDuPlan,
  type PlanDuBatiment,
  PlanRefuse,
  type Paroi,
  tremiesDe,
} from './plan';
import { desservir } from './volees';

const enPoints = (plan: Emprise3) => plan.anneau.map(([x, y]) => ({ x, y }));

type Ajout = NonNullable<Emprise['ajouts']>[number];
/** La saillie d'un ajout où l'on sort : son étage, sa porte et son sol, en mètres le long du mur puis devant lui. */
function saillieDe(ajout: Ajout, { story }: MaisonMarchande, sens: number): { niveau: number; largeurM: number; hauteurM: number; sol: [t: number, d: number][] } | undefined {
  if (ajout.type === 'boite' && ajout.acces) {
    const demi = ajout.w / 2, d = ajout.z * sens + ajout.d / 2;
    return { ...ajout.acces, sol: [[-demi, 0], [demi, 0], [demi, d], [-demi, d]] };
  }
  if (ajout.type !== 'applique' || ajout.modele !== 'echauguette') return;
  const { pied, dedans, axe } = corpsDEchauguette(ajout);
  return { niveau: Math.round(pied / story), ...PORTE_D_ECHAUGUETTE, sol: [-5, -3, -1, 1, 3, 5].map((i) => i * Math.PI / 8).map((a) => [dedans * Math.sin(a), Math.max(0, axe + dedans * Math.cos(a))]) };
}

/** Les balcons et les échauguettes de `e` où l'on sort, leur dalle au pied de la baie. */
function balconsDe(e: Emprise, maison: MaisonMarchande, reference: Emprise3): BalconDuCorps[] {
  return (e.ajouts ?? []).flatMap((ajout, rang) => {
    const saillie = saillieDe(ajout, maison, reference.sens);
    if (!saillie || !('cote' in ajout) || ajout.cote === undefined) return [];
    const { sol, ...acces } = saillie, p = planAuNiveau(reference, acces.niveau);
    const [x, y] = p.anneau[ajout.cote], [u, v] = p.anneau[(ajout.cote + 1) % p.anneau.length], [nx, , ny] = normaleDehors(p, ajout.cote);
    const longueur = Math.hypot(u - x, v - y), axe = longueur / 2 - ajout.x;
    const point = (t: number, d = 0) => ({ x: x + (axe + t) * (u - x) / longueur + d * nx, y: y + (axe + t) * (v - y) / longueur + d * ny });
    return [{ id: `${e.id}|balcon-${rang}`, emprise: e.id, ...acces, baie: point(0), contour: sol.map(([t, d]) => point(t, d)) }];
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
  const terrasse = enTerrasse(maison);
  if (comble) corps.push({
    emprise: e.id, niveau: maison.floors, sol: maison.h, plafond: maison.h + (terrasse ? PARAPET_M : maison.rise), contour: enPoints(plan), comble: true, ...(terrasse && { aCiel: true }),
    ...(!terrasse && tourelles.length && { tourelles: tourelles.map((t) => t.contour) }),
  });
  return { emprise: e, corps, balcons: balconsDe(e, maison, plan), comble };
}

/** Le bâtiment dit-il son dedans ? */
const estDecrit = (b: Batiment) => !!(b.pieces?.length || b.passages?.length);

/** Un passage à moins d'autant (m) d'une emprise ouvre dans son mur. */
const AU_MUR_M = 0.4;
/** Les maisons de `b` dont son plan dit l'escalier : une volée part de leur rez-de-chaussée, ou une baie d'étage les joint à une maison desservie. */
function desserviesParLePlan({ passages = [] }: Batiment, maisons: readonly Maison[]): ReadonlySet<Maison> {
  const au = ({ x, z: y }: { x: number; z: number }, niveau: number, ecartM: number) => maisons.filter(({ corps }) => corps[niveau] && !corps[niveau].comble
    && (dansUn({ x, y }, [corps[niveau].contour]) || corps[niveau].contour.some((a, i, c) => carreDeLaDistanceAuSegment({ x, y }, a, c[(i + 1) % c.length]) < ecartM ** 2)));
  const desservies = new Set(passages.flatMap((p) => p.type === 'volee' ? au(p.trajet[0], 0, 0) : []));
  const jointes = passages.flatMap((p) => p.type === 'baie' && p.niveau > 0 ? [au(p, p.niveau, AU_MUR_M)] : []);
  for (let avant = -1; avant < desservies.size;) {
    avant = desservies.size;
    for (const voisines of jointes) if (voisines.some((m) => desservies.has(m))) for (const m of voisines) desservies.add(m);
  }
  return desservies;
}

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
    const desservies = desserviesParLePlan(b, siennes);
    let complet = b;
    for (const maison of siennes) {
      const { emprise: e, corps: niveaux, comble } = maison;
      if (niveaux.length < 2 || desservies.has(maison)) continue;
      const { passages, manque, gondOppose } = desservir({
        base: complet, emprise: e.id, corps, balcons, portes: seuils, vitres: vitres.get(e.id) ?? [], aveugles: e.cotesAveugles ?? [], comble,
        souches: souches.filter((s) => s.emprise === e.id).map(({ centre: [x, y] }) => ({ x, y })),
        ...(comble && !niveaux[niveaux.length - 1].aCiel && tourellesAGravir(e, scene) && { tourelles: {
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
    for (const { emprise } of siennes) ouvrirLesTourelles(plan, emprise, scene);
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

/** Les tourelles de plain-pied avec la terrasse de `e` : leur sol, leur mur percé d'une porte, et le parapet qu'elles interrompent. */
function ouvrirLesTourelles(plan: PlanDuBatiment, e: Emprise, scene: Scene) {
  const terrasse = plan.planchers.find((c) => c.aCiel && c.emprise === e.id);
  if (terrasse) tourellesDePlainPied(e, scene).forEach(({ contour, porte, futM }, i) => {
    const { niveau, sol } = terrasse, passage = `${e.id}|tourelle-${i}`, haut = sol + futM, longueurDe = (p: Paroi) => Math.hypot(p.b.x - p.a.x, p.b.y - p.a.y);
    for (const p of terrasse.parois) for (const [debut, fin] of cordesDuContour(contour, p.a, p.b)) p.baies.push({ passage, debut: debut * longueurDe(p), fin: fin * longueurDe(p), bas: 0, haut: Infinity });
    const parois = contour.map((a, k): Paroi => ({ nature: 'cloison', a, b: contour[(k + 1) % contour.length], epaisseur: 0.1, bas: sol, haut, baies: [] })), l = longueurDe(parois[porte]);
    parois[porte].baies.push({ passage, debut: (l - PORTE_DE_TOURELLE.largeurM) / 2, fin: (l + PORTE_DE_TOURELLE.largeurM) / 2, bas: 0, haut: PORTE_DE_TOURELLE.hauteurM });
    plan.planchers.push({ niveau, sol, plafond: haut, contour, trous: [], pieces: [], parois });
  });
}

/** Les guérites d'une porte, leur mur, et l'ouverture de chacune dans les `parapets` de la ronde. */
function gueritesDeLaTravee(travee: TraveeDeRonde, niveau: number, parapets: readonly Paroi[]): PlancherDuPlan[] {
  const { sol, centre, angle } = travee, c = Math.cos(angle), s = Math.sin(angle);
  const auMonde = ([x, z]: readonly [number, number]) => ({ x: centre.x + c * x - s * z, y: centre.z + s * x + c * z });
  return gueritesDeLaPorte(travee).map(({ x, s: face, largeurM, sol: contourLocal }, i) => {
    percer(parapets, auMonde([x, face * PARAPET.axeM]), { passage: `${travee.emprise}|guerite-${i}`, bas: 0, haut: Infinity }, largeurM);
    const contour = contourLocal.map(auMonde), plafond = sol + HAUTEUR_DE_BAIE_M;
    return { niveau, sol, plafond, contour, trous: [], pieces: [], parois: contour.slice(1).map((b, k): Paroi => ({ nature: 'gardeCorps', a: contour[k], b, epaisseur: 0, bas: sol, haut: plafond, baies: [] })) };
  });
}

/** Le plan des tours qu'une vis dessert, une salle par étage ; une ronde tient à l'étage où ses tours s'ouvrent. */
export function dedansDesTours(scene: Scene, vis: readonly EscalierDuBati[], portes: readonly PorteDuBati[], ronde: PlanDeRonde): PlanDuBatiment[] {
  const parId = new Map(scene.emprises?.map((e) => [e.id, e])), plansDuBati = emprisesDuBati({ ...scene, emprises: vis.map((v) => parId.get(v.emprise)!) });
  return vis.map((v) => {
    const id = v.emprise, corps = maisonDe(parId.get(id)!, scene, plansDuBati.get(id)!)!.corps.slice(0, v.niveaux)
      .map((c, i) => ({ ...c, contour: v.contoursParNiveau?.[i] ?? c.contour }));
    const baies = ronde.baies.filter((b) => b.emprise === id).map(({ debut, fin }) =>
      ({ niveau: v.ronde!.niveau, x: (debut.x + fin.x) / 2, z: (debut.y + fin.y) / 2, largeurM: Math.hypot(fin.x - debut.x, fin.y - debut.y) }));
    if (v.visExterieure) {
      const { niveau, demiLargeur, trajet } = v.visExterieure, [x, , z] = trajet[trajet.length - 2];
      baies.push({ niveau, x, z, largeurM: largeurDeBaie(2 * demiLargeur) });
    }
    const plan = planDuBatiment({ id, emprises: [id], passages: baies.map((b, i) => ({ type: 'baie', id: `palier-${i}`, hauteurM: HAUTEUR_DE_BAIE_M, ...b })) }, corps, portes.filter((p) => p.emprise === id || p.voisine?.emprise === id));
    for (const c of plan.planchers) if (c.niveau) c.trous.push(...moitiesDeLaTremie(v).map((moitie) => moitie.map(([x, y]) => ({ x, y }))));
    ouvrirLesTourelles(plan, parId.get(id)!, scene);
    for (const { niveau, sol, contour, parapets } of ronde.tabliers.filter((t) => t.emprise === id)) {
      const parois = parapets.flatMap((axe) => axe.slice(1).map((b, i): Paroi => ({ nature: 'gardeCorps', a: axe[i], b, epaisseur: PARAPET.epaisseurM, bas: sol, haut: sol + PARAPET.hauteurM, baies: [] })));
      plan.planchers.push({ niveau, sol, plafond: corps[niveau].plafond, contour, trous: [], pieces: [], parois });
      for (const travee of ronde.travees.filter((t) => t.emprise === id && t.sol === sol)) plan.planchers.push(...gueritesDeLaTravee(travee, niveau, parois));
    }
    return plan;
  });
}
