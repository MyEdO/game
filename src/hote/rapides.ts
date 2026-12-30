/**
 * CE QUI SE RANGE DANS UN EMPLACEMENT RAPIDE, À L'ÉCRAN (#7778, #7779) : les listes où le joueur choisit, sur la barre du
 * combat (`garnitureDuRapide`, `ecran/tour.ts`) et sur la fiche d'un héros (`raccourcisDeLaFiche`).
 */
import {
  catalogueDu, cleEntree, dessinDuSort, emplacementsRapides, findSpellById, garnituresDe, humanizeRefus, RANGS_RAPIDES, renvoyable, type CatalogueDeLaPartie, type Combatant, type Jeu,
} from '../noyau/index';
import { estUneCle, t } from '../i18n';
import { garanti } from '../lib/garanti';
import { NOM_DE_VERBE } from './verbes.generated';
import { apercuDuRenvoyable } from './ficheDePnj';
import { bouton, boutonDeGeste, choix, entite, ligne, type Bouton, type Choix, type Entite, type FicheOuverte } from './elements';

/** Le nom court de la pastille de l'offre par candidat d'action `id` : sa clé `ecran.offre.<id>`. */
export function nomDePastille(id: string): string {
  const cle = `ecran.offre.${id}`;
  return garanti(estUneCle(cle) ? t(cle) : null, id, 'nom court de l’offre');
}

/** Le bouton `id` qui range `garniture` au rang `k` de `heros`, ou le vide (`null`). */
const garnir = (heros: Combatant, k: number, id: string, libelle: string, garniture: string | null, presse = false): Bouton =>
  boutonDeGeste(id, libelle, { verbe: NOM_DE_VERBE.garnirLEmplacement, args: [heros.id, RANGS_RAPIDES[k], garniture] }, null, presse);

/** Le bouton qui vide l'emplacement `id` de rang `k`. */
export const viderLeRapide = (heros: Combatant, k: number, id: string): Bouton => garnir(heros, k, `${id}/vider`, t('ecran.rapide.vider'), null);

/** Tout ce que `heros` peut ranger au rang `k` (`garnituresDe`), en listes sous l'emplacement `id` : les modèles groupés par
 *  leur action, puis les actions, par leur part de l'économie du tour ou, `surLaFiche`, ensemble ; pressé, ce qui l'occupe ;
 *  détaillé, ce qu'une autre case porte déjà ; hors de la fiche, refusé, ce qui ne se joue pas à cet instant, au bas de son
 *  groupe, et qui se range quand même. */
export function listesDeGarnitures(etat: Jeu & Partial<CatalogueDeLaPartie>, heros: Combatant, k: number, id: string, surLaFiche = false): Choix[] {
  const cat = catalogueDu(etat);
  const rangs = emplacementsRapides(etat, heros).map((r) => r && cleEntree(r.entree));
  const groupes = new Map<string, Choix>();
  const toutes = garnituresDe(etat, heros).map((g) => ({ ...g, refus: surLaFiche ? null : g.refus, unique: g.entree.cle === g.entree.actionId }));
  for (const { unique, ...g } of toutes.sort((x, y) => Number(x.unique) - Number(y.unique) || Number(!!x.refus) - Number(!!y.refus))) {
    const [cle, libelle] = !unique ? [g.def.id, nomDePastille(g.def.id)] : surLaFiche ? ['actions', t('ecran.rapide.actions')] : [`economie/${g.def.coutAction}`, t(`ecran.economie.${g.def.coutAction}`)];
    const groupe = groupes.get(cle) ?? choix(`${id}/${cle}`, libelle, [], 'liste');
    const autre = rangs.indexOf(g.id);
    groupe.valeurs.push({
      ...garnir(heros, k, `${id}/${g.id}`, g.label, g.id, autre === k), refus: humanizeRefus(g.refus, cat), icone: g.def.icon,
      ...(g.sort ? { dessin: dessinDuSort(garanti(findSpellById(g.sort), g.sort, 'sort à ranger'), heros, cat) } : {}),
      detail: autre < 0 || autre === k ? null : t(surLaFiche ? 'ecran.rapide.deja' : 'ecran.rapide.echange', { n: autre + 1 }),
    });
    groupes.set(cle, groupe);
  }
  return [...groupes.values()];
}

/** Les six emplacements rapides de `heros` sur sa fiche `ouverte`, chacun un bouton qui s'y ouvre (`raccourci/<rang>`) ou s'y
 *  referme : la pleine au nom et au dessin de ce qu'elle porte, son sort en aperçu, et ce qu'elle a perdu dit au survol ; la
 *  libre à son seul numéro, sans dessin. Et le volet de celui qu'elle ouvre : ce qu'il porte, de quoi le vider, ce qu'il peut porter
 *  (`listesDeGarnitures`). MyEdO/game#7779 */
export function raccourcisDeLaFiche(etat: Jeu & Partial<CatalogueDeLaPartie>, heros: Combatant, ouverte: FicheOuverte): { cases: Bouton[]; volets: Map<string, () => Entite> } {
  const cat = catalogueDu(etat);
  const volets = new Map<string, () => Entite>();
  const cases = emplacementsRapides(etat, heros).map((r, k): Bouton => {
    const id = `raccourci/${k}`;
    const nom = t('ecran.rapide.raccourci', { n: k + 1 });
    const perdu = r?.refus?.motif === 'plusEnMain' ? humanizeRefus(r.refus, cat) : null;
    const dit = r && [r.label, perdu].filter(Boolean).join(' · ');
    volets.set(id, () => ({
      ...entite(id, nom, r ? [viderLeRapide(heros, k, id)] : []),
      page: entite(id, nom, [{ type: 'icone', id: 'icone', icone: r?.icon ?? 'action/incanter' }, ligne('sous', dit ?? t('ecran.rapide.vide')), ...listesDeGarnitures(etat, heros, k, id, true)]),
    }));
    const choisie = ouverte.objet === id;
    return {
      ...bouton(id, r?.label ?? String(k + 1), { fiche: { porteur: ouverte.porteur, ...(choisie ? {} : { objet: id }) } }, choisie), detail: dit,
      ...(r ? { icone: r.icon } : {}), ...(r?.sort ? { apercu: apercuDuRenvoyable(renvoyable('spells', r.sort, r.label, cat), cat, perdu) } : {}),
    };
  });
  return { cases, volets };
}
