/**
 * Effets DÉCLENCHÉS génériques (`TriggeredEffect`) — preuve que le MÊME système flow+déclencheur sert
 * les Traits de créature (Toile) ET les Atouts d'arme (Immobilisante), via UN dispatcher (`fireTriggers`)
 * réutilisant l'exécuteur des sorts (`runPureFlowLines`), sans handler en dur par trait/atout.
 */
import { issueDeMarge } from '../engine/issueDeTest';
import { elanFixe } from '../engine/elan.testkit';
import { poserLElan } from '../engine/elan';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { applyTriggeredEffects, fireConditionEffects, fireTriggers, jouerLIssueDuTest } from './declenchement';
import { ciblesDeLEffet, effectSourcesOf } from './triggeredEffects';
import { AUX_ARMES_DE_TEST, MAINS_NUES_DE_TEST, catalogueDeTest, livreDe, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { runPureFlowLines } from './combat/flowEval';
import { collectRoundEndTestSteps } from './combat/testsSubis';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { seedBattleRng } from './battleRng';

import { REGLES_DU_COMBAT, QUALITES_D_ARME } from '../engine/armesDeTest.testkit';
import type { BattleState } from './etatDeBataille';
import { LIVRE_DE_SCENE, LIVRE_DU_PERSONNAGE } from './monde/sceneCatalogue.testkit';
import { LIVRE_D_AMBIANCE } from './monde/ambianceCatalogue.testkit';
import { engage } from '../engine/engagement';
import { testScene } from '../scenes/scene.testkit';
import { EMPTY_FLOW, spellEffectOps } from '../engine/flowCore';
import { evalCondition } from '../engine/conditionsDuFlux';
import { applyOps } from '../engine/ops';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import type { OpsCtx } from '../engine/ops/contexte';
import { deFixe } from '../engine/dice.testkit';
import { opsAuxDes } from '../engine/opsAuxDes.testkit';
import type { Combatant, Weapon } from '../engine/types';
import type { Flow } from '../engine/flowCore';
import { reluDans } from './combatDeTest.testkit';
import { draineEtapes } from './cascade.testkit';

const source = { book: 'livre-de-base', page: 168 } as const;
const etat = { type: 'etats', marqueCouleur: '#779966', source } as const;
const trait = { type: 'traits', source } as const;
const opsVers = <O extends GameOp>(on: 'target' | 'caster', op: O) => ({
  kind: 'effet' as const, effet: { type: 'ops' as const, on, ops: [op] },
});
const poser = (id: string) => opsVers('target', { op: 'condition', id: { id } });
/** L'Empêtré posé à la touche, sous la Force d'évasion `escapeStrength`. */
const entraver = (escapeStrength: number | '$indice' | { charOf: 'force' }) =>
  opsVers('target', { op: 'condition', id: { id: 'empetre' }, value: 1, escapeStrength });
const immunite = { ...trait, id: 'immunite', label: 'Immunité', specsSource: 'damageTypes', capabilities: { damageImmunityByArg: true } } as const;
const cat = catalogueDeTest({
  'reglesOptionnelles.json': [...REGLES_DU_COMBAT,
    { id: 'combat-frappe-mortelle', type: 'reglesOptionnelles', label: 'Frappe Mortelle', citation: 'LDB 14 l.9',
      group: 'Combat', kind: 'flag', default: false },
    { id: 'combat-plafond-avantage-bi', type: 'reglesOptionnelles', label: 'Plafond d’Avantage en BI', citation: 'LDB 14 l.195',
      group: 'Combat', kind: 'flag', default: false, coeur: '4e' },
    { id: 'combat-plafond-avantage', type: 'reglesOptionnelles', label: 'Plafond d’Avantage', citation: 'LDB 14 l.196',
      group: 'Combat', kind: 'param', default: 10, min: 1, max: 20, coeur: '4e' },
  ],
  'skills.json': [
    { id: 'athletisme', type: 'skills', label: 'Athlétisme', characteristic: 'agilite', acces: 'base', movement: true, source },
    { id: 'resistance', type: 'skills', label: 'Résistance', characteristic: 'endurance', acces: 'base', source },
  ],
  'etats.json': [
    { ...etat, id: 'a-terre', label: 'À Terre', nonCumulable: true, passive: [{ op: 'testMod', amount: -20, movementOnly: true }] },
    { ...etat, id: 'aveugle', label: 'Aveuglé' },
    { ...etat, id: 'brise', label: 'Brisé' },
    { ...etat, id: 'empetre', label: 'Empêtré', recover: { characteristic: 'force', opposedBy: 'source', stake: 'Se libérer.', form: 'descripteur' } },
    { ...etat, id: 'hemorragique', label: 'Hémorragique' },
    { ...etat, id: 'inconscient', label: 'Inconscient', nonCumulable: true },
    { ...etat, id: 'munition-logee', label: 'Munition logée' },
    { ...etat, id: 'sonne', label: 'Sonné', passive: [{ op: 'testMod', amount: -10 }] },
    { ...etat, id: 'surpris', label: 'Surpris', nonCumulable: true },
    { ...etat, id: 'empoisonne', label: 'Empoisonné', passive: [{ op: 'testMod', amount: -10 }],
      effects: [{ trigger: 'onRoundEnd', on: 'soi', flow: {
        kind: 'test', test: { skill: { id: 'resistance' }, difficulty: 'intermediaire', argDifficulty: true },
        reussite: opsVers('target', { op: 'removeCondition', id: { id: 'empoisonne' }, value: 1 }), echec: EMPTY_FLOW,
      } }],
    },
  ],
  'traits.json': [
    { ...trait, id: 'toile', label: 'Toile', effects: [{ trigger: 'onHit', on: 'victime', flow: entraver('$indice') }] },
    { ...trait, id: 'nerveux', label: 'Nerveux', effects: [{ trigger: 'onStartled', on: 'soi',
      flow: opsVers('target', { op: 'condition', id: { id: 'brise' }, value: 3 }),
    }] },
    { ...trait, id: 'sang-corrosif', label: 'Sang corrosif', effects: [{ trigger: 'onWoundLoss', on: 'engages',
      flow: opsVers('target', { op: 'wounds', amount: { dice: { n: 1, sides: 10 } }, ignoreTB: false, ignoreAP: false, min: 1 }),
    }] },
    { ...trait, id: 'vampirique', label: 'Vampirique', effects: [{ trigger: 'onHit', on: 'soi', flow: {
      kind: 'si', condition: { kind: 'attackKind', is: 'morsure' }, alors: opsVers('caster', { op: 'lifeSteal', num: 1, den: 1 }),
    } }] },
    { ...trait, id: 'regeneration', label: 'Régénération', effects: [{ trigger: 'onRoundStart', on: 'soi', flow: {
      kind: 'si', condition: { kind: 'compare', subject: { who: 'target', field: 'woundsCurrent' }, op: '>=', value: 1 },
      alors: opsVers('target', { op: 'rollThreshold', sides: 10, seuils: [{ atLeast: 1, ops: [{ op: 'heal', amount: { rolled: true } }] }] }),
    } }] },
    { ...trait, id: 'affame', label: 'Affamé', effects: [{ trigger: 'onKill', on: 'soi', flow: {
      kind: 'test', test: { characteristic: 'force-mentale', difficulty: 'accessible' }, reussite: EMPTY_FLOW,
      echec: opsVers('target', { op: 'loseTurn' }),
    } }] },
    { ...trait, id: 'venin', label: 'Venin', effects: [{ trigger: 'onHit', on: 'victime',
      flow: opsVers('target', { op: 'condition', id: { id: 'empoisonne' }, argDifficulty: true }),
    }] },
  ],
  'qualities.json': QUALITES_D_ARME.flatMap((qualite): (typeof QUALITES_D_ARME)[number][] => {
    switch (qualite.id) {
      case 'immobilisante': return [{ ...qualite, effects: [{ trigger: 'onHit', on: 'victime', flow: entraver({ charOf: 'force' }) }] }];
      case 'taillade': return [{ ...qualite, effects: [{ trigger: 'onCrit', on: 'victime', flow: poser('hemorragique') }] }];
      case 'empaleuse': return [{ ...qualite, effects: [{ trigger: 'onCrit', on: 'victime', attackType: 'distance', coupCritique: true, flow: poser('munition-logee') }] }];
      default: return [];
    }
  }),
  'symptoms.json': [{
    id: 'crampes-abdominales', type: 'symptoms', label: 'Crampes abdominales', desc: 'Symptôme de test.',
    source: { book: 'mort-sur-le-reik-compagnon', page: 93 }, passive: [{ op: 'testMod', amount: -20 }],
    effects: [
      { trigger: 'onOwnTestFailed', on: 'soi', flow: {
        kind: 'si', condition: { kind: 'slThreshold', op: '<=', value: -2 }, alors: poser('sonne'),
      } },
      { trigger: 'onOwnTestFailed', on: 'soi', flow: {
        kind: 'test', test: { characteristic: 'force-mentale', difficulty: 'intermediaire', label: 'Force Mentale (crampes)',
          when: { kind: 'slThreshold', op: '<=', value: -4 } }, reussite: EMPTY_FLOW, echec: poser('a-terre'),
      } },
      { trigger: 'onOwnTestFailed', on: 'soi', flow: {
        kind: 'si', condition: { kind: 'slThreshold', op: '<=', value: -6 }, alors: poser('inconscient'),
      } },
    ],
  }],
  'encumbranceTiers.json': LIVRE_DU_PERSONNAGE['encumbranceTiers.json'],
  'trappings.json': [MAINS_NUES_DE_TEST],
  'terrains.json': LIVRE_DE_SCENE['terrains.json'],
  'lightLevels.json': LIVRE_D_AMBIANCE['lightLevels.json'],
});
const objetDuTest = (id: string | null | undefined) => entreeDe('trappings', id, cat);
let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc({ catalogue: cat }); });

