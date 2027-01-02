/**
 * LE RÉSEAU DU PROPRIÉTAIRE DE L'ÉTAT (#3009) : la session coop qu'il tient (`net`), l'attribution de ses sièges
 * (`sieges.ts`) et, chez l'INVITÉ, l'enrobage des actions de l'allowlist (`verbesDInvite`) qui les fait partir en
 * intention vers l'hôte (`emettreIntentInvite`). Les actions d'origine vivent dans la fermeture de la fabrique, jamais
 * dans l'état.
 */
import type { Get, PatchDeFlux, Set } from './flowTypes';
import type { FabriqueDuNoyau } from './machinerieDuNoyau';
import type { NetState } from './etat';
import { verbesDInvite } from './intentionsDeSiege';
import { refuserGesteDuSiege } from './refusVisible';
import {
  attribuerLaCompagnie, attribuerLEmplacement, attribuerLeHeros, poserLeSiegeMJ, refusDAttribuerLaCompagnie,
  refusDAttribuerLEmplacement, refusDAttribuerLeHeros, refusDeRattacherUnParticipant, refusDuSiegeMJ,
} from './sieges';
import { rattacherLeParticipant } from './succession';
import { argsAvecIntentionLocale, preparerLIntentLocal } from './localIntent';
import { intentEluLocalement } from './targetingModes';
import { bornerLesNouvellesBandes } from './chapitreRecap';
import type { RaisonDuRefus } from '../engine/raisonsDuRefus';
import type { IdDeCompagnie, IdDeHeros } from './designations';
import type { IdParticipantDeCampagne } from './participantsDeCampagne';
import type { GestesDe } from './classesDesActions';

/**
 * Le sort d'UNE action de l'allowlist chez l'invité, dans cet ordre :
 *  - ÉLECTION LOCALE (`intentEluLocalement`) : le clic n'ouvre qu'un CHOIX D'ÉCRAN — le paramètre borné qui reste à
 *    demander — et se joue ENTIER chez le client, par son action locale. Rien ne part : le porteur élu est hors
 *    instantané, l'exécuter chez l'hôte y ferait naître un panneau étranger et n'en montrerait aucun à l'émetteur ;
 *  - sinon l'émetteur PRÉPARE chez lui ce que l'hôte ne pose pas (`preparerLIntentLocal` : l'intention qu'arme une
 *    offre jouée chez l'hôte), puis l'intent PART, avec l'intention ARMÉE ICI (`argsAvecIntentionLocale`) : elle est
 *    locale au client, l'hôte ne peut pas la relire dans son propre état, il la juge.
 */
export function emettreIntentInvite(
  get: Get,
  name: string,
  local: (...args: unknown[]) => unknown,
  envoyer: (action: string, args: unknown[]) => void,
  args: unknown[],
): void {
  if (intentEluLocalement(get, name, args)) {
    local(...args);
    return;
  }
  preparerLIntentLocal(get, name, args);
  envoyer(name, argsAvecIntentionLocale(get, name, args));
}

/** Args JSON-sûrs pour un intent : un hôte passe parfois l'ÉVÉNEMENT du clic en argument — circulaire, il ferait échouer la sérialisation et PERDRAIT l'intent
 *  (bug trouvé à l'audit coop : « Appliquer » d'invité muet). On TRONQUE la queue non
 *  sérialisable (l'événement est toujours en dernier) sans toucher aux vrais arguments. */
export function sanitizeIntentArgs(args: unknown[]): unknown[] {
  const jsonSafe = (v: unknown) => {
    try {
      JSON.stringify(v);
      return true;
    } catch {
      return false;
    }
  };
  const out = [...args];
  while (out.length && (!jsonSafe(out[out.length - 1]) || typeof out[out.length - 1] === 'function')) out.pop();
  return out;
}

