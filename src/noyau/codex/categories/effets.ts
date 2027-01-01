/** Les catégories du Codex : les effets : États, Blessures critiques, maladies et mutations. */

import { type Catalogue, type EntreeDuDataset, coeurDeLaPartie, collectionDuCatalogue } from '../../../data/schemas/catalogue/catalogue';
import {
  type CodexCategorySpec,
  type FicheDeSpec,
  type CodexRow,
  type CodexSection,
  ETATS_DU_CODEX,
  depuisEnveloppe,
  epreuveDite,
  fact,
  facts,
  idRefRow,
  join,
  priceLabel,
  regleChips,
  reverseSections,
  sectionDesReparations,
  sections,
  sectionsDuCoup,
  sectionsDuCoupA,
  traitItem,
  valeurDeCharge,
  valeurFR,
} from '../fiche';
import {
  ouListe,
  qualityRefLabel,
  refLabel as refLabelAuCatalogue,
  testSkillLabel as testSkillLabelAuCatalogue,
} from '../../../data/schemas/catalogue/libelles';
import { easeDifficulty } from '../../../engine/tests';
import { DIFFICULTE_PAR_DEFAUT, libelleDeDifficulte } from '../../../engine/types';
import { t as tr } from '../../../i18n';
import { libelleDeValeur } from '../../../data/schemas/grammaire/meta';
import { coteDeCoqueSchema, departDuFeuSchema } from '../../../data/schemas/grammaire/localisation';
import { avecSigne } from '../../../lib/avecSigne';
import { formatDice, formatEffetSigne } from '../../../engine/dice';
import { type DeDeTable, bandeAuDe, deDeLaTableTiree, facesDuDe, fourchette, tableOuverte } from '../../../engine/tables';
import { groupeDeRemedeDe } from '../../../engine/remedesDuCommerce';
import { palierDuCoupSchema, surLAttaqueSchema } from '../../../data/schemas/grammaire/manoeuvreDuCoup';
import { libelleDuChamp } from '../editFields';
import { type Flow, type FlowTestNode, spellOps, walkFlow } from '../../../engine/flowCore';
import { bandeDeLaRangee, facesDeLaTable, opRows, tableRows } from '../opRows';
import { sequelleDeMonteSchema } from '../../../data/schemas/grammaire/tablesDeVoyage';
import type { MountIncidentEffects } from '../../../engine/travelTables';
import { allureLabel } from '../../../engine/mountTravel';
import { humanizeCondition } from '../mots/conditions';
import { humanizeOp } from '../humanize';
import { type CritTableKey, type JeuDeCritique, critiqueDie } from '../../../data/schemas/catalogue/criticals';
import { effectsSection, passiveSection, spellFlowSection } from '../describe';
import { sectionsDesFlows } from '../flowsDesChamps';
import { file as fichierEtats } from '../../../data/schemas/defs/combat/etats';
import { file as fichierCritiques } from '../../../data/schemas/defs/combat/criticals';
import { file as fichierMaladies } from '../../../data/schemas/defs/sante/maladies';
import { file as fichierSymptomes } from '../../../data/schemas/defs/sante/symptoms';
import type { CleCodex } from '../../../data/schemas/_cles-de-dataset.generated';
import { type ShipCritEntry, rangeesDeCritiqueDeCoque } from '../../../data/schemas/catalogue/shipCriticals';
import { garanti } from '../../../lib/garanti';
import type { BibliothequeDuCodex } from '../relations';
import { libelleDePeriode } from '../triggerLabels';
import { caractereDeChefSchema, constatDeJaugeSchema } from '../../../data/schemas/grammaire/jauge';
import { conduiteDeChefSchema } from '../../../data/schemas/grammaire/palierDeJauge';
import { formatDiseaseTime, sujetDeContraction, TEST_RESISTANCE } from '../../../engine/disease';
import { HEAL_SKILL } from '../../../engine/healing';
import { attackKindSchema, organeSchema, symptomSeveritySchema } from '../../../data/schemas/grammaire/valeurs/enums';
import { dureeEnJours } from '../../../engine/clock';
import { file as fichierMutations } from '../../../data/schemas/defs/sante/mutations';
import { rangeesNommees } from '../../../data/schemas/catalogue/effectTables';
import { metaPourFichier, noeudDuChamp } from '../../../data/schemas/validate';
import { file as fichierManoeuvres } from '../../../data/schemas/defs/creatures/maneuvers';
import { porteurDeLaManoeuvre } from '../../../data/schemas/catalogue/references';
import { libelleDElan } from '../../../engine/elan';
import { formatManeuverMeasure } from '../maneuverMeasure';
import { damageString } from '../../../engine/items/arme';
import { file as fichierDoctrines } from '../../../data/schemas/defs/combat/doctrines';
import type { ZodRecord } from 'zod';
import { file as fichierTablesDeCoque } from '../../../data/schemas/defs/mer/tables-de-coque';
import { rigSchema } from '../../../data/schemas/defs/voyage/vehicles';
import { file as fichierActions } from '../../../data/schemas/defs/combat/actions';
import { placeSurLaStructureSchema } from '../../../data/schemas/grammaire/coupAuxOccupants';
import * as critiquesDeStructure from '../../../data/schemas/defs/combat/structure-criticals';
import { deDeTirageDe } from '../../../data/schemas/rangees';
import { file as fichierIncidentsDeSalve } from '../../../data/schemas/defs/combat/artillery-misfire';
import { artilleryMisfireDie } from '../../../data/schemas/catalogue/artilleryMisfire';


/** Le feu d'une coque (`tables-de-coque.json › feu`) : ce qui ne brûle pas, ce qui l'éteint sans matériel, puis, foyer par
 *  foyer, quand il prend, où il se répand et ce qu'il gâte. MDG 68 l.22-37 ; EER 014 l.68-105 */
function sectionDuFeu(feu: EntreeDuDataset<'tablesDeCoque'>['feu'], lieu: (ref: { id: string }) => string, cat: Catalogue): CodexSection | undefined {
  if (!feu) return undefined;
  const test = (jet: NonNullable<typeof feu.aMainsNues>) => join(testSkillLabelAuCatalogue(jet, cat), jet.difficulty && libelleDeDifficulte(jet.difficulty, coeurDeLaPartie(cat))) ?? '';
  return {
    title: tr('codex.feu.titre'), layout: 'list',
    rows: [
      { t: 'kv', k: tr('codex.feu.ignifuges'), v: feu.ignifuges.map(lieu).join(' · ') },
      ...(feu.aMainsNues ? [{ t: 'kv', k: tr('codex.feu.sansMateriel'), v: test(feu.aMainsNues) } as CodexRow] : []),
      ...(feu.foyers ?? []).map((f) => ({
        t: 'kv', k: lieu(f.localisation), v: [
          f.prendSi && tr('codex.feu.prendSi', { condition: libelleDeValeur(departDuFeuSchema, f.prendSi) }),
          f.acces && tr('codex.feu.acces', { test: test(f.acces) }),
          f.auDe && tr('codex.feu.auDe', { mod: avecSigne(f.auDe) }),
          f.gagne && (f.gagne.pions ? tr('codex.feu.gagneEtats', { lieu: lieu(f.gagne.localisation), n: f.gagne.pions }) : tr('codex.feu.gagne', { lieu: lieu(f.gagne.localisation) })),
          f.gate && tr('codex.feu.gate', { enc: typeof f.gate.parPion === 'number' ? f.gate.parPion : formatDice(f.gate.parPion.dice) }),
        ].filter(Boolean).join(' · '),
      } as CodexRow)),
    ],
  };
}

