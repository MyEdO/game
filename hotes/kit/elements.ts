/**
 * LES ÉLÉMENTS DE LA VUE DANS LE KIT (#5205, #5236) : le renderer web des éléments communs aux hôtes (`Element`,
 * `src/hote/elements.ts`), chaque type dans les primitives du kit. Aucun libellé : chaque texte vient de l'élément. Un
 * élément qui se joue porte son `Jeu` en JSON (`data-jeu`),  un formulaire se lit à
 * l'instant où il se joue (`jeuDuClic`). Un plan cite les dessins de ses symboles, que le projet donne
 * (`MotifsDuProjet`), posés une fois. MyEdO/game#5628, MyEdO/game#5652
 */
import type { Appel, Bouton, Choix, Curseur, Element, Entite, Formulaire, Jet, Jeu, Ligne, Plan, Puce, Saisie, Ton } from '../../src/hote/elements';
import { carte, rang } from './figures';
import { apercuDe, esc, jauge, picto, plaque, type DessinDIcone, type portrait as portraitDuKit } from './kit';
import { auxSeparateurs, mention, separateur, type GenreDeChose } from './listes';
import { d10, sceau, suivreLaPrise, type Reserve } from './marques';
import { defile, tournerLaPage, type LecteurDeTable } from './pages';
import {
  champ,
  listeAChoisir,
  segments,
  installerLesListesAChoisir,
} from './saisies';
import { etiquette, glose, ligne, nom, rubrique } from './textes';
import { sensDuJet } from './jet';

/** Les dessins des symboles que le projet donne : le cadre de chaque dessin et chaque dessin par sa clé `<motif>/<n>`
 *  (`CADRE_DES_MOTIFS`, `DESSINS_DES_MOTIFS`). */
export interface MotifsDuProjet { largeur: number; hauteur: number; dessins: Readonly<Record<string, string>> }

/** Le `<use>` du dessin d'id `id`, large de `l` au cadre des motifs `motifs`, centré sur `x`, `y`, retourné autour de
 *  son axe en `miroir`. */
export const poseDuSymbole = (id: string, motifs: MotifsDuProjet, x: number, y: number, l: number, miroir = false): string => {
  const h = (l * motifs.hauteur) / motifs.largeur;
  return `<use class="symbole" href="#${esc(id)}" x="${x - l / 2}" y="${y - h / 2}" width="${l}" height="${h}"${miroir ? ` transform="matrix(-1 0 0 1 ${2 * x} 0)"` : ''}/>`;
};

/** La pointe d'une flèche qui finit en `x`, `y` dans le sens unitaire (`ux`, `uy`) : un triangle d'aile `f`, long de
 *  1,6 aile. */
export const pointeDeFleche = (x: number, y: number, ux: number, uy: number, f: number): string =>
  `M${x} ${y}L${x - ux * f * 1.6 - uy * f} ${y - uy * f * 1.6 + ux * f}L${x - ux * f * 1.6 + uy * f} ${y - uy * f * 1.6 - ux * f}Z`;

/** La sortie d'un plan large de `l`, sa pointe (`pointeDeFleche`) sur le point `x`, `y` du bord, son trait vers
 *  l'intérieur, contre le sens unitaire `sens` (`LieuDuPlan.sortie`). MyEdO/game#7024 */
export const flecheDeSortie = (x: number, y: number, sens: { dx: number; dy: number }, l: number): string =>
  `<g class="sortie"><line x1="${x - sens.dx * l}" y1="${y - sens.dy * l}" x2="${x}" y2="${y}"/><path d="${pointeDeFleche(x, y, sens.dx, sens.dy, l / 4)}"/></g>`;

/** L'id de chaque dessin que citent les clés `cles` (`<motif>/<n>`), posé une fois : `<prefixe>motif-<rang>`. */
export const refDesMotifs = (cles: readonly string[], prefixe: string): ReadonlyMap<string, string> =>
  new Map([...new Set(cles)].map((cle, n) => [cle, `${prefixe}motif-${n}`]));

/** Le `<symbol>` de chaque dessin de `ref` (sa clé `<motif>/<n>` vers son id), au cadre des motifs `motifs`. */
export const symbolesDesMotifs = (ref: ReadonlyMap<string, string>, motifs: MotifsDuProjet): string =>
  [...ref].map(([cle, id]) => `<symbol id="${esc(id)}" viewBox="0 0 ${motifs.largeur} ${motifs.hauteur}">${motifs.dessins[cle]}</symbol>`).join('');

/** Le nombre de poses du décor qu'une image tient. */
const POSES_PAR_IMAGE = 250;

/** Les poses `poses` d'un décor au cadre `L` × `H` en une image à leur emprise, chacune à la largeur `cote` d'un symbole
 *  à son échelle, son dessin posé une fois, les jetons de couleur à leur valeur dans la page : le navigateur en garde
 *  le dessin, sans un nœud par pose. */
function imageDesPoses(poses: Plan['decor']['poses'], motifs: MotifsDuProjet, L: number, H: number, cote: number): string {
  const ref = refDesMotifs(poses.map((p) => p.symbole), '');
  const demi = (p: Plan['decor']['poses'][number]) => (cote * p.echelle) / 2;
  const forme = motifs.hauteur / motifs.largeur;
  const [x, y] = [Math.min(...poses.map((p) => p.x * L - demi(p))), Math.min(...poses.map((p) => p.y * H - demi(p) * forme))];
  const [l, h] = [Math.max(...poses.map((p) => p.x * L + demi(p))) - x, Math.max(...poses.map((p) => p.y * H + demi(p) * forme)) - y];
  const jetons = getComputedStyle(document.documentElement);
  const dessin = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${x} ${y} ${l} ${h}"><defs>${symbolesDesMotifs(ref, motifs)}</defs>${poses.map((p) => poseDuSymbole(ref.get(p.symbole)!, motifs, p.x * L, p.y * H, cote * p.echelle, p.miroir)).join('')}</svg>`
    .replace(/var\((--[\w-]+)\)/g, (_, jeton: string) => jetons.getPropertyValue(jeton).trim());
  return `<image x="${x}" y="${y}" width="${l}" height="${h}" href="data:image/svg+xml,${encodeURIComponent(dessin)}"/>`;
}

/** Le groupe du décor `decor` d'un plan au cadre `L` × `H` : ses fragments tels quels, puis ses poses dans leur ordre,
 *  à la largeur `cote` d'un symbole, en images de `POSES_PAR_IMAGE` (`imageDesPoses`). */
