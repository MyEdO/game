/**
 * Les ouvrages inachevés d'un héros, sans store : chacun se désigne par son uid. Deux inventions planifiées attendent côte à
 * côte ; bâtir, commander ou abandonner l'une laisse l'autre telle quelle, et la sauvegarde les rend à l'identique. Une séance
 * peut offrir un défaut contre des DR.
 * LDB 23 l.74-102 ; CRB 048 l.163-170 ; DPG 33 l.49
 */
import { describe, it, expect } from 'vitest';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { createHero } from '../engine/character';
import { bourseOf, withBourseMoney } from '../engine/bourse';
import { drFixe, verdictFixe } from '../engine/tests.testkit';
import { ETAPES_D_INVENTION } from '../engine/types';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { catalogueDuBanc, ouvrirLeBanc, type Banc } from './banc.testkit';
import { interludeEnVue } from './interludeEnVue';
import { jouerLOpDIntermede } from './opsDIntermede';
import { draineEtapes, jetSansEffet, poseSansEffet, type ChoisitCle } from './cascade.testkit';
import { clore, expertDeTest, outiller, pratiquer } from './interlude.testkit';
import { articlesACommander, inventionsPlanifiees, ouvrageEnCours, ouvrageVise, refusDAbandonner, refusDeLaComposition } from './verdictsDInterlude';
import { chargerLaSave, exporterLaSauvegarde, lireSave, snapshotSave } from './persistance/save';

const [A, B] = ['pistolet-a-repetition', 'pistolet'];
const [INVENTION, ARTISANAT] = ['invention-5e', 'craft-5e'];
const livre = livreDe(catalogueDuBanc());
const activites = livre['activities.json']!.map((a) => (a.id === INVENTION ? { ...a, recettes: { ...a.recettes, [B]: ['corde', 'corde'] } } : a));
const CAT = catalogueDeTest({ ...livre, 'activities.json': activites });
/** Le même livre, où chaque séance d'Artisanat qui n'achève pas offre un défaut contre 5 DR. DPG 33 l.49 */
const CAT_A_DEFAUT = catalogueDeTest({ ...livre, 'activities.json': activites.map((a) => (a.id === ARTISANAT ? { ...a, outcomes: [{ consequence: {
  kind: 'si', condition: { kind: 'ouvrageSansDefaut' },
  alors: {
    kind: 'choix', invite: 'Garder l’ouvrage sans défaut ?', oui: { kind: 'sequence', etapes: [] },
    non: { kind: 'effet', effet: { type: 'ops', on: 'heros', ops: [{ op: 'avancerLOuvrage', dr: 5, defaut: true }] } },
  },
} }] } : a)) });

const lui = (banc: Banc) => banc.getState().party[0];
const ouvrages = (banc: Banc) => lui(banc).ouvrages ?? [];
const produits = (banc: Banc) => ouvrages(banc).map((o) => [o.objet.trappingId, o.etape]);

function ouvrir(banc: Banc): void {
  banc.actions.ouvrirLInterlude(3);
  draineEtapes(banc.getState, 80, (e) => (e.table && !e.table.result ? jetSansEffet(e.table.tableId) : poseSansEffet(e)));
}

