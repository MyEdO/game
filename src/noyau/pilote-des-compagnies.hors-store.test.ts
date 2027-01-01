/**
 * LE PILOTE DES COMPAGNIES DE L'IA (MyEdO/game#5214, design v3 D4) : le temps qui passe hors combat fait jouer à chaque
 * compagnie pilotée un tour par période échue (`jouerLesToursDesCompagnies`), sa récompense reçue par ses membres, puis sa
 * recrue suivante engagée par budget et plan et le plan suivi par chacun ; un tour que le combat ou l'étal ouvert empêche
 * attend l'entretien suivant, et la date du dernier tour garde le reste d'une période partielle.
 *
 * Plans de carrière et profil DÉCLARÉS par la suite.
 */
import { partyFullyMounted } from '../engine/mountTravel';
import { describe, expect, it } from 'vitest';
import { catalogueDuBanc, JEU_DE_TEST, ouvrirLeBanc, type Banc } from './banc.testkit';
import { compagnieParId, effectifDeLaCompagnie } from './compagnies';
import { ecrireActeur } from './monde/combatants';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { ECHOPPE, ouvrirLeBancDuPlan } from './delegationDuPlan.testkit';
import { refusDuProfil, type ProfilDeCompagnie, type RecrueDuProfil } from './profilsDeCompagnie';
import type { Combatant } from '../engine/types';
import type { EntreeDuJournal } from '../engine/journal';
import type { Id } from '../data/schemas/grammaire/ref';
import type { Livre } from '../data/schemas/catalogue/composition';
import type { JeuOuvert } from '../hote/partie';
import { composerLeJeu } from '../hote/catalogue';
import { CARRIERE_DE_LA_RECRUE, ESPECE_DE_LA_RECRUE, LIVRE_D_UNE_RECRUE, PLAN_DE_LA_RECRUE } from '../hote/catalogue.testkit';
import { BETE_DE_FIXTURE, LIVRE_DE_LA_BETE } from './betesDeFixture.testkit';
import { idDeFixture } from '../data/idDeFixture.testkit';
import { statutTenu } from '../engine/social';
import { enPieces, gainDeStatut, toBrass } from '../engine/money';
import { richesseDeLEngagement } from './creation/engagement';
import { CAREER_CHAR_ADVANCES } from './creation/procedure';

const PERIODE = 60;
/** La récompense d'une période : une bonne séance. LDB 51 l.234 */
const RECOMPENSE = 100;
const PLAN_A = 'plan-pilote-a';
const PLAN_B = 'plan-pilote-b';
/** Une carrière qu'une règle maison ouvre à la création. */
const OUVERTE_PAR_SA_REGLE = 'chevaucheur-de-blaireau';
const CATALOGUE = catalogueAvec({
  'plans-de-carriere.json': ([[PLAN_A, 'soldat'], [PLAN_B, 'chasseur']] as const).map(([id, carriere]) => ({
    id, type: 'plans-de-carriere' as const, label: id, maison: 'plan de test', carriere: { id: carriere },
    talents: {}, skills: {}, characteristics: { 1: ['endurance'], 2: ['endurance'] }, equipement: {},
  })),
} as never); // ids de fixture hors de l'index des ids (`catalogueAvec`)

const recrue = (carriere: Id<'career'>, plan: typeof PLAN_A | typeof PLAN_B): RecrueDuProfil<Livre> => ({
  carriere, espece: 'humains-reiklander', plan, budget: { px: 0, argent: { gold: 0, silver: 0, brass: 0 } },
});
const PROFIL = { effectif: 2, recrues: [recrue('soldat', PLAN_A), recrue('chasseur', PLAN_B)], periode: PERIODE, recompense: { bareme: 'seance/bonne' } } satisfies ProfilDeCompagnie<Livre>;