export const groupeDuDecor = (decor: Plan['decor'], motifs: MotifsDuProjet, L: number, H: number, cote: number): string => {
  const images: string[] = [];
  for (let n = 0; n < decor.poses.length; n += POSES_PAR_IMAGE) images.push(imageDesPoses(decor.poses.slice(n, n + POSES_PAR_IMAGE), motifs, L, H, cote));
  return `<g class="decor">${decor.fragments.join('')}${images.join('')}</g>`;
};

/** Les éléments que prend une place de zones `zones` : ceux de sa `zone`, de ses `ids` s'il en nomme, un id fini par `/`
 *  nommant chaque id qui commence par lui, le seul de rang `rang` parmi eux s'il en a un. */
export const elementsDeLaPlace = <Z extends string>(p: { zone: Z; ids?: readonly string[]; rang?: number }, zones: Partial<Record<Z, readonly Element[]>>): readonly Element[] => {
  const retenus = (zones[p.zone] ?? []).filter((e) => !p.ids || p.ids.some((i) => e.id === i || (i.endsWith('/') && e.id.startsWith(i))));
  return p.rang === undefined ? retenus : retenus.slice(p.rang, p.rang + 1);
};

/** Les dessins que l'hôte tient, par id : le tracé d'une icône (`picto`), le `<svg>` d'un fond, celui d'un paysage de
 *  ses couches, le portrait d'un combattant (à la taille `menu` dans une liste, `petit` en vignette, `moyen` sur une carte de choix, `grand` au rang de l'actif, `maitre` en tête de la barre, `affiche` en tête d'une fiche, aux tailles de `portrait` ; `choisi`, celui qui a la main ou dont la fiche est lue), sa `figurine` en pied, tournée vers la droite ou `versLaGauche`, les symboles des plans (`MotifsDuProjet`), les emblèmes de la garde-robe
 *  et le cadre de leur décor ; `objet` : la peinture en couleurs d'une icône ou du dessin d'un sort, `arme` : celle de l'arme que tient un combattant, absentes quand rien ne les peint ; `table` : ce qui lit en table un bloc de la prose d'un livre. */
export interface DessinsDeLHote {
  icone: (id: string) => DessinDIcone;
  fond: (id: string) => string;
  paysage: (couches: readonly string[]) => string;
  portrait: (combattant: string, taille?: NonNullable<Parameters<typeof portraitDuKit>[2]>['taille'], choisi?: boolean) => string;
  figurine?: (combattant: string, versLaGauche?: boolean) => string;
  objet?: (id: string) => string | undefined;
  arme?: (combattant: string) => string | undefined;
  pnj?: (role: RoleDuDecor, enPied?: boolean) => string;
  motifs: MotifsDuProjet & { emblemes?: Readonly<Record<string, string>> };
  decor: { largeur: number; hauteur: number };
  table?: LecteurDeTable;
}

/** La teinte du kit d'un ton. */
export const TEINTE: Record<Ton, '' | 'or' | 'cire' | 'fer'> = { neutre: '', reussite: 'or', echec: 'cire', alerte: 'cire', ferme: 'fer' };

/** Les attributs qui désignent un élément : son type, son id, son ton, et son détail en bulle. */
export const designe = (type: string, id: string, ton: Ton | null = null, detail: string | null = null) =>
  `data-element="${esc(type)}" data-id="${esc(id)}"${ton ? ` data-ton="${ton}"` : ''}${detail ? ` data-bulle="${esc(detail)}"` : ''}`;

/** Les attributs d'un geste : son jeu en JSON. */
export const joue = (jeu: Jeu) => `data-jeu="${esc(JSON.stringify(jeu))}"`;

/** L'élément de type `type` et d'id `id` parmi `els`. */
export const elementDe = <T extends Element['type']>(els: readonly Element[], type: T, id: string): (Element & { type: T }) | undefined =>
  els.find((e): e is Element & { type: T } => e.type === type && e.id === id);

/** Les attributs du bouton `b` sur la pièce du kit qui le porte : son id, son jeu (`jeuDuClic`), aucun s'il est refusé, et
 *  son aperçu. MyEdO/game#7525 */
export const gesteDuBouton = (b: Bouton) => `${designe('bouton', b.id)} ${b.refus === null ? joue(b.jeu) : 'aria-disabled="true"'}${apercuDe(b.apercu)}`;
/** Le texte de la ligne `l`, ce qu'elle nomme au survol ; ses points médians en séparateurs. */
export const texteSurvole = (l: Ligne): string => (l.apercu ? `<span${apercuDe(l.apercu)}>${auxSeparateurs(l.texte)}</span>` : auxSeparateurs(l.texte));
/** Les attributs du bouton `b` (`gesteDuBouton`) et son refus en bulle. */
export const gesteOuRefus = (b: Bouton) => `${gesteDuBouton(b)}${b.refus ? ` data-bulle="${esc(b.refus)}"` : ''}`;
/** Les attributs de l'élément `e` qui se presse sans jouer : désigné (`designe`), l'hôte le tient pressé (`pressee`) et
 *  le rend au gabarit, qui ouvre son détail. */
export const presse = (e: Element, pressee: boolean) => `${designe(e.type, e.id)} data-a="presse" aria-pressed="${pressee}"`;
/** Les attributs de la puce `p` sur la pièce du kit qui la porte : son id, son ton, son jeu quand elle en a un et son
 *  aperçu. */
export const gesteDeLaPuce = (p: Puce) => `${designe('puce', p.id, p.ton)}${p.jeu ? ` ${joue(p.jeu)}` : ''}${apercuDe(p.apercu)}`;

/** Le genre de la chose de règle que nomme un id d'élément (`talent/3`, `etat/a-terre`, `qualite/0`), par ce qui
 *  précède sa barre. */
const GENRES: Record<string, GenreDeChose> = {
  talent: 'talent', competence: 'competence', trait: 'trait', qualite: 'trait', rune: 'trait', soupcon: 'trait', sort: 'sort', objet: 'objet', etat: 'etat', augmentation: 'caracteristique', attribut: 'caracteristique',
};
export const genreDe = (id: string): GenreDeChose | undefined => (id.includes('/') ? GENRES[id.split('/')[0]] : undefined);
/** La mention (`mention`) de la chose de règle que nomme la puce `p` : son libellé, sa valeur en rang, au sang ce qui
 *  dessert (ton d'alerte ou d'échec), choisie quand son détail est montré (ton `reussite`), son geste et son aperçu. */
export const mentionDe = (p: Puce, genre: GenreDeChose) =>
  mention({ genre, nom: esc(p.libelle), rang: p.valeur === null ? null : esc(p.valeur), malus: p.ton === 'alerte' || p.ton === 'echec', choisie: p.ton === 'reussite', attrs: gesteDeLaPuce(p).trim() });

