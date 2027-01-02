/** Le tour de campagne à zéro siège, ses causes et la rencontre de lieu. MyEdO/game#5753 */
import { describe, expect, it } from 'vitest';
import { ouvrirAuGroupe, ouvrirLeLancement, rouvrirLaSauvegarde, ErreurDeGeste, type JeuOuvert, type PartieAuGroupe, type PartieOuverte } from '../hote/partie';
import { rouverteChangee } from '../hote/sauvegardes.testkit';
import { jouerLeTourDeCampagne } from '../hote/tour';
import { auSiege } from '../hote/geste.testkit';
import { GUILDE, LIGUE } from '../engine/factionsDeTest.testkit';
import { buildScene } from './mapSpec';
import { lancementDuProjet } from './lancementDeScenario';
import { flowFromEffects } from './monde/flow';
import { engage } from './creation/engagement.testkit';
import { heros } from './herosDeRencontre.testkit';
import { emptyNarratif } from './monde/campaignNarratif';
import { lireSave, snapshotSave } from './persistance/save';
import { jeuBranche } from './branchement';
import { compagnieParId, effectifDeLaCompagnie, positionDuGroupe } from './compagnies';
import { placesOffertes } from './creation/engagement';
import { nomDe } from '../engine/nom';
import { garanti } from '../lib/garanti';
import { gesteDeLaisserPasserLeTemps } from './horloge';
import { tenantDe } from '../engine/factions';
import { intentAllowedFor } from './netOwnership';
import { t } from '../i18n';
import { fixtureText } from '../i18n/fixtureText';
import type { FaitDuTour } from '../engine/journal';
import type { CompagnieDeDepart, WorldMap } from './worldMap';
import type { Scene } from './monde/scene';
import { departVers } from './tourDeCampagne/gestes';
import { ordreDeLIA } from './tourDeCampagne/forces';
import { rapportDeLaRencontre } from './tourDeCampagne/rencontre';
import { refusDOrdonner } from './tourDeCampagne/ordres';
import { rencontresDuMonde } from './tourDeCampagne/croisements';
import type { ReglageDuTour } from './tourDeCampagne/etat';
import { refusDeResoudreLeTour } from './tourDeCampagne/sieges';
import {
  A,
  B,
  C,
  CONQUERANTS,
  D,
  E,
  ENTREES,
  JEU,
  JEU_D_UN_JOUR,
  LIEUX,
  REGLAGE,
  carte,
  faitsDuTour,
  jeu,
  ordonnerAuSiege,
  poser,
  poserSous,
  sceneDu,
} from './tourDeCampagne.testkit';
import { avecSesReprises, draineLeTour, resoudreAuSiege } from '../tourAuSiege.testkit';
import { humanizeRefus } from './codex/refus';
import {
  lancerSur,
  rouvertAvec,
  tues,
  avecLesMouvements,
  sachant,
  membre,
  RIVALE,
  NEUTRE,
  jeuAuxProfils,
  REPLIEURS,
  carteDesRefuges,
  choixDeLIA,
  marche,
  vise,
  ou,
  ALLIEE,
  carteDuChemin,
  Y,
  parXY,
  partieDuTour,
  refusAuSiege,
  poserLaBibliothequeDuTour,
} from '../tourDeCampagneAuBanc.testkit';

poserLaBibliothequeDuTour();

/** La chaîne de `carte`, ses compagnies de départ déclarées sous le profil `profil` : deux de la guilde en B, une de la
 *  ligue en E. */
const carteDeDepart = (profil = 'conquerants'): WorldMap => {
  const depart = (label: string, faction: string): CompagnieDeDepart => ({ label, profil, faction: { id: faction as never } });
  const compagnies: Partial<Record<string, CompagnieDeDepart[]>> = { [B]: [depart('Guilde 1', GUILDE), depart('Guilde 2', GUILDE)], [E]: [depart('Ligue 1', LIGUE)] };
  return { ...carte(), places: carte().places.map((p) => (compagnies[p.id] ? { ...p, compagnies: compagnies[p.id] } : p)) };
};