const mk = (over: Partial<Combatant> = {}): Combatant => (blessuresSurLeProfil({
  id: 'c', label: 'C', camp: 'ennemis',
  characteristics: { 'capacite-de-combat': 35, 'capacite-de-tir': 25, force: 35, endurance: 35, initiative: 30, agilite: 30, dexterite: 30, intelligence: 25, 'force-mentale': 25, sociabilite: 25 },
  wounds: blessuresDeBase(15), advantage: elanFixe(0), conditions: [], skills: [], talents: [],
  weapons: [], armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 }, items: [],
  ...over,
}) as Combatant);

function ouvrirLeCombatDeTest() {
  const H = mk({ id: 'h', camp: 'groupe', pos: { x: 10, y: 10 } });
  const E = mk({ id: 'e', camp: 'ennemis', pos: { x: 11, y: 10 }, porteurDeFiche: FICHE_DE_TEST });
  const order = [H.id, E.id];
  const battle: BattleState = {
    combatants: [H, E], order, baseOrder: order, turn: 0, round: 1, action: null, selectedSpellId: null,
    reachable: new Map(), movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null,
  };
  banc.setState({ screen: 'campaign', mode: 'battle', scene: testScene(), party: [H], battle });
  return { battle: banc.getState().battle!, H: reluDans(banc.getState, H), E: reluDans(banc.getState, E) };
}

const noBattle = () => banc.getState;
const empetre = (c: Combatant) => c.conditions.find((x) => x.id === 'empetre');

it('récolte et joue le Test de fin de Round du seul catalogue de la partie', () => {
  const livre = livreDe(banc.getState().catalogue);
  const id = 'veille-du-temoin';
  expect(entreeDe('etats', id, cat)).toBeUndefined();
  const etat: NonNullable<LivreDeTest['etats.json']>[number] = {
    id, type: 'etats', label: 'Veille du témoin', marqueCouleur: '#ccaa77',
    source: { book: 'livre-de-base', page: 168 },
    effects: [{
      trigger: 'onRoundEnd', on: 'soi',
      flow: {
        kind: 'test', test: { skill: { id: 'resistance' }, difficulty: 'intermediaire' },
        reussite: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'wounds', amount: 3 }] } },
        echec: { kind: 'sequence', etapes: [] },
      },
    }],
  };
  const jouer = (characteristic: 'force' | 'endurance') => {
    banc.recomposer(catalogueDeTest({
      ...livre,
      'etats.json': [...(livre['etats.json'] ?? []), etat],
      'skills.json': livre['skills.json']?.map((skill) =>
        skill.id === 'resistance' ? { ...skill, characteristic } : skill),
    }));
    const porteur = mk({ camp: 'groupe', conditions: [{ id, value: 1 }] });
    const c = blessuresSurLeProfil({
      ...porteur, characteristics: { ...porteur.characteristics, force: 65, endurance: 20 },
    });
    const [etape] = collectRoundEndTestSteps(banc.getState, c);
    let lignes: ReturnType<typeof fireConditionEffects> = [];
    lesDesA(1, 35, () => { lignes = fireConditionEffects(banc.getState, c, 'onRoundEnd', {}); });
    return {
      blessures: c.wounds.current,
      jet: lignes.find((ligne) => ligne.sorte === 'jet'),
      cascade: etape && { cible: etape.target, enjeu: etape.stake },
    };
  };
  const avecForce = jouer('force');
  const enjeu = { from: { kind: 'etat', id } };
  expect(avecForce).toMatchObject({
    blessures: 12, jet: { reussi: true, camp: { cible: 65, roll: 35 } }, cascade: { cible: 65, enjeu },
  });
  expect(jouer('endurance')).toMatchObject({
    blessures: 15, jet: { reussi: false, camp: { cible: 20, roll: 35 } }, cascade: { cible: 20, enjeu },
  });
  expect(jouer('force')).toEqual(avecForce);
});

