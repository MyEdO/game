/**
 * FLOW — modèle + évaluation pure des Conditions (source unique, remplace condMet/temporalConditionMet)
 * + aplatissage des branches `si`/`sequence`/`effet`. L'exécution interactive (`test`) est testée via le store.
 */
import { idsDeTest } from '../../engine/idsDeTest.testkit';
import { describe, it, expect } from 'vitest';
import type { Effect, Flow } from '../../data/schemas/defs-scenes/effets';
import { flowFromEffects } from './flow';
import { evalCondition, type ConditionCtx, type FaitsDuLieu } from '../../engine/conditionsDuFlux';
import { flattenFlow, flowHasTest, EMPTY_FLOW, conditionCtx, type Condition } from '../../engine/flowCore';
import { createHero } from '../../engine/character';
import { combattantDeTest } from '../../engine/combattantDeTest.testkit';
import type { Combatant } from '../../engine/types';

const REIK = 'humains-reiklander';

// 14h00 = 14*60 minutes depuis minuit ; toDate utilise des minutes depuis l'époque, mais l'heure-du-jour
// est ce qui compte pour `time`. On prend un gameTime dont l'heure-du-jour est connue.
const at = (hour: number, minute = 0) => hour * 60 + minute; // minutes depuis minuit (jour 0)

describe('evalCondition — algèbre close (flags/time/all/any/not)', () => {
  const ctx = { flags: { a: true, b: false }, gameTime: at(14) };
  it('always', () => expect(evalCondition({ kind: 'always' }, ctx)).toBe(true));
  it('flag : ET avec négation (sémantique condMet)', () => {
    expect(evalCondition({ kind: 'flag', expr: 'a' }, ctx)).toBe(true);
    expect(evalCondition({ kind: 'flag', expr: '!b' }, ctx)).toBe(true);
    expect(evalCondition({ kind: 'flag', expr: 'a,!b' }, ctx)).toBe(true);
    expect(evalCondition({ kind: 'flag', expr: 'a,b' }, ctx)).toBe(false);
  });
  it('time : fenêtre horaire (before exclusif)', () => {
    expect(evalCondition({ kind: 'time', window: { afterHour: 12 } }, ctx)).toBe(true);
    expect(evalCondition({ kind: 'time', window: { afterHour: 18 } }, ctx)).toBe(false);
    expect(evalCondition({ kind: 'time', window: { beforeHour: 14 } }, ctx)).toBe(false); // 14h exclu
    expect(evalCondition({ kind: 'time', window: { afterHour: 8, beforeHour: 18 } }, ctx)).toBe(true);
  });
  it('all/any/not composent', () => {
    const day: Condition = { kind: 'time', window: { afterHour: 6, beforeHour: 20 } };
    expect(evalCondition({ kind: 'all', of: [{ kind: 'flag', expr: 'a' }, day] }, ctx)).toBe(true);
    expect(evalCondition({ kind: 'all', of: [{ kind: 'flag', expr: 'b' }, day] }, ctx)).toBe(false);
    expect(evalCondition({ kind: 'any', of: [{ kind: 'flag', expr: 'b' }, day] }, ctx)).toBe(true);
    expect(evalCondition({ kind: 'not', of: { kind: 'flag', expr: 'b' } }, ctx)).toBe(true);
  });
});

/** Un groupe dont chaque membre ne dit que ce que la Condition jugée en lit. */
const groupe = (...membres: object[]): Combatant[] => membres.map((m, i) => combattantDeTest({ id: `h${i}`, label: `h${i}`, camp: 'groupe', ...m }));

