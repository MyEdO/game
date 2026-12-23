/**
 * Ciblage d'un effet déclenché (`ciblesDeLEffet`, par sa couture publique `applyTriggeredEffects`) : rayon en Formule, filtre
 * `parmi`, tirage `auHasard`, leurs dés à la porte de la cascade ; et Condition `maladresse` dans la branche d'un Test de combat, jeté en ligne ou par
 * l'étape de cascade d'un porteur qu'un siège tient. LDB 12 l.127
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { parserSousCatalogue } from '../data/schemas/catalogue/references';
import { triggeredEffectSchema } from '../data/schemas/grammaire/mecanique';
import { createHero } from '../engine/character';
import { blessuresDeBase, blessuresSurLeProfil } from '../engine/combattantDeTest.testkit';
import { makeRNG } from '../engine/dice';
import { aucunDe } from '../engine/dice.testkit';
import { elanFixe } from '../engine/elan.testkit';
import type { TriggeredEffect } from '../engine/flowCore';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { cibleBrute, evaluateTest, jetPose } from '../engine/tests';
import type { Combatant } from '../engine/types';
import { testScene } from '../scenes/test-fixture';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { battleRng, seedBattleRng } from './battleRng';
import { avanceEtapeCascade, draineCascade, draineEtapes } from './cascade.testkit';
import { onLabel } from './codex/triggerLabels';
import { applyTriggeredTestBranch } from './combat/triggeredTest';
import { issueDeMarge, issueDeTest } from '../engine/issueDeTest';
import type { CascadeStep } from './pendings';
import { chargerLaSave, snapshotSave } from './persistance/save';
import { applyTriggeredEffects } from './triggeredEffects';

type Ciblage = TriggeredEffect['on'];
const perte = (amount: number) => ({ kind: 'effet', effet: { type: 'ops', ops: [{ op: 'wounds', amount, ignoreTB: true, ignoreAP: true }] } }) as TriggeredEffect['flow'];
const blesse = (on: Ciblage): TriggeredEffect => ({ trigger: 'onMiscast', on, flow: perte(1) });

const creature = (id: string, x: number, traits: string[] = []): Combatant => (blessuresSurLeProfil({
  id, label: id, kind: 'ennemi', pos: { x, y: 0 }, porteurDeFiche: { ref: id }, traits: traits.map((t) => ({ id: t })),
  characteristics: { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 30, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 },
  wounds: blessuresDeBase(20), advantage: elanFixe(0), conditions: [], skills: [], talents: [], weapons: [], items: [],
  armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 },
}) as unknown as Combatant);

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

const joueur = (x: number): Combatant => ({ ...createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'Porteur', id: 'porteur', seed: 7 }), pos: { x, y: 0 } });

/** Une bataille du banc où `porteur` et `autres` se tiennent seuls, à 1 m par case, sans séquence ouverte. */
function arene(porteur: Combatant, autres: Combatant[]): void {
  banc.setState({ party: [joueur(0)] });
  banc.getState().lancerLaScene(testScene());
  banc.getState().lancerLeCombat('enc-mutants');
  banc.getState().fenetreValider('debutDuRound');
  banc.abandonner();
  const { battle, scene } = banc.getState();
  banc.setState({
    scene: { ...scene!, metresPerTile: 1 }, battle: { ...battle!, combatants: [porteur, ...autres], log: [] },
    pendingCascade: null, suspendedCascades: [], pendingLogQueue: [],
  });
}
const blesses = (): string[] => banc.getState().battle!.combatants.filter((c) => c.wounds.current < c.wounds.max).map((c) => c.id);
const etapes = (): CascadeStep[] => banc.getState().pendingCascade?.participants ?? [];
const montre = () => etapes().map((e) => [e.kind, e.label, e.de?.spec.sides, e.de?.unite]);
const dejouer = (effet: TriggeredEffect, ctx: Partial<Parameters<typeof applyTriggeredEffects>[4]> = {}) => {
  const porteur = banc.getState().battle!.combatants[0];
  return applyTriggeredEffects(banc.getState, porteur, [effet], effet.trigger, { rng: battleRng(), set: banc.setState, ...ctx });
};
/** Pose `valeur` sur le dé de l'étape courante, et la valide. */
const pose = (valeur: number): void => { expect(avanceEtapeCascade(banc.getState, () => valeur)).toBe('ciblesDeLEffet'); };
const enLigne = (n: number): Combatant[] => Array.from({ length: n }, (_, i) => creature(`a${i + 1}`, i + 1));
const designes = (): string[] => banc.getState().battle!.log.flatMap(({ entree }) =>
  (entree.sorte === 'fait' && entree.fait.genre === 'designation' && entree.fait.designe.quoi === 'personne' ? [entree.fait.designe.personne.nom] : []));

