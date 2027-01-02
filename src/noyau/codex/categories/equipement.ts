import type { TriggeredEffect } from '../../../engine/flowCore';
import { libelleDeDifficulte, type WeaponDamageSpec } from '../../../engine/types';
/** Les catégories du Codex : l'équipement. */

import type { TrappingData } from '../../../data/schemas/trappings.types';
import {
  type Catalogue,
  type EntreeDuDataset,
  coeurDeLaPartie,
  collectionDuCatalogue,
  entreeDe,
  entreeDuCoeurDe,
  libelleDe,
} from '../../../data/schemas/catalogue/catalogue';
import {
  type CodexCategorySpec,
  type CodexRow,
  type CodexSection,
  ETATS_DU_CODEX,
  chips,
  depuisEnveloppe,
  fact,
  factNomme,
  facts,
  intitule,
  idRefRow,
  join,
  priceLabel,
  reverseSections,
  sections,
  signedFact,
  src,
  valeurFR,
} from '../fiche';
import { groupesDeRemedes, libelleDuGroupeDeRemedes } from '../../../engine/remedesDuCommerce';
import { t as tr } from '../../../i18n';
import { damageString } from '../../../engine/items/arme';
import { armeDeriveeDe } from '../../../engine/items/armesDuPorteur';
import { gabaritDuCatalogue } from '../../../engine/items/gabarit';
import { itemCapabilitiesSchema } from '../../../data/schemas/grammaire/valeurs/armes';
import { formatDice } from '../../../engine/dice';
import { ammoRangeModLabel, conditionalDamageNote, rangeSpecLabel } from '../../../engine/weaponStats';
import { qualityRefLabel, refLabel as refLabelAuCatalogue, testSkillLabel, weaponGroupLabel } from '../../../data/schemas/catalogue/libelles';
import { navigationFluviale } from '../../../engine/riverNavigation';
import { libelleDeValeur } from '../../../data/schemas/grammaire/meta';
import { matiereDArmureSchema } from '../../../data/schemas/grammaire/valeurs/armure';
import { file as fichierConstructionNavale } from '../../../data/schemas/defs/mer/ship-construction';
import { avecSigne } from '../../../lib/avecSigne';
import { encDeLObjet, resolveQualities } from '../../../engine/qualities/dispatch';
import { metierDAcheteurSchema, uniteAchetableSchema } from '../../../data/schemas/grammaire/offreDuMarchand';
import { trappingCategorieSchema } from '../../../data/schemas/grammaire/valeurs/recolte';
import { groupeDeLArme, groupeLuSous } from '../../../data/schemas/catalogue/objets';
import { prixDeLaFiche } from '../../../engine/qualities/craftEconomy';
import { contenantSchema } from '../../../data/schemas/grammaire/valeurs/objets';
import { availabilitySchema, genreDArmeSchema, polariteSchema, sousTypeDeQualiteSchema } from '../../../data/schemas/grammaire/valeurs/enums';
import { difficultySchema } from '../../../data/schemas/grammaire/valeurs/difficulte';
import { effectsSection, passiveSection, spellFlowSection } from '../describe';
import { sectionsDesFlows } from '../flowsDesChamps';
import { file as fichierEngins } from '../../../data/schemas/defs/combat/siege-engines';
import { file as fichierPossessions } from '../../../data/schemas/defs/objets/trappings';
import { libelleDUnEnginAuCodex } from '../relations';
import { categorieDePieceSchema, natureDeGardeRobeSchema } from '../../../data/schemas/defs/apparence/garde-robe';
import { file as fichierGroupesDArmes } from '../../../data/schemas/defs/combat/weaponGroups';
import { garanti } from '../../../lib/garanti';
import { baseDeCoutSchema } from '../../../data/schemas/grammaire/creationDArtefact';
import { traitArgSkeleton } from '../../../engine/traits/dispatch';
import { porteeDeLaQualiteSchema } from '../../../data/schemas/grammaire/objetMagique';
import { humanizeCondition } from '../mots/conditions';
import { formatMoney, priceToMoney } from '../../../engine/money';
import { profilDeLaPiece } from '../../../engine/vehicle';
import { shipSizeSchema } from '../../../data/schemas/grammaire/valeurs/plan';
import { fourchette } from '../../../engine/tables';
import type { CleCodex } from '../../../data/schemas/_cles-de-dataset.generated';


/** Les prix d'un objet au prix de son sujet, un par groupe de sujets (`groupesDeRemedes`). CRB 097 l.15-17 */
const prixParSujetSection = (t: TrappingData, cat: Catalogue): CodexSection | null => {
  const rows = (groupesDeRemedes(cat) ?? []).flatMap((g): CodexRow[] => {
    const prix = g.objets.find((o) => o.id === t.id)?.price;
    return prix ? [{ t: 'kv', k: libelleDuGroupeDeRemedes(g, cat), v: priceLabel(prix) ?? '' }] : [];
  });
  return rows.length ? { title: tr('codex.fiche.prixParSujet'), layout: 'list', rows } : null;
};

/** Fait « Dégâts » d'une arme/pièce : chaîne imprimée + note CONDITIONNELLE dérivée des capacités de qualité
 *  (Bélier `ram` / Siège `siege`, #135) — jamais un total qui suggère un dégât inconditionnel quand la
 *  donnée dit le contraire. `conditionalDamageNote` (`weaponStats.ts`) compose les `degatsConditionnels`, ceux
 *  que publie le profil d'une arme de la fiche (`profilDArme`). */
