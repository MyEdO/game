/** Les phrases des ops : les États. */
import { humanizeFormula, humanizePerSL } from '../nombres';
import { auDebutDeLAventure, echeance, humanizeResolveWindow, pendant } from '../portees';
import { t } from '../../../../i18n';
import { quoiDuTourPerdu, stateItal } from '../noms';
import { libelleDElan } from '../../../../engine/elan';
import { INDICE_TEMPLATE } from '../../../../engine/indiceDeLInstance';
import { avecSigne } from '../../../../lib/avecSigne';
import { refLabel, testSkillLabel } from '../../../../data/schemas/catalogue/libelles';
import { libelleDeValeur } from '../../../../data/schemas/grammaire/meta';
import { contexteDeTestSchema } from '../../../../data/schemas/grammaire/valeurs/enums';
import { garanti } from '../../../../lib/garanti';
import { libelleDeDifficulte } from '../../../../engine/types';
import { coeurDeLaPartie, type Catalogue } from '../../../../data/schemas/catalogue/catalogue';
import type { TestAuChoix } from '../../../../data/schemas/grammaire/mecanique/tests';
import { type MotsDesOps, humanizeOp } from '../../humanize';
import { voiesDuTestAuChoix } from '../../../../engine/voiesDuTest';

/** Les voies du Test au choix `test`, chacune à sa Difficulté. */
const testsAuChoix = (test: TestAuChoix, cat: Catalogue): string => voiesDuTestAuChoix(test)
  .map((v) => `${garanti(testSkillLabel(v.test, cat), v.difficulty, 'Test au choix')} ${libelleDeDifficulte(v.difficulty, coeurDeLaPartie(cat))}`).join(t('codex.ou'));

