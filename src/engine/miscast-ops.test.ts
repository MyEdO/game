/**
 * Tables d'Imparfaites/Colère pleinement mécaniques (LDB 46 l.34-83, LDB 40 l.52-86) :
 * ops émises par les tables, pénalités/blocages d'incantation temporisés, plafond
 * de DR de Prière, Tests imbriqués à palier (« Purifier la chair »).
 */
import { lierLesTirages } from './tiragesDeFlow';
import { elanFixe } from './elan.testkit';
import { idsDeTest } from './idsDeTest.testkit';
import { describe, it, expect } from 'vitest';
import type { Combatant } from './types';
import { makeRNG, rollDice } from './dice';
import { cadrerLeContrecoup, contrecoupALier, miscastTables, rollMiscast, type MiscastResult, type MiscastSeverity } from './miscast';
import { tirerAuDe } from './miscast.testkit';
import { setRule, resetRule } from './policy';
import { valeurAuxDes } from './formule';
import { applyOps } from './ops';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { castingValue, castBlockedBy, plafondDeDR, castPenaltyMod, incantationArcane, focalisationValue, type CastInfo } from './canauxDeMagie';
import { testValue } from './skills';
import { endOfRound, hasCondition } from './conditions';
import { isMagicallyAsleep } from './sommeil';
import { ouvrirLeBanc } from '../noyau/banc.testkit';
import { TIME_COST } from './timeCost';
import type { Flow } from './flowCore';
import { blessuresSurLeProfil, blessuresDeBase } from './combattantDeTest.testkit';
import { FIN } from './journal.testkit';
import { faitsDe } from './faits';
import { opsAuxDes } from './opsAuxDes.testkit';

const cat = catalogueDuProcessus();

function hero(p: Partial<Combatant> = {}): Combatant {
  return blessuresSurLeProfil({
    id: 'h', label: 'Cobaye', camp: 'groupe',
    characteristics: { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 40, initiative: 30, agilite: 30, dexterite: 30, intelligence: 40, 'force-mentale': 35, sociabilite: 45 },
    wounds: blessuresDeBase(12, 10), advantage: elanFixe(0), conditions: [], movement: 4,
    weapons: [], armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 },
    skills: [
      { id: 'priere', advances: 10 }, { id: 'langue', spec: 'magick', advances: 10 },
      { id: 'focalisation', advances: 10 },
    ] as never,
    talents: [],
    ...p,
  }) as Combatant;
}

describe('castPenalty — pénalités/blocages temporisés', () => {
  it('« Couronne de flammes » : +10 aux Tests d’incantation et de Focalisation pendant N Rounds, dissipé par endOfRound', () => {
    const c = hero();
    const base = castingValue(c, incantationArcane(), cat);
    applyOps(c, [{ op: 'castPenalty', mod: 10, rounds: 2 }], { catalogue: cat, auteurId: null, idNeuf: idsDeTest, label: 'Couronne de flammes' });
    expect(castingValue(c, incantationArcane(), cat)).toBe(base + 10);
    expect([castPenaltyMod(c, 'priere', undefined, cat), castPenaltyMod(c, 'focalisation', undefined, cat)]).toEqual([10, 10]);
    endOfRound(c, idsDeTest, undefined, cat);
    expect(castingValue(c, incantationArcane(), cat)).toBe(base + 10); // round 1 restant
    const log = endOfRound(c, idsDeTest, undefined, cat).journal;
    expect(castingValue(c, incantationArcane(), cat)).toBe(base); // expiré
    expect(log).toContainEqual(FIN(c, 'Couronne de flammes'));
  });

  it('blocage : « Vous abusez de ma patience » interdit les Tests de Prière', () => {
    const c = hero();
    applyOps(c, [{ op: 'castPenalty', skill: { id: 'priere' }, blocked: true, rounds: 3 }], { catalogue: cat, auteurId: null, idNeuf: idsDeTest, label: 'Vous abusez de ma patience' });
    expect(castBlockedBy(c, 'priere', cat)).toBe('Vous abusez de ma patience');
    expect(castBlockedBy(c, 'langue', cat)).toBeNull();
  });

  it('durée d\'horloge : untilTime = now + minutes/heures/jours', () => {
    const c = hero();
    applyOps(c, [{ op: 'castPenalty', skill: { id: 'langue' }, blocked: true, minutes: 5 }], { catalogue: cat, auteurId: null, idNeuf: idsDeTest, label: 'Drain de puissance', now: 1000 });
    expect(c.castPenalties![0].untilTime).toBe(1005);
    const c2 = hero();
    applyOps(c2, [{ op: 'castPenalty', skill: { id: 'priere' }, maxZeroDR: true, jours: 7 }], { catalogue: cat, auteurId: null, idNeuf: idsDeTest, label: 'Pensez à vos actes', now: 0 });
    expect(c2.castPenalties![0].untilTime).toBe(7 * 24 * 60);
  });

  it('« Pensez à vos actes » : tout Test de Prière RÉUSSI plafonné à 0 DR', () => {
    const c = hero();
    applyOps(c, [{ op: 'castPenalty', skill: { id: 'priere' }, maxZeroDR: true, jours: 7 }], { catalogue: cat, auteurId: null, idNeuf: idsDeTest, label: 'Pensez à vos actes', now: 0 });
    expect([{ id: 'priere' }, { id: 'langue', spec: 'magick' }].map((skill) => plafondDeDR(c, skill, cat))).toEqual([0, undefined]);
  });
});

