/** Les catégories du Codex : les tables, les règles et leurs tirages. */

import { type Catalogue, type EntreeDuDataset, coeurDeLaPartie, collectionDuCatalogue, libelleDe } from '../../../data/schemas/catalogue/catalogue';
import { libelleDeValeur, metaDesChamps } from '../../../data/schemas/grammaire/meta';
import { capaciteDObjetSchema } from '../../../data/schemas/grammaire/valeurs/armes';
import { temperatureSchema } from '../../../data/schemas/grammaire/temperature';
import { t as tr } from '../../../i18n';
import { fabriqueDuCatalogue, nomDeLOption, ouvrageFixeDe, texteDeLOption } from '../../../engine/ouvrages';
import { AVAILABILITIES, DIFFICULTY_NAMES, libelleDeDifficulte } from '../../../engine/types';
import type { GroupeDOptions, OuvrageFixe } from '../../../data/schemas/grammaire/ouvrage';
import { type OutcomeBand, testCombine, voiesDeclarees } from '../../../engine/activities';
import {
  epreuveDite,
  type CodexCategorySpec,
  type FicheDeSpec,
  type CodexRow,
  type CodexSection,
  ETATS_DU_CODEX,
  advancementRow,
  charRefRows,
  chips,
  depuisEnveloppe,
  fact,
  facts,
  ficheDeTableDeRefs,
  idRefRow,
  join,
  matiereLabel,
  possessionsRequisesDe,
  regleChips,
  reverseSections,
  sections,
  src,
  testDeTemperature,
  trappingChips,
  valeurFR,
} from '../fiche';
import { battleCondSchema, battleOutcomeScaleSchema, battleOutcomeTargetSchema, outcomeOnSchema } from '../../../data/schemas/grammaire/issuesDActivite';
import { bandeAuDe, deDeLaTableTiree, facesDuDe, fourchette } from '../../../engine/tables';
import { opRows } from '../opRows';
import { humanizeCondition } from '../mots/conditions';
import { effectsSection, passiveSection, spellFlowSection } from '../describe';
import { sectionsDesFlows } from '../flowsDesChamps';
import { file as fichierGenerateurs } from '../../../data/schemas/defs/regles/generateurs';
import { file as fichierMethodesDIntrigue } from '../../../data/schemas/defs/regles/methodes-d-intrigue';
import { valeurSansActeur } from '../../../engine/formule';
import { avecSigne } from '../../../lib/avecSigne';
import { availabilitySchema, drunkennessOutcomeSchema, equipeSchema } from '../../../data/schemas/grammaire/valeurs/enums';
import { stageOutcomeSchema } from '../../../data/schemas/grammaire/mecanique/valeursDOp';
import type { RuleValue } from '../../../engine/policy';
import { file as fichierDisponibilite } from '../../../data/schemas/defs/objets/disponibilite';
import * as surincantation from '../../../data/schemas/defs/magie/surincantation';
import { file as fichierTailles } from '../../../data/schemas/defs/creatures/sizes';
import { SIZE_LABEL, SIZE_ORDER, type SizeCategory } from '../../../engine/size';
import { file as fichierRecolte } from '../../../data/schemas/defs/objets/recolte';
import {
  conservationSchema,
  etatDeRecolteSchema,
  harvestDangerSchema,
  harvestRaritySchema,
  harvestSizeSchema,
} from '../../../data/schemas/grammaire/valeurs/recolte';
import { formatMoney, libelleDuStatut, toMoney } from '../../../engine/money';
import {
  careerLabelFor,
  entryKey,
  ouListe,
  refLabel as refLabelAuCatalogue,
  skillInstanceLabel,
} from '../../../data/schemas/catalogue/libelles';
import * as dispersion from '../../../data/schemas/defs/combat/dispersion';
import { deDeTirageDe, rangeesDe } from '../../../data/schemas/rangees';
import * as capricieux from '../../../data/schemas/defs/magie/tableau-capricieux';
import * as reactionAuStatut from '../../../data/schemas/defs/personnages/reaction-au-statut';
import * as ivresse from '../../../data/schemas/defs/sante/drunkenness';
import { file as fichierEmpoignade } from '../../../data/schemas/defs/combat/grapple';
import { rangeesDesSites } from '../../../data/schemas/catalogue/sites';
import { file as fichierEnjeux } from '../../../data/schemas/defs/regles/stakes';
import { projectionsDuNiveau } from '../../../data/schemas/catalogue/porteurs';
import { garanti } from '../../../lib/garanti';
import { carriereActuelle } from '../../../engine/pnjDeCarriere';
import { file as fichierOups } from '../../../data/schemas/defs/combat/oups';
import { oupsDie, tableDIncidentDeTir, tablesDIncidentDeTir } from '../../../data/schemas/catalogue/oups';
import { file as fichierActivites } from '../../../data/schemas/defs/regles/activities';
import { file as fichierDetails } from '../../../data/schemas/defs/personnages/details';
import { formatDice } from '../../../engine/dice';
import { file as fichierSemencesDeScene } from '../../../data/schemas/defs/scene/semences-de-scene';
import { libelleDuChamp } from '../editFields';
import { reliefDefaultsSchema } from '../../../data/schemas/defs-scenes/scene';
import { file as fichierDefautsDeCompilation } from '../../../data/schemas/defs/scene/defauts-de-compilation';
import { obsessionsDie } from '../../../data/schemas/catalogue/obsessions';
import { porteurDuDeDeCarrieres } from '../../../data/schemas/catalogue/carrieresAleatoires';
import { file as fichierReglesOptionnelles } from '../../../data/schemas/defs/regles/reglesOptionnelles';
import type { CleCodex } from '../../../data/schemas/_cles-de-dataset.generated';
import { type TableauDeCouleur, deDuTableauDeCouleur, documentDuTableau } from '../../../data/schemas/catalogue/creation';


/** L'équipement qui protège d'une température (`equipement`) : ses capacités d'objet, l'abri, la dispense quand rien ne
 *  manque, les crans par pièce manquante ; `null` sans équipement. EDOC 052 l.43 */
const equipementDeTemperature = (t: EntreeDuDataset<'weatherTemperatures'>): string | null => {
  const e = t.equipement;
  if (!e) return null;
  const pieces = [
    ...e.capabilities.map((c) => libelleDeValeur(capaciteDObjetSchema, c)),
    ...(e.abri ? [metaDesChamps(temperatureSchema.shape.equipement.unwrap(), { exigees: true }).abri.label] : []),
  ];
  const regles = [
    ...(e.dispenseSiComplet ? [tr('codex.fiche.dispenseSiComplet')] : []),
    ...(e.cransParPieceManquante ? [tr('codex.fiche.cransParPieceManquante', { steps: e.cransParPieceManquante })] : []),
  ];
  return tr('codex.fiche.piecesEtRegles', { pieces: pieces.join(', '), regles: regles.join(' ; ') });
};

