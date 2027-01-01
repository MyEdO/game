/** Les gestes de la barre où l'IA se joue : par sa décision, par un verbe du jeu ou d'office (#5042). */
import type { ActionId } from '../data';
import { BIBLIOTHEQUE } from '../data/_racines-vivantes.generated';
import { isVehicle } from '../engine/coque';
import type { Combatant } from '../engine/types';
import type { BattleState } from './etatDeBataille';
import type { EnemyAction } from './monde/ai/contrat';

/** Le geste de la barre que prend chaque décision de l'IA jouée hors du verbe de son offre ; `null` : le verbe le dit. */
export const GESTE_DE_LA_DECISION: Record<EnemyAction['kind'], ActionId | null> = {
  incantation: 'incantation', incantationDeZone: 'incantation', focalisation: 'focalisation', tir: 'attaque', melee: 'attaque', deplacement: 'mouvement',
  rechargement: 'rechargement', saut: 'saut', depenseDeRessource: 'determination-etat', servirLePoste: 'service-poste', poussee: 'poussee', sortieDuCombat: 'sortie-du-combat',
  defensive: 'defensive', ramassage: 'ramassage', eteindreLaCoque: 'eteindre-la-coque',
  franchir: null, ouvrirLaPorte: null, empoignade: null, manoeuvreSurSoi: null, gesteOffert: null, attaqueDeZone: null, survol: null, prier: null, fin: null,
};

/** Les verbes que déclare la barre (`ActionDef.run`). */
export const VERBES_DE_LA_BARRE = new Set<string>((BIBLIOTHEQUE['actions.json'] as readonly { run: string }[]).map((a) => a.run));

/** Le geste de la barre que joue le navire que mène l'IA, par le verbe du jeu. */
export const GESTE_DU_VERBE: Readonly<Record<string, ActionId>> = { tirerLaBordee: 'bordee', rechargerLArme: 'rechargement-piece' };

/** Les gestes de la barre que l'IA joue d'office, sans tour ni verbe : ce que le combat en garde. */
export const GESTE_A_L_ETAT: Partial<Record<ActionId, (battle: BattleState, porteur: Combatant, avant: Combatant) => boolean>> = {
  'reveil-de-rune': ({ runesReveillees }) => !!runesReveillees?.length,
  'manoeuvre-du-navire': (_, porteur, avant) => isVehicle(porteur) && (porteur.pos?.x !== avant.pos?.x || porteur.pos?.y !== avant.pos?.y),
  panoplie: (_, porteur, avant) => porteur.activeLoadoutId !== avant.activeLoadoutId,
};
