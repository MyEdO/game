/** La recette du projet ubersreik (MyEdO/game#5994) : la partie s'ouvre sur le plan d'Ubersreik, chaque compagnie de
 *  départ à son quartier, ralliée à sa faction ; quelques jours à la graine 1 donnent des marches et des délits, sans
 *  combat dans la rue ; la partie sauvée puis rechargée par son point d'entrée rejoue le jour suivant à l'identique de la
 *  partie qui ne l'a pas été ; des gredins pris sont détenus, jugés, punis et rendus (MyEdO/game#7420) ; des
 *  héros y passent de la contrebande (MyEdO/game#7473). */
import { afterAll, describe, expect, it } from 'vitest';
import {
  exporterLaSauvegarde,
  lireSave,
  toBrass,
  placeDuHeros,
  placeServices,
  paquetDuJeu,
} from '../../../src/noyau';
import type { ScheduledEffect } from '../../../src/noyau/pendings/echeances';
import { estDetention } from '../../../src/noyau/compagnies';
import type { SaveGame } from '../../../src/noyau';
import { tousLesHerosDeScenario } from '../../../src/scenes/test-scenarios/_heros';
import { idsDeTest } from '../../../src/engine/idsDeTest.testkit';
import type { RencontreJouee } from '../../../src/hote/tour';
import type { PartieAuGroupe } from '../../../src/hote/partie';
import { validerLeLotDeDes } from '../../../src/noyau/cargaison.testkit';
import { sousLaCadence } from '../../../src/hote/cadence.testkit';
import { ENC, enContrebande, type Contrebandiers } from '../../../src/contrebande.testkit';
import adresses from '../adresses.json';
import { ubersreik } from '../contenu';
import { ouvrirAuDepartRetenu } from '../../../src/hote/departsRetenus.testkit';
import { jouerLeTour, partie, projeterLaPartie, recharger, sauver } from '../partie';

const DATE = '2026-01-01T00:00:00.000Z';
/** La région à plan de la ville. */
const VILLE = 'ubersreik';

/** Les compagnies de l'IA de `o` et leur position. */
const positions = (o: PartieAuGroupe) =>
  structuredClone(o.partie.etat().compagnies.filter((c) => c.pilotage).map(({ id, position }) => ({ id, position })));
/** Ce que le monde de `o` garde d'un tour : compagnies, tenants, tour, date et prochain id. */
const etatDuMonde = (o: PartieAuGroupe) => {
  const { compagnies, tenants, tourDeCampagne, gameTime, prochainId } = o.partie.etat();
  return structuredClone({ compagnies, tenants, tourDeCampagne, gameTime, prochainId });
};
/** La rencontre jouée sans les pas de son combat : ce qui se compare d'un rejeu à l'autre. */
const sansPas = ({ combat: { pas: _, ...combat }, ...r }: RencontreJouee) => ({ ...r, combat });

const ouvrir = ouvrirAuDepartRetenu(partie), o = ouvrir(1);
afterAll(() => o.partie.fermer());

