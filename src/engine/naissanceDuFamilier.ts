/**
 * Naissance d'un familier en Personnage : les Caractéristiques de son espèce, ses Compétences, ses Talents et ses
 * réserves de départ, écrits sur sa Possession de nature `bete`. ADE3 68 l.5-41 ; VDM 13 l.401-440 ; #7465
 */
import { CHAR_LABELS, type Combatant, type SkillInstance } from './types';
import { ecrireLesGrimoires } from './grimoire';
import { designateSlot, parseRefKey, refKey, skillSlots, talentSlotsUpTo } from './careerSlots';
import {
  augmenterLaCompetence, poolDuJoker, rollCharacteristics, skillCharacteristicById, speciesSkillDefaults, variationDEspece,
} from './character';
import { doterLePorteur } from './bourse';
import { totalDuDe, type SourceDeDes } from './dice';
import { estDisponibiliteTestee } from './disponibilite';
import { canauxDuDomaine, itemFromTrappingById } from './items/gabarit';
import { contexteDeNaissanceDObjet } from './items/naissance';
import { resoudreLesDotations } from './items/dotations';
import { estNeeEnPersonnage, profilDeLaBete, type Possession } from './possession';
import { sizeFromTraits, type SizeCategory } from './size';
import { isOptionalNote } from './statEntry';
import { fortuneMax, resolveMax, type ReserveVariee } from './talentEffects';
import { emplacementsDeDotation, porteurDuProfil, valeursDeLEmplacement } from './trappingChoices';
import { memeSpecialisation, type RefDesignee } from '../data/schemas/grammaire/ref';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { competencesLuesSous } from '../data/schemas/catalogue/ids';
import { careersForSpecies } from '../data/schemas/catalogue/carrieresAleatoires';
import { collectionDuCatalogue, entreeDe, type Catalogue, type EntreeDuDataset } from '../data/schemas/catalogue/catalogue';
import { nomAuDeDeLaDotation } from '../data/schemas/catalogue/libelles';
import { estDotationDObjet } from '../data/schemas/catalogue/objets';
import { levelsForCareer } from '../data/schemas/catalogue/porteurs';
import { dataLabel } from '../data/schemas/dataLabel';
import { garanti } from '../lib/garanti';

type Bete = Possession & { nature: 'bete' };
type Espece = EntreeDuDataset<'species'>;
type Emplacement = Espece['skills'][number] | Espece['talents'][number];

const memeRef = (a: RefDesignee, b: RefDesignee): boolean => a.id === b.id && memeSpecialisation(a.spec, b.spec);

/** Les quotas de naissance de l'espèce `espece` : ses Compétences à +5 et à +3, ses Talents. ADE3 68 l.41 ; VDM 13 l.424 */
const quotasDe = (espece: Espece) => garanti(espece.naissance, espece.id, 'quotas de naissance');

/** Les désignations qu'offre l'emplacement `a` : lui seul, une par spécialisation de son pool, ou celles de chaque option
 *  d'un « A ou B ». ADE3 68 l.41 ; VDM 13 l.424 */
function refsDe(quoi: 'skill' | 'talent', a: Emplacement, cat: Catalogue): RefDesignee[] {
  if ('table' in a) throw new Error(`Naissance du familier : un tirage sur « ${a.table.id} » ne se choisit pas (ADE3 68 l.41 ; VDM 13 l.424).`);
  if ('of' in a) return a.of.flatMap((option) => refsDe(quoi, option, cat));
  return a.choix == null ? [{ id: a.id, ...(a.spec ? { spec: a.spec } : {}) }] : poolDuJoker(quoi, a, cat).map((spec) => ({ id: a.id, spec }));
}

/** L'espèce `espece`, les Compétences qu'elle offre lues sous `cat` (`competencesLuesSous`). Q8 (#6163, 2026-12-07) */
const lueSous = (espece: Espece, cat: Catalogue): Espece => ({
  ...espece,
  skills: [...competencesLuesSous(espece.skills.filter((a) => 'id' in a), cat), ...espece.skills.filter((a) => !('id' in a))],
});