/** Les jetons de réserve des puces `jetons` (`reserves` du kit) : chacun sa valeur, son pictogramme, son nom, la puce
 *  qu'il montre (`designe`). */
export const jetonsDesReserves = (jetons: readonly Puce[], d: DessinsDeLHote): Reserve[] =>
  jetons.map((p) => ({ valeur: Number(p.valeur), icone: p.icone ? picto(d.icone(p.icone), 20, '', 1.8) : '', nom: esc(p.libelle), attrs: designe('puce', p.id) }));

/** Le geste local à une page, sans commande du noyau à sérialiser. */
export type GesteDePage = Pick<Bouton, 'id' | 'libelle' | 'refus' | 'icone'>;

/** Le bouton joue une commande de l'hôte ou signale un geste local à la page ; pressé (la valeur tenue d'un choix), il le
 *  dit (`aria-pressed`, la tenue armée de `plaques.css`). */
export function bouton(b: Bouton | GesteDePage, d: DessinsDeLHote, taille: 'petite' | 'moyenne' | 'appel' | 'geste' = 'moyenne'): string {
  const jeu = 'jeu' in b ? b : null;
  const attrs = jeu ? `${gesteDuBouton(jeu)} aria-pressed="${jeu.presse}"` : `data-geste="${esc(b.id)}"`;
  return plaque(esc(b.libelle), attrs, {
    armee: jeu ? jeu.focus : taille === 'appel', fermee: b.refus !== null, titre: esc(b.refus ?? jeu?.detail ?? ''),
    icone: jeu?.icone ? d.icone(jeu.icone) : undefined, taille,
  });
}

/** Un choix : son libellé, puis chacune de ses valeurs en plaque ; une liste défile. */
const choix = (c: Choix, d: DessinsDeLHote) => {
  const valeurs = c.valeurs.map((v) => bouton(v, d, 'petite')).join('');
  return `<div ${designe(c.type, c.id, c.ton)}>${rubrique({ texte: `${c.icone ? picto(d.icone(c.icone), 15) : ''}${esc(c.libelle)}` })}${c.type === 'liste' ? defile(valeurs) : valeurs}${c.refus ? glose({ texte: esc(c.refus), variante: 'avertissement' }) : ''}</div>`;
};

/** Le choix `c` en liste à choisir (`listeAChoisir`), sous son `libelle`, chaque valeur son jeu, au détail sous son nom, la
 *  pressée cochée ; `attente`, ce que dit la liste sans pressée. */
export const choixDeroule = (c: Choix, d: DessinsDeLHote, o: { libelle?: string; attente?: string } = {}) => listeAChoisir(
  { entrees: c.valeurs.map((v) => ({ cle: v.id, nom: v.libelle, ...(v.detail ? { precision: v.detail } : {}), attrs: gesteDuBouton(v) })) },
  c.valeurs.find((v) => v.presse)?.id ?? '', '', { coche: d.icone('interface/fait'), ...o },
);

/** La place d'une saisie, qui dit son type, son argument et s'il est optionnel, autour de son `corps` ; une saisie à
 *  choix requise, ce qui ferme son formulaire tant qu'elle attend sa valeur (`data-attente`, dans `valeurs`). */
export const saisieALaPlace = (s: Saisie, corps: string, valeurs = '') =>
  `<div ${designe(s.type, s.id)} data-saisie="${s.type}" data-nom="${esc(s.nom)}" data-optionnel="${s.optionnel}"${valeurs}>${corps}</div>`;

/** Une saisie à sa place, par son type. */
export function saisie(s: Saisie): string {
  const place = (corps: string, valeurs = '') => saisieALaPlace(s, corps, valeurs);
  switch (s.type) {
    case 'fixe': return place('', ` data-valeur="${esc(JSON.stringify(s.valeur))}"`);
    case 'saisieChoix': return place(
      `${rubrique({ texte: esc(s.libelle) })}${segments(s.valeurs.map((v, i) => [String(i), esc(v.libelle), v.refus, v.detail] as const), String(s.valeurs.findIndex((v) => v.presse)), 'data-a="valeur"')}`,
      ` data-valeurs="${esc(JSON.stringify(s.valeurs.map((v) => v.valeur)))}"${s.optionnel ? '' : ` data-attente="${esc(s.attente)}"`}`,
    );
    case 'saisieNombre': return place(champ(esc(s.libelle), `min="${s.min}" max="${s.max}" step="${s.pas}"`, { valeur: String(s.valeur), nature: 'nombre' }));
    case 'saisieTexte':
    case 'saisieJson': return place(champ(esc(s.libelle), '', { valeur: s.valeur }));
    case 'saisieMultiligne': return place(champ(esc(s.libelle), '', { valeur: s.valeur, nature: 'lignes' }));
    case 'saisieObjet': return place(`${s.champs.length === 1 && 'libelle' in s.champs[0] && s.champs[0].libelle === s.libelle ? '' : rubrique({ texte: esc(s.libelle) })}${s.champs.map(saisie).join('')}`);
  }
}

/** L'attente de la première saisie à choix requise de `champs`, à toute profondeur, dont aucune valeur n'est pressée. */
export const attenteDes = (champs: readonly Saisie[]): string | undefined => {
  for (const s of champs) {
    if (s.type === 'saisieChoix' && !s.optionnel && !s.valeurs.some((v) => v.presse)) return s.attente;
    if (s.type === 'saisieObjet') {
      const a = attenteDes(s.champs);
      if (a !== undefined) return a;
    }
  }
  return undefined;
};

/** La plaque qui joue le formulaire `f`, fermée par son refus, ou, sans refus, par l'attente d'une saisie à choix requise
 *  (`data-attente`, que `ouvrirSelonLesSaisies` relit). */
export const plaqueDuFormulaire = (f: Formulaire, { armee = false, icone }: { armee?: boolean; icone?: DessinDIcone } = {}): string => {
  const raison = f.refus ?? attenteDes(f.champs);
  return plaque(esc(f.libelle), `data-a="formulaire"${f.refus === null ? ' data-attente' : ''}`, { armee, fermee: raison !== undefined, titre: esc(raison ?? ''), ...(icone ? { icone } : {}) });
};
/** Un formulaire : ses saisies dans l'ordre des arguments de son verbe, puis la plaque qui le joue. */
const formulaire = (f: Formulaire) =>
  `<form ${designe('formulaire', f.id)} data-verbe="${esc(f.verbe)}">${f.champs.map(saisie).join('')}${plaqueDuFormulaire(f, { armee: f.focus || f.principal })}${f.refus ? glose({ texte: esc(f.refus), variante: 'avertissement' }) : ''}</form>`;