describe('evalCondition — état VIVANT du groupe (hasItem / money / partyDead)', () => {
  const base = { flags: {}, gameTime: 0 };
  it('hasItem compte les objets du catalogue et de campagne par leur identifiant', () => {
    const party = groupe(
      { items: [{ label: 'corde', trappingId: undefined }, { label: 'Corde usée', trappingId: 'corde' }] },
      { items: [{ label: 'Amulette', trappingId: 'talisman-de-campagne' }, { label: 'Talisman', trappingId: 'talisman-de-campagne' }] },
    );
    const possede = (id: string, count?: number): Condition => ({ kind: 'hasItem', objet: { id }, count });
    expect(evalCondition(possede('corde'), { ...base, party })).toBe(true);
    expect(evalCondition(possede('corde', 2), { ...base, party })).toBe(false);
    expect(evalCondition(possede('corde'), { ...base, party: groupe({ items: [party[0].items![0]] }) })).toBe(false);
    expect(evalCondition(possede('talisman-de-campagne', 2), { ...base, party })).toBe(true);
    expect(evalCondition(possede('talisman-de-campagne', 3), { ...base, party })).toBe(false);
    expect(evalCondition(possede('corde', 0), base)).toBe(false);
  });
  it('money : bourse comparée en sous de cuivre (1 CO = 240 sc, 1 pistole = 12 sc)', () => {
    const ctx = { ...base, money: { gold: 1, silver: 2, brass: 0 } }; // 264 sb
    expect(evalCondition({ kind: 'money', atLeast: { gold: 1 } }, ctx)).toBe(true);
    expect(evalCondition({ kind: 'money', atLeast: { silver: 22 } }, ctx)).toBe(true); // 264 sb
    expect(evalCondition({ kind: 'money', atLeast: { silver: 23 } }, ctx)).toBe(false); // 276 sb
    expect(evalCondition({ kind: 'money', atLeast: { gold: 1 } }, base)).toBe(false); // pas de bourse → false
  });
  it('partyDead : any (un mort) vs all (tous morts)', () => {
    const oneDead = groupe({ dead: true }, { dead: false });
    const allDead = groupe({ dead: true }, { dead: true });
    expect(evalCondition({ kind: 'partyDead', who: 'any' }, { ...base, party: oneDead })).toBe(true);
    expect(evalCondition({ kind: 'partyDead', who: 'all' }, { ...base, party: oneDead })).toBe(false);
    expect(evalCondition({ kind: 'partyDead', who: 'all' }, { ...base, party: allDead })).toBe(true);
    expect(evalCondition({ kind: 'partyDead', who: 'any' }, base)).toBe(false); // pas de groupe → false
  });
});

describe('evalCondition — géométrie d’arène + capacités (récupération du Brisé, LDB 16)', () => {
  const base = { flags: {}, gameTime: 0 };
  const sur = (faits: Partial<FaitsDuLieu>): ConditionCtx => ({ ...base, faitsDuLieu: () => faits as FaitsDuLieu });
  it('hiddenFromFoes / engaged / foeInLoS : les faits du lieu de la cible, faux sans cible', () => {
    for (const kind of ['hiddenFromFoes', 'engaged', 'foeInLoS'] as const) {
      expect([true, false].map((v) => evalCondition({ kind }, sur({ [kind]: v }))), kind).toEqual([true, false]);
      expect(evalCondition({ kind }, { ...base, faitsDuLieu: () => undefined }), kind).toBe(false);
    }
  });
  it('nearestFoe : +∞ si aucun adversaire', () => {
    expect([2, 5, Infinity].map((nearestFoeDist) => evalCondition({ kind: 'nearestFoe', op: '<=', value: 3 }, sur({ nearestFoeDist })))).toEqual([true, false, false]);
  });
  it('un contexte sans les faits du lieu LÈVE, la Condition nommée, sous une négation aussi', () => {
    const lues = [{ kind: 'hiddenFromFoes' }, { kind: 'engaged' }, { kind: 'foeInLoS' }, { kind: 'enEspaceClos' }, { kind: 'nearestFoe', op: '<=', value: 3 }, { kind: 'pleinAir' }, { kind: 'seul' },
      { kind: 'eclairage', who: 'target', est: ['noir'] }, { kind: 'terrain', who: 'target', est: ['eau'] }, { kind: 'milieu', est: ['marais'] }, { kind: 'astreVisible', astre: { id: 'soleil' } }] as Condition[];
    for (const cond of lues) expect(() => evalCondition({ kind: 'not', of: cond }, base), cond.kind).toThrow(`Condition « ${cond.kind} » : aucun fait du lieu`);
  });
  it('capability : niveau d’une CombatFeature de l’acteur (Cœur vaillant)', () => {
    const av = { id: 'c', woundsCurrent: 10, woundsMax: 10, size: 3, cranDeTaille: 3, advantage: 0, camp: 'groupe' as const, groups: [], talents: [], traits: [], conditions: {}, chars: {} as Record<string, number>, capabilities: { braveheart: 1 } };
    expect(evalCondition({ kind: 'capability', who: 'target', id: 'braveheart' }, { ...base, target: av })).toBe(true); // défaut >= 1
    expect(evalCondition({ kind: 'capability', who: 'target', id: 'braveheart', op: '>=', value: 2 }, { ...base, target: av })).toBe(false);
    expect(evalCondition({ kind: 'capability', who: 'target', id: 'slayer' }, { ...base, target: av })).toBe(false); // capacité absente → 0
    expect(evalCondition({ kind: 'capability', who: 'target', id: 'braveheart' }, base)).toBe(false); // acteur absent → false
  });
});

