import { auxDes } from '../engine/maladie.testkit';
import { elanFixe } from '../engine/elan.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { capterLesEntrees, catalogueDuBanc, ouvrirLeBanc, type Banc } from './banc.testkit';
import { applyEffects, nePeutPasDifferer } from './combatEffects';
import { type EntreeDuJournal } from '../engine/journal';
import { sleepParty } from './restFlow';
import type { CouvertDuJour } from './upkeep';
import { coutDUnJour } from '../engine/trainDeVie';
import { bourseOf, withBourseMoney } from '../engine/bourse';
import { fromBrass, toBrass } from '../engine/money';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { nomDe, poserLeNommeur } from '../engine/nom';
import { fixtureText } from '../i18n/fixtureText';
import { itemFromTrappingById } from '../engine/items';
import { applyRecoveryDay, restRecovery, dailyDiseaseUpkeep } from '../engine/rest';
import { dechirureFractureFicheId, avecSequelles } from '../engine/trauma';
import { traumaAuxDes, type Convalescence } from '../engine/trauma.testkit';
import type { HitLocation } from '../engine/types';
const tk = (k: 'dechirure' | 'fracture', s: 'mineur' | 'majeur', loc: HitLocation, convalescence: Convalescence = { be: 3, d10: 5 }) => traumaAuxDes(dechirureFractureFicheId(k, s, loc), convalescence, loc);
import { contractDisease } from '../engine/disease';
import { hasCondition, stacks } from '../engine/conditions';
import { dayPhase, MINUTES_PER_DAY } from '../engine/clock';
import type { RNG } from '../engine/dice';
import type { Combatant } from '../engine/types';
import { deFixe } from '../engine/dice.testkit';
import { blessuresDeBase, blessuresSurLeProfil, combattantDeTest } from '../engine/combattantDeTest.testkit';
import { FIN, SANS_ISSUE } from '../engine/journal.testkit';
import { entreeDeFait, faitDePossession, faitDePrivation, faitsDe, objetPossede } from '../engine/faits';
import { isDeepStrictEqual } from 'node:util';
import { garanti } from '../lib/garanti';
import { scenario as scenarioDeVoyage } from '../scenes/test-scenarios/voyage';
import { catalogueDeTest, idDeFixtureSousCatalogue, livreDe, REGLES_DE_GUERISON, REGLES_DES_FLUX } from '../data/schemas/catalogue/catalogueDeTest.testkit';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

const hero = (p: Partial<Combatant>): Combatant =>
  (blessuresSurLeProfil({
    id: 'h', label: 'H', kind: 'heros',
    characteristics: { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 40, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 35, sociabilite: 30 },
    wounds: blessuresDeBase(12), advantage: elanFixe(0), conditions: [], skills: [], talents: [],
    weapons: [], armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 },
    ...p,
  }) as Combatant);

const journee = (repos: boolean) => (repos ? { jour: 0, reposDepuis: 0 } : { jour: 0 });