it('évalue les vues de la cible et du porteur avec le catalogue de l’effet', () => {
  const id = 'immunite-du-temoin';
  expect(entreeDe('traits', id, cat)).toBeUndefined();
  const livre = livreDe(cat);
  const catalogueAvecImmunite = catalogueDeTest({
    ...livre,
    'traits.json': [...(livre['traits.json'] ?? []), { ...immunite, id }],
  });
  const flow: Flow = {
    kind: 'si',
    condition: {
      kind: 'all', of: [
        { kind: 'has', who: 'target', what: 'immunity', ref: { id: 'poison' } },
        { kind: 'has', who: 'caster', what: 'immunity', ref: { id: 'electrique' } },
      ],
    },
    alors: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'wounds', amount: 3 }] } },
  };
  const jouer = (catalogue: typeof cat) => {
    const get = () => ({ ...banc.getState(), catalogue });
    const porteur = mk({ id: 'porteur', traits: [{ id, arg: 'electrique' }] });
    const cible = mk({ id: 'cible', traits: [{ id, arg: 'poison' }] });
    applyTriggeredEffects(get, porteur, [{ trigger: 'onHit', on: 'victime', flow }], 'onHit', { victim: cible });
    return cible.wounds.current;
  };
  expect([jouer(catalogueAvecImmunite), jouer(cat), jouer(catalogueAvecImmunite)]).toEqual([12, 15, 12]);
});

