/**
 * Les pièces du jet de la fenêtre du bas (`fenetreDuBas`, #3935, MyEdO/game#6896) : le camp de qui l'occupe et celui
 * d'un testeur, le verdict d'un jet tombé et le réglage d'un jet avant le dé au centre, ses conséquences, les testeurs
 * à désigner, les options d'un choix court, la bascule, la silhouette des localisations. Aucun libellé : chaque texte
 * vient de l'appelant, chaque portrait et chaque bulle arrivent déjà dessinés. Le verdict et le réglage se rendent en
 * contenu des places de la fenêtre (`PLACES`). Chaînes HTML que dessine `jet.css`.
 */
import type { Entite, Jet, Puce } from '../../src/hote/elements';
import { auxPlaces, PLACES, type AuxPlaces } from './ecran';
import { eprouve, quiJette, type DessinsDeLHote } from './elements';
import { esc, moinsPlus, picto, type Apercu, type Reglage } from './kit';
import { separateur } from './listes';
import { d10, reserves, sceau } from './marques';
import { tableDApercu } from './pages';
import { etiquette, glose, ligne, nom, sousTitre } from './textes';

/** Le côté d'un camp de la fenêtre : à gauche (vide), en miroir à droite, ou à la place de ce que le choix vise. */
export type CoteDuCamp = '' | 'droite' | 'cible';

/** Qui occupe un camp de la fenêtre, quel que soit son rôle (testeur, cible, lanceur visé, interlocuteur, touché), aux
 *  places du camp (`PLACES_DU_CAMP`), en miroir à droite : son `portrait`, son identité (`nom`, la `ligne` de son rôle),
 *  la `rangee` sous l'identité (les dés, une jauge, une réplique), son `issue` ; `classe` : son rôle ; `attrs` : ceux qui
 *  désignent l'élément qu'il montre. */
export const camp = ({ cote = '', portrait, nom: nomme, ligne, rangee = '', issue = '', classe = '', attrs = '' }: { cote?: CoteDuCamp; portrait: string; nom: string; ligne: string; rangee?: string; issue?: string; classe?: string; attrs?: string }): string => {
  const ici = cote || 'gauche';
  return `
  <div class="camp ${cote} ${classe}"${attrs ? ` ${attrs}` : ''} data-primitive="camp">${auxPlaces('fenetre', {
    [`${ici}-portrait`]: portrait,
    [`${ici}-identite`]: `${nom({ texte: nomme })}${sousTitre({ texte: ligne, cle: 'Test' })}`,
    [`${ici}-des`]: rangee,
    [`${ici}-issue`]: issue,
  }, 'camp', PLACES[`fenetre/${ici}`])}</div>`;
};

/** Le sens d'un jet tombé : sa couleur et l'état de son sceau ; vide, un dé qui ne réussit ni n'échoue, à l'encre. */
export type SensDuJet = 'reussite' | 'echec' | 'critique' | '';

/** Le sens du jet `j` : critique quand il l'est, sinon celui de son ton. */
export const sensDuJet = (j: Pick<Jet, 'ton' | 'critique'>): SensDuJet => (j.critique ? 'critique' : j.ton === 'reussite' ? 'reussite' : j.ton === 'neutre' ? '' : 'echec');

/** Le mot d'un verdict, qui s'ouvre par une majuscule. */
const enTete = (mot: string): string => mot.charAt(0).toUpperCase() + mot.slice(1);

/** Le camp d'un testeur (`camp`) : la rangée de son `seuil`, de ses deux `des` et du
 *  sceau `grand` de son `total` (vide avant le dé), l'état du sceau suivant le `sens` ; des dés qui se règlent portent
 *  chacun son − et son + dessous (`reglages`, un par dé) ; son issue, une ligne de la couleur du `sens`, le `mot` du verdict (sur une marque d'or
 *  pour le critique) puis le `dr`. */
