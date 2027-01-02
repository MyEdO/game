/** L'habillage des maisons ordinaires d'un secteur tracé dans l'Atelier des villes : le métier que dit leur nom, son enseigne, une lanterne, et ce
 *  qui se tient devant la porte. PUR. MyEdO/game#7949 */
import { type Catalogue, entreeDe } from '../../data/schemas/catalogue/catalogue';
import type { MetierDeMaison } from '../../data/schemas/grammaire/bati';
import { encombrementDHabillage, estHabillageDeMur} from '../../data/schemas/grammaire/encombrementDesAjouts';
import type { DecorPose } from '../../data/schemas/grammaire/entiteDeScene';
import { encombrementDuProp, type PropData, SOUS_LA_RAMURE_M } from '../../data/schemas/props.types';
import { carreDeLaDistanceAuSegment, dansLeContour } from '../../geometry/contour';
import { boiteDe, indexDeBoites } from '../../geometry/indexDeBoites';
import { hash32, seedStream } from '../../lib/hash';
import { memoParIdentite } from '../../lib/memoParIdentite';
import type { RepereTrace } from '../monde/bati/tracerEmprise';
import { cotesDe, type Point } from '../monde/batiment/plan';
import { type Metier, metierDuNom, METIERS } from '../monde/batiment/metiers';
import { ancreDuDecor } from '../monde/footprint';
import { RAYON_DE_L_OEIL_M } from '../monde/relief';
import { reperesDuReleve } from '../monde/reperesDuReleve';
import { type Emprise } from '../monde/scene';
import { contourDuMeuble, hauteurDuDecor, poseAdossee, poserLeMeuble } from './meublesDuTrace';
import { CELLULE, type MaisonMarchande, mursDuTrace, PAS_M } from './mursDuTrace';
import { milieuDe, seGenent } from '../monde/batiment/mobilier';

type IdDeDecor = NonNullable<DecorPose['decor']>['id'];
/** De quoi s'asseoir ou fleurir devant un logis, selon le genre de sa maison ; les taudis et les maisons naines ont leur propre train. */
const DEVANT_UN_LOGIS: Readonly<Partial<Record<MaisonMarchande['genre'], readonly string[]>>> = {
  quais: ['banc-de-rondin'],
  artisan: ['banc', 'jardiniere-de-simples'],
  place: ['banc-a-dossier', 'jardiniere-de-simples', 'plante-pot'],
  marchand: ['banc-a-dossier', 'jardiniere-de-simples', 'plante-pot'],
  bastion: ['banc'],
  villas: ['banc-de-pierre', 'jardiniere-de-simples', 'plante-pot'],
  roc: ['banc-de-pierre', 'jardiniere-de-simples'],
};
/** Ce qu'une riche maison tient de part et d'autre de sa porte, et son écart au tableau (m). */
const PAIRE_A_LA_PORTE: Readonly<Partial<Record<MaisonMarchande['genre'], IdDeDecor>>> = { villas: 'buis-en-pot' }, ECART_DE_LA_PAIRE_M = 0.75;
const auCentieme = (v: number) => Math.round(v * 100) / 100;
/** La part des maisons qui tiennent une lanterne à leur porte. */
const PART_DES_LANTERNES = 0.5;
/** L'enseigne pendue sous l'étage, ou sous l'égout d'une maison d'un seul niveau : son côté (m), l'écart de sa potence ou, dans une ruelle, de son applique, et le bas (m) sous lequel elle gênerait. */
const ENSEIGNE = { sousLEtage: 0.95, sousLEgout: 0.72, attache: 0.72, contreLeMur: 0.12, passage: 2.15 };
/** Ce qu'il faut de vide (m) : devant l'enseigne en potence, devant un objet, devant une porte habillée, entre deux objets, d'un objet à une porte. */
const RUE_SOUS_L_ENSEIGNE_M = 2.6, RUE_DEVANT_UN_OBJET_M = 1.2, RUE_D_UNE_PORTE_M = 0.9, ENTRE_OBJETS_M = 0.35, DEVANT_UNE_PORTE_M = 0.4;
/** Jusqu'où (m) de son mur un objet se tient encore devant une maison, et non sur une place. */
const DEVANT_UN_MUR_M = 2;
/** La rue : la plus large (m) entre deux façades, ce qu'elle court au moins de part et d'autre (m), le passage d'un homme (m), et les directions où ses façades se cherchent. */
const RUE = { largeM: 8, courtM: 12, passageM: 2 * RAYON_DE_L_OEIL_M, directions: 24 };

