/**
 * #7465 — le familier créé (Trait `familier-cree`) : les États Empoisonné, Exténué et Hémorragique, les maladies et les
 * plaies infectées ne le touchent que de source magique, seule la magie d'un Sort ou d'un objet le soigne, et le repos.
 * VDM 83 l.155-159, l.189-191
 */
import { describe, expect, it } from 'vitest';
import { collectionDuCatalogue, entreeDe } from '../data/schemas/catalogue/catalogue';
import { createHero } from '../engine/character';
import { basculerHorsDeCombat, poserLEtat, retirerLEtat } from '../engine/poseDesEtats';
import { loseWounds, syncDerivedConditions } from '../engine/conditions';
import { deFixe, desDuTest } from '../engine/dice.testkit';
import { applyContraction } from '../engine/disease';
import { expositionSansObjet } from '../engine/expositionDeMaladie';
import { isHealable, raisonDeModeDeSoin } from '../engine/healing';
import { auxDes, MALADIES_DE_TEST, idDeMaladie } from '../engine/maladie.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { isPrayerFamily } from '../engine/combatFeatures/types';
import { opSansObjet } from '../engine/ops/sansObjet';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import type { OpsCtx } from '../engine/ops/contexte';
import { applyRecoveryDay } from '../engine/rest';
import type { Combatant, Weapon } from '../engine/types';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { dataLabel } from '../data/schemas/dataLabel';
import { refusDuPatient } from './acteDeSoin';
import { humanizeSansObjet } from './codex/mots/sansObjet';
import { humanizeRefus } from './codex/refus';
import { contagionsDues } from './combat/contagionsDeFin';
import { spellActionValue } from './monde/valeurDUneManoeuvre';
import { projeterLaBete } from './monde/spawn';
import { opsAuxDes } from '../engine/opsAuxDes.testkit';
import { poserLesBlessures } from '../engine/characteristics';

const CAT = catalogueAvec({ 'maladies.json': MALADIES_DE_TEST }, { regles: {}, coeur: '4e' });
const CAT_5E = catalogueAvec({ 'maladies.json': MALADIES_DE_TEST }, { regles: {}, coeur: '5e' });
const FICHES = ['familier-de-combat', 'familier-de-sorts', 'familier-de-pouvoir'];
const ETATS = ['empoisonne', 'extenue', 'hemorragique'] as const;
const MALADIE = idDeMaladie('infection-de-test');

const bete = (id: string, cat = CAT, uid = `pos-${id}`): Combatant =>
  projeterLaBete({ uid, nature: 'bete', ownerId: 'h1', location: { kind: 'avec-son-proprietaire' }, items: [], ref: { id } }, undefined, cat);
const personnage = (): Combatant => createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'Témoin', seed: 1 }, CAT);
/** Les témoins que la règle ne touche pas : un Personnage et un familier animal. */
const TEMOINS: [string, () => Combatant][] = [['un personnage', personnage], ['un familier animal', () => bete('chat-familier')]];

const sortDeFamille = (prieres: boolean, famille?: string): string =>
  collectionDuCatalogue('spells', CAT).find((s) => isPrayerFamily(s.famille) === prieres && (!famille || s.famille === famille))!.id;
const arme = (id: string): Weapon => itemFromTrappingById(id, idsDeTest, undefined, undefined, CAT)! as unknown as Weapon;

type Source = [nom: string, ctx: (cible: Combatant) => Partial<OpsCtx>];
const SORT: Source = ['un Sort', () => ({ sourceSpellId: sortDeFamille(false) })];
const OBJET: Source = ['un objet magique', () => ({ source: { kind: 'objet', id: 'epee-de-peste' } })];
const MIRACLE: Source = ['un Miracle', () => ({ sourceSpellId: sortDeFamille(true, 'invocation') })];
const BENEDICTION: Source = ['une Bénédiction', () => ({ source: { kind: 'sort', id: sortDeFamille(true, 'beni') } })];
const REMEDE: Source = ['un objet ordinaire', () => ({ source: { kind: 'objet', id: 'bandages' } })];
const CREATURE: Source = ['une créature magique', () => ({ caster: bete('familier-de-pouvoir', CAT, 'pos-assaillant'), source: { kind: 'trait', id: 'venin' } })];