/** Un inventeur 5e outillé, l'intermède ouvert sur trois semaines. */
function inventeur(catalogue = CAT): Banc {
  const h = withBourseMoney({ ...createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat-5e', label: 'H', seed: 7464 }), progression: '5e' as const, expertConnu: expertDeTest() }, { gold: 500, silver: 0, brass: 0 }, idsDeTest);
  h.skills.push({ id: 'metier', spec: 'ingenieur', characteristic: 'dexterite', advances: 10 });
  const banc = ouvrirLeBanc({ graine: 7, desFixes: true, catalogue, etat: { party: [outiller(h)], screen: 'interlude', bank: [] } });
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
    expect([refus(banc, INVENTION, A), refus(banc, INVENTION, B)]).toEqual([{ motif: 'plansDejaTenus', qui: lui(banc).label, ouvrage: { id: A } }, null]);
    planifier(banc, B, 2);
    const [a, b] = ouvrages(banc);
    expect(a.uid).not.toBe(b.uid);
    expect(ouvrages(banc)).toMatchObject([{ activite: ARTISANAT, etape: ETAPES_D_INVENTION.pret, drDuPlan: 1, objet: { trappingId: A } }, { activite: ARTISANAT, etape: ETAPES_D_INVENTION.pret, drDuPlan: 2, objet: { trappingId: B } }]);
    expect([ouvrageEnCours(lui(banc), a.uid), ouvrageVise(lui(banc), { id: ARTISANAT }, {}), ouvrageVise(lui(banc), { id: INVENTION }, {})]).toEqual([a, b, undefined]);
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
    const armes = () => lui(banc).items!.filter((i) => i.trappingId === B).length;
    const [[a, b], avant] = [structuredClone(ouvrages(banc)), armes()];
    pratiquer(banc.getState, lui(banc).id, ARTISANAT);
    expect(banc.getState().pendingActivity).toMatchObject({ ouvrageUid: b.uid, drBefore: 0, drTarget: b.cible, dr: 2 });
    jouer(banc, 1);
    expect(ouvrages(banc)).toEqual([a, { ...b, etape: undefined, fait: 1 }]);
    clore(banc);
    ouvrir(banc);
    expect([refus(banc, INVENTION, A), refus(banc, INVENTION, B)]).toEqual([{ motif: 'plansDejaTenus', qui: lui(banc).label, ouvrage: { id: A } }, null]);
    pratiquer(banc.getState, lui(banc).id, ARTISANAT);
    jouer(banc, b.cible);
    expect([ouvrages(banc), armes()]).toEqual([[a], avant + 1]);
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

const axe = (banc: Banc, nom: string) => interludeEnVue(banc.getState())!.heros[0].composition.find((c) => c.axe === nom);
const composerLArtisanat = (banc: Banc) => banc.actions.fenetreChoisir('interlude', 'activite', ARTISANAT, lui(banc).id);
/** Installe l'ouvrage `B`, sans séance. */
const engager = (banc: Banc, c: { ouvrageUid?: null } = {}) => pratiquer(banc.getState, lui(banc).id, ARTISANAT, { ...c, ouvrage: B });
const abandonner = (banc: Banc, uid: string) => { composerLArtisanat(banc); banc.actions.fenetreChoisir('interlude', 'abandonner', uid, lui(banc).id); };

describe('plusieurs ouvrages d’une même Activité (LDB 23 l.102)', () => {
  it('l’axe `chantier` désigne laquelle des deux inventions se bâtit : A avance, B attend', () => {
    const banc = deuxPlans();
    const [a, b] = structuredClone(ouvrages(banc));
    composerLArtisanat(banc);
    expect(axe(banc, 'chantier')!.valeurs.map((v) => [v.geste.args[2], v.choisie])).toEqual([[null, false], [a.uid, false], [b.uid, true]]);
    banc.actions.fenetreChoisir('interlude', 'chantier', a.uid, lui(banc).id);
    expect(axe(banc, 'chantier')!.valeurs.map((v) => v.choisie)).toEqual([false, true, false]);
    pratiquer(banc.getState, lui(banc).id, ARTISANAT, { ouvrageUid: a.uid });
    expect(banc.getState().pendingActivity).toMatchObject({ ouvrageUid: a.uid, drTarget: a.cible, dr: 1 });
    jouer(banc, 2);
    expect(ouvrages(banc)).toEqual([{ ...a, etape: undefined, fait: 2 }, b]);
  });

  it('`null` en engage un second du même objet ; chacun avance de son côté', () => {
    const banc = inventeur();
    engager(banc);
    pratiquer(banc.getState, lui(banc).id, ARTISANAT);
    jouer(banc, 1);
    engager(banc, { ouvrageUid: null });
    pratiquer(banc.getState, lui(banc).id, ARTISANAT);
    jouer(banc, 2);
    const [un, deux] = structuredClone(ouvrages(banc));
    expect([un.uid === deux.uid, produits(banc), un.fait, deux.fait]).toEqual([false, [[B, undefined], [B, undefined]], 1, 2]);
    pratiquer(banc.getState, lui(banc).id, ARTISANAT, { ouvrageUid: un.uid });
    jouer(banc, 1);
    expect(ouvrages(banc)).toEqual([{ ...un, fait: 2 }, deux]);
  });

  it('abandonner A : il quitte le héros, la bourse et B restent, le journal le dit', () => {
    const banc = deuxPlans();
    const [a, b] = structuredClone(ouvrages(banc));
    const bourse = bourseOf(lui(banc));
    abandonner(banc, a.uid);
    expect([ouvrages(banc), bourseOf(lui(banc))]).toEqual([[b], bourse]);
    expect(banc.getState().journal.slice(-1)[0]).toMatchObject({ sorte: 'fait', fait: { genre: 'ouvrage', etape: 'engage', valeur: -1, cible: lui(banc).id, ouvrage: { id: A } } });
  });

  it('l’ouvrage dont le Test est ouvert ne s’abandonne pas, l’autre oui', () => {
    const banc = deuxPlans();
    const [a, b] = structuredClone(ouvrages(banc));
    pratiquer(banc.getState, lui(banc).id, ARTISANAT, { ouvrageUid: a.uid });
    expect([refusDAbandonner(banc.getState(), lui(banc).id, a.uid), refusDAbandonner(banc.getState(), lui(banc).id, b.uid)]).toEqual([{ motif: 'deEnAttente', qui: lui(banc).label }, null]);
  });
});

describe('le défaut volontaire (DPG 33 l.49)', () => {
  const choisir = (cle: 'oui' | 'non'): ChoisitCle => (e) => (e.kind === 'choixDeFlux' ? cle : undefined);
  /** Un inventeur dont l'ouvrage `B` est installé. */
  const forgeron = (): Banc => { const banc = inventeur(CAT_A_DEFAUT); engager(banc); return banc; };
  /** Le Test de l'ouvrage en cours, ouvert, et sa cible de DR. */
  const ouvrirLaSeance = (banc: Banc): number => {
    pratiquer(banc.getState, lui(banc).id, ARTISANAT);
    return banc.getState().pendingActivity!.drTarget!;
  };
  /** Le Test ouvert conclu au DR `sl`, le défaut décliné (`oui`) ou pris (`non`) ; rend les questions posées. */
  const conclure = (banc: Banc, sl: number, cle: 'oui' | 'non'): number => {
    jouer(banc, sl);
    return draineEtapes(banc.getState, 5, undefined, choisir(cle)).filter((e) => e.kind === 'choixDeFlux').length;
  };
  const armes = (banc: Banc) => lui(banc).items!.filter((i) => i.trappingId === B).length;

  it('+5 DR et la marque, une seule fois ; refusé, il se repropose', () => {
    const banc = forgeron();
    ouvrirLaSeance(banc);
    expect([conclure(banc, 1, 'oui'), ouvrages(banc)]).toMatchObject([1, [{ fait: 1 }]]);
    expect(ouvrages(banc)[0].defaut).toBeUndefined();
    ouvrirLaSeance(banc);
    expect([conclure(banc, 1, 'non'), ouvrages(banc)]).toMatchObject([1, [{ fait: 7, defaut: true }]]);
    ouvrirLaSeance(banc);
    expect([conclure(banc, 1, 'non'), ouvrages(banc)]).toMatchObject([0, [{ fait: 8, defaut: true }]]);
  });

  it('l’op ne donne pas ses DR à l’ouvrage qui porte déjà un défaut', () => {
    const banc = forgeron();
    ouvrirLaSeance(banc);
    conclure(banc, 1, 'non');
    const [avant] = structuredClone(ouvrages(banc));
    const jouerLOp = (defaut: object) => jouerLOpDIntermede(banc.getState, banc.setState, { op: 'avancerLOuvrage', dr: 1, ...defaut }, [lui(banc).id], { ouvrage: avant.uid });
    expect([jouerLOp({ defaut: true }), ouvrages(banc)]).toEqual([[], [avant]]);
    jouerLOp({});
    expect(ouvrages(banc)).toEqual([{ ...avant, fait: 7 }]);
  });

  it('le +5 qui atteint la cible achève l’ouvrage', () => {
    const banc = forgeron();
    const avant = armes(banc);
    conclure(banc, ouvrirLaSeance(banc) - 5, 'non');
    expect([ouvrages(banc), armes(banc)]).toEqual([[], avant + 1]);
  });

  it('le Test qui achève ne pose pas la question', () => {
    const banc = forgeron();
    const avant = armes(banc);
    const cible = ouvrirLaSeance(banc);
    expect([conclure(banc, cible, 'non'), ouvrages(banc), armes(banc)]).toEqual([0, [], avant + 1]);
  });

  it('un héros qu’aucun siège ne tient garde son ouvrage sans défaut', () => {
    const banc = forgeron();
    ouvrirLaSeance(banc);
    banc.setState((s) => ({ party: s.party.map((h) => ({ ...h, aiControlled: true })) }));
    jouer(banc, 1);
    draineEtapes(banc.getState, 5);
    expect([ouvrages(banc)[0].fait, ouvrages(banc)[0].defaut, banc.getState().pendingCascade ?? null]).toEqual([1, undefined, null]);
  });
});
