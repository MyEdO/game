/** LDB 46 l.16-20 ; LDB 47 l.21/34 ; LDB 10 */
import { elanFixe } from './elan.testkit';
import { describe, it, expect } from 'vitest';
import type { Combatant } from './types';
import {
  casterTalents,
  spellCost,
  learnableSpells,
  canCastFromGrimoire,
  knownCount,
  talentOuvre,
  domainSpellsKnown,
  domaineDuLancement,
  sortsDuGrimoire,
  ecrireLeGrimoire,
  ecrireLesGrimoires,
} from './grimoire';
import { choixDeSorts } from './sortsDuPnj';
import { collectionDuCatalogue, entreeDe } from '../data/schemas/catalogue/catalogue';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { catalogueDeTest, livreDe, MAINS_NUES_DE_TEST } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { blessuresSurLeProfil, blessuresDeBase } from './combattantDeTest.testkit';
import { applyOps } from './ops';
import { opsAuxDes } from './opsAuxDes.testkit';
import { makeRNG, rollDice, type DiceSpec } from './dice';
import { contexteDeNaissanceDObjet } from './items/naissance';
import { itemFromGive } from './items/don';
import type { TrappingData } from '../data';
import { resoudreLeChoixDOp } from './opAChoix';
import { idsDeTest } from './idsDeTest.testkit';
import {
  CAT_DE_SORTS as CAT, SORT_LISTE_PAR_LE_FEU, SORT_MINEUR_PROPRE, SORT_SANS_DOMAINE, TALENT_MINEUR, dieuDeTest, sortDeTest as sp,
} from './grimoireCatalogue.testkit';

const sorts = collectionDuCatalogue('spells', CAT);

function hero(p: Partial<Combatant> = {}): Combatant {
  return blessuresSurLeProfil({
    id: 'h', label: 'Cobaye', camp: 'groupe',
    characteristics: { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 30, initiative: 30, agilite: 30, dexterite: 30, intelligence: 42, 'force-mentale': 35, sociabilite: 30 },
    wounds: blessuresDeBase(12, 10), advantage: elanFixe(0), conditions: [], movement: 4,
    weapons: [], armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 },
    skills: [], talents: [], spells: [], xp: 1000,
    ...p,
  }) as Combatant;
}

describe('casterTalents — extraction des specs', () => {
  it('un Trait du catalogue octroie son Talent de lanceur', () => {
    const id = 'trait-enseignant-les-arcanes-de-test';
    const source = { book: 'livre-de-base', page: 1 } as const;
    const cat = catalogueDeTest({
      'traits.json': [{
        id, type: 'traits', label: 'Trait de test', desc: 'Trait de test.', source,
        passive: [{ op: 'grantTalent', talent: { id: 'affable', spec: 'feu' } }],
      }],
      'talents.json': [{
        id: 'affable', type: 'talents', label: 'Talent de test', source, max: null,
        combat: { castingKind: 'arcane' },
      }],
    });
    expect(casterTalents(hero({ traits: [{ id }] }), cat)).toEqual([
      { talentId: 'affable', kind: 'arcane', spec: 'feu', niveau: 1 },
    ]);
  });

  it('rend les spécialisations désignées et conserve une spécialisation absente', () => {
    const c = hero({ talents: [
      { talentId: 'invocation', spec: 'sigmar', times: 1 },
      { talentId: 'magie-des-arcanes', spec: 'feu', times: 1 },
      { talentId: 'beni', times: 1 },
      { talentId: TALENT_MINEUR, times: 1 },
    ] });
    expect(casterTalents(c, CAT).map(({ kind, spec, talentId, niveau }) => ({ kind, spec, talentId, niveau }))).toEqual([
      { kind: 'invocation', spec: 'sigmar', talentId: 'invocation', niveau: 1 },
      { kind: 'arcane', spec: 'feu', talentId: 'magie-des-arcanes', niveau: 1 },
      { kind: 'beni', spec: undefined, talentId: 'beni', niveau: 1 },
      { kind: 'mineure', spec: undefined, talentId: TALENT_MINEUR, niveau: 1 },
    ]);
  });
});

