/**
 * Les gages (MyEdO/game#5222) : un membre engagé à gages coûte à sa compagnie, et à elle seule, 24 fois son Statut par
 * semaine, payés d'avance à l'embauche par les autres membres puis à chaque semaine franchie, et il les reçoit : l'or de
 * la partie ne bouge pas ; impayé, il part avec sa bourse ; une rencontre marquée dangereuse double la paie de la semaine
 * sur un Test de Commandement raté. Un héros de la réserve du groupe s'engage à gages chez une autre compagnie au même
 * lieu (`placesOffertes`) : détaché, sans avance ; rappelé ou impayé, il rentre, son contrat fini (MyEdO/game#7018). Sous
 * sa règle optionnelle, sa Conscience professionnelle change sa paie, son départ et son travail (MyEdO/game#7472).
 * LDB 75 l.5, l.7 ; CRB 101 l.13 ; AA 74 l.186-206
 */
import { describe, expect, it, vi } from 'vitest';
import { capterLesEntrees, catalogueDuBanc, ENTREES_DU_BANC, mettreLeMJ, ouvrirLeBanc, type Banc } from './banc.testkit';
import { creerPartie } from './partie';
import { refusDeTransfererLeReserviste, renvoyerLesHeros, type OptionsDeRecrutement } from './compositionDuGroupe';
import { engage, metierDeLEngage } from './creation/engagement.testkit';
import { candidatsOfferts, carriereDeLEngagement, placesOffertes } from './creation/engagement';
import { deuxCompagnies } from './compagnies.testkit';
import { gagesOffertsAuPoste, poserLAffiche } from './recrutement';
import { carriereAuStatut } from './carriereAuStatut.testkit';
import { bourseDeLaCompagnie, drainGroup, orDeLaPartie, payerLesGagesDuHeros } from './bourseFlow';
import { SOURCE_DE_TEST, verserEnBourse } from './bourse.testkit';
import * as bourseFlow from './bourseFlow';
import { avecLaPosition, compagnieDeLaPlace, effectifDeLaCompagnie, enPartance, placeDuHeros } from './compagnies';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { garanti } from '../lib/garanti';
import { ecrireActeur } from './monde/combatants';
import { CONSCIENCE_PROFESSIONNELLE, contratDe, gagesHebdo, semaineCourante } from '../engine/gages';
import { valeurDeLEquipement } from '../engine/items/inventaire';
import { joursParSemaine, MINUTES_PER_DAY } from '../engine/clock';
import { bourseOf, setBourseBrass } from '../engine/bourse';
import { fromBrass, statusBudgetBrass, toBrass, type Money } from '../engine/money';
import { actorStatus, statutTenu } from '../engine/social';
import { t } from '../i18n';
import { faitsDe } from '../engine/faits';
import { testScene } from '../scenes/scene.testkit';
import { buildScene } from './mapSpec';
import type { EntreesDuBanc } from './banc.testkit';
import type { CascadeStep } from './pendings/cascade';
import type { IdDeCompagnie } from './designations';
import { moralDeTest } from '../engine/moralDeTest.testkit';
import {
  draineCascade,
  naitreDOffice,
  jouerLInitiative,
} from './cascade.testkit';
import { laisserLesSedentaires } from './gages';
import { runDailyUpkeep } from './upkeep';
import { engagerLEffectifDeDepart } from './piloteDesCompagnies';
import { BIBLIOTHEQUE } from '../data/_racines-vivantes.generated';
import { composer } from '../data/schemas/catalogue/catalogue';
import { findEffectTableById } from '../data/schemas/catalogue/effectTables';
import { lesDesA, imposerLesD100 } from './battleRng.testkit';
import { jetsEnVue } from './jetsEnVue';
import { ficheDuPorteur } from './ficheDuPorteur';
import { texteAuJournal } from '../hote/journal';

const RICHE = 100_000;
const SANS_CONSCIENCE = catalogueDuBanc({ 'conscience-professionnelle': false });
const ENTREES = { ...ENTREES_DU_BANC, catalogue: SANS_CONSCIENCE };

/** Une clairière dont la rencontre `duel` ancre son adversaire au point d'entrée `adverse`. */
function clairiere() {
  const s = buildScene({ id: 'clairiere', label: 'Clairière', size: [12, 8], terrain: 'herbe', heroStart: [2, 2], ambientLight: 'jour', entryPoints: { adverse: [9, 2] }, encounters: [{ id: 'duel' }] });
  return { ...s, encounters: s.encounters.map((e) => ({ ...e, adversaire: { id: 'adverse' } })) };
}

const dernier = <T,>(l: readonly T[]): T | undefined => l[l.length - 1];

/** Une partie aux deux compagnies de banc (`deuxCompagnies`), au jour 0 déjà entretenu, la Bande tenant le groupe. */
function partie(entrees: EntreesDuBanc = {}) {
  const banc = ouvrirLeBanc({ catalogue: SANS_CONSCIENCE, ...entrees, etat: { tailleDuGroupe: 4, gameTime: 0, lastUpkeepDay: 0, ...entrees.etat } });
  return { banc, ...deuxCompagnies(banc.getState) };
}

const heros = (banc: Banc, id: string) => placeDuHeros(banc.getState(), id)!.heros;
const compagnieDuMembre = (banc: Banc, id: string) => { const s = banc.getState(); return compagnieDeLaPlace(s, garanti(placeDuHeros(s, id), id, 'place')); };
const bourse = (banc: Banc, id: string) => toBrass(bourseOf(heros(banc, id)));
const hebdo = (banc: Banc, id: string) => toBrass(gagesHebdo(actorStatus(heros(banc, id))));
const enrichir = (banc: Banc, id: string) => verserEnBourse(banc.getState, banc.setState, id, fromBrass(RICHE));
const semaines = (banc: Banc, n: number) => banc.getState().avancerLeTemps(n * joursParSemaine() * MINUTES_PER_DAY);
const total = (banc: Banc, ids: string[]) => ids.reduce((s, id) => s + bourse(banc, id), 0);
const faitsDeGages = (banc: Banc) => faitsDe(banc.getState().journal).filter((f) => f.genre === 'gages');

/** Recrute `ids` à la Bande, chacun riche, puis le mercenaire `m` à gages dans `compagnie`. */
function avecMercenaire(banc: Banc, ids: string[], m = 'm', compagnie?: IdDeCompagnie) {
  for (const id of ids) {
    banc.getState().recruterLeHeros(engage(id));
    enrichir(banc, id);
  }
  const avant = total(banc, ids);
  banc.getState().recruterLeHeros(engage(m), compagnie, { aGages: true });
  return avant;
}

describe('gagesHebdo — 24 fois le Statut, relu à chaque paie', () => {
  it('Argent 3 coûte 72/– la semaine, 3 CO 12/– (LDB 75 l.15-22)', () => {
    const juriste = carriereAuStatut('argent', 3);
    expect(gagesHebdo(statutTenu(juriste))).toEqual(fromBrass(toBrass({ gold: 3, silver: 12, brass: 0 })));
  });
});