/** Un curseur : son libellé et le nombre réglé, son verbe et ses arguments posés sur sa place. */
const curseur = (c: Curseur) =>
  `<div ${designe('curseur', c.id, c.ton, c.refus)} data-curseur="${esc(JSON.stringify({ type: c.verbe, args: c.arguments }))}">${champ(esc(c.libelle), `min="${c.min}" max="${c.max}" step="${c.pas}"${c.refus ? ' disabled' : ''}`, { valeur: String(c.valeur), nature: 'nombre' })}</div>`;

/** Les deux d10 du d100 `resultat`, la dizaine puis l'unité. */
export const facesDuD100 = (resultat: string | null): string[] => {
  const n = Number(resultat) % 100;
  return resultat === null ? ['', ''] : [String(n - (n % 10)), String(n % 10)];
};

/** Ce que le jet `j` éprouve, en clair : le poste que tient le héros, puis son Test, dits une fois s'ils portent le même nom. */
export const eprouve = (j: Pick<Jet, 'poste' | 'libelle'>): string[] => [...new Set([j.poste?.nom, j.libelle])].filter((t): t is string => !!t);

/** Le nom de qui jette le jet `j`, un personnage ou ce qui n'en est pas un (`Jet.porteur`) ; vide quand rien ne le dit. */
export const quiJette = (j: Pick<Jet, 'qui' | 'porteur'>): string => j.qui ?? j.porteur ?? '';

/** Le seuil du jet `j` : survolé, il montre ce qui pèse sur le jet, une influence par ligne. */
export const seuilDuJet = (j: Pick<Jet, 'cible' | 'modificateurs'>): string => (j.modificateurs.length
  ? `<span tabindex="0" data-bulle="${esc(j.modificateurs.map((m) => [m.libelle, m.valeur].filter(Boolean).join(' ')).join('\n'))}">${esc(j.cible ?? '')}</span>`
  : esc(j.cible ?? ''));

/** À gauche le premier testeur, à droite son opposant. Le dé masqué, les tables et les dés autres que
 *  le d100 gardent la lecture que sert la projection. */
export function campDuJet(j: Jet, d: DessinsDeLHote): string {
  const de = j.resultat;
  const deNumerique = de !== null && /^(?:\d{1,2}|100)$/.test(de);
  const sens = sensDuJet(j);
  const resultat = de === null && (j.cible !== null || j.id === 'defense')
    ? d10('') + d10('') + sceau('', 'moyen', { etat: 'vide' })
    : deNumerique && j.cible !== null
    ? facesDuD100(de).map((f) => d10(f)).join('') + sceau(esc(de), 'moyen', { etat: sens === 'echec' ? '' : sens })
    : deNumerique ? d10(de) : esc(de ?? '');
  const qui = quiJette(j) ? nom({ texte: esc(quiJette(j)), taille: 'petit' }) : '';
  return `<div class="camp-du-jet" data-element="jet" data-id="${esc(j.id)}" data-ton="${esc(j.ton)}"${j.detail ? ` data-bulle="${esc(j.detail)}"` : ''}>
    ${j.combattant ? d.portrait(j.combattant) : ''}
    <div class="lecture-du-jet"${apercuDe(j.apercu)}>${qui}${rubrique({ texte: esc(j.libelle) })}
      <div class="des-du-jet chiffres">${j.cible ? `<span class="seuil-du-jet">${seuilDuJet(j)}</span>` : ''}${resultat}</div></div>
    <div class="issue-du-jet">${esc([j.verdict === j.resultat ? null : j.verdict, j.dr].filter(Boolean).join(' · '))}</div>
  </div>`;
}

/** Le lieu que désigne le point `id` parmi `points` : celui où mène sa sortie (`LieuDuPlan.sortie`), sinon lui-même ;
 *  deux sorties vers le même lieu, l'une par piste, l'autre par mer, le désignent toutes deux. Le pendant au kit de
 *  `lieuDuNoeud` (`src/noyau/carteEnVue.ts`), que les `COUCHES` lui interdisent d'importer. MyEdO/game#7300 */
export const lieuDesigne = (points: readonly { id: string; sortie?: { lieu: string } }[], id: string): string =>
  points.find((p) => p.id === id)?.sortie?.lieu ?? id;

/** Les sommets `points` d'une ligne brisée, en fractions d'un cadre large de `L` et haut de `H`, en attribut `points`
 *  d'un `<polyline>`. MyEdO/game#7300 */
export const pointsAuCadre = (points: readonly { x: number; y: number }[], L: number, H: number): string =>
  points.map((q) => `${q.x * L},${q.y * H}`).join(' ');

/** Le dessin d'un plan : son décor, ses traits (chacun en ligne brisée par sa `trace`) et ses points dans le cadre de son décor,
 *  l'esquisse et le surlignage de l'éditeur. */
export function dessinDuPlan(p: Plan, d: DessinsDeLHote): string {
  const { largeur: L, hauteur: H } = d.decor;
  const { motifs } = d;
  const cote = p.symbole * L;
  const ref = refDesMotifs(p.points.flatMap((x) => (x.symbole ? [x.symbole] : [])), `${p.id}/`);
  const point = new Map(p.points.map((x) => [x.id, [x.x * L, x.y * H] as const]));
  const traits = p.traits.map((t) => `<polyline data-id="${esc(t.id)}" data-ton="${t.ton}"${t.voie ? ` data-voie="${t.voie}"` : ''} fill="none" points="${pointsAuCadre(t.trace, L, H)}"/>`);
  const points = p.points.map((x) => {
    const [px, py] = point.get(x.id)!;
    return `<g data-id="${esc(x.id)}" data-ton="${x.ton}"><title>${esc(x.nom)}</title>${x.symbole ? poseDuSymbole(ref.get(x.symbole)!, motifs, px, py, cote) : x.sortie ? flecheDeSortie(px, py, x.sortie, cote) : `<circle cx="${px}" cy="${py}" r="${cote / 4}"/>`}<text x="${px}" y="${py + cote}">${esc(x.nom)}</text></g>`;
  });
  const esquisse = p.esquisse ? `<polyline data-esquisse="${p.esquisse.outil}" points="${pointsAuCadre(p.esquisse.points, L, H)}"/>` : '';
  return `<svg viewBox="0 0 ${L} ${H}" role="img">`
    + `<defs>${symbolesDesMotifs(ref, motifs)}</defs>${groupeDuDecor(p.decor, motifs, L, H, cote)}`
    + `<g>${traits.join('')}</g><g>${points.join('')}</g>${esquisse}${p.surligne ?? ''}</svg>`;
}
/** Un plan (`dessinDuPlan`), puis, dessous, les éléments de chaque point. */
function plan(p: Plan, d: DessinsDeLHote): string {
  const sous = p.points.filter((x) => x.elements.length).map((x) => `<div ${designe('point', x.id, x.ton)}>${nom({ texte: esc(x.nom), taille: 'petit' })}${dessinerLesElements(x.elements, d)}</div>`);
  return `<div ${designe('plan', p.id)}>${dessinDuPlan(p, d)}${sous.join('')}</div>`;
}

