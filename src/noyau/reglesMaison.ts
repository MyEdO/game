/**
 * LE VERROU DES RÈGLES MAISON EN PARTIE (#2942, #3041) : quand une règle optionnelle (`engine/policy`,
 * `OPTIONAL_RULES`) peut changer. Tout hôte qui expose leur réglage le consulte ; les règles, leur persistance et la
 * recomposition de la partie sont à l'hôte (`hote/reglesMaison.ts`).
 */
import type { RaisonDuRefus } from '../engine/raisonsDuRefus';
import type { Jeu } from './etat';

/**
 * Les règles optionnelles sont-elles MUTABLES en cet instant, et sinon POURQUOI. Verrou de CLASSE, sans granularité par
 * entrée : chez un invité, TOUTE entrée d'`OPTIONAL_RULES` est celle de l'hôte, que son catalogue adopte à chaque
 * instantané (`unpackHouseRules`, `noyau/coop.ts`) ; tant qu'une bataille est en cours, TOUTE entrée d'`OPTIONAL_RULES` est
 * figée — le moteur lit la règle en direct, et une bascule en plein combat rétroagit sur un état déjà construit à
 * l'ouverture (réserves d'Avantage de camp, Initiative, système de Blessures…). Ce qui relève du CONFORT (rythme de
 * résolution…) n'est pas une règle et ne vit pas dans ce registre : c'est une préférence (`noyau/preferences.ts`),
 * modifiable à tout moment, combat compris.
 */
export function reglesMaisonMutables(s: Pick<Jeu, 'battle' | 'net'>): { mutable: true } | { mutable: false; reason: RaisonDuRefus } {
  if (s.net.mode === 'invite') return { mutable: false, reason: { motif: 'reglesALHote' } };
  if (!s.battle || s.battle.over) return { mutable: true };
  return { mutable: false, reason: { motif: 'reglesVerrouilleesEnCombat' } };
}
