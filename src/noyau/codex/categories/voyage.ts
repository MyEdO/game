/** Les catégories du Codex : la route, la mer, le calendrier et la bataille de masse. */

import { AXES_DU_CIEL, cielPose, libelleDuCiel, ligneDAttaqueDuCiel } from '../../../engine/ciel';
import {
  type Catalogue,
  type EntreeDuDataset,
  coeurDeLaPartie,
  collectionDuCatalogue,
  entreeDe,
  libelleDe,
  regle,
} from '../../../data/schemas/catalogue/catalogue';
import {
  type CodexCategorySpec,
  type FicheDeSpec,
  type CodexRow,
  type CodexSection,
  ETATS_DU_CODEX,
  cargoRow,
  chips,
  depuisEnveloppe,
  epreuveDite,
  fact,
  facts,
  idRefRow,
  sections,
  sectionsDuCoup,
  src,
  valeurDeCharge,
} from '../fiche';
import { t as tr, type MsgKey } from '../../../i18n';
import { avecSigne } from '../../../lib/avecSigne';
import { allureLabel } from '../../../engine/mountTravel';
import { libelleDuChamp } from '../editFields';
import { sequelleDeMonteSchema } from '../../../data/schemas/grammaire/tablesDeVoyage';
import type { IncidentDeMonte, MountIncidentEffects, ProblemeDeVehicule } from '../../../engine/travelTables';
import { type DeDeTable, bandeAuDe, deDeLaTableTiree, facesDuDe, fourchette } from '../../../engine/tables';
import { passiveSection, spellFlowSection } from '../describe';
import { sectionsDesFlows } from '../flowsDesChamps';
import { file as fichierMeteo } from '../../../data/schemas/defs/voyage/weather';
import { file as fichierExposition, waterTableSchema } from '../../../data/schemas/defs/voyage/water-exposure';
import { libelleDeValeur } from '../../../data/schemas/grammaire/meta';
import { deDeTirageDe, rangeesDe } from '../../../data/schemas/rangees';
import * as accidents from '../../../data/schemas/defs/voyage/driving-mishap';
import { file as fichierNavigationFluviale } from '../../../data/schemas/defs/voyage/river-navigation';
import type { RiverWindEffect } from '../../../engine/riverNavigation';
import { type Difficulty, libelleDeDifficulte, montantAffiche } from '../../../engine/types';
import { formatDice } from '../../../engine/dice';
import { file as fichierNavigationAerienne } from '../../../data/schemas/defs/voyage/air-navigation';
import type { EffetDuVentEnVol } from '../../../engine/airNavigation';
import { libelleOuAbsence, refLabel as refLabelAuCatalogue } from '../../../data/schemas/catalogue/libelles';
import { type Weather } from '../../../engine/travelStages';
import { timePhrase } from '../mots/conditions';
import { file as fichierBataille } from '../../../data/schemas/defs/combat/mass-battle';
import * as incidentsDeMonte from '../../../data/schemas/defs/voyage/incidents-monture';
import * as problemesDeVehicule from '../../../data/schemas/defs/voyage/problemes-vehicule';
import { file as fichierEvenementsMaritimes } from '../../../data/schemas/defs/mer/sea-events';
import { progressionModeSchema } from '../../../data/schemas/defs/mer/naval-progression';
import { file as fichierNavigationMaritime } from '../../../data/schemas/defs/mer/sea-navigation';
import { directionDeLaRoseSchema } from '../../../data/schemas/grammaire/ventDeNavigation';
import { composeRollLabel } from '../../rollSeam';
import { file as fichierPerilsMaritimes } from '../../../data/schemas/defs/mer/sea-perils';
import { axeDuCielSchema, saisonSchema, windAspectSchema } from '../../../data/schemas/grammaire/valeurs/meteo';
import { file as fichierCommerceMaritime } from '../../../data/schemas/defs/commerce/sea-cargo';
import { issueDuTestSchema } from '../../../data/schemas/grammaire/valeurs/enums';
import { file as fichierCommerceTerrestre } from '../../../data/schemas/defs/commerce/land-cargo';
import { file as fichierContrebande } from '../../../data/schemas/defs/commerce/contrebande';
import { garanti } from '../../../lib/garanti';
import { file as fichierMoral } from '../../../data/schemas/defs/mer/crew-morale';
import { constatDuBordSchema } from '../../../data/schemas/grammaire/moralDuBord';
import type { CleCodex } from '../../../data/schemas/_cles-de-dataset.generated';


/** Ce qu'un degré du ciel ajoute aux Tests, une ligne par rangée de ses `mods`. EDOC 052 l.35 ; MDG 63 l.28-41 */
const faitsDesMods = (mods: EntreeDuDataset<'precipitations'>['mods'], cat: Catalogue) => (mods ?? []).map(({ skills, physiques, mod }) =>
  fact(skills ? skills.map((s) => refLabelAuCatalogue('skills', s, undefined, cat)).join(', ') : tr(physiques ? 'codex.fiche.testsPhysiques' : 'codex.fiche.autresTests'), avecSigne(mod)));

/** Ce qu'une force de vent fait à la vitesse d'un navire, par vent relatif. MDG 63 l.110-130 ; MDG 56 l.63-71 */
const effetsDuVent = (titre: MsgKey, effet: EntreeDuDataset<'vents'>['effet']): CodexSection => ({
  title: tr(titre), layout: 'list',
  rows: windAspectSchema.options.map((aspect): CodexRow => {
    const { pctSail, pctOther, encalmine, affaler, virement } = effet[aspect];
    return {
      t: 'kv', k: libelleDeValeur(windAspectSchema, aspect), v: [
        encalmine && tr('codex.fiche.encalmine'), affaler && tr('codex.fiche.affaler'), virement && tr('codex.fiche.virement'),
        pctSail !== undefined && tr('codex.fiche.vitesseALaVoile', { pct: avecSigne(pctSail) }), pctOther !== undefined && tr('codex.fiche.vitesseSansVoile', { pct: avecSigne(pctOther) }),
      ].filter(Boolean).join(' · '),
    };
  }),
});

/** Le barème de surcharge d'une cale : ses paliers, puis son plafond. MDG 54 l.71-76 ; MSRC 32 l.31 ; EER 014 l.37 */
const sectionDeSurcharge = ({ paliers, seuilInclus, pctPlafond }: Catalogue['sea-cargo.json']['surcharge']): CodexSection => ({
  title: tr('codex.fiche.surchargeDeLaCale'), layout: 'list',
  rows: [
    ...paliers.map((p): CodexRow => ({ t: 'kv', k: `${seuilInclus ? '≥' : '>'} ${p.pctDepuis} %`, v: tr('codex.fiche.palierDeSurcharge', { label: p.label, mMod: avecSigne(p.mMod), drDeManoeuvre: avecSigne(p.drDeManoeuvre) }) })),
    { t: 'kv', k: tr('codex.fiche.limiteAbsolue'), v: `${pctPlafond} %` },
  ],
});

/** Item Codex d'une rangée de table de voyage : sa bande au dé `de` de sa table, et son texte. EDOC 043 l.15-39,
 *  EDOC 044 l.78-83 */