/** Le banc de graine `graine` sous le profil `pillards`, d'effectif `effectif`, à `renforts` recrues par période parmi `recrues`, et la compagnie « Bande » qu'il pilote, créée au moment de jeu du
 *  banc. */
function ouvrir(graine = 1, effectif = PROFIL.effectif, renforts?: number, recrues: ProfilDeCompagnie<Livre>['recrues'] = PROFIL.recrues) {
  const banc = ouvrirLeBanc({ graine, catalogue: CATALOGUE, etat: { profilsDeCompagnie: { pillards: { ...PROFIL, effectif, renforts, recrues } } } });
  const g = banc.getState;
  const journal = journalDuBanc(banc);
  g().creerLaCompagnie('Bande', 'pillards');
  const id = g().compagnies[g().compagnies.length - 1].id;
  return {
    banc, g, journal, t0: g().gameTime,
    membres: (): Combatant[] => effectifDeLaCompagnie(g(), id),
    dernierTour: () => compagnieParId(g(), id)?.pilotage?.dernierTour,
  };
}

/** Chaque entrée que le banc `banc` écrit au journal, au-delà de ce que son plafond retient (`lignesAuJournal`). */
function journalDuBanc(banc: Pick<Banc, 'subscribe'>): EntreeDuJournal[] {
  const ecrites: EntreeDuJournal[] = [];
  banc.subscribe((etat, prev) => {
    const neuves = etat.lignesAuJournal - prev.lignesAuJournal;
    if (neuves > 0) ecrites.push(...etat.journal.slice(-neuves));
  });
  return ecrites;
}

/** Les PX que la récompense de la compagnie « Bande » a crédités à `h`, lus au journal `journal`. */
const pxRecus = (journal: readonly EntreeDuJournal[], h: Combatant): number => journal
  .flatMap((e) => (e.sorte === 'fait' && e.source !== undefined && 'libelle' in e.source && e.source.libelle === 'Bande' && e.fait.genre === 'px' && e.fait.cible === h.id ? [e.fait.valeur] : []))
  .reduce((a, b) => a + b, 0);
/** Les points d'Augmentation d'Endurance de `h`, que le plan de la suite achète. */
const endurance = (h: Combatant): number => h.charAdvances?.endurance ?? 0;
/** Carrière et plan de chaque membre. */
const fiches = (hs: readonly Combatant[]) => hs.map((h) => [h.career, h.planDeCarriere]);

