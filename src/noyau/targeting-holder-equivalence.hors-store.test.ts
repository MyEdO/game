/**
 * Contrat du détenteur du ciblage (#1016, #2817 D11) : pour chaque état de la matrice ci-dessous, la
 * possession du clic (`targetingHolder`), le mode de l'aiguilleur (`currentTargetingMode`) et le
 * gabarit de pose (`placingZoneOf`) rendent l'issue ATTENDUE. La table est la sortie de la sonde
 * d'équivalence du juge (arbre 5168069cd), plus la colonne de l'offre de frappe suivante (#5636).
 */
import { describe, expect, it } from 'vitest';
import { TARGETING_HOLDERS, targetingHolder } from './targetingHolder';
import { currentTargetingMode } from './targetingModes';
import { placingZoneOf } from './combat/incantation';
import { horsModalByPending } from './modalArbiter';
import type { Jeu } from './etat';
import { chargeDuCoup } from './etapeDAttaque';

const formes = (spellId: string) => [
  { casterId: 'c', spellId, pickingTargets: true },
  { casterId: 'c', spellId, pickingTargets: false, zone: { placing: true } },
  { casterId: 'c', spellId, zone: { placing: true, center: { x: 1, y: 1 } } },
  { casterId: 'c', spellId, zone: { placing: false } },
  { casterId: 'c', spellId, pickingTargets: true, zone: { placing: true } },
  { casterId: 'c', spellId, zone: { placing: true, center: null } },
  { casterId: 'c', spellId },
];
const P = (o: object) => ({ id: 'p', kind: 'x', ...o });
/** L'offre de frappe de `a`, sans coup ; sa frappe posée. */
const OFFRE = P({ kind: 'jetDAttaque', actorId: 'a' });
const FRAPPE = { ...OFFRE, meta: chargeDuCoup({ attackerId: 'a', targetId: 'b', location: null, result: null }) };

/** Axes de la matrice, dans l'ordre d'imbrication (le premier est le plus externe). */
const AXES = {
  pendingCleave: [undefined, null, { attackerId: 'a', hitIds: [], count: 0 }],
  pendingDualStrike: [null, { attackerId: 'a', offWeaponUid: 'o', jet: 43 }],
  pendingCast: [null, ...formes('benediction-de-bataille'), { casterId: 'c', spellId: 'sort-inexistant', zone: { placing: true } }],
  pendingSiegeAim: [null, { gunnerId: 'g', weaponUid: 'w', radius: 1, rangeTiles: 5 }],
  pendingCascade: [
    null,
    { purpose: 'combat', cursor: 0, participants: [P({ committed: false })] },
    { purpose: 'combat', cursor: 0, participants: [P({ committed: true })] },
    { purpose: 'test', cursor: 0, participants: [P({ committed: false })] },
    { purpose: 'combat', cursor: 0, participants: [] },
    { purpose: 'combat', cursor: 0, participants: [OFFRE] },
    { purpose: 'combat', cursor: 0, participants: [P({ committed: true }), P({ id: 'q', committed: false })] },
    // L'offre de frappe suivante de `a` au curseur, une étape non validée derrière elle (#5636) : le coup est fermé
    // quand l'enchaînement de `a` est ouvert sans frappe posée (`etapeDAttaque.enchainementOuvert`).
    { purpose: 'combat', cursor: 0, participants: [OFFRE, P({ id: 'q', committed: false })] },
    { purpose: 'combat', cursor: 0, participants: [FRAPPE] },
    { purpose: 'combat', cursor: 0, participants: [FRAPPE, P({ id: 'q', committed: false })] },
  ],
  battle: [null, ...[null, 'incantation', 'soins', 'dissipation', 'bordee', 'teleportation', 'poussee', 'attaque'].map((action) => ({ action, combatants: [{ id: 'c' }, { id: 'a' }, { id: 'b' }, { id: 'g' }] }))],
};

/** Issues distinctes : `<détenteur ou -> <mode> <gabarit JSON>`. Le code d'une issue est sa lettre
 *  de rang dans `CODES`. */
