/**
 * Le bandeau du groupe au socle (MyEdO/game#7160) : une case par héros, son portrait, son nom, ce qu'il est, ses
 * Blessures et ce que l'écran dit de lui, celui dont la fiche est ouverte en lumière. Chaînes HTML que dessine
 * `bandeau.css`.
 */
import type { Entite, Jauge, Ligne, Portrait, Puce } from '../../src/hote/elements';
import { CADRES } from '../kit/ecran';
import { auxPlaces, place } from './ecran';
import { dansLaCarte, designe, joue, type DessinsDeLHote } from '../kit/elements';
import { dessinerLesElements, pucesEnLigne } from './elements';
import { apercuDe, esc, rond, type Apercu, type DessinDIcone } from '../kit/kit';
import { cadre, jauge, ruban } from './primitives';
import { separateur } from '../kit/listes';
import { clouer } from './primitives';
import { sceau } from '../kit/marques';
import { etiquette, mesureDuNom } from './primitives';
import { nom, sousTitre } from '../kit/textes';

/** Une case du bandeau : le `portrait` d'un héros (rendu), son nom, ce qu'il est (`sous`), ses Blessures (leur `texte`
 *  et leur `part`) ; `choisi` : sa fiche est ouverte ; `marques` : ce qui l'affecte (`pucesEnLigne`), sous ses Blessures, ou, les cases serrées ou `enTete`, à la place de `sous` ; `bourse`, sa bourse sous elles, ou, les cases serrées et rien ne l'affectant, à la place de `sous` ; `suite` : ce que l'écran dit de lui ensuite (HTML
 *  rendu) ; `dit`, ce que le héros fait (HTML), sous son dessin s'il en a un, ou, `mal`, ce dont il souffre, sous son sceau ; `attrs` : ceux de la case, son geste ; `apercu` : ce que son survol montre, à la place de son nom entier. */
interface CaseDuBandeau { portrait: string; nom: string; sous: string; blessures?: { texte: string; part: number }; choisi?: boolean; marques?: string; enTete?: boolean; bourse?: Puce; dit?: { icone?: DessinDIcone; texte: string; mal?: true }; suite?: string; attrs?: string; apercu?: Apercu }

/** Ce que le kit écrit lui-même d'un joueur. */
const MOTS = { vous: ' (vous)', hote: 'hôte' };
/** Les cases du socle à leur place (`socle/case-<k>`, `PLACES`) ; au-delà, elles se serrent sur deux rangées. */
const CASES = 4;

/** Le bandeau du groupe posé au socle : chaque case à sa place, celles sans héros vides ; au-delà de quatre héros, deux
 *  rangées de cases serrées, et le reste en défilant ; `ruban`, son titre. */
export const bandeauDuGroupe = (cases: readonly CaseDuBandeau[], { ruban: titre = '' } = {}): string => {
  const serrees = cases.length > CASES;
  const enBourse = (b: Puce) => `<div class="bourse"${apercuDe(b.apercu)}><span class="rubrique">${esc(b.libelle)}</span><b class="chiffres">${esc(b.valeur ?? '')}</b></div>`;
  const heros = cases.map((c) => `
  <div class="case-du-heros${c.choisi ? ' choisi' : ''}"${serrees ? ` style="${mesureDuNom(c.nom)}"` : ''}${c.attrs ? ` ${c.attrs}` : ''}${apercuDe(c.apercu)} data-primitive="bandeauDuGroupe">${c.portrait}
    <div class="qui"${c.apercu ? '' : ` data-bulle="${c.nom}"`}>${nom({ texte: c.nom, cle: `héros ${c.nom}` })}
      <div class="l2">${((serrees || c.enTete) && c.marques) || (serrees && c.bourse ? enBourse(c.bourse) : sousTitre({ texte: c.sous }))}${c.blessures ? `<span class="pv chiffres">${c.blessures.texte}</span>` : ''}</div>
      ${c.blessures ? jauge(c.blessures.part) : ''}${(!serrees && !c.enTete && c.marques) || ''}${c.bourse && (!serrees || c.marques) ? enBourse(c.bourse) : ''}${c.dit ? `<div class="dit">${c.dit.icone ? (c.dit.mal ? sceau(c.dit.icone) : rond(c.dit.icone, c.dit.texte, '', 'menu', { arme: true, marque: true })) : ''}<p>${c.dit.texte}</p></div>` : ''}${c.suite ?? ''}
    </div>
  </div>`);
  const rangee = serrees
    ? `<div class="cases-du-bandeau defile" data-defile>${heros.map((h) => `<div class="place">${h}</div>`).join('')}</div>`
    : auxPlaces('socle', Object.fromEntries(heros.map((h, k) => [`case-${k + 1}`, h])), 'bandeauDuGroupe');
  return cadre(rangee, { fond: 'bois', tete: (titre ? ruban(titre) : '') + clouer(CASES), attrs: `id="bandeau" data-piece="socle" ${place(CADRES.socle)}` });
};

