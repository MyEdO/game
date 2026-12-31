/** Le dedans d'une maison tracée dans l'Atelier des villes : le plan que lisent la 3D et la marche, et ce qui y cloche. MyEdO/game#7260 */
import { entreeDe, type Catalogue } from '../../data/schemas/catalogue/catalogue';
import { parserSousCatalogue } from '../../data/schemas/catalogue/references';
import { batimentSchema, type Batiment } from '../../data/schemas/grammaire/batiment';
import type { ModeleDApplique } from '../../data/schemas/grammaire/bati';
import type { DecorPose } from '../../data/schemas/grammaire/entiteDeScene';
import { carreDeLaDistanceAuSegment, dansLeContour } from '../../geometry/contour';
import { boiteDe } from '../../geometry/indexDeBoites';
import { t } from '../../i18n';
import { ajoutsAvales } from './ajoutsAvales';
import { libellesDesAjouts } from './formulaireDEmprise';
import { contourDuMeuble, surelevationAuMur, surelevationMaximale } from './meublesDuTrace';
import { type BatiDUnMorceau, releverLeBati } from '../monde/bati/atelierDuMonde';
import { battantsOuverts } from '../monde/bati/charniere';
import { sApprochent } from '../monde/bati/morceaux';
import { ECART_MITOYEN_M } from '../monde/bati/portesDuBati';
import type { Vitre } from '../monde/bati/vitres';
import type { RepereTrace } from '../monde/bati/tracerEmprise';
import { type Emprise } from '../monde/scene';
import { ancreDuDecor } from '../monde/footprint';
import { memoByRefDeps } from '../monde/sceneMemo';
import { reperesDuReleve } from '../monde/reperesDuReleve';
import { EYE_H } from '../monde/relief';
import { contourAuNiveau } from '../monde/volume/partsDesCases';
import { decorsDuBati, obstaclesDesDecors } from '../monde/volume/passagesDuCorps';
import { signalementsDesMeubles } from '../monde/batiment/meubles';
import { PlanRefuse, type PlanDuBatiment } from '../monde/batiment/plan';
import { maisonsVoisines, signalementsDuBatiment } from '../monde/batiment/verifications';
import { emptyScene } from '../monde/sceneNeuve';

/** Jusqu'où (m) une emprise voisine compte : ses murs bouchent portes et fenêtres. */
const VOISINAGE_M = 4;
/** Jusqu'où (m) un meuble de la rue se hausse, sur l'estacade ou la terrasse qui le porte. */
const HAUSSE_DE_LA_RUE_M = 6;

export interface InterieurDuTrace {
  /** Absent d'une maison d'un seul niveau que rien ne décrit, ou refusée. */
  plan?: PlanDuBatiment;
  /** Le bâtiment et ses volées calculées. */
  batiment?: Batiment;
  /** Ce qui empêche de bâtir le plan, dont la première faute du bâtiment à son schéma. */
  refus?: string;
  /** Lus à la première demande : le parcours de tout le bâtiment les établit. */
  readonly signalements: string[];
  /** Les conduits de cheminée qui la traversent et ses vitres, en mètres du relevé. */
  conduits?: BatiDUnMorceau['conduits'];
  vitres?: Vitre[];
  /** Les meubles que ses murs tiennent, à tout niveau, et ceux de la rue autour d'elle ou dont elle est la maison la plus proche du secteur, leur contour au relevé, ce qui les signale, et jusqu'où se hausse celui qu'un mur porte, dehors ou dedans. */
  meubles: { id: string; nom: string; niveau: number; contour: { x: number; y: number }[]; signale: boolean; enFacade: boolean; dehors: boolean; surelevationMaxM?: number }[];
}

/** Le bâti relevé d'un bâtiment : un meuble qui ne touche ni au sol ni au feu le laisse tel quel. */
const releves = memoByRefDeps<Batiment, BatiDUnMorceau>();

const boite = (emprises: readonly Emprise[], mpc: number) => boiteDe(emprises.flatMap((e) => contourAuNiveau(e, 0, mpc)));

/** Une ligne par maison de `voisines` qui avale des ajouts de la façade de `e`. */
function ajoutsChezLeVoisin(e: Emprise, voisines: readonly Emprise[], rep: RepereTrace, cat: Catalogue): string[] {
  const perdus = new Map<Emprise, string[]>(), libelles = libellesDesAjouts(cat);
  for (const { rang, voisin } of ajoutsAvales(voisines, rep)(e)) perdus.set(voisin, [...perdus.get(voisin) ?? [], `${libelles.get(e.ajouts![rang].type)} n° ${rang + 1}`]);
  return [...perdus].map(([v, rangs]) => t('bati.signalement.ajouts-chez-le-voisin', { voisin: v.label || v.id, rangs: rangs.join(', ') }));
}

