/** La recette du projet ubersreik (MyEdO/game#5994) : la partie s'ouvre sur le plan d'Ubersreik, chaque compagnie de
 *  départ à son quartier, ralliée à sa faction ; quelques jours à la graine 1 donnent des marches et des rencontres
 *  jouées pas à pas ; la partie sauvée puis rechargée par son point d'entrée rejoue le jour suivant à l'identique de la
 *  partie qui ne l'a pas été. */
import { afterAll, describe, expect, it } from 'vitest';
import { exporterLaSauvegarde, lireSave, paquetDuJeu, placeServices } from '../../../src/noyau';
import { tousLesHerosDeScenario } from '../../../src/scenes/test-scenarios/_heros';
import { idsDeTest } from '../../../src/engine/idsDeTest.testkit';
import type { RencontreJouee } from '../../../src/hote/tour';
import type { PartieAuGroupe } from '../../../src/hote/partie';
import adresses from '../adresses.json';
import { ubersreik } from '../contenu';
import { jouerLeTour, ouvrir, projeterLaPartie, recharger, sauver } from '../partie';

const DATE = '2026-01-01T00:00:00.000Z';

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

const o = ouvrir(1);
afterAll(() => o.partie.fermer());

describe('recette du projet ubersreik (MyEdO/game#5994)', () => {
  it('le plan d’Ubersreik : un lieu projeté par quartier, chaque compagnie de départ à son quartier, ralliée à sa faction', () => {
    const carte = o.partie.etat().worldMap!;
    expect(projeterLaPartie(o).monde!.lieux.map((l) => l.id).sort()).toEqual(carte.places.map((p) => p.id).sort());
    const attendues = carte.places.flatMap((p) => (p.compagnies ?? []).map((c) => ({ label: c.label, faction: c.faction.id, position: { lieu: p.id } })));
    const posees = o.partie.etat().compagnies.filter((c) => c.pilotage).map(({ label, faction, position }) => ({ label, faction, position }));
    expect(posees).toEqual(attendues);
  });

  it('chaque établissement du plan offre ses services au groupe : l’auberge de la Maison du Pont, dormir et s’informer (#5476)', () => {
    const { worldMap, catalogue } = o.partie.etat();
    const offres = (lieu: string, etablissement: string) =>
      placeServices(worldMap!.places.find((p) => p.id === lieu)!, undefined, catalogue).find((sv) => sv.id === etablissement)?.offres.map((x) => x.id);
    expect(offres('artisans', 'maison-du-pont')).toEqual(['dormir', 'informations']);
  });

  // MSRC 13 l.237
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
      jeu.prendreLOffre(quais.service as Parameters<typeof jeu.prendreLOffre>[0], 'entrer' as Parameters<typeof jeu.prendreLOffre>[1]);
      const marche = partie.etat().landMarket;
      expect(marche).toMatchObject({ placeId: 'teubrucke', market: { taille: 3, richesse: 4, produits: ['armement', 'commerce-terre', 'metal'] } });
      expect(marche!.offers.map((x) => x.cargoId)).toEqual(expect.arrayContaining(['armement', 'metal']));
    } finally {
      partie.fermer();
    }
  });

  it('trois jours à la graine 1 : des marches, des rencontres jouées pas à pas', () => {
    const depart = positions(o);
    const jouees = Array.from({ length: 3 }, () => jouerLeTour(o).rencontres).flat();
    expect(o.partie.etat().tourDeCampagne?.numero, 'trois tours clos').toBe(4);
    const marchees = positions(o).filter((c, i) => JSON.stringify(c.position) !== JSON.stringify(depart[i].position));
    expect(marchees.length, 'des compagnies ont marché').toBeGreaterThan(0);
    expect(jouees.length, 'des rencontres').toBeGreaterThan(0);
    expect(jouees.every((r) => r.combat.pas.length > 0), 'chaque combat se rejoue pas à pas').toBe(true);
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
});
