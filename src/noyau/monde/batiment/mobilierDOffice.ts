/** Le mobilier des maisons que personne n'a décrites, calculé à l'approche de l'œil. PUR. MyEdO/game#7949 */
import { type Catalogue, entreeDe } from '../../../data/schemas/catalogue/catalogue';
import { angleDuDecor, encombrementDuProp, type PropData } from '../../../data/schemas/props.types';
import { sceneMetresPerTile } from '../../../geometry/grid';
import { type BoiteDuPlan, boiteDe, indexDeBoites } from '../../../geometry/indexDeBoites';
import { dansLeContour } from '../../../geometry/contour';
import { memoParIdentite } from '../../../lib/memoParIdentite';
import { paresseux } from '../../../lib/paresseux';
import { tableTotale } from '../../../lib/tableTotale';
import { combleHabitable } from '../bati/combleHabitable';
import type { BatiDUnMorceau } from '../bati/atelierDuMonde';
import { ancreDuDecor } from '../footprint';
import { piedDuDecor, solDuDecor } from '../poseDuDecor';
import { EYE_H } from '../relief';
import { reperesDuReleve } from '../reperesDuReleve';
import type { Scene } from '../scene';
import { aUnCorpsSolide } from '../sceneRules';
import { aire } from './decoupe';
import { type Logement, logementsDe } from './logements';
import {
  bordsOuverts,
  boutsDesPassages,
  chantierDeLaPiece,
  contourDuGabarit,
  type Gabarit,
  type Gabarits,
  type MeubleDuPlan,
  piecesAMeubler,
  placesAtteintes,
} from './mobilier';
import type { PlanDuBatiment, Point } from './plan';
import {
  type Besoin,
  estUnLogis,
  meublesDOffice,
  type Tenue,
  trainDOffice,
} from './trainsDeVie';

/** Jusqu'où (m), de part et d'autre d'une porte de la rue, aucun meuble ne se pose. */
const DEVANT_LA_PORTE_M = 0.6;

/** Le sol (m²) où une chambre ne couche qu'une personne, et la part du sol d'une tête qu'un plus serré y laisse ; les `reprises` d'un logement où quelqu'un reste debout. */
const CHAMBRE = { parTeteM2: 4, part: 0.6, reprises: 6 };
/** Où couche celui dont le logis ne tient aucun lit de son train de vie. */
const COUCHAGE_DE_PEU = ['paillasse'];
/** Le siège de celui qui n'en a pas à la table de son train de vie, ni ailleurs au logis. */
const SIEGE_D_APPOINT = 'tabouret';
/** Où travaille celui dont l'atelier ne tient aucun meuble de son métier. */
const POSTE_DE_PEU: Besoin = { choix: ['outils-muraux'] };

const gabaritDe = (prop: PropData): Gabarit => {
  const { places = [] } = prop, couche = places.filter((p) => p.usage === 'dormir').length, assises = places.filter((p) => p.usage === 'asseoir').length, postes = places.filter((p) => p.usage === 'travailler').map(({ anchor }) => ({ x: anchor.xM, y: anchor.yM }));
  return { ...encombrementDuProp(prop), ...(couche && { couche }), ...(assises && { assises }), ...(postes.length && { postes }) };
};
const gabaritsDe = (ids: readonly string[], cat: Catalogue): Gabarits => tableTotale(ids, (id): Gabarit => gabaritDe(entreeDe('props', id, cat)!));
/** Les gabarits de `meublesDOffice`. */
export const gabaritsDOffice = memoParIdentite((cat: Catalogue): Gabarits => gabaritsDe([...meublesDOffice(cat)], cat));
/** Ceux des meubles sans conduit : une maison que personne n'a décrite a déjà son âtre et sa cheminée. */
const gabaritsSansConduit = memoParIdentite((cat: Catalogue): Gabarits => gabaritsDe([...meublesDOffice(cat)].filter((id) => !entreeDe('props', id, cat)!.conduit), cat));

/** Le côté (m) d'une cellule de décors. */
const MAILLE_M = 20;
/** Un meuble et ce qu'il arrête : son contour au relevé (m) et sa hauteur. */
export interface MeubleDOffice extends MeubleDuPlan { contour: Point[]; haut: number }
/** Ce qui manque à une maison pour qu'on y vive et qu'on y travaille ; un logement parmi plusieurs y est dit par son `local`. */
export interface ManqueDeLaMaison { quoi: 'lit' | 'poste'; local?: string }
/** Une maison meublée d'office : sa place au relevé (m), et ses meubles, tirés à la première lecture, ou pièce par pièce avant elle :
 *  `avancer` en meuble une de plus, et dit si toutes le sont ; `manques`, ce qu'on n'y atteint pas, meublée de `meubles`. */
