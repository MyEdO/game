/**
 * LE CATALOGUE DE LA PARTIE (#5069, #5063, #5081) : la partie le possède (`CatalogueDeLaPartie`), il entre par ses
 * entrées (`EntreesDeLaPartie.catalogue`), `recomposer` le remplace ; son propriétaire le recompose sous ses règles au
 * branchement et à chaque écriture au seam tant qu'il est branché, si les documents ont changé (fossile 5). Les règles
 * lues par le moteur (`rule`), le catalogue du processus (`catalogueDuProcessus`) et les mémos clés sur les règles
 * suivent la partie branchée.
 */
import { afterEach, describe, expect, it, onTestFinished, vi } from 'vitest';
import { creerPartie, etatInitialDuJeu } from './index';
import * as horloge from '../engine/clock';
import { chargerLaSave, exporterLaSauvegarde, lireSave, snapshotSave } from './persistance/save';
import { appliquerLInstantane, instantaneDeLaCoop } from './coop';
import { resetRule, rule, setRule, type RegleOptionnelleId } from '../engine/policy';
import { findTrappingEnVente, trappingsInstanciables } from '../data';
import { composerLeJeu } from '../hote/catalogue';
import { ENTREES_DU_BANC, JEU_DE_TEST, ouvrirLeBanc } from './banc.testkit';
import { nouvellesEntrees, ouvrirAuGroupe } from '../hote/partie';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { bibliothequeDe, entreeDe } from '../data/schemas/catalogue/catalogue';
import { catalogueDeTest, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { datasetArray, resetData, setDataset } from '../data/overrides';
import { idDeFixture } from '../data/idDeFixture.testkit';
import { emptyNarratif } from './monde/campaignNarratif';
import { emptyScene } from './monde/scene';
import { objetDuNarratif, objetInstanciableDuNarratif } from './monde/resolveursDuNarratif';
import { recruterLEquipage } from './portFlow';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { avecLaPosition } from './compagnies';

/** Une règle booléenne de fixture, déclarée par la suite. */
const REGLE_DE_FIXTURE: NonNullable<LivreDeTest['reglesOptionnelles.json']>[number] = {
  id: idDeFixture('regleOptionnelle', 'regle-de-fixture-du-catalogue'), type: 'reglesOptionnelles', label: 'Règle de fixture',
  ref: 'LDB 12 l.127', source: { book: idDeFixture('book', 'livre-de-test'), page: 1 }, group: 'Test', kind: 'flag', default: false,
};

afterEach(() => resetData());

/** Une écriture au seam qui ne change aucune entrée. */
const ecrireAuSeam = (): void => setDataset('mutations', [...datasetArray('mutations')]);

describe('le catalogue de la partie', () => {
  it('s’ouvre sur le catalogue de ses entrées, que `recomposer` remplace', () => {
    const entre = catalogueDeTest({});
    const partie = creerPartie(etatInitialDuJeu(), { ...ENTREES_DU_BANC, catalogue: entre });
    try {
      expect(partie.etat().catalogue).toBe(entre);
      const recu = catalogueDeTest({});
      partie.recomposer(recu);
      expect(partie.etat().catalogue).toBe(recu);
      expect(partie.etat().catalogue).not.toBe(entre);
    } finally {
      partie.fermer();
    }
  });

  it('sauvegarde, charge et transmet l’horloge d’une partie au catalogue sans mois', () => {
    const catalogue = catalogueDeTest({});
    const debut = 8 * horloge.MINUTES_PER_DAY + 320;
    const depart = etatInitialDuJeu(debut);
    const partie = creerPartie(depart, { ...ENTREES_DU_BANC, catalogue });
    const calculDuDepart = vi.spyOn(horloge, 'campaignStart');
    try {
      const etat = partie.etat();
      const save = snapshotSave(etat, '2026-12-01T00:00:00Z');
      const instantane = instantaneDeLaCoop(etat);
      expect(save.gameTime).toBe(debut);
      expect(save.data).toMatchObject({ gameTime: debut, lastUpkeepDay: 8, derniereAubeDeLaReserve: 7 });
      expect(chargerLaSave(save, catalogue).etat.gameTime).toBe(debut);
      expect(instantane).toMatchObject({ gameTime: debut, lastNightDay: 8, travelDayHours: { day: 8 } });
      expect(appliquerLInstantane(instantane, etatInitialDuJeu(0)).etat.gameTime).toBe(debut);
      expect(appliquerLInstantane({}, depart).etat.gameTime).toBe(debut);
      expect(calculDuDepart).not.toHaveBeenCalled();
    } finally {
      calculDuDepart.mockRestore();
      partie.fermer();
    }
  });

  it('recrute puis charge les registres du bord sous l’effectif du catalogue reçu (MDG 12 l.85 ; MDG 14 l.293-302)', () => {
    const banc = ouvrirLeBanc();
    const profil = entreeDe('vehicles', 'cogue', banc.getState().catalogue)!;
    const coque = profil.ship!;
    const catalogueDuNavire = (crew: number) => catalogueDeTest({
      'vehicles.json': [{ ...profil, ship: { ...coque, crew } }],
    });
    const a = catalogueDuNavire(coque.crew + 2);
    const b = catalogueDuNavire(coque.crew + 1);
    const recueillisSansSolde = [{ roleId: 'navigateur', count: 1 }];
    banc.setState({
      ...avecLaPosition(banc.getState(), { lieu: lieuDeTest('quai') }), worldMap: {
        id: 'mer-du-banc', label: 'Mer du banc', places: [{ id: lieuDeTest('quai'), label: 'Quai', pos: { x: 0, y: 0 }, scene: { id: 'quai' } }], routes: [],
      },
      vessel: {
        vehicleId: profil.id, escale: lieuDeTest('quai'), morale: { score: 75, lastMoraleWeek: 0, factors: [] },
        crew: [{ roleId: 'mousse', count: coque.crew - 1 }], recueillisSansSolde,
      },
    });
    const get: typeof banc.getState = () => ({ ...banc.getState(), catalogue: a });
    expect(entreeDe('vehicles', profil.id, catalogueDuProcessus())?.ship?.crew).toBe(coque.crew);
    recruterLEquipage(get, banc.setState, 'timonier', 2);
    const crew = [{ roleId: 'mousse', count: coque.crew - 1 }, { roleId: 'timonier', count: 2 }];
    expect(get().vessel).toMatchObject({ crew, recueillisSansSolde });

    const fichier = exporterLaSauvegarde(snapshotSave(get(), '2026-12-01T00:00:00Z'));
    const chargerSous = (catalogue: typeof a) => {
      const lue = lireSave(fichier, null, catalogue);
      if (typeof lue === 'string') throw new Error(lue);
      return chargerLaSave(lue, catalogue).etat.vessel;
    };
    expect(chargerSous(a)).toMatchObject({ crew, recueillisSansSolde });
    expect(chargerSous(b)).toMatchObject({ crew, recueillisSansSolde: [] });
  });

  it('ouvre au groupe sur le calendrier assemblé par l’hôte', () => {
    const leurre = ouvrirLeBanc({ catalogue: catalogueDeTest({}) });
    const { partie } = ouvrirAuGroupe(nouvellesEntrees({ graine: 1 }), JEU_DE_TEST, ENTREES_DU_BANC.persisterLeHeros);
    try {
      const etat = partie.etat();
      expect(leurre.getState().gameTime).toBe(0);
      expect(etat.gameTime).toBe(horloge.campaignStart(etat.catalogue));
      expect(etat.gameTime).not.toBe(0);
    } finally {
      partie.fermer();
    }
  });

  it('lance la scène depuis le calendrier de chacune des deux parties', () => {
    const bibliotheque = composerLeJeu({});
    const mois = bibliotheque['calendarMonths.json'];
    const parties = [15, 23].map((days) => {
      const catalogue = catalogueDeTest({ ...bibliothequeDe(bibliotheque), 'calendarMonths.json': [mois[0], { ...mois[1], days }] });
      const partie = creerPartie(etatInitialDuJeu(0), { ...ENTREES_DU_BANC, catalogue });
      onTestFinished(() => partie.fermer());
      return { catalogue, partie };
    });
    const calculDuDepart = vi.spyOn(horloge, 'campaignStart');
    try {
      const departs = parties.map(({ partie }, index) => {
        expect(partie.lancer({ projet: null, party: [], scene: emptyScene(`calendrier-${index}`) }).issue).toBe('appliquee');
        return partie.etat().gameTime;
      });
      expect(calculDuDepart.mock.calls).toEqual(parties.map(({ catalogue }) => [catalogue]));
      expect(departs).toEqual(parties.map(({ catalogue }) => horloge.campaignStart(catalogue)));
      expect(departs[0]).not.toBe(departs[1]);
    } finally {
      calculDuDepart.mockRestore();
    }
  });

  it('une écriture au seam le recompose sous ses règles, celui du processus avec lui', () => {
    const partie = creerPartie(etatInitialDuJeu(), ENTREES_DU_BANC);
    try {
      const ouvert = partie.etat().catalogue;
      expect(ouvert).toBe(catalogueDuProcessus());
      ecrireAuSeam();
      expect(partie.etat().catalogue).not.toBe(ouvert);
      expect(partie.etat().catalogue).toBe(catalogueDuProcessus());
    } finally {
      partie.fermer();
    }
  });

  it('les règles du moteur et le catalogue du processus suivent la partie branchée, jamais une partie suspendue', () => {
    setDataset('reglesOptionnelles', [...datasetArray('reglesOptionnelles'), REGLE_DE_FIXTURE]);
    const regle = { ...REGLE_DE_FIXTURE, id: REGLE_DE_FIXTURE.id as RegleOptionnelleId };
    const a = creerPartie(etatInitialDuJeu(), { ...ENTREES_DU_BANC, catalogue: composerLeJeu({ [regle.id]: !regle.default }) });
    try {
      expect(rule(regle.id)).toBe(!regle.default);
      expect(catalogueDuProcessus()).toBe(a.etat().catalogue);
      const b = creerPartie(etatInitialDuJeu(), ENTREES_DU_BANC);
      try {
        expect(rule(regle.id), 'la partie suspendue a prêté ses règles').toBe(regle.default);
        expect(catalogueDuProcessus()).toBe(b.etat().catalogue);
        a.etat();
        expect(rule(regle.id), 'rebranchée, la partie a perdu ses règles').toBe(!regle.default);
      } finally {
        b.fermer();
      }
    } finally {
      a.fermer();
    }
  });

  it('les mémos clés sur les règles se recalculent sous la partie branchée (`trappingsEnVente`)', () => {
    const bande = trappingsInstanciables().find((t) => t.remplace && t.gatedByRule?.id === 'armure-regles-rapides')!;
    const sous = creerPartie(etatInitialDuJeu(), { ...ENTREES_DU_BANC, catalogue: composerLeJeu({ 'armure-regles-rapides': true }) });
    try {
      expect(findTrappingEnVente(bande.id)?.id).toBe(bande.id);
      sous.recomposer(composerLeJeu({}));
      expect(findTrappingEnVente(bande.id), 'le mémo sert les règles d’avant `recomposer`').toBeUndefined();
      sous.recomposer(composerLeJeu({ 'armure-regles-rapides': true }));
      const sans = creerPartie(etatInitialDuJeu(), ENTREES_DU_BANC);
      try {
        expect(findTrappingEnVente(bande.id), 'le mémo sert les règles de la partie suspendue').toBeUndefined();
      } finally {
        sans.fermer();
      }
    } finally {
      sous.fermer();
    }
  });

  it('la partie fermée, les mémos clés sur les règles se recalculent sous les règles posées hors partie', () => {
    const bande = trappingsInstanciables().find((t) => t.remplace && t.gatedByRule?.id === 'armure-regles-rapides')!;
    setRule('armure-regles-rapides', true);
    try {
      expect(findTrappingEnVente(bande.id)?.id).toBe(bande.id);
      const partie = creerPartie(etatInitialDuJeu(), ENTREES_DU_BANC);
      expect(findTrappingEnVente(bande.id), 'le mémo sert les règles posées hors partie').toBeUndefined();
      partie.fermer();
      expect(findTrappingEnVente(bande.id)?.id, 'le mémo sert les règles de la partie fermée').toBe(bande.id);
    } finally {
      resetRule('armure-regles-rapides');
    }
  });

  it('les résolveurs narratifs sans catalogue suivent les écritures au seam', () => {
    const original = [...datasetArray('trappings')];
    onTestFinished(() => setDataset('trappings', original));

    const id = 'objet-prive-du-repli-narratif';
    const label = 'Objet privé du repli narratif';
    const resoudre = objetDuNarratif(null);
    const resoudreInstanciable = objetInstanciableDuNarratif(emptyNarratif());
    const libelles = () => [resoudre(id)?.label, resoudreInstanciable(id)?.label];

    expect(libelles()).toEqual([undefined, undefined]);
    setDataset('trappings', [...original, {
      id, label, categorie: 'trapping', subType: null,
      availability: null, price: null, qualities: [], source: { book: 'livre-de-base', page: 1 },
    }]);
    expect(libelles()).toEqual([label, label]);
    setDataset('trappings', original);
    expect(libelles()).toEqual([undefined, undefined]);
  });

  it('`recomposer` remplace le catalogue par celui reçu', () => {
    const partie = creerPartie(etatInitialDuJeu(), ENTREES_DU_BANC);
    try {
      const recu = catalogueDeTest({});
      partie.recomposer(recu);
      expect(partie.etat().catalogue).toBe(recu);
    } finally {
      partie.fermer();
    }
  });

  it('après `fermer`, aucune écriture au seam ne le repose', () => {
    const partie = creerPartie(etatInitialDuJeu(), ENTREES_DU_BANC);
    const ferme = partie.etat().catalogue;
    partie.fermer();
    ecrireAuSeam();
    expect(partie.etat().catalogue).toBe(ferme);
  });

  it('une partie suspendue garde le sien sous une écriture faite ailleurs, et le reçoit à jour rebranchée', () => {
    const suspendue = creerPartie(etatInitialDuJeu(), ENTREES_DU_BANC);
    const garde = suspendue.etat().catalogue;
    let ecritures = 0;
    suspendue.abonner(() => { ecritures++; });
    const branchee = creerPartie(etatInitialDuJeu(), ENTREES_DU_BANC);
    try {
      ecrireAuSeam();
      expect(branchee.etat().catalogue).toBe(catalogueDuProcessus());
      expect(ecritures, 'la partie suspendue a reçu une écriture').toBe(0);
      const rebranchee = suspendue.etat().catalogue;
      expect(rebranchee).not.toBe(garde);
      expect(rebranchee).toBe(catalogueDuProcessus());
    } finally {
      branchee.fermer();
      suspendue.fermer();
    }
  });

  it('un abonné qui relit sa partie pendant la repose d’une autre ouverture la relit sans lever', () => {
    const a = creerPartie(etatInitialDuJeu(), ENTREES_DU_BANC);
    let une = true;
    a.abonner(() => {
      if (une) {
        une = false;
        a.etat();
      }
    });
    const b = creerPartie(etatInitialDuJeu(), ENTREES_DU_BANC);
    try {
      ecrireAuSeam();
      expect(() => a.etat()).not.toThrow();
      expect(() => b.etat()).not.toThrow();
      expect(() => a.etat()).not.toThrow();
    } finally {
      a.fermer();
      b.fermer();
    }
  });

  it('chaque partie garde ses règles maison dans son catalogue, à travers suspension et rebranchement', () => {
    setDataset('reglesOptionnelles', [...datasetArray('reglesOptionnelles'), REGLE_DE_FIXTURE]);
    const regle = REGLE_DE_FIXTURE;
    const valeur = !regle.default;
    const a = creerPartie(etatInitialDuJeu(), { ...ENTREES_DU_BANC, catalogue: composerLeJeu({ [regle.id]: valeur }) });
    const b = creerPartie(etatInitialDuJeu(), ENTREES_DU_BANC);
    try {
      expect(b.etat().catalogue.regles[regle.id]).toBeUndefined();
      expect(a.etat().catalogue.regles[regle.id]).toBe(valeur);
      expect(b.etat().catalogue.regles[regle.id]).toBeUndefined();
      expect(a.etat().catalogue.regles[regle.id]).toBe(valeur);
    } finally {
      a.fermer();
      b.fermer();
    }
  });

  it('`recomposer` sur une partie suspendue la branche et lui pose le catalogue reçu, l’autre garde le sien', () => {
    const suspendue = creerPartie(etatInitialDuJeu(), ENTREES_DU_BANC);
    const autre = creerPartie(etatInitialDuJeu(), ENTREES_DU_BANC);
    try {
      const sien = autre.etat().catalogue;
      const recu = catalogueDeTest({});
      suspendue.recomposer(recu);
      expect(suspendue.etat().catalogue).toBe(recu);
      expect(autre.etat().catalogue).toBe(sien);
    } finally {
      suspendue.fermer();
      autre.fermer();
    }
  });
});
