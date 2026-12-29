import { poserLElan } from '../../engine/elan';
import { elanFixe } from '../../engine/elan.testkit';
import { describe, it, expect, afterEach } from 'vitest';
import { nomDe } from '../../engine/nom';
import {
  appliquerLAvantage,
  avantageDuCoup,
  campGain,
  campSpend,
  etatDAvantage,
  spendableAdvantage,
  reconcileAdvantageToPool,
  creditOpposingAdvantage,
  roundEndAdvantageTransfer,
  startAdvantagePools,
} from './advantagePool';
import { fireTurnStartTriggers } from './turnHooks';
import { reglerLaPartie, retablirLaPartie } from '../reglesDeLaPartie.testkit';
import { baseTestMods } from '../../engine/combat';
import type { Combatant, Weapon } from '../../engine/types';
import type { AdvantagePools } from '../../engine/advantagePool';
import { creatures } from '../../data';
import { tirerLaFourchette, traitsDuPorteur } from '../../engine/statEntry';
import { porteurDuProfil } from '../monde/spawn';
import { blessuresSurLeProfil, blessuresDeBase, distraitDeTest } from '../../engine/combattantDeTest.testkit';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { qualiteDeFixture } from '../../engine/bouclierDuCrb.testkit';
import { catalogueDuDuel } from '../elanDuDuel.testkit';

const mk = (id: string, kind: Combatant['kind'], over: Partial<Combatant> = {}): Combatant =>
  (blessuresSurLeProfil({
    id, name: id, kind, advantage: elanFixe(0), conditions: [], talents: [], activeEffects: [], groups: [],
    wounds: blessuresDeBase(10),
    characteristics: { 'capacite-de-combat': 40, 'capacite-de-tir': 30, force: 30, endurance: 30, initiative: 35, agilite: 40, dexterite: 45, intelligence: 40, 'force-mentale': 45, sociabilite: 30 },
    skills: [], weapons: [], items: [], armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 },
    ...over,
  })) as unknown as Combatant;

interface FakeBattle { combatants: Combatant[]; advantagePools?: AdvantagePools; log: unknown[] }
const makeGet = (combatants: Combatant[], advantagePools?: AdvantagePools) => {
  const battle: FakeBattle = { combatants, advantagePools, log: [] };
  return { get: (() => ({ battle, pendingLogQueue: [] })) as never, set: (() => {}) as never, battle };
};

afterEach(() => retablirLaPartie('combat-aa-avantage-groupe'));

describe('campGain — mode Livre de base (défaut) : per-combattant, INCHANGÉ', () => {
  it('ne crédite QUE le combattant ciblé ; aucune réserve créée', () => {
    const a = mk('h1', 'heros');
    const b = mk('h2', 'heros');
    const { get, battle } = makeGet([a, b]);
    campGain(get, a, 2, 'contenu');
    expect(a.advantage).toBe(2);
    expect(b.advantage).toBe(0);
    expect(battle.advantagePools).toBeUndefined();
  });
});

describe('campGain — mode « Avantage de groupe » : réserve du camp (AA 84 l.11-13)', () => {
  it('un gain d’un héros va dans la réserve des alliés et se projette sur tout le camp', () => {
    reglerLaPartie('combat-aa-avantage-groupe', true);
    const a = mk('h1', 'heros');
    const b = mk('h2', 'heros');
    const e = mk('e1', 'ennemi');
    const { get, battle } = makeGet([a, b, e]);
    campGain(get, a, 1, 'contenu');
    campGain(get, b, 2, 'contenu'); // même camp → même réserve cumulée
    expect(battle.advantagePools).toEqual({ allies: 3, adversaires: 0 });
    expect(a.advantage).toBe(3); // projection
    expect(b.advantage).toBe(3);
    expect(e.advantage).toBe(0); // camp adverse intact
  });

  it('la réserve n’ajoute aucun bonus aux jets ; sans l’option, chaque Avantage donne +10 (AA 84 l.5 ; LDB 14 l.191)', () => {
    const bonus = (groupe: boolean) => {
      reglerLaPartie('combat-aa-avantage-groupe', groupe);
      const a = mk('h1', 'heros');
      const { get } = makeGet([a, mk('e1', 'ennemi')]);
      campGain(get, a, 2, 'contenu');
      return [a.advantage, baseTestMods(a)];
    };
    expect([bonus(true), bonus(false)]).toEqual([[2, 0], [2, 20]]);
  });

  it('génération d’un PNJ hostile → réserve des adversaires (Redoutable via reconcile)', () => {
    reglerLaPartie('combat-aa-avantage-groupe', true);
    const a = mk('h1', 'heros');
    const e = mk('e1', 'ennemi');
    const { get, battle } = makeGet([a, e], { allies: 0, adversaires: 0 });
    // l’op `topUpAdvantage` (Redoutable) a complété l’Avantage de l’ennemi jusqu’à l’Indice sur la projection…
    poserLElan(e, 3);
    reconcileAdvantageToPool(get, e); // …on relève la réserve adverse en conséquence
    expect(battle.advantagePools).toEqual({ allies: 0, adversaires: 3 });
    expect(e.advantage).toBe(3);
  });
});

