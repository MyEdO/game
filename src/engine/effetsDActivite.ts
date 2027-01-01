/** Ce que le Flow d'une Activité d'interlude joue : les Effets qu'il porte et le Test que sa composition nomme. PUR. */
import type { SujetAComposer } from '../data/schemas/grammaire/mecanique/tests';
import { walkFlow } from './flowCore';
import type { ActivityDef } from './equipageDEtape';

type FlowDActivite = NonNullable<ActivityDef['flow']>;
type EffetDActivite = Extract<FlowDActivite, { kind: 'effet' }>['effet'];
type TestDActivite = Extract<FlowDActivite, { kind: 'test' }>['test'];
type TypeDEffet = EffetDActivite['type'];
type EntreeAFlow = Pick<ActivityDef, 'flow'>;

/** L'Activité se joue-t-elle par son Flow ? */
export const seJoueParSonFlow = (def: ActivityDef): def is ActivityDef & { flow: FlowDActivite } => def.flow !== undefined;

/** Les Effets que porte le Flow de `def`, toutes branches comprises, dans l'ordre de l'arbre. */
const effetsDeLActivite = (def: EntreeAFlow): EffetDActivite[] => {
  const effets: EffetDActivite[] = [];
  if (def.flow) walkFlow(def.flow, (n) => { if (n.kind === 'effet') effets.push(n.effet); });
  return effets;
};

/** Le premier Effet de genre `genre` que porte le Flow de `def`, `undefined` sans. */
export const effetDeLActivite = <T extends TypeDEffet>(def: EntreeAFlow, genre: T): Extract<EffetDActivite, { type: T }> | undefined =>
  effetsDeLActivite(def).find((e): e is Extract<EffetDActivite, { type: T }> => e.type === genre);

/** L'Activité joue-t-elle un Effet de genre `genre` ? */
export const joue = (genre: TypeDEffet) => (def: EntreeAFlow): boolean => effetDeLActivite(def, genre) !== undefined;

/** Le Test que la composition de l'Activité nomme (`aComposer`), `undefined` quand la donnée le nomme. */
export function testAComposer(def: EntreeAFlow): (TestDActivite & { aComposer: SujetAComposer }) | undefined {
  let trouve: (TestDActivite & { aComposer: SujetAComposer }) | undefined;
  if (def.flow) walkFlow(def.flow, (n) => (n.kind === 'test' && n.test.aComposer ? (trouve = { ...n.test, aComposer: n.test.aComposer }, 'stop') : undefined));
  return trouve;
}

/** L'Activité vaut-elle un gain de Revenus à tout héros, quelle que soit sa Carrière ? LDB 08 l.110 ; Lustria 88 l.49-52 ; LSS 41 l.9 */
export const gagneDesRevenus = (def: EntreeAFlow): boolean => effetsDeLActivite(def).some((e) => e.type === 'revenus' && !e.carrieres);

/** L'Activité est-elle celle des Revenus : le gain du Statut du héros, au Test de sa Compétence de gain ? LDB 08 l.110 ; CRB 048 l.139 */
export const prendLesRevenus = (def: EntreeAFlow): boolean => testAComposer(def)?.aComposer === 'gain' && joue('revenus')(def);

/** L'Activité dont l'issue se tranche à part de son Flow, et s'y dépense : l'évasion et le Rituel. DSLF 095 l.7-17 ; VDM 13 l.13 */
export const depenseAPart = (def: EntreeAFlow): boolean => joue('sEvader')(def) || joue('accomplirLeRituel')(def);