describe('restRecovery — repos d’une nuit (LDB 16 l.92 / 18 l.380 / 21 l.95)', () => {
  it('retire TOUS les États Exténué (cadence « nuit complète »)', () => {
    const c = hero({ conditions: [{ id: 'extenue', value: 2 }] });
    restRecovery(c, deFixe(1), SANS_ISSUE);
    expect(hasCondition(c, 'extenue')).toBe(false);
  });

  it('où la fatigue est tenace, la nuit laisse chaque Exténué et rend ses Blessures ; Lustria 83 l.66', () => {
    const c = hero({ conditions: [{ id: 'extenue', value: 2 }], wounds: blessuresDeBase(20, 4), passifsProjetes: [{ op: { op: 'etatTenace', etat: { id: 'extenue' } } }] });
    restRecovery(c, deFixe(1), SANS_ISSUE, [journee(true)]);
    expect(stacks(c, 'extenue')).toBe(2);
    expect(c.wounds.current).toBeGreaterThan(4);
  });

  // E 40 → BE 4 ; Résistance Accessible (+20) : cible 60 ; 30 → DR 3, 95 → échec. LDB 18 l.296
  it.each([
    { de: 30, repos: false, gain: 7 },
    { de: 30, repos: true, gain: 11 },
    { de: 95, repos: false, gain: 0 },
    { de: 95, repos: true, gain: 4 },
  ])('jet $de, journée de repos $repos : $gain Blessures rendues (LDB 18 l.296)', ({ de, repos, gain }) => {
    const c = hero({ wounds: blessuresDeBase(20, 4) });
    restRecovery(c, deFixe(de), SANS_ISSUE, [journee(repos)]);
    expect(c.wounds.current).toBe(4 + gain);
  });

  /** LDB 16 l.7 ; LDB 18 l.15 ; LDB 20 l.188 */
  it.each([
    { malaisePoseLEtat: false, avantageDeGroupe: false, etats: [], avantage: 3 },
    { malaisePoseLEtat: true, avantageDeGroupe: false, etats: [{ id: 'extenue', value: 1 }], avantage: 0 },
    { malaisePoseLEtat: true, avantageDeGroupe: true, etats: [{ id: 'extenue', value: 1 }], avantage: 3 },
  ])('réconcilie le Malaise ($malaisePoseLEtat) avec Avantage de groupe ($avantageDeGroupe)', ({
    malaisePoseLEtat, avantageDeGroupe, etats, avantage,
  }) => {
    const fatigue = idDeFixtureSousCatalogue('etat', 'extenue', undefined, catalogueDeTest({}));
    const catalogue = catalogueDeTest({
      'reglesOptionnelles.json': REGLES_DES_FLUX.filter(({ id }) => id === 'combat-aa-avantage-groupe'),
      regles: { 'combat-aa-avantage-groupe': avantageDeGroupe },
      'regles.json': REGLES_DE_GUERISON,
      'etats.json': [
        { type: 'etats', id: fatigue, label: 'Exténué', marqueCouleur: '#6a6a90', source: { book: 'livre-de-base', page: 168 } },
        ...['hemorragique', 'empoisonne', 'a-terre', 'munition-logee'].map((id) => ({ type: 'etats' as const, id, label: id, marqueCouleur: '#6a6a90', source: { book: 'livre-de-base', page: 168 } })),
      ],
      'symptoms.json': [{
        type: 'symptoms', id: 'malaise', label: 'Malaise', source: { book: 'livre-de-base', page: 189 },
        passive: malaisePoseLEtat ? [{ op: 'condition', id: { id: fatigue }, resolveWindow: 'none' }] : undefined,
      }],
    });
    const c = combattantDeTest({
      kind: 'heros', characteristics: { endurance: 40 }, wounds: blessuresDeBase(12, 4), advantage: elanFixe(3),
      diseases: [{
        id: 'mal-de-repos', phase: 'active', symptoms: [{ symptomId: 'malaise' }],
        minutesLeft: MINUTES_PER_DAY, durationMinutes: MINUTES_PER_DAY,
      }],
    });

    applyRecoveryDay(c, null, [], catalogue, { journeesDeRepos: 1 });

    expect(c.wounds.current).toBe(8);
    expect(c.conditions).toMatchObject(etats);
    expect(c.advantage).toBe(avantage);
  });

  it('trois nuits, deux journées de repos : le Test chaque nuit, le BE de repos deux fois (LDB 18 l.296)', () => {
    const c = hero({ wounds: blessuresDeBase(100, 0) });
    restRecovery(c, deFixe(30), SANS_ISSUE, [false, true, true].map(journee));
    expect(c.wounds.current).toBe(3 * 7 + 2 * 4);
  });

  it('cauchemars : un héros marqué qui échoue regagne l’Exténué malgré le repos (l’ironie du trauma)', () => {
    const c = hero({ nightmares: true, conditions: [{ id: 'extenue', value: 1 }] });
    const fail: RNG = deFixe(90); // Calme +40 : cible 75 ; 90 > 75 → échec
    restRecovery(c, fail, SANS_ISSUE);
    expect(stacks(c, 'extenue')).toBe(1); // l’ancien dissipé, un nouveau gagné
  });

  it('un héros Inconscient soigné > 0 PB reprend connaissance (LDB 18 l.15)', () => {
    const c = hero({ wounds: blessuresDeBase(12, 0), conditions: [{ id: 'inconscient', value: 1 }], roundsAtZero: 3 });
    restRecovery(c, deFixe(30), SANS_ISSUE); // Résistance réussie → soigne 7 PB (>0)
    expect(c.wounds.current).toBeGreaterThan(0);
    expect(hasCondition(c, 'inconscient')).toBe(false);
    expect(c.roundsAtZero).toBe(0);
  });

  it('un héros Hémorragique ne trouve pas le repos (LDB 16 l.105) — pas de récup, pas de mort', () => {
    const c = hero({ conditions: [{ id: 'hemorragique', value: 1 }, { id: 'extenue', value: 1 }], fate: 0 });
    const log = restRecovery(c, deFixe(1), SANS_ISSUE);
    expect(log).toEqual([{ sorte: 'sansObjet', nom: nomDe(c), raison: { motif: 'sansRecuperation', cause: 'instable' } }]);
    expect(hasCondition(c, 'extenue')).toBe(true); // pas dissipé (repos refusé)
    expect(c.dead).not.toBe(true); // restRecovery ne tue pas
  });

  it('un héros À Terre soigné au réveil se relève (≥1 PB)', () => {
    const c = hero({ wounds: blessuresDeBase(12, 0), conditions: [{ id: 'a-terre', value: 1 }] });
    restRecovery(c, deFixe(30), SANS_ISSUE); // Résistance réussie → soigne, >0 PB
    expect(c.wounds.current).toBeGreaterThan(0);
    expect(hasCondition(c, 'a-terre')).toBe(false);
  });

  // (Convalescence des traumas : décomptée par l'ENTRETIEN quotidien — #T3, jours calendaires —
  //  testée sur le chemin du noyau « reposerLeGroupe » ci-dessous et dans upkeep-cascade.hors-store.test.ts.)

  it('un mort ne se repose pas', () => {
    const c = hero({ dead: true, conditions: [{ id: 'extenue', value: 1 }] });
    restRecovery(c, deFixe(1), SANS_ISSUE);
    expect(hasCondition(c, 'extenue')).toBe(true);
  });

  it('maladie : l’incubation se déclare à l’entretien quotidien et le malaise impose un Exténué « collant » (LDB 20 l.188)', () => {
    // Infection Mineure : incubation 1 j, durée 5 j. E 40 → blessé Accessible (cible 60) réussi avec d100=10.
    const c = hero({ wounds: blessuresDeBase(12), diseases: [contractDisease('infection-mineure', { incubation: 1, duration: 5 })!] });
    dailyDiseaseUpkeep(c, auxDes(deFixe(10)), () => {}); // jour 1 (cascade #T3) → symptômes déclarés → +1 Exténué (malaise)
    expect(c.diseases![0].phase).toBe('active');
    expect(stacks(c, 'extenue')).toBe(1);
    restRecovery(c, deFixe(10), SANS_ISSUE); // la nuit de sommeil ne dissipe PAS l'Exténué du malaise
    expect(stacks(c, 'extenue')).toBe(1);
  });

  it('maladie : les soins d’un soignant raccourcissent la durée (LDB 09 l.265)', () => {
    const cared = hero({ wounds: blessuresDeBase(12), diseases: [contractDisease('infection-mineure', { incubation: 0, duration: 6 })!] });
    const alone = hero({ wounds: blessuresDeBase(12), diseases: [contractDisease('infection-mineure', { incubation: 0, duration: 6 })!] });
    dailyDiseaseUpkeep(cared, auxDes(deFixe(10)), () => {}, true);  // soigné : tick naturel −1 + soins −1
    dailyDiseaseUpkeep(alone, auxDes(deFixe(10)), () => {}, false); // seul : tick naturel −1
    expect(cared.diseases![0].minutesLeft).toBe(alone.diseases![0].minutesLeft - MINUTES_PER_DAY);
  });

  it('maladie : le jour où elle se déclare, sa Durée n’a pas couru et les soins ne l’abrègent pas (LDB 09 l.265)', () => {
    const c = hero({ wounds: blessuresDeBase(12), diseases: [contractDisease('infection-mineure', { incubation: 1, duration: 6 })!] });
    dailyDiseaseUpkeep(c, auxDes(deFixe(10)), () => {}, true);
    expect(c.diseases![0].phase).toBe('active');
    expect(c.diseases![0].minutesLeft).toBe(6 * MINUTES_PER_DAY);
  });

  it('munition Empaleuse logée bloque la récupération naturelle (LDB 62 l.250, plafonné SOURCE UNIQUE `applyHealWounds`)', () => {
    const c = hero({ wounds: blessuresDeBase(12, 8), conditions: [{ id: 'munition-logee', value: 1 }] }); // E 40 → BE 4
    restRecovery(c, deFixe(30), SANS_ISSUE); // Résistance réussie : 7 SANS plafond → 15 (>max)
    expect(c.wounds.current).toBe(11); // plafonné à max(12) − 1 munition logée
  });

  it('maladie : un symptôme « blessé » bloque la guérison d’1 PB (LDB 20 l.110)', () => {
    const base = hero({ wounds: blessuresDeBase(20, 4) }); // E 40 → BE 4 ; sans maladie
    restRecovery(base, deFixe(30), SANS_ISSUE);
    const sick = hero({ wounds: blessuresDeBase(20, 4), diseases: [contractDisease('infection-mineure', { incubation: 0, duration: 5 })!] });
    restRecovery(sick, deFixe(30), SANS_ISSUE); // blessé Accessible réussi (d100=30 ≤ 60) → pas de Blessure Purulente
    expect(sick.wounds.current).toBe(base.wounds.current - 1); // exactement 1 PB de moins (1 symptôme « blessé »)
  });
});

