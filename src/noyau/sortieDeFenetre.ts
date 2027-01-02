/**
 * LA SORTIE D'UNE FENÊTRE (#3367) : un seul verbe, `fenetreFermer(fenetre)`, la fenêtre en argument. Chaque fenêtre qui
 * se ferme le déclare dans son registre (`sortie`, `modalArbiter.ts`) ; son corps vit dans la table totale
 * `SortiesDeFenetre`, assemblée par `fabriquesDuNoyau.ts`. Une sortie à quorum (`quorum`) suit le chemin des fenêtres à
 * quorum (`jouerOuMarquer`, #3369), que la validation (`validationDeFenetre.ts`) partage.
 */
import { garanti } from '../lib/garanti';
import type { ActionsDuNoyau } from './actionsDuNoyau';
import type { Jeu } from './etat';
import type { Get, PatchDeFlux, Set } from './flowTypes';
import { estFenetreQuiSeFerme, sortieDeLaFenetre, type FenetreQuiSeFerme, type GesteDeFenetreDeclare, type QuiValideLaFenetre } from './modalArbiter';
import { decidingSeat, quorumAtteint, refusDeDecisionDeGroupe, siegeDuGesteDeFenetre } from './netOwnership';
import { worldSeat } from './sieges';
import { refuserGesteDuSiege } from './refusVisible';
import type { FermetureDuJet, RaisonDuRefus } from '../engine/raisonsDuRefus';
import type { GestesDe } from './classesDesActions';

/** Le verbe qui ferme une fenêtre (`ActionsDuNoyau.fenetreFermer`). */
export const VERBE_DE_SORTIE = 'fenetreFermer' as const satisfies keyof Pick<ActionsDuNoyau, 'fenetreFermer'>;

/** Le corps de la sortie de chaque fenêtre qui se ferme, que seul `fenetreFermer` appelle : une fenêtre qui déclare sa
 *  `sortie` sans corps ne compile pas. */
export type SortiesDeFenetre = { readonly [F in FenetreQuiSeFerme]: () => void };

type GesteDeclare = GesteDeFenetreDeclare<QuiValideLaFenetre>;

/** Le geste se joue-t-il au quorum : chaque siège requis s'y dit prêt (`quorum`, `mondeAuQuorum`). */
const auQuorum = (g: GesteDeclare): boolean => g.qui === 'quorum' || g.qui === 'mondeAuQuorum';

/** Les sièges que le pending de la fenêtre à quorum `g` marque prêts. */
const marquesDe = (s: Jeu, g: GesteDeclare): Readonly<Record<number, boolean>> =>
  (g.marques ? (s as unknown as Record<string, { readyBySeat?: Record<number, boolean> } | null>)[g.marques]?.readyBySeat : undefined) ?? {};

/** Le geste à quorum `g` se joue-t-il maintenant, au siège qui décide (`decidingSeat`), sur les sièges prêts
 *  `marques` : les sièges requis le sont (`quorumAtteint`), hors de l'état d'un invité, et pour `mondeAuQuorum` à l'appel
 *  du siège du monde (`worldSeat`). */
function seJoueAuQuorum(s: Jeu, g: GesteDeclare, marques: Readonly<Record<number, boolean>>): boolean {
  if (s.net.mode === 'invite' || !quorumAtteint(s, marques)) return false;
  return g.qui === 'quorum' || decidingSeat(s) === worldSeat(s);
}

/** Ce qui ferme maintenant le geste à quorum `g` : le siège qui décide s'y est déjà dit prêt, et le geste ne se joue pas
 *  encore (`quorumAttendu`) ; `null` hors quorum. */
export function fermetureDuQuorum(s: Jeu, g: GesteDeclare): FermetureDuJet | null {
  if (!auQuorum(g)) return null;
  const marques = marquesDe(s, g);
  return marques[decidingSeat(s)] && !seJoueAuQuorum(s, g, marques) ? 'quorumAttendu' : null;
}

/** Ce qui refuse maintenant le geste `g` d'une fenêtre : la fenêtre fermée, le geste du monde au siège qui ne le tient pas
 *  (`refusDeDecisionDeGroupe`), puis ce que `fermeture` ferme ; `null` : il se joue. */
