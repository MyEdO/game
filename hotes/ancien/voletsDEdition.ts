/** Les volets de l'éditeur de campagne. MyEdO/game#6789, #5236 */
import type { ZonesDeLEditeur } from '../../src/hote/editeur/zones';
import type { Bouton, Choix, Plan } from '../../src/hote/elements';
import { bouton, dessinerLesElements } from './elements';
import { gesteDuBouton, type DessinsDeLHote } from '../kit/elements';
import { cadre, onglets } from './primitives';
import { esc, picto } from '../kit/kit';
import { ligneDeListe } from '../kit/listes';
import { defile } from '../kit/pages';
import { champ, motsDuFiltre, pourLeFiltre } from '../kit/saisies';
import { glose } from '../kit/textes';

/** Les pictogrammes de la palette de scène et de la carte, par mode de l'outil. */
const PICTOS = {
  selection: 'outil-de-carte/selection', terrain: 'outil-de-carte/peindre', hauteur: 'outil-de-carte/hauteur',
  arete: 'outil-de-carte/mur', escalier: 'outil-de-carte/volee', crenelage: 'outil-de-carte/crenelage',
  prop: 'outil-de-carte/decor', personnage: 'outil-de-carte/personnage', navire: 'voyage/navire-a-voile',
  emplacement: 'objet/baliste', heroStart: 'outil-de-carte/depart', entree: 'outil-de-carte/porte',
  architecture: 'scenario/ville', zone: 'outil-de-carte/zone', casesDeZone: 'outil-de-carte/zone', gomme: 'outil-de-carte/gomme',
  lieu: 'outil-de-carte/epingle', chemin: 'outil-de-carte/chemin', epingler: 'interface/etoile',
  motif: 'outil-de-carte/decor', etendue: 'outil-de-carte/peindre', trace: 'interface/editer', region: 'outil-de-carte/zone',
};

function iconeDeLOutil(b: Bouton): string {
  if (b.icone) return b.icone;
  if (!('edition' in b.jeu) || b.jeu.edition.geste !== 'outil') return 'interface/editer';
  const o = b.jeu.edition.outil;
  return PICTOS[o.mode === 'entite' ? o.kind : o.mode];
}

interface Volet {
  cle: string;
  titre: string;
  classe: string;
  contenu: string;
}

/** Un choix de la palette ou d'une liste. L'intention, son refus et l'état pressé suivent le bouton de la zone. */
function choisir(c: Choix, classe: string, rendre: (b: Bouton) => string): string {
  const valeurs = c.valeurs.map((b) => {
    const refus = b.refus ?? c.refus;
    const bulle = refus ?? b.detail ?? b.libelle;
    return `<button type="button" ${gesteDuBouton(b)} aria-pressed="${b.presse}" data-bulle="${esc(bulle)}"${refus !== null ? ' disabled' : ''}>${rendre(b)}</button>`;
  }).join('');
  return `<div class="${classe}" role="group" aria-label="${esc(c.libelle)}" data-element="${c.type}" data-id="${esc(c.id)}" data-ton="${c.ton}">${valeurs}</div>${
    c.refus ? glose({ texte: esc(c.refus), variante: 'avertissement' }) : ''}`;
}

type Distances = readonly { id: string; km: number; modes: readonly string[] }[];

function liste(c: Choix, d: DessinsDeLHote, plan?: Plan, distances?: Distances): string {
  const noms = new Map(plan?.points.map((p) => [p.id, p.nom]));
  const routes = new Map(plan?.traits.map((t) => [t.id, `${noms.get(t.de) ?? t.de} – ${noms.get(t.vers) ?? t.vers}`]));
  return choisir(c, 'liste-du-volet', (b) => {
    const geste = 'edition' in b.jeu ? b.jeu.edition : null;
    const cible = geste?.geste === 'selectionner' ? geste.porteur : null;
    const nom = cible?.sorte === 'lieu' ? noms.get(cible.id) : cible?.sorte === 'route' ? routes.get(cible.id) : undefined;
    const marque = cible?.sorte === 'lieu' ? picto(d.icone('outil-de-carte/epingle'), 15) : '';
    const trajet = cible?.sorte === 'route' ? distances?.find((r) => r.id === cible.id) : undefined;
    const precision = trajet ? [`${trajet.km} km`, ...trajet.modes].join(', ') : b.detail ?? '';
    return ligneDeListe({ marque, nom: esc(nom || b.libelle), precision: esc(precision), choisie: b.presse, refus: b.refus });
  });
}

function scenes(elements: ZonesDeLEditeur['editeur.scenes'], d: DessinsDeLHote): Volet {
  const listes = elements.filter((e) => e.type !== 'bouton');
  const gestes = elements.filter((e) => e.type === 'bouton').map((b) => {
    const g = 'edition' in b.jeu ? b.jeu.edition : null;
    return bouton(g?.geste === 'scenes' && g.quoi === 'ajouter' ? { ...b, icone: 'interface/ajouter' } : b, d, 'petite');
  });
  const noms = defile(listes.map((c) => liste(c, d)).join(''), { liste: true });
  return { cle: 'scenes', titre: 'Scènes', classe: 'scenes-du-projet', contenu: `${noms}<div class="gestes-de-scene">${gestes.join('')}</div>` };
}