/** Les emplacements de Talent que le joueur désigne : tous, ou, quand l'espèce les acquiert tous, ceux qui offrent une
 *  alternative. ADE3 68 l.41 ; VDM 13 l.424 */
const talentsAChoisir = (espece: Espece, cat: Catalogue): Espece['talents'] =>
  quotasDe(espece).talents === 'tous' ? espece.talents.filter((a) => refsDe('talent', a, cat).length > 1) : espece.talents;

/** Combien de Talents le joueur désigne (`talentsAChoisir`). */
function nombreDeTalents(espece: Espece, cat: Catalogue): number {
  const { talents } = quotasDe(espece);
  return talents === 'tous' ? talentsAChoisir(espece, cat).length : talents;
}

/** Les réserves dont un maître cède des Points au familier qu'il crée, et où celui-ci les reçoit. VDM 13 l.420 */
export const RESERVES_CEDEES = ['fate', 'perteDeResilience'] as const satisfies readonly ReserveVariee[];

/** Ce que la création d'un familier impose à sa naissance : le Domaine de son créateur, et la Taille que lui donne le Rituel.
 *  VDM 02 l.520-533 ; VDM 13 l.384-386 */
export interface CreationDuFamilier { domaine: string; taille?: SizeCategory }

/** Les choix du joueur à la naissance d'un familier : ses Compétences à +5 et à +3, ses Talents (`talentsAChoisir`), sa
 *  Taille parmi celle de son profil et ses Tailles facultatives (absente : celle de son profil), ses `armes`, par id
 *  (`armesOffertes`), et les Points `recus` de son maître dans chaque réserve. ADE3 68 l.33-41 ; VDM 13 l.420-424, l.497 */
export interface ChoixDeNaissance {
  plus5: RefDesignee[];
  plus3: RefDesignee[];
  talents: RefDesignee[];
  armes?: string[];
  taille?: SizeCategory;
  recus?: Partial<Record<(typeof RESERVES_CEDEES)[number], number>>;
}

/** Les choix proposés à la naissance d'un familier de l'espèce `espece` : les Compétences de sa liste à la meilleure
 *  Caractéristique moyenne d'abord (`speciesSkillDefaults`), puis la première option des premiers Talents à choisir (ordre maison). ADE3 68 l.41 ; VDM 13 l.424 */
export function choixParDefaut(espece: Espece, cat: Catalogue = catalogueDuProcessus()): ChoixDeNaissance {
  const moyenne = (a: Emplacement): number => {
    const base = 'id' in a ? espece.baseChar[skillCharacteristicById(a.id, cat, espece.id)] : null;
    if (base === null) return 0;
    const { des, fixe } = variationDEspece(base, '4e');
    return des * 5.5 + fixe;
  };
  const skills = [...lueSous(espece, cat).skills].sort((a, b) => moyenne(b) - moyenne(a));
  return {
    ...speciesSkillDefaults({ ...espece, skills }, undefined, quotasDe(espece), cat),
    talents: talentsAChoisir(espece, cat).slice(0, nombreDeTalents(espece, cat)).flatMap((a) => refsDe('talent', a, cat).slice(0, 1)),
  };
}

/** Refuse les `choisis` de `quoi` dont le nombre n'est pas `nombre`, dont l'un n'est offert par aucun emplacement
 *  d'`offerts`, ou dont deux tiennent le même emplacement. ADE3 68 l.41 */