export const campDuTesteur = ({ cote = '', portrait, nom: nomme, ligne, seuil, des = ['', ''], reglages, total = null, sens = 'echec', mot = '', dr = '', attrs = '' }: {
  cote?: CoteDuCamp; portrait: string; nom: string; ligne: string; seuil: string; des?: readonly string[]; reglages?: readonly Reglage[];
  total?: string | null; sens?: SensDuJet; mot?: string; dr?: string; attrs?: string;
}): string => camp({
  cote, portrait, nom: nomme, ligne, attrs,
  rangee: `<div class="des${reglages ? ' regles' : ''}" data-primitive="campDuTesteur"><span class="seuil">${seuil}</span>${des.map((d, k) => (reglages ? `<div class="de-regle">${d10(d)}${moinsPlus('', reglages[k])}</div>` : d10(d))).join('')}${sceau(total ?? '', 'grand', { etat: total == null ? 'vide' : sens === 'echec' ? '' : sens })}</div>`,
  issue: total == null ? '' : `<div class="issue ${sens}" data-primitive="campDuTesteur">${sens === 'critique' ? etiquette({ texte: mot, teinte: 'or' }) : `<b>${enTete(mot)}</b>`} ${dr}</div>`,
});

/** Ce que le kit écrit lui-même d'un Test joué. */
const MOTS = { seuil: 'Seuil', de: 'Dé', somme: 'Somme' };
/** L'aperçu du Test tombé `jet`, que porte la case de qui l'a lancé : son seuil et sa Difficulté, son dé, ses DR, ce que
 *  son issue change (les puces de sa `page`) ; d'un Test à plusieurs, ce que chacun y met (une entité de la `page` par
 *  rôle, sa puce `dr`) et leur `somme`. Au pied, la réserve qui reste à chacun de ceux qui l'ont lancé. */
export function apercuDuTest(jet: Jet, d: DessinsDeLHote): Apercu {
  const elements = jet.page?.elements ?? [];
  const roles = elements.filter((e): e is Entite => e.type === 'entite');
  const puces = elements.filter((e): e is Puce => e.type === 'puce');
  const rangee = (libelle: string, valeur: string | null, nombre = true, etat?: 'somme') =>
    ligne({ libelle: esc(libelle), valeur: valeur ?? '', variante: 'tabulaire', ...(nombre ? { format: 'nombre' } : {}), ...(etat ? { etat } : {}) });
  const lignes = roles.length
    ? [...roles.map((r) => rangee(r.nom, esc(r.elements.find((e): e is Puce => e.type === 'puce' && e.id === 'dr')?.valeur ?? ''))), rangee(MOTS.somme, esc(jet.dr ?? ''), true, 'somme')]
    : [
      ...(jet.cible === null ? [] : [rangee(MOTS.seuil, [...jet.modificateurs.map((m) => esc(m.valeur ? `${m.libelle} (${m.valeur})` : m.libelle)), esc(jet.cible)].join(separateur()), false)]),
      rangee(MOTS.de, esc(jet.resultat ?? '')), ...(jet.verdict ? [rangee(jet.verdict, esc(jet.dr ?? ''))] : []),
      ...puces.map((p) => rangee(p.libelle, esc(p.valeur ?? ''), false)),
    ];
  const lanceurs = roles.length ? roles.map((r) => ({ nom: r.nom, combattant: r.elements.find((e) => e.type === 'portrait')?.combattant ?? null, reserves: r.reserves }))
    : [{ nom: quiJette(jet), combattant: jet.combattant, reserves: jet.reserves }];
  const jetons = lanceurs.flatMap((l) => (l.reserves ?? []).slice(0, 1).map((p) => ({ p, l })));
  const reserve = jetons[0]?.p.icone;
  return {
    nom: jet.libelle, nature: [quiJette(jet), ...eprouve(jet).filter((t) => t !== jet.libelle)].filter(Boolean).join(' · '),
    corps: tableDApercu(lignes.join('')) + (jetons.length ? `<div class="pied"><div class="chance">${reserve ? picto(d.icone(reserve), 20, '', 1.8) : ''}${reserves(jetons.map(({ p, l }) => ({
      valeur: Number(p.valeur), icone: l.combattant ? d.portrait(l.combattant, 'menu') : '', nom: esc([p.libelle, l.nom].filter(Boolean).join(' · ')),
    })))}</div></div>` : ''),
  };
}

/** Le verdict d'un jet tombé, au centre : le cadre du centre et ses cinq places (`PLACES_DE_L_ISSUE`), les mêmes quelle
 *  que soit la situation : sur quoi il porte (`sous`) ; l'issue en un `mot`, de la couleur de son `sens` ; les
 *  `consequences` ; le `dr` en petit ; la `phrase` d'issue. Le contenu de chaque place de la fenêtre. */
