/**
 * Vue d'avancement (couche store/UI) — agrège le héros + `careerLevels.json` en une structure
 * prête à rendre. PURE et testée : pas d'état, pas d'effet de bord. Les coûts, la portée des Talents et la
 * détection in-carrière viennent du moteur (`engine/advancement.ts`, `engine/careerSlots.ts`, modèle du héros) ;
 * ici on ne fait que router les listes des Niveaux de Carrière. LDB 07 l.43, l.76, l.103 ; CRB 045 l.58
 */
import { libelleDuStatut } from '../../engine/money';
import { statutTenu } from '../../engine/social';
import { Combatant, CharKey, CHAR_KEYS, CHAR_LABELS } from '../../engine/types';
import {
  coutDeLAugmentation,
  coutDuTalent,
  competencesDeCompletionValidees,
  niveauAcheve,
  contexteDeCarriere,
  coutDuChangement,
  inCareerChar,
  tientUnTalentDuNiveau,
  validateCareerChange,
  type CibleDAugmentation,
} from '../../engine/advancement';
import {
  prisParLesAutres,
  refKey,
  parseRefKey,
  candidatsDuSlot,
  horsDuCulte,
  interditALEspece,
  talentMaxReached,
} from '../../engine/careerSlots';
import { modeleDe } from '../../engine/modeleDeProgression';
import { domainesPratiques, learnableSpells } from '../../engine/grimoire';
import { dataLabel } from '../../data/schemas/dataLabel';
import { prodigesAApprendre } from '../../engine/petitsProdiges';
import { competencesDuTalent } from '../../engine/skills';
import { caracDeProfil } from '../../engine/characteristics';
import { skillCharacteristicById } from '../../engine/character';
import {
  competenceEnCarriere,
  competencesAjouteesALaCarriere,
  talentsAjoutesALaCarriere,
  talentsOuverts,
} from '../../engine/talentEffects';
import { collectionDuCatalogue, entreeDe, estPropose, type Catalogue } from '../../data/schemas/catalogue/catalogue';
import { careerLabelFor, displayLabelForSex, refLabel, sexeDuPorteur } from '../../data/schemas/catalogue/libelles';
import { entreesDeNiveau, niveauDuPorteur, premierNiveau, type NiveauDeCarriere } from '../../data/schemas/catalogue/porteurs';
import { careersForSpecies } from '../../data/schemas/catalogue/carrieresAleatoires';
import { carriereDeLaFaction } from '../../engine/factions';
import { factionDe } from '../../engine/groups';
import { catalogueDu } from '../../engine/catalogueDu';
import { memeSpecialisation, type RefDesignee } from '../../data/schemas/grammaire/ref';
import {
  entrainementDeLaMain, talentsAQuitter, refusDAcquerirLeTalent, refusDePx, contexteDeChangement, memeClasse, niveauFerme, refusDAugmentation,
  regleDeProgression,
  cleDuSortAApprendre,
} from '../depenseDePx';
import { refusDepensePx } from '../verrousDeFiche';
import { maitreDuPorteur } from './combatants';
import { paresseux } from '../../lib/paresseux';
import { surFichesFigees } from '../../engine/fichesFigees';
import type { Jeu } from '../etat';
import type { GesteFermable } from '../actionsDuNoyau';
import { gesteDAchatDuSort } from '../partyFlow';
import { activiteDuChangement } from '../verdictsDInterlude/accueil';
import { t } from '../../i18n';
import { offresDeTrait, type GesteDAchatDeProgression, type OffreDeTrait } from '../progressionDuHeros';
import { refusDuChangementDeCarriere, savoirsDuHeros, type EtatDeChangement } from '../verdictsDInterlude/carriere';
import type { RaisonDuRefus } from '../../engine/raisonsDuRefus';
import type { PlayerText } from '../../i18n/playerText';

