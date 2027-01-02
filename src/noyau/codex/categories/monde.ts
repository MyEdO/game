/** Les catégories du Codex : le monde : créatures, lieux, navires et factions. */

import { type Catalogue, type EntreeDuDataset, coeurDeLaPartie, collectionDuCatalogue, entreeDe, libelleDe } from '../../../data/schemas/catalogue/catalogue';
import {
  charAbr,
  refLabel as refLabelAuCatalogue,
  skillRefLabel,
  talentRefLabel,
  testSkillLabel as testSkillLabelAuCatalogue,
} from '../../../data/schemas/catalogue/libelles';
import { type AmenagementsDuNiveau, type MarqueDeSorte, type NiveauDEtablissement, consecrationSchema } from '../../../data/schemas/grammaire/etablissement';
import { t as tr } from '../../../i18n';
import { libelleDeValeur } from '../../../data/schemas/grammaire/meta';
import { formatMoney, fromBrass, libelleDuStatut } from '../../../engine/money';
import { humanizeCondition } from '../mots/conditions';
import { humanizeFlowSentence } from '../mots/flux';
import { humanizeFormula } from '../mots/nombres';
import { humanizeOp } from '../humanize';
import { availabilitySchema, qualiteDeReposSchema } from '../../../data/schemas/grammaire/valeurs/enums';
import { avecSigne } from '../../../lib/avecSigne';
import { valeurOuTiret } from '../../../lib/valeurOuTiret';
import type { z } from 'zod';
import { troupeSchema } from '../../../data/schemas/grammaire/releveGeographique';
import type { TraitPose } from '../../../data/schemas/grammaire/reference';
import type { NomDIndividu } from '../../../engine/psych/ciblage';
import {
  type CodexCategorySpec,
  type CodexFact,
  type FicheDeSpec,
  type CodexRow,
  type CodexSection,
  ETATS_DU_CODEX,
  advancementRow,
  cargoRow,
  chips,
  depuisEnveloppe,
  epreuveDite,
  fact,
  factNomme,
  facts,
  intitule,
  idRefRow,
  join,
  matiereLabel,
  priceLabel,
  regleChips,
  reverseSections,
  sectionARubriques,
  sectionDesReparations,
  sections,
  signedFact,
  traitItem,
  trappingChips,
  valeurDeCharge,
  valeurFR,
} from '../fiche';
import { traitLisible } from '../../../engine/traits/dispatch';
import { libelleDeLOption } from '../../../engine/gabaritsDeCreature';
import { CHAR_KEYS, CHAR_LABELS, COUVERT_DIFFICULTES, type CharKey, libelleDeDifficulte, montantAffiche } from '../../../engine/types';
import { woundsForSize } from '../../../engine/size';
import { catalogueDuProcessus } from '../../../data/catalogueDuProcessus';
import { isNamed, tailleDuProfil } from '../../../data/schemas/catalogue/porteurs';
import { bonus } from '../../../engine/characteristics';
import { harvestProfileFor } from '../../recolteDeLaCreature';
import { costPerEnc } from '../../../engine/harvest';
import { type TraitList, isOptionalNote } from '../../../engine/statEntry';
import { competencesLuesSous } from '../../../data/schemas/catalogue/ids';
import { harvestDangerSchema, harvestRaritySchema, trappingCategorieSchema } from '../../../data/schemas/grammaire/valeurs/recolte';
import { garanti } from '../../../lib/garanti';
import { attitudeSchema } from '../../../data/schemas/grammaire/faction';
import { procedureDeVoieSchema } from '../../../data/schemas/defs/voyage/voies-de-deplacement';
import { effectsSection, passiveSection, surincantationSection } from '../describe';
import { metierDAcheteurSchema, qualitesMinimalesSchema, uniteAchetableSchema } from '../../../data/schemas/grammaire/offreDuMarchand';
import { file as fichierMarchands } from '../../../data/schemas/defs/commerce/merchants';
import { rangeesDeQualites } from './equipement';
import { file as fichierLieuxServices } from '../../../data/schemas/defs/lieux/lieux-services';
import { file as fichierProfilsDeVoyage } from '../../../data/schemas/defs/voyage/profils-de-voyage';
import { sectionsDesFlows } from '../flowsDesChamps';
import { file as fichierRegles } from '../../../data/schemas/defs/regles/regles';
import { bookContents, libelleDUnEnginAuCodex } from '../relations';
import { chargeDiscriminee, metaPourFichier } from '../../../data/schemas/validate';
import { file as fichierMateriaux } from '../../../data/schemas/defs/scene/materials';
import { libelleDuChamp } from '../editFields';
import { file as fichierTerrains } from '../../../data/schemas/defs/scene/terrains';
import { terrainStopsOrdonnes } from '../../monde/terrain';
import { buildingAnchorSchema, file as fichierBatiments } from '../../../data/schemas/defs/lieux/buildings';
import { file as fichierGroupesDePlace } from '../../../data/schemas/defs/scene/groupes-de-place';
import { genreDeMaisonSchema } from '../../../data/schemas/grammaire/bati';
import { architectureSchema, file as fichierModelesDeBatiment, palierSchema } from '../../../data/schemas/defs/scene/modeles-de-batiment';
import { file as fichierMetiersDeMaison } from '../../../data/schemas/defs/scene/metiers-de-maison';
import { file as fichierTrainsDeVie } from '../../../data/schemas/defs/scene/trains-de-vie';
import { fichePossedee } from '../../../engine/navalTraits';
import { deDeLaTableTiree, fourchette } from '../../../engine/tables';
import { sizeCategorySchema } from '../../../data/schemas/grammaire/valeurs/profil';
import { libelleDuBord } from '../../monde/fireArc';
import { couvertDepuisDifficulte } from '../../../engine/cover';
import { formatDice } from '../../../engine/dice';
import { isEchangeable } from '../../../engine/cargo';
import { dataLabel } from '../../../data/schemas/dataLabel';
import { file as fichierCargaisons } from '../../../data/schemas/defs/commerce/cargoes';
import { rangeesEnVigueur } from '../../../engine/reglesChiffrees';
import type { CleCodex } from '../../../data/schemas/_cles-de-dataset.generated';
import type { Passage } from '../../../data/schemas/grammaire/passage';
import { opRows } from '../opRows';
import { type Integrite, issueDuRisqueSchema } from '../../../data/schemas/grammaire/integrite';
import { voiesDuTestAuChoix } from '../../../engine/voiesDuTest';


/** Les noms des Compétences `ids`. */
const nomsDesCompetences = (ids: readonly string[], cat: Catalogue): string => ids.map((id) => refLabelAuCatalogue('skills', { id }, undefined, cat)).join(', ');

/** Un choix d'aménagements en clair : combien, et les libellés des marques de la sorte entre lesquelles choisir, ou ce que le
 *  lieu consacre. ADE3 06 l.42 */
const amenagementEnClair = ({ count: nombre = 1, parmi, consacre }: AmenagementsDuNiveau, marques: readonly MarqueDeSorte[]): string => (consacre
  ? tr('codex.fiche.consecrationDuNiveau', { quoi: libelleDeValeur(consecrationSchema, consacre) })
  : tr('codex.fiche.amenagementDuNiveau', { n: nombre, options: (parmi ?? []).map((id) => garanti(marques.find((m) => m.id === id), id, 'marque de la sorte').label).join(', ') }));

/** Un niveau d'une sorte d'établissement en clair : son coût (montant et objets), son prérequis, ses choix d'aménagement
 *  parmi les `marques` de la sorte, et ce qu'il apporte. */