/** La légende du plan de l'éditeur : le titre de la carte et la distance de ses routes. MyEdO/game#6789 */
export interface Legende {
  titre?: string;
  routes?: readonly { id: string; km: number; from?: { id: string }; mer?: boolean }[];
}

/** La rose du plan de travail. */
export const ROSE = `<svg class="rose-des-vents" viewBox="-45 -66 90 112" aria-hidden="true">
  <g fill="none" stroke="var(--encre-2)" stroke-width="1.5">
    <circle r="34"/><path d="M0,-44L9,0L0,44L-9,0zM-44,0L0,-9L44,0L0,9z" fill="var(--parchemin-clair)"/>
    <path d="M0,-44L9,0H-9z" fill="var(--sepia)"/>
  </g><text y="-54" text-anchor="middle" font-family="Fell SC" font-size="14" fill="var(--sepia)">N</text>
</svg>`;

/** Les cartouches se placent dans le repère du décor, à l'écart des lieux et des noms déjà posés ; celui de la distance
 *  d'une route, au milieu du tronçon médian de sa `trace`, fléché de son premier sommet vers son dernier. MyEdO/game#7300 */
export function annoterLePlan(svg: SVGSVGElement, plan: Plan, routes: Legende['routes'], { largeur, hauteur }: DessinsDeLHote['decor']) {
  const lieux = plan.points.map((p) => ({ ...p, x: p.x * largeur, y: p.y * hauteur }));
  const pris = lieux.map(({ x, y }) => ({ x, y, l: 4, h: 4 }));
  const placer = (l: number, h: number, essais: [number, number][]) => {
    const places = essais.map(([x, y]) => ({
      x: Math.max(l / 2, Math.min(largeur - l / 2, x)),
      y: Math.max(h / 2, Math.min(hauteur - h / 2, y)), l, h,
    }));
    const libre = places.find((p) => !pris.some((q) =>
      2 * Math.abs(p.x - q.x) < l + q.l || 2 * Math.abs(p.y - q.y) < h + q.h));
    const place = libre ?? places[0];
    pris.push(place);
    return place;
  };
  const boite = (x: number, y: number, l: number, h: number) =>
    `<rect class="cartouche-du-plan" x="${x - l / 2}" y="${y - h / 2}" width="${l}" height="${h}" rx=".2"/>`;
  const marques = svg.querySelectorAll<SVGGElement>('g > g[data-id][data-ton]');
  lieux.forEach(({ x, y, ton, nom, bandeau, symbole }, i) => {
    if (!nom) return;
    const marque = marques[i];
    const choix = ton === 'alerte';
    const halo = choix ? `<circle class="halo-du-lieu" cx="${x}" cy="${y}" r="2.3"/>` : '';
    marque.insertAdjacentHTML('afterbegin', `${halo}<circle class="sceau-du-lieu" cx="${x}" cy="${y}" r="1.7"/>`);
    if (symbole) marque.querySelector('use')?.setAttribute('transform', `translate(${x} ${y}) scale(.65) translate(${-x} ${-y})`);
    else {
      const repere = marque.querySelector('circle:not([class])');
      repere?.insertAdjacentHTML('beforebegin', `<path class="poteau-du-lieu" transform="translate(${x} ${y})" d="M0 .95v-2M0 -.9h1.1l.3 .3-.3 .3H0"/>`);
      repere?.remove();
    }
    const texte = marque.querySelector('text')!;
    const l = Math.min(36, nom.length * .95 + 2.8);
    const gauche: [number, number] = [x - l / 2 - 2.6, y];
    const dessus: [number, number] = [x, y - 4.2];
    const dessous: [number, number] = [x, y + 4.2];
    const p = placer(l, 2.6, [bandeau ? dessus : choix ? dessous : gauche, gauche, dessus, dessous, [x + l / 2 + 2.6, y]]);
    texte.insertAdjacentHTML('beforebegin', boite(p.x, p.y, l, p.h));
    texte.setAttribute('x', String(p.x));
    texte.setAttribute('y', String(p.y + .5));
    if (nom.length > 34) {
      texte.setAttribute('textLength', String(l - 1));
      texte.setAttribute('lengthAdjust', 'spacingAndGlyphs');
    }
  });
  const distances = new Map(routes?.map((r) => [r.id, r]));
  const lignes = svg.querySelectorAll<SVGPolylineElement>('polyline[data-id][data-ton]');
  plan.traits.forEach(({ id, de, trace }, i) => {
    const r = distances.get(id);
    if (!r) return;
    const [a, b] = [trace[0], trace[trace.length - 1]].map((q) => ({ x: q.x * largeur, y: q.y * hauteur }));
    const m = Math.floor((trace.length - 1) / 2);
    const x = ((trace[m].x + trace[m + 1].x) / 2) * largeur, y = ((trace[m].y + trace[m + 1].y) / 2) * hauteur;
    const sens = r.from ? (r.from.id === lieuDesigne(plan.points, de) ? 1 : -1) : 0;
    const fleche = !sens ? '' : (b.x - a.x) * sens >= 0 ? ' →' : ' ←';
    const nom = `${r.km} ${r.mer ? 'milles' : 'km'}${fleche}`;
    const l = nom.length * .78 + 2;
    const p = placer(l, 2.2, [[x + 2.6, y + 1.8], [x, y - 2], [x, y + 2], [x - 3, y - 2]]);
    lignes[i].parentElement!.insertAdjacentHTML('beforeend', `<g class="distance-du-plan">${boite(p.x, p.y, l, p.h)}<text x="${p.x}" y="${p.y + .42}">${esc(nom)}</text></g>`);
  });
}

