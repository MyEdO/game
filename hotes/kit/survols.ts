/**
 * Les survols du kit, posés par délégation sur tout le document : la bulle (`bulle` de `./kit`) pour un mot
 * (`data-bulle`), l'aperçu (`apercu` de `./kit`) pour une chose qu'on possède ou qu'on achète (`data-apercu`, posé par
 * `apercuDe`) : son nom, sa nature, ce que valent ses lignes, son texte et, au pied, sa source, ou ce qui la refuse à sa place. La bulle se pose au-dessus de
 * ce qu'elle qualifie, dessous s'il manque la place ; l'aperçu à sa droite, à gauche s'il manque la place ; tous deux
 * restent dans l'écran, et leur pointe, dans leur bord, montre ce qu'ils qualifient. Une chose dont le détail est déjà
 * montré (la choisie, la pressée) ne pose pas son aperçu. Au doigt, un toucher bref montre ce qui ne se joue pas et le geste
 * refusé, un appui long montre aussi ce qui se joue, sans le jouer ; le toucher suivant cache. MyEdO/game#7513
 */
import { argentEnPieces, enPieces, SOMME } from './argent';
import { apercu as apercuDuKit, bulle as bulleDuKit, esc, type Apercu } from './kit';
import type { DessinsDeLHote } from './elements';
import { lignesDApercu, prose, type LecteurDeTable } from './pages';
import { chosesLuesDeScene, regardeeDeScene } from './piecesDeScene';

/** L'espace d'une ponctuation haute ou d'un guillemet de `texte`, insécable : la ligne ne se coupe ni avant l'une, ni à
 *  l'intérieur des autres. */
const insecables = (texte: string): string => texte.replace(/(?<=\S) (?=[»:;!?])|(?<=«) |(?<=\d) (?=(?:CO|sc|couronnes?|pistoles?|sous?|j|km|m|L|Enc|DR|PX|%)(?![\p{L}\d]))|(?<=\d CO) (?=\d)/gu, '\u00a0');

/** Ce dont le texte ne se met pas en forme : une saisie, qui reste au joueur, et ce qui n'est pas du texte. */
const BRUT = 'textarea, style, script';
/** Ce qui ne porte que du texte nu, ou l'argent déjà en pièces : aucun mot ne s'y remplace. */
const SANS_ELEMENT = `${BRUT}, option, svg, .en-pieces`;
/** L'élément que rend le HTML `html` du kit. */
function element(html: string): HTMLElement {
  const modele = document.createElement('template');
  modele.innerHTML = html;
  return modele.content.firstElementChild as HTMLElement;
}

/** Remplace chaque `motif` des textes d'une racine, hors de `sauf` (« , sélecteur »), par l'élément que `faire` en tire ; un texte posé à même une boîte
 *  flexible ou une grille y reste une seule pièce. */
function remplacerLesMots(racine: ParentNode, motif: RegExp, sauf: string, faire: (m: RegExpMatchArray) => HTMLElement): void {
  const marcheur = document.createTreeWalker(racine, NodeFilter.SHOW_TEXT);
  const noeuds: { n: Text; mots: RegExpMatchArray[] }[] = [];
  while (marcheur.nextNode()) {
    const n = marcheur.currentNode as Text, mots = [...n.data.matchAll(motif)];
    if (mots.length && !n.parentElement?.closest(`${SANS_ELEMENT}${sauf}`)) noeuds.push({ n, mots });
  }
  for (const { n, mots } of noeuds) {
    const morceaux = document.createDocumentFragment();
    let fin = 0;
    for (const m of mots) {
      morceaux.append(n.data.slice(fin, m.index), faire(m));
      fin = m.index! + m[0].length;
    }
    morceaux.append(n.data.slice(fin));
    if (n.parentElement && /flex|grid/.test(getComputedStyle(n.parentElement).display)) {
      const texte = document.createElement('span');
      texte.append(morceaux);
      n.replaceWith(texte);
    } else n.replaceWith(morceaux);
  }
}

