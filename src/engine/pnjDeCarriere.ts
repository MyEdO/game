/**
 * LE PNJ DE CARRIÈRE (#773) : un profil de base, celui du Bestiaire ou son tirage, porté au Niveau atteint d'une ou
 * plusieurs carrières. EDO 79 l.13-17 ; arbitrages R1-R4 au ticket #773 (2026-11-08). L'auteur choisit les Talents,
 * les Compétences des emplacements à choix et les dotations à choix ; ce qu'il laisse se tire sur les flux de
 * l'id du porteur (`SourceDeDes`). Une Compétence ou un Talent qu'un Talent ajoute aux carrières (LDB 10 l.70, l.465, l.741, l.887)
 * est de carrière dès le Niveau où ce Talent est pris : arbitrage du 2026-11-08 au ticket #773. Son argent : EDO 79 l.36-40.
 */
import type { Combatant } from './types';
import type { RefASpecialisation, RefDesignee } from '../data/schemas/grammaire/ref';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { groupeDuChoix } from '../data/schemas/catalogue/marqueurs';
import { garanti } from '../lib/garanti';
import { levelsForCareer, premierNiveau, type NiveauDeCarriere } from '../data/schemas/catalogue/porteurs';
import {
  acquerirTalent,
  availableChars,
  candidatsDuSlot,
  competenceDuTalent,
  freeSlotFor,
  inCareerStatus,
  incompatibiliteDe,
  interditALEspece,
  parseRefKey,
  prisParLesAutres,
  raccordees,
  refKey,
  skillSlots,
  slotCovers,
  talentSlots,
  talentTire,
} from './careerSlots';
import { applyTalentAcquisition, competencesAjouteesPar, deplierAjouts, talentsAjoutesALaCarriere, talentsAjoutesPar } from './talentEffects';
import { augmenterLaCompetence } from './character';
import { blessuresReconciliees, poserLesBlessures } from './characteristics';
import { contexteDeNaissanceDObjet } from './items/naissance';
import { resoudreLesDotations } from './items/dotations';
import { poserLInventaire } from './items/pose';
import {
  dotationsDuPnj,
  dotationsEcartees,
  emplacementsDeDotation,
  resolveTrappingChoices,
  valeursDeLEmplacement,
  type ChoixDeDotation,
  type PorteurDArme,
} from './trappingChoices';
import type { TrappingRef } from '../data/schemas/grammaire/reference';
import { totalDuDe, type DiceSpec, type FluxDeDes, type SourceDeDes } from './dice';
import { mentionsDesPossessions } from './possessionGrants';
import { actorStatus } from './social';
import { bourseOf, doterLePorteur, ensureBourseInstance } from './bourse';
import { toBrass } from './money';
import { caracteristiqueInexistante } from './caracteristiqueInexistante';
import { statusIncome } from './activities';
import type { FauteDeDonnee } from './fauteDeDonnee';
import { nomAuDeDeLaDotation, refLabel, trappingRefLabel } from '../data/schemas/catalogue/libelles';
import { t } from '../i18n';

/** Le parcours d'un PNJ de carrière, tel que l'auteur l'écrit (`SceneEntity`). */
export interface ParcoursDeCarriere {
  /** Chaque carrière par son id, au Niveau atteint, dans l'ordre du parcours : la dernière est la carrière actuelle. */
  carrieres: Readonly<Record<string, number>>;
  /** Talents choisis, par carrière : chacun compte pour le premier Niveau atteint qui l'offre (`talentsDuParcours`). */
  talentsDeCarriere?: Readonly<Record<string, readonly RefDesignee[]>>;
  /** Compétences des emplacements à choix, par carrière, chacune sur le premier emplacement libre qui la couvre. */
  competencesDeCarriere?: Readonly<Record<string, readonly RefDesignee[]>>;
  /** Choix des emplacements de dotation de la carrière actuelle (`dotationsDuPnj`), par adresse (`adresseDeCreation`). */
  dotationsDeCarriere?: Readonly<Record<string, number | string>>;
}