const damageFact = (t: { damage?: WeaponDamageSpec | null; degatsSansAtout?: number; qualities: { id: string; value?: number }[]; onHitEffects?: TriggeredEffect[] }, cat: Catalogue): string | undefined =>
  join(
    t.damage ? damageString(t.damage) : null,
    t.damage && 'flat' in t.damage && t.degatsSansAtout !== undefined ? tr('codex.fiche.degatsSansAtout', { v: damageString({ ...t.damage, flat: t.damage.flat + t.degatsSansAtout }) }) : null,
    conditionalDamageNote(t, cat),
  );

/** Ce que la ligne `e` de la garde-robe nomme : ce qu'elle habille, ses pièces, qui la porte, où elle se monte. */
const renvoisDeGardeRobe = (e: EntreeDuDataset<'gardeRobe'>, cat: Catalogue): (CodexSection | null)[] => {
  const deGardeRobe = (titre: string, refs: readonly ({ id: string } | undefined)[]) =>
    chips(titre, refs.flatMap((r) => (r ? [idRefRow('gardeRobe', r.id, undefined, undefined, cat)] : [])));
  switch (e.kind) {
    case 'ensemble': return [
      chips(tr('codex.fiche.habille'), [idRefRow(e.habille.type === 'tenue' ? 'gardeRobe' : 'trappings', e.habille.id, undefined, undefined, cat)]),
      deGardeRobe(tr('codex.fiche.piecesDeTenue'), e.pieces.map((id) => ({ id }))),
    ];
    case 'tenue': return [
      chips(tr('codex.fiche.carrieres'), (e.carrieres ?? []).map((id) => idRefRow('careers', id, undefined, undefined, cat))),
      chips(tr('codex.fiche.dieux'), (e.dieux ?? []).map((id) => idRefRow('gods', id, undefined, undefined, cat))),
      deGardeRobe(tr('codex.fiche.coiffures'), [e.coiffure, e.barbe]),
      deGardeRobe(tr('codex.fiche.variantesDePieces'), Object.values(e.variantesPieces ?? {})),
      deGardeRobe(tr('codex.fiche.embleme'), [e.embleme]),
    ];
    case 'piece': return [deGardeRobe(tr('codex.fiche.emplacement'), [e.emplacement])];
    case 'variante': return [deGardeRobe(tr('codex.fiche.varianteDe'), [e.piece])];
    default: return [];
  }
};

type QualiteAuCodex = Parameters<typeof qualityRefLabel>[0];
/** Rangées de référence des Qualités `qualites`, valeur d’Indice comprise. */
export const rangeesDeQualites = (qualites: readonly QualiteAuCodex[] | undefined, cat: Catalogue): CodexRow[] =>
  (qualites ?? []).map((q) => idRefRow('qualities', q.id, undefined, qualityRefLabel(q, cat), cat));
/** AA 48 l.55-65 ; Lustria 38 l.13 */
const atoutsAuChoixSection = ({ qualities, qualitesAuChoix }: { qualities: readonly QualiteAuCodex[]; qualitesAuChoix?: readonly string[] }, cat: Catalogue) =>
  chips(tr('codex.fiche.atoutsAuChoix'), rangeesDeQualites(qualities.filter((q) => qualitesAuChoix?.includes(q.id)), cat));

/** Les Métiers `specs`, chacun lié à sa fiche. LDB 23 l.74 */
const metierRows = (specs: readonly string[], cat: Catalogue): CodexRow[] => specs.map((spec) => idRefRow('skills', 'metier', spec, undefined, cat));

/** Les objets qu'admettent les `supports` d'une forme de rune : ses Groupes, à leur matière, ses objets et ses engins nommés.
 *  DPG 33 l.29-33 */
const rangeesDeSupports = (supports: NonNullable<EntreeDuDataset<'artefacts'>['runique']>['supports'] | undefined, cat: Catalogue): CodexRow[] => [
  ...(supports?.groupes ?? []).map((id) => idRefRow('weaponGroups', id, undefined, supports?.matiere && tr('codex.fiche.groupeEn', { groupe: weaponGroupLabel(id, cat), matiere: libelleDeValeur(matiereDArmureSchema, supports.matiere) }), cat)),
  ...(supports?.objets ?? []).map((id) => idRefRow('trappings', id, undefined, undefined, cat)),
  ...(supports?.engins ?? []).map((id) => idRefRow('siegeEngines', id, undefined, undefined, cat)),
];

/** Ce que marque la forme de rune `a` : ses supports, ses voisins à leur malus, les pièces où son bienfait s'étend.
 *  DPG 33 l.29-33, DPG 34 l.119 */
const supportsDeLaForme = (a: EntreeDuDataset<'artefacts'> | undefined, cat: Catalogue): (CodexSection | null)[] => {
  if (!a?.runique) return [];
  const voisins = chips(tr('codex.fiche.supportsVoisins', { forme: a.label, malus: a.runique.malusDesVoisins ?? 0 }), rangeesDeSupports(a.runique.voisins, cat));
  return [
    chips(tr('codex.fiche.supportsDeRune', { forme: a.label }), rangeesDeSupports(a.runique.supports, cat)),
    voisins && { ...voisins, ...(a.maison === undefined ? {} : { maison: a.maison }) },
    chips(tr('codex.fiche.formeEtendue', { forme: a.label }), rangeesDeSupports({ objets: a.runique.etendueA }, cat)),
  ];
};

/** Le rôle d'outillage d'une Possession (`outillage`) et les Métiers qu'elle sert, tous sans liste. LDB 23 l.74 */
const outillageSection = (o: TrappingData['outillage'], cat: Catalogue): CodexSection | null => o ? chips(
  tr(o.role === 'outils' ? 'codex.fiche.outils' : 'codex.fiche.atelier'),
  o.metiers ? metierRows(o.metiers, cat) : [{ t: 'text', text: tr('codex.fiche.toutMetier') }],
) : null;

