/**
 * Le banc de la boucle de jeu : une campagne vide, sans déroute.
 */
import { beforeEach, afterEach } from 'vitest';
import type { Combatant, Weapon } from '../engine/types';
import { catalogueDuBanc, ouvrirLeBanc, type Banc, SANS_DEROUTE } from './banc.testkit';
import { etapeDuGenre } from './cargaison.testkit';

// L'état de charge vit sur l'ARME (chaque arme à distance gère son
// rechargement et sa munition) — raccourci de FIXTURE vers l'arme à distance du combattant.
export const rangedOf = (c: Combatant): Weapon => c.weapons.find((w) => w.type === 'distance')!;

export let banc: Banc;

/** L'étape d'Évaluation ou de Détection ouverte, jetée au d100 `d100` puis validée. */
export function jeterLEvaluation(d100: number): void {
  const id = etapeDuGenre(banc.getState, 'marchand-evaluation')!.id;
  banc.getState().jetLancer('cascade', id);
  banc.getState().jetImposerLeResultat('cascade', d100, id);
  banc.getState().jetValider('cascade');
}

export function reset() {
  banc.setState({
    screen: 'campaign',
    party: [],
    scene: null,
    mode: 'exploration',
    partyPos: { x: 0, y: 0 },
    flags: {},
    journal: [],
    dialogue: null,
    battle: null,
 
    pendingRoundStart: null,
    pendingFateSave: null,
    pendingCascade: null,
    pendingLoot: null,
    document: null,
    merchant: null,
    merchantStocks: {},
  });
}

/** Avant chaque test, un banc neuf, sans déroute et vide ; après lui, ses minuteries abandonnées. */
export function poserLeBancDeJeu(): void {
  beforeEach(() => {
    banc = ouvrirLeBanc({ catalogue: catalogueDuBanc(SANS_DEROUTE) });
    reset();
  });
  afterEach(() => {
    banc.abandonner();
  });
}