describe('reposerLeGroupe (store) — « Dormir jusqu’à l’aube »', () => {
  beforeEach(() => { banc.setState({ battle: null, mode: 'exploration', journal: [] }); });

  it('avance jusqu’à l’aube et applique la récupération', () => {
    const c = hero({ id: 'a', conditions: [{ id: 'extenue', value: 1 }] });
    banc.setState({ party: [c], gameTime: 12 * 60 }); // midi
    banc.getState().reposerLeGroupe();
    const after = banc.getState();
    expect(dayPhase(after.gameTime).id).toBe('aube'); // réveil à l’aube
    expect(hasCondition(after.party[0], 'extenue')).toBe(false);
    expect(after.journal.filter((e) => e.sorte === 'jalon')).toEqual([{ sorte: 'jalon', jalon: { flux: 'repos', moment: 'ouverture', jours: 1 } }]);
  });

  it.each(['Anne', 'Anne-Marie'])('attribue la pitance au héros « %s » par son id', (label) => {
    const h1 = hero({ id: 'a', label: 'Anne' });
    const h2 = hero({
      id: 'b', label,
      hunger: { days: 1, tests: 0, failures: 0, coveredDay: true },
      castPenalties: [{ label: 'Pensez à vos actes', skill: 'priere', maxZeroDR: true, untilTime: 13 * 60 }],
    });
    banc.setState({ party: [h1, h2], gameTime: 12 * 60, lastUpkeepDay: 0 });

    const bilan = sleepParty(banc.getState, banc.setState);
    const repas = faitDePrivation(h2, 'faim', { valeur: -1 });

    expect(bilan.filter((ligne) => faitsDe(ligne.issue ?? []).some((f) => isDeepStrictEqual(f, repas)))).toMatchObject([{ actorId: 'b' }]);
    expect(bilan.filter((ligne) => (ligne.issue ?? []).some((x) => isDeepStrictEqual(x, FIN(h2, 'Pensez à vos actes'))))).toMatchObject([{ actorId: 'b' }]);
    expect(faitsDe(banc.getState().journal).filter((f) => isDeepStrictEqual(f, repas))).toHaveLength(1);
  });

  it('la ration prise au sac se dit au bilan du héros qui la porte, sous la Faim et la Soif (LDB 66 l.20)', () => {
    const ration = itemFromTrappingById('ration', () => 'r')!;
    const h = hero({ id: 'a', label: 'Le groupe', items: [ration] });
    banc.setState({ party: [h], gameTime: 12 * 60, lastUpkeepDay: 0 });

    const bilan = sleepParty(banc.getState, banc.setState);

    const porteur = banc.getState().party[0];
    expect(bilan.flatMap((ligne) => (ligne.issue ?? []).filter((x) => x.sorte === 'fait' && x.fait.genre === 'possession').map((entree) => [ligne.actorId, entree])))
      .toEqual([['a', entreeDeFait(porteur, faitDePossession(porteur, objetPossede(ration), -1), { entite: { kind: 'regle', id: 'faim-et-soif' } })]]);
  });

  it('dit l’Exténué dissipé par son fait, au bilan du héros et au journal sous le nom du héros', () => {
    const h = hero({ id: 'a', conditions: [{ id: 'extenue', value: 1 }] });
    banc.setState({ party: [h], gameTime: 12 * 60, lastUpkeepDay: 0 });
    const autre = nomDe({ id: 'autre', label: 'Autre' });
    const ancien = poserLeNommeur((id) => id === 'a' ? autre : null);
    try {
      const bilan = sleepParty(banc.getState, banc.setState, 1, { fedDaily: 'offert' });
      const dissipe = { sorte: 'fait', fait: { genre: 'etat', cible: 'a', id: 'extenue', valeur: -1 } };
      expect(bilan.filter((ligne) => (ligne.issue ?? []).some((x) => x.sorte === 'fait' && x.fait.genre === 'etat' && x.fait.id === 'extenue')))
        .toMatchObject([{ actorId: 'a', issue: [dissipe] }]);
      const auJournal = banc.getState().journal.filter((e) => e.sorte === 'fait' && e.fait.genre === 'etat' && e.fait.id === 'extenue');
      expect(auJournal).toMatchObject([{ ...dissipe, nom: 'Autre' }]);
    } finally {
      poserLeNommeur(ancien);
    }
  });

  it('un héros Hémorragique sans Destin, que rien ne soigne, coagule ou meurt dans la nuit (LDB 16 l.105)', () => {
    const c = hero({ id: 'a', wounds: blessuresDeBase(12), conditions: [{ id: 'hemorragique', value: 1 }], fate: 0 });
    banc.setState({ party: [c], gameTime: 12 * 60 });
    banc.getState().reposerLeGroupe();
    const after = banc.getState().party[0];
    expect(!!after.dead || !hasCondition(after, 'hemorragique')).toBe(true);
  });

  it('reposerLeGroupe(3) avance ~3 jours et soigne davantage qu’une nuit', () => {
    const c = hero({ id: 'a', wounds: blessuresDeBase(100, 2) });
    banc.setState({ party: [c], gameTime: 12 * 60 });
    const t0 = banc.getState().gameTime;
    banc.getState().reposerLeGroupe(3);
    const after = banc.getState();
    expect(after.gameTime - t0).toBeGreaterThanOrEqual(2 * 24 * 60); // au moins 2 jours pleins + la 1re nuit
    expect(after.party[0].wounds.current).toBeGreaterThan(2 + 4); // bien plus qu’un seul +BE
    expect(after.journal.filter((e) => e.sorte === 'jalon')).toEqual([{ sorte: 'jalon', jalon: { flux: 'repos', moment: 'ouverture', jours: 3 } }]);
  });

  it('le repos fait avancer la convalescence des traumas (cascade #T3 — via l’entretien quotidien)', () => {
    const c = hero({ id: 'a', traumas: avecSequelles([], [tk('dechirure', 'mineur', 'jambeD', { be: 28, d10: 5 })]) }); // 30−28 = 2 jours
    banc.setState({ party: [c], gameTime: 12 * 60, lastUpkeepDay: 0 });
    banc.getState().reposerLeGroupe(3); // 3 jours franchis ≥ 2 → guéri
    expect(banc.getState().party[0].traumas!.length).toBe(0);
  });

  /** MUTATION : pousser au bilan une autre entrée que celle du journal (`restRecovery`, `engine/rest.ts`). */
  it('un Empoisonné à 0 Blessure ne récupère pas : le journal et le bilan portent la même entrée (LDB 16 l.74)', () => {
    const c = hero({ conditions: [{ id: 'empoisonne', value: 1 }], fate: 0 });
    c.wounds.current = 0;
    const bilan = { jets: [], constats: [] as EntreeDuJournal[] };
    const journal = restRecovery(c, deFixe(1), SANS_ISSUE, [journee(false)], bilan);
    const sans: EntreeDuJournal = { sorte: 'sansObjet', nom: nomDe(c), raison: { motif: 'sansRecuperation', cause: 'soinBloque' } };
    expect(journal.filter((e) => e.sorte === 'sansObjet')).toEqual([sans]);
    expect(bilan.constats.filter((e) => e.sorte === 'sansObjet')).toEqual([sans]);
  });
  it('ne fait rien en plein combat', () => {
    banc.setState({ battle: { combatants: [], order: [], turn: 0, round: 1, log: [], over: null } as any, gameTime: 12 * 60 });
    const t0 = banc.getState().gameTime;
    banc.getState().reposerLeGroupe();
    expect(banc.getState().gameTime).toBe(t0); // inchangé
  });
});

