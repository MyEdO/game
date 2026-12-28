/**
 * LA POSE D'UN ÉCRAN (MyEdO/game#7507) : ce qui met à la page ce que le kit a rendu, pour qu'une page n'écrive aucun HTML.
 * `poserLEcran` n'accepte qu'un écran de `monterLeGabarit` (`EcranMonte`). Il remplace, une à une, les seules zones
 * (`data-zone-posee`) dont la chaîne change ; un gabarit sans zones se remplace entier. Ce que l'utilisateur tient lui
 * reste : le clic commencé (la pose attend qu'il finisse), la frappe et le curseur (le champ n'est pas remplacé), le
 * focus, les `details` qu'il a ouverts ou fermés, le défilement tant que l'identité (`data-cle`) est la même.
 * `poserLesCouches`, `poserLeDialogue` et `poserLImpression` posent le reste d'une page.
 */
import { dialogue } from './dialogues';
import { ajusterLaScene } from './ecran';
import type { EcranMonte } from './gabarits';
import { coins } from './kit';

/** La hauteur de vue des maquettes. */
const HAUTEUR = 720;

/** `forcer` : les zones à redessiner même si leur chaîne est la même (un champ dont la valeur a été refusée au `change`
 *  la montre encore), ou `true`, toutes ; `coin` : les ronds que la page pose au coin de la scène, sous les siens ;
 *  `repartir` : l'écran repart de son haut, et `apres` cale ce qui garde son défilement ; `apres` : ce qui suit la pose de
 *  chaque racine redessinée (`installerLaPage`). */
export interface OptionsDePose { forcer?: readonly string[] | true; coin?: string; repartir?: true; apres?: (racine: ParentNode) => void }

interface Zone { html: string; cle: string | undefined }
interface Pose {
  /** Le premier élément posé : la racine vidée par ailleurs, la pose est à refaire. */
  premier: Element | null;
  squelette: string;
  zones: Map<string, Zone>;
  /** Par cadre montré, où l'écran étroit défilait et sur quoi. */
  hauts: Map<string, { cle: string | undefined; haut: number }>;
}
const poses = new WeakMap<HTMLElement, Pose>();

// ───────── ce que l'utilisateur tient : l'appui en cours (un bouton pressé, Tab), la frappe à remettre à la page

let appui: Node | undefined;
let enFrappe: EventTarget | null = null;
const retenues = new Map<HTMLElement, { refaire: () => void; forcer?: OptionsDePose['forcer'] }>();

/** Une pose en cours : retirer un champ peut lui faire dire son `change`, et la page y répondre par une autre pose. */
let enPose = false;

/** Rejoue ce que l'appui, ou la pose en cours, retenait. */
function relacher(): void {
  if (appui) return;
  for (const { refaire } of [...retenues.values()]) refaire();
}

/** Retient `refaire` si une pose est en cours, ou un appui sous `racine`. */
function retenir(racine: HTMLElement, refaire: () => void, forcer?: OptionsDePose['forcer']): boolean {
  if (!enPose && !(appui && racine.contains(appui))) {
    retenues.delete(racine);
    return false;
  }
  retenues.set(racine, { refaire, forcer });
  return true;
}

/** Ferme chaque menu ⋮ (`menuDeGestes`) que `cible` quitte ou dont elle joue un geste, hors un pas de réglage (`pasAPas`) ; son bouton reprend le focus qu'il tenait. */
function fermerLesMenus(cible?: Element): void {
  for (const menu of document.querySelectorAll<HTMLElement>('.menu-de-gestes[open]')) {
    if (cible && menu.contains(cible) && !cible.closest('button:not(.pas)')) continue;
    if (menu.contains(document.activeElement)) menu.querySelector('summary')!.focus({ preventScroll: true });
    menu.removeAttribute('open');
  }
}

/** Fait vivre les menus ⋮ de la page : le clic dehors, un geste joué et Échap les ferment. Une fois par document. */
export function installerLesMenus(): void {
  if (document.documentElement.hasAttribute('data-menus-de-gestes')) return;
  document.documentElement.setAttribute('data-menus-de-gestes', '');
  document.addEventListener('click', (ev) => fermerLesMenus(ev.target as Element), true);
  document.addEventListener('keydown', (ev) => {
    if (ev.key !== 'Escape' || !document.querySelector('.menu-de-gestes[open]')) return;
    ev.stopPropagation();
    fermerLesMenus();
  }, true);
}

