/**
 * engine/ops — vocabulaire d'effets partagé (sorts / tables de contrecoup /
 * mutations) : formules, applicateur, pose des effets actifs (LDB 46 l.119, LDB 40 l.19, LDB 14 l.95).
 */
import { elanFixe } from './elan.testkit';
import { idsDeTest } from './idsDeTest.testkit';
import { describe, it, expect } from 'vitest';
import type { Combatant } from './types';
import { makeRNG, type DiceSpec, type RNG } from './dice';
import { opsAuxFaces } from './opsAuxDes.testkit';
import { resolveFormula, applyOps, applyActiveEffect, isValidFormula, formulaExpectation, opSansObjet, type Formula, type GameOp } from './ops';
import { groupMatch, groupesDe } from './groups';
import { hasTraitKey } from './traits/dispatch';
import { woundsFromHit } from './combat';
import type { Weapon } from './types';
import { recomputeLoadout, isUnarmed, itemFromTrappingById, itemFromGive, loadoutSetSlot } from './items';
import { effectiveChar, blessuresPosees } from './characteristics';
import { blessuresDeBase, blessuresSurLeProfil, combattantDeTest, FICHE_DE_TEST } from './combattantDeTest.testkit';
import { spellOps } from './flowCore';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { catalogueDeTest, idDeFixtureSousCatalogue, REGLES_DES_FLUX, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { jugerSousCatalogue } from '../data/schemas/catalogue/references';
import { idDe } from '../data/schemas/grammaire/ref';
import { RACINE_D_APPARENCE } from '../data/schemas/grammaire/sousListes';
import { deFixe, desDuTest, desEnSuite } from './dice.testkit';
import { opPsy } from './psych/opsPsy';
import { ciblePsy } from './psych/ciblage';
import { entreeDeNarration } from './journal';
import { faitsDe } from './faits';
import { finDEffet } from './conditions';
import { nomDe } from './nom';
import { LIVRE_DE_LA_PSYCHOLOGIE } from './psychologieDeTest.testkit';
import { issueDeMarge } from './issueDeTest';
import { fixtureText } from '../i18n/fixtureText';

const source = { book: 'livre-de-base', page: 1 };
const vide = catalogueDeTest({});
const objet = (id: string) => idDeFixtureSousCatalogue('trapping', id, undefined, vide);
const lame = objet('lame-des-ops');
const armeDeuxMains = objet('arme-a-deux-mains-des-ops');
const armeFixee = objet('arme-fixee-des-ops');
const armeDerivee = objet('prothese-des-ops');
const gantelet = objet('gantelet-des-ops');
const provision = objet('provision-des-ops');
const racineDeLame = { id: 'forme-de-la-lame-des-ops', type: 'apparences', label: 'Forme de la lame' } as const;
const formeDeLame = jugerSousCatalogue(catalogueDeTest({ 'apparences.json': [racineDeLame] }),
  () => idDe('apparence', RACINE_D_APPARENCE).parse(racineDeLame.id));
const traitAccorde = idDeFixtureSousCatalogue('trait', 'trait-des-ops', undefined, vide);
const traitDeGroupe = idDeFixtureSousCatalogue('trait', 'trait-du-groupe-des-ops', undefined, vide);
const benediction = 'benediction-des-ops';
const invocation = 'invocation-des-ops';

type ObjetDeTest = NonNullable<LivreDeTest['trappings.json']>[number];
const arme = (id: string, label: string, options: Partial<ObjetDeTest> = {}): ObjetDeTest => ({
  id, label, type: 'trappings', accord: 'masculin', categorie: 'melee', subType: null, availability: null, price: null, qualities: [],
  damage: { flat: 2, plusBF: true }, source, ...options,
});
const priereDeTest = (id: string, family: 'beni' | 'invocation', mod: number): NonNullable<LivreDeTest['spells.json']>[number] => ({
  id, type: 'spells', label: id, ecole: 'Prières de test', subType: null, family, cn: null, range: null, target: null, duration: null, source,
  effects: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'charMod', characteristic: 'capacite-de-combat', mod }] } },
});
const cat = catalogueDeTest({
  ...LIVRE_DE_LA_PSYCHOLOGIE,
  'groups.json': [...LIVRE_DE_LA_PSYCHOLOGIE['groups.json'],
    { id: 'mort-vivant', type: 'groups', label: 'Mort-vivant du test' },
    { id: 'demon', type: 'groups', label: 'Démon du test' },
  ],
  'etats.json': [
    ...LIVRE_DE_LA_PSYCHOLOGIE['etats.json'],
    ...['hemorragique', 'extenue', 'a-terre', 'inconscient', 'en-flammes', 'munition-logee'].map((id) => ({
      id, type: 'etats' as const, label: id, marqueCouleur: '#808080', source,
      ...(id === 'a-terre' || id === 'inconscient' ? { nonCumulable: true } : {}),
      ...(id === 'munition-logee' && { blessureRetenueParPion: true as const }),
    })),
  ],
  'traits.json': [
    ...LIVRE_DE_LA_PSYCHOLOGIE['traits.json'],
    { id: traitAccorde, type: 'traits', label: 'Trait à accorder', source },
    { id: traitDeGroupe, type: 'traits', label: 'Trait qui accorde le groupe', source, capabilities: { grantGroups: ['demon'] } },
    { id: 'nerveux', type: 'traits', label: 'Trait de la rangée', source },
  ],
  'apparences.json': [racineDeLame],
  'trappings.json': [
    arme(lame, 'Lame de test', { shape: { id: formeDeLame } }),
    arme(armeDeuxMains, 'Arme à deux mains de test', { hands: 2 }),
    arme(armeFixee, 'Arme fixée de test', { capabilities: { disarmImmune: true } }),
    arme(armeDerivee, 'Prothèse de test', {
      categorie: 'trapping', damage: null,
      derivedWeapon: { label: 'Arme issue de la prothèse', type: 'melee', damage: { plusBF: false, flat: 1 }, reach: 'Très courte', qualities: [], hands: 1 },
    }),
    arme(gantelet, 'Gantelet de test', { capabilities: { preventForcedDrop: true } }),
    arme(provision, 'Provision de test', { categorie: 'trapping', damage: null }),
    arme('mains-nues', 'Mains nues de test', { unarmed: true, damage: { flat: 0, plusBF: true } }),
  ],
  'qualities.json': [{
    id: 'perforante', type: 'qualities', label: 'Atout de perforation', polarite: 'atout', subType: 'arme', source,
    passive: [{ op: 'armourPierce', amount: 2, bypass: 'nonMetal' }],
  }],
  'regles.json': [{
    id: 'retenue-du-gantelet-verrouille', type: 'regles', label: 'Retenue de test', desc: '', source,
    rangees: [{ id: 'retenue', label: 'Retenue de test', famille: 'circonstance', valeur: -15 }],
  }],
  'spells.json': [priereDeTest(benediction, 'beni', 7), priereDeTest(invocation, 'invocation', 13)],
});

function hero(p: Partial<Combatant> = {}): Combatant {
  return blessuresSurLeProfil({
    id: 'h', label: 'Cobaye', kind: 'heros',
    characteristics: { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 45, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 38, sociabilite: 30 },
    wounds: blessuresDeBase(12, 10), advantage: elanFixe(0), conditions: [], movement: 4,
    weapons: [], armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 },
    skills: [], talents: [],
    ...p,
  }) as Combatant;
}

describe('immunité psychologique sous le catalogue de l’opération', () => {
  it('partage le verdict entre l’aperçu et l’application sous deux catalogues opposés', () => {
    const immunite = 'veille-immunisante-du-temoin';
    const choc = 'choc-du-temoin';
    const source = { book: 'livre-de-base' as const, page: 21 };
    const catalogue = (psychImmune: boolean) => catalogueDeTest({
      'psychology.json': [
        { id: immunite, type: 'psychology', marqueCouleur: '#c0301e', rendu: null, label: 'Veille immunisante du témoin', source, psychImmune },
        { id: choc, type: 'psychology', marqueCouleur: '#c0301e', rendu: null, label: 'Choc du témoin', cibles: ['individu'], source },
      ],
    });
    const avec = catalogue(true);
    const sans = catalogue(false);
    expect(entreeDe('psychologies', immunite, cat)).toBeUndefined();
    expect(entreeDe('psychologies', choc, cat)).toBeUndefined();

    const op: Extract<GameOp, { op: 'beginPsych' }> = {
      op: 'beginPsych',
      type: { id: idDeFixtureSousCatalogue('psychology', choc, undefined, avec) },
      cible: { personnage: 'interlocuteur-du-temoin' },
    };
    const jouer = (cat: Catalogue) => {
      const cible = hero({ psychState: [{ type: immunite }] });
      const contexte = { catalogue: cat, auteurId: null, idNeuf: idsDeTest, rng: desDuTest, label: 'Épreuve' };
      const refus = opSansObjet(cible, op, contexte);
      const journal = faitsDe(applyOps(cible, [op], contexte));
      return { refus, journal, etats: cible.psychState?.map(({ type }) => type) };
    };
    const a = jouer(avec);
    expect(a.refus).toEqual({ op: 'beginPsych', psych: op.type.id, immunisePar: immunite });
    expect(a.journal).toEqual([]);
    expect(a.etats).toEqual([immunite]);

    const b = jouer(sans);
    expect(b.refus).toBeNull();
    expect(b.journal).toMatchObject([{ genre: 'psychologie', id: choc, valeur: 1 }]);
    expect(b.etats).toEqual([immunite, choc]);
    expect(jouer(avec)).toEqual(a);
  });
});

describe('corruptionExposure ramenée à rien par l’abri : le fait de Corruption écarté par une protection (LDB 19 l.29 ; VDM 05 l.269)', () => {
  const ABRI = [{ label: 'Abri', bonus: 0, duration: { scale: 'permanent' }, corruptionEase: 5 }] as Combatant['activeEffects'];
  const exposer = (c: Combatant) => applyOps(c, [{ op: 'corruptionExposure', level: 'mineure' }], { catalogue: cat, auteurId: null, idNeuf: idsDeTest, rng: desDuTest });

  it('qui reçoit la Corruption : exactement le fait écarté, aucune ligne, la Corruption inchangée', () => {
    const c = hero({ activeEffects: ABRI, corruption: 2 });
    expect(exposer(c)).toEqual([{ sorte: 'fait', nom: 'Cobaye', fait: { genre: 'corruption', cible: 'h', camp: 'groupe', valeur: 0, contre: 'protection' } }]);
    expect(c.corruption).toBe(2);
  });

  it('qui ne reçoit pas la Corruption : rien n’est dit', () => {
    expect(exposer(combattantDeTest({ kind: 'ennemi', porteurDeFiche: FICHE_DE_TEST, activeEffects: ABRI }))).toEqual([]);
  });
});

describe('formules des opérations sous le catalogue de la partie', () => {
  it('emploie la même règle pour estimer la durée et la poser dans un effet actif', () => {
    const regle = 'test-largeur-bandes-auto';
    const catalogue = (valeur: number) => catalogueDeTest({
      'reglesOptionnelles.json': REGLES_DES_FLUX,
      regles: { [regle]: valeur },
    });
    const duree = { rule: regle } satisfies Formula;
    const jouer = (catalogue: Catalogue) => {
      const cible = hero();
      applyOps(cible, [{ op: 'charMod', characteristic: 'force', mod: 10, durationRounds: duree }],
        { catalogue, auteurId: null, idNeuf: idsDeTest, rng: desDuTest });
      return { estimee: formulaExpectation(duree, cible, catalogue), posee: cible.activeEffects?.[0]?.duration };
    };
    const a = catalogue(2);
    const b = catalogue(7);
    expect(jouer(a)).toEqual({ estimee: 2, posee: { scale: 'rounds', left: 2 } });
    expect(jouer(b)).toEqual({ estimee: 7, posee: { scale: 'rounds', left: 7 } });
    expect(jouer(a)).toEqual({ estimee: 2, posee: { scale: 'rounds', left: 2 } });
  });
});