describe('evalCondition — Conditions PARTY-level (#711 : skill/career/species/status)', () => {
  const base = { flags: {}, gameTime: 0 };
  it('skill : any (un héros possède) vs all (tous), seuil d’avances', () => {
    const party = groupe({ skills: [{ id: 'dresser', advances: 2 }] }, { skills: [{ id: 'baratin', advances: 1 }] });
    expect(evalCondition({ kind: 'skill', id: 'dresser' }, { ...base, party })).toBe(true); // any, sans seuil = possession
    expect(evalCondition({ kind: 'skill', id: 'dresser', who: 'all' }, { ...base, party })).toBe(false); // le 2e héros ne l’a pas
    expect(evalCondition({ kind: 'skill', id: 'dresser', advances: 2 }, { ...base, party })).toBe(true); // seuil atteint
    expect(evalCondition({ kind: 'skill', id: 'dresser', advances: 3 }, { ...base, party })).toBe(false); // seuil non atteint
    expect(evalCondition({ kind: 'skill', id: 'inconnue' }, { ...base, party })).toBe(false); // personne ne l’a
    expect(evalCondition({ kind: 'skill', id: 'dresser' }, base)).toBe(false); // pas de groupe → false
  });
  it('skill : spec distingue les instances (Métier (Serrurier) ≠ Métier (Brasseur))', () => {
    const party = groupe({ skills: [{ id: 'metier', spec: 'serrurier', advances: 1 }] });
    expect(evalCondition({ kind: 'skill', id: 'metier', spec: 'serrurier' }, { ...base, party })).toBe(true);
    expect(evalCondition({ kind: 'skill', id: 'metier', spec: 'brasseur' }, { ...base, party })).toBe(false);
  });
  it('career : match par id, any/all', () => {
    const party = groupe({ career: 'soldat' }, { career: 'artisan' });
    expect(evalCondition({ kind: 'career', id: 'soldat' }, { ...base, party })).toBe(true);
    expect(evalCondition({ kind: 'career', id: 'soldat', who: 'all' }, { ...base, party })).toBe(false);
    expect(evalCondition({ kind: 'career', id: 'soldat', who: 'all' }, { ...base, party: groupe({ career: 'soldat' }, { career: 'soldat' }) })).toBe(true);
    expect(evalCondition({ kind: 'career', id: 'inconnue' }, { ...base, party })).toBe(false);
  });
  it('species : match par id, any/all', () => {
    const party = groupe({ species: REIK }, { species: 'nains' });
    expect(evalCondition({ kind: 'species', id: REIK }, { ...base, party })).toBe(true);
    expect(evalCondition({ kind: 'species', id: REIK, who: 'all' }, { ...base, party })).toBe(false);
    expect(evalCondition({ kind: 'species', id: 'nains', who: 'all' }, { ...base, party: groupe({ species: 'nains' }, { species: 'nains' }) })).toBe(true);
  });
  it('status : dérivé d’un VRAI Combatant (createHero) — carrière/niveau réels', () => {
    const hero = createHero({ idNeuf: idsDeTest, speciesId: REIK, careerId: 'soldat', label: 'T', seed: 3 }); // niveau 1 → « Argent 1 »
    const party = [hero];
    expect(evalCondition({ kind: 'status', atLeast: { tier: 'bronze', standing: 1 } }, { ...base, party })).toBe(true); // Échelon supérieur
    expect(evalCondition({ kind: 'status', atLeast: { tier: 'argent', standing: 1 } }, { ...base, party })).toBe(true); // seuil atteint pile
    expect(evalCondition({ kind: 'status', atLeast: { tier: 'argent', standing: 5 } }, { ...base, party })).toBe(false); // même Échelon, Standing insuffisant
    expect(evalCondition({ kind: 'status', atLeast: { tier: 'or', standing: 1 } }, { ...base, party })).toBe(false); // Échelon insuffisant
  });
  it('un `when` de dialogue simulé (`conditionCtx`) lit le chemin PARTY-level hors combat', () => {
    const party = groupe({ skills: [{ id: 'dresser', advances: 1 }], career: 'soldat', species: REIK });
    const ctx = conditionCtx({ flags: {}, gameTime: 0, party, money: { gold: 0 } });
    expect(evalCondition({ kind: 'all', of: [{ kind: 'skill', id: 'dresser' }, { kind: 'career', id: 'soldat' }] }, ctx)).toBe(true);
    expect(evalCondition({ kind: 'skill', id: 'dresser', advances: 5 }, ctx)).toBe(false);
  });
  it('matchParty : `all` sur groupe VIDE → false ; un membre TOMBÉ (dead) est exclu du gating', () => {
    // `all` sur aucun membre vivant : jamais vacuously-true (un choix « tout le groupe » ne s'affiche pas sans personne).
    expect(evalCondition({ kind: 'career', id: 'soldat', who: 'all' }, { ...base, party: [] })).toBe(false);
    // Le seul héros qui a la compétence est TOMBÉ → `any` faux (un mort ne prête pas sa compétence).
    const avecMort = groupe({ dead: true, skills: [{ id: 'dresser', advances: 2 }] }, { skills: [{ id: 'baratin', advances: 1 }] });
    expect(evalCondition({ kind: 'skill', id: 'dresser' }, { ...base, party: avecMort })).toBe(false);
    // `all` ignore le mort : si TOUS les VIVANTS matchent → vrai (le mort ne bloque pas).
    const unMortUnVivantSoldat = groupe({ dead: true, career: 'artisan' }, { career: 'soldat' });
    expect(evalCondition({ kind: 'career', id: 'soldat', who: 'all' }, { ...base, party: unMortUnVivantSoldat })).toBe(true);
  });
});