function exigerLesChoix(quoi: 'skill' | 'talent', choisis: readonly RefDesignee[], nombre: number, offerts: readonly Emplacement[], cat: Catalogue): void {
  if (choisis.length !== nombre) throw new Error(`Naissance du familier : ${choisis.length} choix de « ${quoi} », ${nombre} attendus (ADE3 68 l.41 ; VDM 13 l.424).`);
  const tenus = choisis.map((r) => offerts.findIndex((o) => refsDe(quoi, o, cat).some((x) => memeRef(x, r))));
  const fautif = choisis.find((_, i) => tenus[i] < 0 || tenus.indexOf(tenus[i]) !== i);
  if (fautif) throw new Error(`Naissance du familier : « ${refKey(fautif.id, fautif.spec)} » n'est pas offert, ou l'est déjà pris (ADE3 68 l.41 ; VDM 13 l.424).`);
}

/** La spécialisation de l'entrée `quoi` sous le Domaine `domaine` : pour la Focalisation, le Vent qui le canalise
 *  (`canauxDuDomaine`). LDB 50 l.43 */
const specDuDomaine = (quoi: 'skill' | 'talent', domaine: string, cat: Catalogue): string =>
  (quoi === 'skill' ? canauxDuDomaine(domaine, cat)[0] : domaine);

/** L'entrée `id` se spécialise-t-elle par Domaine : Focalisation, Magie des Arcanes ? */
function parDomaine(quoi: 'skill' | 'talent', id: string | undefined, cat: Catalogue): boolean {
  const source = entreeDe(quoi === 'skill' ? 'skills' : 'talents', id, cat)?.specsSource;
  return source === 'winds' || source === 'arcaneDomains';
}

/** `emplacements` sous le Domaine de création `domaine` : une spécialisation par Domaine y est la sienne, l'emplacement des
 *  Talents d'empreinte des Domaines y est son `empreinte`, ou disparaît quand il n'en a pas (maison). VDM 13 l.384-386, l.461-485 */
function sousLeDomaine<A extends Emplacement>(quoi: 'skill' | 'talent', emplacements: readonly A[], domaine: string, cat: Catalogue): (A | RefDesignee)[] {
  const { empreinte } = garanti(entreeDe('domains', domaine, cat), domaine, 'Domaine de création');
  const empreintes = collectionDuCatalogue('domains', cat).flatMap((d) => d.empreinte ?? []);
  return emplacements.flatMap((a): (A | RefDesignee)[] => {
    if ('id' in a && a.choix != null && parDomaine(quoi, a.id, cat)) return [{ id: a.id, spec: specDuDomaine(quoi, domaine, cat) }];
    if (quoi === 'skill' || !refsDe(quoi, a, cat).every((r) => empreintes.some((e) => memeRef(e, r)))) return [a];
    return empreinte ? [empreinte] : [];
  });
}

/** Désigne sur le Domaine `domaine` chaque emplacement de la carrière `carriere` de `porteur` qui se spécialise par Domaine
 *  et l'admet (`designateSlot`). VDM 13 l.386 */
function designerLeDomaine(porteur: Combatant, carriere: string, domaine: string, cat: Catalogue): void {
  const niveaux = levelsForCareer(carriere, cat);
  const dernier = Math.max(...niveaux.map((n) => n.niveau));
  const slots = [...skillSlots(niveaux, dernier, cat), ...talentSlotsUpTo(niveaux, dernier, cat)];
  for (const slot of slots.filter((x) => x.needsChoice))
    for (const o of slot.options) if (o.optionId && parDomaine(slot.kind, o.optionId, cat)) designateSlot(porteur, carriere, slot, o.optionId, specDuDomaine(slot.kind, domaine, cat), slots, cat);
}

/** L'espèce de naissance de la bête `bete`, sous le Domaine de sa `creation` (`sousLeDomaine`), et sa fiche du
 *  bestiaire. Refuse une bête qui n'en a pas. ADE3 68 l.5 ; VDM 13 l.382-386 */
