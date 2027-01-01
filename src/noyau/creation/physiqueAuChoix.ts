/** Les yeux et les cheveux que choisit le joueur, et le physique que son espèce lui propose. LDB 06 l.387, l.426-438 ; CRB 006 l.21 ;
 *  CRB 008 l.45-51 */
import { tableTotale } from '../../lib/tableTotale';
import type { ReferenceDeCouleur } from '../../engine/types';
import { plageNaturelle, totalDuDe, type DiceSpec } from '../../engine/dice';
import { ageDesOptions } from '../../engine/optionsDeCreation';
import type { TraitChiffre } from '../../engine/creation';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { documentDeRace, type TableauDeCouleur } from '../../data/schemas/catalogue/creation';
import { procedureDe } from './procedure';
import { draftSpecies, prisesDuBrouillon, type CreatorDraft } from './tiragesDuBrouillon';
import { withEtatCivil } from './choixDuBrouillon';

/** Ce que l'espèce du brouillon `d` propose au joueur qui choisit l'âge et l'apparence (`ProcedureDeCreation.physique`) :
 *  les bornes de son âge (celles de l'option prise, s'il en est une) et de sa taille, ses couleurs ; sans fiche 5e, celles de sa race.
 *  `undefined` sans espèce, ou quand le physique se tire. CRB 006 l.21 ; CRB 008 l.45-51 */
export function physiquePropose(d: CreatorDraft, cat: Catalogue = catalogueDuProcessus()): (Record<TraitChiffre, { min: number; max: number }> & Record<TableauDeCouleur, ReferenceDeCouleur[]>) | undefined {
  const sp = draftSpecies(d, cat);
  if (!sp || procedureDe(d, cat).physique === 'tire') return undefined;
  const race = documentDeRace(sp.refChar.id, cat);
  const bornes = (de: DiceSpec) => tableTotale(['min', 'max'], (borne) => Math.round(totalDuDe(de, plageNaturelle(de)[borne])));
  const couleurs = (tableau: TableauDeCouleur): ReferenceDeCouleur[] => (sp.physique
    ? sp.physique[tableau].map(({ id }) => ({ id, colonne: sp.id }))
    : race[tableau].entries.filter((r) => !r.choixLibre).map(({ id }) => ({ id, colonne: race.id })));
  return {
    age: ageDesOptions(prisesDuBrouillon(d, cat)) ?? bornes((sp.physique ?? race).age.dice),
    height: bornes((sp.physique ?? race).taille.dice),
    yeux: couleurs('yeux'), cheveux: couleurs('cheveux'),
  };
}

/** LDB 06 l.387, l.400, l.426-438 ; CRB 006 l.21 */
export function choixDesYeux(d: CreatorDraft, cat: Catalogue = catalogueDuProcessus()): {
  couleurs: ReferenceDeCouleur[];
  premierePourUnePaire: ReferenceDeCouleur | undefined;
} {
  const colonne = draftSpecies(d, cat)?.refChar.id;
  if (!colonne) return { couleurs: [], premierePourUnePaire: undefined };
  const proposees = physiquePropose(d, cat);
  if (proposees) return { couleurs: proposees.yeux, premierePourUnePaire: undefined };
  const yeux = documentDeRace(colonne, cat).yeux;
  const couleurs = yeux.entries.filter((rangee) => !rangee.choixLibre).map(({ id }) => ({ id, colonne }));
  const actuelle = d.yeux?.[0];
  const premierePourUnePaire = yeux.tirages === 2 && actuelle && 'id' in actuelle && actuelle.colonne === colonne
    ? couleurs.find((c) => c.id === actuelle.id)
    : undefined;
  return { couleurs, premierePourUnePaire };
}

/** LDB 06 l.387 */
export function withCouleurDesYeux(d: CreatorDraft, rang: 0 | 1, id: string | null, cat: Catalogue = catalogueDuProcessus()): CreatorDraft {
  const { couleurs, premierePourUnePaire } = choixDesYeux(d, cat);
  const couleur = couleurs.find((c) => c.id === id);
  if (rang === 0) {
    if (!couleur) return d;
    const seconde = d.yeux?.[1];
    return withEtatCivil(d, { yeux: seconde && seconde.colonne === couleur.colonne ? [couleur, seconde] : [couleur] });
  }
  if (!premierePourUnePaire || (id !== null && !couleur)) return d;
  return withEtatCivil(d, { yeux: couleur ? [premierePourUnePaire, couleur] : [premierePourUnePaire] });
}

/** La couleur des cheveux `id` parmi celles que l'espèce propose (`physiquePropose`) ; hors d'elles, le brouillon est INCHANGÉ.
 *  CRB 006 l.21 */
export function withCouleurDesCheveux(d: CreatorDraft, id: string, cat: Catalogue = catalogueDuProcessus()): CreatorDraft {
  const cheveux = physiquePropose(d, cat)?.cheveux.find((c) => c.id === id);
  return cheveux ? withEtatCivil(d, { cheveux }) : d;
}
