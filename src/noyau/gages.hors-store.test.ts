/**
 * Les gages (MyEdO/game#5222) : un membre engagé à gages coûte à sa compagnie, et à elle seule, 24 fois son Statut par
 * semaine, payés d'avance à l'embauche par les autres membres puis à chaque semaine franchie ; impayé, il part avec sa
 * bourse ; une rencontre marquée dangereuse double la paie de la semaine sur un Test de Commandement raté.
 * LDB 75 l.5, l.7 ; CRB 101 l.13
 */
import { describe, expect, it, vi } from 'vitest';
import { ENTREES_DU_BANC, ouvrirLeBanc, type Banc } from './banc.testkit';
import { creerPartie } from './partie';
import { refusDeTransfererLeReserviste, type OptionsDeRecrutement } from './partyFlow';
import { engage } from './creation/engagement.testkit';
import { carriereDeLEngagement } from './creation/engagement';
import { deuxCompagnies } from './compagnies.testkit';
import { carriereAuStatut } from './carriereAuStatut.testkit';
import { bourseDeLaCompagnie, creditBourse, drainGroup } from './bourseFlow';
import * as bourseFlow from './bourseFlow';
import { effectifDeLaCompagnie, placeDuHeros } from './compagnies';
import { ecrireActeur } from './monde/combatants';
import { gagesHebdo, semaineCourante } from '../engine/gages';
import { joursParSemaine, MINUTES_PER_DAY } from '../engine/clock';
import { bourseOf } from '../engine/bourse';
import { formatMoney, fromBrass, statusBudgetBrass, toBrass, type Money } from '../engine/money';
import { actorStatus } from '../engine/social';
import { faitsDe } from '../engine/faits';
import { composerLeJeu } from '../hote/catalogue';
import { testScene } from '../scenes/test-fixture';
import { t } from '../i18n';
import { texteDe } from '../engine/journal.testkit';
import type { EntreesDuBanc } from './banc.testkit';
import type { CascadeStep } from './pendings';
import type { IdDeCompagnie } from './designations';

const RICHE = 100_000;

const dernier = <T,>(l: readonly T[]): T | undefined => l[l.length - 1];

/** Une partie aux deux compagnies de banc (`deuxCompagnies`), au jour 0 déjà entretenu, la Bande tenant le groupe. */
function partie(entrees: EntreesDuBanc = {}) {
  const banc = ouvrirLeBanc({ ...entrees, etat: { tailleDuGroupe: 4, gameTime: 0, lastUpkeepDay: 0, ...entrees.etat } });
  return { banc, ...deuxCompagnies(banc.getState) };
}

const heros = (banc: Banc, id: string) => placeDuHeros(banc.getState(), id)!.heros;
const bourse = (banc: Banc, id: string) => toBrass(bourseOf(heros(banc, id)));
const hebdo = (banc: Banc, id: string) => toBrass(gagesHebdo(heros(banc, id)));
const enrichir = (banc: Banc, id: string) => creditBourse(banc.getState, banc.setState, id, fromBrass(RICHE));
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
    expect(gagesHebdo(juriste)).toEqual(fromBrass(toBrass({ gold: 3, silver: 12, brass: 0 })));
  });
});

describe('l’embauche à gages', () => {
  it('refusée sans la somme : personne n’entre, le refus est dit', () => {
    const { banc } = partie();
    banc.getState().recruterLeHeros(engage('b1'));
    drainGroup(banc.getState, banc.setState, fromBrass(RICHE * 10), 'compagnie');
    const cout = gagesHebdo(carriereDeLEngagement(engage('m')));
    banc.getState().recruterLeHeros(engage('m'), undefined, { aGages: true });
    expect(placeDuHeros(banc.getState(), 'm')).toBeUndefined();
    expect(texteDe(dernier(banc.getState().journal)!)).toBe(t('bourse.montantRefuse', { cost: formatMoney(cout) }));
  });

  it('payée d’avance par les autres membres, jamais par le salarié', () => {
    const { banc, bande } = partie();
    const avant = avecMercenaire(banc, ['b1', 'b2']);
    const s = banc.getState();
    expect(heros(banc, 'm').gages).toEqual({ payeeJusqua: semaineCourante(s) });
    expect(total(banc, ['b1', 'b2'])).toBe(avant - hebdo(banc, 'm'));
    expect(toBrass(bourseDeLaCompagnie(s, bande))).toBe(total(banc, ['b1', 'b2', 'm']));
    expect(faitsDeGages(banc)).toEqual([expect.objectContaining({ cible: 'm', valeur: hebdo(banc, 'm') })]);
  });
});

