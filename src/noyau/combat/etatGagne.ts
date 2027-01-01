/** CE QUE DÉCLENCHE UN ÉTAT GAGNÉ, physique ou psychologique : ses effets déclenchés et ce qu'il interrompt. */
import type { FaitsDeLaPose } from '../../engine/pionsDEtat';
import type { Combatant } from '../../engine/types';
import type { Get, Set as SetFn } from '../flowTypes';
import { enfilerAuJournal } from '../effets/journal';
import { perdreLesSoins } from '../effets/soins';
import { emitCombatEvent } from '../combatEvents';
import { inBattleId, porteurParId } from '../monde/combatants';
import { adversaireAuContact, resolveFreeAttacks } from './gratuites';
import { interrompreParUnEtat } from './focalisation';
import { subirEnSelle } from './desarconnement';
import { lacherPrise } from './paroi';
import type { EntreeDuJournal } from '../../engine/journal';

const etatsEnNotification = new WeakMap<Combatant, Set<string>>();

/** ÉMETTEUR UNIQUE du trigger `onEtatPsychologique` : l'état psychologique `type` vient d'emporter `c`, tel que l'état le tient (jamais
 *  une copie de prévision). HEPG 49 l.45 */
export function jouerLEtatPsychologique(get: Get, set: SetFn, c: Combatant, type: string): void {
  const s = get();
  if (porteurParId(s, c.id) !== c) return;
  const lines: EntreeDuJournal[] = [];
  emitCombatEvent('onEtatPsychologique', { get, set, battle: inBattleId(s.battle, c.id) ? s.battle : null, self: c, sink: (entree) => lines.push(entree), triggerCtx: { etatPsychologique: type } });
  enfilerAuJournal(get, set, lines, c.id);
}

export function handleConditionGained(get: Get, set: SetFn, c: Combatant, name: string, faits: FaitsDeLaPose): void {
  const s = get();
  if (porteurParId(s, c.id) !== c) return;
  const enCours = etatsEnNotification.get(c) ?? new Set<string>();
  if (enCours.has(name)) return;
  enCours.add(name);
  etatsEnNotification.set(c, enCours);
  try {
    const lines: EntreeDuJournal[] = [];
    const battle = inBattleId(s.battle, c.id) ? s.battle : null;
    emitCombatEvent('onGainCondition', { get, set, battle, self: c, etat: name, sink: (entree) => lines.push(entree), triggerCtx: { conditionName: name, elanEnJeu: faits.elanEnJeu } });
    enfilerAuJournal(get, set, lines, c.id);
    if (battle) resolveFreeAttacks(get, set, c, 'onGainCondition', adversaireAuContact(get, c), { conditionName: name });
    if (battle) interrompreParUnEtat(get, set, c, name);
    perdreLesSoins(get, set); // LDB 43 l.97
    subirEnSelle(get, set, c, name, faits.source);
    lacherPrise(get, set, c, name);
  } finally {
    enCours.delete(name);
    if (!enCours.size) etatsEnNotification.delete(c);
  }
}
