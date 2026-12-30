/** La chronique de Chroniques montre la vie des villes (MyEdO/game#5906) : sur deux tours à la graine 7, elle garde
 *  (`dansLaChronique`), à côté des faits du tour, le logement qu'un membre paie ou quitte, les vivres qu'il reçoit, ce
 *  qu'il achète et la faim dont il sort, chacun rédigé (`redigerLEntree`), et le départ d'une compagnie embarquée, rédigé
 *  avec son mode (MyEdO/game#5894) ; la page la rend telle (`page.test.ts`). Un test joue un tour. */
import { afterAll, describe, expect, it } from 'vitest';
import { redigerLEntree } from '../../../src/hote/journal';
import { t } from '../../../src/i18n';
import type { EntreeDuJournal } from '../../../src/noyau';
import { dansLaChronique } from '../../../src/hote/partieDeCampagne';
import { ouvrirAuDepartRetenu } from '../../../src/hote/departsRetenus.testkit';
import { jouerLeTour, partie } from '../partie';

const o = ouvrirAuDepartRetenu(partie)(7);
afterAll(() => o.partie.fermer());

const logementPaye = (e: EntreeDuJournal) => e.sorte === 'fait' && e.fait.genre === 'logement' && !e.fait.depart;
const logementQuitte = (e: EntreeDuJournal) => e.sorte === 'fait' && e.fait.genre === 'logement' && !!e.fait.depart;
const vivresRecus = (e: EntreeDuJournal) => e.sorte === 'fait' && e.fait.genre === 'possession' && e.fait.valeur > 0 && 'trapping' in e.fait.objet && e.fait.objet.trapping === 'ration';
const achatPaye = (e: EntreeDuJournal) => e.sorte === 'fait' && e.source?.libelle === t('mf.achat') && e.fait.genre === 'argent' && e.fait.valeur < 0;
const achatRecu = (e: EntreeDuJournal) => e.sorte === 'fait' && e.source?.libelle === t('mf.achat') && e.fait.genre === 'possession' && e.fait.valeur > 0;
const privation = (e: EntreeDuJournal) => e.sorte === 'fait' && e.fait.genre === 'privation';
const departEmbarque = (e: EntreeDuJournal) => e.sorte === 'tour' && e.fait.genre === 'depart' && e.fait.mode.id !== 'pied' && e.fait.mode.id !== 'monture';

/** Les entrées de la chronique des tours joués, un tour par test. */
const chronique: EntreeDuJournal[] = [];

describe('la chronique des deux premiers tours de Chroniques montre la vie des villes (MyEdO/game#5906)', () => {
  it('le premier tour écrit sa chronique', () => {
    chronique.push(...jouerLeTour(o).journal.filter(dansLaChronique));
    expect(chronique.length, 'la chronique du tour 1').toBeGreaterThan(0);
  }, 60_000);

  it('au deuxième tour, elle garde et rédige des logements payés et quittés, des vivres reçus, des achats payés et reçus, la faim et les départs embarqués avec leur mode', () => {
    chronique.push(...jouerLeTour(o).journal.filter(dansLaChronique));
    for (const [nom, genre] of [
      ['logement payé', logementPaye], ['logement quitté', logementQuitte], ['vivres reçus', vivresRecus], ['achat payé', achatPaye], ['achat reçu', achatRecu],
      ['privation', privation], ['départ embarqué', departEmbarque],
    ] as const) {
      const faits = chronique.filter(genre);
      expect(faits.length, `${nom} dans la chronique`).toBeGreaterThan(0);
      expect(faits.filter((e) => redigerLEntree(e) === null), `${nom} rédigés`).toEqual([]);
    }
    const sansSonMode = chronique.filter(departEmbarque).filter((e) => e.sorte === 'tour' && e.fait.genre === 'depart' && !redigerLEntree(e)?.includes(`(${e.fait.mode.nom.toLowerCase()})`));
    expect(sansSonMode, 'départs embarqués rédigés avec leur mode').toEqual([]);
  }, 60_000);
});
