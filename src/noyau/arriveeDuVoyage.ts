/** LA PHASE D'ARRIVÉE d'un voyage, par toute voie : la fin de voyage, les soins du relais, les maladies de la route et l'arrivée du profil. EDOC 055 l.11-15 */
import { sansLOrdre } from './possessionsFlow';
import { cleDeMaladieDeVoyage } from './expositionAMaladie';
import { arriverAuLieu } from './lieuFlow';
import { betesHorsRencontre } from './monde/combatants';
import { emitCombatEvent } from './combatEvents';
import { touchActors } from './combatOrParty';
import { type MapPlace, profilDeVoyageDeLaRoute } from './worldMap';
import { possessionLabel } from '../engine/possession';
import { sequellesDeLaBete } from '../engine/travelTables';
import { jouerLeFlowDeLaCompagnie } from './effets/effets';
import { entreesDeLEmission } from './effets/journal';
import { declareDisease } from '../engine/disease';
import { regle } from '../data/schemas/catalogue/catalogue';
import { cloreLEtapeDeRepos } from '../engine/rest';
import { dayIndex } from '../engine/clock';
import { referentDesVoyageurs } from './rencontresDeVoyage';
import { t } from '../i18n';
import { effectifDesVoyageurs, type VoyageursDuTrajet } from './compagnies';
import type { Get, Set } from './flowTypes';
import { entreeDeDonnee, type EntreeDuJournal } from '../engine/journal';
import { dataLabel } from '../data/schemas/dataLabel';

/** ÉMETTEUR UNIQUE d'`onFinDuVoyage` : le trajet des `voyageurs` s'achève à son lieu d'arrivée. DSLF 079 l.69 */
function emettreLaFinDuVoyage(get: Get, set: Set, voyageurs: VoyageursDuTrajet): void {
  const audience = effectifDesVoyageurs(get(), voyageurs).filter((h) => !h.dead);
  get().ecrireAuJournal(entreesDeLEmission(get, set, (sink) => emitCombatEvent('onFinDuVoyage', { get, set, battle: null, audience, sink })));
}

/** Le groupe arrive au lieu `to` au terme de son trajet par la route `route` : il y entre (`arriverAuLieu`), et sa Phase
 *  d'arrivée se joue (`jouerLArrivee`). */
export function arriverAuTerme(get: Get, set: Set, to: MapPlace, route: string): void {
  arriverAuLieu(get, set, to);
  jouerLArrivee(get, set, 'groupe', route);
}

/** La Phase d'arrivée des `voyageurs`, au lieu où mène la route `route` : leur fin de voyage s'émet, puis, sous la règle
 *  `voyage-etapes`, leur référent joue pour eux l'`arrivee` du profil de voyage de la route. EDOC 055 l.11, l.15 */
export function jouerLArrivee(get: Get, set: Set, voyageurs: VoyageursDuTrajet, route: string): void {
  emettreLaFinDuVoyage(get, set, voyageurs);
  const { worldMap, catalogue } = get();
  const { arrivee } = profilDeVoyageDeLaRoute(worldMap, route, catalogue);
  if (!arrivee || !regle('voyage-etapes', catalogue)) return;
  get().ecrireAuJournal(jouerLeFlowDeLaCompagnie(get, set, referentDesVoyageurs(get(), voyageurs), arrivee, t('step.phaseDArrivee')).applique);
}

/** Les soins de la Phase d'arrivée des `voyageurs`, par toute voie : le relais (`travelArrivalCare`), puis les maladies
 *  contractées en route (`declareArrivalDiseases`) depuis l'empreinte `atStart` du départ, sous la règle `voyage-etapes`, aucune sans elle. EDOC 055 l.13 */
export const soignerALArrivee = (get: Get, set: Set, voyageurs: VoyageursDuTrajet, atStart: readonly string[]): EntreeDuJournal[] =>
  [...travelArrivalCare(get, set, voyageurs), ...(regle('voyage-etapes', get().catalogue) ? declareArrivalDiseases(get, set, voyageurs, atStart) : [])];

/**
 * PHASE D'ARRIVÉE, volet maladies — EDOC 055 l.13. Toute maladie encore en INCUBATION qui n'était pas
 * portée au départ (`plan.diseasesAtStart`) a été contractée sur la route : elle se déclare ici, par la
 * bascule unique `declareDisease`. Kind-agnostique — aucune maladie n'est nommée.
 */
function declareArrivalDiseases(get: Get, set: Set, voyageurs: VoyageursDuTrajet, atStart: readonly string[]): EntreeDuJournal[] {
  const avant = new Set(atStart);
  const lines: EntreeDuJournal[] = [];
  for (const h of [...effectifDesVoyageurs(get(), voyageurs), ...betesHorsRencontre(get(), voyageurs)]) {
    for (const dz of h.diseases ?? []) {
      if (dz.phase !== 'incubation' || avant.has(cleDeMaladieDeVoyage(h.id, dz.id))) continue;
      lines.push(...declareDisease(h, dz));
      dz.vecueJusqua = get().gameTime;
    }
  }
  if (lines.length) set(touchActors(get()));
  return lines;
}

/**
 * Soins de l'ARRIVÉE au relais : le maréchal-ferrant remplace le fer (EDOC 043 l.32), la sellerie est
 * réparée (EDOC 043 l.39), la bête boiteuse est laissée aux bons soins de l'étape, chacune des séquelles d'une bête selon sa rangée. EDOC 043 l.32/39 — silence
 * sur coût/durée, valeur maison : on les résout gratuitement à l'arrivée (Patte brisée, elle, a coûté
 * la bête en route). L'arrivée finit l'Étape, et l'Étape de repos avec elle (EDOC 053 l.50).
 */
function travelArrivalCare(get: Get, set: Set, voyageurs: VoyageursDuTrajet): EntreeDuJournal[] {
  const lines: EntreeDuJournal[] = [];
  const heroById = new Map(effectifDesVoyageurs(get(), voyageurs).map((h) => [h.id, h]));
  for (const h of heroById.values()) cloreLEtapeDeRepos(h, dayIndex(get().gameTime));
  let touched = false;
  const possessions = get().possessions.map((p) => {
    if (p.nature !== 'bete' || !heroById.has(p.ownerId) || p.location.kind !== 'avec-son-proprietaire') return p;
    const soignees = sequellesDeLaBete(p, get().catalogue).filter((i) => !i.mount?.notHealedByCare).map((i) => i.id);
    if (!soignees.length) return p;
    lines.push(...soignees.map((id) => entreeDeDonnee({ category: 'incidentsMonture', id }, { nature: 'sequelleDeMonte', animal: dataLabel(possessionLabel(p, get().catalogue)), levee: true })));
    touched = true;
    return { ...p, mountInjuries: p.mountInjuries?.filter((id) => !soignees.includes(id)), forcage: sansLOrdre(p.forcage) };
  });
  if (touched) set({ possessions });
  return lines;
}
