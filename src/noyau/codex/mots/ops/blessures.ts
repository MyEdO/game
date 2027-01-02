/** Les phrases des ops : les Blessures, les soins et les protections. */
import type { Catalogue } from '../../../../data/schemas/catalogue/catalogue';
import { findFallTable } from '../../../../data/schemas/catalogue/shipCriticals';
import { t } from '../../../../i18n';
import { garanti } from '../../../../lib/garanti';
import { humanizeFormula, humanizePerSL, metresParDR } from '../nombres';
import { refLabel } from '../../../../data/schemas/catalogue/libelles';
import { libelleDesPAIgnores } from '../../../../engine/armourBypass';
import { CHAR_LABELS, HIT_LOCATION_LABELS } from '../../../../engine/types';
import { auDebutDeLAventure, pendant } from '../portees';
import { libelleDeValeur } from '../../../../data/schemas/grammaire/meta';
import { blessureNommeeSchema } from '../../../../data/schemas/grammaire/valeurs/combat';
import { avecSigne } from '../../../../lib/avecSigne';
import { trappingCategorieSchema } from '../../../../data/schemas/grammaire/valeurs/recolte';
import { periodeDuPremierEviteSchema } from '../../../../data/schemas/grammaire/valeurs/durees';
import type { MotsDesOps } from '../../humanize';

/**
 * Phrase JOUEUR d'une CHUTE (op `fall`) — la hauteur vient de la TABLE, colonne par colonne : rien
 * n'est écrit en dur ici, une bande ou une station de plus s'y lit d'elle-même.
 */
function humanizeFall(tableId: string, cat: Catalogue): string {
  const table = garanti(findFallTable(tableId, cat), tableId, 'table de chute');
  const stations = [...new Set(table.bandes.flatMap((b) => Object.keys(b.hauteurs)))];
  const colonnes = stations.map((id) => {
    const parBande = table.bandes.map((b) => {
      const hauteur = Object.entries(b.hauteurs).find(([station]) => station === id)?.[1];
      return hauteur === undefined ? '—' : humanizeFormula(hauteur, cat);
    });
    return `${refLabel('stations', { id }, undefined, cat)} ${parBande.join('/')} m`;
  });
  return t('codex.chute', { table: table.label, colonnes: colonnes.join(', ') });
}

