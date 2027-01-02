/** Le banc de la tranche (`mesure.ts`) : le relevé d'une graine sur la partie de Skeggi, et le jugement des lignes du critère
 *  sous des graines. */
import { describe, expect, it } from 'vitest';
import { idDeLieuSchema, objectifsDeLOffre, type FaitDuTour } from '../../../src/noyau';
import {
  BORNES,
  combatsEtBrasDeFer,
  contratsAffiches,
  contratsRemplisParLIA,
  cranDeHarkon,
  enSecondesDeReference,
  jugerLaTranche,
  mesurerLaTranche,
  puissancesEnPlace,
  ventesDuTour,
  type ReleveDeLaTranche,
} from '../mesure';
import { ouvrirAuDepartRetenu } from '../../../src/hote/departsRetenus.testkit';
import { partie } from '../skeggi';

/** Un relevé fabriqué de `pnj` PNJ à Skeggi et de `contrats` contrats remplis par l'IA, les autres lectures dans leurs
 *  bornes. */
const releve = (pnj: number, contrats = 1): ReleveDeLaTranche => ({
  graine: pnj, compagniesActives: [5], orTotal: [100, 150], pnjASkeggi: pnj, duree: 1, etalon: 1, sauvegarde: 1, expeditionVersPahuax: 1, expeditionsParties: 3, expeditionsRentrees: 1, faitsSansCause: 0, griefsDeplaces: 0, reponsesLevees: 0,
  puissancesEnPlace: 1, ventesAContrepartie: 1, combats: [], brasDeFer: 0, contratsRemplisParLIA: contrats, cranDeHarkon: 3,
});