describe('amputation sous le catalogue de l’opération', () => {
  it('pose la séquelle que le catalogue de l’op déclare, avec sa plaie', () => {
    const source = { book: 'livre-de-base' as const, page: 180 };
    const catalogue = catalogueDeTest({
      'traumas.json': [
        { id: 'amputation-plaie', type: 'traumas', label: 'Plaie du témoin', desc: 'Plaie du témoin.', needsSurgery: true, amputation: true, source },
        { id: 'moignon-du-temoin', type: 'traumas', label: 'Moignon du témoin', desc: 'Moignon du témoin.', amputation: true, source },
      ],
    });
    const moignon = idDeFixtureSousCatalogue('trauma', 'moignon-du-temoin', undefined, catalogue);
    expect(entreeDe('traumas', moignon, cat)).toBeUndefined();
    const c = hero();
    applyOps(c, [{ op: 'amputer', sequels: [moignon], loc: 'brasD' }], { catalogue, auteurId: null, idNeuf: idsDeTest, rng: desDuTest });
    expect(c.traumas?.map((t) => [t.traumaId, t.label, t.location])).toEqual([
      ['amputation-plaie', 'Plaie du témoin', 'brasD'],
      ['moignon-du-temoin', 'Moignon du témoin', 'brasD'],
    ]);
  });
});

describe('resolveFormula', () => {
  it('littéral, (Bonus de X), (X) pleine, dés (RNG seedable)', () => {
    const c = hero(); // FM 38 → BFM 3 ; E 45 → BE 4
    expect(resolveFormula(7, c, desDuTest, undefined, undefined, undefined, undefined, undefined, undefined, cat)).toBe(7);
    expect(resolveFormula({ bonusOf: 'force-mentale' }, c, desDuTest, undefined, undefined, undefined, undefined, undefined, undefined, cat)).toBe(3);
    expect(resolveFormula({ bonusOf: 'endurance' }, c, desDuTest, undefined, undefined, undefined, undefined, undefined, undefined, cat)).toBe(4);
    expect(resolveFormula({ charOf: 'force-mentale' }, c, desDuTest, undefined, undefined, undefined, undefined, undefined, undefined, cat)).toBe(38);
    const rng = makeRNG(42);
    const v = resolveFormula({ dice: { n: 1, sides: 10, plus: 2 } }, c, rng, undefined, undefined, undefined, undefined, undefined, undefined, cat);
    expect(v).toBeGreaterThanOrEqual(3);
    expect(v).toBeLessThanOrEqual(12);
    // Déterminisme au seed
    expect(resolveFormula({ dice: { n: 1, sides: 10, plus: 2 } }, c, makeRNG(42), undefined, undefined, undefined, undefined, undefined, undefined, cat)).toBe(v);
  });

  it('(Bonus de X) se résout contre la caractéristique EFFECTIVE (buffs compris)', () => {
    const c = hero({ activeEffects: [{ label: 'Buff', characteristic: 'force-mentale', bonus: 10, duration: { scale: 'rounds', left: 3 } }] });
    expect(resolveFormula({ bonusOf: 'force-mentale' }, c, desDuTest, undefined, undefined, undefined, undefined, undefined, undefined, cat)).toBe(4); // 38+10 → 48 → bonus 4
  });
});

describe('`{minimum, of}` — la borne basse est un terme de la formule (AA 07 l.113, LDB 18 l.110)', () => {
  /** « inutilisable pour 1d10 – (Bonus d'Endurance) Rounds (minimum de 1) ». */
  const CHOC_AU_BRAS: Formula = { minimum: 1, of: { sum: [{ dice: { n: 1, sides: 10 } }, { times: { of: { bonusOf: 'endurance' }, factor: -1 } }] } };
  const de = deFixe;

  it('BE 10 : la borne mord — 1 Round, jamais 0 ni négatif', () => {
    const c = hero({ characteristics: { ...hero().characteristics, endurance: 100 } }); // BE 10
    expect(resolveFormula(CHOC_AU_BRAS, c, de(1), undefined, undefined, undefined, undefined, undefined, undefined, cat)).toBe(1); // 1 − 10 = −9 → 1
    expect(resolveFormula(CHOC_AU_BRAS, c, de(10), undefined, undefined, undefined, undefined, undefined, undefined, cat)).toBe(1); // 10 − 10 = 0 → 1
  });

  it('BE 4 : la borne ne touche pas une durée déjà au-dessus', () => {
    const c = hero(); // E 45 → BE 4
    expect(resolveFormula(CHOC_AU_BRAS, c, de(10), undefined, undefined, undefined, undefined, undefined, undefined, cat)).toBe(6); // 10 − 4
    expect(resolveFormula(CHOC_AU_BRAS, c, de(5), undefined, undefined, undefined, undefined, undefined, undefined, cat)).toBe(1); // 5 − 4 = 1 : la borne n’ajoute rien
  });

  it('`isValidFormula` accepte la borne, refuse une borne non numérique ou un `of` absent', () => {
    expect(isValidFormula(CHOC_AU_BRAS)).toBe(true);
    expect(isValidFormula({ minimum: 'x', of: 3 })).toBe(false);
    expect(isValidFormula({ minimum: 1 })).toBe(false);
  });

  it('`formulaExpectation` n’est jamais sous la borne', () => {
    const c = hero({ characteristics: { ...hero().characteristics, endurance: 100 } });
    expect(formulaExpectation(CHOC_AU_BRAS, c, cat)).toBe(1); // E[1d10] 5,5 − 10 = −4,5 → 1
    expect(formulaExpectation({ minimum: 1, of: 7 }, c, cat)).toBe(7);
  });
});

/** LDB 85 l.324 */
describe('`{parTranche, of}` — le nombre de tranches entières d’une valeur', () => {
  it('compte les tranches entières, borné par `{minimum}` quand la règle le dit', () => {
    const c = hero();
    expect(resolveFormula({ parTranche: 5, of: 15 }, c, desDuTest, undefined, undefined, undefined, undefined, undefined, undefined, cat)).toBe(3);
    expect(resolveFormula({ parTranche: 5, of: 14 }, c, desDuTest, undefined, undefined, undefined, undefined, undefined, undefined, cat)).toBe(2);
    expect(resolveFormula({ minimum: 1, of: { parTranche: 5, of: 4 } }, c, desDuTest, undefined, undefined, undefined, undefined, undefined, undefined, cat)).toBe(1);
    expect(formulaExpectation({ parTranche: 5, of: 12 }, c, cat)).toBe(2);
  });
  it('lit les Blessures infligées du contexte', () => {
    const c = hero();
    expect(resolveFormula({ parTranche: 5, of: { woundsDealt: true } }, c, desDuTest, undefined, undefined, undefined, undefined, 11, undefined, cat)).toBe(2);
  });
  it('`isValidFormula` refuse une tranche nulle, négative ou non entière', () => {
    expect(isValidFormula({ parTranche: 5, of: 3 })).toBe(true);
    expect(isValidFormula({ parTranche: 0, of: 3 })).toBe(false);
    expect(isValidFormula({ parTranche: -5, of: 3 })).toBe(false);
    expect(isValidFormula({ parTranche: 2.5, of: 3 })).toBe(false);
    expect(isValidFormula({ parTranche: 5 })).toBe(false);
  });
});

describe('AUCUN plancher de durée au moteur — toute échelle rend ce que la formule dit', () => {
  it('horloge d’une op (`durationMinutes`/`durationHours`) : l’échéance est `now`, pas `now + 1`', () => {
    const c = hero();
    applyOps(c, [{ op: 'charMod', characteristic: 'agilite', mod: -10, durationMinutes: 0 }], { catalogue: cat, auteurId: null, idNeuf: idsDeTest, rng: desDuTest, label: 'Écorce', now: 100 });
    expect(c.activeEffects![0].duration).toEqual({ scale: 'clock', until: 100 });
  });

  it('État posé par une op `condition` : 0 Round et échéance nue, en Rounds comme à l’horloge', () => {
    const rounds = hero();
    applyOps(rounds, [{ op: 'condition', id: { id: 'sonne' }, durationRounds: 0 }], { catalogue: cat, auteurId: null, idNeuf: idsDeTest, rng: desDuTest, label: 'Sort' });
    expect(rounds.conditions[0]).toMatchObject({ id: 'sonne', roundsLeft: 0 });

    const horloge = hero();
    applyOps(horloge, [{ op: 'condition', id: { id: 'sonne' }, durationMinutes: 0 }], { catalogue: cat, auteurId: null, idNeuf: idsDeTest, rng: desDuTest, label: 'Sort', now: 100 });
    expect(horloge.conditions[0]).toMatchObject({ id: 'sonne', untilTime: 100 });
  });

  it('`castPenalty` : Rounds, minutes, heures et jours rendent la formule nue', () => {
    const c = hero();
    applyOps(c, [{ op: 'castPenalty', mod: -10, rounds: 0 }], { catalogue: cat, auteurId: null, idNeuf: idsDeTest, rng: desDuTest, label: 'Contrecoup' });
    expect(c.castPenalties![0].roundsLeft).toBe(0);
    applyOps(c, [{ op: 'castPenalty', mod: -10, minutes: 0 }], { catalogue: cat, auteurId: null, idNeuf: idsDeTest, rng: desDuTest, label: 'Contrecoup', now: 100 });
    expect(c.castPenalties![1].untilTime).toBe(100);
    applyOps(c, [{ op: 'castPenalty', mod: -10, hours: 0 }], { catalogue: cat, auteurId: null, idNeuf: idsDeTest, rng: desDuTest, label: 'Contrecoup', now: 100 });
    expect(c.castPenalties![2].untilTime).toBe(100);
    applyOps(c, [{ op: 'castPenalty', mod: -10, days: 0 }], { catalogue: cat, auteurId: null, idNeuf: idsDeTest, rng: desDuTest, label: 'Contrecoup', now: 100 });
    expect(c.castPenalties![3].untilTime).toBe(100);
  });
});

