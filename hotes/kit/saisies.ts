/**
 * Les saisies du kit (#5220) : le choix parmi quelques valeurs nommées, le champ de texte, la liste à choisir, la case
 * à cocher (MyEdO/game#5805), le tableau de saisie et le cadenas (MyEdO/game#7507). Chaînes HTML que dessine `saisies.css`.
 */
import { esc, picto, type DessinDIcone } from './kit';
import { ligneDeListe, puce } from './listes';

/** Un choix parmi quelques valeurs nommées (`[clé, nom, refus]`) : chacune un bouton qui porte `attrs` (communs ou par clé) et sa clé
 *  (`data-k`), la valeur tenue (`la`) dorée, une valeur refusée fermée, son refus en bulle ; `egaux` : cases de 46. */
export const segments = (options: (readonly [string, string, (string | null)?, string?])[], la: string, attrs: string | ((cle: string) => string), { egaux = false } = {}) =>
  `<span class="segments${egaux ? ' egaux' : ''}" role="group" data-primitive="segments">${options.map(([k, n, refus, detail]) => `<button type="button"${k === la ? ' class="la"' : ''} ${typeof attrs === 'string' ? attrs : attrs(k)} data-k="${esc(k)}" aria-pressed="${k === la}"${refus ? ' disabled' : ''}${refus || detail ? ` data-bulle="${esc([detail, refus].filter(Boolean).join('\n'))}"` : ''}>${n}</button>`).join('')}</span>`;

/** Un choix parmi des valeurs trop nombreuses pour des segments, sur une ligne : la valeur tenue (`lue`) entre les pas
 *  vers celles d'`avant` et d'`apres`, chacun ses attributs, fermé sans eux ; `attrs`, ceux du choix. */
export const pasAPas = (lue: string, { avant, apres, attrs = '' }: { avant?: string; apres?: string; attrs?: string }, d: { icone: (id: string) => DessinDIcone }): string => {
  const pas = (joue: string | undefined, icone: string) => `<button type="button" class="pas" ${joue ?? 'disabled'}>${picto(d.icone(icone), 15, 'currentColor', 2)}</button>`;
  return `<span class="pas-a-pas choix"${attrs && ` ${attrs}`} data-primitive="pasAPas">${pas(avant, 'interface/precedent')}<b class="rubrique">${lue}</b>${pas(apres, 'interface/suivant')}</span>`;
};

/** Un réglage de la page elle-même : son nom, le geste `a` que joue chaque valeur (`[clé, nom]`), sa clé en `data-k`, et
 *  la valeur tenue. */
export interface ReglageDePage { nom: string; a: string; valeurs: readonly (readonly [string, string])[]; tenue: string }
/** Les valeurs d'un réglage, pas à pas. */
export function valeursDuReglage({ a, valeurs, tenue }: ReglageDePage, d: { icone: (id: string) => DessinDIcone }): string {
  const rang = valeurs.findIndex(([k]) => k === tenue);
  const pas = (v: readonly [string, string] | undefined) => v && `data-a="${esc(a)}" data-k="${esc(v[0])}" aria-label="${esc(v[1])}"`;
  return pasAPas(esc(valeurs[rang]?.[1] ?? ''), { avant: pas(valeurs[rang - 1]), apres: pas(valeurs[rang + 1]) }, d);
}

/** Saisir un texte : le libellé de rubrique s'il y en a un, le champ, sa `valeur` ou l'`attente` d'un champ vide ;
 *  `nature` : un texte d'une ligne, un nombre, ou un texte sur plusieurs `lignes` ; `enSaisie` : l'état que dessinent
 *  les maquettes d'un champ d'une ligne qu'on est en train de remplir, un curseur fixe au bout de sa valeur ou de son
 *  attente (le jeu a le curseur natif) ; `enTitre` : le nom de ce que l'écran montre, modifiable à la place de son
 *  titre. */
export const champ = (libelle: string, attrs: string, { valeur = '', attente = '', nature = 'texte' as 'texte' | 'nombre' | 'lignes', enSaisie = false, enTitre = false } = {}) =>
  `<label class="champ${enSaisie ? ' en-saisie' : ''}${enTitre ? ' en-titre' : ''}" data-primitive="champ">${libelle ? `<span class="rubrique">${libelle}</span>` : ''}${nature === 'lignes'
    ? `<textarea ${attrs} placeholder="${esc(attente)}">${esc(valeur)}</textarea>`
    : `<input type="${nature === 'nombre' ? 'number' : 'text'}" ${attrs} value="${esc(valeur)}" placeholder="${esc(attente)}">`}${
    enSaisie ? `<span class="valeur-saisie${valeur ? '' : ' attente'}" aria-hidden="true">${esc(valeur || attente)}<i class="curseur-texte"></i></span>` : ''}</label>`;

