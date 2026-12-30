/** Les meubles des niveaux vides d'une maison tracée dans l'Atelier des villes, tirés du train de vie de ses habitants. PUR. MyEdO/game#7949 */
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import type { Batiment } from '../../data/schemas/grammaire/batiment';
import type { DecorPose } from '../../data/schemas/grammaire/entiteDeScene';
import { aireOrientee, carreDeLaDistanceAuSegment, dansLeContour, seCoupent } from '../../geometry/contour';
import { hash32, seedStream } from '../../lib/hash';
import { combleHabitable } from '../monde/bati/combleHabitable';
import type { RepereTrace } from '../monde/bati/tracerEmprise';
import { cotesDe, passagesDuPlan, type PlancherDuPlan, plancherSous, pointDansLeContour, type Point } from '../monde/batiment/plan';
import { type Emprise } from '../monde/scene';
import { interieurDuTrace, type SecteurDuTrace } from './interieurDuTrace';
import { contourDuMeuble, hauteurDuDecor, poseAdossee, poserLeMeuble, type PoseDeMeuble } from './meublesDuTrace';
import { emptyScene } from '../monde/sceneNeuve';

type IdDeDecor = NonNullable<DecorPose['decor']>['id'];
type Usage = 'rez' | 'etage' | 'comble';
/** Un besoin d'une pièce : le décor s'y tire parmi `choix`, contre un mur ou, `auSol`, n'importe où et de tout cap. */
interface Besoin { choix: readonly string[]; auSol?: true }
interface TrainDeVie { label: string; part: number; besoins: Record<Usage, readonly Besoin[]> }

/** Les trains de vie d'une maison ; `part`, la part du sol d'une pièce que ses meubles couvrent au plus. */
export const TRAINS_DE_VIE = {
  misere: {
    label: 'Misère', part: 0.3, besoins: {
      rez: [
        { choix: ['grabat', 'couchettes-de-paille'] }, { choix: ['table-de-rebut', 'caisse-eventree'] }, { choix: ['ballots-de-hardes', 'pile-de-sacs'] }, { choix: ['escabeau-de-rebut'], auSol: true },
        { choix: ['tonneau-creve', 'baquets-de-ruelle'] }, { choix: ['tas-de-bois', 'caisse-a-claire-voie'] }, { choix: ['detritus', 'natte-rapiecee'], auSol: true },
      ],
      etage: [
        { choix: ['grabat', 'couchettes-de-paille', 'paillasse'] }, { choix: ['ballots-de-hardes', 'coffre-de-planches'] }, { choix: ['natte-rapiecee', 'paillasse'], auSol: true }, { choix: ['grabat', 'couchettes-de-paille'] },
        { choix: ['seau-sous-la-fuite', 'escabeau-de-rebut'], auSol: true }, { choix: ['table-de-rebut', 'caisse-a-claire-voie', 'etagere-de-planches'] }, { choix: ['tonneau-creve', 'caisse-eventree'] },
      ],
      comble: [{ choix: ['paillasse', 'grabat'], auSol: true }, { choix: ['ballots-de-hardes'], auSol: true }, { choix: ['seau-sous-la-fuite'], auSol: true }, { choix: ['natte-rapiecee', 'detritus'], auSol: true }],
    },
  },
  modeste: {
    label: 'Modeste', part: 0.25, besoins: {
      rez: [
        { choix: ['table', 'table-a-treteaux'], auSol: true }, { choix: ['tabouret', 'tabouret-a-trois-pieds'], auSol: true }, { choix: ['etagere', 'etagere-de-planches'] }, { choix: ['banc'] },
        { choix: ['tonneau', 'caisse'] }, { choix: ['tas-de-bois', 'sacs-de-grain'] }, { choix: ['coffre'] },
      ],
      etage: [
        { choix: ['lit-de-planches', 'lit'] }, { choix: ['coffre', 'coffre-de-planches'] }, { choix: ['tabouret', 'chaise-paillee'] }, { choix: ['natte-de-jonc'], auSol: true },
        { choix: ['armoire-de-planches', 'etagere'] }, { choix: ['lits-superposes', 'lit-de-planches'] }, { choix: ['table-a-treteaux'] },
      ],
      comble: [{ choix: ['caisse', 'caisse-a-claire-voie'], auSol: true }, { choix: ['paillasse'], auSol: true }, { choix: ['coffre'], auSol: true }, { choix: ['sacs-de-grain', 'tonneau'], auSol: true }],
    },
  },
  aise: {
    label: 'Aisance', part: 0.2, besoins: {
      rez: [
        { choix: ['table-dressee', 'table-a-balustres'], auSol: true }, { choix: ['vaisselier', 'buffet-a-la-carafe'] }, { choix: ['chaise-a-haut-dossier'] }, { choix: ['banc-a-dossier'] },
        { choix: ['coffre-sculpte', 'coffre-peint'] }, { choix: ['chaise-a-haut-dossier'] }, { choix: ['tapis-raye'], auSol: true },
      ],
      etage: [
        { choix: ['lit-double-a-colonnettes', 'lit-a-colonnettes'] }, { choix: ['armoire-a-corniche', 'bibliotheque-a-fronton'] }, { choix: ['coffre-sculpte', 'coffre-peint'] }, { choix: ['tapis-raye', 'tapis'], auSol: true },
        { choix: ['chaise-a-haut-dossier', 'tabouret-de-velours'] }, { choix: ['miroir-dore', 'table-a-balustres'] },
      ],
      comble: [{ choix: ['malles-et-draps', 'coffre'], auSol: true }, { choix: ['caisse'], auSol: true }, { choix: ['lit-de-planches'], auSol: true }],
    },
  },
} as const satisfies Record<string, TrainDeVie>;
export type TrainDeVieId = keyof typeof TRAINS_DE_VIE;