describe('ce qu’ouvre Magie des Arcanes (LDB 47 l.307 ; LRCC 23 l.105) — MyEdO/game#5868', () => {
  const feu = { kind: 'arcane', spec: 'feu' } as const;
  it('un Sort d’Arcane ni commun, ni d’un Domaine, ni listé par un Domaine : aucun Talent spécialisé ne l’ouvre', () => {
    expect(talentOuvre(feu, sp(SORT_SANS_DOMAINE), CAT)).toBe(false);
    expect(talentOuvre({ kind: 'chaos', spec: 'tzeentch' }, sp(SORT_SANS_DOMAINE), CAT)).toBe(false);
  });
  it('le sort d’un autre Domaine reste fermé', () => {
    expect(talentOuvre(feu, sp('destrier-d-ombre'), CAT)).toBe(false);
  });
  it('un Sort d’Arcane commun est ouvert', () => {
    expect(talentOuvre(feu, sp('arme-aethyrique'), CAT)).toBe(true);
  });
  it('un sort du Domaine est ouvert', () => {
    expect(talentOuvre(feu, sp('cauteriser'), CAT)).toBe(true);
  });
  it('un sort que le Domaine liste est ouvert à son Talent, pas à celui d’un autre Domaine', () => {
    expect(talentOuvre(feu, sp(SORT_LISTE_PAR_LE_FEU), CAT)).toBe(true);
    expect(talentOuvre({ kind: 'arcane', spec: 'ombres' }, sp(SORT_LISTE_PAR_LE_FEU), CAT)).toBe(false);
  });
});

