/** Un document que l'horloge ouvre : ce que le temps d'un appelant fait tenir la main. MyEdO/game#4987 */
import type { Banc } from './banc.testkit';
import { emptyNarratif } from './monde/campaignNarratif';
import { flowFromEffects } from './monde/flow';

export const DOCUMENT_PROGRAMME = 'document-programme';

/** Programme l'ouverture du document `minutes` après l'heure du jeu. */
export function programmerUnDocument(banc: Banc, minutes: number): void {
  const { gameTime, campaignNarratif } = banc.getState();
  const narratif = campaignNarratif ?? emptyNarratif();
  banc.setState({
    campaignNarratif: { ...narratif, documents: [...narratif.documents, { id: DOCUMENT_PROGRAMME, titre: 'Document programmé', prose: 'Fixture.' }] },
    scheduledEffects: [{ executeAt: gameTime + minutes, flow: flowFromEffects([{ type: 'document', documentId: DOCUMENT_PROGRAMME }]) }],
  });
}
