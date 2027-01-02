import { tirerLaFourchette } from '../../engine/statEntry.testkit';
import { baseTestModLines } from '../../engine/modificateursDAttaque';
import type { AttackResult } from '../../engine/modeDeCombat';
import { elanFixe } from '../../engine/elan.testkit';
import { describe, it, expect, afterEach } from 'vitest';
import {
  appliquerLAvantage,
  avantageDuCoup,
  campGain,
  campSpend,
  etatDAvantage,
  spendableAdvantage,
  roundEndAdvantageTransfer,
  startAdvantagePools,
} from './advantagePool';
import { fireTurnStartTriggers } from './turnHooks';
import { reglerLaPartie, retablirLaPartie } from '../reglesDeLaPartie.testkit';
import { dataLabel } from '../../data/schemas/dataLabel';
import type { Combatant, Weapon } from '../../engine/types';
import type { AdvantagePools } from '../../engine/advantagePool';
import { creatures } from '../../data';
import { traitsDuPorteur } from '../../engine/statEntry';
import { porteurDuProfil } from '../monde/spawn';
import { blessuresDeBase, distraitDeTest, combattantDeTest } from '../../engine/combattantDeTest.testkit';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { qualiteDeFixture } from '../../engine/bouclierDuCrb.testkit';
import { catalogueDuDuel } from '../elanDuDuel.testkit';

const mk = (id: string, camp: Combatant['camp'], over: Partial<Combatant> = {}): Combatant =>
  combattantDeTest({
    id, label: id, camp, advantage: elanFixe(0), conditions: [], talents: [], activeEffects: [], groups: [],
    wounds: blessuresDeBase(10),
    characteristics: { 'capacite-de-combat': 40, 'capacite-de-tir': 30, force: 30, endurance: 30, initiative: 35, agilite: 40, dexterite: 45, intelligence: 40, 'force-mentale': 45, sociabilite: 30 },
    skills: [], weapons: [], items: [], armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 },
    ...over,
  });

interface FakeBattle { combatants: Combatant[]; advantagePools?: AdvantagePools; log: unknown[] }
const makeGet = (combatants: Combatant[], advantagePools?: AdvantagePools) => {
  const battle: FakeBattle = { combatants, advantagePools, log: [] };
  return { get: (() => ({ battle, pendingLogQueue: [] })) as never, set: (() => {}) as never, battle };
};

afterEach(() => retablirLaPartie('combat-aa-avantage-groupe'));

describe('campGain — mode Livre de base (défaut) : per-combattant, INCHANGÉ', () => {
  it('ne crédite QUE le combattant ciblé ; aucune réserve créée', () => {
    const a = mk('h1', 'groupe');
    const b = mk('h2', 'groupe');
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
    const a = mk('h1', 'groupe');
    const b = mk('h2', 'groupe');
    const e = mk('e1', 'ennemis');
    const { get, battle } = makeGet([a, b, e]);
    campGain(get, a, 1, 'contenu');
    campGain(get, b, 2, 'contenu'); // même camp → même réserve cumulée
    expect(battle.advantagePools).toEqual({ groupe: 3, ennemis: 0 });
    expect(a.advantage).toBe(3); // projection
    expect(b.advantage).toBe(3);
    expect(e.advantage).toBe(0); // camp adverse intact
  });

  it('la réserve n’ajoute aucun bonus aux jets ; sans l’option, chaque Avantage donne +10 (AA 84 l.5 ; LDB 14 l.191)', () => {
    const bonus = (groupe: boolean) => {
      reglerLaPartie('combat-aa-avantage-groupe', groupe);
      const a = mk('h1', 'groupe');
      const { get } = makeGet([a, mk('e1', 'ennemis')]);
      campGain(get, a, 2, 'contenu');
      return [a.advantage, baseTestModLines(a, undefined, {}, catalogueDuProcessus()).reduce((n, l) => n + l.value, 0)];
    };
    expect([bonus(true), bonus(false)]).toEqual([[2, 0], [2, 20]]);
  });

  it('le gain d’un adversaire va à la réserve de son camp', () => {
    reglerLaPartie('combat-aa-avantage-groupe', true);
    const a = mk('h1', 'groupe');
    const e = mk('e1', 'ennemis');
    const { get, battle } = makeGet([a, e], { groupe: 0, ennemis: 0 });
    campGain(get, e, 3, 'contenu');
    expect(battle.advantagePools).toEqual({ groupe: 0, ennemis: 3 });
    expect([a.advantage, e.advantage]).toEqual([0, 3]);
  });
});

