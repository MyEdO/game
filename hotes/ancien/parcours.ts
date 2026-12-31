/**
 * Le parcours par étapes au gabarit du kit (`parcours`, #6916) : la frise de ses étapes (`friseDesEtapes`), le choix de
 * l'étape ouverte à ses places (`choix/<place>`, `PLACES`), le détail de l'élément pressé, le registre de ce que chaque
 * étape a retenu au porteur du parcours (`registreDesEtapes`), les gestes de pas au coin (`gestesDePas`) et le groupe en
 * bande (`bandeDuGroupe`). Un parcours est une donnée (`Parcours`) : ses zones, les places de chaque étape et la pièce
 * de chacune (`PIECES`, `DETAILS`) ; ce qu'aucune place ne prend, hors son gain, va à la place sans ids quand l'étape en déclare une,
 * sinon à la suite de sa dernière place (`restes`), la page du choix défilant quand il la dépasse. Chaînes HTML que dispose `parcours.css`.
 */
import type { ZonesDeLEcran } from '../../src/hote/ecran/zones';
import type { Bouton, Element, Entite, Ligne } from '../../src/hote/elements';
import { CADRES } from '../kit/ecran';
import { auxPlaces, cadreA, ecran, place } from './ecran';
import { epreuveDuGroupe, fenetreHorsDuCombat } from './epreuve';
import { bandeDuGroupe, dessinerLesElements } from './elements';
import { dansLesPages, elementsDeLaPlace, type DessinsDeLHote } from '../kit/elements';
import { friseDesEtapes, gestesDePas, registreDesEtapes } from './etapes';
import type { PlaceDuGabarit } from './gabarits';
import { cadre } from './primitives';
import { coins, esc } from '../kit/kit';
import { filet } from './primitives';
import { DETAILS, PIECES, deEnMain } from './pieces';

/** Une place du choix d'une étape : les éléments qu'elle prend au corps du parcours (`PlaceDuGabarit` ; sans `ids`, ceux
 *  qu'aucune autre place ne prend), la pièce qui les rend (`PIECES`) ; `rubrique`, `note` : les mots qu'elle porte ;
 *  `classe` : celle de sa liste ; `lit`, elle lit ses éléments sans les prendre aux autres places ; `suite`, elle prend
 *  ceux de son rang jusqu'au dernier ; `filet`, elle se pose sous un filet. */
export type PlaceDuParcours = PlaceDuGabarit & { piece: keyof typeof PIECES; note?: string; lit?: true; suite?: true; filet?: true };

/** Ce qu'une étape dit selon l'élément pressé, par son id, ou par le préfixe de son id (fini par `/`). */
type SelonLePresse<T = string> = Readonly<Record<string, T>>;

/** La disposition d'une étape : la classe de ses panneaux (`serre`, leurs écarts resserrés ; `ident`, le porteur
 *  présenté), les places de son choix, le détail de l'élément pressé (son ruban, un mot, celui du pressé (`selon`), la
 *  ligne de sa page qui le porte ou la puce du porteur ; les éléments qu'il ouvre ; sa pièce ; `presse`, celle d'un
 *  élément que le joueur presse, la pièce `piece` montrant les éléments tant qu'aucun ne l'est ; son titre quand l'étape
 *  le nomme ; `avec`, les ids des éléments du corps ouverts avec le pressé, dans leur ordre, ce qui suit son préfixe gardé). */
export interface DispositionDeLEtape {
  classe?: string;
  choix: Readonly<Record<string, PlaceDuParcours>>;
  detail: { ruban: string | { selon: SelonLePresse } | { ligne: string } | { porteur: string }; ids: readonly string[]; piece: keyof typeof DETAILS; presse?: keyof typeof DETAILS; titre?: string; avec?: SelonLePresse<readonly string[]> };
}

/** Un parcours : ses zones (le titre qui porte ses étapes, `Ligne.etapes` ; le corps de l'étape ouverte ; ses gestes de
 *  pas ; celle du bouton qui l'ouvre, dont la page est son porteur ; son groupe), `horsGroupe`, la zone dont la présence retire le groupe, les mots de son groupe en bande, les
 *  ids de ce qu'une étape gagne (`gains`), que le registre dit et qu'aucune place n'attend, la disposition de chaque
 *  étape, par son id. */
export interface Parcours<E extends string = string> {
  zones: Readonly<Record<'etapes' | 'corps' | 'pas' | 'porteur' | 'groupe', keyof ZonesDeLEcran>>;
  horsGroupe?: keyof ZonesDeLEcran;
  groupe: { titre: string; vide: string };
  gains: readonly string[];
  etapes: Readonly<Record<E, DispositionDeLEtape>>;
}

/** L'id de l'élément qui tire ce que retient une étape (`Parcours`). */
const TIRAGE = 'tirage';

