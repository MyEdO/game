/** Le mobilier des maisons que personne n'a décrites, calculé à l'approche de l'œil. PUR. MyEdO/game#7949 */
import { type Catalogue, entreeDe } from '../../../data/schemas/catalogue/catalogue';
import { encombrementDuProp } from '../../../data/schemas/props.types';
import { type BoiteDuPlan, boiteDe } from '../../../geometry/indexDeBoites';
import { dansLeContour } from '../../../geometry/contour';
import { memoParIdentite } from '../../../lib/memoParIdentite';
import { paresseux } from '../../../lib/paresseux';
import { tableTotale } from '../../../lib/tableTotale';
import { combleHabitable } from '../bati/combleHabitable';
import type { BatiDUnMorceau } from '../bati/atelierDuMonde';
import type { Scene } from '../scene';
import { aire } from './decoupe';
import { type Logement, logementsDe } from './logements';
import {
  boutsDesPassages,
  chantierDeLaPiece,
  contourDuGabarit,
  type Gabarit,
  type Gabarits,
  type MeubleDuPlan,
  piecesAMeubler,
  placesAtteintes,
} from './mobilier';
import type { Point } from './plan';
import { type Besoin, MEUBLES_D_OFFICE, trainDOffice } from './trainsDeVie';

/** Jusqu'où (m), de part et d'autre d'une porte de la rue, aucun meuble ne se pose. */
const DEVANT_LA_PORTE_M = 0.6;

/** Le sol (m²) où une chambre ne couche qu'une personne, et la part du sol d'une tête qu'un plus serré y laisse ; les `reprises` d'un logement où quelqu'un reste debout. */
const CHAMBRE = { parTeteM2: 4, part: 0.6, reprises: 6 };
/** Où couche celui dont le logis ne tient aucun lit de son train de vie. */
const COUCHAGE_DE_PEU = ['paillasse'];
/** Où travaille celui dont l'atelier ne tient aucun meuble de son métier. */
const POSTE_DE_PEU: Besoin = { choix: ['outils-muraux'] };

const gabaritsDe = (ids: readonly string[], cat: Catalogue): Gabarits => tableTotale(ids, (id): Gabarit => {
  const prop = entreeDe('props', id, cat)!, { places = [] } = prop, couche = places.filter((p) => p.usage === 'dormir').length, postes = places.filter((p) => p.usage === 'travailler').map(({ anchor }) => ({ x: anchor.xM, y: anchor.yM }));
  return { ...encombrementDuProp(prop), ...(couche && { couche }), ...(postes.length && { postes }) };
});
/** Les gabarits de `MEUBLES_D_OFFICE`. */
export const gabaritsDOffice = memoParIdentite((cat: Catalogue): Gabarits => gabaritsDe([...MEUBLES_D_OFFICE], cat));
/** Ceux des meubles sans conduit : une maison que personne n'a décrite a déjà son âtre et sa cheminée. */
const gabaritsSansConduit = memoParIdentite((cat: Catalogue): Gabarits => gabaritsDe([...MEUBLES_D_OFFICE].filter((id) => !entreeDe('props', id, cat)!.conduit), cat));

/** Un meuble et ce qu'il arrête : son contour au relevé (m) et sa hauteur. */
export interface MeubleDOffice extends MeubleDuPlan { contour: Point[]; haut: number }
/** Ce qui manque à une maison pour qu'on y vive et qu'on y travaille. */
export type ManqueDeLaMaison = 'lit' | 'poste';
/** Une maison meublée d'office : sa place au relevé (m), et ses meubles, tirés à la première lecture, ou pièce par pièce avant elle :
 *  `avancer` en meuble une de plus, et dit si toutes le sont ; `manques`, ce qu'on n'y atteint pas, meublée de `meubles`. */
