/**
 * Dépôts, Revenus et ouvrages de l'interlude, des données (#4574, #6846) : sur le flux réel, un dépôt posé est le fait
 * d'argent débité puis le fait `depot` du montant déposé, les Revenus d'une semaine l'entrée `differe` de leur argent, versé
 * à la clôture, et un ouvrage engagé l'argent des matériaux puis le fait `ouvrage` ; aucune ligne rédigée par le noyau hormis
 * l'Événement de la période.
 * LDB 23 l.76, l.164-172, l.191 ; CRB 048 l.59, l.64
 */
import { describe, it, expect } from 'vitest';
import { capterLesEntrees, ouvrirLeBanc, type Banc } from './banc.testkit';
import { catalogueAvec, sourceDuCoeur } from '../data/catalogueAvec.testkit';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { withBourseMoney } from '../engine/bourse';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { entreeDeFait } from '../engine/faits';
import { nomDe } from '../engine/nom';
import { ligneDeTexte } from '../engine/journal';
import { t } from '../i18n';
import { tirerSansEffet, pratiquer } from './interlude.testkit';
import { jouerLOpDIntermede } from './opsDIntermede';
import { drFixe, verdictFixe } from '../engine/tests.testkit';
import type { Combatant } from '../engine/types';

/** Une carrière de fixture d'un Niveau, au Statut Bronze 2, une Activité de Revenus et une d'Artisanat de fixture, et
 *  l'ouvrage de fixture qu'elle fabrique. */
const CARRIERE = 'carriere-des-revenus-de-fixture';
const REVENUS = 'revenus-de-fixture';
const ARTISANAT = 'artisanat-de-fixture';
const OUVRAGE = 'ouvrage-de-fixture-6846';
const CATALOGUE = catalogueAvec({
  'careers.json': [{ id: CARRIERE, type: 'careers', label: 'Carrière de fixture', desc: 'Carrière de fixture.', class: { id: 'citadins' }, source: sourceDuCoeur('4e') }],
  'careerLevels.json': [{
    id: `${CARRIERE}-1`, type: 'careerLevels', label: 'Niveau 1', source: sourceDuCoeur('4e'), career: { id: CARRIERE }, level: 1,
    skills: [{ id: 'ragot' }], talents: [], characteristics: ['sociabilite'], status: { tier: 'bronze', standing: 2 }, trappings: [], gain: { id: 'ragot' },
  }],
  'activities.json': [{
    id: REVENUS, type: 'activities', label: 'Revenus de fixture', icon: 'ressource/bourse', contexts: ['interlude'], source: sourceDuCoeur('4e'),
    difficulty: 'accessible', resolver: 'income', desc: 'Activité de fixture.',
  }, {
    id: ARTISANAT, type: 'activities', label: 'Artisanat de fixture', icon: 'ressource/bourse', contexts: ['interlude'], source: sourceDuCoeur('4e'),
    tests: [{ skill: { id: 'metier' }, difficulty: 'intermediaire' }], resolver: 'craftExtended', desc: 'Activité de fixture.',
  }],
  'trappings.json': [{
    id: OUVRAGE, type: 'trappings', label: 'Ouvrage de fixture', accord: 'masculin', categorie: 'trapping', subType: null,
    availability: 'commune', qualities: [], price: { gold: 0, silver: 0, brass: 8 }, source: sourceDuCoeur('4e'),
  }],
} as never);

const sur = (h: Combatant) => ({ cible: h.id, camp: 'groupe' } as const);

/** Le banc d'un interlude d'une semaine ouvert, son tirage posé sans effet, sur le héros de la carrière de fixture, 10 CO
 *  en bourse, ses Activités et ses modificateurs de période remis à zéro. */