describe('fireTriggers — Traits et Atouts sur le même système flow+déclencheur', () => {
  it('TRAIT Toile : à la touche, la victime gagne Empêtré, d’une Force d’évasion égale à l’Indice (LDB 85 l.417 ; CRB 115 l.386)', () => {
    const spider = mk({ id: 'sp', traits: [{ id: 'toile', value: 40 }] });
    const prey = mk({ id: 'pr' });
    fireTriggers(noBattle(), spider, 'onHit', { victim: prey });
    expect(empetre(prey)?.value).toBe(1);
    expect(empetre(prey)?.pionsLies?.[0].entrave?.escapeStrength).toBe(40);
  });

  it('ATOUT Immobilisante : l’arme qui touche pose Empêtré — MÊME chemin que le trait', () => {
    const knight = mk({ id: 'kn' });
    const foe = mk({ id: 'fo' });
    const weapon: Weapon = { label: 'Fléau à chaîne', type: 'melee', damage: { plusBF: true, flat: 4 }, qualities: [{ id: 'immobilisante' }] } as Weapon;
    fireTriggers(noBattle(), knight, 'onHit', { victim: foe, weapon });
    expect(empetre(foe)?.value).toBe(1);
    expect(empetre(foe)?.pionsLies?.[0].entrave?.escapeStrength).toBe(knight.characteristics.force);
  });

  it('ATOUT Taillade : effet sur CRITIQUE (déclencheur onCrit générique) → Hémorragique ; PAS à la touche simple', () => {
    const knight = mk({ id: 'kn' });
    const foe = mk({ id: 'fo' });
    const weapon: Weapon = { label: 'Hache de Taillade', type: 'melee', damage: { plusBF: true, flat: 6 }, qualities: [{ id: 'taillade' }] } as Weapon;
    const hemo = (c: Combatant) => c.conditions.find((x) => x.id === 'hemorragique');
    fireTriggers(noBattle(), knight, 'onHit', { victim: foe, weapon }); // touche simple → RIEN (Taillade ne déclenche que sur Critique)
    expect(hemo(foe)).toBeUndefined();
    fireTriggers(noBattle(), knight, 'onCrit', { victim: foe, weapon }); // Critique → Hémorragique, via le MÊME dispatcher data-driven
    expect(hemo(foe)?.value).toBe(1);
  });

  /**
   * SANS routeur cadence-aware (`ctx.set` absent — entretien hors combat), un Flow n'a pas de voie
   * d'interaction : ses parties PURES jouent, un `choix` n'est pas offert. Un `test` ENFOUI sous un
   * `choix`, lui, ne doit JAMAIS passer en silence : `runPureFlowLines` n'a aucun `case 'choix'` — il
   * traverserait le nœud sans rien faire, et la branche de jet serait perdue sans un mot.
   */
  it('#1874 — SANS routeur, la branche `on:caster` d’un Test subi par la CIBLE tombe sur le PORTEUR (parité avec la voie routée)', () => {
    const porteur = mk({ id: 'po' });
    const victime = mk({ id: 'vi' });
    // Les DEUX branches portent la même feuille : l'issue du jet (tiré par la voie inline) n'entre pas dans la mesure.
    const surLePorteur = { kind: 'effet', effet: { type: 'ops', on: 'caster', ops: [{ op: 'condition', id: { id: 'a-terre' } }] } };
    const flow = { kind: 'test', test: { characteristic: 'force' }, reussite: surLePorteur, echec: surLePorteur } as unknown as Flow;
    applyTriggeredEffects(noBattle(), porteur, [{ trigger: 'onHit', on: 'victime', flow }], 'onHit', { victim: victime });
    expect(porteur.conditions.map((c) => c.id), 'la feuille `on:caster` doit atteindre le PORTEUR').toEqual(['a-terre']);
    expect(victime.conditions, 'la cible a reçu la conséquence du porteur').toEqual([]);
  });

  it('CHOICE sans routeur : un `test` ENFOUI sous le choix LÈVE (jamais une branche de jet muette)', () => {
    const porteur = mk({ id: 'po' });
    const victime = mk({ id: 'vi' });
    const flow: Flow = { kind: 'choix', invite: 'Renverser', options: [{ id: 'oui', label: 'Oui', cout: { en: 'avantage', points: 2 }, flow: {
        kind: 'test',
        test: { characteristic: 'force', skill: { id: 'athletisme' } },
        reussite: { kind: 'sequence', etapes: [] },
        echec: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'condition', id: { id: 'a-terre' } }] } },
      } }, { id: 'non', label: 'Non' }] } as Flow;
    expect(
      () => applyTriggeredEffects(noBattle(), porteur, [{ trigger: 'onHit', on: 'victime', flow }], 'onHit', { victim: victime }),
      'un Test enfoui sous un `choice` a été traversé en SILENCE — aucune branche jouée, aucune levée.',
    ).toThrow(/routeur cadence-aware/);
    expect(victime.conditions, 'la cible a subi une conséquence alors qu’aucun jet n’a été joué.').toEqual([]);
  });

  it('CHOICE sans routeur, cas Taillade (`choice{oui:do}`) : l’État AUTOMATIQUE joue, le choix n’est pas offert, aucune levée', () => {
    const porteur = mk({ id: 'po' });
    const victime = mk({ id: 'vi' });
    const flow: Flow = {
      kind: 'sequence',
      etapes: [
        { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'condition', id: { id: 'hemorragique' } }] } },
        { kind: 'choix', invite: 'Ouvrir la plaie', options: [{ id: 'oui', label: 'Oui', cout: { en: 'avantage', points: 1 }, flow: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'condition', id: { id: 'hemorragique' } }] } } }, { id: 'non', label: 'Non' }] },
      ],
    } as Flow;
    poserLElan(porteur, 5);
    applyTriggeredEffects(noBattle(), porteur, [{ trigger: 'onCrit', on: 'victime', flow }], 'onCrit', { victim: victime });
    expect(victime.conditions.find((c) => c.id === 'hemorragique')?.value, 'l’État automatique du Critique manque, ou le choix a été joué GRATUITEMENT.').toBe(1);
    expect(porteur.advantage, 'un Avantage a été dépensé sans que personne n’ait choisi.').toBe(5);
  });

  it('ATOUT Empaleuse : Critique à DISTANCE pose 1 munition logée (marqueur, LDB 62 l.248, #473) ; PAS en mêlée', () => {
    const archer = mk({ id: 'ar' });
    const foe = mk({ id: 'fo' });
    const logee = (c: Combatant) => c.conditions.find((x) => x.id === 'munition-logee');
    const arc: Weapon = { label: 'Arc long', type: 'distance', damage: { plusBF: false, flat: 4 }, qualities: [{ id: 'empaleuse' }] } as Weapon;
    fireTriggers(noBattle(), archer, 'onCrit', { victim: foe, weapon: arc, attackType: 'distance', origine: 'coup-critique' });
    expect(logee(foe)?.value).toBe(1);
    fireTriggers(noBattle(), archer, 'onCrit', { victim: foe, weapon: arc, attackType: 'distance', origine: 'coup-critique' }); // 2e flèche → empile
    expect(logee(foe)?.value).toBe(2);
    const lance: Weapon = { label: 'Lance de Taillade empaleuse', type: 'melee', damage: { plusBF: true, flat: 4 }, qualities: [{ id: 'empaleuse' }] } as Weapon;
    const melee = mk({ id: 'me' });
    fireTriggers(noBattle(), archer, 'onCrit', { victim: melee, weapon: lance, attackType: 'melee', origine: 'coup-critique' });
    expect(logee(melee)).toBeUndefined(); // « Si l'empalement vient d'une arme à DISTANCE » — mêlée = rien
  });

  // EDOC 047 l.25 ; #4202.
  it('Coup Critique sans Blessure critique : seul l’effet `coupCritique` s’exerce', () => {
    const archer = mk({ id: 'ar' });
    const arc: Weapon = { label: 'Arc de Taillade', type: 'distance', damage: { plusBF: false, flat: 4 }, qualities: [{ id: 'empaleuse' }, { id: 'taillade' }] } as Weapon;
    const etats = (sansBlessureCritique?: boolean) => {
      const foe = mk({ id: 'fo' });
      fireTriggers(noBattle(), archer, 'onCrit', { victim: foe, weapon: arc, attackType: 'distance', origine: 'coup-critique', ...(sansBlessureCritique ? { sansBlessureCritique } : {}) });
      return foe.conditions.map((c) => c.id).sort();
    };
    expect(etats(true)).toEqual(['munition-logee']);
    expect(etats()).toEqual(['hemorragique', 'munition-logee']);
  });

  it('déjà Empêtré → la touche ajoute un État (LDB 85 l.417 ; LDB 16 l.11)', () => {
    const spider = mk({ traits: [{ id: 'toile', value: 40 }] });
    const prey = mk({ conditions: [{ id: 'empetre', value: 2 }] });
    fireTriggers(noBattle(), spider, 'onHit', { victim: prey });
    expect(empetre(prey)?.value).toBe(3);
  });

  it('TRAIT Nerveux : déclencheur onStartled (magie/bruit) → +3 Brisé sur soi', () => {
    const skittish = mk({ traits: [{ id: 'nerveux' }] });
    fireTriggers(noBattle(), skittish, 'onStartled', {});
    expect(skittish.conditions.find((c) => c.id === 'brise')?.value).toBe(3);
  });


  // NB : Affamé porte un nœud Flow `test` (Lot 4a) → routé cadence-aware. Testé sur une VRAIE bataille
  // dans le describe « Affamé — Test de trigger routé » ci-dessous.

  it('l’enveloppe engagée mesure la Mort subite avec le catalogue du combat', () => {
    const mode = { ...livreDe(cat), ...AUX_ARMES_DE_TEST, regles: { 'combat-aa-blessures': 'aa', 'combat-mort-subite': 'tous' } } as const;
    const avecMortSubite = catalogueDeTest(mode);
    const sansMortSubite = catalogueDeTest({ ...mode, regles: { ...mode.regles, 'combat-mort-subite': 'off' } });
    banc.recomposer(avecMortSubite);
    const { battle, H, E } = ouvrirLeCombatDeTest();
    poserLesBlessures(E, { ...E.wounds, current: 0 });
    engage(H, E);
    const cibles = (catalogue: typeof cat) => (ciblesDeLEffet(
      () => ({ ...banc.getState(), battle, catalogue }), H,
      { trigger: 'onWoundLoss', on: 'engages', flow: EMPTY_FLOW }, 'onWoundLoss', {},
    ) as { cibles: Combatant[] }).cibles.map((c) => c.id);
    expect([cibles(sansMortSubite), cibles(avecMortSubite), cibles(sansMortSubite)]).toEqual([[E.id], [], [E.id]]);
  });

  it('TRAIT Vampirique : Morsure infligeant N PB → l’attaquant draine N PB (Vol de vie, gaté par attackKind)', () => {
    const vampire = mk({ id: 'vp', traits: [{ id: 'vampirique' }], wounds: blessuresDeBase(30, 10) });
    const prey = mk({ id: 'pr' });
    // onHit d'une Morsure ayant infligé 6 PB → lifeSteal 1/1 sur l'attaquant (ctx.caster).
    fireTriggers(noBattle(), vampire, 'onHit', { victim: prey, attackKind: 'morsure', woundsDealt: 6 });
    expect(vampire.wounds.current).toBe(16); // 10 + 6, plafonné au max (30)
  });

  it('TRAIT Vampirique : un coup d’ARME (≠ Morsure) ne draine PAS (Condition attackKind)', () => {
    const vampire = mk({ id: 'vp', traits: [{ id: 'vampirique' }], wounds: blessuresDeBase(30, 10) });
    const prey = mk({ id: 'pr' });
    fireTriggers(noBattle(), vampire, 'onHit', { victim: prey, attackKind: 'arme', woundsDealt: 6 });
    expect(vampire.wounds.current).toBe(10); // attackKind ≠ 'morsure' → branche then non prise
  });

  it('op loseTurn : pose les drapeaux lus au début du Round', () => {
    const c = mk();
    runPureFlowLines(c, c, { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'loseTurn' }] } }, { source: { kind: 'trait', id: 'stupide' }, catalogue: cat, auteurId: c.id, idNeuf: idsDeTest, caster: c });
    expect(c.loseNextAction).toEqual({ kind: 'trait', id: 'stupide', cause: 'perdue' });
    expect(c.loseNextMovement).toEqual({ kind: 'trait', id: 'stupide' });
  });

  it('Condition `compare` générique : who (cible/lanceur) × donnée/État · opérateur · valeur (const ou acteur)', () => {
    const target = { id: 't', woundsCurrent: 5, woundsMax: 15, size: 2, cranDeTaille: 2, advantage: 0, camp: 'ennemis' as const, groups: ['mort-vivant'], talents: [], traits: ['mort-vivant'], immunities: ['poison'], conditions: { brise: 3 }, chars: {} as Record<string, number> }; // Petite (2), ennemi mort-vivant (conditions keyées par id)
    const caster = { id: 'c', woundsCurrent: 12, woundsMax: 12, size: 4, cranDeTaille: 4, advantage: 1, camp: 'groupe' as const, groups: [], talents: [{ id: 'magie-des-arcanes', spec: 'feu' }], traits: [], conditions: {} as Record<string, number>, chars: {} as Record<string, number> }; // Grande (4), mage de Feu
    const ctx = { flags: {}, gameTime: 0, target, caster };
    expect(evalCondition({ kind: 'compare', subject: { who: 'target', field: 'woundsCurrent' }, op: '>=', value: 1 }, ctx, cat)).toBe(true);
    expect(evalCondition({ kind: 'compare', subject: { who: 'target', etat: 'brise' }, op: '>=', value: 3 }, ctx, cat)).toBe(true); // valeur d'État (stacks)
    expect(evalCondition({ kind: 'compare', subject: { who: 'caster', field: 'woundsCurrent' }, op: '>', value: 10 }, ctx, cat)).toBe(true); // données du LANCEUR
    // ACTEUR-vs-ACTEUR : « cible plus petite que l'attaquant » (Attaque caudale)
    expect(evalCondition({ kind: 'compare', subject: { who: 'target', field: 'cranDeTaille' }, op: '<', value: { who: 'caster', field: 'cranDeTaille' } }, ctx, cat)).toBe(true);
    expect(evalCondition({ kind: 'compare', subject: { who: 'caster', field: 'cranDeTaille' }, op: '<', value: { who: 'target', field: 'cranDeTaille' } }, ctx, cat)).toBe(false);
    expect(evalCondition({ kind: 'compare', subject: { who: 'target', field: 'woundsCurrent' }, op: '>=', value: 1 }, { flags: {}, gameTime: 0 }, cat)).toBe(false); // acteur absent
    // Condition `relation` : camp ABSOLU (kind) + relation RELATIVE au lanceur.
    expect(evalCondition({ kind: 'relation', who: 'target', is: 'ennemis' }, ctx, cat)).toBe(true); // la cible EST un ennemi (absolu)
    expect(evalCondition({ kind: 'relation', who: 'target', is: 'adversaire' }, ctx, cat)).toBe(true); // adversaire du lanceur (camp ≠)
    expect(evalCondition({ kind: 'relation', who: 'target', is: 'allie' }, ctx, cat)).toBe(false);
    expect(evalCondition({ kind: 'relation', who: 'caster', is: 'groupe' }, ctx, cat)).toBe(true); // le lanceur est du groupe
    expect(evalCondition({ kind: 'relation', who: 'target', is: 'soi' }, ctx, cat)).toBe(false); // cible ≠ lanceur
    // Condition `has` : appartenance Groupe / Talent (spec) / Trait.
    expect(evalCondition({ kind: 'has', who: 'target', what: 'group', ref: { id: 'mort-vivant' } }, ctx, cat)).toBe(true);
    expect(evalCondition({ kind: 'has', who: 'target', what: 'trait', ref: { id: 'mort-vivant' } }, ctx, cat)).toBe(true);
    expect(evalCondition({ kind: 'has', who: 'target', what: 'immunity', ref: { id: 'poison' } }, ctx, cat)).toBe(true); // LDB 85 l.174
    expect(evalCondition({ kind: 'has', who: 'caster', what: 'immunity', ref: { id: 'poison' } }, ctx, cat)).toBe(false);
    expect(evalCondition({ kind: 'has', who: 'caster', what: 'talent', ref: { id: 'magie-des-arcanes', spec: 'feu' } }, ctx, cat)).toBe(true);
    expect(evalCondition({ kind: 'has', who: 'caster', what: 'talent', ref: { id: 'magie-des-arcanes', spec: 'mort' } }, ctx, cat)).toBe(false); // spec ≠
  });

  it('op rollThreshold : UN d10 → soin = la valeur du dé via Formula {rolled}', () => {
    const c = mk({ wounds: blessuresDeBase(20, 0) });
    opsAuxDes(c, [{ op: 'rollThreshold', sides: 10, seuils: [{ atLeast: 1, ops: [{ op: 'heal', amount: { rolled: true } }] }] }], { catalogue: cat, auteurId: null, idNeuf: idsDeTest }, deFixe(7));
    expect(c.wounds.current).toBe(7);
  });

  it('TRAIT Régénération : onRoundStart, PB>0 → le d10 passe par la porte et régénère sa valeur', () => {
    const { battle: b, E } = ouvrirLeCombatDeTest();
    const troll = E;
    troll.traits = [...(troll.traits ?? []), { id: 'regeneration' }];
    poserLesBlessures(troll, blessuresDeBase(30, 5, troll));
    banc.setState({ battle: { ...b }, pendingCascade: null, pendingLogQueue: [] });

    expect(reluDans(banc.getState, troll).wounds.current).toBe(5);
    fireTriggers(banc.getState, reluDans(banc.getState, troll), 'onRoundStart', { set: banc.setState });
    const des = draineEtapes(banc.getState, 50).filter((e) => e.de?.spec.sides === 10);

    expect(des).toHaveLength(1);
    expect(reluDans(banc.getState, troll).wounds.current).toBe(5 + des[0].de!.result!.total); // branche PB>0 → heal {rolled}
  });

  it('TRAIT Sang corrosif : onWoundLoss → les Engagés subissent 1d10 (BE+PA, min 1)', () => {
    const { battle: b, E, H } = ouvrirLeCombatDeTest();
    E.traits = [...(E.traits ?? []), { id: 'sang-corrosif' }];
    E.engagedWith = [H.id]; H.engagedWith = [E.id];
    H.characteristics.endurance = 80;
    banc.setState({ battle: { ...b }, pendingCascade: null, pendingLogQueue: [] });
    const avant = reluDans(banc.getState, H).wounds.current;
    fireTriggers(banc.getState, reluDans(banc.getState, E), 'onWoundLoss', { set: banc.setState });
    expect(draineEtapes(banc.getState, 50, () => 2).map((e) => e.de?.spec)).toEqual([{ n: 1, sides: 10 }]);
    expect(reluDans(banc.getState, H).wounds.current).toBe(avant - 1);
  });

  it('Atout authorable « à la touche : 9 Dégâts + Empêtré » — le Flow applique les DEUX ops', () => {
    // L'exemple exact demandé : un Flow de feuille EffectOp porté par un Atout (édité au Codex).
    const flow: Flow = {
      kind: 'sequence',
      etapes: [{
        kind: 'effet',
        effet: { type: 'ops', on: 'target', ops: [
          { op: 'wounds', amount: 9 },
          { op: 'condition', id: { id: 'empetre' }, value: 1 },
        ] },
      }],
    };
    const attacker = mk({ id: 'a' });
    const victim = mk({ id: 'v', wounds: blessuresDeBase(15) });
    const contexte: OpsCtx = { catalogue: cat, auteurId: attacker.id, idNeuf: idsDeTest, caster: attacker };
    runPureFlowLines(victim, attacker, flow, contexte);
    expect(victim.wounds.current).toBe(6); // BE et PA ignorés par défaut
    expect(empetre(victim)?.value).toBe(1);
    expect(contexte.woundsDealt).toBe(9);
    expect(contexte.blessuresRecues).toBe(contexte.woundsDealt);
  });
});

