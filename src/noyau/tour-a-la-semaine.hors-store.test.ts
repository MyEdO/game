/**
 * L'ENTRE-DEUX D'UNE COMPAGNIE À SON POSTE (MyEdO/game#7009, plan du jalon 0 de Lustrie § 0.3 c, d), sous les cœurs 4e et
 * 5e : une compagnie pilotée au travail est payée chaque semaine (`payerLeTravail`) ; la semaine qui finit une période de
 * `entre-deux-a-poste-semaines` semaines, elle clôt l'entre-deux de ses membres par le devis de l'interlude
 * (`entreDeuxALaPaie`, `devisDeCloture`, `appliquerLeDevis`), puis en joue les suites sur ses membres
 * (`jouerLesSuitesDeCloture`, MyEdO/game#7060). La paie de la période vaut Revenus pris : elle échappe à la dépense, jamais
 * plus qu'il n'en reste (CRB 044 l.25), et garde le rang (LDB 23 l.33 ; CRB 048 l.19) ; rien n'est lu de l'interlude du
 * groupe (Lustria 86 l.100). La paie de la période survit à la sauvegarde (`travailSchema`).
 *
 * Banc DÉCLARÉ : carrière de fixture posée au seam du registre (`poserLaCarriereDeTest`) ; compagnie pilotée créée et
 * peuplée par les gestes du noyau, au travail dès la semaine courante, sa période réglée à deux semaines par la
 * composition ; le membre tardif recruté par le verbe du noyau une fois la compagnie au travail.
 */