const MAGIQUES: Source[] = [SORT, OBJET, CREATURE, ['une arme magique', () => ({ weapon: arme('epee-de-peste'), source: { kind: 'qualite', id: 'taillade' } })]];
const ORDINAIRES: Source[] = [MIRACLE, BENEDICTION, REMEDE,
  ['rien', () => ({})],
  ['une créature ordinaire', () => ({ caster: personnage(), source: { kind: 'trait', id: 'venin' } })],
  ['lui-même, tout magique qu’il est', (cible) => ({ caster: cible })],
  ['une arme ordinaire', () => ({ weapon: arme('dague'), source: { kind: 'qualite', id: 'taillade' } })]];

const jouer = (c: Combatant, ops: GameOp[], [, ctx]: Source, cat = CAT) =>
  opsAuxDes(c, ops, { auteurId: null, idNeuf: idsDeTest, catalogue: cat, onTempsDeMaladie: auxDes(deFixe(5), cat), ...ctx(c) }, deFixe(5));
const pions = (c: Combatant, id: string): number => c.conditions.find((e) => e.id === id)?.value ?? 0;
const malade = (c: Combatant): string[] => (c.diseases ?? []).map((d) => d.id);
const poser = (id: (typeof ETATS)[number]): GameOp => ({ op: 'condition', id: { id } });
const CONTRACTER: GameOp = { op: 'contractDisease', disease: { id: MALADIE } };
const EXPOSER: GameOp = { op: 'exposeDisease', disease: { id: MALADIE } };

/** Joue l'exposition retenue par `c` comme le bilan de combat : Test dû, marqueur consommé, Test raté. */
function denouerLExposition(c: Combatant): number {
  const { tests: dus } = contagionsDues(c, c.diseaseExposure ?? [], 0, CAT);
  c.diseaseExposure = undefined;
  for (const { disease } of dus) applyContraction(c, disease, false, auxDes(desDuTest, CAT), 0, undefined, CAT);
  return dus.length;
}

describe.each(FICHES)('%s : États et maladies de source magique seule (VDM 83 l.155-159)', (fiche) => {
  it.each(MAGIQUES)('%s le touche', (...source) => {
    for (const id of ETATS) { const c = bete(fiche); jouer(c, [poser(id)], source); expect([id, pions(c, id) > 0]).toEqual([id, true]); }
    const contracte = bete(fiche);
    jouer(contracte, [CONTRACTER], source);
    expect(malade(contracte)).toEqual([MALADIE]);
    const expose = bete(fiche);
    jouer(expose, [EXPOSER], source);
    expect([denouerLExposition(expose), malade(expose)]).toEqual([1, [MALADIE]]);
  });

  it.each(ORDINAIRES)('%s ne le touche pas, et la maladie refusée se dit', (...source) => {
    for (const id of ETATS) { const c = bete(fiche); jouer(c, [poser(id)], source); expect([id, pions(c, id)]).toEqual([id, 0]); }
    const c = bete(fiche);
    expect(jouer(c, [CONTRACTER], source)).toContainEqual(expect.objectContaining({ raison: { op: 'contractDisease', maladie: MALADIE, cause: 'immunise' } }));
    jouer(c, [EXPOSER], source);
    expect([denouerLExposition(c), malade(c)]).toEqual([0, []]);
  });

  it('une cause sans sort ni attaquant (marche, faim, exposition) ne pose rien et le dit une fois ; les autres États se posent', () => {
    const c = bete(fiche);
    for (const id of ETATS) expect(poserLEtat(c, id, 1, CAT, { auteur: null })).toEqual([{ sorte: 'sansObjet', nom: c.label, raison: { op: 'condition', etat: id, magieSeule: true } }]);
    expect(c.conditions).toEqual([]);
    expect(expositionSansObjet(c, MALADIE, 0, CAT)).toMatchObject({ cause: 'immunise' });
    poserLEtat(c, 'sonne', 1, CAT);
    expect(pions(c, 'sonne')).toBe(1);
  });
});