// EDO 16 l.17 (le sosie : une RÉFÉRENCE à un héros) ; EDO 09 l.163 (l'issue de Phillipe : un ÉNUMÉRÉ).
describe('evalCondition — états de campagne (#2539 : Condition `etat`, sélecteur `who: {etat}`)', () => {
  const [sosie, autre] = groupe({ id: 'h-sosie', species: REIK, career: 'soldat', skills: [{ id: 'calme', advances: 5 }] }, { id: 'h-autre', species: 'nains', career: 'artisan' });
  const ctx = (etats: Record<string, string>, party: Combatant[] = [sosie, autre]) =>
    conditionCtx({ flags: {}, gameTime: 0, party, etats });

  it('`etat` sans valeur : défini / non défini', () => {
    expect(evalCondition({ kind: 'etat', etat: 'campagne-sosie-heros' }, ctx({ 'campagne-sosie-heros': 'h-sosie' }))).toBe(true);
    expect(evalCondition({ kind: 'etat', etat: 'campagne-sosie-heros' }, ctx({}))).toBe(false);
  });

  it('`etat` avec `value` sur l’énuméré : la valeur posée seule', () => {
    const c = ctx({ 'issue-enumeree': 'condamne' });
    expect(evalCondition({ kind: 'etat', etat: 'issue-enumeree', value: 'condamne' }, c)).toBe(true);
    expect(evalCondition({ kind: 'etat', etat: 'issue-enumeree', value: 'relache' }, c)).toBe(false);
    expect(evalCondition({ kind: 'etat', etat: 'issue-enumeree', value: 'condamne' }, ctx({}))).toBe(false);
  });

  it('`who: {etat}` sélectionne le SEUL héros désigné (species / status)', () => {
    const c = ctx({ 'campagne-sosie-heros': 'h-sosie' });
    const designe = { etat: 'campagne-sosie-heros' };
    expect(evalCondition({ kind: 'species', id: REIK, who: designe }, c)).toBe(true);
    expect(evalCondition({ kind: 'species', id: 'nains', who: designe }, c)).toBe(false); // l'autre héros ne compte pas
    const hero = { ...createHero({ idNeuf: idsDeTest, speciesId: REIK, careerId: 'soldat', label: 'S', seed: 3 }), id: 'h-sosie' };
    expect(evalCondition({ kind: 'status', atLeast: { tier: 'argent', standing: 1 }, who: designe }, ctx({ 'campagne-sosie-heros': 'h-sosie' }, [hero]))).toBe(true);
    expect(evalCondition({ kind: 'status', atLeast: { tier: 'or', standing: 1 }, who: designe }, ctx({ 'campagne-sosie-heros': 'h-sosie' }, [hero]))).toBe(false);
  });

  it('`partyDead {who: {etat}}` : vrai quand le sosie est mort, faux quand un AUTRE l’est', () => {
    const designe = { kind: 'partyDead', who: { etat: 'campagne-sosie-heros' } } as const;
    expect(evalCondition(designe, ctx({ 'campagne-sosie-heros': 'h-sosie' }, [{ ...sosie, dead: true }, autre]))).toBe(true);
    expect(evalCondition(designe, ctx({ 'campagne-sosie-heros': 'h-sosie' }, [sosie, { ...autre, dead: true }]))).toBe(false);
  });

  it('référence NON désignée : tout prédicat sélectionné est faux', () => {
    const designe = { etat: 'campagne-sosie-heros' };
    expect(evalCondition({ kind: 'species', id: REIK, who: designe }, ctx({}))).toBe(false);
    expect(evalCondition({ kind: 'partyDead', who: designe }, ctx({}, [{ ...sosie, dead: true }]))).toBe(false);
    expect(evalCondition({ kind: 'skill', id: 'calme', who: designe }, ctx({ 'campagne-sosie-heros': 'h-absent' }))).toBe(false);
  });
});

