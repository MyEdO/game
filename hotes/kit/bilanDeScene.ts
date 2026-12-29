/**
 * LE BILAN DE LA SEMAINE EN SCÈNE (MyEdO/game#7875) : ce qui est arrivé à chacun, une carte par effet, ce que chaque quartier a rapporté,
 * les comptes de la bande et ce qu'elle sait du reste de la cité. Chaînes HTML que dessinent `piecesDeScene.css` et `grandeScene.css`.
 */
import type { BilanDeLaSemaine, CarteDuBilan } from '../../src/hote/bilanDeLaSemaine';
import type { DessinsDeLHote } from './elements';
import { esc } from './kit';
import {
  appelDeScene,
  bourseDeScene,
  chiffreDeScene,
  ligneDeScene,
  membreDeScene,
  mesureDeScene,
  montantDeScene,
  outilDeScene,
  pageDeScene,
  panneauDeScene,
  pastillesDeScene,
  vieDeScene,
  type OutilDeScene,
} from './piecesDeScene';
import { hommesDeMain, pretsAuCombat } from './semaineDeScene';

export interface VueDuBilan { bilan: BilanDeLaSemaine; journal: OutilDeScene; suite: OutilDeScene; refus: string | null }

const MOTS = {
  titre: 'La semaine a passé', lieutenants: 'Vos lieutenants', bande: 'Votre bande', hommes: 'Vos hommes de main', betes: 'Vos bêtes', calme: 'Rien à signaler.', quartiers: 'Vos quartiers', comptes: 'Vos comptes', lundi: 'En bourse lundi', reste: 'Il vous reste', ailleurs: 'Ailleurs dans la cité', blessures: 'Blessures', depenser: 'Dépenser', px: 'PX',
};
/** Au-delà, une carte compte ses hommes au lieu de les nommer. */
const NOMMES = 3;

/** Qui est de la carte : leurs noms, chacun son compte, ou combien ils sont. */
const quiEnEst = ({ membres, noms }: CarteDuBilan): string => (membres.length > NOMMES && new Set(membres.map((m) => m.nom)).size > 1 ? hommesDeMain(membres) : noms);
const carte = (c: CarteDuBilan, d: DessinsDeLHote): string => membreDeScene({
  id: c.membres[0].id, rang: c.membres.length === 1 ? c.membres[0].rang : undefined, nom: quiEnEst(c), dits: c.lignes,
  mesure: c.vie ? mesureDeScene({ nom: MOTS.blessures, valeur: c.vie.join(' / '), barre: vieDeScene(c.vie) }) : '',
  fin: c.px || c.aDepenser !== null ? `<div class="gs-fin">${c.px ? chiffreDeScene({ valeur: `+${c.px}`, nom: MOTS.px }) : ''}${
    c.aDepenser === null ? '' : outilDeScene({ nom: `${MOTS.depenser} ${c.aDepenser} ${MOTS.px}`, attrs: `data-a-progresser="${esc(c.membres[0].id)}"` })}</div>` : '',
}, d);
const cartes = (titre: string, dedans: readonly string[], classe = ''): string => (dedans.length ? `<section${classe && ` class="${classe}"`}><h3>${titre}</h3><div>${dedans.join('')}</div></section>` : '');

export function bilanDeScene({ bilan, journal, suite, refus }: VueDuBilan, d: DessinsDeLHote): string {
  const { sous, meneurs, hommes, bande, quartiers, comptes, ailleurs, prets, membres } = bilan;
  const compte = (nom: string, valeur: string, classe = ''): string => `<tr${classe ? ` class="${classe}"` : ''}><th scope="row">${esc(nom)}</th><td>${valeur}</td></tr>`;
  const vide = !meneurs.length && !hommes.length && !bande.length;
  return pageDeScene({
    classe: 'gs-bilan', titre: MOTS.titre, sous: `<p>${esc(sous)}</p>${bourseDeScene({ argent: comptes.reste }, d)}`, outils: [journal], refus,
    corps: `<div class="gs-vecu" data-cle="bilan">${cartes(meneurs.some((c) => c.membres.some((m) => m.rang)) ? MOTS.lieutenants : MOTS.bande, meneurs.map((c) => carte(c, d)))}${cartes(([['hommes', false], ['betes', true]] as const).flatMap(([mot, bete]) => (hommes.some((c) => c.membres.some((m) => m.bete === bete)) ? [MOTS[mot]] : [])).join(' · '), hommes.map((c) => carte(c, d)))}${
      cartes('Pour toute la bande', bande.length ? [pastillesDeScene(bande, d)] : [], 'gs-suivi')}${vide ? `<p>${MOTS.calme}</p>` : ''}</div>
    <div class="gs-cote">${panneauDeScene({ titre: MOTS.comptes, cle: 'comptes', corps: `<table class="gs-comptes">${comptes.depart ? compte(MOTS.lundi, montantDeScene(comptes.depart)) : ''}${
      comptes.lignes.map((l) => compte(l.nom, `${l.signe} ${montantDeScene(l.montant)}`, l.depense ? 'depense' : 'recette')).join('')}${compte(MOTS.reste, montantDeScene(comptes.reste), 'reste')}</table>${
      quartiers.length ? `<h3>${MOTS.quartiers}</h3>${quartiers.map((q) => ligneDeScene({ nom: q.nom, precision: q.lignes.join(' · ') })).join('')}` : ''}${
      ailleurs.length ? `<h3>${MOTS.ailleurs}</h3>${pastillesDeScene(ailleurs, d)}` : ''}` }, d)}
      <div class="gs-pret">${pretsAuCombat(prets, membres) ? `<p>${esc(pretsAuCombat(prets, membres))}</p>` : ''}${appelDeScene(suite)}</div></div>`,
  });
}