/** Le souffle d'une Explosion à bord (`tables-de-coque.json › souffle`) : qui elle prend, et de quoi l'éviter selon son
 *  Indice. EER 014 l.85-93 */
function sectionDuSouffle(souffle: EntreeDuDataset<'tablesDeCoque'>['souffle'], lieu: (ref: { id: string }) => string, cat: Catalogue): CodexSection | undefined {
  if (!souffle) return undefined;
  const test = testSkillLabelAuCatalogue(souffle.test, cat) ?? '';
  return {
    title: tr('codex.souffle.titre'), layout: 'list',
    rows: [
      { t: 'kv', k: tr('codex.souffle.exposes', { lieu: lieu(souffle.localisation) }), v: refLabelAuCatalogue('stations', souffle.station, undefined, cat) },
      ...souffle.bandes.map(({ min, max, difficulty }) => (
        { t: 'kv', k: tr('codex.souffle.test', { test, indice: fourchette(min, max) }), v: libelleDeDifficulte(difficulty, coeurDeLaPartie(cat)) } as CodexRow)),
    ],
  };
}

/** Les remèdes d'un symptôme et leurs ingrédients (`groupeDeRemedeDe`) : le prix de chacun et la Difficulté du Test qui l'emploie.
 *  CRB 031 l.58-64 ; CRB 039 l.211-215 ; CRB 097 l.15-17 */
const remedeDuSymptomeSection = (symptomId: string, cat: Catalogue): CodexSection | null => {
  const g = groupeDeRemedeDe(symptomId, cat);
  return g ? {
    title: tr('codex.fiche.groupeDeRemedes'), layout: 'list',
    rows: g.objets.map((o): CodexRow => ({ t: 'kv', k: refLabelAuCatalogue('trappings', o, undefined, cat), v: join(priceLabel(o.price) ?? undefined, libelleDeDifficulte(o.difficulty, coeurDeLaPartie(cat))) ?? '' })),
  } : null;
};

/** Ce qu'une manœuvre déclarée fait à l'attaque : ce qui l'ouvre, ce qu'elle ôte à la défense et ses paliers de DR. AA 85 l.7-30 */
function sectionDuCoupDeclare(coup: EntreeDuDataset<'maneuvers'>['surLAttaque'], title: string, cat: Catalogue) {
  if (!coup) return null;
  const nom = (cle: string, noeud: unknown = surLAttaqueSchema) => libelleDuChamp(cle, { noeud, niveau: 'profondeur' }, cat);
  const gains = (p: NonNullable<typeof coup.paliers>[number]): string => [
    p.localisationAuChoix && nom('localisationAuChoix', palierDuCoupSchema), p.coupCritique && nom('coupCritique', palierDuCoupSchema),
    p.atout && qualityRefLabel(p.atout, cat),
    p.atoutSiDejaPorte && tr('codex.fiche.siDejaPorte', { gain: qualityRefLabel(p.atoutSiDejaPorte, cat) }),
    p.degatsSiDejaPorte !== undefined && tr('codex.fiche.siDejaPorte', { gain: tr('codex.fiche.degatsEnPlus', { n: avecSigne(p.degatsSiDejaPorte) }) }),
  ].filter(Boolean).join(', ');
  return { title, layout: 'list' as const, rows: [
    { t: 'kv' as const, k: nom('apres'), v: libelleDeValeur(surLAttaqueSchema.shape.apres, coup.apres) },
    ...(coup.acquisAdversesSuspendus ? [{ t: 'kv' as const, k: nom('acquisAdversesSuspendus'), v: tr('codex.fiche.niTalentNiAugmentation') }] : []),
    ...(coup.paliers ?? []).map((p) => ({ t: 'kv' as const, k: tr('codex.fiche.drAtteint', { dr: avecSigne(p.dr) }), v: gains(p) })),
  ] };
}

function noeudsDeTest(flow: Flow | undefined): FlowTestNode[] {
  const tests: FlowTestNode[] = [];
  if (flow) walkFlow(flow, (noeud) => {
    if (noeud.kind === 'test') tests.push(noeud);
  });
  return tests;
}

/** Les conséquences immédiates d'une branche, avec ses conditions et ses Tests suivants. */
function lignesDeConsequences(flow: Flow, afficherSuite: boolean, cat: Catalogue): CodexRow[] {
  const rows: CodexRow[] = [];
  walkFlow(flow, (noeud) => {
    switch (noeud.kind) {
      case 'sequence': return;
      case 'effet':
        rows.push(...opRows(noeud.effet.ops, undefined, cat));
        return;
      case 'si': {
        const alors = lignesDeConsequences(noeud.alors, afficherSuite, cat);
        const sinon = noeud.sinon ? lignesDeConsequences(noeud.sinon, afficherSuite, cat) : [];
        if (alors.length) rows.push({ t: 'sub', label: tr('codex.describe.si', { v: humanizeCondition(noeud.condition, ETATS_DU_CODEX, false, cat) }) }, ...alors);
        if (sinon.length) rows.push({ t: 'sub', label: tr('codex.describe.sinon') }, ...sinon);
        return 'ignorer';
      }
      case 'test':
        if (afficherSuite) rows.push({ t: 'text', text: tr('codex.fiche.suiteDuJet', { v: libelleDeJet(noeud, cat) }) });
        return 'ignorer';
      case 'choix':
      case 'repartition':
        return 'ignorer';
      case 'pourChaque':
      case 'quantite':
      case 'repeter':
        return;
    }
  });
  return rows;
}

function consequencesDeCritique(flow: Flow | undefined, title: string, afficherSuite: boolean, cat: Catalogue): CodexSection | null {
  const rows = flow ? lignesDeConsequences(flow, afficherSuite, cat) : [];
  return rows.length ? { title, layout: 'list', rows } : null;
}

function libelleDeJet({ test }: FlowTestNode, cat: Catalogue): string {
  const sujet = testSkillLabelAuCatalogue(test, cat) ?? tr('codex.fiche.jet');
  // lecture déclarée : la fiche décrit le Test tel que la donnée l'authore
  const jet = `${sujet} ${libelleDeDifficulte(test.difficulty ?? DIFFICULTE_PAR_DEFAUT, coeurDeLaPartie(cat))}`;
  return test.label ? tr('codex.fiche.jetAvecRole', { role: test.label, jet }) : jet;
}

