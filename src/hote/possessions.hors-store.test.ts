/** Les porteurs et le navire dans la fiche partagée du groupe. MyEdO/game#5236, #614, #267 */
import { avanceEtapeCascade } from '../noyau/cascade.testkit';
import { expect, it } from 'vitest';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { ouvrirLeBanc } from '../noyau/banc.testkit';
import { lancerLeScenario } from '../noyau/lancementDeScenario';
import { lancementDuScenario } from '../scenes/test-scenarios/_shared';
import { scenario } from '../scenes/test-scenarios/14-voyage-maritime';
import { zonesDeLEcran } from './ecran';
import { fenetreADessiner } from './gestes';
import { projeter } from './projection';
import type { Entite } from './elements';

it('les deux membres retrouvent la cogue commune, seul le propriétaire voit ses bêtes, véhicules et navires privés', () => {
  const { getState, setState, actions } = ouvrirLeBanc();
  lancerLeScenario(getState, setState, lancementDuScenario(scenario, idsDeTest, getState().catalogue));
  const [capitaine, timoniere] = getState().party;
  const bien = { ownerId: capitaine.id, location: { kind: 'avec-son-proprietaire' } as const, items: [] };
  actions.ajouterLaPossession({ ...bien, nature: 'bete', ref: { id: 'chien' }, label: 'Pistache' });
  actions.ajouterLaPossession({ ...bien, nature: 'vehicule', vehicleId: 'charrette' });
  actions.ajouterLaPossession({ ...bien, nature: 'navire', vehicleId: 'barque-fluviale', label: 'Bise',
    naval: { morale: { score: 60, lastMoraleWeek: 0, factors: [] } } });
  const biensDe = (porteur: string) => {
    const s = getState();
    const p = projeter(s, 0, 0, { autres: 0, offres: 0, cibles: 0, gestes: 0, entites: 0 });
    const z = zonesDeLEcran(s, p, fenetreADessiner(s), { fiche: { porteur } }, null, []);
    return z['fiche.sections'].find((x) => x.id === 'section/possessions')!.elements
      .filter((e): e is Entite => e.type === 'entite' && e.id.startsWith('bien/'));
  };
  const auCapitaine = biensDe(capitaine.id);
  const aLaTimoniere = biensDe(timoniere.id);
  for (const nom of ['Pistache', 'Charrette', 'Bise']) {
    expect(auCapitaine.some((b) => b.nom === nom)).toBe(true);
    expect(aLaTimoniere.some((b) => b.nom === nom)).toBe(false);
  }
  for (const biens of [auCapitaine, aLaTimoniere]) {
    const cogue = biens.find((b) => b.id === `bien/${getState().vessel!.uid}`)!;
    expect(cogue.nom).toBe('Cogue');
    expect(cogue.elements).toEqual(expect.arrayContaining([
      expect.objectContaining({ id: 'blessures', valeur: '15 / 50' }),
      expect.objectContaining({ id: 'moral', valeur: '75' }),
      expect.objectContaining({ id: 'eau', valeur: '2900' }),
    ]));
  }
});

it('ouvre la cale, déplace une partie du lot et relit les traits, les améliorations et la charge du véhicule', () => {
  const { getState, setState, actions } = ouvrirLeBanc();
  lancerLeScenario(getState, setState, lancementDuScenario(scenario, idsDeTest, getState().catalogue));
  const [capitaine, timoniere] = getState().party;
  const charrette = actions.ajouterLaPossession({
    ownerId: capitaine.id, location: { kind: 'avec-son-proprietaire' }, items: [], nature: 'vehicule', vehicleId: 'charrette',
  });
  setState({ vessel: { ...getState().vessel!, cargo: [{ uid: 'laine', cargoId: 'laine-mer', enc: 40, basePriceGold: 1 }], upgrades: [{ id: 'clinfoc' }] } });
  const dossier = (objet: string, porteur = capitaine.id) => {
    const s = getState();
    const p = projeter(s, 0, 0, { autres: 0, offres: 0, cibles: 0, gestes: 0, entites: 0 });
    return zonesDeLEcran(s, p, fenetreADessiner(s), { fiche: { porteur, objet } }, null, [])['fiche.objet'][0]?.elements;
  };
  const navire = `bien/${getState().vessel!.uid}`;
  const panneau = (objet: string, id = 'contenu') => dossier(objet).find((e): e is Entite => e.type === 'entite' && e.id === id)!.elements;
  expect(panneau(navire, 'volets')).toContainEqual(expect.objectContaining({
    id: 'volet/charge', jeu: { fiche: { porteur: capitaine.id, objet: `${navire}/charge` } },
  }));
  expect(panneau(navire, 'profil')).toContainEqual(expect.objectContaining({ libelle: 'Cap', valeur: '300' }));
  expect(panneau(`${navire}/ameliorations`)).toContainEqual(expect.objectContaining({ nom: 'Clinfoc' }));
  expect(panneau(`${navire}/equipage`)).toContainEqual(expect.objectContaining({ id: 'voiles', valeur: '8' }));
  expect(panneau(`${navire}/charge`)).toContainEqual(expect.objectContaining({ nom: 'Laine', elements: expect.arrayContaining([
    expect.objectContaining({ verbe: 'deplacerLaCargaison', champs: [
      expect.objectContaining({ valeur: 'laine' }), expect.objectContaining({ valeur: charrette }), expect.objectContaining({ min: 1, max: 25 }),
    ] }),
  ]) }));
  actions.deplacerLaCargaison('laine', charrette, 20);
  // MDG 12 l.21-35 : la cale (20), la charrette qui suit son propriétaire à bord (10 + 20) et les 4 héros Moyens en surnombre (24).
  expect(panneau(navire, 'identite')).toContainEqual(expect.objectContaining({ id: 'charge', courant: 74 }));
  expect(panneau('bien/' + charrette, 'identite')).toContainEqual(expect.objectContaining({ id: 'charge', courant: 20, max: 25 }));
  expect(dossier('bien/' + charrette, timoniere.id)).toBeUndefined();
  expect(panneau('bien/' + charrette, 'gestes')).not.toContainEqual(expect.objectContaining({ id: 'confirmer' }));
  expect(panneau('bien/' + charrette + '/abandon')).toContainEqual(expect.objectContaining({
    id: 'confirmer', jeu: { type: 'cederLaPossession', args: [charrette] },
  }));
});

