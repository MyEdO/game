/** Le contenu des cartons d'un lieu, aux gestes locaux de la page d'aventure. MyEdO/game#5236 */
import { dessinDeLIcone as icone } from '../../src/hote/icones';
import type { Jeu } from '../../src/hote/elements';
import { COEURS_DE_REGLES } from '../../src/hote/partie';
import { t } from '../../src/i18n';
import { choixDesRegles } from '../kit/figures';
import { esc, jauge, picto, plaque, portrait } from '../kit/kit';
import { glose, nom } from '../kit/textes';
import { attributsDAventure } from './piecesDAventure';
import { dessinerLeSon } from './son';

/** Une pièce d'épreuve : sa marque (sceau, portrait, médaillon), sa rubrique et son corps ; avec un `geste`, un bouton. */
const pieceDEpreuve = (classe: string, marque: string, rub: string, corps: string, geste = '') =>
  `<${geste ? `button type="button" ${geste}` : 'article'} class="piece-epreuve ${classe}">${marque}<span class="dit"><span class="rub">${rub}</span>${corps}</span></${geste ? 'button' : 'article'}>`;

interface Offre {
  id: string;
  libelle: string;
  pictogramme: string;
  rub: string;
  difficulte?: string;
  gain?: string;
  icone?: string;
  risque?: string;
  disponibilite?: { bulle: string; possible: boolean };
}

/** Le choix d'une salle : une pièce par offre à Test (`disponibilite`), qui est son geste, dans le texte ; une offre
 *  sans Test est une plaque du pied, ce qu'elle laisse dit à côté d'elle, armée quand la salle n'offre aucun Test. */
export function choixDAventure(annonce: string, offres: readonly Offre[], choix?: string) {
  const geste = (o: Offre) => attributsDAventure('action', { k: o.id });
  const aTest = offres.filter((o) => o.disponibilite);
  const piece = (o: Offre) => pieceDEpreuve(`action${choix === o.id ? ' choisi' : ''}`, '', esc(o.rub),
    `<span class="titre-action">${nom({ texte: `${picto(icone(o.pictogramme), 18)}${esc(o.libelle)}` })}${o.difficulte ? `<span class="difficulte">· ${esc(o.difficulte)}</span>` : ''}</span>
    <span class="enjeu">${o.gain ? `<span${o.icone ? ' class="gain"' : ''}>${o.icone ? picto(icone(o.icone), 15) : ''}${esc(o.gain)}</span>` : ''}${o.risque ? `<span class="risque">${esc(o.risque)}</span>` : ''}</span>`,
    `${geste(o)} data-bulle="${esc(o.disponibilite!.bulle)}"${o.disponibilite!.possible ? '' : ' disabled'}`);
  const sortie = (o: Offre) => plaque(esc(o.libelle), geste(o), { icone: icone(o.pictogramme), armee: !aTest.length })
    + glose({ texte: esc([o.rub, o.gain].filter(Boolean).join(' · ')) });
  return {
    texte: `<div class="recit epreuve choix"><p>${esc(annonce)}</p>${aTest.length ? `<div class="pieces-epreuve">${aTest.map(piece).join('')}</div>` : ''}</div>`,
    gestes: (aTest.length ? glose({ texte: choix ? 'Un second clic sur l’action y renonce.' : 'Choisissez une action.' }) : '')
      + offres.filter((o) => !o.disponibilite).map(sortie).join(''),
  };
}

interface Epreuve {
  dr: string;
  reussite: boolean;
  test: string;
  nom: string;
  difficulte: string;
  victimes: readonly {
    nom: string;
    buste?: string;
    blessures?: { avant: number; apres: number; max: number };
    corruption?: { avant: number; apres: number; seuil: number };
    marques: readonly string[];
  }[];
  bourse?: { nom: string; somme: string };
  dit: string;
}