describe('le tour de campagne à zéro siège (MyEdO/game#5753, #5695)', () => {
  it('deux tours : l’IA ordonne, ses compagnies partent et arrivent, le siège de l’hôte ordonne la compagnie non pilotée ; la ligue seule prend E sans combat au premier, le second révèle sa rencontre avec la guilde en D, que nul ne prend', () => {
    const { o, g1, g2, l1, h } = partieDuTour();
    try {
      expect(o.partie.etat().tourDeCampagne).toMatchObject({ numero: 1, ordres: {}, trajets: {}, rencontres: [] });
      // Tour 1 : l'hôte fait marcher H de D sur C.
      expect(ordonnerAuSiege(o, h, marche(2, C)).issue).toBe('appliquee');
      resoudreAuSiege(o);
      expect([ou(o, g1), ou(o, g2), ou(o, l1), ou(o, h)], 'tour 1').toEqual([C, B, E, C]);
      expect(tenantDe(o.partie.etat(), { lieu: E }), 'la ligue, seule en E, le prend').toEqual({ faction: { id: LIGUE } });
      expect(tenantDe(o.partie.etat(), { lieu: C }), 'C, où les Errants sans faction côtoient la guilde, reste à la guilde').toEqual({ faction: { id: GUILDE } });
      expect(o.partie.etat().tourDeCampagne).toMatchObject({ numero: 2, ordres: {}, trajets: {}, rencontres: [] });
      // Tour 2 : H tient ; la ligue marche sur D, que la guilde atteint.
      expect(ordonnerAuSiege(o, h, { verbe: 'tenir' }).issue).toBe('appliquee');
      resoudreAuSiege(o);
      expect([ou(o, g1), ou(o, g2), ou(o, l1), ou(o, h)], 'tour 2').toEqual([D, C, D, C]);
      expect(o.partie.etat().tourDeCampagne).toMatchObject({ numero: 2, rencontres: [{ lieu: { lieu: D }, camps: [[g1], [l1]] }] });
      expect(tenantDe(o.partie.etat(), { lieu: D }), 'D, que deux factions se disputent, ne se prend pas sans combat').toEqual({ faction: { id: GUILDE } });
      const faits = faitsDuTour(o);
      expect(faits.filter((f) => f.genre === 'ordre').map((f) => [f.numero, f.compagnie.id, f.genre === 'ordre' ? f.vers?.id ?? null : undefined]), 'les ordres révélés').toEqual([
        [1, g1, C], [1, g2, B], [1, l1, null], [1, h, C],
        [2, g1, D], [2, g2, C], [2, l1, D], [2, h, null],
      ]);
      expect(faits.map((f) => f.genre).filter((g) => g === 'rencontre' || g === 'cloture' || g === 'prise')).toEqual(['prise', 'cloture', 'rencontre']);
      expect(faits.find((f) => f.genre === 'prise'), 'la prise de E').toMatchObject({ numero: 1, lieu: { id: E }, tenant: { id: LIGUE } });
      expect(refusAuSiege(o, 'resoudreLeTour'), 'le tour révélé attend ses rencontres').toEqual({ motif: 'tourRevele' });
    } finally {
      o.partie.fermer();
    }
  });

  it('un siège qui ordonne une compagnie de l’IA est refusé, l’état inchangé', () => {
    const { o, g1 } = partieDuTour();
    try {
      const avant = o.partie.etat().tourDeCampagne;
      expect(intentAllowedFor(o.partie.etat(), o.partie.etat().net.mySeat, 'ordonner', [g1, { verbe: 'tenir' }])).toBe(false);
      expect(ordonnerAuSiege(o, g1, { verbe: 'tenir' }).issue).toBe('refusee');
      expect(o.partie.etat().tourDeCampagne).toBe(avant);
    } finally {
      o.partie.fermer();
    }
  });

  it('la sauvegarde du tour révélé se rouvre à l’identique, et la même graine rejoue les mêmes ordres', () => {
    const jouer = (graine: number) => {
      const { o } = partieDuTour(graine);
      for (let i = 0; i < 2; i++) resoudreAuSiege(o);
      return o;
    };
    const o = jouer(ENTREES.graine);
    const autre = jouer(ENTREES.graine);
    try {
      expect(faitsDuTour(autre)).toEqual(faitsDuTour(o));
      const save = lireSave(JSON.stringify(snapshotSave(o.partie.etat(), '2026-12-03T00:00:00.000Z')), null);
      if (typeof save === 'string') throw new Error(`save refusée : ${save}`);
      const rouverte = rouvrirLaSauvegarde(save, JEU, () => {});
      try {
        const { tourDeCampagne, compagnies } = rouverte.partie.etat();
        expect([tourDeCampagne, compagnies]).toEqual([o.partie.etat().tourDeCampagne, o.partie.etat().compagnies]);
      } finally {
        rouverte.partie.fermer();
      }
    } finally {
      o.partie.fermer();
      autre.partie.fermer();
    }
  });

  it('une save dont le tour nomme une compagnie absente est refusée', () => {
    const { o } = partieDuTour();
    try {
      const save = snapshotSave(o.partie.etat(), '2026-12-03T00:00:00.000Z');
      const tour = { ...save.data.tourDeCampagne!, ordres: { fantome: { verbe: 'tenir' } } };
      expect(lireSave(JSON.stringify({ ...save, data: { ...save.data, tourDeCampagne: tour } }), null)).toBe('sceneInvalide');
    } finally {
      o.partie.fermer();
    }
  });

  it('`resoudreLeTour` est refusé sans tour déclaré ; `partirEnVoyage` est refusé sous tour', () => {
    const scenes = [...LIEUX, 'route'].map((l) => sceneDu(l));
    const sansTour = ouvrirLeLancement(ENTREES, jeu(null), () => lancementDuProjet({ scenes, worldMap: carte(), narratif: emptyNarratif() }, [], scenes[0].id, null), () => {});
    try {
      expect(sansTour.partie.etat().tourDeCampagne).toBeNull();
      expect(refusAuSiege(sansTour, 'resoudreLeTour')).toEqual({ motif: 'aucunTour' });
    } finally {
      sansTour.partie.fermer();
    }
    const { o } = partieDuTour(ENTREES.graine, [heros('meneur', 40, [])]);
    try {
      expect(refusAuSiege(o, 'partirEnVoyage', ['route-0', 'pied'])).toEqual({ motif: 'deplacementParOrdre' });
    } finally {
      o.partie.fermer();
    }
  });

  it('le groupe en scène : l’ordre se donne, `resoudreLeTour` est refusé ; à l’écran de son lieu, le tour se résout ; le groupe part par son ordre, l’écran du lieu fermé et hors scène, et arrive, l’écran du lieu ouvert (MyEdO/game#5221, plan du lot B § « Rencontre du groupe (G3) », test 7)', () => {
    const scenes = [...LIEUX, 'route'].map((l) => sceneDu(l));
    const longue: WorldMap = { ...carte(), params: { perilDie: 0 }, routes: carte().routes.map((r) => (r.id === 'route-0' ? { ...r, km: 80 } : r)) };
    const o = ouvrirLeLancement(ENTREES, JEU, () => lancementDuProjet({ scenes, worldMap: longue, narratif: emptyNarratif() }, [heros('meneur', 40, [])], scenes[0].id, null), () => {});
    try {
      const groupe = o.partie.etat().compagnieDuGroupe;
      expect([ou(o, groupe), o.partie.etat().scene?.id, o.partie.etat().lieuOuvert], 'en scène à A').toEqual([A, `scene-${A}`, false]);
      expect(ordonnerAuSiege(o, groupe, marche(0, B)).issue, 'l’ordre se donne en scène').toBe('appliquee');
      expect(refusAuSiege(o, 'resoudreLeTour')).toEqual({ motif: 'groupeEnScene' });
      o.partie.etat().ouvrirLeLieu();
      expect(refusAuSiege(o, 'resoudreLeTour'), 'à l’écran du lieu').toBeNull();
      const parti = o.partie.etat();
      expect([parti.tourDeCampagne!.numero, ou(o, groupe), parti.lieuOuvert, parti.enSceneDepuis], 'parti : en route, l’écran du lieu fermé, hors scène').toEqual([2, null, false, null]);
      for (let tour = 0; tour < 10 && ou(o, groupe) === null; tour++) {
        draineLeTour(o);
        expect(refusAuSiege(o, 'ordonner', [groupe, marche(0, B)]), 'en route, aucun ordre ne se donne').toEqual({ motif: 'compagnieEnRoute', compagnie: compagnieParId(o.partie.etat(), groupe)!.label });
        expect(refusAuSiege(o, 'resoudreLeTour'), 'en route, le tour se résout').toBeNull();
      }
      expect([ou(o, groupe), o.partie.etat().lieuOuvert], 'arrivé en B, l’écran du lieu ouvert').toEqual([B, true]);
    } finally {
      o.partie.fermer();
    }
  });

  it('`resoudreLeTour` est refusé quand le trajet ordonné par un siège est refusé, en nommant la compagnie et le refus du trajet : sans membre debout, ce motif (MyEdO/game#6081)', () => {
    const { o, h } = partieDuTour();
    expect(ordonnerAuSiege(o, h, marche(2, C)).issue).toBe('appliquee');
    const r = inconscients(o, ['h1']);
    try {
      const sansMembreDebout = { motif: 'ordreRefuse', compagnie: 'Errants', raison: { motif: 'sansMembreDebout' } };
      expect(refusAuSiege(r, 'resoudreLeTour'), 'son seul membre inconscient').toEqual(sansMembreDebout);
      const e = r.partie.etat();
      const pilotee = { ...e, compagnies: e.compagnies.map((c) => (c.id === h ? { ...c, pilotage: { profil: 'explorateurs' as never, dernierTour: 0 } } : c)) };
      expect(refusDeResoudreLeTour(pilotee), 'une compagnie que le noyau pilote n’arrête pas le tour (MyEdO/game#8124)').toBeNull();
      r.partie.etat().renvoyerLeHeros('h1');
      expect(refusAuSiege(r, 'resoudreLeTour'), 'son seul membre renvoyé').toEqual(sansMembreDebout);
    } finally {
      r.partie.fermer();
    }
  });

  it('l’ouverture et le lancement d’un projet refusent un réglage d’une durée nulle, dont la scène d’un lieu ne porte pas la rencontre, ou dont une route n’a pas de combat, ou un combat à scène absente ou sans sa rencontre (MyEdO/game#6082)', () => {
    const ouvrir = (reglage: ReglageDuTour, scenes: Scene[], carteDuTour = carte()) => ouvrirAuGroupe(ENTREES, jeu(reglage), () => {}, 0, {
      campaignDoc: { scenes, startSceneId: scenes[0].id, narratif: emptyNarratif(), projet: { id: 'tour' } }, worldMap: carteDuTour, screen: 'campaign',
    });
    const scenes = [...LIEUX, 'route'].map((l) => sceneDu(l));
    const avecLeCombat = (ambush?: NonNullable<WorldMap['routes'][number]['ambush']>): WorldMap =>
      ({ ...carte(), routes: carte().routes.map((r) => (r.id === 'route-1' ? { ...r, ambush } : r)) });
    expect(() => ouvrir({ ...REGLAGE, duree: 0 }, scenes)).toThrow(ErreurDeGeste);
    expect(() => ouvrir(REGLAGE, scenes.map((s, i) => (i === 2 ? sceneDu(C, false) : s)))).toThrow(t('refus.sceneSansRencontre', { lieu: 'Lieu 2', scene: `scene-${C}`, rencontre: REGLAGE.rencontre }));
    expect(() => ouvrir(REGLAGE, scenes, avecLeCombat())).toThrow(t('refus.routeSansPlateau', { route: 'route-1' }));
    const enMer = { ...carte(), routes: carte().routes.map((r) => (r.id === 'route-1' ? { ...r, ambush: undefined, voie: { id: 'maritime' as const } } : r)) };
    expect(() => ouvrir(REGLAGE, scenes, enMer), 'une route de mer se guette aussi (MyEdO/game#8024)').toThrow(t('refus.routeSansPlateau', { route: 'route-1' }));
    expect(() => ouvrir(REGLAGE, scenes, avecLeCombat({ scene: { id: 'scene-absente' }, encounter: 'rencontre' }))).toThrow(t('refus.plateauDeRouteAbsent', { route: 'route-1', scene: 'scene-absente' }));
    expect(() => ouvrir(REGLAGE, scenes, avecLeCombat({ scene: { id: 'scene-route' }, encounter: 'embuscade' }))).toThrow(t('refus.routeSansRencontre', { route: 'route-1', scene: 'scene-route', rencontre: 'embuscade' }));
    const lancer = (reglage: ReglageDuTour, carteDuTour = carte()) => ouvrirLeLancement(ENTREES, jeu(reglage), () => lancementDuProjet({ scenes, worldMap: carteDuTour, narratif: emptyNarratif() }, [], scenes[0].id, null), () => {});
    expect(() => lancer(REGLAGE, avecLeCombat()), 'jugé sur la carte et les scènes du projet lancé').toThrow(JSON.stringify({ motif: 'routeSansPlateau', route: 'route-1' }));
    expect(jeuBranche(), 'la partie refusée au lancement est fermée').toBeNull();
    const o = ouvrir(REGLAGE, scenes);
    try {
      expect(o.partie.etat().tourDeCampagne).toMatchObject({ numero: 1, ordres: {}, trajets: {}, rencontres: [] });
    } finally {
      o.partie.fermer();
    }
  });
  it('une compagnie sans membre vivant ne prend pas le lieu où elle se tient seule', () => {
    const { o: posee } = partieDuTour();
    const o = rouverteChangee(posee, (data) => ({
      ...data, compagnies: data.compagnies!.map((c) => ({ ...c, reserve: c.reserve.map((m) => (m.heros.id === 'l1' ? { ...m, heros: { ...m.heros, dead: true } } : m)) })),
    }), JEU);
    try {
      resoudreAuSiege(o);
      expect(o.partie.etat().tourDeCampagne?.numero, 'le tour est clos').toBe(2);
      expect(tenantDe(o.partie.etat(), { lieu: E }), 'E reste sans tenant').toBeNull();
      expect(faitsDuTour(o).filter((f) => f.genre === 'prise')).toEqual([]);
    } finally {
      o.partie.fermer();
    }
  });

  it('deux compagnies de factions non hostiles au même lieu libre ne le prennent pas et ne le gardent pas pour but `conquerir` (MyEdO/game#7014)', () => {
    const scenes = [sceneDu(E)];
    const isole: WorldMap = { ...carte(), places: carte().places.filter((p) => p.id === E), routes: [] };
    const o = ouvrirLeLancement(ENTREES, JEU, () => lancementDuProjet({ scenes, worldMap: isole, narratif: emptyNarratif() }, [], scenes[0].id, null), () => {});
    try {
      const ligue = poser(o, 'Ligue 1', 'l1', E, LIGUE);
      const alliee = poser(o, 'Alliée 1', 'a1', E, ALLIEE);
      expect([ordreDeLIA(o.partie.etat(), ligue).motif, ordreDeLIA(o.partie.etat(), alliee).motif], 'aucun but `conquerir` sur E').toEqual([undefined, undefined]);
      resoudreAuSiege(o);
      expect(o.partie.etat().tourDeCampagne?.numero, 'le tour est clos').toBe(2);
      expect(tenantDe(o.partie.etat(), { lieu: E }), 'E reste sans tenant').toBeNull();
      expect(faitsDuTour(o).filter((f) => f.genre === 'prise')).toEqual([]);
    } finally {
      o.partie.fermer();
    }
  });

  it('un membre Inconscient et Hémorragique, sans Destin, meurt au temps du tour ; le journal du tour dit sa mort, une fois, à sa cause (LDB 16 l.105 ; LDB 18 l.34 ; MyEdO/game#7129)', () => {
    const { o: posee } = partieDuTour();
    const o = rouvertAvec(posee, (h) => (h.id === 'h1' ? { ...h, fate: 0, wounds: { ...h.wounds, current: 0 }, conditions: [{ id: 'inconscient', value: 1 }, { id: 'hemorragique', value: 3 }] as never } : h));
    try {
      const errants = garanti(o.partie.etat().compagnies.find((c) => c.label === 'Errants'), 'Errants', 'compagnie');
      resoudreAuSiege(o);
      const h1 = membre(o, 'h1');
      expect(h1.dead, 'mort au temps du tour').toBe(true);
      expect(faitsDuTour(o).filter((f) => f.genre === 'mort')).toEqual([{ genre: 'mort', numero: 1, compagnie: { id: errants.id, nom: 'Errants' }, heros: { id: 'h1', nom: nomDe(h1) }, cause: 'hemorragie' }]);
      resoudreAuSiege(o);
      expect(faitsDuTour(o).filter((f) => f.genre === 'mort'), 'un mort ne se redit pas au tour suivant').toHaveLength(1);
    } finally {
      o.partie.fermer();
    }
  });

  it('`laisserPasserLeTemps` est refusé sous un tour déclaré, son offre comprise, l’horloge inchangée', () => {
    const { o } = partieDuTour();
    try {
      const avant = o.partie.etat().gameTime;
      expect(gesteDeLaisserPasserLeTemps(o.partie.etat(), 60).refus).toEqual({ motif: 'tempsParLeTour' });
      expect(refusAuSiege(o, 'laisserPasserLeTemps', [60])).toEqual({ motif: 'tempsParLeTour' });
      expect(o.partie.etat().gameTime).toBe(avant);
    } finally {
      o.partie.fermer();
    }
  });

  it('Conscience professionnelle allumée, chaque recrue de départ tire la sienne, le chef et la créature exceptés, et l’effectif est complet (AA 74 l.186-206)', () => {
    const recrue = CONQUERANTS.recrues[0];
    const bande = { ...CONQUERANTS, effectif: 12, recrues: [...Array.from({ length: 11 }, () => recrue), { fiche: { ref: 'gor' as never } }] };
    const o = lancerSur(carteDeDepart('bande'), jeuAuxProfils({ bande }), { 'conscience-professionnelle': true });
    try {
      const s = o.partie.etat();
      const bandes = s.compagnies.filter((c) => c.pilotage).map(({ id }) => effectifDeLaCompagnie(s, id));
      expect(bandes.map((b) => b.length)).toEqual([12, 12, 12]);
      for (const [chef, ...suite] of bandes) {
        expect(chef.conscience).toBeUndefined();
        expect(suite.map((h) => [h.career !== undefined, h.conscience !== undefined])).toEqual(suite.map((h) => [h.career !== undefined, h.career !== undefined]));
      }
    } finally {
      o.partie.fermer();
    }
  });

  it('une partie neuve pose les compagnies de départ de sa carte, posées, ralliées, pilotées et nées à leur effectif, aux mêmes ids et aux mêmes recrues à même graine ; une save rouverte ne les recrée pas', () => {
    const scenes = [...LIEUX, 'route'].map((l) => sceneDu(l));
    const lancer = () => ouvrirLeLancement(ENTREES, JEU, () => lancementDuProjet({ scenes, worldMap: carteDeDepart('recruteurs'), narratif: emptyNarratif() }, [], scenes[0].id, null), () => {});
    const ouvrir = () => ouvrirAuGroupe(ENTREES, JEU, () => {}, 0, {
      campaignDoc: { scenes, startSceneId: scenes[0].id, narratif: emptyNarratif(), projet: { id: 'tour' } }, worldMap: carteDeDepart('recruteurs'), screen: 'campaign',
    });
    const departs = (o: PartieAuGroupe) => {
      const s = o.partie.etat();
      return s.compagnies.filter((c) => c.id !== s.compagnieDuGroupe).map(({ id, label, position, faction, pilotage }) => ({
        label, position, faction, profil: pilotage?.profil, membres: effectifDeLaCompagnie(s, id).filter((h) => !h.dead).map((h) => h.career),
      }));
    };
    const attendues = [
      { label: 'Guilde 1', position: { lieu: B }, faction: GUILDE, profil: 'recruteurs', membres: ['soldat', 'chasseur'] },
      { label: 'Guilde 2', position: { lieu: B }, faction: GUILDE, profil: 'recruteurs', membres: ['soldat', 'chasseur'] },
      { label: 'Ligue 1', position: { lieu: E }, faction: LIGUE, profil: 'recruteurs', membres: ['soldat', 'chasseur'] },
    ];
    const [o, autre, parLaCarte] = [lancer(), lancer(), ouvrir()];
    let rouverte: ReturnType<typeof rouvrirLaSauvegarde> | null = null;
    try {
      expect(departs(o), 'au lancement du projet').toEqual(attendues);
      expect(departs(parLaCarte), 'à l’ouverture sur la carte').toEqual(attendues);
      expect(autre.partie.etat().compagnies, 'les mêmes ids et les mêmes recrues à même graine').toEqual(o.partie.etat().compagnies);
      const save = lireSave(JSON.stringify(snapshotSave(o.partie.etat(), '2026-12-03T00:00:00.000Z')), null);
      if (typeof save === 'string') throw new Error(`save refusée : ${save}`);
      rouverte = rouvrirLaSauvegarde(save, JEU, () => {});
      expect(rouverte.partie.etat().compagnies, 'la save rouverte garde ses compagnies, sans les recréer').toEqual(o.partie.etat().compagnies);
    } finally {
      for (const p of [o, autre, parLaCarte]) p.partie.fermer();
      rouverte?.partie.fermer();
    }
  });

  it('l’ouverture sur une carte qui déclare un départ y pose le groupe, et une recrue y reçoit les places de son lieu ; le lancement qui suit ne double aucune compagnie ; la sauvegarde rouverte ne re-pose rien (MyEdO/game#7148)', () => {
    const scenes = [...LIEUX, 'route'].map((l) => sceneDu(l));
    const worldMap = { ...carteDeDepart('recruteurs'), depart: { id: B } };
    const o = ouvrirAuGroupe(ENTREES, { ...JEU }, () => {}, 0, {
      campaignDoc: { scenes, startSceneId: scenes[0].id, narratif: emptyNarratif(), projet: { id: 'tour' } }, worldMap, screen: 'campaign',
    });
    let rouverte: ReturnType<typeof rouvrirLaSauvegarde> | null = null;
    try {
      const posees = o.partie.etat().compagnies.map((c) => c.id);
      expect(positionDuGroupe(o.partie.etat()), 'le groupe ouvert au lieu de départ').toEqual({ lieu: B });
      o.partie.etat().recruterLeHeros(engage('recrue'));
      auSiege(o, 'mettreEnReserve', ['recrue']);
      const aB = o.partie.etat().compagnies.filter((c) => c.id !== o.partie.etat().compagnieDuGroupe && c.position?.lieu === B).map((c) => c.id);
      expect(placesOffertes(o.partie.etat()).map((p) => p.engagement.args), 'la recrue reçoit les places des compagnies du départ')
        .toEqual(aB.map((c) => ['recrue', c, { aGages: true }]));
      o.partie.lancer(lancementDuProjet({ scenes, worldMap, narratif: emptyNarratif() }, [], scenes[0].id, { id: 'tour' }));
      expect(o.partie.etat().compagnies.map((c) => c.id), 'le lancement ne re-pose aucune compagnie').toEqual(posees);
      expect(positionDuGroupe(o.partie.etat()), 'le lancement pose le groupe au lieu de sa scène d’entrée').toEqual({ lieu: A });
      const save = lireSave(JSON.stringify(snapshotSave(o.partie.etat(), '2026-12-17T00:00:00.000Z')), null);
      if (typeof save === 'string') throw new Error(`save refusée : ${save}`);
      rouverte = rouvrirLaSauvegarde(save, JEU, () => {});
      expect(rouverte.partie.etat().compagnies, 'la save rouverte garde ses compagnies et la position du groupe').toEqual(o.partie.etat().compagnies);
    } finally {
      o.partie.fermer();
      rouverte?.partie.fermer();
    }
  });

  it('l’ouverture refuse une compagnie de départ d’un profil que le jeu ne déclare pas, en nommant le lieu et le profil', () => {
    const scenes = [...LIEUX, 'route'].map((l) => sceneDu(l));
    const refus = { lieu: 'Lieu 1', compagnie: 'Guilde 1', profil: 'inconnu' };
    expect(() => ouvrirAuGroupe(ENTREES, JEU, () => {}, 0, {
      campaignDoc: { scenes, startSceneId: scenes[0].id, narratif: emptyNarratif(), projet: { id: 'tour' } }, worldMap: carteDeDepart('inconnu'), screen: 'campaign',
    })).toThrow(t('refus.departProfilInconnu', refus));
    expect(jeuBranche(), 'la partie refusée à l’ouverture est fermée').toBeNull();
    expect(() => ouvrirLeLancement(ENTREES, JEU, () => lancementDuProjet({ scenes, worldMap: carteDeDepart('inconnu'), narratif: emptyNarratif() }, [], scenes[0].id, null), () => {})).toThrow(JSON.stringify({ motif: 'departProfilInconnu', ...refus }));
    expect(jeuBranche(), 'la partie refusée au lancement est fermée').toBeNull();
  });

  it('une scène dont un déclencheur met une compagnie en route (`deplacerCompagnie` vers `null`) se lance', () => {
    const sortie = [{ id: 'sortie', rect: { x: 5, y: 5, w: 1, h: 1 }, once: true, flow: { kind: 'effet', effet: { type: 'ops', ops: [{ op: 'deplacerCompagnie', vers: null }] } } }] as Parameters<typeof buildScene>[0]['triggers'];
    const scenes = [...LIEUX, 'route'].map((l) => sceneDu(l, true, l === A ? sortie : []));
    const o = ouvrirLeLancement(ENTREES, JEU, () => lancementDuProjet({ scenes, worldMap: carte(), narratif: emptyNarratif() }, [], scenes[0].id, null), () => {});
    try {
      expect(o.lancement.issue).toBe('appliquee');
    } finally {
      o.partie.fermer();
    }
  });
});