function naissanceDe(bete: Bete, cat: Catalogue, creation: CreationDuFamilier | undefined): { fiche: EntreeDuDataset<'creatures'>; espece: Espece } {
  const fiche = 'id' in bete.ref ? entreeDe('creatures', bete.ref.id, cat) : undefined;
  const imprimee = entreeDe('species', fiche?.especeDeNaissance?.id, cat);
  if (!fiche || !imprimee) throw new Error(`Naissance du familier : « ${bete.uid} » n'a pas d'espèce de naissance (ADE3 68 l.5).`);
  const espece = lueSous(imprimee, cat);
  if (!creation) return { fiche, espece };
  const { domaine } = creation;
  return { fiche, espece: { ...espece, skills: sousLeDomaine('skill', espece.skills, domaine, cat), talents: sousLeDomaine('talent', espece.talents, domaine, cat) } };
}

/** Les armes, par id, qu'offre à une bête de fiche `fiche` un choix parmi les Groupes `groupes` : non magiques, à sa Taille
 *  (`valeursDeLEmplacement`), et qu'un marché peut avoir en stock (maison). VDM 13 l.497 ; LDB 59 l.25-30 */
const armesOffertes = (fiche: EntreeDuDataset<'creatures'>, groupes: NonNullable<Espece['armesDeNaissance']>[number], cat: Catalogue): string[] =>
  emplacementsDeDotation(groupes.map((id) => ({ wildcard: 'arme', groupe: { id } })), cat)
    .flatMap((e) => valeursDeLEmplacement(e, porteurDuProfil(fiche, cat), cat).map(String))
    .filter((id) => {
      const disponibilite = entreeDe('trappings', id, cat)?.availability;
      return disponibilite === 'commune' || estDisponibiliteTestee(disponibilite);
    });

/** Les armes proposées à la naissance d'une bête : celles de sa fiche `fiche` que son espèce `espece` offre, dans
 *  l'ordre. VDM 13 l.246, l.497 */
function armesProposees(fiche: EntreeDuDataset<'creatures'>, espece: Espece, cat: Catalogue): string[] {
  const places = espece.armesDeNaissance ?? [];
  const dotees = fiche.trappings.flatMap((r) => ('id' in r ? [r.id as string] : []));
  return places.reduce<string[]>((prises, groupes) => {
    const offertes = armesOffertes(fiche, groupes, cat);
    const arme = dotees.find((id) => offertes.includes(id) && !prises.includes(id));
    return arme === undefined ? prises : [...prises, arme];
  }, []);
}

/** Les choix proposés à la naissance de la bête `bete` (`choixParDefaut` de son espèce, sous sa `creation`,
 *  `armesProposees`). ADE3 68 l.41 ; VDM 13 l.382-386, l.497 */
export function choixProposes(bete: Bete, cat: Catalogue = catalogueDuProcessus(), creation?: CreationDuFamilier): ChoixDeNaissance {
  const { fiche, espece } = naissanceDe(bete, cat, creation);
  return { ...choixParDefaut(espece, cat), ...(espece.armesDeNaissance ? { armes: armesProposees(fiche, espece, cat) } : {}) };
}

/** Refuse les `armes` plus nombreuses que les places de l'espèce `espece`, ou hors de celles que la leur offre
 *  (`armesOffertes`). VDM 13 l.497 */
function exigerLesArmes(armes: readonly string[], fiche: EntreeDuDataset<'creatures'>, espece: Espece, cat: Catalogue): void {
  const places = espece.armesDeNaissance ?? [];
  if (armes.length > places.length) throw new Error(`Naissance du familier : ${armes.length} armes, ${places.length} au plus (VDM 13 l.497).`);
  const fautive = armes.find((id, i) => !armesOffertes(fiche, places[i], cat).includes(id));
  if (fautive !== undefined) throw new Error(`Naissance du familier : l'arme « ${fautive} » n'est pas offerte (VDM 13 l.497).`);
}

/** Les Tailles qu'offre la fiche `fiche` à une bête de Taille `profil` : celle qu'impose sa `creation`, seule, sinon la
 *  sienne, puis ses facultatives. ADE3 68 l.33-37 ; VDM 02 l.520-533 */
