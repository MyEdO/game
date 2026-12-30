/** Les marins et les chutes des essais. */
import { critiqueLu } from '../engine/shipCritical.testkit';
import { elanFixe } from '../engine/elan.testkit';
import { beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import type { Combatant } from '../engine/types';
import { combattantDeTest, blessuresDeBase } from '../engine/combattantDeTest.testkit';

export let banc: Banc;

// #1508 T2 — LA CHUTE PASSE PAR LA PORTE. Les deux dés d'une chute du gréement (hauteur `2d10 m`,
// MDG 70 l.33-37 ; Dégâts `1d10`, LDB 15 l.80) ne tombent pas SOUS `applyOps` : le moteur les
// DEMANDE (`demandesDeDes`), le noyau les OUVRE en étapes à dé nu appendues à la séquence en
// cours (`operationsDe`/`chuteDe`), et ce qui est tombé revient à l'op par `OpsCtx.des`.
//
// Doctrine (utilisateur 2026-09-04) : « Vu que tous les jets passé par le même point d'entrée, il est
// inutile de se demander si le jeu est configuré pour » — le site ne classe pas son dé, la porte décide.
//
// Contrats POSITIFS, exercés par les VRAIES coutures (données de `critiques-de-coque.json`, `applyLeafOps`,
// les verbes de cascade du noyau, joués sur le banc).

/** Marin minimal — BE 3, PA 0, assez de PB pour encaisser 3×20 m. */
export const marin = (id: string, over: Partial<Combatant> = {}): Combatant =>
  combattantDeTest({
    id, label: id, camp: 'neutre',
    characteristics: { 'capacite-de-combat': 31, 'capacite-de-tir': 31, force: 31, endurance: 31, initiative: 42, agilite: 36, dexterite: 36, intelligence: 31, 'force-mentale': 31, sociabilite: 36 },
    skills: [], talents: [], traits: [], conditions: [], activeEffects: [], liveTraits: [], weapons: [],
    armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 }, wounds: blessuresDeBase(200), advantage: elanFixe(0), ...over,
  });

/** Le patrouilleur : 25 m → Taille MOYENNE (MDG 55 l.21) ; le nid-de-pie est une Amélioration d'instance. */
export const coque = (): Combatant => combattantDeTest({ id: 'hull', bodyShape: 'vehicule', creatureId: 'bateau-de-patrouille', upgrades: [{ id: 'nid-de-pie' }] });

/** Les ops de la branche d'ÉCHEC de « Mât brisé » (d10 = 10), telles qu'AUTHORÉES. */
export const opsDeChute = (): GameOp[] => {
  const fail = critiqueLu('navire', 'greement', 10).crewHit!.test!.echec as { effet: { ops: GameOp[] } };
  return fail.effet.ops;
};

export const BE = 3; // Endurance 31 → Bonus d'Endurance 3

/** Le banc des essais, remonté avant chacun. */
export function poserLeBanc(): void {
  beforeEach(() => { banc = ouvrirLeBanc(); });
}