type Logique = ZonesDeLEditeur['editeur.logique'][number];
const rubriques = ['lieu', 'route'] as const;
function rubriqueDe(e: Logique) {
  const [zone, sorte] = e.id.split('/');
  return zone === 'logique' ? rubriques.find((r) => r === sorte) : undefined;
}
/** Ces deux rubriques de la carte ont leur propre volet, les autres restent dans l'inspecteur. */
export const logiqueDuVoletDeCarte = (e: Logique): boolean => rubriqueDe(e) !== undefined;

function voletsDeCarte(plan: Plan, logique: Logique[], d: DessinsDeLHote, distances?: Distances): Volet[] {
  return rubriques.flatMap((r) => {
    const items = logique.filter((e) => rubriqueDe(e) === r);
    if (!items.length) return [];
    const titre = items.find((e) => e.type === 'ligne');
    const contenu = items.map((e) => {
      if (e === titre) return '';
      if (e.type === 'liste' && e.id.endsWith('/liste')) return liste(e, d, plan, distances);
      if (e.type === 'bouton') return bouton(e, d, 'petite');
      return dessinerLesElements([e], d);
    }).join('');
    const groupe = titre ? `<div data-element="ligne" data-id="${esc(titre.id)}" role="group" aria-label="${esc(titre.texte)}">${contenu}</div>` : contenu;
    return [{ cle: r, titre: r === 'lieu' ? 'Lieux' : 'Routes', classe: 'repertoire-de-carte', contenu: defile(groupe, { liste: true }) }];
  });
}

function calque(elements: ZonesDeLEditeur['editeur.calque'], d: DessinsDeLHote): string {
  if (!elements.length) return '';
  const courant = elements.some((e) => e.type === 'ligne' ? e.ton === 'alerte' : e.type === 'bouton' && 'edition' in e.jeu && e.jeu.edition.geste === 'caler');
  return `<details data-section="calque" class="calque-du-volet"${courant ? ' open' : ''}><summary>Calque de référence</summary>${dessinerLesElements(elements, d)}</details>`;
}

export function voletsDEdition(zones: Partial<ZonesDeLEditeur>, d: DessinsDeLHote, distances?: Distances, ouvert?: string): string {
  const plan = zones['editeur.carte']?.[0];
  const projet = zones['editeur.scenes'] ?? [];
  const outils = zones['editeur.outils'] ?? [];
  const palettes = outils.map((c) => choisir(c, 'palette-d-edition', (b) =>
    `${picto(d.icone(iconeDeLOutil(b)), 19, '', 1.5)}<span>${esc(b.libelle)}</span>`)).join('');
  const reference = calque(zones['editeur.calque'] ?? [], d);
  const volets: Volet[] = [];
  if (projet.length) volets.push(scenes(projet, d));
  if (plan) volets.push(...voletsDeCarte(plan, zones['editeur.logique'] ?? [], d, distances));
  if (palettes || reference) volets.push({ cle: 'outil', titre: outils[0]?.libelle ?? 'Outil', classe: 'outils-du-projet', contenu: defile(palettes + reference, { liste: true }) });
  if (!volets.length) return '';
  const actif = volets.find((v) => v.cle === ouvert) ?? volets[0];
  const tete = onglets(volets.map((v) => [v.cle, esc(v.titre)]), actif.cle);
  const pages = volets.map((v) => `<div class="${v.classe}" role="region" aria-label="${esc(v.titre)}" data-volet="${v.cle}"${v === actif ? '' : ' hidden'}>${recherche(v)}${v.contenu}</div>`).join('');
  return cadre(pages, { fond: 'bois', classe: `volets-d-edition${plan ? ' avec-carte' : ''}`, tete });
}

function recherche(v: Volet) {
  const attente = ({ scenes: 'Chercher une scène', lieu: 'Chercher un lieu', route: 'Chercher une route' } as Record<string, string>)[v.cle] ?? 'Chercher un outil';
  return champ('', `data-filtre-volet="${v.cle}" aria-label="${attente}" autocomplete="off"`, { attente })
    + '<span role="status" class="resultat-du-volet"></span>';
}

/** La recherche ne masque jamais les commandes de création ni le calque. */
export function filtrerLeVolet(champ: HTMLInputElement) {
  const volet = champ.closest<HTMLElement>('[data-volet]')!;
  const mots = motsDuFiltre(champ.value);
  const items = volet.querySelectorAll<HTMLButtonElement>(':is(.liste-du-volet, .palette-d-edition) > button');
  let premier: HTMLButtonElement | undefined;
  let nombre = 0;
  for (const b of items) {
    const nom = pourLeFiltre(b.textContent ?? '');
    b.hidden = !mots.every((mot) => nom.includes(mot));
    if (b.hidden) continue;
    nombre++;
    if (!b.disabled) premier ??= b;
  }
  volet.querySelector('.resultat-du-volet')!.textContent = nombre ? '' : 'Aucun résultat';
  return premier;
}
