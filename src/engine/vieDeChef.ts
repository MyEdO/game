/**
 * LA VIE D'UN CHEF (MyEdO/game#7711), en fonctions pures : son caractère, sa loyauté envers qui il sert et ce qu'il pense de chaque compagnie
 * de la partie, sur les jauges de porteurs `chef` et `avisDeChef` (`jauges.json`), sous la règle optionnelle `loyaute-des-chefs`. Un constat
 * se note quand il a lieu et se compte à la semaine. AA 19 l.11 ; DSLF 100 l.9-11
 */
import type { CaractereDeChef, ConstatDuChef } from '../data/schemas/grammaire/jauge';
import { entreeDe, regle, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { garanti } from '../lib/garanti';
import type { DiceSpec } from './dice';
import {
  compterAuxEcheances,
  etatDeLaJauge,
  facteurDeLaJauge,
  jaugeDuCatalogue,
  jaugesDuPorteur,
  noterLeFacteur,
  palierDeLaJauge,
  type EtatDeJauge,
  type FacteurCompte,
  type Jauge,
  type JaugesPortees,
} from './jauges';

/** Un facteur compté chez un chef, sur sa jauge. */
interface Souvenir extends FacteurCompte { readonly jauge: string }

/** Ce que vit un chef : ses jauges envers qui il sert, et envers chaque compagnie de la partie, par id, une jauge absente étant à sa base ; les derniers
 *  facteurs comptés, du plus récent au plus ancien ; la minute de la dernière parole et du dernier présent de chacune. */
export interface VieDeChef {
  readonly caractere: CaractereDeChef;
  readonly jauges?: JaugesPortees;
  readonly avis?: Readonly<Record<string, JaugesPortees>>;
  readonly souvenirs?: readonly Souvenir[];
  readonly gestes?: Readonly<Record<string, { readonly parole?: number; readonly present?: number }>>;
}

const LOYAUTE = 'loyaute-d-un-chef';
const ESTIME = 'estime-d-un-chef';
/** Combien des derniers facteurs comptés un chef garde en mémoire. */
const SOUVENIRS = 4;

/** La jauge `id` telle que la porte `portees`, son score, son palier et la minute de son dernier compte ; à sa base, la règle éteinte. */
function lue(id: string, portees: JaugesPortees | undefined, cat: Catalogue) {
  const jauge = jaugeDuCatalogue(id, cat);
  const { score, depuis } = etatDeLaJauge(regle('loyaute-des-chefs', cat) ? portees : undefined, jauge);
  return { jauge, score, depuis, palier: garanti(palierDeLaJauge(jauge, score), id, 'palier d’une jauge de chef') };
}

/** Ce que le chef de vie `vie` doit à qui il sert. */
export const loyauteDuChef = (vie: VieDeChef | undefined, cat: Catalogue) => lue(LOYAUTE, vie?.jauges, cat);
/** Ce que le chef de vie `vie` pense de la compagnie `compagnie`. */
export const estimeDuChef = (vie: VieDeChef | undefined, compagnie: string, cat: Catalogue) => lue(ESTIME, vie?.avis?.[compagnie], cat);
/** Le chef de vie `vie` tient-il la compagnie `compagnie` pour rivale : ses hommes ne lui obéissent plus. */
export const estRival = (vie: VieDeChef | undefined, compagnie: string, cat: Catalogue): boolean => estimeDuChef(vie, compagnie, cat).palier.conduite === 'nObeitPlus';

/** Les jauges de porteur `porteur` où le constat `fait`, chez un chef de caractère `caractere`, note ses facteurs. */
const avecLeConstat = (porteur: 'chef' | 'avisDeChef', portees: JaugesPortees | undefined, caractere: CaractereDeChef, fait: ConstatDuChef, now: number, cat: Catalogue): JaugesPortees =>
  jaugesDuPorteur(porteur, cat).reduce<JaugesPortees>((x, jauge) => {
    const facteurs = facteursDuConstat(jauge, caractere, fait);
    return facteurs.length ? { ...x, [jauge.id]: facteurs.reduce((etat, id) => noterLeFacteur(etat, jauge, facteurDeLaJauge(jauge, id)), etatDeLaJauge(x, jauge, now)) } : x;
  }, portees ?? {});

/** Les facteurs (ids) que le constat `fait` suscite sur `jauge` chez un chef de caractère `caractere`. */
export const facteursDuConstat = (jauge: Jauge, caractere: CaractereDeChef, fait: ConstatDuChef): string[] =>
  (jauge.circonstances ?? []).filter((c) => c.fait === fait && (c.caractere ?? caractere) === caractere).map((c) => c.facteur.id);

/** La vie `vie`, le constat `fait` noté envers qui il sert. */
export const avecLeFait = (vie: VieDeChef, fait: ConstatDuChef, now: number, cat: Catalogue): VieDeChef =>
  ({ ...vie, jauges: avecLeConstat('chef', vie.jauges, vie.caractere, fait, now, cat) });

/** La vie `vie`, le constat `fait` noté envers la compagnie `compagnie`. */
export const avecLAvis = (vie: VieDeChef, compagnie: string, fait: ConstatDuChef, now: number, cat: Catalogue): VieDeChef =>
  ({ ...vie, avis: { ...vie.avis, [compagnie]: avecLeConstat('avisDeChef', vie.avis?.[compagnie], vie.caractere, fait, now, cat) } });

/** La vie `vie`, son estime envers la compagnie `compagnie` posée d'un coup à `score`, absent : à sa base ; ce qui y était noté s'oublie. */
export const estimeAFaire = (vie: VieDeChef, compagnie: string, score: number | undefined, now: number, cat: Catalogue): VieDeChef =>
  ({ ...vie, avis: { ...vie.avis, [compagnie]: { ...vie.avis?.[compagnie], [ESTIME]: { score: score ?? jaugeDuCatalogue(ESTIME, cat).base, depuis: now } } } });

/** Compte la jauge `jauge` à chacune de ses échéances échues à `now` (`compterAuxEcheances`) : une semaine que rien n'assombrit suscite le constat `sansGrief` sous la base. */
function compter(jauge: Jauge, avant: EtatDeJauge, caractere: CaractereDeChef, now: number, lancer: (de: DiceSpec) => number, cat: Catalogue): { etat: EtatDeJauge; souvenirs: Souvenir[] } {
  const { etat, comptes } = compterAuxEcheances(jauge, avant, now, (e) => {
    const calme = e.score < jauge.base && !e.notes?.some((id) => facteurDeLaJauge(jauge, id).effet.sign < 0);
    return calme ? facteursDuConstat(jauge, caractere, 'sansGrief') : [];
  }, lancer, cat);
  return { etat, souvenirs: comptes.map((c) => ({ jauge: jauge.id, ...c })) };
}

/** La vie `vie` après le compte de toutes ses jauges échues à `now` (`compter`), ses avis sur les seules compagnies que `connait` retient. */
export function vieComptee(vie: VieDeChef, now: number, lancer: (de: DiceSpec) => number, connait: (compagnie: string) => boolean, cat: Catalogue): VieDeChef {
  const neufs: Souvenir[] = [];
  const recompter = (portees: JaugesPortees): JaugesPortees => Object.fromEntries(Object.entries(portees).map(([id, porte]) => {
    const { etat, souvenirs } = compter(jaugeDuCatalogue(id, cat), porte, vie.caractere, now, lancer, cat);
    neufs.push(...souvenirs);
    return [id, etat];
  }));
  const jauges = vie.jauges && recompter(vie.jauges);
  const avis = vie.avis && Object.fromEntries(Object.entries(vie.avis).filter(([id]) => connait(id)).map(([id, portees]) => [id, recompter(portees)]));
  return { ...vie, ...(jauges ? { jauges } : {}), ...(avis ? { avis } : {}), ...(neufs.length ? { souvenirs: [...neufs, ...vie.souvenirs ?? []].slice(0, SOUVENIRS) } : {}) };
}

/** Combien des `hommes` hommes d'un chef le suivent quand il part, à `dr` DR de son Test, selon la fiche `loyaute-des-chefs` (`hommesDuPartant`).
 *  Valeur maison. ADE II 27 l.42 */
export function suivants(hommes: number, cat: Catalogue, dr = 0): number {
  const { partPct, parDRPct, auMoinsPct } = garanti(entreeDe('regles', 'loyaute-des-chefs', cat)?.hommesDuPartant, 'loyaute-des-chefs', 'hommes qui suivent leur chef');
  return Math.round((hommes * Math.max(auMoinsPct, Math.min(100, partPct + parDRPct * dr))) / 100);
}