/** Le vide (m) gardé entre deux meubles, et devant une porte ou un bout d'escalier. */
const ENTRE_MEUBLES_M = 0.12, DEVANT_UN_PASSAGE_M = 0.75;
/** Le jeu (m) d'un meuble sous le toit d'un comble. */
const SOUS_LE_TOIT_M = 0.15;
/** Les places essayées pour un meuble, et les meubles d'une pièce au plus. */
const ESSAIS = 40, MEUBLES_PAR_PIECE = 9;
/** Le retrait (m) d'un meuble au sol d'une pièce sans murs à elle. */
const RETRAIT_M = 0.15;

const milieuDe = (contour: readonly Point[]): Point => ({ x: contour.reduce((s, p) => s + p.x, 0) / contour.length, y: contour.reduce((s, p) => s + p.y, 0) / contour.length });
const pres = (p: Point, contour: readonly Point[], m: number) => dansLeContour(p, contour) || cotesDe(contour).some(({ a, b }) => carreDeLaDistanceAuSegment(p, a, b) < m ** 2);
const seGenent = (p: readonly Point[], q: readonly Point[], m: number) => p.some((u) => pres(u, q, m)) || q.some((u) => pres(u, p, m))
  || cotesDe(p).some((s) => cotesDe(q).some((u) => seCoupent(s.a, s.b, u.a, u.b)));

/** Les décors qui meublent, au train de vie `train`, les niveaux sans meuble du bâtiment `b` ; `idLibre` nomme celui du type qu'on lui dit.
 *  Aucun n'ajoute de signalement au dedans. */
