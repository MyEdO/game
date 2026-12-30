/**
 * L'OFFRE D'UN ÉTABLISSEMENT DU LIEU (#5476 D) : chaque établissement offre au groupe ses offres (`PlaceService.offres`,
 * celles de son type au catalogue puis les siennes), prises par le verbe `prendreLOffre` au verdict UNIQUE
 * `refusDePrendreLOffre`, celui que le geste de l'écran du lieu porte avant le clic (`lieuEnVue`). Une offre ouvre l'écran
 * de son établissement (`ouvrirLEtablissement`), au refus du verbe qui l'ouvre ; à prix, les bourses doivent le couvrir
 * (`refusDeLOffre`, commun à l'action authorée d'une entité). `docs/plans/2026-12-01-lieu-unique.md` § 7.4
 */
import { describe, it, expect } from 'vitest';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { resetSceneRegistry } from './monde/registreDesScenes';
import { SERVICE_CITE, type WorldMap } from './worldMap';
import { tousLesHerosDeScenario } from '../scenes/test-scenarios/_heros';
import { lieuEnVue } from './lieuEnVue';
import { fenetreDuJeu } from './combatAuto';
import { refusDuMontant } from './bourseFlow';
import { refusAQuai } from './portFlow';
import { fromBrass } from '../engine/money';
import { etablissementDeTest, lieuDeTest } from '../engine/lieuDeTest.testkit';
import type { Offre } from '../data/schemas/grammaire/offre';
import type { PrixSansTirage } from '../data/schemas/grammaire/mecanique/valeursDOp';
import { emptyScene } from './monde/sceneNeuve';

const MONTANT = 1_000_000;
const HORS_DE_PORTEE: PrixSansTirage = { montant: { brass: MONTANT }, payeur: 'groupe' };

/** L'offre `id` qui ouvre l'écran `ecran` de son établissement, au prix `prix` s'il est donné. */
const offre = (id: string, ecran: 'repos' | 'rumeurs' | 'boutique', prix?: PrixSansTirage): Offre =>
  ({ id, label: id, flow: { kind: 'effet', effet: { type: 'ouvrirLEtablissement', ecran } }, temps: { minutes: 0 }, ...(prix ? { price: prix } : {}) });

/** Un bourg à auberge, échoppe et port, dont chaque offre d'auberge et d'échoppe est au prix `prix` s'il est donné. */
const bourg = (prix?: PrixSansTirage): WorldMap => ({
  id: 'carte', label: 'Carte', routes: [],
  places: [{
    id: lieuDeTest('bourg'), label: 'Bourg', pos: { x: 0, y: 0 }, scene: { id: 'place' }, taille: 3,
    port: { taille: 2, richesse: 2, production: [] },
    services: [
      { id: etablissementDeTest('auberge'), kind: { id: 'auberge' }, label: 'Auberge', offres: [offre('dormir', 'repos', prix), offre('informations', 'rumeurs', prix)] },
      { id: etablissementDeTest('forge'), kind: { id: 'forgeron' }, label: 'Forge', offres: [offre('entrer', 'boutique', prix)] },
    ],
  }],
});

/** Les prises que le bourg offre : établissement, offre, fenêtre qui tient la main une fois son écran ouvert (le repos,
 *  le Test de Ragot des rumeurs, l'échoppe). */
const PRISES = [['auberge', 'dormir', 'repos'], ['auberge', 'informations', 'cascade'], ['forge', 'entrer', 'marchand']] as const;

/** Le groupe au bourg `carte`, l'écran du lieu ouvert. */
function monter(carte: WorldMap): Banc {
  resetSceneRegistry();
  const banc = ouvrirLeBanc();
  const place = emptyScene('place', 6, 6);
  place.entities.push({ id: 'hs', kind: 'heroStart', pos: { x: 0, y: 0 } });
  banc.getState().fixerLeGroupe(tousLesHerosDeScenario(idsDeTest));
  banc.getState().chargerLeProjet({ scenes: [place], entryId: 'place', worldMap: carte, projet: null });
  banc.getState().ouvrirLeLieu();
  return banc;
}

/** Le geste de l'offre `offreId` de l'établissement `etablissement` à l'écran du lieu. */
const geste = (banc: Banc, etablissement: string, offreId: string) =>
  lieuEnVue(banc.getState())?.services.find((sv) => sv.id === etablissement)?.gestes.find((x) => x.geste.args[1] === offreId);
/** Le refus du dernier geste, dit à l’écran (`refuserGeste`). */
const dernier = (banc: Banc) => banc.getState().refus?.raison;

describe('les offres d’un établissement du lieu, prises par leur verbe', () => {
  it.each(PRISES)('« %s » offre « %s » : prise, elle ouvre son écran (%s)', (etablissement, offreId, fenetre) => {
    const banc = monter(bourg());
    expect(geste(banc, etablissement, offreId)?.refus).toBeNull();
    banc.getState().prendreLOffre(etablissement, offreId);
    expect(fenetreDuJeu(banc.getState())?.cle).toBe(fenetre);
  });

  it.each(PRISES)('« %s » offre « %s » à prix : sans le sou, refusée au geste et au verbe d’un même verdict, rien d’ouvert', (etablissement, offreId) => {
    const banc = monter(bourg(HORS_DE_PORTEE));
    const refus = refusDuMontant(banc.getState(), fromBrass(MONTANT));
    expect(refus).not.toBeNull();
    expect(geste(banc, etablissement, offreId)?.refus).toEqual(refus);
    banc.getState().prendreLOffre(etablissement, offreId);
    expect([dernier(banc), fenetreDuJeu(banc.getState())?.cle]).toEqual([refus, 'ecranDuLieu']);
  });

  it('une surface rangée après l’écran du lieu tient la main : l’offre est refusée au geste et au verbe (#6380)', () => {
    const banc = monter(bourg());
    banc.setState({ screen: 'compendium' });
    expect(fenetreDuJeu(banc.getState())?.cle).toBe('ecranDuLieu');
    expect(geste(banc, 'auberge', 'dormir')?.refus).toEqual({ motif: 'mainTenue' });
    banc.getState().prendreLOffre('auberge', 'dormir');
    expect([dernier(banc), banc.getState().pendingRest]).toEqual([{ motif: 'mainTenue' }, null]);
  });

  it('le port, sans navire à quai : son geste est fermé avant le clic par la raison du quai, que le verbe dit', () => {
    const banc = monter(bourg());
    const refus = refusAQuai(banc.getState());
    expect(refus).not.toBeNull();
    expect(geste(banc, SERVICE_CITE.port, 'entrer')?.refus).toEqual(refus);
    banc.getState().prendreLOffre(SERVICE_CITE.port, 'entrer');
    expect([dernier(banc), fenetreDuJeu(banc.getState())?.cle]).toEqual([refus, 'ecranDuLieu']);
  });
});