/** Les DR du Test étendu de l'Activité `a`, `null` sans Test étendu. EDOC 053 l.35 ; LDB 23 l.74-93 ; LSS 42 l.17, l.50 ; DSLF 118 l.57 */
function valeurDuTestEtendu(a: EntreeDuDataset<'activities'>, cat: Catalogue): string | null {
  if (a.extended?.parTrajet) return tr('codex.fiche.unTestParTrajet');
  if (a.extended) {
    const { drPerStage, valeurParEtape, soin } = a.extended;
    const dr = drPerStage === undefined ? tr('codex.fiche.reussiteParEtape') : tr('codex.fiche.drEtape', { drPerStage });
    if (!valeurParEtape) return dr;
    const valeur = { dr, prix: formatMoney(toMoney(valeurParEtape)) };
    return soin?.facteur ? tr('codex.fiche.valeurParEtapeSoignee', { ...valeur, facteur: soin.facteur, drMin: soin.drMin }) : tr('codex.fiche.valeurParEtape', valeur);
  }
  if (fabriqueDuCatalogue(a)) return tr('codex.fiche.drDuCatalogue');
  const o = ouvrageFixeDe(a);
  if (!o) return null;
  if (o.dr === undefined) return tr('codex.fiche.unSeulTest');
  const dr = tr(o.options?.some((g) => g.valeurs.some((v) => v.dr !== undefined || v.moitie)) ? 'codex.fiche.drDeLOuvrageAuxOptions' : 'codex.fiche.drDeLOuvrage', { dr: o.dr });
  return o.prealable ? tr('codex.fiche.testPrealable', { difficulte: libelleDeDifficulte(o.prealable, coeurDeLaPartie(cat)), suite: dr }) : dr;
}

/** Les options du groupe `g` de l'ouvrage `o`, à ce que chacune demande. LSS 42 l.17-41, l.50-73 ; VDM 21 l.62-84 */
function valeurDuGroupeDOptions(o: OuvrageFixe, g: GroupeDOptions, cat: Catalogue): string {
  const options = g.valeurs.map((v) => [nomDeLOption(o, v, cat), texteDeLOption(v, cat)].filter(Boolean).join(' ')).join(' · ');
  return g.auPlus === undefined ? options : tr('codex.fiche.optionsAuPlus', { options, max: g.auPlus });
}

/** Section « Issues par Degrés de Réussite » d'une Activité (bandes `OutcomeBand[]`) : une sous-tête par
 *  bande (issue + fourchette de DR + gate de bataille) puis note verbatim, résolveur, rendu, effets et
 *  issues de bataille. Vide si l'Activité n'a pas de table d'issues. */
function outcomeBandsSection(bands: OutcomeBand[] | undefined, cat: Catalogue): CodexSection | null {
  if (!bands?.length) return null;
  const rows: CodexRow[] = [];
  for (const [i, b] of bands.entries()) {
    const head = [
      b.on ? libelleDeValeur(outcomeOnSchema, b.on) : tr('codex.fiche.touteIssue'),
      b.drMin != null || b.drMax != null ? `DR ${fourchette(b.drMin ?? null, b.drMax ?? null)}` : null,
      b.when ? libelleDeValeur(battleCondSchema, b.when) : null,
    ].filter(Boolean).join(' · ');
    rows.push({ t: 'sub', label: head });
    if (b.note) rows.push({ t: 'text', text: b.note, porteur: { chemin: `issues[${i}].note` } });
    // Les ops de la bande se RENDENT (primitive `opRows` — chips codex-liées, phrase humanisée, et un
    // `rollTable` expansé en ses rangées), jamais un compte. Même projection que « Tables d'effets ».
    if (b.ops?.length) rows.push(...opRows(b.ops, undefined, cat));
    rows.push(...spellFlowSection(b.consequence, ETATS_DU_CODEX, tr('codex.fiche.issuesParDegresDeReussite'), cat)?.rows ?? []);
    for (const o of b.battle ?? [])
      rows.push({ t: 'kv', k: tr('codex.fiche.bataille'), v: `${libelleDeValeur(battleOutcomeTargetSchema, o.target)} ${libelleDeValeur(battleOutcomeScaleSchema, o.echelle)} ${avecSigne(o.amount)}${o.side ? ` (${libelleDeValeur(equipeSchema, o.side)})` : ''}` });
    if (b.chains?.length) rows.push({ t: 'kv', k: tr('codex.fiche.enchaine'), v: b.chains.join(', ') });
    if (b.stageOutcome) rows.push({ t: 'kv', k: tr('codex.fiche.issueDEtape'), v: libelleDeValeur(stageOutcomeSchema, b.stageOutcome) });
  }
  return { title: tr('codex.fiche.issuesParDegresDeReussite'), layout: 'list', rows };
}

// ── LOT 1 #422 : famille RÈGLES LDB — Coût des Augmentations (07), Disponibilité & Troc (59), Accidents
//    de Conduite d'attelage / Ivresse (09), Surchargé par palier (61). Coût des Augmentations/Surchargé
//    restent des CATÉGORIES-tableau (une bande/un palier = une entité, id/label ajoutés en donnée pour
//    l'exposition, #422) ; Disponibilité & Troc est une FICHE DE RÈGLE UNIQUE (dataset-objet, patron
//    `waterExposure`) ; Accidents de Conduite / Ivresse restent des CATÉGORIES-tableau (id/name déjà
//    en donnée). ──

/** Valeur d'une règle optionnelle rendue LISIBLE (un booléen se lit « Activée »/« Désactivée », pas
 *  « true ») — `RuleValue` est une union fermée booléen | nombre | chaîne. */
function ruleValueLabel(v: RuleValue): string {
  return typeof v === 'boolean' ? (v ? tr('codex.fiche.activee') : tr('codex.fiche.desactivee')) : String(v);
}

/** Section « % de Disponibilité » (LDB 59 l.25-30, `disponibilite.json::dispoPct`) — une sous-tête par
 *  classe (Limitée/Rare), % de réussite du Test (d100 ≤ %) par taille de colonie. */