/**
 * COMPOSABILITÉ « rendre un effet de zone depuis N'IMPORTE QUELLE source » (S3) : l'aire n'est PAS réservée
 * aux armes (`areaFire`/`explosion`). Le canal GÉNÉRIQUE `TriggeredEffect.on = {near, radiusM}` — déjà
 * data-driven (Trait/Talent/Atout/État, GameOps) — pose une zone SOURCE-AGNOSTIQUE qui passe par
 * l'ORCHESTRATEUR d'aire PARTAGÉ (`combatantsWithinRadius`) puis applique ses `GameOp[]` à CHAQUE cible.
 */
describe('Aire source-agnostique — un TRAIT pose `on:{near}` → GameOps à TOUTES les cibles du rayon', () => {
  // Un effet déclenché AUTHORÉ porté par un trait : à la touche, 12 PB de zone (rayon 4 m = 2 cases) autour
  // de la VICTIME. Aucune arme : c'est la donnée du trait (comme l'« arc d'Azyr » du domaine) qui pose l'aire.
  const burstEffect = {
    trigger: 'onHit' as const,
    on: { near: 'victime' as const, radiusM: 4 }, // 4 m → 2 cases (Chebyshev d'empreinte)
    flow: { kind: 'effet' as const, effet: { type: 'ops' as const, on: 'target' as const, ops: [{ op: 'wounds' as const, amount: 12 }] } },
  };

  it('applique les GameOps à TOUS les combattants du rayon (exclut le centre/porteur), pas au combattant hors rayon', () => {
    const attacker = mk({ id: 'atk', pos: { x: 0, y: 0 } });
    const victim = mk({ id: 'vic', pos: { x: 6, y: 6 }, wounds: blessuresDeBase(20) });    // le CENTRE (exclu)
    const nearA = mk({ id: 'nA', pos: { x: 7, y: 6 }, wounds: blessuresDeBase(20) });        // 1 case du centre → dans le rayon
    const nearB = mk({ id: 'nB', pos: { x: 6, y: 8 }, wounds: blessuresDeBase(20) });        // 2 cases → dans le rayon
    const far = mk({ id: 'far', pos: { x: 6, y: 12 }, wounds: blessuresDeBase(20) });        // 6 cases → hors rayon
    const get = () => ({ catalogue: cat, battle: { combatants: [attacker, victim, nearA, nearB, far] } }) as never;

    const lines = applyTriggeredEffects(get, attacker, [burstEffect], 'onHit', { victim });

    expect(nearA.wounds.current).toBe(8);  // 20 − 12
    expect(nearB.wounds.current).toBe(8);  // 20 − 12
    expect(victim.wounds.current).toBe(20); // le centre est EXCLU (`c.id !== center.id`)
    expect(far.wounds.current).toBe(20);    // hors rayon → intact
    expect(lines.length).toBeGreaterThan(0);
  });

  it('un combattant HORS DE COMBAT dans le rayon n’est pas touché (pas d’éclaboussure sur un cadavre)', () => {
    const attacker = mk({ id: 'atk', pos: { x: 0, y: 0 } });
    const victim = mk({ id: 'vic', pos: { x: 6, y: 6 } });
    const dead = mk({ id: 'dd', pos: { x: 7, y: 6 }, wounds: blessuresDeBase(20, 0), conditions: [{ id: 'inconscient', value: 1 }] });
    const get = () => ({ catalogue: cat, battle: { combatants: [attacker, victim, dead] } }) as never;

    applyTriggeredEffects(get, attacker, [burstEffect], 'onHit', { victim });

    expect(dead.wounds.current).toBe(0); // intact : `isOutOfAction` l'exclut de la collecte d'aire
  });
});

