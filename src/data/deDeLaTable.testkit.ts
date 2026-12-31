/** Pilotage du DÉ DE TIRAGE d'une table en test : posé au seam d'en-tête (`setEnTete`, #1667). */
import type { DiceSpec } from '../engine/dice';
import { ancetreDuDe, champDEnTete, setEnTete, type DatasetKey } from './overrides';

/** Le dé de tirage de la table du dataset `cle`, quand un ancêtre de sa collection le porte (`ancetreDuDe`). */
export function deDeLaTable(cle: DatasetKey): DiceSpec | undefined {
  const ancetre = ancetreDuDe(cle);
  return ancetre === undefined ? undefined : (champDEnTete(cle, ancetre, 'die') as DiceSpec);
}

/** `corps` joué sous le dé `die` posé sur la table de `cle`, à l'ancêtre qui le porte (`ancetreDuDe`) ;
 *  le dé imprimé rendu ensuite. */
export function sousLeDe(cle: DatasetKey, die: DiceSpec, corps: () => void): void {
  const ancetre = ancetreDuDe(cle)!;
  const imprime = deDeLaTable(cle);
  setEnTete(cle, [{ ancetre, champ: 'die', valeur: die }]);
  try { corps(); } finally { setEnTete(cle, [{ ancetre, champ: 'die', valeur: imprime }]); }
}