/** Chaque rangée achetable est le geste de son achat (`geste`) et son refus (`refus`), celui que rend le verbe. */
export interface CharAdvanceRow extends GesteFermable {
  geste: GesteDAchatDeProgression<'acheterLaCaracteristique'>;
  key: CharKey;
  label: string;
  value: number;
  advances: number;
  inCareer: boolean;
  /** Coût de la prochaine Augmentation ; `null` au-delà de la table du modèle. */
  nextCost: number | null;
  /** Refus de l'achat (`refusDAugmentation`) — le même que rend `acheterLaCaracteristique`. */
  refus: RaisonDuRefus | null;
}
export interface SkillAdvanceRow extends GesteFermable {
  geste: GesteDAchatDeProgression<'acheterLaCompetence'>;
  /** Référence STABLE de la Compétence — câblage (achat/désignation). */
  skill: RefDesignee;
  /** Libellé D'AFFICHAGE seulement. */
  label: string;
  characteristic: CharKey;
  advances: number;
  /** Le héros possède-t-il déjà la Compétence (sinon : acquérable à 0 si in-carrière). */
  known: boolean;
  inCareer: boolean;
  /** La Compétence relève d'un emplacement de carrière, désigné ou encore disponible. */
  dansUnEmplacement: boolean;
  /** Coût de la prochaine Augmentation ; `null` au-delà de la table du modèle. */
  nextCost: number | null;
  /** Refus de l'achat (`refusDAugmentation`) — le même que rend `acheterLaCompetence`. */
  refus: RaisonDuRefus | null;
}
/** Une Compétence proposée par un emplacement à désigner : `skill` sa référence STABLE, `display` le texte montré
 *  (résolu via `refLabel`, jamais l'id brut), `geste` son achat (`acheterLaCompetence`), qui désigne un emplacement
 *  libre qui la couvre (`freeSlotFor`), et `refus` celui du verbe (`refusDAugmentation`). */
export interface OptionDeCompetence extends GesteFermable {
  geste: GesteDAchatDeProgression<'acheterLaCompetence'>;
  skill: RefDesignee;
  display: string;
  characteristic: CharKey;
  ownedAdvances: number;
  /** Coût de la prochaine Augmentation ; `null` au-delà de la table du modèle. */
  nextCost: number | null;
  refus: RaisonDuRefus | null;
}
/** Emplacement de Compétence à désigner (« (Au choix) », « A ou B ») non désigné : ce sont ses `options` qui portent
 *  l'achat. */
export interface SkillSlotRow {
  slotKey: string;
  entry: string;
  /** Les Compétences de l'emplacement (ses options, ou les specs d'un joker), celles que d'autres emplacements
   *  tiennent exclues. */
  options: OptionDeCompetence[];
}
/** Ce qu'a toute rangée de Talent. */
interface RangeeDeTalent {
  slotKey: string;
  entry: string;
  /** La rangée est un emplacement du niveau courant. */
  duNiveau: boolean;
  /** Le Talent s'achète à une liste (`talentsOuverts`) et n'avance pas la Carrière. CRB 045 l.62 */
  horsCarriere?: true;
  /** Acquisitions de CETTE utilisation (affichage « ×N »). */
  times: number;
  /** Coût de la prochaine acquisition (`talentAcquisitions`) ; slot à choix non désigné : le moindre de ses options. */
  nextCost: number;
  /** Slot à choix non désigné : au Maxi quand TOUTES ses options le sont. */
  maxReached: boolean;
}
/** `refKey` est la clé de câblage, `display` son libellé, `geste` son achat. */
export interface OptionDeTalent extends GesteFermable {
  geste: GesteDAchatDeProgression<'acheterLeTalent'>;
  refKey: string;
  display: string;
  owned: boolean;
  times: number;
  nextCost: number;
  maxReached: boolean;
}
/** Un Talent désigné (entrée explicite, slot désigné, ajout de carrière) : son achat (`geste`, `acheterLeTalent`), et son
 *  refus (combat, Maxi, Domaine arcanique, PX), celui que rend le verbe. */
