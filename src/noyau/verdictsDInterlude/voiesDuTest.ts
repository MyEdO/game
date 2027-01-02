import type { NiveauDeCarriere } from '../../data/schemas/catalogue/porteurs';
import { competenceDeGain, designationsFor, parseRefKey } from '../../engine/careerSlots';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { entreeDe, regleActive } from '../../data/schemas/catalogue/catalogue';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { catalogueDu } from '../../engine/catalogueDu';
import type { SujetDuJet } from '../../data/schemas/grammaire/mecanique/valeursDOp';
import { DIFFICULTY_LADDER } from '../../engine/tests';
import { t } from '../../i18n';
import { modDeLaPiece, sourceDuHeros } from '../entreprises';
import type { EtatDeLAtelier } from '../entreprises';
import type { SourceAtteinte } from '../../engine/croissances';
import { aidantsEligibles, employesQuiAssistent, soutienDe, soutienMod, peutTenter, refusNePeutTenter } from '../../engine/skills';
import { competencesTenues } from '../../engine/competencesTenues';
import { refCouvre } from '../../data/schemas/grammaire/ref';
import type { RefusNonTentable, RaisonDuRefus } from '../../engine/raisonsDuRefus';
import type { TestDesigne, VoieDuTest } from '../../engine/skills';
import { laBeteHorsRencontre } from '../monde/spawn';
import { maxBy } from '../../engine/pick';
import { voiesDeLActivite } from '../activityIssue';
import { groupeDUnSeul, type GroupeDuTest, type LigneDuGroupe } from '../jetDeGroupe';
import { buildWeapon } from '../../engine/items/arme';
import { reparationParUnHeros } from '../../engine/repair';
import { drDesMatieres } from '../../engine/qualities/craftEconomy';
import { concoctionsDe, voiesDeGainParTalent } from '../../engine/combatFeatures/dispatch';
import type { ContexteDeTest, CharKey, Combatant, Difficulty, LigneDeDR } from '../../engine/types';
import type { ModLine } from '../../engine/combat';
import { RULE_REF } from '../../engine/ruleRefs';
import { DIFFICULTE_PAR_DEFAUT } from '../../engine/types';
import { identitesDuTalent } from '../../engine/social';
import { testsDeLActivite, travelActivitySpecs } from '../../engine/equipageDEtape';
import { specsAuTest } from '../../engine/activities';
import type { ActivityDef, VoieDActivite } from '../../engine/equipageDEtape';
import { coteDeLaPose, fabriqueDuCatalogue, difficulteDeLOuvrage, optionsRetenues, ouvrageFixeDe, ouvrageDePoseDe } from '../../engine/ouvrages';
import type { OuvrageFixe } from '../../data/schemas/grammaire/ouvrage';
import { animauxDuHeros, ciblesDeDressage } from '../dressage';
import { garanti } from '../../lib/garanti';
import { conditionsTenues } from '../soldeDuJet';
import type { EtatDInterlude } from './etat';
import type { CiblesChoisies } from './cibles';
import { ciblesDActivite, exemplaireDuGroupe } from './artefact';
import type { CompositionDActivite } from './composition';
import { activiteDeLEdition } from './accueil';
import { chantierVise, optionsDuChantier, voieALAtelier } from './ouvrages';
import type { Chantier } from './ouvrages';
import { metierDeLaPose, metierDeLOuvrage, modDuSupportVoisin, concoctionEnCours } from './metier';
import { voiesDuBrassage } from './brassage';
import { brasse } from '../../engine/brassage';
import { contexteDuTravail } from './ouverture';
import { herosDe } from './etat';
import { ligneDeLaPeriode } from './periode';
import { dataLabel } from '../../data/schemas/dataLabel';
import { joue, prendLesRevenus, testAComposer } from '../../engine/effetsDActivite';
import { attackTestOf } from '../../engine/modeDeCombat';
import { voiesDuTestDeFlux } from '../../engine/voiesDuTest';