describe('la route fermée d’un voisin (MyEdO/game#7888)', () => {
  it('fermée ou ouverte, elle demande les mêmes jours', () => {
    const chemin = carteDuChemin(150);
    const [ouverte, fermee] = [{}, { when: { kind: 'flag' as const, expr: 'libre' }, refus: { texte: fixtureText('Un garde barre la piste.') } }].map((porte) => {
      const o = lancerSur({ ...chemin, routes: chemin.routes.map((r) => ({ ...r, ...porte })) });
      try {
        o.partie.etat().recruterLeHeros(engage('h'));
        return garanti(departVers(o.partie.etat(), Y), Y, 'départ');
      } finally {
        o.partie.fermer();
      }
    });
    expect(ouverte.jours).toBeGreaterThan(1);
    expect([fermee.jours, fermee.prix, fermee.refus === null]).toEqual([ouverte.jours, ouverte.prix, false]);
  });

  it('le départ se montre avec ce qui la ferme, et l’ordre de la prendre reçoit le même refus ; ouverte, elle se prend', () => {
    const chemin = carteDuChemin(6);
    const o = lancerSur({ ...chemin, routes: chemin.routes.map((r) => ({ ...r, when: { kind: 'flag', expr: 'libre' }, refus: { texte: fixtureText('Un garde barre la piste.') } })) });
    try {
      o.partie.etat().recruterLeHeros(engage('h'));
      const s = () => o.partie.etat();
      const depart = garanti(departVers(s(), Y), Y, 'départ');
      expect([humanizeRefus(depart.refus), depart.par]).toEqual(['Un garde barre la piste.', Y]);
      expect(refusDOrdonner(s(), s().compagnieDuGroupe, parXY(Y))).toEqual(depart.refus);
      o.partie.jouerLeFlowDeScene({ flow: flowFromEffects([{ type: 'setFlag', flag: 'libre' }]) });
      expect(departVers(s(), Y)).toMatchObject({ refus: null, par: Y });
    } finally {
      o.partie.fermer();
    }
  });
});

