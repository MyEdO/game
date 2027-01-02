/**
 * LES SECOURS (MyEdO/game#7967) : quand plus personne du groupe ne tient debout à un lieu, hors d'un combat, d'une route et d'une
 * conversation, les gens du lieu s'en occupent, comme le jeu le dit (`secoursSchema`), et ce que ses morts portaient d'utile
 * passe à ses vivants (`partagerLesSacs`, `verserLesBourses`). La règle
 * `groupe-evanoui-se-reveille` dit encore quand le groupe est perdu (`checkPartyWiped`).
 */
import type { Effect, Flow } from '../data/schemas/defs-scenes/effets';
import { attendSonDestin } from './combat/hitModifiers';
import { effectifDeLaCompagnie, membresDebout } from './compagnies';
import type { FabriqueDuNoyau } from './machinerieDuNoyau';
import { verserLesBourses } from './effets/butin';
import { runFlow } from './effets/effets';
import { jouerFlowEntier } from './effets/marche';
import type { Jeu } from './etat';
import type { Get, Set } from './flowTypes';
import { partagerLesSacs } from './partageDesSacs';
import type { ReglageDuTour } from './tourDeCampagne/etat';
import { lieuDuGroupe } from './worldMap';
import type { GestesDe } from './classesDesActions';

type Secours = NonNullable<ReglageDuTour['secours']>;

const effet = (e: Effect): Flow => ({ kind: 'effet', effet: e });

/** Le groupe soigné, porté à l'abri `a`, ses jours passés, et réveillé devant qui l'y a veillé. PUR. */
const portesALAbri = ({ soins, chaqueJour, reveil }: Secours, a: Secours['ailleurs']): Flow => ({
  kind: 'sequence', etapes: [
    soins,
    effet({ type: 'ops', on: 'groupe', ops: [{ op: 'deplacerCompagnie', vers: { lieu: { id: a.lieu } } }] }),
    effet({ type: 'transition', scene: { id: a.scene } }),
    ...Array.from({ length: a.jours }, () => chaqueJour),
    reveil,
    effet({ type: 'setFlag', flag: a.drapeau }),
    effet({ type: 'startDialogue', dialogue: { id: a.dialogue }, speakerId: { id: a.personne } }),
  ],
});

/** Ce que les gens du lieu font pour le groupe de `s` ; `null` : l'un des siens tient debout ou choisit son Destin, ou nul ne peut venir. PUR. */
export function secoursDu(s: Jeu): Flow | null {
  const secours = s.reglageDuTour?.secours, ici = lieuDuGroupe(s);
  if (!secours || !ici || s.battle || s.travelPlan || s.pendingCascade || s.dialogue || s.interlude || s.partyWiped) return null;
  if (membresDebout(s, s.compagnieDuGroupe).length || s.party.every((h) => h.dead) || s.party.some((h) => attendSonDestin(s, h))) return null;
  return portesALAbri(secours, secours.lieux.find((x) => x.pour.includes(ici.id)) ?? secours.ailleurs);
}

/** Les actions que `creerActionsDesSecours` joue. */
export interface ActionsDesSecours {
  /** Fait venir les gens du lieu au groupe dont plus personne ne tient debout (`secoursDu`). MyEdO/game#7967 */
  releverLeGroupe: () => void;
}

/** La classe coop de chacun, le siège qui le joue et ce qu'il touche. */
export const gestes = {
  releverLeGroupe: { classe: 'monde', sujets: [] },
} as const satisfies GestesDe<ActionsDesSecours>;

export function creerActionsDesSecours(get: Get, set: Set) {
  return {
    releverLeGroupe: () => {
      const flow = secoursDu(get());
      if (!flow) return;
      const { compagnieDuGroupe: siens } = get();
      const morts = effectifDeLaCompagnie(get(), siens).filter((h) => h.dead);
      if (morts.length) {
        partagerLesSacs(get, siens, () => []);
        verserLesBourses(get, set, morts, siens);
      }
      jouerFlowEntier(runFlow(get, set, flow));
    },
  } satisfies FabriqueDuNoyau;
}
