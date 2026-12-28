/**
 * LE RÉCIT D'UN COMBAT EN SCÈNE (MyEdO/game#7875) : son issue, ce que le groupe y gagne en images, ce qu'il y perd au visage de
 * chacun, ceux qu'il a vaincus, puis le butin : une ligne par objets pareils, déjà donnée, qu'un clic sur un visage donne à un
 * autre. Chaînes HTML que dessinent `piecesDeScene.css` et `devantLaScene.css`.
 */
import type { LotEnScene, PreneurEnScene, RecitEnScene } from '../../src/hote/recit';
import { gesteDuBouton, joue, type DessinsDeLHote } from './elements';
import { esc, picto } from './kit';
import { appelDeScene, gainsDeScene, gravureDeScene, panneauDeScene, pucesDeScene, rondDeScene } from './piecesDeScene';

export interface VueDuRecit { recit: RecitEnScene; refus: string | null }

/** Le gabarit du récit. */
export const RECIT_DE_SCENE = { cadres: [], socle: [], classe: 'gs-devant' } as const;

/** Ce que le kit écrit lui-même au récit. */
const MOTS = {
  butin: 'Le butin', change: 'Un clic sur un visage lui donne la ligne.', partager: 'Partager', reste: 'reste sur place, personne ne peut le porter', nombreux: 'restent sur place, personne ne peut les porter',
  charge: 'Charge', vaincus: 'Vaincus', depecer: 'Dépecer demande un Test et donne des pièces à vendre en ville.', pertes: 'Chez les vôtres', rien: 'Aucun butin : les morts n’avaient rien, et les blessés ont fui avec leurs affaires.',
};

/** Le champ de bataille après l'issue. */
const CHAMP = { victoire: 'moment-victoire', defaite: 'moment-defaite' };

/** Le membre `p` à qui le lot peut aller : son visage, combien il en a quand il ne les a pas tous. */
const preneur = (p: PreneurEnScene, seul: boolean, d: DessinsDeLHote): string => {
  const { avant, max } = p.charge;
  return `<button type="button" class="gs-preneur" data-preneur="${esc(p.id)}" aria-pressed="${p.nombre > 0}" aria-label="${esc(p.nom)}" data-bulle="${esc(`${p.nom} · ${MOTS.charge} ${avant} / ${max}`)}" ${p.jeu ? joue(p.jeu) : 'disabled'}>${rondDeScene(p.id, undefined, d)}${p.nombre && !seul ? `<em>${p.nombre}</em>` : ''}</button>`;
};

/** À qui va le lot : chacun de ceux qui le reçoivent, sa charge avant et après ; ce qui reste sur place. */
const sort = ({ preneurs, laisses, nombre }: LotEnScene): string => [
  ...preneurs.filter((p) => p.nombre > 0).map(({ nom, charge: { avant, apres, max } }) => `<b>${esc(nom)}</b> · <span class="gs-charge">${MOTS.charge} ${avant} → ${apres} / ${max}</span>`),
  ...(laisses ? [`<span class="gs-laisse">${laisses < nombre ? `${laisses} ` : ''}${laisses > 1 ? MOTS.nombreux : MOTS.reste}</span>`] : []),
].map((x) => `<small>${x}</small>`).join('');

const lot = (l: LotEnScene, d: DessinsDeLHote): string => {
  const seul = l.preneurs.filter((p) => p.nombre > 0).length === 1 && !l.laisses;
  return `<article class="gs-lot${l.precieux ? ' precieux' : ''}" data-lot="${esc(l.id)}"><i>${picto(d.icone(l.icone))}</i>
    <div><b>${esc(l.nom)}${l.nombre > 1 ? ` <em>×${l.nombre}</em>` : ''}</b>${sort(l)}</div>
    <div class="gs-preneurs">${l.preneurs.map((p) => preneur(p, seul, d)).join('')}</div>
    ${l.partager ? pucesDeScene([{ nom: MOTS.partager, attrs: joue(l.partager) }]) : ''}</article>`;
};

export function recitDeScene({ recit: r, refus }: VueDuRecit, d: DessinsDeLHote): string {
  const bilan = gainsDeScene(r.gains, d)
    + (r.pertes.length ? `<h2>${MOTS.pertes}</h2><ul class="gs-pertes">${r.pertes.map((p) => `<li${p.mort ? ' class="mort"' : ''}>${rondDeScene(p.id, undefined, d)}<span><b>${esc(p.nom)}</b><small>${p.maux.map(esc).join(' · ')}</small></span></li>`).join('')}</ul>` : '')
    + (r.vaincus ? `<p class="gs-vaincus"><b>${MOTS.vaincus}</b> ${esc(r.vaincus.texte)}</p>${pucesDeScene(r.vaincus.depecer.map((b) => ({ nom: b.libelle, attrs: gesteDuBouton(b) })))}${r.vaincus.depecer.length ? `<p class="gs-vaincus">${MOTS.depecer}</p>` : ''}${r.vaincus.recoltes.map((x) => `<p class="gs-vaincus">${esc(x)}</p>`).join('')}` : '')
    + (r.sansButin ? `<p class="gs-rien">${MOTS.rien}</p>` : '');
  const [premier, ...autres] = r.geste;
  return `<div class="gs-devant gs-chrome gs-recit${r.victoire ? ' victoire' : ''}${r.butin.length ? ' a-butin' : ''}">${gravureDeScene(r.victoire ? CHAMP.victoire : CHAMP.defaite, d)}
    <header><h1>${esc(r.titre)}</h1>${r.suite.map((x) => `<p>${esc(x)}</p>`).join('')}${refus ? `<p class="gs-refus" role="alert">${esc(refus)}</p>` : ''}</header>
    ${bilan ? `<div class="gs-constat">${bilan}</div>` : ''}
    ${r.butin.length ? panneauDeScene({ titre: MOTS.butin, sousTitre: MOTS.change, cle: 'butin', corps: r.butin.map((l) => lot(l, d)).join('') }, d) : ''}
    <footer>${premier ? appelDeScene({ nom: premier.libelle, touche: 'Entrée', attrs: gesteDuBouton(premier), fermee: premier.refus }) : ''}${autres.map((b) => appelDeScene({ nom: b.libelle, attrs: gesteDuBouton(b), fermee: b.refus })).join('')}</footer>
  </div>`;
}
