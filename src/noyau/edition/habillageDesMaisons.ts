/** L'habillage des maisons ordinaires d'un secteur tracé dans l'Atelier des villes : le métier que dit leur nom, son enseigne, une lanterne, et ce
 *  qui se tient devant la porte. PUR. MyEdO/game#7949 */
import { emptyScene } from '../monde/sceneNeuve';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import type { MetierDeMaison } from '../../data/schemas/grammaire/bati';
import { encombrementDHabillage, estHabillageDeMur, type HabillageDeMur, seRecouvrent } from '../../data/schemas/grammaire/encombrementDesAjouts';
import type { DecorPose } from '../../data/schemas/grammaire/entiteDeScene';
import { carreDeLaDistanceAuSegment, dansLeContour } from '../../geometry/contour';
import { boiteDe, indexDeBoites } from '../../geometry/indexDeBoites';
import { hash32, seedStream } from '../../lib/hash';
import { releverLeBati } from '../monde/bati/atelierDuMonde';
import type { RepereTrace } from '../monde/bati/tracerEmprise';
import { cotesDe, type Point } from '../monde/batiment/plan';
import { type Metier, METIERS } from '../monde/batiment/metiers';
import { reperesDuReleve } from '../monde/reperesDuReleve';
import { type Emprise } from '../monde/scene';
import { decorsDuBati } from '../monde/volume/passagesDuCorps';
import { contourDuMeuble, facadesDuTrace, hauteurDuDecor, poseAdossee, poserLeMeuble } from './meublesDuTrace';
import { seGenent } from '../monde/batiment/mobilier';

type IdDeDecor = NonNullable<DecorPose['decor']>['id'];
type MaisonMarchande = Extract<NonNullable<Emprise['batisseur']>, { type: 'maisonMarchande' }>;
/** Ce qu'un logis tient devant sa porte, selon le genre de sa maison ; les taudis et les maisons naines ont leur propre train. */
const DEVANT_UN_LOGIS: Readonly<Partial<Record<MaisonMarchande['genre'], readonly string[]>>> = {
  quais: ['banc-de-rondin', 'tonneau', 'tas-de-bois', 'rouleau-de-cordage', 'seaux-et-balai'],
  artisan: ['banc', 'tas-de-bois', 'tonneau', 'seaux-et-balai', 'jardiniere-de-simples'],
  place: ['banc-a-dossier', 'jardiniere-de-simples', 'plante-pot', 'tonneau'],
  marchand: ['banc-a-dossier', 'jardiniere-de-simples', 'caisse', 'plante-pot'],
  bastion: ['banc', 'tonneau', 'tas-de-bois', 'seaux-et-balai'],
  villas: ['banc-a-dossier', 'jardiniere-de-simples', 'plante-pot'],
  roc: ['banc-de-pierre', 'tonneau', 'jardiniere-de-simples'],
};
/** Le métier que dit le nom `nom` d'une maison, ou logis. */
export const metierDuNom = (nom = ''): MetierDeMaison => (Object.keys(METIERS) as (keyof typeof METIERS)[]).find((id) => METIERS[id].dits.test(nom)) ?? 'logis';

const auCentieme = (v: number) => Math.round(v * 100) / 100;
/** La part des maisons qui tiennent une lanterne à leur porte, et le nombre d'objets devant chacune, tiré parmi eux. */
const PART_DES_LANTERNES = 0.5, OBJETS_DEVANT = [1, 2, 2, 3] as const;
/** L'enseigne pendue sous l'étage, ou sous l'égout d'une maison d'un seul niveau : son côté (m), l'écart de sa potence ou, dans une ruelle, de son applique, et le bas (m) sous lequel elle gênerait. */
const ENSEIGNE = { sousLEtage: 0.95, sousLEgout: 0.72, attache: 0.72, contreLeMur: 0.12, passage: 2.15 };
/** Ce qu'il faut de vide (m) : devant l'enseigne en potence, devant un objet, devant une porte habillée, entre deux objets, d'un objet à une porte ; et le pas (m) dont se cherche une place. */
const RUE_SOUS_L_ENSEIGNE_M = 2.6, RUE_DEVANT_UN_OBJET_M = 1.2, RUE_D_UNE_PORTE_M = 0.9, ENTRE_OBJETS_M = 0.35, DEVANT_UNE_PORTE_M = 0.4, PAS_M = 0.3;
/** Le côté (cases) d'une cellule où se rangent les maisons, les décors et les portes. */
const CELLULE = 8;

