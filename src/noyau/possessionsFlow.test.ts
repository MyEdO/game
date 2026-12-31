import { elanFixe } from '../engine/elan.testkit';
import { describe, it, expect } from 'vitest';
import {
  ajouterLaPossession,
  renommerLaPossession,
  remiserLaPossession,
  recupererLaPossession,
  embarquer,
  debarquer,
  cederLaPossession,
  apprendreLeTrait,
  monterLaBete,
  ownedPossessions,
  quitterLaSelle,
  refusGestePossession,
  refusDAcces,
} from './possessionsFlow';
import { heroCombatMount, heroMount, partyFullyMounted } from '../engine/mountTravel';
import { t } from '../i18n';
import { dataLabel } from '../data/schemas/dataLabel';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { initialNet, type SerieSubie } from './etat';
import { type BattleState } from './etatDeBataille';
import { renvoyerLeHeros } from './compositionDuGroupe';
import { verserEnBourse } from './bourse.testkit';
import { bourseOf } from '../engine/bourse';
import { possessionLabel, type Possession } from '../engine/possession';
import { entreeDeFait, faitDePossession } from '../engine/faits';
import type { EntreeDuJournal } from '../engine/journal';
import type { Combatant } from '../engine/types';
import type { JeuDuNoyau } from './machinerieDuNoyau';
import type { Get, Set } from './flowTypes';
import { blessuresSurLeProfil, blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { creerFabriqueDIds } from './idsDuMonde';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { avecLaPosition } from './compagnies';
import { moralDeTest } from '../engine/moralDeTest.testkit';
import { etatInitialDuJeu } from './etatInitial';

const initial = etatInitialDuJeu();

/** Harnais MINIMAL (get/set) — même patron que `bourseFlow.test.ts`/`partyFlow.test.ts`. */
function makeHarness(party: Combatant[], possessions: Possession[] = []): { get: Get; set: Set } {
  let state = {
    catalogue: catalogueDuProcessus(),
    party,
    possessions,
    compagnieDuGroupe: initial.compagnieDuGroupe, detenus: initial.detenus,
    ...avecLaPosition(initial, { lieu: lieuDeTest('lieu-1') }),
    flags: {},
    gameTime: 0,
    ecrireAuJournal: () => {},
    net: initialNet(),
    succession: etatInitialDuJeu().succession,
    prochainId: 1,
  } as unknown as JeuDuNoyau;
  const get: Get = () => state;
  const set: Set = (p) => {
    state = { ...state, ...(typeof p === 'function' ? p(state) : p) };
  };
  state = { ...state, ...creerFabriqueDIds(get, set as never) };
  return { get, set };
}

type NavirePossession = Extract<Possession, { nature: 'navire' }>;

const barge = (ownerId: string): Omit<NavirePossession, 'uid'> => ({
  nature: 'navire',
  ownerId,
  location: { kind: 'avec-son-proprietaire' },
  items: [],
  vehicleId: 'barge-fluviale',
  jauges: moralDeTest({ score: 0 }),
});

type VehiculePossession = Extract<Possession, { nature: 'vehicule' }>;

const vehicule = (
  ownerId: string,
  vehicleId: string,
  cargo?: VehiculePossession['cargo'],
): Omit<VehiculePossession, 'uid'> => ({
  nature: 'vehicule',
  ownerId,
  location: { kind: 'avec-son-proprietaire' },
  items: [],
  vehicleId,
  cargo,
});

function makeHero(id: string): Combatant {
  return blessuresSurLeProfil({
    id, label: id, camp: 'groupe',
    characteristics: { force: 30, endurance: 30 } as Combatant['characteristics'],
    items: [], talents: [], skills: [], conditions: [], advantage: elanFixe(0), wounds: blessuresDeBase(10),
  }) as unknown as Combatant;
}

type BetePossession = Extract<Possession, { nature: 'bete' }>;

const mule = (ownerId: string): Omit<BetePossession, 'uid'> => ({
  nature: 'bete',
  ownerId,
  location: { kind: 'avec-son-proprietaire' },
  items: [],
  ref: { id: 'mule' },
});

describe('possessionsFlow — registre (#615 SOCLE POSSESSIONS T1-c1)', () => {
  it('ajouterLaPossession attribue pos-1 puis pos-2 par le compteur de l’état (#2907)', () => {
    const { get, set } = makeHarness([makeHero('h1')]);
    const uid1 = ajouterLaPossession(get, set, mule('h1'));
    const uid2 = ajouterLaPossession(get, set, mule('h1'));
    expect(uid1).toBe('pos-1');
    expect(uid2).toBe('pos-2');
    expect(get().possessions).toHaveLength(2);
  });

  it('anti-collision : pos-1 encore présent → un 3e ajout prend pos-3, jamais pos-1', () => {
    const { get, set } = makeHarness([makeHero('h1')]);
    ajouterLaPossession(get, set, mule('h1')); // pos-1
    ajouterLaPossession(get, set, mule('h1')); // pos-2
    const uid3 = ajouterLaPossession(get, set, mule('h1'));
    expect(uid3).toBe('pos-3');
  });

  it('anti-collision : pos-1 retiré du registre → le prochain ajout ne le réutilise pas', () => {
    const { get, set } = makeHarness([makeHero('h1')]);
    ajouterLaPossession(get, set, mule('h1')); // pos-1
    ajouterLaPossession(get, set, mule('h1')); // pos-2
    // pos-1 retiré directement (simule une consommation externe du registre)
    set((s) => ({ possessions: s.possessions.filter((p) => p.uid !== 'pos-1') }));
    const uid3 = ajouterLaPossession(get, set, mule('h1'));
    expect(uid3).toBe('pos-3');
  });

  it('renommerLaPossession pose le label d’instance', () => {
    const { get, set } = makeHarness([makeHero('h1')]);
    const uid = ajouterLaPossession(get, set, mule('h1'));
    renommerLaPossession(get, set, uid, 'Marguerite');
    expect(get().possessions.find((p) => p.uid === uid)?.label).toBe('Marguerite');
  });

  it('remiserLaPossession → au-lieu, recupererLaPossession → avec-son-proprietaire', () => {
    const { get, set } = makeHarness([makeHero('h1')]);
    const uid = ajouterLaPossession(get, set, mule('h1'));
    remiserLaPossession(get, set, uid);
    expect(get().possessions.find((p) => p.uid === uid)?.location).toEqual({ kind: 'au-lieu', ref: { lieu: lieuDeTest('lieu-1') } });
    recupererLaPossession(get, set, uid);
    expect(get().possessions.find((p) => p.uid === uid)?.location).toEqual({ kind: 'avec-son-proprietaire' });
  });

  it('embarquer → embarquee sur hostUid, debarquer → avec-son-proprietaire', () => {
    const { get, set } = makeHarness([makeHero('h1')]);
    const uid = ajouterLaPossession(get, set, mule('h1'));
    const hostUid = ajouterLaPossession(get, set, barge('h1'));
    embarquer(get, set, uid, hostUid);
    expect(get().possessions.find((p) => p.uid === uid)?.location).toEqual({ kind: 'embarquee', hostUid });
    debarquer(get, set, uid);
    expect(get().possessions.find((p) => p.uid === uid)?.location).toEqual({ kind: 'avec-son-proprietaire' });
  });

  it('embarquer refuse un hôte introuvable — no-op (registre incohérent)', () => {
    const { get, set } = makeHarness([makeHero('h1')]);
    const uid = ajouterLaPossession(get, set, mule('h1'));
    embarquer(get, set, uid, 'pos-inexistant');
    expect(get().possessions.find((p) => p.uid === uid)?.location).toEqual({ kind: 'avec-son-proprietaire' });
  });

  it('embarquer refuse navire sur navire — nature incompatible (§5)', () => {
    const { get, set } = makeHarness([makeHero('h1')]);
    const uidA = ajouterLaPossession(get, set, barge('h1'));
    const uidB = ajouterLaPossession(get, set, barge('h1'));
    const [enfant, hote] = [uidA, uidB].map((uid) => dataLabel(possessionLabel(get().possessions.find((p) => p.uid === uid)!)));
    expect(refusGestePossession(get(), uidA, { kind: 'embarquer', hostUid: uidB })).toEqual({ motif: 'embarquementNature', enfant, hote });
    embarquer(get, set, uidA, uidB);
    expect(get().possessions.find((p) => p.uid === uidA)?.location).toEqual({ kind: 'avec-son-proprietaire' });
    remiserLaPossession(get, set, uidA);
    expect(refusGestePossession(get(), uidA, { kind: 'embarquer', hostUid: uidB })).toEqual({ motif: 'pasAvecLeGroupe', geste: 'embarquer' });
  });

  it('embarquer refuse si la capacité libre de l’hôte est dépassée', () => {
    const { get, set } = makeHarness([makeHero('h1')]);
    // barge → capacité 300 Enc (MDG 54-58) ; une charrette (véhicule) pèse 10 (own) + son cargo.
    const hostUid = ajouterLaPossession(get, set, barge('h1'));
    const idA = ajouterLaPossession(get, set, vehicule('h1', 'charrette', [{ uid: 'lot-1', cargoId: 'cereales', enc: 280, basePriceGold: 1 }]));
    embarquer(get, set, idA, hostUid);
    expect(get().possessions.find((p) => p.uid === idA)?.location).toEqual({ kind: 'embarquee', hostUid });
    const idB = ajouterLaPossession(get, set, vehicule('h1', 'chariot-leger'));
    expect(refusGestePossession(get(), idB, { kind: 'embarquer', hostUid })).toEqual({ motif: 'embarquementCapacite', used: 320, capacity: 300 });
    embarquer(get, set, idB, hostUid); // 290 (charrette 10+280) déjà + 30 (chariot-leger) > 300
    expect(get().possessions.find((p) => p.uid === idB)?.location).toEqual({ kind: 'avec-son-proprietaire' });
  });

  it('cederLaPossession pose destroyed=true et dit EXACTEMENT la perte chez son propriétaire, sous « Abandonner »', () => {
    const h1 = makeHero('h1');
    const { get, set } = makeHarness([h1]);
    const journal: EntreeDuJournal[] = [];
    set({ ecrireAuJournal: (e: EntreeDuJournal | EntreeDuJournal[]) => { journal.push(...[e].flat()); } } as never);
    const uid = ajouterLaPossession(get, set, mule('h1'));
    cederLaPossession(get, set, uid);
    const cedee = get().possessions.find((p) => p.uid === uid)!;
    expect(cedee.destroyed).toBe(true);
    expect(journal).toEqual([entreeDeFait(h1, faitDePossession(h1, { possession: { id: uid, nom: possessionLabel(cedee) } }, -1), { libelle: t('ecran.bien.abandonner') })]);
  });

  it('cederLaPossession d’un navire laisse ce qu’il embarquait là où il se trouvait, accessible au groupe', () => {
    const { get, set } = makeHarness([makeHero('h1')]);
    const auLieu = ajouterLaPossession(get, set, barge('h1'));
    const avecLui = ajouterLaPossession(get, set, barge('h1'));
    const mulePosee = ajouterLaPossession(get, set, mule('h1'));
    const muleSuivie = ajouterLaPossession(get, set, mule('h1'));
    embarquer(get, set, mulePosee, auLieu);
    embarquer(get, set, muleSuivie, avecLui);
    remiserLaPossession(get, set, auLieu);
    cederLaPossession(get, set, auLieu);
    cederLaPossession(get, set, avecLui);
    const ou = (uid: string) => get().possessions.find((p) => p.uid === uid)!;
    expect(ou(mulePosee).location).toEqual({ kind: 'au-lieu', ref: { lieu: lieuDeTest('lieu-1') } });
    expect(refusDAcces(get(), ou(mulePosee))).toBeNull();
    expect(ou(muleSuivie).location).toEqual({ kind: 'avec-son-proprietaire' });
    expect([ou(mulePosee).destroyed, ou(muleSuivie).destroyed]).toEqual([undefined, undefined]);
  });

  it('apprendreLeTrait ajoute un trait appris (nature bete), idempotent', () => {
    const { get, set } = makeHarness([makeHero('h1')]);
    const uid = ajouterLaPossession(get, set, mule('h1'));
    apprendreLeTrait(get, set, uid, 'dresse-monter');
    apprendreLeTrait(get, set, uid, 'dresse-monter'); // pas de doublon
    const p = get().possessions.find((x) => x.uid === uid);
    expect(p?.nature === 'bete' && p.learnedTraits).toEqual(['dresse-monter']);
  });

  it('possessionsByOwner filtre par propriétaire', () => {
    const { get, set } = makeHarness([makeHero('h1')]);
    ajouterLaPossession(get, set, mule('h1'));
    ajouterLaPossession(get, set, mule('h2'));
    expect(ownedPossessions(get().possessions, 'h1')).toHaveLength(1);
    expect(ownedPossessions(get().possessions, 'h2')).toHaveLength(1);
  });
});

describe('possessionsFlow — succession à la sortie de groupe (#615 §6/§19 décision №3)', () => {
  it('renvoyerLeHeros transfère les possessions du partant au doyen restant', () => {
    const h1 = makeHero('h1');
    const h2 = makeHero('h2');
    const { get, set } = makeHarness([h1, h2]);
    const uidA = ajouterLaPossession(get, set, mule('h1'));
    const uidB = ajouterLaPossession(get, set, mule('h1'));
    renvoyerLeHeros(get, set, 'h1');
    expect(get().possessions.find((p) => p.uid === uidA)?.ownerId).toBe('h2');
    expect(get().possessions.find((p) => p.uid === uidB)?.ownerId).toBe('h2');
    expect(get().party.map((h) => h.id)).toEqual(['h2']);
  });

  it('le demigriffon dressé hérité garde son dompteur ; sauvage, comme la mule, il n’en a pas (AA 70 l.21)', () => {
    const { get, set } = makeHarness([makeHero('h1'), makeHero('h2'), makeHero('h3')]);
    for (const id of ['demigriffon-adulte', 'demigriffon', 'mule']) ajouterLaPossession(get, set, { ...mule('h1'), ref: { id } });
    renvoyerLeHeros(get, set, 'h1');
    renvoyerLeHeros(get, set, 'h2');
    expect(get().possessions.map((p) => [p.ownerId, p.nature === 'bete' && p.dompteurId])).toEqual([['h3', 'h1'], ['h3', undefined], ['h3', undefined]]);
  });

  it('renvoyerLeHeros transfère la Bourse du partant au doyen — jamais perdue', () => {
    const h1 = makeHero('h1');
    const h2 = makeHero('h2');
    const { get, set } = makeHarness([h1, h2]);
    verserEnBourse(get, set, 'h1', { gold: 5, silver: 0, brass: 0 });
    verserEnBourse(get, set, 'h2', { gold: 1, silver: 0, brass: 0 });
    renvoyerLeHeros(get, set, 'h1');
    const heir = get().party.find((h) => h.id === 'h2')!;
    expect(bourseOf(heir)).toEqual({ gold: 6, silver: 0, brass: 0 });
  });

  it('groupe vidé par le retrait (dernier membre) : repli documenté — rien à hériter, aucune casse', () => {
    const h1 = makeHero('h1');
    const { get, set } = makeHarness([h1]);
    ajouterLaPossession(get, set, mule('h1'));
    verserEnBourse(get, set, 'h1', { gold: 3, silver: 0, brass: 0 });
    expect(() => renvoyerLeHeros(get, set, 'h1')).not.toThrow();
    expect(get().party).toHaveLength(0);
    // aucun héritier vivant : la possession du partant reste sur lui (pas d'orphelin fabriqué,
    // pas de perte silencieuse — le partant quitte le groupe avec son bien).
    expect(get().possessions[0].ownerId).toBe('h1');
  });

  it('l’héritier est le doyen VIVANT — un cadavre restant dans party n’hérite jamais (angle 4)', () => {
    const anna = { ...makeHero('anna'), dead: true };
    const bruno = makeHero('bruno');
    const victime = makeHero('victime');
    const { get, set } = makeHarness([anna, bruno, victime]);
    const uid = ajouterLaPossession(get, set, mule('victime'));
    verserEnBourse(get, set, 'victime', { gold: 4, silver: 0, brass: 0 });
    renvoyerLeHeros(get, set, 'victime');
    expect(get().possessions.find((p) => p.uid === uid)?.ownerId).toBe('bruno');
    const heirBruno = get().party.find((h) => h.id === 'bruno')!;
    const morteAnna = get().party.find((h) => h.id === 'anna')!;
    expect(bourseOf(heirBruno)).toEqual({ gold: 4, silver: 0, brass: 0 });
    expect(bourseOf(morteAnna)).toEqual({ gold: 0, silver: 0, brass: 0 });
  });

  it('tout-morts restants : aucun vivant à hériter → repli, pas de crash', () => {
    const anna = { ...makeHero('anna'), dead: true };
    const victime = makeHero('victime');
    const { get, set } = makeHarness([anna, victime]);
    const uid = ajouterLaPossession(get, set, mule('victime'));
    verserEnBourse(get, set, 'victime', { gold: 2, silver: 0, brass: 0 });
    expect(() => renvoyerLeHeros(get, set, 'victime')).not.toThrow();
    expect(get().possessions.find((p) => p.uid === uid)?.ownerId).toBe('victime');
  });
});

describe('mise en selle hors combat : monter, descendre (#4804, LDB 85 l.112)', () => {
  const cheval = (ownerId: string): Omit<BetePossession, 'uid'> => ({ ...mule(ownerId), ref: { id: 'cheval-de-trait' } });
  /** Un héros et deux chevaux A puis B, au registre dans cet ordre. */
  const deuxChevaux = () => {
    const h = makeHero('h1');
    const harnais = makeHarness([h, makeHero('h2')]);
    const a = ajouterLaPossession(harnais.get, harnais.set, cheval('h1'));
    const b = ajouterLaPossession(harnais.get, harnais.set, cheval('h1'));
    const monture = () => heroCombatMount(harnais.get().party[0], harnais.get().possessions)?.uid;
    return { ...harnais, h, a, b, monture };
  };

  it('reprendre, débarquer : sans choix, la monture suit la première bête qui porte', () => {
    const { get, set, a, b, monture } = deuxChevaux();
    remiserLaPossession(get, set, a);
    expect(monture()).toBe(b);
    recupererLaPossession(get, set, a);
    expect(monture()).toBe(a);
    embarquer(get, set, a, ajouterLaPossession(get, set, barge('h1')));
    expect(monture()).toBe(b);
    debarquer(get, set, a);
    expect(monture()).toBe(a);
  });

  it('monter B : B devient la monture ; monter A : A le redevient', () => {
    const { get, set, a, b, monture } = deuxChevaux();
    monterLaBete(get, set, b);
    expect(monture()).toBe(b);
    expect(heroMount(get().party[0], get().possessions)?.possession.uid).toBe(b);
    monterLaBete(get, set, a);
    expect(monture()).toBe(a);
  });

  it.each<[string, (h: ReturnType<typeof deuxChevaux>) => () => void]>([
    ['A avec le groupe, puis remisé et repris', ({ get, set, a }) => () => {
      remiserLaPossession(get, set, a);
      recupererLaPossession(get, set, a);
    }],
    ['A remisé, puis repris', ({ get, set, a }) => {
      remiserLaPossession(get, set, a);
      return () => recupererLaPossession(get, set, a);
    }],
    ['A embarqué, puis débarqué', ({ get, set, a }) => {
      embarquer(get, set, a, ajouterLaPossession(get, set, barge('h1')));
      return () => debarquer(get, set, a);
    }],
  ])('monter B, %s : B reste la monture au retour de A', (_cas, placerA) => {
    const harnais = deuxChevaux();
    const { get, set, b, monture } = harnais;
    const ramenerA = placerA(harnais);
    monterLaBete(get, set, b);
    ramenerA();
    expect(monture()).toBe(b);
  });

  it('descendre de son seul cheval : plus de monture, ni en voyage ni en combat', () => {
    const { get, set } = makeHarness([makeHero('h1')]);
    const uid = ajouterLaPossession(get, set, cheval('h1'));
    quitterLaSelle(get, set, uid);
    const [h] = get().party;
    expect(heroCombatMount(h, get().possessions)).toBeUndefined();
    expect(heroMount(h, get().possessions)).toBeUndefined();
    expect(partyFullyMounted([h], get().possessions)).toBe(false);
    monterLaBete(get, set, uid);
    expect(heroCombatMount(h, get().possessions)?.uid).toBe(uid);
  });

  it('refus de monter : détention, hors du groupe, bête qui ne peut être montée, cavalier refusé, bataille', () => {
    const { get, set, a, b } = deuxChevaux();
    const refus = (uid: string) => refusGestePossession(get(), uid, { kind: 'monter' });
    expect(refus('inconnue')).toEqual({ motif: 'possessionIntrouvable' });
    remiserLaPossession(get, set, a);
    expect(refus(a)).toEqual({ motif: 'pasAvecLeGroupe' });
    expect(refus(ajouterLaPossession(get, set, vehicule('h1', 'charrette')))).toEqual({ motif: 'pasMontable' });
    set((s) => ({ possessions: s.possessions.map((p) => (p.uid === b && p.nature === 'bete' ? { ...p, mountInjuries: ['boiteux' as const] } : p)) }));
    expect(refus(b)).toEqual({ motif: 'pasMontable' });
    set((s) => ({ party: s.party.map((h) => ({ ...h, size: 'enorme' as const })) }));
    expect(refus(ajouterLaPossession(get, set, cheval('h1')))).toEqual({ motif: 'refuseLeCavalier' });
    set({ battle: { combatants: [] } as unknown as BattleState });
    expect(refus(ajouterLaPossession(get, set, cheval('h2')))).toEqual({ motif: 'batailleEnCours' });
  });

  it('refus de descendre : bête que personne ne monte, bataille ; le refus ne change rien', () => {
    const { get, set, a, b, monture } = deuxChevaux();
    expect(refusGestePossession(get(), b, { kind: 'descendre' })).toEqual({ motif: 'pasMontee' });
    quitterLaSelle(get, set, b);
    expect(monture()).toBe(a);
    set({ battle: { combatants: [] } as unknown as BattleState });
    expect(refusGestePossession(get(), a, { kind: 'descendre' })).toEqual({ motif: 'batailleEnCours' });
    set({ battle: null });
    quitterLaSelle(get, set, a);
    expect(monture()).toBe(b);
  });

  it('une série d’attaques subies engage la rencontre (`rencontreEngagee`) : monter et descendre sont refusés', () => {
    const { get, set, a, b, monture } = deuxChevaux();
    set({ serieSubie: {} as SerieSubie });
    expect(refusGestePossession(get(), b, { kind: 'monter' })).toEqual({ motif: 'batailleEnCours' });
    expect(refusGestePossession(get(), a, { kind: 'descendre' })).toEqual({ motif: 'batailleEnCours' });
    quitterLaSelle(get, set, a);
    expect(monture()).toBe(a);
  });
});