describe('l’embauche à gages', () => {
  it('refusée sans la somme : personne n’entre, le refus est dit', () => {
    const { banc } = partie();
    banc.getState().recruterLeHeros(engage('b1'));
    drainGroup(banc.getState, banc.setState, fromBrass(RICHE * 10), SOURCE_DE_TEST, 'compagnie');
    const cout = gagesHebdo(statutTenu(carriereDeLEngagement(engage('m'))));
    banc.getState().recruterLeHeros(engage('m'), undefined, { aGages: true });
    expect(placeDuHeros(banc.getState(), 'm')).toBeUndefined();
    expect(banc.getState().refus?.raison).toEqual({ motif: 'bourseInsuffisante', cout });
  });

  it('payée d’avance par les autres membres, jamais par le salarié', () => {
    const { banc, bande } = partie();
    const avant = avecMercenaire(banc, ['b1', 'b2']);
    const s = banc.getState();
    expect(heros(banc, 'm').gages).toEqual({ payeeJusqua: semaineCourante(s) });
    expect(total(banc, ['b1', 'b2'])).toBe(avant - hebdo(banc, 'm'));
    expect(toBrass(bourseDeLaCompagnie(s, bande))).toBe(total(banc, ['b1', 'b2', 'm']));
    expect(faitsDeGages(banc)).toEqual([expect.objectContaining({ cible: 'm', valeur: hebdo(banc, 'm') })]);
    const [verse, recu] = banc.getState().journal.flatMap((e) => (e.sorte === 'fait' && e.fait.genre === 'argent' ? [[e.source?.libelle, Math.sign(e.fait.valeur)]] : [])).slice(-2);
    expect([verse, recu], 'la bourse débitée et celle du salarié disent pourquoi elles bougent').toEqual([[t('ecran.gages'), -1], [t('ecran.gages'), 1]]);
  });
});

/** Le candidat `m` de la compagnie Candidats passé à la Bande, qui tient une réserve et dont `b1` et `b2` sont riches
 *  puis vidés par `vider`, par l'intention `changerDeCompagnie` envoyée à une partie (`creerPartie`) aux options
 *  `options`. Rend l'issue, le refus annoncé avant l'envoi (`refusDeTransfererLeReserviste`), l'état d'après et les
 *  bourses d'avant. */
function transfert(options?: OptionsDeRecrutement, vider = false) {
  const { banc, bande, candidats } = partie({ etat: {} });
  for (const id of ['b1', 'b2']) {
    banc.getState().recruterLeHeros(engage(id));
    enrichir(banc, id);
  }
  banc.getState().recruterLeHeros(engage('m'), candidats);
  if (vider) drainGroup(banc.getState, banc.setState, fromBrass(RICHE * 10), SOURCE_DE_TEST, 'compagnie');
  const avant = { bande: total(banc, ['b1', 'b2']), m: bourse(banc, 'm'), semaine: hebdo(banc, 'm') };
  const p = creerPartie(banc.getState(), ENTREES);
  try {
    const annonce = refusDeTransfererLeReserviste(p.etat(), 'm', bande, options);
    const retour = p.envoyer({ type: 'changerDeCompagnie', args: options ? ['m', bande, options] : ['m', bande] });
    return { retour, annonce, s: p.etat(), avant, bande, candidats };
  } finally {
    p.fermer();
  }
}

const bourseDans = (s: Parameters<typeof placeDuHeros>[0], id: string) => toBrass(bourseOf(placeDuHeros(s, id)!.heros));

it('des gages nuls ne se disent pas : ni bourse débitée, ni paie impayée (MyEdO/game#7160)', () => {
  const { banc, bande } = partie();
  avecMercenaire(banc, ['b1']);
  const avant = total(banc, ['b1', 'm']);
  expect(payerLesGagesDuHeros(banc.getState, banc.setState, bande, 'm', fromBrass(0))).toEqual([]);
  expect(total(banc, ['b1', 'm'])).toBe(avant);
});

describe('le passage à gages d’un candidat (`changerDeCompagnie`, MyEdO/game#5874, MyEdO/game#5236)', () => {
  it('à gages : la Bande lui paie sa première semaine d’avance, il la reçoit sans rien payer', () => {
    const { retour, annonce, s, avant, bande } = transfert({ aGages: true });
    expect(retour).toMatchObject({ issue: 'appliquee' });
    expect(annonce).toBeNull();
    expect(placeDuHeros(s, 'm')).toMatchObject({ ou: 'reserve', compagnie: bande, heros: { gages: { payeeJusqua: semaineCourante(s) } } });
    expect({ bande: bourseDans(s, 'b1') + bourseDans(s, 'b2'), m: bourseDans(s, 'm') }).toEqual({ bande: avant.bande - avant.semaine, m: avant.m + avant.semaine });
    expect(faitsDe(s.journal).filter((f) => f.genre === 'gages')).toEqual([expect.objectContaining({ cible: 'm', valeur: avant.semaine })]);
  });

  it('refusé quand les bourses de la Bande ne couvrent pas la semaine : la raison dite, personne ne bouge', () => {
    const { annonce, s, avant, candidats } = transfert({ aGages: true }, true);
    const refus = { motif: 'bourseInsuffisante', cout: fromBrass(avant.semaine) };
    expect(s.refus?.raison, 'le refus dit').toEqual(refus);
    expect(annonce, 'le refus annoncé est celui que rend le verbe').toEqual({ motif: 'bourseInsuffisante', cout: fromBrass(avant.semaine) });
    expect(placeDuHeros(s, 'm')).toMatchObject({ ou: 'reserve', compagnie: candidats });
    expect(bourseDans(s, 'b1') + bourseDans(s, 'b2')).toBe(avant.bande);
  });

  it('sans option, le transfert reste sans frais', () => {
    const { retour, s, avant, bande } = transfert();
    expect(retour).toMatchObject({ issue: 'appliquee' });
    expect(placeDuHeros(s, 'm')).toMatchObject({ ou: 'reserve', compagnie: bande });
    expect(placeDuHeros(s, 'm')!.heros.gages).toBeUndefined();
    expect({ bande: bourseDans(s, 'b1') + bourseDans(s, 'b2'), m: bourseDans(s, 'm') }).toEqual({ bande: avant.bande, m: avant.m });
  });
});