describe('coûts de mémorisation (Talents LDB 10)', () => {
  it('un passif `remiseEnPx` à `spells` rabat le prix, arrondi au supérieur ; sans `spells`, le prix reste (HEPG 19 l.23)', () => {
    const c = hero({ talents: [{ talentId: TALENT_MINEUR, times: 1 }], spells: ['alerte', 'bruits', 'choc'] });
    const prix = (op: { spells: true } | { talents: ['affable'] }, pct = 50) => {
      const h = structuredClone(c);
      h.activeEffects = [{ label: 'remise', bonus: 0, duration: { scale: 'permanent' }, passive: [{ op: 'remiseEnPx', pct, ...op }] }];
      return spellCost(h, sp('flechette'), CAT);
    };
    expect([spellCost(c, sp('flechette'), CAT), prix({ spells: true }), prix({ spells: true }, 33), prix({ talents: ['affable'] })]).toEqual([50, 25, 34, 50]);
  });
  it('Magie mineure : BFM sorts INCLUS au Talent (0 PX, LDB 10 l.711), puis bandes inclusives ×50', () => {
    const c = hero({ talents: [{ talentId: TALENT_MINEUR, times: 1 }] }); // FM 35 → BFM 3
    expect(spellCost(c, sp('flechette'), CAT)).toBe(0); // « vous mémorisez… BFM Sorts » au Talent
    c.spells = ['alerte', 'bruits']; // 2 connus < BFM → toujours inclus (ids de sort runtime)
    expect(spellCost(c, sp('flechette'), CAT)).toBe(0);
    c.spells = ['alerte', 'bruits', 'choc']; // BFM atteint → payant : « Jusqu'à BFM ×1 » = 50
    expect(knownCount(c.spells, 'mineure', CAT)).toBe(3);
    expect(spellCost(c, sp('flechette'), CAT)).toBe(50);
    c.spells = [...c.spells, 'flechette']; // 4 connus → « Jusqu'à BFM ×2 » = 100
    expect(spellCost(c, sp('drain'), CAT)).toBe(100);
  });

  it('Magie des Arcanes : bandes de BInt ×100 PX ; Domaine exigé pour les sorts de Domaine', () => {
    const c = hero({ talents: [{ talentId: 'magie-des-arcanes', spec: 'feu', times: 1 }] });
    expect(spellCost(c, sp('arme-aethyrique'), CAT)).toBe(100); // Arcane commun : OK
    const feu = sp('cauteriser');
    expect(spellCost(c, feu, CAT)).toBe(100);
    const ombres = sp('destrier-d-ombre');
    expect(spellCost(c, ombres, CAT)).toBeNull(); // pas le Domaine
  });

  it('Arcanes — bande INCLUSIVE : à exactement BInt connus, le suivant reste à 100 PX', () => {
    const c = hero({ talents: [{ talentId: 'magie-des-arcanes', spec: 'feu', times: 1 }] }); // Int 42 → BInt 4
    const arcanes = sorts.filter((s) => s.commun || s.domain?.id === 'feu');
    c.spells = arcanes.slice(0, 4).map((s) => s.id); // « Jusqu'à BInt ×1 » plein
    expect(spellCost(c, arcanes[4], CAT)).toBe(100);
    c.spells = arcanes.slice(0, 5).map((s) => s.id); // 5 connus → « Jusqu'à BInt ×2 » = 200
    expect(spellCost(c, arcanes[5], CAT)).toBe(200);
  });

  it('Invocation : 1er Miracle inclus (0 PX), puis 100 × connus ; culte exigé', () => {
    const c = hero({ talents: [{ talentId: 'invocation', spec: 'sigmar', times: 1 }] });
    const sigmar = dieuDeTest('sigmar').miracles.map(sp);
    expect(spellCost(c, sigmar[0], CAT)).toBe(0);
    c.spells = [sigmar[0].id];
    expect(spellCost(c, sigmar[1], CAT)).toBe(100);
    c.spells = [sigmar[0].id, sigmar[1].id, sigmar[2].id];
    expect(spellCost(c, sigmar[3], CAT)).toBe(300); // « 3 Miracles connus → 300 PX »
    const ulric = sp('frisson-du-givre');
    expect(spellCost(c, ulric, CAT)).toBeNull(); // autre culte
  });

  it('Magie du Chaos (Tzeentch) : le Sort de la prise inclus, les suivants du Dieu Sombre choisi à 100 PX ; autre dieu refusé (LDB 10 l.703-705)', () => {
    const tzeentch = dieuDeTest('tzeentch').chaosSpells!.map(sp);
    expect(tzeentch.length).toBeGreaterThan(1);
    const neuf = hero({ talents: [{ talentId: 'magie-du-chaos', spec: 'tzeentch', times: 1 }] });
    expect(spellCost(neuf, tzeentch[0], CAT)).toBe(0); // « vous confère immédiatement l'accès à un seul Sort »
    const c = hero({ talents: [{ talentId: 'magie-du-chaos', spec: 'tzeentch', times: 1 }], spells: [tzeentch[1].id] });
    expect(spellCost(c, tzeentch[0], CAT)).toBe(100); // « qui coûte à chaque fois 100 PX, vous apprenez un autre Sort »
    const nurgle = sp('flot-de-corruption');
    expect(spellCost(c, nurgle, CAT)).toBeNull(); // Domaine du Chaos d'un AUTRE dieu → inéligible
    const wild = hero({ talents: [{ talentId: 'magie-du-chaos', times: 1 }], spells: [tzeentch[1].id] }); // joker (non spécialisé)
    expect(spellCost(wild, nurgle, CAT)).toBe(100); // tout Sort du Chaos
  });

  it('Magie du Chaos (Tzeentch) : Sorts d’Arcane et d’Arcanes du Chaos aussi, à 100 PX au-delà du Sort de la prise, hors Domaines des Arcanes (EDOC 102 l.5)', () => {
    const c = hero({ talents: [{ talentId: 'magie-du-chaos', spec: 'tzeentch', times: 1 }], spells: ['trahison-de-tzeentch'] });
    expect(spellCost(c, sp('arme-aethyrique'), CAT)).toBe(100); // Sort d'Arcane
    expect(spellCost(c, sp('aspect-sublime'), CAT)).toBe(100); // Sort d'Arcanes du Chaos
    const feu = sp('cauteriser');
    expect(spellCost(c, feu, CAT)).toBeNull(); // Domaine des Arcanes
  });

  it('Béni (Culte) : les Bénédictions du culte à 0 PX, les autres refusées', () => {
    const c = hero({ talents: [{ talentId: 'beni', spec: 'shallya', times: 1 }] });
    expect(spellCost(c, sp('benediction-de-guerison'), CAT)).toBe(0);
    expect(spellCost(c, sp('benediction-de-bataille'), CAT)).toBeNull(); // pas chez Shallya (LDB 41)
    const learn = learnableSpells(c, CAT);
    expect(learn.map((l) => l.spell.id)).toEqual(dieuDeTest('shallya').blessings);
  });

  it('déjà connu / aucun Talent → null', () => {
    expect(spellCost(hero(), sp('flechette'), CAT)).toBeNull();
    const c = hero({ talents: [{ talentId: TALENT_MINEUR, times: 1 }], spells: ['flechette'] });
    expect(spellCost(c, sp('flechette'), CAT)).toBeNull();
  });
});

