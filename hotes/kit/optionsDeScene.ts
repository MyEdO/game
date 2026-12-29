/**
 * LES OPTIONS EN SCÈNE (MyEdO/game#7875) : à gauche les familles, son et confort puis les règles de la partie ; au milieu tout ce qui se
 * règle, famille après famille ; à droite la règle choisie, son texte entier et ses valeurs. Une recherche ne laisse que les règles dont le
 * nom ou le texte la porte. Chaînes HTML que dessinent `piecesDeScene.css` et `pauseDeScene.css`.
 */
import type { Choix, Curseur } from '../../src/hote/elements';
import type { PreferenceEnScene, ReglagesEnScene, RegleEnScene } from '../../src/hote/reglages';
import { enLettres } from './enLettres';
import { designe, joue, type DessinsDeLHote } from './elements';
import { esc } from './kit';
import { pourLeFiltre, type ReglageDePage } from './saisies';
import {
  appelDeScene, curseurDeScene, demandeDeScene, ligneDeScene, modesDeScene, outilsDeScene, pageDeScene, panneauDeScene, rechercheDeScene, reglageDeScene,
  type OutilDeScene,
} from './piecesDeScene';

export interface VueDesOptionsDeScene {
  reglages: ReglagesEnScene;
  /** Le thème de la page. */
  theme: ReglageDePage;
  /** La section où le joueur est, la règle qu'il a choisie, ce qu'il cherche. */
  section: string;
  regle: string | null;
  cherche: string;
  /** Il a demandé de remettre toutes les règles du livre : reste à le confirmer. */
  remettre: boolean;
  /** Le geste qui ferme la page. */
  revenir: OutilDeScene;
  /** Une partie attend derrière la page. */
  enPartie: boolean;
}

export const OPTIONS_DE_SCENE = { cadres: [], socle: [], classe: 'grande-scene' } as const;

const MOTS = {
  titre: 'Options', sous: 'La partie attend', chercher: 'Chercher une règle', confort: 'Confort', regles: 'Règles de la partie', son: 'Son', affichage: 'Affichage et thème', combat: 'Combat et dés',
  livre: 'Ce que dit le livre', depart: 'Le réglage de départ', selonLeLivre: 'selon le livre', commeAuDepart: 'comme au départ', valeurs: 'Dans cette partie', aPortee: 'À portée de main', remettre: 'Remettre les règles de départ',
};
/** Ce que des valeurs côte à côte comptent de lettres au plus dans une tuile. */
const LETTRES_EN_SEGMENTS = 26;

/** L'id de la section des règles de la famille `nom`. */
export const sectionDesRegles = (nom: string): string => `regles/${nom}`;

/** Le curseur `c`, dit `texte`, sinon en pour cent. */
const tirer = (c: Curseur, texte = `${c.valeur} %`): string =>
  curseurDeScene({ nom: c.libelle, valeur: c.valeur, min: c.min, max: c.max, pas: c.pas, texte, attrs: `${designe('curseur', c.id, c.ton, c.refus)} data-curseur="${esc(JSON.stringify({ type: c.verbe, args: c.arguments }))}"`, ferme: c.refus !== null });
/** Les valeurs du choix `c` côte à côte ; fermé, la seule qui vaut. */
const segments = (c: Choix): string => (c.refus !== null ? valeurDite(c)
  : modesDeScene(c.valeurs.map((v) => ({ nom: v.libelle, attrs: `${designe('bouton', v.id)} ${joue(v.jeu)}`, tenue: v.presse }))));
const valeurDite = (c: Choix): string => `<em>${esc(c.valeurs.find((v) => v.presse)?.libelle ?? '')}</em>`;

/** Une préférence : son réglage, puis ce que fait sa valeur. */
const tuileDePreference = ({ controle: c, aide, autres }: PreferenceEnScene): string => reglageDeScene({ nom: c.libelle, precision: aide, autres, reglage: c.type === 'curseur' ? tirer(c) : segments(c) });

/** Une règle : son réglage à portée quand il tient dans la tuile, sinon la valeur qu'elle a. */
function tuileDeRegle(r: RegleEnScene, tenue: boolean): string {
  const c = r.controle;
  const reglage = c.type === 'curseur' ? tirer(c, r.lecture!) : c.valeurs.map((v) => v.libelle).join('').length <= LETTRES_EN_SEGMENTS && c.type === 'choix' ? segments(c) : valeurDite(c);
  return reglageDeScene({ nom: r.nom, reglage, tenue, attrs: `data-geste="regle/${esc(r.id)}" data-regle="${esc(r.id)}"` });
}

const section = (id: string, nom: string, dit: string, corps: string): string => `<section data-section="${esc(id)}"><h2>${esc(nom)}${dit ? `<small>${esc(dit)}</small>` : ''}</h2>${corps}</section>`;

/** Ce que les règles `regles` disent d'elles : le livre, le départ du jeu, ou combien le joueur en a changé. */
function changees(regles: readonly RegleEnScene[]): string {
  const n = regles.filter((r) => r.changee).length;
  return n === 0 ? (regles.every((r) => r.depart.duLivre) ? MOTS.selonLeLivre : MOTS.commeAuDepart) : n === 1 ? 'une changée' : `${enLettres(n)} changées`;
}