/** Une place au pied d'un mur : son côté et son abscisse (m). */
interface Place { cote: number; x: number }

/** Un secteur dont les maisons s'habillent. */
export interface SecteurHabille { emprises: readonly Emprise[]; decors: readonly DecorPose[] }

/** `secteur`, chacune de ses maisons ordinaires qui n'ont pas le métier de leur nom habillée selon lui, l'enseigne et le devant d'un autre métier ôtés : ni celles de `dites`, dont un dedans est tracé, ni les taudis, ni
 *  les maisons naines. `ville` porte les emprises et les décors des autres secteurs ; `idLibre` nomme un décor de la maison et du type dits. */
export function habillerLesMaisons<S extends SecteurHabille>(
  secteur: S, ville: SecteurHabille, dites: ReadonlySet<string>, rep: RepereTrace, cat: Catalogue, idLibre: (emprise: string, prop: string) => string,
): S {
  const enseignes = new Set(Object.values(METIERS).map(({ enseigne }) => enseigne)), aHabiller = new Set<Emprise>(), changees = new Set<string>();
  const emprises = secteur.emprises.map((e) => {
    const { batisseur: b } = e;
    if (b?.type !== 'maisonMarchande' || b.metier === metierDuNom(e.label) || !DEVANT_UN_LOGIS[b.genre] || dites.has(e.id)) return e;
    const { metier, ...nue } = b, { ajouts = [], ...murs } = e, gardes = ajouts.filter((a) => a.type !== 'enseigneSuspendue' || !enseignes.has(a.image));
    const maison = metier ? { ...murs, batisseur: nue, ...(gardes.length && { ajouts: gardes }) } : e;
    if (metier) changees.add(e.id);
    aHabiller.add(maison);
    return maison;
  });
  if (!aHabiller.size) return secteur;
  const ids = new Set([...ville.emprises, ...emprises].map((e) => e.id));
  const decors = changees.size ? secteur.decors.filter((d) => !changees.has(maisonDuDevant(d, ids) ?? '')) : secteur.decors;
  return garnir({ ...secteur, emprises, decors }, ville, aHabiller, false, rep, cat, idLibre);
}

/** Ce qu'une maison du métier `metier` et du genre `genre` tient dehors : les types admis, la pièce maîtresse d'abord, et leur nombre au plus, la paire de la porte en sus. */
const devantDe = (metier: MetierDeMaison, genre: MaisonMarchande['genre']): { admis: readonly string[]; auPlus: number } =>
  (metier === 'logis' ? { admis: DEVANT_UN_LOGIS[genre]!, auPlus: 1 } : { admis: METIERS[metier].devant, auPlus: 2 });
/** Les décors que l'habillage pose devant les maisons. */
const DEVANTS: ReadonlySet<string> = new Set([...Object.values(METIERS).flatMap((m) => m.devant), ...Object.values(DEVANT_UN_LOGIS).flat(), ...Object.values(PAIRE_A_LA_PORTE)]);
const alAir = (d: DecorPose) => 'pos' in d && !d.z;
/** L'id de la maison, parmi `ids`, devant laquelle l'habillage a posé le décor `d` : celle dont il porte le nom, au plus long des homonymes. */
function maisonDuDevant(d: DecorPose, ids: { has(id: string): boolean }): string | undefined {
  if (!alAir(d) || !DEVANTS.has(d.decor?.id ?? '')) return undefined;
  for (let i = d.id.lastIndexOf('-'); i > 0; i = d.id.lastIndexOf('-', i - 1)) if (ids.has(d.id.slice(0, i))) return d.id.slice(0, i);
  return undefined;
}