describe('lecture au grimoire (LDB 47 l.21)', () => {
  const LISIBLES = ['arme-aethyrique', SORT_LISTE_PAR_LE_FEU, 'cauteriser', 'coeurs-ardents', 'couronne-de-flammes', 'arcane-du-feu-de-test-i', 'arcane-du-feu-de-test-ii', 'destrier-d-ombre', 'benediction-de-guerison'];

  it('sort de son Domaine NON mémorisé + grimoire porté → lançable (NI ×2 côté flux)', () => {
    const c = hero({
      talents: [{ talentId: 'magie-des-arcanes', spec: 'feu', times: 1 }],
      items: [{ uid: 'g1', label: 'Grimoire de test', kind: 'misc', capabilities: { isGrimoire: true }, sortsEcrits: LISIBLES, qualities: [], enc: 0, equipped: false }],
    });
    expect(canCastFromGrimoire(c, sp('arme-aethyrique'), CAT)).toBe(true);
    // LDB 47 l.21
    expect(canCastFromGrimoire({ ...c, spells: ['arme-aethyrique'] } as Combatant, sp('arme-aethyrique'), CAT)).toBe(false);
    expect(canCastFromGrimoire({ ...c, items: [] } as Combatant, sp('arme-aethyrique'), CAT)).toBe(false);
    expect(canCastFromGrimoire(c, sp('benediction-de-guerison'), CAT)).toBe(false);
  });

  it('un Sort sans NI imprimé ne s’y lit pas ; `sortsDuGrimoire` rend les seuls Sorts lisibles, dans l’ordre du catalogue', () => {
    const livre = livreDe(CAT);
    const cat = catalogueDeTest({ ...livre, 'spells.json': livre['spells.json']!.map((s) => (s.id === 'coeurs-ardents' ? { ...s, cn: null } : s)) });
    const c = hero({
      talents: [{ talentId: 'magie-des-arcanes', spec: 'feu', times: 1 }], spells: ['cauteriser'],
      items: [{ uid: 'g1', label: 'Grimoire de test', kind: 'misc', capabilities: { isGrimoire: true }, sortsEcrits: LISIBLES, qualities: [], enc: 0, equipped: false }],
    });
    const lisibles = ['arme-aethyrique', SORT_LISTE_PAR_LE_FEU, 'coeurs-ardents', 'couronne-de-flammes', 'arcane-du-feu-de-test-i', 'arcane-du-feu-de-test-ii'];
    expect(sortsDuGrimoire(c, CAT)).toEqual(lisibles);
    expect(sortsDuGrimoire(c, cat)).toEqual(lisibles.filter((id) => id !== 'coeurs-ardents'));
    expect(canCastFromGrimoire(c, entreeDe('spells', 'coeurs-ardents', cat)!, cat)).toBe(false);
    expect(sortsDuGrimoire({ ...c, items: [] } as Combatant, CAT)).toEqual([]);
  });

  it('un sort qu’un Trait octroyé rend lançable sans livre ne se lit pas au grimoire', () => {
    const c = hero({
      talents: [{ talentId: 'magie-des-arcanes', spec: 'feu', times: 1 }],
      items: [{ uid: 'g1', label: 'Grimoire de test', kind: 'misc', capabilities: { isGrimoire: true }, sortsEcrits: LISIBLES, qualities: [], enc: 0, equipped: false }],
    });
    expect(canCastFromGrimoire(c, sp('couronne-de-flammes'), CAT)).toBe(true);
    applyOps(c, [resoudreLeChoixDOp({ op: 'grantTrait', trait: { id: 'lanceur-de-sorts' }, choix: true }, 'feu')], { idNeuf: idsDeTest, auteurId: null, defaultDurationRounds: 1, catalogue: CAT });
    expect(canCastFromGrimoire(c, sp('couronne-de-flammes'), CAT)).toBe(false);
  });
});

