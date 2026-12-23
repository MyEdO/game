/**
 * Les ouvrages inachevés d'un héros, sans store : chacun se désigne par son uid. Deux inventions planifiées attendent côte à
 * côte ; bâtir ou commander l'une laisse l'autre telle quelle, et la sauvegarde les rend à l'identique.
 * LDB 23 l.74-102 ; CRB 048 l.163-170
 */
import { describe, it, expect } from 'vitest';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { createHero } from '../engine/character';
import { withBourseMoney } from '../engine/bourse';
import { drFixe, verdictFixe } from '../engine/tests.testkit';
import { ETAPES_D_INVENTION } from '../engine/types';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { catalogueDuBanc, ouvrirLeBanc, type Banc } from './banc.testkit';
import { draineEtapes, jetSansEffet, poseSansEffet } from './cascade.testkit';
import { clore, outiller, pratiquer } from './interlude.testkit';
import { articlesACommander, inventionsPlanifiees, ouvrageEnCours, refusDeLaComposition } from './verdictsDInterlude';
import { chargerLaSave, exporterLaSauvegarde, lireSave, snapshotSave } from './persistance/save';

const [A, B] = ['pistolet-a-repetition', 'dague'];
const [INVENTION, ARTISANAT] = ['invention-5e', 'craft-5e'];
const livre = livreDe(catalogueDuBanc());
const CAT = catalogueDeTest({ ...livre, 'activities.json': livre['activities.json']!.map((a) => (a.id === INVENTION ? { ...a, recettes: { ...a.recettes, [B]: ['corde', 'corde'] } } : a)) });

const lui = (banc: Banc) => banc.getState().party[0];
const ouvrages = (banc: Banc) => lui(banc).ouvrages ?? [];
const produits = (banc: Banc) => ouvrages(banc).map((o) => [o.objet.trappingId, o.etape]);

function ouvrir(banc: Banc): void {
  banc.actions.ouvrirLInterlude(3);
  draineEtapes(banc.getState, 80, (e) => (e.table && !e.table.result ? jetSansEffet(e.table.tableId) : poseSansEffet(e)));
}