describe('le banc de la tranche', () => {
  it('relève une graine jusqu’à sa première fin de mois : les compagnies pilotées, l’or de la partie au départ et à la fin du mois, les PNJ de la région skeggi, la durée et les octets écrits', () => {
    const r = mesurerLaTranche(1, 1);
    expect(r.graine).toBe(1);
    expect(r.compagniesActives).toHaveLength(1);
    expect(r.compagniesActives[0]).toBeGreaterThan(0);
    expect(r.orTotal).toHaveLength(2);
    expect(r.orTotal[0]).toBeGreaterThan(0);
    expect(r.pnjASkeggi).toBeGreaterThan(0);
    expect(r.duree).toBeGreaterThan(0);
    expect(r.etalon).toBeGreaterThan(0);
    expect(r.sauvegarde).toBeGreaterThan(0);
  }, 120_000);

  it('compte les puissances en place par faction : la compagnie relevée tient pour sa faction ; une faction sans compagnie n’y est pas (MyEdO/game#7129)', () => {
    const o = ouvrirAuDepartRetenu(partie)(1);
    try {
      const debut = o.partie.etat();
      const negociant = 'maisonnee-du-negociant';
      const depart = puissancesEnPlace(debut, debut);
      const relevee = { ...debut, compagnies: debut.compagnies.map((c) => (c.faction === negociant ? { ...c, id: `${c.id}-relevee` } : c)) };
      expect(puissancesEnPlace(debut, relevee), 'sa compagnie de départ remplacée par sa levée, il tient pour sa faction').toBe(depart);
      const eteinte = { ...debut, compagnies: debut.compagnies.filter((c) => c.faction !== negociant) };
      expect(puissancesEnPlace(debut, eteinte), 'sans compagnie de sa faction, elle n’est plus en place').toBeLessThan(depart);
    } finally {
      o.partie.fermer();
    }
  });

  it('compte la vente à l’étal d’une compagnie qui le tient avant le tour, même partie dans le tour : la vente précède tout départ (MyEdO/game#7129)', () => {
    const o = ouvrirAuDepartRetenu(partie)(1);
    try {
      const debut = o.partie.etat();
      const etal = debut.compagnies.find((c) => c.faction === 'maisonnee-du-negociant')!;
      const vendeur = debut.compagnies.find((c) => c.faction === 'defricheurs-du-cap')!;
      const objet = vendeur.reserve[0].heros.items![0];
      const portant = (c: typeof etal, items: typeof objet[]) => ({ ...c, reserve: c.reserve.map((m, i) => (i === 0 ? { ...m, heros: { ...m.heros, items } } : m)) });
      const apres = {
        ...debut,
        compagnies: debut.compagnies.map((c) =>
          c.id === vendeur.id ? portant(c, c.reserve[0].heros.items!.slice(1))
          : c.id === etal.id ? { ...portant(c, [...(c.reserve[0].heros.items ?? []), objet]), position: { lieu: idDeLieuSchema.parse('stockade') } }
          : c),
      };
      expect(ventesDuTour(debut, apres), 'l’objet passé du Défricheur au négociant parti de la Playa').toBe(1);
    } finally {
      o.partie.fermer();
    }
  });

  it('relève les combats par paire de factions, en ville et hors de la ville, et les bras de fer, sur des faits fabriqués (MyEdO/game#7191)', () => {
    const o = ouvrirAuDepartRetenu(partie)(1);
    try {
      const debut = o.partie.etat();
      const designe = (id: string) => ({ id, nom: id });
      const route = debut.worldMap!.routes.find((r) => r.id === 'piste-playa-cast-away')!;
      const faits: FaitDuTour[] = [
        { genre: 'rencontre', numero: 1, lieu: designe('stockade'), minute: 0, camps: [[designe('b1'), designe('b2')], [designe('m1')]] },
        { genre: 'rencontre', numero: 1, route: [designe(route.a.id), designe(route.b.id)], idDeRoute: route.id, minute: 0, camps: [[designe('m1')], [designe('b1')]] },
        { genre: 'rencontre', numero: 1, lieu: designe('stockade'), minute: 0, camps: [[designe('x1')], [designe('m1')]] },
        { genre: 'bras-de-fer', numero: 1, lieu: designe('stockade'), camps: [[designe('b1')], [designe('m1')]], dr: [1, 0], vainqueurs: [designe('b1')] },
      ];
      const factions = new Map([['b1', 'bande'], ['b2', 'bande'], ['m1', 'maisonnee'], ['x1', undefined]]);
      expect(combatsEtBrasDeFer({ ...debut, faitsDuTour: faits.map((fait, rang) => ({ rang, fait })) }, factions), 'Skeggi en ville, la piste de Cast-away hors de la ville').toEqual({
        combats: [{ paire: ['bande', 'maisonnee'], enVille: 1, horsVille: 1 }, { paire: ['maisonnee', '—'], enVille: 1, horsVille: 0 }],
        brasDeFer: 1,
      });
    } finally {
      o.partie.fermer();
    }
  });

  it('relève les contrats nés d’un besoin remplis par une compagnie de l’IA, sur des faits fabriqués : l’objectif que pose l’offre d’un contrat offert avant lui (MyEdO/game#7007)', () => {
    const o = ouvrirAuDepartRetenu(partie)(1);
    try {
      const debut = o.partie.etat();
      const designe = (id: string) => ({ id, nom: id });
      const lieu = debut.worldMap!.places.find((p) => p.services?.some((e) => e.offres?.some((x) => objectifsDeLOffre(x, debut.catalogue).size > 0)))!;
      const etablissement = lieu.services!.find((e) => e.offres?.some((x) => objectifsDeLOffre(x, debut.catalogue).size > 0))!;
      const offre = etablissement.offres!.find((x) => objectifsDeLOffre(x, debut.catalogue).size > 0)!;
      const [objectif] = objectifsDeLOffre(offre, debut.catalogue);
      const rempli = (porteur: string, id = objectif): FaitDuTour => ({ genre: 'objectif-rempli', numero: 1, porteur: designe(porteur), objectif: designe(id), paye: 0, enEntier: true });
      const faits: FaitDuTour[] = [
        rempli('ia'),
        { genre: 'contrat-offert', numero: 1, contrat: designe(offre.id), etablissement: designe(etablissement.id), lieu: designe(lieu.id) },
        rempli('ia'),
        rempli(debut.compagnieDuGroupe),
        rempli('un-heros'),
        rempli('ia', 'un-autre-objectif'),
      ];
      const etat = { ...debut, faitsDuTour: faits.map((fait, rang) => ({ rang, fait })), worldMap: null };
      const remplis = (affiches: ReturnType<typeof contratsAffiches>) => contratsRemplisParLIA(etat, new Set(['ia', debut.compagnieDuGroupe]), new Map(affiches));
      expect(remplis(contratsAffiches(debut)), 'le seul rempli par l’IA après l’offre, de l’objectif qu’elle pose, l’offre retirée depuis (MyEdO/game#8005)').toBe(1);
      expect(remplis([]), 'une offre que la partie n’a jamais affichée').toBe(0);
      const tableau = debut.worldMap!.places.find((p) => p.services?.some((e) => e.kind.id === 'tableau-d-annonces'))!;
      const recherche = { ...debut, compagnies: debut.compagnies.map((c, i) => (i === 1 ? { ...c, reserve: c.reserve.map((r) => ({ ...r, heros: { ...r.heros, casier: { mandats: [{ lieu: tableau.id, vivant: 240 }] } } })) } : c)) };
      expect(contratsAffiches(recherche).length - contratsAffiches(debut).length, 'une prime par recherché au tableau (MyEdO/game#8005)').toBe(debut.compagnies[1].reserve.length);
    } finally {
      o.partie.fermer();
    }
  });

  it('lit le plus haut cran que Harkon atteint, de bas en haut ; un cran sauté ou une autre faction ne compte pas (MyEdO/game#8124)', () => {
    type EtatLu = Parameters<typeof cranDeHarkon>[0];
    const reglageDuTour = { politiques: { harkon: ['regner', 'marcher', 'lever', 'chercher', 'rassembler'].map((valeur) => ({ valeur })) } } as unknown as EtatLu['reglageDuTour'];
    const lu = (...crans: string[]) => cranDeHarkon({ reglageDuTour, faitsDuTour: crans.map((c, rang) => {
      const [id, faction = 'harkon'] = c.split('/');
      return { rang, fait: { numero: rang, origine: null, genre: 'politique', faction: { id: faction, nom: faction }, choix: { id, nom: id } } } as unknown as EtatLu['faitsDuTour'][number];
    }) });
    expect([lu(), lu('chercher', 'lever', 'marcher'), lu('chercher', 'lever', 'marcher', 'rassembler', 'chercher'), lu('chercher', 'regner/autre', 'lever')]).toEqual([0, 3, 3, 2]);
    expect([lu('lever', 'marcher'), lu('chercher', 'marcher')]).toEqual([3, -1]);
  });

  it('juge chaque ligne : tenue à sa part des graines, hors borne en deçà ; refuse un nombre de graines hors pas de cinq', () => {
    const pnj = BORNES.find((l) => l.libelle === 'PNJ à Skeggi')!;
    const aQuatreCinquiemes = [{ ...pnj, part: 4 / 5 }];
    expect(jugerLaTranche([10, 10, 10, 10, 99].map((pnj) => releve(pnj)), aQuatreCinquiemes)[0]).toMatchObject({ etat: 'tenue', tenues: 4 });
    expect(jugerLaTranche([10, 10, 10, 99, 99].map((pnj) => releve(pnj)), aQuatreCinquiemes)[0]).toMatchObject({ etat: 'hors-borne', tenues: 3 });
    expect(jugerLaTranche([10, 10, 10, 10, 10].map((pnj) => releve(pnj)), BORNES).map((l) => l.etat)).toEqual(BORNES.map(() => 'tenue'));
    const contrat = [BORNES.find((l) => l.libelle === 'Contrat né d’un besoin')!];
    expect(jugerLaTranche([1, 1, 1, 0, 0].map((n) => releve(10, n)), contrat)[0], 'un contrat rempli par l’IA sous trois graines sur cinq (MyEdO/game#7402)').toMatchObject({ etat: 'tenue', tenues: 3 });
    expect(jugerLaTranche([1, 1, 0, 0, 0].map((n) => releve(10, n)), contrat)[0], 'sous deux graines sur cinq').toMatchObject({ etat: 'hors-borne', tenues: 2 });
    expect(() => jugerLaTranche([10, 10, 10, 10].map((pnj) => releve(pnj)), BORNES)).toThrow('multiple de cinq');
  });

  it('juge la durée à la machine de référence : la même course sur une machine deux fois plus lente se juge pareil ; plus de calcul au même étalon la rougit (MyEdO/game#7331)', () => {
    const lignes = BORNES.filter((l) => l.libelle.startsWith('Durée'));
    const juger = (duree: number, etalon: number) => jugerLaTranche(enSecondesDeReference([1, 2, 3, 4, 5].map((n) => ({ ...releve(n), duree, etalon }))), lignes).map((l) => l.etat);
    const [rapide, lente] = [0.05, 0.1];
    const tenue = 1000 * rapide;
    expect(juger(tenue, rapide)).toEqual(['tenue']);
    expect(juger(tenue * 2, lente)).toEqual(['tenue']);
    expect(juger(tenue * 4, rapide)).toEqual(['hors-borne']);
    expect(juger(tenue * 8, lente)).toEqual(['hors-borne']);
  });
});