const D10 = { dice: { n: 1, sides: 10 } };
const NON_JOUEUR = { kind: 'not', of: { kind: 'personnageJoueur', who: 'target' } } as const;
const DEMONIAQUE = { kind: 'has', who: 'target', what: 'trait', ref: { id: 'demoniaque' } } as const;

describe('rayon en Formule', () => {
  it('1d10 posé à 4 : 4 m touchés, 5 m non, un seul dé, que l’étape montre en mètres ; rien avant sa chute', () => {
    arene(joueur(0), enLigne(5));
    dejouer({ ...blesse({ near: 'soi', radiusMeters: D10 }), source: { kind: 'trait', id: 'demoniaque' } });
    expect(montre()).toEqual([['ciblesDeLEffet', 'Démoniaque — les cibles à ≤ 1d10 m de soi', 10, 'm']]);
    expect(blesses()).toEqual([]);
    pose(4);
    expect(blesses()).toEqual(['a1', 'a2', 'a3', 'a4']);
    expect(etapes()).toEqual([]);
  });

  it('un rayon composé se calcule sur le dé posé, avec le contexte de l’événement', () => {
    arene(joueur(0), enLigne(8));
    dejouer({ ...blesse({ near: 'soi', radiusMeters: { sum: [{ sl: true }, { indiceOf: true }, D10] } }), trigger: 'onHit' }, { issue: issueDeMarge(2), indice: 1 });
    pose(3);
    expect(blesses()).toEqual(['a1', 'a2', 'a3', 'a4', 'a5', 'a6']);
  });

  it.each([[3, ['a1', 'a2', 'a3']], [{ bonusOf: 'force' } as const, ['a1', 'a2', 'a3']]])('%j se lit sur le porteur, sans dé ni étape', (radiusMeters, attendus) => {
    arene(creature('porteur', 0), enLigne(4));
    dejouer(blesse({ near: 'soi', radiusMeters }), { rng: aucunDe });
    expect([blesses(), etapes()]).toEqual([attendus, []]);
  });

  it('un effet filtré par l’événement se joue après son dé, autour de la victime', () => {
    arene(joueur(0), enLigne(6));
    const victim = banc.getState().battle!.combatants[5];
    const effet: TriggeredEffect = { ...blesse({ near: 'victime', radiusMeters: D10 }), trigger: 'onHit', attackType: 'melee' };
    dejouer(effet, { victim, attackType: 'distance' });
    expect(etapes()).toEqual([]);
    dejouer(effet, { victim, attackType: 'melee' });
    pose(2);
    expect(blesses()).toEqual(['a3', 'a4', 'a6']);
  });

  it('sans store où ouvrir le dé, l’effet lève', () => {
    arene(joueur(0), enLigne(1));
    expect(() => dejouer(blesse({ near: 'soi', radiusMeters: D10 }), { set: undefined })).toThrow(/dé du ciblage/);
  });
});

describe('`parmi` et `auHasard`', () => {
  const auHasard = (reste: object = {}) => blesse({ near: 'soi', radiusMeters: 5, auHasard: true, ...reste } as Ciblage);

  it.each([1, 2, 3])('dé posé à %i : la créature qui lui répond est touchée, elle seule, et nommée', (face) => {
    arene(joueur(0), enLigne(3));
    dejouer(auHasard());
    expect(montre()).toEqual([['ciblesDeLEffet', 'Effet — une cible au hasard : 1 a1, 2 a2, 3 a3', 3, undefined]]);
    pose(face);
    expect([blesses(), designes()]).toEqual([[`a${face}`], [`a${face}`]]);
  });

  it('un seul admissible parmi trois est désigné sans dé', () => {
    arene(joueur(0), [creature('a1', 1), creature('a2', 2, ['demoniaque']), creature('a3', 3)]);
    const lignes = dejouer(auHasard({ parmi: DEMONIAQUE }));
    expect([etapes(), blesses()]).toEqual([[], ['a2']]);
    expect(lignes[0]).toMatchObject({ sorte: 'fait', fait: { genre: 'designation', designe: { personne: { nom: 'a2' } } } });
  });

  it('aucun admissible : ni étape, ni effet, ni erreur', () => {
    arene(creature('porteur', 0), enLigne(1));
    expect(dejouer(auHasard({ parmi: { kind: 'personnageJoueur', who: 'target' } }), { rng: aucunDe })).toEqual([]);
    expect([etapes(), blesses()]).toEqual([[], []]);
  });

  it('rayon puis cible : deux dés, la cible départagée parmi celles du rayon tombé', () => {
    arene(joueur(0), enLigne(5));
    dejouer(auHasard({ radiusMeters: D10 }));
    pose(3);
    expect([etapes()[banc.getState().pendingCascade!.cursor].de!.spec.sides, blesses()]).toEqual([3, []]);
    pose(2);
    expect([blesses(), etapes()]).toEqual([['a2'], []]);
  });

  it('rayon tombé sans candidat : la séquence se ferme sans second dé', () => {
    arene(joueur(0), [creature('a5', 5)]);
    dejouer(auHasard({ radiusMeters: D10 }));
    pose(1);
    expect([blesses(), etapes()]).toEqual([[], []]);
  });

  it('`personnageJoueur` : un héros l’est, même passé à l’adversaire ; une créature alliée non', () => {
    const heros = { ...joueur(1), id: 'heros', kind: 'ennemi' as const };
    arene(creature('porteur', 0), [heros, { ...creature('allie', 2), kind: 'heros' as const }]);
    dejouer(auHasard({ parmi: NON_JOUEUR }), { rng: aucunDe });
    expect(blesses()).toEqual(['allie']);
  });
});