export interface MaisonDOffice { emprise: string; boite: BoiteDuPlan; avancer: () => boolean; meubles: () => readonly MeubleDOffice[]; manques: (meubles?: readonly MeubleDOffice[]) => ManqueDeLaMaison[] }

/** Vrai si `metier` tient un atelier. */
const tientAtelier = (tenue: Tenue, cat: Catalogue) => !estUnLogis(tenue, cat) && tenue.metier !== 'remise';
/** Les pièces du logement `l` parmi `pieces` : toutes, s'il est le seul des `logements`. */
const piecesDuLogement = <T extends { piece: { id: string } }>(l: Logement, logements: readonly Logement[], pieces: readonly T[]) => (logements.length < 2 ? pieces : pieces.filter(({ piece }) => l.pieces.includes(piece.id)));

/** Une maison à juger : ses `pieces`, ce qui y gêne, et combien chacun de ses `logements` `annonce` coucher, des `lits` qui y sont posés. */
interface MaisonAJuger {
  plan: PlanDuBatiment; auTravail: boolean; gabarits: Gabarits; genes: Parameters<typeof placesAtteintes>[4];
  logements: readonly Logement[]; pieces: ReturnType<typeof piecesAMeubler>; annonce: (l: Logement, lits: number) => number;
}
/** Les lits que l'un de ses logements annonce et où l'on ne parvient pas entre les meubles `presents`, et le poste de son atelier ; ce qu'elle annonce se lit sur ses `meubles`. */
function manquesDeLaMaison({ plan, auTravail, gabarits, genes, logements, pieces, annonce }: MaisonAJuger, meubles: readonly MeubleDuPlan[], presents = meubles): ManqueDeLaMaison[] {
  const jugees = pieces.map(({ plancher, piece }) => ({ piece, niveau: plancher.niveau, places: placesAtteintes(plan, plancher, piece.contour, gabarits, genes, presents) }));
  const poses = (parmi: Readonly<typeof jugees>) => meubles.filter((m) => parmi.some(({ niveau, piece }) => niveau === m.niveau && dansLeContour({ x: m.x, y: m.z }, piece.contour))).map((m) => gabarits[m.prop]);
  return [
    ...logements.flatMap((l) => {
      const siennes = piecesDuLogement(l, logements, jugees), atteints = siennes.reduce((n, { places }) => n + places.couchages, 0);
      return atteints < annonce(l, poses(siennes).reduce((n, { couche = 0 }) => n + couche, 0)) ? [{ quoi: 'lit' as const, ...(logements.length > 1 && { local: l.label }) }] : [];
    }),
    ...((auTravail || poses(jugees).some(({ postes }) => postes)) && !jugees.some(({ places }) => places.postes) ? [{ quoi: 'poste' as const }] : []),
  ];
}