/** Les membres `tombes` de la partie `o` Inconscients à 0 Blessure, par sa sauvegarde rouverte sous le jeu `jeuOuvert`.
 *  LDB 18 l.15 */
const inconscients = (o: PartieAuGroupe, tombes: readonly string[], jeuOuvert: JeuOuvert = JEU) => rouvertAvec(o, (h) => (tombes.includes(h.id)
  ? { ...h, wounds: { ...h.wounds, current: 0 }, conditions: [{ id: 'inconscient', value: 1 }] as never }
  : h), jeuOuvert);

describe('la rencontre de lieu se dénoue (MyEdO/game#6081)', () => {
  it('une compagnie dont tous les membres sont hors de combat n’entre en aucune rencontre ; debout, elle y entre', () => {
    const o = lancerSur(carte(), JEU_D_UN_JOUR);
    const guilde = poser(o, 'Guilde', 'g1', D, GUILDE, false);
    const ligue = poser(o, 'Ligue', 'l1', D, LIGUE, false);
    const r = avecLesMouvements(rouvertAvec(inconscients(o, ['l1']), sachant('resistance', undefined, 60)), {}, {}, ['l1'], JEU_D_UN_JOUR);
    try {
      expect(rencontresDuMonde(r.partie.etat()), 'la ligue tombée').toEqual([]);
      resoudreAuSiege(r);
      expect(membre(r, 'l1').conditions.some((c) => c.id === 'inconscient'), 'revenue à elle par la Récupération de la nuit (LDB 18 l.15)').toBe(false);
      expect(r.partie.etat().tourDeCampagne!.rencontres, 'la ligue debout').toEqual([{ lieu: { lieu: D }, camps: [[guilde], [ligue]], fait: expect.any(Number) }]);
    } finally {
      r.partie.fermer();
    }
  });

  it('les camps sont cohérents : aucun n’a de paire hostile, chaque compagnie d’un camp est hostile à tous les autres ; la neutre n’entre pas', () => {
    const o = lancerSur(carte());
    const g1 = poser(o, 'Guilde 1', 'g1', E, GUILDE, false);
    const l1 = poser(o, 'Ligue', 'l1', E, LIGUE, false);
    const r1 = poser(o, 'Rivale', 'r1', E, RIVALE, false);
    poser(o, 'Neutre', 'n1', E, NEUTRE, false);
    const g2 = poser(o, 'Guilde 2', 'g2', E, GUILDE, false);
    try {
      resoudreAuSiege(o);
      expect(o.partie.etat().tourDeCampagne!.rencontres).toEqual([{ lieu: { lieu: E }, camps: [[g1, g2], [l1], [r1]], fait: expect.any(Number) }]);
    } finally {
      o.partie.fermer();
    }
  });

  it('le vaincu qui garde un membre debout quitte le lieu de sa défaite à son prochain ordre, vers un refuge de sa faction ; le vainqueur prend le lieu', () => {
    const jeuOuvert = jeuAuxProfils({ replieurs: REPLIEURS });
    const o = lancerSur(carteDesRefuges(), jeuOuvert);
    const guilde = poserSous(o, 'Guilde', ['g1', 'g2', 'g3'], A, GUILDE, 'replieurs');
    const ligue = poserSous(o, 'Ligue', ['r1', 'r2', 'r3'], A, LIGUE, 'replieurs');
    try {
      resoudreAuSiege(o);
      expect(o.partie.etat().tourDeCampagne!.rencontres).toEqual([{ lieu: { lieu: A }, camps: [[guilde], [ligue]], fait: expect.any(Number) }]);
      expect(avecSesReprises(o, o.partie.rendreLaRencontre(rapportDeLaRencontre(o.partie.etat(), 'victoire'))).issue).toBe('appliquee');
      expect(tenantDe(o.partie.etat(), { lieu: A }), 'la guilde prend A').toEqual({ faction: { id: GUILDE } });
      expect([compagnieParId(o.partie.etat(), guilde)?.vaincue, compagnieParId(o.partie.etat(), ligue)?.vaincue]).toEqual([undefined, true]);
      expect(rencontresDuMonde(o.partie.etat()), 'la ligue vaincue, hors de lice, ne rejoue pas la rencontre').toEqual([]);
      expect(choixDeLIA(o, ligue), 'A, où la ligue reste présente, exclu : l’alliée en B à 4 km').toEqual({ ordre: marche(0, B), motif: vise('replier', B) });
      resoudreAuSiege(o);
      expect(faitsDuTour(o).find((f) => f.genre === 'ordre' && f.numero === 2 && f.compagnie.id === ligue)).toMatchObject({ vers: { id: B }, but: 'replier', cible: { id: B } });
      expect(compagnieParId(o.partie.etat(), ligue)?.vaincue, 'le départ retire la défaite').toBeUndefined();
    } finally {
      o.partie.fermer();
    }
  });

  it('sans refuge, le vaincu gagne l’abri le plus proche, sans hostile ni tenant hostile ; une impasse ne fait partir personne', () => {
    const o = lancerSur(carte());
    const guilde = poser(o, 'Guilde', 'g1', D, GUILDE, false);
    const ligue = poser(o, 'Ligue', 'l1', D, LIGUE);
    try {
      resoudreAuSiege(o);
      expect(avecSesReprises(o, o.partie.rendreLaRencontre(rapportDeLaRencontre(o.partie.etat(), 'impasse'))).issue).toBe('appliquee');
      expect([compagnieParId(o.partie.etat(), guilde)?.vaincue, compagnieParId(o.partie.etat(), ligue)?.vaincue], 'l’impasse').toEqual([undefined, undefined]);
      expect(choixDeLIA(o, ligue), 'après l’impasse, la ligue conquiert D où elle se tient').toEqual({ ordre: { verbe: 'tenir' }, motif: vise('conquerir', D) });
      resoudreAuSiege(o);
      expect(avecSesReprises(o, o.partie.rendreLaRencontre(rapportDeLaRencontre(o.partie.etat(), 'victoire'))).issue).toBe('appliquee');
      expect(choixDeLIA(o, ligue), 'A à C tenus par la guilde, D exclu : E, libre, à 4 km').toEqual({ ordre: marche(3, E), motif: vise('replier', E) });
    } finally {
      o.partie.fermer();
    }
  });

  it('un repli n’entre dans aucun lieu à compagnie hostile : la route du refuge passe par l’ennemi, le vaincu gagne l’abri', () => {
    const jeuOuvert = jeuAuxProfils({ replieurs: REPLIEURS });
    const o = lancerSur(carteDesRefuges(), jeuOuvert);
    const guilde = poserSous(o, 'Guilde', ['g1', 'g2', 'g3'], D, GUILDE, 'replieurs');
    const ligue = poserSous(o, 'Ligue', ['r1', 'r2', 'r3'], D, LIGUE, 'replieurs');
    poser(o, 'Guilde postée', 'gp', C, GUILDE, false);
    try {
      resoudreAuSiege(o);
      expect(o.partie.etat().tourDeCampagne!.rencontres).toEqual([{ lieu: { lieu: D }, camps: [[guilde], [ligue]], fait: expect.any(Number) }]);
      expect(avecSesReprises(o, o.partie.rendreLaRencontre(rapportDeLaRencontre(o.partie.etat(), 'victoire'))).issue).toBe('appliquee');
      expect(choixDeLIA(o, ligue), 'A et B derrière la guilde postée en C : E, libre, à 4 km').toEqual({ ordre: marche(3, E), motif: vise('replier', E) });
    } finally {
      o.partie.fermer();
    }
  });

  it('le vaincu tout entier hors de combat est vaincu : il tient à terre sans rejouer la rencontre, puis, relevé, gagne l’abri', () => {
    const o = lancerSur(carte());
    const guilde = poser(o, 'Guilde', 'g1', D, GUILDE, false);
    const ligue = poser(o, 'Ligue', 'l1', D, LIGUE);
    let r: PartieAuGroupe = o;
    try {
      resoudreAuSiege(o);
      r = inconscients(o, ['l1']);
      expect(avecSesReprises(r, r.partie.rendreLaRencontre(rapportDeLaRencontre(r.partie.etat(), 'victoire'))).issue).toBe('appliquee');
      expect([compagnieParId(r.partie.etat(), guilde)?.vaincue, compagnieParId(r.partie.etat(), ligue)?.vaincue]).toEqual([undefined, true]);
      expect(choixDeLIA(r, ligue), 'à terre, elle tient').toEqual({ ordre: { verbe: 'tenir' } });
      resoudreAuSiege(r);
      expect(r.partie.etat().tourDeCampagne!.rencontres, 'vaincue à D, hors de lice').toEqual([]);
      r = rouvertAvec(r, (h) => (h.id === 'l1' ? { ...h, wounds: { ...h.wounds, current: 1 }, conditions: [] } : h));
      expect(rencontresDuMonde(r.partie.etat()), 'relevée, toujours vaincue à D').toEqual([]);
      expect(choixDeLIA(r, ligue), 'A à C tenus par la guilde, D exclu : E, libre, à 4 km').toEqual({ ordre: marche(3, E), motif: vise('replier', E) });
    } finally {
      r.partie.fermer();
    }
  });

  it('le seuil de repli compte les membres debout, et la marche va au pas des membres debout, qui portent les autres', () => {
    const jeuOuvert = jeuAuxProfils({ replieurs: REPLIEURS });
    const o = lancerSur(carteDesRefuges(), jeuOuvert);
    const ligue = poserSous(o, 'Ligue', ['r1', 'r2', 'r3'], D, LIGUE, 'replieurs');
    const r = inconscients(o, ['r1', 'r2'], jeuOuvert);
    try {
      expect(choixDeLIA(r, ligue), 'un debout sur trois, sous ⌈3 × 1/2⌉').toEqual({ ordre: marche(2, C), motif: vise('replier', B) });
      resoudreAuSiege(r);
      expect(ou(r, ligue), 'elle a marché jusqu’en C').toBe(C);
    } finally {
      r.partie.fermer();
    }
  });

  it('la save refuse une défaite hors de toute position ou d’une autre valeur que `true`, et une route finie hors de sa forme', () => {
    const o = lancerSur(carte());
    const ligue = poser(o, 'Ligue', 'l1', D, LIGUE, false);
    try {
      const save = snapshotSave(o.partie.etat(), '2026-12-03T00:00:00.000Z');
      const lire = (changer: (c: object) => object) => lireSave(JSON.stringify({ ...save, data: { ...save.data, compagnies: save.data.compagnies!.map((c) => (c.id === ligue ? changer(c) : c)) } }), null);
      expect(typeof lire((c) => ({ ...c, vaincue: true })), 'vaincue à son lieu').toBe('object');
      expect(lire((c) => ({ ...c, vaincue: true, position: null })), 'hors de toute position').toBe('sceneInvalide');
      expect(lire((c) => ({ ...c, vaincue: false })), 'autre valeur').toBe('sceneInvalide');
      expect([[], [{ route: 'r', jour: 3 }, { route: 'r', jour: 3, heures: 2 }], [{ route: 'r', jour: 3 }, { route: 'r', jour: -1 }], [{ jour: 3 }], { route: 'r', jour: 3 }].map((routesFinies) => typeof lire((c) => ({ ...c, routesFinies }))), 'les routes finies').toEqual(['object', 'object', 'string', 'string', 'string']);
    } finally {
      o.partie.fermer();
    }
  });
});