describe('campSpend — dépense d’Avantage (symétrique de campGain)', () => {
  it('mode Livre de base : débite l’Avantage du SEUL combattant (aucune réserve)', () => {
    const a = mk('h1', 'heros', { advantage: elanFixe(3)});
    const { get, battle } = makeGet([a]);
    campSpend(get, a, 2);
    expect(a.advantage).toBe(1);
    expect(battle.advantagePools).toBeUndefined();
  });

  it('mode groupe : débite la RÉSERVE du camp et re-projette (jamais sous 0)', () => {
    reglerLaPartie('combat-aa-avantage-groupe', true);
    const a = mk('h1', 'heros');
    const b = mk('h2', 'heros');
    const e = mk('e1', 'ennemi');
    const { get, battle } = makeGet([a, b, e], { allies: 3, adversaires: 1 });
    campSpend(get, a, 2); // dépense côté alliés → mirror projette la réserve sur tout le monde
    expect(battle.advantagePools).toEqual({ allies: 1, adversaires: 1 });
    expect(a.advantage).toBe(1); // projection alliés
    expect(b.advantage).toBe(1);
    expect(e.advantage).toBe(1); // camp adverse intact
    campSpend(get, a, 5); // sur-dépense → planché à 0
    expect(battle.advantagePools).toEqual({ allies: 0, adversaires: 1 });
  });

  it('spendableAdvantage : réserve du camp (groupe) vs Avantage individuel (LDB)', () => {
    const a = mk('h1', 'heros', { advantage: elanFixe(4)});
    const e = mk('e1', 'ennemi');
    const noPools = makeGet([a, e]);
    expect(spendableAdvantage(noPools.battle, a)).toBe(4); // LDB : individuel
    reglerLaPartie('combat-aa-avantage-groupe', true);
    const { battle } = makeGet([a, e], { allies: 2, adversaires: 5 });
    expect(spendableAdvantage(battle, a)).toBe(2); // réserve alliés
    expect(spendableAdvantage(battle, e)).toBe(5); // réserve adverses
  });
});

describe('Distraire (LDB 10 l.362) — le distrait ne génère plus d’Avantage', () => {
  it('campGain refuse tout gain tant que l’effet distrait dure', () => {
    const a = mk('h1', 'heros', { activeEffects: [distraitDeTest(2)] });
    const { get } = makeGet([a]);
    campGain(get, a, 3, 'contenu');
    expect(a.advantage).toBe(0); // aucun gain (LDB : ni pour lui, ni pour sa réserve)
  });

  it('mode groupe : un distrait ne crédite pas la réserve de son camp', () => {
    reglerLaPartie('combat-aa-avantage-groupe', true);
    const a = mk('h1', 'heros', { activeEffects: [distraitDeTest(1)] });
    const b = mk('h2', 'heros');
    const { get, battle } = makeGet([a, b], { allies: 0, adversaires: 0 });
    campGain(get, a, 2, 'contenu'); // a est distrait → rien
    expect(battle.advantagePools).toEqual({ allies: 0, adversaires: 0 });
    campGain(get, b, 2, 'contenu'); // b n’est pas distrait → crédite
    expect(battle.advantagePools).toEqual({ allies: 2, adversaires: 0 });
  });
});