/** Un inventeur 5e outillé, l'intermède ouvert sur trois semaines. */
function inventeur(): Banc {
  const h = withBourseMoney({ ...createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat-5e', label: 'H', seed: 7464 }), progression: '5e' as const, expertConnu: true as const }, { gold: 500, silver: 0, brass: 0 }, idsDeTest);
  h.skills.push({ id: 'metier', spec: 'ingenieur', characteristic: 'dexterite', advances: 10 });
  const banc = ouvrirLeBanc({ graine: 7, desFixes: true, catalogue: CAT, etat: { party: [outiller(h)], screen: 'interlude', bank: [] } });
  ouvrir(banc);
  return banc;
}

/** Joue le Test d'Activité en attente, posé au DR `sl`. */
function jouer(banc: Banc, sl: number): void {
  banc.actions.jetLancer('activite');
  banc.setState((s) => ({ pendingActivity: { ...s.pendingActivity!, roll: sl < 0 ? 99 : 10, success: verdictFixe(sl >= 0), sl: drFixe(sl) } }));
  banc.actions.jetValider('activite');
}
const planifier = (banc: Banc, ouvrage: string, sl: number) => { pratiquer(banc.getState, lui(banc).id, INVENTION, { ouvrage }); jouer(banc, sl); };
const refus = (banc: Banc, activite: string, ouvrage?: string) => refusDeLaComposition(banc.getState(), lui(banc).id, { activite, atouts: [], defauts: [], cibles: {}, ...(ouvrage === undefined ? {} : { ouvrage }) });

/** Les deux plans prêts : `A` à 1 DR, puis `B` à 2. */
function deuxPlans(): Banc {
  const banc = inventeur();
  planifier(banc, A, 1);
  planifier(banc, B, 2);
  return banc;
}

describe('deux inventions planifiées', () => {
  it('chacune garde son uid et ses DR, et s’offre à la Commande ; le Plan du même produit se refuse', () => {
    const banc = inventeur();
    planifier(banc, A, 1);
    expect([refus(banc, INVENTION, A), refus(banc, INVENTION, B)]).toEqual([{ motif: 'craftBusy', qui: lui(banc).label, ouvrage: { id: A } }, null]);
    planifier(banc, B, 2);
    const [a, b] = ouvrages(banc);
    expect(a.uid).not.toBe(b.uid);
    expect(ouvrages(banc)).toMatchObject([{ activite: ARTISANAT, etape: ETAPES_D_INVENTION.pret, drDuPlan: 1, objet: { trappingId: A } }, { activite: ARTISANAT, etape: ETAPES_D_INVENTION.pret, drDuPlan: 2, objet: { trappingId: B } }]);
    expect([ouvrageEnCours(lui(banc), a.uid), ouvrageEnCours(lui(banc), { id: ARTISANAT }), ouvrageEnCours(lui(banc), { id: INVENTION })]).toEqual([a, b, undefined]);
    const plans = inventionsPlanifiees(lui(banc), CAT);
    expect(plans.map((p) => [p.uid, p.resultat])).toEqual([[a.uid, A], [b.uid, B]]);
    const articles = articlesACommander(lui(banc), CAT);
    expect(articles.slice(0, 2).map((x) => [x.id, x.priceBrass])).toEqual(plans.map((p) => [p.resultat, p.commande]));
    expect(articles.filter((x) => x.id === B)).toHaveLength(1);
  });

  it('un Plan raté ne retire que le sien', () => {
    const banc = inventeur();
    planifier(banc, A, 1);
    const avant = ouvrages(banc);
    planifier(banc, B, -1);
    expect(ouvrages(banc)).toEqual(avant);
  });

  it('bâtir B laisse A : le Test porte l’uid de B, l’avance, puis l’achève', () => {
    const banc = deuxPlans();
    const dagues = () => lui(banc).items!.filter((i) => i.trappingId === B).length;
    const [[a, b], avant] = [structuredClone(ouvrages(banc)), dagues()];
    pratiquer(banc.getState, lui(banc).id, ARTISANAT);
    expect(banc.getState().pendingActivity).toMatchObject({ ouvrageUid: b.uid, drBefore: 0, drTarget: b.cible, dr: 2 });
    jouer(banc, 1);
    expect(ouvrages(banc)).toEqual([a, { ...b, etape: undefined, fait: 1 }]);
    clore(banc);
    ouvrir(banc);
    expect(refus(banc, INVENTION, 'arbalete')).toMatchObject({ motif: 'craftBusy', ouvrage: { id: B } });
    pratiquer(banc.getState, lui(banc).id, ARTISANAT);
    jouer(banc, b.cible);
    expect([ouvrages(banc), dagues()]).toEqual([[a], avant + 1]);
  });

  it('commander A ne retire que A', () => {
    const banc = deuxPlans();
    const [, b] = ouvrages(banc);
    banc.actions.commanderLObjet(lui(banc).id, A);
    expect([ouvrages(banc), banc.getState().pendingOrders]).toEqual([[b], [{ genre: 'commande', heroId: lui(banc).id, articleId: A }]]);
    expect(produits(banc)).toEqual([[B, ETAPES_D_INVENTION.pret]]);
  });

  it('la sauvegarde rend chaque ouvrage à l’identique', () => {
    const banc = deuxPlans();
    pratiquer(banc.getState, lui(banc).id, ARTISANAT);
    jouer(banc, 1);
    const lue = lireSave(exporterLaSauvegarde(snapshotSave(banc.getState(), 'x')), null, CAT);
    if (typeof lue === 'string') throw new Error(lue);
    expect(chargerLaSave(lue, CAT).etat.party[0].ouvrages).toEqual(ouvrages(banc));
    expect(ouvrages(banc)).toHaveLength(2);
  });
});
