/** Les éléments de l'hôte (`Element`) dans les pièces de l'ancien kit d'écrans. MyEdO/game#7875 */
import type { Ton, Puce, Bouton, Choix, Saisie, Formulaire, Curseur, Jet, Plan, Element, Entite } from '../../src/hote/elements';
import { carte, rang } from './figures';
import { defile } from '../kit/pages';
import { esc, picto, type DessinDIcone, apercuDe } from '../kit/kit';
import {
  gesteDeLaPuce,
  type DessinsDeLHote,
  designe,
  type GesteDePage,
  gesteDuBouton,
  saisieALaPlace,
  attenteDes,
  quiJette,
  dessinDuPlan,
  lieuDesigne,
} from '../kit/elements';
import { listeAChoisir, segments, champ } from '../kit/saisies';
import { rubrique, glose, nom, ligne } from '../kit/textes';
import { sceau } from '../kit/marques';
import { sensDuJet } from './jet';
import { separateur } from '../kit/listes';
import { type GenreDeChose, mention, type Reserve, plaque, d10, etiquette, jauge } from './primitives';

/** La teinte du kit d'un ton. */
export const TEINTE: Record<Ton, '' | 'or' | 'cire' | 'fer'> = { neutre: '', reussite: 'or', echec: 'cire', alerte: 'cire', ferme: 'fer' };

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
