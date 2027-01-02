/** Le rédacteur du document remis (`documentEnVue`) : le titre et le texte qu'un hôte affiche (#4574). */
import { t } from '../i18n';
import { estRescape, swimTestLabel, type DocumentDeNaufrage, type DocumentEnVue } from '../noyau/index';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';

/** Le titre et le texte Markdown du document `doc` : celui d'un auteur tel quel, celui d'un naufrage rédigé d'une
 *  ligne par fait. */
export function redigerLeDocument(doc: DocumentEnVue, cat: Catalogue = catalogueDuProcessus()): { titre: string; texte: string } {
  if (doc.genre === 'auteur') return { titre: doc.titre, texte: doc.texte };
  return { titre: t('wreck.title'), texte: lignesDuNaufrage(doc, cat).join('\n\n') };
}

function lignesDuNaufrage(doc: DocumentDeNaufrage, cat: Catalogue = catalogueDuProcessus()): string[] {
  const rescapes = doc.heros.filter(estRescape).map((h) => h.nom);
  return [
    t('wreck.sinks', { ship: doc.navire.nom }),
    ...doc.heros.map((h) => (h.issue === 'inconscient' || h.issue === 'canot'
      ? t(h.issue === 'canot' ? 'wreck.lifeboat' : 'wreck.unconscious', { name: h.nom })
      : t('wreck.applierLine', { name: h.nom, test: swimTestLabel(h.test.difficulty, cat), issue: t(h.issue === 'nage' ? 'wreck.issueSwims' : 'wreck.issueDrowns') }))),
    ...(doc.rivage ? [phraseDesRescapes(rescapes, doc.rivage.nom)] : []),
  ];
}

/** La phrase des rescapés `noms` échoués au rivage `rivage`, ou de l'absence de rescapé. */
export const phraseDesRescapes = (noms: readonly string[], rivage: string): string =>
  (noms.length ? t('wreck.survivors', { names: noms.join(', '), place: rivage }) : t('wreck.noSurvivor'));
