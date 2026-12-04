/**
 * LES ÉLÉMENTS DE LA VUE DANS LES PIONS (#5205) : le renderer web des éléments communs aux hôtes (`Element`,
 * `src/hote/elements.ts`), chaque type dans les primitives du kit, et les zones d'un écran (`ZonesDeLEcran`) dans
 * l'ordre où elles se disposent. Aucun libellé : chaque texte vient de l'élément. Un élément qui se joue porte son `Jeu`
 * en JSON (`data-jeu`), celui que Godot reçoit aussi ; un formulaire se lit à l'instant où il se joue (`jeuDuClic`).
 */
import type { ZonesDeLEcran, ZonesDeLaSuite } from '../../src/hote/ecran';
import type { Appel, Bouton, Choix, Curseur, Element, Formulaire, Jet, Jeu, Plan, Saisie, Ton } from '../../src/hote/elements';
import { cadre, esc, jauge, picto, plaque } from '../kit/kit';
import { d10 } from '../kit/marques';
import { defile } from '../kit/pages';
import { champ, segments } from '../kit/saisies';
import { etiquette, glose, ligne, nom, rubrique } from '../kit/textes';
import { groupeDuDecor, poseDuSymbole, refDesMotifs, symbolesDesMotifs, type MotifsDuProjet } from './carte';

/** Les dessins que l'hôte tient, par id : le tracé d'une icône (`picto`), le `<svg>` d'un fond, celui d'un paysage de
 *  ses couches, le portrait d'un combattant, les symboles des plans (`MotifsDuProjet`) et le cadre de leur décor. */
export interface DessinsDeLHote {
  icone: (id: string) => string;
  fond: (id: string) => string;
  paysage: (couches: readonly string[]) => string;
  portrait: (combattant: string) => string;
  motifs: MotifsDuProjet;
  decor: { largeur: number; hauteur: number };
}

/** La teinte du kit d'un ton. */
const TEINTE: Record<Ton, '' | 'or' | 'cire' | 'fer'> = { neutre: '', reussite: 'or', echec: 'cire', alerte: 'cire', ferme: 'fer' };

/** Les attributs qui nomment un élément : son type, son id, son ton, et son détail en bulle. */
const nomme = (type: string, id: string, ton: Ton | null = null, detail: string | null = null) =>
  `data-element="${esc(type)}" data-id="${esc(id)}"${ton ? ` data-ton="${ton}"` : ''}${detail ? ` data-bulle="${esc(detail)}"` : ''}`;

/** Les attributs d'un geste : son jeu en JSON. */
const joue = (jeu: Jeu) => `data-jeu="${esc(JSON.stringify(jeu))}"`;

/** Un bouton en plaque : son jeu, pressé, en focus (armé), fermé de son refus, dit sous lui. */
const bouton = (b: Bouton, d: DessinsDeLHote, taille: 'petite' | 'moyenne' = 'moyenne') =>
  plaque(esc(b.libelle), `${nomme('bouton', b.id)} ${joue(b.jeu)} aria-pressed="${b.presse}"`, {
    armee: b.focus, fermee: b.refus !== null, titre: esc(b.refus ?? b.detail ?? ''), icone: b.icone ? d.icone(b.icone) : '', taille,
  }) + (b.refus ? glose({ texte: esc(b.refus), variante: 'avertissement' }) : '');

/** Un choix : son libellé, puis chacune de ses valeurs en plaque ; une liste défile. */
const choix = (c: Choix, d: DessinsDeLHote) => {
  const valeurs = c.valeurs.map((v) => bouton(v, d, 'petite')).join('');
  return `<div ${nomme(c.type, c.id, c.ton)}>${rubrique({ texte: `${c.icone ? picto(d.icone(c.icone), 15) : ''}${esc(c.libelle)}` })}${c.type === 'liste' ? defile(valeurs) : valeurs}${c.refus ? glose({ texte: esc(c.refus), variante: 'avertissement' }) : ''}</div>`;
};