/** Le nom du bouton `cible` : ce qu'il dit, sinon ce qu'il montre. */
const nomDuBouton = (cible: Element): string => {
  const bouton = cible.closest('button');
  return bouton ? bouton.getAttribute('aria-label') ?? bouton.textContent : '';
};

/** Le second clic d'un double-clic ne presse pas un bouton que le premier vient d'amener sous le pointeur. MyEdO/game#7898 */
function retenirLeDoubleClic(): void {
  let presse = '';
  document.addEventListener('click', (ev) => {
    const nom = nomDuBouton(ev.target as Element);
    if (ev.detail > 1 && nom && nom !== presse) {
      ev.preventDefault();
      ev.stopImmediatePropagation();
    } else presse = nom;
  }, true);
}

let installee = false;
function installer(): void {
  installerLesMenus();
  if (installee) return;
  installee = true;
  retenirLeDoubleClic();
  // Au doigt, le clic vient après `pointerup` avec ses propres `mousedown` et `mouseup`.
  for (const debut of ['pointerdown', 'mousedown'] as const) document.addEventListener(debut, (ev) => { if (ev.button === 0) appui = ev.target as Node; }, true);
  for (const fin of ['pointerup', 'pointercancel', 'mouseup']) document.addEventListener(fin, () => { appui = undefined; setTimeout(relacher); }, true);
  // Tab quitte un champ, qui dit son `change`, avant de poser le focus sur le suivant : la pose attend qu'il y soit.
  document.addEventListener('keydown', (ev) => {
    if (ev.key !== 'Tab') return;
    appui = ev.target as Node;
    setTimeout(() => { appui = undefined; relacher(); });
  }, true);
  document.addEventListener('input', (ev) => { enFrappe = ev.target; }, true);
  for (const fin of ['change', 'focusout']) document.addEventListener(fin, (ev) => { if (ev.target === enFrappe) enFrappe = null; }, true);
  // Vidée, une racine laisse son échelle à l'écran qui la remplace.
  addEventListener('resize', () => { if (document.querySelector('[data-ecran-pose] > *')) ajusterLaScene(HAUTEUR); });
}

// ───────── retrouver après un redessin ce qui était là avant

/** Les données qui nomment un geste ou un champ, d'un dessin à l'autre. */
const NOMS = ['a', 'k', 'champ', 'i', 'sorte', 'id', 'geste', 'filtreVolet'] as const;
const listeDe = (el: Element) => el.closest<HTMLElement>('.liste-a-choisir');

/** La clé de ce qui tient le focus, qui le retrouve après un redessin : sa liste à choisir, son menu, ou son geste et sa place. */
function cleDuFocus(el: Element): string | undefined {
  if (!(el instanceof HTMLElement)) return undefined;
  const rang = el.closest<HTMLElement>('[data-rang]')?.dataset.rang ?? '';
  const liste = listeDe(el);
  if (liste) return `liste ${liste.dataset.attrs} ${rang}`;
  if (el.localName === 'summary') return `summary ${repere(el.parentElement!)}`;
  const noms = NOMS.map((n) => el.dataset[n] ?? '');
  return noms.some(Boolean) ? `${noms.join(' ')} ${rang}` : undefined;
}

/** Ce que `cle` nomme sous `racine` ; d'une liste à choisir, son champ. */
function retrouver(racine: ParentNode, cle: string): HTMLElement | undefined {
  const el = [...racine.querySelectorAll<HTMLElement>('[data-filtre], summary, button, input, textarea, select, [tabindex]')].find((x) => cleDuFocus(x) === cle);
  return (el && listeDe(el)?.querySelector<HTMLElement>('[data-filtre]')) ?? el;
}

/** Le repère d'un `details` ou d'un défilé : le cadre qui le porte, sa classe, ce qui l'identifie. */
const repere = (el: HTMLElement): string =>
  [el.closest<HTMLElement>('[data-rect]')?.dataset.rect, el.className, el.dataset.section, el.dataset.liste, el.dataset.cle, el.dataset.id].join('|');

