/** Les phrases des ops : les entreprises et les organisations. */
import { t } from '../../../../i18n';
import { regle } from '../../../../data/schemas/catalogue/catalogue';
import { refLabel } from '../../../../data/schemas/catalogue/libelles';
import { marqueNommee, ouLesLibelles, sourceNommee } from '../noms';
import { humanizeFormula } from '../nombres';
import { formatMoney, fromBrass } from '../../../../engine/money';
import { avecSigne } from '../../../../lib/avecSigne';
import type { MotsDesOps } from '../../humanize';

export const MOTS_DE_L_ENTREPRISE = {
  interetMajore: (o) => t(o.pret ? 'codex.op.interetMajore.pret' : 'codex.op.interetMajore', { facteur: o.facteur }),
  entrepriseSaisie: () => t('codex.op.entrepriseSaisie'),
  faveurAuCreancier: (o) => t(o.pret ? 'codex.op.faveurAuCreancier.pret' : 'codex.op.faveurAuCreancier', { level: o.niveau }),
  refuserLePret: (o) => t(`codex.op.refuserLePret.${o.refus}`),
  rembourser: (o) => o.montant === undefined ? t('codex.op.rembourser.bornes') : t(o.pret ? 'codex.op.rembourser.pret' : 'codex.op.rembourser', { montant: formatMoney(fromBrass(o.montant)) }),
  interetMultiplie: (o) => t('codex.op.interetMultiplie', { facteur: o.facteur }),
  niveauPerdu: (o, cat) => o.sorte ? t(o.tous ? 'codex.op.niveauPerdu.tous' : 'codex.op.niveauPerdu.sorte', { sorte: refLabel('lieuxServices', o.sorte, undefined, cat) }) : t(o.suspenduSousDette ? 'codex.op.niveauPerdu.suspendu' : 'codex.op.niveauPerdu'),
  detteReduite: (o) => t('codex.op.detteReduite', { pct: o.pct }),
  entrepriseRachetee: (o, cat) => o.sorte ? t('codex.op.entrepriseRachetee.sorte', { sorte: refLabel('lieuxServices', o.sorte, undefined, cat), fois: o.fois }) : t('codex.op.entrepriseRachetee', { fois: o.fois }),
  marquer: (o, cat) => t(o.compte === undefined ? 'codex.op.marquer' : o.compte === 'dr' ? 'codex.op.marquer.dr' : 'codex.op.marquer.compte', { sorte: o.sorte ? refLabel('lieuxServices', o.sorte, undefined, cat) : t('codex.op.marquer.entreprise'), marque: o.sorte && o.marque !== undefined ? marqueNommee([o.sorte.id], o.marque, cat) : t('codex.op.marquer.personnel'), compte: o.compte === undefined || o.compte === 'dr' ? '' : humanizeFormula(o.compte, cat) }),
  demarquer: (o, cat) => {
    const { sorte } = o;
    const params = { sorte: sorte ? refLabel('lieuxServices', sorte, undefined, cat) : t('codex.op.marquer.entreprise'), marques: sorte && o.marques ? o.marques.map((id) => marqueNommee([sorte.id], id, cat)).join(', ') : t('codex.op.marquer.personnel') };
    const perte = o.auHasard ? t('codex.op.demarquer.auHasard', params)
      : o.n !== undefined ? t('codex.op.demarquer.unites', { ...params, n: humanizeFormula(o.n, cat) })
        : t(o.chance === undefined ? 'codex.op.demarquer' : 'codex.op.demarquer.toutes', params);
    return perte + (o.chance === undefined ? '' : t('codex.op.demarquer.chance', { chance: o.chance }))
      + (['oisifs', 'renvoi'] as const).map((k) => (o[k] ? t(`codex.op.demarquer.${k}`) : '')).join('');
  },
  mettreAuTravail: () => t('codex.op.mettreAuTravail'),
  rivalite: (o, cat) => {
    const part = o.geste === 'menacer' ? regle('concurrent-intimide-un-sur', cat) : o.geste === 'frapper' ? regle('concurrent-frappe-un-sur', cat) : undefined;
    return t(`codex.op.rivalite.${o.geste}`, part === undefined ? {} : { n: part });
  },
  adherer: (o, cat) => t('codex.op.adherer', { sorte: refLabel('lieuxServices', o.sorte, undefined, cat) }),
  quotaAcquitte: (o, cat) => t('codex.op.quotaAcquitte', { sorte: refLabel('lieuxServices', o.sorte, undefined, cat) }),
  competenceAuChoix: (o, cat) => t('codex.op.competenceAuChoix', { skills: ouLesLibelles('skills', o.skills, cat) }),
  graceDuCulte: (o, cat) => t('codex.op.graceDuCulte', { skill: refLabel('skills', o.skill, undefined, cat), talent: refLabel('talents', o.talent, undefined, cat) }),
  bienDeLEntreprise: (o, cat) => t(`codex.op.bienDeLEntreprise.${o.geste}`, { qualites: (o.qualities ?? []).map((q) => refLabel('qualities', { id: q }, undefined, cat)).join(', ') }),
  creancierChange: () => t('codex.op.creancierChange'),
  evenementDeLaSorte: (o) => t('codex.op.evenementDeLaSorte', { rang: o.rang }),
  statutDeSource: (o, cat) => (o.sourceVisee === undefined ? t('codex.op.statutDeSource', { n: avecSigne(o.standing) })
    : o.sourceVisee === 'auChoix' ? t('codex.op.statutDeSource.auChoix', { n: avecSigne(o.standing) })
      : t('codex.op.statutDeSource.nommee', { source: sourceNommee(o.sourceVisee.id, cat), n: avecSigne(o.standing) }))
    + t(`codex.op.jusqua.${o.jusqua}`),
  sourceInventee: (o) => (o.source ? t('codex.op.sourceInventee.source', { source: o.source.label })
    : o.deNiveauSuivant ? t('codex.op.sourceInventee.deNiveauSuivant') : t('codex.op.sourceInventee'))
    + (o.jusqua ? t(`codex.op.jusqua.${o.jusqua}`) : ''),
  suiteDEvenement: (o, cat) => t(o.apres ? 'codex.op.suiteDEvenement.apres' : o.moment === 'chaqueInterlude' ? 'codex.op.suiteDEvenement.interlude' : o.duTireur ? 'codex.op.suiteDEvenement.duTireur' : 'codex.op.suiteDEvenement', {
    rangee: refLabel('effectTableRows', { id: o.rangee }, undefined, cat),
    table: o.apres ? refLabel('effectTables', o.apres, undefined, cat) : '',
  }),
  suiteLevee: (o, cat) => t('codex.op.suiteLevee', { rangee: refLabel('effectTableRows', { id: o.rangee }, undefined, cat) }),
  faveurRabaissee: () => t('codex.op.faveurRabaissee'),
  modDeGain: (o) => t('codex.op.modDeGain', { mod: avecSigne(o.mod) }),
} satisfies Partial<MotsDesOps>;