it('renomme la bête du propriétaire et la débarque par le dossier du navire qui la porte', () => {
  const { getState, setState, actions } = ouvrirLeBanc();
  lancerLeScenario(getState, setState, lancementDuScenario(scenario, idsDeTest, getState().catalogue));
  const porteur = getState().party[0].id;
  const bien = { ownerId: porteur, location: { kind: 'avec-son-proprietaire' } as const, items: [] };
  const bete = actions.ajouterLaPossession({ ...bien, nature: 'bete', ref: { id: 'mule' } });
  const navire = actions.ajouterLaPossession({ ...bien, nature: 'navire', vehicleId: 'cogue',
    naval: { morale: { score: 60, lastMoraleWeek: 0, factors: [] } } });
  const ouvrir = (uid: string) => {
    const s = getState();
    const p = projeter(s, 0, 0, { autres: 0, offres: 0, cibles: 0, gestes: 0, entites: 0 });
    return zonesDeLEcran(s, p, fenetreADessiner(s), { fiche: { porteur, objet: 'bien/' + uid } }, null, [])['fiche.objet'][0];
  };
  actions.renommerLaPossession(bete, 'Marguerite');
  expect(ouvrir(bete).nom).toBe('Marguerite');
  expect(ouvrir(bete).elements).toContainEqual(expect.objectContaining({
    id: 'profil', elements: expect.arrayContaining([expect.objectContaining({ id: 'profil/m' })]),
  }));
  actions.embarquer(bete, navire);
  const aBord = ouvrir(navire + '/charge');
  expect(aBord.elements).toContainEqual(expect.objectContaining({ id: 'contenu', elements: expect.arrayContaining([
    expect.objectContaining({ id: 'abord', elements: [expect.objectContaining({ nom: 'Marguerite', elements: expect.arrayContaining([
      expect.objectContaining({ jeu: { type: 'debarquer', args: [bete] }, refus: null }),
    ]) })] }),
  ]) }));
  actions.debarquer(bete);
  expect(getState().possessions.find((x) => x.uid === bete)?.location.kind).toBe('avec-son-proprietaire');
});

it('à quai, Entrée reste sur la fermeture du port malgré les formulaires de recrutement et de vivres', () => {
  const { getState, setState, actions } = ouvrirLeBanc();
  lancerLeScenario(getState, setState, lancementDuScenario(scenario, idsDeTest, getState().catalogue));
  for (let i = 0; i < 20 && getState().pendingCascade; i++) avanceEtapeCascade(getState);
  actions.ouvrirLePort();
  if (getState().pendingEtalLot) actions.jetValider('etalLot');
  const etat = getState();
  const p = projeter(etat, 0, 0, { autres: 0, offres: 0, cibles: 0, gestes: 0, entites: 0 });
  const zones = zonesDeLEcran(etat, p, fenetreADessiner(etat), null, null, []);
  const services = zones['fenetre.corps'].flatMap((e) => e.type === 'entite' ? e.elements : []);
  expect(services.flatMap((e) => e.type === 'formulaire' && e.principal ? [e.verbe] : []))
    .toEqual(expect.arrayContaining(['recruterLEquipage', 'avitaillerLeNavire']));
  expect([...zones['fenetre.gestes'], ...services].filter((e) => 'focus' in e && e.focus).map((e) => e.id))
    .toEqual(['fenetreFermer@port']);
});