export interface TalentDesigne extends RangeeDeTalent, GesteFermable {
  geste: GesteDAchatDeProgression<'acheterLeTalent'>;
  /** `id` STABLE du Talent — câblage. */
  talentId: string;
  spec?: string;
  /** Libellé D'AFFICHAGE seulement (résolu via `refLabel`). */
  label: string;
  options?: never;
}
/** Un emplacement dont les gestes d'achat sont portés par ses options. */
export interface TalentAChoisir extends RangeeDeTalent {
  talentId?: never;
  spec?: never;
  label?: never;
  geste?: never;
  refus: RaisonDuRefus | null;
  options: OptionDeTalent[];
}
export type TalentSlotRow = TalentDesigne | TalentAChoisir;
export interface CareerTarget extends GesteFermable {
  geste: GesteDAchatDeProgression<'changerDeCarriere'>;
  /** L'id de l'entrée de Niveau visée. */
  id: string;
  career: string;
  niveau: number;
  label: string;
  cost: number;
  ok: boolean;
  reason?: RaisonDuRefus;
  /** Refus du changement (`refusDuChangementDeCarriere`) — le même que rend `changerDeCarriere`. */
  refus: RaisonDuRefus | null;
}
export interface AdvancementView {
  /** Rachat du prochain DR de mêlée après perte de la main principale. CRB 038 l.280 */
  mainSecondaire: (GesteFermable & { cout: number; rang: number }) | null;
  /** Les Talents dont le héros peut se défaire. CRB 021 l.171 */
  aQuitter: (GesteFermable & { cout: number; label: PlayerText; cle: string; colere: boolean })[];
  xp: number;
  career: string;
  careerLevel: number;
  levelLabel: string;
  status: string;
  completed: boolean;
  talentDuNiveauAcquis: boolean;
  competencesDeCompletionValidees: number;
  changeCost: number;
  chars: CharAdvanceRow[];
  skills: SkillAdvanceRow[];
  skillSlotsOpen: SkillSlotRow[];
  talents: TalentSlotRow[];
  /** Les Traits qu'ouvrent les Niveaux atteints (`offresDeTrait`). ADE3 71 l.5 */
  traits: OffreDeTrait[];
  targets: CareerTarget[];
  /** Coût d'un changement vers une carrière donnée (id, sélecteur), Classe comprise. LDB 07 l.144 ; CRB 048 l.72 */
  changeCostFor: (careerId: string) => number;
  /** Refus de TOUTE dépense de PX dans l'état courant (`refusDepensePx`), ou `null`. */
  refus: RaisonDuRefus | null;
  /** Refus d'une dépense de `cost` PX : `refus`, sinon PX insuffisants, sinon `null`. */
  refusPx: (cost: number) => RaisonDuRefus | null;
}

/** Tranche d'état que lit la vue : le combat (`refusDepensePx`), le flag `mentor` (`refusDAugmentation`), l'interlude
 *  qui porte un changement de carrière (`refusDuChangementDeCarriere`), et le propriétaire du porteur
 *  (`maitreDuPorteur`). */
export type EtatDAvancement = Pick<Jeu, 'flags' | 'party' | 'compagnies' | 'detenus' | 'possessions'> & EtatDeChangement;

/** Les champs de `fabriques`, chacun bâti à son premier accès sur la fiche figée de `hero` (`paresseux`, `surFichesFigees`). */
const paresseuxSur = <T extends Record<string, () => unknown>>(hero: Combatant, fabriques: T) =>
  paresseux(Object.fromEntries(Object.entries(fabriques).map(([cle, bati]) => [cle, () => surFichesFigees([hero], bati)])) as T);

/** Le rang auquel un héros entre dans la carrière `careerId`. LDB 07 l.144 ; #7492 */
const rangDEntree = (careerId: string, cat: Catalogue): number => premierNiveau(careerId, cat)?.niveau ?? 1;

