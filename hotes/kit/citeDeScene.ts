/**
 * LA CITÉ VUE DU CAMP (MyEdO/game#7875) : la carte où la bande choisit sa semaine, sur le sol que l'hôte peint derrière. Le camp au portrait
 * du chef, les lieux où aller, les autres dans l'ombre (`lieuxDeLaCite`, que l'hôte tient sur son plan) ; autour, le
 * lieu choisi, ce qu'il vaut et ce qui s'y fait. Chaînes HTML que dessinent `piecesDeScene.css` et `citeDeScene.css`.
 */
import type { SemaineQuiPasse } from '../../src/hote/bilanDeLaSemaine';
import type { CiteEnScene, GesteDeLaCite, LieuDeLaCite, MenaceDuLieu } from '../../src/hote/citeEnScene';
import type { EnScene } from '../../src/hote/enScene';
import { designe, joue, type DessinsDeLHote } from './elements';
import { filDeLHistoire, membresAuPied, type MembreEnScene } from './grandeScene';
import { apercuDe, esc, picto } from './kit';
import {
  appelDeScene,
  attenteDeScene,
  barreDeScene,
  bourseDeScene,
  ligneDeScene,
  listeDeScene,
  panneauDeScene,
  rondDeScene,
  signeDeScene,
  type GesteDeScene,
  type GroupeDeScene,
  type OutilDeScene,
} from './piecesDeScene';

export interface VueDeLaCite {
  cite: CiteEnScene;
  /** Ce que l'histoire demande (`EnScene`). */
  fil: Pick<EnScene, 'ambition' | 'but'>;
  /** Les gestes au pied : revenir, passer la semaine, puis ce qui range les autres. */
  pied: readonly (OutilDeScene | GroupeDeScene)[];
  bourse: Parameters<typeof bourseDeScene>[0];
  equipe: readonly MembreEnScene[];
  /** La semaine qui se joue, et ses dates ; sans semaine, la date seule. */
  semaine: { titre: string; dates: string };
  /** Le geste qui rouvre le départ, quand le lieu choisi se ferme sur une bande trop chargée. */
  remede: GesteDeScene | null;
  /** La semaine qui se joue : la carte se regarde seulement. */
  attente: SemaineQuiPasse | null;
  refus: string | null;
}

/** Plier la fiche du lieu choisi laisse la carte à l'écran, au téléphone. */
const MOT_DU_PLI = 'Plier ou déplier la fiche';

/** Les lieux de la cité et le portrait du chef, `chef` : son id. */
export interface VueDesLieuxDeLaCite { cite: Pick<CiteEnScene, 'lieux' | 'choisi'>; chef: string | undefined }

/** Un lieu à sa place : à son point, ce qu'on y gagne d'abord, et la menace qui le garde ; à son coin, l'écu des bandes de passage ; à côté, son nom ; à le survoler, sa plaque dit qui le tient, et les signes de ce qu'il rapporte ; le camp, au portrait `chef`. */
function lieuDeLaCite({ id, nom, x, y, etat, sien, couleur, bandes, dessous, gain, signes }: LieuDeLaCite, choisi: boolean, chef: string | undefined, d: DessinsDeLHote): string {
  const classes = ['gs-quartier', etat, ...(sien ? ['sien'] : []), ...(choisi ? ['choisi'] : [])].join(' ');
  const teinte = couleur === null ? '' : `;--teinte:${couleur.startsWith('#') ? couleur : `var(--${couleur})`}`;
  const la = bandes.filter((b) => b.nombre !== null), gardes = la.filter((b) => b.menace), passants = la.filter((b) => !b.menace);
  return `<button type="button" class="${classes}${gardes.length ? ` garde menace-${Math.max(...gardes.map((b) => b.menace!))}` : ''}" style="left:${x * 100}%;top:${y * 100}%${teinte}" ${designe('lieu', id)} data-quartier="${esc(id)}" aria-pressed="${choisi}">
    <i class="gs-point">${etat === 'camp' && chef ? rondDeScene(chef, undefined, d) : (gain === null ? '' : `<i>${picto(d.icone(gain))}</i>`) + gardes.map((b) => signeDeScene(b.icone, d)).join('')}${passants.length ? `<i class="gs-passants">${passants.map((b) => signeDeScene(b.icone, d)).join('')}</i>` : ''}</i>
    <span class="gs-plaque"><span class="gs-du-lieu"><b>${esc(nom)}</b>${bandes.length ? `<span class="gs-ecus">${bandes.map((b) => `<i role="img" aria-label="${esc(b.nom)}" data-bulle="${esc(b.nom)}">${signeDeScene(b.icone, d)}</i>${b.nombre === null ? '' : b.nombre}`).join('')}</span>` : ''}</span>${dessous === null ? '' : `<small>${esc(dessous)}</small>`}${signes.length ? `<span class="gs-signes">${signes.map((s) => `<i${s.mal ? ' class="mal"' : ''}>${picto(d.icone(s.icone))}</i>`).join('')}</span>` : ''}</span>
  </button>`;
}

/** Du camp au lieu `choisi` où l'on va, un trait. */
function traitDeLaCite(lieux: readonly LieuDeLaCite[], choisi: string): string {
  const camp = lieux.find((l) => l.etat === 'camp'), but = lieux.find((l) => l.id === choisi && l.etat === 'offert');
  return camp && but ? `<svg class="gs-trait" aria-hidden="true"><line x1="${camp.x * 100}%" y1="${camp.y * 100}%" x2="${but.x * 100}%" y2="${but.y * 100}%"/></svg>` : '';
}

