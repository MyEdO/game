/** Décisions de la compagnie hors combat. Les gestes restent dans leur zone et conservent leurs arguments. #5236 */
import type { ZonesDeLEcran } from '../../src/hote/ecran';
import { dessinerLesElements, type DessinsDeLHote } from './elements';
import { cadre, esc } from './kit';
import { fenetreDeCombat } from './tour';

type Zones = Pick<ZonesDeLEcran, 'fenetre.titre' | 'fenetre.etape' | 'fenetre.corps' | 'fenetre.reglages' | 'fenetre.gestes'>;

const dispositions: ReadonlyMap<string, string> = new Map([
  ['soins', 'soins'], ['infirmerie', 'soins'], ['butin', 'butin'], ['finDeSeance', 'seance'],
  ['corruption', 'consequence'], ['destin', 'consequence'], ['cascade', 'epreuve'],
]);

export function decisionDuGroupe(z: Zones, d: DessinsDeLHote, disposition: string) {
  const variante = dispositions.get(disposition.split('/')[0]);
  if (!variante) return '';
  const titre = z['fenetre.titre'].map((l) => esc(l.texte)).join(' ');
  if (variante === 'epreuve' && z['fenetre.corps'].some((e) => e.type === 'jet')) {
    return `<div class="epreuve-du-groupe">${fenetreDeCombat(z, d)}</div>`;
  }
  const zone = (cle: keyof Zones) => z[cle].length
    ? `<div data-zone="${cle}">${dessinerLesElements(z[cle], d)}</div>` : '';
  const info = zone('fenetre.etape') + zone('fenetre.corps');
  const choix = zone('fenetre.reglages');
  const actions = zone('fenetre.gestes');
  if (!info && !choix && !actions) return '';
  const contenu = (info ? `<div class="faits">${info}</div>` : '') + choix + actions;
  return cadre(contenu, { ruban: titre, fond: 'parchemin', classe: 'decision-du-groupe ' + variante });
}