/** Écrire un code de `n` caractères : son `libelle`, une case par caractère de sa `valeur`, sur le champ qui le porte et
 *  que son étiquette vise au clic (`ecrireLeCode`). */
export const codeEnCases = (libelle: string, valeur: string, n: number) =>
  `<label class="champ" data-primitive="codeEnCases"><span class="rubrique">${libelle}</span><span class="cases chiffres"><input type="text" maxlength="${n}" autocomplete="off" autocapitalize="characters" spellcheck="false" value="${esc(valeur)}">${
    Array.from({ length: n }, (_, k) => `<b>${esc(valeur[k] ?? '')}</b>`).join('')}</span></label>`;

/** Montre dans ses cases le code écrit au champ `cible`, en capitales ; rien ailleurs. */
export function ecrireLeCode(cible: EventTarget | null): void {
  if (!(cible instanceof HTMLInputElement)) return;
  const cases = cible.closest('[data-primitive="codeEnCases"]')?.querySelectorAll('b');
  if (!cases) return;
  cible.value = cible.value.toUpperCase();
  cases.forEach((b, k) => { b.textContent = cible.value[k] ?? ''; });
}

/** Une entrée d'une liste à choisir : sa clé (`data-k`), son nom, sa `precision` sous le nom ; `attrs`, les siens sur son
 *  bouton, après ceux de la liste. */
export interface Entree { cle: string; nom: string; precision?: string; attrs?: string }
/** Une branche de l'arbre d'une liste à choisir : ses groupes, chacun une branche nommée, à profondeur libre, puis ses
 *  entrées. Une liste plate est une branche d'un seul niveau. MyEdO/game#5814 */
