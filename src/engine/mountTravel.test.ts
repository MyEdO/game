/**
 * Montures en voyage (EDOC 040-047) — moteur PUR : vitesse par allure (EDOC 043 l.5), endurance des
 * allures (EDOC 043 l.7-11), séquelles des Incidents de monte (l.22-39), données verbatim
 * (`montures.json`). Monture = Possession `nature: 'bete'` (SOCLE POSSESSIONS #617/#618).
 */
import { elanFixe } from './elan.testkit';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { describe, it, expect } from 'vitest';
import type { Combatant } from './types';
import { possessionCapacity, type Possession } from './possession';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import {
  ALLURE_KMH_PER_M, chargeEnSelle, poidsDuCavalier, mountBE,
  heroMount, heroCombatMount, partyMounts,
  partyFullyMounted, availableAllures, mountedSpeedKmh,
  allureEnduranceHours, lameLedCapKmh,
  heuresDeSurEndurance, lignesDesSequelles, sequellesPrisesAForcer,
  type PartyMount,
  type MountInjury,
} from './mountTravel';
import { mountProfileForCreature } from './profilsDeMonture';
import { blessuresSurLeProfil, blessuresDeBase } from './combattantDeTest.testkit';
import { createHero } from './character';
import { idsDeTest } from './idsDeTest.testkit';
import { lieuDeTest } from './lieuDeTest.testkit';

const hero = (p: Partial<Combatant> = {}): Combatant =>
  (blessuresSurLeProfil({
    id: 'h', label: 'Hilda', camp: 'groupe',
    characteristics: { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 40, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 35, sociabilite: 30 },
    wounds: blessuresDeBase(12), advantage: elanFixe(0), conditions: [], skills: [], talents: [],
    weapons: [], armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 },
    items: [], movement: 4,
    ...p,
  }) as Combatant);

const beast = (ownerId: string, creatureId: string, injury?: MountInjury): Possession => ({
  uid: `pos-${ownerId}-${creatureId}`, ownerId, nature: 'bete', ref: { id: creatureId },
  location: { kind: 'avec-son-proprietaire' }, items: [], mountInjuries: injury && [injury],
});

type Bete = Possession & { nature: 'bete' };
/** Le Palefroi de `hero()` aux séquelles `mountInjuries`, forcé ou non. */
const blessee = (mountInjuries: MountInjury[], forcage?: Bete['forcage']): Bete => ({ ...beast('h', 'cheval-de-monte'), mountInjuries, forcage }) as Bete;

const mountOf = (creatureId: string, injury?: MountInjury): PartyMount => {
  const h = hero();
  const m = heroMount(h, [beast(h.id, creatureId, injury)]);
  if (!m) throw new Error(`pas de profil pour ${creatureId}`);
  return m;
};

describe('montures.json — table EDOC 040-047 verbatim (profils EDOC 041 l.13-92, allures EDOC 041 l.111-122)', () => {
  it('les lignes de la table sont présentes, M/E/trot conformes', () => {
    expect(entreeDe('montures', 'chien', catalogueDuProcessus())).toMatchObject({ m: 4, e: 20, trot: false });
    expect(entreeDe('montures', 'poney-ane-ou-mule', catalogueDuProcessus())).toMatchObject({ m: 4, e: 45, trot: false });
    expect(entreeDe('montures', 'cheval-de-trait', catalogueDuProcessus())).toMatchObject({ m: 5, e: 45, trot: false });
    expect(entreeDe('montures', 'cheval-de-trait-lourd', catalogueDuProcessus())).toMatchObject({ m: 4, e: 50, trot: false });
    expect(entreeDe('montures', 'boeuf', catalogueDuProcessus())).toMatchObject({ m: 3, e: 55, trot: false });
    expect(entreeDe('montures', 'cheval-de-monte', catalogueDuProcessus())).toMatchObject({ m: 7, e: 45, trot: true });
    expect(entreeDe('montures', 'cheval-de-guerre', catalogueDuProcessus())).toMatchObject({ m: 7, e: 35, trot: true });
    expect(entreeDe('montures', 'cheval-de-guerre-lourd', catalogueDuProcessus())).toMatchObject({ m: 4, e: 50, trot: true });
  });

  it('lien créature → profil (cheval-de-monte, mule, destrier)', () => {
    expect(mountProfileForCreature('cheval-de-monte')?.id).toBe('cheval-de-monte');
    expect(mountProfileForCreature('mule')?.id).toBe('poney-ane-ou-mule');
    expect(mountProfileForCreature('destrier-cheval-de-guerre-lourd')?.id).toBe('cheval-de-guerre-lourd');
    expect(mountProfileForCreature('epee')).toBeUndefined();
  });
});