const ISSUES = [
  "- attaque null",
  "- incantation null",
  "- soins null",
  "- dissipation null",
  "- bordee null",
  "- teleportation null",
  "- poussee null",
  "pendingSiegeAim poseDeLaZone {\"source\":\"siege\",\"aVue\":false,\"label\":\"Pilonnage\",\"casterId\":\"g\",\"forme\":{\"kind\":\"disque\",\"rayon\":1},\"rangeTiles\":5}",
  "- surincantation null",
  "- surincantation {\"source\":\"siege\",\"aVue\":false,\"label\":\"Pilonnage\",\"casterId\":\"g\",\"forme\":{\"kind\":\"disque\",\"rayon\":1},\"rangeTiles\":5}",
  "- poseDeLaZone {\"source\":\"incantation\",\"aVue\":true,\"sort\":\"benediction-de-bataille\",\"label\":\"Bénédiction de Bataille\",\"casterId\":\"c\",\"forme\":null,\"rangeTiles\":null}",
  "- poseDeLaZone {\"source\":\"incantation\",\"aVue\":true,\"sort\":\"benediction-de-bataille\",\"label\":\"Bénédiction de Bataille\",\"casterId\":\"c\",\"forme\":null,\"rangeTiles\":3}",
  "- surincantation {\"source\":\"incantation\",\"aVue\":true,\"sort\":\"benediction-de-bataille\",\"label\":\"Bénédiction de Bataille\",\"casterId\":\"c\",\"forme\":null,\"rangeTiles\":null}",
  "- surincantation {\"source\":\"incantation\",\"aVue\":true,\"sort\":\"benediction-de-bataille\",\"label\":\"Bénédiction de Bataille\",\"casterId\":\"c\",\"forme\":null,\"rangeTiles\":3}",
  "- poseDeLaZone {\"source\":\"incantation\",\"aVue\":true,\"sort\":\"benediction-de-bataille\",\"label\":\"Bénédiction de Bataille\",\"casterId\":\"c\",\"forme\":null,\"rangeTiles\":null}",
  "- poseDeLaZone {\"source\":\"incantation\",\"aVue\":true,\"sort\":\"benediction-de-bataille\",\"label\":\"Bénédiction de Bataille\",\"casterId\":\"c\",\"forme\":null,\"rangeTiles\":3}",
  "- poseDeLaZone {\"source\":\"incantation\",\"aVue\":true,\"label\":\"sort-inexistant\",\"casterId\":\"c\",\"forme\":null,\"rangeTiles\":null}",
  "pendingDualStrike deuxArmes null",
  "pendingDualStrike deuxArmes {\"source\":\"siege\",\"aVue\":false,\"label\":\"Pilonnage\",\"casterId\":\"g\",\"forme\":{\"kind\":\"disque\",\"rayon\":1},\"rangeTiles\":5}",
  "pendingDualStrike deuxArmes {\"source\":\"incantation\",\"aVue\":true,\"sort\":\"benediction-de-bataille\",\"label\":\"Bénédiction de Bataille\",\"casterId\":\"c\",\"forme\":null,\"rangeTiles\":null}",
  "pendingDualStrike deuxArmes {\"source\":\"incantation\",\"aVue\":true,\"sort\":\"benediction-de-bataille\",\"label\":\"Bénédiction de Bataille\",\"casterId\":\"c\",\"forme\":null,\"rangeTiles\":3}",
  "pendingDualStrike deuxArmes {\"source\":\"incantation\",\"aVue\":true,\"sort\":\"benediction-de-bataille\",\"label\":\"Bénédiction de Bataille\",\"casterId\":\"c\",\"forme\":null,\"rangeTiles\":null}",
  "pendingDualStrike deuxArmes {\"source\":\"incantation\",\"aVue\":true,\"sort\":\"benediction-de-bataille\",\"label\":\"Bénédiction de Bataille\",\"casterId\":\"c\",\"forme\":null,\"rangeTiles\":3}",
  "pendingDualStrike deuxArmes {\"source\":\"incantation\",\"aVue\":true,\"label\":\"sort-inexistant\",\"casterId\":\"c\",\"forme\":null,\"rangeTiles\":null}",
  "pendingCleave frappeMortelle null",
  "pendingCleave frappeMortelle {\"source\":\"siege\",\"aVue\":false,\"label\":\"Pilonnage\",\"casterId\":\"g\",\"forme\":{\"kind\":\"disque\",\"rayon\":1},\"rangeTiles\":5}",
  "pendingCleave frappeMortelle {\"source\":\"incantation\",\"aVue\":true,\"sort\":\"benediction-de-bataille\",\"label\":\"Bénédiction de Bataille\",\"casterId\":\"c\",\"forme\":null,\"rangeTiles\":null}",
  "pendingCleave frappeMortelle {\"source\":\"incantation\",\"aVue\":true,\"sort\":\"benediction-de-bataille\",\"label\":\"Bénédiction de Bataille\",\"casterId\":\"c\",\"forme\":null,\"rangeTiles\":3}",
  "pendingCleave frappeMortelle {\"source\":\"incantation\",\"aVue\":true,\"sort\":\"benediction-de-bataille\",\"label\":\"Bénédiction de Bataille\",\"casterId\":\"c\",\"forme\":null,\"rangeTiles\":null}",
  "pendingCleave frappeMortelle {\"source\":\"incantation\",\"aVue\":true,\"sort\":\"benediction-de-bataille\",\"label\":\"Bénédiction de Bataille\",\"casterId\":\"c\",\"forme\":null,\"rangeTiles\":3}",
  "pendingCleave frappeMortelle {\"source\":\"incantation\",\"aVue\":true,\"label\":\"sort-inexistant\",\"casterId\":\"c\",\"forme\":null,\"rangeTiles\":null}",
];
const CODES = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';

