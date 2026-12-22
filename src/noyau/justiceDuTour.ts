/**
 * LA JUSTICE DU TOUR DE CAMPAGNE (MyEdO/game#7420) : ce que vaut un mauvais coup pour l'IA (`sevir`, `BUTS_DE_CAMPAGNE`), et,
 * à la clôture du tour, les vaincus qu'une faction de justice arrête, les hors-la-loi reconnus et les délits des compagnies
 * qui sévissent, chacun joué par sa table (`tables.json`). DSLF 084 ; DSLF 085 ; DSLF 097
 */
import type { Get, Set as SetFn } from './flowTypes';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import type { Compagnie, Jeu } from './etat';
import type { CascadeStep } from './pendings';
import type { GameOp } from '../engine/ops';
import type { Combatant } from '../engine/types';
import type { Id } from '../data/schemas/grammaire/ref';
import type { IdDeLieu } from '../lib/idDeLieu';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { catalogueDu } from '../engine/catalogueDu';
import { garanti } from '../lib/garanti';
import { dataLabel } from '../data/schemas/dataLabel';
import { applyEffects, cloturer, comptePorteursDeSuite, jouerFlowEntier, MAIN_RENDUE, opsDeLEtape } from './combatEffects';
import { compagnieParId, effectifDeLaCompagnie, membresDebout, placeDuHeros } from './compagnies';
import { patrouilleAuLieu, solderLesPeines } from './justiceFlow';
import { displayStep, openSequence } from './rollSeam';
import { placeById } from './worldMap';

/** Un geste de la justice du tour : l'op du monde `op` jouée sur le héros `heros`. */
export interface GesteDeJustice { heros: string; op: Extract<GameOp, { op: 'tirageCommun' | 'rangeeDeTable' }> & { table: { id: Id<'table'> } } }

/** La table par laquelle un hors-la-loi se fait reconnaître. DSLF 097 l.17 */
const TABLE_DU_HORS_LA_LOI = 'hors-la-loi-reconnu';
/** La table du recherché qu'un chasseur remet à la justice. DSLF 085 l.5-11 */
const TABLE_DU_CAPTIF = 'sanction-du-guet';
/** La table de qui tue un recherché dû vivant. DSLF 102 l.21 */
const TABLE_DU_MEURTRIER = 'meurtre-d-un-recherche';
/** Le nombre de tours où un délit garde le Guet en éveil au lieu où il fut commis, valeur maison du tour. */
const TOURS_EN_EVEIL = 4;
/** La valeur moyenne du D10 de la présence du Guet, arrondie au plus bas, valeur maison du tour. DSLF 084 l.27-33 */
const PRESENCE_MOYENNE = 5;

/** La table des délits de la faction de la compagnie `c`. */
export const delitsDe = (s: Jeu & CatalogueDeLaPartie, c: Compagnie) => entreeDe('factions', c.faction, catalogueDu(s))?.delits;

/** Le nombre de délits récents du lieu `lieu` (`TOURS_EN_EVEIL`). */
const delitsRecents = (s: Jeu, lieu: IdDeLieu): number =>
  s.faitsDuTour.filter(({ fait }) => fait.genre === 'delit' && fait.lieu.id === lieu && fait.numero > s.tourDeCampagne!.numero - TOURS_EN_EVEIL).length;

/** L'éveil du Guet au lieu `lieu`, dans [0, 1] : ce que laisse la part du D10 où sa présence moyenne ne le voit pas, au
 *  trait du lieu (`MapPlace.presenceDuGuet`), divisée par un de plus que les délits récents du lieu. PUR.
 *  DSLF 084 l.13-22 */
const eveilDuGuet = (s: Jeu, lieu: IdDeLieu): number =>
  1 - (10 - PRESENCE_MOYENNE - (placeById(s.worldMap!, lieu)?.presenceDuGuet ?? 0)) / 10 / (1 + delitsRecents(s, lieu));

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

/** Les vaincus du tour qu'une faction de justice (`factions.justice`) arrête : les membres vivants de chaque compagnie à
 *  délits (`delitsDe`) d'un camp battu par une de ses compagnies, lus des faits du tour. DSLF 085 l.5, l.11 */
function gestesDArrestation(s: Jeu & CatalogueDeLaPartie): GesteDeJustice[] {
  const { numero } = s.tourDeCampagne!;
  return s.faitsDuTour.flatMap(({ fait }) => {
    if (fait.genre !== 'issue' || fait.numero !== numero || !fait.vainqueurs) return [];
    const { vainqueurs } = fait;
    const rencontre = s.faitsDuTour.find((f) => f.rang === fait.origine)?.fait;
    if (rencontre?.genre !== 'rencontre') return [];
    const table = vainqueurs.flatMap(({ id }) => entreeDe('factions', compagnieParId(s, id)?.faction, catalogueDu(s))?.justice ?? [])[0];
    if (!table) return [];
    return rencontre.camps.flat().filter(({ id }) => !vainqueurs.some((v) => v.id === id)).flatMap(({ id }) => {
      const c = compagnieParId(s, id);
      if (!c?.pilotage || !delitsDe(s, c)) return [];
      const debout = new Set(membresDebout(s, id).map((h) => h.id));
      return effectifDeLaCompagnie(s, id).filter((h) => !h.dead)
        .map((h): GesteDeJustice => ({ heros: h.id, op: { op: 'rangeeDeTable', table, valeur: debout.has(h.id) ? 2 : 1 } }));
    });
  });
}