/** L'élément de type `type` et d'id `id` parmi `els`. */
const parId = <T extends Element['type']>(els: readonly Element[] | undefined, type: T, id: string) =>
  els?.find((e): e is Extract<Element, { type: T }> => e.type === type && e.id === id);

/** Ce que `table` dit de l'id `id` : sa clé (l'id, ou son préfixe) et sa valeur. */
const selon = <T>(table: SelonLePresse<T> | undefined, id: string | undefined) =>
  Object.entries(table ?? {}).find(([cle]) => id === cle || (cle.endsWith('/') && id?.startsWith(cle)));

/** Le ruban du détail : son mot, celui du pressé, la ligne de la page du pressé qui le porte, ou le libellé de la puce du
 *  porteur. */
const rubanDu = (ruban: DispositionDeLEtape['detail']['ruban'], pressee: Element | undefined, porteur: Entite | undefined) =>
  (typeof ruban === 'string' ? ruban : 'selon' in ruban ? selon(ruban.selon, pressee?.id)?.[1] ?? '' : 'ligne' in ruban ? parId(pressee && 'page' in pressee ? pressee.page?.elements : undefined, 'ligne', ruban.ligne)?.texte ?? '' : parId(porteur?.elements, 'puce', ruban.porteur)?.libelle ?? '');

/** Le parcours `p` au gabarit (`GABARITS.parcours`) sur les zones `z` : la frise des étapes de son titre et la croix du
 *  bouton qui l'ouvre ; le choix de l'étape ouverte, chaque place de sa disposition sa pièce, et à la suite de la dernière
 *  ce que ni une place ni le détail ne prend, rendu par le kit (`dessinerLesElements`) ; le détail de l'élément
 *  pressé (`o.pressee`, un élément de la page de l'un d'eux compris, `dansLesPages` ; le premier sinon, sauf quand le
 *  détail a sa pièce du pressé, `presse`) ; le registre de son porteur (la page du bouton qui l'ouvre), les gestes de
 *  pas au coin, `o.avis`, la bulle du refus que l'hôte dit (`bulle`), sur celui qui avance, le groupe en bande, sauf quand la zone `horsGroupe` est présente, et, au coin
 *  bas-droit de l'écran, ce que l'hôte y pose (`o.coin`, `coins`) ; `o.garde`, le parcours fermé se garde ; la fenêtre qui tient la main
 *  (`epreuveDuGroupe`, `fenetreHorsDuCombat`) devant le parcours, inerte sous elle ; le dé en main
 *  (`deEnMain`), lui, à la place de l'élément qui l'a appelé (`o.tire`, à défaut le tirage de l'étape), les rangées qu'il
 *  laisse poser jouables à la leur, le reste inerte. Vide sans étape ouverte. */
