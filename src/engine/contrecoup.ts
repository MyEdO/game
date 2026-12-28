/**
 * Le contrecoup du Vent qu'un lancement canalise (`domains.contrecoup`) : ce que coûtent le dé du Test, l'Imparfaite et le
 * composant. EDOC 13 l.228-232 ; LDB 46 l.89 ; LDB 49 l.5 ; CRB 072 l.81 ; TOS 27 l.11-13
 */
import type { z } from 'zod';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { entreeDe, ouvertParSaRegle, type Catalogue, type EntreeDuDataset } from '../data/schemas/catalogue/catalogue';
import type { chiffresDuTestSchema } from '../data/schemas/grammaire/sort';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import type { Combatant, EffectSource } from './types';
import { isDoubleRoll } from './tests';

type RangeeDeChiffres = z.output<typeof chiffresDuTestSchema>[number];
/** Ceux que touche une rangée de chiffres, autour du lanceur. */
export type ZoneDuContrecoup = NonNullable<RangeeDeChiffres['zone']>;
type Severite = NonNullable<RangeeDeChiffres['imparfaite']>;

/** Des rangées de chiffres et l'entité qui les porte. */
export interface PorteurDeChiffres { chiffres: readonly RangeeDeChiffres[]; source: EffectSource }

/** Un contrecoup en jeu et l'entité qui le porte : un Domaine, ou l'option des Sorts du Chaos. */
export interface ContrecoupEnJeu { source: EffectSource; contrecoup: NonNullable<EntreeDuDataset<'domains'>['contrecoup']> }

/** Les contrecoups que court un Test de `test` sur un Sort du Domaine `domaine`, canalisé par `canaux` : celui du Domaine, et
 *  ceux des Vents canalisés, au lancer les seuls qui valent pour tout Sort. EDOC 13 l.230 ; TOS 27 l.11 */
export function contrecoupsDuTest(domaine: string | undefined, canaux: readonly string[], test: 'incantation' | 'focalisation', cat: Catalogue = catalogueDuProcessus()): ContrecoupEnJeu[] {
  return [...new Set([...(domaine === undefined ? [] : [domaine]), ...canaux])].flatMap((id) => {
    const contrecoup = entreeDe('domains', id, cat)?.contrecoup;
    if (!contrecoup || !ouvertParSaRegle(contrecoup, cat)) return [];
    return test === 'focalisation' || id === domaine || contrecoup.toutSortCanalise ? [{ source: { kind: 'domaine' as const, id }, contrecoup }] : [];
  });
}

/** Le contrecoup d'un Sort du Chaos, sous son option (`regles.incantation.contrecoupDuChaos`). EDOC 13 l.293-295 */
export function contrecoupDuChaos(sort: { famille?: string }, cat: Catalogue = catalogueDuProcessus()): ContrecoupEnJeu[] {
  const contrecoup = sort.famille === 'chaos' ? entreeDe('regles', 'incantation', cat)?.contrecoupDuChaos : undefined;
  return contrecoup?.gatedByRule && ouvertParSaRegle(contrecoup, cat) ? [{ source: { kind: 'regleOptionnelle', id: contrecoup.gatedByRule.id }, contrecoup }] : [];
}

/** Le coût en DR d'un pas de Surincantation sous `contrecoups`, `pas` sans eux : le plus bas. EDOC 13 l.230 */
export const pasSousLeContrecoup = (contrecoups: readonly ContrecoupEnJeu[], pas: number): number =>
  Math.min(pas, ...contrecoups.flatMap(({ contrecoup }) => contrecoup.pasDeSurincantation ?? []));

/** Ce que `contrecoups` font de chaque Imparfaite de `c`, son composant utilisé (`composant`) ou non. LDB 46 l.111 ;
 *  LDB 49 l.5 ; CRB 072 l.81 ; TOS 27 l.11 ; TT 11 l.23 */
export function regimeDeLImparfaite(c: Pick<Combatant, 'talents'>, contrecoups: readonly ContrecoupEnJeu[], composant: boolean, jetMax?: number) {
  const tous = contrecoups.map((x) => x.contrecoup);
  const protege = composant && !tous.some((x) => x.composantSansEffet);
  const jusqua = protege ? jetMax : undefined;
  const tiree = contrecoups.find((x) => x.source.kind === 'domaine' && x.contrecoup.imparfaites)?.source.id;
  const corruption = tous.reduce((n, x) => n + (x.corruptionParTirage ?? 0), 0);
  return {
    componentDowngrade: protege && jusqua === undefined,
    ...(jusqua === undefined ? {} : { composantJusqua: jusqua }),
    ...(corruption ? { corruptionParTirage: corruption } : {}),
    ...(tiree === undefined ? {} : { domaineDesImparfaites: tiree }),
    ...(tous.some((x) => x.toutesMajeuresSauf && !c.talents.some((t) => x.toutesMajeuresSauf!.some((s) => s === t.talentId))) ? { toutesMajeures: true as const } : {}),
  };
}

