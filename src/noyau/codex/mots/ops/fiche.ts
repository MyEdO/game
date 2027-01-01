/** Les phrases des ops : la fiche du personnage. */
import { deElide, listeEt, t } from '../../../../i18n';
import { estDebit, formuleSignee, gainOuPerte, humanizeFormula, humanizePerSL, nombreOuPeche, palierDuScore, plural, quantiteParDRDite } from '../nombres';
import { CHAR_LABELS } from '../../../../engine/types';
import { auDebutDeLAventure, pendant, plafond, plancher } from '../portees';
import { libelleDeValeur } from '../../../../data/schemas/grammaire/meta';
import { reserveVarieeSchema } from '../../../../data/schemas/grammaire/mecanique/valeursDOp';
import { libelleDuStatut } from '../../../../engine/money';
import { groupesLabel, refLabel, testSkillLabel } from '../../../../data/schemas/catalogue/libelles';
import { libelleDuFacteur, ouLesLibelles, traitOctroyeLisible } from '../noms';
import { traitLisible } from '../../../../engine/traits/dispatch';
import { garanti } from '../../../../lib/garanti';
import { contexteDeTestSchema } from '../../../../data/schemas/grammaire/valeurs/enums';
import { acquisDesigne, libelleDAcquis } from '../../../../engine/acquisPerdus';
import { type MotsDesOps, humanizeOp } from '../../humanize';
import { avecSigne } from '../../../../lib/avecSigne';
import { formatDice, formatEffetSigne } from '../../../../engine/dice';