/** Les ajouts pendus ou cloués à une façade, qui ne changent ni les portes, ni les fenêtres, ni les murs d'une maison. */
const PENDUS: ReadonlySet<NonNullable<Emprise['ajouts']>[number]['type']> = new Set(['mascaron', 'etai', 'traverse', 'lanterne', 'enseignePeinte', 'enseigneSuspendue', 'banniereMurale', 'applique', 'abri', 'portique', 'cabane', 'echafaudage']);
/** Les appliques qui percent le mur ou une vitre. */
const PERCANTES: ReadonlySet<ModeleDApplique> = new Set(['trou', 'vitreBrisee']);
/** Vrai si `apres` ne diffère d'`avant` que par ses ajouts pendus : son dedans reste celui d'`avant`, à ses signalements près. */
export function memeDedans(avant: Emprise, apres: Emprise): boolean {
  const lu = (e: Emprise) => JSON.stringify({ ...e, ajouts: e.ajouts?.filter((a) => !PENDUS.has(a.type) || (a.type === 'applique' && PERCANTES.has(a.modele))) ?? [] });
  return avant === apres || lu(avant) === lu(apres);
}

/** Le secteur d'un bâtiment du tracé. */
export interface SecteurDuTrace { emprises: readonly Emprise[]; decors: readonly DecorPose[] }