/** L'Activité `def` lit-elle une cible (objet, sort, Trait psychologique, Source de revenu sans Compétence de gain de carrière) absente d'`opts` ? */
export function cibleAChoisir(s: EtatDInterlude, h: Combatant, def: ActivityDef, opts: CiblesChoisies): boolean {
  const { armes, artefacts, armures, sorts, traitsPsy, aEcouler } = ciblesDActivite(s, h, def);
  return (joue('dresserLaBete')(def) && opts.animalUid === undefined)
    || ((armes.length > 0 || artefacts.length > 0 || aEcouler.length > 0 || armures.length > 0) && opts.itemUid === undefined)
    || (sorts.length > 0 && opts.spellId === undefined)
    || (traitsPsy.length > 0 && opts.traitPsy === undefined)
    || (prendLesRevenus(def) && opts.sourceId === undefined && opts.identite === undefined && !voiesDeGain(h, catalogueDu(s)).length);
}

/** Les voies du Test de gain du héros : la Compétence de gain de sa carrière (`competenceDeGain`) que désigne son
 *  emplacement, chaque option d'un « A ou B », et, pour un joker non désigné, chaque Spécialisation que le héros en porte
 *  (sinon la Compétence nue). Une carrière sans Compétence de gain n'en a aucune. LDB 07 l.82 ; LDB 08 l.110 ;
 *  CRB 048 l.143 */
export function voiesDeGain(h: Combatant, cat: Catalogue = catalogueDuProcessus()): TestDesigne[] {
  const slot = competenceDeGain(h, cat);
  if (!slot || !h.career) return [];
  const designee = designationsFor(h, h.career, cat)[slot.key];
  if (designee) {
    const { id, spec } = parseRefKey(designee);
    return [{ skill: { id, ...(spec ? { spec } : {}) } }];
  }
  return slot.options.flatMap((o): TestDesigne[] => {
    if (!o.optionId) return [];
    if (!o.wildcard) return [{ skill: { id: o.optionId, ...(o.spec ? { spec: o.spec } : {}) } }];
    return voiesDuJoker(h, o.optionId, o.specOptions);
  });
}

/** Les voies du Test de gain de `h` sous l'identité `niveau` : jouer la comédie, ou la Compétence de gain de la Carrière
 *  d'emprunt, à Difficulté Intermédiaire. CRB 021 l.576 */
const voiesSousLIdentite = (h: Combatant, niveau: Pick<NiveauDeCarriere, 'carriere'>, cat: Catalogue): VoieDActivite[] =>
  [{ skill: { id: 'divertissement', spec: 'interpretation' } }, ...voiesDeGain({ ...h, career: niveau.carriere.id }, cat)].map((test) => ({ test, difficulty: 'intermediaire' }));

/** Les Talents auxquels `h` peut recourir pour l'Activité `def` aux cibles qu'il compose : ses Revenus par une autre Compétence
 *  (`voiesDeGainParTalent`), ou l'ouvrage à engager sans atelier (`concoctionsDe`). CRB 021 l.149, l.236, l.576 ; VDM 75 l.312 */
export function talentsAuRecours(s: EtatDInterlude, h: Combatant, def: ActivityDef, { cibles }: Pick<CompositionDActivite, 'cibles'>): string[] {
  const cat = catalogueDu(s);
  if (def.id === activiteDeLEdition(h, 'revenus', cat).id) return voiesDeGainParTalent(h, cat).map((v) => v.talent);
  return (fabriqueDuCatalogue(def) || brasse(def)) && !chantierVise(s, h, def, cibles) ? concoctionsDe(h, cat).map((x) => x.talent) : [];
}