describe('reconcileAdvantageToPool — bidirectionnel (octroi/dépense par op)', () => {
  it('une projection abaissée hors `campSpend` ABAISSE la réserve du camp', () => {
    reglerLaPartie('combat-aa-avantage-groupe', true);
    const a = mk('h1', 'heros');
    const b = mk('h2', 'heros');
    const { get, battle } = makeGet([a, b], { allies: 0, adversaires: 0 });
    campGain(get, a, 4, 'contenu'); // réserve alliés = 4, projetée sur a ET b
    expect(a.advantage).toBe(4);
    expect(b.advantage).toBe(4);
    poserLElan(a, 1); // 3 dépensés DIRECTEMENT sur la projection d’un allié
    reconcileAdvantageToPool(get, a);
    expect(battle.advantagePools).toEqual({ allies: 1, adversaires: 0 }); // réserve abaissée
    expect(b.advantage).toBe(1); // re-projeté sur tout le camp
  });
});

describe('Renversement (variante AA 86 l.87-93) — vole 1 dans la réserve adverse', () => {
  const renverseur = (): Combatant => mk('h1', 'heros', { talents: [{ talentId: 'renversement', times: 1 }] } as Partial<Combatant>);
  const melee = { type: 'melee', label: 'Épée' } as Weapon;
  const gagne = { advantageTo: 'attaquant' as const, hit: true };

  it('déplace 1 Avantage de la réserve adverse vers la sienne, projeté', () => {
    reglerLaPartie('combat-aa-avantage-groupe', true);
    const thief = renverseur();
    const victim = mk('e1', 'ennemi');
    const { get, battle } = makeGet([thief, victim], { allies: 1, adversaires: 2 });
    const coup = avantageDuCoup('touche', gagne, melee, thief, victim, etatDAvantage(battle, thief, victim), false, catalogueDuProcessus());
    appliquerLAvantage(get, coup.faits, [thief, victim]);
    expect(coup.renversement).toMatchObject({
      source: { kind: 'talent', id: 'renversement' },
      faits: [{ cible: 'e1', valeur: -1, total: 1 }, { cible: 'h1', valeur: 1, total: 2 }],
    });
    expect(battle.advantagePools).toEqual({ allies: 2, adversaires: 1 });
    expect(thief.advantage).toBe(2);
    expect(victim.advantage).toBe(1);
  });

  it('réserve adverse vide → simple +1 (pas de vol)', () => {
    reglerLaPartie('combat-aa-avantage-groupe', true);
    const thief = renverseur();
    const victim = mk('e1', 'ennemi');
    const { get, battle } = makeGet([thief, victim], { allies: 0, adversaires: 0 });
    const coup = avantageDuCoup('touche', gagne, melee, thief, victim, etatDAvantage(battle, thief, victim), false, catalogueDuProcessus());
    appliquerLAvantage(get, coup.faits, [thief, victim]);
    expect(coup.renversement).toBeUndefined();
    expect(battle.advantagePools).toEqual({ allies: 1, adversaires: 0 });
  });
});

it('arme sans Avantage : sa touche n’en génère pas, le tireur n’en a donc pas gagné ce Round (EW 19 l.66 ; LDB 14 l.217)', () => {
  const catalogue = catalogueDuDuel({ coeur: '4e', regles: {} }, { qualities: [qualiteDeFixture('sans-avantage-fx', { sansAvantage: true })] });
  const [tireur, cible] = [mk('h1', 'heros', { advantage: elanFixe(2) }), mk('e1', 'ennemi')];
  const arme = (qualities: object[]) => ({ type: 'distance', label: 'Lance', qualities }) as unknown as Weapon;
  const touche = (qualities: object[]) => avantageDuCoup('touche', { advantageTo: 'attaquant', hit: true }, arme(qualities), tireur, cible, etatDAvantage(makeGet([tireur, cible]).battle as never, tireur, cible), false, catalogue);
  expect(touche([{ id: 'sans-avantage-fx' }])).toMatchObject({ faits: [], aGagne: false });
  expect(touche([])).toMatchObject({ aGagne: true });
});