/** Met en forme les textes d'une racine : leurs espaces insécables (`insecables`), et leurs sommes en pièces (`argentEnPieces`) ; ceux d'une saisie restent au joueur. */
export function mettreEnForme(racine: ParentNode): void {
  const marcheur = document.createTreeWalker(racine, NodeFilter.SHOW_TEXT);
  while (marcheur.nextNode()) {
    const n = marcheur.currentNode as Text, dit = insecables(n.data);
    if (dit !== n.data && !n.parentElement?.closest(BRUT)) n.data = dit;
  }
  remplacerLesMots(racine, SOMME, '', (m) => element(argentEnPieces(enPieces(m))));
}

/** Ce qui met en forme les textes d'une racine (`mettreEnForme`), puis y pose sa bulle sur chaque abréviation de `glossaire` (abréviation → son sens). */
export function gloserAvec(glossaire: Record<string, string>): (racine: ParentNode) => void {
  const abreviation = new RegExp(`(?<![\\p{L}\\d])(${Object.keys(glossaire).map((k) => k.replace('.', '\\.')).join('|')})(?![\\p{L}\\d])`, 'gu');
  return (racine) => {
    mettreEnForme(racine);
    remplacerLesMots(racine, abreviation, ', button, [data-bulle], [data-apercu], .bulle-du-jeu, .apercu-du-jeu', ([mot]) => {
      const abbr = document.createElement('abbr');
      abbr.textContent = mot;
      abbr.dataset.bulle = glossaire[mot];
      return abbr;
    });
  };
}

/** Ce que rend `gloser` d'une ligne de texte, repris d'un coup quand elle revient : un journal repose toutes les siennes à chaque pas. */
export function gloserUneFois(gloser: (ligne: HTMLElement) => void): (ligne: HTMLElement) => void {
  const glosees = new Map<string, string>();
  return (ligne) => {
    const brute = ligne.innerHTML, glosee = glosees.get(brute);
    if (glosee !== undefined) { ligne.innerHTML = glosee; return; }
    gloser(ligne);
    glosees.set(brute, ligne.innerHTML);
  };
}

/** La bulle et l'aperçu de la page, posés par `installerLesSurvols`, ce qui lit les tables du texte d'un aperçu, et ce qu'ils qualifient, là où il était quand ils l'ont montré. */
interface Survols { bulle: HTMLElement; apercu: HTMLElement; table?: LecteurDeTable; dessins?: DessinsDeLHote; montre?: { porteur: HTMLElement; ou: DOMRect } }

function cacher({ bulle, apercu }: Survols) {
  bulle.hidden = true;
  apercu.hidden = true;
}

function poserLaBulle(bulle: HTMLElement, porteur: HTMLElement, texte: string) {
  bulle.textContent = texte;
  mettreEnForme(bulle);
  bulle.hidden = false;
  const r = porteur.getBoundingClientRect();
  const q = bulle.getBoundingClientRect();
  const dessous = r.top - q.height - 11 < 4;
  const x = Math.max(6, Math.min(window.innerWidth - q.width - 6, r.left + r.width / 2 - q.width / 2));
  bulle.classList.toggle('dessous', dessous);
  bulle.style.left = `${x}px`;
  bulle.style.top = `${dessous ? r.bottom + 11 : r.top - q.height - 11}px`;
  const course = Math.max(0, q.width / 2 - 10);
  bulle.style.setProperty('--pointe', `${Math.max(-course, Math.min(course, r.left + r.width / 2 - (x + q.width / 2)))}px`);
}

/** L'aperçu `a` d'une chose du livre en scène : elle, ses faits à leur dessin, son texte, sa source. */
function apercuEnScene(a: Apercu, d: DessinsDeLHote): string {
  const lignes = a.lignes ?? [], faits = lignes.filter((l) => l.icone), comptes = lignes.filter((l) => !l.icone);
  return `<div class="gs-apercu">${regardeeDeScene({ dessin: a.icone, nom: a.nom, sous: a.nature }, d)}${chosesLuesDeScene(faits.map((l) => ({ dessin: l.icone, nom: l.nom, valeur: l.valeur })), d)}${comptes.length ? lignesDApercu(comptes) : ''}${
    a.faits || a.texte ? `<div class="corps-apercu">${prose([[a.faits, a.texte].filter(Boolean).join('\n\n')], 'aperçu', { table: d.table })}</div>` : ''}${a.pied ? `<div class="pied">${esc(a.pied)}</div>` : ''}</div>`;
}

