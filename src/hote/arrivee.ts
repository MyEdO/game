/**
 * L'ARRIVÉE EN ZONES (#4411, #7160) : le récit du trajet qui s'achève, aux zones que le gabarit `escale` du kit dessine
 * (`exploration.lieu`, `escale.services`, `escale.departs`). Lecteur PUR de `Projection.recit` et de `accueilDeLArrivee`.
 */
import { accueilDeLArrivee, clockLabel, libelleDeDistance, type Catalogue, type Jeu } from '../noyau/index';
import { t } from '../i18n';
import type { ZonesDeLEcran } from './ecran/zones';
import { entite, ligne } from './elements';
import type { Projection } from './formesDeLaProjection';

/** Les zones de l'arrivée que raconte `p` ; `null` hors de ce récit. */
export function zonesDeLArrivee(etat: Jeu & { readonly catalogue?: Catalogue }, { recit }: Projection): Pick<ZonesDeLEcran, 'exploration.lieu' | 'escale.services' | 'escale.departs'> | null {
  const accueil = recit && accueilDeLArrivee(etat, recit);
  if (!accueil) return null;
  const duree = recit.dureeMin ? [t('trm.dureeVoyage', { duree: clockLabel(recit.dureeMin, { exact: true }) ?? '' })] : [];
  return {
    'exploration.lieu': [entite('lieu', recit.vers, [
      ligne('sous', t(`ecran.arrivee.${accueil.enceinte}`)), ligne('departs', t('ecran.arrivee.departs')),
      ligne('recit', accueil.prose ?? '', 'neutre', [t('trm.titreArrivee', { lieu: recit.vers }), ...duree].join(t('ecran.separateur'))),
    ])],
    // Les services de même nom et de même accueil se disent en un, avec leur nombre.
    'escale.services': accueil.services.flatMap((s, _, tous) => {
      const memes = tous.filter((x) => x.nom === s.nom && x.accueil === s.accueil);
      return memes[0] === s ? [{ ...entite(`service/${s.id}`, memes.length > 1 ? t('ecran.arrivee.plusieurs', { nom: s.nom, n: memes.length }) : s.nom, s.accueil ? [ligne('accueil', s.accueil)] : []), icone: s.icone }] : [];
    }),
    'escale.departs': accueil.routes.map((r) => entite(`depart/${r.id}`, r.vers, [ligne('sous', libelleDeDistance(r.distance))])),
  };
}