function niveauEnClair(n: NiveauDEtablissement, marques: readonly MarqueDeSorte[], cat: Catalogue): string {
  const brass = n.price.montant.brass;
  return [
    tr('codex.fiche.coutDuNiveau', { cout: typeof brass === 'number' ? formatMoney(fromBrass(brass)) : humanizeFormula(brass, cat) }),
    ...(n.price.objets ?? []).map((o) => ('objet' in o
      ? tr('codex.fiche.objetsDuNiveau', { n: o.count, objet: refLabelAuCatalogue('trappings', o.objet, undefined, cat) })
      : tr('codex.fiche.fretDuNiveau', { enc: o.enc, cargo: libelleDe('cargoes', o.cargo.id, cat) }))),
    ...(n.prerequis ? [tr('codex.fiche.prerequisDuNiveau', { condition: humanizeCondition(n.prerequis, [], false, cat) })] : []),
    ...(n.apporte?.rest ? [tr('codex.fiche.reposDuNiveau', { qualite: libelleDeValeur(qualiteDeReposSchema, n.apporte.rest.qualiteDuRepos) })] : []),
    ...(n.apporte?.ravitaillement !== undefined ? [tr('codex.fiche.ravitaillementDuNiveau', { n: avecSigne(n.apporte.ravitaillement) })] : []),
    ...(n.apporte?.atelier ? [tr('codex.fiche.atelierDuNiveau', { competences: nomsDesCompetences(n.apporte.atelier.skills, cat), mod: avecSigne(n.apporte.atelier.mod ?? 0) })] : []),
    ...(n.apporte?.atelier?.materiauxOfferts ? [tr('codex.fiche.materiauxDuNiveau', { competences: nomsDesCompetences(n.apporte.atelier.materiauxOfferts, cat) })] : []),
    ...(n.amenagements ?? []).map((a) => amenagementEnClair(a, marques)),
    ...(n.apporte?.avantages ?? []).flatMap((a) => (a.ops ?? []).map((op) => humanizeOp(op, cat))),
    ...(n.apporte?.sousGarde ? [tr('codex.fiche.sousGardeDuNiveau')] : []),
    ...(n.apporte?.ecurie ? [tr('codex.fiche.ecurieDuNiveau')] : []),
    ...(n.apporte?.entretien ? [tr('codex.fiche.entretienDuNiveau')] : []),
  ].join(' · ');
}
/** Des hommes d'armes et leur qualité. MSRC 40 l.267-272 */
const troupeEnClair = (t: z.output<typeof troupeSchema>): string => `${t.effectif} (${libelleDeValeur(troupeSchema.shape.qualite, t.qualite)})`;

/** Ce que le Spécial `sp` d'un jeu de taverne change pour qui possède son Talent. NADJ 55 l.9 ; NADJ 60 l.19 ; NADJ 62 l.9 */
function effetDuSpecial(sp: NonNullable<EntreeDuDataset<'tavernGames'>['specials']>[number], cat: Catalogue): string {
  switch (sp.effet) {
    case 'cran': return tr('codex.fiche.cranPlusFacile', { steps: sp.steps });
    case 'difficulte': return libelleDeDifficulte(sp.difficulty, coeurDeLaPartie(cat));
    case 'des': return tr('codex.fiche.desDePlusParNiveau', { n: sp.parNiveau });
    case 'unites': return tr('codex.fiche.ecartDesUnites', { n: sp.ecart });
  }
}

const propLabel = (id: string, cat: Catalogue): string => libelleDe('props', id, cat);
/** Rangées d'une `TraitList` par id, libellé joueur (`traitLisible`, l'individu nommé par `nomDIndividu`). */
export const traitRefRows = (traits: readonly TraitPose[] | null | undefined, nomDIndividu: NomDIndividu | undefined, cat: Catalogue): CodexRow[] =>
  (traits ?? []).map((t) => idRefRow('traits', t.id, undefined, traitLisible(t, nomDIndividu, cat), cat));

type GabaritDeCreature = EntreeDuDataset<'creatureTemplates'>;
/** Les Compétences d'un gabarit, sous leur bonus. CRB 113 l.19 */
const competencesDeGabaritRows = (groupes: GabaritDeCreature['skills'], cat: Catalogue): CodexRow[] =>
  (groupes ?? []).flatMap(({ plus, emplacements }) => [{ t: 'sub', label: avecSigne(plus) } as CodexRow, ...emplacements.map((e) => advancementRow('skills', e, cat))]);
/** Une option d'un gabarit : ce qu'elle donne, puis l'option qu'elle requiert et les créatures qui la prennent. TT 03 l.425, l.443 */
const optionDeGabaritRow = (o: NonNullable<GabaritDeCreature['options']>[number], options: NonNullable<GabaritDeCreature['options']>, cat: Catalogue): CodexRow => {
  const requise = options.find((x) => x.id === o.requiert?.id);
  const conditions = [
    ...(requise ? [tr('codex.fiche.optionAvec', { option: libelleDeLOption(requise, cat) })] : []),
    ...(o.pour ?? []).map((id) => refLabelAuCatalogue('creatures', { id }, undefined, cat)),
  ];
  return { t: 'kv', k: libelleDeLOption(o, cat), v: conditions.join(', ') || '—' };
};
/** Ce qu'un gabarit de créature change au profil qui le prend. CRB 113 ; TT 03 l.365-487 ; TT 10 l.95-227 */
const gabaritDeCreatureAuCodex = (g: GabaritDeCreature, cat: Catalogue): Pick<FicheDeSpec, 'group' | 'meta' | 'sections'> => {
  const valeurs = CHAR_KEYS.flatMap((k): [CharKey, string][] => {
    const [bonusDuGabarit, fixee] = [g.characteristics[k], g.caracteristiquesFixees?.[k]];
    if (fixee !== undefined) return [[k, tr('codex.fiche.valeurFixee', { n: fixee })]];
    if (g.moitie?.characteristics?.includes(k)) return [[k, tr('codex.fiche.valeurDeMoitie')]];
    return bonusDuGabarit === undefined ? [] : [[k, avecSigne(bonusDuGabarit)]];
  });
  const creatures = (ids: readonly string[] | undefined) => (ids ?? []).map((id) => idRefRow('creatures', id, undefined, undefined, cat));
  const memeGroupe = g.exclusif === undefined ? [] : collectionDuCatalogue('creatureTemplates', cat).filter((x) => x.exclusif === g.exclusif && x.id !== g.id);
  return {
    group: g.source && entreeDe('books', g.source.book, cat)?.label,
    meta: facts(
      fact('codex.fiche.mouvement', g.movement === undefined ? undefined : avecSigne(g.movement)),
      fact('codex.fiche.gabaritRequis', g.requiert && refLabelAuCatalogue('creatureTemplates', g.requiert, undefined, cat)),
    ),
    sections: () => sections(
      { title: tr('codex.fiche.caracteristiquesDuGabarit'), layout: 'grid', rows: valeurs.map(([k, v]) => ({ t: 'kv', k: charAbr(k, cat), v, kref: { category: 'characteristics', id: k, label: CHAR_LABELS[k] } })) },
      chips(tr('codex.fiche.competences'), competencesDeGabaritRows(g.skills, cat)),
      chips(tr('codex.fiche.talents'), (g.talents ?? []).map((a) => ('of' in a ? advancementRow('talents', a, cat) : idRefRow('talents', a.id, a.spec, talentRefLabel(a, cat), cat)))),
      chips(tr('codex.fiche.traitsAjoutes'), traitRefRows(g.ajouteTraits, undefined, cat)),
      chips(tr('codex.fiche.traitsRetires'), (g.retireTraits ?? []).map((id) => idRefRow('traits', id, undefined, undefined, cat))),
      chips(tr('codex.fiche.indicesDeMoitie'), (g.moitie?.traits ?? []).map((id) => idRefRow('traits', id, undefined, undefined, cat))),
      g.spells ? {
        title: tr('codex.fiche.sorts'), layout: 'list',
        rows: [
          { t: 'kv', ...intitule('codex.fiche.sortsMineurs'), v: String(g.spells.mineure) },
          { t: 'kv', ...intitule('codex.fiche.sortsDuDomaine'), v: String(g.spells.domain) },
          ...(g.spells.parDomaine ?? []).map(({ domain: domaine, count: nombre }): CodexRow => ({ t: 'kv', k: refLabelAuCatalogue('domains', domaine, undefined, cat), v: String(nombre) })),
        ],
      } : null,
      chips(tr('codex.fiche.sortsConnus'), (g.sortsConnus ?? []).map((id) => idRefRow('spells', id, undefined, undefined, cat))),
      trappingChips(tr('codex.fiche.possessions'), g.dotations, cat),
      { title: tr('codex.fiche.optionsDuGabarit'), layout: 'list', rows: (g.options ?? []).map((o, _i, toutes) => optionDeGabaritRow(o, toutes, cat)) },
      chips(tr('codex.fiche.creaturesAdmises'), creatures(g.seulement)),
      chips(tr('codex.fiche.creaturesExclues'), creatures(g.exclut)),
      g.admet ? {
        title: tr('codex.fiche.creaturesAdmises'), layout: 'list',
        rows: [
          { t: 'kv', ...intitule('codex.fiche.traits'), v: g.admet.traits.map((id) => refLabelAuCatalogue('traits', { id }, undefined, cat)).join(', ') },
          { t: 'kv', ...intitule('codex.fiche.tailleMaximale'), v: libelleDeValeur(sizeCategorySchema, g.admet.tailleMax) },
        ],
      } : null,
      chips(tr('codex.fiche.gabaritsExclusifs'), memeGroupe.map((x) => idRefRow('creatureTemplates', x.id, undefined, undefined, cat))),
    ),
  };
};

