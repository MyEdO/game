/**
 * LA PRÉVISION d'un combat : ce qu'en lit d'avance qui s'y engage. Une rencontre du tour se juge à sa Puissance de bataille
 * (`puissancesDeLaRencontre`), celle qui la résout sans combat ; un combat en scène, à la force de ses corps (`forceAuCombat`). MyEdO/game#8041
 */
import { isOutOfAction } from '../engine/poseDesEtats';
import type { Compagnie, Jeu } from './etat';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import type { Combatant } from '../engine/types';
import { catalogueDu } from '../engine/catalogueDu';
import { effectiveChar } from '../engine/characteristics';
import { adverseAuGroupe } from '../engine/relations';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { t } from '../i18n';
import { blocDuCamp, campsALEntree } from './blocs';
import { rencontreDeLaScene } from './effets/refus';
import { ficheDuPnjDeScene } from './monde/sceneNpc';
import type { OuDeLaRencontre } from './tourDeCampagne/etat';
import { puissancesDeLaRencontre } from './tourDeCampagne/puissance';
import { enEmbuscade } from './visionDuGroupe';

/** Ce que vaut un combat pour qui s'y engage, du plus sûr au pire. */
export type AvisDeCombat = 'largement' | 'dessus' | 'dessous' | 'perdu';

/** L'écart de Puissance de bataille au-delà duquel un camp a largement le dessus. Valeur maison. */
const ECART_NET = 20;
/** Le rapport de forces au-delà duquel un camp a largement le dessus. Valeur maison. */
const RAPPORT_NET = 2;

/** L'avis d'un combat dont l'adversaire a `ecart` points de Puissance de plus. PUR. */
export const avisDeLaPuissance = (ecart: number): AvisDeCombat => (ecart >= ECART_NET ? 'perdu' : ecart >= 0 ? 'dessous' : ecart > -ECART_NET ? 'dessus' : 'largement');

/** L'avis d'un combat où `eux` et `nous` sont les forces des deux camps (`forceAuCombat`). PUR. */
export const avisDesForces = (nous: number, eux: number): AvisDeCombat => (eux >= RAPPORT_NET * nous ? 'perdu' : eux >= nous ? 'dessous' : RAPPORT_NET * eux > nous ? 'dessus' : 'largement');

/** La force d'un corps en première lecture : ses Blessures restantes par sa Capacité de Combat. Valeur maison. */
export const forceAuCombat = (blessures: number | null | undefined, capacite: number | null | undefined): number => (blessures ?? 0) * (capacite ?? 0);

const forceDe = (corps: readonly Combatant[], cat: Catalogue): number =>
  corps.reduce((n, h) => n + (isOutOfAction(h, cat) ? 0 : forceAuCombat(h.wounds.current, effectiveChar(h, 'capacite-de-combat', cat))), 0);

/** La force des membres du groupe debout. PUR. */
export const forceDuGroupe = (s: Jeu & Partial<CatalogueDeLaPartie>): number => forceDe(s.party, catalogueDu(s));

/** L'avis du combat de la rencontre `rencontre` de la scène, à ceux de ses membres que nul n'a cachés (`enEmbuscade`) ; `null` : aucun adversaire n'y paraît. PUR. */
export function avisDeLaRencontreDeScene(s: Jeu & Partial<CatalogueDeLaPartie>, rencontre: string): AvisDeCombat | null {
  const cat = catalogueDu(s);
  const enc = rencontreDeLaScene(s, rencontre);
  const camps = enc?.camps && campsALEntree(enc.camps);
  const corps = (enc?.members ?? []).flatMap((m) => {
    const ent = s.scene!.entities.find((e) => e.id === m.entityId.id);
    const fiche = ent && !enEmbuscade(ent) ? ficheDuPnjDeScene(s, ent.id, null) : undefined;
    return fiche ? [{ fiche, adverse: adverseAuGroupe(blocDuCamp({ camps }, m.camp ?? 'ennemis')) }] : [];
  });
  const eux = forceDe(corps.flatMap(({ fiche, adverse }) => (adverse ? [fiche] : [])), cat);
  return eux > 0 ? avisDesForces(forceDuGroupe(s) + forceDe(corps.flatMap(({ fiche, adverse }) => (adverse ? [] : [fiche])), cat), eux) : null;
}

/** Ce que les compagnies `nous` lisent d'avance d'une rencontre du tour où elles se battraient `ou` avec les compagnies `eux`, garde d'un lieu comprise (`gardeDuLieu`) :
 *  les deux Puissances de bataille, et leur avis. PUR. */
export function previsionDuTour(s: Jeu & Partial<CatalogueDeLaPartie>, ou: OuDeLaRencontre, nous: readonly Compagnie[], eux: readonly Compagnie[]): string {
  const venues = [...nous, ...eux].filter((c) => !s.compagnies.some((d) => d.id === c.id));
  const ids = (camp: readonly Compagnie[]) => camp.map((c) => c.id);
  const { allie, ennemi } = puissancesDeLaRencontre({ ...s, compagnies: [...s.compagnies, ...venues] }, { ...ou, camps: [ids(nous), ids(eux)] });
  return `${t('prevision.puissance', { nous: allie, eux: ennemi })} ${t(`prevision.${avisDeLaPuissance(ennemi - allie)}`)}`;
}