/** Les valeurs que peut prendre la règle `r`, celle du départ marquée. */
function valeursDe(r: RegleEnScene): string {
  const c = r.controle, duDepart = r.maison || !r.depart.duLivre ? MOTS.depart : MOTS.livre;
  if (c.type === 'curseur') {
    return `<div class="gs-mesure">${tirer(c, r.lecture!)}</div>${ligneDeScene({ nom: r.depart.lecture, precision: duDepart, tenue: !r.changee, ...(r.changee ? { attrs: joue(r.depart.remettre), fermee: c.refus } : {}) })}`;
  }
  return c.valeurs.map((v) => {
    const depart = v.libelle === r.depart.lecture;
    return ligneDeScene({ nom: v.libelle, precision: depart ? duDepart : null, tenue: v.presse, attrs: `data-geste="valeur/${esc(v.id)}" ${joue(depart ? r.depart.remettre : v.jeu)}`, fermee: v.refus });
  }).join('');
}

/** Le panneau de la règle choisie `r` de la famille `famille`, et ce qui se règle le plus en jouant. */
function panneauDeLaRegle(r: RegleEnScene | undefined, famille: string, v: VueDesOptionsDeScene, d: DessinsDeLHote): string {
  const { familles, aPortee, verrou } = v.reglages;
  const aRemettre = verrou === null && familles.some((f) => f.regles.some((x) => x.changee));
  return panneauDeScene({
    ...(r ? { titre: r.nom, sousTitre: `${famille}, ${r.maison ? 'règle maison' : 'règle du livre'}` } : {}), cle: r?.id ?? '',
    corps: (r ? `${r.aide ? `<p>${esc(r.aide)}</p>` : ''}<h3>${MOTS.valeurs}</h3>${valeursDe(r)}${r.action ? ligneDeScene({ nom: r.action.libelle, attrs: joue(r.action.jeu), fermee: r.action.refus }) : ''}` : '')
      + `<div class="gs-a-portee"><h3>${MOTS.aPortee}</h3>${aPortee.map(({ nom, controle: c }) => reglageDeScene({ nom, reglage: c.type === 'curseur' ? tirer(c, String(c.valeur)) : segments(c) })).join('')}</div>`,
    pied: v.remettre ? demandeDeScene({
      question: 'Toutes les règles que vous avez changées reprendront leur réglage de départ.', oui: { nom: 'Les remettre', touche: 'Entrée', attrs: 'data-pause="oui"' }, non: { nom: 'Garder mes règles', touche: 'Échap', attrs: 'data-pause="annuler"' },
    }) : (aRemettre ? outilsDeScene([{ nom: MOTS.remettre, touche: 'X', attrs: 'data-pause="remettre"' }]) : '') + appelDeScene(v.revenir),
  }, d);
}

export function optionsDeScene(v: VueDesOptionsDeScene, d: DessinsDeLHote): string {
  const { volets, familles, verrou, retraits } = v.reglages;
  const cherche = pourLeFiltre(v.cherche.trim());
  const trouvees = familles.map((f) => ({ ...f, regles: cherche ? f.regles.filter((r) => pourLeFiltre(`${r.nom} ${r.aide ?? ''}`).includes(cherche)) : f.regles })).filter((f) => f.regles.length);
  const montrees = trouvees.flatMap((f) => f.regles.map((r) => ({ r, famille: f.nom })));
  const choisie = montrees.find(({ r }) => r.id === v.regle) ?? montrees[0];
  const { theme } = v;
  const confort = cherche ? [] : [
    { id: 'son', nom: MOTS.son, corps: volets.son.map(tuileDePreference).join('') },
    { id: 'affichage', nom: MOTS.affichage, corps: reglageDeScene({ nom: theme.nom, reglage: modesDeScene(theme.valeurs.map(([k, nom]) => ({ nom, attrs: `data-a="${esc(theme.a)}" data-k="${esc(k)}"`, tenue: k === theme.tenue }))) }) },
    { id: 'combat', nom: MOTS.combat, corps: volets.jeu.map(tuileDePreference).join('') },
  ];
  const versSection = (id: string, nom: string, marques = '') => ligneDeScene({ nom, marques, tenue: id === v.section, attrs: `data-geste="section/${esc(id)}" data-vers-section="${esc(id)}"` });
  return pageDeScene({
    classe: 'gs-options', titre: MOTS.titre, refus: null, outils: [v.revenir],
    sous: `${v.enPartie ? `<p>${MOTS.sous}</p>` : ''}${rechercheDeScene({ nom: MOTS.chercher, valeur: v.cherche, attrs: 'data-champ="cherche"', touche: 'F' })}`,
    corps: panneauDeScene({ cle: 'sections', corps: (confort.length ? `<h3>${MOTS.confort}</h3>${confort.map((s) => versSection(s.id, s.nom)).join('')}` : '')
      + `<h3>${MOTS.regles}</h3>${trouvees.map((f) => versSection(sectionDesRegles(f.nom), f.nom, `${f.regles.some((r) => r.changee) ? '<i class="gs-changee"></i>' : ''}<em>${f.regles.length}</em>`)).join('')}` }, d)
      + `<div class="gs-corps gs-sections" data-cle="${esc(cherche)}">${confort.map((s) => section(s.id, s.nom, '', s.corps)).join('')}${[verrou, retraits].map((x) => (x ? `<p class="gs-refus">${esc(x)}</p>` : '')).join('')}${
        trouvees.map((f) => section(sectionDesRegles(f.nom), f.nom, changees(f.regles), f.regles.map((r) => tuileDeRegle(r, r === choisie?.r)).join(''))).join('') || `<p>Aucune règle ne parle de « ${esc(v.cherche.trim())} ».</p>`}</div>`
      + panneauDeLaRegle(choisie?.r, choisie?.famille ?? '', v, d),
  });
}