/** Les éléments `selecteur` sous `racine`, chacun à son repère et à son rang parmi ceux qui le partagent. */
function parRepere<E extends HTMLElement>(racine: ParentNode, selecteur: string): Map<string, E> {
  const rangs = new Map<string, number>();
  return new Map([...racine.querySelectorAll<E>(selecteur)].map((el) => {
    const r = repere(el);
    const n = rangs.get(r) ?? 0;
    rangs.set(r, n + 1);
    return [`${r}#${n}`, el];
  }));
}

/** L'état où chaque `details` a été dessiné : s'il en diffère, l'utilisateur l'a changé. */
const dessines = new WeakMap<HTMLDetailsElement, boolean>();
const DEFILES = '.ecran-plein, .fond, .defile, .dialogue > .corps, .gs-corps[data-cle], .gs-lecture, .gs-page, .gs-rayons';

// ───────── le remplacement

type ChampDeTexte = HTMLInputElement | HTMLTextAreaElement;
const SANS_TEXTE = new Set(['checkbox', 'radio', 'range', 'file', 'button', 'submit']);
const estUnChamp = (el: Element | null): el is ChampDeTexte => el instanceof HTMLTextAreaElement || (el instanceof HTMLInputElement && !SANS_TEXTE.has(el.type));
/** Le champ `el` porte-t-il une frappe à remettre à la page ? Une liste à choisir, tant qu'elle est déroulée. */
const tientUneFrappe = (el: ChampDeTexte): boolean => (listeDe(el) ? el.getAttribute('aria-expanded') === 'true' : el === enFrappe);

function recopierLesAttributs(el: Element, neuf: Element): void {
  for (const nom of el.getAttributeNames()) if (!neuf.hasAttribute(nom)) el.removeAttribute(nom);
  for (const nom of neuf.getAttributeNames()) if (el.getAttribute(nom) !== neuf.getAttribute(nom)) el.setAttribute(nom, neuf.getAttribute(nom)!);
}

/** Une saisie : la valeur d'un champ et son curseur, sans curseur pour un nombre. */
interface Saisie { valeur: string; debut: number | null; fin: number | null }
const saisieDe = (champ: ChampDeTexte): Saisie => ({ valeur: champ.value, debut: champ.selectionStart, fin: champ.selectionEnd });
function rendreLaSaisie(champ: ChampDeTexte, { valeur, debut, fin }: Saisie): void {
  if (champ.value !== valeur) champ.value = valeur;
  if (debut !== null) champ.setSelectionRange(debut, fin);
}

/** Les ancêtres de `el` sous `haut`, puis `el`. */
function chaine(el: Element, haut: Node): Element[] {
  const suite: Element[] = [];
  for (let n: Element | null = el; n && n !== haut; n = n.parentElement) suite.unshift(n);
  return suite;
}

/** Remplace le contenu de `el` par `neuf` autour du champ `champ`, qui reste en place avec son curseur et sa composition
 *  (un accent en deux touches) ; faux si `neuf` ne le porte pas au même endroit. */
function remplacerAutour(el: HTMLElement, neuf: DocumentFragment, champ: ChampDeTexte): boolean {
  const cle = cleDuFocus(champ);
  const jumeau = cle === undefined ? undefined : retrouver(neuf, cle);
  if (!jumeau || !estUnChamp(jumeau) || jumeau.localName !== champ.localName) return false;
  const frappe = tientUneFrappe(champ);
  // Une liste déroulée reste entière : son panneau est ouvert.
  const garde = (x: Element) => (frappe && listeDe(x)) || x;
  const [ici, la] = [chaine(garde(champ), el), chaine(garde(jumeau), neuf)];
  if (ici.length !== la.length || ici.some((x, k) => x.localName !== la[k].localName)) return false;
  const avant = saisieDe(champ);
  ici.forEach((x, k) => {
    while (x.previousSibling) x.previousSibling.remove();
    while (x.nextSibling) x.nextSibling.remove();
    while (la[k].previousSibling) x.parentNode!.insertBefore(la[k].parentNode!.firstChild!, x);
    while (la[k].nextSibling) x.parentNode!.append(la[k].nextSibling!);
    if (x !== listeDe(champ) || !frappe) recopierLesAttributs(x, la[k]);
  });
  if (frappe) return true;
  champ.defaultValue = jumeau.defaultValue;
  if (champ.value !== jumeau.value || champ.value !== avant.valeur) rendreLaSaisie(champ, { ...avant, valeur: jumeau.value });
  return true;
}