const taillesOffertes = (fiche: EntreeDuDataset<'creatures'>, profil: SizeCategory, creation: CreationDuFamilier | undefined): SizeCategory[] => creation?.taille ? [creation.taille] : [...new Set([
  profil, ...fiche.optionals.flatMap((o) => (isOptionalNote(o) ? [] : sizeFromTraits([o]) ?? [])),
])];

type EmplacementDeNaissance = Exclude<keyof ChoixDeNaissance, 'recus'>;

/** L'option d'un emplacement d'arme qui n'en prend aucune, ni aucune de plus. VDM 13 l.497 */
export const AUCUNE_ARME = 'rien';

/** Les emplacements de la naissance sous l'espèce `espece`, dans l'ordre où le joueur les choisit, ses armes jusqu'à
 *  `AUCUNE_ARME` parmi les `pris`. ADE3 68 l.33-41 ; VDM 13 l.424, l.497 */
const emplacementsDe = (espece: Espece, pris: readonly string[], cat: Catalogue): EmplacementDeNaissance[] => {
  const arret = pris.indexOf(AUCUNE_ARME);
  return [
    ...Array<'plus5'>(quotasDe(espece).plus5).fill('plus5'), ...Array<'plus3'>(quotasDe(espece).plus3).fill('plus3'),
    ...Array<'talents'>(nombreDeTalents(espece, cat)).fill('talents'), ...(espece.armesDeNaissance ?? []).map(() => 'armes' as const), 'taille' as const,
  ].filter((emplacement, i) => emplacement !== 'armes' || arret < 0 || i <= arret);
};

/** L'emplacement suivant de la naissance de `bete`, les `pris` déjà choisis dans l'ordre (clés `refKey`, ou Taille) : ses
 *  options, celles des emplacements tenus retirées, et celle que `choixParDefaut` propose. Une espèce qui acquiert tous ses
 *  Talents offre une alternative à la fois ; une même arme se prend deux fois. `null` : plus rien à choisir, une Taille unique ne se choisit pas.
 *  ADE3 68 l.33-41 ; VDM 13 l.424, l.497 */
export function emplacementDeNaissance(bete: Bete, pris: readonly string[], cat: Catalogue = catalogueDuProcessus(), creation?: CreationDuFamilier):
  { emplacement: EmplacementDeNaissance; options: string[]; defaut: string } | null {
  const { fiche, espece } = naissanceDe(bete, cat, creation);
  const emplacements = emplacementsDe(espece, pris, cat);
  const emplacement = emplacements[pris.length];
  if (emplacement === undefined) return null;
  if (emplacement === 'taille') {
    const options = taillesOffertes(fiche, profilDeLaBete(bete, cat).size, creation);
    return options.length > 1 ? { emplacement, options, defaut: options[0] } : null;
  }
  if (emplacement === 'armes') {
    const rang = pris.filter((_, i) => emplacements[i] === 'armes').length;
    const options = [AUCUNE_ARME, ...armesOffertes(fiche, espece.armesDeNaissance![rang], cat)];
    return { emplacement, options, defaut: armesProposees(fiche, espece, cat)[rang] ?? AUCUNE_ARME };
  }
  const quoi = emplacement === 'talents' ? 'talent' : 'skill';
  const cle = (r: RefDesignee) => refKey(r.id, r.spec);
  const tenus = pris.filter((_, i) => (emplacements[i] === 'talents') === (quoi === 'talent'));
  const libres = (quoi === 'talent' ? talentsAChoisir(espece, cat) : espece.skills).map((a) => refsDe(quoi, a, cat).map(cle))
    .filter((cles) => !cles.some((k) => tenus.includes(k)));
  const options = (quoi === 'talent' && quotasDe(espece).talents === 'tous' ? libres.slice(0, 1) : libres).flat();
  const { plus5, plus3, talents } = choixParDefaut(espece, cat);
  const proposes = (quoi === 'talent' ? talents : [...plus5, ...plus3]).map(cle);
  const libre = [proposes[tenus.length], ...proposes].find((k) => options.includes(k));
  return { emplacement, options, defaut: libre ?? options[0] };
}