it('le profil de la monture et son allure suivent le catalogue reçu', () => {
  const id = 'cheval-de-monte';
  const source = { book: 'ennemi-dans-l-ombre-compagnon', page: 27 };
  const catalogueDeLaMonture = (mouvement: number) => catalogueDeTest({
    'traits.json': [{ id: 'dresse-monture', type: 'traits', label: 'Monture du témoin', source, capabilities: { monture: true } }],
    'creatures.json': [{
      id, type: 'creatures', label: 'Cheval du témoin', source, titre: null, folder: null, char: {}, appearance: { species: 'cheval' },
      traits: [{ id: 'dresse-monture' }], optionals: [], skills: [], talents: [], trappings: [], spells: [],
    }],
    'planDeBestiaire.json': [{ id: 'cheval', type: 'planDeBestiaire', label: 'Cheval du témoin', omis: 'Fixture sans rendu.', localisations: 'quadrupede', maison: 'fixture' }],
    'encumbranceTiers.json': livreDe(catalogueDuProcessus())['encumbranceTiers.json'],
    'montures.json': [{ id, type: 'montures', label: 'Cheval du témoin', creatureIds: [id],
      m: mouvement, e: 45, trot: true, encPortee: 8, source }],
  });
  const a = catalogueDeLaMonture(7);
  const b = catalogueDeLaMonture(5);
  for (const [cat, attendu] of [[a, 7], [b, 5], [a, 7]] as const) {
    const h = hero();
    const mount = heroMount(h, [beast(h.id, 'cheval-de-monte')], cat);
    expect(mount?.profile.m).toBe(attendu);
    expect(mountedSpeedKmh(mount ? [mount] : [], 'trot', cat)).toBe(attendu * 2.5);
    expect(entreeDe('montures', 'cheval-de-monte', cat)?.m).toBe(attendu);
  }
});

describe('la charge de la bête montée (LDB 61 l.17, l.35-40 ; EDOC 041 l.99-122)', () => {
  const sac = (enc: number) => ({ uid: 'sac', label: 'Sac', kind: 'misc' as const, qualities: [], enc, equipped: false });
  const palefroi = (enc: number): Possession => ({ ...beast('h', 'cheval-de-monte'), items: [sac(enc)] });

  it.each([[0, 7], [6, 7], [7, 6], [22, 6], [23, 5], [38, 5], [39, undefined]])('porte 16 : sous son cavalier (10) et %i d’Encombrement, Mouvement %s', (enc, mouvement) => {
    expect(heroMount(hero(), [palefroi(enc)])?.mouvement).toBe(mouvement);
  });

  it('l’allure part du Mouvement que la charge laisse', () => {
    expect(mountedSpeedKmh(partyMounts([hero()], [palefroi(23)]), 'galop')).toBe(5 * 3);
  });

  it('le cavalier pèse sur la seule bête qui le porte, quand tout le groupe va en selle', () => {
    const [selle, bat] = [palefroi(0), { ...beast('h', 'mule'), uid: 'bat' }];
    const pese = (p: Possession, gens = [hero()]) => poidsDuCavalier(p, gens, [selle, bat], catalogueDuProcessus());
    expect([pese(selle), pese(bat), pese(selle, []), pese(selle, [hero(), hero({ id: 'a-pied' })]), pese(selle, [hero(), hero({ id: 'mort', dead: true })])]).toEqual([10, 0, 0, 0, 10]);
  });

  it('au combat, ses objets et son cavalier pèsent sur son port ; une bête sans profil de route n’a pas de port connu', () => {
    const cheval = hero({ id: 'c', creatureId: 'cheval-de-monte', items: [sac(7)] });
    expect([chargeEnSelle(cheval, hero(), catalogueDuProcessus()), chargeEnSelle({ ...cheval, creatureId: 'griffon' }, hero(), catalogueDuProcessus())]).toEqual([{ enc: 17, cap: 16 }, undefined]);
  });
});