/** LDB 18 l.53 ; AA 45 l.11, l.19, AA 46 l.13. */
function critEntryItem(e: EntreeDuDataset<'criticalsTete'>, de: DeDeTable, jeu: JeuDeCritique, cat: Catalogue): FicheDeSpec {
  const jet = e.test;
  const amputation = e.amputation?.flow;
  const jetsAmp = noeudsDeTest(amputation);
  return depuisEnveloppe(e, {
    sub: bandeAuDe(de, e.min, e.max),
    meta: facts(
      e.lethal ? fact(tr('codex.fiche.letal'), tr('codex.fiche.oui')) : null,
      jeu !== 'crb' && !e.lethal && !(e.ops ?? []).some((o) => o.op === 'wounds') ? fact(tr('codex.fiche.type'), tr('codex.fiche.trivialeT')) : null,
      jet ? fact(tr('codex.fiche.jet'), libelleDeJet(jet, cat)) : null,
      jetsAmp.length ? fact(jetsAmp.length > 1 ? tr('codex.fiche.jetsDAmputation') : tr('codex.fiche.jetDAmputation'), jetsAmp.map((noeud) => libelleDeJet(noeud, cat)).join(' puis ')) : null,
      e.amputation?.timing === 'postEncounter' ? fact(tr('codex.fiche.quand'), tr('codex.fiche.uneFoisLaRencontreTerminee')) : null,
    ),
    sections: () => sections(
      passiveSection(e.ops, tr('codex.fiche.effetImmediat'), cat),
      consequencesDeCritique(jet?.echec, tr('codex.fiche.siLeJetEchoue'), false, cat),
      consequencesDeCritique(jet?.reussite, tr('codex.fiche.siLeJetReussit'), false, cat),
      consequencesDeCritique(amputation, tr('codex.fiche.amputationQuoiQueDonneLeJet'), false, cat),
      ...jetsAmp.flatMap((noeud) => {
        const v = libelleDeJet(noeud, cat);
        return [
          consequencesDeCritique(noeud.echec, tr('codex.fiche.siLeJetEchoue2', { v }), true, cat),
          consequencesDeCritique(noeud.reussite, tr('codex.fiche.siLeJetReussit2', { v }), true, cat),
        ];
      }),
      ...sectionsDesFlows(fichierCritiques, e, ['escalation'], cat, ['entries']),
      e.traumas?.length
        ? {
            title: tr('codex.fiche.traumatismesEngendres'), layout: 'chips',
            rows: e.traumas.map((id) => { const label = refLabelAuCatalogue('traumas', { id }, undefined, cat); return { t: 'ref', category: 'traumas', id, label, show: label } as CodexRow; }),
          }
        : null,
    ),
  }, cat);
}

function fichesDeCritiques(
  cle: Extract<CleCodex, `criticals${string}` | `aaCriticals${string}` | `crbCriticals${string}`>, jeu: JeuDeCritique, table: CritTableKey, cat: Catalogue,
): FicheDeSpec[] {
  const entrees = collectionDuCatalogue(cle, cat);
  if (!entrees.length) return [];
  const de = critiqueDie(jeu, table, cat);
  return entrees.map((e) => critEntryItem(e, de, jeu, cat));
}

/** La bande d'une rangée au dé de son tableau de Critiques ; aucune sans dé. */
const bandeDuCritique = ({ die }: EntreeDuDataset<'critiquesDeCoque'>, { min, max }: ShipCritEntry): string | undefined =>
  die && min !== undefined && max !== undefined ? bandeAuDe(deDeLaTableTiree({ die }), min, max) : undefined;

/** La ligne « Réparation » d'une rangée de Critique de coque, d'un État ou d'une jauge : son repérage, ses Tests au choix, leur DR ou leur pièce de rechange,
 *  son temps, son lieu. MDG 70 l.41-112 ; EDOC 044 l.74, EDOC 047 l.44 */
function libelleDeLaReparation(reparation: NonNullable<ShipCritEntry['reparation']>, cat: Catalogue): string {
  if (typeof reparation === 'string') return tr('codex.fiche.reparation.remplacer');
  const { reperage, essais, lieu, minutes } = reparation;
  const test = ({ crewTestType, ...jet }: typeof essais[number]['test']) =>
    [testSkillLabelAuCatalogue({ ...jet, ...(crewTestType ? { crewTestType: crewTestType.id } : {}) }, cat), libelleDeDifficulte(jet.difficulty, coeurDeLaPartie(cat))].join(' ');
  return [
    ...(reperage ? [tr('codex.fiche.reparation.reperage', { test: test(reperage) })] : []),
    ouListe(essais.map((e) => (e.dr ? tr('codex.fiche.reparation.etendu', { test: test(e.test), dr: e.dr })
      : e.materiel ? tr('codex.fiche.reparation.rechange', { test: test(e.test), objet: refLabelAuCatalogue('trappings', e.materiel, undefined, cat) }) : test(e.test)))),
    ...(minutes === undefined ? [] : [tr('codex.reparations.minutes', { n: minutes })]),
    ...(lieu ? [tr(`codex.fiche.reparation.${lieu}`)] : []),
  ].join(' · ');
}

function shipCritEntryItem(document: EntreeDuDataset<'critiquesDeCoque'>, e: ShipCritEntry, cat: Catalogue): FicheDeSpec {
  return depuisEnveloppe({ id: e.id, label: e.label, source: document.source, maison: document.maison }, {
    group: document.label,
    sub: bandeDuCritique(document, e),
    desc: e.note ?? e.desc,
    meta: facts(
      fact(tr('codex.fiche.siVise'), e.siVise?.map(({ localisation, par }) => {
        const lieu = refLabelAuCatalogue('localisationsDeCoque', localisation, undefined, cat);
        return par === undefined ? tr('codex.fiche.siVise.fois', { lieu }) : tr('codex.fiche.siVise.par', { lieu, rangee: garanti(document.entries.find((r) => r.id === par), par, 'rangée jouée à la place').label });
      }).join(' · ')),
      e.relanceSi ? fact(tr('codex.fiche.relanceSi'), humanizeCondition(e.relanceSi, ETATS_DU_CODEX, false, cat)) : null,
      typeof e.shrapnel === 'number' ? fact(tr('codex.fiche.eclatsIndice'), e.shrapnel) : null,
      e.hullCrits ? fact(tr('codex.fiche.critiquesCoqueSuppl'), formatDice(e.hullCrits.dice)) : null,
      fact(tr('codex.fiche.critiquesA'), e.critiquesA?.map((id) => refLabelAuCatalogue('localisationsDeCoque', { id }, undefined, cat)).join(', ')),
      fact(tr('codex.fiche.moteurDetruit'), e.detruitLeMoteur ? tr('codex.fiche.oui') : null),
      fact(tr('codex.fiche.critiqueExige'), e.exige?.map((id) => refLabelAuCatalogue('navalTraits', { id }, undefined, cat)).join(', ')),
      fact(tr('codex.fiche.critiquePrive'), e.prive?.map((id) => refLabelAuCatalogue('navalTraits', { id }, undefined, cat)).join(', ')),
      fact(tr('codex.fiche.reparation'), e.reparation && libelleDeLaReparation(e.reparation, cat)),
      e.problemeEnMarche ? fact(tr('codex.fiche.problemeEnMarche'), refLabelAuCatalogue('effectTableRows', e.problemeEnMarche, undefined, cat)) : null,
    ),
    sections: () => sections(
      passiveSection(e.passive, undefined, cat),
      passiveSection(e.ops, tr('codex.fiche.effetImmediat'), cat),
      ...(e.crewHit ? sectionsDuCoup(tr('codex.fiche.coupALEquipage'), e.crewHit, cat) : []),
      passiveSection(e.rupture?.ops, e.rupture && tr('codex.fiche.rupture', { test: refLabelAuCatalogue('crewTestTypes', e.rupture.crewTestType, undefined, cat), dr: e.rupture.drDEchec }), cat),
      ...(e.aLaMontee ? sectionsDuCoup(tr('codex.fiche.aLaMontee', { chance: e.aLaMontee.chance }), e.aLaMontee.coup, cat) : []),
      passiveSection(typeof e.reparation === 'object' ? e.reparation.fortune : undefined, tr('codex.fiche.reparationDeFortune'), cat),
    ),
  }, cat);
}