describe("op:'wounds' mode COUP D'ARME (S1) — délègue à woundsFromHit (qualités/armure/localisation)", () => {
  const sword = (qualities: { id: string; value?: number }[] = []): Weapon =>
    ({ label: 'Épée', type: 'melee', damage: { flat: 4, plusBF: true }, qualities, reach: 'Moyenne' }) as unknown as Weapon;

  it("weaponHit:true + ctx.weapon → Blessures == woundsFromHit (mêmes BE + PA à la localisation)", () => {
    const c = hero({ wounds: blessuresDeBase(30), armour: { tete: 0, brasG: 0, brasD: 0, corps: 3, jambeG: 0, jambeD: 0 } });
    const w = sword();
    const expected = woundsFromHit(w, c, 'corps', 12, 0, 1, undefined, cat); // 12 − BE(4) − PA(3) = 5
    const before = c.wounds.current;
    applyOps(c, [{ op: 'wounds', amount: 12, weaponHit: true }], { catalogue: cat, auteurId: null, idNeuf: idsDeTest, rng: desDuTest, weapon: w, location: 'corps' });
    expect(before - c.wounds.current).toBe(expected);
    expect(expected).toBe(5);
  });

  it("respecte la LOCALISATION du contexte (PA d'une autre localisation)", () => {
    const c = hero({ wounds: blessuresDeBase(30), armour: { tete: 5, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 } });
    const w = sword();
    const before = c.wounds.current;
    applyOps(c, [{ op: 'wounds', amount: 12, weaponHit: true }], { catalogue: cat, auteurId: null, idNeuf: idsDeTest, rng: desDuTest, weapon: w, location: 'tete' }); // 12 − 4 − 5 = 3
    expect(before - c.wounds.current).toBe(woundsFromHit(w, c, 'tete', 12, 0, 1, undefined, cat));
  });

  it("réutilise les QUALITÉS de l'arme (Perforante) via woundsFromHit — équivalence par construction", () => {
    const c = hero({ wounds: blessuresDeBase(30), armour: { tete: 0, brasG: 0, brasD: 0, corps: 4, jambeG: 0, jambeD: 0 } });
    const w = sword([{ id: 'perforante' }]);
    const before = c.wounds.current;
    applyOps(c, [{ op: 'wounds', amount: 12, weaponHit: true }], { catalogue: cat, auteurId: null, idNeuf: idsDeTest, rng: desDuTest, weapon: w, location: 'corps' });
    expect(before - c.wounds.current).toBe(woundsFromHit(w, c, 'corps', 12, 0, 1, undefined, cat));
  });

  it("weaponHit SANS ctx.weapon → repli en mode Formula (défaut : ignore BE+PA)", () => {
    const c = hero({ wounds: blessuresDeBase(30), armour: { tete: 0, brasG: 0, brasD: 0, corps: 3, jambeG: 0, jambeD: 0 } });
    const before = c.wounds.current;
    applyOps(c, [{ op: 'wounds', amount: 12, weaponHit: true }], { catalogue: cat, auteurId: null, idNeuf: idsDeTest, rng: desDuTest }); // pas d'arme → Formula : 12 brut
    expect(before - c.wounds.current).toBe(12);
  });

  it("mode Formula INCHANGÉ (sans weaponHit) : ignore BE+PA par défaut, déduit si flags", () => {
    const c = hero({ wounds: blessuresDeBase(30), armour: { tete: 0, brasG: 0, brasD: 0, corps: 3, jambeG: 0, jambeD: 0 } });
    const b1 = c.wounds.current;
    applyOps(c, [{ op: 'wounds', amount: 10 }], { catalogue: cat, auteurId: null, idNeuf: idsDeTest, rng: desDuTest }); // défaut : 10 brut
    expect(b1 - c.wounds.current).toBe(10);
    const b2 = c.wounds.current;
    applyOps(c, [{ op: 'wounds', amount: 10, ignoreTB: false, ignoreAP: false }], { catalogue: cat, auteurId: null, idNeuf: idsDeTest, rng: desDuTest }); // 10 − BE(4) − PA(3) = 3
    expect(b2 - c.wounds.current).toBe(3);
  });
});