/** Un élément dans les primitives du kit. */
function element(e: Element, d: DessinsDeLHote): string {
  switch (e.type) {
    case 'ligne':
      if (e.enjeu) return `<span ${designe('ligne', e.id, e.ton, e.detail)} data-enjeu>${etiquette({ texte: esc(e.texte), teinte: TEINTE[e.ton] })}</span>`;
      if (e.prix) return `<div ${designe('ligne', e.id, e.ton, e.detail)}>${glose({ texte: `${esc(e.libellePrix ?? '')} <del>${esc(e.prix.de)}</del> → <strong>${esc(e.prix.vers)}</strong>` })}</div>`;
      return `<div ${designe('ligne', e.id, e.ton, e.detail)}${apercuDe(e.apercu)}>${glose({ texte: esc(e.texte), variante: e.ton === 'echec' || e.ton === 'alerte' ? 'avertissement' : 'courante' })}</div>`;
    case 'puce': return genreDe(e.id) ? mentionDe(e, genreDe(e.id)!) : e.jeu
      ? plaque(esc(e.libelle), gesteDeLaPuce(e), { taille: 'petite', prix: e.valeur === null ? '' : esc(e.valeur), titre: esc(e.detail ?? '') })
      : `<span ${designe('puce', e.id, e.ton, e.detail)}${apercuDe(e.apercu)}>${etiquette({ texte: esc(e.libelle), teinte: TEINTE[e.ton], ...(e.valeur === null ? {} : { valeur: esc(e.valeur) }) })}</span>`;
    case 'jauge': return `<div ${designe('jauge', e.id, e.ton)}>${ligne({ libelle: esc(e.libelle), valeur: esc(e.texte), variante: 'mesure', format: 'nombre', dessous: jauge(e.courant / Math.max(1, e.max)) })}</div>`;
    case 'jet': return campDuJet(e, d);
    case 'entite': return `<div ${designe('entite', e.id, e.ton)}>${nom({ texte: esc(e.nom), taille: 'petit' })}${dessinerLesElements(e.elements, d)}</div>`;
    case 'plan': return plan(e, d);
    case 'portrait': return `<div ${designe('portrait', e.id)}>${d.portrait(e.combattant)}</div>`;
    case 'icone': return `<span ${designe('icone', e.id)}>${picto(d.icone(e.icone))}</span>`;
    case 'fond': return `<div ${designe('fond', e.id)}>${d.fond(e.fond)}</div>`;
    case 'paysage': return `<div ${designe('paysage', e.id)}>${d.paysage(e.paysage)}</div>`;
    case 'bouton': return bouton(e, d);
    case 'choix':
    case 'liste': return choix(e, d);
    case 'curseur': return curseur(e);
    case 'formulaire': return formulaire(e);
    case 'fixe':
    case 'saisieChoix':
    case 'saisieNombre':
    case 'saisieTexte':
    case 'saisieMultiligne':
    case 'saisieJson':
    case 'saisieObjet': return saisie(e);
  }
}

/** Les éléments `elements`, dans leur ordre. */
export const dessinerLesElements = (elements: readonly Element[], d: DessinsDeLHote): string => elements.map((e) => element(e, d)).join('');

/** Les parts de l'entité `e` : ses boutons, son portrait ou son icône, ses lignes en sous-titre (`separateur`), ses
 *  autres éléments au corps. */
function partsDeLEntite(e: Entite, d: DessinsDeLHote) {
  const portrait = e.elements.find((x) => x.type === 'portrait' || x.type === 'icone');
  return {
    boutons: e.elements.filter((x): x is Bouton => x.type === 'bouton'),
    portrait: portrait ? dessinerLesElements([portrait], d) : '',
    sous: e.elements.flatMap((x) => (x.type === 'ligne' ? [esc(x.texte)] : [])).join(separateur()),
    corps: dessinerLesElements(e.elements.filter((x) => x.type !== 'bouton' && x.type !== 'ligne' && x !== portrait), d),
  };
}

/** Ce que la carte d'un héros du groupe garde : son portrait, ses lignes, ses jauges, ses puces sans geste et le bouton
 *  qui ouvre sa fiche ; ses autres gestes et ses décisions vivent hors de sa carte, ou nulle part. MyEdO/game#6916 */
export const dansLaCarte = (e: Element) => e.type === 'portrait' || e.type === 'ligne' || e.type === 'jauge'
  || (e.type === 'puce' && !e.jeu) || (e.type === 'bouton' && 'fiche' in e.jeu);

/** Les puces `puces` sur une seule ligne : la première, puis le compte des autres, nommées au survol. */
export function pucesEnLigne(puces: readonly Puce[], d: DessinsDeLHote): string {
  if (!puces.length) return '';
  const autres = puces.slice(1);
  const compte = autres.length
    ? `<span class="autres" data-bulle="${esc(autres.map((p) => [p.libelle, p.valeur].filter(Boolean).join(' ')).join(', '))}">${etiquette({ texte: `+${autres.length}`, variante: 'compte' })}</span>` : '';
  return `<div class="puces-en-ligne">${dessinerLesElements(puces.slice(0, 1), d)}${compte}</div>`;
}

/** L'entité `e` en `carte` du kit, suivie de ses autres gestes : son premier bouton est le geste de la carte (son jeu,
 *  pressé, fermé de son refus en bulle) ; son portrait ou son icône au portrait, ses lignes en sous-titre, ses autres
 *  éléments au corps ; ses boutons suivants en plaques petites, hors de la carte. MyEdO/game#5236 */
export function carteDeLEntite(e: Entite, d: DessinsDeLHote): string {
  // Une puce interactive est elle-même un bouton. Dans le bouton de la carte, le navigateur
  // fermerait le socle prématurément. Les gestes annexes se posent à côté de la carte.
  const puces = e.elements.filter((x): x is Puce => x.type === 'puce' && x.jeu !== null);
  const elements = e.elements.filter((x) => !puces.some((p) => p === x));
  const { boutons: [principal, ...autres], portrait, sous, corps } = partsDeLEntite({ ...e, elements }, d);
  const geste = principal
    ? { attrs: gesteDuBouton(principal), armee: principal.presse, fermee: principal.refus !== null, titre: esc(principal.refus ?? principal.detail ?? '') }
    : { attrs: '' };
  return `<div ${designe('entite', e.id, e.ton)} data-entite>${carte({ nom: esc(e.nom), sous, portrait, corps, ...geste })}${autres.map((b) => bouton(b, d, 'petite')).join('')}${pucesEnLigne(puces, d)}</div>`;
}

/** L'entité `e` au `rang` du kit, une ligne compacte : son portrait ou son icône, son nom, ses lignes en sous-titre, ses
 *  autres éléments au corps, et tous ses boutons en plaques petites au bout du rang. MyEdO/game#5236 */