// Les Tests imbriqués des tables (« Résistance Accessible ou Sonné », « FM ou Corruption ») ne sont PLUS
// des op `test` (supprimée Lot 4d) : `rollMiscast` les expose en `MiscastResult.testFlow` (nœud Flow
// `{kind:'test'}`), résolu CADENCE-AWARE par `applyMiscast`→`runCombatFlow` (héros manuel = jet
// influençable ; ennemi = inline). On vérifie ici la STRUCTURE produite (skill/carac/difficulté, branche
// d'échec, palier `onFailHard` via Condition `slThreshold ≤ −4`) ; la RÉSOLUTION cadence-aware (étape
// influençable, onCorruption, Inconscient à −4 DR) est testée au niveau du noyau (`noyau/combat/miscast-test.hors-store.test`).
describe('Tests imbriqués des tables → nœud Flow `test`', () => {
  /** Premier dé posé de la table de `sev` qui tire la rangée `rowId`. */
  function rowParId(sev: MiscastSeverity, rowId: string, sin = 0) {
    for (let de = 1; de <= 100; de++) {
      const r = tirerAuDe(sev, de, cat, { peche: sin });
      if (r.tirage.rangee.id === rowId) return r;
    }
    throw new Error(`rangée « ${rowId} » introuvable`);
  }

  it('« Murmures mortels » : testFlow = Test de FM Accessible → +1 Corruption sur échec', () => {
    const r = rowParId('mineure', 'mineure-murmures-mortels');
    expect(r.testFlow).toBeTruthy();
    const node = r.testFlow!;
    expect(node.kind).toBe('test');
    if (node.kind !== 'test') return;
    expect(node.test.characteristic).toBe('force-mentale');
    expect(node.test.difficulty).toBe('accessible');
    // Branche d'échec = un `effet` ops {corruption +1}.
    expect(node.echec.kind).toBe('effet');
    if (node.echec.kind === 'effet' && node.echec.effet.type === 'ops') {
      expect(node.echec.effet.ops).toContainEqual({ op: 'corruption', amount: 1 });
    }
  });

  it('« Choc aethyrique » : 1d10 Blessures IMMÉDIATES (ops) + testFlow Résistance → Sonné', () => {
    const r = rowParId('majeure', 'majeure-choc-aethyrique');
    expect(r.ops.some((o) => o.op === 'wounds')).toBe(true); // Dégâts AVANT le Test (ops immédiats)
    const node = r.testFlow!;
    expect(node.kind).toBe('test');
    if (node.kind !== 'test') return;
    expect(node.test.skill).toEqual({ id: 'resistance' });
    expect(node.test.difficulty).toBe('accessible');
  });

  it('« Purifier la chair » : testFlow Résistance Difficile, palier −4 DR → Inconscient (slThreshold)', () => {
    const r = rowParId('colere', 'colere-purifier-la-chair');
    expect(r.ops.some((o) => o.op === 'wounds')).toBe(true); // 2d10 Blessures immédiates
    const node = r.testFlow!;
    expect(node.kind).toBe('test');
    if (node.kind !== 'test') return;
    expect(node.test.skill).toEqual({ id: 'resistance' });
    expect(node.test.difficulty).toBe('difficile');
    // Branche d'échec = seq[ do{Sonné}, if slThreshold(≤ −4) → do{Inconscient} ] (palier onFailHard).
    expect(node.echec.kind).toBe('sequence');
    if (node.echec.kind !== 'sequence') return;
    const sonne = node.echec.etapes[0];
    expect(sonne.kind).toBe('effet');
    if (sonne.kind === 'effet' && sonne.effet.type === 'ops') expect(sonne.effet.ops.some((o) => o.op === 'condition' && o.id.id === 'sonne')).toBe(true);
    const hard = node.echec.etapes[1];
    expect(hard.kind).toBe('si');
    if (hard.kind === 'si') {
      expect(hard.condition).toEqual({ kind: 'slThreshold', op: '<=', value: -4 });
      expect(hard.alors.kind).toBe('effet');
      if (hard.alors.kind === 'effet' && hard.alors.effet.type === 'ops') expect(hard.alors.effet.ops.some((o) => o.op === 'condition' && o.id.id === 'inconscient')).toBe(true);
    }
  });
});

