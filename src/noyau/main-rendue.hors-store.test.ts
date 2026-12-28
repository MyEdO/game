/**
 * LE TOUR QUI REND LA MAIN (MyEdO/game#7827, `ReglageDuTour.rendLaMain`) : le groupe arrivé avant la fin du tour s'arrête où
 * il est et joue ; sa marche suivante part de l'heure qu'il est et reste du même tour, où les autres compagnies gardent
 * leur ordre ; le temps vécu sur place finit le tour (`tourADerouler`). Carte et scènes CONSTRUITES.
 */
import { afterAll, beforeAll, describe, expect, it, onTestFinished } from 'vitest';
import { BIBLIOTHEQUE } from '../data/_racines-vivantes.generated';
import { bibliothequeDeLHote, remplacerLaBibliotheque } from '../hote/catalogue';
import { ouvrirLeLancement, rouvrirLaSauvegarde, type PartieAuGroupe } from '../hote/partie';
import { draineLeTour, resoudreAuSiege } from '../tourAuSiege.testkit';
import { GUILDE, LIVRE_DES_FACTIONS } from '../engine/factionsDeTest.testkit';
import { MINUTES_PER_DAY } from '../engine/clock';
import { draineCascade } from './cascade.testkit';
import { positionDuGroupe, compagnieParId } from './compagnies';
import { engage } from './creation/engagement.testkit';
import { lancementDuProjet } from './lancementDeScenario';
import { emptyNarratif } from './monde/campaignNarratif';
import { lireSave, snapshotSave } from './persistance/save';
import { departVers } from './tourDeCampagne/gestes';
import { tourADerouler } from './tourDeCampagne/sieges';
import { type OrdreDeCampagne } from './tourDeCampagne/etat';
import { A, B, C, D, ENTREES, LIEUX, REGLAGE, carte, jeu, ordonnerAuSiege, poser, sceneDu } from './tourDeCampagne.testkit';

let bibliotheque: ReturnType<typeof bibliothequeDeLHote>;
beforeAll(() => {
  bibliotheque = bibliothequeDeLHote();
  remplacerLaBibliotheque({ ...BIBLIOTHEQUE, 'factions.json': LIVRE_DES_FACTIONS['factions.json'] } as never);
});
afterAll(() => remplacerLaBibliotheque(bibliotheque));

/** Le jeu du tour de trois jours, qui rend la main. */
const jeuQuiRend = jeu({ ...REGLAGE, duree: 3 * MINUTES_PER_DAY, rendLaMain: true });

/** Le groupe d'un héros en A, et les Errants, sans faction ni pilote, en D. */
function partir(sous = jeuQuiRend): { o: PartieAuGroupe; errants: string } {
  const scenes = [...LIEUX, 'route'].map((l) => sceneDu(l));
  const o = ouvrirLeLancement(ENTREES, sous as never, () => lancementDuProjet({ scenes, worldMap: carte(), narratif: emptyNarratif() }, [], scenes[0].id, null), () => {});
  onTestFinished(() => o.partie.fermer());
  o.partie.etat().recruterLeHeros(engage('h1'));
  return { o, errants: poser(o, 'Errants', 'e1', D, GUILDE, false) };
}
const ou = (o: PartieAuGroupe) => positionDuGroupe(o.partie.etat())?.lieu ?? null;
const vers = (route: number, lieu: string): OrdreDeCampagne => ({ verbe: 'deplacer', route: `route-${route}`, vers: { lieu: lieu as never }, mode: 'pied' });
/** Le tour résolu depuis l'écran du lieu, sa séquence drainée. */
function resoudre(o: PartieAuGroupe): void {
  if (!o.partie.etat().lieuOuvert) o.partie.etat().ouvrirLeLieu();
  resoudreAuSiege(o);
  draineLeTour(o);
}
function marcher(o: PartieAuGroupe, route: number, lieu: string): void {
  expect(ordonnerAuSiege(o, o.partie.etat().compagnieDuGroupe, vers(route, lieu)).issue).toBe('appliquee');
  resoudre(o);
}

describe('le tour qui rend la main', () => {
  it('le groupe arrivé s’arrête, avant la fin du tour ; sa marche suivante reste du même tour, sans que nul autre ne rejoue', () => {
    const { o, errants } = partir();
    expect(ordonnerAuSiege(o, errants, vers(2, C)).issue).toBe('appliquee');
    marcher(o, 0, B);
    const arrive = o.partie.etat();
    expect([ou(o), arrive.tourDeCampagne!.numero, arrive.tourDeCampagne!.mainRendue]).toEqual([B, 1, true]);
    expect(arrive.gameTime).toBeLessThan(arrive.tourDeCampagne!.debut + 3 * MINUTES_PER_DAY);
    marcher(o, 1, C);
    const loin = o.partie.etat();
    expect([ou(o), loin.tourDeCampagne!.numero, loin.gameTime > arrive.gameTime]).toEqual([C, 1, true]);
    expect(compagnieParId(loin, errants)!.position?.lieu, 'les Errants, arrivés une fois').toBe(C);
  });

  it('sans ce réglage, le tour va à sa fin', () => {
    const { o } = partir(jeu({ ...REGLAGE, duree: 3 * MINUTES_PER_DAY }));
    marcher(o, 0, B);
    expect([ou(o), o.partie.etat().tourDeCampagne!.numero, o.partie.etat().tourDeCampagne!.mainRendue]).toEqual([B, 2, undefined]);
  });

  it('la main rendue revient de la sauvegarde', () => {
    const { o } = partir();
    marcher(o, 0, B);
    const lue = lireSave(JSON.stringify(snapshotSave(o.partie.etat(), '2026-12-25T00:00:00.000Z')), null);
    if (typeof lue === 'string') throw new Error(`save refusée : ${lue}`);
    const relue = rouvrirLaSauvegarde(lue, jeuQuiRend as never, () => {});
    onTestFinished(() => relue.partie.fermer());
    expect(relue.partie.etat().tourDeCampagne).toEqual(o.partie.etat().tourDeCampagne);
  });

  it('le temps vécu sur place au-delà du tour le fait dérouler, l’horloge ne recule pas', () => {
    const { o } = partir();
    expect(tourADerouler(o.partie.etat())).toBe(false);
    o.partie.etat().avancerLeTemps(3 * MINUTES_PER_DAY + 600);
    draineCascade(() => o.partie.etat());
    const { gameTime } = o.partie.etat();
    expect(tourADerouler(o.partie.etat())).toBe(true);
    resoudre(o);
    expect([o.partie.etat().tourDeCampagne!.numero, ou(o), o.partie.etat().gameTime >= gameTime]).toEqual([2, A, true]);
  });

  it('le départ vers un lieu lointain nomme sa première marche et compte tout le chemin', () => {
    const { o } = partir();
    const [pres, loin] = [B, C].map((l) => departVers(o.partie.etat(), l)!);
    expect([pres.par, loin.par, pres.refus, loin.refus]).toEqual([B, B, null, null]);
    expect(loin.jours).toBeGreaterThanOrEqual(pres.jours);
    expect(departVers(o.partie.etat(), A)).toBeNull();
  });
});
