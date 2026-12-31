/**
 * Le verdict d'un BRASSAGE de potion en interlude : la voie, le laboratoire, la recette, les ingrédients et le temps. VDM 75 l.234-284
 */
import type { VoieDeBrassage } from '../../data/schemas/grammaire/fabrication';
import { dataLabel } from '../../data/schemas/dataLabel';
import { entreeDe } from '../../data/schemas/catalogue/catalogue';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { refLabel } from '../../data/schemas/catalogue/libelles';
import type { ActivityDef, VoieDActivite } from '../../engine/activities';
import { metiersAppris } from '../../engine/activities';
import {
  activitesDuBrassage,
  brassageDe,
  ingredientsUtilisables,
  materielDuBrassage,
  origineDesIngredients,
  prixDesIngredients,
  regleDuBrassage,
  travailAOptions,
  voieDeBrassage,
  type OrigineDesIngredients,
} from '../../engine/brassage';
import { objetsAuMonde } from '../../engine/capabilities';
import { catalogueDu } from '../../engine/catalogueDu';
import { concoctionsDe, talentViseLOuvrage } from '../../engine/combatFeatures/dispatch';
import { enEtatDeServir } from '../../engine/items/etat';
import type { RaisonDuRefus } from '../../engine/journal';
import { fromBrass } from '../../engine/money';
import { nomDe } from '../../engine/nom';
import type { Combatant, LigneDeDR } from '../../engine/types';
import { usagesDeSeancePris } from '../../engine/usagesDeSeance';
import { refCouvre } from '../../data/schemas/grammaire/ref';
import { t } from '../../i18n';
import { garanti } from '../../lib/garanti';
import { conditionCtxDe, refusDeBourse } from '../bourseFlow';
import { ateliersDuHeros } from '../entreprises';
import { coutDesMateriaux } from '../opsDIntermede';
import type { EtatDuMarche } from '../opsDIntermede';
import { lieuDuHeros, richesseDuLieu, tailleDuLieu } from '../worldMap';
import type { CompositionDActivite } from './composition';
import type { EtatDInterlude } from './etat';
import { coutDeLActivite } from './offre';
import { atelierAccessible, optionsDuChantier, voieALAtelier } from './ouvrages';
import type { Chantier } from './ouvrages';
import { refusDActivite } from './revenus';

type EtatDuBrassage = EtatDInterlude & EtatDuMarche;
type Composition = Pick<CompositionDActivite, 'ouvrage' | 'options' | 'cibles'>;

/** Les Talents de `h` qui mènent sans laboratoire un brassage : ceux dont l'usage de la séance reste. CRB 021 l.149 ; VDM 75 l.312 */
const talentsLibres = (h: Combatant, cat: Catalogue): string[] =>
  concoctionsDe(h, cat).flatMap(({ talent }) => (usagesDeSeancePris(h, { id: talent }) > 0 ? [] : [talent]));

/** Refus à `h` de brasser par la voie `voie`, sans laboratoire sous le Talent `parTalent` : la Compétence, celles du Talent, l'atelier,
 *  puis les objets. VDM 75 l.238-247, l.312 */
function refusDeLaVoie(s: EtatDInterlude, h: Combatant, def: ActivityDef, voie: VoieDeBrassage, potion: string | undefined, parTalent: string | undefined): RaisonDuRefus | null {
  const cat = catalogueDu(s);
  const sues = metiersAppris(h, { tests: [{ skill: voie.skill }] });
  if (!sues.length) return { motif: 'craftNoSkill', qui: nomDe(h) };
  if (parTalent !== undefined) {
    const concoction = concoctionsDe(h, cat).find((x) => x.talent === parTalent)?.ouvrages;
    if (!concoction || !talentViseLOuvrage(concoction, voie.skill, entreeDe('trappings', potion, cat), cat)) return { motif: 'ouvrageHorsDuTalent', qui: nomDe(h), talent: { id: parTalent } };
  }
  const { atelier } = voie;
  if (atelier && parTalent === undefined && !ateliersDuHeros(s, h.id).some((x) => refCouvre(x.competence, atelier)) && atelierAccessible(s, h, def.id, atelier) === null) return { motif: 'sansAtelier', qui: nomDe(h), metier: atelier };
  const manque = (voie.objets ?? []).find((id) => !objetsAuMonde(h).some((it) => it.trappingId === id && enEtatDeServir(it, cat)));
  return manque ? { motif: 'objetManquant', qui: nomDe(h), objet: { id: manque } } : null;
}