export function rangDeLEntite(e: Entite, d: DessinsDeLHote): string {
  const { boutons, portrait, sous, corps } = partsDeLEntite(e, d);
  return `<div ${designe('entite', e.id, e.ton)} data-entite>${rang({ portrait, nom: esc(e.nom), gothique: 'petit', sous, corps, fin: boutons.map((b) => bouton(b, d, 'petite')).join('') })}</div>`;
}

/** Les lignes du journal `lignes` dans leur zone, lues depuis la dernière (`defilerAuPied`) ; vide sans ligne. */
export const journalAuPied = (lignes: readonly Element[], d: DessinsDeLHote): string => (lignes.length
  ? `<div data-zone="journal.lignes">${defile(dessinerLesElements(lignes, d), { classe: 'au-pied', liste: true })}</div>` : '');

/** Les héros que la bande du groupe tient en rangs nommés. */
const RANGS_EN_BANDE = 4;

/** Le groupe en bande : sous son `titre`, chaque héros au `rang` du kit (son portrait à la taille d'une liste, son nom, ce
 *  qu'il est), côte à côte ; au-delà de `RANGS_EN_BANDE`, chaque portrait seul, son nom au survol ; sans personne, ce que
 *  la bande en dit (`vide`). */
export function bandeDuGroupe(heros: readonly Entite[], d: DessinsDeLHote, mots: { titre: string; vide: string }): string {
  const membre = (e: Entite) => {
    const visage = e.elements.find((x) => x.type === 'portrait');
    const portrait = visage?.type === 'portrait' ? d.portrait(visage.combattant, 'menu') : '';
    if (heros.length > RANGS_EN_BANDE) return `<div ${designe('entite', e.id, e.ton)} data-entite data-bulle="${esc(e.nom)}">${portrait}</div>`;
    return `<div ${designe('entite', e.id, e.ton)} data-entite>${rang({ portrait, nom: esc(e.nom), gothique: 'petit', sous: partsDeLEntite(e, d).sous })}</div>`;
  };
  return `<div class="bande-du-groupe">${rubrique({ texte: esc(mots.titre) })}${heros.length ? heros.map(membre).join('') : glose({ texte: esc(mots.vide), variante: 'vide' })}</div>`;
}

/** Le texte `texte` lu en JSON, `null` s'il est illisible. */
function jsonLu(texte: string): unknown {
  try {
    return JSON.parse(texte);
  } catch {
    return null;
  }
}

/** La valeur lue de la saisie `place`, `undefined` laissée vide ; un champ d'une saisie `saisieObjet` laissé vide en
 *  est absent s'il est optionnel, `null` s'il est requis. */
function valeurDe(place: HTMLElement): unknown {
  switch (place.dataset.saisie as Saisie['type']) {
    case 'fixe': return JSON.parse(place.dataset.valeur!);
    case 'saisieChoix': {
      const k = place.querySelector<HTMLElement>('[aria-pressed="true"]')?.dataset.k;
      return k === undefined ? undefined : (JSON.parse(place.dataset.valeurs!) as unknown[])[Number(k)];
    }
    case 'saisieNombre': {
      const v = place.querySelector('input')!.value;
      return v === '' ? undefined : Number(v);
    }
    case 'saisieTexte':
    case 'saisieMultiligne': {
      const v = place.querySelector<HTMLInputElement | HTMLTextAreaElement>('input, textarea')!.value;
      return v === '' ? undefined : v;
    }
    case 'saisieJson': {
      const v = place.querySelector('input')!.value;
      return v === '' ? undefined : jsonLu(v);
    }
    case 'saisieObjet': return Object.fromEntries(saisiesDe(place).flatMap((c) => {
      const v = valeurDe(c);
      return v === undefined && c.dataset.optionnel === 'true' ? [] : [[c.dataset.nom!, v ?? null]];
    }));
  }
}

/** Les saisies de `racine` qu'aucune autre ne tient, dans leur ordre, où que son écran les pose. */
const saisiesDe = (racine: HTMLElement): HTMLElement[] => [...racine.querySelectorAll<HTMLElement>('[data-saisie]')].filter((c) => c.parentElement!.closest('[data-saisie], form') === racine);

/** L'appel du formulaire `form` : son verbe sur ses saisies dans leur ordre ; une saisie optionnelle laissée vide clôt
 *  les arguments, une saisie requise laissée vide part `null`. */
export function appelDuFormulaire(form: HTMLElement): Appel {
  const args: unknown[] = [];
  for (const place of saisiesDe(form)) {
    const v = valeurDe(place);
    if (v === undefined && place.dataset.optionnel === 'true') break;
    args.push(v === undefined ? null : v);
  }
  return { type: form.dataset.verbe!, args };
}

/** Ferme le bouton `b` (`ferme`) ou l'ouvre, à la façon de son kit : une pièce en scène fermée garde le focus et sa bulle ; d'une autre, sa matière passe du laiton au fer, sa `classe` de fermeture le suit
 *  (`fermee` d'une plaque, `ferme` d'un rond). */
function fermerLeBouton(b: HTMLButtonElement, ferme: boolean, classe: 'fermee' | 'ferme'): void {
  if (b.classList.contains('gs-outil')) return ferme ? b.setAttribute('aria-disabled', 'true') : b.removeAttribute('aria-disabled');
  b.disabled = ferme;
  b.classList.toggle('fer', ferme);
  b.classList.toggle(classe, ferme);
  b.classList.toggle('laiton', !ferme);
}

/** La plaque du formulaire `form` qu'aucun refus ne ferme (`data-attente`), fermée comme `plaque` la ferme par l'attente
 *  de sa première saisie à choix requise sans valeur, ouverte quand chacune en a une. */
function ouvrirSelonLesSaisies(form: HTMLElement): void {
  const b = form.querySelector<HTMLButtonElement>('[data-a="formulaire"][data-attente]');
  if (!b) return;
  const attente = [...form.querySelectorAll<HTMLElement>('[data-saisie="saisieChoix"][data-attente]')].find((p) => valeurDe(p) === undefined)?.dataset.attente;
  fermerLeBouton(b, attente !== undefined, 'fermee');
  if (attente === undefined) delete b.dataset.bulle;
  else b.dataset.bulle = attente;
}

/** La saisie de nombre que règle le rond `rond` (`data-pas`, le pas qu'il ajoute) : sa valeur avance d'un pas dans
 *  ses bornes (son champ, `min` et `max`), son chiffre (`output`), s'il se lit hors du champ, la montre dans son unité (`data-unite`), et chacun de
 *  ses ronds se ferme à sa borne. */