const jouerLeGeste = (g: GesteDeLaCite): string => (g.partir === undefined ? g.jeu ? joue(g.jeu) : '' : `data-partir="${esc(g.partir)}"`);
/** Le geste `g`, à la touche `k` ; ce qui le ferme s'écrit dessous, sauf si le geste d'avant (`dejaDit`) l'a écrit. */
const gesteDeLaCite = (g: GesteDeLaCite, k: number, dejaDit?: string | null): string => ligneDeScene({
  nom: g.nom, touche: String(k + 1), precision: g.refus !== null && g.refus !== dejaDit ? g.refus : g.precision, dit: g.dit, marques: g.marque && `<em>${esc(g.marque)}</em>`, fermee: g.refus, attrs: jouerLeGeste(g), designe: designe('geste', g.id),
});

/** Une menace du lieu, sur un bandeau de la couleur de sa taille : le visage de son chef, son nom, dessous le trésor qu'il porte, son crâne ; le reste au survol. */
const menaceDeScene = ({ icone, taille, nom, visage, dit, tresors, pale }: MenaceDuLieu, d: DessinsDeLHote): string =>
  `<div class="gs-menace menace-${taille}${pale ? ' pale' : ''}" data-bulle="${esc(dit)}">${visage === undefined ? '' : d.portrait(visage, 'petit')}<span><b>${esc(nom)}</b>${tresors.map((x) => `<em${apercuDe(x.apercu)}${x.dit ? ` data-bulle="${esc(x.dit)}"` : ''}>${signeDeScene(x.icone, d)}${esc(x.nom)}</em>`).join('')}</span>${picto(d.icone(icone))}</div>`;

function quartier({ choisi, revenir }: CiteEnScene, remede: GesteDeScene | null, d: DessinsDeLHote): string {
  const gestes = [...(revenir ? [revenir] : []), ...choisi.gestes], [premier] = gestes.filter((g) => g.refus === null);
  // Ce qui prend la semaine se joue du grand bouton, au pied ; ce qu'un remède répare lui laisse la place.
  const principal = !remede && premier && (premier.semaine || premier === revenir) ? premier : undefined, autres = gestes.filter((g) => g !== principal);
  const appel = remede ? { ...remede, designe: 'data-entree' } : principal && { nom: principal.nom, precision: principal.precision ?? undefined, attrs: jouerLeGeste(principal), designe: `${designe('geste', principal.id)} data-entree` };
  const dangers = [...choisi.lignes].sort((a, b) => Number(!!b.mal) - Number(!!a.mal));
  // Ce qui attend la bande, en une ligne : la fiche pliée le garde en vue.
  const enjeu = [...new Set([choisi.bataille?.nom, ...choisi.menaces.map((m) => m.nom), choisi.tenant, ...dangers.filter((x) => x.mal).map((x) => x.nom)].filter((x) => x !== undefined))];
  return panneauDeScene({
    titre: choisi.titre, sousTitre: choisi.sousTitre, cle: choisi.id, corps: choisi.menaces.map((m) => menaceDeScene(m, d)).join('') + listeDeScene({ lignes: dangers }, d),
    pied: (choisi.bataille ? listeDeScene({ lignes: [choisi.bataille] }, d) : '') + autres.map((g, k) => gesteDeLaCite(g, k, autres[k - 1]?.refus)).join('') + (enjeu.length ? `<p class="gs-enjeu">${enjeu.map(esc).join(' · ')}</p>` : '') + (appel ? appelDeScene({ ...appel, touche: 'Entrée' }) : ''),
  }, d);
}

/** Le sol de la cité, tel que l'hôte le peint. */
export const solDeLaCite = ({ dessin }: { dessin: string }): string => dessin;

/** Les lieux de la cité, chacun à sa place sur le plan, et le trait qui mène du camp à celui que l'on choisit. */
export const lieuxDeLaCite = ({ cite, chef }: VueDesLieuxDeLaCite, d: DessinsDeLHote): string =>
  traitDeLaCite(cite.lieux, cite.choisi.id) + cite.lieux.map((l) => lieuDeLaCite(l, l.id === cite.choisi.id, chef, d)).join('');

export function citeDeScene({ cite, fil, bourse, equipe, semaine, pied, remede, attente, refus }: VueDeLaCite, d: DessinsDeLHote): string {
  return `<div class="gs-chrome gs-cite">
    ${filDeLHistoire(fil)}
    ${bourseDeScene(bourse, d)}
    ${attente === null && cite.choisi.lignes.length ? `<button type="button" class="gs-pli" data-plier aria-label="${MOT_DU_PLI}">${picto(d.icone('interface/chevron-droit'), 24)}</button>` : ''}
    ${attente === null ? quartier(cite, remede, d) : attenteDeScene(attente, d)}
    <div class="gs-au-pied">
      <div class="gs-nouvelles" role="status">${refus ? `<p class="gs-refus" role="alert">${esc(refus)}</p>` : ''}</div>
      ${membresAuPied(equipe, d)}
      <div class="gs-lieu">${semaine.titre ? `<h1>${esc(semaine.titre)}</h1>` : ''}<p>${esc(semaine.dates)}</p>${barreDeScene(pied, d)}</div>
    </div>
  </div>`;
}