/** La Carrière dont `h` tire ses Revenus : celle de l'identité d'emprunt `identite`, sinon la sienne. CRB 021 l.576 */
export const carriereDesRevenus = (h: Pick<Combatant, 'career'>, identite: string | undefined, cat: Catalogue): string | undefined =>
  (identite === undefined ? h.career : garanti(entreeDe('careerLevels', identite, cat)?.carriere, identite, 'Carrière d’emprunt').id);

/** Le contexte du Test de gain de la Carrière `careerId`. CRB 021 l.460 */
const contexteDuGain = (careerId: string | undefined, cat: Catalogue): { contexte?: ContexteDeTest } =>
  (entreeDe('careers', careerId, cat)?.mendicite ? { contexte: 'mendicite' } : {});

/** Les voies d'un joker de la Compétence `id` : chaque Spécialisation que `h` en porte, parmi `specOptions` quand il en
 *  déclare, sinon la Compétence nue. LDB 08 l.110 ; ADE3 06 l.40 */
function voiesDuJoker(h: Combatant, id: string, specOptions?: readonly string[]): TestDesigne[] {
  const portees = h.skills.filter((k) => k.id === id && k.spec && (!specOptions || specOptions.includes(k.spec)));
  return portees.length ? portees.map((k) => ({ skill: { id: k.id, spec: k.spec } })) : [{ skill: { id } }];
}

/** Les voies du Test de gain de `h` par une Source de revenu aux `tests` : chacun, une Compétence sans Spécialisation
 *  déployée en joker (`voiesDuJoker`), et, sous la règle `source-competence-de-carriere`, ses voies de gain de carrière
 *  (`voiesDeGain`). ADE3 06 l.40 */
export function voiesDeLaSource(h: Combatant, source: Pick<SourceAtteinte, 'tests'>, cat: Catalogue): TestDesigne[] {
  const siennes = source.tests.flatMap((test): TestDesigne[] => {
    if (!test.skill) return test.characteristic ? [{ characteristic: test.characteristic }] : [];
    return test.skill.spec ? [{ skill: { id: test.skill.id, spec: test.skill.spec } }] : voiesDuJoker(h, test.skill.id);
  });
  return regleActive('source-competence-de-carriere', cat) ? [...siennes, ...voiesDeGain(h, cat)] : siennes;
}

/** Le Test de gain de `h` : l'Activité Revenus de son édition (`activiteDeLEdition`), ses voies de gain, celles de la
 *  Source de revenu `source` quand il la prend (`voiesDeLaSource`), sinon de sa carrière (`voiesDeGain`),
 *  la Difficulté de son Test, et leurs modificateurs : par une Source, le sien (`mod`), lié
 *  à la rangée qui l'a posé, et celui de la pièce qui la sert (`modDeLaPiece`), communs ; celui de l'atelier de l'Entreprise, à chaque voie (`voieALAtelier`) ;
 *  `undefined` sans voie. SEUL déploiement des voies d'une Source, pour les Revenus et le travail. LDB 08 l.110 ;
 *  CRB 048 l.143 ; ADE3 06 l.40 ; ADE3 09 l.67 ; ADE3 11 l.19 */
export function testDeGain(s: EtatDeLAtelier, h: Combatant, source?: Pick<SourceAtteinte, 'tests' | 'mod' | 'exige'>): { revenus: ActivityDef; voies: VoieDActivite[]; difficulty: Difficulty; mods: ModLine[]; contexte?: ContexteDeTest } | undefined {
  const cat = catalogueDu(s);
  const revenus = activiteDeLEdition(h, 'revenus', cat);
  const voies: VoieDActivite[] = source ? voiesDeLaSource(h, source, cat).map((test) => voieALAtelier(s, h, test)) : voiesDeGain(h, cat).map((test) => ({ test }));
  const mod: ModLine | undefined = source?.mod && { label: t('entreprise.modDeGain'), value: source.mod.mod, famille: 'jet', ref: { category: 'effectTableRows', id: source.mod.rangee } };
  const piece = source && modDeLaPiece(s, h.id, source);
  // lecture déclarée : la Difficulté que la donnée écrit, offerte au choix avant la décision du Test
  return voies.length ? { revenus, voies, difficulty: garanti(testAComposer(revenus), revenus.id, 'Test des Revenus').difficulty ?? DIFFICULTE_PAR_DEFAUT, mods: [...(mod ? [mod] : []), ...(piece ? [piece] : [])], ...(source ? {} : contexteDuGain(h.career, cat)) } : undefined;
}