describe('applyOps — opérations unitaires', () => {
  it('wounds : perte directe centralisée (Avantage purgé, À Terre à 0 PB)', () => {
    const c = hero({ advantage: elanFixe(2), wounds: blessuresDeBase(12, 3) });
    const lines = applyOps(c, [{ op: 'wounds', amount: 5 }], { catalogue: cat, auteurId: null, idNeuf: idsDeTest, rng: desDuTest });
    expect(c.wounds.current).toBe(0);
    expect(c.advantage).toBe(0);
    expect(c.conditions.some((x) => x.id === 'a-terre')).toBe(true);
    expect(faitsDe(lines)[0], 'le journal compte les Blessures réellement perdues (#2915)').toMatchObject({ genre: 'blessures', valeur: -3 });
  });

  it('wounds extraAP : PA situationnels du coup déduits AVEC les PA de Localisation (poupe/Bélier de collision)', () => {
    // E 45 → BE 4 ; armour.corps 0. Sans extraAP : 10 − 4 = 6 PB perdus ; avec extraAP 2 : 10 − 4 − 2 = 4.
    const a = hero({ wounds: blessuresDeBase(12) });
    applyOps(a, [{ op: 'wounds', amount: 10, ignoreTB: false, ignoreAP: false }], { catalogue: cat, auteurId: null, idNeuf: idsDeTest, rng: desDuTest });
    expect(a.wounds.current).toBe(12 - 6);
    const b = hero({ wounds: blessuresDeBase(12) });
    applyOps(b, [{ op: 'wounds', amount: 10, ignoreTB: false, ignoreAP: false, extraAP: 2 }], { catalogue: cat, auteurId: null, idNeuf: idsDeTest, rng: desDuTest });
    expect(b.wounds.current).toBe(12 - 4); // 2 PB de moins perdus — la mitigation reste DANS l'op
  });

  it('wounds ignoreAP:false : les PA déduits sont les PA effectifs, effets actifs compris (LDB 47 Armure Aethyrique)', () => {
    // E 45 → BE 4 ; corps 3 PA + 1 PA d'effet : 10 − 4 − 4 = 2.
    const c = hero({ wounds: blessuresDeBase(12), armour: { tete: 0, brasG: 0, brasD: 0, corps: 3, jambeG: 0, jambeD: 0 }, activeEffects: [{ label: 'Armure Aethyrique', bonus: 0, duration: { rounds: 3 }, apAll: 1 }] as never });
    applyOps(c, [{ op: 'wounds', amount: 10, ignoreTB: false, ignoreAP: false }], { catalogue: cat, auteurId: null, idNeuf: idsDeTest, rng: desDuTest });
    expect(c.wounds.current).toBe(12 - 2);
  });

  it('wounds apFrom:least : la matière se contourne à la Localisation dont les PA sont lus (LDB 16 l.84 ; LDB 48 l.106)', () => {
    // Tête : 1 PA de cuir (calotte) ; ailleurs 2 PA de métal du Trait. La moins protégée est la Tête, sans métal :
    // rien n'est ignoré, 10 − 4 − 1 = 5.
    const calotte = { uid: 'c1', name: 'Calotte de cuir', subType: 'cuir-souple', kind: 'armor', pa: 1, locs: ['tete'], equipped: true, qualities: [] } as never;
    const c = hero({
      wounds: blessuresDeBase(12), items: [calotte],
      traits: [{ id: 'armure', parLocalisation: { tete: 0, brasG: 2, brasD: 2, corps: 2, jambeG: 2, jambeD: 2 }, matiere: 'metal' }],
      armour: { tete: 1, brasG: 2, brasD: 2, corps: 2, jambeG: 2, jambeD: 2 },
    });
    applyOps(c, [{ op: 'wounds', amount: 10, ignoreTB: false, ignoreAP: false, apFrom: 'least', bypassArmour: 'metal' }], { catalogue: cat, auteurId: null, idNeuf: idsDeTest, rng: desDuTest });
    expect(c.wounds.current).toBe(12 - 5);
  });

  it('heal : plafonné au max de Blessures', () => {
    const c = hero({ wounds: blessuresDeBase(12, 10) });
    applyOps(c, [{ op: 'heal', amount: 5 }], { catalogue: cat, auteurId: null, idNeuf: idsDeTest, rng: desDuTest });
    expect(c.wounds.current).toBe(12);
  });

  it('heal : munition Empaleuse logée bloque le soin (LDB 62 l.250, plafonné SOURCE UNIQUE `applyHealWounds`)', () => {
    const c = hero({ wounds: blessuresDeBase(12, 8), conditions: [{ id: 'munition-logee', value: 1 }] });
    const lines = applyOps(c, [{ op: 'heal', amount: 5 }], { catalogue: cat, auteurId: null, idNeuf: idsDeTest, rng: desDuTest });
    expect(c.wounds.current).toBe(11); // 12 − 1 munition logée, pas 13→12
    expect(faitsDe(lines)).toContainEqual(expect.objectContaining({ genre: 'blessures', cible: c.id, valeur: 3 })); // le fait porte le montant EFFECTIF (post-plafond), pas les 5 demandés
  });

  it('healCaster : munition Empaleuse logée sur le LANCEUR bloque son propre soin', () => {
    const caster = hero({ id: 'c', wounds: blessuresDeBase(12, 8), conditions: [{ id: 'munition-logee', value: 1 }] });
    const target = hero({ id: 't', wounds: blessuresDeBase(12, 10) });
    applyOps(target, [{ op: 'healCaster', amount: 5 }], { catalogue: cat, auteurId: caster.id, idNeuf: idsDeTest, rng: desDuTest, caster });
    expect(caster.wounds.current).toBe(11);
    expect(target.wounds.current).toBe(10); // le lanceur est soigné, pas la cible
  });

  it('lifeSteal : munition Empaleuse logée sur le drainEUR bloque le PV rendu par le vol de vie', () => {
    const drainer = hero({ id: 'd', wounds: blessuresDeBase(12, 8), conditions: [{ id: 'munition-logee', value: 1 }] });
    const victim = hero({ id: 'v' });
    const lines = applyOps(victim, [{ op: 'lifeSteal', num: 1, den: 1 }], { catalogue: cat, auteurId: drainer.id, idNeuf: idsDeTest, rng: desDuTest, caster: drainer, woundsDealt: 6 });
    expect(drainer.wounds.current).toBe(11); // 8+6=14 → plafonné à 12−1=11
    expect(faitsDe(lines)).toContainEqual(expect.objectContaining({ genre: 'blessures', cible: drainer.id, valeur: 3, vol: true })); // 11−8 = 3 réellement rendues, pas les 6 « dealt »
  });

  it('lifeSteal : sans munition logée, le montant rendu reste inchangé (non-régression)', () => {
    const drainer = hero({ id: 'd', wounds: blessuresDeBase(12, 2) });
    const victim = hero({ id: 'v' });
    applyOps(victim, [{ op: 'lifeSteal', num: 1, den: 2 }], { catalogue: cat, auteurId: drainer.id, idNeuf: idsDeTest, rng: desDuTest, caster: drainer, woundsDealt: 6 });
    expect(drainer.wounds.current).toBe(5); // floor(6/2)=3 rendus, plafond sans effet
  });

  it('giveTrapping : crée l’objet du catalogue dans l’inventaire, échelle au DR', () => {
    const c = hero({ items: [] });
    // Générosité de Manann : 1 Ration + 1 par +2 DR → à DR 4, 1 + floor(4/2) = 3 Rations.
    applyOps(c, [{ op: 'giveTrapping', objet: { id: provision }, perSL: { every: 2, amount: 1 } }], { catalogue: cat, auteurId: null, idNeuf: idsDeTest, rng: desDuTest, issue: issueDeMarge(4) });
    const rations = (c.items ?? []).filter((it) => it.trappingId === provision);
    expect(rations.length).toBe(3);
  });

  it('giveTrapping `aLUnite` : le nombre compte les unités d’une munition vendue par lot, une seule pile (LSS 42 l.79)', () => {
    const c = hero({ items: [] });
    applyOps(c, [{ op: 'giveTrapping', objet: { id: 'fleche' }, count: 12, perSL: { every: 1, amount: 1 }, aLUnite: true }], { catalogue: cat, auteurId: null, idNeuf: idsDeTest, rng: desDuTest, issue: issueDeMarge(3) });
    expect((c.items ?? []).map((it) => it.qty)).toEqual([15]);
  });

  it.each([[0, 1], [1, 1], [2, 2], [3, 2], [4, 3]])('giveTrapping `parTranche` : à %i DR, 2 et 2 par DR font %i objets par tranche de 3, un au moins', (sl, objets) => {
    const c = hero({ items: [] });
    applyOps(c, [{ op: 'giveTrapping', objet: { id: provision }, count: 2, perSL: { every: 1, amount: 2 }, parTranche: 3 }], { catalogue: cat, auteurId: null, idNeuf: idsDeTest, rng: desDuTest, issue: issueDeMarge(sl) });
    expect((c.items ?? []).filter((it) => it.trappingId === provision).length).toBe(objets);
  });

  it('giveTrapping : le prix tiré à la remise est posé sur l’objet reçu', () => {
    const c = hero({ items: [] });
    applyOps(c, [{ op: 'giveTrapping', custom: 'Ornement', price: { gold: { dice: { n: 1, sides: 10 } }, silver: 0, brass: 0 } }], { catalogue: cat, auteurId: null, idNeuf: idsDeTest, rng: deFixe(3) });
    expect(c.items?.find((it) => it.label === 'Ornement')?.valeurDeMarche).toEqual({ gold: 3, silver: 0, brass: 0 });
  });

  it('giveTrapping : nom inconnu → objet CUSTOM (jamais null, comme l’Effet de scène)', () => {
    const c = hero({ items: [] });
    applyOps(c, [{ op: 'giveTrapping', custom: 'Babiole onirique XYZ' }], { catalogue: cat, auteurId: null, idNeuf: idsDeTest, rng: desDuTest });
    expect((c.items ?? []).some((it) => it.label === 'Babiole onirique XYZ')).toBe(true);
  });

  it('grantTrait onlyGroups (Bannissement) : l’octroi n’atteint que Mort-vivant/Démon', () => {
    const undead = hero({ groups: ['mort-vivant'] });
    const human = hero({ groups: ['humain'] });
    const op: GameOp = { op: 'grantTrait', trait: { id: traitAccorde }, onlyGroups: ['mort-vivant', 'demon'] };
    applyOps(undead, [op], { catalogue: cat, auteurId: null, idNeuf: idsDeTest, rng: desDuTest });
    applyOps(human, [op], { catalogue: cat, auteurId: null, idNeuf: idsDeTest, rng: desDuTest });
    expect(hasTraitKey(undead.traits, traitAccorde)).toBe(true);
    expect(hasTraitKey(human.traits, traitAccorde)).toBe(false); // gate de Groupe : non affecté
  });

  it('grantTrait : le porteur rejoint le Groupe tant qu’il porte le Trait qui l’accorde (LDB 85 l.94)', () => {
    const c = hero({ groups: ['humain'] });
    const ctx = { catalogue: cat, idNeuf: idsDeTest, rng: desDuTest, auteurId: null, source: { kind: 'sort' as const, id: 'sort-fixture' } };
    applyOps(c, [{ op: 'grantTrait', trait: { id: traitDeGroupe } }], ctx);
    expect(groupMatch('demon', groupesDe(c, cat), cat)).toBe(true);
    applyOps(c, [{ op: 'removeTrait', trait: { id: traitDeGroupe } }], ctx);
    expect(groupMatch('demon', groupesDe(c, cat), cat)).toBe(false);
  });

  it('condition : ajout avec valeur en formule (Bonus de FM du référent caster)', () => {
    const caster = hero({ id: 'c', label: 'Lanceur', characteristics: { ...hero().characteristics, 'force-mentale': 52 } });
    const c = hero();
    applyOps(c, [{ op: 'condition', id: { id: 'hemorragique' }, value: { bonusOf: 'force-mentale' } }], { catalogue: cat, auteurId: caster.id, idNeuf: idsDeTest, rng: desDuTest, caster });
    expect(c.conditions.find((x) => x.id === 'hemorragique')?.value).toBe(5);
  });

  it('removeCondition sans nom : retire le 1er État porté ; sans État, sans objet : ni effet ni ligne', () => {
    const c = hero({ conditions: [{ id: 'extenue', value: 2 }] });
    const lines = applyOps(c, [{ op: 'removeCondition' }], { catalogue: cat, auteurId: null, idNeuf: idsDeTest, rng: desDuTest });
    expect(c.conditions.find((x) => x.id === 'extenue')?.value).toBe(1);
    expect(faitsDe(lines)).toEqual([expect.objectContaining({ genre: 'etat', id: 'extenue', valeur: -1 })]);
    const sain = hero();
    expect(applyOps(sain, [{ op: 'removeCondition' }], { catalogue: cat, auteurId: null, idNeuf: idsDeTest, rng: desDuTest })).toEqual([]);
  });

  it('charMod : durée du contexte (sort), un fait `effet` par Caractéristique', () => {
    const c = hero();
    const lines = applyOps(
      c,
      [
        { op: 'charMod', characteristic: 'agilite', mod: -10 },
        { op: 'charMod', characteristic: 'dexterite', mod: -10 },
      ],
      { catalogue: cat, auteurId: null, idNeuf: idsDeTest, rng: desDuTest, label: 'Écorce', defaultDurationRounds: 6 },
    );
    expect(c.activeEffects).toHaveLength(2);
    expect(c.activeEffects![0]).toMatchObject({ label: 'Écorce', characteristic: 'agilite', bonus: -10, duration: { scale: 'rounds', left: 6 } });
    expect(faitsDe(lines)).toEqual([
      { genre: 'effet', cible: c.id, camp: 'groupe', op: { op: 'charMod', characteristic: 'agilite', mod: -10 }, valeur: 1, duree: { rounds: 6 } },
      { genre: 'effet', cible: c.id, camp: 'groupe', op: { op: 'charMod', characteristic: 'dexterite', mod: -10 }, valeur: 1, duree: { rounds: 6 } },
    ]);
  });

  it('sourceSpell : marque les ActiveEffect POSÉS du sort (NI/identité), pas les pré-existants (Dissipation LDB 46)', () => {
    const c = hero({ activeEffects: [{ label: 'Vieux buff', characteristic: 'force-mentale', bonus: 10, duration: { scale: 'rounds', left: 3 } }] });
    const spell = { spellId: 'ecorce', ni: 4, casterId: 'mage-1', label: 'Écorce' };
    applyOps(c, [{ op: 'charMod', characteristic: 'agilite', mod: -10 }], { catalogue: cat, auteurId: null, idNeuf: idsDeTest, rng: desDuTest, label: 'Écorce', defaultDurationRounds: 6, sourceSpell: spell });
    const old = c.activeEffects!.find((e) => e.label === 'Vieux buff')!;
    const posed = c.activeEffects!.find((e) => e.characteristic === 'agilite')!;
    expect(old.spell).toBeUndefined(); // pré-existant : non marqué
    expect(posed.spell).toEqual(spell); // posé par CE sort : marqué (identité + NI)
  });

  it('charMod : durée permanente par défaut → un fait sans durée', () => {
    const c = hero();
    const lines = applyOps(c, [{ op: 'charMod', characteristic: 'endurance', mod: 20 }], { catalogue: cat, auteurId: null, idNeuf: idsDeTest, rng: desDuTest, label: 'Armure' });
    expect(c.activeEffects![0].duration).toEqual({ scale: "permanent" });
    expect(faitsDe(lines)).toEqual([{ genre: 'effet', cible: c.id, camp: 'groupe', op: { op: 'charMod', characteristic: 'endurance', mod: 20 }, valeur: 1 }]);
  });

  // #125 — Aux Armes « main/bras inutilisable Nd10[-BE] Rounds » (l.2557/2562/2588) : effet TEMPORAIRE,
  // durée intrinsèque à l'entrée de Critique (pas du ctx — la résolution AA n'en porte pas).
  it("maxWeaponHands : durationRounds INLINE → ActiveEffect à durée ROUNDS, indépendant du ctx", () => {
    const c = hero();
    const rng = makeRNG(7);
    applyOps(c, [{ op: 'maxWeaponHands', hands: 1, durationRounds: { dice: { n: 1, sides: 10 } } }], { catalogue: cat, auteurId: null, idNeuf: idsDeTest, rng });
    expect(c.activeEffects).toHaveLength(1);
    const eff = c.activeEffects![0];
    expect(eff.passive).toContainEqual(expect.objectContaining({ op: 'maxWeaponHands', hands: 1 }));
    expect(eff.duration.scale).toBe('rounds');
    if (eff.duration.scale === 'rounds') {
      expect(eff.duration.left).toBeGreaterThanOrEqual(1);
      expect(eff.duration.left).toBeLessThanOrEqual(10);
    }
  });

  it('maxWeaponHands : sans durationRounds → comportement INCHANGÉ (durée du ctx, rétro-compatible)', () => {
    const c = hero();
    applyOps(c, [{ op: 'maxWeaponHands', hands: 1 }], { catalogue: cat, auteurId: null, idNeuf: idsDeTest, rng: desDuTest, defaultDurationRounds: 3 });
    expect(c.activeEffects![0].duration).toEqual({ scale: 'rounds', left: 3 });
  });

  it('maxWeaponHands : « 1d10 – (Bonus d’Endurance) Rounds (minimum de 1) » — la borne est DANS la formule (AA 07 l.113)', () => {
    const c = hero({ characteristics: { ...hero().characteristics, endurance: 45 } }); // BE 4
    const rng: RNG = deFixe(1); // 1d10 tiré au plus bas (1) − BE 4 → −3, borné à 1 par `{minimum}`
    applyOps(c, [{
      op: 'maxWeaponHands', hands: 1,
      durationRounds: { minimum: 1, of: { sum: [{ dice: { n: 1, sides: 10 } }, { times: { of: { bonusOf: 'endurance' }, factor: -1 } }] } },
    }], { catalogue: cat, auteurId: null, idNeuf: idsDeTest, rng });
    expect(c.activeEffects![0].duration).toEqual({ scale: 'rounds', left: 1 });
  });

  // #193 — Souffle coupé (LDB 18-Traumatisme) : « Mouvement réduit de moitié pendant 1d10 Rounds »,
  // MÊME patron que maxWeaponHands.durationRounds ci-dessus.
  it("moveScale : durationRounds INLINE → ActiveEffect à durée ROUNDS, indépendant du ctx", () => {
    const c = hero();
    const rng = makeRNG(7);
    applyOps(c, [{ op: 'moveScale', num: 1, den: 2, durationRounds: { dice: { n: 1, sides: 10 } } }], { catalogue: cat, auteurId: null, idNeuf: idsDeTest, rng });
    expect(c.activeEffects).toHaveLength(1);
    const eff = c.activeEffects![0];
    expect(eff.passive).toContainEqual(expect.objectContaining({ op: 'moveScale', num: 1, den: 2 }));
    expect(eff.duration.scale).toBe('rounds');
    if (eff.duration.scale === 'rounds') {
      expect(eff.duration.left).toBeGreaterThanOrEqual(1);
      expect(eff.duration.left).toBeLessThanOrEqual(10);
    }
  });

  it('moveScale : sans durationRounds → comportement INCHANGÉ (durée du ctx, rétro-compatible)', () => {
    const c = hero();
    applyOps(c, [{ op: 'moveScale', num: 1, den: 2 }], { catalogue: cat, auteurId: null, idNeuf: idsDeTest, rng: desDuTest, defaultDurationRounds: 3 });
    expect(c.activeEffects![0].duration).toEqual({ scale: 'rounds', left: 3 });
  });

  // #193 — Épaule luxée/Genou démis (LDB/AA) : `testMod.weaponHand`/`testMod.movementOnly` (portée MEMBRE
  // d'une pénalité de récupération) sont COPIÉS sur l'ActiveEffect (testModHand/testModMovementOnly),
  // lus par combatValue/defenseValue/testValue (cf. weapon-spec.test.ts pour la consommation).
  it("testMod : weaponHand/movementOnly COPIÉS sur l'ActiveEffect (testModHand/testModMovementOnly)", () => {
    const c = hero();
    applyOps(c, [{ op: 'testMod', characteristic: 'capacite-de-combat', amount: -10, weaponHand: 'main' }], { catalogue: cat, auteurId: null, idNeuf: idsDeTest, rng: desDuTest, defaultDurationRounds: 9999 });
    applyOps(c, [{ op: 'testMod', characteristic: 'agilite', amount: -10, movementOnly: true }], { catalogue: cat, auteurId: null, idNeuf: idsDeTest, rng: desDuTest, defaultDurationRounds: 9999 });
    expect(c.activeEffects).toHaveLength(2);
    expect(c.activeEffects![0]).toMatchObject({ testMod: -10, testModChar: 'capacite-de-combat', testModHand: 'main' });
    expect(c.activeEffects![0].testModMovementOnly).toBeUndefined();
    expect(c.activeEffects![1]).toMatchObject({ testMod: -10, testModChar: 'agilite', testModMovementOnly: true });
    expect(c.activeEffects![1].testModHand).toBeUndefined();
  });

  it('skillMod/testMod : `pourLaProchaineAventure` dure une aventure, `groupes` se copie sur l’effet', () => {
    const c = hero();
    const ctx = { catalogue: cat, auteurId: null, idNeuf: idsDeTest, rng: desDuTest, defaultDurationRounds: 3 };
    applyOps(c, [
      { op: 'testMod', amount: 2, unite: 'dr', groupes: ['groupe-de-fixture' as never], pourLaProchaineAventure: 'jusquALaFin' },
      { op: 'skillMod', skill: { id: 'charme' }, mod: 10, pourLaProchaineAventure: 'jusquALaFin' },
    ], ctx);
    expect(c.activeEffects!.map((e) => e.duration)).toEqual([{ scale: 'adventure' }, { scale: 'adventure' }]);
    expect(c.activeEffects![0].testModGroupes).toEqual(['groupe-de-fixture']);
  });

  // (Un Test imbriqué est un nœud Flow `{kind:'test'}` résolu cadence-aware (héros manuel = jet
  //  influençable, ennemi = inline). Sa résolution + branches + gates sont couvertes par
  //  `noyau/combat/run-combat-flow.hors-store.test.ts` et `engine/decisionDuTest.test.ts`.)

  // #153 — Aux Armes « −10 Agilité pendant 1d10 jours » (corps « Bleus aux côtes ») : durée d'HORLOGE
  // intrinsèque au charMod (même patron que `condition.durationHours`), résolue depuis `ctx.now`.
  describe('charMod : durationHours/durationMinutes (#153)', () => {
    it('durationHours → ActiveEffect à durée CLOCK (until = ctx.now + heures×60), indépendant de defaultDurationRounds', () => {
      const c = hero();
      applyOps(c, [{ op: 'charMod', characteristic: 'agilite', mod: -10, durationHours: 240 }], { catalogue: cat, auteurId: null, idNeuf: idsDeTest, rng: desDuTest, now: 1000, defaultDurationRounds: 3 });
      expect(c.activeEffects).toHaveLength(1);
      expect(c.activeEffects![0].duration).toEqual({ scale: 'clock', until: 1000 + 240 * 60 });
    });

    it('durationHours en Formula (1d10 × 24, « 1d10 jours ») résolue au seed', () => {
      const c = hero();
      const rng: RNG = deFixe(1); // 1d10 au plus bas → 1 jour = 24 h = 1440 min
      applyOps(c, [{ op: 'charMod', characteristic: 'agilite', mod: -10, durationHours: { times: { of: { dice: { n: 1, sides: 10 } }, factor: 24 } } }], { catalogue: cat, auteurId: null, idNeuf: idsDeTest, now: 0, rng });
      expect(c.activeEffects![0].duration).toEqual({ scale: 'clock', until: 1440 });
    });

    it('sans durationRounds/durationHours → comportement INCHANGÉ (durée du ctx)', () => {
      const c = hero();
      applyOps(c, [{ op: 'charMod', characteristic: 'agilite', mod: -10 }], { catalogue: cat, auteurId: null, idNeuf: idsDeTest, rng: desDuTest, defaultDurationRounds: 5 });
      expect(c.activeEffects![0].duration).toEqual({ scale: 'rounds', left: 5 });
    });
  });

  // AA 07 l.144
  describe("op disarm (#153 — « lâche l'objet tenu »)", () => {
    const withWeapon = (): Combatant => {
      const c = hero({ items: [{ uid: 'w1', label: 'Épée', kind: 'melee', equipped: true, qualities: [], enc: 1 } as never] });
      c.loadouts = [{ id: 'l1', main: 'w1' }];
      c.activeLoadoutId = 'l1';
      recomputeLoadout(c, cat);
      return c;
    };

    it("ctx.location='brasD' (convention DROITIER) → lâche l'arme tenue en MAIN (loadout.main vidé)", () => {
      const c = withWeapon();
      const lines = applyOps(c, [{ op: 'disarm' }], { catalogue: cat, auteurId: null, idNeuf: idsDeTest, rng: desDuTest, location: 'brasD' });
      expect(c.loadouts![0].main).toBeUndefined();
      expect(lines.map((e) => e.sorte), 'le fait est la seule voix du lâcher').toEqual(['fait']);
      expect(faitsDe(lines)).toEqual([{ genre: 'objet', cible: c.id, camp: 'groupe', objet: { id: 'w1', nom: 'Épée' }, valeur: 0, issue: 'lachee' }]);
    });

    it("ctx.location='brasG' → cible la main SECONDAIRE (off), la MAIN n'est pas touchée", () => {
      const c = withWeapon();
      applyOps(c, [{ op: 'disarm' }], { catalogue: cat, auteurId: null, idNeuf: idsDeTest, rng: desDuTest, location: 'brasG' });
      expect(c.loadouts![0].main).toBe('w1'); // rien tenu en `secondaire` → inerte, l'arme MAIN reste
    });

    it('aucun objet tenu dans cette main → inerte, journalisé (ne plante pas)', () => {
      const c = hero();
      const lines = applyOps(c, [{ op: 'disarm' }], { catalogue: cat, auteurId: null, idNeuf: idsDeTest, rng: desDuTest, location: 'brasD' });
      expect(lines).toEqual([{ sorte: 'sansObjet', nom: 'Cobaye', raison: { op: 'disarm' } }]);
    });

    it("localisation 'corps' (« au hasard l'un de vos deux bras ») → la main du dé tiré", () => {
      const c = withWeapon();
      const rngMain: RNG = deFixe(1);
      applyOps(c, [{ op: 'disarm' }], { catalogue: cat, auteurId: null, idNeuf: idsDeTest, location: 'corps', rng: rngMain });
      expect(c.loadouts![0].main).toBeUndefined();
    });

    // #476 — Poing de fer ogre (ADE II 02 l.738) : capacité `disarmImmune` (`ItemCapabilities`).
    it("capacité disarmImmune (ADE II 02 l.738) → refuse le désarmement, l'arme reste tenue", () => {
      const c = hero({ items: [{ ...itemFromTrappingById(armeFixee, idsDeTest, undefined, undefined, cat)!, uid: 'w1', equipped: true }] });
      c.loadouts = [{ id: 'l1', main: 'w1' }];
      c.activeLoadoutId = 'l1';
      recomputeLoadout(c, cat);
      const lines = applyOps(c, [{ op: 'disarm' }], { catalogue: cat, auteurId: null, idNeuf: idsDeTest, rng: desDuTest, location: 'brasD' });
      expect(c.loadouts![0].main).toBe('w1'); // toujours tenu
      expect(lines).toEqual([{ sorte: 'sansObjet', nom: 'Cobaye', raison: { op: 'disarm', fixee: { id: armeFixee, nom: c.items![0].label } } }]);
    });

    // L'op `disarm` est l'entrée DONNÉE de `items.lacherLArme` : l'arme TENUE se lit dans `c.weapons`.
    it('statbloc (armes sans objet) : l’épée quitte les mains, les Mains nues la remplacent, le journal la nomme', () => {
      const c = hero({ kind: 'ennemi', items: [], weapons: [{ uid: 'sb-epee', label: 'Épée', type: 'melee', damage: { plusBF: true, flat: 4 }, qualities: [] } as Weapon] });
      const lines = applyOps(c, [{ op: 'disarm' }], { catalogue: cat, auteurId: null, idNeuf: idsDeTest, rng: desDuTest, location: 'brasD' });
      expect(c.weapons.map(isUnarmed)).toEqual([true]);
      expect(faitsDe(lines), 'le statbloc n’a plus l’épée : le fait la nomme à sa naissance').toEqual([{ genre: 'objet', cible: c.id, camp: 'hostile', objet: { id: 'sb-epee', nom: 'Épée' }, valeur: 0, issue: 'lachee' }]);
    });

    it('héros à DEUX sets tenant la même lame : aucun set ne la référence plus, elle reste lâchée après recomputeLoadout', () => {
      const c = hero({ items: [{ ...itemFromTrappingById(lame, idsDeTest, undefined, undefined, cat)!, uid: 'w1', equipped: true }] });
      c.loadouts = [{ id: 'l1', main: 'w1' }, { id: 'l2', main: 'w1' }];
      c.activeLoadoutId = 'l1';
      recomputeLoadout(c, cat);
      applyOps(c, [{ op: 'disarm' }], { catalogue: cat, auteurId: null, idNeuf: idsDeTest, rng: desDuTest, location: 'brasD' });
      expect(c.loadouts!.map((lo) => lo.main)).toEqual([undefined, undefined]);
      c.activeLoadoutId = 'l2';
      recomputeLoadout(c, cat);
      expect(c.weapons.some((w) => w.uid === 'w1')).toBe(false);
      expect(c.items!.some((i) => i.uid === 'w1'), 'la lame reste dans l’inventaire').toBe(true);
    });

    it('héros à prothèse seule (arme dérivée de l’objet porté) : rien n’est lâché, la prothèse reste en main', () => {
      const c = hero({ items: [{ ...itemFromTrappingById(armeDerivee, idsDeTest, undefined, undefined, cat)!, uid: 'prothese-1', equipped: true }] });
      recomputeLoadout(c, cat);
      expect(c.weapons.some((w) => w.derivedFromItem === 'prothese-1')).toBe(true);
      const lines = applyOps(c, [{ op: 'disarm' }], { catalogue: cat, auteurId: null, idNeuf: idsDeTest, rng: desDuTest, location: 'brasD' });
      expect(faitsDe(lines).filter((f) => f.genre === 'objet')).toEqual([]);
      recomputeLoadout(c, cat);
      expect(c.weapons.some((w) => w.derivedFromItem === 'prothese-1')).toBe(true);
    });

    // `criticals.json` « Vous lâchez immédiatement ce que vous teniez dans la main correspondante ».
    it('arme à DEUX mains : un Critique sur brasG la fait lâcher', () => {
      const c = hero({ items: [{ ...itemFromTrappingById(armeDeuxMains, idsDeTest, undefined, undefined, cat)!, uid: 'h1', equipped: true }] });
      c.loadouts = [{ id: 'l1', main: 'h1' }];
      c.activeLoadoutId = 'l1';
      recomputeLoadout(c, cat);
      expect(c.weapons.find((w) => w.uid === 'h1')?.hands).toBe(2);
      const lines = applyOps(c, [{ op: 'disarm' }], { catalogue: cat, auteurId: null, idNeuf: idsDeTest, rng: desDuTest, location: 'brasG' });
      expect(faitsDe(lines)).toMatchObject([{ genre: 'objet', objet: { id: armeDeuxMains }, issue: 'lachee' }]);
      expect(c.weapons.some((w) => w.uid === 'h1')).toBe(false);
    });

    it('une arme ORDINAIRE (sans disarmImmune) reste désarmable normalement', () => {
      const c = withWeapon();
      const lines = applyOps(c, [{ op: 'disarm' }], { catalogue: cat, auteurId: null, idNeuf: idsDeTest, rng: desDuTest, location: 'brasD' });
      expect(c.loadouts![0].main).toBeUndefined();
      expect(faitsDe(lines)).toMatchObject([{ genre: 'objet', issue: 'lachee' }]);
    });

    // AA 08 l.236
    it('gantelet verrouillé : le 1ᵉʳ évènement pose la retenue, dite par son seul fait `effet` ; le 2ᵉ la lève, dite par sa fin, et fait lâcher', () => {
      const c = hero({ items: [{ ...itemFromTrappingById(lame, idsDeTest, undefined, undefined, cat)!, uid: 'w1', equipped: true }, { ...itemFromTrappingById(gantelet, idsDeTest, undefined, undefined, cat)!, uid: 'g1', equipped: true }] });
      c.loadouts = [{ id: 'l1', main: 'w1' }];
      c.activeLoadoutId = 'l1';
      recomputeLoadout(c, cat);
      const ctx = { catalogue: cat, auteurId: null, idNeuf: idsDeTest, rng: desDuTest, location: 'brasD' as const };
      const premier = applyOps(c, [{ op: 'disarm' }], ctx);
      expect(premier, 'aucun lâcher, exactement la retenue posée, sans durée').toEqual([{
        sorte: 'fait', nom: c.label, source: { entite: { kind: 'objet', id: gantelet } },
        fait: { genre: 'effet', cible: c.id, camp: 'groupe', op: { op: 'testMod', amount: -15, characteristic: 'capacite-de-combat', weaponHand: 'main' }, valeur: 1 },
      }]);
      expect(c.loadouts![0].main).toBe('w1');
      const retenue = c.activeEffects!.find((e) => e.testModHand === 'main')!;
      const second = applyOps(c, [{ op: 'disarm' }], ctx);
      expect(second[0]).toEqual(finDEffet(c, retenue));
      expect(faitsDe(second.slice(1))).toMatchObject([{ genre: 'objet', objet: { id: lame }, issue: 'lachee' }]);
      expect(second.map((e) => e.sorte)).toEqual(['fait', 'fait']);
    });
  });

  // LDB 85 l.325, l.447
  it('damageWornGear : chaque usure se dit par son seul fait, une pièce par Localisation, l’arme tenue par son nom', () => {
    const c = hero({ items: [
      { uid: 'veste', label: 'Veste', kind: 'armor', pa: 1, locs: ['brasG', 'brasD', 'corps'], equipped: true, qualities: [], enc: 1 } as never,
      { uid: 'w1', label: 'Épée', kind: 'melee', equipped: true, qualities: [], enc: 1, damage: { plusBF: true, flat: 4 } } as never,
    ] });
    c.loadouts = [{ id: 'l1', main: 'w1' }];
    c.activeLoadoutId = 'l1';
    recomputeLoadout(c, cat);
    const lines = applyOps(c, [{ op: 'damageWornGear' }], { catalogue: cat, auteurId: null, idNeuf: idsDeTest, rng: desDuTest, label: 'Vomissement' });
    expect(lines.map((e) => e.sorte)).toEqual(['fait', 'fait', 'fait', 'fait']);
    expect(faitsDe(lines)).toEqual([
      ...(['brasG', 'brasD', 'corps'] as const).map((armure) => ({ genre: 'objet', cible: c.id, camp: 'groupe', objet: { armure }, valeur: -1, issue: 'usee' })),
      { genre: 'objet', cible: c.id, camp: 'groupe', objet: { id: 'w1', nom: 'Épée' }, valeur: -1, issue: 'usee' },
    ]);
  });

  it('reduceToZero : la perte de tous les PB, l’Avantage perdu, À Terre ; aucune ligne (LDB 40 l.79 ; LDB 18 l.15 ; LDB 14 l.219)', () => {
    const c = hero({ advantage: elanFixe(3)});
    const journal = applyOps(c, [{ op: 'reduceToZero' }], { catalogue: cat, auteurId: null, idNeuf: idsDeTest, rng: desDuTest });
    expect(journal.map((e) => e.sorte === 'fait' && e.fait)).toEqual([
      { genre: 'blessures', cible: 'h', camp: 'groupe', valeur: -10 },
      { genre: 'avantage', unite: 'avantage', cible: 'h', camp: 'groupe', valeur: -3, total: 0 },
      { genre: 'etat', cible: 'h', camp: 'groupe', id: 'a-terre', valeur: 1 },
    ]);
    expect(c.wounds.current).toBe(0);
    expect(c.advantage).toBe(0);
    expect(c.conditions.some((x) => x.id === 'inconscient')).toBe(false);
  });

  it('reduceToZero d’un porteur d’Hémorragique : À Terre puis Inconscient (LDB 16 l.105)', () => {
    const c = hero({ conditions: [{ id: 'hemorragique', value: 1 }] });
    expect(faitsDe(applyOps(c, [{ op: 'reduceToZero' }], { catalogue: cat, auteurId: null, idNeuf: idsDeTest, rng: desDuTest }))).toEqual([
      { genre: 'blessures', cible: 'h', camp: 'groupe', valeur: -10 },
      { genre: 'etat', cible: 'h', camp: 'groupe', id: 'a-terre', valeur: 1 },
      { genre: 'etat', cible: 'h', camp: 'groupe', id: 'inconscient', valeur: 1 },
    ]);
  });

  it('reduceToZero + condition inconscient : Châtiment, un seul Inconscient (LDB 40 l.79)', () => {
    const c = hero({ conditions: [{ id: 'hemorragique', value: 1 }] });
    applyOps(c, [{ op: 'reduceToZero' }, { op: 'condition', id: { id: 'inconscient' } }], { catalogue: cat, auteurId: null, idNeuf: idsDeTest, rng: desDuTest });
    expect(c.wounds.current).toBe(0);
    expect(c.conditions.find((x) => x.id === 'inconscient')?.value).toBe(1);
  });

  it('reduceToZero + condition en-flammes : Tonnerre et foudre (LDB 40 l.84)', () => {
    const c = hero();
    applyOps(c, [{ op: 'reduceToZero' }, { op: 'condition', id: { id: 'en-flammes' }, value: 1 }], { catalogue: cat, auteurId: null, idNeuf: idsDeTest, rng: desDuTest });
    expect(c.wounds.current).toBe(0);
    expect(c.conditions.some((x) => x.id === 'en-flammes')).toBe(true);
    expect(c.conditions.some((x) => x.id === 'inconscient')).toBe(false);
  });

  describe('kill — mort directe hors Critique (Toxine, LDB 20 l.215)', () => {
    it('sans Destin : la cible meurt, EXACTEMENT une mort sourcée à l’entité de l’effet', () => {
      const c = hero({ fate: 0 });
      const sortie = applyOps(c, [{ op: 'kill' }], { catalogue: cat, auteurId: null, idNeuf: idsDeTest, rng: desDuTest, source: { kind: 'sort', id: 'sort-du-banc' } });
      expect(c.dead).toBe(true);
      expect(c.deces).toEqual({ genre: 'effet', source: { kind: 'sort', id: 'sort-du-banc' } });
      expect(sortie.filter((e) => e.sorte === 'fait')).toEqual([{
        sorte: 'fait', nom: nomDe(c), fait: { genre: 'mort', cible: c.id, camp: 'groupe', cause: 'effet', valeur: -1 },
        source: { entite: { kind: 'sort', id: 'sort-du-banc' } },
      }]);
    });

    it('avec Destin (LDB 17 l.29-37 : « éviter une mort certaine ») : 1 Point sacrifié, la cible survit', () => {
      const c = hero({ fate: 1, wounds: blessuresDeBase(12, 0) });
      const sortie = applyOps(c, [{ op: 'kill' }], { catalogue: cat, auteurId: null, idNeuf: idsDeTest, rng: desDuTest });
      expect(faitsDe(sortie)).toEqual([
        { genre: 'reserve', cible: c.id, camp: 'groupe', champ: 'fate', valeur: -1, total: 0 },
        { genre: 'blessures', cible: c.id, camp: 'groupe', valeur: 1 },
        { genre: 'etat', cible: c.id, camp: 'groupe', id: 'inconscient', valeur: 1 },
      ]);
      expect(c.dead).toBeFalsy();
      expect(c.fate).toBe(0);
      expect(c.wounds.current).toBe(1);
    });
  });
});