function dispoPctSection(rows: Catalogue[typeof fichierDisponibilite]['dispoPct']): CodexSection {
  const rowsOut: CodexRow[] = [];
  for (const r of rows) {
    rowsOut.push({ t: 'sub', label: libelleDeValeur(availabilitySchema, r.availability) } as CodexRow);
    rowsOut.push({ t: 'kv', k: tr('codex.fiche.village'), v: `${r.pct.village} %` } as CodexRow);
    rowsOut.push({ t: 'kv', k: tr('codex.fiche.ville'), v: `${r.pct.ville} %` } as CodexRow);
    rowsOut.push({ t: 'kv', k: tr('codex.fiche.cite'), v: `${r.pct.cite} %` } as CodexRow);
  }
  return { title: tr('codex.fiche.deDisponibiliteTestD100ParTaille'), layout: 'list', rows: rowsOut };
}

/** Section « Ratios de Troc » (LDB 59 l.68-76, `disponibilite.json::barterRatios`) — pour chaque
 *  Disponibilité de l'objet DONNÉ, le ratio `give:get` contre chaque Disponibilité de l'objet ACQUIS. */
function barterRatiosSection(rows: Catalogue[typeof fichierDisponibilite]['barterRatios']): CodexSection {
  const rowsOut: CodexRow[] = [];
  for (const r of rows) {
    rowsOut.push({ t: 'sub', label: tr('codex.fiche.donne', { give: libelleDeValeur(availabilitySchema, r.give) }) } as CodexRow);
    for (const acquired of AVAILABILITIES) {
      const ratio = r.ratios[acquired];
      rowsOut.push({ t: 'kv', k: tr('codex.fiche.acquis', { acquired: libelleDeValeur(availabilitySchema, acquired) }), v: `${ratio.give} : ${ratio.get}` } as CodexRow);
    }
  }
  return { title: tr('codex.fiche.ratiosDeTrocDonneAcquis'), layout: 'list', rows: rowsOut };
}

/** Les paliers de la table de Surincantation `tableId`. VDM 10 l.205-215 ; CRB 070 l.81-91 */
function fichesDeSurincantation(tableId: string, cat: Catalogue): FicheDeSpec[] {
  const table = cat[surincantation.file]?.find((t) => t.id === tableId);
  if (!table) return [];
  return table.entries.map((r) => ({
    id: r.id, label: r.label, sub: tr('codex.fiche.drDepensesSurUneColonne'),
    meta: facts(
      fact(tr('codex.fiche.cibleAdditionnelle'), `+${r.targets}`),
      fact(tr('codex.fiche.degatEnPlus'), `+${r.damage}`),
      fact(tr('codex.fiche.porteeEtendue'), tr('codex.fiche.portee2', { range: r.range })),
      fact(tr('codex.fiche.zdeEtendue'), r.zone === 1 ? tr('codex.fiche.zdeListee') : `${r.zone} × ZdE`),
      fact(tr('codex.fiche.dureeProlongee'), r.duration === 1 ? tr('codex.fiche.dureeListee') : tr('codex.fiche.duree2', { duration: r.duration })),
    ),
    source: src(table.source, cat),
  }));
}

type SecretsDuPretire = NonNullable<EntreeDuDataset<'pregens'>['secrets']>;
type SecretDuPretire = SecretsDuPretire['auChoix'][number] | NonNullable<SecretsDuPretire['grand']>;

/** Le secret `secret` d'un prétiré, à son `chemin` : sa prose, puis ses effets. EDOC 145 l.508 */
const sectionDuSecret = (title: string, secret: SecretDuPretire, chemin: string, cat: Catalogue): CodexSection => ({
  title, layout: 'list',
  rows: [...(secret.desc ? [{ t: 'text' as const, text: secret.desc, porteur: { chemin: `${chemin}.desc` } }] : []), ...opRows([...(secret.ops ?? [])], undefined, cat)],
  ...(secret.maison && { maison: secret.maison }),
});