export const verdict = ({ sous, mot, sens, consequences: suites, dr, phrase }: { sous: string; mot: string; sens: SensDuJet; consequences: string; dr: string; phrase: string }): AuxPlaces => ({
  centre: '<div id="verdict" class="grille" data-primitive="verdict"></div>',
  'issue-sous': sousTitre({ texte: sous, cle: 'sous-titre' }),
  'issue-mot': `<div class="mot-du-jet gothique ${sens}" data-primitive="verdict" data-texte="issue"><span>${enTete(mot)}</span></div>`,
  'issue-consequences': suites,
  'issue-dr': `<div class="dr-du-jet rubrique" data-primitive="verdict" data-texte="DR">${dr}</div>`,
  'issue-phrase': glose({ texte: phrase, cle: 'phrase d\'issue' }),
});

/** Une conséquence d'un jet : son pictogramme dessiné (`null` : sans), son nom, sa valeur, son ton (`gain`, `perte`),
 *  la bulle de son survol ouverte, ses attributs, ce que son survol dit compris (`attrs`). */
export interface Consequence { icone: string | null; nom: string; valeur: string; ton: string; bulle: string; attrs?: string }
/** Les conséquences d'un jet, une pièce chacune, de la couleur de son ton : son pictogramme et sa valeur ; sans
 *  pictogramme, son nom écrit, la pièce marquée `data-sans-icone`. */
export const consequences = (liste: readonly Consequence[]): string =>
  `<div class="consequences" data-primitive="consequences">${liste.map(({ icone, nom: nomme, valeur, ton, bulle, attrs }) => `<span class="consequence ${ton}"${icone ? '' : ' data-sans-icone'}${attrs ? ` ${attrs}` : ''}>${icone ?? `<span class="nom">${nomme}</span>`}${valeur ? `<b>${valeur}</b>` : ''}${bulle}</span>`).join('')}</div>`;

/** Un héros qui peut porter un Test : son portrait, s'il le porte, les attributs du geste qui l'y désigne. */
export interface Testeur { portrait: string; choisi: boolean; attrs?: string }
/** Au bout des gestes, sous leur `rubrique` : les héros qui peuvent porter le Test, ceux qui le portent désignés. */
export const testeurs = (rubrique: string, heros: readonly Testeur[]): string =>
  `<div class="testeurs" data-primitive="testeurs"><span class="rubrique">${rubrique}</span>${heros.map((h) => `<div class="t${h.choisi ? ' choisi' : ''}"${h.attrs ? ` ${h.attrs}` : ''}>${h.portrait}</div>`).join('')}</div>`;

/** Ce que tiennent les places du réglage (`PLACES_DU_REGLAGE`) : ses cartes, deux par rang ou trois au tiers d'un seul,
 *  et ses lignes. */
const CARTES_DU_REGLAGE = 4, CARTES_PAR_RANG = 2, CARTES_AU_TIERS = 3, LIGNES_DU_REGLAGE = 3;
/** Les `cartes` d'un réglage et les pièces de chacune de ses `lignes`, réparties sans que deux places se croisent : sous
 *  des cartes, une pièce par ligne, à la sienne si elle est seule, sinon dans leur ordre sur les lignes que les cartes
 *  laissent libres ; ce qui n'a pas de place se replie (`replies`). */
export function repartirLeReglage(cartes: readonly string[], lignes: readonly (readonly string[])[]): { cartes: readonly string[]; lignes: readonly string[]; replies: readonly string[] } {
  if (!cartes.length) return { cartes, lignes: lignes.map((l) => l.join('')), replies: [] };
  const prises = cartes.length > CARTES_AU_TIERS ? 2 : 1, libres = LIGNES_DU_REGLAGE - prises;
  const pieces = lignes.flat(), aLaSienne = pieces.length === 1 ? Math.max(0, lignes.findIndex((l) => l.length) - prises) : 0;
  return {
    cartes: cartes.slice(0, CARTES_DU_REGLAGE),
    lignes: [...Array<string>(prises + aLaSienne).fill(''), ...pieces.slice(0, libres)],
    replies: [...pieces.slice(libres), ...cartes.slice(CARTES_DU_REGLAGE)],
  };
}

