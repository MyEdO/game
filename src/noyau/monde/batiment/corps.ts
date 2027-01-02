/** Les niveaux et les balcons que les emprises donnent au plan d'un bâtiment, et les plans de toutes les maisons où l'on monte. MyEdO/game#7260 */
import {
  corpsDEchauguette,
  corpsDeLOriel,
  baieDeLOriel,
  escalierDePasserelle,
  estUneGueriteDeMur,
  MUR_DE_CABANE_M,
  niveauDeLaCabane,
  niveauDeLaGuerite,
  PORTE_D_ECHAUGUETTE,
  porteDePasserelle,
  porteDeCabane,
} from '../../../data/schemas/grammaire/encombrementDesAjouts';
import type { Batiment } from '../../../data/schemas/grammaire/batiment';
import { abscisseSurLeSegment, aireCommune, carreDeLaDistanceAuSegment, cordesDuContour } from '../../../geometry/contour';
import { boiteDe } from '../../../geometry/indexDeBoites';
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
import { altitudeDeLaScene } from '../altitude';
import { CONTREMARCHE_M } from '../relief';
import { reperesDuReleve } from '../reperesDuReleve';
import type { Emprise, Scene } from '../scene';
import type { DecorsDuBati } from '../volume/partsDesCases';
import { battantsOuverts } from '../bati/charniere';
import { pendreLesPortesDuRez, portesDuDedans } from './batir';
import { dedansDOffice, foyerPartage } from './decoupe';
import {
  type BalconDuCorps,
  boutsDeVolee,
  convexesDe,
  type CorpsDuNiveau,
  dansUn,
  entrePoints,
  percer,
  planDuBatiment,
  type PlancherDuPlan,
  type Point,
  type PlanDuBatiment,
  PlanRefuse,
  type Paroi,
  tremiesDe,
} from './plan';
import { seParcourtSansGene } from './verifications';
import { desservir } from './volees';

const enPoints = (plan: Emprise3) => plan.anneau.map(([x, y]) => ({ x, y }));

type Ajout = NonNullable<Emprise['ajouts']>[number];
/** Ce que le tablier d'une passerelle entre dans le mur d'en face (m), et l'écart de son bout à ce mur où elle le joint. */
const AU_SEUIL_D_EN_FACE_M = 0.25, VERS_LE_MUR_D_EN_FACE_M = 0.8;
/** La saillie d'un ajout où l'on sort : son étage, sa porte et son sol, en mètres le long du mur puis devant lui. */
interface Saillie { niveau: number; largeurM: number; hauteurM: number; sureleveM?: number; sol: (readonly [t: number, d: number])[] }
/** Les saillies d'un ajout, une par étage où il s'ouvre. */
function sailliesDe(ajout: Ajout, maison: MaisonMarchande, sens: number): Saillie[] {
  if (ajout.type === 'oriel') { const { plan, etages } = corpsDeLOriel(ajout, maison); return etages.map(({ niveau }) => ({ niveau, ...baieDeLOriel(ajout), sol: [...plan] })); }
  const saillie = saillieDe(ajout, maison, sens);
  return saillie ? [saillie] : [];
}
function saillieDe(ajout: Ajout, { story }: MaisonMarchande, sens: number): Saillie | undefined {
  if (ajout.type === 'boite' && ajout.acces) {
    const demi = ajout.w / 2, d = ajout.z * sens + ajout.d / 2;
    return { ...ajout.acces, sol: [[-demi, 0], [demi, 0], [demi, d], [-demi, d]] };
  }
  if (ajout.type === 'passerelle') {
    const demi = ajout.largeurM / 2, fin = ajout.portee + (ajout.palier ? 0 : AU_SEUIL_D_EN_FACE_M);
    return { niveau: ajout.niveau, ...porteDePasserelle(ajout), ...(ajout.sureleveM && { sureleveM: ajout.sureleveM }), sol: [[-demi, 0], [demi, 0], [demi, fin], [-demi, fin]] };
  }
  if (ajout.type === 'cabane') {
    const demi = ajout.w / 2 - MUR_DE_CABANE_M, d = ajout.d - MUR_DE_CABANE_M;
    return { niveau: niveauDeLaCabane(ajout, story), ...porteDeCabane(ajout), sol: [[-demi, 0], [demi, 0], [demi, d], [-demi, d]] };
  }
  if (!estUneGueriteDeMur(ajout)) return;
  const { dedans, axe } = corpsDEchauguette(ajout);
  return { niveau: niveauDeLaGuerite(ajout, story), ...PORTE_D_ECHAUGUETTE, sol: [-5, -3, -1, 1, 3, 5].map((i) => i * Math.PI / 8).map((a) => [dedans * Math.sin(a), Math.max(0, axe + dedans * Math.cos(a))]) };
}