describe('Renversement d’un distrait (#4785, arbitrage 2026-11-23) — Distraire bloque le vol', () => {
  const renverseur = (over: Partial<Combatant> = {}): Combatant =>
    mk('h1', 'heros', { talents: [{ talentId: 'renversement', times: 1 }], ...over } as Partial<Combatant>);
  const melee = { type: 'melee', label: 'Épée' } as Weapon;
  const gagne = { advantageTo: 'attaquant' as const, hit: true };

  it('mode groupe : la réserve adverse garde son Avantage, aucun fait', () => {
    reglerLaPartie('combat-aa-avantage-groupe', true);
    const thief = renverseur({ activeEffects: [distraitDeTest(1)] });
    const victim = mk('e1', 'ennemi');
    const { get, battle } = makeGet([thief, victim], { allies: 1, adversaires: 2 });
    const coup = avantageDuCoup('touche', gagne, melee, thief, victim, etatDAvantage(battle, thief, victim), false, catalogueDuProcessus());
    appliquerLAvantage(get, coup.faits, [thief, victim]);
    expect(coup).toMatchObject({ faits: [], aGagne: true });
    expect(coup.renversement).toBeUndefined();
    expect(battle.advantagePools).toEqual({ allies: 1, adversaires: 2 });
  });

  it('par combattant : le distrait ne prend pas l’Avantage du vaincu, qui le garde', () => {
    const thief = renverseur({ activeEffects: [distraitDeTest(1)], advantage: elanFixe(1)});
    const victim = mk('e1', 'ennemi', { advantage: elanFixe(3)});
    const { get, battle } = makeGet([thief, victim]);
    const coup = avantageDuCoup('touche', gagne, melee, thief, victim, etatDAvantage(battle, thief, victim), false, catalogueDuProcessus());
    appliquerLAvantage(get, coup.faits, [thief, victim]);
    expect(coup.faits).toEqual([]);
    expect(coup.renversement).toBeUndefined();
    expect([thief.advantage, victim.advantage]).toEqual([1, 3]);
  });

  it('témoin : le même vainqueur non distrait renverse', () => {
    const thief = renverseur({ advantage: elanFixe(1)});
    const victim = mk('e1', 'ennemi', { advantage: elanFixe(3)});
    const { get, battle } = makeGet([thief, victim]);
    const coup = avantageDuCoup('touche', gagne, melee, thief, victim, etatDAvantage(battle, thief, victim), false, catalogueDuProcessus());
    appliquerLAvantage(get, coup.faits, [thief, victim]);
    expect(coup.renversement).toMatchObject({
      source: { kind: 'talent', id: 'renversement' },
      faits: [{ cible: 'h1', valeur: 3, total: 4 }, { cible: 'e1', valeur: -3, total: 0 }],
    });
    expect(victim.advantage).toBe(0);
  });
});

describe('roundEndAdvantageTransfer — domination de fin de Round (AA 84 l.43)', () => {
  it('le camp majoritaire prend 1 Avantage à l’autre + reprojette', () => {
    reglerLaPartie('combat-aa-avantage-groupe', true);
    const combatants = [mk('h1', 'heros'), mk('h2', 'heros'), mk('e1', 'ennemi')];
    const { get, battle } = makeGet(combatants, { allies: 1, adversaires: 2 });
    void get;
    expect(roundEndAdvantageTransfer(battle)).toEqual([{ sorte: 'compte', compte: { flux: 'combat', quoi: 'domination', camp: 'allies', pris: true, reserves: { allies: 2, adversaires: 1 } } }]);
    expect(battle.advantagePools).toEqual({ allies: 2, adversaires: 1 }); // alliés majoritaires (2 c.1)
    expect(combatants[0].advantage).toBe(2); // projection alliés
    expect(combatants[2].advantage).toBe(1); // projection adverses
  });
});