describe('sleepParty — le couvert du jour, offert ou payé par la compagnie (LDB 23 l.17 ; LDB 57 l.36 ; LDB 66 ; MyEdO/game#7129)', () => {
  const NUITS = 3;
  /** Trois nuits d'un riche et d'un fauché de la compagnie du groupe ; le riche porte `jours` jours d'un Statut. */
  function reposDeTroisNuits(couvert: CouvertDuJour, jours: number) {
    const catalogue = catalogueDeTest(livreDe(catalogueDuBanc()));
    const b = ouvrirLeBanc({ catalogue });
    const cout = coutDUnJour(hero({}), catalogue);
    const riche = withBourseMoney(hero({ id: 'riche', label: 'Riche' }), fromBrass(jours * cout), idsDeTest, catalogue);
    const fauche = withBourseMoney(hero({ id: 'fauche', label: 'Fauché' }), fromBrass(0), idsDeTest, catalogue);
    b.setState({ party: [riche, fauche], gameTime: 12 * 60, lastUpkeepDay: 0 });
    sleepParty(b.getState, b.setState, NUITS, { fedDaily: couvert });
    const s = b.getState();
    return {
      cout,
      payes: faitsDe(s.journal).flatMap((f) => (f.genre === 'logement' || f.genre === 'argent' ? [[f.genre, f.cible, f.valeur]] : [])),
      bourses: s.party.map((h) => toBrass(bourseOf(h))),
      jeunes: s.party.map((h) => h.hunger?.days ?? 0),
    };
  }

  it('payé : la compagnie paie le jour de chacun, le fauché nourri par la bourse du riche, dite au nom du riche, puis l’entretien ordinaire quand elle ne couvre plus ; aucune dette', () => {
    const { cout, ...r } = reposDeTroisNuits('paye', 3);
    expect(cout).toBeGreaterThan(0);
    expect(r).toEqual({ payes: [['argent', 'riche', -2 * cout], ['argent', 'riche', -cout]], bourses: [0, 0], jeunes: [1, 2] });
  });

  it('payé, compagnie sans le sou : chacun à l’entretien ordinaire, rien payé', () => {
    const { payes, bourses, jeunes } = reposDeTroisNuits('paye', 0);
    expect({ payes, bourses, jeunes }).toEqual({ payes: [], bourses: [0, 0], jeunes: [NUITS, NUITS] });
  });

  it('offert : chacun est nourri chaque jour sans rien payer', () => {
    const { cout, ...r } = reposDeTroisNuits('offert', 3);
    expect(r).toEqual({ payes: [], bourses: [3 * cout, 0], jeunes: [0, 0] });
  });
});

