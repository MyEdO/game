/** Les phrases des ops : les Tests. */
import { effetDeContrecoup, humanizeFlow, sujetInverse } from '../flux';
import { deElide, listeEt, t } from '../../../../i18n';
import { refLabel, specLabel } from '../../../../data/schemas/catalogue/libelles';
import { libelleDeValeur } from '../../../../data/schemas/grammaire/meta';
import { contexteDeTestSchema, porteeDAssautSchema } from '../../../../data/schemas/grammaire/valeurs/enums';
import { stateItal } from '../noms';
import { contreLaCible, echeance, pendant, usageDit } from '../portees';
import { deFormule, estDebit, formuleSignee, gainOuPerte, humanizeFormula, humanizePerSL, metresParDR } from '../nombres';
import { avecSigne } from '../../../../lib/avecSigne';
import { D10_AU_MOINS, formatWardSave } from '../../../../engine/traits/dispatch';
import { CHAR_LABELS, libelleDeDifficulte, montantAffiche } from '../../../../engine/types';
import { coeurDeLaPartie } from '../../../../data/schemas/catalogue/catalogue';
import { difficultySchema } from '../../../../data/schemas/grammaire/valeurs/difficulte';
import { designeLArgument } from '../../../../engine/conditionsDuFlux';
import { senseSchema } from '../../../../data/schemas/grammaire/mecanique/valeursDOp';
import { humanizeCondition } from '../conditions';
import type { MotsDesOps } from '../../humanize';

