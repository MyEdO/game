/** Les phrases des ops : les effets qui durent. */
import { SELF_REF } from '../../../../engine/flowCore';
import type { GameOp } from '../../../../data/schemas/grammaire/mecanique/typesDesOps';
import type { Catalogue } from '../../../../data/schemas/catalogue/catalogue';
import type { RefDesignee } from '../../../../data/schemas/grammaire/ref';
import { refLabel } from '../../../../data/schemas/catalogue/libelles';
import { deElide, listeEt, t } from '../../../../i18n';
import { libelleDeValeur } from '../../../../data/schemas/grammaire/meta';
import {
  attaqueAIssueSchema,
  contexteDeTestSchema,
  effetDurableSchema,
  palierDuJetSchema,
  porteeDAssautSchema,
} from '../../../../data/schemas/grammaire/valeurs/enums';
import { facesDuDe, fourchette } from '../../../../engine/tables';
import { deDeTirageDe } from '../../../../data/schemas/rangees';
import { type MotsDesOps, humanizeOp } from '../../humanize';
import {
  contreLaCible,
  dureePropre,
  echeance,
  enversLisible,
  jusquAuxPenitences,
  milieuDit,
  pendant,
  porteeDeLAttenuation,
  porteeDuPassif,
  usageDit,
} from '../portees';
import { deFormule, gainOuPerte, humanizeFormula, nombreEtParDR, nombreOuPeche } from '../nombres';
import { effetDesigne, etatsNommes, traitsNommes, porteursDe } from '../noms';
import { CHAR_LABELS, locationLabel, montantAffiche } from '../../../../engine/types';
import { humanizeFlow, humanizeFlowSentence, humanizeInversionPassive } from '../flux';
import { humanizeCondition } from '../conditions';
import { enteteDEffetDeclenche } from '../../triggerLabels';
import { effectTableDie, findEffectTableById } from '../../../../data/schemas/catalogue/effectTables';
import { formatDice } from '../../../../engine/dice';
import { avecSigne } from '../../../../lib/avecSigne';
import { difficultySchema } from '../../../../data/schemas/grammaire/valeurs/difficulte';
import { mauxTusSchema } from '../../../../data/schemas/grammaire/valeurs/enums';
import { champsRevelesSchema, jetRelanceSchema, reserveVarieeSchema, senseSchema } from '../../../../data/schemas/grammaire/mecanique/valeursDOp';
import { testDeReperageLisible } from './objets';
import { D10_AU_MOINS, formatWardSave } from '../../../../engine/traits/dispatch';
import { libelleDuCiel } from '../../../../engine/ciel';
import { rangeeChoisie } from '../../../../engine/faitsDOp';

/** Ce qu'une op `restriction` ôte à son porteur, un acte par champ. */
function actesInterdits(g: Extract<GameOp, { op: 'restriction' }>['gating'], cat: Catalogue): string[] {
  const noms = (refs: readonly RefDesignee[]) => refs.map((r) => refLabel('skills', r, undefined, cat)).join(', ');
  return [
    ...(g.action ? [t('codex.op.restriction.action')] : []),
    ...(g.movement ? [t(`codex.op.restriction.mouvement.${g.movement}`)] : []),
    ...(g.cannotDefend ? [g.cannotDefend === true ? t('codex.op.restriction.defense') : t('codex.op.restriction.defense.par', { noms: noms(g.cannotDefend) })] : []),
    ...(g.sansCouvertDeStructure ? [t('codex.op.restriction.couvert')] : []),
    ...(g.interdit ?? []).map((p) => t('codex.op.restriction.interdit', { portee: libelleDeValeur(porteeDAssautSchema, p) })),
    ...(g.skills ? [t('codex.op.restriction.competences', { noms: noms(g.skills) })] : []),
    ...(g.augmentations ? [t('codex.op.restriction.augmentations')] : []),
    ...(g.determination ? [t('codex.op.restriction.determination')] : []),
    ...(g.vol ? [t('codex.op.restriction.vol')] : []),
    ...(g.ambitions ? [t('codex.op.restriction.ambition', { noms: g.ambitions.map((id) => refLabel('sortesDAmbition', { id }, undefined, cat)).join(', ') })] : []),
    ...(g.elan ? [t('codex.op.restriction.elan')] : []),
    ...(g.gratuites ? [t('codex.op.restriction.gratuites')] : []),
    ...(g.interlocuteurs ? [t('codex.op.restriction.interlocuteurs')] : []),
    ...(g.armure ? [g.armure === 'interdite' ? t('codex.op.restriction.armure') : t('codex.op.restriction.armure.la', { lieux: g.armure.map((l) => locationLabel(l)).join(', ') })] : []),
    ...(g.desarmement ? [t('codex.op.restriction.desarmement')] : []),
  ];
}

/** Les rangées que la phrase en cours a déjà dites (`rangeeDite`), vides hors d'elle. */
const dites = new Set<string>();

/** La rangée de la table `table` que l'op joue sans dé (`rangee`) : ses ops, sinon la table qui la porte ; déjà dite dans la
 *  phrase, son seul nom. VDM 19 l.22 ; VDM 75 l.178 */
