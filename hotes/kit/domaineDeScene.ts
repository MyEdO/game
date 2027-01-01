/**
 * LE DOMAINE DU GROUPE EN SCÈNE (MyEdO/game#7801) : le lieu qu'il tient, la ville qu'il gouverne, ses prisonniers, un service par onglet.
 * Au milieu ceux qu'il concerne, debout, troupe par troupe ou un par un ; dessous, ce que le lieu en compte ; à droite, ce que l'on y
 * règle, chaque voie à sa touche, et le geste qui la joue. Chaînes HTML que dessinent `piecesDeScene.css` et `grandeScene.css`.
 */
import type { CompteDuDomaine, DomaineEnScene, FeuilleDuDomaine, FigureDuDomaine, MesureDuDomaine, SujetDuDomaine } from '../../src/hote/domaineEnScene';
import type { Bouton } from '../../src/hote/elements';
import { rangDeCompagnons } from './compagnieDeScene';
import { designe, type DessinsDeLHote } from './elements';
import { apercuDe, esc } from './kit';
import {
  appelDeScene, curseurDeScene, gesteDuBoutonDeScene, jaugeDeScene, ligneDeScene, mesureDeScene, modesDeScene, outilsDeScene, pageDeScene, panneauDeScene, peinture, piedDeScene, scoresDeScene, type OutilDeScene,
} from './piecesDeScene';

export interface VueDuDomaine {
  domaine: DomaineEnScene;
  /** La voie que le joueur a prise ; sans elle, ou quand elle se ferme, celle que la page met en avant. */
  voie: string | undefined;
  outils: readonly OutilDeScene[];
  refus: string | null;
  /** Ce que le dernier geste de la page a fait. */
  dit?: string | null;
}

/** Ce que tient la page (`TenueAuCommerce`) d'une pièce pressée. */
const ouvre = (cle: 'service' | 'choisi' | 'voie', id: string): string => `data-commerce-${cle}="${esc(id)}"`;
const enModes = (cle: 'service' | 'choisi', sujets: readonly SujetDuDomaine[]): string => modesDeScene(sujets.map((s) => ({ nom: s.nom, attrs: ouvre(cle, s.id), tenue: s.tenu })));
const mesure = (m: MesureDuDomaine | null | undefined): string => (m ? mesureDeScene({ nom: m.nom, valeur: m.dit, barre: jaugeDeScene(...m.jauge) }) : '');
const presser = (f: FigureDuDomaine): string => (f.tenu === null ? '' : ` ${ouvre('choisi', f.id)} aria-pressed="${f.tenu}"`);

/** Une troupe et ses hommes, ou un personnage seul ; qui ne se choisit pas ne se presse pas. */
function debout(f: FigureDuDomaine, parTroupe: boolean, d: DessinsDeLHote): string {
  const balise = f.tenu === null ? 'div' : 'button type="button"', fin = f.tenu === null ? 'div' : 'button';
  const pieds = f.figures.map((id) => piedDeScene(id, undefined, d)).join('');
  return parTroupe ? `<${balise} class="gs-troupe" style="--hommes:${Math.max(1, f.figures.length)}"${presser(f)}><span class="gs-foule">${pieds}</span><b>${esc(f.nom)}</b><small>${esc(f.sous)}</small>${mesure(f.mesure)}</${fin}>`
    : `<${balise} class="gs-compagnon${pieds ? '' : ' gs-libre'}"${presser(f)}>${pieds || '<span class="gs-pied"></span>'}<b style="--lettres:${f.nom.length}">${esc(f.nom)}</b><span>${esc(f.sous)}</span>${mesure(f.mesure)}</${fin}>`;
}

const compte = (c: CompteDuDomaine): string => `<div>${c.valeur ? `<em>${esc(c.valeur)}</em>` : ''}<b>${esc(c.nom)}</b>${c.sous ? `<small>${esc(c.sous)}</small>` : ''}${mesure(c.mesure)}</div>`;