describe('la semaine des gages', () => {
  it('deux semaines franchies débitent deux fois 24 × Statut à la compagnie, qu’il reçoit', () => {
    const { banc } = partie();
    avecMercenaire(banc, ['b1', 'b2']);
    const avant = { autres: total(banc, ['b1', 'b2']), m: bourse(banc, 'm') };
    semaines(banc, 2);
    expect({ autres: total(banc, ['b1', 'b2']), m: bourse(banc, 'm') }).toEqual({ autres: avant.autres - 2 * hebdo(banc, 'm'), m: avant.m + 2 * hebdo(banc, 'm') });
    expect(heros(banc, 'm').gages).toEqual({ payeeJusqua: semaineCourante(banc.getState()) });
  });

  it('impayé, il part et laisse à sa compagnie la bourse commune qu’il portait (MyEdO/game#7976)', () => {
    const { banc, bande } = partie();
    avecMercenaire(banc, ['b1']);
    drainGroup(banc.getState, banc.setState, fromBrass(RICHE * 10), SOURCE_DE_TEST);
    verserEnBourse(banc.getState, banc.setState, 'm', fromBrass(RICHE));
    const avant = toBrass(bourseDeLaCompagnie(banc.getState(), bande));
    expect(bourse(banc, 'm')).toBeGreaterThan(0);
    semaines(banc, 1);
    expect(placeDuHeros(banc.getState(), 'm')).toBeUndefined();
    expect(toBrass(bourseDeLaCompagnie(banc.getState(), bande))).toBe(avant);
    expect(dernier(faitsDeGages(banc))).toEqual(expect.objectContaining({ cible: 'm', valeur: 0, depart: 'impaye' }));
  });

  it.each(['payé', 'impayé'])('le salarié %s d’une autre compagnie n’est pas à la fenêtre d’entretien du groupe, qui ne dit que le sien (MyEdO/game#5325)', (sort) => {
    const { banc, candidats } = partie();
    avecMercenaire(banc, ['b1'], 'g');
    banc.getState().recruterLeHeros(engage('c1'), candidats);
    enrichir(banc, 'c1');
    banc.getState().recruterLeHeros(engage('m'), candidats, { aGages: true });
    if (sort === 'impayé') setBourseBrass(heros(banc, 'c1'), 0, banc.getState().forgerUnId, banc.getState().catalogue);
    const captees = capterLesEntrees(banc);
    banc.setState({ gameTime: joursParSemaine() * MINUTES_PER_DAY });
    const vues = runDailyUpkeep(banc.getState, banc.setState, { onDeferTest: () => {}, onContagion: () => {}, onCamp: () => {} }).map(({ entree }) => entree);
    expect(faitsDe(captees).filter((f) => f.genre === 'gages').map((f) => f.cible)).toEqual(['g', 'm']);
    expect(faitsDe(vues).filter((f) => f.genre === 'gages' || f.genre === 'argent').map((f) => f.cible)).toEqual(['b1', 'g', 'g']);
  });

  it('une promotion : la solde suit le Statut du moment', () => {
    const { banc } = partie();
    avecMercenaire(banc, ['b1']);
    const avant = hebdo(banc, 'm');
    banc.setState((s) => ecrireActeur(s, 'm', (h) => ({ ...h, activeEffects: [...(h.activeEffects ?? []), { label: 'Promotion', bonus: 0, duration: { scale: 'permanent' }, passive: [{ op: 'statusMod', amount: 2 }] }] })));
    const apres = hebdo(banc, 'm');
    const { tier, standing } = actorStatus(heros(banc, 'm'));
    expect(apres).toBe(24 * statusBudgetBrass(tier, standing));
    expect(apres).toBeGreaterThan(avant);
    const b1 = bourse(banc, 'b1');
    semaines(banc, 1);
    expect(bourse(banc, 'b1')).toBe(b1 - apres);
  });

  it('une seconde compagnie paie ses propres gages', () => {
    const { banc, bande, candidats } = partie();
    for (const id of ['b1', 'c1']) {
      banc.getState().recruterLeHeros(engage(id), id === 'c1' ? candidats : undefined);
      enrichir(banc, id);
    }
    banc.getState().recruterLeHeros(engage('m'), candidats, { aGages: true });
    expect(placeDuHeros(banc.getState(), 'm')).toMatchObject({ ou: 'reserve', compagnie: candidats });
    const avant = { bande: toBrass(bourseDeLaCompagnie(banc.getState(), bande)), c1: bourse(banc, 'c1') };
    semaines(banc, 1);
    expect(toBrass(bourseDeLaCompagnie(banc.getState(), bande))).toBe(avant.bande);
    expect(bourse(banc, 'c1')).toBe(avant.c1 - hebdo(banc, 'm'));
    expect(effectifDeLaCompagnie(banc.getState(), candidats).map((h) => h.id)).toEqual(['c1', 'm']);
    expect(faitsDeGages(banc).length, 'dits au journal').toBe(2);
    expect(JSON.stringify(banc.getState().pendingCascade), 'l’entretien du groupe ne montre pas les gages d’une autre').not.toContain('"gages"');
  });

  it('aux gages promis par une affiche : la semaine d’avance puis chaque semaine au plus haut des deux', () => {
    const { banc } = partie();
    banc.getState().recruterLeHeros(engage('b1'));
    enrichir(banc, 'b1');
    const promis = 10 * toBrass(gagesHebdo(statutTenu(carriereDeLEngagement(engage('m')))));
    const avant = bourse(banc, 'b1');
    banc.getState().recruterLeHeros(engage('m'), undefined, { aGages: true, promis });
    expect(avant - bourse(banc, 'b1')).toBe(promis);
    semaines(banc, 2);
    expect(avant - bourse(banc, 'b1')).toBe(3 * promis);
    const duPot = () => bourse(banc, 'b1') + bourse(banc, 'm'), avantLeSecond = duPot();
    banc.getState().recruterLeHeros(engage('n'), undefined, { aGages: true, promis: 1 });
    expect(avantLeSecond - duPot()).toBe(hebdo(banc, 'n'));
  });

  it('`gages-taux-pct` à 50 : la moitié du barème', () => {
    const { banc } = partie({ catalogue: catalogueDuBanc({ 'conscience-professionnelle': false, 'gages-taux-pct': 50 }) });
    const avant = avecMercenaire(banc, ['b1']);
    const { tier, standing } = actorStatus(heros(banc, 'm'));
    expect(avant - bourse(banc, 'b1')).toBe(Math.round(24 * statusBudgetBrass(tier, standing) / 2));
  });
});

/** Le groupe `a1` et `a2`, riches, `a2` mis en réserve ; les Candidats avec `c1`, riche si `cotise`. */
function reserviste(cotise = true, entrees: EntreesDuBanc = {}) {
  const { banc, bande, candidats } = partie({ ...entrees });
  for (const id of ['a1', 'a2']) {
    banc.getState().recruterLeHeros(engage(id));
    enrichir(banc, id);
  }
  banc.getState().recruterLeHeros(engage('c1'), candidats);
  if (cotise) enrichir(banc, 'c1');
  banc.getState().mettreEnReserve('a2');
  return { banc, bande, candidats };
}

/** Les bourses de `a1`, `a2` et `c1`, et l'or de la partie. */
const bourses = (banc: Banc) => ({ a1: bourse(banc, 'a1'), a2: bourse(banc, 'a2'), c1: bourse(banc, 'c1'), or: orDeLaPartie(banc.getState()) });