describe('le contenu d’un grimoire (VDM 76 l.21-29 ; VDM 10 l.23, VDM 12 l.9-11)', () => {
  const RITUEL = { ...sp('cauteriser'), id: 'rituel-du-feu-de-test', cn: 40, isRitual: true as const, ritual: { type: 'Feu', domains: ['feu'], xp: 0, components: '', conditions: '', sacrifices: '', consequences: '' } };
  const avec = (pourcent: number) => {
    const livre = livreDe(CAT);
    return catalogueDeTest({
      ...livre, regles: { ...CAT.composition.regles, 'grimoire-rituel-pourcent': pourcent },
      'reglesOptionnelles.json': [...livre['reglesOptionnelles.json']!, { type: 'reglesOptionnelles', id: 'grimoire-rituel-pourcent', label: 'Rituels', citation: 'VDM 76 l.21-29', group: 'Magie', kind: 'param', default: 10, min: 0, max: 100 }],
      'regles.json': [...(livre['regles.json'] ?? []).filter((r) => r.id !== 'lecture-au-grimoire'), { type: 'regles', id: 'lecture-au-grimoire', label: 'Grimoire', source: { book: 'livre-de-base', page: 1 }, sortsDuGrimoire: 4 }],
      'domains.json': livre['domains.json']!.map((d) => (d.id === 'feu' ? { ...d, ventDeMagie: 'Aqshy' } : d)),
      'spells.json': [...livre['spells.json']!, RITUEL],
      'trappings.json': [...(livre['trappings.json'] ?? []), MAINS_NUES_DE_TEST],
    } as never);
  };
  const livreVierge = (uid = 'g1', sortsEcrits?: string[]) => ({ uid, label: 'Grimoire de test', kind: 'misc' as const, capabilities: { isGrimoire: true as const }, qualities: [], enc: 0, equipped: false, ...(sortsEcrits ? { sortsEcrits } : {}) });
  const duFeu = { talents: [{ talentId: 'magie-des-arcanes', spec: 'feu', times: 1 }] };

  it('n’ouvre que ce qu’il contient, tous les grimoires portés réunis ; un livre vierge ou détruit n’ouvre rien', () => {
    const c = hero({ ...duFeu, items: [livreVierge('a', ['cauteriser']), livreVierge('b', ['coeurs-ardents']), { ...livreVierge('d', ['couronne-de-flammes']), destroyed: true }, livreVierge('v')] });
    expect(sortsDuGrimoire(c, CAT)).toEqual(['cauteriser', 'coeurs-ardents']);
    expect(canCastFromGrimoire(c, sp('couronne-de-flammes'), CAT)).toBe(false);
  });

  it('la dotation d’un Sorcier porte quatre Sorts distincts de son Domaine, écrits une fois ; sans Domaine, un héros la garde vierge', () => {
    const cat = avec(100);
    const c = hero({ ...duFeu, items: [livreVierge()] });
    ecrireLesGrimoires(c, cat);
    const ecrits = c.items![0].sortsEcrits!;
    expect(new Set(ecrits).size).toBe(4);
    expect(ecrits.every((id) => id === SORT_LISTE_PAR_LE_FEU || entreeDe('spells', id, cat)!.domain?.id === 'feu')).toBe(true);
    ecrireLesGrimoires(c, cat);
    expect(c.items![0].sortsEcrits).toEqual(ecrits);
    const apprenti = hero({ items: [livreVierge()] });
    ecrireLesGrimoires(apprenti, cat);
    expect(apprenti.items![0].sortsEcrits).toBeUndefined();
    const auteur = hero({ ...duFeu, items: [livreVierge('a', ['alerte'])] });
    ecrireLesGrimoires(auteur, cat);
    expect(auteur.items![0].sortsEcrits).toEqual(['alerte']);
  });

  const auDe = (graine: number) => {
    const rng = makeRNG(graine);
    return (_champ: string, de: DiceSpec) => rollDice(de, rng);
  };

  it('hors des règles des grimoires de VDM 76, un livre trouvé contient quatre Sorts d’un Domaine, ou un Rituel, au dé', () => {
    expect(ecrireLeGrimoire(livreVierge(), auDe(5), avec(100)).sortsEcrits).toEqual([RITUEL.id]);
    const ecrits = ecrireLeGrimoire(livreVierge(), auDe(5), avec(0)).sortsEcrits!;
    expect(new Set(ecrits).size).toBe(4);
    expect(ecrits).not.toContain(RITUEL.id);
  });

  it('l’objet né en jeu s’écrit au dé de sa naissance ; le contenu qu’écrit l’auteur prime', () => {
    const cat = avec(100);
    const fiche = { id: 'livre-de-test', label: 'Livre de test', categorie: 'trapping', subType: null, enc: 1, qualities: [], capabilities: { isGrimoire: true } } as never as TrappingData;
    const naitre = (sortsEcrits?: string[]) =>
      itemFromGive({ trappingId: 'livre-de-test', ...(sortsEcrits ? { sortsEcrits } : {}) }, idsDeTest, undefined, () => fiche, contexteDeNaissanceDObjet(hero(), cat), cat);
    expect(naitre().sortsEcrits).toBeUndefined();
    expect(ecrireLeGrimoire(naitre(), auDe(1), cat).sortsEcrits).toEqual([RITUEL.id]);
    expect(ecrireLeGrimoire(naitre(['cauteriser']), auDe(1), cat).sortsEcrits).toEqual(['cauteriser']);
    const c = hero();
    opsAuxDes(c, [{ op: 'giveTrapping', objet: { id: 'livre-de-test' } as never }], { auteurId: null, idNeuf: idsDeTest, resolveTrapping: (id) => (id === fiche.id ? fiche : entreeDe('trappings', id, cat)), catalogue: cat }, makeRNG(1));
    expect(c.items![c.items!.length - 1].sortsEcrits).toEqual([RITUEL.id]);
  });

  it('un livre imprimé porte les Sorts de sa fiche, sans dé (Lustria 27 l.41)', () => {
    const vivant = catalogueDuProcessus();
    const naitre = () => itemFromGive({ trappingId: 'liber-bubonicus' }, idsDeTest, undefined, (id) => entreeDe('trappings', id, vivant), contexteDeNaissanceDObjet(hero(), vivant), vivant);
    const sansDe = (): never => { throw new Error('aucun dé'); };
    const imprimes = ecrireLeGrimoire(naitre(), sansDe, vivant).sortsEcrits;
    expect(imprimes).toEqual(entreeDe('trappings', 'liber-bubonicus', vivant)!.sortsEcrits);
    expect(imprimes).toContain('flot-de-corruption');
    expect(ecrireLeGrimoire({ ...naitre(), sortsEcrits: ['cauteriser'] }, sansDe, vivant).sortsEcrits).toEqual(['cauteriser']);
  });
});