describe('applyActiveEffect — pose réelle (applyOps charMod) puis effectiveChar', () => {
  const sort = (id: string, casterId = 'm') => ({ source: { kind: 'sort' as const, id }, sourceSpell: { spellId: id, ni: 5, casterId, label: id } });
  /** ctx de `runCastFlow` (`src/noyau/combatFlow.ts`) : `source.kind` vaut `sort` pour TOUT lancement. */
  const priere = (id: string) => ({ source: { kind: 'sort' as const, id }, sourceSpellId: id });
  const pose = (c: Combatant, mod: number, ctx: object) => applyOps(c, [{ op: 'charMod', characteristic: 'force', mod }], { catalogue: cat, auteurId: null, idNeuf: idsDeTest, rng: desDuTest, label: 'Effet', defaultDurationRounds: 6, ...ctx });
  it('deux Prières DIFFÉRENTES se somment ; la MÊME Prière ne se cumule pas (LDB 40 l.19)', () => {
    const c = hero(); pose(c, 10, priere(benediction)); pose(c, 10, priere(invocation));
    expect(effectiveChar(c, 'force', cat)).toBe(50);
    const d = hero(); pose(d, 10, priere(benediction)); pose(d, 10, priere(benediction));
    expect(effectiveChar(d, 'force', cat)).toBe(40);
  });
  it('Prière + Sort se somment (pools distincts)', () => {
    const c = hero(); pose(c, 10, priere(benediction)); pose(c, 20, sort('sort-de-la-fixture'));
    expect(effectiveChar(c, 'force', cat)).toBe(60);
  });
  it('ops du catalogue posées avec le ctx de runCastFlow : Bénédiction et Invocation se somment (LDB 40 l.19)', () => {
    const caster = hero({ id: 'pretre' });
    const lancer = (t: Combatant, id: string) => {
      const sp = entreeDe('spells', id, cat)!;
      applyOps(t, spellOps(sp.effects, 'target'), { catalogue: cat, auteurId: caster.id, idNeuf: idsDeTest, rng: desDuTest, caster, label: sp.label, sourceSpellId: id, source: { kind: 'sort', id }, defaultDurationRounds: 6 });
    };
    const t = hero(); lancer(t, benediction); lancer(t, invocation);
    expect(effectiveChar(t, 'capacite-de-combat', cat)).toBe(t.characteristics['capacite-de-combat'] + 20);
    const u = hero(); lancer(u, benediction); lancer(u, benediction);
    expect(effectiveChar(u, 'capacite-de-combat', cat)).toBe(u.characteristics['capacite-de-combat'] + 7);
  });
  it('Sorts entre eux : meilleur bonus et pire pénalité (LDB 46 l.119)', () => {
    const c = hero(); pose(c, 10, sort('s1')); pose(c, 20, sort('s2')); pose(c, -10, sort('s3'));
    expect(effectiveChar(c, 'force', cat)).toBe(40);
  });
  it('objet −10 + Sort −10 se somment (LDB 14 l.95)', () => {
    const c = hero(); pose(c, -10, { source: { kind: 'objet', id: 'o' } }); pose(c, -10, sort('s'));
    expect(effectiveChar(c, 'force', cat)).toBe(10);
  });
  it('un même Sort d’un même lanceur n’est actif qu’une fois : la nouvelle pose remplace (LDB 46 l.119)', () => {
    const c = hero(); pose(c, 10, sort('s')); pose(c, 20, sort('s'));
    expect(c.activeEffects!.filter((e) => e.characteristic === 'force').map((e) => e.bonus)).toEqual([20]);
  });

  it('buff de F/E/FM recale les Blessures max (LDB 05 l.1001)', () => {
    const c = hero();
    c.wounds = blessuresPosees(c, undefined, undefined, cat);
    expect(c.wounds.max).toBe(14); // 3 + 2×4 + 3
    applyActiveEffect(c, { label: 'Vigueur', characteristic: 'endurance', bonus: 10, duration: { scale: 'rounds', left: 6 } }, [], cat);
    expect(c.wounds.max).toBe(16); // E 45→55 : BE 4→5 → +2 PB (2×BE)
  });
});

