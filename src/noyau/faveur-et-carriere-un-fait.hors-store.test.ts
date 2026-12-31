/**
 * Faveurs et carrière, des données (#4574, #6952) : sur le flux réel, chaque issue d'une Faveur est l'entrée `faveur`, le
 * Niveau de carrière qu'une rupture, l'absence de Revenus ou les devoirs du rang coûtent est le fait `niveauDeCarriere`,
 * et le Standing perdu aux devoirs du rang le fait `standing` à sa raison ; aucune ligne rédigée par le noyau.
 * LDB 23 l.33, l.137-149 ; CRB 048 l.19-25, l.206
 */
import { describe, it, expect } from 'vitest';
import { capterLesEntrees, ouvrirLeBanc, type Banc } from './banc.testkit';
import { catalogueDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { catalogueAvec, sourceDuCoeur } from '../data/catalogueAvec.testkit';
import { blessuresDeBase, combattantDeTest } from '../engine/combattantDeTest.testkit';
import { entreeDeFait, type FaitApplique } from '../engine/faits';
import { nomDe } from '../engine/nom';
import { avanceEtapeCascade, avanceJusquAuGenre } from './cascade.testkit';
import { tirerSansEffet } from './interlude.testkit';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { avecLaPosition } from './compagnies';
import { fixtureText } from '../i18n/fixtureText';
import type { Combatant } from '../engine/types';
import type { EntreeDuJournal } from '../engine/journal';
import { dePoseDe } from '../engine/journal.testkit';

/** Une carrière de fixture d'un Niveau, au Statut Argent 2. */
const ARGENTIER = 'argentier-de-fixture';

/** La carrière de fixture, et la règle maison de la rumeur déclarée par la suite, réglée sur `active`. LDB 23 l.139 */
const catalogueDeLaRumeur = (active: boolean) => catalogueDeTest({
  'reglesOptionnelles.json': [{
    type: 'reglesOptionnelles', id: 'faveur-rumeur-se-repand', label: 'Rumeur de fixture', citation: 'LDB 23 l.139', group: 'Activités', kind: 'flag', default: true,
  }],
  'careers.json': [{ id: ARGENTIER, type: 'careers', label: 'Argentier de fixture', desc: 'Carrière de fixture.', class: { id: 'citadins' }, source: sourceDuCoeur('5e') }],
  'careerLevels.json': [{
    id: `${ARGENTIER}-1`, type: 'careerLevels', label: 'Niveau 1', source: sourceDuCoeur('5e'), carriere: { id: ARGENTIER }, niveau: 1,
    skills: [], talents: [], characteristics: ['sociabilite'], statut: { tier: 'argent', standing: 2 }, trappings: [],
  }],
  regles: { 'faveur-rumeur-se-repand': active },
} as never);

const CREANCIER = fixtureText('Créancier de fixture');
const sur = (h: Combatant) => ({ cible: h.id, camp: 'groupe' } as const);
const E = (h: Combatant, f: FaitApplique): EntreeDuJournal => entreeDeFait(h, f);

/** Le banc du héros `h`, sous la règle de la rumeur `rumeur`, une Faveur majeure due au créancier de fixture. */
function avecUneFaveur(h: Combatant, rumeur = true): { banc: Banc; contractee: EntreeDuJournal[]; favorId: string } {
  const banc = ouvrirLeBanc({ catalogue: catalogueDeLaRumeur(rumeur), etat: { party: [h], favors: [] } });
  const contractee = capterLesEntrees(banc);
  banc.actions.accorderLaFaveur(h.id, 'majeure', CREANCIER, 'Un service de fixture', 'due');
  return { banc, contractee: [...contractee], favorId: banc.getState().favors[0].id };
}

/** Les entrées qu'écrit la rupture de la Faveur `favorId` du héros `h`. */
function rompre(banc: Banc, h: Combatant, favorId: string): EntreeDuJournal[] {
  const journal = capterLesEntrees(banc);
  banc.actions.rompreLaFaveur(h.id, favorId);
  return journal;
}

describe('Faveur rompue (LDB 23 l.139 ; CRB 048 l.206) : la rupture, puis le Niveau de carrière perdu', () => {
  const rompue = (h: Combatant) => ({ sorte: 'faveur', issue: 'rompue', nom: nomDe(h), niveau: 'majeure', owedTo: CREANCIER } as const);

  /** MUTATION : `raison: 'sansRevenus'` posée par `breakFavor` (`noyau/favorFlow.ts`) — rouge. */
  it('C14 — Niveau 3, la rumeur se répand : la Faveur rompue, puis le Niveau 2 au parjure', () => {
    const h = combattantDeTest({ id: 'h1', label: 'Hardi', camp: 'groupe', careerLevel: 3 });
    const { banc, contractee, favorId } = avecUneFaveur(h);
    expect(contractee).toEqual([{ sorte: 'faveur', issue: 'contractee', nom: nomDe(h), niveau: 'majeure', owedTo: CREANCIER }]);
    expect(rompre(banc, h, favorId)).toEqual([
      rompue(h),
      E(h, { genre: 'niveauDeCarriere', ...sur(h), valeur: -1, niveau: 2, raison: 'parjure' }),
    ]);
  });

  it('la rumeur tue (règle maison désactivée), ou le Niveau déjà à 0 : la seule rupture', () => {
    const tue = combattantDeTest({ id: 'h1', label: 'Hardi', camp: 'groupe', careerLevel: 3 });
    const silence = avecUneFaveur(tue, false);
    expect(rompre(silence.banc, tue, silence.favorId)).toEqual([rompue(tue)]);
    const auPlancher = combattantDeTest({ id: 'h1', label: 'Hardi', camp: 'groupe', careerLevel: 0 });
    const plancher = avecUneFaveur(auPlancher);
    expect(rompre(plancher.banc, auPlancher, plancher.favorId)).toEqual([rompue(auPlancher)]);
  });

  it('modèle 5e, Argentier d’Argent 2 : la rupture coûte un Échelon et dit le Statut où elle ramène, sans Niveau perdu', () => {
    const h = combattantDeTest({ id: 'h1', label: 'Hardi', camp: 'groupe', progression: '5e', career: ARGENTIER, careerLevel: 1 });
    const { banc, favorId } = avecUneFaveur(h);
    expect(rompre(banc, h, favorId)).toEqual([{ ...rompue(h), statut: { tier: 'bronze', standing: 2 } }]);
  });
});

describe('À l’interlude : la Faveur avancée puis acquittée, et le Niveau de carrière que coûtent les devoirs du rang (LDB 23 l.33, l.145-147 ; CRB 048 l.19-25)', () => {
  const CARRIERE = 'carriere-du-rang-de-fixture';
  const CATALOGUE = catalogueAvec({
    'careers.json': [{ id: CARRIERE, type: 'careers', label: 'Carrière du rang de fixture', desc: 'Carrière de fixture.', class: { id: 'citadins' }, source: sourceDuCoeur('5e') }],
    'careerLevels.json': [1, 2, 3].map((level) => ({
      id: `${CARRIERE}-${level}`, type: 'careerLevels', label: `Niveau ${level}`, source: sourceDuCoeur('5e'), carriere: { id: CARRIERE }, niveau: level,
      skills: [{ id: 'ragot' }], talents: [], characteristics: ['sociabilite'], statut: { tier: 'bronze', standing: 2 }, trappings: [],
      ...(level === 1 ? { gain: { id: 'ragot' } } : {}),
    })),
  } as never);
  const ICI = lieuDeTest('ville-du-rang');

  /** Le héros au dernier Niveau, le 3e, de la carrière de fixture (Bronze 2), de la progression `progression`. */
  const auDernierNiveau = (progression?: '5e') => combattantDeTest({
    id: 'h1', label: 'Hardi', camp: 'groupe', career: CARRIERE, careerLevel: 3, skills: [{ id: 'ragot', advances: 0, characteristic: 'sociabilite' }], ...(progression ? { progression } : {}),
  });

  /** Le banc du héros `h`, le groupe à la ville de fixture. */
  function aLaVille(h: Combatant): Banc {
    const banc = ouvrirLeBanc({ catalogue: CATALOGUE, graine: 3, desFixes: true, etat: { party: [h], favors: [] } });
    banc.setState((s) => ({
      worldMap: { id: 'w', label: 'W', routes: [], places: [{ id: ICI, label: 'Ville', pos: { x: 0, y: 0 }, scene: { id: ICI } }] },
      ...avecLaPosition(s, { lieu: ICI }),
      screen: 'interlude',
    }));
    return banc;
  }

  /** Un interlude d'une semaine ouvert, ses dés d'Événement posés sans effet. */
  function ouvrir(banc: Banc): void {
    banc.actions.ouvrirLInterlude(1);
    tirerSansEffet(banc.getState);
  }

  /** Les entrées qu'écrit le geste. */
  function journalDe(banc: Banc, geste: () => void): EntreeDuJournal[] {
    const journal = capterLesEntrees(banc);
    geste();
    return journal;
  }

  /** L'Activité prise par `h` pour acquitter sa Faveur. */
  const pris = (h: Combatant): EntreeDuJournal => ({ sorte: 'geste', acteur: { id: h.id, nom: nomDe(h) }, geste: { verbe: 'accepterLOffre', offre: fixtureText('Faites-moi une faveur !') } });

  it('Majeure : la 1re Activité l’avance à 1 sur 2, la 2e l’acquitte', () => {
    const h = auDernierNiveau();
    const banc = aLaVille(h);
    banc.actions.accorderLaFaveur(h.id, 'majeure', CREANCIER, 'Un service de fixture', 'due');
    const favorId = banc.getState().favors[0].id;
    const faveur = { sorte: 'faveur', nom: nomDe(h), niveau: 'majeure', owedTo: CREANCIER } as const;
    ouvrir(banc);
    expect(journalDe(banc, () => banc.actions.solderLaFaveur(h.id, favorId))).toEqual([pris(h), { ...faveur, issue: 'avancee', progress: 1, required: 2 }]);
    banc.actions.fenetreValider('interlude');
    ouvrir(banc);
    expect(journalDe(banc, () => banc.actions.solderLaFaveur(h.id, favorId))).toEqual([pris(h), { ...faveur, issue: 'acquittee' }]);
  });

  /** MUTATION : `raison: 'chargesDuPouvoir'` posée à la rétrogradation de `cloreLInterlude` (`noyau/interlude/cloture.ts`) — rouge. */
  it('4e, sans Revenus au 3e Niveau : le Niveau 2, faute de Revenus', () => {
    const h = auDernierNiveau();
    const banc = aLaVille(h);
    ouvrir(banc);
    const journal = journalDe(banc, () => banc.actions.fenetreValider('interlude'));
    expect(journal.filter((e) => e.sorte === 'fait' && e.fait.genre === 'niveauDeCarriere'))
      .toEqual([E(h, { genre: 'niveauDeCarriere', ...sur(h), valeur: -1, niveau: 2, raison: 'sansRevenus' })]);
  });

  /** Le Test de gain du héros 5e, l'interlude clos sans Revenus, raté ; rend les entrées qu'écrit son issue, la pose du
   *  dé comprise. */
  function rater(banc: Banc): EntreeDuJournal[] {
    ouvrir(banc);
    banc.actions.fenetreValider('interlude');
    avanceJusquAuGenre(banc.getState, 'chargesDuPouvoir'); // la Faim des nuits sans vivres se joue d'abord
    return journalDe(banc, () => avanceEtapeCascade(banc.getState, () => 100));
  }

  /** MUTATION : `raison: 'revenus'` posée au Standing par `appliquerLesChargesDuPouvoir` (`noyau/interlude/cloture.ts`) — rouge. */
  it('C15 — 5e, Standing 2 raté : le Standing perdu à sa raison ; Standing 1 raté : le Niveau de carrière à la sienne', () => {
    // Sans vivres, le héros survit à la Faim des deux semaines. LDB 18 l.15
    const h = { ...auDernierNiveau('5e'), wounds: blessuresDeBase(200) };
    const banc = aLaVille(h);
    const pose = dePoseDe(nomDe(h), 100);
    expect(rater(banc)).toEqual([pose, E(h, { genre: 'standing', ...sur(h), valeur: -1, raison: 'chargesDuPouvoir', statut: { tier: 'bronze', standing: 1 } })]);
    expect(rater(banc)).toEqual([pose, E(h, { genre: 'niveauDeCarriere', ...sur(h), valeur: -1, raison: 'chargesDuPouvoir', niveau: 2 })]);
  });
});
