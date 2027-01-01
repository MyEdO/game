/**
 * Dépôts, Revenus et ouvrages de l'interlude, des données (#4574, #6846) : sur le flux réel, un dépôt posé est le fait
 * d'argent débité puis le fait `depot` du montant déposé, les Revenus d'une semaine l'entrée `differe` de leur argent, versé
 * à la clôture, et un ouvrage engagé l'argent des matériaux puis le fait `ouvrage` ; l'Événement de la période se désigne
 * sous sa règle, et aucune ligne n'est rédigée par le noyau.
 * LDB 23 l.74, l.162-170, l.189 ; CRB 048 l.59, l.64
 */
import { describe, it, expect } from 'vitest';
import { resolution } from '../engine/resolution.testkit';
import { capterLesEntrees, ouvrirLeBanc, type Banc } from './banc.testkit';
import { catalogueAvec, sourceDuCoeur } from '../data/catalogueAvec.testkit';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { bourseOf, withBourseMoney } from '../engine/bourse';
import { toBrass } from '../engine/money';
import { placeDuHeros } from './compagnies';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { entreeDeFait } from '../engine/faits';
import { nomDe } from '../engine/nom';
import { entreeDeDonnee } from '../engine/journal';
import { RULE_REF } from '../engine/ruleRefs';
import { redigerLEntree } from '../hote/journal';
import { t } from '../i18n';
import { outiller, tirerSansEffet, pratiquer, ouvrageDe, issueDActivite, idDeLActivite } from './interlude.testkit';
import { avanceEtapeCascade, draineCascade, tomberLesDes } from './cascade.testkit';
import { jouerLOpDIntermede } from './opsDIntermede';
import { drFixe, verdictFixe } from '../engine/tests.testkit';
import type { Combatant } from '../engine/types';
import { sourceDeRangee } from '../engine/types';

/** Une carrière de fixture d'un Niveau, au Statut Bronze 2, une Activité de Revenus et une d'Artisanat de fixture, et
 *  l'ouvrage de fixture qu'elle fabrique. */
const CARRIERE = 'carriere-des-revenus-de-fixture';
const REVENUS = 'revenus-de-fixture';
const ARTISANAT = 'artisanat-de-fixture';
const OUVRAGE = 'ouvrage-de-fixture-6846';
/** Une rangée d'intermède de fixture, dans une table qui ne remplace jamais celle du héros. */
const FASTE = 'faste-fixture';
const R = RULE_REF['evenements-d-intermede'];
const AJOUTS = {
  'careers.json': [{ id: CARRIERE, type: 'careers', label: 'Carrière de fixture', desc: 'Carrière de fixture.', class: { id: 'citadins' }, source: sourceDuCoeur('4e') }],
  'careerLevels.json': [{
    id: `${CARRIERE}-1`, type: 'careerLevels', label: 'Niveau 1', source: sourceDuCoeur('4e'), carriere: { id: CARRIERE }, niveau: 1,
    skills: [{ id: 'ragot' }], talents: [], characteristics: ['sociabilite'], statut: { tier: 'bronze', standing: 2 }, trappings: [], gain: { id: 'ragot' },
  }],
  'activities.json': [{
    id: REVENUS, type: 'activities', label: 'Revenus de fixture', icon: 'ressource/bourse', contexts: ['interlude'], source: sourceDuCoeur('4e'),
    temps: { activites: 1 }, desc: 'Activité de fixture.',
    flow: { kind: 'test', test: { aComposer: 'gain', difficulty: 'accessible' }, reussite: { kind: 'effet', effet: { type: 'revenus', pct: 100 } }, echec: { kind: 'effet', effet: { type: 'revenus', pct: 50 } } },
  }, {
    id: ARTISANAT, type: 'activities', label: 'Artisanat de fixture', icon: 'ressource/bourse', contexts: ['interlude'], source: sourceDuCoeur('4e'),
    resolution: resolution({ skill: { id: 'metier' }, difficulty: 'intermediaire' }), ouvrage: { cote: 'bareme' }, desc: 'Activité de fixture.',
  }],
  'trappings.json': [{
    id: OUVRAGE, type: 'trappings', label: 'Ouvrage de fixture', accord: 'masculin', categorie: 'trapping', subType: null,
    availability: 'commune', qualities: [], price: { gold: 0, silver: 0, brass: 8 }, source: sourceDuCoeur('4e'),
  }],
  'tables.json': [{
    id: 'table-faste-fixture', type: 'tables', kind: 'tiree', label: 'Table faste de fixture', source: sourceDuCoeur('4e'), die: { n: 1, sides: 1 },
    remplace: { tables: ['tableau-des-evenements'], when: { kind: 'flag', expr: 'jamais-de-fixture' } },
    entries: [{ id: FASTE, min: 1, max: 1, label: 'Faste de fixture', ops: [{ op: 'revenusDIntermede', pct: 10 }] }],
  }],
};
const CATALOGUE = catalogueAvec(AJOUTS as never);