describe('tables migrées — sweep d\'application', () => {
  it('toutes les entrées atteignables s\'appliquent sans erreur sur un Combatant', () => {
    for (const sev of ['mineure', 'majeure', 'colere'] as const) {
      for (let de = 1; de <= 100; de++) {
        const c = hero();
        const r = tirerAuDe(sev, de, cat, { peche: sev === 'colere' ? de % 6 : 0 });
        const rng = makeRNG(de);
        const lie = lierLesTirages(contrecoupALier(r), (d) => valeurAuxDes(d, c, (spec) => rollDice(spec, rng), cat));
        const lines = opsAuxDes(c, lie.ops, cadrerLeContrecoup(lie, c, { catalogue: cat, auteurId: null, idNeuf: idsDeTest, now: 0 }).ctx, rng);
        expect(Array.isArray(lines)).toBe(true);
      }
    }
  });

  it('chaque rangée de chaque table lie ses valeurs tirées, une définition par nom (CRB 070 l.177)', () => {
    const c = hero();
    for (const { id, gravite } of miscastTables(cat)) for (let roll = 1; roll <= 100; roll++) {
      const lie = contrecoupALier(rollMiscast(gravite ?? 'mineure', 0, undefined, { tableId: id, roll }, cat));
      expect(() => lierLesTirages(lie, (de) => valeurAuxDes(de, c, (spec) => spec.n, cat)), `${id} ${roll}`).not.toThrow();
    }
  });

  it('« Tenue indisciplinée » (LDB 46) : escapeStrength (1d10×5) SURVIT à l’expansion → GameOp résolu', () => {
    // Propagation de `escapeStrength` de la rangée au `GameOp` par `lierLesOps` (`engine/miscast.ts`) : sans elle, l'Empêtré de cette entrée perd sa Force d'évasion à la
    // résolution (silencieusement, un Test opposé simple au lieu du 1d10×5 RAW).
    let found = false;
    for (let de = 1; de <= 100 && !found; de++) {
      const r = tirerAuDe('mineure', de, cat);
      if (r.tirage.rangee.id !== 'mineure-tenue-indisciplinee') continue;
      found = true;
      const op = r.ops.find((o) => o.op === 'condition' && o.id.id === 'empetre')!;
      expect(op).toBeTruthy();
      expect((op as { escapeStrength?: unknown }).escapeStrength).toBeTruthy();
      const c = hero();
      opsAuxDes(c, r.ops, { catalogue: cat, auteurId: null, idNeuf: idsDeTest }, makeRNG(1));
      const inst = c.conditions.find((x) => x.id === 'empetre')!;
      const force = inst.pionsLies![0].entrave!.escapeStrength!;
      expect(force % 5).toBe(0);
      expect(force).toBeGreaterThanOrEqual(5);
      expect(force).toBeLessThanOrEqual(50);
    }
    expect(found).toBe(true);
  });

  /** La valeur du Test ordinaire de `skill`, et celle du même Test quand il lance ou focalise. */
  const deuxVoies = (c: Combatant, skill: 'priere' | 'langue' | 'focalisation'): [number, number] => {
    const test = skill === 'langue' ? incantationArcane() : { skill: { id: skill } };
    return [testValue(c, { skill: test.skill }, undefined, cat), skill === 'focalisation' ? focalisationValue(c, { id: skill }, cat) : castingValue(c, test as CastInfo, cat)];
  };

  it.each([
    { sev: 'colere', id: 'colere-tenez-compte-de-mes-enseignements', skill: 'priere', mod: -10, echelle: 'rounds', peche: 1, ref: 'LDB 40 l.58' },
    { sev: 'mineure', id: 'mineure-langue-maladroite', skill: 'langue', mod: -10, echelle: 'rounds', peche: 0, ref: 'LDB 46 l.52' },
    { sev: 'majeure', id: 'majeure-vue-assombrie', skill: 'focalisation', mod: -20, echelle: 'clock', peche: 0, ref: 'LDB 46 l.74' },
  ] as const)('« $id » ($ref) : $mod à tout Test de la Compétence, lancement compris, le temps tiré', ({ sev, id, skill, mod, echelle, peche }) => {
    const r = Array.from({ length: 100 }, (_, i) => tirerAuDe(sev, i + 1, cat, { peche })).find((x) => x.tirage.rangee.id === id)!;
    const c = hero();
    const avant = deuxVoies(c, skill);
    const lie = lierLesTirages(contrecoupALier(r), (de) => valeurAuxDes(de, c, (spec) => spec.n, cat));
    applyOps(c, lie.ops, cadrerLeContrecoup(lie, c, { catalogue: cat, auteurId: null, idNeuf: idsDeTest, now: 0 }).ctx);
    expect(deuxVoies(c, skill)).toEqual(avant.map((v) => v + mod));
    const autres = (['priere', 'langue', 'focalisation'] as const).filter((s) => s !== skill);
    expect(autres.map((s) => deuxVoies(c, s))).toEqual(autres.map((s) => deuxVoies(hero(), s)));
    const { duration } = c.activeEffects![0];
    expect(duration.scale).toBe(echelle);
    if (duration.scale === 'rounds') {
      expect(duration.left).toBeGreaterThanOrEqual(1 + peche);
      expect(duration.left).toBeLessThanOrEqual(10 + peche);
    }
  });

  it('« Je trouve inquiétant votre manque de foi » (LDB 40 l.62) : les Points de Péché ENTRENT dans la durée', () => {
    // Contrat du terme `{sinPoints:true}` : la durée est `1d10 + (Points de Péché)`, donc la fenêtre
    // se DÉCALE avec le Péché — [1,10] à 0, [4,13] à 3. Le Péché est substitué à l'EXPANSION de la
    // rangée (`rollMiscast`), pas à l'application : `noyau/combat/` l'expie AVANT `applyOps`,
    // et une résolution paresseuse rendrait `sin − 1`.
    //
    // Le dé NATUREL est injecté (`forcedRoll`) parce que le Péché décale AUSSI le jet lui-même
    // (`roll = base + sinPoints × 10`, `rollMiscast`) : la MÊME rangée 31-35 se tire à 31 sans Péché
    // et à 1 avec 3 Points.
    const dureesPour = (sin: number, deNaturel: number) => {
      const out: number[] = [];
      for (let seed = 0; seed < 60; seed++) {
        const r = tirerAuDe('colere', deNaturel, cat, { peche: sin });
        expect(r.tirage.rangee.id, 'la rangée visée n’est pas celle tirée').toBe('colere-je-trouve-inquietant-votre-manque-de-foi');
        const c = hero();
        opsAuxDes(c, r.ops, { catalogue: cat, auteurId: null, idNeuf: idsDeTest }, makeRNG(seed + 1));
        out.push(c.castPenalties![0].roundsLeft!);
      }
      return out;
    };

    const sansPeche = dureesPour(0, 31);
    const avecTrois = dureesPour(3, 1);
    expect(sansPeche.length).toBe(60);
    expect(sansPeche.filter((d) => d < 1 || d > 10), 'durées hors [1,10] à 0 Point de Péché').toEqual([]);
    expect(avecTrois.filter((d) => d < 4 || d > 13), 'durées hors [4,13] à 3 Points de Péché').toEqual([]);
    // La fenêtre s'est bien DÉPLACÉE : sans le terme de Péché, les deux séries tiendraient dans [1,10].
    expect(Math.max(...avecTrois), 'aucune durée > 10 à 3 Points de Péché : le terme de Péché n’entre pas').toBeGreaterThan(10);
    expect(Math.min(...avecTrois), 'une durée < 4 à 3 Points de Péché : le terme de Péché n’entre pas').toBeGreaterThanOrEqual(4);
  });

  it('« Partagez ma douleur » (LDB 40 l.63) : « 1 + (Points de Péché) Blessures » — le « 1 + » entre AUSSI', () => {
    // Second régime du même terme : `{sum:[1, {sinPoints:true}]}`. Aucun dé dans la formule, donc la
    // perte de Blessures est EXACTE (la mitigation déclarée ignore BE et PA, LDB 40 l.63). Dé naturel
    // injecté pour la même raison qu'au-dessus : le Péché décale le jet de +10 par point.
    const perdues = (sin: number, deNaturel: number) => {
      const r = tirerAuDe('colere', deNaturel, cat, { peche: sin });
      expect(r.tirage.rangee.id).toBe('colere-partagez-ma-douleur');
      const c = hero();
      const avant = c.wounds.current;
      applyOps(c, r.ops, { catalogue: cat, auteurId: null, idNeuf: idsDeTest });
      return avant - c.wounds.current;
    };
    expect(perdues(0, 36), 'à 0 Point de Péché : 1 Blessure').toBe(1);
    expect(perdues(3, 6), 'à 3 Points de Péché : 1 + 3 Blessures').toBe(4);
  });
});