/** Ceux que les chasses du tour amènent à la justice, lus de ses faits (`noyau/chasse.ts`) : le recherché pris, et le premier
 *  membre debout de la compagnie qui a tué le sien, dû vivant. DSLF 102 l.21 ; MyEdO/game#7467 */
function gestesDesChasses(s: Jeu): GesteDeJustice[] {
  return s.faitsDuTour.flatMap(({ fait }): GesteDeJustice[] => {
    if (fait.genre !== 'chasse' || fait.numero !== s.tourDeCampagne!.numero || !fait.justice) return [];
    const heros = fait.issue === 'pris' ? fait.cible.id : membresDebout(s, fait.chasseur.id)[0]?.id;
    return heros === undefined ? [] : [{ heros, op: { op: 'rangeeDeTable', table: { id: fait.issue === 'pris' ? TABLE_DU_CAPTIF : TABLE_DU_MEURTRIER }, valeur: 1 } }];
  });
}

/** Les gestes de la justice du tour, dans l'ordre : ceux de ses chasses (`gestesDesChasses`), les arrestations des autres, les hors-la-loi au lieu qui les a mis hors la loi, le
 *  délit de chaque compagnie de l'IA que son but `sevir` tient à sa cible, sans y être vaincue, par l'auteur de ce tour (`auteurDuDelit`). DSLF 084 ;
 *  DSLF 085 ; DSLF 097 l.17 */
function gestesDuTour(s: Jeu & CatalogueDeLaPartie): GesteDeJustice[] {
  const pilotees = s.compagnies.filter((c) => c.pilotage && c.position && !c.vaincue);
  const chasses = gestesDesChasses(s);
  return [
    ...chasses,
    ...gestesDArrestation(s).filter(({ heros }) => !chasses.some((g) => g.heros === heros)),
    ...pilotees.flatMap((c) => membresDebout(s, c.id).filter((h) => h.casier?.horsLaLoi?.includes(c.position!.lieu))
      .map((h): GesteDeJustice => ({ heros: h.id, op: { op: 'rangeeDeTable', table: { id: TABLE_DU_HORS_LA_LOI }, valeur: 1 } }))),
    ...pilotees.flatMap((c) => {
      const { motif } = c.pilotage!;
      const table = motif?.but === 'sevir' && motif.cible.lieu === c.position!.lieu ? delitsDe(s, c) : undefined;
      const auteur = table && auteurDuDelit(s, c);
      return auteur ? [{ heros: auteur.id, op: { op: 'tirageCommun', table, cible: 'heros' } } satisfies GesteDeJustice] : [];
    }),
  ];
}

/** Joue l'op d'une étape de la justice du tour sur son héros, à la suite confiée à cette étape ; rien pour un héros détenu
 *  ou mort depuis. */
export function jouerLeGesteDeJustice(get: Get, set: SetFn, step: CascadeStep): void {
  const place = placeDuHeros(get(), garanti(step.actorId, step.id, 'héros du geste de justice'));
  if (!place || place.ou === 'geole' || place.heros.dead) return;
  const ops = garanti(opsDeLEtape(step), step.id, 'op du geste de justice');
  jouerFlowEntier(applyEffects(get, set, [{ type: 'ops', on: 'heros', heroId: place.heros.id, ops }], undefined, undefined, { heroId: place.heros.id }));
}

/** Joue le premier des gestes `gestes` de la justice du tour (`gestesDuTour` quand ils ne sont pas relevés) à la porte des
 *  jets (`openSequence`), et confie les suivants à sa suite (`cloturer`) ; quand il n'en reste aucun, l'IA paie ses amendes
 *  (`solderLesPeines`). */
export function jugerLeTour(get: Get, set: SetFn, gestes: readonly GesteDeJustice[] = gestesDuTour(get())): void {
  const [geste, ...reste] = gestes;
  if (!geste) return solderLesPeines(get, set);
  const cat = catalogueDu(get());
  const label = garanti(entreeDe('effectTables', geste.op.table.id, cat), geste.op.table.id, 'table de la justice').label;
  const avant = comptePorteursDeSuite(get());
  openSequence(get, set, { title: dataLabel(label), purpose: 'sequence', steps: [displayStep({
    id: `geste-de-justice-${geste.heros}`, kind: 'gesteDeJustice', label: dataLabel(label), actorId: geste.heros, meta: { operationsDe: [geste.op], differeLaSuite: true },
  })] });
  cloturer(get, set, comptePorteursDeSuite(get()) > avant ? MAIN_RENDUE : undefined, [{ verbe: 'jugerLeTour', gestes: reste }]);
}