/** LDB 76 l.22-45 ; LDB 85 l.391-401 ; CRB 115 l.262-272 */
export function creatureStatblock(c: EntreeDuDataset<'creatures'>, cat: Catalogue = catalogueDuProcessus()): NonNullable<FicheDeSpec['statblock']> {
  const cell = (label: string, v: number | null | undefined, kref?: CodexFact['kref']): CodexFact => ({ label, value: valeurOuTiret(v ?? null), kref });
  const size = tailleDuProfil(c, cat);
  const wounds = typeof c.char.B === 'number'
    ? c.char.B
    : woundsForSize((k) => bonus(c.char[k] ?? 0), size, cat);
  return {
    profile: [
      cell('M', c.char.M, { category: 'characteristics', id: 'mouvement', label: tr('codex.fiche.mouvement') }),
      ...CHAR_KEYS.map((k) => cell(charAbr(k, cat), c.char[k], { category: 'characteristics', id: k, label: CHAR_LABELS[k] })),
      { label: 'B', value: String(wounds), kref: { category: 'characteristics', id: 'blessure', label: tr('codex.fiche.blessure') } },
    ],
    traits: traitRefRows(c.traits, undefined, cat),
  };
}

export const CATEGORIES_MONDE = {
  creatures: {
    label: 'codex.fiche.creatures', genre: 'codex.genre.creatures', group: 'monde',
    build: (_bibliotheque, cat) => collectionDuCatalogue('creatures', cat).map((c) => {
      const recolte = harvestProfileFor(c.id, cat);
      return depuisEnveloppe(c, {
        sub: c.titre ?? undefined, group: c.folder ?? undefined,
        statblock: creatureStatblock(c, cat),
        meta: facts(
          // pastille d'en-tête TOUJOURS visible : marque l'individu nommé (lu via `isNamed`, jamais via `title`).
          isNamed(c) ? fact('codex.fiche.type', tr('codex.fiche.individuNomme')) : null,
          recolte ? fact('codex.fiche.recolte1Enc', formatMoney(costPerEnc(recolte, cat))) : null,
        ),
        sections: () => sections(
          chips(tr('codex.fiche.traitsOptionnels'), (c.optionals ?? []).map((e) => (isOptionalNote(e) ? { t: 'chip', label: e.label } as CodexRow : idRefRow('traits', e.id, undefined, traitLisible(e, undefined, cat), cat)))),
          chips(tr('codex.fiche.competences'), competencesLuesSous(c.skills, cat).map((r) => idRefRow('skills', r.id, r.spec, skillRefLabel(r, cat), cat))),
          chips(tr('codex.fiche.talents'), c.talents.map((r) => idRefRow('talents', r.id, r.spec, talentRefLabel(r, cat), cat))),
          chips(tr('codex.fiche.sorts'), c.spells.map((id) => idRefRow('spells', id, undefined, undefined, cat))),
          trappingChips(tr('codex.fiche.possessions'), c.trappings, cat),
          recolte
            ? {
                title: tr('codex.fiche.recoltePrecieusesEntrailles'),
                layout: 'list',
                rows: [
                  { t: 'kv', ...intitule('codex.fiche.rarete'), v: libelleDeValeur(harvestRaritySchema, recolte.rarity) },
                  { t: 'kv', ...intitule('codex.fiche.dangerosite'), v: libelleDeValeur(harvestDangerSchema, recolte.danger) },
                  { t: 'kv', ...intitule('codex.fiche.valeur1EncConserve'), v: formatMoney(costPerEnc(recolte, cat)) },
                  ...(c.harvest?.uses ? [{ t: 'text' as const, text: c.harvest.uses }] : []),
                ],
              }
            : null,
        ),
      }, cat);
    }),
  },
  traits: {
    label: 'codex.fiche.traits', genre: 'codex.genre.traits', group: 'monde',
    build: (bibliotheque, cat) => collectionDuCatalogue('traits', cat).map((t) => traitItem(t, bibliotheque, cat)),
  },
  locations: {
    label: 'codex.fiche.lieux', genre: 'codex.genre.lieux', group: 'monde',
    // `parent` résolu en libellé pour l'affichage ; la réf inverse « Sous-lieux » clé par id.
    build: (bibliotheque, cat) => collectionDuCatalogue('locations', cat).map((l) => {
      const parentLabel = entreeDe('locations', l.parent?.id, cat)?.label;
      return depuisEnveloppe(l, {
        sub: parentLabel, group: parentLabel,
        meta: facts(
          fact('codex.fiche.taille', l.taille), fact('codex.fiche.richesse', l.releve?.richesse),
          fact('codex.fiche.dirigeant', l.releve?.dirigeant), fact('codex.fiche.population', l.releve?.population),
          fact('codex.fiche.garnison', l.releve?.garnison && troupeEnClair(l.releve.garnison)),
          fact('codex.fiche.milice', l.releve?.milice?.map(troupeEnClair).join(', ')),
          fact('codex.fiche.note', l.releve?.note),
        ),
        sections: () => sections(
          l.releve?.production && { title: tr('codex.fiche.production'), layout: 'chips', rows: l.releve.production.map((p) => cargoRow(p.cargo.id, p.nature, cat)) },
          ...reverseSections('locations', l.id, bibliotheque, cat),
        ),
      }, cat);
    }),
  },
  contacts: {
    label: 'codex.fiche.contacts', genre: 'codex.genre.contacts', group: 'monde',
    // Le Statut, le profil et l'évolution, puis ce qui nomme la sorte de Contact, en références inverses. DSLF 043-053
    build: (bibliotheque, cat) => collectionDuCatalogue('contacts', cat).map((c) => depuisEnveloppe(c, {
      sub: libelleDuStatut(c.statut),
      sections: () => sections({
        title: tr('codex.fiche.contacts'),
        rows: [
          { t: 'kv', ...intitule('codex.fiche.contactStatut'), v: libelleDuStatut(c.statut) },
          { t: 'kv', ...intitule('codex.fiche.contactProfil'), v: refLabelAuCatalogue('creatures', c.profil, undefined, cat) },
          { t: 'kv', ...intitule('codex.fiche.contactEvolution'), v: refLabelAuCatalogue('effectTables', c.evenementDInterlude.table, undefined, cat) },
        ],
      }, ...reverseSections('contacts', c.id, bibliotheque, cat)),
    }, cat)),
  },
  croissances: {
    label: 'codex.fiche.croissances', genre: 'codex.genre.croissances', group: 'monde',
    // Les paliers, le commerce extérieur, puis les lieux et les Conditions qui nomment la croissance, en références
    // inverses. MyEdO/game#5480
    build: (bibliotheque, cat) => collectionDuCatalogue('croissances', cat).map((c) => depuisEnveloppe(c, {
      sections: () => sections({
        title: tr('codex.fiche.paliers'),
        rows: c.paliers.map((p): CodexRow => ({
          t: 'kv',
          k: p.taille !== undefined ? tr('codex.fiche.palierTaille', { valeur: p.taille }) : tr('codex.fiche.palierRichesse', { valeur: garanti(p.richesse, p.id, 'richesse du palier') }),
          v: humanizeCondition(p.prerequis, [], false, cat),
        })),
      }, c.commerce && { title: tr('codex.fiche.commerce'), rows: [{ t: 'kv', ...intitule('codex.fiche.commerceSi'), v: humanizeCondition(c.commerce, [], false, cat) }] },
      ...reverseSections('croissances', c.id, bibliotheque, cat)),
    }, cat)),
  },
  affairesDeVille: {
    label: 'codex.fiche.affairesDeVille', genre: 'codex.genre.affairesDeVille', group: 'monde',
    // Ce que la ville tranche, et ce que chaque issue lui coûte. MyEdO/game#7769
    build: (_bibliotheque, cat) => collectionDuCatalogue('affairesDeVille', cat).map((a) => depuisEnveloppe(a, {
      meta: facts(
        fact('codex.fiche.affaireDelai', tr('codex.fiche.affaireJours', { n: a.delai })), fact('codex.fiche.affaireRepos', tr('codex.fiche.affaireJours', { n: a.repos })),
        fact('codex.fiche.affaireSinon', a.issues.find((i) => i.id === a.sinon.id)?.label ?? null),
      ),
      sections: () => sections({ title: tr('codex.fiche.affaireIssues'), rows: a.issues.map((i): CodexRow => ({ t: 'kv', k: i.label, v: i.coute === undefined ? '' : tr('codex.fiche.affaireCoute', { n: i.coute }) })) }),
    }, cat)),
  },
  accords: {
    label: 'codex.fiche.accords', genre: 'codex.genre.accords', group: 'monde',
    // Ce que l'accord tient, ce que coûte sa trahison, et ce qu'il demande. MyEdO/game#7712
    build: (_bibliotheque, cat) => collectionDuCatalogue('accords', cat).map((a) => depuisEnveloppe(a, {
      meta: facts(
        fact('codex.fiche.accordCran', libelleDeValeur(attitudeSchema, a.cran)), fact('codex.fiche.accordRupture', libelleDeValeur(attitudeSchema, a.rupture)),
        fact('codex.fiche.accordEntente', String(a.entente)), fact('codex.fiche.accordDuree', a.semaines === undefined ? null : tr('codex.fiche.accordSemaines', { n: a.semaines })),
      ),
    }, cat)),
  },
  milieux: {
    label: 'codex.fiche.milieux', genre: 'codex.genre.milieux', group: 'monde',
    // Les milieux fils, les herbes, les potions et les créatures qui nomment le milieu, en références inverses. MyEdO/game#5491 ; MyEdO/game#6550
    build: (bibliotheque, cat) => collectionDuCatalogue('milieux', cat).map((m) => depuisEnveloppe(m, { sections: () => sections(...reverseSections('milieux', m.id, bibliotheque, cat)) }, cat)),
  },
  terrainsDElection: {
    label: 'codex.fiche.terrainsDElection', genre: 'codex.genre.terrainsDElection', group: 'monde',
    // Ses milieux, puis ce qui nomme le terrain, en références inverses. MyEdO/game#5977
    build: (bibliotheque, cat) => collectionDuCatalogue('terrainsDElection', cat).map((e) => depuisEnveloppe(e, {
      sections: () => sections({ title: tr('codex.fiche.milieux'), layout: 'chips', rows: e.milieux.map((m) => idRefRow('milieux', m, undefined, undefined, cat)) }, ...reverseSections('terrainsDElection', e.id, bibliotheque, cat)),
    }, cat)),
  },
  profilsDeVoyage: {
    label: 'codex.fiche.profilsDeVoyage', genre: 'codex.genre.profilsDeVoyage', group: 'monde',
    // Ce qui nomme le profil, en références inverses. MyEdO/game#6498
    build: (bibliotheque, cat) => collectionDuCatalogue('profilsDeVoyage', cat).map((p) => depuisEnveloppe(p, {
      sections: () => sections(...sectionsDesFlows(fichierProfilsDeVoyage, p, ['orientation', 'arrivee'], cat), ...reverseSections('profilsDeVoyage', p.id, bibliotheque, cat)),
    }, cat)),
  },
  reseauRoutier: {
    label: 'codex.fiche.reseauRoutier', genre: 'codex.genre.reseauRoutier', group: 'monde',
    // Les routes et les villes qui nomment l'entrée, en références inverses. MyEdO/game#7624
    build: (bibliotheque, cat) => collectionDuCatalogue('reseauRoutier', cat).map((r) => depuisEnveloppe(r, { sections: () => sections(...reverseSections('reseauRoutier', r.id, bibliotheque, cat)) }, cat)),
  },
  lisieres: {
    label: 'codex.fiche.lisieres', genre: 'codex.genre.lisieres', group: 'monde',
    // Ce qui nomme la lisière, en références inverses. MyEdO/game#6459
    build: (bibliotheque, cat) => collectionDuCatalogue('lisieres', cat).map((l) => depuisEnveloppe(l, { sections: () => sections(...reverseSections('lisieres', l.id, bibliotheque, cat)) }, cat)),
  },
  propulsions: {
    label: 'codex.fiche.propulsions', genre: 'codex.genre.propulsions', group: 'monde',
    // MDG 60 l.7-9, MDG 61 l.26, l.62-67
    build: (bibliotheque, cat) => collectionDuCatalogue('propulsions', cat).map((p) => depuisEnveloppe(p, {
      meta: facts(
        fact('codex.fiche.competence', refLabelAuCatalogue('skills', p.skill, undefined, cat)),
        fact('codex.fiche.periodeDeTravail', p.periodeDeTravail === undefined ? undefined : `${p.periodeDeTravail} h`),
        // EW 16 l.35
        fact('codex.fiche.machiniste', p.machiniste && tr('codex.fiche.testALaDifficulte', { competence: refLabelAuCatalogue('skills', p.machiniste.skill, undefined, cat), difficulte: libelleDeDifficulte(p.machiniste.difficulty, coeurDeLaPartie(cat)) })),
      ),
      sections: () => sections(
        ...([['codex.fiche.forcerLeRythme', p.forcerLeRythme], ['codex.fiche.forcerLeRythmeSeul', p.machiniste?.seul]] as const).map(([titre, rythmes]) =>
          rythmes && { title: tr(titre), layout: 'list' as const, rows: rythmes.map((r) => ({ t: 'kv', k: `+${r.bonusM} M`, v: libelleDeDifficulte(r.difficulty, coeurDeLaPartie(cat)) } as CodexRow)) }),
        // EW 16 l.41
        chips(tr('codex.fiche.passageLibre'), (p.passageLibre ?? []).map((m) => idRefRow('milieux', m, undefined, undefined, cat))),
        ...reverseSections('propulsions', p.id, bibliotheque, cat)),
    }, cat)),
  },
  voiesDeDeplacement: {
    label: 'codex.fiche.voiesDeDeplacement', genre: 'codex.genre.voiesDeDeplacement', group: 'monde',
    // MSRC 29 l.7-51 ; MDG 68 l.4-18, MDG 70 l.5-102
    build: (bibliotheque, cat) => collectionDuCatalogue('voiesDeDeplacement', cat).map((v) => depuisEnveloppe(v, {
      meta: facts(
        fact('codex.fiche.procedure', libelleDeValeur(procedureDeVoieSchema, v.procedure)),
        fact('codex.fiche.metresParPoint', `${v.metresParPoint} m`),
        fact('codex.genre.tablesDeCoque', v.tableDeCoque && refLabelAuCatalogue('tablesDeCoque', v.tableDeCoque, undefined, cat)),
        // DPG 30 l.119
        fact('codex.fiche.sentirLaLimite', v.pression && `${refLabelAuCatalogue('skills', v.pression.anticipation.machine, undefined, cat)}, ${libelleDeDifficulte(v.pression.anticipation.difficulty, coeurDeLaPartie(cat))}`),
      ),
      sections: () => sections(effectsSection(v.pression?.effects, ETATS_DU_CODEX, tr('codex.fiche.sousLaProfondeurSure'), cat), ...reverseSections('voiesDeDeplacement', v.id, bibliotheque, cat)),
    }, cat)),
  },
  factions: {
    label: 'codex.fiche.factions', genre: 'codex.genre.factions', group: 'monde',
    // Ce que la faction pense d'autres factions, puis les factions qui la nomment (références inverses). #5473
    build: (bibliotheque, cat) => collectionDuCatalogue('factions', cat).map((f) => depuisEnveloppe(f, { sections: () => sections(
      {
        title: tr('codex.fiche.relations'),
        rows: (f.relations ?? []).map((r) => ({ ...idRefRow('factions', r.faction.id, undefined, undefined, cat), badge: libelleDeValeur(attitudeSchema, r.attitude) } as CodexRow)),
      },
      ...reverseSections('factions', f.id, bibliotheque, cat),
    ) }, cat)),
  },
  books: {
    label: 'codex.fiche.livres', genre: 'codex.genre.livres', group: 'monde',
    build: (bibliotheque, cat, libelleDe) => collectionDuCatalogue('books', cat).map((b) => ({
      id: b.id, label: b.label, sub: b.abbr ?? b.folder ?? undefined, group: b.folder ?? undefined, desc: b.desc ?? undefined,
      sections: () => bookContents(b.id, bibliotheque, cat).map((g) => ({
        title: libelleDe(g.category),
        layout: 'chips' as const,
        rows: g.entries.map((e) => ({ t: 'ref', category: g.category, id: e.id, label: e.label, show: e.label } as CodexRow)),
      })),
    })),
  },
  // ── #157 : catalogues de CONTENU app-owned (façade ou module dédié) exposés au Codex. ──
  structures: {
    label: 'codex.fiche.structuresSiege', genre: 'codex.genre.structuresSiege', group: 'monde',
    build: (_bibliotheque, cat) => collectionDuCatalogue('structures', cat).map((s) => depuisEnveloppe(s, {
      sub: s.kind === 'porte' ? tr('codex.fiche.porte') : tr('codex.fiche.mur'),
      meta: facts(
        factNomme('BE', s.char.BE), fact('codex.fiche.blessures', s.char.B), fact('codex.fiche.fortifiee', s.fortified ? tr('codex.fiche.oui') : null),
        fact('codex.fiche.reparation', refLabelAuCatalogue('skills', s.metier, undefined, cat)),
      ),
      sections: () => sections(chips(tr('codex.fiche.atouts'), traitRefRows(s.traits as unknown as TraitList, undefined, cat))),
    }, cat)),
  },
  materials: {
    // Matières du monde (#1686) : UN document à DISCRIMINANT (`domain`) — le groupe, le sous-titre et
    // les champs affichés découlent de la valeur du discriminant, par le canal registre. Aucune table
    // de libellés ni de clés ici : l'enum NOMMÉ du nœud `domain` nomme les domaines, `chargeDiscriminee` dit ce
    // que porte le domaine d'une entrée, `libelleDuChamp` nomme chaque champ.
    label: 'codex.fiche.matieres', genre: 'codex.genre.matieres', group: 'monde',
    build: (_bibliotheque, cat) => {
      const meta = metaPourFichier(fichierMateriaux);
      return collectionDuCatalogue('materials', cat).map((m) => {
        const domaine = valeurFR(fichierMateriaux, 'domain', m.domain);
        const entree = m as unknown as Record<string, unknown>;
        const charge = chargeDiscriminee(fichierMateriaux, entree)?.duCas ?? [];
        return depuisEnveloppe(m, {
          group: domaine,
          sub: domaine,
          meta: facts(...charge.map((cle) => factNomme(libelleDuChamp(cle, { meta }, cat), valeurDeCharge(entree[cle])))),
        }, cat);
      });
    },
  },
  terrains: {
    // Sols de la grille (#1690) : UNE forme sans discriminant — chaque entrée porte les mêmes clés de
    // RÈGLE (franchissabilité, précédence de raccord, blocage de la vue, surface bâtie, hauteur du bloc
    // plein) et les mêmes clés de RENDU (teinte, rampe, décor posé). Aucune table de libellés ici : les
    // noms FR viennent de la méta du def (`libelleDuChamp`), l'ordre des arrêts de rampe de la source
    // unique `terrainStopsOrdonnes`, et les noms des décors posés des entrées de décor qu'il référence.
    label: 'codex.fiche.terrains', genre: 'codex.genre.terrains', group: 'monde',
    build: (_bibliotheque, cat) => {
      const meta = metaPourFichier(fichierTerrains);
      const nom = (cle: string) => libelleDuChamp(cle, { meta }, cat);
      return collectionDuCatalogue('terrains', cat).map((t) => depuisEnveloppe(t, {
        meta: facts(
          // `walkable` se dit dans les DEUX sens : un sol infranchissable est le fait le plus lourd de
          // la fiche, d'où la valeur écrite ici ('oui'/'non') plutôt que `valeurDeCharge`, qui tait un
          // booléen faux.
          factNomme(nom('walkable'), t.walkable ? tr('codex.fiche.oui') : tr('codex.fiche.non')),
          factNomme(nom('priority'), t.priority),
          factNomme(nom('opaque'), t.opaque ? tr('codex.fiche.oui') : null),
          factNomme(nom('built'), t.built ? tr('codex.fiche.oui') : null),
          factNomme(nom('solidHeightM'), t.solidHeightM != null ? `${t.solidHeightM} m` : null),
          factNomme(nom('matiere'), t.matiere ? matiereLabel(t.matiere.id, cat) : null),
          factNomme(nom('overlayProps'), t.overlayProps ? t.overlayProps.map((id) => propLabel(id, cat)).join(' · ') : null),
        ),
        // Les DEUX porteurs de couleur du terrain (teinte d'aperçu + arrêts de la rampe) tiennent la
        // MÊME section : ce sont des couleurs, rendues par la même rangée `couleur` (pastille peinte +
        // hex). Le titre est écrit ici : la méta d'un def nomme des CHAMPS, aucune section.
        sections: () => sections({
          title: tr('codex.fiche.rendu'), layout: 'list',
          rows: [
            { t: 'couleur', k: nom('swatch'), v: t.swatch } as CodexRow,
            { t: 'sub', label: nom('stops') } as CodexRow,
            ...terrainStopsOrdonnes(t.stops).map(([offset, couleur]) => ({ t: 'couleur', k: offset, v: couleur } as CodexRow)),
          ],
        }),
      }, cat));
    },
  },
  buildings: {
    // Types de bâtiment (#1715) : UNE forme sans discriminant — chaque entrée porte la couverture de
    // référence du type et les ornements d'identité que le rendu émet en billboard. Aucune table de
    // libellés ici : les noms FR viennent de la méta du def
    // (`libelleDuChamp`), le nom d'une couverture de l'entrée de matière visée, celui d'un
    // ornement de l'entrée de décor qu'il référence, et l'ancrage de l'enum NOMMÉ du schéma.
    label: 'codex.fiche.batiments', genre: 'codex.genre.batiments', group: 'monde',
    build: (_bibliotheque, cat) => {
      const meta = metaPourFichier(fichierBatiments);
      const nom = (cle: string) => libelleDuChamp(cle, { meta }, cat);
      return collectionDuCatalogue('buildings', cat).map((b) => depuisEnveloppe(b, {
        meta: facts(
          factNomme(nom('roofMaterial'), b.roofMaterial && matiereLabel(b.roofMaterial.id, cat)),
          factNomme(
            nom('features'),
            b.features?.length
              ? b.features.map((f) => `${propLabel(f.id, cat)} (${libelleDeValeur(buildingAnchorSchema, f.anchor)})`).join(' · ')
              : null,
          ),
        ),
      }, cat));
    },
  },
  groupesDePlace: {
    label: 'codex.fiche.groupesDePlace', genre: 'codex.genre.groupesDePlace', group: 'monde',
    // Les maisons devant lesquelles il se tient, et ses décors. MyEdO/game#7949
    build: (_bibliotheque, cat) => {
      const nom = (cle: string) => libelleDuChamp(cle, { meta: metaPourFichier(fichierGroupesDePlace) }, cat);
      return collectionDuCatalogue('groupesDePlace', cat).map((g) => depuisEnveloppe(g, {
        meta: facts(factNomme(nom('genres'), g.genres?.map((genre) => libelleDeValeur(genreDeMaisonSchema, genre)).join(', '))),
        sections: () => sections({ title: nom('pieces'), rows: [{ t: 'kv', k: '', v: g.pieces.map((p) => propLabel(p.decor.id, cat)).join(', ') }] }),
      }, cat));
    },
  },
  modelesDeBatiment: {
    label: 'codex.fiche.modelesDeBatiment', genre: 'codex.genre.modelesDeBatiment', group: 'monde',
    build: (_bibliotheque, cat) => {
      const meta = metaPourFichier(fichierModelesDeBatiment);
      const nom = (cle: string) => libelleDuChamp(cle, { meta }, cat);
      return collectionDuCatalogue('modelesDeBatiment', cat).map((m) => depuisEnveloppe(m, {
        meta: facts(
          factNomme(nom('palier'), libelleDeValeur(palierSchema, m.palier)),
          factNomme(nom('architecture'), m.architecture && libelleDeValeur(architectureSchema, m.architecture)),
          factNomme(nom('fonction'), refLabelAuCatalogue('buildings', m.fonction, undefined, cat)),
        ),
      }, cat));
    },
  },
  metiersDeMaison: {
    label: 'codex.fiche.metiersDeMaison', genre: 'codex.genre.metiersDeMaison', group: 'monde',
    // Ce qui se tient devant la porte et ce qui meuble la maison. MyEdO/game#8127
    build: (_bibliotheque, cat) => {
      const meta = metaPourFichier(fichierMetiersDeMaison);
      const nom = (cle: string) => libelleDuChamp(cle, { meta }, cat);
      return collectionDuCatalogue('metiersDeMaison', cat).map((m) => depuisEnveloppe(m, {
        meta: facts(factNomme(nom('train'), m.train && refLabelAuCatalogue('trainsDeVie', m.train, undefined, cat))),
        sections: () => sections(...(['devant', 'dedans'] as const).map((cle) => m[cle] && { title: nom(cle), rows: [{ t: 'kv', k: '', v: m[cle].map((id) => propLabel(id, cat)).join(', ') } as CodexRow] })),
      }, cat));
    },
  },
  trainsDeVie: {
    label: 'codex.fiche.trainsDeVie', genre: 'codex.genre.trainsDeVie', group: 'monde',
    // Les maisons qui le suivent, puis les métiers qui le nomment, en références inverses. MyEdO/game#8127
    build: (bibliotheque, cat) => {
      const nom = (cle: string) => libelleDuChamp(cle, { meta: metaPourFichier(fichierTrainsDeVie) }, cat);
      return collectionDuCatalogue('trainsDeVie', cat).map((train) => depuisEnveloppe(train, {
        meta: facts(factNomme(nom('genres'), train.genres?.map((g) => libelleDeValeur(genreDeMaisonSchema, g.genre)).join(', '))),
        sections: () => sections(...reverseSections('trainsDeVie', train.id, bibliotheque, cat)),
      }, cat));
    },
  },
  vehicles: {
    label: 'codex.fiche.vehicules', genre: 'codex.genre.vehicules', group: 'monde',
    build: (_bibliotheque, cat) => collectionDuCatalogue('vehicles', cat).map((fiche) => garanti(fichePossedee({ vehicleId: fiche.id }, cat), fiche.id, 'véhicule')).map((v) => depuisEnveloppe(v, {
      meta: facts(
        fact('codex.fiche.prix', priceLabel(v.purchase?.price)), fact('codex.fiche.disponibilite', v.purchase?.availability ? libelleDeValeur(availabilitySchema, v.purchase.availability) : null),
        fact('codex.fiche.enc2', v.enc), fact('codex.fiche.chargement', v.chargement), fact('codex.fiche.mouvementVoyage', v.travel?.movement),
        fact('codex.fiche.endurance', v.hull?.char.endurance), fact('codex.fiche.blessures', v.hull?.char.B),
        ...(v.propulsions ?? []).map((p) => fact('codex.fiche.betes', 'betes' in p ? fourchette(p.betes.min, p.betes.max) : null)),
        fact('codex.fiche.longueur', v.ship && `${v.ship.longueurM} m`), fact('codex.fiche.equipage', v.ship?.crew),
        signedFact('codex.fiche.manoeuvrabilite2', v.manoeuvre || undefined, ' DR'), fact('codex.fiche.capacite', v.ship?.capacity),
        fact('codex.fiche.effetDuCoupCritique', v.hull?.critique && refLabelAuCatalogue('etats', v.hull.critique, undefined, cat)),
        // DPG 29 l.58
        ...(v.propulsions ?? []).map((p) => fact('codex.vehicule.pointe', 'pointe' in p && p.pointe ? tr('codex.vehicule.pointeDe', { facteur: p.pointe }) : null)),
        // EER 014 l.7
        fact('codex.vehicule.savoirDuPilote', v.ship?.savoirDuPilote && tr('codex.vehicule.sansSavoir', {
          dr: avecSigne(v.ship.savoirDuPilote.dr), competence: refLabelAuCatalogue('skills', v.ship.savoirDuPilote.skill, undefined, cat),
        })),
        // DPG 30 l.115
        fact('codex.fiche.profondeurSure', v.profondeurSure && tr('codex.vehicule.pieds', { n: v.profondeurSure })),
        fact('codex.fiche.choc', v.choc === undefined ? null : humanizeFormula(v.choc, cat)),
        // EW 18 l.7-15, l.31-35 ; EW 19 l.118
        fact('codex.fiche.taille', v.hull?.size && libelleDeValeur(sizeCategorySchema, v.hull.size)),
        fact('codex.vehicule.reserve', v.reserve && refLabelAuCatalogue('jauges', v.reserve, undefined, cat)),
        fact('codex.vehicule.marche', v.marche && tr('codex.vehicule.marcheDe', { avant: v.marche.avant, arriere: v.marche.arriere, virage: v.marche.virage })),
      ),
      sections: () => sections(
        chips(tr('codex.fiche.competences'), (v.propulsions ?? []).map((p) => {
          const { id, spec } = garanti(entreeDe('propulsions', p.propulsion.id, cat), p.propulsion.id, 'propulsion').skill;
          return idRefRow('skills', id, p.spec ?? spec, undefined, cat);
        })),
        // EER 014 l.43 ; DPG 29 l.52, l.66
        {
          title: tr('codex.vehicule.carburant'), layout: 'list',
          rows: (v.propulsions ?? []).flatMap((p) => ('carburant' in p && p.carburant ? [{
            t: 'kv', k: refLabelAuCatalogue('propulsions', p.propulsion, undefined, cat),
            v: p.carburant.cargo
              ? tr('codex.vehicule.cargaisonBrulee', { enc: p.carburant.cargo.enc, cargaison: refLabelAuCatalogue('cargoes', p.carburant.cargo.cargo, undefined, cat), heures: p.carburant.heures })
              : p.carburant.vapeurDUnePiece
                ? tr('codex.vehicule.reservoirALaVapeur', { heures: p.carburant.heures, moins: p.carburant.vapeurDUnePiece.heures, piece: libelleDUnEnginAuCodex(p.carburant.vapeurDUnePiece.engin.id, cat) })
                : tr('codex.vehicule.reservoir', { heures: p.carburant.heures }),
          } as CodexRow] : [])),
        },
        chips(tr('codex.fiche.stationsABord'), (v.stations ?? []).map(({ station, count: nombre }) => ({ ...idRefRow('stations', station.id, undefined, undefined, cat), ...(nombre === undefined ? {} : { right: String(nombre) }) }))),
        {
          title: tr('codex.fiche.artillerieDeSerie'), layout: 'list',
          rows: (v.postes ?? []).map(({ engin, side, count: nombre, munitions: ammo, cout }): CodexRow => {
            const nom = libelleDUnEnginAuCodex(engin.id, cat);
            const coffre = Object.entries(ammo ?? {}).map(([id, n]) => `${n} ${refLabelAuCatalogue('trappings', { id }, undefined, cat)}`);
            return { t: 'ref', category: 'siegeEngines', id: engin.id, label: nom, show: nombre > 1 ? `${nombre} × ${nom}` : nom, badge: join(side && libelleDuBord(side), cout && tr('codex.vehicule.prixDuTir', { points: cout.points, jauge: refLabelAuCatalogue('jauges', cout.en, undefined, cat) }), ...coffre) ?? undefined };
          }),
        },
        {
          title: tr('codex.fiche.propulsions'), layout: 'list',
          rows: (v.propulsions ?? []).flatMap((p) => (p.m === undefined || p.crew === undefined ? [] : [{
            t: 'kv', k: refLabelAuCatalogue('propulsions', p.propulsion, undefined, cat), v: tr('codex.fiche.mEquipage', { m: p.m, crew: p.crew }),
          } as CodexRow])),
        },
        // EW 16 l.11-15
        { title: tr('codex.vehicule.places'), layout: 'list', rows: (v.bords ?? []).map(({ closed: ferme, places, chargement }): CodexRow => ({ t: 'kv', k: tr(ferme ? 'ecran.bord.ferme' : 'ecran.bord.ouvert'), v: chargement === undefined ? String(places) : tr('codex.vehicule.placesEtCharge', { places, enc: chargement }) })) },
        sectionDesReparations(v.reparations, cat),
        chips(tr('codex.fiche.traits'), traitRefRows(v.hull?.traits, undefined, cat)),
        chips(tr('codex.vehicule.ameliorations'), (v.upgrades ?? []).map(({ id }) => idRefRow('navalTraits', id, undefined, undefined, cat))),
        chips(tr('codex.vehicule.traits'), (v.ship?.traits ?? []).map(({ id, value }) => idRefRow('navalTraits', id, undefined, [refLabelAuCatalogue('navalTraits', { id }, undefined, cat), value].filter(Boolean).join(' '), cat))),
      ),
    }, cat)),
  },
  creatureTemplates: {
    label: 'codex.fiche.gabaritsDeCreature', genre: 'codex.genre.gabaritsDeCreature', group: 'monde',
    build: (_bibliotheque, cat) => collectionDuCatalogue('creatureTemplates', cat).map((g) => depuisEnveloppe(g, gabaritDeCreatureAuCodex(g, cat), cat)),
  },
  groups: {
    label: 'codex.fiche.groupesCible', genre: 'codex.genre.groupesCible', group: 'monde',
    build: (_bibliotheque, cat) => collectionDuCatalogue('groups', cat).map((g) => depuisEnveloppe(g, undefined, cat)),
  },
  seaShanties: {
    label: 'codex.fiche.chantsDeMarins', genre: 'codex.genre.chantsDeMarins', group: 'monde',
    build: (_bibliotheque, cat) => collectionDuCatalogue('seaShanties', cat).map((s) => depuisEnveloppe(s, {
      sections: () => sections(passiveSection(s.crewOps, tr('codex.fiche.effetEquipage'), cat), passiveSection(s.captainOps, tr('codex.fiche.effetCapitaine'), cat)),
    }, cat)),
  },
  stations: {
    label: 'codex.fiche.stationsABord', genre: 'codex.genre.stationsABord', group: 'monde',
    build: (bibliotheque, cat) => collectionDuCatalogue('stations', cat).map((st) => depuisEnveloppe(st, {
      meta: facts(
        fact('codex.fiche.traitNavalRequis', st.requiresTrait ? refLabelAuCatalogue('navalTraits', st.requiresTrait, undefined, cat) : null),
        fact('codex.fiche.penaliteDeCouvert', COUVERT_DIFFICULTES.filter((d) => couvertDepuisDifficulte(d) === st.cover).map((d) => libelleDeDifficulte(d, coeurDeLaPartie(cat)))[0]),
      ),
      sections: () => sections(passiveSection(st.passive, undefined, cat), regleChips(st.rule && { ...st.rule, type: 'regle' }, cat), chips(tr('codex.fiche.perdueSous'), (st.perdueSous ?? []).map((id) => idRefRow('etats', id, undefined, undefined, cat))), ...reverseSections('stations', st.id, bibliotheque, cat)),
    }, cat)),
  },
  crewRoles: {
    label: 'codex.fiche.rolesDEquipage', genre: 'codex.genre.rolesDEquipage', group: 'monde',
    build: (_bibliotheque, cat) => collectionDuCatalogue('crewRoles', cat).map((r) => depuisEnveloppe(r, {
      sections: () => sections(chips(tr('codex.fiche.competences'), r.skills.map((sk) => idRefRow('skills', sk.id, sk.spec, undefined, cat)))),
    }, cat)),
  },
  crewTestTypes: {
    label: 'codex.fiche.testsDEquipageTypes', genre: 'codex.genre.testsDEquipageTypes', group: 'monde',
    build: (_bibliotheque, cat) => collectionDuCatalogue('crewTestTypes', cat).map((t) => depuisEnveloppe(t, {
      meta: facts(fact('codex.fiche.roleEssentiel', libelleDe('crewRoles', t.essential.id, cat))),
      sections: () => sections(
        chips(tr('codex.fiche.rolesContributeurs'), t.roles.map((id) => idRefRow('crewRoles', id, undefined, undefined, cat))),
        regleChips(t.rule, cat),
      ),
    }, cat)),
  },
  lieuxServices: {
    label: 'codex.fiche.lieuxServices', genre: 'codex.genre.lieuxServices', group: 'monde',
    // `docs/plans/2026-12-01-lieu-unique.md` § 3.3
    build: (_bibliotheque, cat) => collectionDuCatalogue('lieuxServices', cat).map((e) => depuisEnveloppe(e, {
      sections: () => sections(
        chips(tr('codex.genre.merchants'), e.merchantArchetype ? [idRefRow('merchants', e.merchantArchetype.id, undefined, undefined, cat)] : []),
        chips(tr('codex.fiche.ateliers'), (e.ateliers ?? []).map((id) => idRefRow('trappings', id, undefined, undefined, cat))),
        e.rafistoleur ? { title: tr('codex.fiche.rafistoleur'), rows: [{ t: 'kv', k: testSkillLabelAuCatalogue(e.rafistoleur, cat) ?? '', v: tr('codex.fiche.rafistoleur.dit', { artisan: e.rafistoleur.artisan, tarif: e.rafistoleur.tarif }) } satisfies CodexRow] } : undefined,
        e.niveaux ? {
          title: tr('codex.fiche.niveaux'),
          rows: e.niveaux.map((n, i): CodexRow => ({ t: 'kv', k: tr('codex.fiche.niveauN', { n: i + 1 }), v: niveauEnClair(n, e.marques ?? [], cat) })),
        } : null,
        ...sectionsDesFlows(fichierLieuxServices, e, ['offres', 'evenements'], cat),
      ),
    }, cat)),
  },
  merchants: {
    label: 'codex.fiche.merchants', genre: 'codex.genre.merchants', group: 'monde',
    build: (bibliotheque, cat) => {
      const meta = metaPourFichier(fichierMarchands);
      const nom = (cle: string) => libelleDuChamp(cle, { meta }, cat);
      const sauf = (cle: string) => libelleDuChamp(cle, { noeud: qualitesMinimalesSchema, niveau: 'profondeur' }, cat);
      const categories = (ids: readonly z.output<typeof trappingCategorieSchema>[] = []) => ids.map((c): CodexRow => ({ t: 'chip', label: libelleDeValeur(trappingCategorieSchema, c) }));
      const groupes = (ids: readonly string[] = []) => ids.map((id) => idRefRow('weaponGroups', id, undefined, undefined, cat));
      const objets = (ids: readonly string[] = []) => ids.map((id) => idRefRow('trappings', id, undefined, undefined, cat));
      const partDuPrix = (part: number | undefined) => part === undefined ? null : tr('codex.fiche.pctDuPrixDeBase', { pct: Math.round(part * 100) });
      return collectionDuCatalogue('merchants', cat).map((m) => depuisEnveloppe(m, {
        meta: facts(
          factNomme(nom('resaleRate'), partDuPrix(m.resaleRate)),
          factNomme(nom('buyMarkup'), partDuPrix(m.buyMarkup)),
          factNomme(nom('bargainSkill'), m.bargainSkill),
          factNomme(nom('restockDays'), m.restockDays === undefined ? null : tr('op.frag.jours', { n: m.restockDays })),
        ),
        sections: () => sections(
          m.rayon ? chips(nom('rayon'), objets(m.rayon)) : chips(nom('categorie'), [...categories(m.categorie.categories), ...groupes(m.categorie.subTypes)]),
          chips(nom('curated'), objets(m.curated)),
          chips(nom('unitKinds'), (m.unitKinds ?? []).map((u) => ({ t: 'chip', label: libelleDeValeur(uniteAchetableSchema, u) }))),
          m.qualitesMinimales && sectionARubriques(nom('qualitesMinimales'), [
            { label: '', de: [chips('', rangeesDeQualites(m.qualitesMinimales.qualities, cat))] },
            { label: sauf('saufCategories'), de: [chips('', categories(m.qualitesMinimales.saufCategories))] },
            { label: sauf('saufSubTypes'), de: [chips('', groupes(m.qualitesMinimales.saufSubTypes))] },
            { label: sauf('saufObjets'), de: [chips('', objets(m.qualitesMinimales.saufObjets))] },
          ]),
          chips(nom('tarifs'), (m.tarifs ?? []).map(({ objet, price: prix, availability: dispo }): CodexRow => {
            const label = refLabelAuCatalogue('trappings', objet, undefined, cat);
            return { t: 'ref', category: 'trappings', id: objet.id, label, show: label, badge: join(priceLabel(prix), libelleDeValeur(availabilitySchema, dispo)) };
          })),
          chips(nom('exclus'), objets(m.exclus)),
          m.acheteur && {
            title: nom('acheteur'), layout: 'chips', ...(m.acheteur.exclusif ? { note: tr('codex.fiche.acheteurExclusif') } : {}),
            rows: m.acheteur.metiers.map((metier) => ({ t: 'chip', label: libelleDeValeur(metierDAcheteurSchema, metier) })),
          },
          chips(nom('licencesDeGuilde'), objets((m.licencesDeGuilde ?? []).map(({ id }) => id))),
          ...reverseSections('merchants', m.id, bibliotheque, cat),
        ),
      }, cat));
    },
  },
  navalPorts: {
    label: 'codex.fiche.portsIndexDeLaMerDes', genre: 'codex.genre.portsIndexDeLaMerDes', group: 'monde', sourceRef: 'MDG 78-81',
    build: (_bibliotheque, cat) => collectionDuCatalogue('navalPorts', cat).map((p) => depuisEnveloppe(p, {
      group: p.region,
      meta: facts(
        fact('codex.fiche.taille', p.taille), fact('codex.fiche.richesse', p.richesse),
        fact('codex.fiche.dirigeant', p.dirigeant ?? null), fact('codex.fiche.cosmopolite', p.cosmopolite ? tr('codex.fiche.oui') : null),
        fact('codex.fiche.taxeDesVentes', p.taxeDesVentesPct === undefined ? null : tr('codex.fiche.pourcentage', { pct: p.taxeDesVentesPct })),
      ),
      sections: () => sections(
        p.production?.length ? { title: tr('codex.fiche.production'), layout: 'chips', rows: p.production.map((id) => cargoRow(id, undefined, cat)) } : null,
        p.surplus && Object.keys(p.surplus).length ? { title: tr('codex.fiche.surplus'), layout: 'chips', rows: Object.entries(p.surplus).map(([id, q]) => cargoRow(id, q, cat)) } : null,
        p.demande && Object.keys(p.demande).length ? { title: tr('codex.fiche.demande'), layout: 'chips', rows: Object.entries(p.demande).map(([id, q]) => cargoRow(id, q, cat)) } : null,
      ),
    }, cat)),
  },
  montures: {
    label: 'codex.fiche.monturesProfilsDeVoyage', genre: 'codex.genre.monturesProfilsDeVoyage', group: 'monde',
    build: (_bibliotheque, cat) => collectionDuCatalogue('montures', cat).map((p) => depuisEnveloppe(p, {
      meta: facts(fact('codex.fiche.mouvement', p.m), fact('codex.fiche.endurance', p.e), fact('codex.fiche.trotte', p.trot ? tr('codex.fiche.oui') : tr('codex.fiche.non'))),
      sections: () => sections(chips(tr('codex.fiche.betesLiees'), p.creatureIds.map((id) => idRefRow('creatures', id, undefined, undefined, cat)))),
    }, cat)),
  },
  tavernGames: {
    label: 'codex.fiche.jeuxDeTaverne', genre: 'codex.genre.jeuxDeTaverne', group: 'monde',
    build: (_bibliotheque, cat) => collectionDuCatalogue('tavernGames', cat).map((g) => depuisEnveloppe(g, {
      meta: facts(
        fact('codex.fiche.competence', g.skill ? refLabelAuCatalogue('skills', g.skill, undefined, cat) : tr('codex.fiche.pariAucuneCompetence')),
        fact('codex.fiche.caracteristique', g.characteristic ? CHAR_LABELS[g.characteristic] : null),
        fact('codex.fiche.difficulte', g.difficulty ? libelleDeDifficulte(g.difficulty, coeurDeLaPartie(cat)) : null),
        fact('codex.fiche.speciaux', g.specials?.length ? g.specials.map((sp) => `${refLabelAuCatalogue('talents', { id: sp.hasTalent }, undefined, cat)} : ${effetDuSpecial(sp, cat)}`).join(' ; ') : null),
        fact('codex.fiche.mode', g.pot ? tr('codex.fiche.miseEtPotD', { die: formatDice(deDeLaTableTiree(g.pot)) })
          : g.volley ? tr('codex.fiche.voleeDeLancers', { throws: g.volley.throws })
            : g.mode === 'etendu' ? tr('codex.fiche.etenduDr', { v: g.drCible ?? '?' }) : tr('codex.fiche.opposeSimple')),
        fact('codex.fiche.plafondDeDr', g.drCap ?? null),
        fact('codex.fiche.nombreCible', g.pot?.targetRange ? fourchette(g.pot.targetRange.min, g.pot.targetRange.max) : null),
        fact('codex.fiche.totalExact', g.volley?.exact ?? null),
        fact('codex.fiche.aAbattre', g.volley?.reserve ?? null),
        fact('codex.fiche.camps', g.sides?.length ? g.sides.map((s) => tr('codex.fiche.pieces', { label: s.label, pieces: s.pieces })).join(tr('codex.fiche.contre')) : null),
        fact('codex.fiche.toursMaison', g.combined?.tours ?? null),
      ),
    }, cat)),
  },
  // Cargaisons (#1684), marqueurs de l'Index compris, groupées par voie, la table du livre qui les porte. MDG 81 l.15 ; MSRC 40 l.23
  cargoes: {
    label: 'codex.fiche.cargaisons', genre: 'codex.genre.cargaisons', group: 'monde',
    build: (_bibliotheque, cat) => collectionDuCatalogue('cargoes', cat).map((c) => {
      const voie = valeurFR(fichierCargaisons, 'voie', c.voie);
      return depuisEnveloppe(c, { group: voie, sub: isEchangeable(c) || !c.hint ? voie : dataLabel(c.hint), meta: facts(fact('codex.fiche.vin', isEchangeable(c) && c.wine ? tr('codex.fiche.oui') : null)) }, cat);
    }),
  },
  riverPerils: {
    label: 'codex.fiche.perilsFluviaux', genre: 'codex.genre.perilsFluviaux', group: 'monde',
    build: (_bibliotheque, cat) => collectionDuCatalogue('riverPerils', cat).map((p) => depuisEnveloppe(p, { sub: p.kind }, cat)),
  },
  regles: {
    label: 'codex.fiche.reglesDeJeu', genre: 'codex.genre.reglesDeJeu', group: 'monde',
    // Une règle chiffrée montre les valeurs et les Tests que le moteur lit (`engine/reglesChiffrees.ts`, #1173).
    build: (_bibliotheque, cat) => collectionDuCatalogue('regles', cat).map((r) => {
      const enVigueur = rangeesEnVigueur(r, cat);
      const blocs: (CodexSection | null)[] = [
        ...(enVigueur.length ? [{
          title: tr('codex.fiche.valeursChiffrees'), layout: 'list' as const,
          rows: enVigueur.map(({ rangee, echelle, mod }): CodexRow => {
            const k = rangee.skills ? `${rangee.skills.map((s) => refLabelAuCatalogue('skills', { id: s }, undefined, cat)).join(', ')} : ${rangee.label}` : rangee.label;
            if (rangee.palier !== undefined) return { t: 'kv', k, v: libelleDeDifficulte(rangee.palier, coeurDeLaPartie(cat)) };
            switch (echelle) {
              case 'source': return { t: 'kv', k, v: montantAffiche({ sens: rangee.sens! }) };
              case 'dr': return { t: 'kv', k, v: montantAffiche({ dr: mod }) };
              case 'valeur': return { t: 'kv', k, v: montantAffiche({ value: mod }) };
              case 'bande': return { t: 'kv', k, v: tr('codex.fiche.bandeDesLe', { n: rangee.seuil! }) };
            }
          }),
        }] : []),
        ...(r.tests?.length ? [{
          title: tr('codex.fiche.testsNommes'), layout: 'list' as const,
          rows: r.tests.map(({ label, test: t }): CodexRow => ({ t: 'kv', k: label, v: `${refLabelAuCatalogue('skills', t.skill, undefined, cat)} ${libelleDeDifficulte(t.difficulty, coeurDeLaPartie(cat))}` })),
        }] : []),
        ...(r.passage ? sectionsDuPassage(r.passage, cat) : []),
        ...(r.integrite ? sectionsDeLIntegrite(r.integrite, cat) : []),
        surincantationSection(r.surincantationDesSorts?.groupes, [], cat),
        ...sectionsDesFlows(fichierRegles, r, ['geste', 'faveurDuPacte', 'tenebres', 'degatsDeChute'], cat),
      ];
      return depuisEnveloppe(r, sections(...blocs).length ? { sections: () => sections(...blocs) } : undefined, cat);
    }),
  },
} satisfies Partial<Record<CleCodex, CodexCategorySpec>>;

