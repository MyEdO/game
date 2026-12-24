/**
 * Un ouvrage s'engage, avance et s'achève depuis la seule donnée de son Activité (`extended.ouvrage`), et chaque prise d'un
 * Atout qui se répète se paie et se reçoit. LDB 23 l.74-102 ; LDB 60 l.26, l.30-32 ; CRB 048 l.98-127 ; CRB 076 l.113
 */
import { describe, expect, it } from 'vitest';
import { catalogueAvec, sourceDuCoeur } from '../data/catalogueAvec.testkit';
import { ARTISANAT_DE_TEST } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { AVAILABILITIES } from '../engine/types';
import { tableTotale } from '../lib/tableTotale';
import type { Coeur } from '../engine/modeleDeProgression';
import { bourseOf, withBourseMoney } from '../engine/bourse';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { toBrass } from '../engine/money';
import { drFixe, verdictFixe } from '../engine/tests.testkit';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { refusDuChoix, reglageDuChoixDeFenetre } from './choixDeFenetre';
import { expertDeTest, outiller, pratiquer, tirerSansEffet, type Composee } from './interlude.testkit';

const A = 'A';
const CUISINE = 'cuisine-de-fixture';
const BAREME = 'bareme-de-fixture';
const OBJET = 'objet-de-fixture-7464';
const INDICE = 'indice-de-fixture';
const REPETE = 'repete-de-fixture';
const UNIQUE = 'unique-de-fixture';
const CAPACITE = 'capacite-de-fixture';
const source = sourceDuCoeur('4e');
const atout = (id: string) => ({ id, type: 'qualities', label: id, polarite: 'atout', subType: 'objet', desc: 'Atout de fixture.', source });
const AJOUTS = {
  'qualities.json': [
    { ...atout(INDICE), indice: { label: 'Indice' }, capabilities: { repetable: true } }, { ...atout(REPETE), capabilities: { repetable: true } }, atout(UNIQUE),
    { ...atout(CAPACITE), subType: 'arme', indice: { label: 'Indice' }, capabilities: { objetMagique: true, repetable: true }, artefacts: ['arme'] },
  ],
  'trappings.json': [{
    id: OBJET, type: 'trappings', label: 'Objet de fixture', accord: 'masculin', categorie: 'trapping', subType: null,
    availability: 'commune', qualities: [{ id: INDICE, value: 3 }], price: { gold: 0, silver: 1, brass: 0 }, source,
  }],
  'regles.json': [{
    ...ARTISANAT_DE_TEST.bareme, id: BAREME,
    baremeDOuvrage: { dr: ARTISANAT_DE_TEST.bareme.baremeDOuvrage.dr.map((e) => ({ ...e, dr: e.dr - 4 })), pctDuPrix: 50, difficulte: tableTotale(AVAILABILITIES, () => 'difficile') },
  }],
  'activities.json': (['4e', '5e'] as const).map((coeur) => ({
    id: `${CUISINE}-${coeur}`, type: 'activities', label: 'Cuisine de fixture', icon: 'objet/divers', contexts: ['interlude'], source: sourceDuCoeur(coeur), desc: 'Activité de fixture.',
    tests: [{ skill: { id: 'metier', spec: 'cuisinier' }, difficulty: 'intermediaire' }],
    extended: { ouvrage: { objet: 'catalogue', cote: { par: 'prix', bareme: { id: BAREME } }, qualites: [{ vivier: 'atoutDObjet', dr: 2 }] } },
  })),
};

/** Un interlude ouvert sous le cœur `coeur`, `A` cuisinier de Métier, outillé, 10 CO en bourse. */
function interlude(coeur: Coeur = '4e'): Banc {
  const h = withBourseMoney(outiller(combattantDeTest({
    id: A, label: 'Ana', kind: 'heros', career: 'soldat', careerLevel: 1, ...(coeur === '5e' ? { progression: '5e' as const } : {}),
    skills: [{ id: 'metier', spec: 'cuisinier', characteristic: 'dexterite', advances: 30 }],
  })), { gold: 10, silver: 0, brass: 0 }, idsDeTest);
  const banc = ouvrirLeBanc({ catalogue: catalogueAvec(AJOUTS as never, { coeur, regles: {} }), graine: 7, desFixes: false, etat: { party: [h], screen: 'interlude' } });
  banc.actions.ouvrirLInterlude(3);
  tirerSansEffet(banc.getState);
  return banc;
}
const lui = (banc: Banc) => banc.getState().party[0];
const engager = (banc: Banc, c: Composee = {}, activite = `${CUISINE}-4e`) => pratiquer(banc.getState, A, activite, { ouvrage: OBJET, ...c });
/** Une séance de l'ouvrage en cours, son Test posé à `sl` DR ; rend la Difficulté jetée. */
function seance(banc: Banc, sl: number, activite = `${CUISINE}-4e`) {
  pratiquer(banc.getState, A, activite);
  const { difficulty } = banc.getState().pendingActivity!;
  banc.actions.jetLancer('activite');
  banc.setState((s) => ({ pendingActivity: { ...s.pendingActivity!, roll: sl > 0 ? 12 : 98, success: verdictFixe(sl > 0), sl: drFixe(sl) } }));
  banc.actions.jetValider('activite');
  return difficulty;
}
const choix = (banc: Banc, axe: 'ajouterLaQualite' | 'retirerLaQualite') => reglageDuChoixDeFenetre(banc.getState(), 'interlude', axe, A).valeurs!;
const nes = (banc: Banc) => lui(banc).items!.filter((i) => i.trappingId === OBJET);

