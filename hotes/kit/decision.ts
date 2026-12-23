/** Décisions de la compagnie hors combat. Les gestes restent dans leur zone et conservent leurs arguments. #5236 */
import type { ZonesDeLEcran } from '../../src/hote/ecran';
import type { Paysage } from '../../src/hote/elements';
import type { Gabarit } from './gabarits';
import { avisDeLaScene, CADRES, cadreA, ecran, fenetreAuRole } from './ecran';
import { carteDeLEntite, dansLaCarte, dessinerLesElements, type DessinsDeLHote } from './elements';
import { epreuveDuGroupe, fenetreHorsDuCombat } from './epreuve';
import { cadre, esc } from './kit';
import { lieu, type ChoixDuLieu } from './lieu';

/** La décision hors de tout lieu en table : les héros qui ont à choisir, la fenêtre qui tient la main. */
export const DECISION = {
  cadres: [
    { role: 'colonne-gauche', ruban: 'La compagnie', zones: ['groupe.heros'] },
    { role: 'fenetre', ruban: '', zones: ['fenetre.titre', 'fenetre.etape', 'fenetre.corps', 'fenetre.reglages', 'fenetre.gestes'] },
  ],
  socle: [], classe: 'lieu',
} as const satisfies Gabarit;

type Zones = Pick<ZonesDeLEcran, 'fenetre.titre' | 'fenetre.etape' | 'fenetre.corps' | 'fenetre.reglages' | 'fenetre.gestes'>;

const dispositions: ReadonlyMap<string, string> = new Map([
  ['butin', 'butin'],
  ['corruption', 'consequence'], ['destin', 'consequence'],
]);

export function decisionDuGroupe(z: Zones, d: DessinsDeLHote, disposition: string) {
  const variante = dispositions.get(disposition.split('/')[0]);
  const titre = z['fenetre.titre'].map((l) => esc(l.texte)).join(' ');
  if (!variante) return '';
  const zone = (cle: keyof Zones) => z[cle].length
    ? `<div data-zone="${cle}">${dessinerLesElements(z[cle], d)}</div>` : '';
  const info = zone('fenetre.etape') + zone('fenetre.corps');
  const choix = zone('fenetre.reglages');
  const actions = zone('fenetre.gestes');
  if (!info && !choix && !actions) return '';
  const contenu = (info ? `<div class="faits">${info}</div>` : '') + choix + actions;
  return cadre(contenu, { ruban: titre, fond: 'parchemin', classe: 'decision-du-groupe ' + variante });
}

/** Le paysage d'un écran que rien ne situe : le soir sur les collines, sans date ni météo. */
export const PAYSAGE_DU_SOIR: readonly Paysage['paysage'][number][] = ['ciel-soir', 'relief-montagnes-ombre', 'relief-collines-ombre', 'avant-foret-ombre', 'voile-coins'];

/** L'interlude tel que la page l'a montré : ses zones et ce qu'elle y tient ouvert. */
export interface RepitEnVue { zones: Parameters<typeof lieu>[0]; selection: ChoixDuLieu }

/** La fenêtre qui tient la main dans la scène d'un écran : l'épreuve (`epreuveDuGroupe`), la décision du groupe à sa
 *  `disposition`, posée au rôle (`fenetreAuRole`), ou ses choix (`fenetreHorsDuCombat`). */
export const fenetreDeLaScene = (z: Zones & Partial<ZonesDeLEcran>, d: DessinsDeLHote, disposition: string): string => {
  const epreuve = epreuveDuGroupe(z, d), decision = epreuve ? '' : decisionDuGroupe(z, d, disposition);
  return epreuve || (decision ? fenetreAuRole(decision, 'decision-en-scene') : fenetreHorsDuCombat(z, d));
};

/** La décision qui tient la main hors de tout lieu : sa fenêtre (`fenetreDeLaScene`) devant le paysage, l'`avis` au-dessus
 *  d'elle, et à gauche chaque héros qui a lui-même à choisir ; `surLaCarte`, la page montre déjà la carte dessous, le
 *  paysage ne se pose pas ; `decor`, celui du lieu où elle s'ouvre, tient lieu de paysage ; `repit`, l'interlude où elle s'ouvre reste derrière elle. Vide sans fenêtre ouverte.
 *  MyEdO/game#7160, MyEdO/game#7392 */
export function decisionEnScene(z: Partial<ZonesDeLEcran>, d: DessinsDeLHote, { disposition = '', avis = '', surLaCarte = false, decor = '', repit }: { disposition?: string; avis?: string; surLaCarte?: boolean; decor?: string; repit?: RepitEnVue } = {}): string {
  const zones = { 'fenetre.titre': [], 'fenetre.etape': [], 'fenetre.corps': [], 'fenetre.reglages': [], 'fenetre.gestes': [], ...z };
  if (!zones['fenetre.titre'].length) return '';
  const heros = z['groupe.heros'] ?? [], auxHeros = heros.some((h) => h.elements.some((e) => e.type === 'jet'));
  const decideurs = auxHeros ? [] : heros.flatMap((h) => {
    const siens = h.elements.filter((e) => e.type !== 'puce' && !dansLaCarte(e));
    return siens.length ? [`<div data-zone="groupe.heros">${carteDeLEntite({ ...h, elements: h.elements.filter((e) => e.type === 'puce' || dansLaCarte(e)) }, d)}${dessinerLesElements(siens, d)}</div>`] : [];
  });
  const fenetre = (avis && avisDeLaScene(avis)) + fenetreDeLaScene(zones, d, disposition);
  if (repit && !decideurs.length) return lieu(repit.zones, d, repit.selection, { jet: fenetre });
  const nom = zones['fenetre.titre'].map((l) => l.texte).join(' · ');
  return ecran({
    nom, classe: DECISION.classe, decor: surLaCarte ? '' : decor || d.paysage(PAYSAGE_DU_SOIR),
    cadres: (decideurs.length ? cadreA(CADRES['colonne-gauche'], decideurs.join(''), { ruban: DECISION.cadres[0].ruban, fond: 'bois', classe: 'decideurs' }) : '')
      + fenetre,
  });
}