describe('un héros du groupe engagé à gages chez une autre compagnie (`placesOffertes`, MyEdO/game#7018)', () => {
  it('la place offerte : chaque membre de la réserve du groupe, vers chaque autre compagnie au même lieu, à gages', () => {
    const { banc, candidats } = reserviste();
    expect(placesOffertes(banc.getState()).map((p) => [p.id, p.engagement.args, p.refus])).toEqual([['a2', ['a2', candidats, { aGages: true }], null]]);
    banc.getState().creerLaCompagnie('Ailleurs');
    const ailleurs = dernier(banc.getState().compagnies)!.id;
    banc.setState((s) => avecLaPosition(s, { lieu: lieuDeTest('ailleurs') }, ailleurs));
    expect(placesOffertes(banc.getState()).map((p) => p.engagement.args[1]), 'une compagnie à un autre lieu n’offre rien').toEqual([candidats]);
  });

  it('détaché sans avance, chaque semaine franchie que les Candidats lui paient, son origine gardée ; l’or de la partie ne bouge pas', () => {
    const { banc, bande, candidats } = reserviste();
    const avant = bourses(banc);
    const entrees = capterLesEntrees(banc);
    const [place] = placesOffertes(banc.getState());
    banc.getState().changerDeCompagnie(...place!.engagement.args);
    expect(placeDuHeros(banc.getState(), 'a2')).toMatchObject({ ou: 'reserve', compagnie: candidats, heros: { gages: { payeeJusqua: semaineCourante(banc.getState()), detacheDe: bande } } });
    expect(bourses(banc), 'aucune avance').toEqual(avant);
    const h = hebdo(banc, 'a2');
    semaines(banc, 2);
    expect(bourses(banc)).toEqual({ ...avant, a2: avant.a2 + 2 * h, c1: avant.c1 - 2 * h });
    expect(heros(banc, 'a2').gages, 'payé deux semaines, il garde son origine').toEqual({ payeeJusqua: semaineCourante(banc.getState()), detacheDe: bande });
    const argent = (cible: string) => faitsDe(entrees).flatMap((f) => (f.cible === cible && f.genre === 'argent' ? [f.valeur] : [])).reduce((n, v) => n + v, 0);
    expect({ a2: argent('a2'), c1: argent('c1') }, 'chaque paie se dit, créditée et débitée').toEqual({ a2: 2 * h, c1: -2 * h });
  });

  it('trois allers-retours dans la semaine ne débitent rien aux Candidats ; une semaine franchie, un seul débit', () => {
    const { banc, bande } = reserviste();
    const avant = bourses(banc);
    const aller = () => banc.getState().changerDeCompagnie(...placesOffertes(banc.getState())[0]!.engagement.args);
    for (let tour = 0; tour < 3; tour++) {
      aller();
      const rappel = garanti(candidatsOfferts(banc.getState()).find((c) => c.id === 'a2'), 'a2', 'rappel');
      expect(rappel.engagement.args, 'le rappel, sans gages').toEqual(['a2', bande, {}]);
      banc.getState().changerDeCompagnie(...rappel.engagement.args);
    }
    aller();
    expect(bourses(banc)).toEqual(avant);
    const h = hebdo(banc, 'a2');
    semaines(banc, 1);
    expect(bourses(banc)).toEqual({ ...avant, a2: avant.a2 + h, c1: avant.c1 - h });
  });

  it('rentré chez lui, son contrat a pris fin : sa compagnie ne le paie pas, et il n’y rentre pas à gages', () => {
    const { banc, bande, candidats } = reserviste();
    banc.getState().changerDeCompagnie('a2', candidats, { aGages: true });
    expect(refusDeTransfererLeReserviste(banc.getState(), 'a2', bande, { aGages: true })).toEqual({ motif: 'retourAGages' });
    banc.getState().changerDeCompagnie('a2', bande);
    expect(placeDuHeros(banc.getState(), 'a2')).toMatchObject({ ou: 'reserve', compagnie: bande });
    expect(heros(banc, 'a2').gages).toBeUndefined();
    const avant = bourses(banc);
    semaines(banc, 2);
    expect(bourses(banc)).toEqual(avant);
  });

  it('impayé, le détaché rentre à sa compagnie, au journal, et ne quitte pas la partie', () => {
    const { banc, bande, candidats } = reserviste(false);
    const [place] = placesOffertes(banc.getState());
    expect(place?.refus, 'un détachement ne porte pas d’avance').toBeNull();
    banc.getState().changerDeCompagnie(...place!.engagement.args);
    expect(placeDuHeros(banc.getState(), 'a2')).toMatchObject({ ou: 'reserve', compagnie: candidats });
    const avant = bourses(banc);
    semaines(banc, 1);
    expect(placeDuHeros(banc.getState(), 'a2')).toMatchObject({ ou: 'reserve', compagnie: bande });
    expect(heros(banc, 'a2').gages).toBeUndefined();
    expect(bourses(banc)).toEqual(avant);
    expect(dernier(faitsDeGages(banc))).toEqual(expect.objectContaining({ cible: 'a2', valeur: 0, depart: 'impaye' }));
  });

  it('impayé quand sa compagnie se tient ailleurs, il reste, ses semaines dues, payées toutes dès que les Candidats le peuvent', () => {
    const { banc, candidats } = reserviste(false);
    banc.getState().changerDeCompagnie(...placesOffertes(banc.getState())[0]!.engagement.args);
    const payee = heros(banc, 'a2').gages!.payeeJusqua;
    banc.setState((s) => avecLaPosition(s, { lieu: lieuDeTest('ailleurs') }, candidats));
    semaines(banc, 1);
    expect(placeDuHeros(banc.getState(), 'a2'), 'le retour refusé, il reste').toMatchObject({ ou: 'reserve', compagnie: candidats, heros: { gages: { payeeJusqua: payee } } });
    enrichir(banc, 'c1');
    const avant = bourses(banc);
    const h = hebdo(banc, 'a2');
    semaines(banc, 1);
    expect(bourses(banc)).toEqual({ ...avant, a2: avant.a2 + 2 * h, c1: avant.c1 - 2 * h });
  });

  it('un mercenaire déjà à gages, passé à gages aux Candidats, n’est pas détaché : impayé, il part', () => {
    const { banc, candidats } = reserviste(false);
    banc.getState().recruterLeHeros(engage('m'), undefined, { aGages: true });
    banc.getState().mettreEnReserve('m');
    banc.getState().changerDeCompagnie('m', candidats, { aGages: true });
    expect(placeDuHeros(banc.getState(), 'm')).toMatchObject({ ou: 'reserve', compagnie: candidats, heros: { gages: { payeeJusqua: semaineCourante(banc.getState()) } } });
    expect(heros(banc, 'm').gages?.detacheDe).toBeUndefined();
    semaines(banc, 1);
    expect(placeDuHeros(banc.getState(), 'm')).toBeUndefined();
  });

  it('chez l’IA : la place offerte au héros du groupe se prend, son rappel et son retour sur place passent ; un membre d’une autre compagnie ne s’y pousse pas, et le héros de l’IA ne s’offre pas', () => {
    const { banc, bande, candidats } = reserviste();
    banc.getState().creerLaCompagnie('Pilotée');
    const ia = dernier(banc.getState().compagnies)!.id;
    banc.getState().recruterLeHeros(engage('i1'), ia);
    const ici = { lieu: lieuDeTest('halte') };
    banc.setState((s) => ({ compagnies: s.compagnies.map((c) => ({ ...c, position: ici, ...(c.id === ia && { pilotage: { profil: 'profil-de-fixture', dernierTour: 0 } }) })) }));
    poserLAffiche(banc.setState, { compagnie: ia, lieu: ici.lieu, poste: { carriere: metierDeLEngage() }, gages: gagesOffertsAuPoste({ carriere: metierDeLEngage() }, banc.getState().catalogue)[0] });
    const tenue = { motif: 'tenueParLIA', compagnie: 'Pilotée' };
    const p = creerPartie(banc.getState(), ENTREES);
    try {
      p.envoyer({ type: 'changerDeCompagnie', args: ['c1', ia, { aGages: true }] });
      expect([p.etat().refus?.raison, placeDuHeros(p.etat(), 'c1')]).toEqual([tenue, expect.objectContaining({ compagnie: candidats })]);
      expect(candidatsOfferts(p.etat()).map((c) => c.id), 'le héros de l’IA, absent des offres').not.toContain('i1');
      const offerte = garanti(placesOffertes(p.etat()).find((o) => o.engagement.args[1] === ia), ia, 'place chez l’IA');
      expect(offerte.refus, 'la place offerte au héros du groupe').toBeNull();
      p.envoyer(offerte.engagement);
      expect(placeDuHeros(p.etat(), 'a2')).toMatchObject({ compagnie: ia });
      const rappel = garanti(candidatsOfferts(p.etat()).find((c) => c.id === 'a2'), 'a2', 'rappel');
      expect(rappel.refus).toBeNull();
      p.envoyer(rappel.engagement);
      expect(placeDuHeros(p.etat(), 'a2'), 'rappelé de chez l’IA').toMatchObject({ compagnie: bande });
      p.envoyer(garanti(placesOffertes(p.etat()).find((o) => o.engagement.args[1] === ia), ia, 'place chez l’IA').engagement);
      expect(p.transfererLeReservisteSurPlace('a2', bande).issue).toBe('appliquee');
      expect(placeDuHeros(p.etat(), 'a2'), 'rentré sur place de chez l’IA').toMatchObject({ compagnie: bande });
    } finally {
      p.fermer();
    }
  });
});