describe('creditOpposingAdvantage — fournisseur ctx.onOpposingAdvantage (Redoutable AA, MDG 82 l.13)', () => {
  it('mode groupe : crédite la réserve ADVERSE de `n` et re-projette', () => {
    reglerLaPartie('combat-aa-avantage-groupe', true);
    const a = mk('h1', 'heros');
    const e = mk('e1', 'ennemi', { advantage: elanFixe(3)}); // l'op appelante venait d'écrire cette projection AVANT de créditer l'adverse
    const { get, battle } = makeGet([a, e], { allies: 0, adversaires: 3 });
    expect(creditOpposingAdvantage(get, e, 3)).toEqual([{ sorte: 'compte', compte: { flux: 'combat', quoi: 'reserveAlimentee', par: { id: 'e1', nom: nomDe(e) }, camp: 'allies', n: 3, total: 3 } }]);
    expect(battle.advantagePools).toEqual({ allies: 3, adversaires: 3 }); // + Indice (3) côté alliés (camp OPPOSÉ de la créature)
    expect(a.advantage).toBe(3);
  });

  it('hors mode groupe : no-op (pas de réserve — la clause n’existe QUE sous les règles AA)', () => {
    const a = mk('h1', 'heros');
    const e = mk('e1', 'ennemi');
    const { get, battle } = makeGet([a, e]);
    creditOpposingAdvantage(get, e, 3);
    expect(battle.advantagePools).toBeUndefined();
    void a;
  });

  it('n ≤ 0 : no-op', () => {
    reglerLaPartie('combat-aa-avantage-groupe', true);
    const e = mk('e1', 'ennemi');
    const { get, battle } = makeGet([e], { allies: 0, adversaires: 0 });
    creditOpposingAdvantage(get, e, 0);
    expect(battle.advantagePools).toEqual({ allies: 0, adversaires: 0 });
  });
});

describe('Redoutable — clause AA bout-en-bout (op topUpAdvantage{feedOpposingPool} → ctx.onOpposingAdvantage, via fireTurnStartTriggers)', () => {
  it('début de tour : regain propre jusqu’à l’Indice + génération PLEINE pour la réserve adverse', () => {
    reglerLaPartie('combat-aa-avantage-groupe', true);
    const a = mk('h1', 'heros');
    const e = mk('e1', 'ennemi', { traits: [{ id: 'redoutable', value: 3 }], advantage: elanFixe(0)});
    const { get, set, battle } = makeGet([a, e], { allies: 0, adversaires: 0 });
    fireTurnStartTriggers(get, set, e);
    expect(e.advantage).toBe(3); // regain propre (op topUpAdvantage) jusqu'à l'Indice
    expect(battle.advantagePools).toEqual({ allies: 3, adversaires: 3 }); // + Indice plein côté alliés (camp OPPOSÉ)
    expect(a.advantage).toBe(3); // projection
  });

  it('réserve adverse vide : le camp dominant gagne 1 Avantage, rien n’est pris ; à égalité, rien ne se dit (AA 84 l.43)', () => {
    reglerLaPartie('combat-aa-avantage-groupe', true);
    const adverses = makeGet([mk('h1', 'heros'), mk('e1', 'ennemi'), mk('e2', 'ennemi')], { allies: 0, adversaires: 0 }).battle;
    expect(roundEndAdvantageTransfer(adverses)).toEqual([{ sorte: 'compte', compte: { flux: 'combat', quoi: 'domination', camp: 'adversaires', pris: false, reserves: { allies: 0, adversaires: 1 } } }]);
    expect(roundEndAdvantageTransfer(makeGet([mk('h1', 'heros'), mk('e1', 'ennemi')], { allies: 2, adversaires: 2 }).battle)).toEqual([]);
  });

  it('garde-fou Empêtré/Inconscient/Surpris (MDG 82 l.11) : op gatée par la donnée → RIEN ne part au camp adverse, MÊME avec Avantage déjà plein (le cas que le proxy `c.advantage >= indice` ratait)', () => {
    reglerLaPartie('combat-aa-avantage-groupe', true);
    const a = mk('h1', 'heros');
    // Avantage déjà À l'Indice (le proxy `c.advantage >= indice` aurait crédité la réserve adverse ici).
    const e = mk('e1', 'ennemi', { traits: [{ id: 'redoutable', value: 3 }], advantage: elanFixe(3), conditions: [{ id: 'surpris', value: 1 }] });
    const { get, set, battle } = makeGet([a, e], { allies: 0, adversaires: 3 });
    fireTurnStartTriggers(get, set, e);
    expect(e.advantage).toBe(3); // inchangé (Surpris bloque le regain, déjà à l'Indice de toute façon)
    expect(battle.advantagePools).toEqual({ allies: 0, adversaires: 3 }); // RIEN n'est parti côté alliés — la garde gate NATURELLEMENT la clause
  });

  it('hors mode groupe : aucune réserve créée (non-régression)', () => {
    const a = mk('h1', 'heros');
    const e = mk('e1', 'ennemi', { traits: [{ id: 'redoutable', value: 3 }], advantage: elanFixe(0)});
    const { get, set, battle } = makeGet([a, e]);
    fireTurnStartTriggers(get, set, e);
    expect(e.advantage).toBe(3); // regain propre per-combattant (LDB), toujours câblé
    expect(battle.advantagePools).toBeUndefined();
  });

  it('créature sans Trait Redoutable : no-op', () => {
    reglerLaPartie('combat-aa-avantage-groupe', true);
    const a = mk('h1', 'heros');
    const e = mk('e1', 'ennemi', { advantage: elanFixe(3)});
    const { get, set, battle } = makeGet([a, e], { allies: 0, adversaires: 3 });
    fireTurnStartTriggers(get, set, e);
    expect(battle.advantagePools).toEqual({ allies: 0, adversaires: 3 });
  });
});