export function epreuveEnPieces(x: Epreuve): string {
  let pieces = pieceDEpreuve(`test ${x.reussite ? 'reussi' : 'rate'}`, `<div class="marque-dr"><div class="sceau maitre${x.reussite ? ' reussite' : ''}"><b>${esc(x.dr)}</b></div><span class="rub">DR</span></div>`, esc(x.test),
    `${nom({ texte: esc(x.nom) })}<span class="issue"><span class="etiquette rectangle cire">${x.reussite ? 'Réussi' : 'Raté'}</span>${x.difficulte ? `<span class="difficulte">${esc(x.difficulte)}</span>` : ''}</span>`);
  for (const v of x.victimes) {
    const { blessures: b, corruption: c } = v;
    const marques = [
      ...(b ? [`${jauge(b.apres / Math.max(1, b.max), { taille: 'forte' })}<span class="reste"><b class="chiffres">de ${b.avant} à ${b.apres} / ${b.max}</b> Blessures</span>`] : []),
      ...(c ? [`<span class="reste"><b class="chiffres">de ${c.avant} à ${c.apres} / ${c.seuil}</b> Corruption</span>`] : []),
      ...v.marques.map((m) => `<span class="reste"><b>${esc(m)}</b></span>`),
    ].join('');
    pieces += pieceDEpreuve('touche', v.buste ? portrait(v.buste, 'heros', { taille: 'moyen' }) : '', b ? 'Touché·e' : 'Marqué·e', `<span class="nom-propre moyen gothique">${esc(v.nom)}</span>${marques}`);
  }
  if (x.bourse) pieces += pieceDEpreuve('bourse', '', esc(x.bourse.nom), `<span class="somme">${picto(icone('ressource/bourse'), 26)}<b class="chiffres">${esc(x.bourse.somme)}</b></span>`);
  return `<div class="recit epreuve"><div class="pieces-epreuve">${pieces}</div><p>${esc(x.dit)}</p></div>`;
}

export function recitEnLignes(lignes: readonly string[], fin?: 'defaite' | 'succes'): string {
  return `<div class="recit ${fin ?? ''}">${lignes.map((l) => `<p>${esc(l)}</p>`).join('')}</div>`;
}

export function gestesDuRecit(combat: { engager?: string; revoir: boolean }): string {
  return combat.engager ? plaque('Combattre', 'data-a="avancer"', { icone: icone(combat.engager), armee: true })
    : `${combat.revoir ? plaque('Revoir le combat', 'data-a="revoir"', { icone: icone('interface/oeil') }) : ''}${plaque('Continuer', 'data-a="fermer"', { armee: true })}`;
}

export function reglagesDAventure(tailles: readonly { cle: string; nom: string; active: boolean }[], tutoriel: boolean) {
  return {
    texte: `<div class="rub">Taille de l’interface</div><div class="gestes">${tailles.map((t) => plaque(esc(t.nom), attributsDAventure('taille', { k: t.cle }), { armee: t.active, taille: 'petite' })).join('')}</div>
      <div class="rub">Le son</div>${dessinerLeSon()}
      <div class="rub">La partie</div><div class="gestes">${tutoriel ? plaque('Passer le tutoriel', 'data-a="passer-tutoriel"', { icone: icone('scenario/voyage'), taille: 'petite' }) : ''}${plaque('Recommencer…', 'data-a="reset"', { icone: icone('navigation/nouvelle-partie'), taille: 'petite' })}</div>`,
    gestes: plaque('Fermer', 'data-a="fermer"', { armee: true }),
  };
}

/** La confirmation d'une partie neuve : son `texte` et, avec le cœur de règles `coeur` pressé, le choix des règles
 *  (`choixDesRegles`) dont chaque valeur rouvre la confirmation sous elle (geste `reset`) ; sans partie à garder
 *  (`aGarder` faux), le seul geste ouvre la partie neuve. MyEdO/game#7000 */
export function confirmationDeReprise(texte: string, coeur?: Extract<Jeu, { coeur: unknown }>['coeur'], aGarder = true) {
  const regles = coeur ? choixDesRegles({ libelle: t('ecran.groupe.coeur'), valeurs: COEURS_DE_REGLES.map((c) => ({
    libelle: c, presse: c === coeur, refus: null, attrs: attributsDAventure('reset', { k: c }),
  })) }) : '';
  return {
    texte: `<div class="recit"><p>${esc(texte)}</p>${regles}</div>`,
    gestes: aGarder ? `${plaque('Garder ma partie', 'data-a="fermer"', { armee: true })}${plaque('Tout effacer', 'data-a="reset-ok"')}` : plaque('Commencer', 'data-a="reset-ok"', { armee: true }),
  };
}
