/**
 * LE BILAN DE LA SEMAINE EN SCÈNE (MyEdO/game#7875) : ce qui est arrivé à chacun, une carte par effet, ce que chaque quartier a rapporté,
 * les comptes de la bande et ce qu'elle sait du reste de la cité. Chaînes HTML que dessinent `piecesDeScene.css` et `grandeScene.css`.
 */
import type { BilanDeLaSemaine, CarteDuBilan } from '../../src/hote/bilanDeLaSemaine';
import { nomEtNombre } from '../../src/i18n';
import type { DessinsDeLHote } from './elements';
import { esc } from './kit';
import { appelDeScene, bourseDeScene, ligneDeScene, montantDeScene, pageDeScene, panneauDeScene, rondDeScene, type OutilDeScene } from './piecesDeScene';
import { hommesDeMain, pretsAuCombat } from './semaineDeScene';

export interface VueDuBilan { bilan: BilanDeLaSemaine; journal: OutilDeScene; suite: OutilDeScene; refus: string | null }

const MOTS = {
  titre: 'La semaine a passé', lieutenants: 'Vos lieutenants', bande: 'Votre bande', hommes: 'Vos hommes de main', betes: 'Vos bêtes', calme: 'Rien à signaler.', quartiers: 'Vos quartiers', comptes: 'Vos comptes', lundi: 'En bourse lundi', reste: 'Il vous reste', ailleurs: 'Ailleurs dans la cité',
};
/** Au-delà, une carte compte ses hommes au lieu de les nommer. */
const NOMMES = 3;

/** Qui est de la carte : leurs noms, chacun son compte, ou combien ils sont. */
const quiEnEst = ({ membres }: CarteDuBilan): string => {
  const noms = [...new Set(membres.map((m) => m.nom))];
  return noms.length > NOMMES || (noms.length > 1 && membres.length > NOMMES) ? hommesDeMain(membres) : noms.map((nom) => nomEtNombre({ nom, nombre: membres.filter((m) => m.nom === nom).length })).join(', ');
};
const carte = (c: CarteDuBilan, d: DessinsDeLHote): string =>
  `<li class="gs-carte ${c.ton}">${rondDeScene(c.membres[0].id, c.membres.length === 1 ? c.membres[0].rang : undefined, d)}<div><b>${esc(quiEnEst(c))}</b>${c.lignes.map((l) => `<small>${esc(l)}</small>`).join('')}</div></li>`;
const cartes = (titre: string, dedans: readonly string[]): string => (dedans.length ? `<section><h3>${titre}</h3><ul>${dedans.join('')}</ul></section>` : '');

export function bilanDeScene({ bilan, journal, suite, refus }: VueDuBilan, d: DessinsDeLHote): string {
  const { sous, meneurs, hommes, bande, quartiers, comptes, ailleurs, prets, membres } = bilan;
  const compte = (nom: string, valeur: string, classe = ''): string => `<tr${classe ? ` class="${classe}"` : ''}><th scope="row">${esc(nom)}</th><td>${valeur}</td></tr>`;
  const vide = !meneurs.length && !hommes.length && !bande.length;
  return pageDeScene({
    classe: 'gs-bilan', titre: MOTS.titre, sous: `<p>${esc(sous)}</p>${bourseDeScene({ argent: comptes.reste }, d)}`, outils: [journal], refus,
    corps: `<div class="gs-vecu" data-cle="bilan">${cartes(meneurs.some((c) => c.membres.some((m) => m.rang)) ? MOTS.lieutenants : MOTS.bande, meneurs.map((c) => carte(c, d)))}${cartes(([['hommes', false], ['betes', true]] as const).flatMap(([mot, bete]) => (hommes.some((c) => c.membres.some((m) => m.bete === bete)) ? [MOTS[mot]] : [])).join(' · '), hommes.map((c) => carte(c, d)))}${
      cartes('Pour toute la bande', bande.map((x) => `<li class="gs-carte nouvelle"><div><b>${esc(x)}</b></div></li>`))}${vide ? `<p>${MOTS.calme}</p>` : ''}</div>
    <div class="gs-cote">${panneauDeScene({ titre: MOTS.comptes, cle: 'comptes', corps: `<table class="gs-comptes">${comptes.depart ? compte(MOTS.lundi, montantDeScene(comptes.depart)) : ''}${
      comptes.lignes.map((l) => compte(l.nom, `${l.signe < 0 ? '–' : '+'} ${montantDeScene(l.montant)}`, l.signe < 0 ? 'depense' : 'recette')).join('')}${compte(MOTS.reste, montantDeScene(comptes.reste), 'reste')}</table>${
      quartiers.length ? `<h3>${MOTS.quartiers}</h3>${quartiers.map((q) => ligneDeScene({ nom: q.nom, precision: q.lignes.join(' · ') })).join('')}` : ''}${
      ailleurs.length ? `<h3>${MOTS.ailleurs}</h3>${ailleurs.map((x) => ligneDeScene({ nom: x })).join('')}` : ''}` }, d)}
      <div class="gs-pret">${pretsAuCombat(prets, membres) ? `<p>${esc(pretsAuCombat(prets, membres))}</p>` : ''}${appelDeScene(suite)}</div></div>`,
  });
}
