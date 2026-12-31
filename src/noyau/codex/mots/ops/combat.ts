/** Les phrases des ops : le combat. */
import { t } from '../../../../i18n';
import { qualityRefLabel, refLabel, testSkillLabel } from '../../../../data/schemas/catalogue/libelles';
import { humanizeFormula, humanizePerSL, plural } from '../nombres';
import { humanizeCondition } from '../conditions';
import { avecSigne } from '../../../../lib/avecSigne';
import { libelleDeDifficulte } from '../../../../engine/types';
import { coeurDeLaPartie } from '../../../../data/schemas/catalogue/catalogue';
import { type MotsDesOps, humanizeOp } from '../../humanize';
import { formatDice } from '../../../../engine/dice';

export const MOTS_DU_COMBAT = {
  grantFreeAttack: (o, cat) => [
    t(o.weapon === 'choc' ? 'codex.op.attaqueGratuite.choc' : o.frappeurs ? `codex.op.attaqueGratuite.${o.frappeurs}${o.sansAction ? '.sansAction' : ''}` as const : 'codex.op.attaqueGratuite'),
    typeof o.weapon === 'object' ? t('codex.op.attaqueGratuite.arme', { arme: refLabel('trappings', o.weapon.objet, undefined, cat) }) : '',
    o.versLePlusProche ? t('codex.op.attaqueGratuite.versLePlusProche', { groupe: refLabel('groups', o.versLePlusProche, undefined, cat) }) : '',
    o.contre ? t(`codex.op.attaqueGratuite.contre.${o.contre}`) : '',
    o.aLaRonde !== undefined ? t('codex.op.attaqueGratuite.aLaRonde', { m: o.aLaRonde }) : '',
    o.nue ? t('codex.op.attaqueGratuite.nue') : '',
    o.sansAction && !o.frappeurs ? t('codex.op.attaqueGratuite.sansAction') : '',
    o.bonusDegats !== undefined ? t('codex.op.attaqueGratuite.bonusDegats', { n: humanizeFormula(o.bonusDegats, cat) }) : '',
    o.enCharge ? t('codex.op.attaqueGratuite.enCharge') : '',
    o.surLeJetDeLAuteur ? t('codex.op.attaqueGratuite.surLeJetDeLAuteur') : '',
    o.qualities ? t('codex.op.attaqueGratuite.qualite', { noms: o.qualities.map((id) => qualityRefLabel({ id }, cat)).join(', ') }) : '',
  ].join(''),
  interruptFocus: (o) => t(o.sansContrecoup ? 'codex.op.focalisationPerdue' : 'codex.op.focalisationInterrompue'),
  breakBlade: () => t('codex.op.lameBrisee'),
  avancerLaCoque: (o, cat) => o.direction !== undefined ? t('codex.op.avancerLaCoque.direction', { rang: humanizeFormula(o.direction, cat) }) : t(o.vers ? `codex.op.avancerLaCoque.${o.vers}` as const : o.reste ? 'codex.op.avancerLaCoque.reste' : 'codex.op.avancerLaCoque'),
  conduire: (o) => t(o.allure === 'changer' ? 'codex.op.conduire.changer' : 'codex.op.conduire', { choix: [
    o.virage ? t('codex.op.conduire.virage', { n: o.virage }) : '', o.allure === 'accelerer' ? t('codex.op.conduire.accelerer') : '', o.ecart ? t('codex.op.conduire.ecart') : '', o.arret ? t('codex.op.conduire.arret') : '',
  ].filter(Boolean).join(t('codex.op.conduire.ou')) }),
  subirUnProbleme: (o, cat) => o.id ? t(o.nonMaitrise ? 'codex.op.subirUnProbleme.suite' : 'codex.op.subirUnProbleme', { probleme: refLabel('problemesVehicule', o.id, undefined, cat) }) : t('codex.op.subirUnProbleme.tirage'),
  desarconner: () => t('codex.op.desarconner'),
  tenirEnSelle: () => t('codex.op.tenirEnSelle'),
  ralentirLaCharge: () => t('codex.op.ralentirLaCharge'),
  quitterLaRencontre: () => t('codex.op.quitterLaRencontre'),
  prendreLaSelle: () => t('codex.op.prendreLaSelle'),
  prendreLePiedDansLEtrier: () => t('codex.op.prendreLePiedDansLEtrier'),
  chain: (o, cat) => t('codex.op.chaine', { n: humanizeFormula(o.maxBounces, cat), s: plural(o.maxBounces, '', 's'), m: humanizeFormula(o.hopM, cat), si: humanizeCondition(o.when, [], false, cat) })
    + (o.enLigne ? t('codex.op.chaine.enLigne') : '')
    + (o.dansLaPortee ? t('codex.op.chaine.dansLaPortee') : '')
    + (o.degatsParSaut ? t('codex.op.chaine.degats', { n: avecSigne(o.degatsParSaut), s: plural(o.degatsParSaut, '', 's') }) : '')
    + (o.ciblesParDR ? t('codex.op.chaine.parDR', { v: humanizePerSL(o.ciblesParDR) }) : ''),
  incidentDeBete: (o, cat) => t(`codex.op.incidentDeBete.${o.issue}`, { test: testSkillLabel({ skill: o.skill }, cat) ?? o.skill.id, difficulte: libelleDeDifficulte(o.difficulty, coeurDeLaPartie(cat)) })
    + (o.convalescence ? t('codex.op.incidentDeBete.convalescence') : ''),
  sequelleDeMonte: (o, cat) => t('codex.op.sequelleDeMonte', { incident: refLabel('incidentsMonture', o.incident, undefined, cat) }),
  delayed: (o, cat) => t('codex.op.differe', { ops: o.ops.map((op) => humanizeOp(op, cat)).join(' ; ') }) + (o.interruptible ? t(o.interruptible === 'priere' ? 'codex.op.differe.priere' : 'codex.op.differe.interruptible') : ''),
  attaquesSubies: ({ count, assaillant: { statblock: { label: assaillant } } }) => (count ? t('codex.op.attaquesSubies', { nombre: formatDice(count.dice), s: plural(count, '', 's'), assaillant }) : t('codex.op.attaquesSubies.une', { assaillant })),
} satisfies Partial<MotsDesOps>;