it('l’État refusé se dit, une fois, sans autre changement (VDM 83 l.155)', () => {
  const c = bete(FICHES[0]);
  const dit = jouer(c, [poser('empoisonne')], REMEDE);
  expect(dit).toMatchObject([{ sorte: 'sansObjet', raison: { op: 'condition', etat: 'empoisonne', magieSeule: true } }]);
  expect(humanizeSansObjet({ op: 'condition', etat: 'empoisonne', magieSeule: true }, dataLabel(c.label), CAT)).toBe(`${c.label} ne subit pas Empoisonné : seule la magie peut le lui infliger.`);
});

describe('les suites d’un mal magique en viennent aussi (VDM 83 l.155, l.159)', () => {
  it('l’Hémorragique magique qui sort laisse Exténué ; Sonné, non', () => {
    const c = bete(FICHES[1]);
    jouer(c, [poser('hemorragique')], SORT);
    retirerLEtat(c, 'hemorragique', 'tous', CAT);
    expect(pions(c, 'extenue')).toBe(1);
    const etourdi = bete(FICHES[1]);
    poserLEtat(etourdi, 'sonne', 1, CAT);
    retirerLEtat(etourdi, 'sonne', 'tous', CAT);
    expect(pions(etourdi, 'extenue')).toBe(0);
  });

  it('le Malaise d’une maladie magique le laisse Exténué', () => {
    const id = collectionDuCatalogue('maladies', CAT).find((m) => m.symptoms.some((s) => s.symptom === 'malaise'))!.id;
    const c = bete(FICHES[0]);
    jouer(c, [{ op: 'contractDisease', disease: { id }, incubation: 'instant' }], SORT);
    syncDerivedConditions(c, CAT);
    expect(pions(c, 'extenue')).toBeGreaterThan(0);
  });

  it('sa plaie ne s’ouvre pas à l’infection ; celle d’un personnage, si (CRB 038 l.31)', () => {
    const blesser = (c: Combatant) => { basculerHorsDeCombat(c, null, () => loseWounds(c, 1, null, [], 'sans', CAT_5E), CAT_5E); return c.plaieOuverte; };
    expect(blesser(bete(FICHES[0], CAT_5E))).toBeUndefined();
    expect(blesser(bete('chat-familier', CAT_5E))).toBe(true);
  });
});

