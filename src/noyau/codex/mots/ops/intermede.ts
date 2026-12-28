/** Les phrases des ops : l'intermède. */
import { t } from '../../../../i18n';
import { qualityRefLabel, refLabel } from '../../../../data/schemas/catalogue/libelles';
import { formatMoney, fromBrass, libelleDEchelon, toMoney } from '../../../../engine/money';
import { libelleDeValeur } from '../../../../data/schemas/grammaire/meta';
import { favorLevelSchema } from '../../../../data/schemas/grammaire/valeurs/recolte';
import { activitesVisees, classesVisees, porteeDIntermede } from '../portees';
import { avecSigne } from '../../../../lib/avecSigne';
import { montantEnSous, plural } from '../nombres';
import type { MotsDesOps } from '../../humanize';

export const MOTS_DE_L_INTERMEDE = {
  faveurAcquise: (o, cat) => o.envers ? t('codex.op.faveurAcquise.carriere', { level: o.niveau, carriere: refLabel('careers', o.envers, undefined, cat) }) : t(o.mecene ? 'codex.op.faveurAcquise.mecene' : o.sens === 'due' ? 'codex.op.faveurAcquise.due' : 'codex.op.faveurAcquise', { level: o.niveau }),
  inversionDuJet: (o, cat) => t('codex.op.inversionDuJet', { table: refLabel('effectTables', o.table, undefined, cat) }),
  devoirsDuPouvoirLeves: () => t('codex.op.devoirsDuPouvoirLeves'),
  financerUneExpedition: (o) => o.mise === undefined
    ? t('codex.op.financerUneExpedition.bornes', { min: o.bornes?.min ?? 1, max: o.bornes?.max ?? 1 })
    : t('codex.op.financerUneExpedition', { mise: o.mise }),
  retarderLOuvrage: (o) => t('codex.op.retarderLOuvrage', { pct: o.pct }),
  recommencerLOuvrage: (o) => t(o.auxFraisDeLArtisan ? 'codex.op.recommencerLOuvrage.commande' : 'codex.op.recommencerLOuvrage'),
  avancerLOuvrage: (o) => t(o.defaut ? 'codex.op.avancerLOuvrage.defaut' : 'codex.op.avancerLOuvrage', { dr: o.dr }),
  commanderUnOuvrage: (o, cat) => o.ouvrage
    ? t('codex.op.commanderUnOuvrage', { objet: refLabel('trappings', { id: o.ouvrage.id, spec: o.ouvrage.spec }, undefined, cat), qualites: o.ouvrage.qualities.map((q) => qualityRefLabel(q, cat)).join(', '), facteur: o.facteurDeDelai })
    : t('codex.op.commanderUnOuvrage.auChoix', { qualites: (o.qualities ?? []).map((q) => qualityRefLabel(q, cat)).join(', '), facteur: o.facteurDeDelai }),
  rembourser: (o) => o.montant === undefined ? t('codex.op.rembourser.bornes') : t('codex.op.rembourser', { montant: formatMoney(fromBrass(o.montant)) }),
  faveurAcquittee: (o) => t(o.continent ? 'codex.op.faveurAcquittee.continent' : 'codex.op.faveurAcquittee', { niveaux: o.niveaux.map((n) => libelleDeValeur(favorLevelSchema, n)).join(t('codex.ou')) }),
  perteDeBourse: (o) => t('codex.op.perteDeBourse', { pct: o.pct }) + porteeDIntermede(o),
  revenusDIntermede: (o, cat) => {
    const classes = o.carrieres ? o.carrieres.map((id) => refLabel('careers', { id }, undefined, cat)).join(', ')
      : o.skills ? o.skills.map((id) => refLabel('skills', { id }, undefined, cat)).join(', ') : classesVisees(o.classes, cat);
    return [
      ...(o.pct !== undefined ? [t('codex.op.revenusDIntermede', { pct: avecSigne(o.pct), classes })] : []),
      ...(o.standing !== undefined ? [t('codex.op.revenusDIntermede.standing', { n: avecSigne(o.standing), classes })] : []),
      ...(o.meilleurDeDeux ? [t('codex.op.revenusDIntermede.meilleurDeDeux', { classes })] : []),
    ].join(', ') + (o.fois ? t('codex.op.revenusDIntermede.fois', { n: o.fois }) : '') + porteeDIntermede(o);
  },
  revenusInterdits: (o, cat) => t('codex.op.revenusInterdits', { classes: classesVisees(o.classes, cat) }) + porteeDIntermede(o, cat) + (o.once ? t('codex.op.revenusInterdits.uneFois') : '')
    + (o.horsCarrieres ? t('codex.op.revenusInterdits.hors', { epargnes: o.horsCarrieres.map((id) => refLabel('careers', { id }, undefined, cat)).join(', ') }) : '')
    + (o.horsActivites ? t('codex.op.revenusInterdits.hors', { epargnes: activitesVisees(o.horsActivites, cat) }) : '')
    + (o.auLieu ? t('codex.op.revenusInterdits.auLieu') : ''),
  depotsDIntermede: (o) => t('codex.op.depotsDIntermede', { pct: avecSigne(o.pct) }) + porteeDIntermede(o),
  activitesDIntermede: (o) => t('codex.op.activitesDIntermede', { n: avecSigne(o.delta) }) + porteeDIntermede(o),
  planquePillee: (o, cat) => t('codex.op.planquePillee') + (o.objetSousLeButin !== undefined ? t('codex.op.planquePillee.objet', { seuil: montantEnSous(o.objetSousLeButin, cat) }) : ''),
  argentParEchelon: (o) => t('codex.op.argentParEchelon', { sommes: o.parEchelon.map((p) => t('codex.op.argentParEchelon.echelon', { montant: formatMoney(toMoney(p.montant)), echelon: libelleDEchelon(p.echelon) })).join(t('codex.op.argentParEchelon.choix')) }) + (o.aLaCloture ? t('codex.op.auDebutDeLAventure') : ''),
  failliteBancaire: () => t('codex.op.failliteBancaire'),
  coutDActivite: (o, cat) => t('codex.op.coutDActivite', { activites: activitesVisees(o.activites, cat), n: avecSigne(o.delta), s: plural(o.delta, '', 's') }) + porteeDIntermede(o),
  modificateurDuMarche: (o) => [
    ...(o.prixDesAlimentsPct === undefined ? [] : [t(o.aLaRegionDuTirage ? 'codex.op.prixDesAlimentsDeLaRegion' : 'codex.op.prixDesAliments', { pct: o.prixDesAlimentsPct })]),
    ...(o.prixDesMateriauxPct === undefined ? [] : [t('codex.op.prixDesMateriaux', { pct: avecSigne(o.prixDesMateriauxPct) })]),
    ...(o.disponibiliteNonExotique ? [t('codex.op.disponibiliteNonExotique')] : []),
  ].join(', '),
  activiteOfferte: (o, cat) => (o.activites ? t('codex.op.activiteOfferte', { activites: activitesVisees(o.activites, cat) }) : t('codex.op.activiteOfferte.auFamilier')) + porteeDIntermede(o)
    + (o.malgreLaDette ? t('codex.op.malgreLaDette') : '') + (o.parTalent ? t('codex.op.parTalent') : ''),
  revenusObliges: (o, cat) => t(o.toutes ? 'codex.op.revenusObliges.toutes' : 'codex.op.revenusObliges') + (o.classes ? t('codex.op.revenusObliges.classes', { classes: classesVisees(o.classes, cat) }) : '') + porteeDIntermede(o, cat),
  financementInterdit: (o) => t('codex.op.financementInterdit') + porteeDIntermede(o),
  niveauProvisoire: (o) => t('codex.op.niveauProvisoire') + porteeDIntermede(o),
  interetOffert: () => t('codex.op.interetOffert'),
  modificateurDActivite: (o, cat) => t('codex.op.modificateurDActivite', {
    activites: o.activites ? activitesVisees(o.activites, cat) : t(o.once ? 'codex.op.modificateurDActivite.laProchaine' : 'codex.op.modificateurDActivite.toutes'),
    effets: [
      ...(o.mod !== undefined ? [t('codex.op.modificateurDActivite.mod', { n: avecSigne(o.mod) })] : []),
      ...(o.dr !== undefined ? [t('codex.op.modificateurDActivite.dr', { n: avecSigne(o.dr) })] : []),
      ...(o.pctDuTuteur !== undefined ? [t('codex.op.modificateurDActivite.tuteur', { pct: avecSigne(o.pctDuTuteur) })] : []),
      ...(o.pctDuCout !== undefined ? [t('codex.op.modificateurDActivite.cout', { pct: avecSigne(o.pctDuCout) })] : []),
      ...(o.sansExpert ? [t('codex.op.modificateurDActivite.sansExpert')] : []),
      ...(o.sansMalusDeClasse ? [t('codex.op.modificateurDActivite.sansMalusDeClasse')] : []),
      ...(o.atelierOffert ? [t('codex.op.modificateurDActivite.atelierOffert')] : []),
    ].join(', '),
    classes: classesVisees(o.classes, cat),
  }) + porteeDIntermede(o),
  depotsRestreints: (o, cat) => t('codex.op.depotsRestreints', { genres: o.genres.map((g) => t(`interlude.genre.${g}`)).join(', '), classes: classesVisees(o.classes, cat) }) + porteeDIntermede(o),
  activitesDuGroupe: (o) => t('codex.op.activitesDuGroupe', { n: o.n, s: plural(o.n, '', 's') }),
} satisfies Partial<MotsDesOps>;