describe('les causes du tour (MyEdO/game#7008)', () => {
  /** La chaîne de `carte`, la route de A à B longue de 80 km : plus d'un tour de marche. */
  const carteLongue = (): WorldMap => ({ ...carte(), routes: carte().routes.map((r) => (r.id === 'route-0' ? { ...r, km: 80 } : r)) });

  /** La chaîne des faits que remonte, par leurs origines dans l'archive de `o`, le fait archivé `fait`, lui compris. */
  function remonter(o: PartieAuGroupe, fait: FaitDuTour): FaitDuTour[] {
    const archive = new Map(o.partie.etat().faitsDuTour.map((f) => [f.rang, f.fait]));
    const chaine = [fait];
    for (let f: FaitDuTour | undefined = fait; f && 'origine' in f;) {
      f = archive.get(f.origine);
      expect(f, 'l’origine résout dans l’archive').toBeDefined();
      chaine.push(f!);
    }
    return chaine;
  }

  /** Les faits archivés de `o` du genre `genre` de la compagnie `id`. */
  const faitsDe = (o: PartieAuGroupe, genre: FaitDuTour['genre'], id: string): FaitDuTour[] =>
    o.partie.etat().faitsDuTour.flatMap(({ fait }) => (fait.genre === genre && 'compagnie' in fait && fait.compagnie.id === id ? [fait] : []));

  /** La guilde en A marche sur B, à 80 km : la partie, la compagnie et son arrivée, tour par tour jusqu'à elle. */
  function marcheLongue(): { o: PartieOuverte; guilde: string; arrivee: FaitDuTour } {
    const o = lancerSur(carteLongue());
    const guilde = poser(o, 'Guilde 1', 'g1', A, GUILDE);
    for (let tour = 0; tour < 20 && !faitsDe(o, 'arrivee', guilde).length; tour++) jouerLeTourDeCampagne(o, JEU);
    return { o, guilde, arrivee: faitsDe(o, 'arrivee', guilde)[0] };
  }

  it('l’arrivée remonte à son départ, puis à l’ordre qui l’a lancé, à travers au moins trois tours', () => {
    const { o, guilde, arrivee } = marcheLongue();
    try {
      const chaine = remonter(o, arrivee);
      expect(chaine.map((f) => f.genre), 'arrivée, départ, ordre').toEqual(['arrivee', 'depart', 'ordre']);
      expect(chaine.map((f) => ('compagnie' in f ? f.compagnie.id : null)), 'les trois de la guilde').toEqual([guilde, guilde, guilde]);
      expect(chaine[2], 'l’ordre du premier tour, sur B').toMatchObject({ numero: 1, vers: { id: B } });
      expect(arrivee.numero - chaine[2].numero, 'trois tours au moins').toBeGreaterThanOrEqual(2);
    } finally {
      o.partie.fermer();
    }
  });

  it('la même remontée après plus de cent entrées écrites, hors de la fenêtre du journal, puis après sauvegarde, rechargement et `lancerLaScene`', () => {
    const { o, arrivee } = marcheLongue();
    const rangDeLOrdre = (p: PartieAuGroupe) => p.partie.etat().faitsDuTour.find(({ fait }) => fait === remonter(p, arrivee)[2])!.rang;
    const horsFenetre = (p: PartieAuGroupe) => {
      const etat = p.partie.etat();
      expect(etat.lignesAuJournal - rangDeLOrdre(p), 'plus de cent entrées écrites depuis l’ordre').toBeGreaterThan(100);
      expect(etat.journal.some((e) => e.sorte === 'tour' && e.fait.genre === 'ordre' && e.fait.numero === 1), 'l’ordre a quitté la fenêtre').toBe(false);
      expect(remonter(p, arrivee).map((f) => f.genre)).toEqual(['arrivee', 'depart', 'ordre']);
    };
    const ordreEnVue = () => o.partie.etat().journal.some((e) => e.sorte === 'tour' && e.fait.genre === 'ordre' && e.fait.numero === 1);
    for (let tour = 0; tour < 100 && ordreEnVue(); tour++) jouerLeTourDeCampagne(o, JEU);
    horsFenetre(o);
    const archive = o.partie.etat().faitsDuTour;
    const r = rouvertAvec(o, (h) => h);
    try {
      expect(r.partie.etat().faitsDuTour, 'l’archive rouverte').toEqual(archive);
      horsFenetre(r);
      r.partie.etat().lancerLaScene(sceneDu(B));
      expect(r.partie.etat().scene?.id, 'la scène lancée').toBe(`scene-${B}`);
      horsFenetre(r);
    } finally {
      r.partie.fermer();
    }
  });

  it('l’issue d’une rencontre remonte à sa rencontre', () => {
    const o = lancerSur(carte());
    poser(o, 'Guilde 1', 'g1', B, GUILDE);
    poser(o, 'Ligue 1', 'l1', E, LIGUE);
    try {
      for (let tour = 0; tour < 4 && !o.partie.etat().faitsDuTour.some(({ fait }) => fait.genre === 'issue'); tour++) jouerLeTourDeCampagne(o, JEU);
      const issue = o.partie.etat().faitsDuTour.find(({ fait }) => fait.genre === 'issue')!.fait;
      const [, rencontre, ...reste] = remonter(o, issue);
      expect(reste, 'la rencontre n’a pas d’origine').toEqual([]);
      expect(rencontre, 'la rencontre du même tour, au même lieu').toMatchObject({ genre: 'rencontre', numero: issue.numero, lieu: { id: D } });
      expect(issue).toMatchObject({ lieu: { id: D } });
    } finally {
      o.partie.fermer();
    }
  });

  it('le fait d’une compagnie dissoute garde son nom, la compagnie sortie de l’état', () => {
    const o = lancerSur(carteLongue());
    const guilde = poser(o, 'Guilde 1', 'g1', A, GUILDE);
    jouerLeTourDeCampagne(o, JEU);
    const r = tues(o, ['g1'], JEU);
    try {
      jouerLeTourDeCampagne(r, JEU);
      expect(compagnieParId(r.partie.etat(), guilde), 'dissoute').toBeUndefined();
      expect(faitsDe(r, 'dissolution', guilde).map((f) => f.numero), 'sa dissolution au second tour').toEqual([2]);
      expect(['ordre', 'depart', 'dissolution'].flatMap((g) => faitsDe(r, g as FaitDuTour['genre'], guilde)).map((f) => 'compagnie' in f && f.compagnie.nom), 'son nom à chacun de ses faits')
        .toEqual(['Guilde 1', 'Guilde 1', 'Guilde 1']);
    } finally {
      r.partie.fermer();
    }
  });

  it('une sauvegarde dont une origine ou le départ d’un trajet ne résout pas dans l’archive est refusée', () => {
    const o = lancerSur(carteLongue());
    const guilde = poser(o, 'Guilde 1', 'g1', A, GUILDE);
    try {
      jouerLeTourDeCampagne(o, JEU);
      const save = snapshotSave(o.partie.etat(), '2026-12-03T00:00:00.000Z');
      expect(lireSave(JSON.stringify(save), null), 'saine').not.toBeTypeOf('string');
      const archives = new Set(save.data.faitsDuTour.map(({ rang }) => rang));
      const orphelin = Array.from({ length: save.data.lignesAuJournal }, (_, rang) => rang).find((rang) => !archives.has(rang))!;
      expect(orphelin, 'un rang écrit qui n’est pas un fait du tour').toBeTypeOf('number');
      const archive = save.data.faitsDuTour.map((f) => (f.fait.genre === 'depart' ? { ...f, fait: { ...f.fait, origine: orphelin } } : f));
      expect(lireSave(JSON.stringify({ ...save, data: { ...save.data, faitsDuTour: archive } }), null), 'l’origine du départ orpheline').toBe('sceneInvalide');
      const tour = save.data.tourDeCampagne!;
      const trajets = { ...tour.trajets, [guilde]: { ...tour.trajets[guilde]!, faitDuDepart: orphelin } };
      expect(lireSave(JSON.stringify({ ...save, data: { ...save.data, tourDeCampagne: { ...tour, trajets } } }), null), 'le départ du trajet orphelin').toBe('sceneInvalide');
    } finally {
      o.partie.fermer();
    }
  });

  it('un départ, une arrivée ou une issue sans origine ne compile pas', () => {
    const lieu = { id: A, nom: 'Lieu 0' };
    // @ts-expect-error -- `origine` requise sur un départ
    const depart: FaitDuTour = { numero: 1, genre: 'depart', compagnie: lieu, vers: lieu, mode: lieu, arrivee: 0 };
    // @ts-expect-error -- `origine` requise sur une arrivée
    const arrivee: FaitDuTour = { numero: 1, genre: 'arrivee', compagnie: lieu, lieu };
    // @ts-expect-error -- `origine` requise sur une issue
    const issue: FaitDuTour = { numero: 1, genre: 'issue', lieu, vainqueurs: null };
    expect([depart, arrivee, issue].map((f) => f.genre)).toEqual(['depart', 'arrivee', 'issue']);
  });
});