/** Les actions que `creerActionsDuReseau` joue. */
export interface ActionsDuReseau {
  /** Coop : attribue le héros `heroId` au siège `siege` (`attribuerLeHeros`) ; refusé, et dit, par
   *  `refusDAttribuerLeHeros` (`noyau/sieges.ts`). */
  affecterLeHerosAuSiege: (heroId: IdDeHeros, siege: number) => void;
  affecterLeParticipantAuSiege: (participantId: IdParticipantDeCampagne, siege: number) => void;
  /** Coop : attribue l'emplacement `emplacement` de l'écran d'équipe au siège `siege` (`attribuerLEmplacement`) ;
   *  refusé, et dit, par `refusDAttribuerLEmplacement` (`noyau/sieges.ts`). */
  affecterLEmplacementAuSiege: (emplacement: number, siege: number) => void;
  /** Pose le rôle MJ au siège `siege` (`null` : l'IA) (`poserLeSiegeMJ`) ; refusé, et dit, par `refusDuSiegeMJ`
   *  (`noyau/sieges.ts`). */
  affecterLeSiegeMJ: (siege: number | null) => void;
  /** Coop : attribue la compagnie `compagnie` au siège `siege`, ou la rend au siège du monde (`null`)
   *  (`attribuerLaCompagnie`) ; refusé, et dit, par `refusDAttribuerLaCompagnie` (`noyau/sieges.ts`). MyEdO/game#5221 */
  affecterLaCompagnieAuSiege: (compagnie: IdDeCompagnie, siege: number | null) => void;
}

/** La classe coop de chacun, le siège qui le joue et ce qu'il touche. */
export const gestes = {
  affecterLeHerosAuSiege: { classe: 'hôte' },
  affecterLeParticipantAuSiege: { classe: 'hôte' },
  affecterLEmplacementAuSiege: { classe: 'hôte' },
  affecterLeSiegeMJ: { classe: 'hôte' },
  affecterLaCompagnieAuSiege: { classe: 'hôte' },
} as const satisfies GestesDe<ActionsDuReseau>;

export function creerActionsDuReseau(get: Get, set: Set) {
  let originaux: PatchDeFlux | null = null;
  /** Pose le réseau `net` et relance la bataille en cours (`reprendreLaCadence`) : qui y mène quoi a pu changer. */
  const poserLeReseau = (net: NetState) => {
    if (net === get().net) return;
    set({ net });
    get().reprendreLaCadence();
  };
  /** Pose le réseau `apres(net)`, sauf si `refus` tombe : il se dit alors au siège qui décide (`refuserGesteDuSiege`)
   *  et `net` reste inchangé. */
  const affecter = (refus: RaisonDuRefus | null, apres: (net: NetState) => NetState) => {
    if (refus !== null) {
      refuserGesteDuSiege(get, set, refus);
      return;
    }
    poserLeReseau(apres(get().net));
  };
  return {
    poserLeReseau,
    affecterLeHerosAuSiege: (heroId, siege) => {
      const { net, party } = get();
      affecter(refusDAttribuerLeHeros(net, party, heroId, siege), (n) => attribuerLeHeros(n, party, heroId, siege));
    },
    affecterLeParticipantAuSiege: (participantId, siege) => {
      const s = get();
      affecter(refusDeRattacherUnParticipant(s, participantId, siege), () => rattacherLeParticipant(s, participantId, siege));
    },
    affecterLEmplacementAuSiege: (emplacement, siege) => {
      const s = get();
      affecter(refusDAttribuerLEmplacement(s, emplacement, siege), (net) => attribuerLEmplacement({ ...s, net }, emplacement, siege));
    },
    affecterLeSiegeMJ: (siege) => affecter(refusDuSiegeMJ(get().net, siege), (n) => poserLeSiegeMJ(n, siege)),
    affecterLaCompagnieAuSiege: (compagnie, siege) => {
      const s = get();
      const refus = refusDAttribuerLaCompagnie(s, compagnie, siege);
      if (refus) return refuserGesteDuSiege(get, set, refus);
      set(attribuerLaCompagnie(s, compagnie, siege));
      bornerLesNouvellesBandes(set);
    },
    transmettreLesIntentions: (envoyer) => {
      if (originaux) return;
      const etat = get() as unknown as Record<string, unknown>;
      const sauves: Record<string, unknown> = {};
      const enrobes: Record<string, unknown> = {};
      for (const name of verbesDInvite()) {
        const fn = etat[name];
        if (typeof fn !== 'function') continue;
        const local = fn as (...args: unknown[]) => unknown;
        sauves[name] = local;
        enrobes[name] = (...args: unknown[]) =>
          emettreIntentInvite(get, name, local, (action, a) => envoyer(action, sanitizeIntentArgs(a)), args);
      }
      originaux = sauves as PatchDeFlux;
      set(enrobes as PatchDeFlux);
    },
    restaurerLesIntentions: () => {
      if (!originaux) return;
      set(originaux);
      originaux = null;
    },
  } satisfies FabriqueDuNoyau;
}
