/**
 * LA CONSCIENCE PROFESSIONNELLE (MyEdO/game#7472) : la rangée qu'un employé tire à son embauche, sous sa règle optionnelle,
 * et ce qu'en garde son contrat (`Combatant.gages`) ou l'établissement qui l'emploie (`MarqueDeSorte.consciences`). Ce
 * qu'elle change est en donnée (`conscienceDe`, `engine/gages.ts`). AA 09 l.450-471 ; Salzenmund 65 l.72
 */
import { regle } from '../data/schemas/catalogue/catalogue';
import { effectTableDie, findEffectTableById } from '../data/schemas/catalogue/effectTables';
import { dataLabel } from '../data/schemas/dataLabel';
import { catalogueDu } from '../engine/catalogueDu';
import { marqueDeLaSorte } from '../engine/croissances';
import { CONSCIENCE_PROFESSIONNELLE, conscienceDe } from '../engine/gages';
import { entreeDeDonnee, type EntreeDuJournal } from '../engine/journal';
import { cleDeDe, type DemandeDe, type GameOp } from '../engine/ops';
import { findTableEntry } from '../engine/tables';
import { t } from '../i18n';
import { nomDe } from '../engine/nom';
import type { Combatant } from '../engine/types';
import type { PlayerText } from '../i18n/playerText';
import { garanti } from '../lib/garanti';
import { bienDuHeros } from './bourseFlow';
import { compagnieDeLaPlace, placeDuHeros } from './compagnies';
import type { Get, Set } from './flowTypes';
import { rangerSelonSaConscience } from './marques';
import { ecrireActeur } from './monde/combatants';
import { laisserPartirLeHeros } from './partyFlow';
import { dieStep, idDansLaSequence, ouvrirLEtape } from './rollSeam';
import type { FragmentDeTables, PartDeTable } from './tablesPosees';
import { metaDesVoyageurs } from './voyageursDuTrajet';

/** La Conscience professionnelle tirée au dé `jet` pour l'employé `nom`, et l'entrée du journal qui la dit. */
export function conscienceTiree(cat: ReturnType<typeof catalogueDu>, jet: number, nom: PlayerText): { rangee: string; dite: EntreeDuJournal } {
  const rangee = garanti(findTableEntry(findEffectTableById(CONSCIENCE_PROFESSIONNELLE, cat).entries, jet).id, CONSCIENCE_PROFESSIONNELLE, 'id de rangée');
  return { rangee, dite: entreeDeDonnee({ category: 'effectTableRows', id: rangee }, { nature: 'conscienceTiree', jet, nom }) };
}

/** Joue l'op `o` pour le héros `heroId` : la Conscience professionnelle tirée d'une unité de la marque de son établissement,
 *  rangée selon elle (`rangerSelonSaConscience`) ; la demande du dé tant qu'il n'est pas tombé ; rien règle éteinte, ou sans
 *  établissement. AA 09 l.450-471 */
export function tirerLaConscience(get: Get, set: Set, { op, sorte, marque }: Extract<GameOp, { op: 'tirerLaConscience' }>, heroId: string, des: ReadonlyMap<string, number> | undefined): EntreeDuJournal[] | DemandeDe {
  const cat = catalogueDu(get());
  const bien = bienDuHeros(get(), heroId, sorte.id);
  if (!bien || !regle(CONSCIENCE_PROFESSIONNELLE, cat)) return [];
  const nom = dataLabel(garanti(marqueDeLaSorte(sorte.id, marque, cat), op, 'marque de la sorte').label);
  const cle = cleDeDe(0, 'conscience');
  const jet = des?.get(cle);
  if (jet === undefined) return { cle, spec: effectTableDie(CONSCIENCE_PROFESSIONNELLE, cat), libelle: t('gages.conscience.de', { name: nom }) };
  const { rangee, dite } = conscienceTiree(cat, jet, nom);
  return [dite, ...rangerSelonSaConscience(get, set, bien, marque, rangee)];
}

/** Ouvre le dé du monde de la Conscience professionnelle du membre à gages `h`, au nom de la compagnie qui l'emploie : sa
 *  chute l'écrit à son contrat, ou le fait partir avec son avance (`TABLES`) ; rien règle éteinte, déjà tirée, ou pour un
 *  détaché. AA 09 l.450-471 */
export function tirerLaConscienceDuMembre(get: Get, set: Set, h: Combatant): void {
  const s = get();
  const cat = catalogueDu(s);
  const place = placeDuHeros(s, h.id);
  if (!place || h.gages?.conscience !== undefined || h.gages?.detacheDe !== undefined || !regle(CONSCIENCE_PROFESSIONNELLE, cat)) return;
  const label = t('gages.conscience.de', { name: nomDe(h) });
  const etape = dieStep({
    id: idDansLaSequence(get, `conscience-${h.id}`, 'test'), kind: CONSCIENCE_DU_MEMBRE, icon: 'navigation/des', worldOwner: true, label,
    spec: effectTableDie(CONSCIENCE_PROFESSIONNELLE, cat), meta: { heroId: h.id, ...metaDesVoyageurs({ compagnie: compagnieDeLaPlace(s, place) }) },
  });
  if (etape) ouvrirLEtape(get, set, etape, label);
}

const CONSCIENCE_DU_MEMBRE = 'conscienceDuMembre';
/** Les genres d'étape que ce module déclare (table `appliers`). */
export const GENRES_D_ETAPE = [CONSCIENCE_DU_MEMBRE] as const;
/** Les tables que ce module déclare au jeu (`noyau/tablesDuJeu.ts`). */
export const TABLES = {
  appliers: {
    [CONSCIENCE_DU_MEMBRE]: (get, set, { id, de, meta }) => {
      const membre = placeDuHeros(get(), String(meta?.heroId))?.heros;
      if (!membre?.gages) return {};
      const cat = catalogueDu(get());
      const { rangee, dite } = conscienceTiree(cat, garanti(de?.result, id, 'dé tombé').total, nomDe(membre));
      if (conscienceDe(rangee, cat)?.absent) return { applique: [dite, laisserPartirLeHeros(get, set, membre, 'escroc')] };
      set((s) => ecrireActeur(s, membre.id, (h) => (h.gages ? { ...h, gages: { ...h.gages, conscience: rangee } } : h)));
      return { applique: [dite] };
    },
  } satisfies PartDeTable<'appliers', typeof GENRES_D_ETAPE>,
} satisfies FragmentDeTables;