/** La fiche d'une jauge : sa base, chacun de ses facteurs, son effet et ceux avec qui il ne se cumule pas, puis chacun de ses
 *  paliers et ses effets passifs, par tranche d'âge s'il en a, et ses effets déclenchés. MDG 74 l.11-71 ; MDG 79 l.7 */
function jaugeItem(j: EntreeDuDataset<'jauges'>, bibliotheque: BibliothequeDuCodex, cat: Catalogue): FicheDeSpec {
  return depuisEnveloppe(j, {
    meta: facts(
      fact(tr('codex.fiche.jaugeBase'), j.base), fact(tr('codex.fiche.jaugeUneFois'), j.once ? tr('codex.fiche.oui') : null),
      fact(tr('codex.fiche.jaugeCadence'), j.cadence ? libelleDePeriode(j.cadence) : null),
      fact(tr('codex.fiche.reparation'), j.reparation && libelleDeLaReparation(j.reparation, cat)),
    ),
    sections: () => sections({
      title: tr('codex.fiche.jaugeFacteurs'), layout: 'list',
      rows: j.facteurs.map((f): CodexRow => ({ t: 'kv', k: f.label, v: `${formatEffetSigne(f.effet)}${f.groupe ? tr('codex.fiche.jaugeNonCumulatif') : ''}` })),
    }, j.circonstances ? {
      title: tr('codex.fiche.jaugeCirconstances'), layout: 'list',
      rows: j.circonstances.map((c): CodexRow => ({ t: 'kv', k: [libelleDeValeur(constatDeJaugeSchema, c.fait), ...(c.caractere ? [libelleDeValeur(caractereDeChefSchema, c.caractere)] : [])].join(' · '), v: garanti(j.facteurs.find((f) => f.id === c.facteur.id), c.facteur.id, 'facteur de la jauge').label })),
    } : null, ...(j.paliers ?? []).map((p): CodexSection => ({
      title: tr('codex.fiche.jaugePalier', { bande: fourchette(p.min, p.max), palier: p.label }), layout: 'list',
      rows: [
        ...(p.desc ? [{ t: 'text' as const, text: p.desc }] : []), ...(p.conduite ? [{ t: 'text' as const, text: libelleDeValeur(conduiteDeChefSchema, p.conduite) }] : []), ...opRows(p.passive ?? [], undefined, cat),
        ...(p.parAge ?? []).flatMap((a): CodexRow[] => [{ t: 'sub', label: tr('codex.fiche.jaugeAge', { bande: fourchette(a.min, a.max) }) }, ...opRows(a.passive, undefined, cat)]),
        ...(p.parRole ?? []).flatMap((r): CodexRow[] => [{ t: 'sub', label: refLabelAuCatalogue('crewRoles', r.role, undefined, cat) }, ...opRows(r.passive, undefined, cat)]),
      ],
    })), effectsSection(j.effects, ETATS_DU_CODEX, tr('codex.fiche.effetsDeclenches'), cat), ...reverseSections('jauges', j.id, bibliotheque, cat)),
  }, cat);
}

const nomDeLaSequelle = (cle: keyof MountIncidentEffects, cat: Catalogue): string => libelleDuChamp(cle, { noeud: sequelleDeMonteSchema, niveau: 'profondeur' }, cat);

/** Les faits de la séquelle d'un Incident de monte. EDOC 043 l.22-39 */
function faitsDeLaSequelle(sequelle: MountIncidentEffects | undefined, cat: Catalogue) {
  if (!sequelle) return undefined;
  const { riderTest, ridingPenalty, forcedAllure, siForcee: _enSections, ...suites } = sequelle;
  const nom = (cle: keyof MountIncidentEffects) => nomDeLaSequelle(cle, cat);
  return facts(
    fact(nom('riderTest'), riderTest && tr('codex.fiche.testSinonChute', { test: epreuveDite(riderTest.test, riderTest.test.difficulty, cat), m: riderTest.fallM })),
    fact(nom('ridingPenalty'), ridingPenalty && avecSigne(ridingPenalty)),
    fact(nom('forcedAllure'), forcedAllure && allureLabel(forcedAllure)),
    ...(Object.keys(suites) as (keyof typeof suites)[]).map((cle) => fact(nom(cle), valeurDeCharge(suites[cle]))),
  );
}

/** Ce que la bête paie, et prend, d'être forcée malgré sa séquelle. EDOC 043 l.24, l.32 */
function sectionsDeLaSequelle(sequelle: MountIncidentEffects | undefined, cat: Catalogue): CodexSection[] {
  const { devient, price } = sequelle?.siForcee ?? {};
  const title = nomDeLaSequelle('siForcee', cat);
  return sections(
    spellFlowSection(price, ETATS_DU_CODEX, title, cat),
    devient && { title, layout: 'chips', rows: [idRefRow('effectTableRows', devient.id, undefined, undefined, cat)] },
  );
}

