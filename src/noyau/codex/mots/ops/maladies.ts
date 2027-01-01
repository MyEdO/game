/** Les phrases des ops : les maladies et les remèdes. */
import { t } from '../../../../i18n';
import { humanizePerSL, plural } from '../nombres';
import { refLabel } from '../../../../data/schemas/catalogue/libelles';
import { libelleDeValeur } from '../../../../data/schemas/grammaire/meta';
import { lesionEnConvalescenceSchema, symptomSeveritySchema } from '../../../../data/schemas/grammaire/valeurs/enums';
import { libelleDeDifficulte } from '../../../../engine/types';
import { coeurDeLaPartie } from '../../../../data/schemas/catalogue/catalogue';
import { auDebutDeLAventure, pendant, tempsDeLaMaladieDite } from '../portees';
import { avecSigne } from '../../../../lib/avecSigne';
import { type MotsDesOps, humanizeOp } from '../../humanize';

export const MOTS_DES_MALADIES = {
  retirerLIvresse: () => t('codex.op.ivresse.retrait'),
  cureDisease: (o) => t('codex.op.guerisonDeMaladie', { n: o.count ?? 1, s: plural(o.count ?? 1, '', 's'), parDR: o.countParDR ? ` (${humanizePerSL(o.countParDR)})` : '' }) + (o.saufMagiques ? t('codex.op.guerisonDeMaladie.saufMagiques') : ''),
  reduceDiseaseDays: (o, cat) => t('codex.op.maladieAbregee', { maladie: o.disease ? refLabel('maladies', { id: o.disease.id }, undefined, cat) : t('codex.op.uneMaladie'), n: o.dice ? `${o.dice.n}d${o.dice.sides}` : (o.jours ?? 1), s: plural(o.dice ?? o.jours ?? 1, '', 's') }),
  preventInfection: () => t('codex.op.preventionDInfection'),
  convalescenceAbregee: (o) => t('codex.op.convalescenceAbregee', { s: plural(o.jours, '', 's'), lesion: o.lesions.map((l) => libelleDeValeur(lesionEnConvalescenceSchema, l)).join(t('codex.ou')), n: o.jours }),
  guerisonDuJour: (o, cat) => [
    ...(o.difficulty ? [t('codex.op.guerisonDuJour.difficulte', { difficulte: libelleDeDifficulte(o.difficulty, coeurDeLaPartie(cat)) })] : []),
    ...(o.repos ? [t('codex.op.guerisonDuJour.repos')] : []),
  ].join(', '),
  nourrir: (o) => t(o.enCas ? 'codex.op.enCas' : 'codex.op.repas'),
  exposeDisease: (o, cat) => t('codex.op.expositionAUneMaladie', { nom: refLabel('maladies', { id: o.disease.id }, undefined, cat) }),
  contractDisease: (o, cat) => {
    if (o.parLAuteur) return t('codex.op.maladieContractee.parLAuteur');
    const nom = o.disease && refLabel('maladies', { id: o.disease.id }, undefined, cat);
    const dit = tempsDeLaMaladieDite(o);
    if (o.contraction !== false && nom) return t('codex.op.maladieContractee', { nom, temps: dit ? ` (${dit})` : '' }) + (o.apresUnTest ? t('codex.op.maladieContractee.apresUnTest', { nom: refLabel('characteristics', o.apresUnTest, undefined, cat) }) : '');
    const temps = dit ? t('dz.deTemps', { n: dit }) : '';
    return nom ? t('codex.op.maladieProlonge', { nom, temps }) : t('codex.op.duSymptomeProlonge', { temps });
  },
  diseaseTestMod: (o, cat) => t(o.amount >= 0 ? 'codex.op.modificateurDeTestDeMaladie.gagne' : 'codex.op.modificateurDeTestDeMaladie.subit', { mod: avecSigne(o.amount) })
    + (o.transmise ? t('codex.op.modificateurDeTestDeMaladie.transmise', { source: [...(o.transmise.groupe ? [refLabel('groups', o.transmise.groupe, undefined, cat)] : []), ...(o.transmise.trait ? [refLabel('traits', o.transmise.trait, undefined, cat)] : [])].join(', ') }) : '')
    + (o.diseases?.length ? t('codex.op.modificateurDeTestDeMaladie.cible', { noms: o.diseases.map((id) => refLabel('maladies', { id }, undefined, cat)).join(', ') }) : ''),
  suppressSymptom: (o, cat) => `${t('codex.op.suppressionDeSymptome', { nom: refLabel('symptoms', { id: o.symptom.id }, undefined, cat) })}${pendant(o, cat)}${o.retourParPalier ? t('codex.op.retourParPalier') : ''}`,
  remedeDeMaladie: (o, cat) => t(`codex.op.remedeDeMaladie.${o.evite}`, { maladie: refLabel('maladies', o.disease, undefined, cat) }),
  muerLaMaladie: (o, cat) => t('codex.op.maladieMuee', { maladie: refLabel('maladies', o.disease, undefined, cat), vers: refLabel('maladies', o.into, undefined, cat) }),
  aggravateSymptom: (o, cat) => t(o.disease ? 'codex.op.symptomeAggrave' : 'codex.op.symptomeAggrave.maladieQuiLePorte', { nom: refLabel('symptoms', { id: o.symptom.id }, undefined, cat), severite: libelleDeValeur(symptomSeveritySchema, o.gravite) }),
  attenuateSymptom: (o, cat) => t('codex.op.symptomeAttenue', { nom: refLabel('symptoms', { id: o.symptom.id }, undefined, cat) }),
  grantSymptom: (o, cat) => {
    const nom = refLabel('symptoms', { id: o.symptom.id }, undefined, cat);
    return (o.gravite ? t('codex.op.octroiDeSymptome.echelon', { nom, severite: libelleDeValeur(symptomSeveritySchema, o.gravite) }) : t('codex.op.octroiDeSymptome', { nom })) + (o.sansContagion ? t('codex.op.octroiDeSymptome.sansContagion') : '') + pendant(o, cat);
  },
  intoxicate: (o, cat) => {
    const cause = t(o.ivre ? 'codex.op.ivresse.ivre' : o.reussi ? 'codex.op.ivresse.reussi' : 'codex.op.ivresse')
      + (o.boissons ? t('codex.op.ivresse.boissons', { boissons: o.boissons.map((id) => refLabel('qualities', { id }, undefined, cat)).join(', ') }) : '')
      + auDebutDeLAventure(o);
    if (o.table) return t('codex.op.ivresse.table', { cause, table: refLabel('effectTables', o.table, undefined, cat) }) + (o.tantQuIvre?.length ? ` ; ${o.tantQuIvre.map((op) => humanizeOp(op, cat)).join(' ; ')}` : '');
    return o.tantQuIvre?.length ? t('codex.op.ivresse.effet', { cause, ops: o.tantQuIvre.map((op) => humanizeOp(op, cat)).join(' ; ') }) : cause;
  },
} satisfies Partial<MotsDesOps>;