export function buildAdvancementView(s: EtatDAvancement, hero: Combatant): AdvancementView {
  const cat = catalogueDu(s);
  const ici = savoirsDuHeros(s, hero.id);
  const xp = hero.xp ?? 0;
  const refus = refusDepensePx(s);
  const refusPx = (cost: number): RaisonDuRefus | null => refus ?? refusDePx(hero, cost);
  /** Prochaine Augmentation de `cible` : son coût, et son refus (`refusDAugmentation`). */
  const augmentation = (cible: CibleDAugmentation, inCareer: boolean, discount = 0) => {
    const c = coutDeLAugmentation(hero, cible, inCareer, discount, cat);
    return { nextCost: c.ok ? c.cout : null, refus: refusDAugmentation(s, hero, cible, inCareer, discount, c) };
  };
  const talentRef = (id: string, spec: string | undefined): GesteDAchatDeProgression<'acheterLeTalent'> =>
    ({ verbe: 'acheterLeTalent', args: [hero.id, { id, ...(spec != null ? { spec } : {}) }] });
  /** Refus d'acquérir un Talent : combat, puis Maxi et Domaine (`refusDAcquerirLeTalent`), puis PX. */
  const refusDeTalent = (id: string, spec: string | undefined, cost: number): RaisonDuRefus | null =>
    refus ?? refusDAcquerirLeTalent(hero, id, spec, cat, s.party) ?? refusPx(cost);
  const career = hero.career ?? '';
  const careerLevel = hero.careerLevel ?? 1;
  const { levels, niveau: cur, skillSlots: sSlots, talentSlots: tSlots, careerChars, designations } = contexteDeCarriere(hero, career, careerLevel, cat, maitreDuPorteur(s, hero.id));
  const sex = sexeDuPorteur(hero, cat);

  const rangeesDeCaracteristique = (): CharAdvanceRow[] => CHAR_KEYS.map((key) => {
    const advances = hero.charAdvances?.[key] ?? 0;
    const inCareer = inCareerChar(careerChars, key);
    return {
      key, label: CHAR_LABELS[key], value: caracDeProfil(hero, key, cat), advances, inCareer,
      geste: { verbe: 'acheterLaCaracteristique', args: [hero.id, key] },
      ...augmentation({ kind: 'caracteristique', char: key }, inCareer),
    };
  });

  const rangDeCompetence = (skill: RefDesignee, characteristic: CharKey, advances: number, known: boolean): SkillAdvanceRow => {
    const { statut, remise } = competenceEnCarriere(hero, sSlots, designations, skill.id, skill.spec, cat, ici);
    const inCareer = statut != null;
    const label = refLabel('skills', skill, undefined, cat);
    return {
      skill, label, characteristic, advances, known, inCareer,
      dansUnEmplacement: inCareer && statut !== 'ajout',
      geste: { verbe: 'acheterLaCompetence', args: [hero.id, skill] },
      ...augmentation({ kind: 'competence', competence: skill }, inCareer, remise),
    };
  };
  const rangeesDeCompetence = (): SkillAdvanceRow[] => {
    const skills = hero.skills.map((s) => {
      const skill = { id: s.id, ...(s.spec ? { spec: s.spec } : {}) };
      return rangDeCompetence(skill, s.characteristic, s.advances, true);
    });
    const competencesDeCarriere = sSlots.flatMap((slot) => {
      const designee = slot.needsChoice ? designations[slot.key] : undefined;
      if (designee) return [parseRefKey(designee)];
      return slot.needsChoice ? [] : candidatsDuSlot(slot, cat).map(parseRefKey);
    });
    const refsProjetees = new Set(skills.map(({ skill }) => refKey(skill.id, skill.spec)));
    for (const skill of [...competencesDeCarriere, ...competencesAjouteesALaCarriere(hero, cat, ici).filter((r) => competenceEnCarriere(hero, sSlots, designations, r.id, r.spec, cat, ici).statut != null), ...competencesDuTalent(hero, cat)]) {
      const cle = refKey(skill.id, skill.spec);
      if (refsProjetees.has(cle) || interditALEspece(hero, 'skill', skill, cat)) continue;
      refsProjetees.add(cle);
      skills.push(rangDeCompetence(skill, skillCharacteristicById(skill.id, cat, hero.species), 0, false));
    }
    return skills;
  };
  // Emplacements de Compétence à désigner, non désignés → leurs Compétences (`candidatsDuSlot`), chacune achetable ;
  // celui dont l'espèce s'interdit toutes les Compétences n'est pas offert.
  const emplacementsDeCompetence = (): SkillSlotRow[] => {
    const skillSlotsOpen: SkillSlotRow[] = [];
    for (const slot of sSlots) {
      if (!slot.needsChoice || designations[slot.key]) continue;
      const pris = prisParLesAutres(slot, [...sSlots, ...tSlots], designations);
      const candidats = candidatsDuSlot(slot, cat);
      const permis = candidats.filter((k) => !interditALEspece(hero, 'skill', parseRefKey(k), cat));
      if (candidats.length && !permis.length) continue;
      const options = permis
        .filter((k) => !pris.has(k))
        .map(parseRefKey)
        .map((skill): OptionDeCompetence => {
          const display = refLabel('skills', skill, undefined, cat);
          const { remise } = competenceEnCarriere(hero, sSlots, designations, skill.id, skill.spec, cat, ici);
          return {
            skill,
            display,
            characteristic: skillCharacteristicById(skill.id, cat, hero.species),
            ownedAdvances: hero.skills.find((s) => s.id === skill.id && memeSpecialisation(s.spec, skill.spec))?.advances ?? 0,
            geste: { verbe: 'acheterLaCompetence', args: [hero.id, skill] },
            ...augmentation({ kind: 'competence', competence: skill }, true, remise),
          };
        });
      skillSlotsOpen.push({ slotKey: slot.key, entry: slot.entry, options });
    }
    return skillSlotsOpen;
  };

  const rangeesDeTalent = (): TalentSlotRow[] => {
    const talents: TalentSlotRow[] = tSlots.flatMap((slot): TalentSlotRow[] => {
      const duNiveau = slot.niveau === careerLevel;
      let ref: { id: string; spec?: string } | null;
      if (slot.needsChoice) {
        const key = designations[slot.key];
        ref = key ? parseRefKey(key) : null;
      } else {
        const o = slot.options[0];
        ref = o.optionId && !o.wildcard ? { id: o.optionId, spec: o.spec } : null;
      }
      if (ref) {
        // Match de l'entité possédée par id+spec — le libellé (`refLabel`) reste l'AFFICHAGE seul.
        const label = refLabel('talents', ref, undefined, cat);
        const times = hero.talents.find((t) => t.talentId === ref!.id && memeSpecialisation(t.spec, ref!.spec))?.times ?? 0;
        const nextCost = coutDuTalent(hero, ref.id, ref.spec, cat);
        return [{ slotKey: slot.key, entry: slot.entry, duNiveau, talentId: ref.id, spec: ref.spec, label, times, nextCost, maxReached: talentMaxReached(hero, ref.id, ref.spec, cat), geste: talentRef(ref.id, ref.spec), refus: refusDeTalent(ref.id, ref.spec, nextCost) }];
      }
      const pris = slot.needsChoice ? prisParLesAutres(slot, [...sSlots, ...tSlots], designations) : undefined;
      const candidats = candidatsDuSlot(slot, cat);
      const permis = candidats.filter((rk) => !interditALEspece(hero, 'talent', parseRefKey(rk), cat) && !horsDuCulte(hero, parseRefKey(rk), cat));
      if (candidats.length && !permis.length) return [];
      const options = permis.filter((rk) => !pris?.has(rk)).map((rk): OptionDeTalent => {
        const { id, spec } = parseRefKey(rk);
        const nextCost = coutDuTalent(hero, id, spec, cat);
        const times = hero.talents.find((t) => t.talentId === id && memeSpecialisation(t.spec, spec))?.times ?? 0;
        return {
          refKey: rk,
          display: refLabel('talents', { id, spec }, undefined, cat),
          owned: times > 0,
          times,
          nextCost,
          maxReached: talentMaxReached(hero, id, spec, cat),
          geste: talentRef(id, spec),
          refus: refusDeTalent(id, spec, nextCost),
        };
      });
      return [{
        slotKey: slot.key, entry: slot.entry, duNiveau, times: 0, options,
        nextCost: options.length ? Math.min(...options.map((o) => o.nextCost)) : modeleDe(hero).coutDuTalent.base,
        maxReached: options.length > 0 && options.every((o) => o.maxReached),
        refus,
      }];
    });
    // Talents AJOUTÉS à la carrière (`talentsAjoutesALaCarriere`, la définition que lit l'achat), apprenables
    // en carrière même hors emplacement de niveau, puis ceux que vend une liste, hors carrière (`talentsOuverts`). Dédupe
    // contre les slots déjà projetés (par id+spec).
    const ajoutes = talentsAjoutesALaCarriere(hero, cat);
    for (const [i, add] of [...ajoutes, ...talentsOuverts(hero, cat)].entries()) {
      const rk = refKey(add.id, add.spec);
      if (interditALEspece(hero, 'talent', add, cat) || horsDuCulte(hero, add, cat) || talents.some((r) => (r.talentId === add.id && memeSpecialisation(r.spec, add.spec)) || r.options?.some((o) => o.refKey === rk))) continue;
      const label = refLabel('talents', add, undefined, cat);
      const times = hero.talents.find((t) => t.talentId === add.id && memeSpecialisation(t.spec, add.spec))?.times ?? 0;
      const nextCost = coutDuTalent(hero, add.id, add.spec, cat);
      talents.push({ slotKey: `add:${rk}`, entry: label, duNiveau: false, ...(i < ajoutes.length ? {} : { horsCarriere: true as const }), talentId: add.id, spec: add.spec, label, times, nextCost, maxReached: talentMaxReached(hero, add.id, add.spec, cat), geste: talentRef(add.id, add.spec), refus: refusDeTalent(add.id, add.spec, nextCost) });
    }
    return talents;
  };

  // Cibles de progression : Niveau suivant, autre entrée du Niveau courant, Niveaux inférieurs, sauts sur règle optionnelle, à
  // chaque rang l'entrée que le héros tient (`ligneDuHeros`), puis les autres ouvertes à son peuple, dans l'ordre d'`entreesDeNiveau`. LDB 07 l.137, l.140 ; #7492
  const cibles = (completed: boolean): CareerTarget[] => {
    const gmJump = regleDeProgression(hero, 'progression-saut-de-niveau', cat);
    const targets: CareerTarget[] = [];
    const tenue = (l: NiveauDeCarriere) => levels.find((x) => x.niveau === l.niveau)?.id === l.id;
    for (const l of entreesDeNiveau(career, cat).map((n) => niveauDuPorteur(n, hero, cat)).sort((a, b) => a.niveau - b.niveau || Number(tenue(b)) - Number(tenue(a)))) {
      if (l.id === cur?.id || niveauFerme(hero, l, cat)) continue;
      if (!gmJump && l.niveau > careerLevel + 1) continue; // pas de saut de niveau sans l'accord du MJ
      const alternatif = l.alternatifA ? l.id : undefined;
      const v = validateCareerChange(hero, career, l.niveau, contexteDeChangement(hero, career, l.niveau, completed, cat, alternatif));
      targets.push({
        id: l.id, career, niveau: l.niveau, label: displayLabelForSex(sex, l.label, l.labelF), cost: v.cost, ok: v.ok, reason: v.ok ? undefined : v.reason,
        geste: { verbe: 'changerDeCarriere', args: alternatif ? [hero.id, career, l.niveau, alternatif] : [hero.id, career, l.niveau] },
        refus: refusDuChangementDeCarriere(s, hero, career, l.niveau, completed, alternatif),
      });
    }
    return targets;
  };

  const mainSecondaire = (): AdvancementView['mainSecondaire'] => {
    const main = entrainementDeLaMain(hero, cat);
    return main ? { geste: { verbe: 'entrainerLaMainSecondaire', args: [hero.id] }, cout: main.cout, rang: main.rang, refus: refus ?? main.refus } : null;
  };
  const vue: AdvancementView = paresseuxSur(hero, {
    mainSecondaire,
    aQuitter: (): AdvancementView['aQuitter'] => talentsAQuitter(hero, cat).map((o) => ({
      geste: { verbe: 'quitterLeTalent', args: [hero.id, o.talent] }, cout: o.cout, label: refLabel('talents', o.talent, undefined, cat), cle: refKey(o.talent.id, o.talent.spec), colere: o.colere === true, refus: refus ?? o.refus,
    })),
    xp: () => xp,
    career: () => career,
    careerLevel: () => careerLevel,
    levelLabel: () => (cur ? displayLabelForSex(sex, cur.label, cur.labelF) : career),
    status: () => (cur ? libelleDuStatut(statutTenu(hero, cat)) : ''),
    completed: () => niveauAcheve(hero, career, careerLevel, cat),
    talentDuNiveauAcquis: () => tientUnTalentDuNiveau(hero, tSlots.filter((slot) => slot.niveau === careerLevel), designations, cat),
    competencesDeCompletionValidees: () => competencesDeCompletionValidees(hero, careerLevel, { skillSlots: sSlots, designations }, cat),
    changeCost: () => coutDuChangement(hero, vue.completed),
    chars: rangeesDeCaracteristique,
    skills: rangeesDeCompetence,
    skillSlotsOpen: emplacementsDeCompetence,
    talents: rangeesDeTalent,
    traits: () => offresDeTrait(s, hero),
    targets: () => cibles(vue.completed),
    changeCostFor: () => (careerId: string) => coutDuChangement(hero, vue.completed, memeClasse(hero, careerId, cat)),
    refus: () => refus,
    refusPx: () => refusPx,
  });
  return vue;
}