/** Une saisie, dans sa place qui dit son type, son argument et s'il est optionnel. */
function saisie(s: Saisie): string {
  const place = (corps: string, valeurs = '') =>
    `<div ${nomme(s.type, s.id)} data-saisie="${s.type}" data-nom="${esc(s.nom)}" data-optionnel="${s.optionnel}"${valeurs}>${corps}</div>`;
  switch (s.type) {
    case 'fixe': return place('', ` data-valeur="${esc(JSON.stringify(s.valeur))}"`);
    case 'saisieChoix': return place(
      `${rubrique({ texte: esc(s.libelle) })}${segments(s.valeurs.map((v, i) => [String(i), esc(v.libelle), v.refus] as const), String(s.valeurs.findIndex((v) => v.presse)), 'data-a="valeur"')}`,
      ` data-valeurs="${esc(JSON.stringify(s.valeurs.map((v) => v.valeur)))}"`,
    );
    case 'saisieNombre': return place(champ(esc(s.libelle), `min="${s.min}" max="${s.max}" step="${s.pas}"`, { valeur: String(s.valeur), nature: 'nombre' }));
    case 'saisieTexte':
    case 'saisieJson': return place(champ(esc(s.libelle), '', { valeur: s.valeur }));
    case 'saisieMultiligne': return place(champ(esc(s.libelle), '', { valeur: s.valeur, nature: 'lignes' }));
    case 'saisieObjet': return place(`${rubrique({ texte: esc(s.libelle) })}${s.champs.map(saisie).join('')}`);
  }
}

/** Un formulaire : son libellé, ses saisies dans l'ordre des arguments de son verbe, puis la plaque qui le joue. */
const formulaire = (f: Formulaire) =>
  `<form ${nomme('formulaire', f.id)} data-verbe="${esc(f.verbe)}">${f.champs.map(saisie).join('')}${plaque(esc(f.libelle), 'data-a="formulaire"', { armee: f.focus, fermee: f.refus !== null, titre: esc(f.refus ?? '') })}${f.refus ? glose({ texte: esc(f.refus), variante: 'avertissement' }) : ''}</form>`;

/** Un curseur : son libellé et le nombre réglé, son verbe et ses arguments posés sur sa place. */
const curseur = (c: Curseur) =>
  `<div ${nomme('curseur', c.id, c.ton, c.refus)} data-curseur="${esc(JSON.stringify({ type: c.verbe, args: c.arguments }))}">${champ(esc(c.libelle), `min="${c.min}" max="${c.max}" step="${c.pas}"${c.refus ? ' disabled' : ''}`, { valeur: String(c.valeur), nature: 'nombre' })}</div>`;

/** Un jet : qui jette et ce qu'il jette, le nombre à atteindre, le dé tombé, les DR et le verdict, puis ses
 *  modificateurs ; la composition de la cible en bulle. */
const jet = (j: Jet, d: DessinsDeLHote) =>
  `<div ${nomme('jet', j.id, j.ton, j.detail)}>${j.combattant ? d.portrait(j.combattant) : ''}${rubrique({ texte: esc(j.libelle), note: j.qui ? esc(j.qui) : '' })}`
  + `${j.cible === null ? '' : etiquette({ texte: esc(j.cible), variante: 'compte' })}${j.resultat === null ? '' : d10(esc(j.resultat))}`
  + `${j.dr === null ? '' : etiquette({ texte: esc(j.dr), variante: 'compte' })}${j.verdict === null ? '' : etiquette({ texte: esc(j.verdict), teinte: TEINTE[j.ton] })}`
  + `${dessinerLesElements(j.modificateurs, d)}</div>`;

/** Un plan : son décor, ses traits et ses points dans le cadre de son décor, l'esquisse et le surlignage de l'éditeur ;
 *  puis, sous le plan, les éléments de chaque point. */