// Mitigation des Blessures : `miscast.json` la DÉCLARE par entrée (`ignoreTB`/`ignoreAP`), `lierLesOps`
// (`miscast.ts`) la recopie sur le `GameOp` `wounds`, `applyOps` la déduit (`ops/blessures.ts`). Trois entrées
// aux trois régimes du RAW — le câblage saute si l'un des trois étages perd les champs.
describe('mitigation déclarée des Blessures — donnée → lierLesOps → applyOps', () => {
  function woundsOf(sev: MiscastSeverity, rowId: string) {
    for (let de = 1; de <= 100; de++) {
      const r = tirerAuDe(sev, de, cat, { peche: 3 });
      if (r.tirage.rangee.id !== rowId) continue;
      const w = r.ops.find((o) => o.op === 'wounds');
      if (!w) throw new Error(`« ${rowId} » n'émet pas de \`wounds\``);
      return w as Extract<typeof w, { op: 'wounds' }>;
    }
    throw new Error(`rangée « ${rowId} » introuvable`);
  }

  it('« Choc aethyrique » (LDB 46 l.66) : « qui ignorent le Bonus d\'Endurance et les PA »', () => {
    const w = woundsOf('majeure', 'majeure-choc-aethyrique');
    expect(w.ignoreTB).toBe(true);
    expect(w.ignoreAP).toBe(true);
  });

  it('« Poupée de chiffon » (LDB 46 l.72) : « qui ignorent les PA » — le Bonus d\'Endurance, lui, s\'applique', () => {
    const w = woundsOf('majeure', 'majeure-poupee-de-chiffon');
    expect(w.ignoreTB).toBe(false);
    expect(w.ignoreAP).toBe(true);
  });

  it('« Ressentez ma colère » (LDB 40 l.66) : « vous subissez 1d10 + (Points de Péché) Blessures. » — aucune exception énoncée', () => {
    const w = woundsOf('colere', 'colere-ressentez-ma-colere');
    expect(w.ignoreTB).toBe(false);
    expect(w.ignoreAP).toBe(false);
  });

  it('applyOps DÉDUIT la mitigation déclarée : BE 4 + PA 3 absorbent « Ressentez ma colère », pas « Choc aethyrique »', () => {
    const mitige = hero({ armour: { tete: 3, brasG: 3, brasD: 3, corps: 3, jambeG: 3, jambeD: 3 } });
    applyOps(mitige, [{ ...woundsOf('colere', 'colere-ressentez-ma-colere'), amount: 6 }], { catalogue: cat, auteurId: null, idNeuf: idsDeTest });
    expect(mitige.wounds.current).toBe(10); // 6 − 4 (BE) − 3 (PA) ≤ 0

    const nu = hero({ armour: { tete: 3, brasG: 3, brasD: 3, corps: 3, jambeG: 3, jambeD: 3 } });
    applyOps(nu, [{ ...woundsOf('majeure', 'majeure-choc-aethyrique'), amount: 6 }], { catalogue: cat, auteurId: null, idNeuf: idsDeTest });
    expect(nu.wounds.current).toBe(4); // 6 pleines
  });
});