const sur = (h: Combatant) => ({ cible: h.id, camp: 'groupe' } as const);

/** Le banc d'un interlude d'une semaine ouvert, son tirage posé sans effet, sur le héros de la carrière de fixture, 10 CO
 *  en bourse, et les `compagnons` engagés avec lui, ses Activités et ses modificateurs de période remis à zéro. */
function interlude(compagnons: Combatant[] = []): { banc: Banc; h: Combatant } {
  const h0 = withBourseMoney(combattantDeTest({
    id: 'h1', label: 'Hardi', camp: 'groupe', career: CARRIERE, careerLevel: 1, skills: [{ id: 'metier', spec: 'forgeron', characteristic: 'dexterite', advances: 10 }, { id: 'ragot', characteristic: 'sociabilite', advances: 0 }],
  }), { gold: 10, silver: 0, brass: 0 }, idsDeTest);
  const banc = ouvrirLeBanc({ catalogue: CATALOGUE, graine: 7, desFixes: false, etat: { party: [outiller(h0), ...compagnons], screen: 'interlude' } });
  banc.actions.ouvrirLInterlude(1);
  tirerSansEffet(banc.getState);
  const itl = banc.getState().interlude!;
  banc.setState({ interlude: { ...itl, modificateurs: undefined, perHero: { ...itl.perHero, [h0.id]: { ...itl.perHero[h0.id], modificateurs: undefined, left: 3 } } } });
  return { banc, h: banc.getState().party[0] };
}

describe('C10 — l’Événement tiré pour un héros se désigne par sa rangée et le nom du héros (LDB 22 l.5)', () => {
  /** MUTATION : `nom` du héros suivant dans `finishInterludeEvent` (`noyau/interlude/suites.ts`) — rouge. */
  it('une rangée sans conséquence : son entrée seule', () => {
    const VIEIL_AMI = 'vieil-ami-fixture';
    const catalogue = catalogueAvec({
      ...AJOUTS,
      'tables.json': [...AJOUTS['tables.json'], {
        id: 'table-vieil-ami-fixture', type: 'tables', kind: 'tiree', label: 'Table du vieil ami de fixture', source: sourceDuCoeur('4e'), die: { n: 1, sides: 1 },
        stake: { key: { dataset: 'combat', kind: 'interlude-evenement' } },
        remplace: { tables: ['tableau-des-evenements'], when: { kind: 'always' } },
        entries: [{ id: VIEIL_AMI, min: 1, max: 1, label: 'Vieil ami de fixture', ops: [] }],
      }],
    } as never);
    const h0 = combattantDeTest({ id: 'h1', label: 'Hardi', camp: 'groupe', career: CARRIERE, careerLevel: 1 });
    const banc = ouvrirLeBanc({ catalogue, graine: 7, desFixes: false, etat: { party: [h0], screen: 'interlude' } });
    banc.actions.ouvrirLInterlude(1);
    const journal = capterLesEntrees(banc);
    draineCascade(banc.getState);
    expect(journal, 'la rangée du héros, puis le dénouement de groupe').toEqual([
      entreeDeDonnee({ category: 'effectTableRows', id: VIEIL_AMI }, { nature: 'evenementDuHeros', nom: nomDe(h0), heros: h0.id }),
      expect.objectContaining({ sorte: 'sansObjet', raison: { motif: 'bourseIntacte' } }),
    ]);
  });
});

