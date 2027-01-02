/**
 * LE JOUR D'UNE VISITE DE SITE (MyEdO/game#7129) : une seule transition de jour, celle du groupe et de la compagnie de
 * l'IA ; la compagnie fouille jour après jour, sa défense manquée retentée le lendemain ; une rangée répétable compte une défense.
 * Lustria 84 l.50 ; MyEdO/game#7014.
 *
 * La rangée ruinée de fixture, répétable : deux vagues de défense, chacune à sa Difficulté, que le journal des jets
 * distingue de la fouille répétable de la table de fixture.
 */
import { describe, expect, it } from 'vitest';
import { EXTENUE, resolution } from '../engine/resolution.testkit';
import { createHero } from '../engine/character';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import type { ActivityDef } from '../engine/equipageDEtape';
import type { Difficulty } from '../engine/types';
import { poserLeDataset } from '../data/datasetDeTest.testkit';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { parserSousCatalogue } from '../data/schemas/catalogue/references';
import { adresseDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { rangee as rangeeSchema } from '../data/schemas/defs/lieux/sites';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { draineCascade } from './cascade.testkit';
import { reglerLaPartie } from './reglesDeLaPartie.testkit';
import { joursParSemaine } from '../engine/clock';
import { avecLaPosition } from './compagnies';
import { activitesDuSite, refusDeFouillerLeSite, visiterLeSite } from './sites';
import { siteEnVue } from './siteEnVue';
import { garanti } from '../lib/garanti';
import { premierTour } from './tourDeCampagne/reglage';
import { FOUILLES, OBJETS, REGLE_DU_SITE, RUINES, carteAuSite, poserLaTableDesSites, poserLesRangees } from './sites.testkit';
import { COND } from '../engine/etatsNommes';

const SOURCE = { book: 'lustria', page: 208 } as const;
const RUINEE = 'site-fixture-ruinee';
/** Une rangée non répétable, sans défense, dont la fouille sans Test ni jour ne trouve rien. */
const VAINE = 'site-fixture-vaine';
const FOUILLE_VAINE = 'fouille-fixture-vaine';
/** Les deux vagues de la rangée ruinée et la Difficulté de chacune. */
const VAGUES = [{ id: 'defense-fixture-vague-1', difficulte: 'tresFacile' }, { id: 'defense-fixture-vague-2', difficulte: 'accessible' }] as const;
/** La Difficulté de la fouille répétable de fixture (`sites.testkit.ts`). */
const FOUILLE = 'complexe';
/** La graine dont la compagnie réussit une fouille, suivie d'un jour. */
const GRAINE_A_TROUVAILLES = 3;

const defense = ({ id, difficulte }: (typeof VAGUES)[number], rang: number): ActivityDef => ({
  id, type: 'activities', label: id, icon: 'interface/rechercher', contexts: [], source: SOURCE, rule: { id: REGLE_DU_SITE, type: 'regle' },
  resolution: resolution({ skill: { id: 'perception' }, difficulty: difficulte }, [], [[EXTENUE]]), defense: rang, stake: 'Une vague.', stakeForm: 'descripteur',
} as ActivityDef);
const rangeeDeFixture = (id: string, fouilles: string[]) => ({ id, min: 1, max: 1, label: id, descRef: adresseDeTest(SOURCE.book), fouilles, repetable: true as const });

poserLaTableDesSites();
poserLeDataset('activities', (livre) => [...livre, ...VAGUES.map((v, i) => defense(v, i + 1)), {
  id: FOUILLE_VAINE, type: 'activities', label: FOUILLE_VAINE, icon: 'interface/rechercher', contexts: [], source: SOURCE, rule: { id: REGLE_DU_SITE, type: 'regle' },
} as ActivityDef]);
poserLesRangees((rangees) => [
  ...rangees,
  rangeeDeFixture(RUINEE, [...VAGUES.map((v) => v.id), FOUILLES.aTestRepetable]),
  { id: VAINE, min: 1, max: 1, label: VAINE, descRef: adresseDeTest(SOURCE.book), fouilles: [FOUILLE_VAINE] },
]);

/** L'Initiative d'un membre qui tente la fouille complexe. */
const HABILE = 60;

/** Les Défricheurs de l'IA, un membre d'Initiative `initiative`, en expédition aux ruines de la rangée `rangee`, sous la
 *  graine `graine`. */
function bancDeLaCompagnie(graine: number, rangee = RUINEE, initiative = HABILE): Banc {
  const heros = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'r1', seed: 5 });
  const membre = { ...heros, id: 'r1', characteristics: { ...heros.characteristics, initiative } };
  return ouvrirLeBanc({
    graine,
    etat: {
      flags: {},
      tourDeCampagne: premierTour(0, 1),
      worldMap: carteAuSite({ rangee }),
      compagnies: [{ id: 'c-ia', label: 'Défricheurs', reserve: [{ heros: membre, lieu: null }], position: { lieu: RUINES }, pilotage: { profil: 'explorateurs', dernierTour: 0, expedition: { site: RUINES, fait: 0 } } }],
    },
  });
}