/** Joue `refaire`, qui redessine `el` hors de `poserLEcran`, et rend le focus au geste ou au champ qui le tenait. #7810 */
export function garderLeFocus(el: HTMLElement, refaire: () => void): void {
  const actif = el.contains(document.activeElement) ? document.activeElement : null;
  const cle = actif ? cleDuFocus(actif) : undefined;
  refaire();
  if (cle !== undefined) retrouver(el, cle)?.focus({ preventScroll: true });
}

/** Joue la pose `faire` d'un bloc, puis celles qu'elle a retenues. */
function dUnBloc(faire: () => void): void {
  enPose = true;
  try { faire(); } finally { enPose = false; }
  relacher();
}

/** Remplace le contenu de `el` par `html`. `memes` : il montre la même chose qu'avant, et garde ce que l'utilisateur y a
 *  déroulé et ouvert ; sinon il repart de son haut. L'appel d'une scène qui a changé d'objet passe le clavier au suivant de sa famille. */
function remplacer(el: HTMLElement, html: string, memes: boolean, apres?: OptionsDePose['apres']): void {
  const neuf = fragment(html);
  const actif = el.contains(document.activeElement) ? document.activeElement : null;
  const cle = actif ? cleDuFocus(actif) : undefined;
  const champ = estUnChamp(actif) ? actif : undefined;
  const frappe = champ && tientUneFrappe(champ) ? saisieDe(champ) : undefined;
  const changes = memes ? [...parRepere<HTMLDetailsElement>(el, 'details')].filter(([, d]) => d.open !== (dessines.get(d) ?? d.open)).map(([r, d]) => [r, d.open] as const) : [];
  const defiles = memes ? [['', el] as const, ...parRepere(el, DEFILES)].map(([r, d]) => [r, d.scrollLeft, d.scrollTop] as const) : [];

  if (!champ || !remplacerAutour(el, neuf, champ)) el.replaceChildren(neuf);

  for (const d of el.querySelectorAll('details')) dessines.set(d, d.open);
  if (!memes) el.scrollTop = el.scrollLeft = 0;
  // Ce qui défile et montre autre chose se cale depuis son cadre : `montrerLesCochees` cherche sous sa racine.
  apres?.(memes || !el.matches('.defile') ? el : el.parentElement!);
  const details = parRepere<HTMLDetailsElement>(el, 'details');
  for (const [r, ouvert] of changes) if (details.has(r)) details.get(r)!.open = ouvert;
  const apresPose = parRepere(el, DEFILES).set('', el);
  for (const [r, gauche, haut] of defiles) {
    const d = apresPose.get(r);
    if (d) [d.scrollLeft, d.scrollTop] = [gauche, haut];
  }

  if (!actif || el.contains(document.activeElement)) return;
  const famille = actif.matches('.gs-appel') && actif instanceof HTMLElement && actif.dataset.id?.split('/')[0];
  const suivant = (cle === undefined ? undefined : retrouver(el, cle)) ?? (famille ? el.querySelector<HTMLElement>(`.gs-appel[data-id^="${CSS.escape(famille)}/"]`) ?? undefined : undefined);
  if (!suivant) {
    // Son geste a disparu : le clavier repart de la zone, pas du haut de la page.
    el.tabIndex = -1;
    return el.focus({ preventScroll: true });
  }
  suivant.focus({ preventScroll: true });
  if (!frappe || !estUnChamp(suivant)) return;
  rendreLaSaisie(suivant, frappe);
  // Le navigateur n'annonce pas une valeur écrite par la page : la frappe se remet en quittant le champ.
  enFrappe = suivant;
  suivant.addEventListener('blur', () => { if (enFrappe === suivant) suivant.dispatchEvent(new Event('change', { bubbles: true })); }, { once: true });
}

function fragment(html: string): DocumentFragment {
  const modele = document.createElement('template');
  modele.innerHTML = html;
  return modele.content;
}

/** L'écran `ecran`, les ronds `coin` à la suite de ceux de sa scène, ou au coin qu'elle laisse libre ; sans scène, tel quel. */
function avecLesRonds(ecran: string, coin: string): string {
  const modele = document.createElement('template');
  modele.innerHTML = ecran;
  const scene = modele.content.querySelector('.ecran-plein > .scene-fixe');
  const pile = scene?.querySelector(':scope > [data-primitive="coins"]');
  (pile ?? scene)?.append(fragment(pile ? coin : coins(coin, 'data-piece="coins"')));
  return modele.innerHTML;
}