/** Les maisons de `scene` que personne n'a décrites, parmi celles du `bati`. */
export function mobilierDOffice(scene: Scene, { batiments, vitres, conduits, portes }: Pick<BatiDUnMorceau, 'batiments' | 'vitres' | 'conduits' | 'portes'>, cat: Catalogue): MaisonDOffice[] {
  const decrites = new Set((scene.batiments ?? []).flatMap((b) => b.emprises)), emprises = new Map((scene.emprises ?? []).map((e) => [e.id, e])), gabarits = gabaritsSansConduit(cat);
  const parEmprise = <T extends { emprise: string }>(liste: readonly T[]) => {
    const siens = new Map<string, T[]>();
    for (const x of liste) {
      const connus = siens.get(x.emprise);
      if (connus) connus.push(x);
      else siens.set(x.emprise, [x]);
    }
    return siens;
  };
  const conduitsDe = parEmprise(conduits), portesDe = parEmprise(portes);
  return batiments.flatMap((batiment) => {
    const { emprises: [id, ...autres], plan } = batiment;
    const e = emprises.get(id), maison = e?.batisseur;
    if (!e || autres.length || decrites.has(id) || maison?.type !== 'maisonMarchande') return [];
    const faits: MeubleDOffice[] = [], auTravail = tientAtelier(maison, cat);
    const devant = () => (portesDe.get(id) ?? []).flatMap(({ x, z, nx, nz, cote, baseM = 0 }) => [-1, 0, 1].map((s) => ({ rue: cote >= 0, p: { x: x + s * nx * DEVANT_LA_PORTE_M, y: z + s * nz * DEVANT_LA_PORTE_M }, y: baseM })));
    const lu = paresseux({
      genes: () => ({ passages: [...boutsDesPassages(plan), ...devant()], vitres: vitres.get(id) ?? [], conduits: conduitsDe.get(id) ?? [], rue: devant().filter((d) => d.rue).map(({ p }) => p), hauteurLibre: combleHabitable(e, scene)?.hauteurLibre }),
      logements: () => logementsDe(batiment, maison, cat),
      /** Les pièces à meubler : toutes, hors celles que les logements partagent. */
      pieces: () => { const communes = new Set(batiment.pieces?.flatMap((p) => (p.commune ? [p.id] : []))); return piecesAMeubler(plan).filter(({ piece }) => !communes.has(piece.id)); },
    });
    let reste: (() => void)[] | undefined;
    const travaux = (): (() => void)[] => {
      /** `nus` : les meubles d'une pièce avant ce qui la garnit. */
      const train = trainDOffice(maison, (prop) => !!gabarits[prop]?.couche, cat), { genes, logements } = lu;
      const chantiers = lu.pieces.map(({ plancher, piece, graine }) => ({ plancher, piece, aire: aire(piece.contour), nus: 0, ouvert: paresseux({ chantier: () => chantierDeLaPiece(plan, plancher, piece.contour, gabarits, genes, graine('office')) }) })), appoints: (() => void)[] = [];
      return [
        ...logements.flatMap((l) => {
          const pour = piecesDuLogement(l, logements, chantiers), habitees = pour.filter(({ plancher: c }) => !c.comble && c.niveau >= 0).sort((p, q) => q.aire - p.aire), auRez = habitees.filter((p) => p.plancher.niveau === 0);
          const surRue = auRez.filter(({ piece }) => genes.rue.some((p) => dansLeContour(p, piece.contour))), ateliers = auTravail ? (surRue.length ? surRue : habitees.slice(0, 1)) : [], hors = habitees.filter((p) => !ateliers.includes(p));
          const salle = (auTravail ? auRez.find((p) => hors.includes(p)) : surRue[0]) ?? hors[0] ?? habitees[0], chambres = hors.filter((p) => p !== salle).sort((p, q) => q.plancher.niveau - p.plancher.niveau);
          const combles = pour.filter(({ plancher }) => plancher.comble), derniers = [...new Set([...(salle ? [salle] : []), ...ateliers])], toutes = [...chambres, ...combles, ...derniers], parLaSalle = [...derniers, ...chambres, ...combles];
          let etabli = false, debout = l.personnes, avant: readonly number[] = [];
          /** Couche à la suite dans chaque pièce de `groupe` sa part de ceux qui sont debout, une personne au plus pour `parTeteM2` de son sol. */
          const coucher = (groupe: typeof pour, parTeteM2: number) => groupe.map((p, i) => () => {
            const part = Math.ceil(debout * p.aire / groupe.slice(i).reduce((s, q) => s + q.aire, 0));
            if (debout > 0) debout -= p.ouvert.chantier.coucher(Math.min(debout, part, Math.max(1, Math.floor(p.aire / parTeteM2))), train.couchages);
          });
          /** Recouche tout le monde au plus serré, et garde le mieux des deux. */
          const serrer = () => {
            if (debout <= 0) return;
            const leurs = toutes.map(({ ouvert: { chantier } }, i) => chantier.meubles.slice(avant[i])), mieux = debout;
            const vider = () => { for (const [i, { ouvert: { chantier } }] of toutes.entries()) chantier.garder(avant[i]); };
            vider();
            debout = l.personnes;
            for (const { ouvert: { chantier } } of toutes) if (debout > 0) debout -= chantier.coucher(debout, train.couchages, true);
            if (debout < mieux) return;
            vider();
            for (const [i, { ouvert: { chantier } }] of toutes.entries()) chantier.reposer(leurs[i]);
            debout = mieux;
          };
          /** Donne un siège, dans la salle d'abord, à chacun de ceux qui couchent ici et n'en ont pas ; faute de sol, avant ce qui garnit les pièces. */
          appoints.push(() => {
            const sieges = [...new Set([...train.table[1].choix.filter((id) => gabarits[id]?.assises), SIEGE_D_APPOINT])], manquants = () => l.personnes - debout - pour.reduce((n, p) => n + p.ouvert.chantier.assises(), 0);
            const completer = () => { for (const { ouvert: { chantier } } of parLaSalle) { const n = manquants(); if (n > 0) chantier.completer(n, sieges); } };
            completer();
            if (manquants() <= 0) return;
            for (const p of pour) p.ouvert.chantier.garder(p.nus);
            completer();
            for (const p of pour) p.ouvert.chantier.garnir(train);
          });
          const serres = Math.min(CHAMBRE.parTeteM2, CHAMBRE.part * (train.parTeteM2 ?? 0));
          return [
            ...[...ateliers, ...(auTravail ? hors : [])].map((p) => () => { etabli ||= p.ouvert.chantier.etablir([...train.besoins.rez, POSTE_DE_PEU]); }),
            ...(l.personnes ? [
              () => { avant = toutes.map(({ ouvert }) => ouvert.chantier.meubles.length); },
              ...coucher(chambres, serres), ...coucher(combles, serres), ...[...derniers, ...chambres, ...combles].flatMap((p) => coucher([p], 0)), ...Array.from({ length: CHAMBRE.reprises }, () => serrer),
              () => { if (debout === l.personnes) toutes.some(({ ouvert: { chantier } }) => chantier.coucher(1, COUCHAGE_DE_PEU)); },
              ...(salle ? [() => salle.ouvert.chantier.attabler(l.personnes, train.table)] : []),
            ] : []),
          ];
        }),
        ...chantiers.map((c) => () => { c.nus = c.ouvert.chantier.meubles.length; c.ouvert.chantier.garnir(train); }),
        ...appoints,
        () => { for (const { ouvert } of chantiers) for (const m of ouvert.chantier.meubles) faits.push({ ...m, contour: contourDuGabarit(gabarits[m.prop], m), haut: gabarits[m.prop].haut }); },
      ];
    };
    const avancer = () => {
      reste ??= travaux();
      reste.shift()?.();
      return !reste.length;
    };
    const meubles = () => { while (!avancer()); return faits; };
    // Un artisan peut loger hors de son atelier.
    const annonce = ({ personnes }: Logement, lits: number) => (personnes ? Math.max(Math.min(lits, personnes), auTravail ? 0 : 1) : 0);
    const manques = (presents?: readonly MeubleDOffice[]) => manquesDeLaMaison({ plan, auTravail, gabarits, genes: lu.genes, logements: lu.logements, pieces: lu.pieces, annonce }, meubles(), presents);
    return [{ emprise: id, boite: boiteDe(plan.planchers.flatMap((c) => c.contour)), avancer, meubles, manques }];
  });
}