describe('vitesse de voyage (EDOC 043 l.5 : M × 1,5 / 2,5 / 3 km/h)', () => {
  it('Palefroi M7 : pas 10,5 — trot 17,5 — galop 21 km/h', () => {
    const m = mountOf('cheval-de-monte');
    expect(mountedSpeedKmh([m], 'pas')).toBeCloseTo(7 * 1.5);
    expect(mountedSpeedKmh([m], 'trot')).toBeCloseTo(7 * 2.5);
    expect(mountedSpeedKmh([m], 'galop')).toBeCloseTo(7 * 3);
    expect(ALLURE_KMH_PER_M).toEqual({ pas: 1.5, trot: 2.5, galop: 3 });
  });

  it('la vitesse du groupe est celle de la bête la plus lente', () => {
    expect(mountedSpeedKmh([mountOf('cheval-de-monte'), mountOf('poney')], 'galop')).toBeCloseTo(4 * 3);
  });

  it('Perte d’un fer : la bête reste au pas (EDOC 043 l.32) quelle que soit l’allure du groupe', () => {
    expect(mountedSpeedKmh([mountOf('cheval-de-monte', 'perte-d-un-fer')], 'galop')).toBeCloseTo(7 * 1.5);
  });

  it('une bête qui ne trotte pas (EDOC 041 l.113-122) reste au pas quand le groupe trotte', () => {
    expect(mountedSpeedKmh([mountOf('mule')], 'trot')).toBeCloseTo(4 * 1.5);
  });
});

describe('allures disponibles et endurance (EDOC 043 l.7-9)', () => {
  it('le trot exige que TOUTES les bêtes trottent', () => {
    expect(availableAllures([mountOf('cheval-de-monte').profile])).toEqual(['pas', 'trot', 'galop']);
    expect(availableAllures([mountOf('cheval-de-monte').profile, mountOf('mule').profile])).toEqual(['pas', 'galop']);
  });

  it('endurance : 12 h au pas ; BE heures au trot ; ½ BE au galop (Palefroi E45 → BE 4)', () => {
    const p = entreeDe('montures', 'cheval-de-monte', catalogueDuProcessus())!;
    expect(mountBE(p)).toBe(4);
    expect(allureEnduranceHours(p, 'pas')).toBe(12);
    expect(allureEnduranceHours(p, 'trot')).toBe(4);
    expect(allureEnduranceHours(p, 'galop')).toBe(2);
  });
});

describe('montures du groupe (bêtes possédées)', () => {
  it('heroMount ignore les bêtes qui ne peuvent plus être montées (Boiteux/Patte brisée, EDOC 043 l.22-28)', () => {
    const h = hero();
    expect(heroMount(h, [beast(h.id, 'poney', 'boiteux')])).toBeUndefined();
    expect(heroMount(h, [beast(h.id, 'poney', 'patte-brisee')])).toBeUndefined();
    expect(heroMount(h, [beast(h.id, 'poney', 'perte-d-un-fer')])).toBeDefined();
  });

  it('partyFullyMounted : chaque héros VIVANT doit avoir une monture', () => {
    const a = hero({ id: 'a' });
    const b = hero({ id: 'b' });
    expect(partyFullyMounted([a, b], [beast('a', 'poney')])).toBe(false);
    const possessions = [beast('a', 'poney'), beast('b', 'cheval-de-monte')];
    expect(partyFullyMounted([a, b], possessions)).toBe(true);
    expect(partyMounts([a, b], possessions).length).toBe(2);
  });

  it('lameLedCapKmh : une bête Boiteuse menée plafonne à ½ vitesse de marche (EDOC 043 l.22)', () => {
    const a = hero({ id: 'a' });
    expect(lameLedCapKmh([a], [beast('a', 'cheval-de-monte', 'boiteux')])).toBeCloseTo((7 * 1.5) / 2);
    expect(lameLedCapKmh([hero()], [])).toBeNull();
  });
});

