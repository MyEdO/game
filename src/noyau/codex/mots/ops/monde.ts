/** Les phrases des ops : le monde, ses lieux, ses gens et sa justice. */
import { t } from '../../../../i18n';
import { careerLabelFor, refLabel } from '../../../../data/schemas/catalogue/libelles';
import { humanizeFormula, montantEnSous, palierDuScore, plural } from '../nombres';
import { libelleDeValeur } from '../../../../data/schemas/grammaire/meta';
import { graviteSchema } from '../../../../data/schemas/grammaire/justice';
import { avecSigne } from '../../../../lib/avecSigne';
import { type MotsDesOps, humanizeOp } from '../../humanize';
import { compagnieEcrite, factionEcrite, libelleDuFacteur, lieuEcrit, relationEcrite, tenantEcrit } from '../noms';
import { garanti } from '../../../../lib/garanti';
import { ARG_TEMPLATE } from '../../../../engine/indiceDeLInstance';

export const MOTS_DU_MONDE = {
  payerEnObjets: (o, cat) => t('codex.op.depenseDObjet', { n: o.count, objet: refLabel('trappings', o.objet, undefined, cat) }),
  apporterDuFret: (o, cat) => {
    const lot = { enc: humanizeFormula(o.enc, cat), cargo: refLabel('cargoes', o.cargo, undefined, cat) };
    return o.lieu ? t('codex.op.cargaisonAuLieu.nomme', { ...lot, lieu: lieuEcrit({ lieu: o.lieu }) }) : t('codex.op.cargaisonAuLieu', lot);
  },
  changerUnHabitant: (o) => t(o.lieu ? 'codex.op.changerUnHabitant.nomme' : 'codex.op.changerUnHabitant', { habitant: o.habitant, lieu: o.lieu ? lieuEcrit({ lieu: o.lieu }) : '', lus: [
    ...(o.fin ? [t(`codex.op.changerUnHabitant.${o.fin}`)] : []),
    ...(o.ouvrage ? [t('codex.op.changerUnHabitant.ouvrage', { vie: o.ouvrage.vie })] : []),
    ...(o.logis ? [t('codex.op.changerUnHabitant.logis')] : []),
  ].join(', ') }),
  echangerDuRavitaillement: (o) => t(o.n > 0 ? 'codex.op.ravitaillementImporte' : 'codex.op.ravitaillementVendu', { n: Math.abs(o.n), s: plural(o.n, '', 's') }),
  detruireDesStructures: (o, cat) => t(o.substitution === 'unique' ? 'codex.op.destructions.unique' : o.substitution === 'aucune' ? 'codex.op.destructions.aucune' : 'codex.op.destructions', {
    n: o.n, s: plural(o.n, '', 's'), sortes: o.sortes.map((id) => refLabel('lieuxServices', { id }, undefined, cat)).join(t('codex.ou')),
  }),
  ravitaillementEnPlus: (o, cat) => t('codex.op.ravitaillementEnPlus', { sortes: o.sortes.map((id) => refLabel('lieuxServices', { id }, undefined, cat)).join(t('codex.ou')) }),
  sinistreDesCoques: (o) => t('codex.op.sinistreDesCoques', { chance: o.chance }),
  annoncerLaRuine: () => t('codex.op.annoncerLaRuine'),
  bloquerLePort: () => t('codex.op.bloquerLePort'),
  renforcerLeGuet: () => t('codex.op.renforcerLeGuet'),
  lotsIllicites: (o) => t(`codex.op.lotsIllicites.${o.devenir}`),
  jungleQuiAvance: (o) => t('codex.op.jungleQuiAvance', { n: o.deforestations, s: plural(o.deforestations, '', 's') }),
  defricher: () => t('codex.op.defricher'),
  tirageCommun: (o, cat) => (o.chance === undefined ? '' : t('codex.op.parChance', { chance: o.chance, ops: '' })) + t(o.target === undefined ? 'codex.op.tirageCommun' : `codex.op.tirageCommun.${o.target}`, { table: o.table ? t('codex.op.tirageCommun.table', { table: refLabel('effectTables', o.table, undefined, cat) }) : t('codex.op.tirageCommun.evenements') })
    + (o.mod ? t('codex.op.tirageCommun.mod', { n: o.mod }) : '') + (o.drAjoute ? t('codex.op.tirageCommun.negatif') : ''),
  delit: (o) => !o.gravite ? t('codex.op.delit.prison') : t(`codex.op.delit${o.contrebande ? '.contrebande' : ''}${o.flagrant ? '.flagrant' : ''}`, { gravite: libelleDeValeur(graviteSchema, o.gravite).toLowerCase() }),
  delitSolde: (o) => t(`codex.op.delitSolde.${o.issue}`),
  horsLaLoi: () => t('codex.op.horsLaLoi'),
  etablirUnContact: (o, cat) => t('codex.op.etablirUnContact', { sortes: o.sortes.map((id) => refLabel('contacts', { id }, undefined, cat)).join(t('codex.ou')) }),
  accorderUneAmbition: (o, cat) => t('codex.op.accorderUneAmbition', { sortes: o.sortes.map((id) => refLabel('sortesDAmbition', { id }, undefined, cat)).join(t('codex.ou')) }),
  accomplirUneAmbition: (o, cat) => t(o.partout ? 'codex.op.accomplirUneAmbition.partout' : 'codex.op.accomplirUneAmbition', { sortes: o.sortes.map((id) => refLabel('sortesDAmbition', { id }, undefined, cat)).join(t('codex.ou')) }),
  contactEvolue: (o, cat) => t(o.auHasard ? 'codex.op.contactEvolue.auHasard' : 'codex.op.contactEvolue', { lus: [
    ...(o.service === undefined ? [] : [t('codex.op.contactEvolue.service', { crans: avecSigne(o.service) })]),
    ...(o.relation === undefined ? [] : [t('codex.op.contactEvolue.relation', { crans: avecSigne(o.relation) })]),
    ...(o.absence === undefined ? [] : [t('codex.op.contactEvolue.absence', { jours: humanizeFormula(o.absence, cat) })]),
    ...(o.depart === undefined ? [] : [t(`codex.op.contactEvolue.${o.depart}`)]),
  ].join(', ') }),
  liberer: (o) => t(o.auTerme ? 'codex.op.liberer.auTerme' : 'codex.op.liberer'),
  mandat: (o, cat) => t(o.mort ? 'codex.op.mandat.mortOuVif' : 'codex.op.mandat', { vivant: montantEnSous(o.vivant.brass, cat), mort: o.mort ? montantEnSous(o.mort.brass, cat) : '' }) + (o.placarde ? t('codex.op.mandat.placarde') : ''),
  pister: () => t('codex.op.pister'),
  alliePerdu: () => t('codex.op.alliePerdu'),
  rumeur: () => t('codex.op.rumeur'),
  leverDesCompagnies: (o, cat) => t(o.countParDR ? 'codex.op.leverDesCompagnies.parDR' : 'codex.op.leverDesCompagnies', { n: o.count, s: plural(o.count, '', 's'), faction: refLabel('factions', o.faction, undefined, cat) }),
  jaugeDeCampagne: (o, cat) => {
    const jauge = refLabel('jauges', o.jauge, undefined, cat);
    return o.facteur ? t('codex.op.jauge.facteur', { jauge, nom: libelleDuFacteur(o.jauge.id, o.facteur.id, cat) })
      : o.score !== undefined ? t('codex.op.jauge.score', { jauge, palier: palierDuScore(o.jauge.id, o.score, cat) })
      : t('codex.op.jauge', { jauge, delta: typeof o.delta === 'number' ? avecSigne(o.delta) : humanizeFormula(garanti(o.delta, o.jauge.id, 'variation'), cat) });
  },
  rangeeDeTable: (o, cat) => t('codex.op.rangeeDeTable', { valeur: o.value, table: refLabel('effectTables', o.table, undefined, cat) }),
  emprisonner: (o, cat) => t(`codex.op.emprisonner.${o.geole}`) + (o.terme === undefined ? '' : 'jours' in o.terme
    ? t('codex.op.emprisonner.jours', { jours: humanizeFormula(o.terme.jours, cat), s: plural(o.terme.jours, '', 's'), ops: o.terme.puis.map((op) => humanizeOp(op, cat)).join(' ; ') })
    : t('codex.op.emprisonner.amende', { montant: montantEnSous(o.terme.amende.brass, cat) })),
  changerDeTenant: (o, cat) => {
    const lieu = lieuEcrit(o.lieu), sorte = o.sorte ? refLabel('lieuxServices', o.sorte, undefined, cat) : '';
    if (o.tenant === null) return t(o.sorte ? 'codex.op.tenantRetire.etablissement' : 'codex.op.tenantRetire', { lieu, sorte });
    return t(o.sorte ? 'codex.op.changerDeTenant.sorte' : 'codex.op.changerDeTenant', { lieu, sorte, tenant: tenantEcrit(o.tenant, (id) => id, cat) });
  },
  presenceDeFaction: (o, cat) => t(o.presente ? 'codex.op.presenceDeFaction' : 'codex.op.absenceDeFaction', { faction: factionEcrite(o.faction, cat), lieu: lieuEcrit(o.lieu) }),
  peuplerLeLieu: (o, cat) => t('codex.op.hommesAuLieu', { lieu: lieuEcrit({ lieu: o.lieu }), n: o.count, profil: refLabel('creatures', o.profil, undefined, cat) }) + (o.travail ? t('codex.op.hommesAuLieu.travail', { travail: refLabel('massBattleTravaux', o.travail, undefined, cat) }) : ''),
  poserAttitude: (o, cat) => t('codex.op.poserAttitude', { faction: factionEcrite(o.faction, cat), ...relationEcrite(o.relation, cat) }),
  changerDeFaction: (o, cat) => o.faction === null ? t('codex.op.changerDeFaction.sansFaction', { compagnie: compagnieEcrite(o.compagnie) }) : t('codex.op.changerDeFaction', { compagnie: compagnieEcrite(o.compagnie), faction: factionEcrite(o.faction, cat) }),
  deplacerCompagnie: (o) => o.vers === null ? t('codex.op.deplacerCompagnie.horsDesLieux', { compagnie: compagnieEcrite(o.compagnie) }) : o.vers === ARG_TEMPLATE ? t('codex.op.deplacerCompagnie.auChoix', { compagnie: compagnieEcrite(o.compagnie) }) : t('codex.op.deplacerCompagnie', { compagnie: compagnieEcrite(o.compagnie), lieu: lieuEcrit(o.vers) }),
  tirageDeDivinite: (o, cat) => t('codex.op.tirageDeDivinite', { dieux: o.dieux.map((id) => refLabel('gods', { id }, undefined, cat)).join(', '), ops: o.ops.map((op) => humanizeOp(op, cat)).join(' ; ') }),
  parChance: (o, cat) => t('codex.op.parChance', { chance: o.chance, ops: o.ops.map((op) => humanizeOp(op, cat)).join(' ; ') })
    + (o.sinon ? t('codex.op.parChance.sinon', { ops: o.sinon.map((op) => humanizeOp(op, cat)).join(' ; ') }) : ''),
  abandonnerLAmbition: (o, cat) => t('codex.op.abandonnerLAmbition', { sorte: refLabel('sortesDAmbition', o.sorte, undefined, cat) }),
  entrerEnCarriere: (o, cat) => t('codex.op.entrerEnCarriere', { carriere: refLabel('careers', { id: o.carrieres[0] }, undefined, cat) })
    + (o.plusHaut ? t('codex.op.entrerEnCarriere.plusHaut', { niveau: humanizeFormula(o.plusHaut.niveau, cat), px: o.plusHaut.px }) : ''),
  ouvrirLePassage: (o, cat) => o.carrieres ? t('codex.op.ouvrirLePassage.carriere', { carriere: refLabel('careers', { id: o.carrieres[0] }, undefined, cat) })
    : o.classes ? t('codex.op.ouvrirLePassage.classes', { classes: o.classes.map((id) => refLabel('classes', { id }, undefined, cat)).join(t('codex.ou')) })
      : t('codex.op.ouvrirLePassage'),
  renseignerSurLaCible: (o) => t(o.faux ? 'codex.op.renseignerSurLaCible.faux' : 'codex.op.renseignerSurLaCible', { revele: t(`codex.op.renseignerSurLaCible.${o.revele}`) }),
  preterUnTalent: (o, cat) => t('codex.op.preterUnTalent', { talent: refLabel('talents', o.talent, undefined, cat) }),
  expertTrouve: (o, cat) => o.personne ? t('codex.op.expertTrouve.personne', { metier: careerLabelFor({ career: o.personne.carriere.id }, cat) }) : t('codex.op.expertTrouve'),
  px: (o, cat) => t('codex.op.px', { n: humanizeFormula(o.amount, cat) }),
  marcheDuPort: (o, cat) => o.colonnes !== undefined
    ? t(o.colonnes === 'penurie' ? 'codex.op.marcheDuPort.penurie' : 'codex.op.marcheDuPort.saturation')
    : o.offre !== undefined
      ? t('codex.op.marcheDuPort.offre', { enc: humanizeFormula(o.offre.enc, cat), pct: o.offre.remisePct })
      : t('codex.op.marcheDuPort.demande', { delta: avecSigne(o.demande), n: humanizeFormula(o.jours, cat) }),
} satisfies Partial<MotsDesOps>;