/** Le parcours que porte `p`, `undefined` sans carrière. */
export function parcoursDe(p: Partial<ParcoursDeCarriere>): ParcoursDeCarriere | undefined {
  const { carrieres, talentsDeCarriere, competencesDeCarriere, dotationsDeCarriere } = p;
  return carrieres && { carrieres, talentsDeCarriere, competencesDeCarriere, dotationsDeCarriere };
}

/** La carrière actuelle du parcours `p` et son Niveau : la dernière carrière. */
export function carriereActuelle(p: ParcoursDeCarriere): { id: string; niveau: number } | undefined {
  const derniere = Object.entries(p.carrieres).pop();
  return derniere && { id: derniere[0], niveau: derniere[1] };
}

/** Les Talents de chaque Niveau atteint du parcours `p`, carrière par carrière dans son ordre. `offerts` (`refKey`) :
 *  ceux des emplacements du Niveau (`talentSlots`), et ceux qu'ajoute un Talent choisi à un Niveau antérieur
 *  (`talentsAjoutesPar`, LDB 10 l.465) ; `niveau` : son rang. `choisis` : les Talents choisis de la carrière dont c'est le premier Niveau
 *  qui les offre ; `refuses`, ceux qu'aucun n'offre. */
export function talentsDuParcours(p: ParcoursDeCarriere, cat: Catalogue = catalogueDuProcessus()): { niveaux: Record<string, { niveau: number; offerts: string[]; choisis: RefDesignee[] }[]>; refuses: { carriere: string; ref: RefDesignee }[] } {
  const ajoutes: string[] = [];
  const niveaux: Record<string, { niveau: number; offerts: string[]; choisis: RefDesignee[] }[]> = {};
  const refuses: { carriere: string; ref: RefDesignee }[] = [];
  for (const [id, niveau] of Object.entries(p.carrieres)) {
    const levels = levelsForCareer(id, cat);
    let restants = [...(p.talentsDeCarriere?.[id] ?? [])];
    niveaux[id] = [];
    for (const { niveau: n } of levels.filter((l) => l.niveau <= niveau)) {
      const slots = talentSlots(levels, n, cat);
      const choisis = restants.filter((r) => slots.some((s) => slotCovers(s, r.id, r.spec, cat)) || ajoutes.includes(refKey(r.id, r.spec)));
      restants = restants.filter((r) => !choisis.includes(r));
      niveaux[id].push({ niveau: n, offerts: [...new Set([...slots.flatMap((s) => candidatsDuSlot(s, cat)), ...ajoutes])], choisis });
      ajoutes.push(...choisis.flatMap((r) => deplierAjouts(talentsAjoutesPar(r.id, cat), 'talent', cat)).map((r) => refKey(r.id, r.spec)));
    }
    refuses.push(...restants.map((ref) => ({ carriere: id, ref })));
  }
  return { niveaux, refuses };
}

/** Les désignations des emplacements de Compétence à choix des Niveaux `levels` d'une carrière jusqu'au Niveau `niveau` (slotKey → `refKey`) :
 *  chaque Compétence de `refs` sur le premier emplacement libre qui la couvre (`freeSlotFor`), sauf celle qu'une entrée
 *  sans choix des Niveaux atteints couvre déjà (`inCareerStatus` `explicit`) ; `refusees`, celles qu'aucun ne prend.
 *  LDB 07 l.124. */
export function designationsDeCarriere(levels: readonly NiveauDeCarriere[], niveau: number, refs: readonly RefDesignee[], cat: Catalogue = catalogueDuProcessus()): { designations: Record<string, string>; refusees: RefDesignee[] } {
  const slots = skillSlots(levels, niveau, cat);
  const designations: Record<string, string> = {};
  const refusees: RefDesignee[] = [];
  for (const r of refs) {
    if (inCareerStatus(slots, designations, r.id, r.spec, undefined, cat) === 'explicit') continue;
    const slot = freeSlotFor(slots, designations, r.id, r.spec, undefined, cat);
    if (slot) designations[slot.key] = refKey(r.id, r.spec);
    else refusees.push(r);
  }
  return { designations, refusees };
}


/** La clé du flux de tirage `quoi` de la carrière `carriere` du porteur `id`. */
const cleDuFlux = (id: string, carriere: string, quoi: string): string => `carriere:${id}:${carriere}:${quoi}`;