/** Les blocs de la feuille, la voie `prise` tenue. */
const blocs = (liste: FeuilleDuDomaine['blocs'], prise: Bouton | undefined, d: DessinsDeLHote): string => liste.map((x) => {
  if (x.type === 'puce') return ligneDeScene({ nom: x.libelle, precision: x.detail, marques: `<em>${esc(x.valeur ?? '')}</em>` });
  if (x.type === 'ligne') return `<p${x.ton === 'alerte' ? ' class="mal"' : ''}>${esc(x.texte)}</p>`;
  if (x.type === 'curseur') return `<div class="gs-combien"><b>${esc(x.libelle)}</b>${curseurDeScene({ nom: x.libelle, valeur: x.valeur, min: x.min, max: x.max, pas: x.pas, texte: String(x.valeur), attrs: `${designe('curseur', x.id, x.ton, x.refus)} data-curseur="${esc(JSON.stringify({ type: x.verbe, args: x.arguments }))}"`, ferme: x.refus !== null || x.max <= x.min })}</div>`;
  if (x.type === 'entite') return `<h3>${esc(x.nom)}</h3>${blocs(x.elements as FeuilleDuDomaine['blocs'], prise, d)}`;
  return `<h3>${esc(x.libelle)}</h3>${x.valeurs.map((b, k) => ligneDeScene({
    tete: b.dessin && peinture(b.dessin, d), nom: b.libelle, touche: k < 9 ? String(k + 1) : undefined, precision: b.exige, marques: b.prix ? `<em>${esc(b.prix)}</em>` : undefined, tenue: b === prise,
    designe: `${designe('voie', b.id)}${apercuDe(b.detail ? { nom: b.libelle, texte: b.detail } : undefined)}`, attrs: ouvre('voie', b.id), fermee: b.refus,
  })).join('')}`;
}).join('');

/** La feuille : son grand bouton joue le premier geste, la voie prise quand la page ne lui donne pas le sien. */
function feuille(f: FeuilleDuDomaine, { voie }: VueDuDomaine, d: DessinsDeLHote): string {
  const voies = f.blocs.flatMap((x) => (x.type === 'choix' ? x.valeurs : []));
  const prise = voies.find((b) => b.id === voie && b.refus === null) ?? voies.find((b) => b.presse) ?? voies.find((b) => b.refus === null);
  const [premier, ...autres] = [...(prise && !prise.page ? [prise] : []), ...f.gestes ?? []];
  return panneauDeScene({
    titre: f.titre, dit: f.note, sousTitre: f.sous || null, cle: f.titre,
    corps: (f.sujets?.length ? enModes('choisi', f.sujets) : '') + scoresDeScene(f.scores ?? [], Math.min(3, f.scores?.length ?? 1)) + blocs(f.blocs, prise, d),
    pied: outilsDeScene([...autres, ...f.aCote ?? []].map(gesteDuBoutonDeScene)) + (premier ? appelDeScene({ ...gesteDuBoutonDeScene(premier), touche: 'Entrée' }) : ''),
  }, d);
}

export function domaineDeScene(v: VueDuDomaine, d: DessinsDeLHote): string {
  const { titre, faits, services, debout: gens, comptes = [], feuille: f } = v.domaine;
  const parTroupe = gens.some((x) => x.figures.length > 1);
  const pieces = gens.map((x) => debout(x, parTroupe, d)).join('');
  return pageDeScene({
    classe: 'gs-compagnie gs-domaine', titre, refus: v.refus, dit: v.dit, outils: v.outils,
    sous: `<p>${esc(faits.filter(Boolean).join(' · '))}</p>${services.length > 1 ? `<div class="gs-services">${enModes('service', services)}</div>` : ''}`,
    corps: `<div class="gs-assemblee">${parTroupe ? `<div class="gs-troupes">${pieces}</div>` : rangDeCompagnons(pieces, gens.length, 6)}${comptes.length ? `<div class="gs-comptes-du-lieu">${comptes.map(compte).join('')}</div>` : ''}</div>${feuille(f, v, d)}`,
  });
}