export const MOTS_DES_TESTS = {
  castPenalty: (o, cat) => effetDeContrecoup(o, cat) + (o.spell ? t(o.spell === 'ouvert' ? 'codex.op.malusDIncantation.ouvert' : 'codex.op.malusDIncantation.dissipe') : '') + (o.spells ? t('codex.op.malusDIncantation.sorts', { noms: o.spells.map((s) => refLabel('spells', { id: s }, undefined, cat)).join(', ') }) : '') + (o.domain ? t('codex.op.malusDIncantation.domaine', { domaine: refLabel('domains', { id: o.domain.id }, undefined, cat) }) : '') + (o.pourLaProchaineAventure ? t('codex.op.pourLaProchaineAventure') : ''),
  grantReverseToken: (o, cat) => {
    const quoi = o.movementOnly ? t('op.sensDeTest.deplacement') : o.activite ? t('op.sensDeTest.activite', { activite: refLabel('activities', o.activite, undefined, cat) })
      : sujetInverse(o, cat) ?? t(o.contexte ? 'codex.op.jetonDInversion.tout' : 'codex.op.jetonDInversion.cible');
    const sort = o.spell ? t('codex.op.jetonDInversion.sort', { sort: refLabel('spells', o.spell, undefined, cat) }) : o.deLaBenediction ? t('codex.op.jetonDInversion.benediction') : '';
    const contexte = `${o.contexte ? ` ${libelleDeValeur(contexteDeTestSchema, o.contexte)}` : ''}${sort}${contreLaCible(o)}`;
    if (o.sens) {
      return t(o.sens === 'avantage' ? 'codex.op.avantageDeTest' : 'codex.op.desavantageDeTest', {
        quoi, contexte, fois: t(o.illimite ? 'op.inversionIllimitee' : 'op.inversionUneFois'),
        periode: o.jusquALaFinDuTourDuPorteur ? t('op.periode.tourPorteur') : o.durationRounds != null ? pendant(o, cat).trim()
          : t(o.entreDeuxAventures ? 'op.periode.intermede' : 'op.periode.aventure'),
      });
    }
    const prix = o.coutEnChance === undefined ? '' : t('codex.op.jetonDInversion.chance', { n: o.coutEnChance });
    if (o.durationHours !== undefined || o.durationRounds !== undefined) return t(o.illimite ? 'codex.op.jetonDInversion.pendant.illimite' : 'codex.op.jetonDInversion.pendant', { quoi, contexte, duree: pendant(o, cat) }) + prix;
    if (o.comptePour !== undefined) return t('codex.op.deCompte', { de: String(o.comptePour).padStart(2, '0'), quoi, contexte }) + pendant(o, cat);
    return t(o.illimite ? 'codex.op.jetonDInversion.illimite' : 'codex.op.jetonDInversion', { quoi, contexte }) + prix + (o.cessible ? t('codex.op.jetonDInversion.cessible') : '');
  },
  freeReroll: (o, cat) => o.tables ? t(o.enVoyage ? 'codex.op.relanceGratuite.tables.enVoyage' : 'codex.op.relanceGratuite.tables', { noms: o.tables.map((id) => refLabel('effectTables', { id }, undefined, cat)).join(', ') }) + (o.count === undefined ? '' : t(typeof o.count === 'number' ? 'codex.op.relanceGratuite.nombre' : 'codex.op.relanceGratuite.quantite', { n: humanizeFormula(o.count, cat) })) : o.contreLui ? t('codex.op.relanceGratuite.contreLui') : (o.skills
    ? t(o.surEchecSeulement ? 'codex.op.relanceGratuite.surEchec.competence' : 'codex.op.relanceGratuite.competence', { noms: o.skills.map((id) => refLabel('skills', { id }, undefined, cat)).join(', ') })
    : t(o.surEchecSeulement ? 'codex.op.relanceGratuite.surEchec' : 'codex.op.relanceGratuite'))
    + (o.domains ? t('codex.op.relanceGratuite.domaines', { domaines: listeEt(o.domains.map((id) => refLabel('domains', { id }, undefined, cat))) }) : '')
    + (o.max === undefined ? '' : t('codex.op.relanceGratuite.max', { max: deFormule(o.max, cat) }))
    + (o.aPorteeDeBras ? t('codex.op.relanceGratuite.aPorteeDeBras') : '')
    + (o.psychTypes ? t('codex.op.relanceGratuite.contre', { psychologies: o.psychTypes.map((id) => refLabel('psychologies', { id }, undefined, cat)).join(', ') }) : '')
    + (o.enVoyage ? t('codex.op.relanceGratuite.enVoyage') : '') + (o.count === undefined ? '' : t(typeof o.count === 'number' ? 'codex.op.relanceGratuite.nombre' : 'codex.op.relanceGratuite.quantite', { n: humanizeFormula(o.count, cat) }))
    + (o.attaque ? t('codex.op.relanceGratuite.attaque') : '') + (o.cadence ? t(o.cadence === 'round' ? 'codex.op.relanceGratuite.round' : 'codex.op.relanceGratuite.illimite') : '')
    + (o.cout ? t('codex.op.relanceGratuite.cout', { flow: humanizeFlow(o.cout, [], cat) }) : '')
    + (o.pourLaProchaineAventure ? t('codex.op.pourLaProchaineAventure') : ''),
  // LDB 43 l.145
  castWard: (o, cat) => o.spells
    ? t('codex.op.protectionContreLesSorts.nommes', { mod: avecSigne(o.mod), sorts: listeEt(o.spells.map((id) => refLabel('spells', { id }, undefined, cat))) })
    : t('codex.op.protectionContreLesSorts', { mod: avecSigne(o.mod), rayon: deFormule(o.radiusM, cat), parDR: metresParDR(o.parDR, cat) }),
  arrowWard: (o, cat) => o.saufGroupes ? t('codex.op.protectionContreLesTirs', { noms: o.saufGroupes.map((id) => refLabel('weaponGroups', { id }, undefined, cat)).join(', ') }) : t('codex.op.protectionContreLesFleches'),
  domeWard: (o, cat) => t('codex.op.domeProtecteur', { trait: formatWardSave({ ...D10_AU_MOINS, source: { kind: 'trait', id: o.trait.id }, indice: o.trait.value === undefined ? '?' : humanizeFormula(o.trait.value, cat) }, cat) }),
  attackWardFM: (o, cat) => {
    const difficulte = libelleDeDifficulte(o.difficulty, coeurDeLaPartie(cat));
    const test = o.skill ? refLabel('skills', o.skill, undefined, cat) : CHAR_LABELS['force-mentale'];
    return o.trait ? t('codex.op.protectionParFM.trait', { test, difficulte, trait: refLabel('traits', o.trait, undefined, cat) }) : t('codex.op.protectionParFM', { test, difficulte });
  },
  testMod: (o, cat) => {
    const perte = estDebit(o.amount);
    if (o.duBras) return t('codex.op.modificateurDeTest.bras', { mod: formuleSignee(o.amount, cat) });
    if (o.unite === 'cran') {
      const { n } = gainOuPerte(o.amount, cat);
      const noms = o.skills?.map((s) => refLabel('skills', s, undefined, cat)).join(t('codex.ou'));
      return t(perte ? 'codex.op.modificateurDeTest.crans.subit' : 'codex.op.modificateurDeTest.crans.gagne', { n, compte: Number(o.amount), tests: noms ? t('codex.op.modificateurDeTest.crans.tests', { noms }) : '' })
        + (o.jusqua ? t('codex.op.modificateurDeTest.crans.jusqua', { difficulte: libelleDeValeur(difficultySchema, o.jusqua) }) : '');
    }
    const main = o.weaponHand ? t(`codex.op.modificateurDeTest.main.${o.weaponHand}`) : '';
    const mod = o.unite === 'desavantage' ? montantAffiche({ sens: o.unite }) : o.unite === 'dr' ? t('difficulty.montantDR', { mod: formuleSignee(o.amount, cat) }) : formuleSignee(o.amount, cat);
    const phrase = o.characteristic
      ? t(perte ? 'codex.op.modificateurDeTest.car.subit' : 'codex.op.modificateurDeTest.car.gagne', { mod, car: deElide(CHAR_LABELS[o.characteristic]), main })
      : t(perte ? 'codex.op.modificateurDeTest.subit' : 'codex.op.modificateurDeTest.gagne', { mod, main });
    const deLaCompetence = (r: NonNullable<typeof o.skills>[number]) => deElide(designeLArgument(r) ? t('codex.op.modificateurDeTest.competenceChoisie') : refLabel('skills', r, undefined, cat));
    const vises = [
      ...(o.skills ? [` ${o.skills.map(deLaCompetence).join(t('codex.ou'))}`] : []),
      ...(o.movementOnly ? [t('codex.op.modificateurDeTest.mouvement')] : []),
      ...(o.attaque ? [t('codex.op.modificateurDeTest.attaque', { portee: libelleDeValeur(porteeDAssautSchema, o.attaque) })] : []),
      ...(o.sense ? [t('codex.op.modificateurDeTest.perception', { sens: libelleDeValeur(senseSchema, o.sense) })] : []),
      ...(o.diseases ? [t('codex.op.modificateurDeTest.contre', { traits: o.diseases.map((id) => refLabel('maladies', { id }, undefined, cat)).join(t('codex.ou')) })] : []),
      ...(o.exceptSkills ? [t('codex.op.modificateurDeTest.hors', { competences: o.exceptSkills.map(deLaCompetence).join(t('codex.ou')) })] : []),
    ].join('');
    const terrain = !o.terrain ? '' : 'id' in o.terrain ? t('codex.op.modificateurDeTest.terrain', { terrain: refLabel('terrainsDElection', o.terrain, undefined, cat) }) : t('codex.op.modificateurDeTest.terrainDuTrait');
    const contre = [...(o.psychTypes ?? []).map((id) => refLabel('psychologies', { id }, undefined, cat)), ...(o.groupes ?? []).map((id) => refLabel('groups', { id }, undefined, cat)), ...(o.groupesAdverses ? [t('codex.op.modificateurDeTest.adversaires')] : [])];
    const domaines = o.domains ? t('codex.op.modificateurDeTest.domaine', { noms: o.domains.map((id) => (designeLArgument({ id }) ? t('codex.op.modificateurDeTest.domaineChoisi') : refLabel('domains', { id }, undefined, cat))).join(t('codex.ou')) }) : '';
    const contexte = o.saufContexte ? t('codex.op.modificateurDeTest.exclusion', { contexte: libelleDeValeur(contexteDeTestSchema, o.saufContexte) })
      : o.contexte && !o.psychTypes ? ` ${libelleDeValeur(contexteDeTestSchema, o.contexte)}${domaines}${o.siVise ? t('codex.op.modificateurDeTest.siVise') : ''}` : '';
    return `${phrase}${vises}${contexte}${terrain}${contre.length ? t('codex.op.modificateurDeTest.contre', { traits: contre.join(t('codex.ou')) }) : ''}${o.menace ? t('codex.op.modificateurDeTest.menace', { menace: specLabel('talents', 'resistance', o.menace, cat) }) : ''}${o.when ? t('codex.op.modificateurDeTest.condition', { condition: humanizeCondition(o.when, [], false, cat) }) : ''}${o.parDR ? ` (${humanizePerSL(o.parDR)})` : ''}${o.surReussite ? t('codex.op.surReussite') : ''}${usageDit(o)}${echeance(o, cat)}${o.pourLaProchaineAventure ? t('codex.op.pourLaProchaineAventure') : ''}`;
  },
  weatherWard: (o) => t(o.tenue ? 'codex.op.protectionContreLaMeteo.tenue' : o.volet ? `codex.op.protectionContreLaMeteo.${o.volet}` : 'codex.op.protectionContreLaMeteo'),
  rollThreshold: (o) => t('codex.op.seuilDeJet', { faces: o.sides }),
  maladresseIgnoree: (o) => t('codex.op.maladresseIgnoree') + (o.pourLaProchaineAventure ? t('codex.op.pourLaProchaineAventure') : ''),
  localisationVisee: () => t('codex.op.localisationVisee'),
  reussiteDOffice: (o, cat) => {
    const nommees = (ids: readonly string[]) => ids.map((id) => refLabel('skills', { id }, undefined, cat)).join(', ');
    if (o.prochainTest) return t('codex.op.reussiteDOffice.prochain', { competences: nommees(o.skills ?? []), dr: humanizeFormula(o.prochainTest.dr, cat) })
      + (o.prochainTest.sauf ? t('codex.op.reussiteDOffice.sauf', { competences: o.prochainTest.sauf.map((s) => refLabel('skills', s, undefined, cat)).join(', ') }) : '')
      + (o.prochainTest.ouContexte ? t('codex.op.reussiteDOffice.ouContexte', { contexte: libelleDeValeur(contexteDeTestSchema, o.prochainTest.ouContexte) }) : '');
    return (o.skills ? t('codex.op.reussiteDOffice', { competences: nommees(o.skills) }) : t('codex.op.reussiteDOffice.tout'))
      + (o.contre ? t('codex.op.reussiteDOffice.contre', { competences: nommees(o.contre) }) : '')
      + (o.menaces ? t('codex.op.reussiteDOffice.menaces', { menaces: o.menaces.map((id) => refLabel('talents', { id: 'resistance', spec: id }, undefined, cat)).join(', ') }) : '')
      + (o.when ? t('codex.op.modificateurDeTest.condition', { condition: humanizeCondition(o.when, [], false, cat) }) : '');
  },
  handGate: (o, cat) => t('codex.op.mainRequise', { etat: stateItal(o.tantQue.id, cat) }),
  senseLoss: (o) => t('codex.op.perd', { quoi: !o.entier && (o.sense === 'vue' || o.sense === 'ouie') ? t(`codex.sens.${o.sense}`) : libelleDeValeur(senseSchema, o.sense) }),
} satisfies Partial<MotsDesOps>;