/** Section « Propulsion & Manœuvrabilité » (MDG 55 l.26-39, `ship-construction.json::propulsion`/
 *  `::manoeuvrability`) — règle GLOBALE de construction (pas une entité par gabarit) : répétée telle
 *  quelle sur chaque fiche de coque (patron « note de règle partagée », comme `Ligne CE` sur un profil
 *  de créature). Lecture seule — les 2 sous-tables restent hors des 3 catégories-tableau (aucun id
 *  propre par ligne côté source), mais le FICHIER entier reste couvert par le schéma/la garde d'exposition. */
function shipConstructionRulesSection(cat: Catalogue): CodexSection | null {
  const shipConstruction = cat[fichierConstructionNavale];
  if (!shipConstruction) return null;
  const p = shipConstruction.propulsion;
  return {
    title: tr('codex.fiche.propulsionManoeuvrabiliteRegleDeConstruction'), layout: 'list',
    rows: [
      { t: 'kv', ...intitule('codex.fiche.propulsionSecondaireMalusAuCout'), v: avecSigne(p.secondaryMalus) } as CodexRow,
      { t: 'kv', ...intitule('codex.fiche.propulsionSecondaireMMinimum'), v: String(p.secondaryMinM) } as CodexRow,
      ...shipConstruction.manoeuvrability.map((m) => ({
        t: 'kv', k: tr('codex.fiche.manoeuvrabilite', { manDR: avecSigne(m.manDR) }), v: tr('codex.fiche.cout', { costPct: avecSigne(m.costPct) }),
      } as CodexRow)),
    ],
  };
}