describe('lignesDesSequelles (EDOC 043 l.39 ; CRB 116 l.17-19)', () => {
  const SANGLE = { famille: 'circonstance', ref: { category: 'effectTableRows', id: 'sangle-cassee' } };

  it('seule la Sangle cassée pèse sur Chevaucher, −20 en 4e, le même malus en DR au cœur 5e', () => {
    const sanglee = blessee(['boiteux', 'sangle-cassee', 'perte-d-un-fer']);
    expect(lignesDesSequelles(sanglee)).toEqual([expect.objectContaining({ ...SANGLE, value: -20 })]);
    expect(lignesDesSequelles(sanglee, catalogueDeTest({ ...livreDe(catalogueDuProcessus()), coeur: '5e' }))).toEqual([expect.objectContaining({ ...SANGLE, dr: -2 })]);
  });

  it('sans séquelle, ou sans malus : aucune ligne', () => {
    expect(lignesDesSequelles(blessee([]))).toEqual([]);
    expect(lignesDesSequelles(blessee(['perte-d-un-fer', 'boiteux', 'patte-brisee']))).toEqual([]);
  });
});

describe('la bête forcée malgré ses séquelles (EDOC 043 l.24, l.32)', () => {
  const deferree = (ordre?: true): PartyMount => ({ ...mountOf('cheval-de-monte'), possession: blessee(['perte-d-un-fer'], ordre && { ordre }) });

  it('déferrée : au pas quoi que veuille le groupe ; forcée, à son allure', () => {
    expect(mountedSpeedKmh([deferree()], 'trot')).toBe(mountedSpeedKmh([deferree()], 'pas'));
    expect(mountedSpeedKmh([deferree(true)], 'trot')).toBe(mountedSpeedKmh([mountOf('cheval-de-monte')], 'trot'));
  });

  it('elle boite dès qu’on la force au-delà du pas, jamais au pas ni sans ordre', () => {
    expect(sequellesPrisesAForcer(deferree(true), 'trot')).toEqual(['boiteux']);
    expect(sequellesPrisesAForcer(deferree(true), 'pas')).toEqual([]);
    expect(sequellesPrisesAForcer(deferree(), 'trot')).toEqual([]);
  });

  it('boiteuse et déferrée : ni cavalier, ni charge, à la moitié du pas ; forcée, rien de cela', () => {
    const h = hero();
    const [calme, forcee] = [undefined, { ordre: true } as const].map((f) => blessee(['perte-d-un-fer', 'boiteux'], f));
    expect([heroMount(h, [calme]), possessionCapacity(calme), lameLedCapKmh([h], [calme])]).toEqual([undefined, 0, (7 * 1.5) / 2]);
    expect(heroMount(h, [forcee])?.possession).toBe(forcee);
    expect([possessionCapacity(forcee), lameLedCapKmh([h], [forcee])]).toEqual([mountProfileForCreature('cheval-de-monte')!.encPortee, null]);
  });

  it('une patte brisée ne se force pas', () => {
    expect(heroMount(hero(), [blessee(['patte-brisee', 'boiteux'], { ordre: true })])).toBeUndefined();
  });
});