describe('Miracles facultatifs d’un culte (PDTC 35 l.5)', () => {
  const livre = livreDe(CAT);
  const facultatif = { ...livre,
    'gods.json': livre['gods.json']!.map((g) => (g.id === 'ulric' ? { ...g, miraclesFacultatifs: ['bondissant-comme-un-cerf' as const] } : g)),
    'reglesOptionnelles.json': [...livre['reglesOptionnelles.json']!, { type: 'reglesOptionnelles' as const, id: 'miracles-facultatifs' as const, label: 'Miracles facultatifs', citation: 'PDTC 35 l.5', group: 'Prières', kind: 'flag' as const, default: false }],
  };
  const FERME = catalogueDeTest(facultatif);
  const OUVERT = catalogueDeTest({ ...facultatif, regles: { ...FERME.composition.regles, 'miracles-facultatifs': true } });

  it('la règle les ouvre au prêtre du culte, et à lui seul', () => {
    const appris = (spec: string, cat: typeof CAT) => learnableSpells(hero({ talents: [{ talentId: 'invocation', spec, times: 1 }] }), cat).map((x) => x.spell.id);
    expect(appris('ulric', FERME)).toEqual(['frisson-du-givre']);
    expect(appris('ulric', OUVERT)).toEqual(['frisson-du-givre', 'bondissant-comme-un-cerf']);
    expect(appris('sigmar', OUVERT)).not.toContain('bondissant-comme-un-cerf');
  });
});

