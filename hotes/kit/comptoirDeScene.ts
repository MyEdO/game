/**
 * LE COMPTOIR EN SCÈNE (MyEdO/game#7875) : l'enseigne, la page tenue et la bourse ; les choses au rayon, par groupe ; la chose choisie, à qui
 * elle irait et ce qu'il y gagne, puis le panier ou le lot ; les gestes de la page à gauche, le principal à droite. Un clic joue le
 * jeu de l'hôte, ou change ce que la page montre (`data-regard`). Chaînes HTML que dessinent `piecesDeScene.css` et `comptoirDeScene.css`.
 */
import type {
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
import { apercuDe, esc, picto } from './kit';
import { prose } from './pages';
import {
  appelDeScene, bourseDeScene, carteDeScene, chargeDeScene, chiffreDeScene, chosesDeScene, cocheDeScene, familleDeScene, ligneDeScene, membreDeScene, mesuresDUneChose, modesDeScene, ongletsDeScene, pageDeScene, panneauDeScene, prixDeScene, pucesDeScene, tuileDeScene, visagesDeScene,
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

/** Les choses d'un rayon : celles qui se dessinent à leur image, les autres en tuiles. */
function auRayon(tuiles: readonly TuileAuComptoir[], d: DessinsDeLHote): string {
  const attrs = (x: TuileAuComptoir) => `${x.jeu ? joue(x.jeu) : regarde({ choisi: x.id })} data-id="chose/${esc(x.id)}"${apercuDe(x.apercu)}`;
  return chosesDeScene(tuiles.flatMap((x) => (x.icone === undefined ? [] : [{
    dessin: x.icone, nom: x.nom, mot: x.qui ? undefined : x.precision ?? undefined, prix: prixDeScene(x, d), sous: x.qui ? visagesDeScene(x.qui, d) : esc(x.mention ?? ''), attrs: attrs(x), vu: x.tenue, pale: x.pale, coche: x.coche,
  }])), d, { choisir: true }) + tuiles.filter((x) => x.icone === undefined).map((x) => tuileDeScene({ nom: x.nom, precision: x.precision, prix: prixDeScene(x, d), mention: x.mention, tenue: x.tenue, pale: x.pale, attrs: attrs(x) })).join('');
}

/** Un membre devant la chose choisie : il se presse pour la lui prendre, ou se coche. */
const essai = (m: MembreAuComptoir, dire: boolean, d: DessinsDeLHote): string => membreDeScene({
  id: m.id, nom: m.nom, combien: m.combien, dits: m.porte ? [m.porte] : [], mesure: m.coche === undefined ? chargeDeScene(m.charge) : '', mal: dire && !m.combien ? m.refus : null,
  fin: m.chiffres.map(chiffreDeScene).join('') + (m.coche === undefined ? '' : cocheDeScene(m.coche)), tenu: m.tenu, fermee: !!m.refus, ...(m.regard ? { attrs: `data-id="essai/${esc(m.id)}" ${regarde(m.regard)}` } : m.jeu ? { attrs: `data-id="essai/${esc(m.id)}" ${joue(m.jeu)}` } : {}),
}, d);

/** Les membres devant la chose choisie ; un refus qui leur est commun se dit une fois, au geste principal, sinon (`auPanier`) sous le titre. */
function essais({ titre, liste }: { titre: string; liste: MembreAuComptoir[] }, auPanier: boolean, d: DessinsDeLHote): string {
  const commun = liste.length > 1 && liste.every((m) => m.refus === liste[0].refus) ? liste[0].refus : null;
  return `<h3>${esc(titre)}</h3>${commun && auPanier ? `<p class="gs-commun">${esc(commun)}</p>` : ''}${liste.map((m) => essai(m, !commun, d)).join('')}`;
}

const termes = (liste: ContratAuComptoir['termes']): string => `<dl>${liste.map((x) => `<div><dt>${esc(x.nom)}</dt><dd>${esc(x.valeur)}</dd></div>`).join('')}</dl>`;
/** Ce qu'une commande engage, puis ce qu'il en advient. */
const contrat = ({ termes: dus, issues }: ContratAuComptoir): string => `<section class="gs-contrat">${termes(dus)}<h3>${esc(issues.titre)}</h3>${termes(issues.liste)}</section>`;

const ligne = (l: LigneAuComptoir, d: DessinsDeLHote): string => `<li><span><b>${esc(l.nom)}</b> <small>${esc(l.precision)}</small></span>${l.montant ? `<strong>${prixDeScene({ prix: l.montant, reserve: l.reserve }, d)}</strong>` : ''}${l.gestes.map((g) =>
  `<button type="button" class="gs-rondelle" aria-label="${esc(`${g.nom} : ${l.nom}`)}" ${joue(g.jeu)}>${esc(g.signe)}</button>`).join('')}</li>`;
const choisir = ({ nom, valeurs }: ChoixAuComptoir): string => familleDeScene({
  groupe: 'comptoir', nom, combien: valeurs.length, precision: null, ouverte: false,
  lignes: valeurs.map((v) => ligneDeScene({ nom: v.nom, fermee: v.refus, tenue: !!v.tenu, attrs: attributs(v) })).join(''),
});
const donner = ({ nom, valeurs }: ChoixAuComptoir): string => `<h3>${esc(nom)}</h3>${pucesDeScene(valeurs.filter((v) => !v.refus).map((v) => ({ nom: v.nom, attrs: attributs(v), tenue: v.tenu })))}`;

/** Le comptoir : son rayon, la chose choisie et le geste qui la prend. */
export function comptoirDeScene({ comptoir: c, sortie, refus }: VueDuComptoirDeScene, d: DessinsDeLHote): string {
  const { choisi, lignes } = c, preneurs = lignes ? [] : (choisi?.membres?.liste ?? []).filter((m) => m.tenu), rayon = c.rayons.liste.find((r) => r.tuiles.some((x) => x.tenue)), dessin = rayon?.tuiles.find((x) => x.tenue)?.icone;
  const corps = (choisi ? `${mesuresDUneChose(choisi.mesures, d)}${choisi.contrat ? contrat(choisi.contrat) : ''}${choisi.membres ? essais(choisi.membres, !!lignes, d) : ''}${
    choisi.gestes.map((g) => ligneDeScene({ ...geste(g), precision: g.precision, tenue: g.tenu })).join('')}${choisi.texte ? prose([choisi.texte], 'texte du livre', { table: d.table }) : ''}` : '')
    + (lignes ? `<section class="gs-panier"><h3>${esc(lignes.titre)}</h3>${lignes.liste.length ? `<ul>${lignes.liste.map((l) => ligne(l, d)).join('')}</ul>${lignes.choix.map(choisir).join('')}` : lignes.choix.map(donner).join('')}${
      lignes.vider ? ligneDeScene({ nom: MOTS.vider, attrs: joue(lignes.vider) }) : ''}</section>` : '')
    + (c.commandes.length ? `<section class="gs-panier"><h3>${MOTS.commandes}</h3><ul>${c.commandes.map((x) => `<li><span>${esc(x)}</span></li>`).join('')}</ul></section>` : '');
  const valeurs = (liste: ComptoirEnScene['modes']) => liste.map((v) => ({ nom: v.nom, ...(v.icone ? { signe: picto(d.icone(v.icone), 24) } : {}), ...(v.combien ? { marque: String(v.combien) } : {}), tenue: v.tenue, attrs: `data-id="vue/${esc(v.nom)}" ${regarde(v.regard)}` }));
  const cle = c.onglets.find((o) => o.tenue)?.nom ?? '';
  return pageDeScene({
    classe: 'gs-comptoir', titre: c.titre, refus, outils: [{ nom: sortie, touche: 'Échap', attrs: joue(c.sortie) }],
    sous: `${c.lieu ? `<p class="gs-lieu-dit">${esc(c.lieu)}</p>` : ''}${modesDeScene(valeurs(c.modes))}${bourseDeScene({ argent: c.bourse, reserve: c.reserve }, d)}`,
    corps: `<div class="gs-etal">${c.onglets.length ? ongletsDeScene(valeurs(c.onglets)) : ''}<div class="gs-rayons${c.rayons.cote ? ' cote' : ''}" data-cle="${esc(`${c.modes.find((m) => m.tenue)?.nom}/${cle}`)}">${
      c.vide ? `<p>${esc(c.vide)}</p>` : `<div class="gs-travees">${c.rayons.liste.map((r) => `<section${r.nom === null ? ' class="voulus"' : ''}>${r.nom === null ? '' : `<h3>${esc(r.nom)}</h3>`}${auRayon(r.tuiles, d)}</section>`).join('')}</div>`}</div>${
      c.gestes.length ? `<nav class="gs-cartes">${c.gestes.map((g) => carteDeScene(geste(g), d)).join('')}</nav>` : ''}</div>
    <div class="gs-vis-a-vis">${choisi || lignes ? panneauDeScene({ regardee: choisi ? { dessin, nom: choisi.nom, sous: rayon?.nom ?? undefined } : undefined, sousTitre: choisi?.faits, corps, cle: choisi?.cle }, d) : ''}${
      c.suite ? `<div class="gs-conclure">${preneurs.length || c.annonce ? `<div class="gs-solde">${preneurs.length ? visagesDeScene(preneurs.map((m) => m.id), d) : ''}${preneurs.length === 1 ? `<b>${esc(preneurs[0].nom)}</b>` : ''}<span>${esc(c.annonce ?? '')}</span></div>` : ''}${appelDeScene({ ...geste(c.suite), dessine: prixDeScene(c.suite, d) })}</div>` : ''}</div>`,
  });
}