describe('flowFromEffects / flattenFlow — séquence + branches if résolues', () => {
  const fx = (flag: string): Effect => ({ type: 'setFlag', flag });
  it('flowFromEffects enveloppe une liste en seq de do', () => {
    const f = flowFromEffects([fx('x'), fx('y')]);
    expect(f).toEqual({ kind: 'sequence', etapes: [{ kind: 'effet', effet: fx('x') }, { kind: 'effet', effet: fx('y') }] });
  });
  it('flattenFlow aplatit seq/do', () => {
    expect(flattenFlow(flowFromEffects([fx('x'), fx('y')]), { flags: {}, gameTime: 0 })).toEqual([fx('x'), fx('y')]);
  });
  it('flattenFlow résout les branches if contre le contexte', () => {
    const flow: Flow = {
      kind: 'sequence',
      etapes: [
        { kind: 'effet', effet: fx('start') },
        { kind: 'si', condition: { kind: 'flag', expr: 'béni' }, alors: { kind: 'effet', effet: fx('heal') }, sinon: { kind: 'effet', effet: fx('curse') } },
      ],
    };
    expect(flattenFlow(flow, { flags: { 'béni': true }, gameTime: 0 })).toEqual([fx('start'), fx('heal')]);
    expect(flattenFlow(flow, { flags: {}, gameTime: 0 })).toEqual([fx('start'), fx('curse')]);
  });
  it('if sans else et condition fausse → rien', () => {
    const flow: Flow = { kind: 'si', condition: { kind: 'flag', expr: 'never' }, alors: { kind: 'effet', effet: fx('x') } };
    expect(flattenFlow(flow, { flags: {}, gameTime: 0 })).toEqual([]);
  });
  it('EMPTY_FLOW est neutre', () => {
    expect(flattenFlow(EMPTY_FLOW, { flags: {}, gameTime: 0 })).toEqual([]);
  });
});

describe('flowHasTest / flattenFlow refuse les nœuds interactifs', () => {
  const test: Flow = { kind: 'test', test: { skill: { id: 'crochetage' }}, reussite: { kind: 'effet', effet: { type: 'setFlag', flag: 'ouvert' } }, echec: EMPTY_FLOW };
  it('flowHasTest détecte un test imbriqué', () => {
    expect(flowHasTest({ kind: 'sequence', etapes: [{ kind: 'effet', effet: { type: 'setFlag', flag: 'x' } }, test] })).toBe(true);
    expect(flowHasTest(flowFromEffects([{ type: 'setFlag', flag: 'x' }]))).toBe(false);
  });
  it('flattenFlow lève sur un nœud test (interactif → store)', () => {
    expect(() => flattenFlow(test, { flags: {}, gameTime: 0 })).toThrow(/interactif/);
  });
});