/** Une ligne par combinaison des cinq premiers axes ; un caractère par (`pendingCascade`, `battle`). */
const ATTENDU = [
  'AABCDEFGAAABCDEFGAAABCDEFGAAABCDEFGAAABCDEFGAAABCDEFGAAABCDEFGAAABCDEFGAAABCDEFGAAABCDEFGA',
  'HHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHH',
  'IIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIII',
  'JJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJ',
  'KLLLLLLLLKLLLLLLLLKLLLLLLLLKLLLLLLLLKLLLLLLLLKLLLLLLLLKLLLLLLLLKLLLLLLLLKLLLLLLLLKLLLLLLLL',
  'KLLLLLLLLKLLLLLLLLKLLLLLLLLKLLLLLLLLKLLLLLLLLKLLLLLLLLKLLLLLLLLKLLLLLLLLKLLLLLLLLKLLLLLLLL',
  'AABCDEFGAAABCDEFGAAABCDEFGAAABCDEFGAAABCDEFGAAABCDEFGAAABCDEFGAAABCDEFGAAABCDEFGAAABCDEFGA',
  'HHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHH',
  'AABCDEFGAAABCDEFGAAABCDEFGAAABCDEFGAAABCDEFGAAABCDEFGAAABCDEFGAAABCDEFGAAABCDEFGAAABCDEFGA',
  'HHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHH',
  'MNNNNNNNNMNNNNNNNNMNNNNNNNNMNNNNNNNNMNNNNNNNNMNNNNNNNNMNNNNNNNNMNNNNNNNNMNNNNNNNNMNNNNNNNN',
  'MNNNNNNNNMNNNNNNNNMNNNNNNNNMNNNNNNNNMNNNNNNNNMNNNNNNNNMNNNNNNNNMNNNNNNNNMNNNNNNNNMNNNNNNNN',
  'OPPPPPPPPOPPPPPPPPOPPPPPPPPOPPPPPPPPOPPPPPPPPOPPPPPPPPOPPPPPPPPOPPPPPPPPOPPPPPPPPOPPPPPPPP',
  'OPPPPPPPPOPPPPPPPPOPPPPPPPPOPPPPPPPPOPPPPPPPPOPPPPPPPPOPPPPPPPPOPPPPPPPPOPPPPPPPPOPPPPPPPP',
  'AABCDEFGAAABCDEFGAAABCDEFGAAABCDEFGAAABCDEFGAAABCDEFGAAABCDEFGAAABCDEFGAAABCDEFGAAABCDEFGA',
  'HHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHH',
  'QQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQ',
  'QQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQ',
  'RRRRRRRRRAABCDEFGARRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRAABCDEFGARRRRRRRRRAABCDEFGAAABCDEFGA',
  'SSSSSSSSSHHHHHHHHHSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSHHHHHHHHHSSSSSSSSSHHHHHHHHHHHHHHHHHH',
  'RRRRRRRRRIIIIIIIIIRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRIIIIIIIIIRRRRRRRRRIIIIIIIIIIIIIIIIII',
  'SSSSSSSSSJJJJJJJJJSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSJJJJJJJJJSSSSSSSSSJJJJJJJJJJJJJJJJJJ',
  'TUUUUUUUUKLLLLLLLLTUUUUUUUUTUUUUUUUUTUUUUUUUUTUUUUUUUUKLLLLLLLLTUUUUUUUUKLLLLLLLLKLLLLLLLL',
  'TUUUUUUUUKLLLLLLLLTUUUUUUUUTUUUUUUUUTUUUUUUUUTUUUUUUUUKLLLLLLLLTUUUUUUUUKLLLLLLLLKLLLLLLLL',
  'RRRRRRRRRAABCDEFGARRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRAABCDEFGARRRRRRRRRAABCDEFGAAABCDEFGA',
  'SSSSSSSSSHHHHHHHHHSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSHHHHHHHHHSSSSSSSSSHHHHHHHHHHHHHHHHHH',
  'RRRRRRRRRAABCDEFGARRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRAABCDEFGARRRRRRRRRAABCDEFGAAABCDEFGA',
  'SSSSSSSSSHHHHHHHHHSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSHHHHHHHHHSSSSSSSSSHHHHHHHHHHHHHHHHHH',
  'TUUUUUUUUMNNNNNNNNTUUUUUUUUTUUUUUUUUTUUUUUUUUTUUUUUUUUMNNNNNNNNTUUUUUUUUMNNNNNNNNMNNNNNNNN',
  'TUUUUUUUUMNNNNNNNNTUUUUUUUUTUUUUUUUUTUUUUUUUUTUUUUUUUUMNNNNNNNNTUUUUUUUUMNNNNNNNNMNNNNNNNN',
  'VWWWWWWWWOPPPPPPPPVWWWWWWWWVWWWWWWWWVWWWWWWWWVWWWWWWWWOPPPPPPPPVWWWWWWWWOPPPPPPPPOPPPPPPPP',
  'VWWWWWWWWOPPPPPPPPVWWWWWWWWVWWWWWWWWVWWWWWWWWVWWWWWWWWOPPPPPPPPVWWWWWWWWOPPPPPPPPOPPPPPPPP',
  'RRRRRRRRRAABCDEFGARRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRAABCDEFGARRRRRRRRRAABCDEFGAAABCDEFGA',
  'SSSSSSSSSHHHHHHHHHSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSHHHHHHHHHSSSSSSSSSHHHHHHHHHHHHHHHHHH',
  'XXXXXXXXXQQQQQQQQQXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXQQQQQQQQQXXXXXXXXXQQQQQQQQQQQQQQQQQQ',
  'XXXXXXXXXQQQQQQQQQXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXQQQQQQQQQXXXXXXXXXQQQQQQQQQQQQQQQQQQ',
  'AABCDEFGAAABCDEFGAAABCDEFGAAABCDEFGAAABCDEFGAAABCDEFGAAABCDEFGAAABCDEFGAAABCDEFGAAABCDEFGA',
  'HHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHH',
  'IIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIII',
  'JJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJ',
  'KLLLLLLLLKLLLLLLLLKLLLLLLLLKLLLLLLLLKLLLLLLLLKLLLLLLLLKLLLLLLLLKLLLLLLLLKLLLLLLLLKLLLLLLLL',
  'KLLLLLLLLKLLLLLLLLKLLLLLLLLKLLLLLLLLKLLLLLLLLKLLLLLLLLKLLLLLLLLKLLLLLLLLKLLLLLLLLKLLLLLLLL',
  'AABCDEFGAAABCDEFGAAABCDEFGAAABCDEFGAAABCDEFGAAABCDEFGAAABCDEFGAAABCDEFGAAABCDEFGAAABCDEFGA',
  'HHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHH',
  'AABCDEFGAAABCDEFGAAABCDEFGAAABCDEFGAAABCDEFGAAABCDEFGAAABCDEFGAAABCDEFGAAABCDEFGAAABCDEFGA',
  'HHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHH',
  'MNNNNNNNNMNNNNNNNNMNNNNNNNNMNNNNNNNNMNNNNNNNNMNNNNNNNNMNNNNNNNNMNNNNNNNNMNNNNNNNNMNNNNNNNN',
  'MNNNNNNNNMNNNNNNNNMNNNNNNNNMNNNNNNNNMNNNNNNNNMNNNNNNNNMNNNNNNNNMNNNNNNNNMNNNNNNNNMNNNNNNNN',
  'OPPPPPPPPOPPPPPPPPOPPPPPPPPOPPPPPPPPOPPPPPPPPOPPPPPPPPOPPPPPPPPOPPPPPPPPOPPPPPPPPOPPPPPPPP',
  'OPPPPPPPPOPPPPPPPPOPPPPPPPPOPPPPPPPPOPPPPPPPPOPPPPPPPPOPPPPPPPPOPPPPPPPPOPPPPPPPPOPPPPPPPP',
  'AABCDEFGAAABCDEFGAAABCDEFGAAABCDEFGAAABCDEFGAAABCDEFGAAABCDEFGAAABCDEFGAAABCDEFGAAABCDEFGA',
  'HHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHH',
  'QQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQ',
  'QQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQ',
  'RRRRRRRRRAABCDEFGARRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRAABCDEFGARRRRRRRRRAABCDEFGAAABCDEFGA',
  'SSSSSSSSSHHHHHHHHHSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSHHHHHHHHHSSSSSSSSSHHHHHHHHHHHHHHHHHH',
  'RRRRRRRRRIIIIIIIIIRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRIIIIIIIIIRRRRRRRRRIIIIIIIIIIIIIIIIII',
  'SSSSSSSSSJJJJJJJJJSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSJJJJJJJJJSSSSSSSSSJJJJJJJJJJJJJJJJJJ',
  'TUUUUUUUUKLLLLLLLLTUUUUUUUUTUUUUUUUUTUUUUUUUUTUUUUUUUUKLLLLLLLLTUUUUUUUUKLLLLLLLLKLLLLLLLL',
  'TUUUUUUUUKLLLLLLLLTUUUUUUUUTUUUUUUUUTUUUUUUUUTUUUUUUUUKLLLLLLLLTUUUUUUUUKLLLLLLLLKLLLLLLLL',
  'RRRRRRRRRAABCDEFGARRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRAABCDEFGARRRRRRRRRAABCDEFGAAABCDEFGA',
  'SSSSSSSSSHHHHHHHHHSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSHHHHHHHHHSSSSSSSSSHHHHHHHHHHHHHHHHHH',
  'RRRRRRRRRAABCDEFGARRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRAABCDEFGARRRRRRRRRAABCDEFGAAABCDEFGA',
  'SSSSSSSSSHHHHHHHHHSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSHHHHHHHHHSSSSSSSSSHHHHHHHHHHHHHHHHHH',
  'TUUUUUUUUMNNNNNNNNTUUUUUUUUTUUUUUUUUTUUUUUUUUTUUUUUUUUMNNNNNNNNTUUUUUUUUMNNNNNNNNMNNNNNNNN',
  'TUUUUUUUUMNNNNNNNNTUUUUUUUUTUUUUUUUUTUUUUUUUUTUUUUUUUUMNNNNNNNNTUUUUUUUUMNNNNNNNNMNNNNNNNN',
  'VWWWWWWWWOPPPPPPPPVWWWWWWWWVWWWWWWWWVWWWWWWWWVWWWWWWWWOPPPPPPPPVWWWWWWWWOPPPPPPPPOPPPPPPPP',
  'VWWWWWWWWOPPPPPPPPVWWWWWWWWVWWWWWWWWVWWWWWWWWVWWWWWWWWOPPPPPPPPVWWWWWWWWOPPPPPPPPOPPPPPPPP',
  'RRRRRRRRRAABCDEFGARRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRAABCDEFGARRRRRRRRRAABCDEFGAAABCDEFGA',
  'SSSSSSSSSHHHHHHHHHSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSHHHHHHHHHSSSSSSSSSHHHHHHHHHHHHHHHHHH',
  'XXXXXXXXXQQQQQQQQQXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXQQQQQQQQQXXXXXXXXXQQQQQQQQQQQQQQQQQQ',
  'XXXXXXXXXQQQQQQQQQXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXQQQQQQQQQXXXXXXXXXQQQQQQQQQQQQQQQQQQ',
  'YYYYYYYYYAABCDEFGAYYYYYYYYYYYYYYYYYYYYYYYYYYYYYYYYYYYYAABCDEFGAYYYYYYYYYAABCDEFGAAABCDEFGA',
  'ZZZZZZZZZHHHHHHHHHZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZHHHHHHHHHZZZZZZZZZHHHHHHHHHHHHHHHHHH',
  'YYYYYYYYYIIIIIIIIIYYYYYYYYYYYYYYYYYYYYYYYYYYYYYYYYYYYYIIIIIIIIIYYYYYYYYYIIIIIIIIIIIIIIIIII',
  'ZZZZZZZZZJJJJJJJJJZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZJJJJJJJJJZZZZZZZZZJJJJJJJJJJJJJJJJJJ',
  'abbbbbbbbKLLLLLLLLabbbbbbbbabbbbbbbbabbbbbbbbabbbbbbbbKLLLLLLLLabbbbbbbbKLLLLLLLLKLLLLLLLL',
  'abbbbbbbbKLLLLLLLLabbbbbbbbabbbbbbbbabbbbbbbbabbbbbbbbKLLLLLLLLabbbbbbbbKLLLLLLLLKLLLLLLLL',
  'YYYYYYYYYAABCDEFGAYYYYYYYYYYYYYYYYYYYYYYYYYYYYYYYYYYYYAABCDEFGAYYYYYYYYYAABCDEFGAAABCDEFGA',
  'ZZZZZZZZZHHHHHHHHHZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZHHHHHHHHHZZZZZZZZZHHHHHHHHHHHHHHHHHH',
  'YYYYYYYYYAABCDEFGAYYYYYYYYYYYYYYYYYYYYYYYYYYYYYYYYYYYYAABCDEFGAYYYYYYYYYAABCDEFGAAABCDEFGA',
  'ZZZZZZZZZHHHHHHHHHZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZHHHHHHHHHZZZZZZZZZHHHHHHHHHHHHHHHHHH',
  'abbbbbbbbMNNNNNNNNabbbbbbbbabbbbbbbbabbbbbbbbabbbbbbbbMNNNNNNNNabbbbbbbbMNNNNNNNNMNNNNNNNN',
  'abbbbbbbbMNNNNNNNNabbbbbbbbabbbbbbbbabbbbbbbbabbbbbbbbMNNNNNNNNabbbbbbbbMNNNNNNNNMNNNNNNNN',
  'cddddddddOPPPPPPPPcddddddddcddddddddcddddddddcddddddddOPPPPPPPPcddddddddOPPPPPPPPOPPPPPPPP',
  'cddddddddOPPPPPPPPcddddddddcddddddddcddddddddcddddddddOPPPPPPPPcddddddddOPPPPPPPPOPPPPPPPP',
  'YYYYYYYYYAABCDEFGAYYYYYYYYYYYYYYYYYYYYYYYYYYYYYYYYYYYYAABCDEFGAYYYYYYYYYAABCDEFGAAABCDEFGA',
  'ZZZZZZZZZHHHHHHHHHZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZHHHHHHHHHZZZZZZZZZHHHHHHHHHHHHHHHHHH',
  'eeeeeeeeeQQQQQQQQQeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeQQQQQQQQQeeeeeeeeeQQQQQQQQQQQQQQQQQQ',
  'eeeeeeeeeQQQQQQQQQeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeQQQQQQQQQeeeeeeeeeQQQQQQQQQQQQQQQQQQ',
  'YYYYYYYYYAABCDEFGAYYYYYYYYYYYYYYYYYYYYYYYYYYYYYYYYYYYYAABCDEFGAYYYYYYYYYAABCDEFGAAABCDEFGA',
  'ZZZZZZZZZHHHHHHHHHZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZHHHHHHHHHZZZZZZZZZHHHHHHHHHHHHHHHHHH',
  'YYYYYYYYYIIIIIIIIIYYYYYYYYYYYYYYYYYYYYYYYYYYYYYYYYYYYYIIIIIIIIIYYYYYYYYYIIIIIIIIIIIIIIIIII',
  'ZZZZZZZZZJJJJJJJJJZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZJJJJJJJJJZZZZZZZZZJJJJJJJJJJJJJJJJJJ',
  'abbbbbbbbKLLLLLLLLabbbbbbbbabbbbbbbbabbbbbbbbabbbbbbbbKLLLLLLLLabbbbbbbbKLLLLLLLLKLLLLLLLL',
  'abbbbbbbbKLLLLLLLLabbbbbbbbabbbbbbbbabbbbbbbbabbbbbbbbKLLLLLLLLabbbbbbbbKLLLLLLLLKLLLLLLLL',
  'YYYYYYYYYAABCDEFGAYYYYYYYYYYYYYYYYYYYYYYYYYYYYYYYYYYYYAABCDEFGAYYYYYYYYYAABCDEFGAAABCDEFGA',
  'ZZZZZZZZZHHHHHHHHHZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZHHHHHHHHHZZZZZZZZZHHHHHHHHHHHHHHHHHH',
  'YYYYYYYYYAABCDEFGAYYYYYYYYYYYYYYYYYYYYYYYYYYYYYYYYYYYYAABCDEFGAYYYYYYYYYAABCDEFGAAABCDEFGA',
  'ZZZZZZZZZHHHHHHHHHZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZHHHHHHHHHZZZZZZZZZHHHHHHHHHHHHHHHHHH',
  'abbbbbbbbMNNNNNNNNabbbbbbbbabbbbbbbbabbbbbbbbabbbbbbbbMNNNNNNNNabbbbbbbbMNNNNNNNNMNNNNNNNN',
  'abbbbbbbbMNNNNNNNNabbbbbbbbabbbbbbbbabbbbbbbbabbbbbbbbMNNNNNNNNabbbbbbbbMNNNNNNNNMNNNNNNNN',
  'cddddddddOPPPPPPPPcddddddddcddddddddcddddddddcddddddddOPPPPPPPPcddddddddOPPPPPPPPOPPPPPPPP',
  'cddddddddOPPPPPPPPcddddddddcddddddddcddddddddcddddddddOPPPPPPPPcddddddddOPPPPPPPPOPPPPPPPP',
  'YYYYYYYYYAABCDEFGAYYYYYYYYYYYYYYYYYYYYYYYYYYYYYYYYYYYYAABCDEFGAYYYYYYYYYAABCDEFGAAABCDEFGA',
  'ZZZZZZZZZHHHHHHHHHZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZHHHHHHHHHZZZZZZZZZHHHHHHHHHHHHHHHHHH',
  'eeeeeeeeeQQQQQQQQQeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeQQQQQQQQQeeeeeeeeeQQQQQQQQQQQQQQQQQQ',
  'eeeeeeeeeQQQQQQQQQeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeQQQQQQQQQeeeeeeeeeQQQQQQQQQQQQQQQQQQ',
];