function poserLApercu({ apercu, table, dessins }: Survols, porteur: HTMLElement, a: Apercu) {
  const dits = [a.faits, a.texte].filter(Boolean).join('\n\n');
  const rendu = element(dessins && !a.corps && !a.planche ? apercuEnScene(a, dessins) : apercuDuKit({ nom: esc(a.nom), nature: a.nature && esc(a.nature), corps: a.corps ?? `${a.lignes ? lignesDApercu(a.lignes) : ''}${dits ? `<div class="corps-apercu">${prose([dits], 'aperçu', { table })}</div>` : ''}`, planche: a.planche, pied: a.pied && esc(a.pied) }));
  apercu.className = `${rendu.className} apercu-du-jeu`;
  apercu.replaceChildren(...rendu.childNodes);
  mettreEnForme(apercu);
  apercu.hidden = false;
  const r = porteur.getBoundingClientRect();
  const q = apercu.getBoundingClientRect();
  const cote = r.right + 14 + q.width <= window.innerWidth - 6 ? 'vers-gauche' : r.left - 14 - q.width >= 6 ? 'vers-droite'
    : r.bottom + 14 + q.height <= window.innerHeight - 6 ? 'vers-haut' : 'vers-bas';
  const lateral = cote === 'vers-gauche' || cote === 'vers-droite';
  const x = cote === 'vers-gauche' ? r.right + 14 : cote === 'vers-droite' ? r.left - 14 - q.width
    : Math.max(6, Math.min(window.innerWidth - q.width - 6, r.left + r.width / 2 - q.width / 2));
  const y = lateral ? Math.max(6, Math.min(window.innerHeight - q.height - 6, r.top + r.height / 2 - 30))
    : cote === 'vers-haut' ? r.bottom + 14 : Math.max(6, r.top - 14 - q.height);
  for (const c of ['vers-gauche', 'vers-droite', 'vers-haut', 'vers-bas']) apercu.classList.toggle(c, c === cote);
  apercu.style.left = `${x}px`;
  apercu.style.top = `${y}px`;
  apercu.style.setProperty('--pointe', `${lateral ? Math.max(10, Math.min(q.height - 26, r.top + r.height / 2 - y - 8)) : Math.max(10, Math.min(q.width - 26, r.left + r.width / 2 - x - 8))}px`);
}

/** Ce dont le détail est déjà à l'écran : la chose choisie ou pressée (`choisie` de `ligneDeListe` et de `carte`,
 *  `aria-pressed`, la case `marquee` de `caseDeCarac`) ; son aperçu ne se pose pas, sa bulle de refus si. */
export const MONTREE = '.choisie, .marquee, [aria-pressed="true"]';

/** Montre l'aperçu ou la bulle de ce qui porte `cible`, à la place des précédents ; rend s'il a de quoi montrer. */
function montrer(survols: Survols, cible: EventTarget | null): boolean {
  const el = cible instanceof Element ? cible : null;
  const porteur = el?.closest<HTMLElement>('[data-apercu], [data-bulle]');
  cacher(survols);
  if (!porteur) return false;
  survols.montre = { porteur, ou: porteur.getBoundingClientRect() };
  if (porteur.dataset.apercu && !porteur.matches(MONTREE)) {
    const a = JSON.parse(porteur.dataset.apercu) as Apercu;
    poserLApercu(survols, porteur, porteur.dataset.bulle ? { ...a, pied: porteur.dataset.bulle } : a);
  }
  else if (porteur.dataset.bulle) poserLaBulle(survols.bulle, porteur, porteur.dataset.bulle);
  return !survols.bulle.hidden || !survols.apercu.hidden;
}

/** Ce qu'un toucher bref joue. */
const JOUABLE = 'button, summary, a[href], [role="button"], [data-jeu], [data-a], [data-geste], input, select, textarea, label';
/** Un appui du doigt est long au bout de `duree` ms ; au-delà de `glisse` px, il défile ou glisse et ne montre rien. */
const APPUI_LONG = { duree: 450, glisse: 10 };

/** Montre au doigt ce que la souris montre au survol, et rend à ce qui s'ouvre au clic droit (`data-menu`) ce clic droit
 *  pour un appui long ; rend ce que le clic qui suit devient : `jouer`, `garder` ce que
 *  le toucher a montré, ou `retenir` le geste que l'appui long a montré. */