/** Les choix de dotation `choisis` complétés sur `flux` : chaque emplacement de `dotations` non choisi reçoit une de
 *  ses valeurs pour le porteur `porteur` (`valeursDeLEmplacement`). */
export function choixCompletes(dotations: Parameters<typeof emplacementsDeDotation>[0], choisis: NonNullable<ParcoursDeCarriere['dotationsDeCarriere']>, porteur: PorteurDArme, flux: FluxDeDes, cat: Catalogue): ChoixDeDotation {
  const complets: ChoixDeDotation = {};
  for (const e of emplacementsDeDotation(dotations, cat)) {
    const v = choisis[e.adresse] ?? flux.parmi(valeursDeLEmplacement(e, porteur, cat), trappingRefLabel(e.ref, cat));
    if (v !== undefined) complets[e.adresse] = v;
  }
  return complets;
}

/** Les dotations que la fiche de `porteur` lui donne, ses emplacements au choix tranchés sur `flux`, et celles des branches
 *  écartées. LDB 85 l.33 */
export function dotationsDeLaFiche(dotations: readonly TrappingRef[], porteur: PorteurDArme, flux: FluxDeDes, cat: Catalogue): Record<'prises' | 'ecartees', TrappingRef[]> {
  const choix = choixCompletes(dotations, {}, porteur, flux, cat);
  return { prises: resolveTrappingChoices(dotations, choix, cat).map(({ ref }) => ref), ecartees: dotationsEcartees(dotations, choix, cat) };
}

/** Le refus du parcours `p` du porteur `porteur`, `undefined` s'il est admis : une carrière à un Niveau
 *  qu'elle n'a pas, ou qui en prolonge une autre absente avant elle au rang qui la précède, un Talent qu'aucun Niveau atteint n'offre, une Compétence sans emplacement à choix libre qui la
 *  couvre, un choix de dotation hors des emplacements de la carrière actuelle ou de leurs valeurs. */
export function refusDuParcours(p: ParcoursDeCarriere, porteur: PorteurDArme, cat: Catalogue = catalogueDuProcessus()): FauteDeDonnee | undefined {
  const ids = Object.keys(p.carrieres);
  if (!ids.length) return { motif: 'parcoursVide' };
  for (const [i, id] of ids.entries()) {
    const niveau = p.carrieres[id];
    if (!levelsForCareer(id, cat).some((l) => l.niveau === niveau)) return { motif: 'parcoursNiveauInconnu', carriere: id, niveau };
    const prolongee = entreeDe('careers', id, cat)?.prolonge?.id;
    const exige = premierNiveau(id, cat)!.niveau - 1;
    if (prolongee && !(ids.slice(0, i).includes(prolongee) && p.carrieres[prolongee] >= exige)) return { motif: 'parcoursCarriereAProlonger', carriere: id, prolongee, niveau: exige };
  }
  const absente = Object.keys(p.talentsDeCarriere ?? {}).find((id) => !ids.includes(id));
  if (absente) return { motif: 'parcoursTalentsHorsParcours', carriere: absente };
  const [refuse] = talentsDuParcours(p, cat).refuses;
  if (refuse) return { motif: 'parcoursTalentNonOffert', ref: refKey(refuse.ref.id, refuse.ref.spec), carriere: refuse.carriere };
  for (const [id, refs] of Object.entries(p.competencesDeCarriere ?? {})) {
    if (!ids.includes(id)) return { motif: 'parcoursCompetencesHorsParcours', carriere: id };
    const [r] = designationsDeCarriere(levelsForCareer(id, cat), p.carrieres[id], refs, cat).refusees;
    if (r) return { motif: 'parcoursCompetenceSansEmplacement', competence: refKey(r.id, r.spec), carriere: id };
  }
  const actuelle = carriereActuelle(p)!;
  const emplacements = new Map(emplacementsDeDotation(dotationsDuPnj(actuelle.id, actuelle.niveau, cat), cat).map((e) => [e.adresse as string, e]));
  for (const [adresse, v] of Object.entries(p.dotationsDeCarriere ?? {})) {
    const e = emplacements.get(adresse);
    if (!e) return { motif: 'parcoursDotationSansEmplacement', adresse, carriere: actuelle.id, niveau: actuelle.niveau };
    if (!valeursDeLEmplacement(e, porteur, cat).includes(v)) return { motif: 'parcoursDotationHorsValeurs', valeur: v, adresse };
  }
  return undefined;
}

