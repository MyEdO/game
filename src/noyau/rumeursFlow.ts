/**
 * LA VIE DES RUMEURS QUI VOYAGENT (MyEdO/game#7128) : une compagnie en apprend une en recueillant des informations, à
 * l'auberge (`innFlow.ts`) ou en route (`travelPostes.ts`), le dé du monde disant laquelle et si elle ment
 * (`entendreUneRumeur`). Leur passage d'une compagnie à l'autre : `passageDesRumeurs.ts` ; leurs lectures : `rumeurs.ts`. EDOC 08 l.149-153 ; Lustria 84 l.9-11
 */
import { regleActive } from '../data/schemas/catalogue/catalogue';
import { catalogueDu } from '../engine/catalogueDu';
import { dayIndex } from '../engine/clock';
import type { DiceSpec } from '../engine/dice';
import type { Applique } from '../engine/faits';
import { entreeDePiste, type ContreUneRumeur, type Designe, type EntreeDuJournal, type SujetDeRumeur } from '../engine/journal';
import type { Combatant } from '../engine/types';
import { t } from '../i18n';
import { garanti } from '../lib/garanti';
import type { IdDeLieu } from '../lib/idDeLieu';
import { battleRng } from './battleRng';
import { conditionCtxDe } from './bourseFlow';
import { designeLaCompagnie } from './compagnies';
import type { IdDeCompagnie } from './designations';
import type { Compagnie, Jeu } from './etat';
import type { Get, Set } from './flowTypes';
import { griefsDuMonde } from './griefs';
import { generateTradeRumour } from './landMarketFlow';
import { porteurParId } from './monde/combatants';
import { deEnSilence, dieStep, idDansLaSequence, ouvrirLEtape } from './rollSeam';
import { avecLaRumeur, memeSujet, rumeursDe, rumeurSurLeSite, type RumeurQuiVoyage } from './rumeurs';
import { siteAFouiller, siteIci } from './sites';
import type { FragmentDeTables, PartDeTable } from './tablesPosees';
import { designeLeLieu, visiblePlaces } from './worldMap';

const DE_DE_LA_RUMEUR = 'deDeLaRumeur';

/** Qui entend une rumeur : le héros qui l'a tirée et la compagnie qui la garde. */
interface Oreille { auteur: Combatant; porteur: IdDeCompagnie }

/** Un sujet qu'une compagnie peut apprendre, sa rumeur vraie, et ses rumeurs fausses possibles, aucune : il ne ment pas. */
interface SujetInconnu { vraie: RumeurQuiVoyage; fausses: readonly RumeurQuiVoyage[] }

/** Les ids des lieux que la compagnie `porteur` connaît. */
export const lieuxConnus = (s: Jeu, porteur: IdDeCompagnie): ReadonlySet<IdDeLieu> =>
  new Set((s.worldMap ? visiblePlaces(s.worldMap, conditionCtxDe(s, porteur)) : []).map((p) => p.id));

/** Les sujets que la compagnie `porteur` ne connaît pas et qu'une rumeur née au lieu `neeA` (absent : en chemin) peut lui
 *  apprendre : chaque site à fouiller (`siteAFouiller`) hors de son brouillard, que nul n'a encore visité s'il ment ; puis
 *  chaque objet à grief qu'une autre compagnie en vue détient à un lieu, au nom d'une autre s'il ment. PUR. */
function sujetsInconnus(s: Jeu, porteur: IdDeCompagnie, neeA: IdDeLieu | undefined): SujetInconnu[] {
  const commun = { porteur, ...(neeA === undefined ? {} : { neeA }), jour: dayIndex(s.gameTime) };
  const connus = lieuxConnus(s, porteur);
  const siennes = rumeursDe(s, porteur);
  const sites = (s.worldMap?.places ?? []).filter((p) => p.site && !connus.has(p.id) && siteAFouiller(s, p)).map((p): SujetInconnu => {
    const vraie = { genre: 'site' as const, ...commun, lieu: p.id };
    const quiCourt = rumeurSurLeSite(s, p.id);
    if (quiCourt) return { vraie: { ...vraie, ...(quiCourt.fausse ? { fausse: true } : {}) }, fausses: [] };
    return { vraie, fausses: siteIci(s, p)?.rangee === undefined ? [{ ...vraie, fausse: true }] : [] };
  });
  const enVue = s.compagnies.filter((c) => c.id !== porteur && c.position && !c.cachee);
  const detenteur = (objet: Designe, c: Compagnie): RumeurQuiVoyage =>
    ({ genre: 'detenteur', ...commun, objet, compagnie: designeLaCompagnie(s, c.id), lieu: c.position!.lieu });
  const objets = griefsDuMonde(s).flatMap((g): SujetInconnu[] => {
    const tenant = enVue.find((c) => c.id === g.compagnie);
    if (!tenant) return [];
    const objet = { id: g.objet.uid, nom: g.objet.label };
    const vraie = detenteur(objet, tenant);
    return siennes.some((r) => memeSujet(vraie, r)) ? [] : [{ vraie, fausses: enVue.filter((c) => c !== tenant).map((c) => detenteur(objet, c)) }];
  });
  return [...sites, ...objets];
}

/** La compagnie `porteur` a-t-elle quelque chose à apprendre au lieu `lieu` (`sujetsInconnus`). PUR. */
export const aQuoiApprendre = (s: Jeu, porteur: IdDeCompagnie, lieu: IdDeLieu): boolean => sujetsInconnus(s, porteur, lieu).length > 0;