/** `secteur`, le devant de sa maison `id` refait : ce que l'habillage y avait posé cède la place à ce que son métier tient dehors, sa pièce maîtresse d'abord. */
export function refaireLeDevant<S extends SecteurHabille>(
  secteur: S, ville: SecteurHabille, id: string, rep: RepereTrace, cat: Catalogue, idLibre: (emprise: string, prop: string) => string,
): S {
  const maison = secteur.emprises.find((e) => e.id === id);
  if (maison?.batisseur?.type !== 'maisonMarchande' || !maison.batisseur.metier || !DEVANT_UN_LOGIS[maison.batisseur.genre]) return secteur;
  const ids = new Set([...ville.emprises, ...secteur.emprises].map((e) => e.id));
  return garnir({ ...secteur, decors: secteur.decors.filter((d) => maisonDuDevant(d, ids) !== id) }, ville, new Set([maison]), true, rep, cat, idLibre);
}

/** Les décors de `secteur` au pied d'une maison habillée, et nommés d'après elle, que rien n'y justifie : d'un type que ni son métier ni, pour un logis, son genre n'admet, ou en trop,
 *  la pièce maîtresse du métier gardée d'abord, puis l'ordre du secteur. `ville` porte les emprises des autres secteurs. */
export function decorsSansRaison(secteur: SecteurHabille, ville: Pick<SecteurHabille, 'emprises'>, rep: RepereTrace, cat: Catalogue): DecorPose[] {
  const { enReleve } = reperesDuReleve(rep), emprises = [...ville.emprises, ...secteur.emprises], parId = new Map(emprises.map((e) => [e.id, e]));
  const nommes = secteur.decors.flatMap((d) => {
    const maison = parId.get(maisonDuDevant(d, parId) ?? ''), b = maison?.batisseur;
    if (!maison || b?.type !== 'maisonMarchande' || !b.metier || !DEVANT_UN_LOGIS[b.genre] || d.sur || d.sureleveM || !DEVANTS.has(d.id.slice(maison.id.length + 1).replace(/-\d+$/, ''))) return [];
    const pied = contourDuMeuble(d, rep, cat);
    return seGenent(maison.contour.map(enReleve), pied, DEVANT_UN_MUR_M) ? [{ d, maison, metier: b.metier, genre: b.genre, milieu: milieuDe(pied) }] : [];
  });
  if (!nommes.length) return [];
  const zone = boiteDe(nommes.map((n) => n.milieu)), contours = emprises.filter((e) => e.batisseur?.type !== 'cloture').map((e) => e.contour.map(enReleve));
  const batis = indexDeBoites(contours.map((c) => [boiteDe(c), c] as const).filter(([b]) => b.x0 <= zone.x1 && b.x1 >= zone.x0 && b.y0 <= zone.y1 && b.y1 >= zone.y0), CELLULE);
  const parMaison = new Map<Emprise, typeof nommes>(), sansRaison = new Set<DecorPose>();
  for (const n of nommes) if (!batis(n.milieu, n.milieu, (c) => dansLeContour(n.milieu, c))) parMaison.set(n.maison, [...parMaison.get(n.maison) ?? [], n]);
  for (const devant of parMaison.values()) {
    const [{ metier, genre }] = devant, { admis, auPlus } = devantDe(metier, genre), type = (n: typeof devant[number]) => n.d.decor!.id;
    const gardes = devant.filter((n) => type(n) !== PAIRE_A_LA_PORTE[genre] && admis.includes(type(n)));
    const maitresse = metier === 'logis' ? undefined : gardes.find((n) => type(n) === admis[0]);
    const tenus = new Set([...(maitresse ? [maitresse] : []), ...gardes.filter((n) => n !== maitresse)].slice(0, auPlus));
    for (const n of devant) if (type(n) !== PAIRE_A_LA_PORTE[genre] && !tenus.has(n)) sansRaison.add(n.d);
  }
  return secteur.decors.filter((d) => sansRaison.has(d));
}

