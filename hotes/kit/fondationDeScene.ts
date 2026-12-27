/**
 * LA BANDE QUI SE FONDE, EN SCÈNE (MyEdO/game#5215 ; MyEdO/game#7875) : sans chef, ceux qui peuvent la mener, debout devant leur
 * lieu, et ce que vaut celui que le joueur regarde ; avec lui, ses membres debout derrière lui, et à droite ses recrues, ou le membre
 * regardé, sa fiche et son renvoi. Zones de `src/hote/fondation.ts`. Chaînes HTML que dessinent `piecesDeScene.css` et `grandeScene.css`.
 */
import type { Bouton, Entite, Puce } from '../../src/hote/elements';
import type { comptesDeLaFondation, ZonesDeLaFondation } from '../../src/hote/fondation';
import { rangDeCompagnons } from './compagnieDeScene';
import { designe, elementDe, gesteDuBouton, joue, type DessinsDeLHote, type GesteDePage } from './elements';
import { apercuDe, esc } from './kit';
import { ecu } from './ecu';
import {
  appelDeScene,
  bourseDeScene,
  ligneDeScene,
  outilsDeScene,
  pageDeScene,
  panneauDeScene,
  piedDeScene,
  rondDeScene,
  scoresDeScene,
  type GesteDeScene,
} from './piecesDeScene';

export interface VueDeLaFondation {
  zones: ZonesDeLaFondation;
  comptes: ReturnType<typeof comptesDeLaFondation>;
  /** L'entité que le joueur regarde : un chef possible, un membre ; sans elle, le premier chef, ou les recrues. */
  regardee: string | undefined;
  /** Le geste qui fait partir la bande, et celui qui la quitte. */
  geste: GesteDePage;
  retour: GesteDePage;
  refus: string | null;
}

/** Ce que le kit écrit lui-même à la fondation. */
const MOTS = { recrues: 'À recruter', complet: 'Votre bande est au complet.', autres: 'Voir les recrues', chef: 'Votre chef', combat: 'Au combat', talents: 'Talents et traits' };

const texte = (e: Entite, id: string): string => elementDe(e.elements, 'ligne', id)?.texte ?? '';
const portrait = (e: Entite): string | undefined => e.elements.flatMap((x) => (x.type === 'portrait' ? [x.combattant] : []))[0];
const boutons = (e: Entite): Bouton[] => e.elements.filter((x): x is Bouton => x.type === 'bouton');
const gesteDe = (b: Bouton): GesteDeScene => ({ nom: b.libelle, designe: designe('bouton', b.id), attrs: `${joue(b.jeu)}${apercuDe(b.apercu)}`, fermee: b.refus });

/** Le personnage `e` debout, que le joueur regarde ou non. */
const debout = (e: Entite, regarde: boolean, chef: boolean, d: DessinsDeLHote): string =>
  `<button type="button" class="gs-compagnon" data-regarde="${esc(e.id)}" aria-pressed="${regarde}">${piedDeScene(portrait(e)!, chef ? 'chef' : undefined, d)}<b>${esc(e.nom)}</b><span>${esc(texte(e, 'metier'))}</span></button>`;

/** La place du chef que le joueur crée, sur la silhouette de `modele`. */
function aCreer(e: Entite, modele: string | undefined, d: DessinsDeLHote): string {
  const [creer] = boutons(e);
  return `<button type="button" class="gs-compagnon gs-libre" ${gesteDuBouton(creer)}>${modele ? piedDeScene(modele, undefined, d) : ''}<b>${esc(creer.libelle)}</b><span>${esc(texte(e, 'metier'))}</span></button>`;
}

/** Ce que vaut `e` : son profil, ses Blessures et ses armes, ses Talents. */
const valeurs = (e: Entite): string => {
  const profil = e.elements.filter((x): x is Puce => x.type === 'puce');
  return scoresDeScene(profil.map((p) => ({ valeur: p.valeur ?? '–', nom: p.libelle })), 5)
    + `<h3>${MOTS.combat}</h3><p>${esc(texte(e, 'faits'))}</p>${texte(e, 'talents') ? `<h3>${MOTS.talents}</h3><p>${esc(texte(e, 'talents'))}</p>` : ''}`;
};

/** La recrue `e` : son visage, son métier, son prix, puis combien l'attendent et ses gages, ou ce qui empêche de l'engager. */
function recrue(e: Entite, d: DessinsDeLHote): string {
  const [engager] = boutons(e);
  const { nom: _, ...geste } = gesteDe(engager);
  return ligneDeScene({ ...geste, nom: e.nom, tete: rondDeScene(portrait(e)!, undefined, d), marques: `<em>${esc(texte(e, 'prix'))}</em>`, precision: engager.refus === null ? `${texte(e, 'reste')}, ${texte(e, 'gages')}` : null });
}

export function fondationDeScene({ zones: z, comptes, regardee, geste, retour, refus }: VueDeLaFondation, d: DessinsDeLHote): string {
  const titre = z['fondation.titre'][0], chefs = z['fondation.chefs'], membres = z['fondation.membres'], recrues = z['fondation.recrues'];
  const prets = chefs.filter(portrait);
  const vu = membres.find((e) => e.id === regardee) ?? (chefs.length ? prets.find((e) => e.id === regardee) ?? prets[0] : undefined);
  const partir = appelDeScene({ nom: geste.libelle, touche: 'Entrée', designe: `data-id="${esc(geste.id)}"`, attrs: `data-geste="${esc(geste.id)}"`, fermee: geste.refus });
  const { effectif } = comptes;
  const panneau = !vu ? {
    titre: MOTS.recrues, cle: 'recrues', corps: recrues.length ? recrues.map((e) => recrue(e, d)).join('') : `<p>${MOTS.complet}</p>`, pied: partir,
  } : {
    titre: vu.nom, rang: vu === membres[0] ? 'chef' as const : undefined, sousTitre: [texte(vu, 'metier'), texte(vu, 'gages')].filter(Boolean).join(' · '), cle: vu.id, corps: valeurs(vu),
    pied: membres.length ? outilsDeScene([...boutons(vu).map(gesteDe), { nom: MOTS.autres, attrs: 'data-regarde=""' }]) + partir
      : boutons(vu).map((b) => appelDeScene({ ...gesteDe(b), touche: 'Entrée' })).join(''),
  };
  return pageDeScene({
    classe: 'gs-compagnie gs-fondation', titre: texte(titre, 'etape'), refus,
    sous: `<p class="gs-devise">${titre.blason ? ecu(titre.blason, d) : ''}${esc([titre.nom, effectif && `${effectif.membres} sur ${effectif.max}`].filter(Boolean).join(' · '))}</p>${bourseDeScene({ argent: comptes.argent, precision: comptes.gages }, d)}`,
    outils: [{ nom: retour.libelle, touche: 'Échap', attrs: `data-geste="${esc(retour.id)}"`, fermee: retour.refus }],
    corps: rangDeCompagnons((membres.length ? membres : prets).map((e, i) => debout(e, e === vu, membres.length > 0 && i === 0, d)).join('')
      + chefs.filter((e) => !portrait(e)).map((e) => aCreer(e, portrait(prets[0]), d)).join(''), membres.length || chefs.length, 6) + panneauDeScene(panneau, d),
  });
}