function travelEntryItem(e: IncidentDeMonte | ProblemeDeVehicule, de: DeDeTable, cat: Catalogue): FicheDeSpec {
  return depuisEnveloppe(e, { sub: e.min === undefined || e.max === undefined ? undefined : bandeAuDe(de, e.min, e.max) }, cat);
}

/** Item Codex d'un Incident de monte : la rangée de voyage et la séquelle de la bête. EDOC 043 l.22-39 */
function incidentDeMonteItem(e: IncidentDeMonte, de: DeDeTable, cat: Catalogue): FicheDeSpec {
  const { riderTest, ridingPenalty, forcedAllure, siForcee, ...suites } = e.mount ?? {};
  const nom = (cle: keyof MountIncidentEffects) => libelleDuChamp(cle, { noeud: sequelleDeMonteSchema, niveau: 'profondeur' }, cat);
  const { devient, price } = siForcee ?? {};
  return {
    ...travelEntryItem(e, de, cat),
    meta: facts(
      fact(nom('riderTest'), riderTest && tr('codex.fiche.testSinonChute', { test: epreuveDite(riderTest.test, riderTest.test.difficulty, cat), m: riderTest.fallM })),
      fact(nom('ridingPenalty'), ridingPenalty && avecSigne(ridingPenalty)),
      fact(nom('forcedAllure'), forcedAllure && allureLabel(forcedAllure)),
      ...(Object.keys(suites) as (keyof typeof suites)[]).map((cle) => fact(nom(cle), valeurDeCharge(suites[cle]))),
    ),
    sections: () => sections(
      spellFlowSection(price, ETATS_DU_CODEX, nom('siForcee'), cat),
      devient && { title: nom('siForcee'), layout: 'chips', rows: [idRefRow('incidentsMonture', devient.id, undefined, undefined, cat)] },
    ),
  };
}

/** Item Codex d'un Problème de véhicule : la rangée de voyage, son effet sur le véhicule et sur ses gens. */
function problemeDeVehiculeItem(e: ProblemeDeVehicule, de: DeDeTable, cat: Catalogue): FicheDeSpec {
  return {
    ...travelEntryItem(e, de, cat),
    sections: () => sections(passiveSection(e.vehicleOps, tr('codex.fiche.effetSurLeVehicule'), cat), ...(e.victimes ?? []).flatMap((v) => sectionsDuCoup(tr('codex.fiche.effetSurLesOccupants'), v, cat))),
  };
}

function seaEventItem(e: EntreeDuDataset<'seaBoardEvents'>, faces: number | undefined, cat: Catalogue): FicheDeSpec {
  return depuisEnveloppe(e, {
    sub: fourchette(e.min, e.max, faces),
    sections: () => sections(spellFlowSection(e.consequence, ETATS_DU_CODEX, tr('codex.fiche.consequences'), cat)),
  }, cat);
}

/** Section « Modificateurs » d'Exposition hydrique — groupée par table (Source d'eau / Blessures et
 *  États), chaque ligne portant son contexte d'application (Ingestion/Immersion). */
function waterModifiersSection(mods: Catalogue[typeof fichierExposition]['modificateurs']): CodexSection | null {
  if (!mods.length) return null;
  const groups = [...new Set(mods.map((m) => m.table))];
  const rows: CodexRow[] = [];
  for (const g of groups) {
    rows.push({ t: 'sub', label: libelleDeValeur(waterTableSchema, g) });
    for (const m of mods.filter((x) => x.table === g))
      rows.push({ t: 'kv', k: m.label, v: `${avecSigne(m.mod)} (${m.appliesTo.join(', ')})` });
  }
  return { title: tr('codex.fiche.modificateurs'), layout: 'list', rows };
}


/** Compétence d'un marchand tiré au hasard (« 3d10 + 40 »), MDG 81 l.31 et MSRC 40 l.126. */
const competenceDuMarchand = (c: { d10: number; plus: number }): string => `${c.d10}d10 + ${c.plus}`;

