/**
 * LE COMPTOIR EN SCÈNE (MyEdO/game#7875) : l'enseigne, la page tenue et la bourse ; les choses au rayon, par groupe ; la chose choisie, à qui
 * elle irait et ce qu'il y gagne, puis le panier ou le lot ; les gestes de la page à gauche, le principal à droite. Un clic joue le
 * jeu de l'hôte, ou change ce que la page montre (`data-regard`). Chaînes HTML que dessinent `piecesDeScene.css` et `comptoirDeScene.css`.
 */
import type {
  ChiffreDuMembre,
  ChoixAuComptoir,
  ComptoirEnScene,
  ContratAuComptoir,
  GesteAuComptoir,
  LigneAuComptoir,
  MembreAuComptoir,
  RegardAuComptoir,
  TuileAuComptoir,
} from '../../src/hote/comptoirEnScene';
import { joue, type DessinsDeLHote } from './elements';
import { esc } from './kit';
import {
  appelDeScene, bourseDeScene, carteDeScene, familleDeScene, ligneDeScene, modesDeScene, montantDeScene, ongletsDeScene, pageDeScene, panneauDeScene, pucesDeScene, rondDeScene, tuileDeScene,
  type GesteDeScene,
} from './piecesDeScene';

export interface VueDuComptoirDeScene {
  comptoir: ComptoirEnScene;
  /** Où le joueur revient en quittant l'échoppe. */
  sortie: string;
  refus: string | null;
}

const MOTS = { commandes: 'En commande', vider: 'Tout reposer' };

const regarde = (r: Partial<RegardAuComptoir>): string => `data-regard="${esc(JSON.stringify(r))}"`;
const attributs = ({ jeu, regard }: Pick<GesteAuComptoir, 'jeu' | 'regard'>): string => (regard ? regarde(regard) : jeu ? joue(jeu) : '');
const geste = ({ nom, touche, refus, precision, ...g }: GesteAuComptoir): GesteDeScene & { precision?: string } => ({ nom, touche, fermee: refus, attrs: attributs(g), ...(precision ? { precision } : {}) });

const tuile = (x: TuileAuComptoir): string => tuileDeScene({
  nom: x.nom, precision: x.precision, prix: x.prix && montantDeScene(x.prix), mention: x.mention, tenue: x.tenue, pale: x.pale,
  attrs: `${x.jeu ? joue(x.jeu) : regarde({ choisi: x.id })} data-id="chose/${esc(x.id)}"`,
});

const chiffre = ({ valeur, nom, ton }: ChiffreDuMembre): string => `<span class="gs-chiffre${ton ? ` ${ton}` : ''}">${esc(valeur)}<small>${esc(nom)}</small></span>`;
/** Un membre devant la chose choisie : il se presse pour la lui prendre. */
function essai(m: MembreAuComptoir, dire: boolean, d: DessinsDeLHote): string {
  const dedans = `${rondDeScene(m.id, undefined, d)}<span class="gs-elu"><b>${esc(m.nom)}${m.combien > 1 ? ` <em>× ${m.combien}</em>` : ''}</b>${m.porte ? `<small>${esc(m.porte)}</small>` : ''}<small class="gs-charge${m.charge.mal ? ' mal' : ''}">${esc(m.charge.texte)}</small>${m.refus && dire && !m.combien ? `<small class="mal">${esc(m.refus)}</small>` : ''}</span>${m.chiffres.map(chiffre).join('')}`;
  const classe = `gs-essai${m.tenu ? ' tenu' : ''}`;
  return m.jeu ? `<button type="button" class="${classe}" aria-pressed="${m.tenu}" data-id="essai/${esc(m.id)}" ${m.refus ? 'aria-disabled="true"' : joue(m.jeu)}>${dedans}</button>` : `<div class="${classe}">${dedans}</div>`;
}

/** Les membres devant la chose choisie ; un refus qui leur est commun se dit une fois, au geste principal, sinon (`auPanier`) sous le titre. */
function essais({ titre, liste }: { titre: string; liste: MembreAuComptoir[] }, auPanier: boolean, d: DessinsDeLHote): string {
  const commun = liste.length > 1 && liste.every((m) => m.refus === liste[0].refus) ? liste[0].refus : null;
  return `<h3>${esc(titre)}</h3>${commun && auPanier ? `<p class="gs-commun">${esc(commun)}</p>` : ''}${liste.map((m) => essai(m, !commun, d)).join('')}`;
}