function plan(p: Plan, d: DessinsDeLHote): string {
  const { largeur: L, hauteur: H } = d.decor;
  const { motifs } = d;
  const cote = p.symbole * L;
  const ref = refDesMotifs([...p.points.flatMap((x) => (x.symbole ? [x.symbole] : [])), ...p.decor.poses.map((x) => x.symbole)], `${p.id}/`);
  const point = new Map(p.points.map((x) => [x.id, [x.x * L, x.y * H] as const]));
  const traits = p.traits.map((t) => {
    const [x1, y1] = point.get(t.de)!;
    const [x2, y2] = point.get(t.vers)!;
    return `<line data-id="${esc(t.id)}" data-ton="${t.ton}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/>`;
  });
  const points = p.points.map((x) => {
    const [px, py] = point.get(x.id)!;
    return `<g data-id="${esc(x.id)}" data-ton="${x.ton}"><title>${esc(x.nom)}</title>${x.symbole ? poseDuSymbole(ref.get(x.symbole)!, motifs, px, py, cote) : `<circle cx="${px}" cy="${py}" r="${cote / 4}"/>`}<text x="${px}" y="${py + cote}">${esc(x.nom)}</text></g>`;
  });
  const esquisse = p.esquisse ? `<polyline data-esquisse="${p.esquisse.outil}" points="${p.esquisse.points.map((e) => `${e.x * L},${e.y * H}`).join(' ')}"/>` : '';
  const svg = `<svg viewBox="0 0 ${L} ${H}" role="img">`
    + `<defs>${symbolesDesMotifs(ref, motifs)}</defs>${groupeDuDecor(p.decor, ref, motifs, L, H, cote)}`
    + `<g>${traits.join('')}</g><g>${points.join('')}</g>${esquisse}${p.surligne ?? ''}</svg>`;
  const sous = p.points.filter((x) => x.elements.length).map((x) => `<div ${nomme('point', x.id, x.ton)}>${nom({ texte: esc(x.nom), taille: 'petit' })}${dessinerLesElements(x.elements, d)}</div>`);
  return `<div ${nomme('plan', p.id)}>${svg}${sous.join('')}</div>`;
}

