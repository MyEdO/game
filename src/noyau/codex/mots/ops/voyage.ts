/** Les phrases des ops : le navire et le trajet. */
import { garanti } from '../../../../lib/garanti';
import { listeEt, t } from '../../../../i18n';
import { formuleSignee, humanizeFormula, humanizePerSL, montantEnSous } from '../nombres';
import { refLabel, testSkillLabel } from '../../../../data/schemas/catalogue/libelles';
import { avecSigne } from '../../../../lib/avecSigne';
import { findSeaHazard, findWhirlpool } from '../../../../engine/seaPerils';
import { dureeEnJours } from '../../../../engine/clock';
import { humanizeFlow } from '../flux';
import { libelleDeDifficulte } from '../../../../engine/types';
import { coeurDeLaPartie, libelleDe } from '../../../../data/schemas/catalogue/catalogue';
import { traitLisible } from '../../../../engine/traits/dispatch';
import { libelleDeValeur } from '../../../../data/schemas/grammaire/meta';
import { sizeCategorySchema } from '../../../../data/schemas/grammaire/valeurs/profil';
import { acteDeRisqueSchema } from '../../../../data/schemas/grammaire/valeurs/plages';
import { type MotsDesOps, humanizeOp } from '../../humanize';

export const MOTS_DU_VOYAGE = {
  shipCritical: (o, cat) => t('codex.op.critiqueDeNavire', {
    n: humanizeFormula(o.count, cat), compte: Number(o.count),
    loc: o.localisation === 'aleatoire' ? t('codex.op.critiqueDeNavire.aleatoire') : refLabel('localisationsDeCoque', o.localisation, undefined, cat),
  }) + (o.rangee ? t('codex.op.critiqueDeNavire.rangee', { rangee: refLabel('rangeesDeCritiqueDeCoque', { id: o.rangee.par }, undefined, cat) }) : '') + (o.equipageEpargne ? t('codex.op.critiqueDeNavire.equipageEpargne') : ''),
  navireMod: (o, cat) => t('codex.op.modificateurDeNavire', {
    axes: [
      ...(o.m !== undefined ? [t('eff.modificateurDuNavireM', { m: avecSigne(o.m) })] : []),
      ...(o.manDR !== undefined ? [t('eff.modificateurDuNavireManoeuvre', { dr: avecSigne(o.manDR) })] : []),
        ...(o.intact ? [t('eff.modificateurDuNavireIntact')] : []),
      ...(o.evite ? [t('eff.modificateurDuNavireEvite', { perils: o.evite.map((id) => garanti(findSeaHazard(id, cat), id, 'aléa de mer').label).join(', ') })] : []),
    ].join(', '),
    duree: o.jusqua === 'carenage' ? t('eff.jusquAuCarenage') : o.jusqua === 'evenementDeBord' ? t('eff.jusquAuProchainEvenement') : o.jusqua === 'duree' ? t('eff.pendantLaDureeDuSort') : t('codex.op.pendantJours', { n: humanizeFormula(o.jusqua.jours, cat), compte: Number(o.jusqua.jours) }),
  }),
  cargaison: (o, cat) => o.perteAuDechargement !== undefined
    ? t('codex.op.cargaison.perte', { enc: humanizeFormula(o.perteAuDechargement, cat) })
    : o.perduePct !== undefined
      ? t('codex.op.cargaison.perdueEnPourcentage', { pct: o.perduePct })
      : o.perdueEnc !== undefined
        ? t('codex.op.cargaison.perdueEnEncombrement', { enc: humanizeFormula(o.perdueEnc, cat) })
        : t('codex.op.cargaison', { enc: humanizeFormula(o.enc, cat) }),
  equipage: (o, cat) => o.perdusPct !== undefined
    ? t('codex.op.equipage.perdusEnPourcentage', { pct: o.perdusPct })
    : `${t('codex.op.equipage', { delta: humanizeFormula(o.delta, cat) })}${o.role ? t('codex.op.equipage.role', { role: refLabel('crewRoles', o.role, undefined, cat) }) : ''}${o.sansSolde ? t('codex.op.equipage.sansSolde', { terme: o.sansSolde === 'jusquAuPort' ? t('codex.op.equipage.jusquAuPort') : t('codex.op.pendantJours', { n: Math.ceil(dureeEnJours(o.sansSolde, cat)), compte: Math.ceil(dureeEnJours(o.sansSolde, cat)) }) }) : ''}`,
  provisions: (o, cat) => o.gateesPct !== undefined
    ? t('codex.op.provisions.gatees', { pct: o.gateesPct })
    : o.rations !== undefined
      ? t('codex.op.provisions.rations', { n: humanizeFormula(o.rations, cat), compte: Number(o.rations), vivre: refLabel('trappings', o.vivre, undefined, cat) })
      : o.eauTonneaux !== undefined
        ? o.eauTonneaux === 'pleins' ? t('codex.op.provisions.eauPleine') : t('codex.op.provisions.eau', { n: humanizeFormula(o.eauTonneaux, cat), compte: Number(o.eauTonneaux) })
        : t('codex.op.provisions.jours', { n: humanizeFormula(o.jours, cat), compte: Number(o.jours), vivre: refLabel('trappings', o.vivre, undefined, cat) }),
  perilDeMer: (o, cat) => o.collision !== undefined
    ? t('codex.op.perilDeMer.collision', { peril: garanti(findSeaHazard(o.collision.id, cat), o.collision.id, 'aléa de mer').label })
    : o.apaise ? t('codex.op.perilDeMer.apaise')
    : t('codex.op.perilDeMer.tourbillon', { tourbillon: garanti(findWhirlpool(o.tourbillon.id, cat), o.tourbillon.id, 'tourbillon').label }),
  navireHostile: (o, cat) => `${t('codex.op.navireHostile', { navire: refLabel('vehicles', o.navire, undefined, cat), nombre: o.crew.count, equipage: refLabel('creatures', { id: o.crew.id }, undefined, cat) })}`
    + `${o.chef ? t('codex.op.navireHostile.chef', { chef: refLabel('creatures', { id: o.chef.id }, undefined, cat) }) : ''}`
    + `${o.grandsCanons ? t('codex.op.navireHostile.canons', { n: o.grandsCanons }) : ''}`
    + `${o.exigence === 'fouille' ? t('codex.op.navireHostile.fouille') : ''}`
    + `${o.tributLivre ? t('codex.op.navireHostile.tribut', { tribut: humanizeFlow(o.tributLivre, [], cat) }) : ''}`,
  infestation: (o, cat) => t('codex.op.infestation', {
    test: testSkillLabel(o.test, cat) ?? o.test.crewTestType,
    difficulte: libelleDeDifficulte(o.test.difficulty, coeurDeLaPartie(cat)), dr: o.drCible,
    nuit: humanizeFlow(o.chaqueNuit, [], cat),
  }) + `${o.surDRNegatif ? t('codex.op.infestation.attaques', { assaut: humanizeFlow(o.surDRNegatif, [], cat) }) : ''}`,
  combatEnMer: (o, cat) => t('codex.op.combatEnMer', { nombre: o.adversaire.count, adversaire: refLabel('creatures', { id: o.adversaire.id }, undefined, cat) })
    + `${o.adversaire.optionals ? t('codex.op.combatEnMer.facultatifs', { traits: o.adversaire.optionals.map((p) => traitLisible(p, undefined, cat)).join(', ') }) : ''}`
    + `${o.repousseAPct !== undefined ? t('codex.op.combatEnMer.repousse', { pct: o.repousseAPct, compte: Number(o.adversaire.count) }) : ''}`
    + `${o.victoire ? t('codex.op.combatEnMer.victoire', { victoire: humanizeFlow(o.victoire, [], cat) }) : ''}`,
  commission: (o, cat) => t('codex.op.commission', { valeur: montantEnSous(o.montant.brass, cat) }),
  constructeurDEscale: (o, cat) => t('codex.op.constructeurDEscale', { competence: o.value, duree: humanizeFormula(o.duration, cat), compte: Number(o.duration) }),
  rationsDEscale: (o, cat) => t('codex.op.rationsDEscale', { valeur: montantEnSous(o.montant.brass, cat) }),
  meteoDuProchainJet: (o, cat) => t('codex.op.meteoDuProchainJet', { mod: formuleSignee(o.mod, cat) }),
  evenementDu: () => t('codex.op.evenementDu'),
  etapes: (o) => t('codex.op.etapes', { n: avecSigne(o.n) }),
  vivresGates: (o, cat) => o.toutLeCru ? t('codex.op.vivresGates.tout')
    : o.count === undefined && !o.parDR ? t('codex.op.vivresGates')
      : t('codex.op.vivresGates.rations', { rations: [...(o.count === undefined ? [] : [humanizeFormula(o.count, cat)]), ...(o.parDR ? [humanizePerSL(o.parDR)] : [])].join(', ') }),
  activiteDeVoyageSupplementaire: () => t('codex.op.activiteDeVoyageSupplementaire'),
  poursuiteDeRoute: (o, cat) => t('codex.op.poursuiteDeRoute', { nombre: o.poursuivants.count, adversaire: refLabel('creatures', { id: o.poursuivants.id }, undefined, cat), skill: refLabel('skills', o.skill, undefined, cat), distance: o.parDR ? `${o.distance} (${humanizePerSL(o.parDR)})` : o.distance, rattrape: humanizeFlow(o.rattrape, [], cat) }),
  perilDuLieu: (o) => t(o.plus === undefined ? 'codex.op.perilDuLieu' : 'codex.op.perilDuLieu.plus', { plus: o.plus ?? 0, acte: libelleDeValeur(acteDeRisqueSchema, o.acte) }),
  perilDuBateau: (o, cat) => {
    const peril = o.peril ? libelleDe('riverPerils', o.peril.id, cat) : t('codex.op.perilDuBateau.ecueil');
    return o.abord ? t(`codex.op.perilDuBateau.${o.abord}`, { peril }) : t('codex.op.perilDuBateau', { peril });
  },
  cederLaCargaison: () => t('codex.op.cederLaCargaison'),
  embuscadeDeRoute: (o, cat) => t(o.surpris ? 'codex.op.embuscadeDeRoute' : 'codex.op.embuscadeDeRoute.averti', {
    bande: o.bande ? t('codex.op.embuscadeDeRoute.bande', { bande: listeEt(o.bande.map((b) => `${humanizeFormula(b.count, cat)} × ${refLabel('creatures', { id: b.id }, undefined, cat)}${b.gabarits ? t('codex.op.embuscadeDeRoute.gabarits', { gabarits: listeEt(b.gabarits.map((g) => refLabel('creatureTemplates', { id: g.id }, undefined, cat))) }) : ''}`)) }) : t('codex.op.embuscadeDeRoute.tiree'),
  }),
  jourDeRetard: (o) => o.heures === undefined ? t('codex.op.jourDeRetard') : t('codex.op.jourDeRetard.heures', { heures: o.heures }),
  montureEnFuite: (o, cat) => o.auTrait ? t('codex.op.montureEnFuite.auTrait', { trait: refLabel('traits', o.auTrait, undefined, cat) }) : t('codex.op.montureEnFuite'),
  maladieDeBete: (o, cat) => t('codex.op.maladieDeBete', { maladie: refLabel('maladies', o.disease, undefined, cat) }),
  aLaVictoireEnRoute: (o, cat) => t('codex.op.aLaVictoireEnRoute', { suite: humanizeFlow(o.flow, [], cat) }),
  testEtenduDeChacun: (o, cat) => t(o.echec ? 'codex.op.testEtenduDeChacun.limite' : 'codex.op.testEtenduDeChacun', {
    ...(o.echec ? { rounds: o.tentativesMax!, echec: o.echec.map((op) => humanizeOp(op, cat)).join(' ; ') } : {}),
    teste: testSkillLabel(o, cat) ?? t('codex.flow.unTest'), difficulte: libelleDeDifficulte(o.difficulty, coeurDeLaPartie(cat)), dr: o.drCible, maladresse: o.maladresse.map((op) => humanizeOp(op, cat)).join(' ; '),
  }),
  testEtenduEnRoute: (o, cat) => t('codex.op.testEtenduEnRoute', {
    teste: testSkillLabel(o, cat) ?? t('codex.flow.unTest'), difficulte: libelleDeDifficulte(o.difficulty, coeurDeLaPartie(cat)), dr: o.drCible,
  }) + `${t('codex.op.testEtenduEnRoute.reussite', { suite: humanizeFlow(o.reussite, [], cat) })}`
    + `${o.maladresse ? t(o.maladresse.remetAZero ? 'codex.op.testEtenduEnRoute.maladresseAZero' : 'codex.op.testEtenduEnRoute.maladresse', { maladresse: o.maladresse.ops.map((op) => humanizeOp(op, cat)).join(' ; ') + (o.maladresse.remetAZero && o.maladresse.ops.length ? ', puis ' : '') }) : ''}`,
  enfoncerEnRoute: (o, cat) => t('codex.op.enfoncerEnRoute', { porte: o.label, be: o.doorBE, b: o.doorB, suite: humanizeFlow(o.reussite, [], cat) }),
  cederUneBete: (o, cat) => t('codex.op.cederUneBete', { taille: libelleDeValeur(sizeCategorySchema, o.taille), suite: humanizeFlow(o.sinon, [], cat) }),
  montureRetrouvee: () => t('codex.op.montureRetrouvee'),
  monturePerdue: () => t('codex.op.monturePerdue'),
  testDExposition: (o, cat) => o.temperature ? t('codex.op.testDExposition.duLieu', { temperature: refLabel('weatherTemperatures', o.temperature, undefined, cat) }) : t('codex.op.testDExposition'),
  noyade: (o, cat) => t('codex.op.noyade', { etat: refLabel('etats', o.etat, undefined, cat) }),
} satisfies Partial<MotsDesOps>;