/** Le candidat `m` de la compagnie Candidats passé à la Bande, qui tient une réserve et dont `b1` et `b2` sont riches
 *  puis vidés par `vider`, par l'intention `changerDeCompagnie` envoyée à une partie (`creerPartie`) aux options
 *  `options`. Rend l'issue, le refus annoncé avant l'envoi (`refusDeTransfererLeReserviste`), l'état d'après et les
 *  bourses d'avant. */
function transfert(options?: OptionsDeRecrutement, vider = false) {
  const { banc, bande, candidats } = partie({ etat: { tientUneReserve: true } });
  for (const id of ['b1', 'b2']) {
    banc.getState().recruterLeHeros(engage(id));
    enrichir(banc, id);
  }
  banc.getState().recruterLeHeros(engage('m'), candidats);
  if (vider) drainGroup(banc.getState, banc.setState, fromBrass(RICHE * 10), 'compagnie');
  const avant = { bande: total(banc, ['b1', 'b2']), m: bourse(banc, 'm'), semaine: hebdo(banc, 'm') };
  const p = creerPartie(banc.getState(), ENTREES_DU_BANC);
  try {
    const annonce = refusDeTransfererLeReserviste(p.etat(), 'm', bande, options);
    const retour = p.envoyer({ type: 'changerDeCompagnie', args: options ? ['m', bande, options] : ['m', bande] });
    return { retour, annonce, s: p.etat(), avant, bande, candidats };
  } finally {
    p.fermer();
  }
}

const bourseDans = (s: Parameters<typeof placeDuHeros>[0], id: string) => toBrass(bourseOf(placeDuHeros(s, id)!.heros));

