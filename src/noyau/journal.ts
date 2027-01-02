/** Journal de la partie : son puits unique (#319, #939). */
import { fixedJetOpen } from './fixedDieMark';
import type { Get, SetDesClesReservees } from './flowTypes';
import type { FabriqueDuNoyau } from './machinerieDuNoyau';
import { bus, EVT } from './bus';
import type { EntreeDuJournal, FaitDuTour } from '../engine/journal';
import type { Jeu } from './etat';
import { conditionCtxDe } from './bourseFlow';
import { compagnieDeLaPlace, compagnieTenante, herosDuGroupeEmployes, placeDuHeros } from './compagnies';
import type { IdDeCompagnie } from './designations';
import { inBattleId } from './monde/combatants';
import { horsDeSaVue } from './vueDesBandes';
import { visiblePlaces } from './routesDuPlan';

/** Où se tient le héros ou la compagnie `id` pour le groupe de `s` : loin de lui, tenu par une compagnie de l'IA
 *  (`compagnieTenante`) ; auprès de lui, dans la sienne, celle qui emploie l'un des siens (`herosDuGroupeEmployes`) ou celle
 *  d'un siège ; `undefined` pour un autre `id`. */
function placePourLeGroupe(s: Jeu, id: string): 'loin' | 'aupres' | undefined {
  const tenante = compagnieTenante(s, id)?.id;
  if (tenante === undefined) return placeDuHeros(s, id) ? 'aupres' : undefined;
  return tenante === s.compagnieDuGroupe || herosDuGroupeEmployes(s, tenante).length ? 'aupres' : 'loin';
}

/** L'entrée `entree` que porte `porteur` (un héros ou une compagnie, celle que rejoint une recrue levée) arrive-t-elle loin
 *  du groupe de `s` : ce que porte ou subit qui se tient loin, sans personne auprès de lui (`placePourLeGroupe`) ;
 *  des nouvelles du monde, seul un secret (`estUnSecret`). MyEdO/game#7574 */
function arriveAilleurs(s: Jeu, entree: EntreeDuJournal, porteur: string | undefined): boolean {
  if (estUneNouvelle(entree)) return entree.sorte === 'tour' && estUnSecret(s, entree.fait);
  const sujet = entree.sorte === 'fait' ? entree.fait.cible : entree.sorte === 'geste' ? entree.acteur?.id : undefined;
  const places = [porteur, sujet].map((id) => id === undefined ? undefined : placePourLeGroupe(s, id));
  return places.includes('loin') && !places.includes('aupres');
}

/** L'entrée `entree` au point de vue de la compagnie `compagnie` : le camp de son fait est `groupe` pour l'un des siens, et `neutre`, à défaut
 *  d'un camp de bataille, pour le héros d'une autre compagnie. PUR. MyEdO/game#5690 */
export function vueParLaCompagnie(s: Jeu, entree: EntreeDuJournal, compagnie: IdDeCompagnie): EntreeDuJournal {
  const place = entree.sorte === 'fait' ? placeDuHeros(s, entree.fait.cible) : undefined;
  if (entree.sorte !== 'fait' || !place) return entree;
  const camp = compagnieDeLaPlace(s, place) === compagnie ? 'groupe' : entree.fait.camp === 'groupe' ? 'neutre' : entree.fait.camp;
  return { ...entree, fait: { ...entree.fait, camp } };
}

/** Le fait du tour `fait` est-il un secret pour le groupe : la rumeur qu'apprend une compagnie loin de lui
 *  (`placePourLeGroupe`), ce que font les seules bandes qu'il ne voit pas (`horsDeSaVue`, MyEdO/game#7875), ou un fait qui nomme un lieu caché (`nommeUnLieuCache`), sauf la levée de qui vient lui prendre un lieu ; aucun sans un héros au
 *  groupe. MyEdO/game#7128 */
export function estUnSecret(s: Jeu, fait: FaitDuTour): boolean {
  if (!s.party.length) return false;
  if (fait.genre === 'levee' && fait.pretention?.tenante.id === s.compagnieDuGroupe) return false;
  if (fait.genre === 'rumeur' && placePourLeGroupe(s, fait.compagnie.id) === 'loin') return true;
  return horsDeSaVue(s, s.compagnieDuGroupe, fait) || nommeUnLieuCache(s, fait);
}

/** Le fait du tour `fait` nomme-t-il un lieu hors du brouillard du groupe (`visiblePlaces`) ? MyEdO/game#7128 */
export function nommeUnLieuCache(s: Jeu, fait: FaitDuTour): boolean {
  const caches = new Set<string>((s.worldMap?.places ?? []).filter((p) => p.when !== undefined).map((p) => p.id));
  if (!caches.size) return false;
  for (const p of visiblePlaces(s.worldMap!, conditionCtxDe(s))) caches.delete(p.id);
  return nommeLUn(fait, caches);
}

