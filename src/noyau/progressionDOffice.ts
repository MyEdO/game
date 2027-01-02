/**
 * LE PLAN SUIVI D'OFFICE (`ReglageDuTour.planDOffice`, MyEdO/game#7875) : à la clôture d'une semaine, chaque membre d'une bande de joueur
 * réglé ainsi (`suitDOffice`) dépense ses PX selon son plan conseillé, sans rien acheter (`depenserLesPxDuPlan`), hors de toute Période
 * intermédiaire : un passage qui prend une Activité s'y refuse (`refusDuChangementDeCarriere`). CRB 048 l.43-45, l.70-72
 */
import type { Combatant } from '../engine/types';
import type { RaisonDuRefus } from '../engine/raisonsDuRefus';
import { nomDe } from '../engine/nom';
import { garanti } from '../lib/garanti';
import { designeLaCompagnie, effectifDeLaCompagnie, estDUnJoueur, membreParId, placeDuHeros } from './compagnies';
import { jouerPourLIA } from './piloteDeCascade';
import { depenserLesPxDuPlan } from './delegationDuPlan';
import type { IdDeHerosPlace } from './designations';
import type { Jeu } from './etat';
import type { Get, Set as SetFn } from './flowTypes';
import type { FabriqueDuNoyau } from './machinerieDuNoyau';
import { ecrireActeur } from './monde/combatants';
import { refuserGeste } from './refusVisible';
import type { GestesDe } from './classesDesActions';

/** Le membre `h` suit-il son plan d'office : son réglage (`Combatant.suitSonPlan`), sinon tout Homme de main (`Combatant.patron`). PUR. MyEdO/game#7875 */
export const suitDOffice = (h: Pick<Combatant, 'suitSonPlan' | 'patron'>): boolean => h.suitSonPlan ?? h.patron !== undefined;

/** Ce qui empêche de régler la progression du héros `heros` ; `null` : elle se règle. PUR. */
export function refusDeFixerLaProgression(s: Jeu, heros: string): RaisonDuRefus | null {
  if (!s.reglageDuTour?.planDOffice) return { motif: 'aucunTour' };
  return placeDuHeros(s, heros) ? null : { motif: 'horsDesPlaces' };
}

/** Les plans suivis d'office de la semaine, une entrée au journal par bande qui y a dépensé des PX, ce que chacun a acquis compris : ce que chaque achat écrit se
 *  range à la levée ouverte (`Jeu.levee`) et n'en sort pas. */
export function suivreLesPlansDOffice(get: Get, set: SetFn): void {
  const s = get();
  if (!s.reglageDuTour?.planDOffice) return;
  for (const { id } of s.compagnies.filter((c) => estDUnJoueur(c) && !c.candidats)) {
    const suivants = effectifDeLaCompagnie(get(), id).filter((h) => !h.dead && suitDOffice(h) && (h.xp ?? 0) > 0);
    const progres = get().leverUneRecrue(() => {
      const acquis = suivants.flatMap((h) => {
        const avant = get().levee!.entrees.length;
        jouerPourLIA(get, h.id, () => depenserLesPxDuPlan(get, set, h.id));
        return (membreParId(get(), h.id)?.xp ?? 0) < (h.xp ?? 0)
          ? [{ heros: { id: h.id, nom: nomDe(h) }, acquis: get().levee!.entrees.slice(avant).flatMap((e) => (e.sorte === 'fait' && e.fait.genre === 'acquis' ? [e.fait.acquis] : [])) }] : [];
      });
      set((etat: Jeu) => ({ levee: { ...garanti(etat.levee, 'levee', 'levée en cours'), entrees: [] } }));
      return acquis;
    }, id);
    if (progres.length) get().ecrireAuJournal({ sorte: 'tour', fait: { genre: 'plans-suivis', numero: get().tourDeCampagne!.numero, compagnie: designeLaCompagnie(get(), id), hommes: progres.length, progres } }, id);
  }
}

/** Les actions que `creerActionsDeLaProgression` joue. */
export interface ActionsDeLaProgression {
  /** Règle si un membre suit son plan d'office ou à la main (`noyau/progressionDOffice.ts`). MyEdO/game#7875 */
  fixerLaProgression: (herosPlaceId: IdDeHerosPlace, dOffice: boolean) => void;
}

/** La classe coop de chacun, le siège qui le joue et ce qu'il touche. */
export const gestes = {
  fixerLaProgression: { classe: 'invité', qui: 'arg0' },
} as const satisfies GestesDe<ActionsDeLaProgression>;

export function creerActionsDeLaProgression(get: Get, set: SetFn) {
  return {
    fixerLaProgression: (herosPlaceId: IdDeHerosPlace, dOffice: boolean) => {
      const refus = refusDeFixerLaProgression(get(), herosPlaceId);
      if (refus) return void refuserGeste(get, set, refus);
      set((s: Jeu) => ecrireActeur(s, [herosPlaceId], (h) => ({ ...h, suitSonPlan: dOffice })));
    },
  } satisfies FabriqueDuNoyau;
}