describe('la prime de l’équipement (`gages-equipement-pct`, MyEdO/game#7875)', () => {
  const MOITIE = catalogueDuBanc({ 'conscience-professionnelle': false, 'gages-equipement-pct': 50 });
  /** Ce que vaut à moitié l'équipement que porte `id`. */
  const prime = (banc: Banc, id: string) => Math.round(valeurDeLEquipement(heros(banc, id), MOITIE) / 2);
  /** `b1` riche et le candidat `m` d'une autre compagnie au même lieu, tel que le groupe l'engage. */
  const devantUnCandidat = () => {
    const p = partie({ catalogue: MOITIE });
    p.banc.getState().recruterLeHeros(engage('b1'));
    p.banc.getState().recruterLeHeros(engage('m'), p.candidats);
    const [offert] = candidatsOfferts(p.banc.getState());
    return { ...p, offert: garanti(offert, 'm', 'candidat') };
  };

  it('à 50, la moitié de son prix en plus de la semaine, une seule fois : la semaine va à sa bourse, le reste est dépensé', () => {
    const { banc } = partie({ catalogue: MOITIE });
    const avant = avecMercenaire(banc, ['b1']);
    const [due, semaine] = [prime(banc, 'm'), hebdo(banc, 'm')];
    expect(due).toBeGreaterThan(0);
    expect(avant - bourse(banc, 'b1')).toBe(semaine + due);
    const { banc: sansPrime } = partie();
    avecMercenaire(sansPrime, ['b1']);
    expect(bourse(banc, 'm'), 'sa bourse ne reçoit que sa semaine').toBe(bourse(sansPrime, 'm'));
    expect(faitsDe(banc.getState().journal).filter((f) => f.genre === 'argent').slice(-2).map((f) => f.valeur), 'le journal dit les deux mouvements').toEqual([-(semaine + due), semaine]);
    semaines(banc, 2);
    expect(avant - bourse(banc, 'b1')).toBe(3 * semaine + due);
  });

  it('le candidat la dit avant l’engagement ; à un sou près, il refuse et n’entre pas', () => {
    const { banc, bande, candidats, offert } = devantUnCandidat();
    const cout = toBrass(offert.gages) + prime(banc, 'm');
    expect(toBrass(offert.prime!)).toBe(prime(banc, 'm'));
    const poser = (brass: number) => banc.setState((s) => ecrireActeur(s, 'b1', (h) => { const c = structuredClone(h); setBourseBrass(c, brass, s.forgerUnId, s.catalogue); return c; }));
    poser(cout - 1);
    const refus = { motif: 'bourseInsuffisante', cout: fromBrass(cout) };
    expect(candidatsOfferts(banc.getState())[0]!.refus).toEqual(refus);
    banc.getState().changerDeCompagnie(...offert.engagement.args);
    expect([banc.getState().refus?.raison, placeDuHeros(banc.getState(), 'm')]).toMatchObject([refus, { compagnie: candidats }]);
    banc.getState().recruterLeHeros(engage('n'), undefined, { aGages: true });
    expect(placeDuHeros(banc.getState(), 'n'), 'une recrue à bâtir se refuse au même prix').toBeUndefined();
    poser(cout);
    banc.getState().changerDeCompagnie(...offert.engagement.args);
    expect([placeDuHeros(banc.getState(), 'm')?.heros.gages !== undefined, compagnieDuMembre(banc, 'm'), bourse(banc, 'b1')]).toEqual([true, bande, 0]);
  });

  it('jamais deux fois : mis en réserve puis rengagé, ou passé à une autre compagnie, il ne la redemande pas', () => {
    const { banc, bande, candidats } = partie({ catalogue: MOITIE });
    avecMercenaire(banc, ['b1']);
    banc.getState().recruterLeHeros(engage('c1'), candidats);
    enrichir(banc, 'c1');
    const [avant, semaine] = [[bourse(banc, 'b1'), bourse(banc, 'c1')], hebdo(banc, 'm')];
    const bourses2 = () => [bourse(banc, 'b1'), bourse(banc, 'c1')];
    banc.getState().mettreEnReserve('m');
    banc.getState().engagerLeHeros('m');
    banc.getState().mettreEnReserve('m');
    banc.getState().changerDeCompagnie('m', candidats, { aGages: true });
    expect([compagnieDuMembre(banc, 'm'), bourses2()]).toEqual([candidats, avant]);
    semaines(banc, 1);
    const rappel = garanti(candidatsOfferts(banc.getState()).find((c) => c.id === 'm'), 'm', 'candidat déjà à gages');
    expect(rappel.prime).toBeUndefined();
    banc.getState().changerDeCompagnie(...rappel.engagement.args);
    expect([compagnieDuMembre(banc, 'm'), bourses2()]).toEqual([bande, [avant[0]!, avant[1]! - semaine]]);
  });

  it('un héros du groupe détaché chez une autre compagnie n’en demande aucune, ni à l’aller ni au retour', () => {
    const { banc, bande } = reserviste(true, { catalogue: MOITIE });
    const avant = bourses(banc);
    const [place] = placesOffertes(banc.getState());
    expect(place!.prime).toBeUndefined();
    banc.getState().changerDeCompagnie(...place!.engagement.args);
    banc.getState().changerDeCompagnie('a2', bande);
    expect([compagnieDuMembre(banc, 'a2'), bourses(banc)]).toEqual([bande, avant]);
  });

  it('le franc-tireur dont l’embauche fixe des semaines demande celles-ci, quoi qu’il porte', () => {
    const [creature, ...autres] = BIBLIOTHEQUE['creatures.json'] as readonly { id: string }[];
    const cat = composer({ ...BIBLIOTHEQUE, 'creatures.json': [{ ...creature!, embauche: { semaines: 3, refuse: [] } }, ...autres] }, { regles: { 'gages-equipement-pct': 100 } });
    const statut = { tier: 'argent', standing: 1 } as const;
    const semaine = toBrass(gagesHebdo(statut, cat));
    const { items } = heros(devantUnCandidat().banc, 'm');
    const contrat = contratDe({ creatureId: creature!.id, items }, statut, cat);
    expect([contrat.prime, contrat.avance].map((m) => toBrass(m!))).toEqual([3 * semaine, 4 * semaine]);
  });
});