describe("op:'grantPsychTrait' / op:'removePsychTrait' — Traits psychologiques (c.psychTraits)", () => {
  it("grantPsychTrait pose le Trait dans c.psychTraits (type + cible)", () => {
    const c = hero({ psychTraits: [] });
    applyOps(c, [opPsy.octroi('phobie', ciblePsy.groupe('serpent'))], { catalogue: cat, auteurId: null, idNeuf: idsDeTest, rng: desDuTest });
    expect(c.psychTraits).toEqual([{ type: 'phobie', cible: ciblePsy.groupe('serpent') }]);
  });
  it("grantPsychTrait sans cible (Frénésie)", () => {
    const c = hero({ psychTraits: [] });
    applyOps(c, [opPsy.octroi('frenesie')], { catalogue: cat, auteurId: null, idNeuf: idsDeTest, rng: desDuTest });
    expect(c.psychTraits).toEqual([{ type: 'frenesie' }]);
  });
  it("grantPsychTrait porte la PROVENANCE de l'effet, comme l'op grantTrait (#1853)", () => {
    const c = hero({ psychTraits: [] });
    applyOps(c, [opPsy.octroi('frenesie')], { catalogue: cat, auteurId: null, idNeuf: idsDeTest, rng: desDuTest, label: 'Colère', source: { kind: 'sort', id: 'colere' } });
    expect(c.psychTraits).toEqual([{ type: 'frenesie', src: { kind: 'sort', id: 'colere' } }]);
  });
  it("removePsychTrait { psychType } retire le Trait correspondant (laisse les autres)", () => {
    const c = hero({ psychTraits: [{ type: 'phobie', cible: ciblePsy.groupe('serpent') }, { type: 'haine', cible: ciblePsy.groupe('skaven') }] });
    applyOps(c, [opPsy.retrait('phobie')], { catalogue: cat, auteurId: null, idNeuf: idsDeTest, rng: desDuTest });
    expect(c.psychTraits).toEqual([{ type: 'haine', cible: ciblePsy.groupe('skaven') }]);
  });
  it("removePsychTrait sans type retire UN Trait au choix (le 1er) ; aucun → inerte", () => {
    const c = hero({ psychTraits: [{ type: 'animosite', cible: ciblePsy.groupe('elfe') }] });
    applyOps(c, [opPsy.retrait()], { catalogue: cat, auteurId: null, idNeuf: idsDeTest, rng: desDuTest });
    expect(c.psychTraits).toEqual([]);
    expect(() => applyOps(c, [opPsy.retrait()], { catalogue: cat, auteurId: null, idNeuf: idsDeTest, rng: desDuTest })).not.toThrow();
    expect(c.psychTraits).toEqual([]);
  });
});

