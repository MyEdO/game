/**
 * LA JUSTICE DU TOUR DE CAMPAGNE (MyEdO/game#7420) : ce que vaut un mauvais coup pour l'IA (`sevir`, `BUTS_DE_CAMPAGNE`), et,
 * à la clôture du tour, les vaincus qu'une faction de justice arrête, les hors-la-loi reconnus et les délits des compagnies
 * qui sévissent, chacun joué par sa table (`tables.json`). DSLF 084 ; DSLF 085 ; DSLF 097
 */
import type { Get, Set as SetFn } from './flowTypes';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import type { Compagnie, Jeu } from './etat';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import type { Combatant } from '../engine/types';
import type { Id } from '../data/schemas/grammaire/ref';
import type { IdDeLieu } from '../lib/idDeLieu';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { catalogueDu } from '../engine/catalogueDu';
import { garanti } from '../lib/garanti';
import { auLoinEnEclaireur, compagnieParId, effectifDeLaCompagnie, membresDebout } from './compagnies';
import { factionDuTenant } from './garde';
import { presenceDuGuet } from '../engine/effectifs';
import { patrouilleAuLieu, solderLesPeines } from './justiceFlow';
import { reclamerAuTour } from './creances';
import { jouerLesOpsDuTour } from './opsDuTour';
import { placeById } from './worldMap';

/** Un geste de la justice : l'op du monde `op` jouée sur le héros `heros`, `detenu` s'il se joue dans sa geôle. */
export interface GesteDeJustice { heros: string; detenu?: true; op: Extract<GameOp, { op: 'tirageCommun' | 'rangeeDeTable' }> & { table: { id: Id<'table'> } } }

/** La table par laquelle un hors-la-loi se fait reconnaître. DSLF 097 l.17 */
const TABLE_DU_HORS_LA_LOI = 'hors-la-loi-reconnu';
/** La table du recherché qu'un chasseur remet à la justice. DSLF 085 l.5-11 */
export const TABLE_DU_CAPTIF = 'sanction-du-guet';
/** La table de qui tue un recherché dû vivant. DSLF 102 l.21 */
const TABLE_DU_MEURTRIER = 'meurtre-d-un-recherche';
/** Le nombre de tours où un délit garde le Guet en éveil au lieu où il fut commis, valeur maison du tour. */
const TOURS_EN_EVEIL = 4;
/** La valeur moyenne du D10 de la présence du Guet, arrondie au plus bas, valeur maison du tour. DSLF 084 l.27-33 */
const PRESENCE_MOYENNE = 5;

/** La table des délits de la faction de la compagnie `c`. */
export const delitsDe = (s: Jeu & CatalogueDeLaPartie, c: Compagnie) => entreeDe('factions', c.faction, catalogueDu(s))?.delits;

/** Le nombre de délits récents du lieu `lieu` (`TOURS_EN_EVEIL`). */
export const delitsRecents = (s: Jeu, lieu: IdDeLieu): number =>
  s.faitsDuTour.filter(({ fait }) => fait.genre === 'delit' && fait.lieu.id === lieu && fait.numero > s.tourDeCampagne!.numero - TOURS_EN_EVEIL).length;

/** L'éveil du Guet au lieu `lieu`, dans [0, 1] : ce que laisse la part du D10 où sa présence moyenne ne le voit pas, au
 *  trait du lieu et au nombre de ses hommes (`presenceDuGuet`), divisée par un de plus que les délits récents du lieu. PUR.
 *  DSLF 084 l.13-22 */
const eveilDuGuet = (s: Jeu, lieu: IdDeLieu): number =>
  1 - (10 - PRESENCE_MOYENNE - (presenceDuGuet(placeById(s.worldMap!, lieu)) ?? 0)) / 10 / (1 + delitsRecents(s, lieu));

/** L'impunité que promet le lieu `lieu` à un délit : aucune sous les yeux d'une patrouille (`patrouilleAuLieu`), sinon ce
 *  que laisse l'éveil du Guet. PUR. */
export const impunite = (s: Jeu & CatalogueDeLaPartie, lieu: IdDeLieu): number => (patrouilleAuLieu(s, lieu) ? 0 : 1 - eveilDuGuet(s, lieu));

/** Les lieux parmi `lieux` où un délit récent appelle la compagnie `c` d'une faction de justice (`factions.justice`), et ce
 *  que chacun vaut : l'éveil du Guet. PUR. DSLF 084 l.13-22 */
export const lieuxAPatrouiller = (s: Jeu & CatalogueDeLaPartie, c: Compagnie, lieux: readonly IdDeLieu[]): ReadonlyMap<IdDeLieu, number> =>
  new Map(entreeDe('factions', c.faction, catalogueDu(s))?.justice ? lieux.filter((l) => delitsRecents(s, l) > 0).map((l) => [l, eveilDuGuet(s, l)]) : []);

/** Le membre de la compagnie `c` qui commet le délit du tour : ses membres debout chacun leur tour, valeur maison du tour. PUR. */
const auteurDuDelit = (s: Jeu, c: Compagnie): Combatant | undefined => {
  const debout = membresDebout(s, c.id);
  return debout[s.tourDeCampagne!.numero % debout.length];
};

/** Les vaincus du tour qu'une faction de justice (`factions.justice`) arrête : les membres vivants de chaque compagnie de
 *  l'IA à délits (`delitsDe`), ou du joueur, d'un camp battu, à la fin de la rencontre, par une de ses compagnies, ou par la garde d'un lieu qu'elle tient
 *  (`factionDuTenant`), lus des faits du tour. DSLF 085 l.5, l.11 */