describe('le navire paie son équipage par la même primitive', () => {
  it('la solde de l’équipage passe par `payerLesGages`', () => {
    const banc = ouvrirLeBanc({ cadence: 'auto', etat: { gameTime: 0, lastUpkeepDay: 0 } });
    banc.getState().recruterLeHeros(engage('b1'));
    enrichir(banc, 'b1');
    banc.setState({ vessel: { uid: 'navire-1', vehicleId: 'cogue', jauges: moralDeTest(), crew: [{ role: 'mousse', count: 1 }] } });
    const payes: Money[] = [];
    const ns = bourseFlow as unknown as Record<string, unknown>;
    const vrai = bourseFlow.payerLesGages;
    vi.spyOn(ns, 'payerLesGages', 'get').mockReturnValue((...a: Parameters<typeof vrai>) => (payes.push(a[2]), vrai(...a)));
    const avant = bourse(banc, 'b1');
    semaines(banc, 1);
    vi.restoreAllMocks();
    expect(payes.map(toBrass)).toEqual([avant - bourse(banc, 'b1')]);
  });
});

/** Le groupe et son mercenaire à gages sur la scène de banc, la rencontre `enc-mutants` marquée dangereuse ou non, le
 *  combat ouvert après `avant`. */
function rencontre(dangereuse: boolean, avant: (banc: Banc) => void = () => {}) {
  const { banc } = partie({ cadence: 'manuel', desFixes: true });
  const scene = testScene();
  if (dangereuse) scene.encounters[0]!.dangereuse = true;
  banc.getState().lancerLaScene(scene);
  naitreDOffice(banc.getState);
  avecMercenaire(banc, ['b1']);
  avant(banc);
  banc.getState().lancerLeCombat('enc-mutants');
  jouerLInitiative(banc.getState);
  return banc;
}

/** Clôt le combat ouvert. */
const finirLeCombat = (banc: Banc) => banc.setState({ battle: null, mode: 'exploration', pendingCascade: null, suspendedCascades: [] });

/** Les étapes ouvertes ou suspendues, et celle de genre `kind`. */
const etapesDe = (banc: Banc): CascadeStep[] => [banc.getState().pendingCascade, ...banc.getState().suspendedCascades].flatMap((c) => c?.participants ?? []);
const etapeDe = (banc: Banc, kind: CascadeStep['kind']): CascadeStep | undefined => etapesDe(banc).find((e) => e.kind === kind);
/** L'étape du Test de Commandement des gages. */
const etapeDuDanger = (banc: Banc) => etapeDe(banc, 'paieDouble');

/** Joue le Test de Commandement au dé `de`, puis clôt le combat. */
function jouerLeDanger(banc: Banc, de: number): void {
  const etape = etapeDuDanger(banc)!;
  expect(etape).toMatchObject({ actorId: 'b1', difficulty: 'intermediaire' });
  banc.getState().jetLancer('cascade', etape.id);
  banc.getState().jetImposerLeResultat('cascade', de, etape.id);
  banc.getState().jetValider('cascade');
  finirLeCombat(banc);
}

describe('la rencontre dangereuse (LDB 75 l.7)', () => {
  it('Test de Commandement raté : la paie de la semaine double', () => {
    const banc = rencontre(true);
    jouerLeDanger(banc, 100);
    expect(heros(banc, 'm').gages?.dangereuse).toBe(true);
    semaines(banc, 1);
    expect(dernier(faitsDeGages(banc))).toEqual(expect.objectContaining({ cible: 'm', valeur: 2 * hebdo(banc, 'm') }));
    expect(heros(banc, 'm').gages).toEqual({ payeeJusqua: semaineCourante(banc.getState()) });
  });

  it('Test de Commandement réussi : la paie reste simple', () => {
    const banc = rencontre(true);
    jouerLeDanger(banc, 1);
    expect(heros(banc, 'm').gages?.dangereuse).toBeUndefined();
    semaines(banc, 1);
    expect(dernier(faitsDeGages(banc))).toEqual(expect.objectContaining({ cible: 'm', valeur: hebdo(banc, 'm') }));
  });

  it('une rencontre non marquée ne fait aucun Test', () => {
    expect(etapeDuDanger(rencontre(false))).toBeUndefined();
  });

  it('l’employeur fait le Test, même quand le salarié mène le groupe', () => {
    const banc = rencontre(true, (b) => b.setState({ meneurChoisi: 'm' }));
    jouerLeDanger(banc, 100);
    expect(heros(banc, 'm').gages?.dangereuse).toBe(true);
  });

  it('sans employeur engagé, nul ne réussit le Test : la semaine est marquée', () => {
    const banc = rencontre(true, (b) => b.setState((s) => ({ party: s.party.filter((h) => h.id !== 'b1') })));
    expect(etapeDuDanger(banc)).toBeUndefined();
    expect(heros(banc, 'm').gages?.dangereuse).toBe(true);
  });
});

describe('les gages en combat', () => {
  it('la semaine franchie en combat se règle à l’entretien qui suit le combat', () => {
    const banc = rencontre(false);
    drainGroup(banc.getState, banc.setState, fromBrass(RICHE * 10), SOURCE_DE_TEST);
    semaines(banc, 1);
    expect(banc.getState().battle?.combatants.some((c) => c.id === 'm')).toBe(true);
    expect(placeDuHeros(banc.getState(), 'm')).toBeDefined();
    finirLeCombat(banc);
    semaines(banc, 1);
    expect(placeDuHeros(banc.getState(), 'm')).toBeUndefined();
    expect(dernier(faitsDeGages(banc))).toEqual(expect.objectContaining({ cible: 'm', valeur: 0, depart: 'impaye' }));
  });
});

/** Un mercenaire engagé à gages par `b1`, sa Conscience professionnelle tombée en silence au d100 `d100`, sous `entrees`. */
function engageAu(d100: number, entrees: EntreesDuBanc = {}): Banc {
  const { banc } = partie({ catalogue: catalogueDuBanc(), desFixes: true, ...entrees });
  lesDesA(1, d100, () => avecMercenaire(banc, ['b1']));
  return banc;
}
const conscience = (banc: Banc) => heros(banc, 'm').conscience;