const termes = (liste: ContratAuComptoir['termes']): string => `<dl>${liste.map((x) => `<div><dt>${esc(x.nom)}</dt><dd>${esc(x.valeur)}</dd></div>`).join('')}</dl>`;
/** Ce qu'une commande engage, puis ce qu'il en advient. */
const contrat = ({ termes: dus, issues }: ContratAuComptoir): string => `<section class="gs-contrat">${termes(dus)}<h3>${esc(issues.titre)}</h3>${termes(issues.liste)}</section>`;

const ligne = (l: LigneAuComptoir): string => `<li><span><b>${esc(l.nom)}</b> <small>${esc(l.precision)}</small></span>${l.montant ? `<strong>${montantDeScene(l.montant)}</strong>` : ''}${l.gestes.map((g) =>
  `<button type="button" class="gs-rondelle" aria-label="${esc(`${g.nom} : ${l.nom}`)}" ${joue(g.jeu)}>${esc(g.signe)}</button>`).join('')}</li>`;
const choisir = ({ nom, valeurs }: ChoixAuComptoir): string => familleDeScene({
  groupe: 'comptoir', nom, combien: valeurs.length, precision: null, ouverte: false,
  lignes: valeurs.map((v) => ligneDeScene({ nom: v.nom, fermee: v.refus, tenue: !!v.tenu, attrs: attributs(v) })).join(''),
});
const donner = ({ nom, valeurs }: ChoixAuComptoir): string => `<h3>${esc(nom)}</h3>${pucesDeScene(valeurs.filter((v) => !v.refus).map((v) => ({ nom: v.nom, attrs: attributs(v), tenue: v.tenu })))}`;

/** Le comptoir : son rayon, la chose choisie et le geste qui la prend. */
export function comptoirDeScene({ comptoir: c, sortie, refus }: VueDuComptoirDeScene, d: DessinsDeLHote): string {
  const { choisi, lignes } = c;
  const corps = (choisi ? `${choisi.contrat ? contrat(choisi.contrat) : ''}${choisi.membres ? essais(choisi.membres, !!lignes, d) : ''}${
    choisi.gestes.map((g) => ligneDeScene({ ...geste(g), precision: g.precision, tenue: g.tenu })).join('')}` : '')
    + (lignes ? `<section class="gs-panier"><h3>${esc(lignes.titre)}</h3>${lignes.liste.length ? `<ul>${lignes.liste.map(ligne).join('')}</ul>${lignes.choix.map(choisir).join('')}` : lignes.choix.map(donner).join('')}${
      lignes.vider ? ligneDeScene({ nom: MOTS.vider, attrs: joue(lignes.vider) }) : ''}</section>` : '')
    + (c.commandes.length ? `<section class="gs-panier"><h3>${MOTS.commandes}</h3><ul>${c.commandes.map((x) => `<li><span>${esc(x)}</span></li>`).join('')}</ul></section>` : '');
  const valeurs = (liste: ComptoirEnScene['modes']) => liste.map((v) => ({ nom: v.nom, tenue: v.tenue, attrs: `data-id="vue/${esc(v.nom)}" ${regarde(v.regard)}` }));
  const cle = c.onglets.find((o) => o.tenue)?.nom ?? '';
  return pageDeScene({
    classe: 'gs-comptoir', titre: c.titre, refus, outils: [{ nom: sortie, touche: 'Échap', attrs: joue(c.sortie) }],
    sous: `${c.lieu ? `<p class="gs-lieu-dit">${esc(c.lieu)}</p>` : ''}${modesDeScene(valeurs(c.modes))}${bourseDeScene({ argent: c.bourse, precision: null }, d)}`,
    corps: `<div class="gs-etal">${c.onglets.length ? ongletsDeScene(valeurs(c.onglets)) : ''}<div class="gs-rayons${c.rayons.cote ? ' cote' : ''}" data-cle="${esc(`${c.modes.find((m) => m.tenue)?.nom}/${cle}`)}">${
      c.vide ? `<p>${esc(c.vide)}</p>` : `<div class="gs-colonnes">${c.rayons.liste.map((r) => `<section><h3>${esc(r.nom)}</h3>${r.tuiles.map(tuile).join('')}</section>`).join('')}</div>`}</div>${
      c.gestes.length ? `<nav class="gs-cartes">${c.gestes.map((g) => carteDeScene(geste(g))).join('')}</nav>` : ''}</div>
    <div class="gs-vis-a-vis">${choisi || lignes ? panneauDeScene({ titre: choisi?.nom, sousTitre: choisi?.faits, corps, cle: choisi?.cle }, d) : ''}${
      c.suite ? `<div class="gs-conclure">${c.annonce ? `<p>${esc(c.annonce)}</p>` : ''}${appelDeScene(geste(c.suite))}</div>` : ''}</div>`,
  });
}