/** Ce que l'écran dit d'un héros du bandeau : celui qu'il a choisi, ce qu'il fait (`dit`), ce qui l'attend sans rôle dans le
 *  groupe (`attend`), le geste de sa case à la place de sa fiche (`attrs`), ce que son survol montre (`apercu`), ce qui s'y règle (`suite`, HTML). */
type Ici = Pick<CaseDuBandeau, 'choisi' | 'dit' | 'attrs' | 'apercu' | 'suite'> & { attend?: string };
/** Le héros `e` du groupe (`herosDuGroupe`, `src/hote/ecran/ensemble.ts`) en case du bandeau : son portrait, son nom, sa ligne
 *  `carriere`, sa jauge `blessures` ; choisi quand le bouton de sa fiche (`fiche/<id>`) est pressé, dont le jeu est celui
 *  de la case ; le `role` qu'il tient dans le groupe ; ses États, lus au survol, puis ce que la carte du groupe garde d'autre (`dansLaCarte`) ; `taille`, celle du portrait ; `ici`, ce que l'écran en dit. */
const caseDuHeros = (e: Entite, d: DessinsDeLHote, taille: 'grand' | 'petit', ici: Ici = {}): CaseDuBandeau => {
  const visage = e.elements.find((x): x is Portrait => x.type === 'portrait');
  const carriere = e.elements.find((x): x is Ligne => x.type === 'ligne' && x.id === 'carriere');
  const blessures = e.elements.find((x): x is Jauge => x.type === 'jauge' && x.id === 'blessures');
  const role = e.elements.find((x): x is Ligne => x.type === 'ligne' && x.id === 'role');
  const fiche = e.elements.find((x) => x.type === 'bouton' && x.id.startsWith('fiche/'));
  const choisi = ici.choisi ?? (fiche?.type === 'bouton' && fiche.presse);
  const joueur = e.elements.find((x): x is Ligne => x.type === 'ligne' && !!x.joueur)?.joueur;
  const bourse = e.elements.find((x): x is Puce => x.type === 'puce' && x.id === 'bourse') ?? e.bourse;
  const attend = role?.texte ?? ici.attend;
  const suite = e.elements.filter((x) => dansLaCarte(x) && x.type !== 'puce' && x !== visage && x !== carriere && x !== role && x !== blessures && x !== fiche && !('joueur' in x));
  return {
    portrait: visage ? d.portrait(visage.combattant, taille, choisi) : '', nom: esc(e.nom), sous: esc(carriere?.texte ?? ''), choisi,
    ...(blessures ? { blessures: { texte: esc(blessures.texte), part: blessures.courant / Math.max(1, blessures.max) } } : {}),
    marques: pucesEnLigne(e.elements.flatMap((x) => (x.type === 'puce' && x !== bourse ? [{ ...x, jeu: null }] : [])), d),
    ...(ici.dit || ici.suite ? { enTete: true } : {}), ...(ici.dit ? { dit: ici.dit } : {}), ...(ici.apercu ? { apercu: ici.apercu } : {}),
    ...(bourse ? { bourse } : {}),
    suite: (attend ? etiquette({ texte: esc(attend), teinte: 'or' }) : '')
      + (joueur ? `<div class="joue">${joueur.absent ? sceau(d.icone('navigation/en-ligne'), 'menu') : ''}${etiquette({ texte: `${esc(joueur.nom)}${joueur.vous ? MOTS.vous : joueur.hote ? `${separateur()}${MOTS.hote}` : ''}`, teinte: joueur.vous ? 'or' : 'fer' })}</div>` : '') + (suite.length ? `<div class="suite">${dessinerLesElements(suite, d)}</div>` : '') + (ici.suite ?? ''),
    attrs: `${designe('entite', e.id, e.ton)}${ici.attrs ? ` ${ici.attrs}` : fiche?.type === 'bouton' ? ` ${joue(fiche.jeu)}` : ''}${ici.attrs || fiche ? ` aria-pressed="${choisi}"` : ''}`,
  };
};

/** Le bandeau des `heros` du groupe (`caseDuHeros`) sous son `ruban`, leurs portraits petits quand les cases se serrent ;
 *  `ici`, ce que l'écran dit de chacun ; `libres`, les cases des places que personne ne tient, après eux. */
export const bandeauDesHeros = (heros: readonly Entite[], d: DessinsDeLHote, ruban = '', ici?: (e: Entite) => Ici, libres: readonly CaseDuBandeau[] = []): string =>
  bandeauDuGroupe([...heros.map((e) => caseDuHeros(e, d, heros.length > CASES ? 'petit' : 'grand', ici?.(e))), ...libres], { ruban });
