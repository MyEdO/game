/** LE TOUR IMPOSÉ : ce que les effets portés ou projetés, un adversaire désigné et la Frénésie imposent au tour d'un combattant. */
import { isOutOfAction } from './poseDesEtats';
import type { Combatant } from './types';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { dataLabel } from '../data/schemas/dataLabel';
import type { NomDeDonnee } from '../i18n/playerText';
import { campOf } from './relations';
import { passifsSubis, passivePartLine } from './trauma';
import { effetsAgissants } from './suspension';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { isFrenzied } from './psychology';
import { lancerDe } from './dispel';
import { isInanimate } from './structures';

/** Ce que les effets portés ou projetés imposent au tour de `c` (op `tourImpose`), chacun nommé, avec le lanceur et le Sort qui
 *  l'impose. AA 40 l.69 ; PDTC 27 l.15 ; VDM 51 l.107-108 */
export function toursImposes(c: Combatant, cat: Catalogue): { op: Extract<GameOp, { op: 'tourImpose' }>; source: NomDeDonnee; lanceurId: string | undefined; auteur: string | undefined; sort: string | undefined }[] {
  return passifsSubis(c, cat).flatMap((m) => {
    if (m.op.op !== 'tourImpose') return [];
    const effet = effetsAgissants(c).find((e) => e.passive?.some((o) => o === m.op));
    const lancer = effet && lancerDe(effet);
    return [{ op: m.op, source: dataLabel(passivePartLine(m, 0, cat).label), lanceurId: m.de ?? lancer?.casterId, auteur: m.de, sort: lancer?.spellId }];
  });
}

/** Un adversaire de `c` tient-il debout dans `roster` ? VDM 78 l.109 */
const adversaireDebout = (c: Combatant, roster: readonly Combatant[], cat: Catalogue): boolean =>
  roster.some((x) => campOf(x) !== campOf(c) && !isInanimate(x) && !isOutOfAction(x, cat));

/** L'attaque du plus proche que son tour impose à `c`, prise `parmi` ses adversaires ou toutes les créatures, celles-ci aussi sous un
 *  effet `acharne` quand nul adversaire ne tient dans `roster` : celle d'un
 *  effet, nommé (`toursImposes`), sinon celle de la Frénésie ; ou celle de l'adversaire désigné, tant qu'il tient debout dans
 *  `roster`. LDB 21 l.33 ; PDTC 27 l.383 ; LDB 49 l.85 ; VDM 78 l.95, l.109 */
export function attaqueImposee(c: Combatant, cat: Catalogue, roster?: readonly Combatant[]): { parmi: 'adversaires' | 'tous' | 'allies' | 'designee'; designee?: string; acharne?: true; proiesDAbord?: true; source?: NomDeDonnee } | undefined {
  const designee = effetsAgissants(c).find((e) => e.cibleDesignee !== undefined && !roster?.some((x) => x.id === e.cibleDesignee && isOutOfAction(x, cat)))?.cibleDesignee;
  const effets = toursImposes(c, cat).flatMap(({ op, source, auteur }) => (op.geste !== 'attaquer' || (op.parmi === 'designee' && (designee ?? auteur) === undefined) ? []
    : [{ parmi: op.acharne && roster && !adversaireDebout(c, roster, cat) ? 'tous' as const : op.parmi, source, ...(op.acharne ? { acharne: true as const } : {}), ...(op.proiesDAbord ? { proiesDAbord: true as const } : {}), ...(op.parmi === 'designee' ? { designee: designee ?? auteur } : {}) }]));
  return effets.find((e) => e.parmi === 'allies') ?? effets.find((e) => e.parmi === 'tous') ?? effets.find((e) => e.parmi === 'designee') ?? effets[0] ?? (isFrenzied(c) ? { parmi: 'adversaires' } : undefined);
}