/** Les objets de tous les métiers, dehors comme à l'atelier ; ni une plante, ni un siège public n'en est un. */
const objetsDeMetier = memoParIdentite((cat: Catalogue): ReadonlySet<string> => new Set(Object.values(METIERS).flatMap((m) => [...m.devant, ...m.dedans ?? []]).filter((id) => { const p = entreeDe('props', id, cat); return p && !p.vegetal && !(p.places?.length && p.places.every((q) => q.usage === 'asseoir')); })));
/** Un arbre, à la place où il pousse. */
const estUnArbre = (p: PropData) => !!p.vegetal && encombrementDuProp(p).haut > SOUS_LA_RAMURE_M;
/** Ceux des `decors` du dehors que rien ne justifie dans une rue de `emprises` : `loin`, un objet de métier au-delà du devant de tout mur ; `travers`, ce qui a un corps et ne laisse à un homme aucun côté où passer, `resteM` au plus large.
 *  Une rue court entre deux façades : une place, un quai ou un pré est plus large, une cour se ferme. */
export function decorsGenantLaRue(decors: readonly DecorPose[], emprises: readonly Emprise[], rep: RepereTrace, cat: Catalogue): { decor: DecorPose; faute: 'loin' | 'travers'; resteM: number }[] {
  const { enReleve } = reperesDuReleve(rep), contours = emprises.filter((e) => e.batisseur?.type !== 'cloture').map((e) => e.contour.map(enReleve));
  const batis = indexDeBoites(contours.map((c) => [boiteDe(c), c] as const), CELLULE), metier = objetsDeMetier(cat);
  const murs = indexDeBoites(contours.flatMap((c) => cotesDe(c)).map((m) => [boiteDe([m.a, m.b]), m] as const), CELLULE);
  /** Jusqu'où (m) l'on va de `p` vers `u` avant l'une des `facades`, `courtM` au plus. */
  const jusquAuMur = (p: Point, u: Point, facades: readonly { a: Point; b: Point }[]) => facades.reduce((loin, { a, b }) => {
    const v = { x: b.x - a.x, y: b.y - a.y }, det = v.x * u.y - v.y * u.x, d = { x: a.x - p.x, y: a.y - p.y };
    const t = (v.x * d.y - v.y * d.x) / det, s = (u.x * d.y - u.y * d.x) / det;
    return det && t >= 0 && s >= 0 && s <= 1 ? Math.min(loin, t) : loin;
  }, RUE.courtM);
  return decors.flatMap((d): { decor: DecorPose; faute: 'loin' | 'travers'; resteM: number }[] => {
    const prop = entreeDe('props', d.decor?.id, cat);
    if (!alAir(d) || d.sur || d.sureleveM || !prop || !(prop.solid || metier.has(prop.id)) || estUnArbre(prop)) return [];
    const ancre = enReleve(ancreDuDecor(d, rep.metresPerTile, cat));
    if (batis(ancre, ancre, (c) => dansLeContour(ancre, c))) return [];
    const pied = contourDuMeuble(d, rep, cat), o = milieuDe(pied), autour = boiteDe([o], RUE.courtM), facades: { a: Point; b: Point }[] = [];
    murs({ x: autour.x0, y: autour.y0 }, { x: autour.x1, y: autour.y1 }, (m) => { facades.push(m); return false; });
    if (!facades.length) return [];
    const sens = Array.from({ length: RUE.directions }, (_, i) => {
      const angle = Math.PI * i / RUE.directions, u = { x: Math.cos(angle), y: Math.sin(angle) }, v = { x: -u.x, y: -u.y }, le = pied.map((p) => (p.x - o.x) * u.x + (p.y - o.y) * u.y);
      const [avant, apres] = [jusquAuMur(o, u, facades), jusquAuMur(o, v, facades)];
      return { large: avant + apres, court: Math.min(avant, apres) >= RUE.courtM, avant: avant - Math.max(...le), apres: apres + Math.min(...le) };
    });
    const moindre = sens.reduce((i, s, j) => (s.large < sens[i].large ? j : i), 0), travers = sens[moindre];
    const resteM = Math.max(travers.avant, travers.apres);
    if (travers.large > RUE.largeM || travers.large < RUE.passageM) return [];
    if (prop.solid && resteM < RUE.passageM) return [{ decor: d, faute: 'travers', resteM }];
    const contreUnMur = facades.some(({ a, b }) => pied.some((p) => carreDeLaDistanceAuSegment(p, a, b) < DEVANT_UN_MUR_M ** 2));
    return !contreUnMur && metier.has(d.decor!.id) && sens[(moindre + RUE.directions / 2) % RUE.directions].court ? [{ decor: d, faute: 'loin', resteM }] : [];
  });
}