/** Pré-jet d'une séance d'ouvrage : le Test que son héros jette seul, ses voies et ce qu'elles partagent (`monoStep`), ou le refus
 *  d'un héros qui n'en tente aucune. */
export type PreJetDeLOuvrage =
  | { refus: RefusNonTentable }
  | { groupe: GroupeDuTest; test: VoieDuTest[]; difficulty: Difficulty; ligne: Omit<LigneDuGroupe, 'difficulty'> };

/** Les voies du Test de gain de `h` par son Talent `parTalent` (`voiesDeGainParTalent`), à la Difficulté `difficulty`
 *  (absente : celle de l'Activité) ; `undefined` sans lui. CRB 021 l.236, l.576 */
const voiesParTalent = (h: Combatant, parTalent: string | undefined, difficulty: Difficulty | undefined, cat: Catalogue): VoieDActivite[] | undefined =>
  voiesDeGainParTalent(h, cat).find((v) => v.talent === parTalent)?.competences.map((id) => ({ test: { skill: { id } }, ...(difficulty ? { difficulty } : {}) }));

/** `h` peut-il tenter le Test de l'équipe (`equipe.voie`) de l'ouvrage poursuivi : le seul qui le tient, ou, tant que nul du groupe ne le
 *  tient, un héros à côté d'un autre ? LSS 42 l.17 */
const tientLeTestDeLEquipe = (s: Pick<EtatDInterlude, 'party'>, h: Combatant, chantier: Chantier | undefined): boolean =>
  chantier !== undefined && (!s.party.some(({ id }) => id === chantier.ouvrage.specialiste) ? (chantier.ouvrage.equipiers ?? []).some((id) => id !== h.id) : chantier.ouvrage.specialiste === h.id);

/** La Difficulté qu'impose au Test de `h` l'ouvrage à DR fixe `o` de `def`, engagé (`chantier`) ou que compose sa période
 *  (`difficulteDeLOuvrage`). VDM 21 l.42-58, l.113-166 */
function difficulteDuTravail(s: EtatDInterlude, h: Combatant, def: ActivityDef, o: OuvrageFixe, chantier: Chantier | undefined): Difficulty | undefined {
  if (chantier) return difficulteDeLOuvrage(o, optionsRetenues(o, chantier.ouvrage), chantier.ouvrage.aPreparer === true);
  const c = s.interlude?.perHero[h.id]?.composition;
  return difficulteDeLOuvrage(o, optionsDuChantier(s, h, o, c?.activite === def.id ? c : {}).flatMap(({ valeurs }) => valeurs), o.prealable !== undefined);
}

/** Les DR nommés que l'objet `objet` ajoute aux Tests de son ouvrage : son Plan et ses matières. CRB 048 l.165-169 ; HEPG 09 l.184 */
const drDeLObjet = (objet: Chantier['ouvrage']['objet'], cat: Catalogue): LigneDeDR[] =>
  (objet ? [...(objet.drDuPlan ? [{ label: t('ligne.planDeLOuvrage'), dr: objet.drDuPlan, famille: 'jet' as const, ref: RULE_REF['plan-de-l-invention'] }] : []), ...drDesMatieres(objet.atouts, cat)] : []);