// La clause d'Avantage de groupe est conditionnée au MODULE DE RÈGLES (MDG 82 l.13 : « Si vous utilisez
// les règles d'Avantage de groupe du supplément Aux Armes ! »), jamais au livre d'origine du PORTEUR :
// l'entrée `redoutable` est UNIQUE et ses porteurs la subissent à l'identique quelle que soit leur
// provenance, sous le seul gate `groupAdvantage()`.
describe('Redoutable — la clause AA suit le MODULE de règles, pas le livre du porteur', () => {
  const porteurs = creatures.filter((c) => (c.traits ?? []).some((t) => t.id === 'redoutable'));
  const carriersByBook = (book: string) => porteurs.filter((c) => c.source?.book === book);
  /** Provenances RÉELLES des porteurs, DÉRIVÉES de la donnée : ce banc porte sur la PLURALITÉ des
   *  livres d'origine, jamais sur une liste de livres recopiée (#1825). */
  const LIVRES_PORTEURS = [...new Set(porteurs.map((c) => c.source?.book).filter((b): b is string => !!b))];

  it('les porteurs de PLUSIEURS livres pointent tous l’entrée UNIQUE `redoutable` (aucun `redoutable-mdg`)', () => {
    expect(creatures.some((c) => (c.traits ?? []).some((t) => t.id === 'redoutable-mdg'))).toBe(false);
    // La PLURALITÉ des provenances est ce qui donne son sens au banc : sans elle, les volets
    // paramétrés ci-dessous n'éprouveraient qu'un seul livre et la clause pourrait le suivre.
    expect(LIVRES_PORTEURS.length).toBeGreaterThan(1);
  });

  it.each(LIVRES_PORTEURS)(
    'un porteur %s nourrit la réserve ADVERSE quand le module AA est actif',
    (book) => {
      reglerLaPartie('combat-aa-avantage-groupe', true);
      const carrier = carriersByBook(book)[0];
      const indice = traitsDuPorteur(carrier.traits ?? [], porteurDuProfil(carrier.id, carrier.char), tirerLaFourchette).find((t) => t.id === 'redoutable')!.value ?? 1;
      const a = mk('h1', 'heros');
      const e = mk(carrier.id, 'ennemi', { traits: [{ id: 'redoutable', value: indice }], advantage: elanFixe(0)});
      const { get, set, battle } = makeGet([a, e], { allies: 0, adversaires: 0 });
      fireTurnStartTriggers(get, set, e);
      expect(e.advantage).toBe(indice); // regain propre jusqu'à l'Indice
      expect(battle.advantagePools).toEqual({ allies: indice, adversaires: indice }); // Indice PLEIN au camp opposé
    },
  );

  it.each(LIVRES_PORTEURS)(
    'un porteur %s ne nourrit RIEN quand le module AA est inactif (mode Livre de base)',
    (book) => {
      const carrier = carriersByBook(book)[0];
      const indice = traitsDuPorteur(carrier.traits ?? [], porteurDuProfil(carrier.id, carrier.char), tirerLaFourchette).find((t) => t.id === 'redoutable')!.value ?? 1;
      const a = mk('h1', 'heros');
      const e = mk(carrier.id, 'ennemi', { traits: [{ id: 'redoutable', value: indice }], advantage: elanFixe(0)});
      const { get, set, battle } = makeGet([a, e]);
      fireTurnStartTriggers(get, set, e);
      expect(e.advantage).toBe(indice); // regain propre per-combattant (LDB), toujours câblé
      expect(battle.advantagePools).toBeUndefined(); // aucune réserve : la clause AA n'existe pas hors module
      expect(a.advantage).toBe(0);
    },
  );
});