/** Un bâtiment décrit, et ce qu'on n'y atteint pas entre ses décors. */
export interface BatimentMeuble { emprise: string; manques: () => ManqueDeLaMaison[] }

/** Les bâtiments que `scene` décrit, parmi ceux du `bati`, jugés sur leurs décors. */
export function mobilierDecrit(scene: Scene, { batiments, conduits }: Pick<BatiDUnMorceau, 'batiments' | 'conduits'>, cat: Catalogue): BatimentMeuble[] {
  const decrits = new Set((scene.batiments ?? []).flatMap((b) => b.emprises)), emprises = new Map((scene.emprises ?? []).map((e) => [e.id, e])), { enReleve } = reperesDuReleve(scene), mpt = sceneMetresPerTile(scene);
  const decors = paresseux({ index: () => indexDeBoites(scene.entities.flatMap((d) => {
    const prop = d.kind === 'prop' ? entreeDe('props', d.decor?.id, cat) : undefined;
    if (!prop) return [];
    const { x, y: z } = enReleve(ancreDuDecor(d, mpt, cat));
    return [[{ x0: x, y0: z, x1: x, y1: z }, { d, prop, x, z }] as const];
  }), MAILLE_M) });
  return batiments.flatMap((batiment) => {
    const { emprises: [id], plan } = batiment, maison = emprises.get(id)?.batisseur;
    if (!decrits.has(id) || maison?.type !== 'maisonMarchande' || batiment.chantier) return [];
    return [{ emprise: id, manques: () => {
      const gabarits: Record<string, Gabarit> = {}, poses: MeubleDuPlan[] = [], boite = boiteDe(plan.planchers.flatMap((c) => c.contour));
      decors.index({ x: boite.x0, y: boite.y0 }, { x: boite.x1, y: boite.y1 }, ({ d, prop, x, z }) => {
        const g = gabaritDe(prop), sol = solDuDecor(scene, d, cat), hausse = piedDuDecor(scene, d, cat) - sol;
        // Un décor sans corps ne prend rien au sol : on y marche.
        gabarits[d.id] = { ...g, bas: aUnCorpsSolide(scene, d, cat) ? g.bas + hausse : EYE_H, haut: g.haut + hausse };
        poses.push({ prop: d.id, emprise: id, x, z, sol, niveau: d.z ?? 0, lacet: angleDuDecor(d) * 180 / Math.PI + 180 });
        return false;
      });
      const genes = { passages: [...boutsDesPassages(plan), ...bordsOuverts(plan)], conduits: conduits.filter((c) => batiment.emprises.includes(c.emprise)) };
      return manquesDeLaMaison({ plan, auTravail: tientAtelier(maison, cat), gabarits, genes, logements: logementsDe(batiment, maison, cat), pieces: piecesAMeubler(plan), annonce: (_, lits) => Math.max(lits, maison.metier === 'logis' ? 1 : 0) }, poses);
    } }];
  });
}