/** Voies du Test de l'ouvrage que `h` engage ou poursuit (`chantier`) par `def` : du Métier dont il a l'outillage
 *  (`metierDeLOuvrage`), à la Difficulté de l'objet qu'il fait ou de la Qualité qu'il pose (`coteDeLaPose`), sinon celles de l'Activité et de son
 *  équipe, à celle du travail (`difficulteDuTravail`) ; d'un brassage, les siennes (`voiesDuBrassage`) ; `undefined` sans objet en cours ou sans Métier.
 *  LDB 23 l.74-93 ; LSS 42 l.17, l.50, l.97-104 ; DPG 33 l.7, l.33 */
function voiesDeLOuvrage(s: EtatDInterlude, h: Combatant, def: ActivityDef, chantier: Chantier | undefined): { voies?: VoieDActivite[]; mods?: ModLine[]; surLeDR?: LigneDeDR[] } | undefined {
  if (brasse(def)) {
    const c = s.interlude?.perHero[h.id]?.composition;
    return voiesDuBrassage(s, h, def, chantier, c?.activite === def.id ? c : { cibles: {} });
  }
  const fixe = ouvrageFixeDe(def);
  const { objet, pose } = chantier?.ouvrage ?? {};
  const travail = ouvrageDePoseDe(def);
  if (travail) {
    const support = pose && exemplaireDuGroupe(s, pose.objet.uid);
    const lu = support && metierDeLaPose(s, h, def, support);
    const cat = catalogueDu(s);
    return support && lu && !('refus' in lu) ? { voies: lu.voies.map((voie) => ({ ...voie, difficulty: coteDeLaPose(travail, pose.id, support, cat).difficulty })), mods: modDuSupportVoisin(pose, cat) } : undefined;
  }
  if (!fixe && !objet) return undefined;
  if (!fixe || fixe.outillage) {
    const lu = metierDeLOuvrage(s, h, def, objet?.id, concoctionEnCours(s, h, def.id, objet));
    const difficulty = objet?.difficulty ?? (fixe && difficulteDuTravail(s, h, def, fixe, chantier));
    return 'refus' in lu ? undefined : { voies: lu.voies.map((voie) => ({ ...voie, difficulty })), surLeDR: drDeLObjet(objet, catalogueDu(s)) };
  }
  const difficulty = difficulteDuTravail(s, h, def, fixe, chantier);
  const voie = tientLeTestDeLEquipe(s, h, chantier) ? fixe.equipe?.voie : undefined;
  return { voies: [...testsDeLActivite(def).map((test) => ({ test, difficulty })), ...(voie ? [{ test: { skill: voie.skill }, difficulty: voie.difficulty }] : [])] };
}

/** Les voies d'un Test que la composition nomme (`aComposer`), leurs modificateurs communs et leur contexte. */
export interface VoiesComposees { voies: Pick<VoieDActivite, 'test' | 'difficulty'>[]; mods?: ModLine[]; contexte?: ContexteDeTest }

/** Les voies que nomment les cibles `cibles` pour le Test à composer de `def` pris par `h` : aucune voie, il se réussit d'office
 *  (`dOffice`) ; `undefined` sans Test à composer, ou quand la cible ou la Compétence qu'il lit manque. LDB 08 l.110 ;
 *  LDB 23 l.64-100, l.128, l.218-232 ; ACE 93 l.21 ; ADE3 24 l.26-30 ; ADE3 70 l.5 */