/** Les niveaux de la carrière `career`, alternatifs ouverts à son peuple compris, dits au sexe du héros : l'entrée de chacun, son
 *  rang, son nom, son Statut, et si c'est un `alternatif`. #7492 */
export function niveauxDeLaCarriere(hero: Combatant, career: string, cat: Catalogue) {
  const sex = sexeDuPorteur(hero, cat);
  return entreesDeNiveau(career, cat).filter((l) => !l.alternatifA || !niveauFerme(hero, l, cat)).map((n) => niveauDuPorteur(n, hero, cat)).map((l) => ({ id: l.id, level: l.niveau, alternatif: l.alternatifA !== undefined, label: displayLabelForSex(sex, l.label, l.labelF), statut: libelleDuStatut(l.statut) }));
}

/** Le changement du héros, par l'Activité facultative de son modèle, vers chaque Niveau qu'elle lui ouvre (`validateCareerChange`) des autres
 *  carrières offertes (`autresCarrieres`) ; aucun sans elle (`activiteDuChangement`). LDB 23 l.106 */
export function changementsParActivite(s: EtatDAvancement, hero: Combatant, vue: AdvancementView) {
  const cat = catalogueDu(s);
  return autresCarrieres(s, hero, vue).flatMap((c) => c.offres).flatMap((o) => niveauxDeLaCarriere(hero, o.id, cat).filter((n) => !n.alternatif).flatMap((n) => {
    const activite = activiteDuChangement(hero, o.id, n.level, cat, true);
    const v = validateCareerChange(hero, o.id, n.level, contexteDeChangement(hero, o.id, n.level, vue.completed, cat, undefined, true));
    return activite && (v.ok || n.level === o.niveau) ? [{
      activite, label: t('interlude.carriereAuNiveau', { carriere: o.label, n: n.level, niveau: n.label }), cout: v.cost,
      geste: { verbe: 'changerDeCarriereParActivite', args: [hero.id, o.id, n.level] } satisfies GesteDAchatDeProgression,
      refus: refusDuChangementDeCarriere(s, hero, o.id, n.level, vue.completed, undefined, true),
    }] : [];
  }));
}