export const MOTS_DES_ETATS = {
  condition: (o, cat) => {
    const parDR = o.valueParDR ? ` (${humanizePerSL(o.valueParDR)})` : '';
    const duree = echeance(o, cat);
    const fenetre = humanizeResolveWindow(o.resolveWindow, cat);
    const determination = fenetre ? ` — ${fenetre}` : '';
    return t('codex.op.condition', {
      fois: o.value != null && o.value !== 1 ? `${humanizeFormula(o.value, cat)} × ` : '',
      etat: stateItal(o.id.id, cat), parDR, duree, parRound: o.perRound ? t('codex.op.condition.parRound') : '', determination,
    }) + (o.difficulty ? t('codex.op.condition.difficulte', { difficulte: libelleDeDifficulte(o.difficulty, coeurDeLaPartie(cat)) }) : '') + (o.malgreLImmunite ? t('codex.op.condition.malgreLImmunite') : '') + (o.parLaParole ? t('codex.op.condition.parLaParole') : '') + (o.uniqueParSource ? t('codex.op.condition.uniqueParSource') : '') + auDebutDeLAventure(o);
  },
  removeCondition: (o, cat) => o.grapple ? t('codex.op.lachePrise') : o.desSymptomes ? t('codex.op.perd.desSymptomes', { symptomes: o.desSymptomes.map((id) => refLabel('symptoms', { id }, undefined, cat)).join(', ') }) : t('codex.op.perd', { quoi: `${o.id ? t('codex.op.etat', { etat: stateItal(o.id.id, cat) }) : t('codex.op.etatAuChoix') + (o.sauf ? t('codex.op.etatAuChoix.sauf', { etats: o.sauf.map((e) => stateItal(e, cat)).join(', ') }) : '')}${o.valueParDR ? ` (${humanizePerSL(o.valueParDR)})` : ''}` }) + (o.devient ? t('codex.op.perd.devient', { etat: stateItal(o.devient.id, cat) }) : '') + (o.verrouCompris ? t('codex.op.perd.verrouCompris') : '') + auDebutDeLAventure(o),
  gainAdvantage: (o, cat) => libelleDElan('gain', { n: humanizeFormula(o.amount, cat), compte: Number(o.amount) }, cat) + (o.tantQuAuPoste ? t('codex.op.gainAuPoste') : ''),
  gainFocus: (o, cat) => t('codex.op.gainFocus', { n: humanizeFormula(o.amount, cat) }),
  topUpAdvantage: (o, cat) => libelleDElan('aLaHauteur', { n: o.amount === INDICE_TEMPLATE ? t('codex.f.indice') : humanizeFormula(o.amount, cat) }, cat),
  frappeEnDernier: (o, cat) => t('codex.op.frappeEnDernier', { etat: stateItal(o.tantQue.id, cat), dr: avecSigne(o.drAdverse) }),
  forbidFlee: (o) => t(o.volontaire ? 'codex.op.interditDeFuir.volontaire' : 'codex.op.interditDeFuir'),
  ignoreStatePenalties: (o, cat) => {
    if (o.pensees) return t('codex.op.ignorerLesMalusDEtat.pensees');
    if (o.jauges) return t('codex.op.ignorerLesMalusDEtat.jauges', { noms: o.jauges.map((id) => refLabel('jauges', { id }, undefined, cat)).join(', ') });
    if (o.etats && (o.skills || o.contexte)) return t('codex.op.ignorerLesMalusDEtat.tests', { noms: o.etats.map((id) => refLabel('etats', { id }, undefined, cat)).join(', '), tests: o.contexte ? libelleDeValeur(contexteDeTestSchema, o.contexte) : t('codex.op.ignorerLesMalusDEtat.competences', { noms: (o.skills ?? []).map((s) => refLabel('skills', s, undefined, cat)).join(', ') }) });
    if (o.etats) return t(o.enCombat ? 'codex.op.ignorerLesMalusDEtat.etat.enCombat' : o.saufMagiques ? 'codex.op.ignorerLesMalusDEtat.etat.saufMagiques' : 'codex.op.ignorerLesMalusDEtat.etat', { noms: o.etats.map((id) => refLabel('etats', { id }, undefined, cat)).join(', ') });
    if (o.toutEffet) return t('codex.op.ignorerLesMalusDEtat.toutEffet');
    return o.count ? (o.count === 1 ? t('codex.op.ignorerLesMalusDEtat.pire') : t('codex.op.ignorerLesMalusDEtat.pires', { n: o.count })) : t('codex.op.ignorerLesMalusDEtat');
  },
  actionSupplementaire: (o) => {
    if (o.immediate) return t(o.avantDeMourir ? 'codex.op.actionSupplementaire.avantDeMourir' : 'codex.op.actionSupplementaire.immediate');
    if (o.metres !== undefined) return t(o.round === undefined ? 'codex.op.actionSupplementaire.mouvementAuProchainTour' : 'codex.op.actionSupplementaire.mouvement', { metres: o.metres, n: o.round ?? 0 });
    return o.round === undefined ? t('codex.op.actionSupplementaire.auProchainTour') : t('codex.op.actionSupplementaire', { n: o.round });
  },
  noBreath: () => t('codex.op.sansSouffle'),
  noHunger: () => t('codex.op.sansFaim'),
  penalitesDeStatutIgnorees: (o) => t('codex.op.penalitesDeStatutIgnorees') + (o.pourLaProchaineAventure ? t('codex.op.pourLaProchaineAventure') : ''),
  sansVoix: (o, cat) => t('codex.op.sansVoix') + pendant(o, cat) + (o.finDeRencontre ? t('codex.op.effetDurable.finDeRencontre') : ''),
  etatRetenu: (o, cat) => t('codex.op.etatRetenu', { etat: refLabel('etats', o.etat, undefined, cat) }) + pendant(o, cat),
  retraitParDetermination: (o, cat) => t('codex.op.retraitParDetermination', { etat: refLabel('etats', o.etat, undefined, cat) }) + (o.pourLaProchaineAventure ? t('codex.op.pourLaProchaineAventure') : ''),
  vivresAssures: (o, cat) => t(o.eauSeule ? 'codex.op.eauAssuree' : 'codex.op.vivresAssures')
    + (o.durationDays === undefined ? '' : pendant(o, cat))
    + (o.etapes ? t('codex.op.vivresAssures.etapes', { n: o.etapes }) : '') + (o.pourLaProchaineAventure ? t('codex.op.pourLaProchaineAventure') : ''),
  loseTurn: (o) => t(o.ceRound ? 'codex.op.perdDuRound' : 'codex.op.perd', { quoi: quoiDuTourPerdu(o) }) + (o.count === undefined ? '' : t('codex.op.perd.tours', { n: o.count })),
  testDActivite: (o, cat) => t('codex.op.testDActivite', { activite: refLabel('activities', { id: o.activite.id }, undefined, cat), tests: testsAuChoix(o.test, cat) }),
  quitterLeGroupe: () => t('codex.op.quitterLeGroupe'),
  testDAgir: (o, cat) => {
    const tests = testsAuChoix(o.test, cat);
    if (o.avantUnTest) {
      const { sauf, difficulty, contexte } = o.avantUnTest;
      return t('codex.op.testDAgir.avantUnTest', { tests })
        + (sauf ? t('codex.op.testDAgir.sauf', { noms: sauf.map((id) => refLabel('skills', { id }, undefined, cat)).join(', ') }) : '')
        + (difficulty ? t('codex.op.testDAgir.difficulte', { difficulte: libelleDeDifficulte(difficulty, coeurDeLaPartie(cat)) }) : '')
        + (contexte ? ` ${libelleDeValeur(contexteDeTestSchema, contexte)}` : '');
    }
    return t(o.contre === 'auteur' ? 'codex.op.testDAgir.auteur' : o.contre ? 'codex.op.testDAgir.chacun' : 'codex.op.testDAgir', { tests })
      + (o.echec ? t('codex.op.testDAgir.echec', { ops: o.echec.map((op) => humanizeOp(op, cat)).join(', ') }) : o.contre ? '' : t('codex.op.testDAgir.choix'));
  },
  mouvementOuAction: () => t('codex.op.mouvementOuAction'),
  spendAdvantage: (o, cat) => o.amount == null ? libelleDElan('depenseTotale', undefined, cat) : libelleDElan('depense', { n: o.amount }, cat),
} satisfies Partial<MotsDesOps>;