describe('campSpend — dépense d’Avantage (symétrique de campGain)', () => {
  it('mode Livre de base : débite l’Avantage du SEUL combattant (aucune réserve)', () => {
    const a = mk('h1', 'groupe', { advantage: elanFixe(3)});
    const { get, battle } = makeGet([a]);
    campSpend(get, a, 2);
    expect(a.advantage).toBe(1);
    expect(battle.advantagePools).toBeUndefined();
  });

  it('mode groupe : débite la RÉSERVE du camp et re-projette (jamais sous 0)', () => {
    reglerLaPartie('combat-aa-avantage-groupe', true);
    const a = mk('h1', 'groupe');
    const b = mk('h2', 'groupe');
    const e = mk('e1', 'ennemis');
    const { get, battle } = makeGet([a, b, e], { groupe: 3, ennemis: 1 });
    campSpend(get, a, 2); // dépense côté alliés → mirror projette la réserve sur tout le monde
    expect(battle.advantagePools).toEqual({ groupe: 1, ennemis: 1 });
    expect(a.advantage).toBe(1); // projection alliés
    expect(b.advantage).toBe(1);
    expect(e.advantage).toBe(1); // camp adverse intact
    campSpend(get, a, 5); // sur-dépense → planché à 0
    expect(battle.advantagePools).toEqual({ groupe: 0, ennemis: 1 });
  });

  it('spendableAdvantage : réserve du camp (groupe) vs Avantage individuel (LDB)', () => {
    const a = mk('h1', 'groupe', { advantage: elanFixe(4)});
    const e = mk('e1', 'ennemis');
    const noPools = makeGet([a, e]);
    expect(spendableAdvantage(noPools.battle, a)).toBe(4); // LDB : individuel
    reglerLaPartie('combat-aa-avantage-groupe', true);
    const { battle } = makeGet([a, e], { groupe: 2, ennemis: 5 });
    expect(spendableAdvantage(battle, a)).toBe(2); // réserve alliés
    expect(spendableAdvantage(battle, e)).toBe(5); // réserve adverses
  });
});

describe('Distraire (LDB 10 l.362) — le distrait ne génère plus d’Avantage', () => {
  it('campGain refuse tout gain tant que l’effet distrait dure', () => {
    const a = mk('h1', 'groupe', { activeEffects: [distraitDeTest(2)] });
    const { get } = makeGet([a]);
    campGain(get, a, 3, 'contenu');
    expect(a.advantage).toBe(0); // aucun gain (LDB : ni pour lui, ni pour sa réserve)
  });

  it('mode groupe : un distrait ne crédite pas la réserve de son camp', () => {
    reglerLaPartie('combat-aa-avantage-groupe', true);
    const a = mk('h1', 'groupe', { activeEffects: [distraitDeTest(1)] });
    const b = mk('h2', 'groupe');
    const { get, battle } = makeGet([a, b], { groupe: 0, ennemis: 0 });
    campGain(get, a, 2, 'contenu'); // a est distrait → rien
    expect(battle.advantagePools).toEqual({ groupe: 0, ennemis: 0 });
    campGain(get, b, 2, 'contenu'); // b n’est pas distrait → crédite
    expect(battle.advantagePools).toEqual({ groupe: 2, ennemis: 0 });
  });
});