export interface Branche { groupes?: Groupe[]; entrees?: Entree[] }
export interface Groupe extends Branche { nom: string }
/** Le texte qu'un filtre compare : en minuscules, sans accents ni ligatures. */
export const pourLeFiltre = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/œ/g, 'oe').replace(/æ/g, 'ae');
const MOTS_DE_LIAISON: ReadonlySet<string> = new Set(['a', 'au', 'aux', 'd', 'de', 'des', 'du', 'en', 'et', 'l', 'la', 'le', 'les', 'un', 'une']);
/** Les mots que cherche la saisie `s`, comme `pourLeFiltre` les lit : ses mots de liaison ne comptent que seuls. */
export function motsDuFiltre(s: string): string[] {
  const mots = pourLeFiltre(s).split(/[\s'’]+/).filter(Boolean);
  const pleins = mots.filter((m) => !MOTS_DE_LIAISON.has(m));
  return pleins.length ? pleins : mots;
}
/** L'entrée de clé `cle` dans `b`, et le chemin de ses groupes, rang par rang. */
function chercher(b: Branche, cle: string, chemin: number[] = []): { entree: Entree; chemin: number[] } | undefined {
  const entree = b.entrees?.find((e) => e.cle === cle);
  if (entree) return { entree, chemin };
  for (const [i, g] of (b.groupes ?? []).entries()) {
    const trouvee = chercher(g, cle, [...chemin, i]);
    if (trouvee) return trouvee;
  }
  return undefined;
}

/** Choisir une entrée dans un arbre de groupes (MyEdO/game#5805, MyEdO/game#5814), à la place du `<select>` natif : un
 *  `champ` qui porte le nom de la choisie (`la`), le bouton qui le vide et le chevron qui montre la liste, déroulée sous
 *  lui par `installerLesListesAChoisir`. Chaque entrée y est un bouton qui porte `attrs`, les siens et sa clé (`data-k`) ; `libre` :
 *  une saisie hors de la liste se choisit aussi, sa clé étant le texte saisi ; `coche`, le dessin `interface/fait`. */
export const listeAChoisir = (arbre: Branche, la: string, attrs: string, { libelle = '', attente = 'Choisir ou chercher', coche, libre = false }: { libelle?: string; attente?: string; coche: DessinDIcone; libre?: boolean }) => {
  const nomDeLa = chercher(arbre, la)?.entree.nom ?? (libre ? la : '');
  return `<div class="liste-a-choisir" data-primitive="listeAChoisir" data-arbre="${esc(JSON.stringify(arbre))}" data-la="${esc(la)}" data-nom="${esc(nomDeLa)}" data-attrs="${esc(attrs)}" data-coche="${esc(JSON.stringify(coche))}"${libre ? ' data-libre' : ''}><div class="tete">${
    champ(esc(libelle), 'data-filtre role="combobox" aria-expanded="false" aria-autocomplete="list" autocomplete="off"', { valeur: nomDeLa, attente })
  }<button type="button" class="vider" data-vider aria-label="Vider le champ">×</button><button type="button" class="voir" data-voir aria-label="Voir la liste"><i class="chevron"></i></button></div><div class="deroulant" role="listbox" hidden></div></div>`;
};

/** Une ligne de la liste déroulée : un groupe, ou une entrée sous le chemin de ses groupes. */
type LigneDeLaListe = { groupe: Groupe } | { entree: Entree; chemin: string };
/** La liste déroulée : sa liste, son arbre, si une de ses entrées a une fiche, les rangs des groupes ouverts, la colonne et la ligne tenues, le filtre. */
interface Deroulee { liste: HTMLElement; arbre: Branche; aDesFiches: boolean; ouverts: number[]; colonne: number; rang: number; filtre: string }
/** Les résultats d'un filtre montrés au plus. */
const RESULTATS = 600;
/** La largeur sous laquelle la liste montre une colonne à la fois, sans fiche. */
const ETROIT = '(max-width: 700px)';

/** La hauteur du panneau déroulé au plus, les largeurs de ses colonnes (`aPlat` : les résultats d'un filtre) et de sa fiche :
 *  pleines, et serrées quand la place manque ; en px de la page. */
const HAUTEUR = 400;
const COLONNE = { etroite: 200, pleine: 270, aPlat: 380 };
const FICHE = { etroite: 220, pleine: 380 };

let deroulee: Deroulee | undefined;
let ficheDe: ((liste: HTMLElement, cle: string) => string) | undefined;
/** Le dernier pointeur de la page est un doigt : il ne survole rien. */
let auDoigt = false;
/** La souris n'a pas bougé depuis la dernière frappe : la ligne venue sous elle n'est pas survolée. */
let sourisImmobile = false;

const etroit = () => !!window.matchMedia?.(ETROIT).matches;
/** Une entrée de `b`, une branche de la liste `liste`, a-t-elle une fiche à lire ? */
const aDesFiches = (liste: HTMLElement, b: Branche): boolean =>
  !!ficheDe && ((b.entrees ?? []).some((e) => ficheDe!(liste, e.cle)) || (b.groupes ?? []).some((g) => aDesFiches(liste, g)));
const champDe = (liste: HTMLElement) => liste.querySelector<HTMLInputElement>('[data-filtre]')!;
/** Les branches des colonnes : la racine, puis chaque groupe ouvert. */
function branches(d: Deroulee): Branche[] {
  const cols: Branche[] = [d.arbre];
  for (const i of d.ouverts) cols.push(cols[cols.length - 1].groupes![i]);
  return cols;
}
/** Les colonnes qu'ouvre le plus long chemin de `b`, la sienne comprise. */
const profondeur = (b: Branche): number => 1 + Math.max(0, ...(b.groupes ?? []).map(profondeur));
type Resultat = { entree: Entree; chemin: string; rang: number };
/** Les entrées de `b` dont le texte, chemin compris, contient chaque mot du filtre, chacune à son `rang` : 0 si son nom
 *  est la saisie, 1 s'il commence par elle en mots entiers, 2 s'il commence par elle, 3 s'il en contient chaque mot, 4 sinon. Chaque groupe les range par rang, et ses groupes par
 *  leur meilleure entrée, l'ordre de l'arbre départageant ; les entrées de la racine, sans en-tête, restent en tête.
 *  MyEdO/game#6554 */
function aPlat(b: Branche, mots: string[], chemin: string[] = []): Resultat[] {
  const saisie = mots.join(' ');
  const ici = (b.entrees ?? []).flatMap((entree) => {
    const nom = pourLeFiltre(entree.nom);
    const texte = pourLeFiltre([...chemin, entree.nom, entree.precision ?? ''].join(' '));
    if (!mots.every((m) => texte.includes(m))) return [];
    const rang = [nom === saisie, nom.startsWith(`${saisie} `), nom.startsWith(saisie), mots.every((m) => nom.includes(m)), true].indexOf(true);
    return [{ entree, chemin: chemin.join(' › '), rang }];
  }).sort((x, y) => x.rang - y.rang);
  const groupes = (b.groupes ?? []).map((g) => aPlat(g, mots, [...chemin, g.nom]));
  const parRang = (blocs: (typeof ici)[]) => blocs.filter((x) => x.length).sort((x, y) => x[0].rang - y[0].rang).flat();
  return chemin.length ? parRang([ici, ...groupes]) : [...ici, ...parRang(groupes)];
}
/** Le début du mot `m` que son féminin et son pluriel gardent, de quatre lettres au moins. */
const racineDuMot = (m: string): string => {
  const racine = m.replace(/(?:esse|euse|ere|ienne|rice|e)?s?$/, '');
  return racine.length < 4 ? m.slice(0, 4) : racine;
};
/** Ce que la saisie `saisie` trouve dans `arbre` : ses mots, sinon leurs racines (`racineDuMot`) ; à défaut, sous `proche`,
 *  ce qui en contient un, le mot le plus long d'abord. */
function resultats(arbre: Branche, saisie: string): { trouves: Resultat[]; proche: boolean } {
  const mots = motsDuFiltre(saisie), racines = mots.map(racineDuMot);
  for (const cherches of [mots, racines]) {
    const trouves = aPlat(arbre, cherches);
    if (trouves.length) return { trouves: trouves.slice(0, RESULTATS), proche: false };
  }
  const parMot = racines.length > 1 ? racines.filter((m) => m.length >= 4).sort((a, b) => b.length - a.length).map((m) => aPlat(arbre, [m])) : [];
  return { trouves: (parMot.find((r) => r.length) ?? []).slice(0, RESULTATS), proche: true };
}
/** Les lignes de la colonne `col` : les groupes puis les entrées de sa branche, ou les résultats du filtre. */
function lignes(d: Deroulee, col: number): LigneDeLaListe[] {
  if (d.filtre) return resultats(d.arbre, d.filtre).trouves;
  const b = branches(d)[col];
  return [...(b.groupes ?? []).map((groupe) => ({ groupe })), ...(b.entrees ?? []).map((entree) => ({ entree, chemin: '' }))];
}
/** L'entrée tenue, s'il y en a une. */
function tenue(d: Deroulee): Entree | undefined {
  const l = lignes(d, d.colonne)[d.rang];
  return l && 'entree' in l ? l.entree : undefined;
}

/** Dessine la liste déroulée : ses colonnes, chacune à son défilement, ou ses résultats sous leurs en-têtes, et la fiche
 *  de l'entrée tenue ; `montrer` : la ligne tenue défile jusqu'à la vue. */
function dessiner(d: Deroulee, montrer = false): void {
  const { liste } = d;
  const attrs = liste.dataset.attrs!;
  const coche: DessinDIcone = JSON.parse(liste.dataset.coche!);
  const ligne = (l: LigneDeLaListe, col: number, rang: number) => {
    const tenu = col === d.colonne && rang === d.rang ? ' tenue' : '';
    if ('groupe' in l) return `<div class="ligne-groupe${d.ouverts[col] === rang ? ' ouvert' : ''}${tenu}" role="option" data-col="${col}" data-ligne="${rang}"><span>${esc(l.groupe.nom)}</span><i class="chevron"></i></div>`;
    const choisie = l.entree.cle === liste.dataset.la;
    return `<button type="button" class="entree${tenu}" ${attrs}${l.entree.attrs ? ` ${l.entree.attrs}` : ''} data-k="${esc(l.entree.cle)}" role="option" aria-selected="${choisie}" data-col="${col}" data-ligne="${rang}">${ligneDeListe({ marque: puce(choisie ? coche : undefined), nom: esc(l.entree.nom), precision: l.entree.precision ? esc(l.entree.precision) : '', choisie })}</button>`;
  };
  let colonnes: string;
  if (d.filtre) {
    const { trouves, proche } = resultats(d.arbre, d.filtre);
    colonnes = `<div class="colonne">${proche && trouves.length ? '<p class="aucun">Rien de tel. Au plus près :</p>' : ''}${trouves.map((l, rang) => {
      const { chemin } = l;
      return `${chemin && trouves[rang - 1]?.chemin !== chemin ? `<div class="en-tete">${esc(chemin)}</div>` : ''}${ligne(l, 0, rang)}`;
    }).join('') || '<p class="aucun">Aucun résultat</p>'}</div>`;
  } else {
    const colonne = (col: number) => lignes(d, col).map((l, rang) => ligne(l, col, rang)).join('');
    const parent = (branches(d)[d.colonne] as Groupe).nom;
    colonnes = etroit()
      ? `<div class="colonne">${d.colonne ? `<div class="ligne-groupe remontee" data-retour><span>‹ ${esc(parent)}</span></div>` : ''}${colonne(d.colonne)}</div>`
      : branches(d).map((_, col) => `<div class="colonne">${colonne(col)}</div>`).join('');
  }
  const entree = tenue(d);
  const prendre = auDoigt && entree ? `<button type="button" class="prendre" ${attrs}${entree.attrs ? ` ${entree.attrs}` : ''} data-k="${esc(entree.cle)}">Choisir</button>` : '';
  const fiche = d.aDesFiches && !etroit() ? `<div class="fiche-de-liste">${(entree && ficheDe!(liste, entree.cle)) || `<p class="glose">${auDoigt ? 'Touchez' : 'Survolez'} une entrée pour lire sa fiche.</p>`}${prendre}</div>` : '';
  const panneau = liste.querySelector<HTMLElement>('.deroulant')!;
  const defilements = [...panneau.querySelectorAll('.colonne')].map((c) => c.scrollTop);
  panneau.innerHTML = `<div class="colonnes">${colonnes}</div>${fiche}`;
  if (!etroit()) panneau.querySelectorAll('.colonne').forEach((c, i) => { c.scrollTop = defilements[i] ?? 0; });
  panneau.hidden = false;
  poserLePanneau(d, panneau);
  champDe(liste).setAttribute('aria-expanded', 'true');
  if (montrer) panneau.querySelector('.tenue')?.scrollIntoView?.({ block: 'nearest' });
}

/** Pose le panneau déroulé `panneau` sous la tête de sa liste, hors de ce qui défile autour d'elle : en position fixe, dans
 *  le repère de ce qui le contient (une scène mise à l'échelle comprise) ; au-dessus de la tête si la place y est plus
 *  grande et qu'il ne tient pas dessous, et rentré à 8 px des bords de la vue. Sa place et la largeur de ses colonnes se
 *  prennent pour l'arbre entier, sa fiche au bord droit : une colonne ou une fiche qui s'ouvre ne déplace aucune ligne sous le pointeur. */
function poserLePanneau({ liste, arbre, aDesFiches: lisible, filtre }: Deroulee, panneau: HTMLElement): void {
  panneau.style.left = panneau.style.top = '0px';
  panneau.style.height = panneau.style.minWidth = '';
  const origine = panneau.getBoundingClientRect();
  const echelle = origine.width / panneau.offsetWidth || 1;
  const tete = liste.querySelector('.tete')!.getBoundingClientRect();
  const colonnes = filtre || etroit() ? 1 : profondeur(arbre);
  const pleine = filtre ? COLONNE.aPlat : COLONNE.pleine;
  const aDroite = (innerWidth - 8 - tete.left) / echelle;
  const fiche = lisible && !etroit() ? Math.max(FICHE.etroite, Math.min(FICHE.pleine, aDroite - colonnes * pleine)) : 0;
  const colonne = Math.min(pleine, Math.max(COLONNE.etroite, (aDroite - fiche) / colonnes), ((innerWidth - 16) / echelle - fiche) / colonnes);
  panneau.style.setProperty('--colonne', `${colonne}px`);
  panneau.style.setProperty('--fiche', `${fiche}px`);
  const largeur = etroit() ? origine.width : (colonnes * colonne + fiche) * echelle;
  panneau.style.minWidth = `${largeur / echelle}px`;
  const x = Math.max(8, Math.min(tete.left, innerWidth - 8 - largeur));
  const change = !!panneau.querySelector('.ligne-groupe, .fiche-de-liste');
  const voulue = change ? HAUTEUR * echelle : Math.min(HAUTEUR * echelle, panneau.getBoundingClientRect().height);
  const [dessous, dessus] = [innerHeight - 12 - tete.bottom, tete.top - 12];
  const enBas = voulue <= dessous || dessous >= dessus;
  const plafond = Math.min(HAUTEUR * echelle, enBas ? dessous : dessus);
  const y = enBas ? tete.bottom + 4 : tete.top - 4 - Math.min(voulue, plafond);
  panneau.style.maxHeight = `${plafond / echelle}px`;
  if (change && !enBas) panneau.style.height = panneau.style.maxHeight;
  panneau.style.left = `${(x - origine.left) / echelle}px`;
  panneau.style.top = `${(y - origine.top) / echelle}px`;
}

/** Ce qui défile, `defile`, a déplacé la liste déroulée `d` : son panneau suit son champ, comme au clavier du téléphone qui
 *  s'ouvre et le ramène en vue ; elle se replie si son champ en est sorti. */
function suivre(d: Deroulee, defile: Node): void {
  const tete = d.liste.querySelector('.tete')!.getBoundingClientRect();
  const cadre = defile instanceof Element && defile !== document.documentElement ? defile.getBoundingClientRect() : { top: 0, bottom: innerHeight };
  if (tete.bottom <= cadre.top || tete.top >= Math.min(cadre.bottom, innerHeight)) return replier(true);
  poserLePanneau(d, d.liste.querySelector<HTMLElement>('.deroulant')!);
}

/** Déroule la liste `liste`, sous le filtre `filtre` ; sans filtre, ouverte sur le chemin de la choisie. */
function derouler(liste: HTMLElement, filtre = ''): void {
  if (deroulee && deroulee.liste !== liste) replier(true);
  const arbre = JSON.parse(liste.dataset.arbre!) as Branche;
  const la = filtre ? undefined : chercher(arbre, liste.dataset.la!);
  const d: Deroulee = { liste, arbre, aDesFiches: aDesFiches(liste, arbre), ouverts: la?.chemin ?? [], colonne: la?.chemin.length ?? 0, rang: -1, filtre };
  if (la) d.rang = lignes(d, d.colonne).findIndex((l) => 'entree' in l && l.entree.cle === la.entree.cle);
  deroulee = d;
  dessiner(d, true);
}

/** Replie la liste déroulée ; `rendre` : son champ reprend le nom de la choisie. */
function replier(rendre: boolean): void {
  if (!deroulee) return;
  const { liste } = deroulee;
  deroulee = undefined;
  liste.querySelector<HTMLElement>('.deroulant')!.hidden = true;
  const champ = champDe(liste);
  champ.setAttribute('aria-expanded', 'false');
  if (rendre) champ.value = liste.dataset.nom!;
}

/** Tient la ligne `rang` de la colonne `col` ; un groupe tenu s'ouvre dans la colonne suivante si `ouvrir` ; `montrer` :
 *  la ligne défile jusqu'à la vue. */
function tenir(d: Deroulee, col: number, rang: number, ouvrir: boolean, montrer = true): void {
  const l = lignes(d, col)[rang];
  if (!l) return;
  if (!d.filtre && 'groupe' in l && ouvrir) d.ouverts = [...d.ouverts.slice(0, col), rang];
  else if (!d.filtre) d.ouverts = d.ouverts.slice(0, col);
  d.colonne = col;
  d.rang = rang;
  dessiner(d, montrer);
}

/** Le choix de l'entrée `bouton` : le champ prend son nom, la liste se replie ; le clic continue vers la page. */
function choisirLe(liste: HTMLElement, bouton: HTMLElement): void {
  const cle = bouton.dataset.k!;
  const nom = bouton.hasAttribute('data-libre') ? cle : chercher(JSON.parse(liste.dataset.arbre!) as Branche, cle)?.entree.nom ?? cle;
  liste.dataset.la = cle;
  liste.dataset.nom = nom;
  replier(false);
  champDe(liste).value = nom;
}

/** Choisit au clavier la ligne tenue : une entrée, ou un groupe qu'elle ouvre ; sans ligne tenue, la saisie d'une liste
 *  `libre` (l'entrée qu'elle nomme, sinon son texte), ou le premier résultat du filtre. */
function valider(d: Deroulee): void {
  const l = lignes(d, d.colonne)[d.rang];
  if (l && 'groupe' in l) return entrer(d);
  const panneau = d.liste.querySelector<HTMLElement>('.deroulant')!;
  if (l) return void panneau.querySelector<HTMLElement>(`.entree[data-col="${d.colonne}"][data-ligne="${d.rang}"]`)!.click();
  const texte = champDe(d.liste).value.trim();
  if (d.liste.hasAttribute('data-libre') && texte) {
    const nommee = aPlat(d.arbre, []).find((x) => pourLeFiltre(x.entree.nom) === pourLeFiltre(texte))?.entree;
    panneau.insertAdjacentHTML('beforeend', `<button type="button" hidden ${nommee ? nommee.attrs ?? '' : 'data-libre'} ${d.liste.dataset.attrs} data-k="${esc(nommee?.cle ?? texte)}"></button>`);
    return void (panneau.lastElementChild as HTMLElement).click();
  }
  if (d.filtre && lignes(d, 0).length) {
    tenir(d, 0, 0, false);
    valider(d);
  }
}

/** Entre dans le groupe tenu : il s'ouvre, et sa première ligne est tenue. */
function entrer(d: Deroulee): void {
  const col = d.colonne;
  tenir(d, col, d.rang, true);
  tenir(d, col + 1, 0, false);
}

/** Les gestes du clavier sur le champ d'une liste : ↓ ↑ parcourent, → entre dans un groupe, ← remonte, Entrée choisit,
 *  Échap replie. */
function clavier(ev: KeyboardEvent, liste: HTMLElement): void {
  const d = deroulee?.liste === liste ? deroulee : undefined;
  if (!d) {
    if (ev.key === 'ArrowDown') { ev.preventDefault(); derouler(liste); }
    return;
  }
  const n = lignes(d, d.colonne).length;
  const tenu = lignes(d, d.colonne)[d.rang];
  const pas = ev.key === 'ArrowDown' ? 1 : -1;
  if ((ev.key === 'ArrowDown' || ev.key === 'ArrowUp') && n) tenir(d, d.colonne, d.rang < 0 ? (pas > 0 ? 0 : n - 1) : (d.rang + pas + n) % n, !etroit());
  else if (ev.key === 'ArrowRight' && !d.filtre && tenu && 'groupe' in tenu) entrer(d);
  else if (ev.key === 'ArrowLeft' && !d.filtre && d.colonne > 0) tenir(d, d.colonne - 1, d.ouverts[d.colonne - 1], true);
  else if (ev.key === 'Enter') valider(d);
  else if (ev.key === 'Escape') replier(true);
  else return;
  ev.preventDefault();
}

/** Fait vivre chaque liste à choisir de la page : un clic sur le champ ou le chevron la déroule sous lui, le survol ou →
 *  d'un groupe ouvre sa colonne, la frappe la filtre à plat, multi-mots et sans accents, sous les en-têtes des groupes,
 *  les plus proches de la saisie d'abord (`aPlat`) ;
 *  la colonne de `fiche` montre la fiche de l'entrée survolée ou tenue au clavier, en HTML rendu par l'hôte ; le clic sur
 *  une entrée la choisit et poursuit vers la page ; ce qui défile hors d'elle l'emmène avec son champ (`suivre`), la vue qui change la replie. Au doigt, qui ne survole rien, le premier toucher montre la
 *  fiche, le second ou son bouton choisit. Sous 700 px,
 *  une colonne à la fois, sans fiche. Installée de nouveau
 *  sans `fiche` (un écran de la page qui en montre), elle garde celle que la page a donnée. */
export function installerLesListesAChoisir({ fiche }: { fiche?: (liste: HTMLElement, cle: string) => string } = {}): void {
  if (fiche) ficheDe = fiche;
  if (document.documentElement.hasAttribute('data-listes-a-choisir')) return;
  document.documentElement.setAttribute('data-listes-a-choisir', '');
  const listeDe = (t: EventTarget | null) => (t instanceof Element ? t.closest<HTMLElement>('.liste-a-choisir') : null);
  document.addEventListener('mousedown', (ev) => {
    if ((ev.target as Element).closest?.('.liste-a-choisir .deroulant, .liste-a-choisir .tete > button')) ev.preventDefault();
  });
  document.addEventListener('click', (ev) => {
    const cible = ev.target as Element;
    const liste = listeDe(cible);
    if (!liste) return replier(true);
    if (deroulee && deroulee.liste !== liste) replier(true);
    if (cible.closest('[data-vider]')) {
      champDe(liste).value = '';
      champDe(liste).focus();
      return derouler(liste);
    }
    if (cible.closest('[data-voir]')) {
      champDe(liste).focus();
      return deroulee ? replier(true) : derouler(liste);
    }
    if (cible.closest('[data-filtre]')) return deroulee ? undefined : derouler(liste);
    if (!deroulee) return;
    if (cible.closest('[data-retour]')) return tenir(deroulee, deroulee.colonne - 1, deroulee.ouverts[deroulee.colonne - 1], true);
    const groupe = cible.closest<HTMLElement>('.ligne-groupe');
    if (groupe) {
      tenir(deroulee, Number(groupe.dataset.col), Number(groupe.dataset.ligne), true);
      return entrer(deroulee);
    }
    const bouton = cible.closest<HTMLElement>('.deroulant button[data-k]');
    if (!bouton) return;
    const [col, rang] = [Number(bouton.dataset.col), Number(bouton.dataset.ligne)];
    const lire = auDoigt && deroulee.aDesFiches && !etroit() && bouton.hasAttribute('data-ligne') && (col !== deroulee.colonne || rang !== deroulee.rang);
    if (!lire) return choisirLe(liste, bouton);
    ev.stopPropagation();
    tenir(deroulee, col, rang, false, false);
  }, true);
  document.addEventListener('pointerover', (ev) => { auDoigt = ev.pointerType === 'touch'; }, true);
  document.addEventListener('mousemove', () => { sourisImmobile = false; }, true);
  document.addEventListener('mouseover', (ev) => {
    if (auDoigt || sourisImmobile) return;
    const l = (ev.target as Element).closest?.<HTMLElement>('.deroulant [data-ligne]');
    if (!deroulee || !l || listeDe(l) !== deroulee.liste) return;
    const col = Number(l.dataset.col);
    const rang = Number(l.dataset.ligne);
    if (col !== deroulee.colonne || rang !== deroulee.rang) tenir(deroulee, col, rang, !etroit(), false);
  });
  document.addEventListener('input', (ev) => {
    const liste = listeDe(ev.target);
    if (!liste || !(ev.target as Element).matches('[data-filtre]')) return;
    sourisImmobile = true;
    derouler(liste, (ev.target as HTMLInputElement).value.trim());
  });
  document.addEventListener('keydown', (ev) => {
    const liste = listeDe(ev.target);
    if (liste && (ev.target as Element).matches('[data-filtre]')) clavier(ev, liste);
  });
  document.addEventListener('focusout', (ev) => {
    if (deroulee && listeDe(ev.target) === deroulee.liste && listeDe(ev.relatedTarget) !== deroulee.liste) replier(true);
  });
  document.addEventListener('scroll', (ev) => {
    if (deroulee && !deroulee.liste.contains(ev.target as Node)) suivre(deroulee, ev.target as Node);
  }, true);
  addEventListener('resize', () => replier(true));
}

/** Une case à cocher : son `libelle`, ses `attrs` sur la case native, cochée ou non, le dessin de sa `coche`
 *  (`interface/fait`). */
export const caseACocher = (libelle: string, attrs: string, { cochee = false, coche }: { cochee?: boolean; coche: DessinDIcone }) =>
  `<label class="case-a-cocher" data-primitive="caseACocher"><input type="checkbox" ${attrs}${cochee ? ' checked' : ''}><i class="trou">${picto(coche, 13, '', 2.8)}</i><span>${libelle}</span></label>`;

/** Le tableau d'un profil : ses `tetes`, dessous leurs `valeurs` (HTML), en colonnes égales. */
export const tableauDeProfil = (tetes: readonly string[], valeurs: readonly string[]): string =>
  `<table class="tableau-de-profil" data-primitive="tableauDeProfil"><tr>${tetes.map((x) => `<th>${x}</th>`).join('')}</tr><tr>${valeurs.map((x) => `<td>${x}</td>`).join('')}</tr></table>`;

/** Le cadenas d'une valeur que le hasard peut changer : `fige`, il la garde ; `nom`, ce qu'il garde ; `bulle`, son effet
 *  au survol ; `dessin` : `interface/verrou`. */
export const cadenas = ({ dessin, nom, fige, bulle, attrs }: { dessin: DessinDIcone; nom: string; fige: boolean; bulle: string; attrs: string }) =>
  `<button type="button" class="cadenas${fige ? ' fige' : ''}" ${attrs} aria-pressed="${fige}" aria-label="Figer ${esc(nom)}" data-bulle="${esc(bulle)}" data-primitive="cadenas">${picto(dessin, 16)}</button>`;