function rangeeDite(o: Extract<GameOp, { op: 'rollTable' }>, table: string, cat: Catalogue): string {
  const choisie = rangeeChoisie(o, cat);
  const cle = `${table}/${o.rangee}`;
  if (choisie?.label && dites.has(cle)) return t('codex.op.rangeeDejaNommee', { rangee: choisie.label });
  if (choisie) {
    const premiere = dites.size === 0;
    dites.add(cle);
    try {
      return choisie.ops.filter((op) => op.op !== 'leverLEffetDurable').map((op) => humanizeOp(op, cat)).join(' ; ');
    } finally {
      if (premiere) dites.clear();
    }
  }
  return t('codex.op.rangeeChoisie', { table: findEffectTableById(table, cat).label }) + (o.inverse ? t('codex.op.rangeeChoisie.inverse') : '');
}

/** Les rangées d'une table en ligne (`rollTable.entries`) : chaque bande au dé de la table, puis ses ops. */
function rangeesLisibles(o: Extract<GameOp, { op: 'rollTable'; entries: unknown }>, cat: Catalogue): string {
  const faces = facesDuDe(deDeTirageDe(o));
  return t('codex.op.jetSurTable.rangees', {
    rangees: o.entries.map((r) => `${fourchette(r.min, r.max, faces)} : ${r.ops.length ? r.ops.map((op) => humanizeOp(op, cat)).join(', ') : t('codex.op.jetSurTable.rien')}`).join(' ; '),
  });
}