/** Un balcon de la maison ; d'une passerelle, `bout`, le mur qu'elle vise, et `volee`, l'escalier de la rue qui y monte. */
interface BalconDeLaMaison extends BalconDuCorps { bout?: Point; volee?: Extract<NonNullable<Batiment['passages']>[number], { type: 'volee' }> }

/** Les balcons, les échauguettes, les tourelles, les cabanes et les passerelles de `e` où l'on sort, leur dalle au pied de la baie. */
function balconsDe(e: Emprise, maison: MaisonMarchande, reference: Emprise3): BalconDeLaMaison[] {
  return (e.ajouts ?? []).flatMap((ajout, rang): BalconDeLaMaison[] => {
    if (!('cote' in ajout) || ajout.cote === undefined) return [];
    const { cote } = ajout;
    return sailliesDe(ajout, maison, reference.sens).flatMap(({ sol, ...acces }): BalconDeLaMaison[] => {
      const p = planAuNiveau(reference, acces.niveau);
      const [x, y] = p.anneau[cote], [u, v] = p.anneau[(cote + 1) % p.anneau.length], [nx, , ny] = normaleDehors(p, cote);
      const longueur = Math.hypot(u - x, v - y), axe = longueur / 2 - ajout.x;
      const point = (t: number, d = 0) => ({ x: x + (axe + t) * (u - x) / longueur + d * nx, y: y + (axe + t) * (v - y) / longueur + d * ny });
      const balcon = { id: `${e.id}|balcon-${rang}${ajout.type === 'oriel' ? `-${acces.niveau}` : ''}`, emprise: e.id, ...acces, baie: point(0), contour: sol.map(([t, d]) => point(t, d)) };
      if (ajout.type !== 'passerelle') return [balcon];
      const escalier = escalierDePasserelle(ajout, acces.niveau * maison.story + (acces.sureleveM ?? 0)), marche = (q: { x: number; z: number }) => { const { x: u, y: w } = point(ajout.x - q.x, q.z); return { x: u, z: w }; };
      return [{ ...balcon, bois: true, ...(!ajout.palier && { bout: point(0, ajout.portee) }), ...(escalier && { volee: { type: 'volee', id: `passerelle-${e.id}-${rang}`, niveau: 0, largeurM: escalier.largeurM, trajet: [marche(escalier.pied), marche(escalier.tete)] } }) }];
    });
  });
}

/** Le plan que rend `lire`, ou rien s'il se refuse. */
function planOuRien(lire: () => PlanDuBatiment): PlanDuBatiment | undefined {
  try { return lire(); } catch (e) { if (e instanceof PlanRefuse) return; throw e; }
}
const refuser = (batiment: string, emprise: string): never => { throw new PlanRefuse(`Bâtiment « ${batiment} » : l’emprise « ${emprise} » n’est pas une maison où l’on entre, ou garde sa vis.`); };

interface Maison { emprise: Emprise; corps: CorpsDuNiveau[]; balcons: BalconDeLaMaison[]; comble?: Comble }

/** Perce le mur où aboutit chaque passerelle de `maisons` : la porte de la maison d'en face, si l'un de ses étages est de plain-pied, chacune à son `altitude`. */
function joindreLesPasserelles(maisons: ReadonlyMap<string, Maison>, altitude: (emprise: string) => number) {
  for (const { emprise: e, corps, balcons } of [...maisons.values()]) for (const p of balcons) {
    if (!p.bout) continue;
    const sol = altitude(e.id) + corps[p.niveau].sol + (p.sureleveM ?? 0), bout = p.bout;
    const enFace = [...maisons.values()].flatMap((m) => (m.emprise === e ? [] : m.corps)).filter((c) => !c.comble && Math.abs(altitude(c.emprise) + c.sol - sol) <= CONTREMARCHE_M + 1e-8).flatMap(({ emprise, niveau, contour }) =>
      contour.map((a, i) => { const b = contour[(i + 1) % contour.length]; return { emprise, niveau, baie: entrePoints(a, b, abscisseSurLeSegment(bout, a, b)), ecart: carreDeLaDistanceAuSegment(bout, a, b) }; }))
      .sort((a, b) => a.ecart - b.ecart)[0];
    if (!enFace || enFace.ecart > VERS_LE_MUR_D_EN_FACE_M ** 2) continue;
    p.ouvert = bout;
    maisons.get(enFace.emprise)!.balcons.push({ id: `${p.id}-en-face`, emprise: enFace.emprise, niveau: enFace.niveau, baie: enFace.baie, contour: [], largeurM: p.largeurM, hauteurM: p.hauteurM });
  }
}