describe('porteur que personne ne tient, partie rechargée', () => {
  const effet = blesse({ near: 'soi', radiusMeters: { sum: [2, D10] }, auHasard: true });

  it('un ennemi : ses dés tombent d’office, au journal, les mêmes à la même graine', () => {
    const partie = (graine: number) => {
      arene(creature('porteur', 0), [...enLigne(6), { ...joueur(7), id: 'temoin' }]);
      seedBattleRng(graine);
      dejouer({ ...effet, on: { ...(effet.on as object), parmi: NON_JOUEUR } as Ciblage });
      draineEtapes(banc.getState, 9, () => null);
      const traces = banc.getState().battle!.log.flatMap(({ entree }) => (entree.sorte === 'de' ? [[entree.libelle, entree.total]] : []));
      return { des: traces, blesses: blesses(), designes: designes() };
    };
    const premiere = partie(5);
    expect(premiere.des).toEqual([
      [expect.stringContaining('Effet — une cible au hasard à ≤ 2 + 1d10 m de soi'), expect.any(Number)],
      [expect.stringMatching(/^Effet — une cible au hasard : 1 a1, 2 a2/), expect.any(Number)],
    ]);
    expect(premiere.blesses).toHaveLength(1);
    expect(premiere.designes).toEqual(premiere.blesses);
    expect(partie(5)).toEqual(premiere);
    expect(new Set(Array.from({ length: 12 }, (_, g) => partie(g + 1).blesses[0])).size).toBeGreaterThan(1);
  });

  it.each([1, 2])('sauvegardée au dé %i, la partie rechargée joue le même effet', (rang) => {
    arene(joueur(0), enLigne(6));
    dejouer(effet);
    if (rang === 2) pose(3);
    banc.setState(chargerLaSave(JSON.parse(JSON.stringify(snapshotSave(banc.getState(), 'x')))).etat);
    if (rang === 1) pose(3);
    expect(etapes()[banc.getState().pendingCascade!.cursor].de!.spec.sides).toBe(5);
    pose(4);
    expect([blesses(), designes()]).toEqual([['a4'], ['a4']]);
    expect(draineCascade(banc.getState)).toEqual([]);
  });
});

describe('schéma', () => {
  const fautes = (trigger: string, on: unknown) => (parserSousCatalogue(triggeredEffectSchema, { trigger, on, flow: perte(1) }, catalogueDuProcessus()).error?.issues ?? []).map((i) => i.path.join('.'));

  it('refuse un dé et `auHasard` à `onRoundEnd`, les admet ailleurs', () => {
    expect(fautes('onRoundEnd', { near: 'soi', radiusMeters: { sum: [1, D10] } })).toEqual(['on.radiusMeters']);
    expect(fautes('onRoundEnd', { near: 'soi', radiusMeters: 2, auHasard: true })).toEqual(['on.auHasard']);
    expect(fautes('onRoundEnd', { near: 'soi', radiusMeters: { bonusOf: 'force' }, parmi: NON_JOUEUR })).toEqual([]);
    expect(fautes('onMiscast', { near: 'soi', radiusMeters: D10, parmi: NON_JOUEUR, auHasard: true })).toEqual([]);
  });

  it.each([{ tire: 'n' }, { surLaCible: { bonusOf: 'force' } }, { sl: 'incantation' }])('refuse au rayon %j, que le déclenchement ne sait pas valoriser', (terme) => {
    expect(fautes('onMiscast', { near: 'soi', radiusMeters: { sum: [D10, { times: { of: terme, factor: 2 } }] } })).toEqual(['on.radiusMeters']);
  });

  it('refuse un ciblage à dé là où rien ne peut l’attendre : déclencheur hors combat, attaque gratuite', () => {
    const aDe = { near: 'soi', radiusMeters: D10, auHasard: true };
    for (const trigger of ['onWake', 'onOwnTestFailed']) expect(fautes(trigger, aDe)).toEqual(['on.radiusMeters', 'on.auHasard']);
    expect(fautes('onHorloge', aDe)).toEqual(['tousLes', 'on.radiusMeters', 'on.auHasard']);
    expect(fautes('onOwnTestFailed', { near: 'soi', radiusMeters: { sl: true } })).toEqual([]);
    const gratuite = (on: unknown) => (parserSousCatalogue(triggeredEffectSchema, { trigger: 'onHit', on, flow: { kind: 'effet', effet: { type: 'ops', ops: [{ op: 'grantFreeAttack', weapon: 'held', when: 'immediate' }] } } }, catalogueDuProcessus()).error?.issues ?? []).map((i) => i.path.join('.'));
    expect(gratuite(aDe)).toEqual(['on.radiusMeters', 'on.auHasard']);
    expect(gratuite('soi')).toEqual([]);
  });

  it('refuse un filtre que la vue d’un acteur ne porte pas', () => {
    expect(fautes('onMiscast', { near: 'soi', radiusMeters: 2, parmi: { kind: 'maladresse' } })).toEqual(['on.parmi']);
  });
});