import { describe, expect, it } from 'vitest';
import { capterLesEntrees, ouvrirLeBanc, type Banc } from './banc.testkit';
import { engage } from './creation/engagement.testkit';
import { poserLaCarriereDeTest } from '../data/carriereDeTest.testkit';
import { BIBLIOTHEQUE } from '../data/_racines-vivantes.generated';
import { composer, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { avecLaCompagnie, avecLaPosition, compagnieParId, placeDuHeros } from './compagnies';
import { etatInitialDuJeu } from './etat';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { ecrireActeur } from './monde/combatants';
import { bourseOf, withBourseMoney } from '../engine/bourse';
import { fromBrass, toBrass } from '../engine/money';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { joursParSemaine, MINUTES_PER_DAY } from '../engine/clock';
import { semaineCourante } from '../engine/gages';
import { entreDeuxALaPaie, payerLeTravail } from './travailDesCompagnies';
import { devisDeCloture } from './verdictsDInterlude';
import { debitBourse } from './bourseFlow';
import { lireSave, snapshotSave } from './persistance/save';
import { jouerLOpDIntermede } from './opsDIntermede';
import { actorStatus, perdreUnStanding, standingsPerdus } from '../engine/social';
import { draineEtapes } from './cascade.testkit';
import { poseSansEffet } from './interlude.testkit';
import { garanti } from '../lib/garanti';
import { lesDesA } from './battleRng.testkit';
import { nomDe } from '../engine/nom';
import type { Combatant } from '../engine/types';
import type { IdDeCompagnie } from './designations';

/** La période d'entre-deux de la suite, en semaines. */
const PERIODE = 2;
/** La carrière de fixture de la suite, à quatre niveaux, Bronze 1 à 4. */
const CARRIERE = poserLaCarriereDeTest('poste', [1, 2, 3, 4].map((standing) => ({ tier: 'bronze' as const, standing }))).carriere;
/** Les cœurs, chacun au Niveau de la carrière qui oblige aux devoirs du rang : 4e, les deux meilleurs Niveaux
 *  (LDB 23 l.33) ; 5e, le dernier (CRB 048 l.19). */
const COEURS = [
  { coeur: '4e', niveau: 3, progression: undefined },
  { coeur: '5e', niveau: 4, progression: '5e' },
] as const;
type Coeur = (typeof COEURS)[number];

/** Le membre payé et le membre entré après la dernière semaine payée de la période. */
const PAYE = 'paye';
const TARD = 'tard';

/** Le lieu de la suite. */
const POSTE = lieuDeTest('poste');
/** L'état neuf posé au lieu de la suite, sur sa carte, où se tient la compagnie créée. */
const auLieu = () => ({
  ...avecLaPosition(etatInitialDuJeu(), { lieu: POSTE }),
  worldMap: { id: 'carte-du-poste', label: 'Carte', routes: [], places: [{ id: POSTE, label: 'Poste', pos: { x: 0, y: 0 }, scene: { id: 'scene-du-poste' } }] },
});

/** Le catalogue du cœur `c`, la période d'entre-deux réglée à `PERIODE`. */
const catalogueDu = (c: Coeur): Catalogue => composer(BIBLIOTHEQUE, { coeur: c.coeur, regles: { 'entre-deux-a-poste-semaines': PERIODE } });

/** Le banc du cœur `c` : la compagnie pilotée `Poste`, `PAYE` et `TARD` recrutés à la carrière et au Niveau du cœur,
 *  chacun `brass` sous de cuivre en bourse ; au travail dès la semaine courante pour `PAYE` ; `TARD` recruté une fois la
 *  compagnie au travail (`recruterLeHeros`), donc jamais payé. */
function auPoste(c: Coeur, brass = 0): { banc: Banc; id: IdDeCompagnie } {
  const catalogue = catalogueDu(c);
  const banc = ouvrirLeBanc({
    catalogue, graine: 7009,
    etat: { ...auLieu(), tientUneReserve: true, profilsDeCompagnie: { poste: { effectif: 2, recrues: [], periode: 60, recompense: { bareme: 'seance/bonne' } } } },
  });
  const g = banc.getState;
  g().creerLaCompagnie('Poste', 'poste');
  const id = g().compagnies[g().compagnies.length - 1].id;
  g().recruterLeHeros(engage(PAYE, PAYE, catalogue), id);
  const S = semaineCourante(g());
  banc.setState((s) => ({ compagnies: avecLaCompagnie(s.compagnies, id, (x) => ({ ...x, travail: { semaine: S, depuis: { [PAYE]: S } } })) }));
  g().recruterLeHeros(engage(TARD, TARD, catalogue), id);
  banc.setState((s) => ecrireActeur(s, [PAYE, TARD], (h) => withBourseMoney({ ...h, career: CARRIERE, careerLevel: c.niveau, progression: c.progression }, fromBrass(brass), idsDeTest)));
  return { banc, id };
}

/** Le membre `id` du banc. */
const membre = (banc: Banc, id: string): Combatant => garanti(placeDuHeros(banc.getState(), id), id, 'membre de la compagnie').heros;
const bourse = (banc: Banc, id: string): number => toBrass(bourseOf(membre(banc, id)));

/** Une semaine passe au banc, puis le travail est payé (`payerLeTravail`) ; rend la paie de la période que la compagnie
 *  `id` gardait avant la clôture, s'il y en a une. */
function uneSemaine(banc: Banc, id: IdDeCompagnie): Record<string, number> {
  let paie: Record<string, number> = {};
  const fin = banc.subscribe((e) => { paie = compagnieParId(e, id)?.travail?.paie ?? paie; });
  banc.setState((s) => ({ gameTime: s.gameTime + joursParSemaine(s.catalogue) * MINUTES_PER_DAY }));
  payerLeTravail(banc.getState, banc.setState);
  fin();
  return paie;
}

describe.each(COEURS)('l’entre-deux d’une compagnie à son poste, cœur $coeur (MyEdO/game#7009)', (c) => {
  it('sonde : la paie d’un membre se résout sur place, avant la clôture de la semaine qui finit la période', () => {
    const { banc, id } = auPoste(c);
    uneSemaine(banc, id);
    expect([banc.getState().pendingCascade, compagnieParId(banc.getState(), id)?.travail?.paie], 'aucune fenêtre, la paie gardée').toEqual([null, { [PAYE]: expect.any(Number) }]);
  });

  it('CRB 044 l.25 : l’argent hors paie est dépensé, la paie de la période reste ; la paie retirée à la clôture ; sans paie, la seule pièce de son Échelon sous un modèle qui la porte (CRB 048 l.176)', () => {
    const { banc, id } = auPoste(c, 500);
    uneSemaine(banc, id);
    const { membres, itl } = entreDeuxALaPaie(banc.getState(), id);
    const piece = devisDeCloture(banc.getState(), membres, itl).revenus.find((r) => r.heroId === TARD)?.brass ?? 0;
    expect(piece > 0, 'témoin : la pièce sous le seul modèle 5e').toBe(c.coeur === '5e');
    const paie = uneSemaine(banc, id)[PAYE];
    expect(paie, 'témoin : payé dans la période').toBeGreaterThan(0);
    expect([bourse(banc, PAYE), bourse(banc, TARD), compagnieParId(banc.getState(), id)?.travail?.paie]).toEqual([paie, piece, undefined]);
  });

  it('CRB 044 l.25 : la paie en partie dépensée, il ne garde que ce qu’il en reste, jamais plus', () => {
    const { banc, id } = auPoste(c);
    const premiere = uneSemaine(banc, id)[PAYE];
    expect(premiere, 'témoin : payé la première semaine').toBeGreaterThan(1);
    debitBourse(banc.getState, banc.setState, PAYE, fromBrass(Math.floor(premiere / 2)), { motif: 'achat' });
    const avant = { bourse: bourse(banc, PAYE) };
    const paie = uneSemaine(banc, id)[PAYE];
    const reste = avant.bourse + (paie - premiere);
    expect(reste, 'témoin : la bourse sous la paie de la période').toBeLessThan(paie);
    expect(bourse(banc, PAYE)).toBe(reste);
  });

  it('LDB 23 l.33 ; CRB 048 l.19 : payé, il n’est ni rétrogradé ni soumis au Test de gain ; recruté au travail, sans paie, il est rétrogradé (4e) ou passe sur place son Test de gain, qui raté lui coûte un Standing (5e) (MyEdO/game#7060)', () => {
    const { banc, id } = auPoste(c);
    expect(compagnieParId(banc.getState(), id)?.travail?.depuis, 'témoin : le recruté au travail n’y est pas compté').toEqual({ [PAYE]: expect.any(Number) });
    uneSemaine(banc, id);
    const { membres, itl } = entreDeuxALaPaie(banc.getState(), id);
    const devis = devisDeCloture(banc.getState(), membres, itl);
    expect([devis.retrogradations, devis.testsDeGain]).toEqual(c.coeur === '4e' ? [[{ heroId: TARD, niveau: c.niveau - 1 }], []] : [[], [TARD]]);
    const entrees = capterLesEntrees(banc);
    const vus: [unknown, number][] = [];
    const fin = banc.subscribe((e) => { vus.push([e.compagnies, standingsPerdus(garanti(placeDuHeros(e, TARD), TARD, 'membre').heros)]); });
    lesDesA(10, 99, () => uneSemaine(banc, id));
    fin();
    const tard = membre(banc, TARD);
    const jetsDeTard = entrees.flatMap((e) => (e.sorte === 'jet' && JSON.stringify(e.camp.nom) === JSON.stringify(nomDe(tard)) ? [e.reussi] : []));
    const pertes = entrees.flatMap((e) => (e.sorte === 'fait' && e.fait.genre === 'standing' && e.fait.cible === TARD ? [[e.fait.valeur, e.fait.raison]] : []));
    expect(entrees.some((e) => e.sorte === 'jet' && JSON.stringify(e.camp.nom) === JSON.stringify(nomDe(membre(banc, PAYE)))), 'témoin du détecteur : le jet de paie').toBe(true);
    expect({ pending: banc.getState().pendingCascade, niveaux: [membre(banc, PAYE).careerLevel, tard.careerLevel], jetsDeTard, pertes, perdus: standingsPerdus(tard) }).toEqual(c.coeur === '4e'
      ? { pending: null, niveaux: [c.niveau, c.niveau - 1], jetsDeTard: [], pertes: [], perdus: 0 }
      : { pending: null, niveaux: [c.niveau, c.niveau], jetsDeTard: [false], pertes: [[-1, 'chargesDuPouvoir']], perdus: 1 });
    expect(vus.some(([compagnies, perdus], i) => i > 0 && compagnies === vus[i - 1][0] && perdus !== vus[i - 1][1]), 'un Standing perdu est une compagnie neuve, jamais une fiche mutée').toBe(false);
  });

  it('le devis d’une compagnie égale celui d’un groupe de mêmes membres dont l’interlude porte les Revenus pris de sa paie', () => {
    const { banc, id } = auPoste(c, 300);
    uneSemaine(banc, id);
    const { membres, itl } = entreDeuxALaPaie(banc.getState(), id);
    const aPoste = devisDeCloture(banc.getState(), membres, itl);
    const groupe = ouvrirLeBanc({ catalogue: catalogueDu(c), graine: 7009, etat: { ...auLieu(), party: structuredClone(membres) } });
    groupe.actions.ouvrirLInterlude(PERIODE);
    draineEtapes(groupe.getState, 20, poseSansEffet);
    const ouvert = garanti(groupe.getState().interlude, 'interlude', 'interlude du groupe');
    const paie = garanti(compagnieParId(banc.getState(), id)?.travail?.paie?.[PAYE], PAYE, 'paie de la période');
    groupe.setState({ interlude: { ...ouvert, perHero: { ...ouvert.perHero, [PAYE]: { ...ouvert.perHero[PAYE], didRevenus: true, revenueBrass: Math.min(bourse(banc, PAYE), paie) } } } });
    const s = groupe.getState();
    const duGroupe = devisDeCloture(s, s.party, garanti(s.interlude, 'interlude', 'interlude du groupe'));
    const ce = (d: typeof aPoste) => ({ gaspillages: d.gaspillages, revenus: d.revenus, retrogradations: d.retrogradations, testsDeGain: d.testsDeGain });
    expect(ce(aPoste)).toEqual(ce(duGroupe));
  });

  it('Lustria 86 l.100 : les devoirs du rang levés à l’interlude du groupe ne valent pas pour les membres de la compagnie', () => {
    const { banc, id } = auPoste(c);
    banc.getState().recruterLeHeros(engage('meneur', 'meneur', catalogueDu(c)));
    banc.actions.ouvrirLInterlude(PERIODE);
    draineEtapes(banc.getState, 20, poseSansEffet);
    jouerLOpDIntermede(banc.getState, banc.setState, { op: 'devoirsDuPouvoirLeves' }, ['meneur']);
    expect(banc.getState().interlude?.perHero.meneur.modificateurs, 'témoin : le meneur a ses devoirs levés').toEqual([expect.objectContaining({ op: 'devoirsDuPouvoirLeves' })]);
    uneSemaine(banc, id);
    uneSemaine(banc, id);
    expect([membre(banc, PAYE).careerLevel, membre(banc, TARD).careerLevel]).toEqual([c.niveau, c.coeur === '4e' ? c.niveau - 1 : c.niveau]);
  });

  it('la sauvegarde en pleine période relit la paie gardée ; une paie négative est refusée', () => {
    const { banc, id } = auPoste(c, 200);
    uneSemaine(banc, id);
    const travail = compagnieParId(banc.getState(), id)?.travail;
    const save = snapshotSave(banc.getState(), '2026-12-15T00:00:00.000Z');
    const lue = lireSave(JSON.stringify(save), null);
    if (typeof lue === 'string') throw new Error(`save refusée : ${lue}`);
    expect(lue.data.compagnies?.find((x) => x.id === id)?.travail, 'la paie de la période relue').toEqual(travail);
    const negative = save.data.compagnies!.map((x) => (x.id === id ? { ...x, travail: { ...x.travail!, paie: { [PAYE]: -1 } } } : x));
    expect(lireSave(JSON.stringify({ ...save, data: { ...save.data, compagnies: negative } }), null), 'une paie négative refusée').toBe('sceneInvalide');
  });
});

describe('CRB 048 l.19 : la paie à poste vaut Revenus pris, et rend un Standing perdu aux devoirs du rang (MyEdO/game#7009)', () => {
  it('à la clôture de la période, le membre payé regagne le Standing perdu ; le membre sans paie, non', () => {
    const { banc, id } = auPoste(COEURS[1]);
    banc.setState((s) => ecrireActeur(s, [PAYE, TARD], (h) => {
      const perdu = { ...h };
      perdreUnStanding(perdu, 'charges-du-pouvoir');
      return perdu;
    }));
    const avant = actorStatus(membre(banc, PAYE));
    expect([standingsPerdus(membre(banc, PAYE)), standingsPerdus(membre(banc, TARD))], 'témoin : un Standing perdu chacun').toEqual([1, 1]);
    uneSemaine(banc, id);
    expect(standingsPerdus(membre(banc, PAYE)), 'rien avant la clôture').toBe(1);
    uneSemaine(banc, id);
    expect([standingsPerdus(membre(banc, PAYE)), actorStatus(membre(banc, PAYE)).standing, standingsPerdus(membre(banc, TARD))]).toEqual([0, avant.standing + 1, 1]);
  });
});