/** La Difficulté de chaque jet du journal, dans l'ordre : une vague par la sienne, la fouille par `FOUILLE`. */
const difficultesDesJets = (b: Banc): Difficulty[] =>
  b.getState().journal.flatMap((e) => (e.sorte === 'jet' && 'difficulte' in e.camp.sujet ? [e.camp.sujet.difficulte] : []));

describe('le jour d’une visite de site (Lustria 84 l.50 ; MyEdO/game#7129)', () => {
  it('une seule transition : la vague franchie puis la fouille appellent la vague suivante, au groupe comme à la compagnie', () => {
    const groupe = ouvrirLeBanc({ etat: { party: [{ ...createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'A', seed: 3 }), id: 'h1' }], flags: {} } });
    groupe.actions.entrerAuSite(RUINEE);
    for (const fouille of [VAGUES[0].id, FOUILLES.aTestRepetable]) {
      groupe.actions.fouillerLeSite('h1', fouille);
      draineCascade(groupe.getState, 10, () => 2);
    }
    expect(groupe.getState().site, 'le groupe : la voie reprise, la vague suivante').toEqual({ horsCarte: { rangee: RUINEE, surPiste: false, closes: [] }, vague: 2 });
    expect(siteEnVue(groupe.getState())?.fouilles[0]?.activite).toBe(VAGUES[1].id);

    const compagnie = bancDeLaCompagnie(2);
    visiterLeSite(compagnie.getState, compagnie.setState as never, 'c-ia');
    expect(difficultesDesJets(compagnie).slice(0, 3), 'la compagnie : la vague suivante après sa première fouille').toEqual([VAGUES[0].difficulte, FOUILLE, VAGUES[1].difficulte]);
  });

  it('une vague vaincue ne revient pas : la voie est libre à son tour, la suivante appelée après la fouille ; toutes vaincues, le site n’a plus de garde (MyEdO/game#7672)', () => {
    const [premiere, toutes] = [[VAGUES[0].id], VAGUES.map((v) => v.id)].map((vaincues) => {
      const b = bancDeLaCompagnie(2);
      b.setState({ sitesVisites: { [RUINES]: { rangee: RUINEE, surPiste: false, closes: [], vaincues } } } as never);
      visiterLeSite(b.getState, b.setState as never, 'c-ia');
      expect(b.getState().sitesVisites[RUINES]).toEqual({ rangee: RUINEE, surPiste: false, closes: [], vaincues });
      return difficultesDesJets(b);
    });
    expect(premiere.slice(0, 2)).toEqual([FOUILLE, VAGUES[1].difficulte]);
    expect(new Set(toutes)).toEqual(new Set([FOUILLE]));
  });

  it('un passage montré avant l’entrée lève la première vague de la visite du groupe, et elle seule (MyEdO/game#7967)', () => {
    const b = ouvrirLeBanc({ etat: { party: [{ ...createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'A', seed: 3 }), id: 'h1' }], flags: {}, worldMap: carteAuSite({ rangee: RUINEE }) } });
    b.setState((s) => avecLaPosition(s, { lieu: RUINES }));
    b.actions.franchirLaGarde(VAGUES[0].id);
    expect(b.getState().sitesVisites[RUINES]).toEqual({ rangee: RUINEE, surPiste: false, closes: [], vaincues: [VAGUES[0].id] });
    b.actions.entrerAuSite();
    expect(refusDeFouillerLeSite(b.getState(), 'h1', FOUILLES.aTestRepetable)).toBeNull();
    b.actions.fouillerLeSite('h1', FOUILLES.aTestRepetable);
    draineCascade(b.getState, 10, () => 2);
    expect(siteEnVue(b.getState())?.fouilles[0]?.activite).toBe(VAGUES[1].id);
  });

  it('la compagnie fouille jour après jour, sa vague monte, et la défense manquée coûte son jour : elle se retente le lendemain (MyEdO/game#7616)', () => {
    const b = bancDeLaCompagnie(2);
    visiterLeSite(b.getState, b.setState as never, 'c-ia');
    const jets = b.getState().journal.flatMap((e) => (e.sorte === 'jet' && 'difficulte' in e.camp.sujet ? [{ sur: e.camp.sujet.difficulte, reussi: e.reussi }] : []));
    const s = b.getState();
    const manquees = jets.flatMap((jet, i) => (jet.sur !== FOUILLE && !jet.reussi && jets[i + 1] ? [[jet.sur, jets[i + 1].sur]] : []));
    expect(manquees.length, jets.map((j) => `${j.sur} ${j.reussi ? 'OK' : 'KO'}`).join(' | ')).toBeGreaterThan(0);
    for (const [vague, suivante] of manquees) expect(suivante, 'la même vague').toBe(vague);
    expect({
      jours: jets.filter((j) => j.sur !== FOUILLE).length,
      fouilles: jets.filter((j) => j.sur === FOUILLE).length > 1,
      derniereVague: jets.some((j) => j.sur === VAGUES[1].difficulte),
      visitee: s.compagnies[0].pilotage?.expedition?.visitee,
      sitesVisites: s.sitesVisites[RUINES],
    }).toEqual({
      jours: joursParSemaine(s.catalogue),
      fouilles: true,
      derniereVague: true,
      visitee: true,
      sitesVisites: { rangee: RUINEE, surPiste: false, closes: [] },
    });
  });

  it('envoie qui a la meilleure cible, ses États comptés : le plus habile épuisé laisse sa place (MyEdO/game#7616)', () => {
    const premier = (extenue: number) => {
      const b = bancDeLaCompagnie(2, RUINEE, 20);
      const [c] = b.getState().compagnies;
      const { heros } = c.reserve[0];
      const habile = { ...heros, id: 'r2', label: 'r2', characteristics: { ...heros.characteristics, initiative: heros.characteristics.initiative + 15 }, conditions: extenue ? [{ id: COND.extenue, value: extenue }] : [] };
      b.setState({ compagnies: [{ ...c, reserve: [...c.reserve, { heros: habile, lieu: null }] }] });
      visiterLeSite(b.getState, b.setState as never, 'c-ia');
      return b.getState().journal.flatMap((e) => (e.sorte === 'jet' && 'difficulte' in e.camp.sujet ? [e.camp.nom] : []))[0];
    };
    expect([premier(0), premier(4)]).toEqual(['r2', 'r1']);
  });

  it('la fouille, dont l’échec ne coûte rien, se tente à la moindre chance ; épuisé, nul ne se risque à la défense, et la visite finit sans jet (MyEdO/game#7616)', () => {
    const jets = (initiative: number, extenue: number) => {
      const b = bancDeLaCompagnie(2, RUINEE, initiative);
      const [c] = b.getState().compagnies;
      b.setState({ compagnies: [{ ...c, reserve: c.reserve.map((r) => ({ ...r, heros: { ...r.heros, conditions: extenue ? [{ id: COND.extenue, value: extenue }] : [] } })) }] });
      visiterLeSite(b.getState, b.setState as never, 'c-ia');
      return [new Set(difficultesDesJets(b)), b.getState().compagnies[0].pilotage?.expedition?.visitee] as const;
    };
    const [tentees, visitee] = jets(12, 0);
    expect([tentees.has(FOUILLE), visitee]).toEqual([true, true]);
    expect(jets(1, 9)).toEqual([new Set(), true]);
  });

  it('un site demande ses défenses et ses fouilles tant qu’une fouille reste offerte ; de rangée inconnue, rien (MyEdO/game#7616)', () => {
    const demande = (rangee: string | undefined, closes: string[] = []) => {
      const b = bancDeLaCompagnie(2);
      const lieu = garanti(carteAuSite(rangee ? { rangee } : {}).places.find((p) => p.id === RUINES), RUINES, 'lieu du site');
      return activitesDuSite({ ...b.getState(), sitesVisites: closes.length ? { [RUINES]: { rangee: rangee!, surPiste: false, closes } } : {} }, lieu).map((d) => d.id);
    };
    expect(demande(RUINEE)).toEqual([...VAGUES.map((v) => v.id), FOUILLES.aTestRepetable]);
    expect([demande(undefined), demande(RUINEE, [FOUILLES.aTestRepetable])]).toEqual([[], []]);
  });

  it('le journal dit la trouvaille d’un jour avant les jets du jour suivant', () => {
    const b = bancDeLaCompagnie(GRAINE_A_TROUVAILLES);
    visiterLeSite(b.getState, b.setState as never, 'c-ia');
    const ordre = b.getState().journal.flatMap((e) => {
      if (e.sorte === 'jet' && 'difficulte' in e.camp.sujet) return [`${e.camp.sujet.difficulte === FOUILLE ? 'fouille' : 'vague'} ${e.reussi ? 'OK' : 'KO'}`];
      return e.sorte === 'fait' && e.fait.genre === 'possession' && 'trapping' in e.fait.objet && e.fait.objet.trapping === OBJETS.or ? [`or ${e.fait.valeur}`] : [];
    });
    const apresLaTrouvaille = ordre.flatMap((x, i) => (x === 'fouille OK' ? [ordre[i + 1]] : []));
    expect(new Set(apresLaTrouvaille), ordre.join(' | ')).toEqual(new Set(['or 1']));
  });

  it('un jour sans jet finit la visite : la fouille sans Test ni jour qui ne trouve rien est close', () => {
    const b = bancDeLaCompagnie(2, VAINE);
    visiterLeSite(b.getState, b.setState as never, 'c-ia');
    const s = b.getState();
    expect([s.compagnies[0].pilotage?.expedition?.visitee, s.sitesVisites[RUINES]]).toEqual([true, { rangee: VAINE, surPiste: false, closes: [FOUILLE_VAINE] }]);
  });

  it('la visite tient dans la semaine du tour : sous des défenses qui réussissent toujours, elle finit après autant de jours que la semaine (MyEdO/game#7129)', () => {
    const b = bancDeLaCompagnie(2, RUINEE, 90);
    reglerLaPartie('test-bandes-auto', 'off');
    reglerLaPartie('test-plus-de-100', true);
    let ecritures = 0;
    const set = ((...args: Parameters<typeof b.setState>) => {
      if (++ecritures > 5000) throw new Error('visite sans fin');
      return b.setState(...args);
    }) as never;
    visiterLeSite(b.getState, set, 'c-ia');
    const jets = difficultesDesJets(b);
    const s = b.getState();
    expect({
      jours: jets.filter((d) => d !== FOUILLE).length,
      defensesManquees: b.getState().journal.filter((e) => e.sorte === 'jet' && 'difficulte' in e.camp.sujet && e.camp.sujet.difficulte !== FOUILLE && !e.reussi).length,
      visitee: s.compagnies[0].pilotage?.expedition?.visitee,
    }, jets.join(' ')).toEqual({ jours: joursParSemaine(s.catalogue), defensesManquees: 0, visitee: true });
  });

  it('une rangée répétable sans fouille de défense est refusée à la frontière de la donnée', () => {
    const refusSurRepetable = (fouilles: string[]) => {
      const r = parserSousCatalogue(rangeeSchema, rangeeDeFixture('site-fixture-sans-fin', fouilles), catalogueDuProcessus());
      return r.success ? [] : r.error.issues.filter((i) => i.path.join('.') === 'repetable').map((i) => i.message);
    };
    expect(refusSurRepetable([FOUILLES.aTestRepetable]), 'sans défense').toHaveLength(1);
    expect(refusSurRepetable([VAGUES[0].id, FOUILLES.aTestRepetable]), 'avec sa défense').toEqual([]);
  });
});
