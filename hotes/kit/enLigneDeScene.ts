/**
 * LA PARTIE EN LIGNE EN SCÈNE (MyEdO/game#5325, MyEdO/game#7875) : le salon, où l'on rejoint une partie par son code ou en héberge une, et la
 * table, chaque joueur devant sa bande. Zones de `src/hote/salon.ts` et de `src/hote/table.ts` ; feuille `accueilDeScene.css`.
 */
import type { Bouton, Entite, Formulaire } from '../../src/hote/elements';
import type { ZonesDuSalon } from '../../src/hote/salon';
import type { ZonesDeLaTable } from '../../src/hote/table';
import { horsDeLaPartie } from './accueilDeScene';
import { ecu } from './ecu';
import { designe, elementDe, saisieALaPlace, type DessinsDeLHote, type GesteDePage } from './elements';
import { esc } from './kit';
import { appelDeScene, gesteDuBoutonDeScene, outilsDeScene, pageDeScene, panneauDeScene, troupeDeScene } from './piecesDeScene';

const MOTS = {
  salon: 'Jouer en ligne', tablee: 'L’hôte et jusqu’à trois invités', nom: 'Nom de joueur', code: 'Six caractères, que l’hôte vous donne',
  rejoindre: 'Rejoindre une partie', aideDeLInvite: 'L’hôte vous a donné un code : il ouvre sa table.', heberger: 'Héberger une partie', codeDeLaTable: 'Code de la table',
};
/** Les caractères du code d'une partie (`server/src/roomLogic.ts`). */
const LONGUEUR_DU_CODE = 6;
/** Combien de figures un siège montre. */
const FIGURES = 3;

/** `aide` : ce qu'héberger veut dire. */
export interface VueDuSalon { zones: Pick<ZonesDuSalon, 'salon.etat' | 'salon.gestes'>; aide: string; refus: string | null; decor?: readonly string[] }

/** Le panneau du formulaire `f` : ce qu'il ouvre, ses champs, et son appel ou la raison qui le ferme. */
const panneauDuFormulaire = (f: Formulaire, titre: string, aide: string, d: DessinsDeLHote): string => `<form ${designe('formulaire', f.id)} data-verbe="${esc(f.verbe)}">${panneauDeScene({
  titre, corps: `<p>${esc(aide)}</p><div class="gs-formulaire">${f.champs.map((s) => (s.type !== 'saisieTexte' ? '' : saisieALaPlace(s, `<label><span>${esc(s.libelle)}</span><input type="text" value="${esc(s.valeur)}" required ${s.nom === 'code'
    ? `class="gs-code" pattern=".{${LONGUEUR_DU_CODE}}" maxlength="${LONGUEUR_DU_CODE}" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="${MOTS.code}"` : `placeholder="${MOTS.nom}"`}></label>`))).join('')}</div>`,
  pied: appelDeScene({ nom: f.libelle, attrs: 'data-a="formulaire"', fermee: f.refus }),
}, d)}</form>`;

export function salonDeScene({ zones: z, aide, refus, decor }: VueDuSalon, d: DessinsDeLHote): string {
  const gestes = z['salon.gestes'];
  const formulaire = (verbe: string) => gestes.find((g): g is Formulaire => g.type === 'formulaire' && g.verbe === verbe);
  const boutons = gestes.filter((g): g is Bouton => g.type === 'bouton').map((b) => ({ ...gesteDuBoutonDeScene(b), touche: 'Échap' }));
  const [rejoindre, heberger] = [formulaire('rejoindre'), formulaire('heberger')];
  const etat = z['salon.etat'].map((l) => `<p data-ton="${l.ton}" role="${l.ton === 'echec' ? 'alert' : 'status'}">${esc(l.texte)}</p>`).join('');
  return horsDeLaPartie(pageDeScene({
    classe: 'gs-salon', titre: MOTS.salon, sous: `<p>${MOTS.tablee}</p>`, outils: boutons, refus,
    corps: rejoindre && heberger ? `${etat}${panneauDuFormulaire(rejoindre, MOTS.rejoindre, MOTS.aideDeLInvite, d)}${panneauDuFormulaire(heberger, MOTS.heberger, aide, d)}`
      : panneauDeScene({ corps: etat, pied: '<i class="gs-attente"></i>' }, d),
  }), d, decor);
}

export interface VueDeLaTable { zones: ZonesDeLaTable; decor: readonly string[]; retour: GesteDePage; refus: string | null }

const texteDe = (e: Entite, id: string): string => esc(elementDe(e.elements, 'ligne', id)?.texte ?? '');

/** Le siège `e`, sa bande tournée vers le milieu de la table ; un siège libre dit comment le prendre. */
function siege(e: Entite, versLaGauche: boolean, d: DessinsDeLHote): string {
  if (e.id.startsWith('libre/')) return `<li class="libre"><b>${esc(e.nom)}</b><span>${texteDe(e, 'faction')}</span></li>`;
  const etat = elementDe(e.elements, 'ligne', 'etat');
  const figures = e.elements.flatMap((x) => (x.type === 'portrait' ? [x.combattant] : [])).slice(0, FIGURES);
  return `<li data-ton="${etat?.ton ?? 'neutre'}"${elementDe(e.elements, 'puce', 'vous') ? ' aria-current="true"' : ''}>${troupeDeScene(figures, d, { versLaGauche, parRang: FIGURES })}${e.blason ? ecu(e.blason, d) : ''}<b>${esc(e.nom)}</b><span>${texteDe(e, 'faction')}</span><em>${texteDe(e, 'etat')}</em></li>`;
}

export function tableDeScene({ zones: z, decor, retour, refus }: VueDeLaTable, d: DessinsDeLHote): string {
  const titre = z['table.titre'][0], joueurs = z['table.joueurs'], code = z['table.code'][0].texte;
  const appel = z['table.gestes'].find((b) => b.focus);
  return horsDeLaPartie(pageDeScene({
    classe: 'gs-table', titre: titre.nom, sous: `<p>${texteDe(titre, 'attend')}</p>`, refus, outils: [{ nom: retour.libelle, touche: 'Échap', attrs: `data-geste="${esc(retour.id)}"`, fermee: retour.refus }],
    corps: `<p class="gs-code-de-la-table">${MOTS.codeDeLaTable}<b class="gs-code">${esc(code)}</b></p>
      <ul class="gs-sieges">${joueurs.map((e, i) => siege(e, i >= joueurs.length / 2, d)).join('')}</ul>
      <footer>${outilsDeScene(z['table.gestes'].filter((b) => b !== appel).map(gesteDuBoutonDeScene))}${appel ? appelDeScene({ ...gesteDuBoutonDeScene(appel), touche: 'Entrée' }) : ''}</footer>`,
  }), d, decor);
}