/** Le changement du héros vers le niveau `level` de la carrière `career`, à l'entrée `alternatif` s'il est donné : son coût (`validateCareerChange`), son geste
 *  et le refus que rend `changerDeCarriere`. LDB 07 l.118, l.135-148 ; CRB 048 l.45, l.72 */
export function changementVers(s: EtatDAvancement, hero: Combatant, vue: AdvancementView, career: string, level: number, alternatif?: string): Pick<CareerTarget, 'geste' | 'refus'> & { cout: number } {
  return {
    cout: validateCareerChange(hero, career, level, contexteDeChangement(hero, career, level, vue.completed, catalogueDu(s), alternatif)).cost,
    geste: { verbe: 'changerDeCarriere', args: alternatif ? [hero.id, career, level, alternatif] : [hero.id, career, level] },
    refus: refusDuChangementDeCarriere(s, hero, career, level, vue.completed, alternatif),
  };
}

/** Les autres carrières offertes à l'espèce du héros (`careersForSpecies`) et à sa faction (`carriereDeLaFaction`), d'un livre proposé (`estPropose`), rangées par Classe, au rang (`rangDEntree`) et au coût de leur premier niveau. */
export function autresCarrieres(s: EtatDAvancement, hero: Combatant, vue: AdvancementView) {
  const cat = catalogueDu(s);
  const carrieres = careersForSpecies(entreeDe('species', hero.species, cat), true, cat).filter((c) => carriereDeLaFaction(c, factionDe(hero)) && estPropose(c, cat));
  if (!vue.career) return [];
  return collectionDuCatalogue('classes', cat).flatMap((classe) => {
    const offres = carrieres.filter((c) => c.id !== vue.career && c.class.id === classe.id).map((c) => ({
      id: c.id, label: careerLabelFor({ career: c.id, appearance: hero.appearance }, cat), niveau: rangDEntree(c.id, cat), cout: vue.changeCostFor(c.id),
    }));
    return offres.length ? [{ id: classe.id, label: classe.label, offres }] : [];
  });
}