/**
 * Affamé (LDB 85) porte un nœud Flow `test` (Lot 4a) : `onKill` → Test de FM Accessible →
 * échec = `loseTurn`. Routé cadence-aware par les actions du noyau (un `test` non routé LÈVE) : une créature ENNEMIE
 * → jet INLINE + branche. On le vérifie sur une VRAIE bataille (FM basse → échec → perd Action+Mouvement).
 */
describe('Affamé — Test de trigger onKill routé (cadence-aware)', () => {
  it('créature ENNEMIE Affamée tue → Test de FM inline ; échec (FM basse) → loseTurn', () => {
    seedBattleRng(1); // → jet de FM 97 / 21 → échec → festoie (loseTurn)
    const { battle: b, E } = ouvrirLeCombatDeTest();
    const hungry = E;
    hungry.traits = [...(hungry.traits ?? []), { id: 'affame' }];
    hungry.characteristics['force-mentale'] = 1; // FM minimale → Test Accessible (+20) échoué → festoie (loseTurn)
    banc.setState({ battle: { ...b }, pendingCascade: null, pendingLogQueue: [] });

    fireTriggers(banc.getState, reluDans(banc.getState, hungry), 'onKill', { set: banc.setState });

    const live = banc.getState().battle!.combatants.find((c) => c.id === hungry.id)!;
    expect(live.loseNextAction).toEqual({ kind: 'trait', id: 'affame', cause: 'perdue' });   // échec FM → festoie (op loseTurn)
    expect(live.loseNextMovement).toEqual({ kind: 'trait', id: 'affame' });
    expect(banc.getState().pendingLogQueue.map((q) => q.entree)).toContainEqual(jetDe({ characteristic: 'force-mentale' }));
  });
});

// ── Trigger `onOwnTestFailed` (MSRC 53-56 — Crampes abdominales) + symptômes comme SOURCE du dispatcher ──

const withCrampes = (over: Partial<Combatant> = {}): Combatant => mk({
  id: 'cr', camp: 'groupe',
  diseases: [{ id: 'colique-de-test', phase: 'active', symptoms: [{ symptom: 'crampes-abdominales' }], minutesLeft: 100000, durationMinutes: 100000 }],
  ...over,
} as Partial<Combatant>);
const cond = (c: Combatant, name: string) => c.conditions.find((x) => x.id === name);

/** L'issue d'un Test de Résistance raté de `c`. */
const testRate = (get: Banc['getState'], c: Combatant, { sl, ...o }: Pick<Parameters<typeof jouerLIssueDuTest>[2], 'set'> & { sl: number }) =>
  jouerLIssueDuTest(get, c, { issue: issueDeMarge(sl), de: null, jet: { porteur: c.id, teste: { skill: { id: 'resistance' } } }, ...o });