export const CATEGORIES_EQUIPEMENT = {
  trappings: {
    label: 'codex.fiche.possessions', genre: 'codex.genre.possessions', group: 'equipement',
    build: (bibliotheque, cat) => collectionDuCatalogue('trappings', cat).map((t: TrappingData) => {
      // Capacités FONCTIONNELLES (canal `capabilities`, lu PAR ID — ≠ nom FR) + arme dérivée tant qu'équipée.
      const caps = t.capabilities;
      const derivee = t.derivedWeapon && armeDeriveeDe(gabaritDuCatalogue(t), cat);
      const props = [
        caps?.weatherProtection ? tr('codex.fiche.protegeDesIntemperies') : null,
        caps?.placesDAbri ? tr('codex.fiche.abriDeCampement', { places: caps.placesDAbri }) : null,
        caps?.accrocheAvec ? tr('codex.fiche.accrocheAvec', { objet: refLabelAuCatalogue('trappings', caps.accrocheAvec, undefined, cat) }) : null,
        t.container?.porte ? tr('codex.fiche.sePorte', { ou: libelleDeValeur(contenantSchema.shape.porte.unwrap(), t.container.porte) }) : null,
        t.container?.mains ? tr(t.container.mainsPlein ? 'codex.fiche.mainsDuContenantPlein' : 'codex.fiche.mainsDuContenant') : null,
        caps?.isRations ? tr('codex.fiche.rationDeVoyage') : null,
        caps?.isGrimoire ? tr('codex.fiche.grimoireLectureDeSorts') : null,
        caps?.lisibleSousLeVent ? tr('codex.fiche.lisibleSousLeVent', { domaine: refLabelAuCatalogue('domains', caps.lisibleSousLeVent, undefined, cat) }) : null,
        t.minutesDUsage !== undefined ? tr('codex.fiche.minutesDUsage', { n: t.minutesDUsage }) : null, // CRB 031 l.50
        t.joursDeGarde !== undefined ? tr('codex.fiche.joursDeGarde', { n: t.joursDeGarde }) : null, // CRB 031 l.50, l.54
        t.traverse ? tr('codex.fiche.traverseUneFile') : null, // EW 19 l.58
        t.epuisement ? tr('codex.fiche.epuisement', { de: formatDice(t.epuisement.dice), n: t.epuisement.auPlus }) : null, // ZI 48 l.29
        caps?.preventForcedDrop ? tr('codex.fiche.empecheLeLacherForceGanteletVerrouille') : null,
        derivee ? tr('codex.fiche.armeDerivee', { label: derivee.label, v: damageString(derivee.damage) }) : null,
        caps?.meche ? tr('codex.fiche.meche', { n: caps.meche }) : null, // AA 64 l.13-15 ; LRCC 21 l.121
        caps?.dechargeSurMaladresse ? tr('codex.fiche.dechargeSurMaladresse', { ou: libelleDeValeur(itemCapabilitiesSchema.shape.dechargeSurMaladresse.unwrap(), caps.dechargeSurMaladresse) }) : null, // AA 62 l.11, l.40
      ].filter(Boolean) as string[];
      // Allonge = mêlée, Portée = distance (LDB 62). Tir/munition : « Portée 50 m » (fixe) / « BF×3 m » (jet)
      // sinon le modificateur de munition (« Portée ×½ », `ammoRangeModLabel`) ; jamais « Allonge 50 ».
      const reachFact = (t.categorie === 'distance' || t.categorie === 'ammunition')
        ? fact('codex.fiche.portee', rangeSpecLabel(t.range) ?? ammoRangeModLabel(t.ammoRangeMod))
        : fact('codex.fiche.allonge', t.reach);
      const ordinaire = t.munitionOrdinaire;
      const auChoix = t.qualitesAuChoix ?? [];
      const fixes = resolveQualities({ qualities: t.qualities.filter((q) => !auChoix.includes(q.id)), removedQualities: t.removedQualities, subType: t.subType?.id }, cat);
      return depuisEnveloppe(t, {
        sub: join(libelleDeValeur(trappingCategorieSchema, t.categorie), weaponGroupLabel(groupeDeLArme(t, cat), cat) || undefined),
        meta: facts(fact('codex.fiche.prix', priceLabel(prixDeLaFiche(t, 1, cat) ?? t.price)), fact('codex.fiche.enc2', typeof t.enc === 'number' ? Math.max(0, encDeLObjet({ enc: t.enc, qualities: t.qualities }, cat)) : t.enc), fact('codex.fiche.contenu', t.container?.capacity), fact('codex.fiche.litres', t.litres), fact('codex.fiche.lot', t.packSize), fact('codex.fiche.disponibilite', t.availability && libelleDeValeur(availabilitySchema, t.availability)), fact('codex.fiche.emplacement', t.localisation), fact('codex.fiche.degats', damageFact(t, cat)), fact('codex.fiche.pa', t.pa), reachFact,
          fact('codex.fiche.porteeMinimale', rangeSpecLabel(t.minRangeM)),
          factNomme(tr('codex.fiche.munitionOrdinaire', { atout: ordinaire ? refLabelAuCatalogue('qualities', ordinaire.sans, undefined, cat) : '' }), ordinaire && `${rangeSpecLabel(ordinaire.range)}, ${damageString(ordinaire.damage)}`),
          fact('codex.fiche.chargeurTire', t.chargeurTire && formatDice(t.chargeurTire)),
          fact('codex.fiche.acheteursPreferes', t.acheteursPreferes?.map((p) => `${libelleDeValeur(metierDAcheteurSchema, p.acheteur)} ×${p.facteur}`).join(', ')),
          fact('codex.fiche.clientele', t.clientele && tr('codex.fiche.clienteleTrouvee', { difficulte: libelleDeValeur(difficultySchema, t.clientele.difficulty), partout: t.clientele.partout ? tr('codex.fiche.clientelePartout') : '' })),
          fact('codex.fiche.critiqueDeCoque', t.critiqueDeCoque && tr('codex.fiche.critiqueDeCoque.valeur', { lieu: refLabelAuCatalogue('localisationsDeCoque', t.critiqueDeCoque.localisation, undefined, cat), dr: avecSigne(t.critiqueDeCoque.dr) })),
          fact('codex.fiche.sousLaFlottaison', t.sousLaFlottaison && refLabelAuCatalogue('localisationsDeCoque', t.sousLaFlottaison, undefined, cat))),
        sections: () => sections(
          chips(tr('codex.fiche.qualites'), fixes.map((r) => idRefRow('qualities', r.id, undefined, qualityRefLabel(r.instance, cat), cat))),
          chips(tr('codex.fiche.incidentsDeTir'), (t.incidentDeTir?.table.entries ?? []).map(({ id }) => idRefRow('issuesDIncidentDeTir', id, undefined, undefined, cat))), // DPG 30 l.161-167
          derivee ? chips(tr('codex.fiche.qualitesDeLArmeDerivee', { label: derivee.label }), rangeesDeQualites(derivee.qualities, cat)) : null,
          atoutsAuChoixSection(t, cat),
          outillageSection(t.outillage, cat),
          chips(tr('codex.fiche.modsDOuvrage'), (t.modsDOuvrage ?? []).map(({ skill: { id }, value: valeur }) => idRefRow('skills', id, undefined, `${refLabelAuCatalogue('skills', { id }, undefined, cat)} ${avecSigne(valeur)}`, cat))),
          props.length ? { title: tr('codex.fiche.proprietes'), layout: 'list', rows: [{ t: 'text', text: props.join(' · ') }] } : null,
          prixParSujetSection(t, cat),
          t.consumable && 'id' in t.consumable ? chips(tr('codex.fiche.memesEffetsQue'), [idRefRow('trappings', t.consumable.id, undefined, undefined, cat)]) : null, // CRB 031 l.72-83
          passiveSection([...(t.passive ?? []), ...(t.passifDArme ?? [])], undefined, cat),
          effectsSection(t.effects, ETATS_DU_CODEX, tr('codex.fiche.effetsDeclenches'), cat),
          ...sectionsDesFlows(fichierPossessions, t, ['consumable', 'preparations', 'onHitEffects', 'derivedWeapon', 'incidentDeTir', 'lecture'], cat),
          ...reverseSections('trappings', t.id, bibliotheque, cat),
        ),
      }, cat);
    }),
  },
  etatsDObjet: {
    label: 'codex.fiche.etatsDObjet', genre: 'codex.genre.etatsDObjet', group: 'equipement',
    build: (_bibliotheque, cat) => collectionDuCatalogue('etatsDObjet', cat).map((e) => depuisEnveloppe(e, {
      sub: join(e.passager && tr('codex.fiche.etatPassager'), e.sansMaladie && tr('codex.fiche.etatSansMaladie'), e.neNourritPas && tr('codex.fiche.etatNeNourritPas'), e.aLAbri && tr('codex.fiche.etatALAbri')),
      sections: () => sections(
        spellFlowSection(e.repas, ETATS_DU_CODEX, tr('codex.fiche.etatAuRepas'), cat),
        chips(tr('codex.fiche.etatEmpeche'), (e.empeche ?? []).map((id) => idRefRow('etatsDObjet', id, undefined, undefined, cat))),
      ),
    }, cat)),
  },
  gardeRobe: {
    label: 'codex.fiche.gardeRobe', genre: 'codex.genre.gardeRobe', group: 'equipement',
    build: (_bibliotheque, cat) => collectionDuCatalogue('gardeRobe', cat).map((e) => depuisEnveloppe(e, {
      sub: join(libelleDeValeur(natureDeGardeRobeSchema, e.kind), e.kind === 'piece' ? libelleDeValeur(categorieDePieceSchema, e.categorie) : undefined),
      sections: () => sections(...renvoisDeGardeRobe(e, cat)),
    }, cat)),
  },
  siegeEngines: {
    label: 'codex.fiche.enginsDeSiege', genre: 'codex.genre.enginsDeSiege', group: 'equipement',
    build: (bibliotheque, cat) => collectionDuCatalogue('siegeEngines', cat).map((t) => depuisEnveloppe(t, {
      label: libelleDUnEnginAuCodex(t.id, cat),
      sub: join(libelleDeValeur(trappingCategorieSchema, t.categorie), weaponGroupLabel(t.weaponGroup?.id, cat) || undefined),
      meta: facts(
        fact('codex.fiche.prix', priceLabel(t.price)), fact('codex.fiche.enc2', t.enc), fact('codex.fiche.disponibilite', t.availability && libelleDeValeur(availabilitySchema, t.availability)),
        fact('codex.fiche.degats', damageFact(t, cat)),
        t.categorie === 'melee'
          ? fact('codex.fiche.allonge', t.reach)
          : fact('codex.fiche.portee', rangeSpecLabel(t.range)),
        fact('codex.fiche.sousLEau', t.sousLEau && tr('codex.fiche.sousLEau.oui')), // DPG 30 l.115
        fact('codex.fiche.endurance', profilDeLaPiece(t, cat).endurance), fact('codex.fiche.blessures', profilDeLaPiece(t, cat).B),
      ),
      sections: () => sections(
        chips(tr('codex.fiche.qualites'), rangeesDeQualites(t.qualities.filter((q) => !t.qualitesAuChoix?.includes(q.id)), cat)),
        atoutsAuChoixSection(t, cat),
        ...sectionsDesFlows(fichierEngins, t, ['onHitEffects'], cat),
        chips(tr('codex.fiche.manoeuvres'), t.manoeuvre ? [idRefRow('maneuvers', t.manoeuvre.id, undefined, undefined, cat)] : []),
        ...reverseSections('siegeEngines', t.id, bibliotheque, cat),
      ),
    }, cat)),
  },
  merchants: {
    label: 'codex.fiche.marchands', genre: 'codex.genre.marchands', group: 'equipement',
    build: (_bibliotheque, cat) => collectionDuCatalogue('merchants', cat).map((m) => {
      const objets = (cle: 'marchand.rayon' | 'marchand.garantis' | 'marchand.exclus' | 'marchand.licences', ids: readonly string[] | undefined) =>
        chips(tr(`codex.fiche.${cle}`), (ids ?? []).map((id) => idRefRow('trappings', id, undefined, undefined, cat)));
      const { qualities, saufCategories = [], saufSubTypes = [], saufObjets = [] } = m.qualitesMinimales ?? { qualities: [] };
      return depuisEnveloppe(m, {
        meta: facts(
          fact('codex.fiche.marchand.rachat', tr('codex.fiche.marchand.partDuPrix', { n: Math.round(m.resaleRate * 100) })),
          fact('codex.fiche.marchand.majoration', m.buyMarkup ? tr('codex.fiche.marchand.partDuPrix', { n: Math.round(m.buyMarkup * 100) }) : null),
          fact('codex.fiche.marchand.marchandage', m.bargainSkill),
          fact('codex.fiche.marchand.reassort', m.restockDays ? tr('codex.fiche.marchand.jours', { n: m.restockDays }) : null),
          fact('codex.fiche.marchand.unites', m.unitKinds?.map((u) => libelleDeValeur(uniteAchetableSchema, u)).join(', ')),
          fact('codex.fiche.metiers', m.acheteur?.metiers.map((x) => libelleDeValeur(metierDAcheteurSchema, x)).join(', ')),
          fact('codex.fiche.marchand.exclusif', m.acheteur?.exclusif ? tr('codex.fiche.oui') : null),
        ),
        sections: () => sections(
          chips(tr('codex.fiche.marchand.familles'), [
            ...(m.categorie.categories ?? []).map((c): CodexRow => ({ t: 'chip', label: libelleDeValeur(trappingCategorieSchema, c) })),
            ...(m.categorie.subTypes ?? []).map((id) => idRefRow('weaponGroups', id, undefined, undefined, cat)),
          ]),
          objets('marchand.rayon', m.rayon),
          objets('marchand.garantis', m.curated),
          objets('marchand.exclus', m.exclus),
          objets('marchand.licences', m.licencesDeGuilde?.map(({ id }) => id)),
          m.tarifs?.length ? {
            title: tr('codex.fiche.marchand.tarifs'), layout: 'list',
            rows: m.tarifs.map((x): CodexRow => ({
              t: 'kv', k: refLabelAuCatalogue('trappings', x.objet, undefined, cat),
              v: garanti(join(priceLabel(x.price), libelleDeValeur(availabilitySchema, x.availability)), x.objet.id, 'tarif'),
            })),
          } : null,
          chips(tr('codex.fiche.marchand.qualitesMinimales'), qualities.map((q) => idRefRow('qualities', q.id, undefined, qualityRefLabel(q, cat), cat))),
          chips(tr('codex.fiche.marchand.saufPour'), [
            ...saufCategories.map((c): CodexRow => ({ t: 'chip', label: libelleDeValeur(trappingCategorieSchema, c) })),
            ...saufSubTypes.map((id) => idRefRow('weaponGroups', id, undefined, undefined, cat)),
            ...saufObjets.map((id) => idRefRow('trappings', id, undefined, undefined, cat)),
          ]),
        ),
      }, cat);
    }),
  },
  weaponGroups: {
    label: 'codex.fiche.groupesDObjet', genre: 'codex.genre.groupesDObjet', group: 'equipement',
    // CRB 086 l.73-78 ; LDB 23 l.74 ; #6163
    build: (bibliotheque, cat) => {
      const groupes = collectionDuCatalogue('weaponGroups', cat);
      return groupes.filter((g) => groupeLuSous(g.id, cat) === g.id).map((g) => depuisEnveloppe(g, {
        sub: valeurFR(fichierGroupesDArmes, 'kind', garanti(entreeDuCoeurDe('weaponGroups', g.id, cat), g.id, 'groupe d’armes').kind),
        sections: () => sections(chips(tr('codex.fiche.metiers'), metierRows(g.metiers ?? [], cat)), ...reverseSections('weaponGroups', groupes.filter((h) => groupeLuSous(h.id, cat) === g.id).map((h) => h.id), bibliotheque, cat)),
      }, cat));
    },
  },
  artefacts: {
    label: 'codex.fiche.artefacts', genre: 'codex.genre.artefacts', group: 'equipement',
    // ADE II 21 l.25-36
    build: (bibliotheque, cat) => collectionDuCatalogue('artefacts', cat).map((a) => depuisEnveloppe(a, {
      meta: facts(
        fact('codex.fiche.coutDeFabrication', a.cout
          ? tr(a.cout.parCapacite ? 'codex.fiche.coutMultiplieParCapacite' : 'codex.fiche.coutMultiplie', { base: libelleDeValeur(baseDeCoutSchema, a.cout.base), facteur: a.cout.facteur })
          : null),
        fact('codex.fiche.tempsDeCreation', a.semaines ? tr('codex.fiche.semainesDeCreation', { n: a.semaines }) : null),
        fact('codex.fiche.unites', a.unites),
        fact('codex.fiche.rayonDeRune', a.runique?.radiusM ? tr('codex.fiche.rayonDeRune.valeur', { m: a.runique.radiusM }) : null),
        fact('codex.fiche.disponibilite', a.availability && libelleDeValeur(availabilitySchema, a.availability)),
        fact('codex.fiche.possessionsCouvertes', [...(a.categories ?? []).map((c) => libelleDeValeur(trappingCategorieSchema, c)), ...(a.shield ? [tr('codex.fiche.bouclier')] : [])].join(', ') || null),
      ),
      sections: () => sections(
        ...supportsDeLaForme(a, cat),
        chips(tr('codex.fiche.supportsAuRayonDouble'), rangeesDeSupports({ objets: a.runique?.supportsAuRayonDouble }, cat)),
        ...reverseSections('artefacts', a.id, bibliotheque, cat),
      ),
    }, cat)),
  },
  astres: {
    label: 'codex.fiche.astres', genre: 'codex.genre.astres', group: 'equipement',
    // ADE II 21 l.167
    build: (bibliotheque, cat) => collectionDuCatalogue('astres', cat).map((a) => depuisEnveloppe(a, {
      meta: facts(fact('codex.fiche.astreVisible', tr(a.deNuit ? 'codex.fiche.astreVisible.nuit' : 'codex.fiche.astreVisible.jour'))),
      sections: () => sections(...reverseSections('astres', a.id, bibliotheque, cat)),
    }, cat)),
  },
  qualities: {
    label: 'codex.fiche.qualites', genre: 'codex.genre.qualites', group: 'equipement',
    build: (bibliotheque, cat) => collectionDuCatalogue('qualities', cat).map((q) => {
      const degats = conditionalDamageNote({ qualities: [{ id: q.id }] }, cat);
      return depuisEnveloppe(q, {
        sub: join(
          libelleDeValeur(polariteSchema, q.polarite),
          q.subType ? libelleDeValeur(sousTypeDeQualiteSchema, q.subType) : '',
          traitArgSkeleton({ specsSource: q.specsSource }) ?? '',
        ),
        meta: facts(
          fact('codex.fiche.drDeGravure', q.rune ? q.rune.dr ?? tr('codex.fiche.drDeGravure.aucun') : null),
          fact('codex.fiche.runeMajeure', q.rune?.majeure ? tr('codex.fiche.runeMajeure.une') : null),
          fact('codex.fiche.agit', q.agit ? libelleDeValeur(porteeDeLaQualiteSchema, q.agit) : null),
          fact('codex.fiche.magieSi', q.magieSi ? humanizeCondition(q.magieSi, [], false, cat) : null),
          fact('codex.fiche.matiereDOuvrage', q.matiere ? tr(q.matiere.objet ? 'codex.fiche.matiereDOuvrage.objet' : 'codex.fiche.matiereDOuvrage.valeur', {
            objet: q.matiere.objet ? refLabelAuCatalogue('trappings', q.matiere.objet, undefined, cat) : '',
            creatures: (q.matiere.creatures ?? []).map((id) => refLabelAuCatalogue('creatures', { id }, undefined, cat)).join(', '),
            prix: q.matiere.prixParEnc ? ` (${formatMoney(q.matiere.prixParEnc)})` : '',
          }) + (q.matiere.dr ? tr('codex.fiche.matiereDOuvrage.dr', { dr: avecSigne(q.matiere.dr) }) : '') : null),
          fact('codex.fiche.entretien', q.entretien ? tr('codex.fiche.entretien.blessures', { n: q.entretien.blessures, reprise: q.entretien.reprise }) : null),
          fact('codex.fiche.grief', q.grief ? tr(q.grief.sauf ? 'codex.fiche.grief.sauf' : 'codex.fiche.grief.peuple', { peuple: refLabelAuCatalogue('groups', q.grief.peuple, undefined, cat), visite: refLabelAuCatalogue('effectTables', q.grief.visite, undefined, cat), sauf: (q.grief.sauf ?? []).map((s) => refLabelAuCatalogue('qualities', { id: s }, undefined, cat)).join(', ') }) : null),
        ),
        sections: () => sections(
          ...(q.rune ? (q.artefacts ?? []).flatMap((id) => supportsDeLaForme(entreeDe('artefacts', id, cat), cat)) : []),
          chips(tr('codex.fiche.qualitesConferees'), rangeesDeQualites(q.confere, cat)),
          passiveSection(q.passive, undefined, cat),
          degats ? { title: tr('codex.fiche.degats'), layout: 'list', rows: [{ t: 'text', text: degats }] } : null,
          ...(q.selonLObjet ?? []).flatMap((c) => {
            const objet = [...(c.type ? [libelleDeValeur(genreDArmeSchema, c.type)] : []), ...(c.groupes ?? []).map((g) => weaponGroupLabel(g, cat)), ...(c.formes ?? []).map((id) => libelleDe('apparences', id, cat)), ...(c.exemplaires ? [tr('codex.fiche.selonLObjet.exemplaires', { n: c.exemplaires })] : []), ...(c.exemplairesMax ? [tr('codex.fiche.selonLObjet.exemplairesMax', { n: c.exemplairesMax })] : [])].join(', ');
            return [
              chips(tr('codex.fiche.qualitesConfereesSelonLObjet', { objet }), rangeesDeQualites(c.confere, cat)),
              chips(tr('codex.fiche.qualitesRetireesSelonLObjet', { objet }), rangeesDeQualites(c.remove?.map((id) => ({ id })), cat)),
              passiveSection(c.passive, tr('codex.fiche.modificateurs2', { v: objet }), cat),
              effectsSection(c.effects, ETATS_DU_CODEX, tr('codex.fiche.effetsDeclenchesSelonLObjet', { objet }), cat),
            ];
          }),
          effectsSection(q.effects, ETATS_DU_CODEX, tr('codex.fiche.effetsDeclenches'), cat),
          ...reverseSections('qualities', q.id, bibliotheque, cat),
        ),
      }, cat);
    }),
  },
  navalTraits: {
    label: 'codex.fiche.traitsAmeliorationsNavales', genre: 'codex.genre.traitsAmeliorationsNavales', group: 'equipement',
    build: (_bibliotheque, cat) => collectionDuCatalogue('navalTraits', cat).map((t) => depuisEnveloppe(t, {
      sub: t.kind === 'trait' ? tr('codex.fiche.traitConstruction') : tr('codex.fiche.amelioration'),
      meta: facts(
        signedFact('codex.fiche.capacite', t.capacityPct, ' %'),
        signedFact('codex.fiche.testDeNavigation', t.navTestMod),
        fact('codex.fiche.cargaisonExposee', t.cargaisonExposee && tr('codex.fiche.cargaisonExposee.parMarin', { lieu: refLabelAuCatalogue('localisationsDeCoque', t.cargaisonExposee.localisation, undefined, cat), n: t.cargaisonExposee.parMarin })),
        fact('codex.fiche.testDeBarre', t.testDeBarre && testSkillLabel(t.testDeBarre, cat)),
        fact('codex.fiche.belier', t.ram && tr('codex.fiche.belierValeur', { ic: avecSigne(t.ram.ic), ap: avecSigne(t.ram.ap) })),
        fact('codex.amelioration.reparation', t.reparation && [
          tr('codex.amelioration.reparation.surcout', { pct: t.reparation.surcoutPct }),
          ...(t.reparation.crans ? [tr('codex.amelioration.reparation.crans', { n: t.reparation.crans })] : []),
        ].join(', ')),
        fact('codex.amelioration.fragile', t.fragile && tr('codex.amelioration.fragile.valeur', { lieu: refLabelAuCatalogue('localisationsDeCoque', t.fragile.localisation, undefined, cat), facteur: t.fragile.facteur })),
        fact('codex.amelioration.allure', t.allure && tr('codex.amelioration.allure.valeur', { difficulte: libelleDeDifficulte(t.allure.difficulty, coeurDeLaPartie(cat)), echec: t.allure.echecPct, impressionnant: t.allure.impressionnantPct })),
        fact('codex.amelioration.allure.avarie', t.allure && tr('codex.amelioration.allure.avarie.valeur', { vitesse: t.allure.avarie.vitessePct, prix: t.allure.avarie.prixPct })),
        signedFact('codex.amelioration.mVersLAval', t.mVersLAval),
        ...(t.ventDuFleuve ? navigationFluviale(cat).windDirections.entries : []).map(({ id, label }) => {
          const v = t.ventDuFleuve?.[id];
          return factNomme(tr('codex.amelioration.ventDuFleuve', { direction: label }), v && (v.facteur ? `× ${v.facteur}` : `${avecSigne(v.ajout ?? 0)} %`));
        }),
        signedFact('codex.amelioration.moral', t.moral),
        fact('codex.fiche.choc', t.choc ? [
          ...(t.choc.qualities ?? []).map((q) => qualityRefLabel(q, cat)),
          ...(t.choc.removeQualities?.length ? [tr('codex.fiche.choc.sans', { qualites: t.choc.removeQualities.map((id) => qualityRefLabel({ id }, cat)).join(', ') })] : []),
          ...(t.choc.damageBonus ? [tr('codex.fiche.choc.degats', { degats: avecSigne(t.choc.damageBonus) })] : []),
          ...(t.choc.drDuConducteur ? [tr('codex.fiche.choc.dr', { dr: avecSigne(t.choc.drDuConducteur) })] : []),
        ].join(', ') : null),
        // EW 20 l.23-58, l.72
        fact('codex.amelioration.places', t.bords?.map((b) => tr('codex.amelioration.placesDuBord', { bord: tr(b.closed ? 'ecran.bord.ferme' : 'ecran.bord.ouvert').toLowerCase(), places: b.places })).join(', ')),
        fact('codex.amelioration.abri', t.bordCouvert && refLabelAuCatalogue('structures', garanti(t.structure, t.id, 'Structure du bord couvert'), undefined, cat)),
        fact('codex.amelioration.frappe', t.frappeDuBord && refLabelAuCatalogue('regles', t.frappeDuBord.rule, undefined, cat)),
        fact('codex.amelioration.viseeLevee', t.viseeLevee && refLabelAuCatalogue('localisationsDeCoque', t.viseeLevee, undefined, cat)),
      ),
      sections: () => sections(
        chips(tr('codex.amelioration.exige'), (t.exige ?? []).map((id) => idRefRow('navalTraits', id, undefined, undefined, cat))),
        chips(tr('codex.amelioration.remplace'), (t.remplace ?? []).map((id) => idRefRow('navalTraits', id, undefined, undefined, cat))),
        chips(tr('codex.amelioration.armement'), (t.armement ?? []).map(({ engin }) => idRefRow('siegeEngines', engin.id, undefined, undefined, cat))),
        chips(tr('codex.amelioration.desarme'), (t.remplaceLArmement ?? []).map((id) => idRefRow('stations', id, undefined, undefined, cat))),
        passiveSection(t.passive, undefined, cat),
        passiveSection(t.servants?.passive, t.servants && tr('codex.amelioration.servants', { station: refLabelAuCatalogue('stations', t.servants.station, undefined, cat) }), cat),
      ),
    }, cat)),
  },
  shipHullSizes: {
    ordre: 'livre', label: 'codex.fiche.gabaritsDeCoqueConstructionNavale', genre: 'codex.genre.gabaritsDeCoqueConstructionNavale', group: 'equipement', cluster: 'codex.fiche.merRiviere', sourceRef: 'MDG 54-58',
    build: (_bibliotheque, cat) => collectionDuCatalogue('shipHullSizes', cat).map((s) => ({
      id: s.id, label: libelleDeValeur(shipSizeSchema, s.size), source: src(s.source, cat),
      meta: facts(
        fact('codex.fiche.cout2', formatMoney(priceToMoney({ gold: s.costGold, silver: 0, brass: 0 }))),
        fact('codex.fiche.equipage', s.crew),
        ...s.propulsions.map((p) => factNomme(refLabelAuCatalogue('propulsions', p.propulsion, undefined, cat), tr('codex.fiche.mEquipage', { m: p.m, crew: p.crew }))),
        fact('codex.fiche.longueur', `${fourchette(s.longueurM.min, s.longueurM.max)} m`), // MDG 55 l.24
        fact('codex.fiche.endurance', s.e), fact('codex.fiche.blessures', s.b), fact('codex.fiche.capacite', s.capacity),
      ),
      sections: () => sections(shipConstructionRulesSection(cat)),
    })),
  },
  shipSpeedTraits: {
    ordre: 'livre', label: 'codex.fiche.traitsDeVitesseConstructionNavale', genre: 'codex.genre.traitsDeVitesseConstructionNavale', group: 'equipement', cluster: 'codex.fiche.merRiviere', sourceRef: 'MDG 54-58',
    build: (_bibliotheque, cat) => collectionDuCatalogue('shipSpeedTraits', cat).map((t) => depuisEnveloppe(t, {
      meta: facts(
        signedFact('codex.fiche.mouvement', t.mMod), signedFact('codex.fiche.capacite', t.capacityPct, ' %'),
        signedFact('codex.fiche.manoeuvrabilite2', t.manDR || undefined, ' DR'), signedFact('codex.fiche.cout2', t.costPct, ' %'),
      ),
    }, cat)),
  },
  shipConstructionTraits: {
    label: 'codex.fiche.traitsDeConstructionNavire', genre: 'codex.genre.traitsDeConstructionNavire', group: 'equipement', cluster: 'codex.fiche.merRiviere', sourceRef: 'MDG 54-58',
    build: (_bibliotheque, cat) => collectionDuCatalogue('shipConstructionTraits', cat).map((t) => ({
      id: t.id, label: refLabelAuCatalogue('navalTraits', { id: t.id }, undefined, cat), source: src(t.source, cat),
      meta: facts(
        fact('codex.fiche.niveauMax', t.maxLevel), signedFact('codex.fiche.coutNiveau', t.costPctPerLevel, ' %'),
        signedFact('codex.fiche.enduranceNiveau', t.ePerLevel), signedFact('codex.fiche.blessuresNiveau', t.bPctPerLevel, ' %'),
        signedFact('codex.fiche.capaciteNiveau', t.capacityPctPerLevel, ' %'),
      ),
    })),
  },
} satisfies Partial<Record<CleCodex, CodexCategorySpec>>;