/** L'issue de la touche que le mode Renversement a tranchée. */
const RENVERSE: AttackResult['issue'] = { genre: 'renversement', attaquant: dataLabel('h1'), cible: dataLabel('e1') };

describe('Renversement (variante AA 86 l.87-93) — vole 1 dans la réserve adverse', () => {
  const renverseur = (): Combatant => mk('h1', 'groupe', { talents: [{ talentId: 'renversement', times: 1 }] } as Partial<Combatant>);
  const melee = { type: 'melee', label: 'Épée' } as Weapon;
  const gagne = { advantageTo: 'attaquant' as const, hit: true, issue: RENVERSE };

  it('déplace 1 Avantage de la réserve adverse vers la sienne, projeté', () => {
    reglerLaPartie('combat-aa-avantage-groupe', true);
    const thief = renverseur();
    const victim = mk('e1', 'ennemis');
    const { get, battle } = makeGet([thief, victim], { groupe: 1, ennemis: 2 });
    const coup = avantageDuCoup('touche', gagne, melee, thief, victim, etatDAvantage(battle, thief, victim), false, catalogueDuProcessus());
    appliquerLAvantage(get, coup.faits, [thief, victim]);
    expect(coup.renversement).toMatchObject({
      source: { kind: 'talent', id: 'renversement' },
      faits: [{ cible: 'e1', valeur: -1, total: 1 }, { cible: 'h1', valeur: 1, total: 2 }],
    });
    expect(battle.advantagePools).toEqual({ groupe: 2, ennemis: 1 });
    expect(thief.advantage).toBe(2);
    expect(victim.advantage).toBe(1);
  });

  it('réserve adverse vide → simple +1 (pas de vol)', () => {
    reglerLaPartie('combat-aa-avantage-groupe', true);
    const thief = renverseur();
    const victim = mk('e1', 'ennemis');
    const { get, battle } = makeGet([thief, victim], { groupe: 0, ennemis: 0 });
    const coup = avantageDuCoup('touche', gagne, melee, thief, victim, etatDAvantage(battle, thief, victim), false, catalogueDuProcessus());
    appliquerLAvantage(get, coup.faits, [thief, victim]);
    expect(coup.renversement).toBeUndefined();
    expect(battle.advantagePools).toEqual({ groupe: 1, ennemis: 0 });
  });
});

it('arme sans Avantage : sa touche n’en génère pas, le tireur n’en a donc pas gagné ce Round (EW 19 l.66 ; LDB 14 l.217)', () => {
  const catalogue = catalogueDuDuel({ coeur: '4e', regles: {} }, { qualities: [qualiteDeFixture('sans-avantage-fx', { sansAvantage: true })] });
  const [tireur, cible] = [mk('h1', 'groupe', { advantage: elanFixe(2) }), mk('e1', 'ennemis')];
  const arme = (qualities: object[]) => ({ type: 'distance', label: 'Lance', qualities }) as unknown as Weapon;
  const touche = (qualities: object[]) => avantageDuCoup('touche', { advantageTo: 'attaquant', hit: true }, arme(qualities), tireur, cible, etatDAvantage(makeGet([tireur, cible]).battle as never, tireur, cible), false, catalogue);
  expect(touche([{ id: 'sans-avantage-fx' }])).toMatchObject({ faits: [], aGagne: false });
  expect(touche([])).toMatchObject({ aGagne: true });
});