/** Les petits prodiges que les Sorts du porteur lui ouvrent, sans PX, par Domaine, et combien il en choisit ; refusés au combat. ADE3 79 l.13-15 */
export const offresDeProdige = (s: Jeu & EtatDAvancement, hero: Combatant) => prodigesAApprendre(hero, catalogueDu(s)).map(({ domaine, places, offerts }) => ({
  domaine, places,
  offres: offerts.map((p): GesteFermable & { id: string; label: PlayerText; cout: number } => ({ id: p.id, label: dataLabel(p.label), cout: 0, geste: { verbe: 'apprendreLeProdige', args: [hero.id, p.id] }, refus: refusDepensePx(s) })),
}));

/** Les sorts que les Talents du porteur lui ouvrent, chacun sous chaque Domaine où il peut le retenir (`learnableSpells`), et que
 *  son maître connaît s'il les tient de lui, y compris les gratuits ; `id`, sa clé d'achat (`cleDuSortAApprendre`). Le geste
 *  décide du refus. VDM 82 l.104 */
export function offresDeSort(s: Jeu & EtatDAvancement, hero: Combatant) {
  const cat = catalogueDu(s);
  const plusieurs = domainesPratiques(hero, cat).length > 1;
  return learnableSpells(hero, cat, maitreDuPorteur(s, hero.id)).flatMap((x) => {
    const cle = cleDuSortAApprendre(x);
    const achat = gesteDAchatDuSort(s, hero.id, cle);
    const label = refLabel('spells', { id: x.spell.id, ...(plusieurs && x.domaine ? { spec: x.domaine } : {}) }, undefined, cat);
    return achat ? [{ id: cle, sort: x.spell.id, label, cout: x.cost, ...achat }] : [];
  });
}