export function meublerLesNiveauxVides(
  emprises: readonly Emprise[], b: Batiment, secteur: SecteurDuTrace, rep: RepereTrace, cat: Catalogue, train: TrainDeVieId, idLibre: (emprise: string, prop: string) => string,
): DecorPose[] {
  const avant = interieurDuTrace(emprises, b, secteur, rep, cat);
  if (!avant.plan) throw new Error(avant.refus ?? 'Cette maison n’a pas de dedans à meubler.');
  const { plan } = avant, dits = new Set(avant.signalements), { part, besoins }: TrainDeVie = TRAINS_DE_VIE[train];
  const passages = passagesDuPlan(plan, 0).flatMap(({ chaine, cotes }) => chaine.map((p, i) => ({ p, y: cotes[i] })));
  const scene = { ...emptyScene('trace', 1, 1, cat), ...rep, emprises: [...emprises] };
  let decors: DecorPose[] = [...secteur.decors];
  const poses: DecorPose[] = [];

  /** Pose les meubles de la pièce `contour` du plancher `c`, puis retire ceux que le dedans signale, ou le dernier, tant qu'il se plaint. */
  function meubler(c: PlancherDuPlan, contour: readonly Point[], graine: number) {
    const { sol, trous } = plancherSous(plan.planchers, pointDansLeContour(contour), c.niveau)!;
    const e = emprises.find((x) => x.id === c.emprise)!, comble = c.comble && combleHabitable(e, scene), alea = seedStream(graine);
    const usage: Usage = c.comble ? 'comble' : c.niveau > 0 ? 'etage' : 'rez', liste = besoins[usage], plein = Math.abs(aireOrientee(contour)) * part;
    const seuils = passages.filter(({ y }) => Math.abs(y - sol) < 1).map(({ p }) => p), pris: Point[][] = [], siens: DecorPose[] = [];
    const xs = contour.map((p) => p.x), ys = contour.map((p) => p.y), [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    const murs = c.parois.filter(({ nature, a, b: z }) => nature !== 'gardeCorps' && pres({ x: (a.x + z.x) / 2, y: (a.y + z.y) / 2 }, contour, 0.3));
    let couvert = 0;
    const tient = (d: DecorPose, haut: number) => {
      const q = contourDuMeuble(d, rep, cat);
      return q.every((p) => dansLeContour(p, contour) && (!comble || comble.hauteurLibre(p.x, p.y) > haut + SOUS_LE_TOIT_M))
        && !murs.some(({ a, b: z, epaisseur }) => q.some((p) => carreDeLaDistanceAuSegment(p, a, z) < (epaisseur / 2) ** 2) || cotesDe(q).some((s) => seCoupent(s.a, s.b, a, z)))
        && !trous.some((t) => seGenent(t, q, ENTRE_MEUBLES_M)) && !pris.some((t) => seGenent(t, q, ENTRE_MEUBLES_M)) && !seuils.some((p) => pres(p, q, DEVANT_UN_PASSAGE_M)) ? q : undefined;
    };
    const poseAuHasard = (prop: string, auSol?: true): PoseDeMeuble | undefined => {
      if (auSol || !murs.length) {
        const p = { x: x0 + alea() * (x1 - x0), y: y0 + alea() * (y1 - y0) };
        return pres(p, contour, 0) && !cotesDe(contour).some(({ a, b: z }) => carreDeLaDistanceAuSegment(p, a, z) < RETRAIT_M ** 2)
          ? { x: p.x, z: p.y, lacet: Math.round(alea() * 72) * 5, niveau: c.niveau } : undefined;
      }
      const mur = murs[Math.floor(alea() * murs.length)], t = alea(), m = milieuDe(contour);
      const p = { x: mur.a.x + (mur.b.x - mur.a.x) * t, y: mur.a.y + (mur.b.y - mur.a.y) * t }, l = Math.hypot(m.x - p.x, m.y - p.y) || 1;
      return poseAdossee(prop, { x: p.x + (m.x - p.x) / l * 0.3, z: p.y + (m.y - p.y) / l * 0.3 }, c.niveau, { ...mur, contour }, Infinity, cat);
    };
    for (let i = 0; i < 2 * liste.length && siens.length < MEUBLES_PAR_PIECE && couvert < plein; i++) {
      const { choix, auSol } = liste[i % liste.length], prop = choix[Math.floor(alea() * choix.length)] as IdDeDecor, haut = hauteurDuDecor(prop, cat);
      for (let n = 0; n < ESSAIS; n++) {
        const vers = poseAuHasard(prop, auSol);
        if (!vers) continue;
        const d = poserLeMeuble([], 'essai', prop, vers, rep, cat)[0], q = tient(d, haut);
        if (!q) continue;
        pris.push(q);
        couvert += Math.abs(aireOrientee(q));
        siens.push({ ...d, id: idLibre(e.id, prop) });
        break;
      }
    }
    while (siens.length) {
      const { signalements, meubles } = interieurDuTrace(emprises, b, { ...secteur, decors: [...decors, ...siens] }, rep, cat);
      if (signalements.every((s) => dits.has(s))) break;
      const fautifs = new Set(meubles.filter((q) => q.signale).map((q) => q.id)), restent = siens.filter(({ id }) => !fautifs.has(id));
      siens.splice(0, siens.length, ...(restent.length < siens.length ? restent : siens.slice(0, -1)));
    }
    decors = [...decors, ...siens];
    poses.push(...siens);
  }

  for (const c of plan.planchers) {
    if (!c.emprise || c.aCiel || c.balcon || avant.meubles.some((q) => !q.dehors && !q.enFacade && q.niveau === c.niveau && dansLeContour(milieuDe(q.contour), c.contour))) continue;
    const pieces = c.pieces.length ? c.pieces : [{ id: '', contour: c.contour }];
    for (const p of pieces) meubler(c, p.contour, hash32(train, c.emprise, c.niveau, p.id));
  }
  return poses;
}
