/**
 * UN MÉTIER QUI S'OFFRE, EN SCÈNE (MyEdO/game#7967) : le héros en pied, puis les deux partis qu'il a, prendre le métier qu'on lui ouvre ou garder
 * le sien ; qui le lui ouvre, ce qu'il y apprend, ce qu'il coûte. Chaîne HTML que dessine `grandeScene.css`.
 */
import type { MetierEnScene } from '../../src/hote/metierEnScene';
import { joue, type DessinsDeLHote } from './elements';
import { esc } from './kit';
import { ligneDeScene, panneauDeScene, piedDeScene, type OutilDeScene } from './piecesDeScene';

/** `par` : qui l'ouvre, et ce qu'il en a dit. */
export interface VueDuMetier { metier: MetierEnScene; par: { id: string; nom: string; dit: string } | null; rester: Omit<OutilDeScene, 'nom'> }

export const metierDeScene = ({ metier: m, par, rester }: VueDuMetier, d: DessinsDeLHote): string => `<div class="gs-chrome gs-metier">
  <div class="gs-qui">${piedDeScene(m.heros.id, undefined, d)}<h1>${esc(m.heros.nom)}</h1><p>${esc(m.heros.metier)} · ${m.heros.px} points d’expérience</p></div>
  ${panneauDeScene({ titre: 'On vous propose un métier', corps: `<p>Un métier décide de ce que vous apprenez avec votre expérience, et de la façon dont on vous traite. Vous gardez tout ce que vous savez déjà.</p>
    <article>${par ? `<span class="gs-visage">${d.portrait(par.id, 'grand')}</span>` : ''}<div>${par ? `<p class="gs-parole">${esc(par.dit)}</p><small>${esc(par.nom)}</small>` : ''}
      <dl>${[...m.apprend, { nom: 'Statut', dit: m.statut }].map((a) => `<dt>${esc(a.nom)}</dt><dd>${esc(a.dit)}</dd>`).join('')}</dl></div></article>`,
    pied: `${ligneDeScene({ touche: '1', nom: `Devenir ${m.nom}`, precision: m.refus ?? `Coûte ${m.prix} points d’expérience`, attrs: joue(m.jeu), designe: 'data-metier="prendre"', fermee: m.refus })}
      ${ligneDeScene({ ...rester, nom: `Rester ${m.heros.metier}`, precision: 'Vous pourrez changer d’avis plus tard, depuis votre fiche' })}` }, d)}</div>`;