describe('heuresDeSurEndurance (EDOC 043 l.7-11)', () => {
  const palefroi = () => mountOf('cheval-de-monte'); // BE 4 : 4 h au trot, 2 h au galop

  it('dans l’endurance de l’allure : aucune heure de trop', () => {
    expect(heuresDeSurEndurance(palefroi(), 2, 'galop', 0)).toBe(0);
    expect(heuresDeSurEndurance(palefroi(), 12, 'pas', 0)).toBe(0);
  });

  it('au-delà, chaque heure entamée compte', () => {
    expect(heuresDeSurEndurance(palefroi(), 6, 'trot', 0)).toBe(2);
    expect(heuresDeSurEndurance(palefroi(), 4.2, 'trot', 0)).toBe(1);
  });

  it('l’endurance se compte sur le jour, et une heure entamée ne se paie qu’une fois (#340)', () => {
    expect(heuresDeSurEndurance(palefroi(), 3, 'trot', 0)).toBe(0);
    expect(heuresDeSurEndurance(palefroi(), 3, 'trot', 3)).toBe(2);
    expect(heuresDeSurEndurance(palefroi(), 0.3, 'trot', 4.2)).toBe(0);
  });

  it('une bête au pas forcé (fer perdu) a l’endurance du pas', () => {
    expect(heuresDeSurEndurance(mountOf('cheval-de-monte', 'perte-d-un-fer'), 6, 'galop', 0)).toBe(0);
  });
});

describe('la monture porte son cavalier — `accepteUnCavalier` (LDB 85 l.112 ; arbitrage du 2026-11-23, #4804)', () => {
  const heros = (speciesId: string) => createHero({ idNeuf: idsDeTest, speciesId, careerId: 'ratier', label: speciesId, seed: 1 });

  it('voyage : un héros ogre avec un poney n’a pas de monture, un humain en a une', () => {
    const ogre = heros('ogres');
    const humain = heros('humains-reiklander');
    expect(heroMount(ogre, [beast(ogre.id, 'poney')])).toBeUndefined();
    expect(heroMount(humain, [beast(humain.id, 'poney')])?.possession.uid).toBe(`pos-${humain.id}-poney`);
  });

  it('combat : un humain ne monte pas son chien (Taille Petite)', () => {
    const humain = heros('humains-reiklander');
    expect(heroCombatMount(humain, [beast(humain.id, 'chien')])).toBeUndefined();
  });

  it('possession : le cheval LDB se monte une fois Dressé (Monture) appris (#4816)', () => {
    const humain = heros('humains-reiklander');
    expect(heroCombatMount(humain, [beast(humain.id, 'cheval')])).toBeUndefined();
    expect(heroCombatMount(humain, [{ ...beast(humain.id, 'cheval'), learnedTraits: ['dresse-monture'] } as Possession])).toBeDefined();
  });

  it('possession : le griffon dressé exige Chevaucher (Griffon) de son maître (#4816)', () => {
    const humain = heros('humains-reiklander');
    const griffon = { ...beast(humain.id, 'griffon'), learnedTraits: ['dresse-monture'] } as Possession;
    expect(heroCombatMount(humain, [griffon])).toBeUndefined();
    const chevaucheur = { ...humain, skills: [...humain.skills, { id: 'chevaucher', spec: 'griffon', characteristic: 'agilite' as const, advances: 5 }] };
    expect(heroCombatMount(chevaucheur, [griffon])?.uid).toBe(griffon.uid);
  });
});

describe('sans choix, la monture reste la première bête qui porte le héros (#4804)', () => {
  const h = hero();
  const b = (uid: string, extra: Partial<Possession> = {}): Possession =>
    ({ uid, ownerId: h.id, nature: 'bete', ref: { id: 'cheval-de-trait' }, location: { kind: 'avec-son-proprietaire' }, items: [], ...extra } as Possession);
  it.each<[string, Possession[], string]>([
    ['deux chevaux, A intact', [b('A'), b('B')], 'A'],
    ['A détruit', [b('A', { destroyed: true }), b('B')], 'B'],
    ['A laissé au lieu', [b('A', { location: { kind: 'au-lieu', ref: { lieu: lieuDeTest('x') } } }), b('B')], 'B'],
    ['A Boiteux', [b('A', { mountInjuries: ['boiteux'] } as Partial<Possession>), b('B')], 'B'],
    ['A embarqué', [b('A', { location: { kind: 'embarquee', hostUid: 'N' } }), b('B')], 'B'],
  ])('%s', (_cas, possessions, monture) => {
    expect(heroMount(h, possessions)?.possession.uid).toBe(monture);
    expect(heroCombatMount(h, possessions)?.uid).toBe(monture);
    expect(partyFullyMounted([h], possessions)).toBe(true);
  });
});