export function refusDuGeste(s: Jeu, g: GesteDeclare, fermeture: () => FermetureDuJet | null): RaisonDuRefus | null {
  if (!g.ouverte(s)) return { motif: 'fenetreFermee' };
  const duMonde = g.qui === 'monde' ? refusDeDecisionDeGroupe(s) : null;
  if (duMonde) return duMonde;
  const fermee = fermeture();
  return fermee && { motif: 'jetFerme', fermeture: fermee };
}

/** Joue le geste `corps` de la fenêtre déclarée `g` ; à quorum, marque d'abord prêt le siège qui décide, et ne le joue
 *  qu'au quorum (`seJoueAuQuorum`). En solo, le quorum est l'hôte seul : le geste se joue d'un appel. */
export function jouerOuMarquer(get: Get, set: Set, g: GesteDeclare, corps: () => void): void {
  if (auQuorum(g) && g.marques) {
    const pending = (get() as unknown as Record<string, object | null>)[g.marques];
    if (!pending) return;
    const marques = { ...marquesDe(get(), g), [decidingSeat(get())]: true };
    set({ [g.marques]: { ...pending, readyBySeat: marques } } as PatchDeFlux<Jeu>);
    if (!seJoueAuQuorum(get(), g, marques)) return;
  }
  corps();
}

/** Ce qui ferme la sortie de `fenetre` maintenant : son verdict (`sortieFermee`), puis son quorum (`fermetureDuQuorum`). */
export function fermetureDeLaSortie(s: Jeu, fenetre: FenetreQuiSeFerme): FermetureDuJet | null {
  const sortie = sortieDeLaFenetre(fenetre);
  return sortie ? sortie.fermee(s) ?? fermetureDuQuorum(s, sortie) : null;
}

/** Ce qui refuse la sortie de `fenetre` venue d'une frontière (JSON d'un hôte, intention d'un siège) : une fenêtre qui
 *  ne se ferme pas, une fenêtre fermée, la sortie du monde au siège qui ne la tient pas (`refusDeDecisionDeGroupe`), ce qui ferme sa sortie maintenant
 *  (`fermetureDeLaSortie`) ; `null` : elle se joue. */
export function refusDeLaSortie(s: Jeu, fenetre: unknown): RaisonDuRefus | null {
  return estFenetreQuiSeFerme(fenetre) ? refusDeLaSortieNommee(s, fenetre) : { motif: 'fenetreSansSortie' };
}

/** Ce qui refuse la sortie de `fenetre` maintenant (`refusDeLaSortie`) ; `null` : elle se joue. */
export function refusDeLaSortieNommee(s: Jeu, fenetre: FenetreQuiSeFerme): RaisonDuRefus | null {
  const sortie = garanti(sortieDeLaFenetre(fenetre), fenetre, 'sortie déclarée');
  return refusDuGeste(s, sortie, () => fermetureDeLaSortie(s, fenetre));
}

/** Les actions que `creerSortieDeFenetre` joue. */
export interface SortieDeFenetre {
  /** Ferme la fenêtre `fenetre`, que son registre déclare se fermer (`sortie`, `modalArbiter.ts`) ; refusé, et dit,
   *  hors de ce que sa déclaration ouvre (`refusDeLaSortie`). */
  fenetreFermer: (fenetre: FenetreQuiSeFerme) => void;
}

/** La classe coop de chacun, le siège qui le joue et ce qu'il touche. */
export const gestes = {
  fenetreFermer: {
    classe: 'invité', qui: (s, siege, [fenetre]) => siegeDuGesteDeFenetre(sortieDeLaFenetre(fenetre), s, siege),
  },
} as const satisfies GestesDe<SortieDeFenetre>;

/** Le verbe de sortie du noyau sur `get`/`set` : il refuse, et le dit, la sortie que `refusDeLaSortie` refuse, sinon
 *  joue le corps de la fenêtre (`sorties`), au quorum pour une sortie à quorum. */
export function creerSortieDeFenetre(get: Get, set: Set, sorties: SortiesDeFenetre): Pick<ActionsDuNoyau, 'fenetreFermer'> {
  return {
    fenetreFermer: (fenetre) => {
      const refus = refusDeLaSortie(get(), fenetre);
      if (refus) { refuserGesteDuSiege(get, set, refus); return; }
      jouerOuMarquer(get, set, sortieDeLaFenetre(fenetre)!, sorties[fenetre]);
    },
  };
}
