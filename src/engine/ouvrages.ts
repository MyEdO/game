/**
 * Les OUVRAGES qu'un héros mène d'un interlude à l'autre (`Combatant.ouvrages`, `activities.json › ouvrage`) : leur
 * cote, leurs options, les Qualités qui se posent sur un objet possédé et leur nom. LDB 23 l.74-100 ; CRB 048 l.98-127 ; LSS 42 l.15-106 ; DPG 33 l.7-19
 */
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { coeurDeLaPartie, entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { poolDeSpecs } from '../data/schemas/catalogue/ids';
import { qualitesDArtisanat } from '../data/schemas/catalogue/objets';
import { libelleDeSpecSource, qualityRefLabel, refLabel } from '../data/schemas/catalogue/libelles';
import type { BaremeDArtisanat, OuvrageDePose, OuvrageDeRune, OuvrageFixe, ValeurDOption } from '../data/schemas/grammaire/ouvrage';
import type { RefDesignee } from '../data/schemas/grammaire/ref';
import { t } from '../i18n';
import { avecSigne } from '../lib/avecSigne';
import { garanti } from '../lib/garanti';
import { isTradable } from './disponibilite';
import { maxBy } from './pick';
import { shiftAvailability } from './qualities/craftEconomy';
import type { ActivityDef } from './equipageDEtape';
import { formatMoney, toBrass, toMoney } from './money';
import { libelleDeDifficulte, type Combatant, type Difficulty, type ItemInstance, type ObjetOuvre, type OuvrageEnCours } from './types';

/** Le barème d'Artisanat. LDB 23 l.74-93 ; CRB 048 l.100-127 */
export const baremeDArtisanat = (cat: Catalogue = catalogueDuProcessus()): BaremeDArtisanat =>
  garanti(entreeDe('regles', 'bareme-d-artisanat', cat)?.artisanat, 'bareme-d-artisanat', 'barème d’Artisanat');

/** Les DR d'un objet dont la plus forte pièce du prix est de la gamme `gamme`. LDB 23 l.78-84 ; CRB 048 l.104-110 */
export const drDeLaGamme = (gamme: BaremeDArtisanat['gammes'][number]['gamme'], cat: Catalogue): number =>
  garanti(baremeDArtisanat(cat).gammes.find((g) => g.gamme === gamme), gamme, 'gamme de prix du barème d’Artisanat').dr;

/** Les DR d'un ouvrage de base `base` après chacun de ses `ecarts`, dans l'ordre : des DR en plus ou en moins, ou leur
 *  moitié, arrondie au supérieur ; un au moins. LDB 23 l.93 ; LSS 42 l.15-73 */
export const coteDeLOuvrage = (base: number, ecarts: readonly Pick<ValeurDOption, 'dr' | 'moitie'>[]): number =>
  Math.max(1, ecarts.reduce((dr, e) => (e.moitie ? Math.ceil(dr / 2) : dr + (e.dr ?? 0)), base));

/** `def` fabrique-t-elle un objet du catalogue ? LDB 23 l.74 */
export const fabriqueDuCatalogue = (def: Pick<ActivityDef, 'ouvrage'>): boolean => def.ouvrage?.cote === 'bareme';

/** Le travail à DR fixe que mène `def`, `undefined` d'une autre Activité. */
export const ouvrageFixeDe = ({ ouvrage }: Pick<ActivityDef, 'ouvrage'>): OuvrageFixe | undefined => (ouvrage?.cote === 'fixe' ? ouvrage : undefined);

/** La gravure que mène `def`, `undefined` d'une autre Activité. DPG 33 l.7 */
export const ouvrageDeRuneDe = ({ ouvrage }: Pick<ActivityDef, 'ouvrage'>): OuvrageDeRune | undefined => (ouvrage?.cote === 'rune' ? ouvrage : undefined);

/** La pose d'une Qualité sur un objet possédé que mène `def`, gravure ou retouche, `undefined` d'une autre Activité. DPG 33 l.7 ;
 *  LSS 42 l.95 */
export const ouvrageDePoseDe = ({ ouvrage }: Pick<ActivityDef, 'ouvrage'>): OuvrageDePose | undefined =>
  (ouvrage?.cote === 'rune' || ouvrage?.cote === 'retouche' ? ouvrage : undefined);

/** Les sources des Talents qui enseignent une rune. DPG 21 l.147, l.163 */
const SOURCES_DE_RUNES = ['runes', 'runesMajeures'] as const;

/** Les runes qu'un Talent enseigne. DPG 21 l.147, l.163 */
export const runesGravables = (cat: Catalogue): string[] => SOURCES_DE_RUNES.flatMap((specsSource) => poolDeSpecs({ specsSource }, cat));

/** Les runes que `artisan` a apprises et qui se gravent. DPG 33 l.7 */
export const runesApprises = (artisan: Pick<Combatant, 'talents'>, cat: Catalogue): string[] => [...new Set(artisan.talents.flatMap(({ talentId, spec }) =>
  (spec !== undefined && SOURCES_DE_RUNES.some((x) => x === entreeDe('talents', talentId, cat)?.specsSource) && entreeDe('qualities', spec, cat)?.rune?.dr !== undefined ? [spec] : [])))];

/** Les Qualités que `o` laisse à `artisan` poser sur un objet : les runes qu'il a apprises, ou tout Atout de Fabrication.
 *  DPG 33 l.7 ; LSS 42 l.95 */
export const qualitesDePose = (o: OuvrageDePose, artisan: Pick<Combatant, 'talents'>, cat: Catalogue): string[] =>
  (o.cote === 'rune' ? runesApprises(artisan, cat) : qualitesDArtisanat(cat).atouts);

/** Les DR à réunir pour poser par `o` la Qualité `id` sur l'exemplaire `objet`, et la Difficulté de ses Tests : ceux de la
 *  rune, ou de la Disponibilité de l'objet, ses Atouts comptés (`shiftAvailability`). DPG 33 l.7-13 ; LSS 42 l.97-104 ; LDB 60 l.11 */
export function coteDeLaPose(o: OuvrageDePose, id: string, objet: ItemInstance, cat: Catalogue): { dr: number; difficulty: Difficulty } {
  if (o.cote === 'retouche') {
    const imprimee = entreeDe('trappings', objet.trappingId, cat)?.availability;
    const rarete = garanti(isTradable(imprimee) ? imprimee : undefined, objet.uid, 'Disponibilité de l’objet retouché');
    return { dr: o.dr, difficulty: o.difficulties[shiftAvailability(rarete, objet, {}, cat)] };
  }
  const rune = garanti(entreeDe('qualities', id, cat)?.rune, id, 'rune à graver');
  return { dr: coteDeLOuvrage(garanti(rune.dr, id, 'DR de la rune'), []), difficulty: o.difficulties[rune.majeure ? 'majeure' : 'ordinaire'] };
}

/** Les ouvrages de `h` que `def` poursuit : ceux qu'elle a engagés ; de l'Artisanat, tout objet du catalogue dont le Plan
 *  n'est plus en cours. LDB 23 l.100 ; CRB 048 l.169 */
export const ouvragesPoursuivis = (h: { ouvrages?: readonly OuvrageEnCours[] }, def: Pick<ActivityDef, 'id' | 'ouvrage'>): OuvrageEnCours[] =>
  (h.ouvrages ?? []).filter((o) => (fabriqueDuCatalogue(def) ? o.objet !== undefined && !o.objet.brassage : o.activite === def.id));

/** Les options `choix` d'un ouvrage `o`, par groupe, dans l'ordre de la donnée ; un groupe à choix unique que rien ne choisit
 *  prend sa première valeur `ouverte`. */
export function optionsPrises(o: OuvrageFixe, choix: Readonly<Record<string, readonly string[]>>, ouverte: (v: ValeurDOption) => boolean): { groupe: string; valeurs: ValeurDOption[] }[] {
  return (o.options ?? []).map((g) => {
    const valeurs = g.valeurs.filter((v) => choix[g.id]?.includes(v.id));
    return { groupe: g.id, valeurs: valeurs.length || g.auPlus !== undefined ? valeurs : [g.valeurs.find(ouverte) ?? g.valeurs[0]] };
  });
}

/** Les options que retient l'ouvrage en cours `ouvrage` de travail `o`. */
export const optionsRetenues = (o: OuvrageFixe, { options }: Pick<OuvrageEnCours, 'options'>): ValeurDOption[] =>
  (o.options ?? []).flatMap((g) => g.valeurs.filter((v) => options?.[g.id]?.includes(v.id)));

/** L'objet que le travail `o` rend après `echecs` degrés d'échec : celui du plus haut palier atteint (`degresDEchec`), sinon le
 *  sien. DSLF 041 l.99 */
export const donSelonLesEchecs = ({ donne, degresDEchec = [] }: Pick<OuvrageFixe, 'donne' | 'degresDEchec'>, echecs: number): OuvrageFixe['donne'] => {
  const palier = maxBy(degresDEchec.filter((p) => echecs >= p.aPartirDe), (p) => p.aPartirDe);
  return palier && donne ? { ...donne, objet: palier.item.objet } : donne;
};

/** L'ouvrage se joue-t-il d'un seul Test, à réussir, plutôt qu'en DR à réunir ? VDM 21 l.42-58, l.113 */
export const seJoueDUnTest = ({ cible, aPreparer }: Pick<OuvrageEnCours, 'cible' | 'aPreparer'>): boolean => aPreparer !== undefined || cible === 0;

/** Les matériaux du travail `o` aux options `valeurs`, en sous. LSS 42 l.50 ; VDM 21 l.62-84 */
export const materiauxDeLOuvrage = (o: OuvrageFixe, valeurs: readonly ValeurDOption[]): number =>
  [o, ...valeurs].reduce((n, { materiaux }) => n + (materiaux ? toBrass(toMoney(materiaux)) : 0), 0);

/** Les Activités que prend le premier Test d'un travail aux options `valeurs`. VDM 21 l.62-84 */
export const activitesDeLOuvrage = (valeurs: readonly ValeurDOption[]): number => Math.max(1, ...valeurs.map((v) => v.activites ?? 1));

/** La Difficulté que le travail `o` aux options `valeurs` impose à son Test, `aPreparer` compris ; `undefined`, celle de
 *  l'Activité. VDM 21 l.42-58, l.113-166 */
export const difficulteDeLOuvrage = (o: OuvrageFixe, valeurs: readonly ValeurDOption[], aPreparer: boolean): Difficulty | undefined =>
  (aPreparer ? o.prealable : valeurs.find((v) => v.difficulty)?.difficulty);

/** Les unités que donne un travail qui en rend `unites`, achevé d'un Test à `sl` DR : son `rendement`, arrondi au
 *  défaut. VDM 21 l.42, l.48 */
export const unitesRendues = (unites: number, rendement: OuvrageFixe['rendement'], sl: number): number =>
  (rendement ? Math.floor(unites * (100 + Math.min(rendement.max, Math.max(0, sl) * rendement.parDR)) / 100) : unites);

/** Le nom de l'option `v` d'un ouvrage `o` : le sien, sinon celui de sa Qualité, de l'objet ou de la spécialisation qu'elle donne. */
export function nomDeLOption(o: OuvrageFixe, v: ValeurDOption, cat: Catalogue): string {
  if (v.label !== undefined) return v.label;
  if (v.quality) return garanti(entreeDe('qualities', v.quality.id, cat), v.id, 'Qualité de l’option').label;
  if (v.donne) return garanti(entreeDe('trappings', v.donne.objet.id, cat), v.id, 'objet de l’option').label;
  const source = entreeDe('trappings', o.donne?.objet.id, cat)?.specsSource;
  return source && v.specialisation !== undefined ? libelleDeSpecSource(source, v.specialisation, cat) : v.id;
}

/** Ce que l'option `v` fait aux DR à réunir ; vide, rien. */
export const texteDesDR = ({ dr, moitie }: Pick<ValeurDOption, 'dr' | 'moitie'>): string =>
  (moitie ? t('ouvrage.dr.moitie') : dr ? t('ouvrage.dr.ecart', { dr: avecSigne(dr) }) : '');

/** Ce que l'option `v` demande : ses DR, sa Difficulté, ses matériaux et ses Activités ; vide, rien de plus. */
export const texteDeLOption = (v: ValeurDOption, cat: Catalogue): string => [
  texteDesDR(v),
  v.difficulty ? libelleDeDifficulte(v.difficulty, coeurDeLaPartie(cat)) : '',
  v.materiaux ? t('ouvrage.option.materiaux', { prix: formatMoney(toMoney(v.materiaux)) }) : '',
  v.activites ? t('ouvrage.option.activites', { n: v.activites }) : '',
].filter(Boolean).join(', ');

/** L'objet que fait l'ouvrage `o`, du catalogue ou de l'option qu'il retient ; `undefined` d'un autre travail. */
export function objetDeLOuvrageEnCours(o: Pick<OuvrageEnCours, 'activite' | 'objet' | 'options'>, cat: Catalogue): string | undefined {
  if (o.objet) return o.objet.id;
  const fixe = ouvrageFixeDe(garanti(entreeDe('activities', o.activite, cat), o.activite, 'Activité de l’ouvrage'));
  return fixe && optionsRetenues(fixe, o).find((v) => v.donne)?.donne?.objet.id;
}

/** Le nom de l'objet d'un ouvrage, un Équipement ou un engin de siège, et de la Qualité `pose` qu'on y pose. DPG 33 l.7, l.29 ;
 *  LSS 42 l.95 */
export function nomDeLObjetOuvre({ type, id, pose }: Partial<ObjetOuvre> & Pick<ObjetOuvre, 'id'> & { pose?: RefDesignee }, cat: Catalogue = catalogueDuProcessus()): string {
  const objet = refLabel(type === 'engin' ? 'siegeEngines' : 'trappings', { id }, undefined, cat);
  return pose ? t('ouvrage.pose', { objet, qualite: qualityRefLabel({ id: pose.id, arg: pose.spec }, cat) }) : objet;
}

/** Le nom de l'ouvrage `o` : la Qualité qu'il pose et son objet, l'objet qu'il fait, sinon l'Activité qui le mène. */
export function nomDeLOuvrage(o: Pick<OuvrageEnCours, 'activite' | 'objet' | 'pose' | 'options'>, cat: Catalogue): string {
  if (o.pose) return nomDeLObjetOuvre({ ...o.pose.objet, pose: o.pose }, cat);
  const objet = objetDeLOuvrageEnCours(o, cat);
  return (objet === undefined ? garanti(entreeDe('activities', o.activite, cat), o.activite, 'Activité de l’ouvrage') : garanti(entreeDe('trappings', objet, cat), objet, 'objet de l’ouvrage')).label;
}