describe('le tour d’une compagnie de l’IA', () => {
  it('trois périodes : chaque tour récompense les membres, engage la recrue suivante par budget et plan, puis suit le plan', () => {
    const { g, journal, t0, membres, dernierTour } = ouvrir();
    g().avancerLeTemps(PERIODE);
    expect([fiches(membres()), dernierTour()]).toEqual([[['soldat', PLAN_A]], t0 + PERIODE]);
    const enduranceDeA = endurance(membres()[0]);
    g().avancerLeTemps(2 * PERIODE);
    const [a, b] = membres();
    expect(fiches(membres())).toEqual([['soldat', PLAN_A], ['chasseur', PLAN_B]]);
    expect([pxRecus(journal, a), pxRecus(journal, b)], 'A reçoit les récompenses des 2e et 3e tours, B celle du 3e').toEqual([2 * RECOMPENSE, RECOMPENSE]);
    expect([endurance(a) > enduranceDeA, endurance(b) > 0], 'chacun dépense ses PX par son plan').toEqual([true, true]);
    expect(dernierTour()).toBe(t0 + 3 * PERIODE);
  });

  it('la progression du jeu multiplie la récompense ; qui n’a pas de carrière n’en reçoit rien', () => {
    const { banc, g, journal, membres } = ouvrir();
    banc.setState({ reglageDuTour: { duree: 480, rencontre: 'rencontre', rencontres: 'jouees', progression: 3 } });
    g().avancerLeTemps(2 * PERIODE);
    const [a, b] = membres();
    expect([pxRecus(journal, a), pxRecus(journal, b)]).toEqual([3 * RECOMPENSE, 0]);
    banc.setState((s) => ecrireActeur(s, a.id, (h) => ({ ...h, career: undefined })));
    g().avancerLeTemps(PERIODE);
    expect([pxRecus(journal, a), pxRecus(journal, b)]).toEqual([3 * RECOMPENSE, 3 * RECOMPENSE]);
  });

  it('à l’effectif visé, elle n’engage plus personne de sa liste', () => {
    const { g, membres } = ouvrir(1, 1);
    g().avancerLeTemps(3 * PERIODE);
    expect(fiches(membres())).toEqual([['soldat', PLAN_A]]);
  });

  it('une période partielle reste due : le dernier tour avance de périodes entières', () => {
    const { g, t0, membres, dernierTour } = ouvrir();
    g().avancerLeTemps(PERIODE + PERIODE / 2);
    expect([membres().length, dernierTour()]).toEqual([1, t0 + PERIODE]);
    g().avancerLeTemps(PERIODE / 2);
    expect([membres().length, dernierTour()]).toEqual([2, t0 + 2 * PERIODE]);
  });

  it('l’étal ouvert diffère le tour, sa date gardée ; l’entretien suivant le rattrape', () => {
    const { banc } = ouvrirLeBancDuPlan(0, false);
    const g = banc.getState;
    banc.setState({ profilsDeCompagnie: { pillards: { ...PROFIL, recrues: [{ ...recrue('soldat', PLAN_A), plan: undefined }] } } });
    g().creerLaCompagnie('Bande', 'pillards');
    const id = g().compagnies[g().compagnies.length - 1].id;
    const t0 = g().gameTime;
    const lire = () => [effectifDeLaCompagnie(g(), id).length, compagnieParId(g(), id)?.pilotage?.dernierTour];
    g().ouvrirLaBoutique(ECHOPPE);
    g().avancerLHorloge(PERIODE);
    g().avancerLeTemps(PERIODE);
    expect([!!g().merchant, ...lire()]).toEqual([true, 0, t0]);
    g().fenetreFermer('marchand');
    g().avancerLeTemps(1);
    expect(lire()).toEqual([1, t0 + 2 * PERIODE]);
  });

  it('l’écran du lieu ouvert laisse la compagnie jouer son tour et suivre son plan (MyEdO/game#7989)', () => {
    const { banc, g, t0, membres, dernierTour } = ouvrir();
    banc.setState({ lieuOuvert: true });
    g().avancerLeTemps(2 * PERIODE);
    expect([fiches(membres()), dernierTour(), endurance(membres()[0]) > 0]).toEqual([[['soldat', PLAN_A], ['chasseur', PLAN_B]], t0 + 2 * PERIODE, true]);
  });

  it('une recrue dont la carrière n’est plus offerte depuis l’ouverture ne bloque pas la suivante', () => {
    const regle = { 'creation-chevaucheur-de-blaireau': true };
    const profil: ProfilDeCompagnie<Livre> = { ...PROFIL, effectif: 1, recrues: [{ ...recrue(OUVERTE_PAR_SA_REGLE, PLAN_A), espece: undefined, plan: undefined }, { ...recrue('chasseur', PLAN_B), plan: undefined }] };
    const banc = ouvrirLeBanc({ catalogue: catalogueDuBanc(regle), etat: { profilsDeCompagnie: { pillards: profil } } });
    const g = banc.getState;
    expect(refusDuProfil(profil, g().catalogue, null), 'admis à l’ouverture, sous sa règle').toBeNull();
    g().creerLaCompagnie('Bande', 'pillards');
    const id = g().compagnies[g().compagnies.length - 1].id;
    banc.recomposer(catalogueDuBanc());
    expect(refusDuProfil(profil, g().catalogue, null), 'la règle retirée en cours de partie').toEqual({ motif: 'aucuneEspece', carriere: { id: 'chevaucheur-de-blaireau' } });
    g().avancerLeTemps(PERIODE);
    expect(fiches(effectifDeLaCompagnie(g(), id))).toEqual([['chasseur', undefined]]);
  });

  it('deux parties de graines différentes engagent des recrues différentes pour la même compagnie au même tour', () => {
    const recrues = (graine: number) => {
      const { g, membres } = ouvrir(graine);
      g().avancerLeTemps(2 * PERIODE);
      return membres().map((h) => [h.label, h.characteristics]);
    };
    expect(recrues(1)).not.toEqual(recrues(987654));
  });

  it('la compagnie d’un jeu à livre engage une recrue de l’espèce et de la carrière de ce livre, sous le plan du livre', () => {
    const jeu: JeuOuvert<typeof LIVRE_D_UNE_RECRUE> = {
      ...JEU_DE_TEST, composition: { regles: {}, livre: LIVRE_D_UNE_RECRUE },
      profilsDeCompagnie: { pillards: { ...PROFIL, effectif: 1, recrues: [{
        carriere: CARRIERE_DE_LA_RECRUE, espece: ESPECE_DE_LA_RECRUE, plan: PLAN_DE_LA_RECRUE, budget: { px: 0, argent: { gold: 0, silver: 0, brass: 0 } },
      }] } },
    };
    const catalogue = composerLeJeu(jeu.composition);
    expect(refusDuProfil(jeu.profilsDeCompagnie.pillards, catalogue, null), 'admis sous le catalogue du jeu, livre compris').toBeNull();
    const banc = ouvrirLeBanc({ catalogue, etat: { profilsDeCompagnie: jeu.profilsDeCompagnie } });
    const g = banc.getState;
    g().creerLaCompagnie('Bande', 'pillards');
    const id = g().compagnies[g().compagnies.length - 1].id;
    g().avancerLeTemps(PERIODE);
    expect(effectifDeLaCompagnie(g(), id).map((h) => [h.species, h.career, h.planDeCarriere]))
      .toEqual([[ESPECE_DE_LA_RECRUE, CARRIERE_DE_LA_RECRUE, PLAN_DE_LA_RECRUE]]);
  });

  it('une recrue de l’IA est un PNJ : sans PX de création, Destin ni Résilience, sauf ces réserves à la recrue que son profil désigne PNJ importante (LDB 17 l.9)', () => {
    const banc = ouvrirLeBanc({ graine: 1, catalogue: CATALOGUE, etat: { profilsDeCompagnie: { pillards: { ...PROFIL, recrues: [PROFIL.recrues[0], { ...PROFIL.recrues[1], important: true }] } } } });
    const g = banc.getState;
    g().creerLaCompagnie('Bande', 'pillards');
    const id = g().compagnies[g().compagnies.length - 1].id;
    g().avancerLeTemps(PERIODE);
    const augmentations = effectifDeLaCompagnie(g(), id).map((h) => [h.xp, Object.values(h.charAdvances ?? {}).reduce((a, n) => a + n, 0)]);
    expect(augmentations, 'entrée au budget nul : les seules Augmentations de création, aucun PX').toEqual([[0, CAREER_CHAR_ADVANCES]]);
    g().avancerLeTemps(PERIODE);
    const [figurant, important] = effectifDeLaCompagnie(g(), id);
    expect([figurant.fate, figurant.resilience, figurant.important]).toEqual([0, 0, false]);
    expect([important.important, (important.fate ?? 0) > 0, (important.resilience ?? 0) > 0]).toEqual([true, true, true]);
  });

  it('une recrue qui entre à un niveau en porte la dotation, la monture comprise, et peut voyager en selle (LDB 08 l.1874 ; MyEdO/game#6407)', () => {
    const banc = ouvrirLeBanc({ catalogue: CATALOGUE, etat: { profilsDeCompagnie: { pillards: { ...PROFIL, effectif: 1, recrues: [{ carriere: 'patrouilleur-routier', niveau: 2 }] } } } });
    const g = banc.getState;
    g().creerLaCompagnie('Patrouille', 'pillards');
    const id = g().compagnies[g().compagnies.length - 1].id;
    g().avancerLeTemps(PERIODE);
    const [patrouilleur] = effectifDeLaCompagnie(g(), id);
    expect([patrouilleur.careerLevel, g().possessions.map((p) => [p.nature, p.ownerId])]).toEqual([2, [['bete', patrouilleur.id]]]);
    expect(partyFullyMounted([patrouilleur], g().possessions, g().catalogue)).toBe(true);
  });

  it('une recrue du bestiaire amène les bêtes que porte sa fiche : Brunner, Fiend et Paychest (DSLF 105 l.67 ; MyEdO/game#6407)', () => {
    const banc = ouvrirLeBanc({ catalogue: catalogueDuBanc(), etat: { profilsDeCompagnie: { pillards: { ...PROFIL, effectif: 1, recrues: [{ fiche: { ref: 'brunner' } }] } } } });
    const g = banc.getState;
    g().creerLaCompagnie('Limier', 'pillards');
    const id = g().compagnies[g().compagnies.length - 1].id;
    g().avancerLeTemps(PERIODE);
    const [brunner] = effectifDeLaCompagnie(g(), id);
    expect(g().possessions.map((p) => [p.nature === 'bete' && 'id' in p.ref && p.ref.id, p.ownerId])).toEqual([['cheval-de-guerre-leger', brunner.id], ['cheval-de-trait', brunner.id]]);
    expect(partyFullyMounted([brunner], g().possessions, g().catalogue)).toBe(true);
  });

  it('une recrue que son budget porte au-delà du premier niveau entre avec la richesse de ce niveau, ses dés manquants tirés avant (LDB 06 l.258-264 ; ZI 52 l.5-9)', () => {
    const profil: ProfilDeCompagnie<Livre> = { ...PROFIL, effectif: 1, recrues: [{ ...recrue('soldat', PLAN_A), plan: undefined, budget: { px: 1500, argent: { gold: 0, silver: 0, brass: 0 } } }] };
    const banc = ouvrirLeBanc({ catalogue: catalogueDuBanc(), etat: { profilsDeCompagnie: { pillards: profil } } });
    const g = banc.getState;
    const journal = journalDuBanc(banc);
    g().creerLaCompagnie('Bande', 'pillards');
    const id = g().compagnies[g().compagnies.length - 1].id;
    g().avancerLeTemps(PERIODE);
    const [h] = effectifDeLaCompagnie(g(), id);
    expect(h?.careerLevel).toBeGreaterThan(1);
    const { tier, standing } = statutTenu(h, g().catalogue);
    const { de, unite } = gainDeStatut(tier, standing);
    expect(de.n).toBeGreaterThan(gainDeStatut('argent', 1).de.n);
    const recus = journal.flatMap((e) => (e.sorte === 'fait' && e.fait.genre === 'argent' && e.fait.cible === h.id ? [e.fait.valeur] : []));
    expect(recus[0]).toBeGreaterThanOrEqual(toBrass(enPieces(unite, de.n)));
    expect(recus[0]).toBeLessThanOrEqual(toBrass(enPieces(unite, de.n * de.sides)));
  });

  it('un membre mort se remplace par une recrue de sa carrière', () => {
    const { banc, g, membres } = ouvrir();
    g().avancerLeTemps(2 * PERIODE);
    const [a] = membres();
    banc.setState((s) => ecrireActeur(s, a.id, (h) => ({ ...h, dead: true })));
    g().avancerLeTemps(PERIODE);
    expect(fiches(membres().filter((h) => !h.dead))).toEqual([['chasseur', PLAN_B], ['soldat', PLAN_A]]);
  });

  it('un profil à plusieurs renforts : en une période, elle remplace toutes ses pertes, sans dépasser son effectif', () => {
    const { banc, g, membres } = ouvrir(1, 3, 5, [...PROFIL.recrues, ...PROFIL.recrues]);
    g().avancerLeTemps(PERIODE);
    expect(fiches(membres()), 'trois places pour quatre recrues').toEqual([['soldat', PLAN_A], ['chasseur', PLAN_B], ['soldat', PLAN_A]]);
    for (const { id } of membres().slice(0, 2)) banc.setState((s) => ecrireActeur(s, id, (h) => ({ ...h, dead: true })));
    g().avancerLeTemps(PERIODE);
    expect(membres().filter((h) => h.dead), 'ses deux morts').toHaveLength(2);
    expect(membres().filter((h) => !h.dead), 'remplacés en une période').toHaveLength(3);
  });

  it.each([0, 1.5])('un profil à %s renfort est refusé', (renforts) => {
    expect(refusDuProfil({ ...PROFIL, renforts }, CATALOGUE, null)).toEqual({ motif: 'profilRenforts', renforts });
  });

  it.each([0, 1.5, 3])('un profil qui engage %s recrue au départ, pour un effectif de deux, est refusé', (depart) => {
    expect(refusDuProfil({ ...PROFIL, depart }, CATALOGUE, null)).toEqual({ motif: 'profilDepart', depart });
  });

  it('une compagnie que la mort a vidée ne recrute plus (MyEdO/game#5959)', () => {
    const { banc, g, membres } = ouvrir();
    g().avancerLeTemps(2 * PERIODE);
    for (const { id } of membres()) banc.setState((s) => ecrireActeur(s, id, (h) => ({ ...h, dead: true })));
    g().avancerLeTemps(2 * PERIODE);
    expect(membres().map((h) => [h.career, h.dead]), 'ses deux morts, aucune recrue').toEqual([['soldat', true], ['chasseur', true]]);
  });

  it('une compagnie de créatures : chaque tour récompense, suit le plan, loge et entretient ses fiches, et remplace un mort par sa fiche', () => {
    const [bete] = LIVRE_DE_LA_BETE['creatures.json']!;
    const SECONDE = idDeFixture('creature', 'seconde-bete');
    const catalogue = catalogueAvec({ ...LIVRE_DE_LA_BETE, 'creatures.json': [bete, { ...bete, id: SECONDE, label: 'Seconde bête' }] });
    const profil: ProfilDeCompagnie<Livre> = {
      effectif: 2, periode: 24 * 60, recompense: { bareme: 'seance/bonne' },
      recrues: [{ fiche: { ref: BETE_DE_FIXTURE } }, { fiche: { ref: SECONDE, parcours: { carrieres: { soldat: 1 } } } }],
    };
    expect(refusDuProfil(profil, catalogue, null)).toBeNull();
    expect(refusDuProfil({ ...profil, recrues: [{ fiche: { ref: 'bete-absente' } }] }, catalogue, null)).toEqual({ motif: 'ficheInconnue', id: 'bete-absente' });
    const banc = ouvrirLeBanc({ catalogue, etat: { profilsDeCompagnie: { betes: profil } } });
    const g = banc.getState;
    const journal = journalDuBanc(banc);
    g().creerLaCompagnie('Bande', 'betes');
    const id = g().compagnies[g().compagnies.length - 1].id;
    const membres = () => effectifDeLaCompagnie(g(), id);
    const vivants = () => membres().filter((h) => !h.dead).map((h) => [h.creatureId, h.career]);
    g().avancerLeTemps(3 * profil.periode);
    expect(vivants()).toEqual([[BETE_DE_FIXTURE, undefined], [SECONDE, 'soldat']]);
    const [a, b] = membres();
    expect([pxRecus(journal, a), pxRecus(journal, b)], 'chaque fiche reçoit les récompenses des tours qui la comptent').toEqual([2 * RECOMPENSE, RECOMPENSE]);
    expect([(a.xp ?? 0) < 2 * RECOMPENSE, (b.xp ?? 0) < RECOMPENSE], 'chaque fiche dépense ses PX, sans carrière au double (LDB 07 l.91 ; CRB 018 l.69), celle du parcours par son plan').toEqual([true, true]);
    banc.setState((s) => ecrireActeur(s, a.id, (h) => ({ ...h, dead: true })));
    g().avancerLeTemps(2 * profil.periode);
    expect(vivants()).toEqual([[SECONDE, 'soldat'], [BETE_DE_FIXTURE, undefined]]);
  });

  it('une compagnie menée par un champion : ses gabarits distinguent la recrue de la même créature, mort il se remplace par un champion, refusé à qui l’exclut (CRB 113 ; MyEdO/game#7495)', () => {
    const [bete] = LIVRE_DE_LA_BETE['creatures.json']!;
    const EXCLUE = idDeFixture('creature', 'bete-exclue');
    const CHAMPION = 'champion-de-test';
    const catalogue = catalogueAvec({
      ...LIVRE_DE_LA_BETE, 'creatures.json': [bete, { ...bete, id: EXCLUE, label: 'Bête exclue' }],
      'creatureTemplates.json': [{ id: CHAMPION, type: 'creatureTemplates', label: 'Champion', source: { book: 'core-rulebook-5e', page: 353 }, characteristics: { force: 20 }, exclut: [EXCLUE] }],
    } as never); // ids de fixture hors de l'index des ids (`catalogueAvec`)
    const gabarits = [{ id: CHAMPION }] as never;
    const profil: ProfilDeCompagnie<Livre> = { effectif: 2, periode: PERIODE, recompense: { bareme: 'seance/bonne' }, recrues: [{ fiche: { ref: BETE_DE_FIXTURE, gabarits } }, { fiche: { ref: BETE_DE_FIXTURE } }] };
    expect(refusDuProfil(profil, catalogue, null)).toBeNull();
    expect(refusDuProfil({ ...profil, recrues: [{ fiche: { ref: EXCLUE, gabarits } }] }, catalogue, null)).toMatchObject({ motif: 'gabaritsRefuses', id: EXCLUE });
    const banc = ouvrirLeBanc({ catalogue, etat: { profilsDeCompagnie: { betes: profil } } });
    const g = banc.getState;
    g().creerLaCompagnie('Bande', 'betes');
    const id = g().compagnies[g().compagnies.length - 1].id;
    const vivants = () => effectifDeLaCompagnie(g(), id).filter((h) => !h.dead);
    const forces = () => vivants().map((h) => h.characteristics.force);
    g().avancerLeTemps(3 * PERIODE);
    const [champion, simple] = forces();
    expect(champion).toBe(simple + 20);
    banc.setState((s) => ecrireActeur(s, vivants()[0].id, (h) => ({ ...h, dead: true })));
    g().avancerLeTemps(2 * PERIODE);
    expect(forces()).toEqual([simple, champion]);
  });

  it('une fiche du parcours entre avec la richesse du Statut de sa carrière actuelle ; une fiche sans parcours, sans richesse (LDB 06 l.258, MyEdO/game#6083)', () => {
    const catalogue = catalogueAvec(LIVRE_DE_LA_BETE);
    const { tier, standing } = statutTenu({ career: 'soldat', careerLevel: 2 }, catalogue);
    const { de, unite } = gainDeStatut(tier, standing);
    expect(richesseDeLEngagement({ fiche: { ref: BETE_DE_FIXTURE } }, catalogue)).toEqual(enPieces('brass', 0));
    expect(richesseDeLEngagement({ fiche: { ref: BETE_DE_FIXTURE, parcours: { carrieres: { chasseur: 1, soldat: 2 } } } }, catalogue)).toEqual({ monnaie: unite, count: { roll: de } });
  });
});