describe('le passage à gages d’un candidat (`changerDeCompagnie`, MyEdO/game#5874, MyEdO/game#5236)', () => {
  it('à gages : la Bande lui paie sa première semaine d’avance, lui ne paie rien', () => {
    const { retour, annonce, s, avant, bande } = transfert({ aGages: true });
    expect(retour).toMatchObject({ issue: 'appliquee' });
    expect(annonce).toBeNull();
    expect(placeDuHeros(s, 'm')).toMatchObject({ ou: 'reserve', compagnie: bande, heros: { gages: { payeeJusqua: semaineCourante(s) } } });
    expect({ bande: bourseDans(s, 'b1') + bourseDans(s, 'b2'), m: bourseDans(s, 'm') }).toEqual({ bande: avant.bande - avant.semaine, m: avant.m });
    expect(faitsDe(s.journal).filter((f) => f.genre === 'gages')).toEqual([expect.objectContaining({ cible: 'm', valeur: avant.semaine })]);
  });

  it('refusé quand les bourses de la Bande ne couvrent pas la semaine : la raison dite, personne ne bouge', () => {
    const { annonce, s, avant, candidats } = transfert({ aGages: true }, true);
    const refus = t('bourse.montantRefuse', { cost: formatMoney(fromBrass(avant.semaine)) });
    expect(texteDe(dernier(s.journal)!), 'le refus dit').toBe(refus);
    expect(annonce, 'le refus annoncé est celui que rend le verbe').toBe(refus);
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
  it('deux semaines franchies débitent deux fois 24 × Statut à la compagnie', () => {
    const { banc } = partie();
    avecMercenaire(banc, ['b1', 'b2']);
    const avant = { autres: total(banc, ['b1', 'b2']), m: bourse(banc, 'm') };
    semaines(banc, 2);
    expect({ autres: total(banc, ['b1', 'b2']), m: bourse(banc, 'm') }).toEqual({ autres: avant.autres - 2 * hebdo(banc, 'm'), m: avant.m });
    expect(heros(banc, 'm').gages).toEqual({ payeeJusqua: semaineCourante(banc.getState()) });
  });

  it('impayé, il part avec sa bourse, sans succession', () => {
    const { banc, bande } = partie();
    avecMercenaire(banc, ['b1']);
    drainGroup(banc.getState, banc.setState, fromBrass(RICHE * 10));
    creditBourse(banc.getState, banc.setState, 'm', fromBrass(RICHE));
    const sienne = bourse(banc, 'm');
    const avant = toBrass(bourseDeLaCompagnie(banc.getState(), bande));
    semaines(banc, 1);
    expect(placeDuHeros(banc.getState(), 'm')).toBeUndefined();
    expect(toBrass(bourseDeLaCompagnie(banc.getState(), bande))).toBe(avant - sienne);
    expect(dernier(faitsDeGages(banc))).toEqual(expect.objectContaining({ cible: 'm', valeur: 0, depart: true }));
  });

  it('une promotion : la solde suit le Statut du moment', () => {
    const { banc } = partie();
    avecMercenaire(banc, ['b1']);
    const avant = hebdo(banc, 'm');
    banc.setState((s) => ecrireActeur(s, 'm', (h) => ({ ...h, activeEffects: [...(h.activeEffects ?? []), { label: 'Promotion', bonus: 0, duration: { scale: 'permanent' }, statusMod: 2 }] })));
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
  });

  it('`gages-taux-pct` à 50 : la moitié du barème', () => {
    const { banc } = partie({ catalogue: composerLeJeu({ regles: { 'gages-taux-pct': 50 } }) });
    const avant = avecMercenaire(banc, ['b1']);
    const { tier, standing } = actorStatus(heros(banc, 'm'));
    expect(avant - bourse(banc, 'b1')).toBe(Math.round(24 * statusBudgetBrass(tier, standing) / 2));
  });
});

describe('le navire paie son équipage par la même primitive', () => {
  it('la solde de l’équipage passe par `payerLesGages`', () => {
    const banc = ouvrirLeBanc({ cadence: 'rapide', etat: { gameTime: 0, lastUpkeepDay: 0 } });
    banc.getState().recruterLeHeros(engage('b1'));
    enrichir(banc, 'b1');
    banc.setState({ vessel: { vehicleId: 'cogue', morale: { score: 75, lastMoraleWeek: 0, factors: [] }, crew: [{ roleId: 'mousse', count: 1 }] } });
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
  avecMercenaire(banc, ['b1']);
  avant(banc);
  banc.getState().lancerLeCombat('enc-mutants');
  return banc;
}

/** Clôt le combat ouvert. */
const finirLeCombat = (banc: Banc) => banc.setState({ battle: null, mode: 'exploration', pendingCascade: null, suspendedCascades: [] });

/** L'étape du Test de Commandement des gages, ouverte ou suspendue. */
const etapeDuDanger = (banc: Banc): CascadeStep | undefined =>
  [banc.getState().pendingCascade, ...banc.getState().suspendedCascades].flatMap((c) => c?.participants ?? []).find((e) => e.kind === 'paieDouble');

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
    drainGroup(banc.getState, banc.setState, fromBrass(RICHE * 10));
    semaines(banc, 1);
    expect(banc.getState().battle?.combatants.some((c) => c.id === 'm')).toBe(true);
    expect(placeDuHeros(banc.getState(), 'm')).toBeDefined();
    finirLeCombat(banc);
    semaines(banc, 1);
    expect(placeDuHeros(banc.getState(), 'm')).toBeUndefined();
    expect(dernier(faitsDeGages(banc))).toEqual(expect.objectContaining({ cible: 'm', valeur: 0, depart: true }));
  });
});
