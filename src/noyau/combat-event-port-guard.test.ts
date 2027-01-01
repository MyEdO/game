import { describe, it, expect } from 'vitest';
import { readCorpus, sitesHorsFoyer } from '../../scripts/guards/lib/sourceCorpus.mjs';
import { scanCombatEventPort } from '../../scripts/guards/lib/combatEventPort.mjs';

/**
 * QUARANTAINE D'IMPORT du bus d'événements de combat (#316 — « le bus est l'UNIQUE porte »).
 * `fireTriggers` (dispatcher de DONNÉES, `declenchement.ts`) et `runCombatHooks` (dispatcher de
 * MACHINERIE, `combatHooks.ts`) ne peuvent être IMPORTÉS que par :
 *   - `combatEvents.ts` : l'UNIQUE porte (`emitCombatEvent`) ;
 *   - les modules BUS-OWNED `combat/roundHooks.ts` / `combat/turnHooks.ts` : leurs boucles internes
 *     `fireTriggers` par combattant SONT la machinerie du bus pour les événements de cycle
 *     (`onRoundEnd`/`onRoundStart`/`onTurnStart`/`onTurnEnd`), ordonnées par `order` et interleavées ;
 *   - les tests.
 * Tout autre importeur ré-ouvre le dispatch DIRECT que #316 ferme → échec fail-closed. Garde
 * STRUCTURELLE (le dispatch direct devient INEXPRIMABLE), patron cliquet-libre : le foyer est
 * FIXE, il n'y a pas de baseline à faire décroître (zéro violation tolérée).
 */

const SCAN_DIRS = ['src'];

/** Importeurs AUTORISÉS de `fireTriggers`/`runCombatHooks` (chemins POSIX relatifs à la racine). */
const GARDE = { foyer: [
  'src/noyau/combatEvents.ts', // l'unique porte
  'src/noyau/declenchement.ts', // définit fireTriggers
  'src/noyau/combatHooks.ts', // définit runCombatHooks
  'src/noyau/combat/roundHooks.ts', // bus-owned : boucles de cycle onRoundEnd/onRoundStart
  'src/noyau/combat/turnHooks.ts', // bus-owned : boucles de cycle onTurnStart/onTurnEnd
  'src/noyau/clockHooks.ts', // bus-owned : boucle de cycle d'HORLOGE onHorloge/onWake (jumeau hors-combat de roundHooks)
] };

describe('quarantaine d’import — bus d’événements de combat unique (#316)', () => {
  it('fireTriggers / runCombatHooks importés UNIQUEMENT par la porte + les modules bus-owned', () => {
    const { fautes, foyersMuets } = sitesHorsFoyer(readCorpus(SCAN_DIRS), GARDE, (_rel, text) => scanCombatEventPort(text));
    expect(
      fautes,
      'Dispatch DIRECT ré-ouvert — passer par emitCombatEvent (src/noyau/combatEvents.ts) ; ' +
        `si module bus-owned légitime, l’ajouter au foyer :\n${fautes.join('\n')}`,
    ).toEqual([]);
    expect(foyersMuets, 'un foyer n’importe plus rien').toEqual([]);
  });

  it('FAIL-CLOSED : un importeur fictif hors du foyer est DÉTECTÉ', () => {
    const fake = "import { fireTriggers } from '../triggeredEffects';\nimport { runCombatHooks } from './combatHooks';\n";
    const found = scanCombatEventPort(fake).map((f) => f.symbol);
    expect(found).toEqual(['fireTriggers', 'runCombatHooks']);
  });

  it('FAIL-CLOSED : un `export *` (ré-export baril) n’est PAS matché (pas de porte rouverte)', () => {
    expect(scanCombatEventPort("export * from './combatHooks';")).toEqual([]);
  });
});