/** Le passage d'une règle : ses Tailles, puis ce qu'y subit chaque occupant, sous sa Condition. LSS 38 l.13-27 */
function sectionsDuPassage({ debout, rampant, occupants }: Passage, cat: Catalogue): CodexSection[] {
  return [
    {
      title: tr('codex.fiche.taille'), layout: 'list',
      rows: [
        { t: 'kv', ...intitule('codex.fiche.passageDebout'), v: libelleDeValeur(sizeCategorySchema, debout) },
        ...(rampant ? [{ t: 'kv' as const, ...intitule('codex.fiche.passageRampant'), v: libelleDeValeur(sizeCategorySchema, rampant) }] : []),
      ],
    },
    ...occupants.map(({ when: si, passive, maladresse }): CodexSection => ({
      title: si ? tr('codex.describe.si', { v: humanizeCondition(si, [], false, cat) }) : tr('codex.fiche.passageTous'), layout: 'list',
      rows: [
        ...opRows(passive ?? [], undefined, cat),
        ...(maladresse ? [{ t: 'sub' as const, label: tr('codex.fiche.passageMaladresse') }, ...opRows(maladresse, undefined, cat)] : []),
      ],
    })),
  ];
}

/** L'Intégrité d'une règle : ses paliers, l'issue de chaque acte risqué par colonne du d100, l'éboulement et l'effondrement.
 *  LSS 38 l.80-118 */