export function parcoursParEtapes(z: Partial<ZonesDeLEcran>, p: Parcours, d: DessinsDeLHote, o: { pressee?: string; tire?: string; avis?: string; coin?: string; garde?: boolean } = {}): string {
  const lues: Partial<Record<string, readonly Element[]>> = z;
  const zone = (nom: keyof Parcours['zones']) => lues[p.zones[nom]] ?? [];
  const etapes = zone('etapes').find((l): l is Ligne & { etapes: Bouton[] } => l.type === 'ligne' && !!l.etapes)?.etapes;
  const ouverte = etapes?.find((b) => b.presse);
  const disposition = ouverte && (p.etapes[ouverte.id] as DispositionDeLEtape | undefined);
  if (!etapes || !ouverte || !disposition) return '';
  const ouvrir = zone('porteur').find((b): b is Bouton => b.type === 'bouton' && !!b.page);
  const detail = disposition.detail;
  const ouverts = elementsDeLaPlace({ zone: p.zones.corps, ids: detail.ids }, lues);
  const explicite = [...ouverts, ...dansLesPages(zone('corps'))].find((e) => e.id === o.pressee);
  const pressee = explicite ?? (detail.presse ? undefined : ouverts[0]);
  const elementsDe = (x: PlaceDuParcours) => (x.suite ? elementsDeLaPlace({ ...x, rang: undefined }, lues).slice(x.rang) : elementsDeLaPlace(x, lues));
  const placees = Object.values(disposition.choix).filter((x) => x.ids && !x.lit).flatMap(elementsDe);
  const ouvertsAvec = elementsDeLaPlace({ zone: p.zones.corps, ids: Object.values(detail.avec ?? {}).flat() }, lues);
  const duDetail = [...elementsDeLaPlace({ zone: p.zones.corps, ids: detail.ids }, lues), ...ouvertsAvec];
  const places = Object.entries(disposition.choix);
  const restes = places.some(([, x]) => !x.ids) ? [] : zone('corps').filter((e) => !placees.includes(e) && !duDetail.includes(e) && !p.gains.includes(e.id));
  const pris = Object.fromEntries(places.map(([nom, x]) => [nom, x.ids ? elementsDe(x) : zone('corps').filter((e) => !placees.includes(e) && !ouvertsAvec.includes(e))]));
  const contenus = Object.fromEntries(places.map(([nom, x], k) => {
    const els = pris[nom];
    const piece = els.length ? `${x.filet ? filet({ fondu: true, losange: true }) : ''}${PIECES[x.piece](els, { ...x, ouvre: els.some((e) => ouverts.includes(e)) }, d, pressee?.id, ouvrir?.page)}` : '';
    return [nom, k === places.length - 1 && restes.length ? `${piece}<div class="restes">${dessinerLesElements(restes, d)}</div>` : piece];
  }));
  const [cle, prefixes = []] = selon(detail.avec, pressee?.id) ?? [];
  const avec = prefixes.flatMap((prefixe) => zone('corps').find((e) => e.id === `${prefixe}${cle!.endsWith('/') ? pressee!.id.slice(cle!.length) : ''}`) ?? []);
  const gestes = z['fenetre.gestes'] ?? [];
  const jeuxDe = (els: readonly Element[]) => els.flatMap((e) => (e.type === 'choix' || e.type === 'liste' ? e.valeurs.map((v) => JSON.stringify(v.jeu)) : []));
  const poses = new Set(jeuxDe(gestes));
  const posables = (nom: string) => jeuxDe(pris[nom]).filter((j) => poses.has(j));
  const enMain = gestes.length ? deEnMain(z['fenetre.corps'] ?? [], gestes, d, new Set(places.flatMap(([nom]) => posables(nom))).size < poses.size) : '';
  const auDe = enMain && (places.find(([nom]) => pris[nom].some((e) => e.id === o.tire)) ?? places.find(([, x]) => x.ids?.includes(TIRAGE)) ?? places[0])[0];
  if (auDe) contenus[auDe] = enMain;
  const inertes = auDe ? places.map(([nom]) => nom).filter((nom) => nom !== auDe && !posables(nom).length) : [];
  const sousLeDe = auDe ? ' inert' : '';
  const tenues = {
    'fenetre.titre': z['fenetre.titre'] ?? [], 'fenetre.etape': z['fenetre.etape'] ?? [], 'fenetre.corps': z['fenetre.corps'] ?? [],
    'fenetre.reglages': z['fenetre.reglages'] ?? [], 'fenetre.gestes': gestes,
  };
  const fenetre = gestes.length && !auDe ? epreuveDuGroupe(tenues, d) || fenetreHorsDuCombat(tenues, d) : '';
  const cadres = [
    '<div id="mur" class="bois"></div>',
    `<div class="place-cadre" ${place(CADRES.etapes)}>${cadre(friseDesEtapes(etapes, ouvrir, d, o.garde), { fond: 'bois', attrs: `id="etapes" data-piece="etapes"${sousLeDe}` })}</div>`,
    cadreA(CADRES.choix, auxPlaces('choix', contenus, 'parcoursParEtapes', undefined, inertes), { etire: 'hauteur', classe: `panneau-de-pieces ${disposition.classe ?? ''}`, attrs: 'id="choix" data-piece="choix"' }),
    cadreA(CADRES.detail, `<div class="page-c">${DETAILS[explicite && detail.presse ? detail.presse : detail.piece](ouverts, pressee, d, detail.titre, ouvrir?.page, avec)}</div>`, { etire: 'hauteur', ruban: esc(rubanDu(detail.ruban, pressee ?? ouverts[0], ouvrir?.page)), classe: `panneau-de-pieces ${disposition.classe ?? ''}`, attrs: `id="detail" data-piece="detail"${sousLeDe}` }),
    cadreA(CADRES['registre-des-etapes'], registreDesEtapes(ouvrir?.page, etapes), { etire: 'hauteur', fond: 'bois', classe: 'panneau-de-pieces', attrs: `id="registre-des-etapes" data-piece="registre-des-etapes"${sousLeDe}` }),
    cadreA(CADRES['pas-du-parcours'], gestesDePas(zone('pas').filter((b): b is Bouton => b.type === 'bouton'), d, o.avis), { fond: 'bois', attrs: `id="pas" data-piece="pas-du-parcours"${sousLeDe}` }),
    p.horsGroupe && lues[p.horsGroupe] ? '' : cadreA(CADRES['groupe-en-bande'], bandeDuGroupe(zone('groupe').filter((e): e is Entite => e.type === 'entite'), d, p.groupe), { fond: 'bois', attrs: 'id="groupe-en-bande" data-piece="groupe-en-bande"' }),
    o.coin ? coins(o.coin, 'data-piece="coins"') : '',
  ].join('');
  return ecran({ nom: ouverte.libelle, cadres: `<div class="parcours-par-etapes"${fenetre ? ' inert' : ''}>${cadres}</div>${fenetre}` });
}
