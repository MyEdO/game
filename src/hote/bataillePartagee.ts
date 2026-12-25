/** LA BATAILLE ENTRE JOUEURS CHEZ L'HÔTE (MyEdO/game#6358) : la partie dérivée d'une affaire que plusieurs sièges se livrent,
 *  jouée par leurs seules intentions, et ce que chacun en voit (`partieVueDuSiege`). Le transport (la table du salon) et
 *  l'écran sont à l'appelant. */
import {
  instantaneDeLaCoop,
  joueursDeLaRencontre,
  partieVueDuSiege,
  snapshotSave,
  type Jeu,
  type ResultatDeLAppel,
  type SaveGame,
} from '../noyau/index';
import { jouerLIntentionRecue } from './geste';
import { jouerLeResultat, type CoupJoue, type PartieDeLHote } from './jouerLeJeu';
import { tableTotale } from '../lib/tableTotale';
import { choisirSansJoueur, rencontreParReprise, temoinDeLaRencontre, type IssueDeRencontre } from './rencontre';

type Reseau = Jeu['net'];

/** Le réseau `net` tel que le lit une bataille : un siège en reconnexion y tient encore sa bande, que nul ne joue avant sa
 *  fermeture (`fermerLeSiege`). PUR. */
const pendantLaGrace = (net: Reseau): Reseau =>
  ({ ...net, presence: tableTotale(Object.keys(net.presence), () => 'present') });

/** La bataille tenue par l'hôte. */
export interface BataillePartagee {
  /** Les sièges qui s'y battent, en reconnexion compris. */
  joueurs(): number[];
  /** La partie que le siège `siege` ouvre : ce qu'il voit (`vue`), sans les dés de la bataille. */
  partie(siege: number): SaveGame;
  /** L'instantané de ce que voit le siège `siege`. */
  vue(siege: number): Record<string, unknown>;
  /** Joue l'intention `action(...args)` du siège `siege` ; rend son refus. */
  jouer(siege: number, action: string, args: unknown[]): string | null;
  /** Suit le réseau du monde. */
  poserLeReseau(net: Reseau): void;
  /** Reprend la bataille à la cadence de l'hôte. */
  reprendreLaCadence(): void;
  fermer(): void;
}

/** Tient la bataille ouverte dans `derivee`, depuis les résultats `recus` de son ouverture, sous le réseau `net` du monde.
 *  `changee` à chaque écriture ; `finie`, une fois, avec le travail qui en rend l'issue : celle que ses joueurs ont close, ou,
 *  tous leurs sièges fermés, celle que l'ordinateur joue. */
export function tenirLaBataille(
  { derivee, recus, net, changee, finie }: {
    derivee: PartieDeLHote; recus: CoupJoue['resultats']; net: Reseau; changee: () => void;
    finie: (issue: () => Generator<void, IssueDeRencontre['issue']>) => void;
  },
): BataillePartagee {
  const { partie } = derivee;
  const clore = temoinDeLaRencontre(partie.etat());
  let close = false;
  /** Clôt la bataille sur l'issue `jouee`, ou, sans elle, sur celle que l'ordinateur joue depuis `reprises`. */
  const finir = (jouee: IssueDeRencontre['issue'] | null, reprises: CoupJoue['resultats'] = []): void => {
    close = true;
    sourd();
    finie(function* () { return jouee ?? (yield* rencontreParReprise(derivee, reprises, { choisir: choisirSansJoueur })).issue; });
  };
  const suivre = (r: ResultatDeLAppel): void => {
    let issue: IssueDeRencontre['issue'] | null = null;
    jouerLeResultat(derivee, r, null, () => { issue ??= clore(partie.etat())?.issue ?? null; });
    if (issue !== null && !close) finir(issue);
  };
  const suivreLeReseau = (suivant: Reseau): void => {
    if (close) return;
    partie.etat().poserLeReseau(pendantLaGrace(suivant));
    if (joueursDeLaRencontre(partie.etat()).length) return suivre(partie.relever());
    finir(null, [partie.relever()]);
  };
  const sourd = partie.abonner(changee);
  const enVue = (siege: number): ReturnType<typeof partie.etat> => partieVueDuSiege(partie.etat(), siege);
  const vue = (siege: number): Record<string, unknown> => instantaneDeLaCoop(enVue(siege));
  for (const r of recus) suivre(r);
  suivreLeReseau(net);
  return {
    joueurs: () => (close ? [] : joueursDeLaRencontre(partie.etat())),
    partie: (siege) => ({ ...snapshotSave(enVue(siege), new Date().toISOString()), tirage: 0, data: vue(siege) as unknown as SaveGame['data'] }),
    vue,
    jouer(siege, action, args) {
      const joues: ResultatDeLAppel[] = [];
      const refus = jouerLIntentionRecue({ etat: partie.etat, envoyer: (intention) => {
        const r = partie.envoyer(intention);
        joues.push(r);
        return r;
      } }, action, args, siege);
      joues.forEach(suivre);
      return refus ?? null;
    },
    poserLeReseau: suivreLeReseau,
    reprendreLaCadence: () => { if (!close) suivre(partie.reprendreLaCadence()); },
    fermer() {
      close = true;
      sourd();
      partie.fermer();
    },
  };
}