export const CATEGORIES_VOYAGE = {
  drivingMishap: {
    ordre: 'livre', label: 'codex.fiche.accidentsDeConduiteDAttelage', group: 'tables', cluster: 'codex.fiche.voyageTerrestre', sourceRef: 'LDB 09',
    build: (_bibliotheque, cat) => {
      const tableau = cat['driving-mishap.json'];
      if (!tableau) return [];
      const de = deDeTirageDe<typeof accidents>(tableau);
      return rangeesDe<typeof accidents>(tableau).map((e) => ({
        id: e.id, label: e.label, sub: bandeAuDe(de, e.min, e.max), desc: e.desc,
        meta: facts(fact(tr('codex.fiche.type'), libelleDeValeur(accidents.drivingMishapOutcomeSchema, e.issue))),
      }));
    },
  },
  riverNavigation: {
    label: 'codex.fiche.navigationFluvialeVentChavirageEchouage', group: 'tables', cluster: 'codex.fiche.merRiviere', sourceRef: 'MSRC 26-32',
    build: (_bibliotheque, cat) => {
      const n = cat[fichierNavigationFluviale];
      if (!n) return [];
      const effectText = (e: RiverWindEffect): string => {
        const parts: string[] = [];
        if (e.pourcentage != null) parts.push(tr('codex.riviere.vitesse', { pct: avecSigne(e.pourcentage) }));
        if (e.derive) parts.push(tr('codex.riviere.derive'));
        if (e.louvoyage) parts.push(tr('codex.riviere.louvoyer'));
        if (e.risqueDeChavirage) parts.push(tr('codex.riviere.chavirage'));
        if (e.risqueDeGreement) parts.push(tr('codex.riviere.greement'));
        return parts.join(' · ') || '—';
      };
      return [{
        id: n.id, label: tr('codex.fiche.navigationFluviale'), source: src(n.source, cat),
        meta: facts(
          fact(tr('codex.fiche.savoirVoiesFluviales'), montantAffiche({ dr: n.savoirVoiesFluvialesDR })),
          fact(tr('codex.fiche.difficulteDeBase'), libelleDeDifficulte(n.navBaseDifficulty, coeurDeLaPartie(cat))),
          fact(tr('codex.fiche.difficulteDeLouvoyer'), libelleDeDifficulte(n.tackDifficulty, coeurDeLaPartie(cat))),
        ),
        sections: () => sections(
          {
            title: tr('codex.fiche.forceDuVent', { die: formatDice(deDeLaTableTiree(n.windForces)) }), layout: 'list',
            rows: n.windForces.entries.map((f) => ({ t: 'kv', k: fourchette(f.min, f.max, facesDuDe(deDeLaTableTiree(n.windForces))), v: f.label } as CodexRow)),
          },
          {
            title: tr('codex.fiche.directionDuVentRelativeAu', { die: formatDice(deDeLaTableTiree(n.windDirections)) }), layout: 'list',
            rows: n.windDirections.entries.map((d) => ({ t: 'kv', k: fourchette(d.min, d.max, facesDuDe(deDeLaTableTiree(n.windDirections))), v: d.label } as CodexRow)),
          },
          {
            title: tr('codex.fiche.effetDuVentForceDirection'), layout: 'list',
            rows: n.windForces.entries.flatMap((f) => n.windDirections.entries.map((d) => ({
              t: 'kv', k: `${f.label} · ${d.label}`, v: effectText(f.effet[d.id]),
            } as CodexRow))),
          },
          sectionDeSurcharge(n.surcharge),
          {
            title: tr('codex.fiche.chavirageTresFortDeCote'), layout: 'list',
            rows: [
              { t: 'kv', k: tr('codex.fiche.retirerLaVoile'), v: libelleDeDifficulte(n.capsize.removeSailDifficulty, coeurDeLaPartie(cat)) } as CodexRow,
              { t: 'kv', k: tr('codex.fiche.redresserParRound'), v: tr('codex.fiche.cumulatifParEchec', { v: libelleDeDifficulte(n.capsize.rightDifficulty, coeurDeLaPartie(cat)), v2: Math.abs(n.capsize.rightCumulativePenalty) }) } as CodexRow,
            ],
          },
          {
            title: tr('codex.fiche.autresDangers'), layout: 'list',
            rows: [
              { t: 'kv', k: tr('codex.fiche.horsDeControle'), v: tr('codex.fiche.navigation', { navPenalty: n.horsDeControle.navPenalty }) } as CodexRow,
              { t: 'kv', k: tr('codex.fiche.sEchouer'), v: tr('codex.fiche.degatsDeCoque', { hullDamage: n.echouage.hullDamage }) } as CodexRow,
              { t: 'kv', k: tr('codex.fiche.reparationTemporaire'), v: tr('codex.fiche.difficulteBlessures', { v: libelleDeDifficulte(regle('fleuve-reparation-temporaire-reparation-difficulte', cat), coeurDeLaPartie(cat)), v2: formatDice(n.temporaryRepair.woundsPerRepair.dice) }) } as CodexRow,
            ],
          },
        ),
      }];
    },
  },

  airNavigation: {
    label: 'codex.fiche.navigationAerienne', group: 'tables', cluster: 'codex.fiche.merRiviere', sourceRef: 'EER 014',
    build: (_bibliotheque, cat) => {
      const n = cat[fichierNavigationAerienne];
      const fleuve = cat[fichierNavigationFluviale];
      if (!n || !fleuve) return [];
      const effet = (e: EffetDuVentEnVol): string => [
        ...(e.pourcentage != null ? [tr('codex.riviere.vitesse', { pct: avecSigne(e.pourcentage) })] : []),
        ...(e.louvoyage ? [tr('codex.air.louvoyer')] : []),
        ...(e.tempete ? [tr('codex.air.tempete')] : []),
      ].join(' · ') || '—';
      const difficulte = (d: Difficulty) => libelleDeDifficulte(d, coeurDeLaPartie(cat));
      return [{
        id: n.id, label: tr('codex.fiche.navigationAerienne'), source: src(n.source, cat),
        meta: facts(
          fact(tr('codex.fiche.difficulteDeLouvoyer'), difficulte(n.louvoyage.difficulty)),
          fact(tr('codex.air.decollageEtAtterrissage'), difficulte(n.decollageEtAtterrissage.difficulty)),
          fact(tr('codex.air.tenirLAir'), difficulte(n.tenirLAir.difficulty)),
          fact(tr('codex.air.guet'), difficulte(n.guet.difficulty)),
          fact(tr('codex.air.hauteAltitude'), tr('codex.air.charbonDAltitude', { enc: n.hauteAltitude.encParHeure, tranche: n.hauteAltitude.tranche, seuil: n.hauteAltitude.audelaDe })),
        ),
        sections: () => sections(
          {
            title: tr('codex.fiche.effetDuVentForceDirection'), layout: 'list',
            rows: fleuve.windForces.entries.flatMap((f) => fleuve.windDirections.entries.map((d) => ({
              t: 'kv', k: `${f.label} · ${d.label}`, v: effet(n.effects[f.id]?.[d.id] ?? {}),
            } as CodexRow))),
          },
          sectionDeSurcharge(n.surcharge),
        ),
      }];
    },
  },
  calendarMonths: {
    ordre: 'livre', label: 'codex.fiche.calendrierMois', group: 'tables', cluster: 'codex.fiche.calendrier',
    build: (_bibliotheque, cat) => collectionDuCatalogue('calendarMonths', cat).map((m) => depuisEnveloppe(m, {
      sub: tr('codex.fiche.jours', { days: m.jours }), meta: facts(fact(tr('codex.fiche.nomNain'), m.labelNain)),
    }, cat)),
  },
  calendarIntercalary: {
    ordre: 'livre', label: 'codex.fiche.calendrierJoursIntercalaires', group: 'tables', cluster: 'codex.fiche.calendrier',
    build: (_bibliotheque, cat) => collectionDuCatalogue('calendarIntercalary', cat).map((i) => depuisEnveloppe(i, {
      sub: i.afterMonth < 0 ? tr('codex.fiche.avantLe1Mois') : tr('codex.fiche.apres', { v: libelleOuAbsence(collectionDuCatalogue('calendarMonths', cat)[i.afterMonth], 'mois', String(i.afterMonth)) }),
      meta: facts(fact(tr('codex.fiche.nomNain'), i.labelNain)),
    }, cat)),
  },
  calendarWeekdays: {
    ordre: 'livre', label: 'codex.fiche.calendrierJoursDeLaSemaine', group: 'tables', cluster: 'codex.fiche.calendrier',
    build: (_bibliotheque, cat) => collectionDuCatalogue('calendarWeekdays', cat).map((w) => depuisEnveloppe(w, undefined, cat)),
  },
  calendarPhases: {
    ordre: 'livre', label: 'codex.fiche.calendrierPhasesDuJour', group: 'tables', cluster: 'codex.fiche.calendrier',
    build: (_bibliotheque, cat) => collectionDuCatalogue('calendarPhases', cat).map((p) => ({
      id: p.id, label: p.label, // `p.icon` = id d'icône (time/*, registre src/data/schemas/icons), plus un glyphe affichable en préfixe

      sub: tr('codex.fiche.des', { v: String(Math.floor(p.seuil / 60)).padStart(2, '0'), v2: String(p.seuil % 60).padStart(2, '0') }),
    })),
  },
  weather: {
    ordre: 'livre', label: 'codex.fiche.meteoDeVoyage', group: 'tables', cluster: 'codex.fiche.voyageTerrestre',
    build: (_bibliotheque, cat) => collectionDuCatalogue('weather', cat).map((s) => depuisEnveloppe(s, {
      sub: tr('codex.fiche.plagesDuDe', { length: s.entries.length, die: formatDice(s.die) }),
      sections: () => sections(
        { title: tr('codex.fiche.tirageDuJour'), layout: 'list', rows: s.entries.map((r): CodexRow => ({ t: 'kv', k: fourchette(r.min, r.max), v: libelleDuCiel(cielPose(r), cat) })) },
        s.decalages && {
          title: tr('codex.fiche.modificateurSaisonnier'), layout: 'list',
          rows: saisonSchema.options.map((id): CodexRow => ({ t: 'kv', k: entreeDe('weather', id, cat)?.label ?? id, v: avecSigne(s.decalages!.saison[id]) })),
        },
        s.decalages && {
          title: tr('codex.fiche.modificateurMerChaude'), layout: 'list',
          rows: AXES_DU_CIEL.flatMap((axe): CodexRow[] => (s.decalages!.merChaude[axe] ? [{ t: 'kv', k: libelleDeValeur(axeDuCielSchema, axe), v: avecSigne(s.decalages!.merChaude[axe]) }] : [])),
        },
      ),
    }, cat)),
  },
  weatherConditions: {
    ordre: 'livre', label: 'codex.fiche.conditionsMeteo', group: 'tables', cluster: 'codex.fiche.voyageTerrestre',
    build: (_bibliotheque, cat) => collectionDuCatalogue('weatherConditions', cat).map((c) => {
      const auTir = ligneDAttaqueDuCiel({ temps: c.id as Weather }, 'distance', cat);
      return depuisEnveloppe(c, {
        meta: facts(
          fact(tr('codex.fiche.visibilite'), c.visibiliteM != null ? `${c.visibiliteM} m` : null),
          fact(tr('codex.fiche.armesADistance'), c.rangedUseless ? tr('codex.fiche.inutilisables') : auTir && montantAffiche(auTir)),
          ...faitsDesMods(c.mods, cat),
          fact(tr('codex.fiche.mouvement'), c.movementWalkOnly ? tr('codex.fiche.marcheSeulement') : null),
          fact(tr('codex.fiche.poudreExposee'), c.powderUseless ? tr('codex.fiche.inutilisable') : null),
          fact(tr('codex.fiche.creneauDuTemps'), c.creneau ? timePhrase(c.creneau) : null),
          fact(tr('codex.fiche.testsDeContraction'), c.contraction ? (c.contraction.dr !== undefined ? tr('codex.fiche.drSigne', { dr: avecSigne(c.contraction.dr) }) : avecSigne(c.contraction.target!)) : null),
          fact(tr('codex.fiche.temperature'), c.temperature ? refLabelAuCatalogue('weatherTemperatures', c.temperature, undefined, cat) : null),
          fact(tr('codex.fiche.activitesSeules'), c.activitesSeules?.map((id) => refLabelAuCatalogue('activities', { id }, undefined, cat)).join(', ')),
        ),
        sections: () => sections(spellFlowSection(c.consequence, ETATS_DU_CODEX, tr('codex.fiche.consequences'), cat), ...sectionsDesFlows(fichierMeteo, c, ['epreuve'], cat, ['conditions'])),
      }, cat);
    }),
  },
  precipitations: {
    ordre: 'livre', label: 'codex.fiche.precipitations', group: 'tables', cluster: 'codex.fiche.merRiviere',
    build: (_bibliotheque, cat) => collectionDuCatalogue('precipitations', cat).map((p) => depuisEnveloppe(p, { meta: facts(...faitsDesMods(p.mods, cat)) }, cat)),
  },
  visibilites: {
    ordre: 'livre', label: 'codex.fiche.visibilites', group: 'tables', cluster: 'codex.fiche.merRiviere',
    build: (_bibliotheque, cat) => collectionDuCatalogue('visibilites', cat).map((v) => depuisEnveloppe(v, {
      meta: facts(fact(tr('codex.fiche.testsALaVue'), v.drPenalty === undefined ? null : tr('codex.fiche.drAuDelaDeM', { drPenalty: v.drPenalty, beyondM: String(v.beyondM) }))),
    }, cat)),
  },
  vents: {
    ordre: 'livre', label: 'codex.fiche.vents', group: 'tables', cluster: 'codex.fiche.merRiviere',
    build: (_bibliotheque, cat) => collectionDuCatalogue('vents', cat).map((v) => {
      const auTir = ligneDAttaqueDuCiel({ vent: v.id }, 'distance', cat);
      return depuisEnveloppe(v, {
        meta: facts(fact(tr('codex.fiche.armesADistance'), auTir && montantAffiche(auTir))),
        sections: () => sections(effetsDuVent('codex.fiche.effetDuVent', v.effet), effetsDuVent('codex.fiche.effetDuVentAuClinfoc', v.effetClinfoc)),
      }, cat);
    }),
  },
  // ADE II 26-29
  massBattlePowerEstimate: {
    ordre: 'livre', label: 'codex.fiche.batailleDeMasseEstimationDePuissance', group: 'tables', cluster: 'codex.fiche.batailleDeMasse',
    build: (_bibliotheque, cat) => collectionDuCatalogue('massBattlePowerEstimate', cat).map((p) => depuisEnveloppe(p, {
      meta: facts(fact(tr('codex.fiche.puissanceAlliee'), p.allie), fact(tr('codex.fiche.puissanceEnnemie'), p.ennemi)),
      desc: p.example,
    }, cat)),
  },
  massBattleMightModifiers: {
    label: 'codex.fiche.batailleDeMasseModificateursDePuissance', group: 'tables', cluster: 'codex.fiche.batailleDeMasse',
    build: (_bibliotheque, cat) => collectionDuCatalogue('massBattleMightModifiers', cat).map((m) => depuisEnveloppe(m, {
      meta: facts(fact(tr('codex.fiche.modificateur'), avecSigne(m.mod))),
      desc: m.example,
    }, cat)),
  },
  massBattleWarMachines: {
    label: 'codex.fiche.batailleDeMasseMachinesDeGuerre', group: 'tables', cluster: 'codex.fiche.batailleDeMasse', sourceRef: 'ADE II 26-29',
    build: (_bibliotheque, cat) => {
      const bataille = cat[fichierBataille];
      if (!bataille) return [];
      return [{
        id: 'mass-battle',
        label: tr('codex.fiche.batailleDeMasseMachinesDeGuerre'),
        sections: () => sections(chips(tr('codex.fiche.enginsDeSiege'), bataille.warMachines.map((id) => idRefRow('siegeEngines', id, undefined, undefined, cat)))),
      }];
    },
  },
  massBattleStructures: {
    label: 'codex.fiche.batailleDeMasseStructures', group: 'tables', cluster: 'codex.fiche.batailleDeMasse',
    build: (_bibliotheque, cat) => collectionDuCatalogue('massBattleStructures', cat).map((s) => depuisEnveloppe(s, {
      meta: facts(fact('BE', s.be), fact(tr('codex.fiche.blessures'), s.blessures), fact(tr('codex.fiche.atouts'), s.traits)),
    }, cat)),
  },
  massBattleTravaux: {
    label: 'codex.fiche.batailleDeMasseTravaux', group: 'tables', cluster: 'codex.fiche.batailleDeMasse',
    build: (_bibliotheque, cat) => collectionDuCatalogue('massBattleTravaux', cat).map((w) => depuisEnveloppe(w, {
      meta: facts(
        fact(tr('codex.fiche.journeesDeTravail'), w.journees), fact(tr('codex.fiche.brasParJour'), w.parJour ?? null), fact(tr('codex.fiche.puissanceAuSiege'), w.puissance === undefined ? null : avecSigne(w.puissance)),
        fact(tr('codex.fiche.recolte'), w.recolte?.fret ? `${w.recolte.fret.enc} ${refLabelAuCatalogue('cargoes', w.recolte.fret.cargo, undefined, cat)}` : null),
        fact(tr('codex.fiche.ravitaillementRecolte'), w.recolte?.ravitaillement ? avecSigne(w.recolte.ravitaillement) : null),
        fact(tr('codex.fiche.mecontentement'), w.mecontente ? entreeDe('jauges', w.mecontente.jauge.id, cat)?.facteurs.find((f) => f.id === w.mecontente!.facteur.id)?.label ?? null : null),
      ),
    }, cat)),
  },
  massBattleHazards: {
    ordre: 'livre', label: 'codex.fiche.batailleDeMasseAleasDeBataille', group: 'tables', cluster: 'codex.fiche.batailleDeMasse',
    build: (_bibliotheque, cat) => {
      const bataille = cat[fichierBataille];
      if (!bataille) return [];
      const de = deDeLaTableTiree(bataille.hazards);
      return collectionDuCatalogue('massBattleHazards', cat).map((h) => depuisEnveloppe(h, {
        sub: bandeAuDe(de, h.min, h.max), sections: () => sections(...sectionsDesFlows(fichierBataille, h, ['occupants', 'finDeRound', 'troupe'], cat, ['hazards', 'entries'])),
      }, cat));
    },
  },
  incidentsMonture: {
    ordre: 'livre', label: 'codex.fiche.incidentsDeMonte', group: 'tables', cluster: 'codex.fiche.voyageTerrestre',
    build: (_bibliotheque, cat) => {
      const tableau = cat[incidentsDeMonte.file];
      if (!tableau) return [];
      const de = deDeTirageDe<typeof incidentsDeMonte>(tableau);
      return collectionDuCatalogue('incidentsMonture', cat).map((e) => incidentDeMonteItem(e, de, cat));
    },
  },
  problemesVehicule: {
    ordre: 'livre', label: 'codex.fiche.problemesDeVehicule', group: 'tables', cluster: 'codex.fiche.voyageTerrestre',
    build: (_bibliotheque, cat) => {
      const tableau = cat[problemesDeVehicule.file];
      if (!tableau) return [];
      const de = deDeTirageDe<typeof problemesDeVehicule>(tableau);
      return collectionDuCatalogue('problemesVehicule', cat).map((e) => problemeDeVehiculeItem(e, de, cat));
    },
  },
  seaBoardEvents: {
    ordre: 'livre', label: 'codex.fiche.evenementsDeBordMer', group: 'tables', cluster: 'codex.fiche.merRiviere', sourceRef: 'MDG 79',
    build: (_bibliotheque, cat) => {
      const tableau = cat[fichierEvenementsMaritimes];
      if (!tableau) return [];
      const faces = facesDuDe(deDeLaTableTiree(tableau.boardEvents));
      return collectionDuCatalogue('seaBoardEvents', cat).map((e) => seaEventItem(e, faces, cat));
    },
  },
  seaPortEvents: {
    ordre: 'livre', label: 'codex.fiche.evenementsDePortMer', group: 'tables', cluster: 'codex.fiche.merRiviere', sourceRef: 'MDG 79',
    build: (_bibliotheque, cat) => collectionDuCatalogue('seaPortEvents', cat).map((e) => seaEventItem(e, undefined, cat)),
  },
  seaFastVoyage: {
    ordre: 'livre', label: 'codex.fiche.voyageRapideMer', group: 'tables', cluster: 'codex.fiche.merRiviere', sourceRef: 'MDG 78',
    build: (_bibliotheque, cat) => {
      const tableau = cat[fichierEvenementsMaritimes];
      if (!tableau) return [];
      const faces = facesDuDe(deDeLaTableTiree(tableau.fastVoyage));
      return collectionDuCatalogue('seaFastVoyage', cat).map((e) => seaEventItem(e, faces, cat));
    },
  },
  waterExposure: {
    label: 'codex.fiche.expositionALEauMaladiesHydriques', group: 'tables', cluster: 'codex.fiche.merRiviere', sourceRef: 'MSRC 54',
    build: (_bibliotheque, cat) => {
      const w = cat[fichierExposition];
      if (!w) return [];
      return [{
        id: w.id, label: w.label, desc: w.desc, source: src(w.source, cat),
        meta: facts(
          fact(tr('codex.fiche.test'), `${refLabelAuCatalogue('skills', w.test.skill, undefined, cat)} ${libelleDeDifficulte(w.test.difficulty, coeurDeLaPartie(cat))}`),
          fact(tr('codex.fiche.malusParDrNegatifJetDe'), `+${w.modDuJetParDRNegatif}`),
        ),
        sections: () => sections(
          waterModifiersSection(w.modificateurs),
          {
            title: tr('codex.fiche.maladiesJetApresEchecDu', { die: formatDice(deDeLaTableTiree(w.diseases)) }), layout: 'list',
            rows: w.diseases.entries.map((d) => {
              const label = libelleDe('maladies', d.disease, cat);
              return { t: 'ref', category: 'maladies', id: d.disease, label, show: label, badge: `${fourchette(d.min, d.max, facesDuDe(deDeLaTableTiree(w.diseases)))}${d.rerollUnlessWounded ? tr('codex.fiche.relanceSiIndemne') : ''}` } as CodexRow;
            }),
          },
        ),
      }];
    },
  },
  navalProgression: {
    ordre: 'livre', label: 'codex.fiche.progressionDeNavireDrDeNavigation', group: 'tables', cluster: 'codex.fiche.merRiviere', sourceRef: 'MDG 61',
    build: (_bibliotheque, cat) => collectionDuCatalogue('navalProgression', cat).map((e) => ({
      id: e.id, label: libelleDeValeur(progressionModeSchema, e.mode),
      sub: `DR ${fourchette(e.min, e.max)}`, desc: e.desc, source: src(e.source, cat),
    })),
  },
  seaNavigation: {
    label: 'codex.fiche.navigationMaritimeProgressionSalissuresOrientationPhares', group: 'tables', cluster: 'codex.fiche.merRiviere', sourceRef: 'MDG 59-70/78-81',
    build: (_bibliotheque, cat) => {
      const n = cat[fichierNavigationMaritime];
      if (!n) return [];
      const derive = n.orientation.reperes.find((r) => r.tenueDuCap === 'derive-majeure'); // MDG 64 l.16
      return [{
        id: n.id, label: tr('codex.fiche.navigationMaritime'), source: src(n.epuisement.source, cat),
        sections: () => sections(
          {
            title: tr('codex.fiche.epuisementDeLEquipage'), layout: 'list',
            rows: [
              { t: 'kv', k: tr('codex.fiche.testDEpuisement'), v: libelleDeDifficulte(n.epuisement.difficulty, coeurDeLaPartie(cat)) },
              { t: 'kv', k: tr('codex.fiche.testDEpuisementRythmeForce'), v: libelleDeDifficulte(n.epuisement.forcedDifficulty, coeurDeLaPartie(cat)) },
            ],
          },
          {
            title: tr('codex.fiche.vitessesMaximumCaVaLacherCapitaine'), layout: 'list',
            rows: [
              { t: 'kv', k: tr('codex.fiche.sansRisque'), v: tr('codex.fiche.jusquAM', { safeBonus: n.vitesseMax.safeBonus }) } as CodexRow,
              ...n.vitesseMax.table.map((row) => ({ t: 'kv', k: tr('codex.fiche.bonusDeM', { v: fourchette(row.min, row.max) }), v: tr('codex.fiche.degats3', { v: libelleDeDifficulte(row.difficulty, coeurDeLaPartie(cat)), damage: row.damage, per: row.per }) } as CodexRow)),
            ],
          },
          {
            title: tr('codex.fiche.salissuresTestHebdomadaireDeResistanceDu'), layout: 'list',
            rows: n.salissures.niveaux.map((l) => ({ t: 'kv', k: tr('codex.fiche.niveau2', { level: l.niveau }), v: tr('codex.fiche.manMNavReparation', { manDR: l.manDR, mMod: l.mMod, navDR: l.navDR, repairPctOfBase: l.repairPctOfBase, desc: l.desc ?? '' }) } as CodexRow)),
          },
          {
            title: tr('codex.fiche.orientationReperes1TestJour'), layout: 'list',
            rows: n.orientation.reperes.map((r) => ({ t: 'kv', k: `DR ${fourchette(r.min, r.max)}`, v: r.desc } as CodexRow)),
          },
          {
            title: tr('codex.fiche.changementDeCap', { die: formatDice(deDeLaTableTiree(n.orientation.changementDeCap)), v: derive ? tr('codex.fiche.aDr', { bonusDeDeriveMajeure: n.orientation.bonusDeDeriveMajeure, v: fourchette(derive.min, derive.max) }) : '' }), layout: 'list',
            rows: n.orientation.changementDeCap.entries.map((r) => ({ t: 'kv', k: fourchette(r.min, r.max, facesDuDe(deDeLaTableTiree(n.orientation.changementDeCap))), v: r.desc } as CodexRow)),
          },
          ...n.zones.map((z) => ({
            title: tr('codex.fiche.zoneDeMer', { zone: z.label, milles: z.largeur }), layout: 'list' as const,
            rows: [
              ...z.modificateurs.map((m) => ({ t: 'kv', k: m.label, v: tr('codex.fiche.drSigne', { dr: avecSigne(m.dr) }) } as CodexRow)),
              ...z.reperes.map((r) => ({ t: 'kv', k: `DR ${fourchette(r.min, r.max)}`, v: r.label } as CodexRow)),
              { t: 'text', text: z.maison } as CodexRow,
            ],
          })),
          {
            title: composeRollLabel(undefined, tr('codex.fiche.pharesClochers'), { skill: { id: 'perception' } }, cat), layout: 'list',
            rows: n.phares.voirLaLumiere.map((r) => ({ t: 'kv', k: tr('codex.fiche.milles', { v: fourchette(r.min, r.max) }), v: libelleDeDifficulte(r.difficulty, coeurDeLaPartie(cat)) } as CodexRow)),
          },
          {
            title: tr('codex.fiche.longsVoyages'), layout: 'list',
            rows: [
              { t: 'kv', k: tr('codex.fiche.millesJourParPointDeM'), v: String(n.longsVoyages.millesParJourParM) } as CodexRow,
              { t: 'kv', k: tr('codex.fiche.sansVoguerDeNuit'), v: `÷${n.longsVoyages.sansVoguerDeNuitDiviseur}` } as CodexRow,
              { t: 'kv', k: tr('codex.fiche.progressionDuTestDEquipage'), v: `±${n.longsVoyages.progressionPctParDR} % / DR` } as CodexRow,
            ],
          },
          {
            title: tr('codex.fiche.roseDesVents', { die: formatDice(deDeLaTableTiree(n.vent.roseDesVents)) }), layout: 'list',
            rows: n.vent.roseDesVents.entries.map((r): CodexRow => ({ t: 'kv', k: fourchette(r.min, r.max), v: libelleDeValeur(directionDeLaRoseSchema, r.direction) })),
          },
          {
            title: tr('codex.fiche.coursePoursuiteDistancesDEvasion'), layout: 'list',
            rows: n.poursuite.escapeDistances.map((e) => ({ t: 'kv', k: e.label, v: tr('codex.fiche.points', { distance: e.distance }) } as CodexRow)),
          },
          {
            title: tr('codex.fiche.reparationsAuPort'), layout: 'list',
            rows: [
              { t: 'kv', k: tr('codex.fiche.coutAuPort'), v: tr('codex.fiche.poBlessure', { portCostGoldPerWound: n.reparation.portCostGoldPerWound }) } as CodexRow,
              { t: 'kv', k: tr('codex.fiche.tempsDeTest'), v: formatDice(n.reparation.testHours.dice) } as CodexRow,
              { t: 'kv', k: tr('codex.fiche.blessuresRepareesTest'), v: formatDice(n.reparation.woundsPerTest.dice) } as CodexRow,
            ],
          },
        ),
      }];
    },
  },
  seaPerils: {
    label: 'codex.fiche.perilsEnMerEchouageIcebergsDetroits', group: 'tables', cluster: 'codex.fiche.merRiviere', sourceRef: 'MDG 67',
    build: (_bibliotheque, cat) => {
      const p = cat[fichierPerilsMaritimes];
      if (!p) return [];
      return [{
        id: p.id, label: tr('codex.fiche.perilsEnMer'), desc: p.echouer.desc, source: src(p.echouer.source, cat),
        sections: () => sections(
          {
            title: tr('codex.fiche.dangersFlottants'), layout: 'list',
            rows: p.hazards.map((h) => ({ t: 'kv', k: h.label, v: `IC ${h.ic}${h.m != null ? ` · M${h.m}` : ''}${h.strandChancePct != null ? tr('codex.fiche.echouage', { strandChancePct: h.strandChancePct }) : ''}${h.entangleChancePct != null ? tr('codex.fiche.empetrement', { entangleChancePct: h.entangleChancePct }) : ''} — ${h.desc}` } as CodexRow)),
          },
          {
            title: tr('codex.fiche.detroits'), layout: 'list',
            rows: p.detroits.map((d) => ({ t: 'kv', k: d.label, v: `M${d.m} · Nav ${d.navDR}` } as CodexRow)),
          },
          {
            title: tr('codex.fiche.tourbillons'), layout: 'list',
            rows: p.tourbillons.map((w) => ({ t: 'kv', k: w.label, v: tr('codex.fiche.mRayonMSpiraleMMan', { m: w.m, zoneRadiusM: w.zoneRadiusM, zoneSpiralM: w.zoneSpiralM, manDR: w.manDR, ic: w.ic, v: libelleDeDifficulte(w.evasion.difficulty, coeurDeLaPartie(cat)), drCible: w.evasion.drCible }) } as CodexRow)),
          },
          {
            title: tr('codex.fiche.gestionDesPerilsReperageEvitementPar'), layout: 'list',
            rows: p.gestionDesPerils.map((g) => ({ t: 'kv', k: `${g.distanceM} m`, v: tr('codex.fiche.reperageEvitement', { v: libelleDeDifficulte(g.spot, coeurDeLaPartie(cat)), v2: libelleDeDifficulte(g.avoid, coeurDeLaPartie(cat)) }) } as CodexRow)),
          },
        ),
      }];
    },
  },
  seaCargo: {
    label: 'codex.fiche.commerceMaritimeAchatVenteSurcharge', group: 'tables', cluster: 'codex.fiche.merRiviere', sourceRef: 'MDG 81',
    build: (_bibliotheque, cat) => {
      const c = cat[fichierCommerceMaritime];
      if (!c) return [];
      const { achat, vente, surcharge, opportunite } = c;
      return [{
        id: c.id, label: c.label, source: src(c.source, cat),
        sections: () => sections(
          {
            title: tr('codex.fiche.achat'), layout: 'list',
            rows: [
              { t: 'kv', k: tr('codex.fiche.multiplicateurDeDisponibilite'), v: `×${achat.multiplicateurDeDisponibilite}` },
              { t: 'kv', k: tr('codex.fiche.competenceDuMarchand'), v: competenceDuMarchand(achat.competenceDuMarchand) },
              { t: 'kv', k: tr('codex.fiche.competenceDansUnGrandPort'), v: competenceDuMarchand(achat.competenceGrandPort) },
              { t: 'kv', k: tr('codex.fiche.drDuVendeurPourAchatPartiel'), v: avecSigne(achat.drVendeurAchatPartiel) },
              { t: 'kv', k: tr('codex.fiche.drDuVendeurPourSurplus'), v: avecSigne(achat.drVendeurSurplus) },
            ],
          },
          {
            title: tr('codex.fiche.prixDOffreRichesseTailleDemande'), layout: 'list',
            rows: vente.prixDOffre.map((b) => ({ t: 'kv', k: fourchette(b.min, b.max), v: `${avecSigne(b.pct)} %` } as CodexRow)),
          },
          {
            title: tr('codex.fiche.vente'), layout: 'list',
            rows: [
              { t: 'kv', k: tr('codex.fiche.cibleSansProductionParTaille'), v: String(vente.cibleParTailleSansProduction) },
              { t: 'kv', k: tr('codex.fiche.bonusDeCommerce'), v: avecSigne(vente.bonusDeCommerce) },
              { t: 'kv', k: tr('codex.fiche.ragotSurLaProduction'), v: tr('codex.fiche.ragotCibleParTailleMilles', { v: libelleDeDifficulte(vente.ragotSiProduction.difficulty, coeurDeLaPartie(cat)), cibleParTaille: vente.ragotSiProduction.cibleParTaille, millesMin: vente.ragotSiProduction.millesMin }) },
              { t: 'kv', k: tr('codex.fiche.ragotSurLeSurplus'), v: tr('codex.fiche.ragotCibleParTaille', { v: libelleDeDifficulte(vente.ragotSiSurplus.difficulty, coeurDeLaPartie(cat)), cibleParTaille: vente.ragotSiSurplus.cibleParTaille }) },
              { t: 'kv', k: tr('codex.fiche.drDuVendeur'), v: tr('codex.fiche.drDuVendeurParRelation', { sansProduction: avecSigne(vente.drDuVendeur.sansProduction), demande: avecSigne(vente.drDuVendeur.demande), production: avecSigne(vente.drDuVendeur.production), surplus: avecSigne(vente.drDuVendeur.surplus) }) },
              { t: 'kv', k: tr('codex.fiche.prixDeLiquidation'), v: tr('codex.fiche.pctDuPrixDeBase', { pct: vente.pctDeBradage }) },
            ],
          },
          sectionDeSurcharge(surcharge),
          {
            title: tr('codex.fiche.commerceDOpportunite'), layout: 'list',
            rows: [
              { t: 'kv', k: tr('codex.fiche.test'), v: `${refLabelAuCatalogue('skills', opportunite.test.skill!, undefined, cat)} ${libelleDeDifficulte(opportunite.test.difficulty!, coeurDeLaPartie(cat))}` },
              { t: 'kv', k: tr('codex.fiche.drAAtteindre'), v: String(opportunite.drCible) },
              { t: 'kv', k: tr('codex.fiche.tentativesMaximales'), v: String(opportunite.tentativesMax) },
              ...(opportunite.encInvestiMax ? [{ t: 'kv', k: tr('codex.fiche.investissementMaximalEnc'), v: tr('codex.fiche.oui') } as CodexRow] : []),
              ...opportunite.issues.map((o) => ({
                t: 'kv',
                k: [
                  libelleDeValeur(issueDuTestSchema, o.on),
                  o.manquantMin != null ? tr('codex.fiche.manqueAuMoinsDr', { n: o.manquantMin }) : null,
                  o.drSupplementaireMin != null ? tr('codex.fiche.drEnPlusOuDavantage', { n: o.drSupplementaireMin }) : null,
                ].filter(Boolean).join(' · '),
                v: `${avecSigne(o.pct)} %`,
              } as CodexRow)),
            ],
          },
        ),
      }];
    },
  },
  landCargo: {
    label: 'codex.fiche.commerceTerrestreEtFluvialVinAchat', group: 'tables', cluster: 'codex.fiche.voyageTerrestre', sourceRef: 'MSRC 40',
    build: (_bibliotheque, cat) => {
      const c = cat[fichierCommerceTerrestre];
      if (!c) return [];
      const { achat, vente, ragot } = c;
      return [{
        id: c.id, label: c.label, source: src(achat.source, cat),
        meta: facts(fact(tr('codex.fiche.ragot'), libelleDeDifficulte(ragot.difficulty, coeurDeLaPartie(cat)))),
        sections: () => sections(
          {
            title: tr('codex.fiche.qualiteDuVin', { die: formatDice(deDeLaTableTiree(c.qualiteDuVin)) }), layout: 'list',
            rows: c.qualiteDuVin.entries.map((q) => ({ t: 'kv', k: fourchette(q.min, q.max, facesDuDe(deDeLaTableTiree(c.qualiteDuVin))), v: tr('codex.fiche.qualitePrixCo', { label: q.label, price: q.price }) } as CodexRow)),
          },
          {
            title: tr('codex.fiche.achat'), layout: 'list',
            rows: [
              { t: 'kv', k: tr('codex.fiche.multiplicateurDeDisponibilite'), v: `×${achat.multiplicateurDeDisponibilite}` },
              { t: 'kv', k: tr('codex.fiche.competenceDuMarchand'), v: competenceDuMarchand(achat.competenceDuMarchand) },
              { t: 'kv', k: tr('codex.fiche.surcoutDAchatPartiel'), v: `${avecSigne(achat.pctSurcoutPartiel)} %` },
              { t: 'kv', k: tr('codex.fiche.encombrementMinimal'), v: String(achat.encMin) },
              { t: 'kv', k: tr('codex.fiche.evaluationDuVin'), v: tr('codex.fiche.evaluationDuVinSeuil', { v: libelleDeDifficulte(achat.difficulteEvaluationVin, coeurDeLaPartie(cat)), v2: libelleDeDifficulte(achat.difficulteEvaluationVinFacile, coeurDeLaPartie(cat)), seuil: achat.seuilResistanceAlcool }) },
            ],
          },
          {
            title: tr('codex.fiche.miseAPrixSelonLaRichesse'), layout: 'list',
            rows: vente.offreParRichesse.map((b) => ({ t: 'kv', k: `${fourchette(b.min, b.max)} · ${b.label}`, v: `${avecSigne(b.pct)} %` } as CodexRow)),
          },
          {
            title: tr('codex.fiche.vente'), layout: 'list',
            rows: [
              { t: 'kv', k: tr('codex.fiche.cibleParTaille'), v: String(vente.cibleParTaille) },
              { t: 'kv', k: tr('codex.fiche.bonusDeCommerce'), v: avecSigne(vente.bonusDeCommerce) },
              { t: 'kv', k: tr('codex.fiche.prixDeBradage'), v: tr('codex.fiche.pctDuPrixDeBase', { pct: vente.pctDeBradage }) },
            ],
          },
          {
            title: tr('codex.fiche.rumeursCommerciales', { die: formatDice(deDeLaTableTiree(c.rumeurs)) }), layout: 'list',
            rows: c.rumeurs.entries.flatMap((r) => [
              { t: 'sub', label: fourchette(r.min, r.max, facesDuDe(deDeLaTableTiree(c.rumeurs))) } as CodexRow,
              { t: 'text', text: r.desc } as CodexRow,
              ...r.biens.map((id) => cargoRow(id, undefined, cat)),
            ]),
          },
        ),
      }];
    },
  },
  contrebande: {
    label: 'codex.fiche.contrebande', group: 'tables', cluster: 'codex.fiche.voyageTerrestre', sourceRef: 'Salzenmund 71',
    build: (_bibliotheque, cat) => {
      const c = cat[fichierContrebande];
      if (!c) return [];
      const { recherche, generateur, marchandage, charme, rumeurs } = c;
      const coeur = coeurDeLaPartie(cat);
      const competence = (id: 'ragot' | 'charme') => refLabelAuCatalogue('skills', { id }, undefined, cat);
      const cargaisons = (biens: (typeof generateur.entries)[number]['cargaisons']): CodexRow[] => biens.map(({ cargo: cargaison, nature }) => ({
        ...cargoRow(cargaison.id, undefined, cat),
        badge: garanti(c.natures.find((n) => n.id === nature.id), nature.id, 'nature de contrebande').label,
      }));
      const variation = ({ pct, pctNegociateur }: typeof marchandage.vente.gagne): string => pctNegociateur === undefined
        ? `${avecSigne(pct)} %`
        : tr('codex.fiche.variationDuNegociateur', { pct: avecSigne(pct), pctNegociateur: avecSigne(pctNegociateur), talent: refLabelAuCatalogue('talents', { id: 'negociateur' }, undefined, cat) });
      return [depuisEnveloppe(c, {
        sections: () => sections(
          {
            title: tr('codex.fiche.naturesDeContrebande'), layout: 'list',
            rows: c.natures.map((n) => ({ t: 'kv', k: n.label, v: libelleDeDifficulte(n.difficulty, coeur) })),
          },
          {
            title: tr('codex.fiche.rechercheDeContrebande'), layout: 'list',
            rows: [
              { t: 'kv', k: competence('ragot'), v: libelleDeDifficulte(recherche.ragot, coeur) },
              { t: 'kv', k: tr('codex.fiche.multiplicateurDeDisponibilite'), v: `×${recherche.facteur}` },
              { t: 'kv', k: tr('codex.fiche.bonusDeCommerce'), v: avecSigne(recherche.bonusDeCommerce) },
            ],
          },
          {
            title: tr('codex.fiche.statutsDeContrebande', { die: formatDice(deDeLaTableTiree(generateur)) }), layout: 'list',
            rows: generateur.entries.flatMap((r): CodexRow[] => [
              { t: 'sub', label: `${fourchette(r.min, r.max, facesDuDe(deDeLaTableTiree(generateur)))} · ${r.label}` },
              { t: 'kv', k: tr('codex.fiche.cout2'), v: tr(r.sansMarchandage ? 'codex.fiche.pctSansMarchandage' : 'codex.fiche.pctDuPrixDeBase', { pct: r.coutPct }) },
              ...cargaisons(r.cargaisons),
            ]),
          },
          {
            title: tr('codex.fiche.marchandageDeContrebande'), layout: 'list',
            rows: [
              { t: 'kv', k: tr('codex.fiche.achatGagne'), v: variation(marchandage.achat.gagne) },
              { t: 'kv', k: tr('codex.fiche.achatPerdu'), v: variation(marchandage.achat.perdu) },
              { t: 'kv', k: tr('codex.fiche.venteGagnee'), v: variation(marchandage.vente.gagne) },
              { t: 'kv', k: tr('codex.fiche.ventePerdue'), v: variation(marchandage.vente.perdu) },
              { t: 'kv', k: competence('charme'), v: tr('codex.fiche.charmeDeContrebande', { v: libelleDeDifficulte(charme.difficulty, coeur), dr: charme.dr }) },
            ],
          },
          {
            title: tr('codex.fiche.rumeursDeContrebande', { die: formatDice(deDeLaTableTiree(rumeurs)) }), layout: 'list',
            rows: [
              { t: 'kv', k: competence('ragot'), v: libelleDeDifficulte(rumeurs.ragot, coeur) },
              ...rumeurs.entries.flatMap((r): CodexRow[] => [
                { t: 'sub', label: `${fourchette(r.min, r.max, facesDuDe(deDeLaTableTiree(rumeurs)))} · ${r.label}` },
                ...(r.demande ? [{ t: 'chip', label: tr('codex.fiche.demande') } as const, ...r.demande.map((id) => cargoRow(id, undefined, cat))] : []),
                ...(r.offre ? [{ t: 'kv', k: tr('codex.fiche.offreDeContrebande'), v: garanti(generateur.entries.find((s) => s.id === r.offre?.statut.id), r.offre.statut.id, 'statut de contrebande').label } as const, ...cargaisons(r.offre.cargaisons)] : []),
              ]),
            ],
          },
        ),
      }, cat)];
    },
  },
  crewMorale: {
    label: 'codex.fiche.moralDEquipage', group: 'tables', cluster: 'codex.fiche.merRiviere', sourceRef: 'MDG 71-77',
    build: (_bibliotheque, cat) => {
      const c = cat[fichierMoral];
      if (!c) return [];
      const facteur = (id: string): string => garanti(entreeDe('jauges', c.jauge.id, cat)?.facteurs.find((f) => f.id === id), id, 'facteur de la jauge').label;
      return [{
        id: c.id, label: c.label, source: src(c.source, cat),
        sections: () => sections(
          { title: tr('codex.fiche.jauge'), layout: 'chips', rows: [idRefRow('jauges', c.jauge.id, undefined, undefined, cat)] },
          { title: tr('codex.fiche.paies'), layout: 'list', rows: c.paies.map((p): CodexRow => ({ t: 'kv', k: facteur(p.facteur.id), v: `×${p.foisLaSolde}${p.recommandee ? tr('codex.fiche.paieRecommandee') : ''}` })) },
          {
            title: tr('codex.fiche.constatsDuBord'), layout: 'list',
            rows: c.circonstances.map(({ constatDuBord: fait, facteur: f }): CodexRow => ({
              t: 'kv', v: facteur(f.id),
              k: typeof fait === 'string' ? libelleDeValeur(constatDuBordSchema, fait) : tr('codex.fiche.seulVivre', { vivre: refLabelAuCatalogue('trappings', fait.vivreSeul, undefined, cat) }),
            })),
          },
          {
            title: tr('codex.fiche.membresParOfficier'), layout: 'list',
            rows: [idRefRow('creatures', c.encadrement.officier.id, undefined, undefined, cat), ...c.encadrement.paliers.map((p): CodexRow => ({ t: 'kv', k: fourchette(p.min, p.max), v: p.facteur ? facteur(p.facteur.id) : '—' }))],
          },
        ),
      }];
    },
  },
} satisfies Partial<Record<CleCodex, CodexCategorySpec>>;