function maisonDe(e: Emprise, scene: Scene, plan: Emprise3): Maison | undefined {
  const maison = e.batisseur;
  if (maison?.type !== 'maisonMarchande') return;
  const tourelles = interieursDesTourelles(e, scene), comble = combleDuPlan(plan, lotDe(e, scene), tourelles);
  const ruine = maison.delabrement === 'forte' && { creve: true as const };
  const corps = Array.from({ length: maison.floors }, (_, niveau): CorpsDuNiveau => ({
    ...ruine, emprise: e.id, niveau, sol: niveau * maison.story, plafond: niveau === maison.floors - 1 ? maison.h : (niveau + 1) * maison.story, contour: enPoints(planAuNiveau(plan, niveau)),
  }));
  const terrasse = enTerrasse(maison);
  if (comble) corps.push({
    ...ruine, emprise: e.id, niveau: maison.floors, sol: maison.h, plafond: maison.h + (terrasse ? PARAPET_M : maison.rise), contour: enPoints(plan), comble: true, ...(terrasse && { aCiel: true }),
    ...(!terrasse && tourelles.length && { tourelles: tourelles.map((t) => t.contour) }),
  });
  return { emprise: e, corps, balcons: balconsDe(e, maison, plan), comble };
}

/** L'aire (m²) dont une maison avance dans une autre sans y gêner personne. */
const AVANCEE_M2 = 0.2;
/** Les maisons de `plans`, hors du bâtiment d'emprises `siennes`, dont le contour avance dans celui de `id`, pleines jusqu'à leur corniche. */
function avanceesDans(plans: ReadonlyMap<string, Emprise3>, siennes: readonly string[], id: string) {
  const ici = enPoints(plans.get(id)!), A = boiteDe(ici), parts = convexesDe(ici);
  return [...plans.values()].filter((v) => !siennes.includes(v.id)).flatMap((v) => {
    const contour = enPoints(v), B = boiteDe(contour);
    return A.x0 < B.x1 && B.x0 < A.x1 && A.y0 < B.y1 && B.y0 < A.y1 && parts.reduce((t, part) => t + aireCommune(contour, part), 0) > AVANCEE_M2 ? [{ bas: 0, haut: v.h, contour }] : [];
  });
}

/** Le bâtiment dit-il son dedans ? */
const estDecrit = (b: Batiment) => !!(b.pieces?.length || b.passages?.length);

