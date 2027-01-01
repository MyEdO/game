/**
 * #5676 — une op à crochet que la grammaire admet est jouée par le site qui la porte :
 *  - la zone d'un Test déclenché résolu INLINE (fin de Round, porteur que personne ne tient) passe par le walker de
 *    combat dès qu'un store est là (`resolveInlineFlowTest` → `applyTriggeredTestBranch`) ;
 *  - la zone d'un sort lancé par l'Effet d'auteur `castSpell` `mode: 'forcerLaReussite'` est posée comme au lancer
 *    (`lancerLeSortGaranti` → `poserLaZoneDuSort`).
 */
import type { Duration } from '../engine/duration';
import { describe, it, expect } from 'vitest';
import { catalogueDuBanc, ouvrirLeBanc } from './banc.testkit';
import { applyTriggeredEffects } from './triggeredEffects';
import { runFlow } from './effets/effets';
import { jouerFlowEntier } from './effets/marche';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { collectionDuCatalogue, type EntreeDuDataset } from '../data/schemas/catalogue/catalogue';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { file as fichierDesSorts } from '../data/schemas/defs/magie/spells';
import type { EntreeVivante } from '../data/schemas/datasets';
import type { Flow, TriggeredEffect } from '../engine/flowCore';
import type { Combatant } from '../engine/types';

const ZONE = { op: 'zone', shape: 'disc', radiusM: 2, blocksLoS: true, durationRounds: 3 } as const;
const feuilleDeZone = { kind: 'effet', effet: { type: 'ops', ops: [ZONE] } } as const;

/** Les zones de la bataille du banc, par durée et par la case qu'elles couvrent. */
const zonesEn = (zones: readonly { duration: Duration; tiles: readonly { x: number; y: number }[] }[] | undefined, x: number, y: number) =>
  (zones ?? []).map((z) => ({ duration: z.duration, couvre: z.tiles.some((t) => t.x === x && t.y === y) }));

const bataille = (combatants: Combatant[]) => ({ party: combatants, battle: { combatants, order: combatants.map((c) => c.id), turn: 0, zones: [], round: 1 } as never });

describe('zone de la branche d’un Test déclenché résolu inline (#5676)', () => {
  it('fin de Round, porteur que personne ne tient : la zone se pose au porteur, pour sa durée', () => {
    const porteur = combattantDeTest({ id: 'porteur', camp: 'ennemis', pos: { x: 4, y: 4 } });
    const banc = ouvrirLeBanc({ etat: bataille([porteur]) });
    const effet: TriggeredEffect = {
      trigger: 'onRoundEnd', on: 'soi',
      flow: { kind: 'test', test: { characteristic: 'force-mentale' }, reussite: feuilleDeZone, echec: feuilleDeZone } as never,
    };
    applyTriggeredEffects(banc.getState, porteur, [effet], 'onRoundEnd', { set: banc.setState, deferInteractiveTest: true });
    expect(zonesEn(banc.getState().battle?.zones, 4, 4)).toEqual([{ duration: { scale: 'rounds', left: 3 }, couvre: true }]);
  });
});

describe('zone d’un sort lancé par `castSpell` forcerLaReussite (#5676)', () => {
  const sort: EntreeVivante<EntreeDuDataset<'spells'>> = {
    id: 'sort-de-zone-5676', type: 'spells', label: 'Zone de test', famille: 'arcane', ecole: 'Arcanes', subType: null,
    cn: 2, range: null, target: null, duration: null, desc: '', source: { book: 'livre-de-base', page: 1 },
    effects: { kind: 'effet', effet: { type: 'ops', on: 'caster', ops: [{ op: 'zone', shape: 'disc', perRound: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'heal', amount: 1 }] } } }] } },
  };

  it('C9c : la pose de la zone d’un sort se dit par sa zone, nommée par le sort, ses Rounds et sa vue bloquée (#6926)', () => {
    const mur = { ...sort, id: 'sort-de-la-fixture-6926', label: 'Mur (fixture)', duration: { kind: 'rounds', value: 3 }, effects: { kind: 'effet', effet: { type: 'ops', on: 'caster', ops: [{ op: 'zone', shape: 'disc', blocksLoS: true }] } } } satisfies EntreeVivante<EntreeDuDataset<'spells'>>;
    const base = catalogueDuBanc();
    const catalogue = catalogueDeTest({ ...livreDe(base), [fichierDesSorts]: [...collectionDuCatalogue('spells', base), mur] });
    const lanceur = combattantDeTest({ id: 'lanceur', camp: 'groupe', pos: { x: 2, y: 2 } });
    const cible = combattantDeTest({ id: 'cible', camp: 'ennemis', pos: { x: 6, y: 2 } });
    const banc = ouvrirLeBanc({ catalogue, etat: bataille([lanceur, cible]) });
    const garanti = { kind: 'effet', effet: { type: 'castSpell', caster: { kind: 'entite', entityId: { id: lanceur.id } }, spell: { id: mur.id }, target: { kind: 'entite', entityId: { id: cible.id } }, mode: 'forcerLaReussite' } } as unknown as Flow;
    jouerFlowEntier(runFlow(banc.getState, banc.setState, garanti));
    const entrees = [...(banc.getState().battle?.log ?? []).map((e) => e.entree), ...banc.getState().journal];
    expect(entrees.filter((e) => e.sorte === 'zone'))
      .toEqual([{ sorte: 'zone', zone: { entite: { kind: 'sort', id: mur.id, lancer: { parId: lanceur.id, dr: 2 } }, libelle: 'Mur (fixture)' }, issue: 'posee', duree: { rounds: 3 }, bloqueLaVue: true }]);
  });

  it('la zone du sort se pose à son ancrage', () => {
    const base = catalogueDuBanc();
    const catalogue = catalogueDeTest({ ...livreDe(base), [fichierDesSorts]: [...collectionDuCatalogue('spells', base), sort] });
    const lanceur = combattantDeTest({ id: 'lanceur', camp: 'groupe', pos: { x: 2, y: 2 } });
    const cible = combattantDeTest({ id: 'cible', camp: 'ennemis', pos: { x: 6, y: 2 } });
    const banc = ouvrirLeBanc({ catalogue, etat: bataille([lanceur, cible]) });
    const garanti = { kind: 'effet', effet: { type: 'castSpell', caster: { kind: 'entite', entityId: { id: lanceur.id } }, spell: { id: sort.id }, target: { kind: 'entite', entityId: { id: cible.id } }, mode: 'forcerLaReussite' } } as unknown as Flow;
    jouerFlowEntier(runFlow(banc.getState, banc.setState, garanti));
    expect((banc.getState().battle?.zones ?? []).map((z) => z.perRound)).toEqual([{ kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'heal', amount: 1 }] } }]);
  });
});
