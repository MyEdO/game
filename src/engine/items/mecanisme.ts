import type { Combatant, ItemInstance } from '../types';
import { entreeDe, ouvertParSaRegle } from '../../data/schemas/catalogue/catalogue';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import type { TrappingData } from '../../data/schemas/trappings.types';
import { passifsDeLaFiche, qualiteACapacite } from '../qualities/dispatch';
import type { RaisonDuRefus } from '../raisonsDuRefus';
import { dataLabel } from '../../data/schemas/dataLabel';
import type { GabaritDObjet } from './gabarit';
import { itemLabel } from './don';

/** Le casque à visière que porte `c`. ADE3 25 l.34 */
export const casqueAVisiere = (c: Pick<Combatant, 'items'>, cat: Catalogue): ItemInstance | undefined =>
  c.items?.find((i) => i.equipped && qualiteACapacite(i, 'visiere', cat) !== undefined);

/** La visière de `it` est-elle ouverte ? ADE3 25 l.34 */
export const visiereEstOuverte = (it: GabaritDObjet, cat: Catalogue): boolean =>
  it.visiereOuverte === true && qualiteACapacite(it, 'visiere', cat) !== undefined;

/** `it` est-il une lampe à obturateurs (op `light`, `faisceau`) ? LDB 74 l.56 ; CRB 100 l.60 */
export const aDesObturateurs = (it: Parameters<typeof passifsDeLaFiche>[0]): boolean =>
  passifsDeLaFiche(it).some((op) => op.op === 'light' && op.faisceau !== undefined);

/** Les avantages de la fiche de `it`, éteints sans sa règle (`gatedByRule`). ADE3 27 l.5-34 */
function avantagesDeLaFiche(it: GabaritDObjet, cat: Catalogue): TrappingData['avantagesDuModele'] {
  const fiche = entreeDe('trappings', it.trappingId, cat);
  return fiche && ouvertParSaRegle(fiche, cat) ? fiche.avantagesDuModele : undefined;
}

/** Les avantages que son modèle donne à `it`, éteints sans la règle de sa fiche et visière ouverte.
 *  ADE3 25 l.34 ; ADE3 27 l.5-34 */
export const avantagesDuModele = (it: GabaritDObjet, cat: Catalogue): TrappingData['avantagesDuModele'] =>
  (visiereEstOuverte(it, cat) ? undefined : avantagesDeLaFiche(it, cat));

/** Le déblocage du mécanisme de `it`, visière ouverte ou non ; absent sans la règle de sa fiche. ADE3 27 l.28 */
export const deblocageDuModele = (it: GabaritDObjet, cat: Catalogue) => avantagesDeLaFiche(it, cat)?.usure?.deblocage;

/** Refus de porter `it` et d'en bouger la visière, son mécanisme bloqué, porté ou non. ADE3 27 l.28 */
export const refusDuMecanisme = (it: ItemInstance, cat: Catalogue): RaisonDuRefus | null =>
  (it.mecanismeBloque && deblocageDuModele(it, cat) ? { motif: 'mecanismeBloque', objet: dataLabel(itemLabel(it, cat)) } : null);

/** Refus de tout geste sur `it` rangé hors du monde, sauf l'en retirer. VDM 51 l.246 ; ISS 11 l.25 */
export const refusHorsDuMonde = (it: ItemInstance, cat: Catalogue): RaisonDuRefus | null =>
  (it.horsDuMonde ? { motif: 'objetHorsDuMonde', objet: dataLabel(itemLabel(it, cat)) } : null);

/** Refus d'ôter `it` : rangé hors du monde (`refusHorsDuMonde`), ou que son mécanisme bloqué retient sur qui le porte
 *  (`refusDuMecanisme`). Lu par toute porte par où un objet quitte le port ou son porteur. ADE3 27 l.28 */
export const refusDOter = (it: ItemInstance, cat: Catalogue): RaisonDuRefus | null =>
  refusHorsDuMonde(it, cat) ?? (it.equipped ? refusDuMecanisme(it, cat) : null);
