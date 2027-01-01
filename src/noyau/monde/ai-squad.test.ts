/**
 * LOT 4 — CONTEXTE D'ESCOUADE & COORDINATION (déterministe, sans dé). Trois comportements émergents :
 *  (a) FEU CONCENTRÉ — l'IA converge sur la cible Engagée avec ses alliés (surnombre RAW : meilleure
 *      proba de toucher → plus de dégâts attendus). Une coque de l'escouade n'y compte pas (LDB 14 l.108).
 *  (b) ÉVITEMENT du DANGER — entre deux cases d'approche équidistantes, l'IA choisit la MOINS exposée à
 *      la menace des héros (danger-map).
 *  (c) `squad` OPTIONNEL — sans escouade, l'action est STRICTEMENT identique au Lot 3.
 * Pur : `chooseEnemyAction` est déterministe ; on donne des Caractéristiques RÉELLES pour que les
 * espérances de dégâts (`expectedDamage`) soient chiffrables (≠ tests à `{} as never`).
 */
import { elanFixe } from '../../engine/elan.testkit';
import { describe, it, expect } from 'vitest';
import { chooseEnemyAction } from './ai';
import { consumeAiRanking, setAiTrace } from './ai/candidats';
import { frappeEsperee } from './ai/frappe';
import type { EnemyAction, EnemyTurnInput } from './ai/contrat';
import { engage } from '../../engine/engagement';
import { itemFromTrappingById } from '../../engine/items/gabarit';
import { weaponFromItem } from '../../engine/items/lots';
import { idsDeTest } from '../../engine/idsDeTest.testkit';
import type { Combatant, Weapon } from '../../engine/types';
import { blessuresDeBase, blessuresSurLeProfil } from '../../engine/combattantDeTest.testkit';
import { emptyScene } from './sceneNeuve';

const MELEE: Weapon = { label: 'Épée', type: 'melee', damage: { plusBF: true, flat: 4 }, qualities: [] };
const RANGED: Weapon = { label: 'Arc', type: 'distance', damage: { plusBF: false, flat: 9 }, range: 60, qualities: [] };
// Arme à COURTE portée (6 m) : les bandes de portée varient sur quelques cases → différentiel de
// danger exploitable entre deux cases d'approche voisines (≠ Arc range 60 où tout est « Bout portant »).
const SHORTBOW: Weapon = { label: 'Fronde', type: 'distance', damage: { plusBF: false, flat: 9 }, range: 6, qualities: [] };

const CHARS = { 'capacite-de-combat': 45, 'capacite-de-tir': 45, force: 35, endurance: 35, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 40, sociabilite: 30 };
const ARMOUR = { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 };

function mk(id: string, camp: 'groupe' | 'ennemis', pos: { x: number; y: number }, opts: Partial<Combatant> = {}): Combatant {
  return blessuresSurLeProfil({
    id, label: id, camp, pos,
    wounds: blessuresDeBase(12), weapons: [MELEE],
    characteristics: { ...CHARS }, advantage: elanFixe(0), conditions: [], armour: { ...ARMOUR },
    skills: [], talents: [], movement: 4,
    ...opts,
  }) as Combatant;
}

const scene = emptyScene('scene-test', 20, 20);

function input(enemy: Combatant, heroes: Combatant[], extra: Partial<EnemyTurnInput> = {}): EnemyTurnInput {
  return { enemy, heroes, scene, env: { blocked: new Set(heroes.map((h) => `${h.pos!.x},${h.pos!.y}`)) }, movement: enemy.movement, manoeuvresSurSoiOffertes: [], spells: [], ...extra };
}

const tidOf = (a: EnemyAction): string | undefined =>
  (a as { targetId?: string }).targetId ?? (a as { thenTargetId?: string }).thenTargetId;