/** Un passage à moins d'autant (m) d'une emprise ouvre dans son mur. */
const AU_MUR_M = 0.4;
/** Les découpes d'office essayées, d'abord entre plusieurs foyers, puis pour un seul, avant de laisser une maison d'un seul tenant. */
const DECOUPES_D_OFFICE = [...Array.from({ length: 4 }, (_, rang) => ({ rang, partagee: true })), ...Array.from({ length: 9 }, (_, rang) => ({ rang, partagee: false }))];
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
export function dedansDesMaisons(scene: Scene, portes: readonly PorteDuBati[], { vitres, souches, foyers = [], decoupes, entiere = () => true }: {
  vitres: ReadonlyMap<string, readonly Vitre[]>; souches: readonly { emprise: string; centre: readonly [number, number] }[];
  /** Les foyers posés dans la scène, en cases. */
  foyers?: readonly (readonly Point[])[];
  /** La découpe d'office de chaque maison, par l'id de son emprise, sauf celle qui n'a qu'un gabarit. */
  decoupes: DecorsDuBati['decoupes'];
  /** Vrai d'une maison dont on veut le dedans. */
  entiere?: (maison: { emprise: string }) => boolean;
}) {
  const enceinte = toursDeLEnceinte(scene), decrits = (scene.batiments ?? []).filter(estDecrit), dites = new Set(decrits.flatMap((b) => b.emprises)), nommees = new Set((scene.batiments ?? []).flatMap((b) => b.emprises));
  const souchesDe = (id: string) => souches.filter((s) => s.emprise === id).map(({ centre: [x, y] }) => ({ x, y }));
  const { enReleve } = reperesDuReleve(scene), poses = foyers.map((f) => enReleve(entrePoints(f[0], f[2], 0.5)));
  const maisons = new Map<string, Maison>(), plansDuBati = emprisesDuBati(scene);
  const batiments: Batiment[] = [], plans: PlanDuBatiment[] = [], tourelles: EscalierDeTour[] = [], sansAcces: { emprise: string; niveaux: number[] }[] = [];
  for (const e of scene.emprises ?? []) {
    const plan = plansDuBati.get(e.id), maison = plan && !estTourAVis(e, enceinte) && maisonDe(e, scene, plan);
    if (maison && maison.corps.length) maisons.set(e.id, maison);
  }
  if ([...maisons.values()].some((m) => m.balcons.some((p) => p.bout))) {
    const altitudes = new Map(altitudeDeLaScene(scene, portes)?.maisons.map((m) => [m.id, m.altitude]));
    joindreLesPasserelles(maisons, (id) => altitudes.get(id) ?? 0);
  }
  const portesDe = (b: Batiment) => portes.filter((p) => b.emprises.includes(p.emprise) || (p.voisine && b.emprises.includes(p.voisine.emprise)));
  const seuls = [...maisons.keys()].filter((id) => !dites.has(id)).map((id): Batiment => ({ id, emprises: [id] }));
  for (const b of [...decrits, ...seuls]) {
    if (!b.emprises.some((emprise) => entiere({ emprise }))) continue;
    const siennes = b.emprises.map((id) => maisons.get(id) ?? refuser(b.id, id)), seuils = portesDe(b);
    const corps = siennes.flatMap((m) => m.corps), balcons = siennes.flatMap((m) => m.balcons);
    const desservies = desserviesParLePlan(b, siennes);
    const degres = balcons.flatMap((p) => p.volee ?? []);
    let complet = degres.length ? { ...b, passages: [...b.passages ?? [], ...degres] } : b;
    for (const maison of siennes) {
      const { emprise: e, corps: niveaux, comble } = maison;
      if (niveaux.length < 2 || desservies.has(maison)) continue;
      const { passages, manque, gondOppose } = desservir({
        base: complet, emprise: e.id, corps, balcons, portes: seuils, vitres: vitres.get(e.id) ?? [], aveugles: e.cotesAveugles ?? [], comble,
        souches: souchesDe(e.id),
        ...(comble && !niveaux[niveaux.length - 1].aCiel && tourellesAGravir(e, scene) && { tourelles: {
          attendues: tourellesAGravir(e, scene), servies: (arrivee, tremies) => desservirLesTourelles(e, scene, comble, arrivee, tremies).length,
        } }),
        voisines: avanceesDans(plansDuBati, b.emprises, e.id),
        tournante: e.batisseur?.type === 'maisonMarchande' && e.batisseur.escalier === 'tournante',
        serree: !nommees.has(e.id) && !!decoupes[e.id] && foyerPartage(niveaux.filter((c) => !c.comble && !c.aCiel), decoupes[e.id]) !== undefined,
      });
      complet = { ...complet, passages: [...complet.passages ?? [], ...passages] };
      if (gondOppose?.gondADroite) delete gondOppose.gondADroite;
      else if (gondOppose) gondOppose.gondADroite = true;
      if (manque.length) sansAcces.push({ emprise: e.id, niveaux: manque });
    }
    // D'une maison d'un seul niveau, il suffit d'une porte.
    if (!complet.passages?.length && !complet.pieces?.length && (corps.length > 1 || !seuils.length)) continue;
    let plan = planDuBatiment(complet, corps, seuils, balcons);
    const decoupe = nommees.has(b.emprises[0]) ? undefined : decoupes[b.emprises[0]], siennesDuRez = seuils.filter((p) => b.emprises.includes(p.emprise));
    if (decoupe) {
      const genes = { vitres: vitres.get(b.emprises[0]) ?? [], souches: [...souchesDe(b.emprises[0]), ...poses.filter((f) => dansUn(f, corps.map((c) => c.contour)))] }, dUnTenant = { complet, plan };
      for (const tirage of [...DECOUPES_D_OFFICE, undefined]) {
        const dit = dedansDOffice(dUnTenant.complet, dUnTenant.plan, decoupe, genes, tirage);
        if (!dit) continue;
        complet = dit;
        const coupe = planOuRien(() => planDuBatiment(complet, corps, seuils, balcons));
        if (!coupe) continue;
        const pendues = siennesDuRez.map((p) => ({ ...p }));
        pendreLesPortesDuRez(coupe, pendues);
        if (!seParcourtSansGene(coupe, battantsOuverts([...seuils.filter((p) => !siennesDuRez.includes(p)), ...pendues, ...portesDuDedans(coupe, b.emprises[0])]))) continue;
        plan = coupe;
        break;
      }
    }
    if (complet.pieces?.length) pendreLesPortesDuRez(plan, siennesDuRez);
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
