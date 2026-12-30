/**
 * LA CITÉ VUE DU CAMP (MyEdO/game#7875) : la carte où la bande choisit sa semaine, sur le sol que l'hôte peint derrière. Le camp au portrait
 * du chef, les lieux où aller et le trait qui y mène, les autres dans l'ombre (`lieuxDeLaCite`, que l'hôte tient sur son plan) ; autour, le
 * lieu choisi, ce qu'il vaut et ce qui s'y fait. Chaînes HTML que dessinent `piecesDeScene.css` et `citeDeScene.css`.
 */
import type { SemaineQuiPasse } from '../../src/hote/bilanDeLaSemaine';
import type { CiteEnScene, GesteDeLaCite, LieuDeLaCite } from '../../src/hote/citeEnScene';
import type { EnScene } from '../../src/hote/enScene';
import { designe, joue, type DessinsDeLHote } from './elements';
import { filDeLHistoire, membresAuPied, type MembreEnScene } from './grandeScene';
import { esc, picto } from './kit';
import {
  attenteDeScene,
  bourseDeScene,
  groupesDePastilles,
  ligneDeScene,
  outilDeScene,
  outilsDeScene,
  panneauDeScene,
  rondDeScene,
  signeDeScene,
  type GesteDeScene,
  type OutilDeScene,
} from './piecesDeScene';

export interface VueDeLaCite {
  cite: CiteEnScene;
  /** Ce que l'histoire demande (`EnScene`). */
  fil: Pick<EnScene, 'ambition' | 'but'>;
  outils: readonly OutilDeScene[];
  bourse: Parameters<typeof bourseDeScene>[0];
  equipe: readonly MembreEnScene[];
  /** La semaine qui se joue, et ses dates. */
  semaine: { titre: string; dates: string };
  /** Passer la semaine au camp ; `null` à qui n'a rien à y ordonner. */
  rester: GesteDeScene | null;
  /** Le geste qui rouvre le départ, quand le lieu choisi se ferme sur une bande trop chargée. */
  remede: GesteDeScene | null;
  /** La semaine qui se joue : la carte se regarde seulement. */
  attente: SemaineQuiPasse | null;
  refus: string | null;
}

/** Les lieux de la cité et le portrait du chef, `chef` : son id. */
export interface VueDesLieuxDeLaCite { cite: Pick<CiteEnScene, 'lieux' | 'choisi'>; chef: string | undefined }

/** Le gabarit de la cité vue du camp. */
export const CITE_DE_SCENE = { cadres: [], socle: [], classe: 'cite' } as const;

/** Le nom d'un lieu à sa place : son point, son nom sur sa plaque, l'écu de qui le tient ou s'y voit, celui d'une menace autant de fois que sa taille, et les signes de ce qu'il rapporte ; le camp, au portrait `chef`. */
function lieuDeLaCite({ id, nom, x, y, etat, sien, couleur, bandes, dessous, signes }: LieuDeLaCite, choisi: boolean, chef: string | undefined, d: DessinsDeLHote): string {
  const classes = ['gs-quartier', etat, ...(sien ? ['sien'] : []), ...(choisi ? ['choisi'] : [])].join(' ');
  const teinte = couleur === null ? '' : `;--teinte:${couleur.startsWith('#') ? couleur : `var(--${couleur})`}`;
  return `<button type="button" class="${classes}" style="left:${x * 100}%;top:${y * 100}%${teinte}" ${designe('lieu', id)} data-quartier="${esc(id)}" aria-pressed="${choisi}">
    <i class="gs-point">${etat === 'camp' && chef ? rondDeScene(chef, undefined, d) : ''}</i>
    <span class="gs-plaque"><span class="gs-du-lieu"><b>${esc(nom)}</b>${bandes.length ? `<span class="gs-ecus">${bandes.map((b) => `<i role="img" aria-label="${esc(b.nom)}" data-bulle="${esc(b.nom)}">${signeDeScene(b.icone, d).repeat(b.fois ?? 1)}</i>${b.nombre === null ? '' : b.nombre}`).join('')}</span>` : ''}</span>${dessous === null ? '' : `<small>${esc(dessous)}</small>`}${signes.length ? `<span class="gs-signes">${signes.map((s) => `<i${s.mal ? ' class="mal"' : ''}>${picto(d.icone(s.icone))}</i>`).join('')}</span>` : ''}</span>
  </button>`;
}