/** Les réglages d'un jet avant le dé, au centre : le cadre du centre et ses places (`PLACES_DU_REGLAGE`), les mêmes
 *  quelle que soit la situation : sur quoi il porte (`sous`) ; la sorte du Test et sa difficulté (`mot`), suivies de ses `notes` ; la `figure` ;
 *  les `lignes` de réglage, une par place, à côté de la figure ou, sans elle, pleines ; les `cartes` de choix ou
 *  d'enjeu, trois au tiers d'un rang quand la deuxième ligne tient le leur ; le `cumul` d'un Test étendu ; la `phrase`. Une nature absente laisse sa place vide. Le contenu de chaque
 *  place de la fenêtre. */
export const reglage = ({ sous, mot, notes = '', figure = '', lignes = [], cartes = [], cumul = '', phrase = '' }: { sous: string; mot: string; notes?: string; figure?: string; lignes?: readonly string[]; cartes?: readonly string[]; cumul?: string; phrase?: string }): AuxPlaces => ({
  centre: '<div id="verdict" class="grille" data-primitive="reglage"></div>',
  'reglage-sous': sousTitre({ texte: sous, cle: 'sous-titre' }),
  'reglage-mot': notes ? `<div class="notes">${nom({ texte: mot, taille: 'petit', cle: 'sorte' })}${notes}</div>` : nom({ texte: mot, taille: 'petit', cle: 'sorte' }),
  'reglage-figure': figure,
  ...Object.fromEntries(lignes.map((l, k) => [`reglage-${figure ? 'ligne' : 'pleine'}-${k + 1}`, l])),
  ...Object.fromEntries(cartes.map((c, k) => [`reglage-${cartes.length > CARTES_PAR_RANG && lignes[1] ? 'tiers' : 'carte'}-${k + 1}`, c])),
  'reglage-cumul': cumul,
  'reglage-phrase': phrase && glose({ texte: phrase, cle: 'phrase' }),
});

/** Un choix exclusif court : ses `plaques`, une par option, côte à côte. */
export const options = (plaques: readonly string[]): string => `<div class="options" data-primitive="options">${plaques.join('')}</div>`;

/** Une option qui s'allume ou s'éteint, sous son `libelle` ; `attrs` : ceux du geste qui la bascule. */
export const bascule = (libelle: string, allumee = false, attrs = ''): string =>
  `<div class="bascule${allumee ? ' allumee' : ''}"${attrs ? ` ${attrs}` : ''} data-primitive="bascule"><i class="fer"><b class="laiton"></b></i><span class="rubrique">${libelle}</span></div>`;

/** Les localisations du corps, dans l'ordre de leurs zones. */
export const LOCALISATIONS = ['tete', 'corps', 'brasD', 'brasG', 'jambeD', 'jambeG'] as const;
export type Localisation = typeof LOCALISATIONS[number];
/** Le tracé de chaque zone de la silhouette, au cadre 60 × 100. */
const ZONES: Record<Localisation, string> = {
  tete: '<circle cx="30" cy="11" r="9"/>',
  corps: '<path d="M19.500,23H40.500L39,56H21Z"/>',
  brasD: '<path d="M17,23.500L9,28L5,56L11.500,57.500L15,37L18,31Z"/>',
  brasG: '<path d="M43,23.500L51,28L55,56L48.500,57.500L45,37L42,31Z"/>',
  jambeD: '<path d="M21,58.500H29.200L28,97H20.500Z"/>',
  jambeG: '<path d="M39,58.500H30.800L32,97H39.500Z"/>',
};
/** La silhouette des localisations, haute de `hauteur` : une zone par localisation, dans son état (`etats` : `choisie`,
 *  `touchee`, libre sans état) ; `attrs` : ceux d'une zone qui se joue. */
export const silhouette = (hauteur: number, etats: Partial<Record<Localisation, string>> = {}, attrs: Partial<Record<Localisation, string>> = {}): string =>
  `<svg class="silhouette" data-primitive="silhouette" width="${hauteur * 0.6}" height="${hauteur}" viewBox="0 0 60 100">${LOCALISATIONS.map((z) => `<g class="zone ${etats[z] ?? ''}"${attrs[z] ? ` ${attrs[z]}` : ''}>${ZONES[z]}</g>`).join('')}</svg>`;
