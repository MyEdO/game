/** Les moyens d'ouvrir une porte ou un contenant tenu fermé par ses verrous (`verrousMis`) : sa clé, la rune que son graveur y a mise, le crochetage, la Dextérité d'un
 *  non spécialiste, la force. PUR. LDB 09 l.168-176 ; CRB 027 l.144-170 ; EDO 79 l.70, EDO 80 l.3-17 ; DPG 34 l.301 */
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { unitesDuTrapping } from '../../engine/items/inventaire';
import { testDeRegle, type TestNomme } from '../../engine/reglesChiffrees';
import { peutTenter, testInterdit } from '../../engine/skills';
import { passifsRecus } from '../../engine/suspension';
import type { Combatant } from '../../engine/types';
import type { MsgKey } from '../../i18n';
import { verrousMis, verrouTenteKey, type PorteurDeVerrous, type Scene, type Verrou } from './scene';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';

/** Les moyens d'ouvrir un verrou, chacun son libellé. */
export const MOYENS_D_OUVERTURE = {
  cle: 'verrou.cle',
  graveur: 'verrou.graveur',
  crochetage: 'verrou.crochetage',
  dexterite: 'verrou.dexterite',
  force: 'verrou.force',
} as const satisfies Record<string, MsgKey>;
export type MoyenDOuverture = keyof typeof MOYENS_D_OUVERTURE;
export const estMoyenDOuverture = (id: string): id is MoyenDOuverture => id in MOYENS_D_OUVERTURE;

/** Le Test du verrou `v` : le sien (`crochetage`), sinon celui de sa qualité, du loquet pour une corde. EDO 51 l.25 */
export const serrureDe = (v: Verrou, cat: Catalogue): TestNomme => ({ ...testDeRegle('serrures', v.qualite ?? 'loquet', cat), ...v.crochetage });

/** Les premiers verrous mis de `p` qui se crochètent, une corde n'en étant pas un, et son Test. */
export function aCrocheter(scene: Pick<Scene, 'flags'>, p: PorteurDeVerrous, cat: Catalogue): { rang: number; test: TestNomme } | undefined {
  const mis = verrousMis(scene, p).find(({ verrou }) => verrou.genre !== 'corde');
  return mis && { rang: mis.rang, test: serrureDe(mis.verrou, cat) };
}

/** Les graveurs des runes sous l'aura desquelles `c` n'ouvre rien d'une clé (op `serrureDuGraveur`), `null` hors d'elles. DPG 34 l.301 */
const graveursDeLaSerrure = (c: Combatant): (string | undefined)[] | null => {
  const runes = passifsRecus(c).filter(({ op }) => op.op === 'serrureDuGraveur');
  return runes.length ? runes.map(({ gravure }) => gravure?.par) : null;
};

/** Les rangs des verrous mis de `p` dont l'un des `porteurs` tient une clé qui vaut là où il est. DPG 34 l.301 */
export function rangsDesCles(scene: Pick<Scene, 'flags'>, p: PorteurDeVerrous, porteurs: readonly Combatant[], cat: Catalogue = catalogueDuProcessus()): number[] {
  const libres = porteurs.filter((h) => !graveursDeLaSerrure(h));
  return verrousMis(scene, p).flatMap(({ rang, verrou: { cle } }) => (cle && unitesDuTrapping(libres, cle.id, cat) > 0 ? [rang] : []));
}

/** Les rangs des verrous mis de `p` que l'un des `porteurs` ouvre à volonté : une corde exceptée, tous, s'il a gravé chaque rune
 *  `serrureDuGraveur` qui l'entoure. DPG 34 l.301 */
export const rangsDuGraveur = (scene: Pick<Scene, 'flags'>, p: PorteurDeVerrous, porteurs: readonly Combatant[]): number[] =>
  (porteurs.some((h) => graveursDeLaSerrure(h)?.every((par) => par === h.id)) ? verrousMis(scene, p).flatMap(({ rang, verrou }) => (verrou.genre === 'corde' ? [] : [rang])) : []);

/** Les moyens offerts à `porteurs` d'ouvrir `p` : la clé qu'ils ont, la rune qu'ils ont gravée, le crochetage à qui en a la Compétence, à défaut le seul essai de
 *  Dextérité d'une serrure simple (`ou`), qu'une rune ferme avec lui, et la force hors combat. LDB 09 l.168 ; DPG 34 l.301 */
export function moyensDOuverture(scene: Pick<Scene, 'flags'>, p: PorteurDeVerrous, porteurs: readonly Combatant[], enCombat: boolean, cat: Catalogue): MoyenDOuverture[] {
  if (!verrousMis(scene, p).length) return [];
  const debout = porteurs.filter((h) => !h.dead);
  const aVolonte: MoyenDOuverture[] = [...(rangsDesCles(scene, p, debout, cat).length ? ['cle' as const] : []), ...(rangsDuGraveur(scene, p, debout).length ? ['graveur' as const] : [])];
  const serrure = aCrocheter(scene, p, cat)?.test;
  const specialiste = serrure && debout.some((h) => peutTenter(h, { skill: serrure.skill }, cat));
  const adroit = serrure?.ou && !specialiste && debout.some((h) => !testInterdit(h, serrure.skill, cat)) && !scene.flags?.[verrouTenteKey(p.cle)];
  return [...aVolonte, ...(specialiste ? ['crochetage' as const] : adroit ? ['dexterite' as const] : []), ...(debout.length && !enCombat ? ['force' as const] : [])];
}