export const MOTS_DE_LA_DUREE = {
  retenirLeSort: () => t('codex.op.retenirLeSort'),
  oublierLeSort: (o, cat) => o.page ? (o.spell ? t('codex.op.oublierLeSort.page.nomme', { sort: refLabel('spells', o.spell, undefined, cat) }) : t('codex.op.oublierLeSort.page')) : (o.spell ? t('codex.op.oublierLeSort.nomme', { sort: refLabel('spells', o.spell, undefined, cat) }) : t(o.auHasard ? 'codex.op.oublierLeSort.auHasard' : 'codex.op.oublierLeSort')) + (o.ecrits ? t('codex.op.oublierLeSort.ecrits') : '') + pendant(o, cat),
  grantCareerTalent: (o, cat) => t('codex.op.octroiDeTalentDeCarriere', { nom: refLabel('talents', o.talent, undefined, cat) }),
  dissiper: (o, cat) => t(o.essai ? 'codex.op.dissiper.essai' : 'codex.op.dissiper', {
    quoi: listeEt([...(o.spells ? [t(`codex.op.dissiper.${o.spells}`) + (o.domains || o.chaos ? t('codex.op.dissiper.domaines', { noms: [...(o.domains ?? []).map((id) => refLabel('domains', { id }, undefined, cat)), ...(o.chaos ? [t('codex.op.dissiper.chaos')] : [])].join(', ') }) : '')] : []), ...(o.prieres ? [t('codex.op.dissiper.prieres')] : []), ...(o.service ? [t('codex.op.dissiper.service')] : []), ...(o.spell ? [t('codex.op.dissiper.sort', { nom: refLabel('spells', o.spell, undefined, cat) })] : [])]),
  }),
  paliersDeCharge: (o) => o.mod === undefined ? t('codex.op.paliersDeCharge.aucun') : t('codex.op.paliersDeCharge', { n: o.mod }),
  avantageCompte: (o, cat) => o.attaque ? t('codex.op.avantageCompte.attaque', { n: o.amount, portee: t(`codex.op.avantageCompte.attaque.${o.attaque === 'all' ? 'tout' : o.attaque}`) }) + (o.auProchainTour ? t('codex.op.avantageCompte.auProchainTour') : '') : `${t('codex.op.avantageCompte', { n: o.amount })}${o.envers ? ',' : ''}${enversLisible(o.envers, cat)}`,
  assiseFerme: () => t('codex.op.assiseFerme'),
  sansDefense: () => t('codex.op.sans.defense'),
  conditionWard: (o, cat) => t('codex.op.protectionContreLEtat', { etats: etatsNommes(o.etats, cat) }),
  sequelleRefusee: (o, cat) => t('codex.op.sequelleRefusee', { sequelles: o.traumas.map((id) => refLabel('traumas', { id }, undefined, cat)).join(', ') }),
  caracteristiqueNulle: (o) => t('codex.op.caracteristiqueNulle', { carac: CHAR_LABELS[o.characteristic] }),
  coupsDetournes: (o) => t('codex.op.coupsDetournes', { de: locationLabel(o.de), vers: locationLabel(o.vers) }),
  localisationAbsente: (o) => t('codex.op.localisationAbsente', { lieux: o.localisations.map((l) => locationLabel(l)).join(', ') }),
  perRound: (o, cat) => t('codex.op.parRound', { ops: o.ops.map((op) => humanizeOp(op, cat)).join(' ; ') }),
  atExpiry: (o, cat) => {
    const flow = humanizeFlow(o.flow, [], cat);
    const duree = dureePropre(o, cat);
    if (o.durationRounds === 1) return t('codex.op.finDuRound', { flow });
    return duree ? t('codex.op.finDeDuree.duree', { duree, flow }) : t(o.surDissipation ? 'codex.op.finDeDuree.dissipation' : 'codex.op.finDeDuree', { flow });
  },
  manoeuvreOfferte: (o, cat) => t('codex.op.manoeuvreOfferte', { manoeuvre: refLabel('maneuvers', o.manoeuvre, undefined, cat), flow: humanizeFlow(o.flow, [], cat) }),
  fermerLeGesteOffert: () => t('codex.op.fermerLeGesteOffert'),
  gesteOffert: (o, cat) => t('codex.op.gesteOffert', {
    cout: t(`codex.op.gesteOffert.${o.cout ?? 'action'}`), cible: o.viseUnAdversaire && !o.parmi ? t('codex.op.gesteOffert.cible') : o.parmi ? t('codex.op.gesteOffert.etre.parmi', { condition: humanizeCondition(o.parmi, [], false, cat) }) : o.viseUnEtre ? t('codex.op.gesteOffert.etre') : o.viseUneFlamme ? t('codex.op.gesteOffert.flamme', { n: o.viseUneFlamme.rangeM }) + (o.viseUneFlamme.feuMaxM === undefined ? '' : t('codex.c.regarde.feuMaxM', { n: o.viseUneFlamme.feuMaxM })) : '',
    flow: humanizeFlow(o.flow, [], cat), delai: o.minutes === undefined ? '' : t('codex.op.gesteOffert.duree', { n: o.minutes })
      + (o.cumul ? t('codex.op.gesteOffert.cumul', { cible: humanizeFormula(o.cumul.drCible, cat), atteint: humanizeFlow(o.cumul.atteint, [], cat) }) : ''),
  }) + pendant(o, cat),
  effetsDeclenches: (o, cat) => t('codex.op.effetsDeclenches', { periode: o.penitences != null ? jusquAuxPenitences(o.penitences) : dureePropre(o, cat) ? t('codex.pendant', { duree: dureePropre(o, cat)! }) : t(o.sansEcheance ? 'codex.op.effetsDeclenches.dissipation' : o.jusquALaFinDuTourDuPorteur ? 'op.periode.tourPorteur' : 'codex.op.effetsDeclenches.duree'), effets: o.effects.map((e) => `${enteteDEffetDeclenche(e, cat)}, ${humanizeFlowSentence(e.flow, [], cat)}`).join(' ; ') }) + (o.degatsParRound ? t('codex.op.degatsParRound', { n: o.degatsParRound }) : '') + (o.pourLaProchaineAventure ? t('codex.op.pourLaProchaineAventure') : ''),
  aura: (o, cat) => t(o.affects === 'servants' ? 'codex.op.aura.servants' : 'codex.op.aura', {
    si: o.siEngage ? t('codex.op.aura.siEngage') : '', depuis: o.objet === undefined ? '' : t('codex.op.aura.depuisLObjet'),
    portee: o.affects === 'servants' ? '' : o.rangeM !== undefined ? t('codex.op.aura.portee', { n: humanizeFormula(o.rangeM, cat), compte: Number(o.rangeM) })
      : o.rangeChar ? t('codex.op.aura.bonus', { car: deElide(CHAR_LABELS[o.rangeChar]) }) : t(o.rayonRunique === 1 ? 'codex.op.aura.objet' : 'codex.op.aura.objetFois', { n: o.rayonRunique ?? 1 }),
    cible: o.affects === 'servants' ? '' : t(`codex.op.aura.${o.affects ?? 'tous'}`),
    parmi: o.groupes ? t('codex.op.aura.groupe', { noms: o.groupes.map((id) => refLabel('groups', { id }, undefined, cat)).join(', ') }) : '',
    lui: o.porteurCompris ? t('codex.op.aura.porteur') : '', cumul: o.sourceUnique ? t('codex.op.aura.sourceUnique') : '',
    ops: o.passive.map((op) => (op.op === 'grantReverseToken' ? humanizeInversionPassive(op, cat) : humanizeOp(op, cat))).join(' ; '),
  }) + (o.cibleVivante ? t('codex.op.aura.cibles') : '') + (o.horsDesEtats ? t('codex.op.aura.sansEtat') : ''),
  tantQue: (o, cat) => t('codex.op.tantQue', { ops: o.passive.map((op) => humanizeOp(op, cat)).join(' ; '), si: humanizeCondition(o.when, [], false, cat) }),
  rollTable: (o, cat) => o.table && o.rangee !== undefined ? rangeeDite(o, o.table.id, cat) : t('codex.op.jetSurTable', {
    table: o.table ? t('codex.op.jetSurTable.table', { table: findEffectTableById(o.table.id, cat).label }) : t('codex.op.jetSurTable.uneTable'),
    de: formatDice(o.table ? effectTableDie(o.table.id, cat) : o.die),
    negatifs: (o.mod ? ` + ${nombreOuPeche(o.mod)}` : '') + (o.drAjoute ? t(`codex.op.jetSurTable.${o.drAjoute}`) : ''),
    extra: o.extraRollsPerStep ? t('codex.op.jetSurTable.supplement', { n: o.extraRollsPerStep }) : '',
  }) + (o.table && o.diviseur ? t('codex.op.jetSurTable.diviseur', { n: o.diviseur }) : '') + (o.table && o.nonIdentifie ? t('codex.op.jetSurTable.aCacher') : '') + (o.entries ? rangeesLisibles(o, cat) : '') + (o.table && o.memoriser ? t(`codex.op.jetSurTable.${o.memoriser}`) : '')
    + (o.table && o.relance && 'auChoix' in o.relance ? t('codex.op.jetSurTable.relance.auChoix') : o.table && o.relance ? t('codex.op.jetSurTable.relance', { rangees: findEffectTableById(o.table.id, cat).entries.filter((r) => r.id !== undefined && o.relance && 'rangees' in o.relance && o.relance.rangees.includes(r.id)).map((r) => r.label ?? r.id).join(', '), mod: avecSigne('mod' in o.relance ? o.relance.mod : 0) }) : ''),
  sortOuvert: (o, cat) => t('codex.op.sortOuvert', { sort: o.spell ? refLabel('spells', o.spell, undefined, cat) : t(o.auChoix ? 'codex.op.sortOuvert.auChoix' : 'codex.op.sortOuvert.benediction') })
    + (o.mod ? t('codex.op.sortOuvert.connu', { mod: avecSigne(o.mod) }) : '') + (o.canal ? t('codex.op.sortOuvert.canal', { vent: refLabel('domains', o.canal, undefined, cat) }) : '') + (o.sansTest ? t('codex.op.sortOuvert.sansTest', { n: o.sansTest.fortune }) : '') + (o.pourLaProchaineAventure ? t('codex.op.pourLaProchaineAventure') : ''),
  effetDurable: (o, cat) => {
    const effet = effetDesigne(o, cat);
    if (o.objetVise) return t('codex.op.effetDurable.objetVise', { effet });
    if (o.objet) return t('codex.op.effetDurable.objet', { effet, objet: refLabel('trappings', o.objet, undefined, cat) }) + (o.remetEnEtat ? t('codex.op.effetDurable.remetEnEtat') : '');
    const borne = o.jusquALaFinDuProchainTour || o.penitences != null || o.durationRounds != null || o.durationMinutes != null || o.durationHours != null;
    return t(borne ? 'codex.op.effetDurable.pendant' : 'codex.op.effetDurable', { effet }) + contreLaCible(o) + echeance(o, cat)
      + (o.sansEcheance ? t('codex.sansEcheance') : '')
      + (o.finDeRencontre ? t('codex.op.effetDurable.finDeRencontre') : '')
      + (o.finDeScene ? t('codex.op.effetDurable.finDeScene') : '')
      + (o.cumul ? t('codex.op.effetDurable.cumul') : '')
      + (o.surPlace ? t('codex.op.effetDurable.surPlace') : '')
      + (o.dansLAire ? t('codex.op.dansLAire') : '')
      + (o.mutation ? t('codex.op.effetDurable.mutation', { mutation: refLabel('mutations', o.mutation, undefined, cat) }) : '')
      + (o.passive?.length ? t('codex.op.effetDurable.passif', { effets: o.passive.map((op) => humanizeOp(op, cat)).join(' ; ') }) : '')
      + (o.pourLaProchaineAventure ? t('codex.op.pourLaProchaineAventure') : '');
  },
  prolongerLEffet: (o, cat) => t('codex.op.prolongerLEffet', { objet: refLabel('trappings', o.origine, undefined, cat), n: humanizeFormula(o.heures, cat) }),
  leverLEffetDurable: (o, cat) => o.origine
    ? t('codex.op.leverLEffetDurable.objet', { objet: refLabel('trappings', o.origine, undefined, cat) })
      + (o.sauf ? t('codex.op.leverLEffetDurable.hors', { etats: o.sauf.map((e) => refLabel('etats', e, undefined, cat)).join(', ') }) : '')
    : o.spell ? t(o.unSeul ? 'codex.op.leverLEffetDurable.seul' : 'codex.op.leverLEffetDurable.sort', { sort: refLabel('spells', o.spell, undefined, cat) })
    : t(o.objetVise ? 'codex.op.leverLEffetDurable.objetVise' : 'codex.op.leverLEffetDurable', { effet: effetDesigne(o, cat) }) + contreLaCible(o),
  relanceTenue: (o, cat) => t(o.surReussiteSeulement ? 'codex.op.relanceTenue.surReussite' : 'codex.op.relanceTenue', { jets: listeEt(o.jets.map((j) => libelleDeValeur(jetRelanceSchema, j))) })
    + (o.skills ? t('codex.op.relanceTenue.competences', { noms: listeEt(o.skills.map((id) => refLabel('skills', { id }, undefined, cat))) }) : ''),
  fouleComptee: (o, cat) => !o.groupe ? t('codex.op.fouleComptee.isole')
    : t('codex.op.fouleComptee', { n: humanizeFormula(o.count ?? 0, cat), compte: Number(o.count ?? 0), groupe: refLabel('groups', o.groupe, undefined, cat) }) + (o.brutAuxImparfaites ? t('codex.op.fouleComptee.brut') : ''),
  drDeFocalisationDouble: (o, cat) => t('codex.op.drDeFocalisationDouble', { vents: listeEt(o.domains.map((id) => refLabel('domains', { id }, undefined, cat))) }),
  scheduleRespawn: (o, cat) => {
    const delai = o.delayRounds ?? o.delayDays ?? 0;
    const { blessures, foyer } = o;
    return t(o.delayRounds === undefined ? 'codex.op.reapparition' : 'codex.op.reapparition.rounds', { nom: o.creature.id === SELF_REF ? t('codex.op.reapparition.soi') : refLabel('creatures', o.creature, undefined, cat), n: humanizeFormula(delai, cat), compte: Number(delai) })
      + (blessures ? t('codex.op.reapparition.blessures', { n: humanizeFormula({ dice: blessures.de }, cat) }) : '')
      + (blessures?.desParDR ? t('codex.op.reapparition.desParDR', { n: blessures.desParDR }) : '')
      + (foyer ? t('codex.op.reapparition.foyer', { n: foyer.radiusM, etat: refLabel('etats', foyer.etat, undefined, cat) }) : '');
  },
  polymorph: (o, cat) => t('codex.op.polymorphie', {
    nom: o.creatures.map((id) => refLabel('creatures', { id }, undefined, cat)).join(' / '),
    detail: [
      [...(o.movement ? [t('codex.op.polymorphie.mouvement')] : []), ...o.remplace.map((c) => CHAR_LABELS[c])].join(', '),
      ...(o.entiere ? [t('codex.op.polymorphie.entiere')] : []),
      ...(o.sansTraits ? [t('codex.op.polymorphie.sans', { traits: traitsNommes(o.sansTraits, cat) })] : []),
      ...(o.facultatifs ? [t('codex.op.polymorphie.facultatifs', { dr: o.facultatifs.dr }) + (o.facultatifs.sansTraits ? t('codex.op.polymorphie.facultatifs.sans', { traits: traitsNommes(o.facultatifs.sansTraits, cat) }) : '')] : []),
    ].join(' ; '),
  }),
  transform: (o, cat) => (o.creature ? t('codex.op.transformation', { nom: refLabel('creatures', o.creature, undefined, cat) }) : t('codex.op.transformation.sansProfil')),
  endTransform: () => t('codex.op.finDeTransformation'),
  incomingAttackMod: (o) => [
    ...(o.amount || o.unite === 'avantage' || o.unite === 'desavantage' || !(o.bouclierSansEffet || o.localisationAuChoix) ? [t('codex.op.modificateurDAttaqueSubie', { mod: montantAffiche(o.unite === 'avantage' || o.unite === 'desavantage' ? { sens: o.unite } : o.unite === 'dr' ? { dr: o.amount } : { value: o.amount }) })] : []),
    ...(o.bouclierSansEffet ? [t(o.mode === 'all' ? 'codex.op.bouclierSansEffet' : `codex.op.bouclierSansEffet.${o.mode}`)] : []), ...(o.localisationAuChoix ? [t(o.mode === 'all' ? 'codex.op.localisationAuChoix' : `codex.op.localisationAuChoix.${o.mode}`)] : []),
  ].join(', ') + (o.incantation ? t('codex.op.modificateurDAttaqueSubie.incantation') : '') + usageDit(o) + milieuDit(o),
  incomingTestMod: (o, cat) => (o.auMoins ? t('codex.op.modificateurDeTestSubi.auMoins', {
    difficulte: libelleDeValeur(difficultySchema, o.auMoins), noms: (o.skills ?? []).map((s) => refLabel('skills', s, undefined, cat)).join(', '),
    sens: o.sense ? ` ${t('codex.op.modificateurDeTestSubi.sens', { sens: libelleDeValeur(senseSchema, o.sense) })}` : '',
  }) : t(o.skills ? 'codex.op.modificateurDeTestSubi' : 'codex.op.modificateurDeTestSubi.tous', {
    mod: montantAffiche(o.unite === 'dr' ? { dr: o.amount ?? 0 } : { value: o.amount ?? 0 }), noms: (o.skills ?? []).map((s) => refLabel('skills', s, undefined, cat)).join(', '),
    contexte: o.contexte ? ` ${libelleDeValeur(contexteDeTestSchema, o.contexte)}` : '',
  })) + milieuDit(o),
  bonusMod: (o, cat) => {
    const { perte, n } = gainOuPerte(o.amount, cat);
    return t(perte ? 'codex.op.bonusMod.perd' : 'codex.op.bonusMod', { n, car: deElide(CHAR_LABELS[o.characteristic]) });
  },
  mitigateIncoming: (o, cat) => {
    const contre = porteeDeLAttenuation('contre' in o ? o.contre : undefined, cat);
    return o.mode === 'degats' ? `${t(typeof o.amount === 'number' && o.amount < 0 ? 'codex.op.attenuationSubie.degatsEnPlus' : 'codex.op.attenuationSubie.degats', { quantite: deFormule(typeof o.amount === 'number' ? Math.abs(o.amount) : o.amount, cat), contre: o.surLeBonusDEndurance ? contre + t('codex.op.attenuationSubie.parLEndurance') : contre || t('codex.op.attenuationSubie.touteAttaque') })}${o.test ? t('codex.op.percer.test', { test: testDeReperageLisible(o.test, cat) }) : ''}${o.coupNulSansBlessure ? t('codex.op.attenuationSubie.coupSansDegats') : ''}${o.renvoi ? t('codex.op.attenuationSubie.renvoi') : ''}`
      : o.mode === 'blessures' ? t('codex.op.attenuationSubie.blessures', { de: formatDice(o.dice) })
      : o.mode === 'plafond' ? t('codex.op.attenuationSubie.plafond', { n: o.blessures })
      : o.mode === 'diviser' ? t('codex.op.attenuationSubie.creature', { n: o.par, nom: refLabel('groups', { id: o.groupe.id }, undefined, cat) })
      : o.mode === 'sauvegarde' ? t('codex.op.attenuationSubie.sauvegarde', { trait: formatWardSave({ ...D10_AU_MOINS, source: { kind: 'trait', id: o.trait.id }, indice: o.trait.value === undefined ? '?' : humanizeFormula(o.trait.value, cat) }, cat), contre })
      : t(o.mode === 'drSeul' || o.mode === 'sansDR' || o.mode === 'sansPlancher' ? `codex.op.attenuationSubie.${o.mode}` : 'codex.op.attenuationSubie', { contre });
  },
  immunitePsy: (o, cat) => t('codex.op.immunitePsy', { noms: o.psychTypes.map((id) => refLabel('psychologies', { id }, undefined, cat)).join(', ') }) + (o.groupe ? t('codex.op.immunitePsy.groupe', { groupe: refLabel('groups', o.groupe, undefined, cat) }) : ''),
  porteeDeVoix: (o, cat) => t(o.facteur < 1 ? 'codex.op.porteeDeVoix.basse' : 'codex.op.porteeDeVoix', { n: o.facteur < 1 ? Math.round(o.facteur * 100) : o.facteur })
    + (o.dansLeBruit ? t('codex.op.porteeDeVoix.dansLeBruit', { difficulte: libelleDeValeur(difficultySchema, o.dansLeBruit.difficulty), nom: refLabel('skills', o.dansLeBruit.skill, undefined, cat) }) : ''),
  defenseParCaracteristique: (o, cat) => t('codex.op.defenseParCaracteristique', { car: CHAR_LABELS[o.characteristic], contre: o.contre.map((c) => refLabel('creatures', c, undefined, cat)).join(', ') })
    + (o.etat ? t('codex.op.defenseParCaracteristique.critique', { etat: refLabel('etats', o.etat, undefined, cat) }) : ''),
  amplifieLesLumieres: (o) => t('codex.op.amplifieLesLumieres', { rayon: o.radiusM, plus: o.plusM }) + (o.radiusEnLumiereM === undefined ? '' : t('codex.op.amplifieLesLumieres.enLumiere', { rayon: o.radiusEnLumiereM })),
  porteeDuLien: (o, cat) => t('codex.op.porteeDuLien', { n: humanizeFormula(o.metres, cat), compte: Number(o.metres) }),
  peurInspiree: (o, cat) => t('codex.op.peurInspiree', { n: o.indice, creatures: ([...(o.creatures ?? []).map((id) => refLabel('creatures', { id }, undefined, cat)), ...(o.groupes ?? []).map((id) => refLabel('groups', { id }, undefined, cat))].join(', ') || t('codex.op.peurInspiree.tous')) + (o.saufTalent ? t('codex.op.peurInspiree.sauf', { talent: refLabel('talents', o.saufTalent, undefined, cat) }) : '') + (o.malgreLImmunite ? t('codex.op.peurInspiree.malgreLImmunite') : '') }),
  inapercu: (o, cat) => t(`codex.op.inapercu.${o.forme}`) + (o.groupes ? t('codex.op.inapercu.groupes', { noms: o.groupes.map((g) => refLabel('groups', { id: g }, undefined, cat)).join(', ') }) : '')
    + (o.saufGroupes || o.saufTraits ? t('codex.op.inapercu.sauf', { noms: porteursDe(o.saufGroupes, o.saufTraits, cat) }) : '') + (o.reperage ? t('codex.op.inapercu.reperage', { test: testDeReperageLisible(o.reperage, cat) }) : '')
    + (o.embusqueSaufTalent ? t('codex.op.inapercu.embuscade', { talent: refLabel('talents', o.embusqueSaufTalent, undefined, cat) }) : '') + pendant(o, cat),
  regardDepuis: (o, cat) => (o.corps === 'alentour' ? t('codex.op.regardDepuis.alentour', { metres: o.metres ?? 0 }) : t(`codex.op.regardDepuis.${o.corps}`)) + (o.exclusif ? t('codex.op.regardDepuis.exclusif') : '') + (o.viser ? t('codex.op.regardDepuis.viser') : '') + pendant(o, cat),
  sensDeLaMagie: (o, cat) => t('codex.op.sensDeLaMagie', { champs: libelleDeValeur(champsRevelesSchema, o.champs[0]), test: testDeReperageLisible(o.test, cat) })
    + (o.seuil ? t('codex.op.sensDeLaMagie.seuil', { n: o.seuil, champs: o.champs.slice(1).map((c) => libelleDeValeur(champsRevelesSchema, c)).join(', ') }) : '')
    + (o.ventsDeMagie ? t('codex.op.sensDeLaMagie.vents', { vents: o.ventsDeMagie.map((id) => refLabel('domains', { id }, undefined, cat)).join(', ') }) : ''),
  percer: (o, cat) => t('codex.op.percer', { quoi: o.quoi.map((q) => t(`codex.op.percer.${q}`)).join(', ') })
    + (o.groupes || o.traits ? t('codex.op.percer.groupes', { noms: porteursDe(o.groupes, o.traits, cat) }) : '')
    + (o.test ? t('codex.op.percer.test', { test: testDeReperageLisible(o.test, cat) }) : ''),
  tempsSuspendu: () => t('codex.op.tempsSuspendu'),
  revele: () => t('codex.op.revele'),
  vent: (o, cat) => [
    ...(o.force ? [t('codex.op.vent.force', { force: libelleDuCiel({ vent: o.force.id }, cat) })] : []),
    ...(o.cran ? [t('codex.op.vent.cran', { n: avecSigne(o.cran) })] : []),
    ...(o.favorable ? [t('codex.op.vent.favorable')] : []),
  ].join(', '),
  offTerrainMod: (o) => t('codex.op.malusHorsTerrain') + (o.etendueMinM === undefined ? '' : t('codex.op.malusHorsTerrain.etendue', { n: o.etendueMinM })),
  etatTenace: (o, cat) => o.test ? t('codex.op.etatTenace.test', { etat: refLabel('etats', o.etat, undefined, cat), test: testDeReperageLisible(o.test, cat) }) : t(o.verrou ? 'codex.op.etatRetraitInterdit' : o.jusquAuJourDeRepos ? 'codex.op.etatTenace.jusquAuJourDeRepos' : 'codex.op.etatTenace', { etat: refLabel('etats', o.etat, undefined, cat) }),
  issueDuTest: (o, cat) => [
    ...(o.plancher === undefined ? [] : [t('codex.op.issueDuTest.plancher', { n: o.plancher })]),
    ...(o.reussite ? [t('codex.op.issueDuTest.reussite', { palier: libelleDeValeur(palierDuJetSchema, o.reussite) })] : []),
    ...(o.echec ? [t(o.rate ? 'codex.op.issueDuTest.rate' : 'codex.op.issueDuTest.echec', { palier: libelleDeValeur(palierDuJetSchema, o.echec) })] : []),
  ].join(', ') + porteeDuPassif(o, o.attaque ? [t('codex.op.issueDuTest.attaque', { portee: libelleDeValeur(attaqueAIssueSchema, o.attaque) })] : [], cat)
    + (o.relanceDeChance ? t('codex.op.issueDuTest.relanceDeChance') : '')
    + (o.diseases ? t('codex.op.modificateurDeTest.contre', { traits: o.diseases.map((id) => refLabel('maladies', { id }, undefined, cat)).join(', ') }) : '') + (o.saufContexte ? t('codex.op.modificateurDeTest.exclusion', { contexte: libelleDeValeur(contexteDeTestSchema, o.saufContexte) }) : '') + echeance(o, cat) + usageDit(o),
  deuxJets: (o, cat) => t('codex.op.deuxJets') + porteeDuPassif(o, [], cat),
  severiteSubie: (o) => t(o.coupCritique ? 'codex.op.severiteSubie.coupCritique' : 'codex.op.severiteSubie', { mod: avecSigne(o.amount) }),
  psychDevient: (o, cat) => t('codex.op.psyDevient', { de: refLabel('psychologies', o.de, undefined, cat), vers: refLabel('psychologies', o.vers, undefined, cat) }),
  retraitDiffere: (o, cat) => t('codex.op.retraitDiffere', { etat: refLabel('etats', o.etat, undefined, cat) }),
  gainMultiplie: (o, cat) => o.blessuresDe ? t('codex.op.gainMultiplie.blessures', { etat: refLabel('etats', o.blessuresDe, undefined, cat), facteur: o.facteur }) : o.etat ? t('codex.op.gainMultiplie', { etat: refLabel('etats', o.etat, undefined, cat), facteur: o.facteur }) : o.exposition ? t(`codex.op.gainMultiplie.exposition.${o.exposition}`, { facteur: o.facteur }) : t('codex.op.gainMultiplie.soin', { facteur: o.facteur }),
  fuiteSansRiposte: () => t('codex.op.fuiteSansRiposte'),
  relanceImposee: (o) => o.jusqua === undefined ? t('codex.op.relanceImposee') : t('codex.op.relanceImposee.jusqua', { n: String(o.jusqua).padStart(2, '0') }),
  reserveDeChance: () => t('codex.op.reserveDeChance'),
  jaugeSurete: (o, cat) => t('codex.op.jaugeSurete', { jauge: refLabel('jauges', o.jauge, undefined, cat), max: avecSigne(o.amount) }),
  reserveFermee: (o) => t('codex.op.reserveFermee', { reserve: libelleDeValeur(reserveVarieeSchema, o.reserve) }),
  restriction: (o, cat) => t('codex.op.restriction', { actes: actesInterdits(o.gating, cat).join(', ') })
    + (o.sauf ? t('codex.op.restriction.sauf', { noms: porteursDe(o.sauf.groupes, o.sauf.traits, cat) + (o.sauf.invisible ? t('codex.op.restriction.sauf.invisible') : '') }) : ''),
  tourImpose: (o, cat) => (o.geste === 'attaquer' ? t(`codex.op.tourImpose.attaquer.${o.acharne ? 'toujours' : o.proiesDAbord ? 'cibles' : o.parmi}`) : o.geste === 'rejoindre' ? t(`codex.op.tourImpose.rejoindre.${o.who}`) : t(o.geste === 'errer' && o.sansSorcier ? 'codex.op.tourImpose.errer.sansMaitre' : `codex.op.tourImpose.${o.geste}`)) + ('durationRounds' in o ? pendant(o, cat) : ''),
  inattaquable: (o, cat) => [o.groupes ? t('codex.op.inattaquable', { noms: listeEt(o.groupes.map((id) => refLabel('groups', { id }, undefined, cat))) }) : t('codex.op.inattaquable.tous'),
    ...(['sansEsprit', 'saufRiposte', 'siAutreCible'] as const).flatMap((cle) => (o[cle] ? [t(`codex.op.inattaquable.${cle}`)] : []))].join(''),
  ignorerLesRegles: (o, cat) => t('codex.op.ignorerLesRegles', { noms: listeEt(o.regles.map((id) => refLabel('regles', { id }, undefined, cat))) }),
  taireLesMaux: (o) => t('codex.op.taireLesMaux', { noms: listeEt(o.maux.map((m) => libelleDeValeur(mauxTusSchema, m))) }),
  detourneDeLAuteur: (o, cat) => {
    const interdit = o.manoeuvre ? t(o.finDeRencontre ? 'codex.op.detourneDeLAuteur.manoeuvre.rencontre' : 'codex.op.detourneDeLAuteur.manoeuvre', { manoeuvre: refLabel('maneuvers', o.manoeuvre, undefined, cat) }) : t(o.jusquALaChute ? 'codex.op.detourneDeLAuteur.jusquALaChute' : o.connu ? 'codex.op.detourneDeLAuteur.connu' : 'codex.op.detourneDeLAuteur');
    const averti = o.avertit ? t('codex.op.detourneDeLAuteur.avertit', { fait: interdit }) : interdit;
    const fait = o.permises === undefined ? averti : t('codex.op.detourneDeLAuteur.attaques', { fait: averti, n: humanizeFormula(o.permises, cat) });
    return o.effet ? t('codex.op.detourneDeLAuteur.effet', { fait, effet: libelleDeValeur(effetDurableSchema, o.effet) }) : fait;
  },
  suspendreLObjet: (o, cat) => o.origine ? t('codex.op.suspensionDeLObjet', { objet: refLabel('trappings', o.origine, undefined, cat) })
    : o.armure ? t('codex.op.suspensionDeLObjet.armure') : o.enMain ? t('codex.op.suspensionDeLObjet.enMain')
    : o.effetsDurables ? t('codex.op.suspensionDeLObjet.effacer', { quoi: o.effetsDurables.map((id) => libelleDeValeur(effetDurableSchema, id)).join(', ') })
    : o.sequels ? t('codex.op.suspensionDeLObjet.effacer', { quoi: o.sequels.map((id) => refLabel('traumas', { id }, undefined, cat)).join(', ') }) : o.spell ? t('codex.op.suspensionDeLObjet.sort', { sort: refLabel('spells', o.spell, undefined, cat) }) : o.qualities ? t('codex.op.suspensionDeLObjet.qualites', { qualites: o.qualities.map((id) => refLabel('qualities', { id }, undefined, cat)).join(', ') }) : t(o.auChoix ? 'codex.op.suspensionDeLObjet.auChoix' : 'codex.op.suspensionDeLObjet.magiques'),
  visionLointaine: (o) => t('codex.op.visionLointaine', { n: o.rangeM }),
  traverserLesObstacles: () => t('codex.op.traverserLesObstacles'),
  testInterdit: (o, cat) => t('codex.op.testInterdit', { nom: refLabel('skills', o.skill, undefined, cat) }) + echeance(o, cat),
  visionNocturne: (o) => o.facteur === undefined ? t('codex.op.visionNocturne', { portee: o.rangeM ?? 0, extension: o.extensionM ?? 0 }) : t('codex.op.visionNocturne.facteur', { facteur: o.facteur }),
  narrative: (o, cat) => o.count === undefined && !o.parDR ? o.texte : t('codex.op.nombreNarratif', {
    text: o.texte,
    n: `${nombreEtParDR(o.count, o.parDR, cat)}${o.max === undefined ? '' : t('codex.op.modificateurDeTrait.max', { max: humanizeFormula(o.max, cat) })}`,
  }),
} satisfies Partial<MotsDesOps>;