function reglerLeNombre(rond: HTMLButtonElement): void {
  const place = rond.closest<HTMLElement>('[data-saisie="saisieNombre"]')!;
  const champ = place.querySelector('input')!;
  const [min, max] = [Number(champ.min), Number(champ.max)];
  const v = Math.min(max, Math.max(min, Number(champ.value) + Number(rond.dataset.pas)));
  champ.value = String(v);
  const chiffre = place.querySelector('output');
  if (chiffre) chiffre.value = [v, chiffre.dataset.unite].filter((x) => x !== undefined).join(' ');
  place.querySelectorAll<HTMLButtonElement>('[data-pas]').forEach((b) => fermerLeBouton(b, Number(b.dataset.pas) < 0 ? v <= min : v >= max, 'ferme'));
}

/** Le jeu que joue un clic sur `cible` : celui de l'élément pressé, une case du plateau en SVG comprise, ou l'appel du
 *  formulaire dont la plaque est pressée ; `null` sur un élément fermé ou qui ne se joue pas. La valeur pressée d'une
 *  saisie à choix devient la valeur tenue, le rond d'une saisie de nombre la règle (`reglerLeNombre`), et joue le formulaire qui se joue dès qu'il est écrit. */
export function jeuDuClic(cible: EventTarget | null): Jeu | null {
  if (!(cible instanceof Element)) return null;
  const presse = cible.closest<HTMLButtonElement>('button');
  if (presse?.disabled || presse?.getAttribute('aria-disabled') === 'true') return null;
  if (presse?.dataset.a === 'valeur') {
    presse.parentElement!.querySelectorAll('button').forEach((b) => {
      b.setAttribute('aria-pressed', String(b === presse));
      b.classList.toggle('la', b === presse);
    });
    const form = presse.closest<HTMLElement>('form[data-verbe]');
    if (form) ouvrirSelonLesSaisies(form);
    return null;
  }
  if (presse?.dataset.pas) {
    reglerLeNombre(presse);
    const ecrit = presse.closest<HTMLElement>('form[data-a="ecrit"]');
    return ecrit ? appelDuFormulaire(ecrit) : null;
  }
  if (presse?.dataset.a === 'formulaire') return appelDuFormulaire(presse.closest<HTMLElement>('form')!);
  const jeu = cible.closest('[data-jeu]')?.getAttribute('data-jeu');
  return jeu == null ? null : (JSON.parse(jeu) as Jeu);
}

/** Le jeu d'un curseur `champ` réglé : son verbe sur ses arguments puis la valeur saisie. */
export function jeuDuCurseur(champ: EventTarget | null): Jeu | null {
  const place = champ instanceof HTMLInputElement ? champ.closest<HTMLElement>('[data-curseur]') : null;
  if (!place) return null;
  const { type, args } = JSON.parse(place.dataset.curseur!) as Appel;
  return { type, args: [...args, Number((champ as HTMLInputElement).value)] };
}

/** Branche sur `racine` le clic au clavier d'une pièce dessinée de rôle bouton (une partie de la silhouette, un lieu de
 *  la carte) : Entrée ou Espace la cliquent comme le pointeur, une fois sous des racines emboîtées. */
export function cliquerAuClavier(racine: HTMLElement): void {
  racine.addEventListener('keydown', (ev) => {
    if (ev.defaultPrevented || (ev.key !== 'Enter' && ev.key !== ' ') || !(ev.target instanceof Element) || ev.target.getAttribute('role') !== 'button') return;
    ev.preventDefault();
    ev.target.dispatchEvent(new MouseEvent('click', { bubbles: true }));
  });
}

/** Le temps sans frappe, en ms, au bout duquel un formulaire écrit au fil se joue. */
const PAUSE_DE_LA_FRAPPE = 300;

/** Branche sur `racine` les clics, au clavier compris (`cliquerAuClavier`), les réglages de ses éléments et ses listes à choisir
 *  (`installerLesListesAChoisir`), chaque jeu remis à `jouer`. Un bouton qui fait perdre quelque chose (`data-confirme`, ce qu'il
 *  perd) le dit d'abord à sa bulle, un second clic le joue, quel que soit celui des gestes de `racine` qu'il porte. */
export function brancherLesElements(racine: HTMLElement, jouer: (jeu: Jeu) => void): void {
  installerLesListesAChoisir();
  racine.addEventListener('click', (ev) => {
    const presse = ev.target instanceof Element && ev.target.closest<HTMLButtonElement>('button[data-confirme]:enabled');
    if (!presse || presse.dataset.bulle === presse.dataset.confirme) return;
    ev.stopImmediatePropagation();
    presse.dataset.bulle = presse.dataset.confirme;
    presse.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));
  }, true);
  racine.addEventListener('click', (ev) => {
    if (tournerLaPage(ev.target)) return;
    const jeu = jeuDuClic(ev.target);
    if (jeu) {
      ev.preventDefault();
      jouer(jeu);
    }
  });
  cliquerAuClavier(racine);
  // Entrée dans une saisie unique soumet le formulaire HTML, sans cliquer la plaque du kit.
  racine.addEventListener('submit', (ev) => {
    const form = ev.target;
    if (!(form instanceof HTMLFormElement) || !form.dataset.verbe) return;
    ev.preventDefault();
    if (form.querySelector('[data-a="formulaire"]:enabled:not([aria-disabled="true"])')) jouer(appelDuFormulaire(form));
  });
  const formulaireEcrit = (cible: EventTarget | null) => (cible instanceof HTMLInputElement || cible instanceof HTMLTextAreaElement ? cible.closest<HTMLElement>('form[data-a="ecrit"]') : null);
  // Un formulaire écrit au fil de la frappe (`data-au-fil`) se joue à chaque pause : ce qui l'attend s'ouvre sans le quitter.
  let pause: ReturnType<typeof setTimeout> | undefined;
  racine.addEventListener('input', (ev) => {
    suivreLaPrise(ev.target);
    const ecrit = formulaireEcrit(ev.target);
    if (ecrit?.dataset.auFil === undefined) return;
    clearTimeout(pause);
    pause = setTimeout(() => {
      const jeu = ecrit.isConnected && appelDuFormulaire(ecrit);
      if (jeu) jouer(jeu);
    }, PAUSE_DE_LA_FRAPPE);
  });
  // Un formulaire écrit (`data-a="ecrit"`) se joue dès que sa saisie est écrite : Entrée, ou le champ quitté.
  racine.addEventListener('change', (ev) => {
    clearTimeout(pause);
    const ecrit = formulaireEcrit(ev.target);
    const jeu = ecrit ? appelDuFormulaire(ecrit) : jeuDuCurseur(ev.target);
    if (jeu) jouer(jeu);
  });
}

export type RoleDuDecor = 'marchand' | 'marin' | 'artisan' | 'batelier' | 'soldat';