/** Le parcours `p` du porteur `porteur` sans ce que ses carrières n'admettent plus (`refusDuParcours`) : les
 *  Talents et Compétences d'une carrière absente ou que ses Niveaux n'offrent plus, les choix de dotation hors des
 *  emplacements de la carrière actuelle ou de leurs valeurs. Ce que l'éditeur écrit après une carrière retirée ou un
 *  Niveau changé. */
export function parcoursRetouche(p: ParcoursDeCarriere, porteur: PorteurDArme, cat: Catalogue = catalogueDuProcessus()): ParcoursDeCarriere {
  const garder = <T>(parCarriere: Readonly<Record<string, readonly T[]>> | undefined, admis: (id: string, refs: readonly T[]) => T[]) => {
    const out = Object.fromEntries(Object.entries(parCarriere ?? {}).flatMap(([id, refs]) => {
      const gardes = id in p.carrieres ? admis(id, refs) : [];
      return gardes.length ? [[id, gardes]] : [];
    }));
    return Object.keys(out).length ? out : undefined;
  };
  const actuelle = carriereActuelle(p);
  const { refuses } = talentsDuParcours(p, cat);
  const emplacements = new Map(actuelle ? emplacementsDeDotation(dotationsDuPnj(actuelle.id, actuelle.niveau, cat), cat).map((e) => [e.adresse as string, e]) : []);
  const dotations = Object.fromEntries(Object.entries(p.dotationsDeCarriere ?? {}).filter(([a, v]) => {
    const e = emplacements.get(a);
    return e !== undefined && valeursDeLEmplacement(e, porteur, cat).includes(v);
  }));
  return {
    carrieres: p.carrieres,
    talentsDeCarriere: garder(p.talentsDeCarriere, (id, refs) => refs.filter((t) => !refuses.some((r) => r.carriere === id && r.ref === t))),
    competencesDeCarriere: garder(p.competencesDeCarriere, (id, refs) => {
      const refusees = new Set(designationsDeCarriere(levelsForCareer(id, cat), p.carrieres[id], refs, cat).refusees);
      return refs.filter((r) => !refusees.has(r));
    }),
    dotationsDeCarriere: Object.keys(dotations).length ? dotations : undefined,
  };
}


/** Le PNJ `c`, profil de base en main, porté au parcours `p` (EDO 79 l.15) : pour chaque Niveau atteint de chaque
 *  carrière, +5 à chaque Caractéristique qu'il a (`caracteristiqueInexistante` ; gardé à `charAdvances`) et Compétence disponible (R1, R2), celles que la carrière prolonge comprises, au moins un Talent du Niveau ; puis la
 *  carrière actuelle et son Niveau (Statut, LDB 08 l.9), les dotations de ses Niveaux atteints ajoutées à ce qu'il porte (R3,
 *  R4, `doterLePorteur`), et ses Blessures recalées sur le profil (`blessuresReconciliees`). Rien de ce que
 *  s'interdit l'espèce de naissance de sa fiche (`interditALEspece`, VDM 83 l.81, l.173 ; VDM 13 l.24), aucune Compétence
 *  incompatible avec ce qu'il tient déjà (`incompatibiliteDe`, VDM 19 l.59). Les choix que
 *  l'auteur laisse se tirent sur les flux `carriere:<id>:…` de `des`. Mute `c`. */