/** Le décor de l'écran posé sous `racine`, à reprendre sous l'écran qui le remplace ; `undefined` s'il n'en a pas. */
export function decorPose(racine: ParentNode): (() => string) | undefined {
  const el = racine.querySelector('.decor-d-ecran, .surface-de-l-ecran');
  return el ? () => el.innerHTML : undefined;
}

/** L'écran `ecran` en son squelette et ses zones. */
function lire(ecran: string): { squelette: string; zones: Map<string, Zone>; montre: string | undefined } {
  const modele = document.createElement('template');
  modele.innerHTML = ecran;
  const zones = new Map<string, Zone>();
  for (const el of modele.content.querySelectorAll<HTMLElement>('[data-zone-posee]')) {
    zones.set(el.dataset.zonePosee!, { html: el.innerHTML, cle: el.dataset.cle });
    el.replaceChildren();
    el.removeAttribute('data-cle');
  }
  const porteur = modele.content.querySelector<HTMLElement>('[data-montre]');
  const montre = porteur?.dataset.montre;
  porteur?.removeAttribute('data-montre');
  return { squelette: modele.innerHTML, zones, montre };
}

const zoneDe = (racine: ParentNode, nom: string) => racine.querySelector<HTMLElement>(`[data-zone-posee="${nom}"]`)!;
/** Ce que nomme l'écran posé sous `racine` : le même écran garde ses défilements d'une pose entière à l'autre. */
const identite = (racine: ParentNode): string => {
  const plein = racine.querySelector('.ecran-plein');
  return `${plein?.className} ${plein?.getAttribute('aria-label')}`;
};

/** Pose l'écran `ecran` sous `racine`. Pendant un appui sous elle, la pose attend le clic qui le clôt ; une pose qui
 *  suit la remplace et reprend ses zones forcées. */
export function poserLEcran(racine: HTMLElement, ecran: EcranMonte, { coin, ...o }: OptionsDePose = {}): void {
  poserEntier(racine, coin ? avecLesRonds(ecran, coin) : ecran, o);
}

function poserEntier(racine: HTMLElement, ecran: string, { forcer = [], repartir, apres }: Omit<OptionsDePose, 'coin'>): void {
  installer();
  const dues = retenues.get(racine)?.forcer ?? [];
  const forcees = forcer === true || dues === true ? true : [...dues, ...forcer];
  if (!retenir(racine, () => poserEntier(racine, ecran, { repartir, apres }), forcees)) dUnBloc(() => poserLesZones(racine, ecran, forcees, { repartir, apres }));
}

function poserLesZones(racine: HTMLElement, ecran: string, forcees: readonly string[] | true, { repartir, apres }: Pick<OptionsDePose, 'repartir' | 'apres'>): void {
  const { squelette, zones, montre } = lire(ecran);
  const avant = poses.get(racine);
  racine.dataset.ecranPose = '';
  const posee = avant && avant.premier === racine.firstElementChild ? avant : undefined;
  const hauts = posee?.hauts ?? new Map<string, { cle: string | undefined; haut: number }>();
  const montreAvant = racine.querySelector<HTMLElement>('[data-montre]')?.dataset.montre;
  const tenaitLeFocus = racine.contains(document.activeElement);
  if (posee && montreAvant !== undefined) hauts.set(montreAvant, { cle: posee.zones.get(montreAvant)?.cle, haut: racine.querySelector('.ecran-plein')!.scrollTop });

  if (posee?.squelette === squelette && zones.size) {
    // Un autre écran de la page a pu poser son échelle entre-temps.
    ajusterLaScene(HAUTEUR);
    for (const [nom, { html, cle }] of zones) {
      const ancienne = posee.zones.get(nom)!;
      const memes = ancienne.cle === cle;
      if (memes && ancienne.html === html && forcees !== true && !forcees.includes(nom)) continue;
      const el = zoneDe(racine, nom);
      if (cle !== undefined) el.dataset.cle = cle;
      remplacer(el, html, memes, apres);
    }
    if (montre !== undefined) racine.querySelector<HTMLElement>('[data-montre]')!.dataset.montre = montre;
  } else if (posee?.squelette !== squelette || forcees === true) {
    const identiteAvant = identite(racine);
    const neuve = fragment(ecran);
    remplacer(racine, ecran, !repartir && !!posee && identiteAvant === identite(neuve), (r) => {
      ajusterLaScene(HAUTEUR);
      apres?.(r);
    });
  }
  poses.set(racine, { premier: racine.firstElementChild, squelette, zones, hauts });

  if (montre === undefined) return;
  // Sur l'écran étroit, c'est lui qui défile : il revient où l'on lisait ce cadre, à son haut s'il montre autre chose.
  const lu = hauts.get(montre);
  racine.querySelector('.ecran-plein')!.scrollTop = lu && lu.cle === zones.get(montre)?.cle ? lu.haut : 0;
  const actif = document.activeElement;
  // Une zone vidée ou cachée ne tient pas le focus : il va à ce que l'écran montre.
  if (tenaitLeFocus && (!racine.contains(actif) || actif?.checkVisibility?.() === false)) {
    const el = zoneDe(racine, montre);
    el.tabIndex = -1;
    el.focus({ preventScroll: true });
  }
}