export const MOTS_DE_LA_FICHE = {
  charMod: ({ mod, plus = 0, ...o }, cat) => `${[t(estDebit(mod || plus) ? 'codex.op.modificateur.subitEn' : 'codex.op.modificateur.gagneEn', { mod: formuleSignee(mod || plus, cat), nom: CHAR_LABELS[o.characteristic] }), plancher(o), plafond(o)].filter(Boolean).join(', ')}${pendant(o, cat)}${o.pourLaProchaineAventure ? t('codex.op.pourLaProchaineAventure') : ''}`,
  gainResource: (o) => `${t(o.amount >= 0 ? 'codex.op.gainDeRessource.gagne' : 'codex.op.gainDeRessource.perd', { n: Math.abs(o.amount), s: plural(o.amount, '', 's'), res: libelleDeValeur(reserveVarieeSchema, o.resource) })}${o.temporary ? t('codex.op.gainDeRessource.temporaire') : o.jusquAuDebutDuProchainTour ? t('codex.op.gainDeRessource.auProchainTour') : o.finDeRencontre ? t('codex.op.gainDeRessource.finDeRencontre') : ''}` + auDebutDeLAventure(o),
  statusMod: (o, cat) => {
    const duree = o.durationDays == null && o.pourLaProchaineAventure ? t('codex.op.pourLaProchaineAventure') : pendant(o, cat);
    if (o.aComposer) return t('codex.op.statut.auChoix', { n: [o.amount !== 0 && humanizeFormula(o.amount, cat), o.parDR && humanizePerSL(o.parDR)].filter(Boolean).join(', '), duree });
    const points = typeof o.amount === 'number' && o.amount < 0 ? t('codex.op.statut.perd', { n: -o.amount, duree }) : t('codex.op.statut.gagne', { n: formuleSignee(o.amount, cat), duree });
    const plancher = o.plancher && t('codex.op.statut.plancher', { statut: libelleDuStatut(o.plancher), duree });
    const fait = !plancher ? points : o.amount === 0 ? plancher : `${points}, ${plancher}`;
    return fait + (o.groupes ? t('codex.op.statut.devant', { groupes: groupesLabel(o.groupes, cat) }) : '');
  },
  grantTrait: (o, cat) => t(o.sAjoute ? 'codex.op.octroiDeTrait.plus' : 'codex.op.octroiDeTrait', { trait: traitOctroyeLisible(o, humanizeFormula, cat), duree: o.pourLaProchaineAventure ? t('codex.op.pourLaProchaineAventure') : pendant(o, cat) }) + (o.remplace ? t('codex.op.octroiDeTrait.remplacer') : ''),
  indiceMod: (o, cat) => t('codex.op.modificateurDeTrait', { trait: refLabel('traits', o.trait, undefined, cat), n: formuleSignee(o.amount, cat), max: (o.max === undefined ? '' : t('codex.op.modificateurDeTrait.max', { max: o.max })) + (o.min === undefined ? '' : t('codex.op.modificateurDeTrait.min', { min: o.min })), duree: pendant(o, cat) }),
  removeTrait: (o, cat) => t('codex.op.retraitDeTrait', { trait: traitLisible(o.trait, undefined, cat) }),
  grantTalent: (o, cat) => (o.enPlus || o.parDR ? t('codex.op.octroiDeTalent.enPlus', { n: [...(o.enPlus ? [humanizeFormula(o.enPlus, cat)] : []), ...(o.parDR ? [quantiteParDRDite(o.parDR, cat)] : [])].join(', '), nom: refLabel('talents', o.talent, undefined, cat) }) : t(o.sAjoute ? 'codex.op.octroiDeTalent.plus' : 'codex.op.octroiDeTalent', { nom: refLabel('talents', o.talent, undefined, cat), duree: o.jusquALaFinDuTourDuPorteur ? ` ${t('op.periode.tourPorteur')}` : '' })) + (o.contexte ? t('codex.op.octroiDeTalent.contexte', { contexte: libelleDeValeur(contexteDeTestSchema, o.contexte) }) : '') + pendant(o, cat) + (o.pourLaProchaineAventure ? t('codex.op.pourLaProchaineAventure') : ''),
  suppressTalents: (o, cat) => o.talents === 'tous' ? t('codex.op.suppressionDeTalents.tous', { duree: pendant(o, cat) }) : 'talentDuSort' in o ? t('codex.op.suppressionDeTalents.duSort', { duree: pendant(o, cat) }) : t('codex.op.suppressionDeTalents', { noms: o.talents.map((x) => refLabel('talents', x, undefined, cat)).join(', '), duree: o.sansEcheance ? t('codex.sansEcheance') : pendant(o, cat) }),
  regainDeFortune: (o) => (o.plafond === undefined ? t('codex.op.regainDeFortune.tout') : t(`codex.op.regainDeFortune.${o.jusqua}`, { n: o.plafond })),
  competenceALaPlace: (o, cat) => t(o.contreLePorteur ? 'codex.op.competenceALaPlace.contreLePorteur' : 'codex.op.competenceALaPlace', {
    competence: o.skill ? refLabel('skills', o.skill, undefined, cat) : CHAR_LABELS[garanti(o.characteristic, o.op, 'Caractéristique imposée')],
    tests: listeEt(o.tests.map((x) => (x.skill ? refLabel('skills', x.skill, undefined, cat) : x.characteristic ? CHAR_LABELS[x.characteristic] : '') + (x.psychType ? t('codex.op.competenceALaPlace.trait', { trait: refLabel('psychologies', x.psychType, undefined, cat) }) : '') + (x.etat ? t('codex.op.competenceALaPlace.etat', { etat: refLabel('etats', x.etat, undefined, cat) }) : ''))),
  }),
  identiteDEmprunt: (o) => (o.statut ? t('codex.op.identiteDEmprunt', { statut: libelleDuStatut(o.statut) }) : t('codex.op.identiteDEmprunt.auChoix')) + (o.pourLaProchaineAventure ? t('codex.op.pourLaProchaineAventure') : ''),
  chanceInterdite: (o) => t('codex.op.chanceInterdite') + (o.characteristic ? t('codex.op.chanceInterdite.auxTests', { car: deElide(CHAR_LABELS[o.characteristic]) }) : '') + (o.pourLaProchaineAventure ? t('codex.op.pourLaProchaineAventure') : ''),
  competenceDeBase: (o, cat) => t(o.contreLePorteur ? 'codex.op.competenceDeBase.contreLePorteur' : 'codex.op.competenceDeBase', { competence: refLabel('skills', o.skill, undefined, cat) }) + (o.contexte ? t('codex.op.competenceDeBase.usage', { contexte: libelleDeValeur(contexteDeTestSchema, o.contexte) }) : '') + (o.desSortsAppris ? t('codex.op.competenceDeBase.sorts') : '') + (o.augmentations ? t('codex.op.competenceDeBase.bonus', { n: o.augmentations }) : '') + (o.pourLaProchaineAventure ? t('codex.op.pourLaProchaineAventure') : ''),
  rabaisDIntermede: () => t('codex.op.rabaisDIntermede'),
  perdreUnAcquis: (o, cat) => {
    const designe = acquisDesigne(o);
    return designe ? t(designe.sorte === 'talent' ? 'codex.op.perdreUnAcquis.talent' : o.aNu ? 'codex.op.perdreUnAcquis.nue' : 'codex.op.perdreUnAcquis.competence', { nom: libelleDAcquis(designe, cat) })
    : [t('codex.op.perdreUnAcquis', { quoi: o.parmi.map((s) => t(s === 'talent' ? 'codex.op.perdreUnAcquis.unTalent' : o.aNu ? 'codex.op.perdreUnAcquis.uneCompetence' : 'codex.op.perdreUnAcquis.uneAugmentation')).join(o.auHasard ? t('codex.ou') : t('codex.op.perdreUnAcquis.puis')), auHasard: o.auHasard ? t('codex.op.perdreUnAcquis.auHasard') : t('codex.op.perdreUnAcquis.auChoix') }),
      o.horsCarriere ? t('codex.op.perdreUnAcquis.horsCarriere') : '', o.parDR ? t('codex.op.perdreUnAcquis.parDR') : '',
      o.aDefaut ? t('codex.op.perdreUnAcquis.aDefaut', { op: humanizeOp(o.aDefaut, cat) }) : '', o.ouvreALAuteur ? t('codex.op.perdreUnAcquis.ouvre') : ''].join('');
  },
  copierCaracteristique: (o) => t(o.contre ? 'codex.op.copierCaracteristique.contre' : 'codex.op.copierCaracteristique', { cars: o.characteristics.map((c) => CHAR_LABELS[c]).join(', ') }),
  charDamage: (o, cat) => {
    const perte = { n: humanizeFormula(o.amount, cat), car: CHAR_LABELS[o.characteristic] };
    if (!o.regain) return t('codex.op.degatsDeCaracteristique', perte);
    const { parJourDeRepos, soinDeCritique } = o.regain;
    return [t('codex.op.degatsDeCaracteristique.regagnes', perte), ...(parJourDeRepos ? [t('codex.op.degatsDeCaracteristique.parJourDeRepos', { n: parJourDeRepos })] : []),
      ...(soinDeCritique ? [t('codex.op.degatsDeCaracteristique.soinDeCritique', { n: humanizeFormula({ dice: soinDeCritique }, cat) })] : [])].join(', ');
  },
  skillMod: (o, cat) => t(o.mod >= 0 ? 'codex.op.modificateur.gagneEn' : 'codex.op.modificateur.subitEn', { mod: avecSigne(o.mod), nom: refLabel('skills', o.skill, undefined, cat) }) + (o.plus === undefined ? '' : t('codex.op.modificateur.plus', { de: humanizeFormula(o.plus, cat) })) + (o.pourLaProchaineAventure ? t('codex.op.pourLaProchaineAventure') : ''),
  skillDRBonus: (o, cat) => {
    const { perte, n } = gainOuPerte(o.bonus, cat);
    return (o.skill
      ? t(perte ? 'codex.op.bonusDeDRDeCompetence.perd' : 'codex.op.bonusDeDRDeCompetence', { n, quoi: deElide(refLabel('skills', o.skill, undefined, cat)) })
      : o.crewTestType === 'tous' ? t(perte ? 'codex.op.bonusDeDRDEquipage.tous.perd' : 'codex.op.bonusDeDRDEquipage.tous', { n })
        : t(perte ? 'codex.op.bonusDeDRDEquipage.perd' : 'codex.op.bonusDeDRDEquipage', { n, quoi: garanti(testSkillLabel({ crewTestType: o.crewTestType.id }, cat), o.crewTestType.id, 'type de Test d’équipage') }))
    + ('domain' in o && o.domain ? t('codex.op.bonusDeDRDeCompetence.domaine', { domaine: refLabel('domains', { id: o.domain.id }, undefined, cat) }) : '')
      + ('chaosMagic' in o && o.chaosMagic ? t('codex.op.bonusDeDRDeCompetence.chaos') : '')
    + ('milieux' in o && o.milieux ? t('codex.c.testDActivite.terrain', { milieux: ouLesLibelles('milieux', o.milieux, cat) }) : '')
    + ('contexte' in o && o.contexte ? ` ${libelleDeValeur(contexteDeTestSchema, o.contexte)}` : '')
    + ('surReussite' in o && o.surReussite ? t('codex.op.surReussite') : '')
    + ('skill' in o && o.skill ? pendant(o, cat) : '')
    + ('pourLaProchaineAventure' in o && o.pourLaProchaineAventure ? t('codex.op.pourLaProchaineAventure') : '');
  },
  charDRBonus: (o, cat) => {
    const { perte, n } = gainOuPerte(o.bonus, cat);
    return t(perte ? 'codex.op.bonusDeDRDeCaracteristique.perd' : 'codex.op.bonusDeDRDeCaracteristique', { n, car: deElide(CHAR_LABELS[o.characteristic]) })
      + (o.testBrut ? t('codex.op.testBrut') : '') + (o.dansLAire ? t('codex.op.dansLAire') : '') + (o.surReussite ? t('codex.op.surReussite') : '') + pendant(o, cat);
  },
  crewTestMod: (o) => t(o.mod >= 0 ? 'codex.op.modificateurDeTestDEquipage.gagne' : 'codex.op.modificateurDeTestDEquipage.subit', { mod: avecSigne(o.mod) }),
  moveScale: (o, cat) => `${o.subi ? o.num === 0 ? t('codex.op.echelleDeMouvement.subi.aucun') : t('codex.op.echelleDeMouvement.subi', { num: o.num, den: o.den }) : o.num === 1 && o.den === 2 ? t('codex.op.echelleDeMouvement.moitie') : t('codex.op.echelleDeMouvement', { num: o.num, den: o.den })}${pendant(o, cat)}`,
  moveMod: (o, cat) => {
    const echelle = o.parDR ? ` (${humanizePerSL(o.parDR)})` : '';
    const borne = 'max' in o ? plafond(o) : undefined;
    const mod = typeof o.mod !== 'number' ? t('codex.op.modificateurDeMouvement.gagne', { mod: humanizeFormula(o.mod, cat) })
      : t(o.mod >= 0 ? 'codex.op.modificateurDeMouvement.gagne' : 'codex.op.modificateurDeMouvement.subit', { mod: avecSigne(o.mod) });
    return `${mod}${echelle}${borne ? `, ${borne}` : ''}${'sansHausse' in o && o.sansHausse ? t('codex.op.modificateurDeMouvement.sansHausse') : ''}`;
  },
  attrMod: (o, cat) => {
    const { perte, n } = gainOuPerte(o.mod, cat);
    const attr = o.attr === 'wounds' ? plural(n, t('codex.ligne.blessure'), t('codex.ligne.blessures')) : o.attr === 'activites' ? t('codex.op.modificateurDAttribut.activites')
      : libelleDeValeur(reserveVarieeSchema, o.attr === 'resolve' ? 'determination' : o.attr);
    return t(perte ? 'codex.op.modificateurDAttribut.perd' : 'codex.op.modificateurDAttribut', { n, attr }) + (o.pourLaProchaineAventure ? t('codex.op.pourLaProchaineAventure') : '') + ('finDeRencontre' in o && o.finDeRencontre ? t('codex.op.effetDurable.finDeRencontre') : '');
  },
  teamCommander: () => t('codex.op.commandePar'),
  jauge: (o, cat) => {
    const jauge = refLabel('jauges', o.jauge, undefined, cat);
    return 'facteur' in o && o.facteur !== undefined
      ? t('codex.op.jauge.facteur', { jauge, nom: libelleDuFacteur(o.jauge.id, o.facteur.id, cat) })
      : 'score' in o && o.score !== undefined ? t(o.tenue ? 'codex.op.jauge.tenue' : 'codex.op.jauge.score', { jauge, palier: palierDuScore(o.jauge.id, o.score, cat) })
      : typeof o.delta !== 'object' || !('sign' in o.delta) ? t('codex.op.jauge', { jauge, delta: typeof o.delta === 'number' ? avecSigne(o.delta) : humanizeFormula(o.delta, cat) })
      : t('codex.op.jauge', { jauge, delta: o.delta.sign === 'versZero' ? t('codex.op.jauge.versZero', { des: formatDice(o.delta.dice) }) : formatEffetSigne({ sign: o.delta.sign, dice: o.delta.dice }) })
        + (o.delta.moins ? ` − ${nombreOuPeche(o.delta.moins)}` : '');
  },
} satisfies Partial<MotsDesOps>;
