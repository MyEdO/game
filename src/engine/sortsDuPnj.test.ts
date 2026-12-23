/**
 * Les sorts d'un PNJ (#3715) : LDB 10 l.625, l.704-714 ; EDOC 13 l.262 ; LDB 85 l.207, l.233 ; arbitrage du 2026-11-08
 * au ticket #3715 (Magie des Arcanes : aucun sort d'office). Un profil de 30 partout (Bonus de Force Mentale 3).
 */
import { describe, it, expect } from 'vitest';
import { catalogueDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { listesDeSorts, refusDesSortsChoisis, sortsDisponibles, sortsDuPnj } from './sortsDuPnj';
import { applyOps } from './ops';
import { resoudreLeChoixDuTrait } from './traitOctroye';
import { makeRNG } from './dice';
import { endOfRound } from './conditions';
import { idsDeTest } from './idsDeTest.testkit';
import { combattantDeTest } from './combattantDeTest.testkit';
import { CAT_DE_SORTS as CAT, CREATURE_A_SORTS, SORTS_IMPRIMES, TALENT_MINEUR, dieuDeTest, sortDeTest } from './grimoireCatalogue.testkit';
import type { Combatant, TalentInstance } from './types';
import type { TraitInstance } from './statEntry';
import { refLabel } from '../data/schemas/catalogue/libelles';
import { sourceDeLaGraine } from '../noyau/rollSeam';

const pnj = (talents: TalentInstance[], traits: TraitInstance[] = [], id = 'pnj'): Combatant =>
  combattantDeTest({ id, talents, traits, porteurDeFiche: { ref: 'humain' } });
const famille = (id: string) => sortDeTest(id).family;
const chaosSpellsOf = (id: string): readonly string[] => dieuDeTest(id).chaosSpells ?? [];
const MINEURE: TalentInstance = { talentId: TALENT_MINEUR, times: 1 };

describe('les quotas que le livre chiffre se remplissent, tirés à la graine du PNJ', () => {
  it('Magie mineure : un nombre de Sorts mineurs égal au Bonus de Force Mentale (LDB 10 l.714)', () => {
    const sorts = sortsDuPnj(pnj([MINEURE]), [], sourceDeLaGraine, CAT);
    expect(sorts).toHaveLength(3);
    expect(new Set(sorts).size).toBe(3);
    expect(sorts.map(famille)).toEqual(['mineure', 'mineure', 'mineure']);
  });

  it('le tirage est stable pour un même id', () => {
    expect(sortsDuPnj(pnj([MINEURE]), [], sourceDeLaGraine, CAT)).toEqual(sortsDuPnj(pnj([MINEURE]), [], sourceDeLaGraine, CAT));
  });

  it('un Sort mineur choisi compte dans le quota : deux seulement sont tirés', () => {
    const sorts = sortsDuPnj(pnj([MINEURE]), ['choc'], sourceDeLaGraine, CAT);
    expect(sorts[0]).toBe('choc');
    expect(sorts).toHaveLength(3);
  });

  it('Invocation (Sigmar) : un Miracle du culte (LDB 10 l.625)', () => {
    const invocateur = pnj([{ talentId: 'invocation', spec: 'sigmar', times: 1 }]);
    const sorts = sortsDuPnj(invocateur, [], sourceDeLaGraine, CAT);
    expect(sorts).toHaveLength(1);
    expect(dieuDeTest('sigmar').miracles).toContain(sorts[0]);
    expect(sortsDuPnj(invocateur, ['feu-de-l-ame'], sourceDeLaGraine, CAT)).toEqual(['feu-de-l-ame']);
    expect(listesDeSorts(invocateur, CAT)[0].libelle).toBe('Invocation de test (Culte de test)');
  });

  it('Magie du Chaos (Tzeentch) prise deux fois : deux Sorts des Arcanes, des Arcanes du Chaos ou de Tzeentch (EDOC 13 l.262)', () => {
    const sorts = sortsDuPnj(pnj([{ talentId: 'magie-du-chaos', spec: 'tzeentch', times: 2 }]), [], sourceDeLaGraine, CAT);
    expect(sorts).toHaveLength(2);
    const autresDieux = [...chaosSpellsOf('nurgle'), ...chaosSpellsOf('slaanesh')];
    for (const id of sorts) {
      const sp = sortDeTest(id);
      const sortDArcane = sp.commun === true;
      expect(sortDArcane || (sp.family === 'chaos' && !autresDieux.includes(id))).toBe(true);
    }
  });

  it('Béni : les Bénédictions déjà reçues restent, rien de plus n’est tiré', () => {
    const c = pnj([{ talentId: 'beni', spec: 'ulric', times: 1 }]);
    c.spells = dieuDeTest('ulric').blessings;
    expect(sortsDuPnj(c, [], sourceDeLaGraine, CAT)).toEqual(dieuDeTest('ulric').blessings);
  });
});

describe('Magie des Arcanes et Traits de lanceur : rien d’office, l’auteur choisit (arbitrage du 2026-11-08)', () => {
  const pyromancien = () => pnj([{ talentId: 'magie-des-arcanes', spec: 'feu', times: 1 }]);
  it('la liste dit le Trait de lanceur et son Domaine tels que le catalogue les nomme', () => {
    const id = 'trait-lanceur-du-catalogue-de-test';
    const cat = catalogueDeTest({
      'traits.json': [{
        id, type: 'traits', label: 'Magicien de composition', desc: 'Trait de test.',
        source: { book: 'livre-de-base', page: 1 }, specsSource: 'arcaneDomains', capabilities: { spellcaster: true },
      }],
      'gods.json': [{
        id: 'nurgle', type: 'gods', label: 'Divinité de composition', blessings: [], miracles: [], chaosSpells: ['flot-de-corruption'],
      }],
    });
    const c = pnj([], [{ id, arg: 'nurgle' }]);
    expect(listesDeSorts(c, cat).map((liste) => liste.libelle)).toEqual(['Magicien de composition (Divinité de composition)']);
  });

  it('sans choix, aucun sort', () => {
    expect(sortsDuPnj(pyromancien(), [], sourceDeLaGraine, CAT)).toEqual([]);
    expect(sortsDuPnj(pnj([], [{ id: 'lanceur-de-sorts', arg: 'feu' }]), [], sourceDeLaGraine, CAT)).toEqual([]);
    expect(sortsDuPnj(pnj([], [{ id: 'miracles', arg: 'taal' }]), [], sourceDeLaGraine, CAT)).toEqual([]);
  });

  it('les sorts du Domaine choisis, sans plafond', () => {
    const choisis = ['cauteriser', 'coeurs-ardents', 'couronne-de-flammes', 'arme-aethyrique'];
    expect(refusDesSortsChoisis(pyromancien(), choisis, CAT)).toBeUndefined();
    expect(sortsDuPnj(pyromancien(), choisis, sourceDeLaGraine, CAT)).toEqual(choisis);
  });

  it('un Trait natif spécialisé conserve les choix d’auteur de sa fiche', () => {
    const c = pnj([], [{ id: 'lanceur-de-sorts', arg: 'sorcellerie' }]);
    const choisis = ['alerte', 'arme-aethyrique', 'aspect-sublime'];
    expect(refusDesSortsChoisis(c, choisis, CAT)).toBeUndefined();
    expect(sortsDuPnj(c, choisis, sourceDeLaGraine, CAT)).toEqual(choisis);
    expect(sortsDisponibles(c, CAT)).toEqual([]);
  });

  it('Lanceur de Sorts ouvre les Sorts ; Miracles (Taal), les Miracles de Taal', () => {
    expect(refusDesSortsChoisis(pnj([], [{ id: 'lanceur-de-sorts', arg: 'chaos' }]), ['flechette', 'cauteriser', 'aspect-sublime'], CAT)).toBeUndefined();
    expect(refusDesSortsChoisis(pnj([], [{ id: 'miracles', arg: 'taal' }]), ['bondissant-comme-un-cerf'], CAT)).toBeUndefined();
  });
});

describe('le choix de l’auteur est borné', () => {
  it('un sort d’aucune liste ouverte est refusé, et n’est pas porté', () => {
    const c = pnj([{ talentId: 'magie-des-arcanes', spec: 'feu', times: 1 }]);
    expect(refusDesSortsChoisis(c, ['destrier-d-ombre'], CAT)).toEqual({ motif: 'horsListes', sort: { id: 'destrier-d-ombre' } });
    expect(sortsDuPnj(c, ['destrier-d-ombre'], sourceDeLaGraine, CAT)).toEqual([]);
    expect(refusDesSortsChoisis(pnj([], [{ id: 'miracles', arg: 'taal' }]), ['feu-de-l-ame'], CAT)).toEqual({ motif: 'horsListes', sort: { id: 'feu-de-l-ame' } });
    expect(refusDesSortsChoisis(pnj([], [{ id: 'lanceur-de-sorts' }]), ['feu-de-l-ame'], CAT)).toEqual({ motif: 'horsListes', sort: { id: 'feu-de-l-ame' } });
  });

  it('au-delà d’un quota chiffré, refusé : un quatrième Sort mineur, un second Miracle', () => {
    expect(refusDesSortsChoisis(pnj([MINEURE]), ['alerte', 'bruits', 'choc'], CAT)).toBeUndefined();
    expect(refusDesSortsChoisis(pnj([MINEURE]), ['alerte', 'bruits', 'choc', 'conservation'], CAT))
      .toEqual({ motif: 'quota', sort: { id: 'conservation' }, liste: refLabel('talents', { id: TALENT_MINEUR }, undefined, CAT), n: 3 });
    expect(refusDesSortsChoisis(pnj([{ talentId: 'invocation', spec: 'sigmar', times: 1 }]), ['comete-a-deux-queues', 'feu-de-l-ame'], CAT))
      .toEqual({ motif: 'quota', sort: { id: 'feu-de-l-ame' }, liste: refLabel('talents', { id: 'invocation', spec: 'sigmar' }, undefined, CAT), n: 1 });
  });

  it('un sort qu’ouvrent deux listes va d’abord à celle sans quota', () => {
    const c = pnj([{ talentId: 'magie-du-chaos', spec: 'tzeentch', times: 1 }, { talentId: 'magie-des-arcanes', spec: 'feu', times: 1 }]);
    expect(refusDesSortsChoisis(c, ['arme-aethyrique', 'aspect-sublime'], CAT)).toBeUndefined();
  });
});

describe('une liste imprimée au profil fait foi', () => {
  const imprime = () => combattantDeTest({ id: 'pnj-a-sorts', talents: [{ talentId: TALENT_MINEUR, times: 1 }], spells: [...SORTS_IMPRIMES], porteurDeFiche: { ref: CREATURE_A_SORTS } });
  it('jamais complétée', () => {
    expect(sortsDuPnj(imprime(), [], sourceDeLaGraine, CAT)).toEqual(SORTS_IMPRIMES);
  });
  it('aucun choix d’auteur admis', () => {
    expect(refusDesSortsChoisis(imprime(), ['choc'], CAT)).toEqual({ motif: 'sortsImprimes' });
    expect(sortsDuPnj(imprime(), ['choc'], sourceDeLaGraine, CAT)).not.toContain('choc');
  });
});

describe('les sorts temporaires d’un Trait octroyé', () => {
  const choix = { op: 'grantTrait', trait: { id: 'lanceur-de-sorts' }, choix: true } as const;

  it('les sorts ouverts sont temporaires, cumulés avec les sorts connus, et bornés au Domaine désigné', () => {
    const c = pnj([]);
    c.spells = ['choc', 'cauteriser'];
    const ctx = { rng: makeRNG(73), idNeuf: idsDeTest, auteurId: null, defaultDurationRounds: 1, catalogue: CAT };
    applyOps(c, [resoudreLeChoixDuTrait(choix, 'feu')], ctx);
    expect(sortsDisponibles(c, CAT)).toEqual(expect.arrayContaining(['choc', 'cauteriser', 'couronne-de-flammes']));
    expect(sortsDisponibles(c, CAT).filter((id) => id === 'cauteriser')).toHaveLength(1);
    expect(sortsDisponibles(c, CAT)).not.toContain('arme-aethyrique');
    expect(sortsDisponibles(c, CAT)).not.toContain('feu-bleu-de-tzeentch');
    expect(sortsDisponibles(c, CAT)).not.toContain('destrier-d-ombre');
    expect(c.spells).toEqual(['choc', 'cauteriser']);
    endOfRound(c, ctx.rng, ctx.idNeuf);
    expect(c.traits).toEqual([]);
    expect(sortsDisponibles(c, CAT)).toEqual(c.spells);
  });

  it('le Domaine du Trait octroyé survit à une sérialisation auprès d’un Trait natif', () => {
    const c = pnj([], [{ id: 'lanceur-de-sorts', arg: 'feu' }]);
    const ctx = {
      rng: makeRNG(73), idNeuf: idsDeTest, auteurId: null, defaultDurationRounds: 1,
      source: { kind: 'sort', id: 'allure-demoniaque' },
      catalogue: CAT,
    } as const;
    applyOps(c, [resoudreLeChoixDuTrait(choix, 'feu')], ctx);
    const relu = JSON.parse(JSON.stringify(c)) as Combatant;

    const listes = listesDeSorts(relu, CAT);
    expect(listes).toHaveLength(2);
    expect(listes.map((liste) => liste.admet(sortDeTest('alerte')))).toEqual([true, false]);
    expect(listes.map((liste) => liste.admet(sortDeTest('couronne-de-flammes')))).toEqual([true, true]);
    expect(sortsDisponibles(relu, CAT)).toContain('couronne-de-flammes');
    expect(sortsDisponibles(relu, CAT)).not.toContain('destrier-d-ombre');

    endOfRound(relu, ctx.rng, ctx.idNeuf);
    expect(relu.traits).toEqual(c.traits?.slice(0, 1));
    expect(listesDeSorts(relu, CAT)[0].admet(sortDeTest('alerte'))).toBe(true);
    expect(sortsDisponibles(relu, CAT)).toEqual([]);
  });

  it('un Domaine du Chaos désigne les sorts de son Dieu', () => {
    const c = pnj([{ talentId: 'magie-du-chaos', spec: 'tzeentch', times: 1 }]);
    const ctx = { rng: makeRNG(73), idNeuf: idsDeTest, auteurId: null, defaultDurationRounds: 1, catalogue: CAT };
    applyOps(c, [resoudreLeChoixDuTrait(choix, 'slaanesh')], ctx);
    expect(sortsDisponibles(c, CAT)).toEqual(chaosSpellsOf('slaanesh').filter((id) => !sortDeTest(id)?.ritual));
    expect(sortsDisponibles(c, CAT)).toEqual(expect.arrayContaining(['consentement', 'cacophonie-scabreuse', 'langue-aceree']));
    expect(sortsDisponibles(c, CAT)).not.toContain('aspect-sublime');
    expect(chaosSpellsOf('tzeentch')).toContain('tremblement');
  });
});