/** Un secteur dont les maisons s'habillent. */
export interface SecteurHabille { emprises: readonly Emprise[]; decors: readonly DecorPose[] }

/** `secteur`, chacune de ses maisons ordinaires sans métier habillée selon le sien, et celles tenues pour logis dont le nom dit un métier rendues au leur, leur devant gardé : ni celles de `dites`, dont un dedans est tracé, ni les taudis, ni
 *  les maisons naines. `ville` porte les emprises et les décors des autres secteurs ; `idLibre` nomme un décor de la maison et du type dits. */
export function habillerLesMaisons<S extends SecteurHabille>(
  secteur: S, ville: SecteurHabille, dites: ReadonlySet<string>, rep: RepereTrace, cat: Catalogue, idLibre: (emprise: string, prop: string) => string,
): S {
  const aHabiller = new Set(secteur.emprises.filter(({ id, label, batisseur: b }) => b?.type === 'maisonMarchande' && (!b.metier || (b.metier === 'logis' && metierDuNom(label) !== 'logis')) && DEVANT_UN_LOGIS[b.genre] && !dites.has(id)));
  return garnir(secteur, ville, aHabiller, false, rep, cat, idLibre);
}

/** Les décors que l'habillage pose devant les maisons. */
const DEVANTS: ReadonlySet<string> = new Set([...Object.values(METIERS).flatMap((m) => m.devant), ...Object.values(DEVANT_UN_LOGIS).flat()]);
/** Le nombre d'objets d'un devant refait. */
const OBJETS_REFAITS = 2;
const alAir = (d: DecorPose) => 'pos' in d && !d.z;

/** `secteur`, le devant de sa maison `id` refait : ce que l'habillage y avait posé cède la place à ce que son métier tient dehors, sa pièce maîtresse d'abord. */
export function refaireLeDevant<S extends SecteurHabille>(
  secteur: S, ville: SecteurHabille, id: string, rep: RepereTrace, cat: Catalogue, idLibre: (emprise: string, prop: string) => string,
): S {
  const maison = secteur.emprises.find((e) => e.id === id);
  if (maison?.batisseur?.type !== 'maisonMarchande' || !maison.batisseur.metier || !DEVANT_UN_LOGIS[maison.batisseur.genre]) return secteur;
  const homonymes = [...ville.emprises, ...secteur.emprises].filter((e) => e.id.startsWith(`${id}-`));
  const sien = (d: DecorPose) => alAir(d) && DEVANTS.has(d.decor?.id ?? '') && d.id.startsWith(`${id}-`) && !homonymes.some((e) => d.id.startsWith(`${e.id}-`));
  return garnir({ ...secteur, decors: secteur.decors.filter((d) => !sien(d)) }, ville, new Set([maison]), true, rep, cat, idLibre);
}