export interface MaisonDOffice { emprise: string; boite: BoiteDuPlan; avancer: () => boolean; meubles: () => readonly MeubleDOffice[]; manques: (meubles?: readonly MeubleDOffice[]) => ManqueDeLaMaison[] }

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
    const faits: MeubleDOffice[] = [], auTravail = !!maison.metier && maison.metier !== 'logis' && maison.metier !== 'remise';
    const devant = () => (portesDe.get(id) ?? []).flatMap(({ x, z, nx, nz, cote, baseM = 0 }) => [-1, 0, 1].map((s) => ({ rue: cote >= 0, p: { x: x + s * nx * DEVANT_LA_PORTE_M, y: z + s * nz * DEVANT_LA_PORTE_M }, y: baseM })));
    const lu = paresseux({
      genes: () => ({ passages: [...boutsDesPassages(plan), ...devant()], vitres: vitres.get(id) ?? [], conduits: conduitsDe.get(id) ?? [], rue: devant().filter((d) => d.rue).map(({ p }) => p), hauteurLibre: combleHabitable(e, scene)?.hauteurLibre }),
      logements: () => logementsDe(batiment, maison),
      /** Les pièces à meubler : toutes, hors celles que les logements partagent. */
      pieces: () => { const communes = new Set(batiment.pieces?.flatMap((p) => (p.commune ? [p.id] : []))); return piecesAMeubler(plan).filter(({ piece }) => !communes.has(piece.id)); },
    });
    const siennes = <T extends { piece: { id: string } }>(l: Logement, parmi: readonly T[]) => (lu.logements.length < 2 ? parmi : parmi.filter(({ piece }) => l.pieces.includes(piece.id)));
    let reste: (() => void)[] | undefined;
    const travaux = (): (() => void)[] => {
      const train = trainDOffice(maison, (prop) => !!gabarits[prop]?.couche), { genes, logements } = lu;
      const chantiers = lu.pieces.map(({ plancher, piece, graine }) => ({ plancher, piece, aire: aire(piece.contour), ouvert: paresseux({ chantier: () => chantierDeLaPiece(plan, plancher, piece.contour, gabarits, genes, graine('office')) }) }));
      return [
        ...logements.flatMap((l) => {
          const pour = siennes(l, chantiers), habitees = pour.filter(({ plancher: c }) => !c.comble && c.niveau >= 0).sort((p, q) => q.aire - p.aire), auRez = habitees.filter((p) => p.plancher.niveau === 0);
          const surRue = auRez.filter(({ piece }) => genes.rue.some((p) => dansLeContour(p, piece.contour))), ateliers = auTravail ? (surRue.length ? surRue : habitees.slice(0, 1)) : [], hors = habitees.filter((p) => !ateliers.includes(p));
          const salle = (auTravail ? auRez.find((p) => hors.includes(p)) : surRue[0]) ?? hors[0] ?? habitees[0], chambres = hors.filter((p) => p !== salle).sort((p, q) => q.plancher.niveau - p.plancher.niveau);
          const combles = pour.filter(({ plancher }) => plancher.comble), derniers = [...new Set([...(salle ? [salle] : []), ...ateliers])], toutes = [...chambres, ...combles, ...derniers];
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
        ...chantiers.map(({ ouvert }) => () => ouvert.chantier.garnir(train)),
        () => { for (const { ouvert } of chantiers) for (const m of ouvert.chantier.meubles) faits.push({ ...m, contour: contourDuGabarit(gabarits[m.prop], m), haut: gabarits[m.prop].haut }); },
      ];
    };
    const avancer = () => {
      reste ??= travaux();
      reste.shift()?.();
      return !reste.length;
    };
    const meubles = () => { while (!avancer()); return faits; };
    const manques = (poses: readonly MeubleDOffice[] = meubles()): ManqueDeLaMaison[] => {
      const places = lu.pieces.map(({ plancher, piece }) => placesAtteintes(plan, plancher, piece.contour, gabarits, lu.genes, poses));
      // Un artisan peut loger hors de son atelier.
      return [...(!auTravail && lu.logements.some((l) => l.personnes) && !places.some((p) => p.couchages) ? ['lit' as const] : []), ...(auTravail && !places.some((p) => p.postes) ? ['poste' as const] : [])];
    };
    return [{ emprise: id, boite: boiteDe(plan.planchers.flatMap((c) => c.contour)), avancer, meubles, manques }];
  });
}