/** Du camp à chaque lieu où l'on va, un trait ; plein vers le lieu `choisi`. */
function traitsDeLaCite(lieux: readonly LieuDeLaCite[], choisi: string): string {
  const camp = lieux.find((l) => l.etat === 'camp');
  if (!camp) return '';
  const trait = (l: LieuDeLaCite) => `<line class="${l.id === choisi ? 'choisi' : ''}" x1="${camp.x * 100}%" y1="${camp.y * 100}%" x2="${l.x * 100}%" y2="${l.y * 100}%"/>`;
  return `<svg class="gs-traits" aria-hidden="true">${lieux.filter((l) => l.etat === 'offert').map(trait).join('')}</svg>`;
}

/** Le geste `g`, à la touche `k` ; ce qui le ferme s'écrit dessous, sauf si le geste d'avant (`dejaDit`) l'a écrit ; le premier qui prend la semaine se
 *  joue aussi d'Entrée (`tenue`). */
const gesteDeLaCite = (g: GesteDeLaCite, k: number, tenue: boolean, dejaDit?: string | null): string => ligneDeScene({
  nom: g.nom, touche: String(k + 1), precision: g.refus !== null && g.refus !== dejaDit ? g.refus : g.precision, dit: g.dit, marques: g.marque && `<em>${esc(g.marque)}</em>`, fermee: g.refus, attrs: joue(g.jeu), designe: `${designe('geste', g.id)}${tenue ? ' data-entree' : ''}`, ...(tenue ? { tenue } : {}),
});

function quartier({ choisi, revenir }: CiteEnScene, remede: GesteDeScene | null, d: DessinsDeLHote): string {
  const gestes = [...(revenir ? [revenir] : []), ...choisi.gestes];
  const premier = remede ? -1 : gestes.findIndex((g) => g.refus === null);
  return panneauDeScene({
    titre: choisi.titre, sousTitre: choisi.tenant, cle: choisi.id, corps: choisi.phrases.map((p) => `<p>${esc(p)}</p>`).join('') + groupesDePastilles(choisi.atouts, d),
    pied: (remede ? ligneDeScene({ ...remede, tenue: true, designe: 'data-entree' }) : '') + gestes.map((g, k) => gesteDeLaCite(g, k, k === premier && (g.semaine || g === revenir), gestes[k - 1]?.refus)).join(''),
  }, d);
}

/** Le sol de la cité, tel que l'hôte le peint. */
export const solDeLaCite = ({ dessin }: { dessin: string }): string => dessin;

/** Les lieux de la cité, chacun à sa place sur le plan, et les traits qui mènent du camp à ceux où l'on va. */
export const lieuxDeLaCite = ({ cite, chef }: VueDesLieuxDeLaCite, d: DessinsDeLHote): string =>
  traitsDeLaCite(cite.lieux, cite.choisi.id) + cite.lieux.map((l) => lieuDeLaCite(l, l.id === cite.choisi.id, chef, d)).join('');

export function citeDeScene({ cite, fil, outils, bourse, equipe, semaine, rester, remede, attente, refus }: VueDeLaCite, d: DessinsDeLHote): string {
  return `<div class="gs-chrome gs-cite">
    ${filDeLHistoire(fil, null, true)}
    ${bourseDeScene(bourse, d)}
    ${outilsDeScene(outils)}
    ${attente === null ? quartier(cite, remede, d) : attenteDeScene(attente, d)}
    <div class="gs-au-pied">
      <div class="gs-nouvelles" role="status">${refus ? `<p class="gs-refus" role="alert">${esc(refus)}</p>` : ''}</div>
      ${membresAuPied(equipe, d)}
      <div class="gs-lieu"><h1>${esc(semaine.titre)}</h1><p>${esc(semaine.dates)}</p>${rester ? `<nav class="gs-outils">${outilDeScene(rester)}</nav>` : ''}</div>
    </div>
  </div>`;
}