describe('C16 — un dépôt posé : l’argent débité, puis le dépôt du montant déposé (LDB 23 l.168 ; LDB 22)', () => {
  /** MUTATION : `montant: amount` (le débité) au lieu de `deposited` dans `bankDeposit` (`noyau/interlude/banque.ts`) — rouge. */
  it('+10 % sur l’argent placé, 1000 sous planqués : l’Événement, −1000 sous, puis une planque de 1100 sous', () => {
    const { banc, h } = interlude();
    jouerLOpDIntermede(banc.getState, banc.setState, { op: 'depotsDIntermede', pct: 10 }, [h.id]);
    const journal = capterLesEntrees(banc);
    banc.actions.deposerALaBanque(h.id, 'planque', 1000);
    const src = { libelle: t('if.deBancaireTitre') };
    expect(journal).toEqual([
      entreeDeDonnee(R, { nature: 'modDeLaPeriode', sur: 'depots', pct: 10 }),
      entreeDeFait(h, { genre: 'argent', ...sur(h), valeur: -1000 }, src),
      entreeDeFait(h, { genre: 'depot', ...sur(h), depot: 'planque', montant: 1100, valeur: 1 }, src),
    ]);
    expect(redigerLEntree(journal[0]!)).toBe(t('if.eventBankPct', { pct: 10, event: t('if.eventGeneric') }));
  });
});

describe('#7101 — le dépôt d’un héros passé en réserve lui revient (LDB 23 l.166-170)', () => {
  /** Hardi planque 1000 sous, puis passe à la réserve, son compagnon resté engagé. */
  function planqueDUnReserviste(): Banc {
    const { banc, h } = interlude([combattantDeTest({ id: 'h2', label: 'Compagnon', camp: 'groupe' })]);
    banc.actions.deposerALaBanque(h.id, 'planque', 1000);
    banc.getState().mettreEnReserve(h.id);
    return banc;
  }
  /** Retire la seule planque, son d100 posé à `de` ; rend la place du déposant, ce que gagne sa bourse et ce qui reste en banque. */
  function retirer(banc: Banc, de: number): [string | undefined, number, number] {
    const deposant = () => placeDuHeros(banc.getState(), 'h1')!;
    const avant = toBrass(bourseOf(deposant().heros));
    banc.actions.retirerDeLaBanque(banc.getState().bank[0]!.uid);
    avanceEtapeCascade(banc.getState, () => de);
    return [deposant().ou, toBrass(bourseOf(deposant().heros)) - avant, banc.getState().bank.length];
  }

  /** MUTATION : `herosDeLInterlude(get()).find` au lieu de `membreParId` dans `solderLeDepot` (`noyau/interlude/banque.ts`) — rouge. */
  it('passé en réserve pendant l’interlude : sa planque entière va à sa bourse, que la clôture ne lui rendrait pas', () => {
    expect(retirer(planqueDUnReserviste(), 100)).toEqual(['reserve', 1000, 0]);
  });

  it('à l’interlude suivant, dont il n’est pas : rendue de même, ou perdue sur son dé', () => {
    const suivant = () => {
      const banc = planqueDUnReserviste();
      banc.actions.fenetreValider('interlude');
      draineCascade(banc.getState);
      banc.actions.ouvrirLInterlude(1);
      tirerSansEffet(banc.getState);
      expect(Object.keys(banc.getState().interlude!.perHero), 'témoin : le réserviste n’en est pas').toEqual(['h2']);
      return banc;
    };
    expect([retirer(suivant(), 100), retirer(suivant(), 1)]).toEqual([['reserve', 1000, 0], ['reserve', 0, 0]]);
  });
});