/** Un élément dans les primitives du kit. */
function element(e: Element, d: DessinsDeLHote): string {
  switch (e.type) {
    case 'ligne': return `<div ${nomme('ligne', e.id, e.ton, e.detail)}>${glose({ texte: esc(e.texte), variante: e.ton === 'echec' || e.ton === 'alerte' ? 'avertissement' : 'courante' })}</div>`;
    case 'puce': return e.jeu
      ? plaque(esc(e.libelle), `${nomme('puce', e.id, e.ton)} ${joue(e.jeu)}`, { taille: 'petite', prix: e.valeur === null ? '' : esc(e.valeur), titre: esc(e.detail ?? '') })
      : `<span ${nomme('puce', e.id, e.ton, e.detail)}>${etiquette({ texte: esc(e.libelle), teinte: TEINTE[e.ton], ...(e.valeur === null ? {} : { valeur: esc(e.valeur) }) })}</span>`;
    case 'jauge': return `<div ${nomme('jauge', e.id, e.ton)}>${ligne({ libelle: esc(e.libelle), valeur: esc(e.texte), variante: 'mesure', format: 'nombre', dessous: jauge(e.courant / Math.max(1, e.max)) })}</div>`;
    case 'jet': return jet(e, d);
    case 'entite': return `<div ${nomme('entite', e.id, e.ton)}>${nom({ texte: esc(e.nom), taille: 'petit' })}${dessinerLesElements(e.elements, d)}</div>`;
    case 'plan': return plan(e, d);
    case 'portrait': return `<div ${nomme('portrait', e.id)}>${d.portrait(e.combattant)}</div>`;
    case 'icone': return `<span ${nomme('icone', e.id)}>${picto(d.icone(e.icone))}</span>`;
    case 'fond': return `<div ${nomme('fond', e.id)}>${d.fond(e.fond)}</div>`;
    case 'paysage': return `<div ${nomme('paysage', e.id)}>${d.paysage(e.paysage)}</div>`;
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

/** Les zones d'un écran dans l'ordre de leur disposition : un panneau par surface, ses zones dans l'ordre. */
const PANNEAUX: readonly (readonly (keyof ZonesDeLEcran | keyof ZonesDeLaSuite)[])[] = [
  ['fenetre.etape', 'fenetre.corps', 'fenetre.reglages', 'fenetre.gestes'],
  ['combat.tour', 'combat.avis', 'combat.actif', 'combat.apercu', 'combat.offres', 'combat.rapides'],
  ['dialogue.orateur', 'dialogue.replique', 'dialogue.reponses'],
  ['exploration.gestes'],
  ['groupe.heros', 'groupe.gestes'],
  ['creation.corps', 'creation.gestes'],
  ['fiche.porteur', 'fiche.gestes', 'fiche.profil', 'fiche.sections', 'fiche.source', 'fiche.objet'],
  ['compendium.gestes', 'compendium.familles', 'compendium.categories', 'compendium.recherche', 'compendium.liste', 'compendium.fiche'],
  ['journal.lignes'],
];

/** Le titre de chaque panneau qui en a un, par sa première zone : la zone qui le porte. */
const TITRES: Partial<Record<string, 'fenetre.titre' | 'creation.titre' | 'journal.titre'>> = {
  'fenetre.etape': 'fenetre.titre', 'creation.corps': 'creation.titre', 'journal.lignes': 'journal.titre',
};

/** Les zones `zones` d'un écran, chaque panneau qui montre quelque chose dans un cadre du kit, son titre au ruban. */
export function dessinerLesZones(zones: ZonesDeLEcran & Partial<ZonesDeLaSuite>, d: DessinsDeLHote): string {
  return PANNEAUX.flatMap((panneau) => {
    const titre = TITRES[panneau[0]];
    const ruban = titre ? zones[titre].map((l) => (l.type === 'entite' ? `${dessinerLesElements(l.elements, d)}${esc(l.nom)}` : esc(l.texte))).join('') : '';
    const corps = panneau.flatMap((z) => {
      const els = zones[z] ?? [];
      return els.length ? [`<div data-zone="${z}">${dessinerLesElements(els, d)}</div>`] : [];
    });
    return corps.length || ruban ? [cadre(corps.join(''), { ruban, fond: 'parchemin' })] : [];
  }).join('');
}

/** Le texte `texte` lu en JSON, `null` s'il est illisible (`JSON.parse_string`, `saisie.gd`). */
function jsonLu(texte: string): unknown {
  try {
    return JSON.parse(texte);
  } catch {
    return null;
  }
}

/** La valeur lue de la saisie `place`, `undefined` laissée vide ; un champ d'une saisie `saisieObjet` laissé vide en
 *  est absent s'il est optionnel, `null` s'il est requis (`Saisie.objet`, `saisie.gd`). */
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

/** Les saisies posées directement dans `racine`, dans leur ordre. */
const saisiesDe = (racine: HTMLElement): HTMLElement[] => [...racine.children].filter((c): c is HTMLElement => c instanceof HTMLElement && c.dataset.saisie !== undefined);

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

/** Le jeu que joue un clic sur `cible` : celui de l'élément pressé, une case du plateau en SVG comprise, ou l'appel du
 *  formulaire dont la plaque est pressée ; `null` sur un élément fermé ou qui ne se joue pas. La valeur pressée d'une
 *  saisie à choix devient la valeur tenue. */
export function jeuDuClic(cible: EventTarget | null): Jeu | null {
  if (!(cible instanceof Element)) return null;
  const presse = cible.closest<HTMLButtonElement>('button');
  if (presse?.disabled) return null;
  if (presse?.dataset.a === 'valeur') {
    presse.parentElement!.querySelectorAll('button').forEach((b) => {
      b.setAttribute('aria-pressed', String(b === presse));
      b.classList.toggle('la', b === presse);
    });
    return null;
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

/** Branche sur `racine` les clics et les réglages de ses éléments, chaque jeu remis à `jouer`. */
export function brancherLesElements(racine: HTMLElement, jouer: (jeu: Jeu) => void): void {
  racine.addEventListener('click', (ev) => {
    const jeu = jeuDuClic(ev.target);
    if (jeu) {
      ev.preventDefault();
      jouer(jeu);
    }
  });
  racine.addEventListener('change', (ev) => {
    const jeu = jeuDuCurseur(ev.target);
    if (jeu) jouer(jeu);
  });
}
