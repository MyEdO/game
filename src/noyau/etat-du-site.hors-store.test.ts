/** L'état d'un site, tenu à son lieu quel que soit qui le visite : le groupe qui l'a ouvert et la compagnie qui y arrive lisent et
 *  écrivent le même. Lustria 84 l.9-51 ; MyEdO/game#7203 */
import { describe, expect, it } from 'vitest';
import { poserLeDataset } from '../data/datasetDeTest.testkit';
import { createHero } from '../engine/character';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { ouvrirLeBanc } from './banc.testkit';
import { draineCascade } from './cascade.testkit';
import { avecLaPosition, compagnieParId } from './compagnies';
import { refusDeFouillerLeSite, siteDuLieuEnVue, visiterLeSite } from './sites';
import { FOUILLES, OBJETS, RANGEES, RUINES, carteAuSite, poserLaTableDesSites } from './sites.testkit';
import { premierTour } from './tourDeCampagne/reglage';

poserLaTableDesSites();

const IA = 'c-ia';
const heros = (id: string, seed: number) => ({ ...createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: id, seed }), id });
/** Le groupe et une compagnie de l'IA en expédition, au même site de rangée `rangee`. */
function auMemeSite(rangee?: string) {
  const b = ouvrirLeBanc({ etat: {
    party: [heros('h1', 3)], flags: {}, tourDeCampagne: premierTour(0, 1), worldMap: carteAuSite(rangee ? { rangee } : {}),
  } });
  b.setState((s) => ({ compagnies: [...s.compagnies, { id: IA, label: 'Défricheurs', reserve: [{ heros: heros('r1', 5), lieu: null }], position: { lieu: RUINES }, pilotage: { profil: 'explorateurs', dernierTour: 0, expedition: { site: RUINES, fait: 0 } } }] }));
  b.setState((s) => avecLaPosition(s, { lieu: RUINES }));
  return b;
}
const visiter = (b: ReturnType<typeof auMemeSite>, compagnie: string) => visiterLeSite(b.getState, b.setState as never, compagnie);

describe('le groupe tient le site ouvert quand une compagnie y arrive', () => {
  it('elle trouve sa rangée, ses fouilles s’ajoutent à celles du groupe, et le départ du groupe n’en efface aucune', () => {
    const b = auMemeSite(RANGEES.profanee);
    b.actions.entrerAuSite();
    const rangee = b.getState().sitesVisites[RUINES];
    expect(rangee).toEqual({ rangee: RANGEES.profanee, surPiste: false, closes: [] });
    visiter(b, IA);
    expect(b.getState().sitesVisites[RUINES]).toEqual({ ...rangee, closes: [FOUILLES.sansTest] });
    expect(refusDeFouillerLeSite(b.getState(), 'h1', FOUILLES.sansTest)).toEqual({ motif: 'fouilleClose' });
    b.actions.quitterLeSite();
    expect([b.getState().site, b.getState().sitesVisites[RUINES]]).toEqual([null, { ...rangee, closes: [FOUILLES.sansTest] }]);
    expect(compagnieParId(b.getState(), IA)?.pilotage?.expedition?.visitee).toBe(true);
  });

  it('une visite qui attend d’être jouée retient le groupe : ni entrée, ni fouille, ni départ ; la sienne ne le retient pas', () => {
    const b = auMemeSite(RANGEES.profanee);
    const attendre = (visite: string) => b.setState((s) => ({ tourDeCampagne: { ...s.tourDeCampagne!, rencontres: [{ visite, lieu: { lieu: RUINES }, minute: s.gameTime, fait: 0 }] } }));
    const refus = () => siteDuLieuEnVue(b.getState())?.refus;
    attendre(IA);
    expect(refus()).toEqual({ motif: 'lieuOccupe' });
    attendre(b.getState().compagnieDuGroupe);
    expect(refus()).toBeNull();
    b.actions.entrerAuSite();
    attendre(IA);
    expect([refus(), refusDeFouillerLeSite(b.getState(), 'h1', FOUILLES.sansTest)]).toEqual([{ motif: 'lieuOccupe' }, { motif: 'lieuOccupe' }]);
  });

  it('une étape du site parquée retient le groupe comme l’étape ouverte', () => {
    const b = auMemeSite();
    b.actions.entrerAuSite();
    const ouverte = b.getState().pendingCascade!;
    expect(ouverte.participants[0].kind).toBe('entreeAuSite');
    b.setState({ pendingCascade: null, suspendedCascades: [ouverte] });
    expect(siteDuLieuEnVue(b.getState())?.refus).toEqual({ motif: 'fouilleEnCours' });
  });
});

describe('la trouvaille qui corrompt', () => {
  poserLeDataset('activities', (toutes) => toutes.map((a) => ((a.id as string) === FOUILLES.sansTest
    ? { ...a, stake: 'Une trouvaille.', stakeForm: 'descripteur', reussite: [...a.reussite ?? [], { op: 'corruptionExposure', niveau: 'mineure', nature: 'physique' }] } as typeof a : a)));

  it('laissée là, sa fouille reste close au lieu, et la question qui attend retient le groupe', () => {
    const b = auMemeSite(RANGEES.profanee);
    visiter(b, b.getState().compagnieDuGroupe);
    expect(b.getState().pendingCascade?.participants.map((p) => p.kind)).toEqual(['ramassage']);
    expect(siteDuLieuEnVue(b.getState())?.refus).toEqual({ motif: 'fouilleEnCours' });
    draineCascade(b.getState, 5, () => 50, () => 'laisser');
    expect(b.getState().sitesVisites[RUINES].closes).toEqual([FOUILLES.sansTest]);
    expect(b.getState().party[0].items?.some((i) => i.trappingId === OBJETS.or)).toBe(false);
  });
});