describe('onOwnTestFailed — Crampes abdominales (MSRC 56 l.9-15)', () => {
  it('symptôme ACTIF = SOURCE du dispatcher (effectSourcesOf) : 3 effets, tous onOwnTestFailed', () => {
    const c = withCrampes();
    const src = effectSourcesOf(c, objetDuTest, undefined, cat).find((s) => s.key === 'symptom:crampes-abdominales');
    expect(src).toBeTruthy();
    expect(src!.effects.length).toBe(3);
    expect(src!.effects.every((e) => e.trigger === 'onOwnTestFailed')).toBe(true);
  });

  it('EARLY-OUT : un combattant sans source onOwnTestFailed → aucun effet, aucune ligne', () => {
    const c = mk({ id: 'sain' });
    expect(testRate(noBattle(), c, { sl: -6 })).toEqual([]);
    expect(c.conditions).toEqual([]);
  });

  it('palier « échec normal » (DR ≤ −2) → Sonné seul (ctx.issue lu par slThreshold)', () => {
    const c = withCrampes();
    testRate(noBattle(), c, { sl: drFixe(-2) });
    expect(cond(c, 'sonne')?.value).toBe(1);
    expect(cond(c, 'a-terre')).toBeUndefined();
    expect(cond(c, 'inconscient')).toBeUndefined();
  });

  it('palier « Impressionnant » (DR ≤ −4) → Sonné + Test de FM raté → À Terre (résolu INLINE)', () => {
    const c = withCrampes();
    // rng FM raté (jet haut) : le sous-Test se résout inline, sa branche fail pose À Terre.
    lesDesA(1, 98, () => { testRate(noBattle(), c, { sl: drFixe(-4) }); });
    expect(cond(c, 'sonne')?.value).toBe(1);
    expect(cond(c, 'a-terre')?.value).toBe(1);
  });

  it('palier « Impressionnant » — Test de FM RÉUSSI → pas d’À Terre (branche success vide)', () => {
    const c = withCrampes();
    lesDesA(1, 1, () => { testRate(noBattle(), c, { sl: drFixe(-4) }); }); // jet bas → réussite
    expect(cond(c, 'sonne')?.value).toBe(1);
    expect(cond(c, 'a-terre')).toBeUndefined();
  });

  it('palier « Stupéfiant » (DR ≤ −6) : les trois paliers tirent cumulativement (« ou pire »)', () => {
    const c = withCrampes();
    lesDesA(1, 98, () => { testRate(noBattle(), c, { sl: drFixe(-6) }); }); // FM raté
    expect(cond(c, 'sonne')?.value).toBe(1);
    expect(cond(c, 'a-terre')?.value).toBe(1);
    expect(cond(c, 'inconscient')?.value).toBe(1);
  });

  it('RÉ-ENTRANCE : le Test de FM (palier 2) résolu pendant le traitement NE ré-émet PAS le trigger', () => {
    const c = withCrampes();
    // Le FM raté a un DR très négatif (cible basse ≈ FM−20) : sans garde, il ré-émettrait onOwnTestFailed
    // et empilerait un 2ᵉ Sonné. La garde de ré-entrance le bloque → Sonné reste à 1 pion.
    lesDesA(1, 99, () => { testRate(noBattle(), c, { sl: drFixe(-4) }); });
    expect(cond(c, 'sonne')?.value).toBe(1);
  });
});

// ── Correction 1 : cadence-aware (héros → cascade influençable, PNJ → inline) + ré-entrance en cascade ──
import { difficulteDeLEtat } from '../engine/pionsDEtat';
import { hasCondition, projeterLesEtats } from '../engine/conditions';

const addCrampes = (c: Combatant) => { c.diseases = [{ id: 'colique-de-test', phase: 'active', symptoms: [{ symptom: 'crampes-abdominales' }], minutesLeft: 1e5, durationMinutes: 1e5 }]; };

describe('onOwnTestFailed — cadence-aware + seam central de cascade (corrections coordinateur)', () => {

  it('HÉROS en combat : le FM de palier 2 (DR ≤ −4) devient une ÉTAPE de cascade (influençable, tamponnée issueTue)', () => {
    seedBattleRng(1);
    const { H } = ouvrirLeCombatDeTest();
    addCrampes(H);
    testRate(banc.getState, H, { sl: drFixe(-4), set: banc.setState });
    expect(hasCondition(H, 'sonne', cat)).toBe(true);   // palier 1 inline
    expect(hasCondition(H, 'a-terre', cat)).toBe(false); // palier 2 DIFFÉRÉ en cascade (pas résolu inline)
    const step = banc.getState().pendingCascade?.participants.find((s) => s.kind === 'testDeclenche');
    expect(step).toBeTruthy();
    expect(step?.meta?.issueTue).toBe(true); // garde de ré-entrance portée par l'étape
  });

  it('RÉ-ENTRANCE en cascade : résoudre le FM raté n’empile PAS un 2ᵉ Sonné (le sous-Test ne ré-émet pas)', () => {
    seedBattleRng(1);
    const { H } = ouvrirLeCombatDeTest();
    H.characteristics['force-mentale'] = 1; // FM minimale → le Test de FM échoue à coup sûr
    addCrampes(H);
    testRate(banc.getState, H, { sl: drFixe(-4), set: banc.setState });
    const before = cond(H, 'sonne')?.value ?? 0;
    banc.getState().jetLancer('cascade'); // résout le FM (échec) → À Terre, PAS un 2ᵉ Sonné
    const H2 = banc.getState().battle!.combatants.find((c) => c.id === H.id)!;
    expect(hasCondition(H2, 'a-terre', cat)).toBe(true);
    expect(cond(H2, 'sonne')?.value ?? 0).toBe(before); // ré-entrance : aucun nouveau Sonné
  });

  it('PNJ en combat : le FM de palier 2 est résolu INLINE (jamais une étape de cascade)', () => {
    seedBattleRng(1);
    const { E } = ouvrirLeCombatDeTest();
    E.characteristics['force-mentale'] = 1; // FM minimale → échec inline → À Terre
    addCrampes(E);
    testRate(banc.getState, E, { sl: drFixe(-4), set: banc.setState });
    expect(banc.getState().pendingCascade?.participants.some((s) => s.kind === 'testDeclenche')).toBeFalsy();
    expect(hasCondition(E, 'a-terre', cat)).toBe(true); // résolu inline (PNJ)
  });

  it('SEAM CENTRAL `commitStep` (cumulard) : un Test d’ENTRETIEN raté déclenche les Crampes du porteur', () => {
    seedBattleRng(3);
    const hero = mk({ id: 'h', camp: 'groupe' });
    addCrampes(hero);
    banc.setState({
      party: [hero], battle: null,
      pendingCascade: cascadeDeTest([
        { difficulty: 'intermediaire', teste: TESTE_DE_TEST, id: 'dt', kind: 'maladie-test-quotidien', actorId: hero.id, base: 0, target: 5, rollLabel: 'Endurance', result: null, meta: { source: { kind: 'maladie', id: 'x' } } },
      ], { title: fixtureText('Entretien') }),
    });
    banc.getState().jetLancer('cascade');
    expect(hasCondition(banc.getState().party[0], 'sonne', cat)).toBe(true); // Crampes réagissent au Test d'Endurance raté
  });
});

// ── Correction 1 (recette) : seams d'ATTAQUE — attaquant qui rate son jet + défenseur qui rate sa défense ──
import { applyAttackResult } from './combat/toucheDuCoup';
import type { AttackResult } from '../engine/modeDeCombat';
import { cascadeDeTest, TESTE_DE_TEST } from './cascade.testkit';
import { blessuresDeBase, blessuresSurLeProfil, FICHE_DE_TEST } from '../engine/combattantDeTest.testkit';
import { jetDe, MANQUE_DE_TEST, TOUCHE_DE_TEST } from '../engine/journal.testkit';
import { drFixe, verdictFixe } from '../engine/tests.testkit';
import { PASSE } from './laissezPasser.testkit';
import { lesDesA } from './battleRng.testkit';
import { poserLesBlessures } from '../engine/characteristics';
import { fixtureText } from '../i18n/fixtureText';
import { MALADIES_DE_TEST } from '../engine/maladie.testkit';
import { poserLeDataset } from '../data/datasetDeTest.testkit';
import { naitreLaTouche } from '../engine/modeDeCombat';