function gestesDArrestation(s: Jeu & CatalogueDeLaPartie): GesteDeJustice[] {
  const { numero } = s.tourDeCampagne!;
  const factionDuLieu = (id: string) => s.worldMap!.places.flatMap((p) => (p.id === id ? [factionDuTenant(s, p.id)] : []))[0];
  return s.faitsDuTour.flatMap(({ fait }) => {
    if (fait.genre !== 'issue' || fait.numero !== numero || !fait.vainqueurs || fait.vaincus) return [];
    const { vainqueurs } = fait;
    const rencontre = s.faitsDuTour.find((f) => f.rang === fait.origine)?.fait;
    if (rencontre?.genre !== 'rencontre') return [];
    const factionDe = (id: string) => compagnieParId(s, id)?.faction ?? ('lieu' in rencontre ? factionDuLieu(rencontre.lieu.id) : undefined);
    const table = vainqueurs.flatMap(({ id }) => entreeDe('factions', factionDe(id), catalogueDu(s))?.justice ?? [])[0];
    if (!table) return [];
    return rencontre.camps.flat().filter(({ id }) => !vainqueurs.some((v) => v.id === id)).flatMap(({ id }) => {
      const c = compagnieParId(s, id);
      if (!c || (c.pilotage && !delitsDe(s, c))) return [];
      const debout = new Set(membresDebout(s, id).map((h) => h.id));
      return effectifDeLaCompagnie(s, id).filter((h) => !h.dead && !auLoinEnEclaireur(s, id, h.id))
        .map((h): GesteDeJustice => ({ heros: h.id, op: { op: 'rangeeDeTable', table, value: debout.has(h.id) ? 2 : 1 } }));
    });
  });
}

/** Ceux que les chasses du tour amènent à la justice, lus de ses faits (`noyau/chasse.ts`) : le recherché pris, et le premier
 *  membre debout de la compagnie qui a tué le sien, dû vivant. DSLF 102 l.21 ; MyEdO/game#7467 */
function gestesDesChasses(s: Jeu): GesteDeJustice[] {
  return s.faitsDuTour.flatMap(({ fait }): GesteDeJustice[] => {
    if (fait.genre !== 'chasse' || fait.numero !== s.tourDeCampagne!.numero || !fait.justice) return [];
    const heros = fait.issue === 'pris' ? fait.cible.id : membresDebout(s, fait.chasseur.id)[0]?.id;
    return heros === undefined ? [] : [{ heros, op: { op: 'rangeeDeTable', table: { id: fait.issue === 'pris' ? TABLE_DU_CAPTIF : TABLE_DU_MEURTRIER }, value: 1 } }];
  });
}

/** Les héros que la justice juge à ce tour : ceux que ses chasses lui amènent, et les vaincus qu'elle arrête. PUR. */
export const attendusParLaJustice = (s: Jeu & CatalogueDeLaPartie): ReadonlySet<string> => new Set([...gestesDesChasses(s), ...gestesDArrestation(s)].map((g) => g.heros));

/** Les gestes de la justice du tour, dans l'ordre : ceux de ses chasses (`gestesDesChasses`), les arrestations des autres, les hors-la-loi au lieu qui les a mis hors la loi, le
 *  délit de chaque compagnie de l'IA que son but `sevir` tient à sa cible, sans y être vaincue ni cachée, par l'auteur de ce tour (`auteurDuDelit`). DSLF 084 ;
 *  DSLF 085 ; DSLF 097 l.17 */
function gestesDuTour(s: Jeu & CatalogueDeLaPartie): GesteDeJustice[] {
  const enPlace = s.compagnies.filter((c) => c.position && !c.vaincue && !c.cachee);
  const chasses = gestesDesChasses(s);
  return [
    ...chasses,
    ...gestesDArrestation(s).filter(({ heros }) => !chasses.some((g) => g.heros === heros)),
    ...enPlace.flatMap((c) => membresDebout(s, c.id).filter((h) => h.casier?.horsLaLoi?.includes(c.position!.lieu))
      .map((h): GesteDeJustice => ({ heros: h.id, op: { op: 'rangeeDeTable', table: { id: TABLE_DU_HORS_LA_LOI }, value: 1 } }))),
    ...enPlace.flatMap((c) => {
      const motif = c.pilotage?.motif;
      const table = motif?.but === 'sevir' && motif.cible.lieu === c.position!.lieu ? delitsDe(s, c) : undefined;
      const auteur = table && auteurDuDelit(s, c);
      return auteur ? [{ heros: auteur.id, op: { op: 'tirageCommun', table, target: 'heros' } } satisfies GesteDeJustice] : [];
    }),
  ];
}

/** Joue le premier des gestes `gestes` de la justice du tour (ceux des créanciers, `reclamerAuTour`, puis `gestesDuTour`, quand ils ne sont pas relevés), et confie les
 *  suivants à sa suite (`jouerLesOpsDuTour`) ; quand il n'en reste aucun, l'IA paie ses amendes
 *  (`solderLesPeines`). */
export function jugerLeTour(get: Get, set: SetFn, gestes?: readonly GesteDeJustice[]): void {
  const [geste, ...reste] = structuredClone(gestes ?? [...reclamerAuTour(get, set), ...gestesDuTour(get())]); // #2097
  if (!geste) return solderLesPeines(get, set);
  const cat = catalogueDu(get());
  const label = garanti(entreeDe('effectTables', geste.op.table.id, cat), geste.op.table.id, 'table de la justice').label;
  jouerLesOpsDuTour(get, set, { heros: geste.heros, label, ops: [geste.op], detenu: geste.detenu }, [{ verbe: 'jugerLeTour', gestes: reste }]);
}