describe('Lot 4 — FEU CONCENTRÉ (surnombre RAW)', () => {
  it.each([
    { situation: 'voisin à une case', x: 12, engageAvecLaCible: false, cible: 'alone', gain: 0 },
    { situation: 'engagé à une case', x: 12, engageAvecLaCible: true, cible: 'flanked', gain: 1 },
    { situation: 'engagé à deux cases avec une Lance', x: 13, engageAvecLaCible: true, cible: 'flanked', gain: 1 },
  ])('l’IA évalue le Surnombre : $situation (LDB 14 l.108)', ({ x, engageAvecLaCible, cible, gain }) => {
    const e = mk('e', 'ennemis', { x: 10, y: 10 });
    const flanked = mk('flanked', 'groupe', { x: 11, y: 10 });
    const alone = mk('alone', 'groupe', { x: 9, y: 10 });
    const lance = weaponFromItem(itemFromTrappingById('lance', idsDeTest)!);
    const ally = mk('ally', 'ennemis', { x, y: 10 }, { weapons: [lance] });
    if (engageAvecLaCible) engage(ally, flanked);
    setAiTrace(true);
    try {
      const action = chooseEnemyAction(input(e, [flanked, alone], { squad: [ally] }));
      const melee = consumeAiRanking().filter((c) => c.kind === 'melee');
      const score = (id: string) => melee.find((c) => c.targetId === id)!.utility;
      expect(Math.sign(score('flanked') - score('alone'))).toBe(gain);
      expect(action.kind).toBe('melee');
      expect(tidOf(action)).toBe(cible);
      expect(e.engagedWith).toBeUndefined();
    } finally {
      setAiTrace(false);
    }
  });

  it('sans escouade, les deux cibles équivalentes restent départagées comme au Lot 3 (PAS « flanked »)', () => {
    // Contrôle : SANS `squad`, aucun surnombre → les cibles sont équivalentes ; le tie-break déterministe
    // (id de cible ↑) choisit « alone » (a < f). Le test (a) ci-dessus DÉVIE bien ce choix grâce à l'escouade.
    const e = mk('e', 'ennemis', { x: 10, y: 10 }, { weapons: [MELEE] });
    const flanked = mk('flanked', 'groupe', { x: 11, y: 10 });
    const alone = mk('alone', 'groupe', { x: 9, y: 10 });
    const a = chooseEnemyAction(input(e, [flanked, alone]));
    expect(a.kind).toBe('melee');
    expect(tidOf(a)).toBe('alone'); // tie-break par id (≠ « flanked ») → l'escouade est bien la cause de (a)
  });

  it('un défenseur Engagé, hors de la perception de l’IA, compte dans l’estimation', () => {
    const e = mk('e', 'ennemis', { x: 10, y: 10 });
    const flanked = mk('flanked', 'groupe', { x: 11, y: 10 });
    const masque = mk('masque', 'groupe', { x: 10, y: 9 });
    const ally = mk('ally', 'ennemis', { x: 12, y: 10 });
    engage(ally, flanked);
    const estimation = () => frappeEsperee(input(e, [flanked, masque], {
      squad: [ally], combatants: [e, flanked, masque, ally],
      perceived: () => new Set(['11,10,0']),
    }), { kind: 'melee', targetId: 'flanked' });
    const enSurnombre = estimation();
    engage(e, masque);
    expect(estimation()).toBeLessThan(enSurnombre);
  });

  it('une Barque reliée à la cible ne compte pas (LDB 14 l.108)', () => {
    const e = mk('e', 'ennemis', { x: 10, y: 10 }, { weapons: [MELEE] });
    const flanked = mk('flanked', 'groupe', { x: 11, y: 10 });
    const alone = mk('alone', 'groupe', { x: 9, y: 10 });
    const barque = mk('barque', 'ennemis', { x: 12, y: 10 }, { label: 'Barque des pirates', bodyShape: 'vehicule', weapons: [] });
    engage(barque, flanked);
    const a = chooseEnemyAction(input(e, [flanked, alone], { squad: [barque] }));
    expect(a.kind).toBe('melee');
    expect(tidOf(a)).toBe('alone');
  });
});

describe('Lot 4 — ÉVITEMENT du DANGER (danger-map)', () => {
  it('entre deux cases d’approche équidistantes, l’IA choisit la MOINS exposée à un archer héros', () => {
    // L'enemy (mêlée, M=5) ne peut atteindre QUE `prey` ce tour (l'archer est hors de portée d'approche →
    // pas une cible de mêlée jouable). Il l'aborde par l'une de deux cases de contact équidistantes : la case
    // EST (11,15) est plus proche de l'archer (bande de portée plus dangereuse) que la case OUEST (9,15) →
    // la danger-map fait préférer l'ouest. `prey` désarmé : seule la menace de l'archer pèse sur les cases.
    const e = mk('e', 'ennemis', { x: 10, y: 10 }, { weapons: [MELEE], movement: 5 });
    const prey = mk('prey', 'groupe', { x: 10, y: 15 }, { weapons: [] });
    // Archer à courte portée placé au SUD-EST, HORS de portée d'approche de l'enemy (chebyshev 6 > M+1=6
    // d'adjacence) → il ne peut pas être visé en mêlée ; il ne fait que MENACER certaines cases d'arrivée.
    const archer = mk('archer', 'groupe', { x: 13, y: 16 }, { weapons: [SHORTBOW] });
    const a = chooseEnemyAction(input(e, [prey, archer], { squad: [] }));
    expect(a.kind).toBe('deplacement');
    if (a.kind === 'deplacement') {
      expect(tidOf(a)).toBe('prey'); // la proie est la seule cible de mêlée atteignable ce tour
      // …abordée par la case ÉLOIGNÉE de l'archer (ouest), pas par la case proche (est) plus exposée.
      expect(a.to.x).toBeLessThan(prey.pos!.x);
    }
  });
});

describe('Lot 4 — squad OPTIONNEL : parité Lot 3', () => {
  it('sans `squad`, l’action est identique à un appel équivalent SANS le champ (comportement Lot 3)', () => {
    const mkInput = (extra: Partial<EnemyTurnInput>): EnemyTurnInput => {
      const e = mk('e', 'ennemis', { x: 10, y: 10 }, { weapons: [RANGED], movement: 4 });
      const dangerous = mk('dangerous', 'groupe', { x: 10, y: 13 }, {
        weapons: [{ label: 'Hache lourde', type: 'melee', damage: { plusBF: true, flat: 10 }, qualities: [] }],
      });
      const soft = mk('soft', 'groupe', { x: 10, y: 16 }, { wounds: blessuresDeBase(12, 8) });
      return input(e, [dangerous, soft], extra);
    };
    const withoutField = chooseEnemyAction(mkInput({}));
    const withUndefined = chooseEnemyAction(mkInput({ squad: undefined }));
    const withEmpty = chooseEnemyAction(mkInput({ squad: [] }));
    expect(withUndefined).toEqual(withoutField);
    expect(withEmpty).toEqual(withoutField); // escouade vide ≡ pas d'escouade (surnombre/cohésion neutres)
  });
});
