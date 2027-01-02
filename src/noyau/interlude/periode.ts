/**
 * LA PÉRIODE ENTRE DEUX AVENTURES SOUS UN TOUR DE CAMPAGNE : chaque interlude y est une semaine, et la période en tient trois.
 * LDB 22 l.5 ; LDB 23 l.5 ; CRB 048 l.5 ; Lustria 87 l.7 ; MyEdO/game#7026
 */
import type { Jeu } from '../etat';
import { catalogueDu } from '../../engine/catalogueDu';
import { dayIndex, joursParSemaine } from '../../engine/clock';
import { estNomDOpDeFamille } from '../../engine/famillesDOps';
import type { CatalogueDeLaPartie } from '../machinerieDuNoyau';
import type { ModificateurDIntermede } from '../opsDIntermede';
import type { InterludeHeroState, InterludeState, PeriodeEntreDeuxAventures } from './etat';

/** Les semaines d'une période. Valeur maison, le plafond des Activités d'une période. LDB 23 l.5 ; MyEdO/game#7026 */
const SEMAINES_D_UNE_PERIODE = 3;

/** La période que poursuit l'interlude qui s'ouvre ; `undefined` : il en ouvre une. PUR. */
export const periodeEnCours = (s: Pick<Jeu, 'tourDeCampagne' | 'gameTime' | 'entreDeuxAventures'> & Partial<CatalogueDeLaPartie>): PeriodeEntreDeuxAventures | undefined => {
  const fin = finDeLaPeriode(s);
  return fin !== undefined && dayIndex(s.gameTime) < fin ? s.entreDeuxAventures ?? undefined : undefined;
};

/** Le jour (`dayIndex`) à partir duquel un interlude ouvre une période neuve ; `undefined` hors d'un tour de campagne, ou sans période. PUR. */
export const finDeLaPeriode = (s: Pick<Jeu, 'tourDeCampagne' | 'entreDeuxAventures'> & Partial<CatalogueDeLaPartie>): number | undefined =>
  (s.tourDeCampagne && s.entreDeuxAventures ? dayIndex(s.entreDeuxAventures.ouverte) + SEMAINES_D_UNE_PERIODE * joursParSemaine(catalogueDu(s)) : undefined);

/** Ce qu'un Événement a posé et qui vaut le reste de la période. */
const quiDurent = (ms: readonly ModificateurDIntermede[] = []): ModificateurDIntermede[] => ms.filter((m) => m.source !== undefined && !estNomDOpDeFamille(m.op, 'denouement'));

/** Ce que l'interlude `itl` laisse à la suite de la période `periode` : un héros qui n'en était pas garde ce qu'elle tenait de lui. PUR. LDB 22 l.5 */
export function periodeALaCloture(itl: InterludeState, { ouverte, perHero: absents }: PeriodeEntreDeuxAventures): PeriodeEntreDeuxAventures {
  const { perHero, regional, tablesTirees, biensTires, contactsTires, inversion } = itl;
  const duHeros = ({ evenement, sejours, modificateurs }: InterludeHeroState): PeriodeEntreDeuxAventures['perHero'][string] => ({ ...(evenement && { evenement }), ...(sejours && { sejours }), modificateurs: quiDurent(modificateurs) });
  return structuredClone({
    ouverte, modificateurs: quiDurent(itl.modificateurs),
    perHero: { ...absents, ...Object.fromEntries(Object.entries(perHero).map(([id, st]) => [id, duHeros(st)])) },
    ...(regional && { regional }), ...(tablesTirees && { tablesTirees }), ...(biensTires && { biensTires }), ...(contactsTires && { contactsTires }), ...(inversion !== undefined && { inversion }),
  });
}