describe('seule la magie d’un Sort ou d’un objet le soigne (VDM 83 l.189-191)', () => {
  const SOIN: GameOp = { op: 'heal', amount: 2 };
  const blesse = (c: Combatant): Combatant => { poserLesBlessures(c, { ...c.wounds, current: 1 }); return c; };

  it.each([SORT, OBJET])('%s rend des Blessures', (...source) => {
    const c = blesse(bete(FICHES[1]));
    jouer(c, [SOIN], source);
    expect(c.wounds.current).toBe(3);
  });

  it.each([MIRACLE, BENEDICTION, REMEDE, CREATURE])('%s n’en rend aucune, et le refus se dit', (...source) => {
    const c = blesse(bete(FICHES[1]));
    jouer(c, [SOIN], source);
    expect(c.wounds.current).toBe(1);
    expect(opSansObjet(c, SOIN, { catalogue: CAT, ...source[1](c) })).toEqual({ motif: 'soinMagiqueSeul' });
  });

  it('l’IA compte le soin d’un Sort, pas celui d’un Miracle', () => {
    const lanceur = personnage();
    const valeur = (prieres: boolean) => {
      const sort = { ...entreeDe('spells', sortDeFamille(prieres, prieres ? 'invocation' : undefined), CAT)!, target: { kind: 'count' as const, n: 1 }, effects: { kind: 'effet' as const, effet: { type: 'ops' as const, on: 'target' as const, ops: [SOIN] } } };
      return spellActionValue(lanceur, sort, { kind: 'unit', subject: blesse(bete(FICHES[1])) }, { refEnemy: null, horizon: 1, landProb: 1, catalogue: CAT });
    };
    expect([valeur(false), valeur(true)]).toEqual([2, 0]);
  });

  it('un Miracle ne purge pas sa maladie, un Sort si', () => {
    const c = bete(FICHES[1]);
    jouer(c, [CONTRACTER], SORT);
    jouer(c, [{ op: 'cureDisease' }], MIRACLE);
    expect(malade(c)).toEqual([MALADIE]);
    jouer(c, [{ op: 'cureDisease' }], SORT);
    expect(malade(c)).toEqual([]);
  });

  it('la Guérison ne le prend pas pour patient', () => {
    const c = blesse(bete(FICHES[1]));
    expect([isHealable(c, CAT), raisonDeModeDeSoin(c, 'blessures', CAT)?.motif]).toEqual([false, 'soinMagiqueSeul']);
    expect(humanizeRefus(raisonDeModeDeSoin(c, 'blessures', CAT)!, CAT)).toBe('Seule la magie peut le soigner');
    expect(raisonDeModeDeSoin(bete(FICHES[1]), 'blessures', CAT)?.motif, 'indemne : il n’y a rien à traiter').toBe('rienATraiter');
    expect(refusDuPatient({ party: [c], battle: null, catalogue: CAT } as unknown as Parameters<typeof refusDuPatient>[0], c.id)?.motif).toBe('soinMagiqueSeul');
  });

  it('une potion magique le soigne, un remède de plantes non (VDM 75 l.3-5, LDB 72 l.24)', () => {
    for (const [id, pb] of [['panacea-universalis', 3], ['potion-de-guerison', 1]] as const) {
      const c = blesse(bete(FICHES[1]));
      jouer(c, [SOIN], [id, () => ({ source: { kind: 'objet', id } })]);
      expect([id, c.wounds.current]).toEqual([id, pb]);
    }
  });

  it('le repos le guérit au rythme de tous', () => {
    const c = blesse(bete(FICHES[1]));
    applyRecoveryDay(c, { sl: 1, success: true }, [], CAT);
    expect(c.wounds.current).toBeGreaterThan(1);
  });
});

describe.each(TEMOINS)('%s ne change en rien', (_nom, temoin) => {
  it('toute source le touche et tout soin le soigne', () => {
    for (const source of [...MAGIQUES, ...ORDINAIRES]) {
      const c = temoin();
      jouer(c, ETATS.map(poser), source);
      expect([source[0], ...ETATS.map((id) => pions(c, id))]).toEqual([source[0], 1, 1, 1]);
      jouer(c, [CONTRACTER, EXPOSER], source);
      expect([source[0], malade(c), c.diseaseExposure?.length]).toEqual([source[0], [MALADIE], 1]);
      const blesse = temoin();
      poserLesBlessures(blesse, { ...blesse.wounds, current: 1 });
      const patient = isHealable(blesse, CAT);
      jouer(blesse, [{ op: 'heal', amount: 2 }], source);
      expect([source[0], blesse.wounds.current, patient]).toEqual([source[0], 3, true]);
    }
  });
});

it('le Trait est porté par les trois fiches de familier créé, et elles seules', () => {
  const porteurs = collectionDuCatalogue('creatures', CAT).filter((c) => c.traits?.some((x) => x.id === 'familier-cree')).map((c) => c.id);
  expect(porteurs.sort()).toEqual([...FICHES].sort());
  expect(entreeDe('traits', 'familier-cree', CAT)?.horsDeLaCreation).toBe(true);
});