/** Les entrées d'`applyOps` sur `c`, un fait par son seul fait, une autre entrée telle quelle : un compteur à total ne se
 *  dit que par son fait. */
function entreesDe(c: Combatant, ops: GameOp[], extra: Partial<Parameters<typeof applyOps>[2]> = {}) {
  return applyOps(c, ops, { catalogue: cat, auteurId: null, idNeuf: idsDeTest, rng: desDuTest, ...extra }).map((e) => (e.sorte === 'fait' ? e.fait : e));
}

describe("op:'sinMod' — Points de Péché ±, EXACTEMENT le fait de la variation réelle (LDB 40 l.25, l.50 ; ACE Annexe I)", () => {
  it('+2, −1, −5 au plancher : un fait `peche` chacun, sa variation réelle et son total ; à 0, rien', () => {
    const c = hero({ sinPoints: 1 });
    const peche = (valeur: number, total: number) => ({ genre: 'peche', cible: c.id, camp: 'groupe', valeur, total });
    expect(entreesDe(c, [{ op: 'sinMod', amount: 2 }])).toEqual([peche(2, 3)]);
    expect(entreesDe(c, [{ op: 'sinMod', amount: -1 }])).toEqual([peche(-1, 2)]);
    expect(entreesDe(c, [{ op: 'sinMod', amount: -5 }])).toEqual([peche(-2, 0)]);
    expect(entreesDe(c, [{ op: 'sinMod', amount: -1 }])).toEqual([]);
    expect(entreesDe(c, [{ op: 'sinMod', amount: 0 }])).toEqual([]);
    expect(c.sinPoints).toBe(0);
  });
});

describe("op:'corruptionExposure' — Test d'Exposition (LDB 19 l.29)", () => {
  it('avec ctx.onCorruptionExposure : le hook reçoit la CIBLE de l’op, le niveau de la source avant tout abri et la nature', () => {
    const c = hero({ activeEffects: [{ label: 'Abri', bonus: 0, duration: { scale: 'permanent' }, corruptionEase: 1 }] });
    const seen: unknown[] = [];
    const lines = applyOps(c, [{ op: 'corruptionExposure', level: 'mineure', nature: 'physique' }], { catalogue: cat, auteurId: null, idNeuf: idsDeTest, rng: desDuTest,
      onCorruptionExposure: (cible, { niveau }, nature) => { seen.push([cible, niveau, nature]); return [entreeDeNarration(fixtureText('ouvert'))]; },
    });
    expect(seen).toEqual([[c, 'mineure', 'physique']]);
    expect(lines).toEqual([entreeDeNarration(fixtureText('ouvert'))]);
  });
  it('sans crochet (moteur pur) : le Test dû est dit par le jalon `corruption`, au niveau, sans être joué', () => {
    const c = hero();
    const lines = applyOps(c, [{ op: 'corruptionExposure', level: 'moderee' }], { catalogue: cat, auteurId: null, idNeuf: idsDeTest, rng: desDuTest });
    expect(lines).toEqual([{ sorte: 'jalon', jalon: { flux: 'corruption', moment: 'ouverture', porteur: { id: c.id, nom: nomDe(c) }, test: 'exposition', niveau: 'moderee' } }]);
    expect(c.corruption ?? 0).toBe(0);
  });
});

describe("op:'corruption' amount négatif — Absolution (LDB 19 l.167-182, #97 reliquat 3)", () => {
  it('décrément direct plancher 0, sans passer par ctx.onCorruption (aucun seuil/mutation déclenché)', () => {
    const c = hero({ corruption: 3 });
    let onCorruptionCalls = 0;
    const lines = applyOps(c, [{ op: 'corruption', amount: -2 }], { catalogue: cat, auteurId: null, idNeuf: idsDeTest, rng: desDuTest,
      onCorruption: () => { onCorruptionCalls++; return [entreeDeNarration(fixtureText('ne devrait jamais apparaître'))]; },
    });
    expect(c.corruption).toBe(1);
    expect(onCorruptionCalls).toBe(0);
    expect(faitsDe(lines)).toEqual([{ genre: 'corruption', cible: c.id, camp: 'groupe', valeur: -2, total: 1 }]);
  });

  it('plancher 0 : jamais négatif même si amount dépasse le total courant', () => {
    const c = hero({ corruption: 1 });
    const lines = applyOps(c, [{ op: 'corruption', amount: -5 }], { catalogue: cat, auteurId: null, idNeuf: idsDeTest, rng: desDuTest });
    expect(c.corruption).toBe(0);
    expect(faitsDe(lines)).toEqual([{ genre: 'corruption', cible: c.id, camp: 'groupe', valeur: -1, total: 0 }]);
  });

  it('amount positif : passe par ctx.onCorruption, qui reçoit la CIBLE de l’op', () => {
    const c = hero();
    const seen: unknown[] = [];
    applyOps(c, [{ op: 'corruption', amount: 2 }], { catalogue: cat, auteurId: null, idNeuf: idsDeTest, rng: desDuTest,
      onCorruption: (cible, n) => { seen.push([cible, n]); return [entreeDeNarration(fixtureText('gain'))]; },
    });
    expect(seen).toEqual([[c, 2]]);
    expect(c.corruption ?? 0).toBe(0); // le hook gère le total lui-même (store) — non simulé ici
  });
});

describe("op:'rollTable' — tirage sur table par fourchette (findTableEntry, source unique)", () => {
  // Table jouet : d10 → ops de la rangée touchée (min/max), avec ops IMBRIQUÉES appliquées au même ctx.
  type TableEnLigne = Extract<GameOp, { op: 'rollTable'; entries: unknown }>;
  const table = (extra: Partial<TableEnLigne> = {}): TableEnLigne => ({
    op: 'rollTable', die: { n: 1, sides: 10 },
    entries: [
      { min: 1, max: 2, ops: [{ op: 'charDamage' as const, characteristic: 'initiative' as const, amount: { dice: { n: 1, sides: 10 } } }] },
      { min: 3, max: 8, ops: [{ op: 'condition' as const, id: { id: 'sonne' } }] },
      { min: 9, max: 9, ops: [{ op: 'grantTrait' as const, trait: { id: 'nerveux' } }] },
      { min: 10, max: 99, ops: [{ op: 'kill' as const }] },
    ],
    ...extra,
  });

  it('rangée bornée : d10=1 → charDamage Initiative (ops imbriquées appliquées, RNG déterministe)', () => {
    const c = hero(); // Initiative 30
    // rng : 1er int = d10 (1 → rangée 1-2), 2e int = dé de charDamage (7).
    const rng = desEnSuite([1, 7]);
    applyOps(c, [table()], { catalogue: cat, auteurId: null, idNeuf: idsDeTest, rng });
    expect(c.characteristics.initiative).toBe(23); // 30 − 7, perte permanente de la base
  });

  it('addNegativeSL : |DR négatif| ajouté au jet → décale la rangée touchée', () => {
    const c = hero();
    // d10=5, sl=-4 → 5+4=9 → rangée 9 (grantTrait nerveux).
    const rng: RNG = deFixe(5);
    applyOps(c, [table({ addNegativeSL: true })], { catalogue: cat, auteurId: null, idNeuf: idsDeTest, rng, issue: issueDeMarge(-4) });
    expect((c.traits ?? []).some((tr) => tr.id === 'nerveux')).toBe(true);
  });

  it('mod : modificateur CONSTANT ajouté au jet (Haute Alchimie « 1d10 + 3 », VDM 03 l.698)', () => {
    const c = hero();
    // d10=5, mod=3 → 5+3=8 → rangée 3-8 (condition sonné), PAS la rangée 9 (nerveux).
    const rng: RNG = deFixe(5);
    applyOps(c, [table({ mod: 3 })], { catalogue: cat, auteurId: null, idNeuf: idsDeTest, rng });
    expect(c.conditions.find((x) => x.id === 'sonne')?.value).toBe(1);
    expect((c.traits ?? []).some((tr) => tr.id === 'nerveux')).toBe(false);
  });

  it('mod + addNegativeSL : les deux modificateurs se CUMULENT (jamais l\'un ne remplace l\'autre)', () => {
    const c = hero();
    // d10=5, mod=3, sl=-2 → 5+3+2=10 → rangée 10-99 (kill), au-delà de la rangée 9 que mod SEUL atteindrait.
    const rng: RNG = deFixe(5);
    applyOps(c, [table({ mod: 3, addNegativeSL: true })], { catalogue: cat, auteurId: null, idNeuf: idsDeTest, rng, issue: issueDeMarge(-2) });
    expect(c.dead).toBe(true);
  });

  it('rangée « Mort » (kill) : le jet 10 atteint sa borne basse', () => {
    const c = hero(); // pas de Destin → mort sèche
    const rng: RNG = deFixe(10);
    applyOps(c, [table()], { catalogue: cat, auteurId: null, idNeuf: idsDeTest, rng });
    expect(c.dead).toBe(true);
  });

  it('signale le jet modifié hors de la table sans appliquer la rangée « Mort »', () => {
    const c = hero();
    const ctx = { catalogue: cat, idNeuf: idsDeTest, rng: deFixe(10), auteurId: null };
    expect(() => applyOps(c, [table({ mod: 90 })], ctx)).toThrow('[rangée de table] « 100 » introuvable');
    expect(c.dead).not.toBe(true);
  });

  it('rangée « sonne » (État) : d10=5 → condition Sonné posée', () => {
    const c = hero();
    const rng: RNG = deFixe(5);
    applyOps(c, [table()], { catalogue: cat, auteurId: null, idNeuf: idsDeTest, rng });
    expect(c.conditions.find((x) => x.id === 'sonne')?.value).toBe(1);
  });
});