// ───────── les couches d'une page

/** Les couches d'une page sous `racine`, vides, dans leur ordre : chacune à ses `classes`, cachée si `cachee`. */
export function poserLesCouches<N extends string>(racine: HTMLElement, couches: Readonly<Record<N, { classes: string; cachee?: boolean }>>): Record<N, HTMLElement> {
  const posees = Object.entries<{ classes: string; cachee?: boolean }>(couches).map(([nom, { classes, cachee = false }]) => {
    const el = document.createElement('div');
    el.className = classes;
    el.hidden = cachee;
    return [nom, el] as const;
  });
  racine.replaceChildren(...posees.map(([, el]) => el));
  return Object.fromEntries(posees) as Record<string, HTMLElement> as Record<N, HTMLElement>;
}

/** Ce qui tenait le focus à l'ouverture du dialogue de chaque couche, et la clé qui le retrouve redessiné. */
const ouvreurs = new WeakMap<HTMLElement, { el: HTMLElement; cle: string | undefined }>();

/** Pose dans `couche` le dialogue `d` du kit devant `derriere`, inerte sous lui, ou le ferme s'il n'y en a pas : le
 *  focus entre sur sa croix, y reste d'un dessin à l'autre, et revient à ce qui l'a ouvert. */
export function poserLeDialogue(couche: HTMLElement, d: Parameters<typeof dialogue>[0] | undefined, derriere: HTMLElement, apres?: OptionsDePose['apres']): void {
  installer();
  if (retenir(couche, () => poserLeDialogue(couche, d, derriere, apres))) return;
  if (d) {
    const actif = document.activeElement;
    if (!couche.firstChild && actif instanceof HTMLElement && derriere.contains(actif)) ouvreurs.set(couche, { el: actif, cle: cleDuFocus(actif) });
    derriere.inert = true;
    dUnBloc(() => remplacer(couche, dialogue(d), couche.querySelector('.dialogue')?.getAttribute('aria-label') === d.titre, apres));
    if (!couche.contains(document.activeElement) || document.activeElement === couche) couche.querySelector<HTMLElement>('.fermer')?.focus({ preventScroll: true });
    return;
  }
  derriere.inert = false;
  if (!couche.firstChild) return;
  couche.replaceChildren();
  const ouvreur = ouvreurs.get(couche);
  ouvreurs.delete(couche);
  (ouvreur?.el.isConnected ? ouvreur.el : ouvreur?.cle === undefined ? undefined : retrouver(derriere, ouvreur.cle))?.focus({ preventScroll: true });
  if (derriere.contains(document.activeElement)) return;
  // Ce qui l'a ouvert a disparu.
  derriere.tabIndex = -1;
  derriere.focus({ preventScroll: true });
}

/** Pose dans `couche` les fiches à imprimer, HTML déjà rendu par le kit, chacune dans son article, et rend ces articles. */
export function poserLImpression(couche: HTMLElement, fiches: readonly string[]): HTMLElement[] {
  const articles = fiches.map((html) => {
    const article = document.createElement('article');
    article.className = 'fiche';
    article.append(fragment(html));
    return article;
  });
  couche.replaceChildren(...articles);
  return articles;
}