describe('C17 — les Revenus d’une semaine : leur argent, différé à la clôture (LDB 23 l.189)', () => {
  /** MUTATION : `echeance: 'prochainInterlude'` posée par `gagnerLesRevenus` (`noyau/interlude/revenus.ts`) — rouge. */
  it('Revenus réussis, sans Événement ni Standing perdu : le journal de la rangée est EXACTEMENT l’argent différé', () => {
    const { banc, h } = interlude();
    const avant = banc.getState().interlude!.perHero[h.id].revenueBrass;
    pratiquer(banc.getState, h.id, REVENUS);
    banc.actions.jetLancer('cascade', idDeLActivite(banc.getState()));
    banc.setState((s) => issueDActivite(s, { roll: 1, success: verdictFixe(true), sl: drFixe(2) }));
    const journal = capterLesEntrees(banc);
    banc.actions.jetValider('cascade');
    tomberLesDes(banc.getState);
    const revenus = banc.getState().interlude!.perHero[h.id].revenueBrass - avant;
    expect(revenus, 'témoin : les Revenus sont crédités au différé').toBeGreaterThan(0);
    expect(journal).toEqual([{ sorte: 'differe', echeance: 'cloture', fait: { genre: 'argent', ...sur(h), valeur: revenus }, nom: nomDe(h) }]);
  });

  /** MUTATION : `sur: 'depots'` posé par `gagnerLesRevenus` (`noyau/interlude/revenus.ts`) — rouge. */
  it('Revenus sous +10 % d’une rangée d’intermède : la rangée désignée sous la règle, puis l’argent majoré, différé', () => {
    const gain = (avecLaRangee: boolean) => {
      const { banc, h } = interlude();
      if (avecLaRangee) jouerLOpDIntermede(banc.getState, banc.setState, { op: 'revenusDIntermede', pct: 10 }, [h.id], { source: sourceDeRangee(FASTE) });
      const avant = banc.getState().interlude!.perHero[h.id].revenueBrass;
      pratiquer(banc.getState, h.id, REVENUS);
      banc.actions.jetLancer('cascade', idDeLActivite(banc.getState()));
      banc.setState((s) => issueDActivite(s, { roll: 1, success: verdictFixe(true), sl: drFixe(2) }));
      const journal = capterLesEntrees(banc);
      banc.actions.jetValider('cascade');
      tomberLesDes(banc.getState);
      return { h, journal, revenus: banc.getState().interlude!.perHero[h.id].revenueBrass - avant };
    };
    const base = gain(false).revenus;
    const { h, journal } = gain(true);
    expect(journal).toEqual([
      entreeDeDonnee(R, { nature: 'modDeLaPeriode', sur: 'revenus', pct: 10, rangee: { category: 'effectTableRows', id: FASTE } }),
      { sorte: 'differe', echeance: 'cloture', fait: { genre: 'argent', ...sur(h), valeur: Math.floor(base * 110 / 100) }, nom: nomDe(h) },
    ]);
    expect(redigerLEntree(journal[0]!)).toBe(t('if.eventRevenue', { event: 'Faste de fixture', pct: '+10' }));
  });
});

describe('un ouvrage engagé : les matériaux débités, puis l’ouvrage installé (LDB 23 l.74)', () => {
  /** MUTATION : `metier` omis du fait par `journaliserLOuvrage` (`noyau/interlude/`) — rouge. */
  it('l’ouvrage de fixture à 8 sous : −2 sous de matériaux, puis l’ouvrage à sa cible de DR, au Métier du héros, sous l’Artisanat', () => {
    const { banc, h } = interlude();
    const journal = capterLesEntrees(banc);
    pratiquer(banc.getState, h.id, ARTISANAT, { ouvrage: OUVRAGE });
    const dr = ouvrageDe(banc.getState().party[0])!.cible;
    const src = { entite: { kind: 'activite', id: ARTISANAT } } as const;
    expect(journal).toEqual([
      entreeDeFait(h, { genre: 'argent', ...sur(h), valeur: -2 }, src),
      entreeDeFait(h, { genre: 'ouvrage', ...sur(h), ouvrage: { id: OUVRAGE }, etape: 'engage', valeur: 1, dr, metier: { id: 'metier', spec: 'forgeron' } }, src),
    ]);
  });
});