/** Le fait du tour `fait` nomme-t-il l'un des `ids` ? PUR. */
export const nommeLUn = (fait: FaitDuTour, ids: ReadonlySet<string>): boolean =>
  Object.values(fait).flat(2).some((v) => typeof v === 'object' && v !== null && 'id' in v && ids.has(String(v.id)));

/** L'entrée est-elle une nouvelle du monde : un fait du tour, l'état d'un lieu ? */
const estUneNouvelle = (e: EntreeDuJournal): boolean => e.sorte === 'tour' || e.sorte === 'etatDuLieu';

/** Combien d'entrées de chaque sorte, nouvelles du monde ou vie du groupe, le journal garde avant ses 40 dernières : la
 *  partie reprise les relit (`journalRelu`, `src/hote/jouerLeJeu.ts`). MyEdO/game#7160 */
const LISIBLES_GARDEES = 160;
/** Les places des entrées de `journal` gardées avant ses 40 dernières : celles que rien ne marque `ailleurs`. */
const anciennesLisibles = (journal: readonly EntreeDuJournal[]): number[] => {
  const lisibles = journal.slice(0, -40).flatMap((e, i) => (e.ailleurs ? [] : [i]));
  const dernieres = (nouvelles: boolean) => lisibles.filter((i) => estUneNouvelle(journal[i]) === nouvelles).slice(-LISIBLES_GARDEES);
  return [...dernieres(false), ...dernieres(true)].sort((a, b) => a - b);
};

/** Le journal d'une partie ou d'une compagnie, ses repères du même ordre. */
export type JournalTenu = Pick<Jeu, 'journal' | 'reperesDuJournal'>;

/** Le journal `tenu` et les entrées `entrees` qui s'y ajoutent, écrites à l'heure et au rang de `s`, à la borne du journal :
 *  ses anciennes lisibles (`anciennesLisibles`) et ses 40 dernières lignes gardées. PUR. */
export function journalAvec({ journal, reperesDuJournal }: JournalTenu, entrees: Jeu['journal'], { gameTime, lignesAuJournal }: Pick<Jeu, 'gameTime' | 'lignesAuJournal'>): JournalTenu {
  const anciennes = anciennesLisibles(journal);
  return {
    journal: [...anciennes.map((i) => journal[i]), ...journal.slice(-40), ...entrees],
    reperesDuJournal: [...anciennes.map((i) => reperesDuJournal[i]), ...reperesDuJournal.slice(-40), ...entrees.map((_, i) => ({ rang: lignesAuJournal + i, heure: gameTime }))],
  };
}

export function creerActionsDuJournal(get: Get, set: SetDesClesReservees) {
  return {
    // PUITS UNIQUE du journal : c'est ici — et nulle part ailleurs — qu'un jet dont le joueur a SAISI la
    // valeur laisse sa provenance (arbitrage #939 : marqué PARTOUT, rangée ET journal), et qu'un fait du tour entre à
    // l'archive (`faitsDuTour`) au rang de son entrée (MyEdO/game#7008), et que ce qui arrive loin du groupe se marque
    // (`arriveAilleurs`), le camp d'un fait dit du groupe, hors de la bataille (`vueParLaCompagnie`). Une entrée écrite pendant une levée se range à elle (`Jeu.levee`), qui en écrit une seule à sa
    // clôture (`sousLaLevee`). MyEdO/game#7529
    ecrireAuJournal: (msg, porteur) => {
      const deFixe = fixedJetOpen(get());
      const entrees = (Array.isArray(msg) ? msg : [msg])
        .map((entree) => ({ ...(entree.sorte === 'fait' && inBattleId(get().battle, entree.fait.cible) ? entree : vueParLaCompagnie(get(), entree, get().compagnieDuGroupe)), ...(deFixe ? { deFixe: entree.deFixe ?? true } : {}), ...(arriveAilleurs(get(), entree, porteur) ? { ailleurs: true as const } : {}) }));
      const { lignesAuJournal: rang, levee } = get();
      if (levee) {
        set({ levee: { ...levee, entrees: [...levee.entrees, ...entrees] } });
        return rang;
      }
      const faits = entrees.flatMap((e, i) => (e.sorte === 'tour' ? [{ rang: rang + i, fait: e.fait }] : []));
      set((s) => ({
        ...journalAvec(s, entrees, s),
        lignesAuJournal: s.lignesAuJournal + entrees.length,
        ...(faits.length ? { faitsDuTour: [...s.faitsDuTour, ...faits] } : {}),
      }));
      for (const entree of entrees) bus.emit(EVT.LIGNE_AU_JOURNAL, { entree });
      return rang;
    },
    reprendreLeJournal: ({ journal, reperesDuJournal }) => {
      const derniere = Math.max(0, get().lignesAuJournal - 1);
      set({ journal, reperesDuJournal: reperesDuJournal.map(({ rang, heure }) => ({ rang: Math.min(rang, derniere), heure })) });
    },
  } satisfies FabriqueDuNoyau;
}