export const MOTS_DES_BLESSURES = {
  wounds: (o, cat) => {
    if (o.projectile) {
    const pa = o.ignoreAP ? t('codex.fiche.ignorePa') : o.bypassArmour === undefined ? '' : t('codex.fiche.ignorePaDe', { pa: libelleDesPAIgnores(o.bypassArmour) });
    return t('codex.op.blessures.projectile', { n: humanizeFormula(o.amount, cat), pa, be: o.ignoreTB ? t('codex.fiche.ignoreBe') : '', lieu: o.localisation ? t('codex.op.blessures.aLaLocalisation', { loc: HIT_LOCATION_LABELS[o.localisation] }) : o.localisationAuHasard ? t('codex.op.blessures.localisationAuHasard') : '' });
  }
    return `${t('codex.op.blessures', { n: humanizeFormula(o.amount, cat), compte: Number(o.amount) })}${o.parDR ? t('codex.op.blessures.parDR', { echelle: humanizePerSL(o.parDR) }) : ''}${o.ignoreTB === false ? t('codex.op.blessures.reduit') : ''}${o.localisationAuHasard ? t('codex.op.blessures.localisationAuHasard') : o.apFrom === 'jambe' ? t('codex.op.blessures.uneJambe') : o.epargneLeMembrePerdu ? t('codex.op.blessures.aLaLocalisation', { loc: HIT_LOCATION_LABELS[o.localisation!] }) + t('codex.op.blessures.membrePerdu') : ''}${o.ignoreAP === false ? '' : t('codex.op.blessures.ignorerLesPA')}${o.bypassArmour === 'metal' ? t('codex.op.blessures.metal') : o.bypassArmour === 'nonMagic' ? t('codex.op.blessures.nonMagique') : ''}`;
  },
  heal: (o, cat) => {
    const n = humanizeFormula(o.amount, cat);
    if (o.ouvrage) return t('codex.op.soin.ouvrage', { n });
    return (o.perdues ? t('codex.op.soin.exposition', { n, compte: Number(o.amount), volet: t(`step.${o.perdues}`) }) : t('codex.op.soin', { n })) + (o.saufLeFeu ? t('codex.op.soin.horsFeu') : '');
  },
  guerisonComplete: (o) => t(o.releve ? 'codex.op.guerisonComplete.releve' : 'codex.op.guerisonComplete') + auDebutDeLAventure(o),
  healCaster: (o, cat) => t('codex.op.soinDuLanceur', { n: humanizeFormula(o.amount, cat) }),
  aideMedicale: () => t('codex.op.aideMedicale'),
  toilette: () => t('codex.op.toilette'),
  kill: ({ survie }) => !survie ? t('codex.op.mort')
    : survie.characteristic === undefined || survie.value === undefined ? t('codex.op.mort.survie.blessures', { blessures: survie.blessures })
      : t('codex.op.mort.survie', { carac: CHAR_LABELS[survie.characteristic], valeur: survie.value, blessures: survie.blessures }),
  ranimer: (o, cat) => t('codex.op.ranimer', { minutes: o.depuis.minutes, n: humanizeFormula(o.blessures, cat), compte: Number(o.blessures) }),
  blessureCritique: (o) => {
    if (o.entree) return t('codex.op.blessureCritique.nommee', { blessure: libelleDeValeur(blessureNommeeSchema, o.entree) });
    const blessure = t(`codex.op.blessureCritique.${o.lieu}`) + (o.sansFracture ? t('codex.op.blessureCritique.sansFracture') : '') + (o.illusoire ? t('codex.op.blessureCritique.illusoire') : '');
    if (o.severite === undefined) return blessure;
    return t('codex.op.blessureCritique.severite', { blessure, severite: typeof o.severite === 'number' ? avecSigne(o.severite) : t('codex.op.blessureCritique.prixDeLObjet') });
  },
  cureCriticalWound: (o, cat) => o.sequelle ? t('codex.op.guerisonDeSequelle', { sequelle: refLabel('traumas', o.sequelle, undefined, cat) }) : t('codex.op.guerisonDeCritique', { n: o.count ?? 1 }) + (o.regeneration ? t('codex.op.guerisonDeCritique.horsFeu') : '') + (o.chirurgie ? t('codex.op.guerisonDeCritique.chirurgie') : '') + (o.prothese ? t('codex.op.guerisonDeCritique.prothese') : ''),
  fracturer: (o) => t('codex.op.fracture', { gravite: t(`codex.op.fracture.${o.gravite}`) }),
  ouvrageEnCours: (o, cat) => o.rouvre ? t('codex.op.ouvrageEnCours.rouvre') : t('codex.op.ouvrageEnCours', {
    sur: t(`codex.op.ouvrageEnCours.${o.sur ?? 'ordinaire'}`),
    effets: [
      ...(o.qualities ? [t('codex.op.ouvrageEnCours.qualites', { qualites: o.qualities.map((id) => refLabel('qualities', { id }, undefined, cat)).join(', ') })] : []),
      ...(o.drDivise ? [t('codex.op.ouvrageEnCours.drDivise', { n: o.drDivise })] : []),
      ...(o.enc ? [t('codex.op.ouvrageEnCours.enc', { n: avecSigne(o.enc) })] : []),
      ...(o.sansAleas ? [t('codex.op.ouvrageEnCours.sansAleas')] : []),
    ].join(', '),
  }) + (o.categories ? t('codex.op.ouvrageEnCours.categories', { categories: o.categories.map((c) => libelleDeValeur(trappingCategorieSchema, c).toLowerCase()).join(', ') }) : ''),
  abregerLaFracture: (o) => t('codex.op.fractureAbregee', { n: `${o.dice.n}d${o.dice.sides}`, parDR: o.diceParDR ? ` (${humanizePerSL(o.diceParDR)})` : '' }),
  poserLaSequelle: (o, cat) => t('codex.op.sequelle', { sequelle: refLabel('traumas', o.trauma, undefined, cat) }),
  amputer: (o, cat) => {
    // LDB 18 l.75, l.180
    return t('codex.op.amputer', {
      quantite: o.unites != null ? `${humanizeFormula(o.unites, cat)} ` : '',
      sequelles: o.sequels.map((id) => refLabel('traumas', { id }, undefined, cat)).join(t('codex.et')),
      echelle: o.unitesParDR ? t('codex.op.amputer.parDR') : '',
    }) + (o.durationDays !== undefined ? t('codex.op.amputer.jours', { n: humanizeFormula(o.durationDays, cat), compte: Number(o.durationDays) }) : o.passagere ? t('codex.op.temporaire') : '');
  },
  reduceToZero: (o, cat) => t('codex.op.reductionAZero') + (o.sol ? t('codex.op.reductionAZero.sol', { nom: refLabel('terrains', o.sol, undefined, cat) }) : ''),
  banish: () => t('codex.op.bannissement'),
  critTwice: (o) => t(o.auProchain ? 'codex.op.critiqueDouble.auProchain' : 'codex.op.critiqueDouble'),
  suffocate: (o, cat) => t('codex.op.asphyxie') + pendant(o, cat),
  martyr: (o, cat) => t('codex.op.martyr', { ajout: humanizeFormula(o.ajoutAuBE, cat) }),
  deathWard: () => t('codex.op.mortSuspendue'),
  reportDesBlessures: () => t('codex.op.reportDesBlessures'),
  critiqueFatal: () => t('codex.op.critiqueFatal'),
  premierCoupAmorti: (o, cat) => t('codex.op.premierCoupAmorti') + pendant(o, cat),
  lifeSteal: (o) => t('codex.op.volDeVie', { num: o.num, den: o.den }) + (o.maximum ? t('codex.op.volDeVie.max') : ''),
  fall: (o, cat) => 'appui' in o.hauteur ? t('codex.chute.appui') : 'table' in o.hauteur ? humanizeFall(o.hauteur.table.id, cat) : t('codex.chute.metres', { m: humanizeFormula(o.hauteur.metres, cat) }) + metresParDR(o.hauteur.parDR, cat) + (o.hauteur.max === undefined ? '' : t('codex.op.modificateurDeTrait.max', { max: humanizeFormula(o.hauteur.max, cat) })),
  premierEvite: (o, cat) => {
    const periode = libelleDeValeur(periodeDuPremierEviteSchema, o.periode);
    if (o.quoi === 'etat') return t(o.periode === 'toujours' ? 'codex.op.premierEvite.etat.toujours' : 'codex.op.premierEvite.etat', { etat: refLabel('etats', o.etat, undefined, cat), periode });
    return o.quoi === 'testDePsy' ? t('codex.op.premierEvite.testDePsy', { psych: refLabel('psychologies', o.psychType, undefined, cat), periode })
      : t('codex.op.premierEvite.blessureCritique', { periode });
  },
} satisfies Partial<MotsDesOps>;