poserLeDataset('maladies', (livre) => [...livre, ...MALADIES_DE_TEST]);

describe('onOwnTestFailed — jets d’ATTAQUE (attaquant ET défenseur, MSRC 53-56)', () => {
  const wpn = (c: Combatant): Weapon => c.weapons?.[0] ?? ({ label: 'Poing', type: 'melee', damage: { plusBF: true, flat: 0 }, qualities: [] } as Weapon);
  const missDetail = (sl: number) => ({ label: 'CC', base: 40, modifier: 0, target: 40, roll: 98, success: verdictFixe(false), sl: drFixe(sl), difficulty: 'intermediaire' as const });

  it('ATTAQUANT porteur qui RATE son jet d’attaque (CC) → Crampes (Sonné)', () => {
    seedBattleRng(1);
    const { H, E } = ouvrirLeCombatDeTest();
    addCrampes(H);
    const res: AttackResult = { hit: false, attackerRoll: 98, netSL: -2, critical: false, advantageTo: null, defenderDefeated: false, attackerDetail: missDetail(-2), issue: MANQUE_DE_TEST };
    applyAttackResult(banc.getState, banc.setState, H, E, wpn(H), res, { suite: { passe: PASSE } });
    expect(hasCondition(banc.getState().battle!.combatants.find((c) => c.id === H.id)!, 'sonne', cat)).toBe(true);
  });

  it('DÉFENSEUR porteur qui RATE sa Parade/Esquive (Test opposé) → Crampes (Sonné)', () => {
    seedBattleRng(1);
    const { H, E } = ouvrirLeCombatDeTest();
    addCrampes(H); // H se défend
    const res: AttackResult = naitreLaTouche({ attackerRoll: 20, defenderRoll: 98, netSL: 3, critical: false, advantageTo: 'attaquant', defenderDefeated: false, defenderDetail: { ...missDetail(-2), mode: 'parade' }, woundsLost: 0, issue: TOUCHE_DE_TEST }, 'gardee');
    applyAttackResult(banc.getState, banc.setState, E, H, wpn(E), res, { suite: { passe: PASSE } });
    expect(hasCondition(banc.getState().battle!.combatants.find((c) => c.id === H.id)!, 'sonne', cat)).toBe(true);
  });
});

describe('Test déclenché INLINE : la pénalité d’État lit la Compétence testée (LDB 16 l.35)', () => {
  const issue = (victimeATerre: boolean) => {
    const porteur = mk({ id: 'po' });
    const victime = mk({ id: 'vi' });
    if (victimeATerre) projeterLesEtats(victime, [{ id: 'a-terre', value: 1 }] as never);
    const sur = (id: string) => ({ kind: 'effet', effet: { type: 'ops', on: 'caster', ops: [{ op: 'condition', id: { id } }] } });
    const flow = { kind: 'test', test: { characteristic: 'agilite', skill: { id: 'athletisme' } }, reussite: sur('sonne'), echec: sur('aveugle') } as unknown as Flow;
    lesDesA(1, 20, () => { applyTriggeredEffects(noBattle(), porteur, [{ trigger: 'onHit', on: 'victime', flow }], 'onHit', { victim: victime }); });
    return porteur.conditions.map((c) => c.id);
  };
  it('Athlétisme (déplacement) À Terre : 20 contre 30 réussit debout, rate à −20', () => {
    expect(issue(false)).toEqual(['sonne']);
    expect(issue(true)).toEqual(['aveugle']);
  });
});

/** ZI 15 l.19 ; LDB 16 l.70 ; MDG 88 l.56 */
describe('Traits conférés par une attaque, Difficulté portée par l’État', () => {
  const cles = (c: Combatant, w?: Weapon) => effectSourcesOf(c, objetDuTest, w, cat).map((s) => s.key);
  it('un Trait conféré est une source de la touche de l’attaque qui le confère, et d’elle seule', () => {
    const porteur = mk({ id: 'po' });
    const arme = { label: 'Arme', type: 'melee', damage: { plusBF: true, flat: 0 }, traitsConferes: [{ id: 'venin' }] } as Weapon;
    expect(cles(porteur, arme)).toContain('trait:venin');
    expect(cles(porteur, { ...arme, traitsConferes: undefined })).not.toContain('trait:venin');
    expect(cles(porteur)).not.toContain('trait:venin');
  });
  it('l’op `condition` fige sa Difficulté sur l’État posé', () => {
    const cible = mk({ id: 'ci' });
    applyOps(cible, [{ op: 'condition', id: { id: 'empoisonne' }, difficulty: 'difficile' }], { catalogue: cat, auteurId: null, idNeuf: idsDeTest });
    expect(cible.conditions.find((x) => x.id === 'empoisonne')?.pionsLies?.[0].difficulty).toBe('difficile');
  });
  // (#3060 ; LDB 16 l.70) Difficulté la plus dure des poisons cumulés.
  it('des poisons de Difficultés différentes laissent à l’État la plus dure, dans les deux ordres', () => {
    for (const ordre of [['facile', 'difficile'], ['difficile', 'facile']] as const) {
      const cible = mk({ id: 'ci' });
      for (const difficulte of ordre) applyOps(cible, [{ op: 'condition', id: { id: 'empoisonne' }, difficulty: difficulte }], { catalogue: cat, auteurId: null, idNeuf: idsDeTest });
      const poison = cible.conditions.find((x) => x.id === 'empoisonne')!;
      expect([poison.value, difficulteDeLEtat(poison, cat)], ordre.join(' puis ')).toEqual([2, 'difficile']);
    }
  });
  it('l’État `argDifficulty` d’un Trait prend la Difficulté de l’arg, et reste posé sans arg (LDB 85 l.423, l.425)', () => {
    const opsDuVenin = (arg?: string) => effectSourcesOf(mk({ traits: [{ id: 'venin', ...(arg ? { arg } : {}) }] }), objetDuTest, undefined, cat)
      .find((s) => s.key === 'trait:venin')!.effects.flatMap((e) => spellEffectOps(e.flow));
    expect(opsDuVenin('difficile')).toEqual([{ op: 'condition', id: { id: 'empoisonne' }, difficulty: 'difficile' }]);
    expect(opsDuVenin()).toEqual([{ op: 'condition', id: { id: 'empoisonne' } }]);
  });
  it('le Test qui élimine Empoisonné prend la Difficulté que l’État porte', () => {
    const difficulteDuTest = (c: Combatant) => effectSourcesOf(c, objetDuTest, undefined, cat).find((s) => s.key === 'cond:empoisonne')!.effects
      .map((e) => e.flow).find((f): f is Extract<Flow, { kind: 'test' }> => f.kind === 'test')!.test.difficulty;
    expect(difficulteDuTest(mk({ conditions: [{ id: 'empoisonne', value: 1, pionsLies: [{ rang: 1, difficulty: 'tresDifficile' }] }] }))).toBe('tresDifficile');
    const sansDifficulte = mk({ conditions: [{ id: 'empoisonne', value: 1 }] });
    const auteur = entreeDe('etats', 'empoisonne', cat)!.effects!.map((e) => e.flow).find((f) => f.kind === 'test')!.test.difficulty;
    expect(difficulteDuTest(sansDifficulte)).toBe(auteur);
  });
});