describe('recette du projet ubersreik (MyEdO/game#5994)', () => {
  it('le plan d’Ubersreik : un lieu projeté par quartier, chaque compagnie de départ à son quartier ou à son fief, ralliée à sa faction', () => {
    const carte = o.partie.etat().worldMap!;
    const quartiers = carte.places.filter((p) => p.region?.id === VILLE).map((p) => p.id);
    expect(projeterLaPartie(o).monde!.lieux.map((l) => l.id)).toEqual(expect.arrayContaining(quartiers));
    const attendues = carte.places.flatMap((p) => (p.compagnies ?? []).map((c) => ({ label: c.label, faction: c.faction?.id, position: { lieu: p.id } })));
    const posees = o.partie.etat().compagnies.filter((c) => c.pilotage).map(({ label, faction, position }) => ({ label, faction, position }));
    expect(posees).toEqual(attendues);
  });

  it('chaque établissement du plan offre ses services au groupe : l’auberge de la Maison du Pont, dormir et s’informer (#5476)', () => {
    const { worldMap, catalogue } = o.partie.etat();
    const offres = (lieu: string, etablissement: string) =>
      placeServices(worldMap!.places.find((p) => p.id === lieu)!, undefined, catalogue).find((sv) => sv.id === etablissement)?.offres.map((x) => x.id);
    expect(offres('artisans', 'maison-du-pont')).toEqual(['dormir', 'informations']);
  });

  // MSRC 40 l.229
  it('l’adresse « Les quais » mène au marché de Teubrücke : le groupe y entre et trouve des cargaisons à acheter (#6085)', () => {
    const quais = adresses.find((a) => a.id === 'quais')!;
    const { scenes, worldMap } = paquetDuJeu(ubersreik);
    const lieu = worldMap!.places.find((p) => p.id === quais.lieu)!;
    const { partie } = ouvrir(3);
    try {
      const jeu = partie.etat();
      jeu.fixerLeGroupe(tousLesHerosDeScenario(idsDeTest).slice(0, 4));
      jeu.chargerLeProjet({ scenes, entryId: lieu.scene!.id, worldMap, projet: null });
      jeu.ouvrirLeLieu();
      jeu.ensemencerLeTirage(1);
      jeu.prendreLOffre(quais.service as Parameters<typeof jeu.prendreLOffre>[0], 'entrer' as Parameters<typeof jeu.prendreLOffre>[1]);
      validerLeLotDeDes(partie.etat);
      const marche = partie.etat().landMarket;
      expect(marche).toMatchObject({ placeId: 'teubrucke', market: { taille: 3, richesse: 4, produits: ['armement', 'commerce-terre', 'metal'] } });
      expect(marche!.offers.map((x) => x.cargoId)).toEqual(expect.arrayContaining(['armement', 'metal']));
    } finally {
      partie.fermer();
    }
  });

  it('trois jours à la graine 1 : des marches, des délits, et personne ne se bat dans la rue (MyEdO/game#7195)', () => {
    const depart = positions(o);
    const jouees = Array.from({ length: 3 }, () => jouerLeTour(o).rencontres).flat();
    expect(o.partie.etat().tourDeCampagne?.numero, 'trois tours clos').toBe(4);
    const marchees = positions(o).filter((c, i) => JSON.stringify(c.position) !== JSON.stringify(depart[i].position));
    expect(marchees.length, 'des compagnies ont marché').toBeGreaterThan(0);
    expect(o.partie.etat().faitsDuTour.some(({ fait }) => fait.genre === 'delit'), 'des délits').toBe(true);
    const enVille = new Set<string>(o.partie.etat().worldMap!.places.filter((p) => p.region?.id === VILLE).map((p) => p.id));
    expect(jouees.filter((r) => 'lieu' in r && enVille.has(r.lieu.lieu)), 'aucune rencontre jouée en ville').toEqual([]);
  }, 120_000);

  it('sauvée puis rechargée, la partie rejoue le jour suivant à l’identique de la partie qui ne l’a pas été', () => {
    const lue = lireSave(exporterLaSauvegarde(sauver(o, DATE)), null);
    if (typeof lue === 'string') throw new Error(`sauvegarde refusée : ${lue}`);
    const rechargee = recharger(lue);
    try {
      expect(etatDuMonde(rechargee), 'le monde rechargé').toEqual(etatDuMonde(o));
      const rejouees = jouerLeTour(rechargee).rencontres.map(sansPas);
      expect(rejouees, 'les mêmes rencontres').toEqual(jouerLeTour(o).rencontres.map(sansPas));
      expect(etatDuMonde(rechargee), 'le même monde').toEqual(etatDuMonde(o));
    } finally {
      rechargee.partie.fermer();
    }
  }, 60_000);

  it('des gredins valides au poste pour un délit Modéré : aux cellules le lendemain, jugés six jours après, et rendus à leur bande, leur peine purgée (MyEdO/game#7420)', () => {
    const lue = JSON.parse(exporterLaSauvegarde(sauver(o, DATE))) as SaveGame;
    const { gameTime, scheduledEffects } = lue.data;
    const POSTE = { lieu: o.partie.etat().worldMap!.places.find((p) => p.services?.some((sv) => sv.id === 'caserne-du-guet'))!.id, etablissement: 'caserne-du-guet' as never };
    const bandes = lue.data.compagnies!.filter((c) => c.faction === 'gangs-du-baron');
    const pris = bandes.flatMap((c) => c.reserve.filter(({ heros }) => !heros.dead && !heros.conditions.length).map(({ heros }) => ({ heros: { ...heros, casier: { gravite: 'modere' as const, flagrant: true as const } }, compagnie: c.id })));
    // Le procès des bandes seul : la ville sans les tours des autres compagnies, ni leurs détenus, ni leurs primes.
    lue.data.objectives = [];
    lue.data.compagnies = [...lue.data.compagnies!.filter((c) => !c.pilotage), ...bandes.map((c) => ({ ...c, reserve: [] }))];
    lue.data.objectives = lue.data.objectives.filter((x) => x.porteur === undefined);
    lue.data.detenus = pris.map((d) => ({ ...d, lieu: POSTE, geole: 'poste' as const, gravite: 'modere' as const, depuis: gameTime, terme: gameTime + 1 }));
    lue.data.scheduledEffects = [...(scheduledEffects ?? []).filter((e) => e.detenu === undefined), ...pris.map(({ heros }): ScheduledEffect => ({ executeAt: gameTime + 1, detenu: heros.id, flow: { kind: 'effet', effet: {
      type: 'ops', on: 'heros', heroId: heros.id, ops: [{ op: 'rangeeDeTable', table: { id: 'sanction-du-guet' }, value: 1 }],
    } } }))];
    const save = lireSave(JSON.stringify(lue), null);
    if (typeof save === 'string') throw new Error(`sauvegarde refusée : ${save}`);
    const jeux = [recharger(save)];
    try {
      const [j] = jeux;
      const sejours = new Map(pris.map(({ heros }) => [heros.id, new Set<string>()]));
      // La place de chacun au jour de sa sortie, à la fin sinon : un rendu vit ensuite sa vie, et peut y mourir.
      const aLaSortie = new Map<string, NonNullable<ReturnType<typeof placeDuHeros>>>();
      const releverLesPlaces = ({ partie }: typeof j) => {
        for (const { heros } of pris) {
          const place = placeDuHeros(partie.etat(), heros.id);
          if (place && (aLaSortie.get(heros.id)?.ou ?? 'geole') === 'geole') aLaSortie.set(heros.id, place);
        }
      };
      const tousJuges = () => aLaSortie.size > 0 && [...aLaSortie.values()].every((place) => place.heros.casier?.gravite === undefined);
      for (let jour = 1; jour <= 13 && !tousJuges(); jour++) {
        jouerLeTour(j);
        for (const d of j.partie.etat().detenus.filter(estDetention)) sejours.get(d.heros.id)?.add(d.lieu.etablissement!);
        releverLesPlaces(j);
      }
      // Les peines qui restent, au terme du lendemain : ce que le verdict tire ne décide pas de ce que la fin d'une peine rend.
      const jugee = JSON.parse(exporterLaSauvegarde(sauver(j, DATE))) as SaveGame;
      const demain = jugee.data.gameTime + 1;
      const auxFers = new Set<string>(pris.map(({ heros }) => heros.id));
      jugee.data.detenus = jugee.data.detenus!.map((d) => (auxFers.has(d.heros.id) && estDetention(d) && d.terme !== undefined ? { ...d, terme: demain } : d));
      jugee.data.scheduledEffects = jugee.data.scheduledEffects!.map((e) => (e.detenu !== undefined && auxFers.has(e.detenu) ? { ...e, executeAt: demain } : e));
      const purgee = lireSave(JSON.stringify(jugee), null);
      if (typeof purgee === 'string') throw new Error(`sauvegarde refusée : ${purgee}`);
      jeux.push(recharger(purgee));
      jouerLeTour(jeux[1]);
      releverLesPlaces(jeux[1]);
      expect([...sejours.values()].map((e) => [...e]), 'le poste, puis les cellules').toEqual(pris.map(() => ['caserne-du-guet', 'cellules-du-guet']));
      const places = pris.map(({ heros }) => aLaSortie.get(heros.id)!);
      expect(places.map((p) => p.heros.casier?.condamnations ?? 0).reduce((a, b) => a + b), 'des condamnés').toBeGreaterThan(0);
      const rendus = places.flatMap((p, i) => (p.ou === 'reserve' ? [[p.compagnie, pris[i].compagnie]] : []));
      expect(rendus.length, 'des rendus à leur bande').toBeGreaterThan(0);
      expect(rendus.map(([ici]) => ici)).toEqual(rendus.map(([, origine]) => origine));
    } finally {
      for (const { partie } of jeux) partie.fermer();
    }
  }, 360_000);
});

