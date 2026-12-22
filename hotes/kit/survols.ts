/**
 * Les survols du kit, posés par délégation sur tout le document : la bulle (`bulle` de `./kit`) pour un mot
 * (`data-bulle`), l'aperçu (`apercu` de `./kit`) pour une chose qu'on possède ou qu'on achète (`data-apercu`, posé par
 * `apercuDe`) : son nom, sa nature, ce que valent ses lignes, son texte et, au pied, sa source, ou ce qui la refuse à sa place. La bulle se pose au-dessus de
 * ce qu'elle qualifie, dessous s'il manque la place ; l'aperçu à sa droite, à gauche s'il manque la place ; tous deux
 * restent dans l'écran, et leur pointe, dans leur bord, montre ce qu'ils qualifient. Une chose dont le détail est déjà
 * montré (la choisie, la pressée) ne pose pas son aperçu.
 */
import { apercu as apercuDuKit, bulle as bulleDuKit, esc, type Apercu } from './kit';
import { lignesDApercu } from './pages';

/** Ce qui pose sa bulle sur chaque abréviation de `glossaire` (abréviation → son sens) dans les textes d'une racine. */
export function gloserAvec(glossaire: Record<string, string>): (racine: ParentNode) => void {
  const abreviation = new RegExp(`(?<![\\p{L}\\d])(${Object.keys(glossaire).map((k) => k.replace('.', '\\.')).join('|')})(?![\\p{L}\\d])`, 'gu');
  const presente = new RegExp(abreviation.source, 'u');
  return (racine) => {
    const marcheur = document.createTreeWalker(racine, NodeFilter.SHOW_TEXT, {
      acceptNode: (n) => (n.parentElement?.closest('button, [data-bulle], [data-apercu], svg, .bulle-du-jeu, .apercu-du-jeu') || !presente.test(n.nodeValue ?? '') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT),
    });
    const noeuds: Text[] = [];
    while (marcheur.nextNode()) noeuds.push(marcheur.currentNode as Text);
    for (const n of noeuds) {
      const morceaux = document.createDocumentFragment();
      let fin = 0;
      for (const m of (n.nodeValue ?? '').matchAll(abreviation)) {
        morceaux.append(n.nodeValue!.slice(fin, m.index));
        const abbr = document.createElement('abbr');
        abbr.textContent = m[0];
        abbr.dataset.bulle = glossaire[m[0]];
        morceaux.append(abbr);
        fin = m.index! + m[0].length;
      }
      morceaux.append(n.nodeValue!.slice(fin));
      n.replaceWith(morceaux);
    }
  };
}

/** La bulle et l'aperçu de la page, posés par `installerLesSurvols`, et le rendu du texte d'un aperçu. */
interface Survols { bulle: HTMLElement; apercu: HTMLElement; texte: (texte: string) => Node[] }

function cacher({ bulle, apercu }: Survols) {
  bulle.hidden = true;
  apercu.hidden = true;
}

function poserLaBulle(bulle: HTMLElement, porteur: HTMLElement, texte: string) {
  bulle.textContent = texte;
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

/** L'élément que rend le HTML `html` du kit. */
function element(html: string): HTMLElement {
  const modele = document.createElement('template');
  modele.innerHTML = html;
  return modele.content.firstElementChild as HTMLElement;
}

function poserLApercu({ apercu, texte }: Survols, porteur: HTMLElement, a: Apercu) {
  const corps = document.createElement('div');
  corps.className = 'corps-apercu';
  const dits = [a.faits, a.texte].filter(Boolean).join('\n\n');
  if (dits) corps.append(...texte(dits));
  const rendu = element(apercuDuKit({ nom: esc(a.nom), nature: a.nature && esc(a.nature), corps: a.corps ?? `${a.lignes ? lignesDApercu(a.lignes) : ''}${dits ? corps.outerHTML : ''}`, planche: a.planche, pied: a.pied && esc(a.pied) }));
  apercu.className = `${rendu.className} apercu-du-jeu`;
  apercu.replaceChildren(...rendu.childNodes);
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

function montrer(survols: Survols, cible: EventTarget | null) {
  const el = cible instanceof Element ? cible : null;
  const porteur = el?.closest<HTMLElement>('[data-apercu], [data-bulle]');
  cacher(survols);
  if (!porteur) return;
  if (porteur.dataset.apercu && !porteur.matches(MONTREE)) {
    const a = JSON.parse(porteur.dataset.apercu) as Apercu;
    poserLApercu(survols, porteur, porteur.dataset.bulle ? { ...a, pied: porteur.dataset.bulle } : a);
  }
  else if (porteur.dataset.bulle) poserLaBulle(survols.bulle, porteur, porteur.dataset.bulle);
}

/** Pose les survols une fois pour toute la page ; `texte` rend le texte d'un aperçu dans son corps. */
export function installerLesSurvols(texte: (texte: string) => Node[]): void {
  const bulle = element(bulleDuKit(''));
  bulle.classList.add('bulle-du-jeu');
  const apercu = element(apercuDuKit({ nom: '' }));
  apercu.classList.add('apercu-du-jeu');
  const survols: Survols = { bulle, apercu, texte };
  const cacherLesSurvols = () => cacher(survols);
  cacherLesSurvols();
  document.body.append(bulle, apercu);
  document.addEventListener('mouseover', (ev) => montrer(survols, ev.target));
  document.addEventListener('focusin', (ev) => montrer(survols, ev.target));
  document.addEventListener('scroll', cacherLesSurvols, true);
  document.addEventListener('click', cacherLesSurvols, true);
}