describe('Renversement d’un distrait (#4785, arbitrage 2026-11-23) — Distraire bloque le vol', () => {
  const renverseur = (over: Partial<Combatant> = {}): Combatant =>
    mk('h1', 'groupe', { talents: [{ talentId: 'renversement', times: 1 }], ...over } as Partial<Combatant>);
  const melee = { type: 'melee', label: 'Épée' } as Weapon;
  const gagne = { advantageTo: 'attaquant' as const, hit: true, issue: RENVERSE };

  it('mode groupe : la réserve adverse garde son Avantage, aucun fait', () => {
    reglerLaPartie('combat-aa-avantage-groupe', true);
    const thief = renverseur({ activeEffects: [distraitDeTest(1)] });
    const victim = mk('e1', 'ennemis');
    const { get, battle } = makeGet([thief, victim], { groupe: 1, ennemis: 2 });
    const coup = avantageDuCoup('touche', gagne, melee, thief, victim, etatDAvantage(battle, thief, victim), false, catalogueDuProcessus());
    appliquerLAvantage(get, coup.faits, [thief, victim]);
    expect(coup).toMatchObject({ faits: [], aGagne: false });
    expect(coup.renversement).toBeUndefined();
    expect(battle.advantagePools).toEqual({ groupe: 1, ennemis: 2 });
  });

  it('par combattant : le distrait ne prend pas l’Avantage du vaincu, qui le garde', () => {
    const thief = renverseur({ activeEffects: [distraitDeTest(1)], advantage: elanFixe(1)});
    const victim = mk('e1', 'ennemis', { advantage: elanFixe(3)});
    const { get, battle } = makeGet([thief, victim]);
    const coup = avantageDuCoup('touche', gagne, melee, thief, victim, etatDAvantage(battle, thief, victim), false, catalogueDuProcessus());
    appliquerLAvantage(get, coup.faits, [thief, victim]);
    expect(coup.faits).toEqual([]);
    expect(coup.renversement).toBeUndefined();
    expect([thief.advantage, victim.advantage]).toEqual([1, 3]);
  });

  it('témoin : le même vainqueur non distrait renverse', () => {
    const thief = renverseur({ advantage: elanFixe(1)});
    const victim = mk('e1', 'ennemis', { advantage: elanFixe(3)});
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
    const combatants = [mk('h1', 'groupe'), mk('h2', 'groupe'), mk('e1', 'ennemis')];
    const { get, battle } = makeGet(combatants, { groupe: 1, ennemis: 2 });
    void get;
    expect(roundEndAdvantageTransfer(battle, catalogueDuProcessus())).toEqual([{ sorte: 'compte', compte: { flux: 'combat', quoi: 'domination', camp: { camp: 'groupe' }, faible: { camp: 'ennemis' }, pris: true, reserve: 2, reste: 1 } }]);
    expect(battle.advantagePools).toEqual({ groupe: 2, ennemis: 1 }); // alliés majoritaires (2 c.1)
    expect(combatants[0].advantage).toBe(2); // projection alliés
    expect(combatants[2].advantage).toBe(1); // projection adverses
  });

  describe('à effectif égal, le camp qui tient l’avantage tactique domine (AA 84 l.43, MyEdO/game#2871)', () => {
    const enHauteur = () => [mk('h1', 'groupe', { pos: { x: 0, y: 0, h: 3 } }), mk('e1', 'ennemis', { pos: { x: 3, y: 0, h: 0 } })];
    const reserves = (combatants: Combatant[]) => {
      const { battle } = makeGet(combatants, { groupe: 1, ennemis: 1 });
      roundEndAdvantageTransfer(battle, catalogueDuProcessus());
      return battle.advantagePools;
    };

    it('le surplomb d’un combattant suffit, une marche ne suffit pas', () => {
      reglerLaPartie('combat-aa-avantage-groupe', true);
      expect(reserves(enHauteur())).toEqual({ groupe: 2, ennemis: 0 });
      expect(reserves([mk('h1', 'groupe', { pos: { x: 0, y: 0, h: 1 } }), mk('e1', 'ennemis', { pos: { x: 3, y: 0, h: 0 } })])).toEqual({ groupe: 1, ennemis: 1 });
    });

    it('qui attaque un adversaire en Surnombre domine', () => {
      reglerLaPartie('combat-aa-avantage-groupe', true);
      const pris = mk('h1', 'groupe', { engagedWith: ['e1', 'e2'] });
      expect(reserves([pris, mk('h2', 'groupe'), mk('e1', 'ennemis', { engagedWith: ['h1'] }), mk('e2', 'ennemis', { engagedWith: ['h1'] })])).toEqual({ groupe: 0, ennemis: 2 });
    });

    it('règle maison éteinte, personne ne domine', () => {
      reglerLaPartie('combat-aa-avantage-groupe', true);
      reglerLaPartie('avantage-tactique-a-egalite', false);
      expect(reserves(enHauteur())).toEqual({ groupe: 1, ennemis: 1 });
    });
  });
});