/** Aucune production du lieu, une cargaison de Commerce, de l'eau-de-vie, une quantité au plus bas. */
const DE_L_EAU_DE_VIE = [100, 1, 75, 5] as const;

describe('la contrebande par les gestes du jeu (MyEdO/game#7473)', () => {
  sousLaCadence('manuel');

  /** De la Marktplatz à Teubrücke, par Dunkelfeucht. */
  const allerATeubrucke = (c: Contrebandiers): boolean => {
    expect(c.voyager('rue-dunkelfeucht-marktplatz', 'dunkelfeucht', 'pied'), 'aucun contrôle en chemin').toBe(false);
    return c.voyager('rue-teubrucke-dunkelfeucht', 'teubrucke', 'pied');
  };

  it('du métal acheté sous le manteau à la Marktplatz, caché à la douane de Teubrücke, s’y vend au milieu', () => enContrebande(partie, 'marktplatz', (c) => {
    c.entrerALaHalle(100, 100);
    c.acheterAuMilieu();
    const paye = c.marche().bourse;
    expect(allerATeubrucke(c), 'le contrôle de Teubrücke').toBe(true);
    c.etreFouille(1);
    expect(c.reposer()).toBe(false);
    c.entrerALaHalle(100, 100);
    const [lot] = c.marche().cargaison[0].lots;
    expect(lot).toMatchObject({ cargo: 'metal', nature: 'Taxée, courante', enRegle: false, enc: ENC, vendre: { refus: null }, brader: { refus: { motif: 'cargaisonIllicite' } } });
    expect(c.marche().bourse).toEqual(paye);
    c.geste('fenetreChoisir', 'marcheDeTerre', 'vendre', lot.uid);
    c.jeter(1);
    c.geste('jetValider', 'cascade');
    c.trancher('conclure');
    expect(c.marche().cargaison).toEqual([]);
    expect(toBrass(c.marche().bourse)).toBe(toBrass(paye) + toBrass(lot.devis!.estimation));
  }), 60_000);

  // BIU 12 l.27-30
  it('une eau-de-vie achetée au grand jour à la Marktplatz répond de la douane de Teubrücke', () => enContrebande(partie, 'marktplatz', (c) => {
    c.entrerALaHalle(...DE_L_EAU_DE_VIE);
    expect(c.marche().offres).toMatchObject([{ id: 'vin-eau-de-vie', nature: null }]);
    c.acheter('vin-eau-de-vie');
    expect(allerATeubrucke(c), 'le contrôle de Teubrücke').toBe(true);
    c.etreFouille(1);
  }), 60_000);
});
