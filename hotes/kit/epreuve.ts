/** Ce qu'une épreuve hors d'un combat tient de ses zones : ses choix, ses lignes, ses testeurs, sa question. MyEdO/game#7160 */
import type { ZonesDeLEcran } from '../../src/hote/ecran/zones';
import type { ZonesDeLaSuite } from '../../src/hote/ecran/ensemble';
import type {
  Choix,
  Element,
  Entite,
  Jet,
  Ligne,
  Jauge,
} from '../../src/hote/elements';
import { quiJette } from './elements';

export type Zones = Partial<ZonesDeLEcran & ZonesDeLaSuite>;
export type Corps = readonly Element[];

export const de = <T extends Element['type']>(es: Corps, type: T) => es.filter((e): e is Extract<Element, { type: T }> => e.type === type);
/** La Distance d'une poursuite, sa jauge que dit `Jauge.course`. */
export type Course = Jauge & { course: NonNullable<Jauge['course']> };
/** La poursuite que le corps raconte. */
export const courseDe = (corps: Corps): Course | undefined => de(corps, 'jauge').find((j): j is Course => j.course !== undefined);
/** Ce qui clôt une poursuite à zéro, et à son maximum. */
export const issuesDeLaCourse = ({ course: { issues: [aZero, auMax] }, max }: Course): [string, string] => [`${aZero} à 0`, `${auMax} à ${max}`];
export const choixDe = (es: Corps): Choix[] => es.filter((e): e is Choix => e.type === 'choix');
export const ligneDe = (es: Corps, id: string): Ligne | undefined => de(es, 'ligne').find((l) => l.id === id);
export const texteDe = (es: Corps, id: string): string => ligneDe(es, id)?.texte ?? '';
export const textesDe = (es: Corps = []): string => de(es, 'ligne').map((l) => l.texte).join(' ');

/** Un héros et le Test qu'il porte, avec les gestes de ce Test. */
export interface Testeur { h: Entite | null; jet: Jet & { qui: string }; gestes: ZonesDeLEcran['fenetre.gestes'] }
export const estUnGeste = (e: Element): e is ZonesDeLEcran['fenetre.gestes'][number] => (e.type === 'bouton' && !('fiche' in e.jeu)) || e.type === 'choix' || e.type === 'formulaire';
/** L'élément `e`, bouton ou choix, ne joue-t-il que la rangée de l'un de `jets` ? */
export const deLaRangee = (e: Element, jets: readonly Jet[]): boolean => jets.some((j) => e.id.endsWith(`/${j.combattant}`));
/** Ceux qui portent un Test : chaque héros, puis les jets du corps, chacun avec les gestes de la fenêtre qui ne jouent que sa rangée. */
export const testeursDe = (z: Zones): Testeur[] => [
  ...(z['groupe.heros'] ?? []).flatMap((h) => de(h.elements, 'jet').map((jet) => ({ h, jet: { ...jet, qui: jet.qui ?? h.nom }, gestes: h.elements.filter(estUnGeste) }))),
  ...de(z['fenetre.corps'] ?? [], 'jet').map((jet) => ({ h: null, jet: { ...jet, qui: quiJette(jet) }, gestes: (z['fenetre.gestes'] ?? []).filter((g) => g.type === 'bouton' && deLaRangee(g, [jet])) })),
];
/** Celui dont le Test se joue : celui qui porte le geste attendu, le premier dont un geste s'offre, le premier sans dé, sinon le dernier. */
export const courantDe = (ts: readonly Testeur[]): Testeur | undefined => ts.find((t) => t.gestes.some((e) => e.type === 'bouton' && e.focus)) ?? ts.find((t) => t.gestes.some((e) => e.type !== 'bouton' || e.refus === null)) ?? ts.find((t) => t.jet.resultat === null) ?? ts[ts.length - 1];
const LONGUEUR_DU_RUBAN = 40;
/** Les lignes `ls` posent-elles une question, trop longue pour un ruban ? Elle se lit alors en consigne. */
export const estUneQuestion = (ls: readonly Pick<Ligne, 'texte'>[]): boolean => ls.some((l) => l.texte.length > LONGUEUR_DU_RUBAN);

/** L'élément `e` de la fenêtre porte-t-il un dé : un jet, ou un tirage au large (`fenetreDuCombat`) ? */
export const auDe = (e: Element): boolean => e.type === 'jet' || e.id === 'table' || e.id === 'tirage';