describe('Redoutable en Avantage de groupe, de bout en bout (MDG 82 l.13)', () => {
  it('début de tour : son Indice va à la réserve de son camp', () => {
    reglerLaPartie('combat-aa-avantage-groupe', true);
    const a = mk('h1', 'groupe');
    const e = mk('e1', 'ennemis', { traits: [{ id: 'redoutable', value: 3 }], advantage: elanFixe(0)});
    const { get, set, battle } = makeGet([a, e], { groupe: 0, ennemis: 0 });
    fireTurnStartTriggers(get, set, e);
    expect(battle.advantagePools).toEqual({ groupe: 0, ennemis: 3 });
    expect([a.advantage, e.advantage]).toEqual([0, 3]);
  });

  it('réserve adverse vide : le camp dominant gagne 1 Avantage, rien n’est pris ; à égalité, rien ne se dit (AA 84 l.43)', () => {
    reglerLaPartie('combat-aa-avantage-groupe', true);
    const adverses = makeGet([mk('h1', 'groupe'), mk('e1', 'ennemis'), mk('e2', 'ennemis')], { groupe: 0, ennemis: 0 }).battle;
    expect(roundEndAdvantageTransfer(adverses, catalogueDuProcessus())).toEqual([{ sorte: 'compte', compte: { flux: 'combat', quoi: 'domination', camp: { camp: 'ennemis' }, faible: { camp: 'groupe' }, pris: false, reserve: 1, reste: 0 } }]);
    expect(roundEndAdvantageTransfer(makeGet([mk('h1', 'groupe'), mk('e1', 'ennemis')], { groupe: 2, ennemis: 2 }).battle, catalogueDuProcessus())).toEqual([]);
  });

  it('Surpris, il ne donne rien (MDG 82 l.11)', () => {
    reglerLaPartie('combat-aa-avantage-groupe', true);
    const a = mk('h1', 'groupe');
    const e = mk('e1', 'ennemis', { traits: [{ id: 'redoutable', value: 3 }], advantage: elanFixe(3), conditions: [{ id: 'surpris', value: 1 }] });
    const { get, set, battle } = makeGet([a, e], { groupe: 0, ennemis: 3 });
    fireTurnStartTriggers(get, set, e);
    expect(battle.advantagePools).toEqual({ groupe: 0, ennemis: 3 });
  });

  it('hors mode groupe : aucune réserve créée (non-régression)', () => {
    const a = mk('h1', 'groupe');
    const e = mk('e1', 'ennemis', { traits: [{ id: 'redoutable', value: 3 }], advantage: elanFixe(0)});
    const { get, set, battle } = makeGet([a, e]);
    fireTurnStartTriggers(get, set, e);
    expect(e.advantage).toBe(3); // regain propre per-combattant (LDB), toujours câblé
    expect(battle.advantagePools).toBeUndefined();
  });

  it('créature sans Trait Redoutable : no-op', () => {
    reglerLaPartie('combat-aa-avantage-groupe', true);
    const a = mk('h1', 'groupe');
    const e = mk('e1', 'ennemis', { advantage: elanFixe(3)});
    const { get, set, battle } = makeGet([a, e], { groupe: 0, ennemis: 3 });
    fireTurnStartTriggers(get, set, e);
    expect(battle.advantagePools).toEqual({ groupe: 0, ennemis: 3 });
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
    'un porteur %s nourrit la réserve de son camp quand le module AA est actif',
    (book) => {
      reglerLaPartie('combat-aa-avantage-groupe', true);
      const carrier = carriersByBook(book)[0];
      const indice = traitsDuPorteur(carrier.traits ?? [], porteurDuProfil(carrier.id, carrier.char), tirerLaFourchette).find((t) => t.id === 'redoutable')!.value ?? 1;
      const a = mk('h1', 'groupe');
      const e = mk(carrier.id, 'ennemis', { traits: [{ id: 'redoutable', value: indice }], advantage: elanFixe(0)});
      const { get, set, battle } = makeGet([a, e], { groupe: 0, ennemis: 0 });
      fireTurnStartTriggers(get, set, e);
      expect(battle.advantagePools).toEqual({ groupe: 0, ennemis: indice });
    },
  );

  it.each(LIVRES_PORTEURS)(
    'un porteur %s ne nourrit RIEN quand le module AA est inactif (mode Livre de base)',
    (book) => {
      const carrier = carriersByBook(book)[0];
      const indice = traitsDuPorteur(carrier.traits ?? [], porteurDuProfil(carrier.id, carrier.char), tirerLaFourchette).find((t) => t.id === 'redoutable')!.value ?? 1;
      const a = mk('h1', 'groupe');
      const e = mk(carrier.id, 'ennemis', { traits: [{ id: 'redoutable', value: indice }], advantage: elanFixe(0)});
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
    const all = [mk('h1', 'groupe'), mk('h2', 'groupe'), mk('h3', 'groupe'), mk('e1', 'ennemis')];
    expect(startAdvantagePools(all, undefined, catalogueDuProcessus())).toEqual({ groupe: 3, ennemis: 0 }); // ×3 → +3 aux alliés
  });

  it('Surprise (embuscade) → +2 aux adversaires', () => {
    const all = [mk('h1', 'groupe'), mk('e1', 'ennemis')];
    expect(startAdvantagePools(all, 'ennemis', catalogueDuProcessus())).toEqual({ groupe: 0, ennemis: 2 });
  });
});

describe('startAdvantagePools — marqueurs de rencontre (Menace/Manœuvrabilité/Terrain, AA 84 l.51-63)', () => {
  it('Manœuvrabilité (+2, AA 84 l.54) crédite le camp marqué', () => {
    const all = [mk('h1', 'groupe'), mk('e1', 'ennemis')];
    expect(startAdvantagePools(all, undefined, catalogueDuProcessus(), { maneuverability: 'groupe' })).toEqual({ groupe: 2, ennemis: 0 });
  });

  it('Menace « très dangereuse » (+3, AA 84 l.56) crédite le camp qui EST la menace', () => {
    const all = [mk('h1', 'groupe'), mk('e1', 'ennemis')];
    expect(startAdvantagePools(all, undefined, catalogueDuProcessus(), { threat: { camp: 'ennemis', tier: 'tresDangereuse' } })).toEqual({ groupe: 0, ennemis: 3 });
  });

  it('Menace « extrême » (+5, AA 84 l.57) côté alliés (ex. Trait de créature allié)', () => {
    const all = [mk('h1', 'groupe'), mk('e1', 'ennemis')];
    expect(startAdvantagePools(all, undefined, catalogueDuProcessus(), { threat: { camp: 'groupe', tier: 'extreme' } })).toEqual({ groupe: 5, ennemis: 0 });
  });

  it('Terrain léger (+1, AA 84 l.62, heavy absent)', () => {
    const all = [mk('h1', 'groupe'), mk('e1', 'ennemis')];
    expect(startAdvantagePools(all, undefined, catalogueDuProcessus(), { terrain: { camp: 'ennemis' } })).toEqual({ groupe: 0, ennemis: 1 });
  });

  it('Terrain lourd (+2, AA 84 l.63)', () => {
    const all = [mk('h1', 'groupe'), mk('e1', 'ennemis')];
    expect(startAdvantagePools(all, undefined, catalogueDuProcessus(), { terrain: { camp: 'groupe', heavy: true } })).toEqual({ groupe: 2, ennemis: 0 });
  });

  it('se cumule avec le Surnombre auto-dérivé (circonstances distinctes, AA 84 l.49)', () => {
    const all = [mk('h1', 'groupe'), mk('h2', 'groupe'), mk('h3', 'groupe'), mk('e1', 'ennemis')]; // Surnombre ×3 → +3 alliés
    expect(startAdvantagePools(all, undefined, catalogueDuProcessus(), { threat: { camp: 'ennemis', tier: 'dangereuse' } })).toEqual({ groupe: 3, ennemis: 1 });
  });
});

describe('Renversement sans Dégât (LDB 10 l.1008 ; AA 86 l.93 ; #4801)', () => {
  const porteur = (id: string, camp: 'groupe' | 'ennemis', avantage: number): Combatant =>
    mk(id, camp, { talents: [{ talentId: 'renversement', times: 1 }], advantage: elanFixe(avantage) } as Partial<Combatant>);
  const melee = { type: 'melee', label: 'Épée' } as Weapon;
  const jouer = (phase: 'touche' | 'apresCoup', res: Parameters<typeof avantageDuCoup>[1], attaquant: Combatant, cible: Combatant, frappeEnRetour = false) => {
    const { get, battle } = makeGet([attaquant, cible], { groupe: 1, ennemis: 2 });
    const coup = avantageDuCoup(phase, res, melee, attaquant, cible, etatDAvantage(battle, attaquant, cible), false, catalogueDuProcessus(), frappeEnRetour);
    appliquerLAvantage(get, coup.faits, [attaquant, cible]);
    return { renverse: !!coup.renversement, avantages: [attaquant.advantage, cible.advantage], reserves: battle.advantagePools };
  };
  const defenseGagnee = { advantageTo: 'defenseur' as const, hit: false, defenderDetail: { success: true }, attackerDetail: { success: false } };

  it('l’attaquant qui blesse gagne son +1 et ne prend rien', () => {
    expect(jouer('touche', { advantageTo: 'attaquant', hit: true }, porteur('h1', 'groupe', 1), mk('e1', 'ennemis', { advantage: elanFixe(3) }))).toMatchObject({ renverse: false, avantages: [2, 3] });
  });

  it.each([['ne frappe pas en retour : il prend tout', false, true, 4], ['frappe en retour : son seul +1', true, false, 2]] as const)('le défenseur qui %s', (_nom, frappe, renverse, total) => {
    expect(jouer('apresCoup', defenseGagnee, mk('e1', 'ennemis', { advantage: elanFixe(3) }), porteur('h1', 'groupe', 1), frappe)).toMatchObject({ renverse, avantages: [0, total] });
  });

  it('Avantage de groupe : le défenseur prend 1 à la réserve adverse ; vide, il ne gagne rien, le Test n’étant pas de son fait (AA 84 l.24)', () => {
    reglerLaPartie('combat-aa-avantage-groupe', true);
    expect(jouer('apresCoup', defenseGagnee, mk('e1', 'ennemis', { advantage: elanFixe(2) }), porteur('h1', 'groupe', 1)).reserves).toEqual({ groupe: 2, ennemis: 1 });
    const [e, h] = [mk('e1', 'ennemis'), porteur('h1', 'groupe', 0)];
    const { battle } = makeGet([e, h], { groupe: 0, ennemis: 0 });
    expect(avantageDuCoup('apresCoup', defenseGagnee, melee, e, h, etatDAvantage(battle, e, h), false, catalogueDuProcessus()).faits).toEqual([]);
  });
});