describe("op:'charDamage' — perte PERMANENTE de Caractéristique (jamais sous 0)", () => {
  it('décrémente la BASE (pas un effet actif temporisé)', () => {
    const c = hero({ characteristics: { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 45, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 38, sociabilite: 30 } });
    applyOps(c, [{ op: 'charDamage', characteristic: 'sociabilite', amount: 5 }], { catalogue: cat, auteurId: null, idNeuf: idsDeTest, rng: makeRNG(1) });
    expect(c.characteristics.sociabilite).toBe(25);
    expect((c.activeEffects ?? []).length).toBe(0); // permanent, pas d'ActiveEffect
  });
  it('plancher 0 : une perte supérieure à la base clampe à 0', () => {
    const c = hero({ characteristics: { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 45, initiative: 3, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 38, sociabilite: 30 } });
    applyOps(c, [{ op: 'charDamage', characteristic: 'initiative', amount: 10 }], { catalogue: cat, auteurId: null, idNeuf: idsDeTest, rng: makeRNG(1) });
    expect(c.characteristics.initiative).toBe(0);
  });
});

describe('op `gainResource` — EXACTEMENT le fait `reserve` de la variation réelle ; un `amount` négatif retire (VDM 12 l.833)', () => {
  const reserve = (c: Combatant, champ: 'fate' | 'fortune', valeur: number, total: number, duree?: object) =>
    ({ genre: 'reserve', cible: c.id, camp: 'groupe', champ, valeur, total, ...(duree ? { duree } : {}) });
  it('±n, au plancher du compteur, à 0 : la variation réelle, rien quand rien ne bouge', () => {
    const c = hero({ fortune: 1, fate: 2 });
    expect(entreesDe(c, [{ op: 'gainResource', resource: 'fortune', amount: 1 }])).toEqual([reserve(c, 'fortune', 1, 2)]);
    expect(entreesDe(c, [{ op: 'gainResource', resource: 'fate', amount: -1 }])).toEqual([reserve(c, 'fate', -1, 1)]);
    expect(entreesDe(c, [{ op: 'gainResource', resource: 'fortune', amount: -5 }])).toEqual([reserve(c, 'fortune', -2, 0)]);
    expect(entreesDe(c, [{ op: 'gainResource', resource: 'fortune', amount: -1 }])).toEqual([]);
    expect([c.fortune, c.fate]).toEqual([0, 1]);
  });
  it('la Détermination et la Résilience varient sur leur champ (VDM 02 l.505, l.612)', () => {
    const c = hero({ resolve: 1, resilience: 2 });
    applyOps(c, [{ op: 'gainResource', resource: 'determination', amount: -1 }, { op: 'gainResource', resource: 'perteDeResilience', amount: -1 }], { auteurId: null, idNeuf: idsDeTest, rng: makeRNG(1) });
    expect([c.resolve, c.resilience]).toEqual([0, 1]);
  });
  it('un octroi temporaire porte sa durée, en Rounds ou à l’horloge, et pose l’effet qui le rendra', () => {
    const c = hero({ fortune: 0, fate: 1 });
    expect(entreesDe(c, [{ op: 'gainResource', resource: 'fortune', amount: 1, temporary: true }], { defaultDurationRounds: 3, label: 'Le Premier Signe' }))
      .toEqual([reserve(c, 'fortune', 1, 1, { rounds: 3 })]);
    expect(entreesDe(c, [{ op: 'gainResource', resource: 'fate', amount: 1, temporary: true }], { defaultUntilTime: 1000 + 13 * 60, now: 1000, label: 'Faveur du Rat Cornu' }))
      .toEqual([reserve(c, 'fate', 1, 2, { minutes: 13 * 60 })]);
    expect((c.activeEffects ?? []).map((e) => [e.grantedFortune, e.grantedFate])).toEqual([[1, undefined], [undefined, 1]]);
  });
  it('un octroi `temporary` NÉGATIF ne pose aucun effet actif à rendre', () => {
    const c = hero({ fortune: 2 });
    entreesDe(c, [{ op: 'gainResource', resource: 'fortune', amount: -1, temporary: true }]);
    expect((c.activeEffects ?? []).length).toBe(0);
  });
});

describe('augmentWeapon — l’arme tenue est celle du set actif résolu', () => {
  it('arme à deux mains en `main`, lame en `secondaire` : la lame n’est pas tenue, l’enchantement qui la vise échoue', () => {
    const c = hero({ items: [{ ...itemFromGive({ trappingId: armeDeuxMains }, idsDeTest, undefined, undefined, undefined, cat), uid: 'main-1' }, { ...itemFromGive({ trappingId: lame }, idsDeTest, undefined, undefined, undefined, cat), uid: 'secondaire-1' }] });
    recomputeLoadout(c, cat);
    const lo = c.loadouts![0];
    loadoutSetSlot(c, lo.id, 'main', 'main-1', cat);
    loadoutSetSlot(c, lo.id, 'secondaire', 'secondaire-1', cat);
    recomputeLoadout(c, cat);
    const secondaire = c.items!.find((i) => i.uid === 'secondaire-1')!;
    expect(secondaire.shape?.id).toBe(formeDeLame);
    expect(c.weapons.map((w) => w.uid)).toEqual(['main-1']);
    const o: GameOp = { op: 'augmentWeapon', addQualities: ['magique'], requiresWeapon: [formeDeLame] };
    expect(opSansObjet(c, o, { catalogue: cat })).toEqual({ op: 'augmentWeapon' });
    expect(applyOps(c, [o], { catalogue: cat, auteurId: null, idNeuf: idsDeTest, rng: desDuTest, label: 'Sonde', defaultDurationRounds: 2 })).toEqual([]);
    expect(secondaire.enchants).toBeUndefined();
  });
});

describe('loseTurn — le tour perdu garde sa cause, l’entité qui joue les ops (#5876)', () => {
  it('sa `source`, sinon le sort `sourceSpellId` ; sans l’une ni l’autre, l’op lève', () => {
    const ctx = { catalogue: cat, auteurId: null, idNeuf: idsDeTest, rng: desDuTest };
    const parSource = combattantDeTest();
    applyOps(parSource, [{ op: 'loseTurn' }], { ...ctx, source: { kind: 'trait', id: 'trait-de-la-fixture-5876' } });
    expect([parSource.loseNextAction, parSource.loseNextMovement]).toEqual([{ kind: 'trait', id: 'trait-de-la-fixture-5876', cause: 'perdue' }, { kind: 'trait', id: 'trait-de-la-fixture-5876' }]);
    const parSort = combattantDeTest();
    applyOps(parSort, [{ op: 'loseTurn', what: 'movement' }], { ...ctx, sourceSpellId: 'sort-de-la-fixture-5876' });
    expect([parSort.loseNextAction, parSort.loseNextMovement]).toEqual([undefined, { kind: 'sort', id: 'sort-de-la-fixture-5876' }]);
    expect(() => applyOps(combattantDeTest(), [{ op: 'loseTurn' }], ctx)).toThrow();
  });

  it('l’Action prise par un autre geste garde sa cause, que l’ouverture du tour lit (VDM 02 l.139)', () => {
    const prise = combattantDeTest();
    applyOps(prise, [{ op: 'loseTurn', what: 'action', cause: 'prise' }], { catalogue: cat, auteurId: null, idNeuf: idsDeTest, rng: desDuTest, source: { kind: 'action', id: 'action-de-la-fixture-6586' } });
    expect([prise.loseNextAction, prise.loseNextMovement]).toEqual([{ kind: 'action', id: 'action-de-la-fixture-6586', cause: 'prise' }, undefined]);
  });
});

describe('op `narrative` : une entrée `narration`, la prose de la donnée telle quelle (#4574)', () => {
  it('la prose seule, puis la prose et le nombre tiré, entier de son dé, sans aucune ligne', () => {
    const c = combattantDeTest({ id: 'h', label: 'Cobaye', kind: 'heros' });
    const ctx = { auteurId: null, idNeuf: idsDeTest, rng: makeRNG(7) };
    expect(applyOps(c, [{ op: 'narrative', text: 'Une prose d’auteur.' }], ctx)).toEqual([{ sorte: 'narration', texte: 'Une prose d’auteur.' }]);
    for (let graine = 1; graine <= 10; graine++) {
      const [e, ...reste] = applyOps(c, [{ op: 'narrative', text: 'combien', nombre: { dice: { n: 1, sides: 10 } } }], { ...ctx, rng: makeRNG(graine) });
      expect(reste).toEqual([]);
      expect(e).toEqual({ sorte: 'narration', texte: 'combien', nombre: expect.any(Number) });
      const { nombre } = e as { nombre: number };
      expect(Number.isInteger(nombre) && nombre >= 1 && nombre <= 10, String(nombre)).toBe(true);
    }
  });
});

describe('op `wounds` à une jambe au hasard, `testMod` en jours (AA 10 l.392 ; DSLF 030 l.38)', () => {
  it('un d2 désigne la jambe, dont les PA se déduisent', () => {
    const c = combattantDeTest();
    const des: DiceSpec[] = [];
    const pertes = [1, 2].map((face) => {
      const cible = combattantDeTest({ armour: { ...c.armour, corps: 9, jambeG: 2, jambeD: 5 } });
      const avant = cible.wounds.current;
      opsAuxFaces(cible, [{ op: 'wounds', amount: 8, ignoreTB: true, ignoreAP: false, apFrom: 'jambe' }], { auteurId: null, idNeuf: idsDeTest }, (spec) => { des.push(spec); return face; });
      return avant - cible.wounds.current;
    });
    expect(des).toEqual([{ n: 1, sides: 2 }, { n: 1, sides: 2 }]);
    expect(pertes).toEqual([6, 3]);
  });

  it('le modificateur dure ses jours et ne garde pas sa durée en passif', () => {
    const c = combattantDeTest();
    applyOps(c, [{ op: 'testMod', amount: -2, unite: 'dr', characteristic: 'sociabilite', durationDays: 3 }], { auteurId: null, idNeuf: idsDeTest, rng: desDuTest, now: 0 });
    expect(c.activeEffects![0].duration).toEqual({ scale: 'clock', until: 3 * 24 * 60 });
    expect(JSON.stringify(c.activeEffects![0])).not.toContain('durationDays');
  });
});