/** `secteur`, ses maisons `aHabiller` habillées selon le métier de leur nom ; `refait`, selon celui qu'elles ont, et leur devant seul. */
function garnir<S extends SecteurHabille>(
  secteur: S, ville: SecteurHabille, aHabiller: ReadonlySet<Emprise>, refait: boolean, rep: RepereTrace, cat: Catalogue, idLibre: (emprise: string, prop: string) => string,
): S {
  if (!aHabiller.size) return secteur;
  const { enScene } = reperesDuReleve(rep);
  const scene = { ...emptyScene('trace', 1, 1, cat), ...rep, emprises: [...secteur.emprises] };
  const { portes, vitres } = releverLeBati(scene, decorsDuBati(scene, cat), new Set());
  const maisons = indexDeBoites([...ville.emprises, ...secteur.emprises].map((e) => [boiteDe(e.contour), e] as const), CELLULE);
  const seuils = indexDeBoites(portes.map((p) => [boiteDe([enScene({ x: p.x, y: p.z })]), p] as const), CELLULE);
  const voisins = indexDeBoites([...ville.decors, ...secteur.decors].filter(alAir).map((d) => [boiteDe([d.pos], 1), d] as const), CELLULE);
  const contours = new Map<DecorPose, Point[]>(), contourDe = (d: DecorPose) => contours.get(d) ?? contours.set(d, contourDuMeuble(d, rep, cat)).get(d)!;
  const poses: DecorPose[] = [];

  /** Vrai si rien de bâti hors de `e` ne tient à moins de `loin` mètres devant l'abscisse `x` du mur `mur`. */
  const degage = (e: Emprise, mur: ReturnType<typeof facadesDuTrace>[number], x: number, loin: number) => {
    for (let d = PAS_M; d <= loin + 1e-6; d += PAS_M) {
      const p = enScene({ x: mur.x + mur.nz * x + mur.nx * d, y: mur.z - mur.nx * x + mur.nz * d });
      if (maisons(p, p, (v) => v.id !== e.id && dansLeContour(p, v.contour))) return false;
    }
    return true;
  };

  function habiller(e: Emprise, maison: MaisonMarchande): Emprise {
    const metier = refait ? maison.metier! : metierDuNom(e.label), alea = seedStream(hash32('habillage', e.id)), murs = facadesDuTrace(e, rep, 0), ajouts = [...e.ajouts ?? []];
    const { enseigne, devant = [] }: Partial<Metier> = metier === 'logis' ? {} : METIERS[metier];
    const melange = <T,>(liste: readonly T[]) => liste.map((v) => [alea(), v] as const).sort(([a], [b]) => a - b).map(([, v]) => v);
    /** L'abscisse du point `p` du relevé sur le côté `cote`. */
    const abscisse = (cote: number, p: Point) => (p.x - murs[cote].x) * murs[cote].nz - (p.y - murs[cote].z) * murs[cote].nx;
    const surLaRue = portes.filter((p) => p.emprise === e.id && murs[p.cote]?.longueur).map((p) => ({ ...p, a: abscisse(p.cote, { x: p.x, y: p.z }) }))
      .filter((p) => degage(e, murs[p.cote], p.a, RUE_D_UNE_PORTE_M)).sort((p, q) => murs[q.cote].longueur - murs[p.cote].longueur);
    const jours = (vitres.get(e.id) ?? []).flatMap(({ a, b, bas, haut }) => murs.flatMap((m, cote) => (
      Math.abs((a.x - m.x) * m.nx + (a.y - m.z) * m.nz) < PAS_M && Math.abs((b.x - m.x) * m.nx + (b.y - m.z) * m.nz) < PAS_M && m.longueur
        ? [{ cote, de: Math.min(abscisse(cote, a), abscisse(cote, b)), a: Math.max(abscisse(cote, a), abscisse(cote, b)), bas, haut }] : [])));
    /** Pose l'habillage `a` s'il tient sur son mur sans rien recouvrir. */
    const accrocher = (a: HabillageDeMur) => {
      const { bas, haut, demi, decalage = 0 } = encombrementDHabillage(a, maison), x = a.x + decalage;
      if (Math.abs(x) + demi > murs[a.cote!].longueur / 2 || bas < 0 || haut > maison.h || ajouts.some((b) => estHabillageDeMur(b) && seRecouvrent(a, b, maison))
        || jours.some((j) => j.cote === a.cote && j.de < x + demi && j.a > x - demi && j.bas < haut && j.haut > bas)) return false;
      ajouts.push(a);
      return true;
    };
    const deuxCotes = (p: typeof surLaRue[number], ecart: number) => melange([-1, 1]).map((s) => p.a + s * (p.largeur / 2 + ecart));

    if (!refait && enseigne && !ajouts.some((a) => a.type === 'enseigneSuspendue' || a.type === 'enseignePeinte')) {
      const cote = maison.floors > 1 ? ENSEIGNE.sousLEtage : ENSEIGNE.sousLEgout, y = maison.floors > 1 ? maison.story + 0.45 : maison.h - 1.5 * cote;
      const essais = surLaRue.flatMap((p) => [0, 1, 2, 3, 4].flatMap((k) => deuxCotes(p, 0.6 + 0.35 * k).map((x) => ({ p, x }))));
      const pendre = (montage: 'potence' | 'applique', z: number) => y >= ENSEIGNE.passage && essais.some(({ p, x }) => (montage === 'applique' || degage(e, murs[p.cote], x, RUE_SOUS_L_ENSEIGNE_M))
        && accrocher({ type: 'enseigneSuspendue', image: enseigne, montage, cote: p.cote, x: auCentieme(x), y: auCentieme(y), z, w: cote, h: cote }));
      if (!pendre('potence', ENSEIGNE.attache)) pendre('applique', ENSEIGNE.contreLeMur);
    }
    if (!maison.metier && alea() < PART_DES_LANTERNES && !ajouts.some((a) => a.type === 'lanterne')) {
      const modele = alea() < 0.5 ? 'cage' as const : 'falot' as const, y = Math.min(2.05, maison.story - 0.85, maison.h - 0.85);
      surLaRue.some((p) => deuxCotes(p, 0.55).some((x) => accrocher({ type: 'lanterne', modele, cote: p.cote, x: auCentieme(x), y: auCentieme(y), z: 0.12 })));
    }

    const combien = refait ? OBJETS_REFAITS : maison.metier ? 0 : OBJETS_DEVANT[Math.floor(alea() * OBJETS_DEVANT.length)], cotes = [...new Set(surLaRue.map((p) => p.cote))];
    let dehors = 0;
    for (const prop of [...(refait ? devant : melange(devant)), ...melange(DEVANT_UN_LOGIS[maison.genre]!)] as IdDeDecor[]) {
      if (dehors >= combien) break;
      const haut = hauteurDuDecor(prop, cat);
      const places = cotes.flatMap((cote) => { const l = murs[cote].longueur; return melange(Array.from({ length: Math.floor(l / PAS_M) }, (_, i) => ({ cote, x: -l / 2 + (i + 0.5) * PAS_M }))); });
      const tient = ({ cote, x }: typeof places[number]) => {
        const mur = murs[cote], pied = { x: mur.x + mur.nz * x + mur.nx * PAS_M, z: mur.z - mur.nx * x + mur.nz * PAS_M };
        const [d] = poserLeMeuble([], 'essai', prop, poseAdossee(prop, pied, 0, mur, Infinity, cat), rep, cat), q = contourDuMeuble(d, rep, cat);
        const xs = q.map((p) => abscisse(cote, p)), g = Math.min(...xs), r = Math.max(...xs), loin = Math.max(...q.map((p) => (p.x - mur.x) * mur.nx + (p.y - mur.z) * mur.nz));
        if (g < -mur.longueur / 2 || r > mur.longueur / 2) return undefined;
        if (jours.some((j) => j.cote === cote && j.de < r && j.a > g && j.bas < haut)) return undefined;
        if (ajouts.some((a) => { if (!estHabillageDeMur(a) || a.cote !== cote) return false; const b = encombrementDHabillage(a, maison), m = a.x + (b.decalage ?? 0); return b.bas < haut && m - b.demi < r && m + b.demi > g; })) return undefined;
        if (![g, (g + r) / 2, r].every((a) => degage(e, mur, a, loin + RUE_DEVANT_UN_OBJET_M))) return undefined;
        const boite = boiteDe(q.map(enScene), 2), [de, vers] = [{ x: boite.x0, y: boite.y0 }, { x: boite.x1, y: boite.y1 }];
        if (seuils(de, vers, (p) => dansLeContour({ x: p.x, y: p.z }, q) || cotesDe(q).some((s) => carreDeLaDistanceAuSegment({ x: p.x, y: p.z }, s.a, s.b) < (p.largeur / 2 + DEVANT_UNE_PORTE_M) ** 2))) return undefined;
        if (voisins(de, vers, (v) => seGenent(contourDe(v), q, ENTRE_OBJETS_M)) || poses.some((v) => Math.hypot(v.pos.x - d.pos.x, v.pos.y - d.pos.y) < CELLULE && seGenent(contourDe(v), q, ENTRE_OBJETS_M))) return undefined;
        return d;
      };
      let d: DecorPose | undefined;
      if (!places.some((p) => (d = tient(p)))) continue;
      poses.push({ ...d!, id: idLibre(e.id, prop) });
      dehors++;
    }
    return { ...e, batisseur: { ...maison, metier }, ...(ajouts.length && { ajouts }) };
  }

  const emprises = secteur.emprises.map((e) => (aHabiller.has(e) ? habiller(e, e.batisseur as MaisonMarchande) : e));
  return { ...secteur, emprises, decors: [...secteur.decors, ...poses] };
}