describe('listes propres d’un Groupe (LRCC 23 l.15, l.37) — MyEdO/game#5888', () => {
  const SKAVEN_OUVERT = catalogueDeTest({ ...livreDe(CAT), regles: { ...CAT.composition.regles, 'magie-skaven-sorts-ordinaires': true } });
  const mineur = (groups: string[] = []) => hero({ groups, talents: [{ talentId: TALENT_MINEUR, times: 1 }] });
  const arcaniste = (groups: string[] = []) => hero({ groups, talents: [{ talentId: 'magie-des-arcanes', spec: 'feu', times: 1 }] });
  const appris = (c: Combatant, cat = CAT) => learnableSpells(c, cat).map((x) => x.spell.id);

  it('un non-skaven ne se voit pas offrir la Magie mineure skaven', () => {
    expect(choixDeSorts(mineur(), [], CAT).flatMap((l) => l.offerts)).not.toContain(SORT_MINEUR_PROPRE);
    expect(appris(mineur())).not.toContain(SORT_MINEUR_PROPRE);
    expect(appris(mineur())).toContain('alerte');
  });
  it('un skaven choisit dans sa liste propre ; la Magie mineure ordinaire lui est fermée par défaut, ouverte par la règle', () => {
    expect(appris(mineur(['skaven']))).toContain(SORT_MINEUR_PROPRE);
    expect(appris(mineur(['skaven']))).not.toContain('alerte');
    expect(appris(mineur(['skaven']), SKAVEN_OUVERT)).toEqual(expect.arrayContaining(['alerte', SORT_MINEUR_PROPRE]));
  });
  it('les Sorts d’Arcane communs sont fermés à un skaven par défaut, ouverts par la règle ; son Domaine reste ouvert', () => {
    expect(appris(arcaniste(['skaven']))).not.toContain('arme-aethyrique');
    expect(appris(arcaniste(['skaven']))).toContain('cauteriser');
    expect(appris(arcaniste(['skaven']), SKAVEN_OUVERT)).toContain('arme-aethyrique');
    expect(appris(arcaniste())).toContain('arme-aethyrique');
  });
});

describe('sort listé par un Domaine (`extraSpells`) : un sort de ce Domaine (LRCC 23 l.105) — MyEdO/game#5888', () => {
  it('compte parmi les Sorts connus du Domaine (VDM 10 l.190)', () => {
    const c = hero({ spells: [SORT_LISTE_PAR_LE_FEU, 'cauteriser'] });
    expect(domainSpellsKnown(c, 'feu', CAT)).toBe(2);
    expect(domainSpellsKnown(c, 'ombres', CAT)).toBe(0);
  });
  it('un Sort d’Arcane commun compte dans le Domaine de son lanceur (LDB 46 l.180, LDB 47 l.307)', () => {
    const c = hero({ spells: ['arme-aethyrique', 'cauteriser'], talents: [{ talentId: 'magie-des-arcanes', spec: 'feu', times: 1 }] });
    expect([domainSpellsKnown(c, 'feu', CAT), domainSpellsKnown(c, 'ombres', CAT)]).toEqual([2, 0]);
  });
  it('se lance dans le Domaine du lanceur qui le liste', () => {
    const feu = hero({ talents: [{ talentId: 'magie-des-arcanes', spec: 'feu', times: 1 }] });
    expect(domaineDuLancement(feu, sp(SORT_LISTE_PAR_LE_FEU), CAT)).toBe('feu');
    expect(domaineDuLancement(feu, sp('destrier-d-ombre'), CAT)).toBe('ombres');
    expect(domaineDuLancement(hero(), sp(SORT_LISTE_PAR_LE_FEU), CAT)).toBeUndefined();
  });
  it('un Sort d’Arcane commun se lance dans le premier Domaine du lanceur (LDB 47 l.307)', () => {
    const arcanes = (...specs: string[]) => hero({ talents: specs.map((spec) => ({ talentId: 'magie-des-arcanes', spec, times: 1 })) });
    expect(domaineDuLancement(arcanes('ombres'), sp('arme-aethyrique'), CAT)).toBe('ombres');
    expect(domaineDuLancement(arcanes('ombres', 'feu'), sp('arme-aethyrique'), CAT)).toBe('ombres');
    expect(domaineDuLancement(hero(), sp('arme-aethyrique'), CAT)).toBeUndefined();
    expect(domaineDuLancement(arcanes('ombres'), sp(SORT_SANS_DOMAINE), CAT)).toBeUndefined();
    expect(domaineDuLancement(arcanes('ombres'), sp('alerte'), CAT)).toBeUndefined();
  });
});