/** `secteur`, ses maisons `aHabiller` habillées selon le métier de leur nom ; `refait`, selon celui qu'elles ont, et leur devant seul. */
function garnir<S extends SecteurHabille>(
  secteur: S, ville: SecteurHabille, aHabiller: ReadonlySet<Emprise>, refait: boolean, rep: RepereTrace, cat: Catalogue, idLibre: (emprise: string, prop: string) => string,
): S {
  if (!aHabiller.size) return secteur;
  const { enScene } = reperesDuReleve(rep), { portes, degage, de } = mursDuTrace(secteur.emprises, ville.emprises, rep, cat);
  const seuils = indexDeBoites(portes.map((p) => [boiteDe([enScene({ x: p.x, y: p.z })]), p] as const), CELLULE);
  const voisins = indexDeBoites([...ville.decors, ...secteur.decors].filter(alAir).map((d) => [boiteDe([d.pos], 1), d] as const), CELLULE);
  const contours = new Map<DecorPose, Point[]>(), contourDe = (d: DecorPose) => contours.get(d) ?? contours.set(d, contourDuMeuble(d, rep, cat)).get(d)!;
  const poses: DecorPose[] = [];

  function habiller(e: Emprise, maison: MaisonMarchande): Emprise {
    const metier = refait ? maison.metier! : metierDuNom(e.label), alea = seedStream(hash32('habillage', e.id)), { murs, ajouts, abscisse, jours, portes: siennes, accrocher } = de(e, maison);
    const { enseigne }: Partial<Metier> = metier === 'logis' ? {} : METIERS[metier], { admis, auPlus } = devantDe(metier, maison.genre), tientDehors = refait || !maison.metier;
    const melange = <T,>(liste: readonly T[]) => liste.map((v) => [alea(), v] as const).sort(([a], [b]) => a - b).map(([, v]) => v);
    const surLaRue = siennes.filter((p) => degage(e, murs[p.cote], p.a, RUE_D_UNE_PORTE_M)).sort((p, q) => murs[q.cote].longueur - murs[p.cote].longueur);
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

    const combien = refait ? auPlus : tientDehors ? auPlus - Math.floor(alea() * 2) : 0, cotes = [...new Set(surLaRue.map((p) => p.cote))];
    const poserDevant = (prop: IdDeDecor, places: readonly Place[]) => {
      const haut = hauteurDuDecor(prop, cat);
      const essayer = ({ cote, x }: Place) => {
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
      if (places.some((p) => (d = essayer(p)))) poses.push({ ...d!, id: idLibre(e.id, prop) });
      return !!d;
    };
    const paire = PAIRE_A_LA_PORTE[maison.genre];
    if (tientDehors && paire) for (const p of surLaRue) for (const s of [-1, 1]) poserDevant(paire, [{ cote: p.cote, x: p.a + s * (p.largeur / 2 + ECART_DE_LA_PAIRE_M) }]);
    let dehors = 0;
    for (const prop of (refait && metier !== 'logis' ? admis : melange(admis)) as IdDeDecor[]) {
      if (dehors >= combien) break;
      const places = cotes.flatMap((cote) => { const l = murs[cote].longueur; return melange(Array.from({ length: Math.floor(l / PAS_M) }, (_, i) => ({ cote, x: -l / 2 + (i + 0.5) * PAS_M }))); });
      if (poserDevant(prop, places)) dehors++;
    }
    return { ...e, batisseur: { ...maison, metier }, ...(ajouts.length && { ajouts }) };
  }

  const emprises = secteur.emprises.map((e) => (aHabiller.has(e) ? habiller(e, e.batisseur as MaisonMarchande) : e));
  return { ...secteur, emprises, decors: [...secteur.decors, ...poses] };
}
