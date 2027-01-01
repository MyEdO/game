/**
 * LA CONSCIENCE PROFESSIONNELLE (MyEdO/game#7472) : la rangée qu'un employé tire à son embauche, sous sa règle optionnelle,
 * et ce qu'il en garde (`Combatant.conscience`) ou l'établissement qui l'emploie (`MarquePosee.conscience`,
 * `noyau/personnel.ts`). Ce qu'elle change est en donnée (`conscienceDe`, `engine/gages.ts`). AA 74 l.186-206
 */
import { regle } from '../data/schemas/catalogue/catalogue';
import { effectTableDie, findEffectTableById } from '../data/schemas/catalogue/effectTables';
import { catalogueDu } from '../engine/catalogueDu';
import { CONSCIENCE_PROFESSIONNELLE, conscienceDe } from '../engine/gages';
import { entreeDeDonnee, type EntreeDuJournal } from '../engine/journal';
import { findTableEntry } from '../engine/tables';
import { t } from '../i18n';
import { nomDe } from '../engine/nom';
import type { Combatant } from '../engine/types';
import type { PlayerText } from '../i18n/playerText';
import { garanti } from '../lib/garanti';
import { applyEffects } from './effets/effets';
import { jouerFlowEntier } from './effets/marche';
import { compagnieDeLaPlace, placeDuHeros } from './compagnies';
import type { Get, Set } from './flowTypes';
import { sansCommandement } from './lieutenants';
import { ecrireActeur } from './monde/combatants';
import { laisserPartirLeSalarie } from './compositionDuGroupe';
import { deEnSilence, dieStep } from './etapesSansTest';
import { idDansLaSequence, ouvrirLEtape } from './rollSeam';
import type { FragmentDeTables, PartDeTable } from './tablesPosees';
import { metaDesVoyageurs } from './voyageursDuTrajet';

/** La Conscience professionnelle tirée au dé `jet` pour l'employé `nom`, et l'entrée du journal qui la dit au MJ (`auMJ`). */
export function conscienceTiree(cat: ReturnType<typeof catalogueDu>, jet: number, nom: PlayerText): { rangee: string; dite: EntreeDuJournal } {
  const rangee = garanti(findTableEntry(findEffectTableById(CONSCIENCE_PROFESSIONNELLE, cat).entries, jet).id, CONSCIENCE_PROFESSIONNELLE, 'id de rangée');
  return { rangee, dite: { ...entreeDeDonnee({ category: 'effectTableRows', id: rangee }, { nature: 'conscienceTiree', jet, nom }), auMJ: true } };
}

/** Le dé d'une Conscience professionnelle tombé en silence ; `undefined` quand le MJ le tire (`deEnSilence`). AA 74 l.190 */
export const conscienceEnSilence = (get: Get): number | undefined => deEnSilence(get, effectTableDie(CONSCIENCE_PROFESSIONNELLE, catalogueDu(get())));

/** Le héros `employeur` congédie l'employé `nom` à la Conscience professionnelle `rangee` : ce qu'elle y attache (`conge`) se
 *  joue sur lui. AA 74 l.198 */
export function subirUnConge(get: Get, set: Set, employeur: string, rangee: string | undefined, nom: PlayerText): void {
  const conge = conscienceDe(rangee, catalogueDu(get()))?.conge;
  if (conge) jouerFlowEntier(applyEffects(get, set, [{ type: 'ops', on: 'heros', heroId: employeur, ops: conge, label: t('gages.renvoi', { name: nom }) }], undefined, undefined, { heroId: employeur }));
}

/** Tire la Conscience professionnelle du membre `h` : en silence, ou par le dé du monde que le MJ jette au nom de la compagnie
 *  qui l'emploie (`conscienceEnSilence`) ; rien règle éteinte, déjà tirée, pour un détaché, ou pour qui ne commande personne
 *  (`sansCommandement`) : bête, sans-esprit, franc-tireur au contrat de sa fiche (`contratDe`). AA 74 l.186-206 */
export function tirerLaConscienceDuMembre(get: Get, set: Set, h: Combatant): void {
  const s = get();
  const cat = catalogueDu(s);
  const place = placeDuHeros(s, h.id);
  if (!place || h.conscience !== undefined || h.gages?.detacheDe !== undefined || sansCommandement(h, cat) || !regle(CONSCIENCE_PROFESSIONNELLE, cat)) return;
  const enSilence = conscienceEnSilence(get);
  if (enSilence !== undefined) return void get().ecrireAuJournal(engagerLaConscience(get, set, h, enSilence), compagnieDeLaPlace(s, place));
  const label = t('gages.conscience.de', { name: nomDe(h) });
  const etape = dieStep({
    id: idDansLaSequence(get, `conscience-${h.id}`, 'test'), kind: CONSCIENCE_DU_MEMBRE, icon: 'navigation/des', worldOwner: true, auMJ: true, label,
    spec: effectTableDie(CONSCIENCE_PROFESSIONNELLE, cat), meta: { heroId: h.id, ...metaDesVoyageurs({ compagnie: compagnieDeLaPlace(s, place) }) },
  });
  if (etape) ouvrirLEtape(get, set, etape, label);
}

/** La Conscience professionnelle tirée au dé `jet` écrite à la fiche du membre `h`, ou son départ ; rend les entrées du
 *  journal. AA 74 l.186-206 */
function engagerLaConscience(get: Get, set: Set, h: Combatant, jet: number): EntreeDuJournal[] {
  const cat = catalogueDu(get());
  const { rangee, dite } = conscienceTiree(cat, jet, nomDe(h));
  if (conscienceDe(rangee, cat)?.absent) return [dite, laisserPartirLeSalarie(get, set, h, 'escroc')];
  set((s) => ecrireActeur(s, h.id, (membre) => ({ ...membre, conscience: rangee })));
  return [dite];
}

const CONSCIENCE_DU_MEMBRE = 'conscienceDuMembre';
/** Les genres d'étape que ce module déclare (table `appliers`). */
export const GENRES_D_ETAPE = [CONSCIENCE_DU_MEMBRE] as const;
/** Les tables que ce module déclare au jeu (`noyau/tablesDuJeu.ts`). */
export const TABLES = {
  appliers: {
    [CONSCIENCE_DU_MEMBRE]: (get, set, { id, de, meta }) => {
      const membre = placeDuHeros(get(), garanti(meta?.heroId, id, 'membre à la conscience'))?.heros;
      return membre ? { applique: engagerLaConscience(get, set, membre, garanti(de?.result, id, 'dé tombé').total) } : {};
    },
  } satisfies PartDeTable<'appliers', typeof GENRES_D_ETAPE>,
} satisfies FragmentDeTables;