describe('sleepParty — le constat de nuit nomme son sujet par le nommeur (#4017)', () => {
  it('un nommeur qui rend un autre nom que le `label` : le constat de non-récupération porte ce nom', () => {
    banc.setState({ party: [hero({ id: 'a' })], gameTime: 12 * 60, lastUpkeepDay: 0 }); // sans ration : la nuit dit la Faim
    const autre = nomDe({ id: 'autre', label: 'Autre' });
    const pose = poserLeNommeur((id) => (id === 'a' ? autre : null));
    try {
      const issues = sleepParty(banc.getState, banc.setState as never, 1).filter((e) => e.actorId === 'a').flatMap((e) => e.issue ?? []);
      expect(issues).toContainEqual({ sorte: 'sansObjet', nom: fixtureText('Autre'), raison: { motif: 'sansRecuperation', cause: 'prive' } });
    } finally {
      poserLeNommeur(pose);
    }
  });
});

describe('la faim qu’un repas lève se dit par son fait (LDB 18 l.337-343)', () => {
  const affame = () => hero({ id: 'a', label: 'Affamé', hunger: { days: 2, tests: 1, failures: 0 } });
  const repu = () => hero({ id: 'b', label: 'Repu' });
  const faimLevee = (id: string) => {
    const c = banc.getState().party.find((h) => h.id === id)!;
    return entreeDeFait(c, faitDePrivation(c, 'faim', { valeur: -1 }));
  };
  const privations = (journal: readonly EntreeDuJournal[]) => journal.filter((e) => e.sorte === 'fait' && e.fait.genre === 'privation');

  it('le repas du groupe : la faim levée du seul affamé', () => {
    banc.setState({ party: [affame(), repu()], battle: null });
    const journal = capterLesEntrees(banc);
    nePeutPasDifferer(applyEffects(banc.getState, banc.setState, [{ type: 'ops', on: 'groupe', ops: [{ op: 'nourrir' }] }]), 'rest.hors-store.test');
    expect(journal).toEqual([faimLevee('a')]);
  });

  it('le repas de la scène de voyage nourrit un ogre entier : deux portions, dont la seconde ne sert qu’à lui (ADE II 02 l.751)', () => {
    const ogre = hero({ id: 'o', label: 'Ogre', traits: [{ id: 'ogre' }] });
    banc.setState({ party: [ogre, repu()], battle: null });
    const { scene } = scenarioDeVoyage.construire(idsDeTest, banc.getState().catalogue);
    const repas = scene?.dialogues?.flatMap((d) => d.nodes).flatMap((n) => n.choices ?? []).find((c) => c.id === 'juste-repas');
    nePeutPasDifferer(applyEffects(banc.getState, banc.setState, [garanti(repas?.flow?.kind === 'sequence' ? repas.flow.etapes[0] : undefined, 'juste-repas', 'effet du repas')].flatMap((f) => (f.kind === 'effet' ? [f.effet] : []))), 'rest.hors-store.test');
    expect(banc.getState().party.map((h) => h.hunger?.coveredDay)).toEqual([true, true]);
  });

  it('la pitance d’une nuit au logis : la faim levée du seul affamé', () => {
    banc.setState({ party: [affame(), repu()], battle: null, gameTime: 12 * 60, lastUpkeepDay: 0 });
    banc.getState().offrirLeRepos({ lieu: { nom: fixtureText('Ici') }, places: { maison: true } });
    for (const id of ['a', 'b']) banc.getState().fenetreChoisir('repos', 'pitance', 'maison', id);
    const journal = capterLesEntrees(banc);
    banc.getState().fenetreValider('repos');
    expect(privations(journal)).toEqual([faimLevee('a')]);
  });

  it('la période nourrie : la faim levée du seul affamé', () => {
    banc.setState({ party: [affame(), repu()], battle: null, gameTime: 12 * 60, lastUpkeepDay: 0 });
    const journal = capterLesEntrees(banc);
    sleepParty(banc.getState, banc.setState, 1, { fedDaily: 'offert' });
    expect(privations(journal)).toEqual([faimLevee('a')]);
  });
});