export const CATEGORIES_TABLES = {
  advancementCosts: {
    ordre: 'livre', label: 'codex.fiche.coutDesAugmentations', group: 'tables', cluster: 'codex.fiche.creationDePersonnage', sourceRef: 'LDB 07, CRB 045',
    build: (_bibliotheque, cat) => collectionDuCatalogue('advancementCosts', cat).map((b) => depuisEnveloppe(b, {
      sub: tr('codex.fiche.augmentationsDejaAchetees'),
      meta: facts(fact(tr('codex.fiche.coutCaracteristique'), b.coutCarac), fact(tr('codex.fiche.coutCompetence'), b.coutCompetence)),
    }, cat)),
  },
  disponibilite: {
    label: 'codex.fiche.disponibiliteTroc', group: 'tables', sourceRef: 'LDB 59',
    build: (_bibliotheque, cat) => {
      const d = cat[fichierDisponibilite];
      if (!d) return [];
      return [{
        id: d.id, label: tr('codex.fiche.disponibiliteTrocFaireSonMarche'),
        source: src(d.dispoPct[0]?.source, cat),
        sections: () => sections(dispoPctSection(d.dispoPct), barterRatiosSection(d.barterRatios)),
      }];
    },
  },
  sizes: {
    label: 'codex.fiche.taillesBarresParCategorie', group: 'tables', sourceRef: 'LDB 85',
    build: (_bibliotheque, cat) => {
      const s = cat[fichierTailles];
      if (!s) return [];
      const cats = (Object.keys(SIZE_ORDER) as SizeCategory[]).sort((a, b) => SIZE_ORDER[a] - SIZE_ORDER[b]);
      const table = (title: string, t: Record<string, number>, fmt: (n: number) => string): CodexSection => ({
        title, layout: 'list',
        rows: cats.map((c) => ({ t: 'kv', k: SIZE_LABEL[c], v: fmt(t[c]) }) as CodexRow),
      });
      return [{
        id: s.id, label: tr('codex.fiche.taillesBarresParCategorie'),
        sections: () => sections(
          table(tr('codex.fiche.cranDeTailleCRB'), s.cranCRB, (n) => String(n)),
          table(tr('codex.fiche.encombrementOccupeABordSelonLa'), s.shipboardEnc, (n) => tr('codex.fiche.enc', { n: n })),
          table(tr('codex.fiche.encombrementSurUnVehicule'), s.vehicleEnc, (n) => tr('codex.fiche.enc', { n: n })),
          table(tr('codex.fiche.empreinteDeGrilleParDefautCote'), s.footprintSide, (n) => tr('codex.fiche.caseS', { n: n, n2: n })),
        ),
      }];
    },
  },
  recolte: {
    label: 'codex.fiche.recolteDesCreatures', group: 'tables', sourceRef: 'ZI 41-50',
    build: (_bibliotheque, cat) => {
      const r = cat[fichierRecolte];
      if (!r) return [];
      const table = (title: string, rows: CodexRow[]): CodexSection => ({ title, layout: 'list', rows });
      return [depuisEnveloppe(r, {
        sections: () => sections(
          table(tr('codex.fiche.recolteCoutParRarete'), harvestRaritySchema.options.map((x) => ({ t: 'kv', k: libelleDeValeur(harvestRaritySchema, x), v: formatMoney(r.valeurParRarete[x]) }))),
          table(tr('codex.fiche.recolteDangerosite'), harvestDangerSchema.options.map((x) => ({ t: 'kv', k: libelleDeValeur(harvestDangerSchema, x), v: tr('codex.fiche.facteur', { n: r.facteurParDangerosite[x] }) }))),
          table(tr('codex.fiche.recolteSeuils'), harvestDangerSchema.options.map((x) => ({ t: 'kv', k: libelleDeValeur(harvestDangerSchema, x), v: tr('codex.fiche.recolteSeuil', { n: r.seuilParDangerosite[x] }) }))),
          table(tr('codex.fiche.recolteQuantite'), harvestSizeSchema.options.map((x) => ({ t: 'kv', k: libelleDeValeur(harvestSizeSchema, x), v: tr('codex.fiche.enc', { n: r.quantiteParTaille[x] }) }))),
          table(tr('codex.fiche.recolteConservation'), conservationSchema.options.map((x) => ({
            t: 'kv', k: libelleDeValeur(conservationSchema, x),
            v: [tr('codex.fiche.facteur', { n: r.facteurParConservation[x] }), ...(r.raretesVendables[x] ? [r.raretesVendables[x].map((y) => libelleDeValeur(harvestRaritySchema, y)).join(', ')] : [])].join(' · '),
          }))),
          table(tr('codex.fiche.recolteEvolution'), (['nonConservees', 'conservees'] as const).flatMap((x) => r.evolution[x].map((p) => ({
            t: 'kv' as const, k: tr(`codex.fiche.recolteEvolution.${x}`, { n: p.jours }), v: libelleDeValeur(etatDeRecolteSchema, p.etat),
          })))),
          chips(tr('codex.fiche.recolteMateriel'), r.conservation.materiel.map((id) => idRefRow('trappings', id, undefined, refLabelAuCatalogue('trappings', { id }, undefined, cat), cat))),
          table(tr('codex.fiche.recolteTestsDeConservation'), r.conservation.tests.map((x) => ({
            t: 'kv', k: skillInstanceLabel(x, cat), v: [DIFFICULTY_NAMES[x.difficulty], ...(x.trait ? [refLabelAuCatalogue('traits', x.trait, undefined, cat)] : []), ...(x.sauf ? [tr('codex.fiche.recolteSauf', { trait: refLabelAuCatalogue('traits', x.sauf, undefined, cat) })] : [])].join(' · '),
          }))),
          chips(tr('codex.fiche.recolteTests'), r.tests.map((x) => idRefRow('skills', x.id, x.spec, skillInstanceLabel(x, cat), cat))),
        ),
      }, cat)];
    },
  },
  dispersion: {
    ordre: 'livre', label: 'codex.fiche.dispersion', group: 'tables', sourceRef: 'LDB 14',
    build: (_bibliotheque, cat) => {
      const tableau = cat[dispersion.file];
      if (!tableau) return [];
      const de = deDeTirageDe<typeof dispersion>(tableau);
      return rangeesDe<typeof dispersion>(tableau).map((e) => ({
        id: e.id, label: tr('codex.fiche.dispersionResultat', { n: fourchette(e.min, e.max, facesDuDe(de)) }), sub: bandeAuDe(de, e.min, e.max),
        meta: facts(
          fact(tr('codex.fiche.dispersionDepuis'), libelleDeValeur(dispersion.depuisSchema, e.depuis)),
          fact(tr('codex.fiche.dispersionDecalage'), `(${e.dx}, ${e.dy})`),
        ),
      }));
    },
  },
  tableauCapricieux: {
    ordre: 'livre', label: 'codex.fiche.capricieux', group: 'tables', sourceRef: 'MSRC 45-52',
    build: (_bibliotheque, cat) => {
      const tableau = cat[capricieux.file];
      if (!tableau) return [];
      const de = deDeTirageDe<typeof capricieux>(tableau);
      return rangeesDe<typeof capricieux>(tableau).map((e) => ({
        id: e.id, label: tr('codex.fiche.capricieuxDR', { dr: avecSigne(e.dr) }), sub: bandeAuDe(de, e.min, e.max),
      }));
    },
  },
  reactionAuStatut: {
    ordre: 'livre', label: 'codex.fiche.reactionAuStatut', group: 'tables', sourceRef: 'LDB 08',
    build: (_bibliotheque, cat) => {
      const tableau = cat[reactionAuStatut.file];
      if (!tableau) return [];
      const de = deDeTirageDe<typeof reactionAuStatut>(tableau);
      return rangeesDe<typeof reactionAuStatut>(tableau).map((e) => ({
        id: e.id, label: libelleDeValeur(reactionAuStatut.issueDeReactionSchema, e.issue), sub: bandeAuDe(de, e.min, e.max),
      }));
    },
  },
  drunkenness: {
    ordre: 'livre', label: 'codex.fiche.ivresseTableau', group: 'tables', sourceRef: 'LDB 09',
    build: (_bibliotheque, cat) => {
      const tableau = cat[ivresse.file];
      if (!tableau) return [];
      const de = deDeTirageDe<typeof ivresse>(tableau);
      return rangeesDe<typeof ivresse>(tableau).map((e) => ({
        id: e.id, label: e.label, sub: bandeAuDe(de, e.min, e.max), desc: e.desc,
        meta: facts(fact(tr('codex.fiche.type'), libelleDeValeur(drunkennessOutcomeSchema, e.issue))),
        sections: () => sections(passiveSection(e.ops, tr('codex.fiche.effet'), cat), ...sectionsDesFlows(ivresse.file, tableau, ['gueuleDeBois'], cat)),
      }));
    },
  },
  encumbranceTiers: {
    ordre: 'livre', label: 'codex.fiche.surchargePaliersDEncombrement', group: 'tables', sourceRef: 'LDB 61, CRB 085',
    build: (_bibliotheque, cat) => collectionDuCatalogue('encumbranceTiers', cat).map((t) => depuisEnveloppe(t, {
      meta: facts(
        fact(tr('codex.fiche.penaliteDeMouvement'), t.immobile ? tr('codex.fiche.immobilise') : (t.movePenalty ? tr('codex.fiche.plancher2', { malus: t.movePenalty, plancher: t.moveFloor }) : tr('codex.fiche.aucune'))),
        fact(tr('codex.fiche.penaliteDAgilite'), !t.agilityPenalty ? null
          : t.agilityFloor == null ? String(t.agilityPenalty) : tr('codex.fiche.plancher2', { malus: -t.agilityPenalty, plancher: t.agilityFloor })),
        fact(tr('codex.fiche.fatigueDeVoyageEtatsExtenue'), t.travelFatigue || null),
      ),
    }, cat)),
  },

  grapple: {
    label: 'codex.fiche.empoignadeMecanique', group: 'tables', sourceRef: 'LDB 14',
    build: (_bibliotheque, cat) => {
      const g = cat[fichierEmpoignade];
      if (!g) return [];
      return [{
        id: g.id, label: tr('codex.fiche.empoignadeMecaniqueGameop'),
        source: src(g.source, cat),
        sections: () => sections(
          passiveSection(g.init, tr('codex.fiche.aLaToucheEmpetre'), cat),
          passiveSection(g.win.degats, tr('codex.fiche.testOpposeGagneInfligerDesDegats'), cat),
          passiveSection(g.win.empetrer, tr('codex.fiche.testOpposeGagneEmpetrerDavantage'), cat),
          passiveSection(g.win.liberer, tr('codex.fiche.testOpposeGagneSeLiberer'), cat),
        ),
      }];
    },
  },
  tablesDeSites: {
    label: 'codex.fiche.tablesDeSites', group: 'tables',
    build: (_bibliotheque, cat) => collectionDuCatalogue('tablesDeSites', cat).map((t) => {
      const fiche = ficheDeTableDeRefs(t, t, 'rangeesDeSite', cat);
      return { ...fiche, sections: () => sections(...fiche.sections(), t.modificateurs && {
        title: tr('codex.fiche.modificateurs'), layout: 'list',
        rows: t.modificateurs.map((m) => ({ t: 'kv', k: m.label, v: `${avecSigne(valeurSansActeur(m.mod, cat))} (${humanizeCondition(m.when, ETATS_DU_CODEX, false, cat)})` }) as CodexRow),
      }) };
    }),
  },
  rangeesDeSite: {
    ordre: 'livre', label: 'codex.fiche.rangeesDeSite', group: 'tables',
    // Vue en LECTURE des rangées (`rangeesDesSites`), groupée par table. Édition = catégorie « Tables de sites » (source unique).
    build: (_bibliotheque, cat) => rangeesDesSites(cat).map(({ table, rangee }) => depuisEnveloppe({ ...rangee, source: table.source }, {
      group: table.label,
      sub: bandeAuDe(deDeLaTableTiree(table), rangee.min, rangee.max),
      sections: () => sections(chips(tr('codex.fiche.fouilles'), rangee.fouilles.map((id) => idRefRow('activities', id, undefined, undefined, cat)))),
    }, cat)),
  },
  stakes: {
    // Enjeux des jets de cascade (#1117, collection #1681), groupés par cascade.
    label: 'codex.fiche.enjeuxDeJet', genre: 'codex.genre.enjeuxDeJet', group: 'tables', sourceRef: 'LDB 09/15/16/18/19/20/21/46/47/62/85 · AA 42-46 · MSRC 7 · MDG 09/12/13/14',
    build: (_bibliotheque, cat) => collectionDuCatalogue('stakes', cat).map((e) => depuisEnveloppe(e, {
      group: valeurFR(fichierEnjeux, 'cascade', e.cascade), desc: e.template?.replace(/\{\w+:[^|}]*\|([^}]*)\}/g, '$1'), sections: () => sections(regleChips(e.rule, cat)),
    }, cat)),
  },
  generateurs: {
    label: 'codex.fiche.generateurs', genre: 'codex.genre.generateurs', group: 'tables',
    // Ce qui nomme le générateur, en références inverses. MyEdO/game#7489
    build: (bibliotheque, cat) => collectionDuCatalogue('generateurs', cat).map((g) => depuisEnveloppe(g, { sections: () => sections(...sectionsDesFlows(fichierGenerateurs, g, ['sortie'], cat), ...reverseSections('generateurs', g.id, bibliotheque, cat)) }, cat)),
  },
  methodesDIntrigue: {
    label: 'codex.fiche.methodesDIntrigue', genre: 'codex.genre.methodesDIntrigue', group: 'tables',
    // Ce qui nomme la méthode, en références inverses. HEPG 51
    build: (bibliotheque, cat) => collectionDuCatalogue('methodesDIntrigue', cat).map((m) => depuisEnveloppe(m, { sections: () => sections(...sectionsDesFlows(fichierMethodesDIntrigue, m, ['complications'], cat), ...reverseSections('methodesDIntrigue', m.id, bibliotheque, cat)) }, cat)),
  },
  // ── Tables & gabarits éditables (E3a) ─────────────────────────────────────────
  careerLevels: {
    label: 'codex.fiche.niveauxDeCarriere', genre: 'codex.genre.niveauxDeCarriere', group: 'tables',
    // Le `label` reste composé par `entryKey` (même composition côté éditeur `CodexEdit`) : un même
    // libellé de niveau sert plusieurs carrières, il n'identifie rien à lui seul. L'`id`, lui, est
    // celui de la DONNÉE (#1467 L1b V-P1) — le registre ne recompose plus d'identité.
    build: (_bibliotheque, cat) => collectionDuCatalogue('careerLevels', cat).map((lv) => {
      const places = projectionsDuNiveau(lv, cat);
      const caracteristiques = [...new Set(places.flatMap(({ characteristics }) => characteristics))];
      return depuisEnveloppe(lv, {
        label: entryKey(lv, cat),
        sub: libelleDuStatut(lv.statut), group: ouListe([...new Set(places.map(({ carriere: career }) => libelleDe('careers', career.id, cat)))]),
        sections: () => sections(
          caracteristiques.length ? { title: tr('codex.fiche.caracteristiquesAvancees'), layout: 'chips', rows: charRefRows(caracteristiques) } : null,
          chips(tr('codex.fiche.competences'), lv.skills.map((a) => advancementRow('skills', a, cat))),
          chips(tr('codex.fiche.talents'), lv.talents.map((a) => advancementRow('talents', a, cat))),
          chips(tr('codex.fiche.traits'), (lv.traits ?? []).map((id) => idRefRow('traits', id, undefined, undefined, cat))),
          trappingChips(tr('codex.fiche.possessions'), lv.trappings, cat),
          trappingChips(tr('codex.fiche.possessionsRequises'), possessionsRequisesDe(lv), cat),
        ),
      }, cat);
    }),
  },
  eyes: {
    label: 'codex.fiche.couleurDesYeux', group: 'tables', cluster: 'codex.fiche.creationDePersonnage',
    build: (_bibliotheque, cat) => couleursDuTableau('yeux', cat),
  },
  hairs: {
    label: 'codex.fiche.couleurDesCheveux', group: 'tables', cluster: 'codex.fiche.creationDePersonnage',
    build: (_bibliotheque, cat) => couleursDuTableau('cheveux', cat),
  },
  weatherTemperatures: {
    ordre: 'livre', label: 'codex.fiche.temperatures', genre: 'codex.genre.temperatures', group: 'tables',
    build: (_bibliotheque, cat) => collectionDuCatalogue('weatherTemperatures', cat).map((t) => ({
      id: t.id, label: t.label, source: src(t.source, cat),
      meta: facts(fact(tr('codex.fiche.temperature'), testDeTemperature(t, cat)), fact(tr('codex.fiche.equipementQuiProtege'), equipementDeTemperature(t))),
      sections: () => sections(spellFlowSection(t.consequence, ETATS_DU_CODEX, tr('codex.fiche.consequences'), cat)),
    })),
  },
  raceAppearance: {
    label: 'codex.fiche.apparences', group: 'tables', cluster: 'codex.fiche.creationDePersonnage',
    build: (_bibliotheque, cat) => collectionDuCatalogue('raceAppearance', cat).map((r) => ({ id: r.id, label: r.label })),
  },
  pregens: {
    label: 'codex.fiche.preTires', genre: 'codex.genre.preTires', group: 'tables', cluster: 'codex.fiche.creationDePersonnage',
    build: (_bibliotheque, cat) => collectionDuCatalogue('pregens', cat).map((p) => {
      const actuelle = garanti(carriereActuelle({ carrieres: p.carrieres }), p.id, 'carrière actuelle du pré-tiré');
      return depuisEnveloppe(p, {
        sub: join(libelleDe('species', p.species.id, cat), careerLabelFor({ career: actuelle.id, appearance: { sex: p.sex } }, cat), tr('codex.fiche.niveau2', { level: actuelle.niveau })),
        meta: facts(fact(tr('codex.fiche.motivation'), refLabelAuCatalogue('motivations', p.motivation, undefined, cat))),
        sections: () => sections(
          p.secrets?.grand ? sectionDuSecret(tr('codex.fiche.grandSecret', { secret: p.secrets.grand.label }), p.secrets.grand, 'secrets.grand', cat) : null,
          ...(p.secrets?.auChoix ?? []).map((x, i) => sectionDuSecret(tr('codex.fiche.secretAuChoix', { secret: x.label }), x, `secrets.auChoix[${i}]`, cat)),
        ),
      }, cat);
    }),
  },
  oups: {
    ordre: 'livre', label: 'codex.fiche.oups', group: 'tables',
    build: (_bibliotheque, cat) => {
      if (!cat[fichierOups]) return [];
      const de = oupsDie(cat);
      const incidentTire = tableDIncidentDeTir(cat);
      return collectionDuCatalogue('oups', cat).filter((o) => !incidentTire || o.kind !== 'misfire').map((o) => depuisEnveloppe(o, {
        sub: o.kind !== 'misfire' ? bandeAuDe(de, o.min, o.max) : tr('codex.fiche.horsTableArmeAPoudreNoire'),
        meta: facts(fact(tr('codex.fiche.type'), valeurFR(fichierOups, 'kind', o.kind))),
      }, cat));
    },
  },
  issuesDIncidentDeTir: {
    ordre: 'livre', label: 'codex.fiche.issuesDIncidentDeTir', group: 'tables',
    // CRB 036 l.108-113 ; DPG 27 l.14-18 ; DPG 30 l.161-167
    build: (_bibliotheque, cat) => [...tablesDIncidentDeTir(cat).values()].flatMap((table) =>
      table.entries.map((o) => depuisEnveloppe(o, { sub: bandeAuDe(deDeLaTableTiree(table), o.min, o.max) }, cat))),
  },
  activities: {
    label: 'codex.fiche.activites', genre: 'codex.genre.activites', group: 'tables',
    // LDB 23, EDOC 048-054, MDG 15, ADE II 08
    build: (_bibliotheque, cat) => collectionDuCatalogue('activities', cat).map((a) => [a, testCombine(a)] as const).map(([a, combine]) => depuisEnveloppe(a, {
      sub: a.contexts.map((c) => valeurFR(fichierActivites, 'contexts', c)).join(', '),
      meta: facts(
        fact(tr('codex.fiche.testsAuChoix'), voiesDeclarees(a).map((v) => epreuveDite(v.test, v.difficulty, cat)).join(' / ') || null),
        fact(tr('codex.fiche.testCombine'), combine ? epreuveDite(combine.test, combine.difficulty, cat) : null),
        fact(tr('codex.fiche.difficulte'), a.difficulty ? libelleDeDifficulte(a.difficulty, coeurDeLaPartie(cat)) : null),
        fact(tr('codex.fiche.activitesRequises'), typeof a.temps?.activites === 'number' && a.temps.activites > 1 ? String(a.temps.activites) : null),
        fact(tr('codex.fiche.testEtendu'), valeurDuTestEtendu(a, cat)),
        fact(tr('codex.fiche.testSiEtat'), a.testSiEtat ? refLabelAuCatalogue('etats', a.testSiEtat, undefined, cat) : null),
        fact(tr('codex.fiche.recuperationAuCamp'), a.recuperationAuCamp ? libelleDeDifficulte(a.recuperationAuCamp, coeurDeLaPartie(cat)) : null),
        ...[ouvrageFixeDe(a) ?? []].flat().flatMap((o) => [
          fact(tr('codex.fiche.rendement'), o.rendement ? tr('codex.fiche.rendementParDR', { parDR: o.rendement.parDR, max: o.rendement.max }) : null),
          fact(tr('codex.fiche.degresDEchec'), o.degresDEchec?.map((p) => tr('codex.fiche.objetDesEchecs', { n: p.aPartirDe, objet: refLabelAuCatalogue('trappings', p.objet, undefined, cat) })).join(' · ') ?? null),
          ...(o.options ?? []).map((g) => fact(g.label, valeurDuGroupeDOptions(o, g, cat))),
        ]),
      ),
      sections: () => sections(
        chips(tr('codex.fiche.testsAuChoixListe'), [...voiesDeclarees(a), ...(combine ? [combine] : [])].flatMap(({ test: t }) => (t.skill ? [idRefRow('skills', t.skill.id, t.skill.spec, undefined, cat)] : charRefRows([t.characteristic])))),
        chips(tr('codex.fiche.competenceLibre'), (a.freeSkill ?? []).map((s) => idRefRow('skills', s.id, s.spec, undefined, cat))),
        passiveSection(a.reussite, tr('codex.fiche.effetDeReussite'), cat),
        spellFlowSection(a.flow, ETATS_DU_CODEX, tr('codex.fiche.consequences'), cat),
        ...sectionsDesFlows(fichierActivites, a, ['ouvrage'], cat),
        outcomeBandsSection(a.issues, cat),
        regleChips(a.rule, cat),
      ),
    }, cat)),
  },
  // ── Datasets-OBJETS uniques (E3b) : config de création (objet) + banque de noms (Record par race) ──
  details: {
    label: 'codex.fiche.detailsDeCreation', group: 'tables', cluster: 'codex.fiche.creationDePersonnage', sourceRef: 'LDB 05',
    // UNE seule entrée (objet `details.json`) — Âge/Taille de chaque document de race + textes d'aide.
    build: (_bibliotheque, cat) => {
      const details = cat[fichierDetails];
      if (!details) return [];
      return [{
        id: details.id, label: tr('codex.fiche.detailsDeCreation'),
        sections: () => sections({
          title: tr('codex.fiche.jetsDAgeDeTaille'), layout: 'list',
          rows: collectionDuCatalogue('races', cat).map((race) => ({
            t: 'kv', k: race.label,
            v: tr('codex.fiche.ageTailleCm', { v: formatDice(race.age.dice), v2: formatDice(race.taille.dice) }),
          } as CodexRow)),
        }),
      }];
    },
  },
  semencesDeScene: {
    label: 'codex.fiche.semencesDeScene', group: 'tables',
    // UNE seule entrée (objet `fichierSemencesDeScene`) — ce qu'une scène NEUVE reçoit à sa création
    // (`emptyScene`, `noyau/monde/scene.ts`). Les valeurs s'ÉDITENT ici (atelier, `edit.object: 'single'`).
    build: (_bibliotheque, cat) => {
      const semencesDeScene = cat[fichierSemencesDeScene];
      if (!semencesDeScene) return [];
      return [{
        id: 'semences-de-scene', label: tr('codex.fiche.semencesDeScene'),
        sections: () => sections({
          title: tr('codex.fiche.ceQuUneSceneNeuveRecoit'), layout: 'list',
          rows: [
            { t: 'kv', k: tr('codex.fiche.ambiance'), v: semencesDeScene.ambiance },
            { t: 'kv', k: tr('codex.fiche.metresParCase'), v: `${semencesDeScene.metresPerTile} m` },
            // Absent = `auto` : l’éclairage suit l’horloge (même convention que `Scene.ambientLight`).
            { t: 'kv', k: tr('codex.fiche.eclairage'), v: semencesDeScene.ambientLight ?? tr('codex.fiche.automatiqueSuitLHorloge') },
            { t: 'kv', k: tr('codex.fiche.solDeDepart'), v: refLabelAuCatalogue('terrains', semencesDeScene.terrain, undefined, cat) },
            { t: 'kv', k: tr('codex.fiche.matieresDeRelief'), v: Object.entries(semencesDeScene.reliefDefaults).map(([part, mat]) => `${libelleDuChamp(part, { noeud: reliefDefaultsSchema, niveau: 'profondeur' }, cat)} : ${matiereLabel(mat.id, cat)}`).join(' · ') },
            { t: 'kv', k: tr('codex.fiche.toiture'), v: tr('codex.fiche.combleEtageS', { material: matiereLabel(semencesDeScene.roofDefaults.material.id, cat), pitchDeg: semencesDeScene.roofDefaults.pitchDeg, riseMaxStoreys: semencesDeScene.roofDefaults.riseMaxStoreys }) },
          ],
        }),
      }];
    },
  },
  defautsDeCompilation: {
    label: 'codex.fiche.defautsDeCompilation', group: 'tables',
    // UNE seule entrée (objet `defauts-de-compilation.json`) — ce que le compilateur de scène pose
    // quand l'auteur laisse le terrain implicite (`noyau/mapSpec.ts`). Éditable ici (`edit.object: 'single'`).
    build: (_bibliotheque, cat) => {
      const defautsDeCompilation = cat[fichierDefautsDeCompilation];
      if (!defautsDeCompilation) return [];
      return [{
        id: 'defauts-de-compilation', label: tr('codex.fiche.defautsDeCompilation'),
        sections: () => sections({
          title: tr('codex.fiche.ceQueLeCompilateurPoseA'), layout: 'list',
          rows: [
            { t: 'kv', k: tr('codex.fiche.cheminDeRonde'), v: refLabelAuCatalogue('terrains', defautsDeCompilation.cheminDeRonde, undefined, cat) },
            { t: 'kv', k: tr('codex.fiche.masseDUnMurPlein'), v: refLabelAuCatalogue('terrains', defautsDeCompilation.masse, undefined, cat) },
            { t: 'kv', k: tr('codex.fiche.pontDeNavire'), v: refLabelAuCatalogue('terrains', defautsDeCompilation.pont, undefined, cat) },
            { t: 'kv', k: tr('codex.fiche.large'), v: refLabelAuCatalogue('terrains', defautsDeCompilation.large, undefined, cat) },
            { t: 'kv', k: tr('codex.fiche.plancherDEmprise'), v: refLabelAuCatalogue('terrains', defautsDeCompilation.plancherDEmprise, undefined, cat) },
            { t: 'kv', k: tr('codex.fiche.enversDEmprise'), v: refLabelAuCatalogue('materials', defautsDeCompilation.enversDEmprise, undefined, cat) },
          ],
        }),
      }];
    },
  },
  races: {
    label: 'codex.fiche.races', group: 'tables', cluster: 'codex.fiche.creationDePersonnage',
    build: (_bibliotheque, cat) => collectionDuCatalogue('races', cat).map((pool) => depuisEnveloppe(pool, {
      sub: pool.firstNamePrefixes && pool.firstNameSuffixes
        ? tr('codex.fiche.composantesDePrenoms', { racines: pool.firstNamePrefixes.length, terminaisons: pool.firstNameSuffixes.length })
        : tr('codex.fiche.noms2', { length: pool.maleFirstNames.length, length2: pool.femaleFirstNames.length, length3: pool.lastNames.length }),
      sections: () => sections(
        // RESTE ASSUMÉ : une rangée porte la LISTE entière (`join(', ')`), pas un nom — en pastille
        // elle ferait une pastille géante. Éclater la donnée en une pastille par nom est un chantier
        // de DONNÉES, hors #1392 Lot E.
        pool.maleFirstNames.length ? { title: tr('codex.fiche.prenomsMasculins'), layout: 'chips', rows: [{ t: 'text', text: pool.maleFirstNames.join(', ') }] } : null,
        pool.femaleFirstNames.length ? { title: tr('codex.fiche.prenomsFeminins'), layout: 'chips', rows: [{ t: 'text', text: pool.femaleFirstNames.join(', ') }] } : null,
        pool.lastNames.length ? { title: tr('codex.fiche.nomsDeFamille'), layout: 'chips', rows: [{ t: 'text', text: pool.lastNames.join(', ') }] } : null,
        pool.firstNamePrefixes ? { title: tr('codex.fiche.racinesDePrenoms'), layout: 'chips', rows: [{ t: 'text', text: pool.firstNamePrefixes.join(', ') }] } : null,
        pool.firstNameMiddles ? { title: tr('codex.fiche.medianesDePrenoms'), layout: 'chips', rows: [{ t: 'text', text: pool.firstNameMiddles.join(', ') }] } : null,
        pool.firstNameSuffixes ? { title: tr('codex.fiche.terminaisonsDePrenoms'), layout: 'chips', rows: [{ t: 'text', text: pool.firstNameSuffixes.join(', ') }] } : null,
        pool.lastNamePrefixes ? { title: tr('codex.fiche.racinesDeNoms'), layout: 'chips', rows: [{ t: 'text', text: pool.lastNamePrefixes.join(', ') }] } : null,
        pool.lastNameEndings ? { title: tr('codex.fiche.terminaisonsDeNoms'), layout: 'chips', rows: [{ t: 'text', text: pool.lastNameEndings.join(', ') }] } : null,
      ),
    }, cat)),
  },
  obsessions: {
    ordre: 'livre', label: 'codex.fiche.obsessionsTable', group: 'tables',
    build: (_bibliotheque, cat) => collectionDuCatalogue('obsessions', cat).map((o) => ({
      id: o.id, label: refLabelAuCatalogue('groups', { id: o.id }, undefined, cat), sub: bandeAuDe(obsessionsDie(cat), o.min, o.max),
    })),
  },
  talentsAleatoires: {
    label: 'codex.fiche.talentsAleatoires', group: 'tables',
    build: (_bibliotheque, cat) => collectionDuCatalogue('talentsAleatoires', cat).map((t) => ficheDeTableDeRefs(t, t, 'talents', cat)),
  },
  carrieresAleatoires: {
    label: 'codex.fiche.carrieresAleatoires', group: 'tables',
    build: (_bibliotheque, cat) => collectionDuCatalogue('carrieresAleatoires', cat).map((t) => ficheDeTableDeRefs(t, porteurDuDeDeCarrieres(t, cat), 'careers', cat)),
  },
  especesAleatoires: {
    label: 'codex.fiche.especesAleatoires', group: 'tables',
    build: (_bibliotheque, cat) => collectionDuCatalogue('especesAleatoires', cat).map((t) => ficheDeTableDeRefs(t, t, 'especes', cat)),
  },
  cargaisonsAleatoires: {
    label: 'codex.fiche.cargaisonsAleatoires', group: 'tables',
    build: (_bibliotheque, cat) => collectionDuCatalogue('cargaisonsAleatoires', cat).map((t) => ficheDeTableDeRefs(t, t, 'cargoes', cat)),
  },
  mutationNature: {
    label: 'codex.fiche.mutationNature', group: 'tables',
    build: (_bibliotheque, cat) => collectionDuCatalogue('mutationNature', cat).map((t) => ficheDeTableDeRefs(t, t, 'mutationTables', cat)),
  },
  reglesOptionnelles: {
    // V9 #1318 : le catalogue des règles optionnelles est une DONNÉE (`reglesOptionnelles.json`) —
    // exposé/éditable ici comme tout catalogue. Le panneau in-game reste la porte de la VALEUR jouée
    // (surcharge runtime persistée) ; cette fiche montre le catalogue lui-même.
    label: 'codex.fiche.reglesOptionnelles', genre: 'codex.genre.reglesOptionnelles', group: 'tables',
    build: (_bibliotheque, cat) => collectionDuCatalogue('reglesOptionnelles', cat).map((r) => depuisEnveloppe(r, {
      sub: r.group, desc: r.hint,
      meta: facts(
        fact(tr('codex.fiche.ref'), r.citation),
        fact(tr('codex.fiche.controle'), valeurFR(fichierReglesOptionnelles, 'kind', r.kind)),
        fact(tr('codex.fiche.defaut'), ruleValueLabel(r.default)),
        fact(tr('codex.fiche.valeurs'), r.kind === 'mode' ? r.options.join(' · ') : null),
        fact(tr('codex.fiche.bornes'), r.kind === 'param' ? tr('codex.fiche.deA', { min: r.min, max: r.max, v: r.step ? tr('codex.fiche.pasDe', { step: r.step }) : '' }) : null),
        fact(tr('codex.fiche.actionAttachee'), r.action ? tr('codex.fiche.si', { label: r.action.label, v: ruleValueLabel(r.action.when) }) : null),
      ),
      sections: () => sections(effectsSection(r.effects, ETATS_DU_CODEX, tr('codex.fiche.effetsDeclenches'), cat)),
    }, cat)),
  },
  surincantation: {
    label: 'codex.fiche.tableauDeSurincantationVdm', group: 'tables', sourceRef: 'VDM 10-13',
    build: (_bibliotheque, cat) => fichesDeSurincantation('surincantation', cat),
  },
  surincantationCrb: {
    label: 'codex.fiche.tableauDeSurincantationCrb', group: 'tables', sourceRef: 'CRB 070',
    build: (_bibliotheque, cat) => fichesDeSurincantation('surincantation-crb', cat),
  },
} satisfies Partial<Record<CleCodex, CodexCategorySpec>>;

/** Un tableau de couleur : son dé, et une section par document de race, ses rangées à leur fourchette. */
function couleursDuTableau(tableau: TableauDeCouleur, cat: Catalogue): FicheDeSpec[] {
  const table = documentDuTableau(tableau, cat);
  if (!table) return [];
  const de = deDuTableauDeCouleur(tableau, cat);
  return [depuisEnveloppe(table, {
    sub: formatDice(de),
    sections: () => sections(...collectionDuCatalogue('races', cat).map((race): CodexSection => ({
      title: race.label, layout: 'list',
      rows: race[tableau].entries.map((r) => ({ t: 'kv', k: bandeAuDe(de, r.min, r.max), v: r.label })),
    }))),
  }, cat)];
}
