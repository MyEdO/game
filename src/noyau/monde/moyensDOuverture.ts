/** Les moyens d'ouvrir une porte ou un contenant tenu fermé par ses verrous (`verrousMis`) : sa clé, le crochetage, la Dextérité d'un
 *  non spécialiste, la force. PUR. LDB 09 l.168-176 ; CRB 027 l.144-170 ; EDO 11 l.79-95 */
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { unitesDuTrapping } from '../../engine/items/inventaire';
import { testDeRegle, type TestNomme } from '../../engine/reglesChiffrees';
import { peutTenter } from '../../engine/skills';
import type { Combatant } from '../../engine/types';
import type { MsgKey } from '../../i18n';
import { verrousMis, verrouTenteKey, type PorteurDeVerrous, type Scene, type Verrou } from './scene';

/** Les moyens d'ouvrir un verrou, chacun son libellé. */
export const MOYENS_D_OUVERTURE = {
  cle: 'verrou.cle',
  crochetage: 'verrou.crochetage',
  dexterite: 'verrou.dexterite',
  force: 'verrou.force',
} as const satisfies Record<string, MsgKey>;
export type MoyenDOuverture = keyof typeof MOYENS_D_OUVERTURE;
export const estMoyenDOuverture = (id: string): id is MoyenDOuverture => id in MOYENS_D_OUVERTURE;

/** Le Test que sa qualité donne au verrou `v`, celui du loquet pour une corde. */
export const serrureDe = (v: Verrou, cat: Catalogue): TestNomme => testDeRegle('serrures', v.qualite ?? 'loquet', cat);

/** Les premiers verrous mis de `p` qui se crochètent, une corde n'en étant pas un, et son Test. */
export function aCrocheter(scene: Pick<Scene, 'flags'>, p: PorteurDeVerrous, cat: Catalogue): { rang: number; test: TestNomme } | undefined {
  const mis = verrousMis(scene, p).find(({ verrou }) => verrou.genre !== 'corde');
  return mis && { rang: mis.rang, test: serrureDe(mis.verrou, cat) };
}

/** Les rangs des verrous mis de `p` dont l'un des `porteurs` tient la clé. */
export const rangsDesCles = (scene: Pick<Scene, 'flags'>, p: PorteurDeVerrous, porteurs: readonly Combatant[]): number[] =>
  verrousMis(scene, p).flatMap(({ rang, verrou: { cle } }) => (cle && unitesDuTrapping(porteurs, cle.id) > 0 ? [rang] : []));

/** Les moyens offerts à `porteurs` d'ouvrir `p` : la clé qu'ils ont ; hors combat, le crochetage à qui en a la Compétence, à défaut le seul
 *  essai de Dextérité d'une serrure simple (`ou`), et la force. LDB 09 l.168 */
export function moyensDOuverture(scene: Pick<Scene, 'flags'>, p: PorteurDeVerrous, porteurs: readonly Combatant[], enCombat: boolean, cat: Catalogue): MoyenDOuverture[] {
  if (!verrousMis(scene, p).length) return [];
  const debout = porteurs.filter((h) => !h.dead);
  const cle: MoyenDOuverture[] = rangsDesCles(scene, p, debout).length ? ['cle'] : [];
  if (enCombat) return cle;
  const serrure = aCrocheter(scene, p, cat)?.test;
  const specialiste = serrure && debout.some((h) => peutTenter(h, { skill: serrure.skill }, cat));
  const adroit = serrure?.ou && !specialiste && !scene.flags?.[verrouTenteKey(p.cle)];
  return [...cle, ...(specialiste ? ['crochetage' as const] : adroit ? ['dexterite' as const] : []), ...(debout.length ? ['force' as const] : [])];
}