function sectionsDeLIntegrite({ paliers, colonnes, risques, eboulement, effondrement }: Integrite, cat: Catalogue): CodexSection[] {
  const colonne = (i: number) => fourchette(i === 0 ? 1 : colonnes[i - 1] + 1, colonnes[i] ?? null);
  const { test, drCible } = effondrement.degagement;
  return [
    { title: tr('codex.fiche.integrite'), layout: 'list', rows: paliers.map((p) => ({ t: 'kv', k: p.label, v: tr('codex.fiche.integriteScore', { score: p.seuil }) })) },
    {
      title: tr('codex.fiche.actesRisques'), layout: 'list',
      rows: risques.map((r) => ({ t: 'kv', k: r.label, v: r.issues.map((issue, i) => `${colonne(i)} : ${libelleDeValeur(issueDuRisqueSchema, issue)}`).join(' · ') })),
    },
    {
      title: libelleDeValeur(issueDuRisqueSchema, 'eboulement'), layout: 'list',
      rows: [{ t: 'kv', k: tr('codex.fiche.rayonDeLEboulement', { m: eboulement.radiusM }), v: humanizeFlowSentence(eboulement.flow, [], cat) }],
    },
    {
      title: libelleDeValeur(issueDuRisqueSchema, 'effondrement'), layout: 'list',
      rows: [
        { t: 'kv', ...intitule('codex.fiche.passageTous'), v: humanizeFlowSentence(effondrement.flow, [], cat) },
        { t: 'kv', k: tr('codex.fiche.degagement', { dr: drCible }), v: voiesDuTestAuChoix(test).map((v) => epreuveDite(v.test, v.difficulty, cat)).join(' · ') },
      ],
    },
  ];
}