/** Les choix de naissance que composent les `pris` de la bête `bete` (`emplacementDeNaissance`). ADE3 68 l.33-41 */
export function choixDesEmplacements(bete: Bete, pris: readonly string[], cat: Catalogue = catalogueDuProcessus(), creation?: CreationDuFamilier): ChoixDeNaissance {
  const { espece } = naissanceDe(bete, cat, creation);
  const emplacements = emplacementsDe(espece, pris, cat);
  const de = (emplacement: EmplacementDeNaissance) => pris.filter((_, i) => emplacements[i] === emplacement);
  const [taille] = de('taille');
  const armes = de('armes');
  const arret = armes.indexOf(AUCUNE_ARME);
  return {
    plus5: de('plus5').map(parseRefKey), plus3: de('plus3').map(parseRefKey), talents: de('talents').map(parseRefKey),
    ...(espece.armesDeNaissance ? { armes: arret < 0 ? armes : armes.slice(0, arret) } : {}),
    ...(taille !== undefined ? { taille: taille as SizeCategory } : {}),
  };
}

/** La bête `bete` née en Personnage sous l'espèce de sa fiche (`especeDeNaissance`), aux `choix` du joueur, aux dés
 *  du flux `personnage:<uid>` de `des` : Caractéristiques figées (`charsRolled`), sans le tirage de ses Traits appris (`valeursDesTraitsAppris`) que le
 *  tableau de l'espèce remplace, Compétences, Talents, aucun sort (VDM 13 l.284), Destin, Résilience et leurs réserves pleines. Sa progression est
 *  celle de la 4e (`cleDeProgression`, `progression` absente), l'édition de sa carrière, quel que soit son maître (maison). Elle entre au
 *  Niveau 1 de la seule carrière ouverte à son espèce (`careersForSpecies`). Refuse une bête sans espèce de naissance ou
 *  déjà née, une espèce sans carrière unique, et tout choix que l'espèce n'offre pas. `creation` : son Domaine lui
 *  impose Compétence, Talent et désignations de carrière, jamais un choix du joueur ; sa Taille prime sur celle d'un
 *  Talent, et ses Blessures suivent alors la table des Tailles (maison). Les objets que dote sa fiche, sauf
 *  ses armes quand l'espèce les laisse choisir (`armesDeNaissance`), et ses `armes` naissent dans ses `items`, Possessions
 *  de départ. PURE.
 *  ADE3 68 l.5-41 ; ADE3 72 ; VDM 13 l.382-386, l.401-440, l.495-501 ; LDB 85 l.393-401 */