describe('la Conscience professionnelle d’un membre à gages (AA 74 l.186-206)', () => {
  it('se tire une fois, à l’embauche, en silence ; un membre sans gages, ou la règle éteinte, ne la tire pas', () => {
    const banc = engageAu(1);
    expect([conscience(banc), heros(banc, 'b1').gages]).toEqual(['conscience-honnete', undefined]);
    expect(banc.getState().journal.filter((e) => JSON.stringify(e).includes('conscienceTiree'))).toHaveLength(1);
    semaines(banc, 1);
    expect(conscience(banc)).toBe('conscience-honnete');
    expect(etapesDe(banc).some((e) => e.kind === 'conscienceDuMembre')).toBe(false);
    expect(conscience(engageAu(61, { catalogue: SANS_CONSCIENCE }))).toBeUndefined();
  });

  it('le MJ à la table en jette le dé et en lit la rangée ; aux autres sièges, ni le dé, ni le journal, ni la fiche', () => {
    const { banc } = partie({ catalogue: catalogueDuBanc(), desFixes: true });
    mettreLeMJ(banc);
    avecMercenaire(banc, ['b1']);
    const etape = garanti(etapeDe(banc, 'conscienceDuMembre'), 'conscienceDuMembre', 'dé du MJ');
    banc.getState().jetLancer('cascadeTirage', etape.id);
    banc.getState().jetImposerLeResultat('cascadeTirage', 73, etape.id);
    const lu = () => jetsEnVue(banc.getState()).flatMap((v) => v.lignes.map((l) => l.jet !== null));
    const aLaFiche = () => ficheDuPorteur(banc.getState(), 'm')?.conscience?.libelle;
    expect(lu()).toEqual([true]);
    mettreLeMJ(banc, false);
    expect(lu()).toEqual([false]);
    mettreLeMJ(banc);
    draineCascade(banc.getState, 20);
    expect([conscience(banc), aLaFiche()]).toEqual(['conscience-tire-au-flanc', 'Tire-au-flanc']);
    const lignes = () => banc.getState().journal.flatMap((e) => texteAuJournal(e, banc.getState()) ?? []).filter((l) => l.includes('Tire-au-flanc'));
    expect(lignes()).toHaveLength(1);
    mettreLeMJ(banc, false);
    expect([lignes(), aLaFiche()]).toEqual([[], undefined]);
  });

  it.each([[1, 100], [41, 125], [61, 110]] as const)('au d100 %i, chaque semaine se paie %i % du barème', (d100, pct) => {
    const banc = engageAu(d100);
    const avant = bourse(banc, 'b1');
    semaines(banc, 1);
    expect(avant - bourse(banc, 'b1')).toBe(Math.round((hebdo(banc, 'm') * pct) / 100));
  });

  it('l’escroc disparaît aussitôt avec son avance', () => {
    const { banc } = partie({ catalogue: catalogueDuBanc(), desFixes: true });
    let avant = 0;
    lesDesA(1, 56, () => { avant = avecMercenaire(banc, ['b1']); });
    const avance = garanti(faitsDeGages(banc).find((f) => f.valeur > 0), 'm', 'avance payée').valeur;
    expect([placeDuHeros(banc.getState(), 'm'), bourse(banc, 'b1')]).toEqual([undefined, avant - avance]);
    expect(dernier(faitsDeGages(banc))).toEqual(expect.objectContaining({ cible: 'm', valeur: 0, depart: 'escroc' }));
  });

  it('renvoyé, le rancunier coûte 1 Standing à son employeur jusqu’au prochain interlude ; un autre, rien', () => {
    const effets = (d100: number, renvoyer = (banc: Banc): unknown => banc.getState().renvoyerLeHeros('m')) => {
      const banc = engageAu(d100);
      renvoyer(banc);
      expect(placeDuHeros(banc.getState(), 'm')).toBeUndefined();
      return (heros(banc, 'b1').activeEffects ?? []).map((e) => ({ duree: e.duration.scale, passif: e.passive }));
    };
    expect(effets(31)).toEqual([{ duree: 'adventure', passif: [expect.objectContaining({ op: 'statusMod', amount: -1 })] }]);
    expect(effets(31, (banc) => renvoyerLesHeros(banc.getState, banc.setState, ['m'], 'compagnie'))).toEqual(effets(31));
    expect(effets(1)).toEqual([]);
  });

  it('le membre attaché à sa région laisse partir les voyageurs, jamais quand il n’en reste aucun autre', () => {
    const banc = engageAu(26);
    const { party } = banc.getState();
    expect(enPartance(banc.getState(), 'groupe').party.map((h) => h.id)).toEqual(['b1']);
    banc.setState({ party: party.filter((h) => h.gages) });
    expect(enPartance(banc.getState(), 'groupe').party.map((h) => h.id)).toEqual(['m']);
    laisserLesSedentaires(banc.getState, banc.setState, 'groupe');
    expect(placeDuHeros(banc.getState(), 'm')).toBeDefined();
    banc.setState({ party });
    laisserLesSedentaires(banc.getState, banc.setState, 'groupe');
    expect(placeDuHeros(banc.getState(), 'm')).toBeUndefined();
    expect(dernier(faitsDeGages(banc))).toEqual(expect.objectContaining({ cible: 'm', depart: 'voyage' }));
  });

  it('de nuit, le départ se remet à l’aube et le sédentaire reste ; à l’aube, le groupe part sans lui', () => {
    const banc = engageAu(26);
    const lieu = (id: string, x: number) => ({ id: lieuDeTest(id), label: id, pos: { x, y: 0 }, scene: { id } });
    banc.setState((s) => ({
      worldMap: { id: 'w', label: 'W', regions: [], places: [lieu('ici', 0), lieu('la', 9)], routes: [{ id: 'r', a: { id: 'ici' }, b: { id: 'la' }, km: 20, modes: ['pied'] }] } as never,
      ...avecLaPosition(s, { lieu: lieuDeTest('ici') }), gameTime: 23 * 60,
    }));
    banc.actions.partirEnVoyage('r', 'pied');
    expect([banc.getState().pendingDeparture?.cause, !!placeDuHeros(banc.getState(), 'm')]).toEqual(['nuit', true]);
    banc.setState({ pendingDeparture: null, gameTime: 24 * 60 + 8 * 60 });
    banc.actions.partirEnVoyage('r', 'pied');
    expect(banc.getState().refus?.raison).toBeUndefined();
    expect(placeDuHeros(banc.getState(), 'm')).toBeUndefined();
  });

  it('le détaché d’une compagnie du groupe ne tire rien, même repassé à gages à une autre', () => {
    const { banc } = reserviste(true, { catalogue: catalogueDuBanc(), desFixes: true });
    const [place] = placesOffertes(banc.getState());
    banc.getState().changerDeCompagnie(...place!.engagement.args);
    banc.getState().creerLaCompagnie('Tiers');
    const tiers = dernier(banc.getState().compagnies)!.id;
    banc.getState().changerDeCompagnie('a2', tiers, { aGages: true });
    expect(etapeDe(banc, 'conscienceDuMembre')).toBeUndefined();
    expect(heros(banc, 'a2').conscience).toBeUndefined();
  });

  it('une autre compagnie que nul siège ne tient tire celle de ses employés d’office', () => {
    const { banc, candidats } = partie({ catalogue: catalogueDuBanc(), desFixes: true });
    banc.getState().recruterLeHeros(engage('c1'), candidats);
    enrichir(banc, 'c1');
    lesDesA(1, 73, () => banc.getState().recruterLeHeros(engage('c2'), candidats, { aGages: true }));
    expect([banc.getState().pendingCascade, heros(banc, 'c2').conscience]).toEqual([null, 'conscience-tire-au-flanc']);
  });
});

/** Une bande de l'IA menée par `chef`, sa recrue `m` tirée d'office au d100 `d100`. */
function bandeDeLIA(d100: number) {
  const { banc, bande } = partie({ catalogue: catalogueDuBanc(), cadence: 'manuel', desFixes: true, etat: { profilsDeCompagnie: { pillards: { effectif: 2, recrues: [], periode: 1_000_000, recompense: { bareme: 'seance/bonne' } } } } });
  banc.getState().creerLaCompagnie('Pillards', 'pillards');
  const pillards = dernier(banc.getState().compagnies)!.id;
  lesDesA(1, d100, () => { for (const id of ['chef', 'm']) banc.getState().recruterLeHeros(engage(id), pillards); });
  return { banc, bande, pillards };
}