/** Refus de prendre à `h`, ou d'acheter au lieu, selon leur `origine`, les ingrédients de la potion `potion` pour la voie `voie`. VDM 75 l.253-259 */
function refusDesIngredients(s: EtatDuBrassage, h: Combatant, potion: string, voie: VoieDeBrassage, origine: OrigineDesIngredients): RaisonDuRefus | null {
  const cat = catalogueDu(s);
  const { ingredients, lieuDesIngredients: seuil } = regleDuBrassage(cat);
  if (origine === 'siens') return ingredientsUtilisables(h, potion, voie, s.gameTime, cat).length ? null : { motif: 'objetManquant', qui: nomDe(h), objet: { id: ingredients.id, spec: potion } };
  const ici = lieuDuHeros(s, h.id);
  const ctx = conditionCtxDe(s);
  if (!ici || (tailleDuLieu(ici, ctx) ?? 0) < seuil.taille || (richesseDuLieu(ici, ctx) ?? 0) < seuil.richesse) return { motif: 'ingredientsLoin', objet: dataLabel(garanti(entreeDe('trappings', potion, cat), potion, 'potion').label) };
  return refusDeBourse(h, fromBrass(coutDesMateriaux(s, prixDesIngredients(potion, voie, cat))), (qui, cout) => ({ motif: 'craftMaterialsKo', qui, cout }));
}

/** Refus du choix `choix` d'un brassage que compose `c` : une voie, ou l'origine des ingrédients sous la voie prise. VDM 75 l.238-259 */
export function refusDuChoixDeBrassage(s: EtatDuBrassage, h: Combatant, def: ActivityDef, c: Composition, choix: string): RaisonDuRefus | null {
  const cat = catalogueDu(s);
  const { voies } = regleDuBrassage(cat);
  const refusDe = (v: VoieDeBrassage) => refusDeLaVoie(s, h, def, v, c.ouvrage, c.cibles.parTalent);
  const nommee = voies.find((v) => v.id === choix);
  if (nommee) return refusDe(nommee);
  const prise = voies.find((v) => c.options?.voie?.includes(v.id)) ?? voies.find((v) => refusDe(v) === null) ?? voies[0];
  return brassageDe(c.ouvrage, cat) ? refusDesIngredients(s, h, garanti(c.ouvrage, def.id, 'potion composée'), prise, origineDesIngredients(choix)) : null;
}

/** Ce que choisit la composition `c` d'un brassage : sa voie, et d'où viennent ses ingrédients. VDM 75 l.238-255 */
export function brassageCompose(s: EtatDuBrassage, h: Combatant, def: ActivityDef, c: Composition): { voie: VoieDeBrassage; origine: OrigineDesIngredients } {
  const cat = catalogueDu(s);
  const prises = optionsDuChantier(s, h, garanti(travailAOptions(def, cat), def.id, 'choix du brassage'), c, (v) => refusDuChoixDeBrassage(s, h, def, c, v.id));
  const prise = (groupe: string) => garanti(prises.find((x) => x.groupe === groupe)?.valeurs[0], groupe, 'choix du brassage').id;
  return { voie: voieDeBrassage(prise('voie'), cat), origine: origineDesIngredients(prise('ingredients')) };
}

/** Le coût en bourse des ingrédients de la potion `potion` que compose `c`, 0 de ceux qu'il porte. VDM 75 l.253 */
export function prixDuBrassage(s: EtatDuBrassage, h: Combatant, def: ActivityDef, c: Composition, potion: string): number {
  const { voie, origine } = brassageCompose(s, h, def, { ...c, ouvrage: potion });
  return origine === 'siens' ? 0 : coutDesMateriaux(s, prixDesIngredients(potion, voie, catalogueDu(s)));
}

/** L'état `s` où l'Activité que le Talent `parTalent` offre à `heroId` lui est comptée ; brouillon en cours, celle qu'un de ses Talents
 *  libres lui offrirait. CRB 021 l.149 ; VDM 75 l.312 */
export function avecLOffreDuTalent(s: EtatDuBrassage, h: Combatant, parTalent: string | undefined, conclue: boolean): EtatDuBrassage {
  const st = s.interlude?.perHero[h.id];
  if (!s.interlude || !st || (parTalent === undefined && (conclue || !talentsLibres(h, catalogueDu(s)).length))) return s;
  return { ...s, interlude: { ...s.interlude, perHero: { ...s.interlude.perHero, [h.id]: { ...st, left: st.left + 1 } } } };
}

