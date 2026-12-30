/**
 * Migration #5210 — un combattant porte son camp : le côté d'un membre de rencontre (`side`) est son camp (`camp`), les
 * camps s'écrivent d'un seul vocabulaire (`Camp`, `src/engine/relations.ts`), et la forme d'un état de campagne qui
 * désigne un personnage du groupe est `membre`.
 *
 * GESTE : `side` d'un membre de rencontre → `camp` (`allie` → `groupe`, `ennemi` → `ennemis`) ; Condition `relation`
 * `is: hostile` → `ennemis` ; `forme.kind: heros` → `membre`.
 *
 * ENTRÉES : `documentsDe` (`lib/renommage.mjs`).
 * CARDINAL ASSERTÉ par clé, IDEMPOTENT, FAIL-FAST avant toute écriture (`jouerLeRenommage`).
 */
import { fileURLToPath } from 'node:url';
import { estObjet } from '../../src/lib/objet.mjs';
import { jouerLeRenommage } from './lib/renommage.mjs';

const CAMPS = { allie: 'groupe', ennemi: 'ennemis' };
const VALEURS = [
  { geste: 'relation:hostile→ennemis', cle: 'is', de: 'hostile', a: 'ennemis', ou: (v) => v.kind === 'relation' },
  { geste: 'forme:heros→membre', cle: 'kind', de: 'heros', a: 'membre', ou: (_, chemin) => chemin.at(-1) === 'forme' },
  ...Object.entries(CAMPS).map(([de, a]) => ({ geste: `camp:${de}→${a}`, cle: 'camp', de, a, ou: (_, chemin) => chemin.at(-1) === 'members' })),
];

function valeurs(v, compte, chemin = []) {
  if (Array.isArray(v)) return v.forEach((x) => valeurs(x, compte, chemin));
  if (!estObjet(v)) return;
  for (const { geste, cle, de, a, ou } of VALEURS) {
    if (v[cle] !== de || !ou(v, chemin)) continue;
    v[cle] = a;
    compte[geste] = (compte[geste] ?? 0) + 1;
  }
  for (const [k, x] of Object.entries(v)) valeurs(x, compte, [...chemin, k]);
}

jouerLeRenommage({
  racine: fileURLToPath(new URL('../../', import.meta.url)),
  titre: '#5210 camps de rencontre',
  regles: [{ cle: 'side', nom: 'camp', ou: (v, chemin) => chemin.at(-1) === 'members' && 'entityId' in v }],
  ensuite: (doc, _, compte) => valeurs(doc, compte),
  cardinal: { 'side→camp': 33, 'camp:allie→groupe': 12, 'camp:ennemi→ennemis': 21, 'relation:hostile→ennemis': 1, 'forme:heros→membre': 1 },
});