describe('Codex', () => {
  it('dit le rayon tiré, le tirage et le filtre', () => {
    const cat = catalogueDuProcessus();
    expect(onLabel({ near: 'soi', radiusMeters: D10, parmi: NON_JOUEUR, auHasard: true }, cat)).toBe('une cible au hasard à ≤ 1d10 m de soi, si la cible n’est pas un personnage joueur');
    expect(onLabel({ near: 'victime', radiusMeters: 2 }, cat)).toBe('les cibles à ≤ 2 m de la victime');
  });
});

describe('`maladresse` dans la branche d’un Test de combat', () => {
  function enCombat(): { H: Combatant; E: Combatant } {
    const hero = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'H', seed: 1 });
    banc.setState({ party: [hero] });
    banc.getState().lancerLaScene(testScene());
    banc.getState().lancerLeCombat('enc-mutants');
    banc.getState().fenetreValider('debutDuRound');
    banc.abandonner();
    const b = banc.getState().battle!;
    const [H, E] = (['heros', 'ennemi'] as const).map((kind) => b.combatants.find((c) => c.kind === kind)!);
    for (const c of [H, E]) {
      c.wounds = blessuresDeBase(200, 200, c);
      c.characteristics['force-mentale'] = 30;
    }
    banc.setState({ battle: { ...b }, pendingCascade: null, suspendedCascades: [] });
    return { H, E };
  }

  const branche = { kind: 'si', condition: { kind: 'maladresse' }, alors: perte(50), sinon: perte(1) } as TriggeredEffect['flow'];
  const eff = { trigger: 'onMiscast', on: 'soi', source: { kind: 'trait', id: 'demoniaque' }, flow: { kind: 'test', test: { characteristic: 'force-mentale', difficulty: 'intermediaire', label: 'sonde' }, reussite: { kind: 'sequence', etapes: [] }, echec: branche } } as TriggeredEffect;
  const joue = (c: Combatant) => applyTriggeredEffects(banc.getState, c, [eff], 'onMiscast', { rng: battleRng(), set: banc.setState });
  const pbDe = (id: string) => banc.getState().battle!.combatants.find((c) => c.id === id)!.wounds.current;
  /** La première graine dont le d100 suivant est `d100`. */
  const graineDu = (d100: number): number => { let s = 1; while (makeRNG(s).int(1, 100) !== d100) s++; return s; };

  it.each([[77, 50], [78, 1]])('PNJ, jet en ligne à %i : %i Blessures', (d100, attendu) => {
    const { E } = enCombat();
    const avant = pbDe(E.id);
    seedBattleRng(graineDu(d100));
    joue(E);
    expect(avant - pbDe(E.id)).toBe(attendu);
  });

  it.each([[77, 50], [78, 1]])('porteur tenu par un siège, étape de cascade à %i : %i Blessures', (d100, attendu) => {
    const { H } = enCombat();
    const avant = pbDe(H.id);
    joue(H);
    expect(banc.getState().pendingCascade?.participants.map((s) => s.kind)).toEqual(['testDeclenche']);
    expect(pbDe(H.id)).toBe(avant);
    avanceEtapeCascade(banc.getState, () => d100);
    expect(avant - pbDe(H.id)).toBe(attendu);
  });

  it('un d100 réussi sur un double n’est pas une Maladresse, même quand l’opposition ou le DR exigé fait échouer le Test', () => {
    const { E } = enCombat();
    const avant = pbDe(E.id);
    const jet = jetPose(evaluateTest(22, cibleBrute({ roll: 22, target: 50 })));
    applyTriggeredTestBranch(E, issueDeTest(jet, { requis: 99 }, banc.getState().catalogue), { onSuccess: perte(0), onFail: branche }, { get: banc.getState, set: banc.setState });
    expect(avant - pbDe(E.id)).toBe(1);
  });
});