export function naitreEnPersonnage(bete: Bete, choix: ChoixDeNaissance, des: SourceDeDes, cat: Catalogue = catalogueDuProcessus(), creation?: CreationDuFamilier): Bete {
  if (estNeeEnPersonnage(bete)) throw new Error(`Naissance du familier : « ${bete.uid} » est déjà un Personnage (ADE3 68 l.5).`);
  const { fiche, espece } = naissanceDe(bete, cat, creation);
  const quotas = quotasDe(espece);
  exigerLesChoix('skill', [...choix.plus5, ...choix.plus3], quotas.plus5 + quotas.plus3, espece.skills, cat);
  if (choix.plus5.length !== quotas.plus5) throw new Error(`Naissance du familier : ${choix.plus5.length} Compétences à +5, ${quotas.plus5} attendues (ADE3 68 l.41 ; VDM 13 l.424).`);
  exigerLesChoix('talent', choix.talents, nombreDeTalents(espece, cat), talentsAChoisir(espece, cat), cat);
  exigerLesArmes(choix.armes ?? [], fiche, espece, cat);
  const profil = profilDeLaBete(bete, cat);
  const tailles = taillesOffertes(fiche, profil.size, creation);
  const size = choix.taille ?? tailles[0];
  if (!tailles.includes(size))
    throw new Error(`Naissance du familier : la Taille « ${size} » n'est pas offerte à « ${fiche.id} » (ADE3 68 l.33-37).`);

  const carrieres = careersForSpecies(espece, false, cat);
  if (carrieres.length !== 1) throw new Error(`Naissance du familier : ${carrieres.length} carrières ouvertes à « ${espece.id} », une attendue (ADE3 72).`);

  const flux = des(`personnage:${bete.uid}`);
  const charsRolled = rollCharacteristics(espece, (de, k) => totalDuDe(de, flux(de, dataLabel(CHAR_LABELS[k]))), '4e');
  const skills: SkillInstance[] = [];
  for (const r of choix.plus5) augmenterLaCompetence(skills, r, 5, cat, espece.id);
  for (const r of choix.plus3) augmenterLaCompetence(skills, r, 3, cat, espece.id);
  const talents = quotas.talents === 'tous' ? espece.talents.flatMap((a) => {
    const offerts = refsDe('talent', a, cat);
    return offerts.length === 1 ? offerts : choix.talents.filter((r) => offerts.some((x) => memeRef(x, r)));
  }) : choix.talents;
  const corps = {
    ...structuredClone(bete.corps),
    species: espece.id,
    size,
    followsCharacterRules: true,
    charAdvances: {},
    skills,
    talents: talents.map(({ id, spec }) => ({ talentId: id, ...(spec ? { spec } : {}), times: 1 })),
    career: carrieres[0].id,
    careerLevel: 1,
    xp: 0,
    spells: [],
    fate: espece.fate.fate + (choix.recus?.fate ?? 0),
    resilience: espece.fate.resilience + (choix.recus?.perteDeResilience ?? 0),
  } satisfies Bete['corps'];
  const porteur = { ...corps, id: bete.uid, characteristics: charsRolled, conditions: [] } as unknown as Combatant;
  if (creation) designerLeDomaine(porteur, carrieres[0].id, creation.domaine, cat);
  const { careerSlotChoices } = porteur;

  const contexte = contexteDeNaissanceDObjet(porteur, cat);
  let n = 0;
  const uidNeuf = () => `${bete.uid}-depart-${++n}`;
  const dotees = doterLePorteur(resoudreLesDotations(fiche.trappings.filter(estDotationDObjet), (de, ref) => totalDuDe(de, flux(de, nomAuDeDeLaDotation(ref, cat)))), uidNeuf, contexte, undefined, cat).items
    .filter((i) => !espece.armesDeNaissance || (i.kind !== 'melee' && i.kind !== 'distance'));
  const armes = (choix.armes ?? []).map((id) => garanti(itemFromTrappingById(id, uidNeuf, undefined, contexte, cat), id, 'arme de naissance'));
  const recus = [...dotees, ...armes].map((i) => ({ ...i, possessionDeDepart: bete.uid }));
  ecrireLesGrimoires({ ...porteur, items: recus }, cat);
  const valeurs = Object.entries(bete.valeursDesTraitsAppris ?? {}).filter(([id]) => !entreeDe('traits', id, cat)?.bonusDeCaracteristiqueAppris);
  const { valeursDesTraitsAppris: _tirage, ...reste } = bete;
  return {
    ...reste,
    items: [...bete.items, ...recus],
    charsRolled,
    ...(valeurs.length ? { valeursDesTraitsAppris: Object.fromEntries(valeurs) } : {}),
    corps: { ...corps, ...(careerSlotChoices ? { careerSlotChoices } : {}), fortune: fortuneMax(porteur, cat), resolve: resolveMax(porteur, cat) },
  };
}