/** Ce dont parle la rumeur `r`, désigné au journal. PUR. */
export const sujetDe = (s: Pick<Jeu, 'worldMap'>, r: RumeurQuiVoyage): SujetDeRumeur => (r.genre === 'site'
  ? { site: designeLeLieu(s.worldMap, r.lieu) }
  : { objet: r.objet, detenteur: r.compagnie, lieu: designeLeLieu(s.worldMap, r.lieu) });

/** Le fait du tour où la compagnie `r.porteur` apprend la rumeur `r`, de la compagnie `de` s'il y en a une, `contre` ce
 *  qu'elle a coûté, absent : rien. */
export const journaliserLaRumeur = (get: Get, r: RumeurQuiVoyage, de?: IdDeCompagnie, contre?: ContreUneRumeur): void => void get().ecrireAuJournal({ sorte: 'tour', fait: {
  genre: 'rumeur', numero: garanti(get().tourDeCampagne, r.porteur, 'tour en cours').numero, compagnie: designeLaCompagnie(get(), r.porteur),
  ...(de === undefined ? {} : { de: designeLaCompagnie(get(), de) }), ...(contre === undefined ? {} : { contre }), ...naissance(get(), r), sujet: sujetDe(get(), r),
} });

/** Où est née la rumeur `r`, désigné au journal ; rien : en chemin. PUR. */
const naissance = (s: Pick<Jeu, 'worldMap'>, r: RumeurQuiVoyage): { neeA?: Designe } => (r.neeA === undefined ? {} : { neeA: designeLeLieu(s.worldMap, r.neeA) });

/** La piste que le groupe garde de la rumeur `r`. PUR. */
export const pisteDeLaRumeur = (s: Pick<Jeu, 'worldMap'>, r: RumeurQuiVoyage): EntreeDuJournal => entreeDePiste({ genre: 'oui-dire', sujet: sujetDe(s, r), ...naissance(s, r) });

/** Les faces du dé d'une rumeur par sujet : le rang du sujet, puis un pour cent dans son rang. */
const FACES_PAR_SUJET = 100;

/** Le héros `auteur` rapporte une rumeur à sa compagnie `porteur`, née au lieu `neeA` (absent : en chemin) : un sujet qu'elle
 *  ne connaît pas (`sujetsInconnus`), tiré en secret par le dé du monde ou par le siège MJ (`deEnSilence`) ; sans aucun,
 *  une rumeur de prix (`generateTradeRumour`). EDOC 08 l.149-153 ; LDB 23 l.203 ; MSRC 13 l.180 */
export function entendreUneRumeur(get: Get, set: Set, { auteur, porteur }: Oreille, neeA?: IdDeLieu): Applique {
  const sujets = sujetsInconnus(get(), porteur, neeA);
  if (!sujets.length) return generateTradeRumour(get, set, { auteur, porteur }, neeA ?? null, battleRng());
  const spec: DiceSpec = { n: 1, sides: FACES_PAR_SUJET * sujets.length };
  const enSilence = deEnSilence(get, spec);
  if (enSilence !== undefined) return retenirLaRumeur(get, set, sujets, enSilence);
  const label = t('rumeur.de');
  const etape = dieStep({
    id: idDansLaSequence(get, `${DE_DE_LA_RUMEUR}-${auteur.id}`, 'test'), kind: DE_DE_LA_RUMEUR, icon: 'navigation/des', worldOwner: true, auMJ: true, label, spec,
    meta: { heroId: auteur.id, compagnie: porteur, ...(neeA === undefined ? {} : { lieu: neeA }) },
  });
  if (etape) ouvrirLEtape(get, set, etape, label);
  return [];
}

/** Au dé `jet`, une rumeur des sujets `sujets` se garde chez son porteur (`avecLaRumeur`) : le sujet de son rang, faux sous la
 *  chance de la règle `rumeur-fausse-chance` s'il peut mentir. Le groupe la lit à ses pistes, une autre compagnie au fait du
 *  tour. Valeur maison. LDB 23 l.203 ; Lustria 84 l.11 */
function retenirLaRumeur(get: Get, set: Set, sujets: readonly SujetInconnu[], jet: number): Applique {
  const [rang, pourCent] = [Math.floor((jet - 1) / FACES_PAR_SUJET), ((jet - 1) % FACES_PAR_SUJET) + 1];
  const { vraie, fausses } = garanti(sujets[rang], String(jet), 'sujet de la rumeur');
  const ment = fausses.length > 0 && pourCent <= (regleActive('rumeur-fausse-chance', catalogueDu(get())) ?? 0);
  const r = ment ? fausses[pourCent % fausses.length] : vraie;
  set((s: Jeu) => ({ rumeurs: avecLaRumeur(s, r) }));
  if (r.porteur === get().compagnieDuGroupe) return [pisteDeLaRumeur(get(), r)];
  journaliserLaRumeur(get, r);
  return [];
}

/** Les genres d'étape que ce module déclare (table `appliers`). */
export const GENRES_D_ETAPE = [DE_DE_LA_RUMEUR] as const;

/** Les tables que ce module déclare au jeu (`noyau/tablesDuJeu.ts`). */
export const TABLES = {
  appliers: {
    [DE_DE_LA_RUMEUR]: (get, set, { id, de, meta }) => {
      const porteur = String(meta?.compagnie);
      if (!porteurParId(get(), String(meta?.heroId))) return {};
      return { applique: retenirLaRumeur(get, set, sujetsInconnus(get(), porteur, meta?.lieu), garanti(de?.result, id, 'dé tombé').total) };
    },
  } satisfies PartDeTable<'appliers', typeof GENRES_D_ETAPE>,
} satisfies FragmentDeTables;