/** Le dedans du bâtiment `b` du secteur `secteur`, parmi les emprises `emprises` du tracé. */
export function interieurDuTrace(emprises: readonly Emprise[], b: Batiment, { emprises: fratrie, decors }: SecteurDuTrace, rep: RepereTrace, cat: Catalogue): InterieurDuTrace {
  const lecture = parserSousCatalogue(batimentSchema, b, cat);
  if (!lecture.success) return { refus: lecture.error.issues[0].message, signalements: [], meubles: [] };
  const { enScene } = reperesDuReleve(rep);
  /** Les caves, qui sortent parfois de sous la maison, en cases. */
  const caves = (lecture.data.pieces ?? []).filter((p) => p.niveau < 0).map((p) => p.contour.map(({ x, z }) => enScene({ x, y: z })));
  const siennes = emprises.filter((e) => b.emprises.includes(e.id)), ici = boiteDe([...siennes.flatMap((e) => contourAuNiveau(e, 0, rep.metresPerTile)), ...caves.flat()]), marge = VOISINAGE_M / rep.metresPerTile;
  const pres = (l: ReturnType<typeof boite>, jusqua: number) => emprises.filter((e) => {
    const { x0, x1, y0, y1 } = boite([e], rep.metresPerTile);
    return x0 < l.x1 + jusqua && x1 > l.x0 - jusqua && y0 < l.y1 + jusqua && y1 > l.y0 - jusqua;
  });
  const approchees = pres(ici, marge), jour = ECART_MITOYEN_M / rep.metresPerTile;
  /** Une maison enclavée s'ouvre chez sa mitoyenne : ce qui touche une mitoyenne compte, et ce qui l'approche ferme ses cours. */
  const autourDe = (jusqua: number) => new Set(approchees.filter((e) => siennes.some((s) => sApprochent(e.contour, s.contour, jour))).flatMap((e) => pres(boite([e], rep.metresPerTile), jusqua)));
  const touchees = autourDe(jour), voisines = emprises.filter((e) => approchees.includes(e) || touchees.has(e));
  const cours = [...autourDe(marge)].filter((e) => !voisines.includes(e)).map((e) => contourAuNiveau(e, 0, rep.metresPerTile));
  const auCarre = (p: DecorPose['pos'], e: Emprise) => Math.min(...e.contour.map((q, i) => carreDeLaDistanceAuSegment(p, q, e.contour[(i + 1) % e.contour.length])));
  /** Vrai d'un décor de la rue dont la maison du secteur la plus proche est celle-ci. */
  const luiRevient = (d: DecorPose, p: DecorPose['pos']) => {
    if (d.z) return false;
    const sien = Math.min(...siennes.map((e) => auCarre(p, e)));
    return fratrie.every((e) => e.batisseur?.type === 'cloture' || b.emprises.includes(e.id) || auCarre(p, e) >= sien);
  };
  const chezLesAutres = voisines.filter((e) => e.batisseur && !b.emprises.includes(e.id)).map((e) => contourAuNiveau(e, 0, rep.metresPerTile));
  /** La maison d'un autre secteur où loge le décor `d` de la rue, que la plus proche du sien rend. */
  const logisDe = (d: DecorPose, ancre: DecorPose['pos']) => luiRevient(d, ancre) ? emprises.find((e) => e.batisseur && !fratrie.includes(e) && dansLeContour(ancre, contourAuNiveau(e, 0, rep.metresPerTile))) : undefined;
  const poses = decors.flatMap((d) => {
    const ancre = ancreDuDecor(d, rep.metresPerTile, cat);
    if ((d.z ?? 0) >= 0 && chezLesAutres.some((c) => dansLeContour(ancre, c)) && !siennes.some((e) => dansLeContour(ancre, contourAuNiveau(e, d.z ?? 0, rep.metresPerTile))) && !logisDe(d, ancre)) return [];
    const enRue = siennes.map((e) => surelevationMaximale(d, e, rep, cat)).find((v) => v !== undefined);
    return enRue !== undefined || (ancre.x > ici.x0 - marge && ancre.x < ici.x1 + marge && ancre.y > ici.y0 - marge && ancre.y < ici.y1 + marge) || luiRevient(d, ancre)
      ? [{ d, ancre, enRue }] : [];
  });
  const scene = { ...emptyScene('trace', 1, 1, cat), ...rep, emprises: voisines, batiments: [b], entities: poses.map(({ d }) => d) };
  const nom = (d?: DecorPose) => entreeDe('props', d?.decor?.id, cat)?.label ?? d!.id;
  try {
    const { auSol, ...autres } = decorsDuBati(scene, cat), appuis = { ...autres, auSol: [...auSol, ...cours] };
    const { batiments, plans, sansAcces, conduits, portes, vitres } = releves(b, [cat, rep, JSON.stringify(appuis), ...voisines], () => releverLeBati(scene, appuis, new Set(b.emprises)));
    const obstacles = obstaclesDesDecors(scene, cat, EYE_H), sien = ({ emprise }: { emprise: string }) => b.emprises.includes(emprise);
    const fautes = signalementsDesMeubles(scene, cat, { portes: portes.filter(sien), conduits, vitres, plans }, (id) => nom(decors.find((d) => d.id === id)));
    const batiment = batiments.find((x) => x.emprises.includes(siennes[0].id)), planchers = batiment?.plan.planchers ?? [];
    const meubles = poses.flatMap(({ d, ancre, enRue }) => {
      const niveau = d.z ?? 0, contours = [...siennes.map((e) => contourAuNiveau(e, niveau, rep.metresPerTile)), ...(niveau < 0 ? caves : [])];
      const enFacade = enRue !== undefined, dehors = !enFacade && !contours.some((c) => dansLeContour(ancre, c));
      if (dehors && (niveau || (chezLesAutres.some((c) => dansLeContour(ancre, c)) && !logisDe(d, ancre)))) return [];
      return [{ id: d.id, nom: nom(d), niveau, contour: contourDuMeuble(d, rep, cat), signale: fautes.some((f) => f.decor === d.id), enFacade, dehors, surelevationMaxM: enRue ?? (dehors ? HAUSSE_DE_LA_RUE_M : surelevationAuMur(d, planchers, rep, cat)) }];
    });
    const isoles = sansAcces.filter((s) => b.emprises.includes(s.emprise)).flatMap((s) => {
      const { batisseur } = siennes.find((e) => e.id === s.emprise)!;
      return s.niveaux.map((n) => batisseur?.type === 'maisonMarchande' && n >= batisseur.floors ? t('bati.signalement.comble-sans-escalier') : t('bati.signalement.etage-sans-escalier', { niveau: n }));
    });
    const egares = poses.flatMap(({ d, ancre }) => {
      const voisin = meubles.some((m) => m.id === d.id && m.dehors) && logisDe(d, ancre);
      return voisin ? [t('bati.signalement.meuble-chez-le-voisin', { meuble: `${nom(d)} (${d.id})`, voisin: voisin.label || voisin.id })] : [];
    });
    const dits = [...siennes.flatMap((e) => ajoutsChezLeVoisin(e, voisines, rep, cat)), ...egares, ...isoles, ...fautes.map(({ dit }) => dit)];
    if (!batiment) return { signalements: dits, meubles };
    let signalements: string[] | undefined;
    return {
      plan: batiment.plan, batiment, meubles, conduits, vitres: siennes.flatMap((e) => vitres.get(e.id) ?? []),
      get signalements() { return signalements ??= [...dits, ...signalementsDuBatiment(batiment, batiment.plan, [
        ...battantsOuverts(portes).map((o) => ({ ...o, nom: t('bati.signalement.la-porte') })), ...conduits.map((o) => ({ ...o, nom: t('bati.signalement.le-conduit') })),
        ...obstacles.map((o) => ({ ...o, nom: `${nom(decors.find((d) => d.id === o.decor))} (${o.decor})` })), ...maisonsVoisines(scene, b, portes),
      ])]; },
    };
  } catch (e) {
    if (e instanceof PlanRefuse) return { refus: e.message, signalements: [], meubles: [] };
    throw e;
  }
}
