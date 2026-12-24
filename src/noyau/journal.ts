/** Journal de la partie : son puits unique (#319, #939). */
import { fixedJetOpen } from './fixedDieMark';
import type { Get, SetDesClesReservees } from './flowTypes';
import type { FabriqueDuNoyau } from './machinerieDuNoyau';
import { bus, EVT } from './bus';
import type { EntreeDuJournal } from '../engine/journal';
import type { Jeu } from './etat';
import { compagnieTenante, herosDuGroupeEmployes, placeDuHeros } from './compagnies';

/** Où se tient le héros ou la compagnie `id` pour le groupe de `s` : loin de lui, tenu par une compagnie de l'IA
 *  (`compagnieTenante`) ; auprès de lui, dans la sienne, celle qui emploie l'un des siens (`herosDuGroupeEmployes`) ou celle
 *  d'un siège ; `undefined` pour un autre `id`. */
function placePourLeGroupe(s: Jeu, id: string): 'loin' | 'aupres' | undefined {
  const tenante = compagnieTenante(s, id)?.id;
  if (tenante === undefined) return placeDuHeros(s, id) ? 'aupres' : undefined;
  return tenante === s.compagnieDuGroupe || herosDuGroupeEmployes(s, tenante).length ? 'aupres' : 'loin';
}

/** L'entrée `entree` que porte `porteur` (un héros ou une compagnie) arrive-t-elle loin du groupe de `s` : un tirage de la
 *  levée (`Jeu.levee`), ou ce que porte ou subit qui se tient loin, sans personne auprès de lui (`placePourLeGroupe`) ;
 *  jamais une nouvelle du monde, fait du tour ou état d'un lieu. MyEdO/game#7574 */
function arriveAilleurs(s: Jeu, entree: EntreeDuJournal, porteur: string | undefined): boolean {
  if (entree.sorte === 'tour' || entree.sorte === 'etatDuLieu') return false;
  if (s.levee) return true;
  const places = [porteur, entree.sorte === 'fait' ? entree.fait.cible : undefined].map((id) => id === undefined ? undefined : placePourLeGroupe(s, id));
  return places.includes('loin') && !places.includes('aupres');
}

/** Le journal `journal` et les entrées `entrees` qui s'y ajoutent, à la borne du journal : ses 40 dernières lignes gardées. PUR. */
export const journalAvec = (journal: Jeu['journal'], entrees: Jeu['journal']): Jeu['journal'] => [...journal.slice(-40), ...entrees];

export function creerActionsDuJournal(get: Get, set: SetDesClesReservees) {
  return {
    // PUITS UNIQUE du journal : c'est ici — et nulle part ailleurs — qu'un jet dont le joueur a SAISI la
    // valeur laisse sa provenance (arbitrage #939 : marqué PARTOUT, rangée ET journal), et qu'un fait du tour entre à
    // l'archive (`faitsDuTour`) au rang de son entrée (MyEdO/game#7008), et que ce qui arrive loin du groupe se marque
    // (`arriveAilleurs`).
    ecrireAuJournal: (msg, porteur) => {
      const deFixe = fixedJetOpen(get());
      const entrees = (Array.isArray(msg) ? msg : [msg])
        .map((entree) => ({ ...entree, ...(deFixe ? { deFixe } : {}), ...(arriveAilleurs(get(), entree, porteur) ? { ailleurs: true as const } : {}) }));
      const rang = get().lignesAuJournal;
      const faits = entrees.flatMap((e, i) => (e.sorte === 'tour' ? [{ rang: rang + i, fait: e.fait }] : []));
      set((s) => ({
        journal: journalAvec(s.journal, entrees),
        lignesAuJournal: s.lignesAuJournal + entrees.length,
        ...(faits.length ? { faitsDuTour: [...s.faitsDuTour, ...faits] } : {}),
      }));
      for (const entree of entrees) bus.emit(EVT.LIGNE_AU_JOURNAL, { entree });
      return rang;
    },
    reprendreLeJournal: (journal) => set({ journal }),
  } satisfies FabriqueDuNoyau;
}
