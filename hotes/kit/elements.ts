/**
 * LES ÉLÉMENTS DE LA VUE DANS LE KIT (#5205, #5236) : le renderer web des éléments communs aux hôtes (`Element`,
 * `src/hote/elements.ts`), chaque type dans les primitives du kit. Aucun libellé : chaque texte vient de l'élément. Un
 * élément qui se joue porte son `Jeu` en JSON (`data-jeu`), un formulaire se lit à l'instant où il se joue (`jeuDuClic`). Un plan cite les dessins de ses symboles, que le projet donne
 * (`MotifsDuProjet`), posés une fois. MyEdO/game#5628, MyEdO/game#5652
 */
import type { Appel, Bouton, Element, Jet, Jeu, Ligne, Plan, Puce, Saisie, Ton } from '../../src/hote/elements';
import { apercuDe, esc, type DessinDIcone, type portrait as portraitDuKit } from './kit';
import { auxSeparateurs } from './listes';
import { suivreLaPrise } from './marques';
import { tournerLaPage, type LecteurDeTable, enLigne } from './pages';
import { installerLesListesAChoisir } from './saisies';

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

/** Chaque élément de la page des éléments `els`, désigné par l'id de l'élément qui la porte et le sien (`<id>/<id>`) :
 *  un objet d'une dotation ou du bagage, qui se presse. */
export const dansLesPages = (els: readonly Element[]): Element[] =>
  els.flatMap((e) => (('page' in e ? e.page : undefined)?.elements.map((x) => ({ ...x, id: `${e.id}/${x.id}` }) as Element) ?? []));
/** Les éléments que prend une place de zones `zones` : ceux de sa `zone`, de ses `ids` s'il en nomme, un id fini par `/`
 *  nommant chaque id qui commence par lui, le seul de rang `rang` parmi eux s'il en a un. */
export const elementsDeLaPlace = <Z extends string>(p: { zone: Z; ids?: readonly string[]; rang?: number }, zones: Partial<Record<Z, readonly Element[]>>): readonly Element[] => {
  const retenus = (zones[p.zone] ?? []).filter((e) => !p.ids || p.ids.some((i) => e.id === i || (i.endsWith('/') && e.id.startsWith(i))));
  return p.rang === undefined ? retenus : retenus.slice(p.rang, p.rang + 1);
};

/** Les dessins que l'hôte tient, par id : le tracé d'une icône (`picto`), le `<svg>` d'un fond, celui d'un paysage de
 *  ses couches, le portrait d'un combattant (à la taille `menu` dans une liste, `petit` en vignette, `moyen` sur une carte de choix, `grand` au rang de l'actif, `maitre` en tête de la barre, `affiche` en tête d'une fiche, aux tailles de `portrait` ; `choisi`, celui qui a la main ou dont la fiche est lue), sa `figurine` en pied, tournée vers la droite ou `versLaGauche`, les chevrons de son rang et s'il est `pret` pour le suivant, les symboles des plans (`MotifsDuProjet`), les emblèmes de la garde-robe
 *  et le cadre de leur décor ; `objet` : la peinture en couleurs d'une icône ou du dessin d'un sort, `arme` : celle de l'arme que tient un combattant, ou que lui donne son `jeu` d'armes, absentes quand rien ne les peint ; `table` : ce qui lit en table un bloc de la prose d'un livre. */
export interface DessinsDeLHote {
  icone: (id: string) => DessinDIcone;
  fond: (id: string) => string;
  paysage: (couches: readonly string[]) => string;
  portrait: (combattant: string, taille?: NonNullable<Parameters<typeof portraitDuKit>[2]>['taille'], choisi?: boolean) => string;
  figurine?: (combattant: string, versLaGauche?: boolean) => string;
  chevrons?: (combattant: string) => number | undefined;
  pret?: (combattant: string) => boolean;
  objet?: (id: string) => string | undefined;
  arme?: (combattant: string, jeu?: string) => string | undefined;
  pnj?: (role: RoleDuDecor, enPied?: boolean) => string;
  motifs: MotifsDuProjet & { emblemes?: Readonly<Record<string, string>> };
  decor: { largeur: number; hauteur: number };
  table?: LecteurDeTable;
}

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
/** Le texte de la ligne `l`, échappé, le Markdown d'une prose rendu. */
export const texteDeLigne = (l: Ligne): string => (l.markdown ? enLigne(l.texte) : esc(l.texte));
/** Le texte de la ligne `l`, ce qu'elle nomme au survol ; ses points médians en séparateurs. */
export const texteSurvole = (l: Ligne): string => {
  const texte = l.markdown ? texteDeLigne(l) : auxSeparateurs(l.texte);
  return l.apercu ? `<span${apercuDe(l.apercu)}>${texte}</span>` : texte;
};
/** Les attributs du bouton `b` (`gesteDuBouton`) et son refus en bulle. */
export const gesteOuRefus = (b: Bouton) => `${gesteDuBouton(b)}${b.refus ? ` data-bulle="${esc(b.refus)}"` : ''}`;
/** Les attributs de l'élément `e` qui se presse sans jouer : désigné (`designe`), l'hôte le tient pressé (`pressee`) et
 *  le rend au gabarit, qui ouvre son détail. */
export const presse = (e: Element, pressee: boolean) => `${designe(e.type, e.id)} data-a="presse" aria-pressed="${pressee}"`;
/** Les attributs de la puce `p` sur la pièce du kit qui la porte : son id, son ton, son jeu quand elle en a un et son
 *  aperçu. */
export const gesteDeLaPuce = (p: Puce) => `${designe('puce', p.id, p.ton)}${p.jeu ? ` ${joue(p.jeu)}` : ''}${apercuDe(p.apercu)}`;

/** Le geste local à une page, sans commande du noyau à sérialiser. */
export type GesteDePage = Pick<Bouton, 'id' | 'libelle' | 'refus' | 'icone'>;

/** La place d'une saisie, qui dit son type, son argument et s'il est optionnel, autour de son `corps` ; une saisie à
 *  choix requise, ce qui ferme son formulaire tant qu'elle attend sa valeur (`data-attente`, dans `valeurs`). */
export const saisieALaPlace = (s: Saisie, corps: string, valeurs = '') =>
  `<div ${designe(s.type, s.id)} data-saisie="${s.type}" data-nom="${esc(s.nom)}" data-optionnel="${s.optionnel}"${valeurs}>${corps}</div>`;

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

/** Le nom de qui jette le jet `j`, un personnage ou ce qui n'en est pas un (`Jet.porteur`) ; vide quand rien ne le dit. */
export const quiJette = (j: Pick<Jet, 'qui' | 'porteur'>): string => j.qui ?? j.porteur ?? '';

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

/** Ce que la carte d'un héros du groupe garde : son portrait, ses lignes, ses jauges, ses puces sans geste et le bouton
 *  qui ouvre sa fiche ; ses autres gestes et ses décisions vivent hors de sa carte, ou nulle part. MyEdO/game#6916 */
export const dansLaCarte = (e: Element) => e.type === 'portrait' || e.type === 'ligne' || e.type === 'jauge'
  || (e.type === 'puce' && !e.jeu) || (e.type === 'bouton' && 'fiche' in e.jeu);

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
 *  formulaire dont la plaque est pressée, chaque champ requis écrit ; `null` sur un élément fermé ou qui ne se joue pas. La valeur pressée d'une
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
  if (presse?.dataset.a === 'formulaire') {
    const form = presse.closest('form')!;
    return form.reportValidity() ? appelDuFormulaire(form) : null;
  }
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