describe('startAdvantagePools — positionnement initial auto-dérivé', () => {
  it('Surnombre calculé sur les combattants actifs (AA 84 l.58-60)', () => {
    const all = [mk('h1', 'heros'), mk('h2', 'heros'), mk('h3', 'heros'), mk('e1', 'ennemi')];
    expect(startAdvantagePools(all, false)).toEqual({ allies: 3, adversaires: 0 }); // ×3 → +3 aux alliés
  });

  it('Surprise (embuscade) → +2 aux adversaires', () => {
    const all = [mk('h1', 'heros'), mk('e1', 'ennemi')];
    expect(startAdvantagePools(all, true)).toEqual({ allies: 0, adversaires: 2 });
  });
});

describe('startAdvantagePools — marqueurs de rencontre (Menace/Manœuvrabilité/Terrain, AA 84 l.51-63)', () => {
  it('Manœuvrabilité (+2, AA 84 l.54) crédite le camp marqué', () => {
    const all = [mk('h1', 'heros'), mk('e1', 'ennemi')];
    expect(startAdvantagePools(all, false, { maneuverability: 'groupe' })).toEqual({ allies: 2, adversaires: 0 });
  });

  it('Menace « très dangereuse » (+3, AA 84 l.56) crédite le camp qui EST la menace', () => {
    const all = [mk('h1', 'heros'), mk('e1', 'ennemi')];
    expect(startAdvantagePools(all, false, { threat: { camp: 'ennemis', tier: 'tresDangereuse' } })).toEqual({ allies: 0, adversaires: 3 });
  });

  it('Menace « extrême » (+5, AA 84 l.57) côté alliés (ex. Trait de créature allié)', () => {
    const all = [mk('h1', 'heros'), mk('e1', 'ennemi')];
    expect(startAdvantagePools(all, false, { threat: { camp: 'groupe', tier: 'extreme' } })).toEqual({ allies: 5, adversaires: 0 });
  });

  it('Terrain léger (+1, AA 84 l.62, heavy absent)', () => {
    const all = [mk('h1', 'heros'), mk('e1', 'ennemi')];
    expect(startAdvantagePools(all, false, { terrain: { camp: 'ennemis' } })).toEqual({ allies: 0, adversaires: 1 });
  });

  it('Terrain lourd (+2, AA 84 l.63)', () => {
    const all = [mk('h1', 'heros'), mk('e1', 'ennemi')];
    expect(startAdvantagePools(all, false, { terrain: { camp: 'groupe', heavy: true } })).toEqual({ allies: 2, adversaires: 0 });
  });

  it('se cumule avec le Surnombre auto-dérivé (circonstances distinctes, AA 84 l.49)', () => {
    const all = [mk('h1', 'heros'), mk('h2', 'heros'), mk('h3', 'heros'), mk('e1', 'ennemi')]; // Surnombre ×3 → +3 alliés
    expect(startAdvantagePools(all, false, { threat: { camp: 'ennemis', tier: 'dangereuse' } })).toEqual({ allies: 3, adversaires: 1 });
  });
});