describe('une Activité d’ouvrage se joue de sa seule donnée', () => {
  it('son Métier, sa cible, sa Difficulté, ses matériaux et ses Qualités mènent l’ouvrage à sa naissance', () => {
    const banc = interlude();
    const avant = toBrass(bourseOf(lui(banc)));
    engager(banc, { qualites: [UNIQUE] });
    expect(avant - toBrass(bourseOf(lui(banc)))).toBe(6);
    expect(lui(banc).ouvrages).toEqual([expect.objectContaining({ activite: `${CUISINE}-4e`, qualites: [UNIQUE], fait: 0, cible: 8, difficulte: 'difficile' })]);
    expect(seance(banc, 5)).toBe('difficile');
    expect([lui(banc).ouvrages![0].fait, nes(banc)]).toEqual([5, []]);
    seance(banc, 3);
    expect(lui(banc).ouvrages).toEqual([]);
    expect(nes(banc).map((i) => i.qualities)).toEqual([[{ id: INDICE, value: 3 }, { id: UNIQUE }]]);
  });

  it('ses seuls viviers s’offrent, et un héros sans son Métier n’en engage pas', () => {
    const banc = interlude();
    banc.actions.fenetreChoisir('interlude', 'activite', `${CUISINE}-4e`, A);
    const offertes = choix(banc, 'ajouterLaQualite').map((v) => v.valeur);
    expect([offertes.includes(UNIQUE), offertes.includes('laid')]).toEqual([true, false]);
    lui(banc).skills = [{ id: 'metier', spec: 'forgeron', characteristic: 'dexterite', advances: 30 }];
    expect(refusDuChoix(banc.getState(), 'interlude', 'pratiquer', true, A)).toMatchObject({ motif: 'craftNoSkill' });
  });

  it.each([[CUISINE, `${CUISINE}-5e`], ['Artisanat', 'craft-5e']])('en 5e, %s : un total passé sous 0 repart de 0 (CRB 076 l.113)', (_nom, activite) => {
    const banc = interlude('5e');
    engager(banc, {}, activite);
    seance(banc, 2, activite);
    expect(lui(banc).ouvrages![0].fait).toBe(2);
    seance(banc, -5, activite);
    expect(lui(banc).ouvrages![0].fait).toBe(0);
  });
});

describe('les prises d’un Atout qui se répète', () => {
  it('chacune ajoute ses DR, et monte l’Indice que l’objet porte déjà', () => {
    const banc = interlude();
    engager(banc, { qualites: [INDICE, INDICE, REPETE, REPETE] });
    expect(lui(banc).ouvrages![0].cible).toBe(14);
    seance(banc, 14);
    expect(nes(banc).map((i) => i.qualities)).toEqual([[{ id: INDICE, value: 5 }, { id: REPETE }, { id: REPETE }]]);
  });

  it('un artefact commandé à une capacité prise deux fois se paie deux fois, et naît à l’Indice 2 (ADE II 04 l.25-36, l.79)', () => {
    const commander = (...qualites: string[]) => {
      const banc = interlude();
      const riche = { ...withBourseMoney(lui(banc), { gold: 5000, silver: 0, brass: 0 }, idsDeTest), expertConnu: expertDeTest() };
      banc.setState({ party: [riche] });
      const avant = toBrass(bourseOf(lui(banc)));
      pratiquer(banc.getState, A, 'equipement-sur-mesure', { ouvrage: 'arme-simple', qualites });
      const [o] = banc.getState().pendingOrders;
      return { prix: avant - toBrass(bourseOf(lui(banc))), capacite: o?.genre === 'ouvrage' ? o.objet.qualities.filter((q) => q.id === CAPACITE) : undefined };
    };
    const une = commander(CAPACITE);
    expect(une.capacite).toEqual([{ id: CAPACITE, value: 1 }]);
    expect(commander(CAPACITE, CAPACITE)).toEqual({ prix: 2 * une.prix, capacite: [{ id: CAPACITE, value: 2 }] });
  });

  it('un Atout qui ne se répète pas ne s’offre plus une fois visé ; renoncer retire une prise', () => {
    const banc = interlude();
    const choisir = (axe: 'ajouterLaQualite' | 'retirerLaQualite', q: string) => banc.actions.fenetreChoisir('interlude', axe, q, A);
    banc.actions.fenetreChoisir('interlude', 'activite', `${CUISINE}-4e`, A);
    for (const q of [UNIQUE, REPETE, REPETE]) choisir('ajouterLaQualite', q);
    const offertes = choix(banc, 'ajouterLaQualite').map((v) => v.valeur);
    expect([offertes.includes(REPETE), offertes.includes(UNIQUE)]).toEqual([true, false]);
    expect(choix(banc, 'retirerLaQualite').map((v) => [v.valeur, v.libelle])).toEqual([[UNIQUE, UNIQUE], [REPETE, `${REPETE} ×2`]]);
    choisir('retirerLaQualite', REPETE);
    expect(banc.getState().interlude!.perHero[A].composition!.atouts).toEqual([UNIQUE, REPETE]);
    choisir('retirerLaQualite', REPETE);
    expect(banc.getState().interlude!.perHero[A].composition!.atouts).toEqual([UNIQUE]);
  });
});