function interlude(): { banc: Banc; h: Combatant } {
  const h0 = withBourseMoney(combattantDeTest({
    id: 'h1', label: 'Hardi', kind: 'heros', career: CARRIERE, careerLevel: 1, skills: [{ id: 'metier', spec: 'forgeron', characteristic: 'dexterite', advances: 10 }, { id: 'ragot', characteristic: 'sociabilite', advances: 0 }],
  }), { gold: 10, silver: 0, brass: 0 }, idsDeTest);
  const banc = ouvrirLeBanc({ catalogue: CATALOGUE, graine: 7, desFixes: false, etat: { party: [h0], screen: 'interlude' } });
  banc.actions.ouvrirLInterlude(1);
  tirerSansEffet(banc.getState);
  const itl = banc.getState().interlude!;
  banc.setState({ interlude: { ...itl, modificateurs: undefined, perHero: { ...itl.perHero, [h0.id]: { ...itl.perHero[h0.id], modificateurs: undefined, left: 3 } } } });
  return { banc, h: banc.getState().party[0] };
}

describe('C16 — un dépôt posé : l’argent débité, puis le dépôt du montant déposé (LDB 23 l.170 ; LDB 22)', () => {
  /** MUTATION : `montant: amount` (le débité) au lieu de `deposited` dans `bankDeposit` (`noyau/interludeFlow.ts`) — rouge. */
  it('+10 % sur l’argent placé, 1000 sous planqués : l’Événement, −1000 sous, puis une planque de 1100 sous', () => {
    const { banc, h } = interlude();
    jouerLOpDIntermede(banc.getState, banc.setState, { op: 'depotsDIntermede', pct: 10 }, [h.id]);
    const journal = capterLesEntrees(banc);
    banc.actions.deposerALaBanque(h.id, 'planque', 1000);
    const src = { libelle: t('if.deBancaireTitre') };
    expect(journal).toEqual([
      ligneDeTexte(t('if.eventBankPct', { pct: 10, event: t('if.eventGeneric') })),
      entreeDeFait(h, { genre: 'argent', ...sur(h), valeur: -1000 }, src),
      entreeDeFait(h, { genre: 'depot', ...sur(h), depot: 'planque', montant: 1100, valeur: 1 }, src),
    ]);
  });
});

describe('C17 — les Revenus d’une semaine : leur argent, différé à la clôture (LDB 23 l.191)', () => {
  /** MUTATION : `echeance: 'prochainInterlude'` posée par `gagnerLesRevenus` (`noyau/interludeFlow.ts`) — rouge. */
  it('Revenus réussis, sans Événement ni Standing perdu : le journal de la rangée est EXACTEMENT l’argent différé', () => {
    const { banc, h } = interlude();
    const avant = banc.getState().interlude!.perHero[h.id].revenueBrass;
    pratiquer(banc.getState, h.id, REVENUS);
    banc.actions.jetLancer('activite');
    banc.setState({ pendingActivity: { ...banc.getState().pendingActivity!, roll: 1, success: verdictFixe(true), sl: drFixe(2) } });
    const journal = capterLesEntrees(banc);
    banc.actions.jetValider('activite');
    const revenus = banc.getState().interlude!.perHero[h.id].revenueBrass - avant;
    expect(revenus, 'témoin : les Revenus sont crédités au différé').toBeGreaterThan(0);
    expect(journal).toEqual([{ sorte: 'differe', echeance: 'cloture', fait: { genre: 'argent', ...sur(h), valeur: revenus }, nom: nomDe(h) }]);
  });
});

describe('un ouvrage engagé : les matériaux débités, puis l’ouvrage installé (LDB 23 l.76)', () => {
  /** MUTATION : `metier` omis du fait par `journaliserLOuvrage` (`noyau/interludeFlow.ts`) — rouge. */
  it('l’ouvrage de fixture à 8 sous : −2 sous de matériaux, puis l’ouvrage à sa cible de DR, au Métier du héros, sous l’Artisanat', () => {
    const { banc, h } = interlude();
    const journal = capterLesEntrees(banc);
    pratiquer(banc.getState, h.id, ARTISANAT, { ouvrage: OUVRAGE });
    const dr = banc.getState().party[0].craft!.drTarget;
    const src = { entite: { kind: 'activite', id: ARTISANAT } } as const;
    expect(journal).toEqual([
      entreeDeFait(h, { genre: 'argent', ...sur(h), valeur: -2 }, src),
      entreeDeFait(h, { genre: 'ouvrage', ...sur(h), ouvrage: { id: OUVRAGE }, etape: 'engage', valeur: 1, dr, metier: { id: 'metier', spec: 'forgeron' } }, src),
    ]);
  });
});