const vaut = (quand: RangeeDeChiffres['resultat'], roll: number, reussi: boolean): boolean => {
  if ('double' in quand) return isDoubleRoll(roll);
  if ('echec' in quand) return !reussi;
  if ('value' in quand) return roll === quand.value;
  if ('unites' in quand) return roll % 10 === quand.unites;
  return String(roll % 100).padStart(2, '0').includes(String(quand.contient));
};

/** Une Imparfaite due par le dé, `zone` absente pour le seul lanceur ; `sansRemede` : ni ingrédient, ni Talent, ni objet ne la
 *  prévient. HEPG 42 l.123 */
export interface TirageDu { severite: Severite; zone?: ZoneDuContrecoup; sansRemede?: true }

/**
 * Ce que le dé d'un Test d'Incantation ou de Focalisation entraîne : les Imparfaites à tirer et les opérations à jouer.
 * `propre` : la sévérité due aux raisons du Test (Critique, Maladresse, échec d'une incantation focalisée) ; `composant` :
 * l'ingrédient est utilisé ; `porteurs` : les chiffres en jeu, dont chacun joue sa première rangée qui vaut (aucun sans
 * dé) ; `impose` : celle qu'un effet du lanceur lie à ce double, à la place de la moindre. Une rangée qui aggrave relève la première Mineure due, et ne tire la sienne qu'à défaut.
 * LDB 46 l.89 ; LDB 49 l.5 ; VDM 02 l.157 ; EDOC 13 l.230-232, l.258 ; TOS 27 l.13
 */
export function suitesDuDe(
  test: { propre: Severite | null; roll: number; reussi: boolean; composant: boolean; impose?: Severite },
  contrecoups: readonly ContrecoupEnJeu[], porteurs: readonly PorteurDeChiffres[],
): { tirages: TirageDu[]; ops: { ops: GameOp[]; zone?: ZoneDuContrecoup; source: EffectSource }[] } {
  const due = test.propre ?? (test.composant ? undefined : contrecoups.find((x) => x.contrecoup.sansComposant)?.contrecoup.sansComposant);
  const tirages: TirageDu[] = test.impose ? [{ severite: due === 'majeure' ? due : test.impose, sansRemede: true }] : due ? [{ severite: due }] : [];
  const rangees = porteurs.flatMap(({ chiffres, source }) => {
    const rangee = chiffres.find((r) => vaut(r.resultat, test.roll, test.reussi));
    return rangee ? [{ ...rangee, source }] : [];
  });
  for (const { imparfaite, aggrave, zone } of rangees) if (imparfaite && !aggrave) tirages.push({ severite: imparfaite, ...(zone ? { zone } : {}) });
  for (const { imparfaite, aggrave, zone } of rangees) {
    if (!imparfaite || !aggrave) continue;
    const mineure = tirages.find((t) => t.severite === 'mineure');
    if (mineure) mineure.severite = 'majeure';
    else tirages.push({ severite: imparfaite, ...(zone ? { zone } : {}) });
  }
  return { tirages, ops: rangees.flatMap(({ ops, zone, source }) => (ops ? [{ ops, source, ...(zone ? { zone } : {}) }] : [])) };
}

/** `ops` sans les `points` premiers Points de Corruption qu'elles infligent, ni Influence corruptrice quand tous le sont, et ce qui
 *  reste de `points`. TOS 27 l.33 ; TOS 28 l.12 */
export function epargnerLaCorruption(ops: readonly GameOp[], points: number): { ops: GameOp[]; reste: number } {
  let reste = points;
  const dues = ops.flatMap((o): GameOp[] => {
    if (o.op === 'corruptionExposure') return reste === Infinity ? [] : [o];
    if (o.op !== 'corruption' || !reste || (typeof o.amount === 'number' && o.amount <= 0)) return [o];
    if (reste === Infinity) return [];
    const n = reste;
    reste = typeof o.amount === 'number' ? Math.max(0, n - o.amount) : 0;
    return [{ ...o, amount: typeof o.amount === 'number' ? Math.max(0, o.amount - n) : { minimum: 0, of: { sum: [o.amount, -n] } } }];
  });
  return { ops: dues, reste };
}

/** Les chiffres que portent `contrecoups`. */
export const chiffresDesContrecoups = (contrecoups: readonly ContrecoupEnJeu[]): PorteurDeChiffres[] =>
  contrecoups.flatMap(({ source, contrecoup }) => (contrecoup.chiffres ? [{ chiffres: contrecoup.chiffres, source }] : []));