describe('81-87 Purifier la chair — Inconscient pour 1d10 Rounds, porté par sa Colère (LDB 40 l.72 + LDB 16 l.117)', () => {
  /** Les ops du palier `onFailHard` (« −4 DR ou moins ») de la rangée, telles que la donnée les déplie. */
  function opsDuPalier(): MiscastResult['ops'] {
    for (let de = 1; de <= 100; de++) {
      const r = tirerAuDe('colere', de, cat);
      if (r.tirage.rangee.id !== 'colere-purifier-la-chair') continue;
      const node: Flow = r.testFlow!;
      if (node.kind !== 'test' || node.echec.kind !== 'sequence') throw new Error('structure de la rangée inattendue');
      const hard = node.echec.etapes[1];
      if (hard.kind !== 'si' || hard.alors.kind !== 'effet' || hard.alors.effet.type !== 'ops') throw new Error('palier onFailHard introuvable');
      return hard.alors.effet.ops;
    }
    throw new Error('rangée « Purifier la chair » introuvable');
  }

  /** Pose le palier sur un héros à PB > 0, avec le libellé et la source que le dénouement passe en
   *  `OpsCtx` (`finishMiscast`, `noyau/combat/contrecoupDuSort.ts`). */
  function palier(seed: number) {
    const c = hero();
    const log = opsAuxDes(c, opsDuPalier(), { catalogue: cat, auteurId: null,
      idNeuf: idsDeTest, label: 'Purifier la chair', source: { kind: 'imparfaite', id: 'colere-purifier-la-chair' },
    }, makeRNG(seed));
    const porteur = (c.activeEffects ?? []).find((e) => e.passive?.some((o) => o.op === 'condition' && o.id.id === 'inconscient'))!;
    const n = porteur.duration.scale === 'rounds' ? porteur.duration.left : 0;
    return { c, porteur, n, log };
  }

  it('l’État est GAGNÉ, porté par un effet de 1d10 Rounds au nom de la rangée, et la pose dit sa durée', () => {
    const { c, porteur, n, log } = palier(3);
    expect(n).toBeGreaterThanOrEqual(1);
    expect(n).toBeLessThanOrEqual(10);
    expect(porteur.label, 'ce que le joueur lit dans ses effets actifs').toBe('Purifier la chair');
    expect(faitsDe(log)).toEqual([expect.objectContaining({ genre: 'etat', id: 'inconscient', valeur: 1, porte: { src: { category: 'imparfaiteRows', id: 'colere-purifier-la-chair' } }, duree: { rounds: n } })]);
    expect(c.conditions.find((x) => x.id === 'inconscient')?.value).toBe(1);
    expect(c.conditions.find((x) => x.id === 'inconscient')?.derivedFrom?.src).toEqual({ category: 'imparfaiteRows', id: 'colere-purifier-la-chair' });
  });

  it('au bout des Rounds tirés, l’État part avec son porteur', () => {
    const { c, n } = palier(3);
    for (let i = 0; i < n - 1; i++) endOfRound(c, idsDeTest, undefined, cat);
    expect(hasCondition(c, 'inconscient', cat), 'l’État tient tant que son porteur dure').toBe(true);
    endOfRound(c, idsDeTest, undefined, cat);
    expect(hasCondition(c, 'inconscient', cat)).toBe(false);
    expect(c.activeEffects ?? []).toEqual([]);
  });

  it('ce n’est PAS un sommeil magique (`isMagicallyAsleep` ne s’en empare pas)', () => {
    const { c } = palier(3);
    expect(isMagicallyAsleep(c)).toBe(false);
  });

  it('la récurrence se compte en ROUNDS : `perRound` + durée d’horloge est REFUSÉ nommément', () => {
    expect(() => applyOps(hero(), [{ op: 'condition', id: { id: 'inconscient' }, perRound: true, durationMinutes: 30 }], { catalogue: cat, auteurId: null, idNeuf: idsDeTest, now: 0 }))
      .toThrow(/« perRound » ne se combine qu'avec « durationRounds »/);
  });

  it('HORS COMBAT : l’entretien fait expirer le porteur, et l’État avec lui', () => {
    const { c, n } = palier(3);
    const banc = ouvrirLeBanc({ graine: 5, etat: { party: [c] } });
    banc.getState().avancerLeTemps((n + 2) * TIME_COST.combatRound);
    const porteur = banc.getState().party[0];
    expect(porteur.activeEffects ?? []).toEqual([]);
    expect(hasCondition(porteur, 'inconscient', banc.getState().catalogue)).toBe(false);
  });
});

describe('castPenalty.days — durée en jours FORMULAIRE (`GameOp[\'castPenalty\'].days: Formula`)', () => {
  it('LDB 40 l.57 — « Pensez à vos actes » dure la semaine suivante', () => {
    let ops: MiscastResult['ops'] | null = null;
    for (let de = 1; de <= 100 && !ops; de++) {
      const r = tirerAuDe('colere', de, cat);
      if (r.tirage.rangee.id === 'colere-pensez-a-vos-actes') ops = r.ops;
    }
    expect(ops, 'rangée « Pensez à vos actes » introuvable').toBeTruthy();
    const c = hero();
    applyOps(c, ops!, { catalogue: cat, auteurId: null, idNeuf: idsDeTest, label: 'Pensez à vos actes', now: 0 });
    expect(c.castPenalties![0].untilTime).toBe(8 * 24 * 60);
  });

  it('une formule à dés en jours est résolue sous RNG semé : untilTime = (1d10 + 3) × 24 × 60', () => {
    const attendu = makeRNG(11).int(1, 10); // même graine, même premier tirage que l'op ci-dessous
    const c = hero();
    opsAuxDes(c, [{ op: 'castPenalty', skill: { id: 'priere' }, mod: -10, jours: { sum: [{ dice: { n: 1, sides: 10 } }, 3] } }], { catalogue: cat, auteurId: null, idNeuf: idsDeTest, label: 'Contrecoup à durée en jours', now: 0 }, makeRNG(11));
    expect(c.castPenalties![0].untilTime).toBe((attendu + 3) * 24 * 60);
  });
});

describe('enjeu du Test imbriqué d’une rangée tirée (#1667)', () => {
  it('sous le jeu VDM, l’enjeu vise la rangée tirée', () => {
    setRule('magie-vdm-incantation', true);
    try {
      const r = tirerAuDe('mineure', 53, catalogueDuProcessus());
      expect(r.tirage.rangee.id).toBe('mineure-vdm-visions-impies');
      const test = r.testFlow as Extract<Flow, { kind: 'test' }>;
      expect(test.test.stake).toMatchObject({ key: { entryId: 'mineure-vdm-visions-impies', entryCategory: 'imparfaiteRows' } });
    } finally {
      resetRule('magie-vdm-incantation');
    }
  });
});