function brancherLeToucher(survols: Survols, vie: AbortSignal | undefined): () => 'jouer' | 'garder' | 'retenir' {
  let appui: { id: number; x: number; y: number; minuteur: ReturnType<typeof setTimeout> } | null = null;
  let suite: 'jouer' | 'garder' | 'retenir' = 'jouer';
  const lacher = () => {
    clearTimeout(appui?.minuteur);
    appui = null;
  };
  document.addEventListener('pointerdown', (ev) => {
    lacher();
    suite = 'jouer';
    if (ev.pointerType !== 'touch') return;
    cacher(survols);
    if (!ev.isPrimary) return;
    appui = { id: ev.pointerId, x: ev.clientX, y: ev.clientY, minuteur: setTimeout(() => {
      const menu = ev.target instanceof Element ? ev.target.closest('[data-menu]') : null;
      menu?.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true }));
      if (menu || montrer(survols, ev.target)) suite = 'retenir';
    }, APPUI_LONG.duree) };
  }, { capture: true, signal: vie });
  document.addEventListener('pointermove', (ev) => {
    if (appui && appui.id === ev.pointerId && Math.hypot(ev.clientX - appui.x, ev.clientY - appui.y) > APPUI_LONG.glisse) lacher();
  }, { capture: true, signal: vie });
  document.addEventListener('pointercancel', lacher, { capture: true, signal: vie });
  document.addEventListener('pointerup', (ev) => {
    if (appui?.id !== ev.pointerId) return;
    lacher();
    const geste = ev.target instanceof Element ? ev.target.closest(JOUABLE) : null;
    if (suite === 'jouer' && (!geste || geste.matches(':disabled')) && montrer(survols, ev.target)) suite = 'garder';
  }, { capture: true, signal: vie });
  document.addEventListener('contextmenu', (ev) => {
    if (suite === 'retenir') ev.preventDefault();
  }, { capture: true, signal: vie });
  return () => suite;
}

/** Pose les survols une fois pour toute la page, le temps de `vie`, sans elle celui du document ; `table` lit les tables du
 *  texte d'un aperçu (`prose`) ; avec `dessins`, l'aperçu est celui des écrans en scène. */
export function installerLesSurvols({ table, dessins, vie }: { table?: LecteurDeTable; dessins?: DessinsDeLHote; vie?: AbortSignal } = {}): void {
  const bulle = element(bulleDuKit(''));
  bulle.classList.add('bulle-du-jeu');
  const apercu = element(apercuDuKit({ nom: '' }));
  apercu.classList.add('apercu-du-jeu');
  const survols: Survols = { bulle, apercu, table, dessins };
  const cacherLesSurvols = () => cacher(survols);
  cacherLesSurvols();
  document.body.append(bulle, apercu);
  vie?.addEventListener('abort', () => { bulle.remove(); apercu.remove(); });
  const suiteDuToucher = brancherLeToucher(survols, vie);
  // Le survol qu'un doigt fait naître après son toucher ne montre rien : `brancherLeToucher` l'a fait.
  let doigt = false;
  for (const type of ['pointerdown', 'pointermove'] as const) document.addEventListener(type, (ev) => { doigt = ev.pointerType === 'touch'; }, { capture: true, signal: vie });
  document.addEventListener('mouseover', (ev) => { if (!doigt) montrer(survols, ev.target); }, { signal: vie });
  let parcourt = false;
  document.addEventListener('keydown', (ev) => { parcourt = ev.key === 'Tab' || ev.key.startsWith('Arrow'); }, { capture: true, signal: vie });
  document.addEventListener('pointerdown', () => { parcourt = false; }, { capture: true, signal: vie });
  document.addEventListener('focusin', (ev) => { if (parcourt) montrer(survols, ev.target); }, { signal: vie });
  document.addEventListener('scroll', () => {
    const { porteur, ou } = survols.montre ?? {}, la = porteur?.getBoundingClientRect();
    if (la?.x !== ou?.x || la?.y !== ou?.y) cacherLesSurvols();
  }, { capture: true, signal: vie });
  document.addEventListener('click', (ev) => {
    const suite = suiteDuToucher();
    if (suite === 'jouer' || !ev.detail) return cacherLesSurvols();
    if (suite === 'retenir') {
      ev.preventDefault();
      ev.stopImmediatePropagation();
    }
  }, { capture: true, signal: vie });
}
