import { milieuxAuSite } from '../milieuxDeLaCarte';
import { magieDeLaRegion } from '../magieDuLieu';
import { ouSeTient } from '../worldMap';
import { trouveDans } from '../../engine/milieux';
import { nomDeLaSourceDeSpecs } from '../../engine/traits/dispatch';
import { poolDeSpecs } from '../../data/schemas/catalogue/ids';
import type { SpecsSource } from '../../data/schemas/grammaire/valeurs/sources';
import { entreeDe, regle } from '../../data/schemas/catalogue/catalogue';
import type { Catalogue, EntreeDuDataset } from '../../data/schemas/catalogue/catalogue';
import { catalogueDu } from '../../engine/catalogueDu';
import type { Flow as FlowDeScene } from '../../data/schemas/defs-scenes/effets';
import { possesses } from '../../engine/skills';
import type { RaisonDuRefus } from '../../engine/journal';
import type { Combatant } from '../../engine/types';
import type { ActivityDef } from '../../engine/activities';
import { refCouvre } from '../../data/schemas/grammaire/ref';
import { garanti } from '../../lib/garanti';
import { dataLabel } from '../../data/schemas/dataLabel';
import type { SpecialisationChoisie } from './cibles';
import { opsHorsDeLEchec } from './cibles';
import type { EtatDInterlude } from './etat';

/** La spécialisation `spec` que la composition de `def` choisit : l'objet que donne son Flow (`objetASpecialiser`) et l'ouvrage
 *  qu'elle désigne quand c'est un objet ; `undefined` sans l'un des deux premiers. VDM 75 l.255 ; CRB 031 l.33-35 */
export function specialisationChoisie(def: Pick<ActivityDef, 'flow'>, spec: string | undefined, cat: Catalogue): SpecialisationChoisie | undefined {
  const objet = def.flow && objetASpecialiser(def.flow, cat);
  if (!objet || spec === undefined) return undefined;
  const ouvrage = entreeDe('trappings', spec, cat);
  return { objet: objet.id, spec, ...(ouvrage ? { ouvrage } : {}) };
}

/** L'objet que la réussite du Flow `flow` donne sans spécialisation, quand son trapping déclare le registre qui la
 *  désigne (`specsSource`) : la composition la choisit (`ouvrage`). VDM 75 l.255 */
export function objetASpecialiser(flow: FlowDeScene, cat: Catalogue): (EntreeDuDataset<'trappings'> & { specsSource: SpecsSource }) | undefined {
  for (const o of opsHorsDeLEchec(flow)) {
    const objet = o.op === 'giveTrapping' && o.objet && !o.objet.spec ? entreeDe('trappings', o.objet.id, cat) : undefined;
    if (objet?.specsSource) return { ...objet, specsSource: objet.specsSource };
  }
  return undefined;
}

/** Les ouvrages que la composition de `def` peut choisir : le pool du registre de l'objet que donne son Flow
 *  (`objetASpecialiser`), et ce registre. VDM 75 l.255 */
export function ouvragesASpecialiser(def: Pick<ActivityDef, 'flow'>, cat: Catalogue): { id: string; source: SpecsSource }[] {
  const objet = def.flow && objetASpecialiser(def.flow, cat);
  return objet ? poolDeSpecs({ specsSource: objet.specsSource }, cat).map((id) => ({ id, source: objet.specsSource })) : [];
}

/** Refus de l'ouvrage `ouvrage` que vise la spécialisation de l'objet `objet` : ouvrage à choisir (`conclue`), hors du
 *  pool de l'objet, puis, pour une potion et sous `ingredients-a-proximite`, un ouvrage dont ni un milieu (`milieuxAuSite`) ni un palier de
 *  Saturation (`magieDeLaRegion`) ne se trouve là où se tient le groupe — sans l'un ni l'autre, il n'en a aucun. VDM 75 l.40, l.255, l.441, l.471 ; VDM 13 l.36 */
export function refusDeLOuvrageASpecialiser(
  s: EtatDInterlude, objet: EntreeDuDataset<'trappings'> & { specsSource: SpecsSource }, ouvrage: string | undefined, conclue: boolean,
): RaisonDuRefus | null {
  const cat = catalogueDu(s);
  if (ouvrage === undefined) return conclue ? { motif: 'specialisationDOuvrageAChoisir', source: dataLabel(nomDeLaSourceDeSpecs(objet.specsSource)) } : null;
  if (!poolDeSpecs({ specsSource: objet.specsSource }, cat).includes(ouvrage)) return { motif: 'ouvrageHorsDuRegistre', objet: { id: ouvrage } };
  if (objet.specsSource !== 'potions' || !regle('ingredients-a-proximite', cat)) return null;
  const choisi = garanti(entreeDe('trappings', ouvrage, cat), ouvrage, 'ouvrage à spécialiser');
  if (!choisi.milieux && !choisi.saturations) return { motif: 'ingredientsSansEmplacement', objet: dataLabel(choisi.label) };
  const saturation = choisi.saturations && magieDeLaRegion(s).saturationLevelId;
  return (choisi.milieux && trouveDans(milieuxAuSite(s.worldMap, ouSeTient(s), cat), choisi.milieux, cat)) || choisi.saturations?.some((p) => p === saturation) ? null : { motif: 'ingredientsLoin', objet: dataLabel(choisi.label) };
}

/** Le Savoir (Magie) qu'exige l'identification d'un artefact, ou `undefined`. ADE II 21 l.41 */
export const savoirDeLaMagie = (h: Combatant, cat: Catalogue): Combatant['skills'][number] | undefined =>
  (possesses(h, SAVOIR_MAGIE, cat) ? h.skills.find((k) => refCouvre(SAVOIR_MAGIE, k)) : undefined);
const SAVOIR_MAGIE = { id: 'savoir', spec: 'magie' } as const;