function* etats(): Generator<{ ligne: number; colonne: number; s: Jeu }> {
  const [k1, k2, k3, k4, k5, k6] = Object.values(AXES);
  let ligne = 0;
  for (const a of k1) for (const b of k2) for (const c of k3) for (const d of k4) {
    let colonne = 0;
    for (const e of k5) for (const f of k6) {
      const s = { pendingCleave: a, pendingDualStrike: b, pendingCast: c, pendingSiegeAim: d, pendingCascade: e, battle: f };
      yield { ligne, colonne, s: s as unknown as Jeu };
      colonne++;
    }
    ligne++;
  }
}

const issueDe = (s: Jeu) =>
  `${targetingHolder(s) ?? '-'} ${currentTargetingMode(() => s).id} ${JSON.stringify(placingZoneOf(s), (cle, v) => (cle === 'sort' ? v.id : v))}`;

describe('détenteur du ciblage : possession, aiguilleur et gabarit sur la matrice de base', () => {
  it('chaque état rend son issue attendue', () => {
    const ecarts: string[] = [];
    for (const { ligne, colonne, s } of etats()) {
      const attendu = ISSUES[CODES.indexOf(ATTENDU[ligne][colonne])];
      const obtenu = issueDe(s);
      if (obtenu !== attendu && ecarts.length < 5) ecarts.push(`[${ligne}:${colonne}] attendu « ${attendu} », obtenu « ${obtenu} » sur ${JSON.stringify(s)}`);
    }
    expect(ecarts).toEqual([]);
  });

  it('chaque TARGETING_HOLDERS est produit par un état et inscrit à HORS_MODAL', () => {
    const produits = new Set<string>();
    const zoneADeplacer = { pendingZoneADeplacer: { casterId: 'g', spellId: 'nuee' }, battle: null } as unknown as Jeu;
    for (const s of [...Array.from(etats(), (e) => e.s), zoneADeplacer]) {
      const h = targetingHolder(s);
      if (h) produits.add(h);
    }
    expect([...produits].sort()).toEqual([...TARGETING_HOLDERS].sort());
    const registre = horsModalByPending();
    expect(TARGETING_HOLDERS.filter((k) => !registre[k])).toEqual([]);
  });
});