export function voiesDuTest(s: EtatDInterlude, h: Combatant, def: ActivityDef, cibles: CiblesChoisies): VoiesComposees | undefined {
  const cat = catalogueDu(s);
  const test = testAComposer(def);
  switch (test?.aComposer) {
    case undefined: return undefined;
    case 'dressage': {
      const animal = ciblesDeDressage(s, h, def).find((x) => x.bete.uid === cibles.animalUid);
      if (!animal) return undefined;
      const { bete, spec } = animal;
      // ADE3 70 l.5
      const sauvage = animal.disciplines.some((d) => d.id === animal.voie?.discipline.id) ? animal.voie : undefined;
      const duGroupe = cibles.disciplineId === undefined || cibles.disciplineId === sauvage?.discipline.id ? sauvage : undefined;
      if (animal.dOffice && sauvage && cibles.disciplineId === sauvage.discipline.id) return { voies: [] };
      // DSLF 126 l.45 ; DSLF 127 l.33
      // lecture déclarée : à défaut de discipline chiffrée, la Difficulté que la donnée écrit
      const apprentissage = animal.disciplines.find((d) => d.id === cibles.disciplineId)?.disciplineDeChasse?.difficulty ?? test?.difficulty ?? DIFFICULTE_PAR_DEFAUT;
      const difficulty = sauvage && !bete.jeune ? maxBy([apprentissage, sauvage.mature], (d) => DIFFICULTY_LADDER.indexOf(d))?.item : apprentissage;
      return { voies: [
        ...(spec === undefined ? [] : [{ test: { skill: { id: 'dressage', spec } }, difficulty }]),
        ...(duGroupe ? [{ test: { skill: duGroupe.skill }, difficulty }] : []),
      ] };
    }
    case 'gain': {
      if (cibles.identite !== undefined) {
        const niveau = identitesDuTalent(h, cat, true).find((n) => n.id === cibles.identite);
        return niveau && { voies: voiesParTalent(h, cibles.parTalent, 'intermediaire', cat) ?? voiesSousLIdentite(h, niveau, cat), ...contexteDuGain(niveau.carriere.id, cat) };
      }
      if (cibles.sourceId === undefined) {
        const siennes = voiesDeGain(h, cat).map((voie) => ({ test: voie }));
        return { voies: (siennes.length ? voiesParTalent(h, cibles.parTalent, undefined, cat) : undefined) ?? siennes, ...contexteDuGain(h.career, cat) };
      }
      const source = sourceDuHeros(s, h.id, cibles.sourceId);
      const gain = source && testDeGain(s, h, source);
      return gain && { voies: gain.voies, mods: gain.mods };
    }
    case 'talent': {
      const cle = cibles.talentId;
      const talent = cle === undefined ? undefined : entreeDe('talents', parseRefKey(cle).id, cat);
      if (cle === undefined || !talent) return undefined;
      const tMax = talent.max;
      const termes: { bonusOf: CharKey }[] = !tMax || typeof tMax !== 'object' ? [] : 'bonusOf' in tMax ? [tMax] : tMax.sum ?? [];
      const tentatives = h.echecsDApprentissage?.[cle] ?? 0;
      return {
        voies: (termes.length ? termes : [{ bonusOf: 'intelligence' as const }]).map(({ bonusOf }) => ({ test: { characteristic: bonusOf } })),
        ...(tentatives ? { mods: [{ label: t('if.acharnement'), value: bonusDesEchecs(tentatives), famille: 'jet', ref: RULE_REF['apprentissage-particulier'] }] } : {}),
      };
    }
    case 'arme': {
      const item = ciblesDActivite(s, h, def).armes.find((i) => i.uid === cibles.itemUid);
      if (!item) return undefined;
      const kind = item.kind === 'distance' ? ('distance' as const) : ('melee' as const);
      return { voies: [{ test: attackTestOf(h, buildWeapon({ label: item.label, type: kind, damage: item.damage ?? { plusBF: true, flat: 0 }, subType: item.subType, uid: item.uid }), kind, { cat }) }] };
    }
    case 'reparation': {
      const travail = ciblesDActivite(s, h, def).armures.find((x) => x.cle === cibles.itemUid);
      const reparation = travail && reparationParUnHeros(travail.item, cat, travail.pour);
      return reparation ? { voies: [{ test: { skill: reparation.metier } }], ...contexteDuTravail(travail) } : undefined;
    }
    case 'savoirs': {
      const savoirs = competencesTenues(h).filter((k) => refCouvre({ id: 'savoir' }, k) && k.advances > 0);
      return {
        voies: savoirs.length
          ? savoirs.map((k) => ({ test: { skill: { id: k.id, ...(k.spec ? { spec: k.spec } : {}) } } }))
          : voiesDuTestDeFlux(test).flatMap(({ characteristic, difficulty }) => (characteristic ? [{ test: { characteristic }, difficulty }] : [])),
      };
    }
  }
}