describe('la Conscience professionnelle dans une bande de l’IA (AA 74 l.186-206)', () => {
  it('la recrue la tire d’office et le chef non ; l’escroc disparaît', () => {
    const { banc } = bandeDeLIA(73);
    expect([banc.getState().pendingCascade, heros(banc, 'chef').conscience, conscience(banc)]).toEqual([null, undefined, 'conscience-tire-au-flanc']);
    expect(placeDuHeros(bandeDeLIA(56).banc.getState(), 'm')).toBeUndefined();
  });

  it('à la pose d’une bande, chaque escroc parti est remplacé jusqu’à l’effectif', () => {
    const table = findEffectTableById(CONSCIENCE_PROFESSIONNELLE, catalogueDuBanc());
    const rangee = (id: string, min: number, max: number) => ({ ...garanti(table.entries.find((e) => e.id === id), id, 'rangée'), min, max });
    const escrocs = { ...table, entries: [rangee('conscience-escroc', 1, 50), rangee('conscience-honnete', 51, 100)] };
    const { banc } = partie({ catalogue: composer({ ...BIBLIOTHEQUE, 'tables.json': (BIBLIOTHEQUE['tables.json'] as readonly { id: string }[]).map((x) => (x.id === escrocs.id ? escrocs : x)) }, { regles: {} }) });
    const recrue = { carriere: 'soldat' as const, budget: { px: 0, argent: { gold: 0, silver: 0, brass: 0 } } };
    const profil = { effectif: 12, recrues: Array.from({ length: 12 }, () => recrue), periode: 1_000_000, recompense: { bareme: 'seance/bonne' as const } };
    banc.setState({ profilsDeCompagnie: { pillards: profil } });
    banc.getState().creerLaCompagnie('Pillards', 'pillards');
    const { id } = dernier(banc.getState().compagnies)!;
    engagerLEffectifDeDepart(banc.getState, banc.setState, id, profil);
    expect(effectifDeLaCompagnie(banc.getState(), id).map((h) => h.conscience)).toEqual([undefined, ...Array.from({ length: 11 }, () => 'conscience-honnete')]);
  });

  it('elle suit la recrue passée à gages chez le joueur, qui ne la retire pas', () => {
    const { banc, bande } = bandeDeLIA(61);
    banc.getState().recruterLeHeros(engage('b1'));
    enrichir(banc, 'b1');
    banc.getState().changerDeCompagnie('m', bande, { aGages: true });
    expect(banc.getState().refus?.raison).toBeUndefined();
    expect([heros(banc, 'm').gages !== undefined, conscience(banc), etapeDe(banc, 'conscienceDuMembre')]).toEqual([true, 'conscience-exigeant', undefined]);
  });

  it('le membre attaché à sa région laisse la bande prendre la route sans lui', () => {
    const { banc, pillards } = bandeDeLIA(26);
    const { reglageDuTour } = banc.getState();
    banc.setState({ reglageDuTour: { ...reglageDuTour!, trajets: 'locaux' } });
    laisserLesSedentaires(banc.getState, banc.setState, { compagnie: pillards });
    expect(effectifDeLaCompagnie(banc.getState(), pillards).map((h) => h.id), 'sur la carte d’une seule région, il suit').toEqual(['chef', 'm']);
    banc.setState({ reglageDuTour });
    laisserLesSedentaires(banc.getState, banc.setState, { compagnie: pillards });
    expect(effectifDeLaCompagnie(banc.getState(), pillards).map((h) => h.id)).toEqual(['chef']);
  });
});

describe('le travail bâclé en rencontre (AA 74 l.203-206)', () => {
  const malus = (banc: Banc) => (banc.getState().battle!.combatants.find((c) => c.id === 'm')!.activeEffects ?? []).filter((e) => e.effectId === 'travail-bacle').flatMap((e) => e.passive ?? []);
  const BACLE = [{ op: 'testMod', amount: -20 }];
  /** Le combat ouvert sur l'engagé au d100 `d100`, son employeur engagé ou non. */
  const enRencontre = (d100: number, employeur = true) => {
    const { banc } = partie({ catalogue: catalogueDuBanc(), cadence: 'manuel', desFixes: true });
    banc.getState().lancerLaScene(testScene());
    naitreDOffice(banc.getState);
    lesDesA(1, d100, () => avecMercenaire(banc, ['b1']));
    if (!employeur) banc.setState((s) => ({ party: s.party.filter((h) => h.id !== 'b1') }));
    banc.getState().lancerLeCombat('enc-mutants');
    jouerLInitiative(banc.getState);
    return banc;
  };

  it.each([[1, []], [100, BACLE]] as const)('tire-au-flanc : l’ordre de l’employeur, jeté à %i', (de, attendu) => {
    const banc = enRencontre(73);
    const etape = garanti(etapeDe(banc, 'ordreALEngage'), 'ordre', 'Test de Commandement');
    expect(etape).toMatchObject({ actorId: 'b1', difficulty: 'difficile' });
    banc.getState().jetLancer('cascade', etape.id);
    banc.getState().jetImposerLeResultat('cascade', de, etape.id);
    banc.getState().jetValider('cascade');
    expect(malus(banc)).toEqual(attendu);
  });

  it('deux tire-au-flanc : un ordre à chacun', () => {
    const { banc } = partie({ catalogue: catalogueDuBanc(), cadence: 'manuel', desFixes: true });
    banc.getState().lancerLaScene(testScene());
    naitreDOffice(banc.getState);
    lesDesA(1, 73, () => { avecMercenaire(banc, ['b1']); banc.getState().recruterLeHeros(engage('n'), undefined, { aGages: true }); });
    banc.getState().lancerLeCombat('enc-mutants');
    jouerLInitiative(banc.getState);
    const ordres = etapesDe(banc).filter((e) => e.kind === 'ordreALEngage');
    expect(ordres.map((e) => e.meta?.choiceTargetId)).toEqual(['m', 'n']);
    expect(new Set(ordres.map((e) => e.id)).size).toBe(2);
  });

  it('la recrue d’une bande de l’IA travaille sous les yeux de son chef, et bâcle sans lui ; son chef commande sans attendre un siège', () => {
    const adverse = (d100: number, membres: string[]) => {
      const { banc, pillards } = bandeDeLIA(d100);
      banc.getState().recruterLeHeros(engage('b1'));
      banc.getState().lancerLaScene(clairiere());
      // Les trois premiers d100 départagent l'Initiative, les suivants tombent à 100.
      imposerLesD100(10, 50, 90, ...Array<number>(40).fill(100));
      banc.getState().lancerLeCombat('duel', undefined, { camps: { adverses: [[{ compagnie: pillards, membres }]] } });
      jouerLInitiative(banc.getState);
      vi.restoreAllMocks();
      return banc;
    };
    expect([malus(adverse(96, ['chef', 'm'])), malus(adverse(96, ['m']))]).toEqual([[], BACLE]);
    const commande = adverse(73, ['chef', 'm']);
    lesDesA(10, 100, () => commande.jusquA((s) => !s.pendingCascade?.participants.some((e) => e.kind === 'ordreALEngage'), 20));
    expect([etapeDe(commande, 'ordreALEngage'), malus(commande)]).toEqual([undefined, BACLE]);
  });

  it('à surveiller : au travail sous les yeux de son employeur, bâclé sans lui', () => {
    expect([malus(enRencontre(96)), malus(enRencontre(96, false)), malus(enRencontre(1, false))]).toEqual([[], BACLE, []]);
    expect(etapeDe(enRencontre(96), 'ordreALEngage')).toBeUndefined();
  });

  it('bâclé dès l’ouverture, il compte à l’effectif de sa bande, dont la déroute se pèse (MSRC 43 l.72-74)', () => {
    const banc = enRencontre(96, false);
    expect(malus(banc)).toEqual(BACLE);
    expect(banc.getState().battle!.bandes?.groupe?.effectif).toContain('m');
  });
});