export function porterAuParcours(c: Combatant, p: ParcoursDeCarriere, des: SourceDeDes, cat: Catalogue = catalogueDuProcessus()): void {
  const carrieres = Object.entries(p.carrieres);
  const species = entreeDe('creatures', c.creatureId, cat)?.especeDeNaissance?.id ?? c.species;
  const permis = (quoi: 'skill' | 'talent') => (r: RefDesignee): boolean => !interditALEspece({ species }, quoi, r, cat);
  const posable = (r: RefDesignee): boolean => permis('skill')(r) && !incompatibiliteDe(c, { type: 'skill', id: r.id }, cat);
  for (const [id, niveau] of carrieres) {
    const levels = levelsForCareer(id, cat);
    for (const { niveau: n } of levels.filter((l) => l.niveau <= niveau)) {
      for (const k of new Set(availableChars(levels, n))) {
        if (caracteristiqueInexistante(c, k, cat)) continue;
        c.characteristics[k] += 5;
        c.charAdvances = { ...c.charAdvances, [k]: (c.charAdvances?.[k] ?? 0) + 5 };
      }
    }
  }
  // Compétences ajoutées par un Talent : `rang` de la carrière où il est pris (-1 : tenu avant le parcours), `niveau`.
  const fluxDesAjouts = des(cleDuFlux(c.id, '', 'ajouts'));
  const ajoutee = (ref: RefASpecialisation) => (groupeDuChoix(ref) !== undefined ? { id: ref.id } : fluxDesAjouts.parmi(deplierAjouts([ref], 'skill', cat).filter(permis('skill')), t('pnj.de.competenceAjoutee')));
  const ajouts = c.talents.flatMap((t) => competencesAjouteesPar(t, cat)).flatMap((ref) => ajoutee(ref) ?? []).map((ref) => ({ ref, rang: -1, niveau: 1 }));
  const { niveaux } = talentsDuParcours(p, cat);
  // Les Compétences que le parcours désigne, au tirage de ses Talents : celles de ses emplacements sans choix, celles de l'auteur, celles que visent ses Talents choisis.
  const designees = carrieres.flatMap(([id, niveau]) => [
    ...skillSlots(levelsForCareer(id, cat), niveau, cat).flatMap((s) => (s.needsChoice ? [] : candidatsDuSlot(s, cat).map(parseRefKey))),
    ...(p.competencesDeCarriere?.[id] ?? []),
    ...(p.talentsDeCarriere?.[id] ?? []).flatMap((r) => competenceDuTalent(r, cat) ?? []),
  ]);
  for (const [rang, [id]] of carrieres.entries()) {
    const levels = levelsForCareer(id, cat);
    const fluxDesTalents = des(cleDuFlux(c.id, id, 'talents'));
    const libelle = t('pnj.de.talent', { carriere: refLabel('careers', { id }, undefined, cat) });
    for (const { niveau, choisis: designes } of niveaux[id]) {
      const choisis = designes.filter(permis('talent'));
      const tire = choisis.length ? undefined : talentTire({ ...c, species }, talentSlots(levels, niveau, cat), talentsAjoutesALaCarriere(c, cat), designees, (liste) => fluxDesTalents.parmi(liste, libelle), cat);
      for (const t of tire ? [tire] : choisis) {
        const tenus = c.talents.length;
        if (!acquerirTalent(c, t, cat)) continue;
        if (c.talents.length > tenus) ajouts.push(...competencesAjouteesPar(c.talents[tenus], cat).flatMap((ref) => ajoutee(ref) ?? []).map((ref) => ({ ref, rang, niveau })));
        applyTalentAcquisition(c, t.id, t.spec, cat);
      }
    }
  }
  const visees = c.talents.flatMap((x) => competenceDuTalent({ id: x.talentId, spec: x.spec }, cat) ?? []);
  const tenues: Record<string, { cle: string; niveau: number }[]> = {}; // les Compétences des emplacements, par carrière
  for (const [rang, [id, niveau]] of carrieres.entries()) {
    const levels = levelsForCareer(id, cat);
    const slots = skillSlots(levels, niveau, cat);
    const { designations } = designationsDeCarriere(levels, niveau, p.competencesDeCarriere?.[id] ?? [], cat);
    const fluxDesCompetences = des(cleDuFlux(c.id, id, 'competences'));
    for (const s of slots) {
      if (!s.needsChoice || designations[s.key]) continue;
      // Un groupe dont l'auteur ne désigne pas le membre ne se tire pas : la Compétence se porte sans spécialisation. LDB 08 l.140
      const hors = s.options.filter((o) => o.groupe === undefined);
      if (!hors.length) {
        designations[s.key] = refKey(garanti(s.options[0].optionId, s.key, 'Compétence d’un groupe'));
        continue;
      }
      const pris = prisParLesAutres(s, slots, designations);
      const libres = candidatsDuSlot({ ...s, options: hors }, cat).filter((x) => !pris.has(x)).map(parseRefKey).filter(posable);
      const r = fluxDesCompetences.parmi(raccordees(libres, (x) => x, visees), t('pnj.de.competence', { carriere: refLabel('careers', { id }, undefined, cat) }));
      if (r) designations[s.key] = refKey(r.id, r.spec);
    }
    const premier = levels[0].niveau;
    const prolongee = entreeDe('careers', id, cat)?.prolonge?.id;
    const prolongees = prolongee ? tenues[prolongee].filter((x) => x.niveau < premier).map((x) => ({ ...x, niveau: premier })) : [];
    const siennes = slots.flatMap((s) => {
      const cle = s.needsChoice ? designations[s.key] : candidatsDuSlot(s, cat)[0];
      return cle ? [{ cle, niveau: s.niveau }] : [];
    });
    tenues[id] = [...prolongees, ...siennes];
    const depuisLeNiveau = new Map<string, number>();
    const poser = (k: string, depuis: number) => depuisLeNiveau.set(k, Math.min(depuis, depuisLeNiveau.get(k) ?? depuis));
    for (const x of tenues[id]) poser(x.cle, x.niveau);
    for (const a of ajouts) if (a.rang <= rang) poser(refKey(a.ref.id, a.ref.spec), a.rang === rang ? a.niveau : premier);
    for (const [k, depuis] of depuisLeNiveau) {
      const ref = parseRefKey(k);
      if (posable(ref)) augmenterLaCompetence(c.skills, ref, 5 * (niveau - depuis + 1), cat);
    }
  }
  const actuelle = carriereActuelle(p)!;
  c.career = actuelle.id;
  c.careerLevel = actuelle.niveau;
  c.careerHistory = { ...p.carrieres };
  const dotations = dotationsDuPnj(actuelle.id, actuelle.niveau, cat);
  const fluxDesDotations = des(cleDuFlux(c.id, actuelle.id, 'dotations'));
  let n = 0;
  const choix = choixCompletes(dotations, p.dotationsDeCarriere ?? {}, c, fluxDesDotations, cat);
  const refs = resolveTrappingChoices(dotations, choix, cat).map(({ ref }) => ref);
  const jet = (de: DiceSpec, ref: TrappingRef) => totalDuDe(de, fluxDesDotations(de, nomAuDeDeLaDotation(ref, cat)));
  const resolues = resoudreLesDotations(refs, jet);
  const dote = doterLePorteur(resolues, () => `${c.id}-dotation-${n++}`, contexteDeNaissanceDObjet(c, cat), undefined, cat);
  poserLInventaire(c, [...(c.items ?? []), ...dote.items]);
  const mentions = [...(dote.mentions ?? []), ...mentionsDesPossessions(refs, jet, cat)];
  if (mentions.length) c.mentions = [...(c.mentions ?? []), ...mentions];
  poserLesBlessures(c, blessuresReconciliees(c, cat));
}

/** L'argent du PNJ `c` dont la Bourse est vide, aucune dotation d'argent ne l'ayant remplie : la somme de son Statut
 *  (`statusIncome`), tirée sur le flux `argent:<id>` de `des`, dans sa Bourse. EDO 79 l.36-40, LDB 08 l.114-118.
 *  Mute `c`. */
export function argentDuPnj(c: Combatant, des: SourceDeDes, cat: Catalogue = catalogueDuProcessus()): void {
  if (toBrass(bourseOf(c)) > 0) return;
  const bourse = ensureBourseInstance(c, () => `${c.id}-bourse`, cat);
  const { tier, standing } = actorStatus(c, cat);
  if (bourse) bourse.money = statusIncome(tier, standing, (de) => totalDuDe(de, des(`argent:${c.id}`)(de, t('pnj.de.argent'))));
}
