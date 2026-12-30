/**
 * LA NUIT DU GROUPE AU MONDE SOUS LE TOUR DE CAMPAGNE (MyEdO/game#7163 ; plan `docs/plans/2026-12-03-tour-de-campagne.md`
 * § 3.15, « La nuit ») : dans un jeu à tour, le groupe engagé posé à un lieu dort à chaque aube franchie en dormeur
 * (`nuitDuDormeur`, LDB 18 l.294), sa dernière aube dormie en `lastNightDay` : des tours d'un jour ne lui laissent
 * aucun Exténué de privation de sommeil (LDB 16 l.92, règle maison `voyage-privation-de-sommeil`). Hors jeu à tour, le
 * même temps passé sans repos garde la privation.
 *
 * Carte et scène construites (`sceneDu`) ; héros recruté au groupe par son verbe ; le tour résolu par la porte des gestes
 * (`resoudreLeTour`) à l'écran du lieu, le temps passé hors tour par le verbe `laisserPasserLeTemps`.
 */
import { describe, expect, it } from 'vitest';
import { lieuDeTest, regionDeTest } from '../engine/lieuDeTest.testkit';
import { dawnMinute, dayIndex, MINUTES_PER_DAY } from '../engine/clock';
import { poserLEtat } from '../engine/poseDesEtats';
import { stacks } from '../engine/pionsDEtat';
import { catalogueDeTest, idDeFixtureSousCatalogue } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { poserLeDataset } from '../data/datasetDeTest.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { itemFromTrappingById } from '../engine/items/gabarit';
import type { PartieAuGroupe } from '../hote/partie';
import type { WorldMap } from './worldMap';
import { engage } from './creation/engagement.testkit';
import { rationsRecues } from './banc.testkit';
import { lesDesA } from './battleRng.testkit';
import { draineCascade } from './cascade.testkit';
import { compagnieAuMonde, compagnieParId } from './compagnies';
import { REGLAGE, jeu } from './tourDeCampagne.testkit';
import { lancer, resoudreLeTour } from '../bancDeLExpedition.testkit';
import { poserLInventaire } from '../engine/items/pose';

const HALTE = lieuDeTest('nuit-halte');
const JOURS = 3;
const REGION = regionDeTest('nuit-region');
const TENACE = idDeFixtureSousCatalogue('profilDeVoyage', 'nuit-fatigue-tenace', undefined, catalogueDeTest({}));
poserLeDataset('profilsDeVoyage', (profils) => [...profils, ...profils.filter((p) => p.parDefaut).map(({ parDefaut: _parDefaut, ...p }) => ({ ...p, id: TENACE, passive: [{ op: 'etatTenace' as const, etat: { id: 'extenue' as const } }] }))]);
/** La halte, seule sur la carte, à personne, sans route ni établissement. */
const carte = (): WorldMap => ({
  id: 'carte-de-la-nuit', label: 'Carte de la nuit', routes: [],
  places: [{ id: HALTE, label: 'Halte', pos: { x: 0, y: 0 }, scene: { id: `scene-${HALTE}` } }],
});

/** La partie lancée sur la carte `sur` de la halte, sous le réglage du tour `reglage`, `m1` recruté au groupe, posé à la halte. */
function groupePose(reglage: Parameters<typeof jeu>[0], sur = carte()): PartieAuGroupe {
  const o = lancer(sur, jeu(reglage));
  o.partie.etat().recruterLeHeros(engage('m1'));
  const s = o.partie.etat();
  expect(compagnieParId(s, s.compagnieDuGroupe)?.position, 'le groupe posé à la halte').toEqual({ lieu: HALTE });
  return o;
}
/** La halte, un site à explorer (`site`) ou non, sous un profil de voyage à fatigue tenace. */
const haltePar = (site: boolean): WorldMap => ({
  ...carte(),
  regions: [{ id: REGION, label: 'Région de la nuit', profilDeVoyage: { id: TENACE }, provenanceDuProfilDeVoyage: { maison: 'Banc de la nuit.' } }],
  places: carte().places.map((p) => ({ ...p, region: { id: REGION }, ...(site ? { site: { table: { id: 'cite-temple' } } } : {}) })),
});
const m1 = (o: PartieAuGroupe) => o.partie.etat().party.find((h) => h.id === 'm1')!;

describe('la nuit du groupe au monde sous le tour de campagne (MyEdO/game#7163 ; plan § 3.15)', () => {
  it('des tours d’un jour : le groupe posé dort et campe à chaque aube (LDB 09 l.552, MyEdO/game#5859), aucun Exténué de privation, `lastNightDay` à la dernière aube franchie', () => {
    const o = groupePose({ ...REGLAGE, duree: MINUTES_PER_DAY });
    try {
      const s0 = o.partie.etat();
      expect(compagnieAuMonde(s0, compagnieParId(s0, s0.compagnieDuGroupe)!), 'le groupe au monde').toBe(true);
      o.partie.etat().ouvrirLeLieu();
      const depart = dayIndex(s0.gameTime);
      lesDesA(5, 1, () => { for (let i = 0; i < JOURS; i++) resoudreLeTour(o); });
      const s = o.partie.etat();
      expect(rationsRecues(s.journal), 'le Test du camp réussi à chaque aube').toEqual(Array(JOURS).fill(['m1', 1]));
      expect(dayIndex(s.gameTime) - depart, 'les jours du tour franchis').toBe(JOURS);
      expect(stacks(m1(o), 'extenue'), 'aucun Exténué de privation').toBe(0);
      expect(s.lastNightDay, 'la dernière aube franchie, dormie').toBe(dayIndex(s.gameTime - dawnMinute(s.catalogue)));
    } finally {
      o.partie.fermer();
    }
  });

  it.each([{ site: true, reste: 2 }, { site: false, reste: 0 }])('sous un profil à fatigue tenace, halte à explorer $site : la nuit, le Test du camp réussi, laisse $reste Exténué ; Lustria 83 l.66 ; LDB 09 l.552', ({ site, reste }) => {
    const o = groupePose({ ...REGLAGE, duree: MINUTES_PER_DAY }, haltePar(site));
    try {
      poserLEtat(m1(o), 'extenue', 2, o.partie.etat().catalogue);
      poserLInventaire(m1(o), [{ ...itemFromTrappingById('ration', idsDeTest)!, uid: 'r1' }]);
      o.partie.etat().ouvrirLeLieu();
      lesDesA(5, 1, () => resoudreLeTour(o));
      expect(stacks(m1(o), 'extenue')).toBe(reste);
    } finally {
      o.partie.fermer();
    }
  });

  it('hors jeu à tour, le même temps passé sans repos garde la privation de sommeil', () => {
    const o = groupePose(null);
    try {
      const s0 = o.partie.etat();
      expect(s0.tourDeCampagne, 'hors tour').toBeNull();
      const nuit = s0.lastNightDay;
      o.partie.envoyer({ type: 'laisserPasserLeTemps', args: [JOURS * MINUTES_PER_DAY] } as never);
      draineCascade(() => o.partie.etat());
      expect(o.partie.etat().lastNightDay, 'aucune nuit dormie').toBe(nuit);
      expect(stacks(m1(o), 'extenue'), 'la privation de sommeil').toBeGreaterThan(0);
    } finally {
      o.partie.fermer();
    }
  });
});