export const CATEGORIES_EFFETS = {
  etats: {
    label: 'codex.fiche.etats', genre: 'codex.genre.etats', group: 'effets',
    build: (bibliotheque, cat) => collectionDuCatalogue('etats', cat).map((e) => depuisEnveloppe(e, {
      meta: facts(fact(tr('codex.fiche.reparation'), e.reparation && libelleDeLaReparation(e.reparation, cat))),
      sections: () => sections(...sectionsDesFlows(fichierEtats, e, ['effects', 'aLEcheance'], cat), ...reverseSections('etats', e.id, bibliotheque, cat)),
    }, cat)),
  },
  maladies: {
    label: 'codex.fiche.maladies', genre: 'codex.genre.maladies', group: 'effets',
    build: (_bibliotheque, cat) => collectionDuCatalogue('maladies', cat).map((m) => depuisEnveloppe(m, {
      sub: m.symptoms.map((s) => refLabelAuCatalogue('symptoms', { id: s.symptom }, undefined, cat)).join(', '),
      meta: facts(
        fact(tr('codex.fiche.contraction'), m.contractDifficulty ? epreuveDite(sujetDeContraction(m.id, cat), m.contractDifficulty, cat) : null),
        fact(tr('codex.fiche.epreuveTiree'), m.epreuveTiree?.entries.map((r) => tr('codex.fiche.rangeeDEpreuve', {
          tirage: fourchette(r.min, r.max), epreuve: epreuveDite(r.test, r.test.difficulty, cat),
        })).join(' ; ') ?? null),
        fact(tr('codex.fiche.incubation'), formatDiseaseTime(m.incubation)),
        fact(tr('codex.fiche.duree'), m.jusquALaMort ? tr('codex.fiche.parPeriodes', { v: tr('dz.jusquALaMort'), duree: formatDiseaseTime(m.duration) }) : formatDiseaseTime(m.duration)),
        fact(tr('codex.fiche.testDeFin'), m.endTestDifficulty ? epreuveDite(TEST_RESISTANCE, m.endTestDifficulty, cat) : null),
        fact(tr('codex.fiche.expositionQuotidienne'), m.expositionQuotidienne?.map((s) => tr('codex.fiche.sourceDExposition', {
          source: s.symptomes !== undefined ? tr('codex.fiche.maladeASymptomes', { n: s.symptomes }) : (s.creatures ?? []).map((id) => refLabelAuCatalogue('creatures', { id }, undefined, cat)).join(', '),
          difficulte: libelleDeDifficulte(easeDifficulty(garanti(m.contractDifficulty, m.id, 'Difficulté de contraction'), s.difficultyShift), coeurDeLaPartie(cat)),
        })).join(' ; ') ?? null),
        fact(tr('codex.fiche.destin'), m.destin ? tr('codex.fiche.destinDeMaladie', { mois: m.destin.moisDeRetard }) : null),
        fact(tr('codex.fiche.traitement'), m.traitement ? [refLabelAuCatalogue('skills', { id: HEAL_SKILL }, undefined, cat), libelleDeDifficulte(m.traitement, coeurDeLaPartie(cat))].join(' ') : null),
        fact(tr('codex.fiche.neToucheQue'), m.neToucheQue ? humanizeCondition(m.neToucheQue, [], false, cat) : null),
        fact(tr('codex.fiche.epargne'), m.epargne ? humanizeCondition(m.epargne, [], false, cat) : null),
        fact(tr('codex.fiche.prolongations'), m.prolongations?.map((p) => tr('codex.fiche.prolongation', {
          n: p.fois, ops: p.ops.map((o) => humanizeOp(o, cat)).join(', '),
        })).join(' ; ') ?? null),
        fact(tr('codex.fiche.phasesSuivantes'), m.suite?.map((p) => tr('codex.fiche.phase', {
          symptomes: p.symptoms.map((id) => refLabelAuCatalogue('symptoms', { id }, undefined, cat)).join(', '),
          duree: formatDiseaseTime(p.duration),
        })).join(' ; ') ?? null),
      ),
      sections: () => sections(...[
        { titre: tr('codex.fiche.symptomes'), symptoms: m.symptoms },
        ...(m.selonLePorteur ?? []).map((r) => ({
          titre: tr('codex.fiche.symptomesChez', { porteur: humanizeCondition(r.porteur, [], false, cat), contraction: libelleDeDifficulte(r.contractDifficulty, coeurDeLaPartie(cat)) }),
          symptoms: r.symptoms,
        })),
      ].map(({ titre, symptoms }) => ({
        title: titre, layout: 'list' as const,
        rows: symptoms.map((s) => ({
          // `spec` = localisation/précision imprimée de l'instance (« Gonflement (Visage et tête) », EDO 81 l.19).
          t: 'kv', k: `${refLabelAuCatalogue('symptoms', { id: s.symptom }, undefined, cat)}${s.organe ? ` (${libelleDeValeur(organeSchema, s.organe)})` : s.spec ? ` (${s.spec})` : ''}`,
          v: [s.gravite ? libelleDeValeur(symptomSeveritySchema, s.gravite) : null, s.difficulty ? tr('codex.fiche.test2', { v: libelleDeDifficulte(s.difficulty, coeurDeLaPartie(cat)) }) : null, s.epargne ? tr('codex.fiche.epargneDe', { v: humanizeCondition(s.epargne, [], false, cat) }) : null].filter(Boolean).join(' · ') || '—',
        } as CodexRow)),
      })), ...sectionsDesFlows(fichierMaladies, m, ['dailyTest', 'aLaMort'], cat)),
    }, cat)),
  },
  symptoms: {
    label: 'codex.fiche.symptomes', genre: 'codex.genre.symptomes', group: 'effets',
    build: (_bibliotheque, cat) => collectionDuCatalogue('symptoms', cat).map((s) => depuisEnveloppe(s, {
      sections: () => sections(
        remedeDuSymptomeSection(s.id, cat),
        passiveSection(s.passive, undefined, cat),
        ...symptomSeveritySchema.options.map((cle) => passiveSection(s.passiveBySeverity?.[cle], tr('codex.fiche.modificateurs2', { v: libelleDeValeur(symptomSeveritySchema, cle) }), cat)),
        ...organeSchema.options.map((cle) => passiveSection(s.passiveParOrgane?.[cle], tr('codex.fiche.modificateurs2', { v: libelleDeValeur(organeSchema, cle) }), cat)),
        s.onTick
          ? {
              title: tr('codex.fiche.cycleQuotidien'), layout: 'list',
              rows: [
                { t: 'kv', k: tr('codex.fiche.difficulte'), v: s.onTick.test?.test.difficulty ? libelleDeDifficulte(s.onTick.test.test.difficulty, coeurDeLaPartie(cat)) : tr('codex.fiche.inconditionnel') } as CodexRow,
                s.onTick.afterDays ? ({ t: 'kv', k: tr('codex.fiche.declenchement'), v: tr('codex.fiche.jourDePhaseActive', { v: s.onTick.once ? tr('codex.fiche.uneFoisAu') : tr('codex.fiche.aPartirDu'), afterDays: dureeEnJours(s.onTick.afterDays) }) } as CodexRow) : null,
                ...opRows(s.onTick.test ? spellOps(s.onTick.test.echec, 'target') : (s.onTick.ops ?? []), undefined, cat),
              ].filter((r): r is CodexRow => r != null),
            }
          : null,
        s.incision
          ? {
              title: tr('codex.fiche.incision'), layout: 'list',
              rows: [
                { t: 'kv', k: tr('codex.fiche.incisionRatee'), v: refLabelAuCatalogue('maladies', s.incision.contracteSiRate, undefined, cat) } as CodexRow,
                { t: 'kv', k: tr('codex.fiche.testApresLIncision'), v: [testSkillLabelAuCatalogue(s.incision.test, cat), libelleDeDifficulte(s.incision.test.difficulty, coeurDeLaPartie(cat))].join(' ') } as CodexRow,
              ],
            }
          : null,
        ...sectionsDesFlows(fichierSymptomes, s, ['effects', 'perteLocalisee', 'persistance', 'aLaFin'], cat),
      ),
    }, cat)),
  },
  mutations: {
    label: 'codex.fiche.mutations', genre: 'codex.genre.mutations', group: 'effets',
    build: (bibliotheque, cat) => collectionDuCatalogue('mutations', cat).map((m) => depuisEnveloppe(m, {
      sub: valeurFR(fichierMutations, 'kind', m.kind),
      group: valeurFR(fichierMutations, 'kind', m.kind),
      meta: facts(fact(tr('codex.fiche.localisationsTirees'), m.localisations)),
      sections: () => sections(
        passiveSection(m.passive, undefined, cat),
        ...sectionsDesFlows(fichierMutations, m, ['effects'], cat),
        ...reverseSections('mutations', m.id, bibliotheque, cat),
      ),
    }, cat)),
  },
  mutationTables: {
    label: 'codex.fiche.tablesDeCorruption', genre: 'codex.genre.tablesDeCorruption', group: 'effets',
    build: (_bibliotheque, cat) => collectionDuCatalogue('mutationTables', cat).map((t) => depuisEnveloppe(t, {
      sub: tr('codex.fiche.plages', { length: t.entries.length, die: formatDice(t.die) }),
      sections: () => sections({
        title: tr('codex.fiche.tirageMutation', { die: formatDice(deDeLaTableTiree(t)) }), layout: 'list',
        rows: t.entries.map((r) => {
          const label = refLabelAuCatalogue('mutations', r, undefined, cat);
          return { t: 'ref', category: 'mutations', id: r.id, label, show: label, badge: fourchette(r.min, r.max, facesDuDe(deDeLaTableTiree(t))) } as CodexRow;
        }),
      }),
    }, cat)),
  },
  effectTables: {
    label: 'codex.fiche.tablesDEffets', genre: 'codex.genre.tablesDEffets', group: 'effets',
    build: (_bibliotheque, cat) => collectionDuCatalogue('effectTables', cat).map((t) => depuisEnveloppe(t, {
      sub: t.die ? tr('codex.fiche.rangeeS', { length: t.entries.length, die: formatDice(t.die) }) : tr('codex.fiche.rangeesParValeur', { length: t.entries.length }),
      sections: () => sections({ title: t.die ? tr('codex.fiche.tirageEffet', { die: formatDice(t.die) }) : tr('codex.fiche.valeurEffet'), layout: 'list', rows: tableRows(t, 0, undefined, cat) }),
    }, cat)),
  },
  effectTableRows: {
    ordre: 'livre', label: 'codex.fiche.rangeesTirees', genre: 'codex.genre.rangeesTirees', group: 'effets',
    // Vue en LECTURE des rangées tirées par une étape de cascade (`rangeesNommees`) : une fiche par rangée, sa prose
    // adressée au livre, groupée par table. Édition = catégorie « Tables d'effets » (source unique).
    build: (_bibliotheque, cat) => rangeesNommees(cat).map(({ table, rangee }) => depuisEnveloppe({ id: rangee.id, label: rangee.label ?? rangee.id, desc: rangee.desc, source: rangee.source ?? table.source, maison: rangee.maison }, {
      group: table.label,
      sub: bandeDeLaRangee(rangee, facesDeLaTable(table)),
      meta: faitsDeLaSequelle(rangee.mount, cat),
      sections: () => sections(
        { title: tr(table.kind === 'voyage' ? 'codex.fiche.effetSurLeVehicule' : 'codex.fiche.effet'), layout: 'list', rows: opRows(rangee.ops, undefined, cat) },
        ...(rangee.victimes ?? []).flatMap((v) => sectionsDuCoup(tr('codex.fiche.effetSurLesOccupants'), v, cat)),
        ...sectionsDeLaSequelle(rangee.mount, cat),
        spellFlowSection(rangee.consequence, ETATS_DU_CODEX, tr('codex.fiche.consequences'), cat),
        spellFlowSection(rangee.enGeole?.consequence, ETATS_DU_CODEX, tr('codex.fiche.consequencesEnGeole'), cat),
      ),
    }, cat)),
  },
  maneuvers: {
    label: 'codex.fiche.manoeuvres', genre: 'codex.genre.manoeuvres', group: 'effets',
    // Une manœuvre est la PROJECTION mécanique d'un Trait de créature, d'un symptôme ou d'une pièce (#1226) : la prose affichée est le
    // VERBATIM de son porteur (`porteurDeLaManoeuvre`), jamais un résumé recopié dans la manœuvre.
    build: (bibliotheque, cat) => {
      const meta = metaPourFichier(fichierManoeuvres);
      const nom = (cle: string) => libelleDuChamp(cle, { meta }, cat);
      return collectionDuCatalogue('maneuvers', cat).map((m) => depuisEnveloppe(m, {
        sub: libelleDeValeur(attackKindSchema, m.kind), desc: porteurDeLaManoeuvre(m.id, cat)?.desc,
        meta: facts(
          fact(tr('codex.fiche.activation'), valeurFR(fichierManoeuvres, 'activation', m.activation)),
          fact(libelleDElan('enTeteDeCout', undefined, cat), m.coutEnAvantage),
          fact(tr('codex.fiche.portee'), m.range ? formatManeuverMeasure(m.range) : null),
          fact(tr('codex.fiche.cible'), valeurFR(fichierManoeuvres, 'ciblage', m.ciblage)),
          fact(nom('damage'), m.damage ? damageString(m.damage) : null),
          fact(nom('subType'), m.subType ? refLabelAuCatalogue('weaponGroups', m.subType, undefined, cat) : null),
          fact(nom('blast'), m.blast && m.ciblage === 'zone' ? formatManeuverMeasure(m.blast) : null),
          fact(nom('ouverte'), m.ouverte ? humanizeCondition(m.ouverte, ETATS_DU_CODEX, false, cat, tr('codex.qui.porteur')) : null),
          fact(nom('difficulty'), m.difficulty && m.difficulty !== DIFFICULTE_PAR_DEFAUT ? libelleDeDifficulte(m.difficulty, coeurDeLaPartie(cat)) : null),
          ...(['movement', 'modeDAvantage', 'stat', 'defense', 'entraine'] as const).map((cle) => {
            const valeur = m[cle];
            return fact(nom(cle), !valeur ? null : typeof valeur === 'object' ? refLabelAuCatalogue('skills', valeur, undefined, cat) : valeurFR(fichierManoeuvres, cle, valeur));
          }),
          ...(['delaiHeures', 'ecartDeTailleMin', 'cibleVivante', 'magic'] as const).map((cle) => fact(nom(cle), valeurDeCharge(m[cle]))),
        ),
        sections: () => sections(sectionDuCoupDeclare(m.surLAttaque, nom('surLAttaque'), cat), effectsSection(m.effects, ETATS_DU_CODEX, undefined, cat), ...reverseSections('maneuvers', m.id, bibliotheque, cat)),
      }, cat));
    },
  },
  doctrines: {
    label: 'codex.fiche.doctrines', genre: 'codex.genre.doctrines', group: 'effets',
    // Les poids d'une doctrine, nommés par leur nœud ; puis son seuil de repli. #5599
    build: (bibliotheque, cat) => {
      const grandeur = (noeudDuChamp(fichierDoctrines, 'poids') as ZodRecord).keyType;
      const meta = metaPourFichier(fichierDoctrines);
      return collectionDuCatalogue('doctrines', cat).map((d) => depuisEnveloppe(d, {
        meta: facts(
          fact(libelleDuChamp('choix', { meta }, cat), d.choix && humanizeCondition(d.choix.when, [], false, cat)),
          ...Object.entries(d.poids).map(([cle, v]) => fact(libelleDeValeur(grandeur, cle), v)),
          fact(libelleDuChamp('retreatBelow', { meta }, cat), d.retreatBelow === undefined ? undefined : `${Math.round(d.retreatBelow * 100)} %`),
        ),
        sections: () => sections(...reverseSections('doctrines', d.id, bibliotheque, cat)),
      }, cat));
    },
  },
  psychologie: {
    label: 'codex.fiche.psychologie', group: 'effets',
    // LDB 21 l.17-19 ; LDB 21 l.75
    build: (bibliotheque, cat) => collectionDuCatalogue('traits', cat)
      .filter((t) => t.capabilities?.psychType || t.capabilities?.psychImmune)
      .map((t) => ({
        ...traitItem(t, bibliotheque, cat),
        group: t.capabilities?.psychType ? refLabelAuCatalogue('psychologies', { id: t.capabilities.psychType }, undefined, cat) : tr('codex.fiche.immunite'),
      })),
  },
  localisationsDeCoque: {
    label: 'codex.fiche.localisationsDeCoque', genre: 'codex.genre.localisationsDeCoque', group: 'effets',
    build: (bibliotheque, cat) => collectionDuCatalogue('localisationsDeCoque', cat).map((l) => depuisEnveloppe(l, {
      meta: facts(fact(tr('codex.fiche.nonVisable'), l.nonVisable ? tr('codex.fiche.oui') : null)),
      sections: () => sections(...reverseSections('localisationsDeCoque', l.id, bibliotheque, cat)),
    }, cat)),
  },
  tablesDeCoque: {
    label: 'codex.fiche.tablesDeCoque', genre: 'codex.genre.tablesDeCoque', group: 'effets',
    build: (bibliotheque, cat) => {
      const lieu = (ref: { id: string }) => refLabelAuCatalogue('localisationsDeCoque', ref, undefined, cat);
      return collectionDuCatalogue('tablesDeCoque', cat).map((table) => depuisEnveloppe(table, {
        meta: facts(
          fact(tr('codex.fiche.regleACritiqueZero'), valeurFR(fichierTablesDeCoque, 'critiqueAZero', table.critiqueAZero)),
          fact(tr('codex.fiche.localisationParDefaut'), table.parDefaut && lieu(table.parDefaut)),
          fact(tr('codex.fiche.critiqueAuSeuil'), table.critiqueSurBlessures?.seuil),
          fact(tr('codex.fiche.critiqueAuMinimum'), table.critiqueSurBlessures?.minimum),
          fact(tr('codex.fiche.etatAZero'), table.etatAZero && refLabelAuCatalogue('etats', table.etatAZero, undefined, cat)),
        ),
        sections: () => sections(
          table.tirage && {
            title: tr('codex.fiche.tirageDeLaLocalisation'), layout: 'list',
            rows: table.tirage.selon === 'aucun'
              ? table.tirage.entries.map((r) => ({ t: 'kv', k: fourchette(r.min, r.max, 100), v: lieu(r.localisation) } as CodexRow))
              : table.tirage.selon === 'cote'
                ? table.tirage.entries.map((r) => ({ t: 'kv', k: fourchette(r.min, r.max, 100), v: coteDeCoqueSchema.options.map((cote) => `${libelleDeValeur(coteDeCoqueSchema, cote)} : ${lieu(r[cote])}`).join(' · ') } as CodexRow))
                : table.tirage.entries.map((r) => ({ t: 'kv', k: fourchette(r.min, r.max, 100), v: rigSchema.options.map((rig) => `${libelleDeValeur(rigSchema, rig)} : ${lieu(r[rig])}`).join(' · ') } as CodexRow)),
          },
          passiveSection(table.shrapnelHit, tr('codex.fiche.eclatsIndice'), cat),
          sectionDuFeu(table.feu, lieu, cat),
          sectionDuSouffle(table.souffle, lieu, cat),
          sectionDesReparations(table.reparations, cat),
          ...reverseSections('tablesDeCoque', table.id, bibliotheque, cat),
        ),
      }, cat));
    },
  },
  critiquesDeCoque: {
    label: 'codex.fiche.critiquesDeCoque', genre: 'codex.genre.critiquesDeCoque', group: 'effets',
    build: (_bibliotheque, cat) => collectionDuCatalogue('critiquesDeCoque', cat).map((d) => depuisEnveloppe(d, {
      meta: facts(
        fact(tr('codex.genre.localisationsDeCoque'), refLabelAuCatalogue('localisationsDeCoque', d.localisation, undefined, cat)),
        fact(tr('codex.fiche.tablesDeCoque'), d.tables.map((id) => refLabelAuCatalogue('tablesDeCoque', { id }, undefined, cat)).join(' · ')),
      ),
      sections: () => sections({
        title: tr('codex.fiche.rangeesDeCritiqueDeCoque'), layout: 'list',
        rows: d.entries.map((r) => ({ t: 'ref', category: 'rangeesDeCritiqueDeCoque', id: r.id, label: r.label, show: r.label, badge: bandeDuCritique(d, r) } as CodexRow)),
      }),
    }, cat)),
  },
  rangeesDeCritiqueDeCoque: {
    ordre: 'livre', label: 'codex.fiche.rangeesDeCritiqueDeCoque', genre: 'codex.genre.rangeesDeCritiqueDeCoque', group: 'effets',
    // Vue en LECTURE des rangées ; édition = catégorie « Tableaux de Critiques de coque » (source unique).
    build: (_bibliotheque, cat) => rangeesDeCritiqueDeCoque(cat).map(({ document, rangee }) => shipCritEntryItem(document, rangee, cat)),
  },
  psychologies: {
    label: 'codex.fiche.etatsPsychologiques', genre: 'codex.genre.etatsPsychologiques', group: 'effets',
    build: (bibliotheque, cat) => collectionDuCatalogue('psychologies', cat).map((p) => depuisEnveloppe(p, {
      sections: () => sections(passiveSection(p.passive, undefined, cat), effectsSection(p.effects, ETATS_DU_CODEX, undefined, cat), ...reverseSections('psychologies', p.id, bibliotheque, cat)),
    }, cat)),
  },
  traumas: {
    label: 'codex.fiche.traumatismesSequelles', genre: 'codex.genre.traumatismesSequelles', group: 'effets',
    build: (_bibliotheque, cat) => collectionDuCatalogue('traumas', cat).map((f) => depuisEnveloppe(f, {
      sub: f.kind ? `${f.kind === 'dechirure' ? tr('codex.fiche.dechirure') : tr('codex.fiche.fracture')}${f.gravite ? ` (${f.gravite})` : ''}` : undefined,
      sections: () => sections(passiveSection(f.ops, tr('codex.fiche.effetPermanent'), cat)),
    }, cat)),
  },
  criticalsTete: {
    ordre: 'livre', label: 'codex.fiche.critiquesTeteTraumatisme', group: 'effets', cluster: 'codex.fiche.blessuresCritiques', sourceRef: 'LDB 18',
    build: (_bibliotheque, cat) => fichesDeCritiques('criticalsTete', 'ldb', 'tete', cat),
  },
  criticalsBras: {
    ordre: 'livre', label: 'codex.fiche.critiquesBrasTraumatisme', group: 'effets', cluster: 'codex.fiche.blessuresCritiques', sourceRef: 'LDB 18',
    build: (_bibliotheque, cat) => fichesDeCritiques('criticalsBras', 'ldb', 'bras', cat),
  },
  criticalsCorps: {
    ordre: 'livre', label: 'codex.fiche.critiquesCorpsTraumatisme', group: 'effets', cluster: 'codex.fiche.blessuresCritiques', sourceRef: 'LDB 18',
    build: (_bibliotheque, cat) => fichesDeCritiques('criticalsCorps', 'ldb', 'corps', cat),
  },
  criticalsJambe: {
    ordre: 'livre', label: 'codex.fiche.critiquesJambeTraumatisme', group: 'effets', cluster: 'codex.fiche.blessuresCritiques', sourceRef: 'LDB 18',
    build: (_bibliotheque, cat) => fichesDeCritiques('criticalsJambe', 'ldb', 'jambe', cat),
  },
  aaCriticalsTete: {
    ordre: 'livre', label: 'codex.fiche.critiquesTeteApprocheAlternative', group: 'effets', cluster: 'codex.fiche.blessuresCritiques', sourceRef: 'AA',
    build: (_bibliotheque, cat) => fichesDeCritiques('aaCriticalsTete', 'aa', 'tete', cat),
  },
  aaCriticalsBras: {
    ordre: 'livre', label: 'codex.fiche.critiquesBrasApprocheAlternative', group: 'effets', cluster: 'codex.fiche.blessuresCritiques', sourceRef: 'AA',
    build: (_bibliotheque, cat) => fichesDeCritiques('aaCriticalsBras', 'aa', 'bras', cat),
  },
  aaCriticalsCorps: {
    ordre: 'livre', label: 'codex.fiche.critiquesCorpsApprocheAlternative', group: 'effets', cluster: 'codex.fiche.blessuresCritiques', sourceRef: 'AA',
    build: (_bibliotheque, cat) => fichesDeCritiques('aaCriticalsCorps', 'aa', 'corps', cat),
  },
  aaCriticalsJambe: {
    ordre: 'livre', label: 'codex.fiche.critiquesJambeApprocheAlternative', group: 'effets', cluster: 'codex.fiche.blessuresCritiques', sourceRef: 'AA',
    build: (_bibliotheque, cat) => fichesDeCritiques('aaCriticalsJambe', 'aa', 'jambe', cat),
  },
  crbCriticalsTete: {
    ordre: 'livre', label: 'codex.fiche.critiquesTeteCrb', group: 'effets', cluster: 'codex.fiche.blessuresCritiques', sourceRef: 'CRB 038',
    build: (_bibliotheque, cat) => fichesDeCritiques('crbCriticalsTete', 'crb', 'tete', cat),
  },
  crbCriticalsBras: {
    ordre: 'livre', label: 'codex.fiche.critiquesBrasCrb', group: 'effets', cluster: 'codex.fiche.blessuresCritiques', sourceRef: 'CRB 038',
    build: (_bibliotheque, cat) => fichesDeCritiques('crbCriticalsBras', 'crb', 'bras', cat),
  },
  crbCriticalsCorps: {
    ordre: 'livre', label: 'codex.fiche.critiquesCorpsCrb', group: 'effets', cluster: 'codex.fiche.blessuresCritiques', sourceRef: 'CRB 038',
    build: (_bibliotheque, cat) => fichesDeCritiques('crbCriticalsCorps', 'crb', 'corps', cat),
  },
  crbCriticalsJambe: {
    ordre: 'livre', label: 'codex.fiche.critiquesJambeCrb', group: 'effets', cluster: 'codex.fiche.blessuresCritiques', sourceRef: 'CRB 038',
    build: (_bibliotheque, cat) => fichesDeCritiques('crbCriticalsJambe', 'crb', 'jambe', cat),
  },
  jauges: {
    label: 'codex.fiche.jauges', genre: 'codex.genre.jauges', group: 'effets',
    build: (bibliotheque, cat) => collectionDuCatalogue('jauges', cat).map((j) => jaugeItem(j, bibliotheque, cat)),
  },
  // Une action de combat nomme le geste joué (l'`EffectSource` d'un geste) ; sa règle est la fiche de son foyer (`rule`).
  actions: {
    label: 'codex.fiche.actions', genre: 'codex.genre.actions', group: 'effets',
    build: (bibliotheque, cat) => collectionDuCatalogue('actions', cat).map((a) => depuisEnveloppe(a, {
      meta: facts(fact(tr('codex.fiche.coutAction'), valeurFR(fichierActions, 'coutAction', a.coutAction)), fact(tr('codex.fiche.coutDuCavalier'), a.coutDuCavalier && valeurFR(fichierActions, 'coutDuCavalier', a.coutDuCavalier))),
      sections: () => sections(regleChips(a.rule, cat), ...reverseSections('actions', a.id, bibliotheque, cat)),
    }, cat)),
  },
  structureCriticals: {
    ordre: 'livre', label: 'codex.fiche.critiquesDeStructure', genre: 'codex.genre.critiquesDeStructure', group: 'effets',
    build: (_bibliotheque, cat) => {
      const tableau = cat[critiquesDeStructure.file];
      if (!tableau) return [];
      const de = deDeTirageDe<typeof critiquesDeStructure>(tableau);
      return tableOuverte(collectionDuCatalogue('structureCriticals', cat)).map((c) => ({
        id: c.id, label: c.label, sub: bandeAuDe(de, c.min, c.max), desc: c.note,
        meta: facts(
          c.blessures === 'triviale' ? fact(tr('codex.fiche.type'), tr('codex.fiche.trivialeT'))
          : c.blessures === 'detruite' ? fact(tr('codex.fiche.effondrement'), tr('codex.fiche.oui'))
          : fact(tr('codex.fiche.blessures'), c.blessures),
          c.couvertPerdu ? fact(tr('codex.fiche.couvertPerdu'), valeurFR(critiquesDeStructure.file, 'couvertPerdu', c.couvertPerdu)) : null,
          c.limiteReduite ? fact(tr('codex.fiche.limiteReduite'), tr('codex.fiche.limiteReduite.moitie')) : null,
        ),
        sections: () => sections(...(c.victimes ?? []).flatMap((v) => sectionsDuCoupA(
          tr('codex.fiche.coupAuxOccupants'),
          `${v.places.map((p) => libelleDeValeur(placeSurLaStructureSchema, p)).join(' · ')}${v.auHasard ? ` (${tr('codex.fiche.unSeulAuHasard')})` : ''}`,
          v, cat,
        ))),
      }));
    },
  },
  artilleryMisfire: {
    ordre: 'livre', label: 'codex.fiche.incidentsDeTirParSalve', genre: 'codex.genre.incidentsDeTirParSalve', group: 'effets',
    build: (_bibliotheque, cat) => {
      if (!cat[fichierIncidentsDeSalve]) return [];
      const de = artilleryMisfireDie(cat);
      return collectionDuCatalogue('artilleryMisfire', cat).map((e) => ({
        id: e.id, label: e.label, sub: bandeAuDe(de, e.min, e.max), desc: e.note,
        meta: facts(
          fact(tr('codex.fiche.localisation'), e.localisation === 'brasPrincipal' ? tr('codex.fiche.brasPrincipal') : tr('codex.fiche.aleatoire')),
          e.perSalveIndex ? fact(tr('codex.fiche.repetition'), tr('codex.fiche.parIndiceDeSalveRestant')) : null,
          e.destroyed ? fact(tr('codex.fiche.pieceDetruite'), tr('codex.fiche.oui')) : null,
          e.strayFire ? fact(tr('codex.fiche.tirPerdu'), tr('codex.fiche.tirPerdu.ligne', { distance: formatDice(e.strayFire.distance), difficulte: libelleDeDifficulte(e.strayFire.esquive, coeurDeLaPartie(cat)) })) : null,
        ),
      }));
    },
  },
} satisfies Partial<Record<CleCodex, CodexCategorySpec>>;