/** Refus du Test à composer de `def` sous les cibles `cibles` : aucune voie, ou aucune que `h` puisse tenter ; `null` sans Test
 *  à composer. LDB 09 l.30 */
export function refusDesVoies(s: EtatDInterlude, h: Combatant, def: ActivityDef, cibles: CiblesChoisies): RaisonDuRefus | null {
  if (!testAComposer(def)) return null;
  const lues = voiesDuTest(s, h, def, cibles);
  if (!lues) return { motif: 'activiteSansVoie', activite: dataLabel(def.label) };
  const [premiere] = lues.voies;
  if (!premiere || lues.voies.some(({ test }) => peutTenter(h, { ...test, contexte: lues.contexte }, catalogueDu(s)))) return null;
  return refusNePeutTenter(h, premiere.test, catalogueDu(s));
}

/** Le bonus au Test d'apprentissage d'un Talent après `echecs` tentatives ratées. LDB 23 l.70 */
export const bonusDesEchecs = (echecs: number): number => 10 * echecs;

/** La ligne du Soutien que ses familiers et les employés de son Entreprise donnent au héros `h` sur le Test `test` d'une
 *  Activité ; aucune sans aidant. PUR. LDB 12 l.195 ; VDM 83 l.169 ; ADE3 11 l.21 */
export function soutienDInterlude(s: EtatDInterlude, h: Combatant, test: SujetDuJet): ModLine[] {
  const cat = catalogueDu(s);
  const familiers = animauxDuHeros(s, h, { auFamilier: true }).map((p) => laBeteHorsRencontre(p, cat));
  const aidants = [...aidantsEligibles(familiers, h, test, undefined, cat).map((c) => c.id), ...employesQuiAssistent(h, test)];
  return [soutienMod(soutienDe(h, test, aidants, cat), cat) ?? []].flat();
}

/** PRÉ-JET d'une séance de l'ouvrage que `def` engage ou poursuit : les voies que son héros peut tenter, chacune à sa Difficulté et ses
 *  modificateurs, par la spec UNIQUE des Activités (`travelActivitySpecs`), que le geste (`ouvrirLeTestDeLOuvrage`) pose en étape.
 *  LDB 12 l.195. `undefined` = rien à jeter (ouvrage absent). */
export function preJetDeLOuvrage(s: EtatDInterlude, heroId: string, def: ActivityDef, cibles: CiblesChoisies = {}): PreJetDeLOuvrage | undefined {
  const h = herosDe(s, heroId);
  const voies = h ? voiesDeLOuvrage(s, h, def, chantierVise(s, h, def, cibles)) : undefined;
  const cat = catalogueDu(s);
  if (!h || !voies) return undefined;
  const { surLaCible, surLeDR } = ligneDeLaPeriode(s, heroId, def.id);
  const [spec, ...autres] = travelActivitySpecs(h, def, { ...voies, mods: (test) => [...(voies.mods ?? []), ...surLaCible, ...soutienDInterlude(s, h, test)] }, cat);
  if (!spec || spec.target === null) return undefined;
  if (spec.refus) return { refus: spec.refus };
  const duDR = [...surLeDR, ...(voies.surLeDR ?? [])];
  return {
    groupe: groupeDUnSeul(h), test: voiesDeLActivite(specsAuTest([spec, ...autres])), difficulty: spec.difficulty,
    ligne: { surLeDR: () => duDR, whenHolds: conditionsTenues(s) },
  };
}