/** Refus de brasser ce que compose `c`, ou de reprendre (`chantier`) la cuvée engagée : le Talent, la voie, la potion et sa recette, les
 *  ingrédients, puis les Activités qu'elle prend. VDM 75 l.234-284 */
export function refusDeBrasser(s: EtatDuBrassage, h: Combatant, def: ActivityDef, chantier: Chantier | undefined, c: Composition, conclue: boolean): RaisonDuRefus | null {
  const cat = catalogueDu(s);
  const engage = chantier?.ouvrage.objet;
  if (engage?.brassage) return refusDeLaVoie(s, h, def, voieDeBrassage(engage.brassage.voie, cat), engage.id, engage.concoction);
  const { parTalent } = c.cibles;
  if (parTalent !== undefined && usagesDeSeancePris(h, { id: parTalent }) > 0) return { motif: 'jetFerme', fermeture: 'usageDeSeancePris' };
  const { voie, origine } = brassageCompose(s, h, def, c);
  const tenue = refusDeLaVoie(s, h, def, voie, c.ouvrage, parTalent);
  const parUnTalent = !conclue && parTalent === undefined && talentsLibres(h, cat).some((id) => regleDuBrassage(cat).voies.some((v) => refusDeLaVoie(s, h, def, v, c.ouvrage, id) === null));
  if (tenue && !parUnTalent) return tenue;
  if (c.ouvrage === undefined) return conclue ? { motif: 'choixAFaire', choix: 'ouvrage' } : null;
  if (!brassageDe(c.ouvrage, cat)) return { motif: 'equipementInconnu', objet: { id: c.ouvrage } };
  const { recette } = regleDuBrassage(cat);
  if (!objetsAuMonde(h).some((it) => !it.destroyed && it.trappingId === recette.id && it.spec === c.ouvrage)) return { motif: 'objetManquant', qui: nomDe(h), objet: { id: recette.id, spec: c.ouvrage } };
  const ingredients = refusDesIngredients(s, h, c.ouvrage, voie, origine);
  if (ingredients && !(tenue && parUnTalent)) return ingredients;
  return refusDActivite(avecLOffreDuTalent(s, h, parTalent, conclue), h.id, def.id, coutDeLActivite(s, h.id, def) + activitesDuBrassage(c.ouvrage, cat) - 1);
}

/** Les voies du Test d'un brassage de `h`, engagé (`chantier`) ou composé (`c`), à la Difficulté de son instabilité, et ce qui s'ajoute à son
 *  DR : la potion, le Talent, et chaque Atout ou Défaut de son laboratoire. VDM 75 l.247, l.267, l.284, l.290-310 */
export function voiesDuBrassage(s: EtatDuBrassage, h: Combatant, def: ActivityDef, chantier: Chantier | undefined, c: Composition): { voies: VoieDActivite[]; surLeDR: LigneDeDR[] } {
  const cat = catalogueDu(s);
  const objet = chantier?.ouvrage.objet;
  const potion = objet?.id ?? c.ouvrage;
  const voie = objet?.brassage ? voieDeBrassage(objet.brassage.voie, cat) : brassageCompose(s, h, def, c).voie;
  const brassage = brassageDe(potion, cat);
  const { drDuTalent: { talent, dr }, drDuLaboratoire } = regleDuBrassage(cat);
  const duLaboratoire = voie.atelier ? (materielDuBrassage(h, voie, cat)?.qualities ?? []).flatMap((q): LigneDeDR[] => {
    const polarite = entreeDe('qualities', q.id, cat)?.polarite;
    return polarite ? [{ label: refLabel('qualities', { id: q.id }, undefined, cat), dr: polarite === 'defaut' ? -drDuLaboratoire : drDuLaboratoire, famille: 'jet', ref: { category: 'qualities', id: q.id } }] : [];
  }) : [];
  return {
    voies: metiersAppris(h, { tests: [{ skill: voie.skill }] }).map(({ id, spec }) =>
      ({ ...voieALAtelier(s, h, { skill: spec === undefined ? { id } : { id, spec } }), ...(brassage ? { difficulty: voie.difficulties[brassage.instabilite] } : {}) })),
    surLeDR: [
      ...(brassage?.dr && potion !== undefined ? [{ label: t('ligne.potionBrassee'), dr: brassage.dr, famille: 'jet' as const, ref: { category: 'trappings' as const, id: potion } }] : []),
      ...(h.talents.some((x) => x.talentId === talent.id) ? [{ label: refLabel('talents', talent, undefined, cat), dr, famille: 'jet' as const, ref: { category: 'talents' as const, id: talent.id } }] : []),
      ...duLaboratoire,
    ],
  };
}
