/** La chronique de Chroniques montre la vie des villes (MyEdO/game#5906) : sur deux tours à la graine 1, elle garde
 *  (`dansLaChronique`), à côté des faits du tour, le logement qu'un membre paie ou quitte, les vivres qu'il reçoit, ce
 *  qu'il achète et la faim dont il sort, chacun rédigé (`redigerLEntree`) ; la page la rend telle (`page.test.ts`). */
import { afterAll, describe, expect, it } from 'vitest';
import { redigerLEntree } from '../../../src/hote/journal';
import { t } from '../../../src/i18n';
import type { EntreeDuJournal } from '../../../src/noyau';
import { dansLaChronique } from '../../../src/hote/partieDeCampagne';
import { jouerLeTour, ouvrir } from '../partie';

const o = ouvrir(1);
afterAll(() => o.partie.fermer());

const logementPaye = (e: EntreeDuJournal) => e.sorte === 'fait' && e.fait.genre === 'logement' && !e.fait.depart;
const logementQuitte = (e: EntreeDuJournal) => e.sorte === 'fait' && e.fait.genre === 'logement' && !!e.fait.depart;
const vivresRecus = (e: EntreeDuJournal) => e.sorte === 'fait' && e.fait.genre === 'acquisition' && 'trapping' in e.fait.objet && e.fait.objet.trapping === 'ration';
const achatPaye = (e: EntreeDuJournal) => e.sorte === 'fait' && e.source?.libelle === t('mf.achat') && e.fait.genre === 'argent' && e.fait.valeur < 0;
const achatRecu = (e: EntreeDuJournal) => e.sorte === 'fait' && e.source?.libelle === t('mf.achat') && e.fait.genre === 'acquisition';
const privation = (e: EntreeDuJournal) => e.sorte === 'fait' && e.fait.genre === 'privation';

describe('la chronique des deux premiers tours de Chroniques montre la vie des villes (MyEdO/game#5906)', () => {
  it('elle garde et rédige des logements payés et quittés, des vivres reçus, des achats payés et reçus et la faim', () => {
    const chronique = Array.from({ length: 2 }, () => jouerLeTour(o).journal).flat().filter(dansLaChronique);
    for (const [nom, genre] of [
      ['logement payé', logementPaye], ['logement quitté', logementQuitte], ['vivres reçus', vivresRecus], ['achat payé', achatPaye], ['achat reçu', achatRecu],
      ['privation', privation],
    ] as const) {
      const faits = chronique.filter(genre);
      expect(faits.length, `${nom} dans la chronique`).toBeGreaterThan(0);
      expect(faits.filter((e) => redigerLEntree(e) === null), `${nom} rédigés`).toEqual([]);
    }
  }, 60_000);
});
