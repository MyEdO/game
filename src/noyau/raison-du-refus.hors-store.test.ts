/**
 * Un refus de tentative est une raison typée (`RaisonDuRefus`) produite à sa source, portée au journal par l'entrée
 * `refus` et rédigée par la table unique `humanizeRefus`. LDB 09 l.30 ; #6719
 */
import { describe, it, expect, beforeEach } from 'vitest';
import { catalogueDuBanc, ouvrirLeBanc, type Banc } from './banc.testkit';
import { refusNePeutTenter, refusPersonneNePeutTenter } from '../engine/skills';
import { entreeDeRefus } from '../engine/journal';
import { type FermetureDuJet, type RaisonDuRefus } from '../engine/raisonsDuRefus';
import { humanizeRefus, type MotifRedige, type RefusDuMotif } from './codex/refus';
import { redigerLEntree } from '../hote/journal';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { careerLabelFor, refLabel } from '../data/schemas/catalogue/libelles';
import { nomDe } from '../engine/nom';
import { t } from '../i18n';
import { fr } from '../i18n/messages/fr';
import { dataLabel } from '../data/schemas/dataLabel';
import { runCascadeImmediate } from './piloteDeCascade';
import { startCascade } from './cascade';
import { spyApplier, TESTE_DE_TEST } from './cascade.testkit';
import { avecLesTables, cleDeFixture } from './noyau.testkit';
import { tablesDuJeu } from './tablesDuJeu';
import { bandStep } from './bandes';
import { monoStep } from './rollSeam';
import { rollStep } from './jetMonte';
import { combatStakeRef } from '../data';
import { CHAR_LABELS, type Combatant, type Weapon } from '../engine/types';
import { attackPlan } from './combat/resolution';
import { firedAttackBlock } from './combat/environnement';
import { heldGroundStanceBlock } from './combat/defense';
import { refusActionDepensee, refusEngage, refusSetDejaChange } from './refusDuTour';
import { refusDEmpoignade, refusDuPrixDeLEmpoignade } from './effetsDeManoeuvre';
import { selectedAttackOption } from './combatManeuvers';
import { refusDAttaque } from './targetingModes';
import { setEngaged } from '../engine/engagement';
import { cleDeLaPriseResolue } from '../engine/grapple';
import { applyEffects } from './effets/effets';
import { amorcerLaBataille } from './massBattleFlow';
import { startGroundPursuit } from './pursuitFlow';
import { poser as poserLeCombat } from './combatDeTest.testkit';
import { collectionDuCatalogue } from '../data/schemas/catalogue/catalogue';
import { premierOffert } from '../data/schemas/catalogue/semences';
import { refusDeLInterlude } from './interlude/ouverture';
import { refusDuReposClos } from './ouvertureDuRepos';
import { refusDeQuitterLaScene } from './entreeEnScene';
import { refusDeLaDesignation } from './campagne';
import { refusDuMarchand } from './merchantFlow';
import { initialNet, type Jeu } from './etat';
import { refusComposition, refusDeLancer, refusDeMettreEnReserve } from './compositionDuGroupe';
import { refusDuBudget } from './creation/engagement';
import { refusDeDecisionDeGroupe } from './netOwnership';
import { nomDuSiege, refusDAttribuerLeHeros, refusDuSiegeMJ } from './sieges';
import { ACTION_GATES } from './gestesOfferts';
import { actionGate, etatDeLaBarre } from './actionRegistry';
import { refusDuGeste } from './verbesDeLaBarre';
import { refusDeFocalisation } from './refusDeFocalisation';
import { nomEnVue } from './visionDuGroupe';
import type { GesteDuNoyau } from './actionsDuNoyau';
import { isArcaneSpell, ventDuDomaine } from '../engine/canauxDeMagie';
import { toMoney } from '../engine/money';
import { garanti } from '../lib/garanti';
import { fixtureText } from '../i18n/fixtureText';
import { emptyScene } from './monde/sceneNeuve';
import { MALADIES_DE_TEST } from '../engine/maladie.testkit';
import { poserLeDataset } from '../data/datasetDeTest.testkit';

poserLeDataset('maladies', (livre) => [...livre, ...MALADIES_DE_TEST]);

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

const INCONSCIENT = { conditions: [{ id: 'inconscient', value: 1 }] } satisfies Partial<Combatant>;
/** Une action authorée de la donnée, nommée comme `engine/activities.ts` nomme la sienne (`dataLabel(def.label)`). */
const ACTION_AUTHOREE = { label: 'Calfatage d’urgence' };
/** Le refus qu'un Talent porte en donnée. */
const TALENT_AUTHORE = { refus: 'Isha refuse.' };
const CALFATAGE = dataLabel(ACTION_AUTHOREE.label);
const [HILDA, DAGUE, MULE, CHARRETTE] = [{ label: 'Hilda' }, { label: 'Dague' }, { label: 'Mule' }, { label: 'Charrette' }].map((e) => dataLabel(e.label));

describe('le moteur rend la raison, la table la rédige', () => {
  it('`refusNePeutTenter` et `refusPersonneNePeutTenter` rendent la raison `nonTentable`, sans texte', () => {
    const c = combattantDeTest({ id: 'c', label: 'Hilda' });
    expect(refusNePeutTenter(c, { skill: { id: 'guerison' } })).toEqual({ motif: 'nonTentable', qui: nomDe(c), quoi: { skill: { id: 'guerison' } } });
    expect(refusPersonneNePeutTenter({ action: CALFATAGE })).toEqual({ motif: 'nonTentable', qui: null, quoi: { action: CALFATAGE } });
  });

  it('`humanizeRefus` rédige le porteur nommé et le groupe entier', () => {
    const c = combattantDeTest({ id: 'c', label: 'Hilda' });
    const guerison = refLabel('skills', { id: 'guerison' }, undefined, banc.getState().catalogue);
    expect(humanizeRefus(refusNePeutTenter(c, { skill: { id: 'guerison' } }))).toBe(`Hilda ne peut pas tenter le Test de ${guerison}.`);
    expect(humanizeRefus(refusPersonneNePeutTenter({ action: CALFATAGE }))).toBe('Personne dans le groupe ne peut tenter « Calfatage d’urgence ».');
  });

  it('la table rédige les refus des gestes de l’objet et du bien : chaque nom à sa place, le geste choisit la clé de « pas avec le groupe »', () => {
    const [qui, objet, porteur, destinataire] = [HILDA, DAGUE, MULE, CHARRETTE];
    expect([
      humanizeRefus({ motif: 'poserConjure', objet }),
      humanizeRefus({ motif: 'stowTooBig', qui, objet }),
      humanizeRefus({ motif: 'hommeDeMainSEquipe', qui }),
      humanizeRefus({ motif: 'acheteDeSaSolde', qui }),
      humanizeRefus({ motif: 'bienDeLHomme', qui, objet }),
      humanizeRefus({ motif: 'giveSelf', porteur, objet }),
      humanizeRefus({ motif: 'poserHorsDuGroupe', porteur, objet }),
      humanizeRefus({ motif: 'giveNotColocated', porteur, destinataire, objet }),
      humanizeRefus({ motif: 'possessionAilleurs', chose: porteur }),
      humanizeRefus({ motif: 'pasAvecLeGroupe' }),
      humanizeRefus({ motif: 'pasAvecLeGroupe', geste: 'embarquer' }),
      humanizeRefus({ motif: 'embarquementNature', enfant: porteur, hote: destinataire }),
      humanizeRefus({ motif: 'embarquementCapacite', used: 320, capacity: 300 }),
    ]).toEqual([
      t('refus.poserConjure', { objet: objet }),
      t('refus.stowTooBig', { qui: qui, objet: objet }),
      t('refus.hommeDeMainSEquipe', { qui: qui }),
      t('refus.acheteDeSaSolde', { qui: qui }),
      t('refus.bienDeLHomme', { qui: qui, objet: objet }),
      t('refus.giveSelf', { porteur: porteur, objet: objet }),
      t('refus.poserHorsDuGroupe', { porteur: porteur, objet: objet }),
      t('refus.giveNotColocated', { porteur: porteur, destinataire: destinataire, objet: objet }),
      t('refus.possessionAilleurs', { chose: porteur }),
      t('refus.pasAvecLeGroupe'),
      t('refus.pasAvecLeGroupe.embarquer'),
      t('refus.embarquementNature', { enfant: porteur, hote: destinataire }),
      t('refus.embarquementCapacite', { used: 320, capacity: 300 }),
    ]);
  });

  it('la table rédige les refus de la dépense de PX : cibles d’avancement, nombres, enveloppes, composants', () => {
    const cat = banc.getState().catalogue;
    const [qui, objet] = [HILDA, DAGUE];
    const [savoir, lireEcrire, drain] = [refLabel('skills', { id: 'savoir' }, undefined, cat), refLabel('talents', { id: 'lire-ecrire' }, undefined, cat), refLabel('spells', { id: 'drain' }, undefined, cat)];
    const competence = { id: 'savoir' };
    expect([
      humanizeRefus({ motif: 'destineeFixee' }),
      humanizeRefus({ motif: 'predictionHorsLongueur', max: 200 }),
      humanizeRefus({ motif: 'unknownSlot', qui }),
      humanizeRefus({ motif: 'pxInsuffisantsDuHeros', qui, cout: 25 }),
      humanizeRefus({ motif: 'charNeedsMentor', qui, quoi: { kind: 'caracteristique', char: 'capacite-de-combat' } }),
      humanizeRefus({ motif: 'advancedSkillOutOfCareer', qui, competence }),
      humanizeRefus({ motif: 'skillNotAcquirable', qui, competence }),
      humanizeRefus({ motif: 'talentOutOfCareer', qui, talent: { id: 'lire-ecrire' } }),
      humanizeRefus({ motif: 'progressionRefusee', qui, quoi: { talent: { id: 'lire-ecrire' } }, raison: { motif: 'talentMax' } }),
      humanizeRefus({ motif: 'progressionRefusee', qui, quoi: { kind: 'competence', competence }, raison: { motif: 'pxInsuffisantsDuHeros', qui, cout: 10 } }),
      humanizeRefus({ motif: 'careerRefused', qui, raison: { motif: 'talentMax' } }),
      humanizeRefus({ motif: 'designateRefused', qui, raison: { motif: 'alreadyDesignated' } }),
      humanizeRefus({ motif: 'sortAbsent', id: 'drain-inexistant' }),
      humanizeRefus({ motif: 'spellUnknown', qui, sort: { id: 'drain' } }),
      humanizeRefus({ motif: 'componentArcaneOnly', sort: { id: 'drain' } }),
      humanizeRefus({ motif: 'componentNotAComponent', objet }),
      humanizeRefus({ motif: 'componentAlreadyBound', objet, sort: { id: 'drain' } }),
    ]).toEqual([
      t('refus.destineeFixee'),
      t('refus.predictionHorsLongueur', { max: 200 }),
      t('refus.unknownSlot', { qui: qui }),
      t('refus.pxInsuffisantsDuHeros', { qui: qui, cout: 25 }),
      t('refus.charNeedsMentor', { qui: qui, quoi: CHAR_LABELS['capacite-de-combat'] }),
      t('refus.advancedSkillOutOfCareer', { qui: qui, competence: savoir }),
      t('refus.skillNotAcquirable', { qui: qui, competence: savoir }),
      t('refus.talentOutOfCareer', { qui: qui, talent: lireEcrire }),
      t('refus.progressionRefusee', { qui: qui, quoi: lireEcrire, raison: t('refus.talentMax') }),
      t('refus.progressionRefusee', { qui: qui, quoi: savoir, raison: t('refus.pxInsuffisantsDuHeros', { qui: qui, cout: 10 }) }),
      t('refus.careerRefused', { qui: qui, raison: t('refus.talentMax') }),
      t('refus.designateRefused', { qui: qui, raison: humanizeRefus({ motif: 'alreadyDesignated' }) }),
      t('refus.sortAbsent', { id: 'drain-inexistant' }),
      t('refus.spellUnknown', { qui: qui, sort: drain }),
      t('refus.componentArcaneOnly', { sort: drain }),
      t('refus.componentNotAComponent', { objet: objet }),
      t('refus.componentAlreadyBound', { objet: objet, sort: drain }),
    ]);
  });

  it('les Compétences d’espèce à choisir se disent sans leur second quota quand il est nul', () => {
    expect([humanizeRefus({ motif: 'competencesDEspece', plus5: 3, plus3: 3 }), humanizeRefus({ motif: 'competencesDEspece', plus5: 3, plus3: 0 })])
      .toEqual([t('refus.competencesDEspece', { plus5: 3, plus3: 3 }), t('refus.competencesDEspece.a5', { plus5: 3 })]);
  });

  it('le grappin retenu rédige sa raison de pose par la même table', () => {
    const fait = { genre: 'retenue', coque: nomDe(combattantDeTest({ id: 'aigle', label: 'L’Aigle' })), refus: 'echouage' } as const;
    expect(redigerLEntree({ sorte: 'grappin', fait })).toBe('L’Aigle reste en place au bout de ses lignes de grappin : L’Aigle ne passe pas : sa coque s’échouerait.');
  });
});

/** Les fermetures d'un jet, telles que le catalogue des textes les nomme. */
const FERMETURES = Object.keys(fr).filter((cle) => cle.startsWith('refus.jetFerme.')).map((cle) => cle.slice('refus.jetFerme.'.length) as FermetureDuJet);
/** Un refus au moins par motif que `trousDuRefus` rédige par un `case`, un par branche des motifs qui en ont plusieurs. */
const ECHANTILLON: { [M in MotifRedige]: readonly [Omit<RefusDuMotif<M>, 'motif'>, ...Omit<RefusDuMotif<M>, 'motif'>[]] } = {
  magieEndormie: [{ objet: MULE, raison: null }, { objet: MULE, raison: { category: 'qualities', id: 'mot-de-commande' } }],
  coffreInsuffisant: [{ objet: { id: 'malepierre-brute' }, n: 3, stock: 1 }],
  objetAuDelaDuPlafond: [{ cout: toMoney({ gold: 21 }), plafond: toMoney({ gold: 20 }) }],
  armureInterditeLa: [{ qui: HILDA, lieux: ['tete', 'corps'], source: MULE }],
  augmentationsDeCarriere: [{ n: 8, actuel: 3 }, { n: 8, actuel: 9 }],
  augmentationsDeCaracteristiques: [{ n: 5, actuel: 4 }, { n: 5, actuel: 6 }],
  destinEtResilience: [{ n: 3, actuel: 2 }, { n: 3, actuel: 4 }],
  attaqueInterdite: [{ qui: HILDA, portee: 'melee', source: MULE }],
  detourneDeLaCible: [{ qui: HILDA, cible: MULE }, { qui: HILDA, cible: MULE, averti: true }],
  nonTentable: [{ qui: HILDA, quoi: { skill: { id: 'savoir' } } }, { qui: HILDA, quoi: { skill: { id: 'savoir' } }, source: MULE }, { qui: null, quoi: { action: CALFATAGE } }],
  reparationNonTentable: [{ reparation: 'greement' }, { reparation: 'breche' }],
  roleHorsDuProfil: [{ role: { id: 'timonier' } }],
  statutTropBas: [{ statut: { tier: 'argent', standing: 3 } }],
  siegeDUneAutreClasse: [{ classes: ['citadins', 'riverains'] }],
  travailFini: [{ travail: { id: 'remplir-les-douves' } }], equipeComplete: [{ travail: { id: 'condamner-les-portes' }, places: 3 }], posteRefuseDeServir: [{ poste: 'milice' }],
  pose: [{ pose: 'horsDeLaZone', navire: MULE }, { pose: 'echouage', navire: MULE }, { pose: 'occupee', navire: MULE }, { pose: 'collision', navire: MULE }],
  jetFerme: [{ fermeture: garanti(FERMETURES[0], 0, 'fermeture d’un jet') }, ...FERMETURES.slice(1).map((fermeture) => ({ fermeture }))],
  sansOutils: [{ qui: HILDA, metier: { id: 'metier', spec: 'forgeron' } }],
  parcoursSansTalent: [{ talent: { id: 'criminel' } }],
  ouvrageHorsDuTalent: [{ qui: HILDA, talent: { id: 'concocter' } }],
  metierHorsDeLOuvrage: [{ qui: HILDA, objet: { id: 'protection-du-cerf' }, metiers: [{ id: 'metier', spec: 'alchimiste' }, { id: 'metier', spec: 'apothicaire' }] }],
  objetReserveAuxGroupes: [{ objet: MULE, groupes: ['nain'] }],
  matiereManquante: [{ qui: HILDA, objet: { id: 'arc' }, matiere: { id: 'baton-de-combat' } }],
  composantManquant: [
    { qui: HILDA, objet: { id: 'remede-de-lurek' }, creatures: ['rhinox', 'loup'], unites: 1 },
    { qui: HILDA, objet: { id: 'broyeur-d-os' }, creatures: ['stegadon'], unites: 3 },
  ],
  sansAtelier: [{ qui: HILDA, metier: { id: 'metier', spec: 'forgeron' } }],
  talentManquant: [{ qui: HILDA, talent: { id: 'lire-ecrire' } }],
  sansRancuneDeSang: [{ qui: HILDA, qualite: { id: 'rune-de-rancune' } }],
  bourseInsuffisante: [{ cout: { gold: 1, silver: 2, brass: 3 } }],
  sommeAChoisir: [{ min: { gold: 0, silver: 0, brass: 1 }, max: { gold: 1, silver: 2, brass: 3 } }],
  gesteOffertFerme: [{ rouvre: 1450 }],
  intrigueTropTot: [{ a: 1450 }],
  charNeedsMentor: [{ qui: HILDA, quoi: { kind: 'caracteristique', char: 'capacite-de-combat' } }],
  progressionRefusee: [
    { qui: HILDA, quoi: { talent: { id: 'lire-ecrire' } }, raison: { motif: 'talentMax' } },
    { qui: HILDA, quoi: { kind: 'competence', competence: { id: 'savoir' } }, raison: { motif: 'pxInsuffisants' } },
  ],
  conditionDOptionNonTenue: [{ condition: { kind: 'compare', subject: { who: 'caster', etat: 'aveugle' }, op: '>=', value: 1 } }],
  poseEnDouble: [{ pose: 'zone' }, { pose: 'chain' }, { pose: 'remplace' }],
  editionHorsCoeur: [{ edition: '4e', coeur: '5e' }],
  refuseDInteragir: [{ qui: HILDA, psychologie: { id: 'haine' } }, { qui: HILDA, source: 'Puanteur maudite' as never }],
  careerRefused: [{ qui: HILDA, raison: { motif: 'sameLevel' } }],
  designateRefused: [{ qui: HILDA, raison: { motif: 'alreadyDesignated' } }],
  sellRefused: [{ raison: { motif: 'talentMax' } }],
  barterRefused: [{ raison: { motif: 'talentMax' } }],
  craftRefused: [{ raison: { motif: 'talentMax' } }],
  orderRefused: [{ raison: { motif: 'talentMax' } }],
  membresTropCharges: [{ membres: [{ qui: HILDA, porte: 29, max: 9 }] }],
  ordreRefuse: [{ compagnie: MULE, raison: { motif: 'groupeTropCharge' } }],
  bourseSousPlancher: [{ plancher: { gold: 88, silver: 0, brass: 0 } }],
  bradageRefuse: [{ cargaison: { id: 'bois-mer' } }],
  dumpRefused: [{ cargaison: { id: 'bois-mer' } }],
  carburantHorsVente: [{ cargaison: { id: 'bois-mer' } }],
  cargaisonIllicite: [{ cargaison: { id: 'bois-mer' } }],
  venteAuLieuDAchat: [{ cargaison: { id: 'bois-mer' }, jour: 8 }],
  venteSansAcheteur: [{ cargaison: { id: 'bois-mer' }, jour: 8 }],
  vivreHorsVente: [{ vivre: { id: 'biere-chope' } }],
  sansMaterielDeBord: [{ objet: { id: 'lot-de-materiaux-d-aeronef' } }],
  roleSansSolde: [{ role: { id: 'timonier' } }],
  aucunABord: [{ role: { id: 'timonier' } }],
  upgradeIsTrait: [{ amelioration: { id: 'ancre' } }],
  upgradeNoPrice: [{ amelioration: { id: 'ancre' } }],
  upgradeEmbedded: [{ amelioration: { id: 'ancre' } }],
  upgradeRequires: [{ amelioration: { id: 'mortier-de-tank' }, autre: { id: 'toit-ouvert' } }],
  upgradeSupports: [{ amelioration: { id: 'plate-forme-de-tank' }, autre: { id: 'mortier-de-tank' } }],
  upgradeNeedsShipyard: [{ amelioration: { id: 'ancre' } }],
  challengerAbsent: [{ jeu: { id: 'dominos' } }],
  adversaireAbsent: [{ jeu: { id: 'dominos' } }],
  equipeSansCoequipier: [{ jeu: { id: 'dominos' } }],
  coequipierHorsEquipe: [{ jeu: { id: 'dominos' } }],
  coequipierSansProfil: [{ jeu: { id: 'dominos' }, profil: { id: 'humain' } }],
  budgetDeLaRecrue: [{ carriere: { id: 'chasseur' }, raison: { motif: 'budgetInvalide', px: 1, argent: { gold: 0, silver: 0, brass: 0 } } }],
  repartitionDesPoints: [{ total: 100, raison: { motif: 'pointsManquants', car: 'force-mentale' } }],
  advancedSkillOutOfCareer: [{ qui: HILDA, competence: { id: 'savoir' } }],
  skillNotAcquirable: [{ qui: HILDA, competence: { id: 'savoir' } }],
  talentOutOfCareer: [{ qui: HILDA, talent: { id: 'lire-ecrire' } }],
  maxiAtteint: [{ talent: { id: 'lire-ecrire' } }],
  budgetInvalide: [{ px: 1.5, argent: { gold: 2, silver: 3, brass: 4 } }],
  niveauHorsCarriere: [{ carriere: { id: 'chasseur' }, niveau: 9 }],
  planHorsCarriere: [{ plan: { id: 'alchimiste' }, carriere: { id: 'chasseur' } }],
  aucuneEspece: [{ carriere: { id: 'chasseur' } }],
  noFocusSkill: [{ qui: HILDA, sort: { id: 'drain' } }, { qui: HILDA, sort: { id: 'boule-de-feu' } }],
  preparationPerimee: [{ objet: DAGUE, preparation: 'potion' }],
  preparationSansCompetence: [{ objet: DAGUE, competence: { id: 'metier', spec: 'herboriste' } }],
  offreAbsente: [{ action: { id: 'pied-a-terre' } }, { action: CALFATAGE }, { action: null }],
  pasAvecLeGroupe: [{}, { geste: 'embarquer' }],
  pointsManquants: [{ car: 'force-mentale' }],
  pointsSousLeMinimum: [{ car: 'force-mentale', min: 4 }],
  pointsAuDelaDuMaximum: [{ car: 'force-mentale', max: 18 }],
  stateLockFlee: [{ qui: HILDA, etat: { id: 'brise' } }],
  componentArcaneOnly: [{ sort: { id: 'drain' } }],
  horsListes: [{ sort: { id: 'drain' } }],
  horsImprimes: [{ sort: { id: 'drain' } }],
  parcoursNiveauInconnu: [{ carriere: 'medecin', niveau: 5 }],
  parcoursCarriereAProlonger: [{ carriere: 'medecin', prolongee: 'chasseur', niveau: 2 }],
  parcoursTalentsHorsParcours: [{ carriere: 'medecin' }],
  parcoursCompetencesHorsParcours: [{ carriere: 'medecin' }],
  parcoursTalentNonOffert: [{ ref: 'chirurgie', carriere: 'medecin' }],
  parcoursCompetenceSansEmplacement: [{ competence: 'savoir', carriere: 'medecin' }],
  parcoursDotationSansEmplacement: [{ adresse: 'dotation/0', carriere: 'medecin', niveau: 1 }],
  parcoursDotationHorsValeurs: [{ valeur: 'rapiere', adresse: 'dotation/0' }, { valeur: 3, adresse: 'dotation/0' }],
  ficheEspeceInconnue: [{ espece: 'absente' }],
  ficheVarianteNonOfferte: [{ variante: 'absente' }],
  ficheOptionNonOfferte: [{ option: 'absente' }],
  ficheTalentAuDelaDuMaxi: [{ ref: 'petit' }],
  ficheTalentInterditALEspece: [{ ref: 'petit' }],
  ficheCaracteristiqueInexistante: [{ ref: 'capacite-de-tir' }],
  ficheTalentIncompatible: [{ ref: 'petit' }],
  incompatible: [{ avec: { type: 'talent', id: 'petit' } }, { avec: { type: 'skill', id: 'savoir' } }],
  carrierePrealable: [{ carrieres: ['devin', 'mystique'] }],
  baremePosteFixe: [{ poste: 'survie', px: 50 }],
  baremeHorsFourchette: [{ poste: 'bonus', min: 25, max: 50 }],
  carriereInconnue: [{ id: 'absente' }],
  enginInconnu: [{ id: 'absent' }],
  vehiculeInconnu: [{ id: 'absent' }],
  especeInconnue: [{ id: 'absente' }],
  francTireurRefuse: [{ faction: { id: 'main-pourpre' }, creature: { id: 'ogre' } }],
  especeRefusee: [{ faction: { id: 'main-pourpre' }, espece: { id: 'halflings' } }],
  aucuneEspeceAdmise: [{ faction: { id: 'main-pourpre' }, carriere: { id: 'alchimiste' } }],
  effectifComplet: [{ faction: { id: 'main-pourpre' }, max: 12 }],
  especeSansCarriere: [{ espece: { id: 'humains-reiklander' }, carriere: { id: 'alchimiste' } }],
  ordresPoids: [{ but: 'chasser', poids: -0.5 }],
  sansApprenti: [{ sort: { id: 'drain' } }],
  projectileSansCible: [{ sort: { id: 'drain' } }],
  cibleHorsDesBetes: [{ sort: { id: 'drain' } }],
  sansLigneDeVue: [{ sort: { id: 'drain' } }],
  domaineNonPratique: [{ qui: HILDA, domaine: { id: 'feu' } }],
  sortDeDeuxLanceurs: [{ sort: { id: 'drain' } }],
  sansObjetVise: [{ sort: { id: 'drain' } }],
  sansPorteVisee: [{ sort: { id: 'drain' } }],
  sortOublie: [{ qui: HILDA, sort: { id: 'drain' } }],
  sortDejaActif: [{ qui: HILDA, sort: { id: 'drain' } }, { qui: HILDA, sort: { id: 'drain' }, uneFois: 'parCible' }, { qui: HILDA, sort: { id: 'drain' }, uneFois: 'parDomaine' }],
  conditionDeLancement: [{ sort: { id: 'drain' }, condition: { kind: 'pleinAir' } }],
  corpsConsacre: [{ qui: HILDA, sort: { id: 'drain' } }],
  cibleInattaquable: [{ qui: HILDA }, { qui: HILDA, sort: { id: 'drain' } }],
  componentAlreadyBound: [{ objet: DAGUE, sort: { id: 'drain' } }],
  quota: [{ sort: { id: 'drain' }, liste: MULE, n: 3 }],
  sortDejaConnu: [{ qui: HILDA, sort: { id: 'drain' } }],
  sortInapprenable: [{ qui: HILDA, sort: { id: 'drain' } }],
  sortInconnuDuMaitre: [{ qui: HILDA, sort: { id: 'drain' } }],
  grimoireRefuse: [{ qui: HILDA, sort: { id: 'drain' } }],
  grimoireMainsPrises: [{ qui: HILDA, sort: { id: 'drain' } }],
  outilManquant: [{ qui: HILDA, objet: { id: 'necessaire-d-ecriture' } }],
  supportSansCeSort: [{ qui: HILDA, sort: { id: 'drain' } }],
  spellUnknown: [{ qui: HILDA, sort: { id: 'drain' } }],
  sortHorsDePortee: [{ sort: { id: 'drain' }, portee: 12 }],
  zoneHorsDePortee: [{ sort: { id: 'drain' }, portee: 6 }],
  binomeAuBouclier: [{ bouclier: DAGUE, tientLeBouclier: true }, { bouclier: DAGUE, tientLeBouclier: false }],
  defenseNonGagnee: [{ geste: 'riposte' }, { geste: 'degats' }, { geste: 'repousser' }],
  elanInsuffisant: [{ qui: HILDA, cout: 2, avantage: 1 }],
  reserveInsuffisante: [{ qui: HILDA, reserve: 'determination', n: 1, stock: 0 }],
  bordeeNoArc: [{ navire: MULE, cote: 'babord' }],
  bordeeDechargee: [{ navire: MULE, cote: 'babord' }],
  tirHorsArc: [{ arme: DAGUE, cote: 'babord' }],
  enCombat: [{ effet: 'startMassBattle' }],
  horsCombat: [{ effet: 'changerDeBloc' }],
  regleEteinte: [{ regle: { id: 'interlude-actif' } }],
  leveeAuPlafond: [{ faction: { id: 'main-pourpre' } }],
  poseurAbsent: [{ faction: { id: 'main-pourpre' } }],
  roleSansTitulaire: [{ role: { id: 'timonier' } }],
  maladieDejaPortee: [{ qui: HILDA, maladie: { id: 'purulence-de-test' } }],
  autreSorte: [{ sorte: { id: 'auberge' } }],
  sansNiveau: [{ sorte: { id: 'auberge' } }],
  talentDePriereManquant: [{ qui: HILDA, talent: 'beni' }, { qui: HILDA, talent: 'invocation' }],
  talentSuspendu: [{ qui: HILDA, talent: { id: 'beni' } }],
  talentRetireParLePeche: [{ qui: HILDA, talent: 'beni', culte: { id: 'asuryan' }, peche: 5, seuil: 4 }],
  nEntrePas: [{ qui: HILDA, entree: 'batiment' }, { qui: HILDA, entree: 'eaux' }],
  gesteFerme: [{ qui: HILDA, culte: { id: 'taal' }, jusqua: 'tour' }, { qui: HILDA, culte: { id: 'taal' }, jusqua: 'jour' }, { qui: HILDA, culte: { id: 'taal' } }],
  rienATraiter: [
    { acte: 'blessures' }, { acte: 'traumatisme' }, { acte: 'chirurgie' }, { acte: 'reeducation' }, { acte: 'infection' }, { acte: 'aideMedicale' }, { acte: 'bandage' },
    { acte: 'empoisonne' },
  ],
  verrouParActe: [{ acte: 'medicalAid' }, { acte: 'toilette' }],
  verrouDUnPassif: [{ etat: { id: 'a-terre' }, par: { category: 'regles', id: 'espace-clos' } }],
  verrouJusquALaFinDeLaRencontre: [{ acte: 'surgery' }],
  verrouDeLEtat: [{ etat: { id: 'a-terre' } }, { etat: { id: 'brise' } }],
  determinationSansFenetre: [{ etat: { id: 'brise' }, source: { category: 'maladies', id: 'purulence-de-test' } }],
  protectionInterdite: [{ qui: HILDA, par: { category: 'careers', id: 'tueur' } }, { qui: HILDA, par: { category: 'plansDeCarriere', id: 'tueur' } }],
  carriereAProlonger: [{ carriere: { id: 'chasseur' }, niveau: 2 }],
  prevDomain: [{ domain: { id: 'lumiere' }, advances: 3, known: 2, sorts: 8, augmentations: 20 }],
  conditionsManquantes: [{ texte: dataLabel(TALENT_AUTHORE.refus), manque: [{ kind: 'talent', id: 'magie-mineure' }, { kind: 'career', id: 'mage', acheve: 2 }] }],
  plafondDeFocalisation: [{ domaine: { id: 'mort' }, augmentations: 11 }],
  herosInconnu: [{ id: 'absent' }],
  lanceurAbsent: [{ id: 'absent' }],
  cibleAbsente: [{ id: 'absent' }],
  sortAbsent: [{ id: 'absent' }],
  medecinAbsent: [{ id: 'absent' }],
  documentInconnu: [{ id: 'absent' }],
  entiteAbsente: [{ id: 'absent' }],
  sceneInconnue: [{ id: 'absent' }],
  marchandAbsent: [{ id: 'absent' }],
  lieuInconnu: [{ id: 'absent' }],
  compagnieInconnue: [{ id: 'absent' }],
  factionInconnue: [{ id: 'absent' }],
  etablissementInconnu: [{ id: 'absent' }],
  rencontreInconnue: [{ id: 'absent' }],
  rencontreEnLice: [{ id: 'absent' }],
  adversaireAttendu: [{ id: 'absent' }],
  adversaireSansEmplacement: [{ id: 'absent' }],
  manoeuvreFermee: [{ manoeuvre: DAGUE, condition: { kind: 'has', who: 'caster', what: 'arme', ref: { id: 'dague' } } }, { manoeuvre: DAGUE, condition: { kind: 'engaged' } }],
  manoeuvreEnDelai: [{ manoeuvre: DAGUE, minute: 720 }],
  regleOptionnelleInconnue: [{ id: 'absent' }],
  ficheInconnue: [{ id: 'absent' }],
  gabaritsRefuses: [{ id: 'gobelin', fautes: ['Le gabarit « a » exclut la créature « gobelin ».'] }],
  pretireInconnu: [{ id: 'absent' }],
  jeuInconnu: [{ id: 'absent' }],
  actionInconnue: [{ id: 'absent' }],
  valeurNonConforme: [{ id: 'absent', valeur: '« 7 »' }],
  membreHorsReserve: [{ id: 'absent', compagnie: 'autre' }],
  autreEtape: [{ vise: 'suite', etape: HILDA, id: 'deviation', attendu: 'table' }],
  pasCetteInteraction: [{ etape: HILDA, id: 'deviation', attendu: 'jet', sert: 'choix' }],
  choixInconnu: [{ cle: 'fuir', etape: HILDA, voies: ['devier', 'subir'] }],
  plafondDElan: [{ n: 3 }],
  reglesVerrouilleesEnCombat: [{}],
  doseDejaPrise: [
    { qui: HILDA, objet: DAGUE, periode: 'rencontre' }, { qui: HILDA, objet: DAGUE, periode: 'jour' }, { qui: HILDA, objet: DAGUE, periode: 'blessureCritique' },
  ],
  consommableSansObjet: [{ qui: HILDA, objet: DAGUE, sansObjet: { op: 'augmentWeapon' } }],
  preparationRequise: [{ prerequis: 'planned' }, { prerequis: 'scouted' }],
  combattantsSansPlace: [{ qui: [HILDA, MULE] }],
  postedCannot: [{ qui: [HILDA, MULE], action: CALFATAGE }],
  bourseDuHerosInsuffisante: [{ qui: HILDA, cout: { gold: 1, silver: 2, brass: 3 } }],
  piedATerreRequis: [{ action: { id: 'pied-a-terre' } }],
  mouvementInsuffisant: [
    { qui: HILDA, cout: 2, geste: 'grimper' }, { qui: HILDA, cout: 2, geste: 'enjamber' },
    { qui: HILDA, cout: 2, geste: 'sauter' }, { qui: HILDA, cout: 2, geste: 'seSuspendre' },
  ],
  testSansAction: [{ qui: HILDA, test: 'escalade' }, { qui: HILDA, test: 'chute' }],
  aucunChemin: [{ x: 3, y: 4, etage: null }, { x: 3, y: 4, etage: 1 }],
  propInerte: [{ objet: CHARRETTE }, { objet: null }],
  toutTrouve: [{ objet: CHARRETTE }, { objet: null }],
  fretInsuffisant: [{ cargo: { id: 'cereales' }, n: 5, stock: 2 }],
  posteNonTenu: [{ poste: { id: 'pratiquer-competence' } }],
  ordresAttendus: [{ sieges: [HILDA, MULE] }],
  siegeDistant: [{ sieges: [HILDA] }],
  rangeeInconnue: [{ id: 'absent' }],
  indiceInconnu: [{ id: 'absent' }],
  leveeFactionInconnue: [{ faction: 'absente' }],
  leveeRecrueRefusee: [{ faction: 'main-pourpre', raison: { motif: 'aucuneEspeceAdmise', faction: { id: 'main-pourpre' }, carriere: { id: 'alchimiste' } } }],
  equipeSansPoste: [{ sorte: 'gang', poste: 'absent' }],
  politiqueInconnue: [{ faction: 'main-pourpre', valeur: 'absente' }],
  politiqueSansRepli: [{ faction: 'main-pourpre' }],
  politiqueCondition: [{ faction: 'main-pourpre', valeur: 'defendre' }],
  politiqueConduite: [{ faction: 'main-pourpre', valeur: 'defendre', lieu: 'absent' }],
  leveeCondition: [{ faction: 'main-pourpre' }],
  politiqueButs: [{ faction: 'main-pourpre', valeur: 'defendre', raison: { motif: 'ordresPesentReplier' } }],
  leveeProfilInconnu: [{ faction: 'main-pourpre', profil: 'absent' }],
  leveeRythmeNonEntier: [{ faction: 'main-pourpre', rythme: 1.5 }],
  paliersDeVictoireNonCroissants: [{ rapports: [0, 0] }],
  leveePlafondNonEntier: [{ faction: 'main-pourpre', plafond: 0 }],
  scenarioPoidsNonEntier: [{ scenario: 'percee', poids: 0 }],
  reponseActiviteInconnue: [{ activite: 'absente' }],
  reponseProfilInconnu: [{ activite: 'absente', profil: 'absent' }],
  routeSansPlateau: [{ route: 'absente' }],
  plateauDeRouteAbsent: [{ route: 'absente', scene: 'absente' }],
  routeSansRencontre: [{ route: 'absente', scene: 'absente', rencontre: 'absente' }],
  sceneDeLieuAbsente: [{ lieu: MULE, scene: 'absente' }],
  sceneSansRencontre: [{ lieu: MULE, scene: 'absente', rencontre: 'absente' }],
  departRecrueRefusee: [{ lieu: MULE, compagnie: HILDA, raison: { motif: 'especeRefusee', faction: { id: 'main-pourpre' }, espece: { id: 'halflings' } } }],
  factionDejaPrise: [{ faction: { id: 'main-pourpre' } }],
  factionSansDepart: [{ faction: { id: 'main-pourpre' } }],
  factionSansEspece: [{ faction: { id: 'main-pourpre' } }],
  enceinteSansAssaut: [{ lieu: MULE, scene: 'absente' }],
  departProfilInconnu: [{ lieu: MULE, compagnie: HILDA, profil: 'absent' }],
  ambitionInconnue: [{ lieu: MULE, compagnie: HILDA, ambition: 'absente' }],
  ambitionPersonnelle: [{ lieu: MULE, compagnie: HILDA, ambition: 'absente' }],
  ambitionSansOrdres: [{ lieu: MULE, compagnie: HILDA, ambition: 'absente', profil: 'absent' }],
  choixAFaire: [
    { choix: 'ouvrage' }, { choix: 'capacite' }, { choix: 'batiment' }, { choix: 'contact' }, { choix: 'dieu' }, { choix: 'benediction' }, { choix: 'etablissement' }, { choix: 'possession' },
    { choix: 'creancier' }, { choix: 'competence' }, { choix: 'sourceARelever' }, { choix: 'depot' }, { choix: 'talent' }, { choix: 'entrainement' }, { choix: 'animal' }, { choix: 'familier' },
    { choix: 'discipline' },
  ],
  creationInachevee: [
    { reste: 'race' }, { reste: 'variante' }, { reste: 'mutation' }, { reste: 'carriere' }, { reste: 'caracteristiques' }, { reste: 'talents' },
    { reste: 'talentDeCarriere' }, { reste: 'bourse' }, { reste: 'nom' }, { reste: 'age' },
  ],
  reussiteSansObjet: [{ qui: HILDA, activite: CALFATAGE, sansObjet: { op: 'removeCondition' } }],
  incomeBlocked: [{ qui: HILDA }, { qui: HILDA, evenement: { category: 'maladies', id: 'purulence-de-test' } }],
  sourceInterdite: [{ source: DAGUE }, { source: DAGUE, evenement: { category: 'maladies', id: 'purulence-de-test' } }],
  apportHorsBourse: [{ qui: HILDA, cout: { gold: 1, silver: 2, brass: 3 } }],
  objetManquant: [{ qui: HILDA, objet: { id: 'marmite' } }],
  craftMaterialsKo: [{ qui: HILDA, cout: { gold: 1, silver: 2, brass: 3 } }],
  bourseDuPayeurInsuffisante: [{ qui: HILDA, cout: { gold: 1, silver: 2, brass: 3 } }],
  orderTooExpensive: [{ cout: { gold: 1, silver: 2, brass: 3 } }],
  apportHorsRichesse: [{ cout: { gold: 1, silver: 2, brass: 3 } }],
  apportAuDela: [{ cout: { gold: 1, silver: 2, brass: 3 } }],
  apportMinimal: [{ minimum: { gold: 1, silver: 2, brass: 3 } }],
  mecenatMin: [{ min: { gold: 1, silver: 2, brass: 3 } }],
  possessionRequiseManquante: [{ qui: HILDA, objets: [{ id: 'hache-naine' }, { id: 'grande-hache-naine' }] }],
  equipementInconnu: [{ objet: { id: 'corde' } }],
  artefactSansTarif: [{ objet: { id: 'corde' } }],
  inventionSansRecette: [{ objet: { id: 'corde' } }],
  ouvrageHorsDuRegistre: [{ objet: { id: 'corde' } }],
  sortHorsCommande: [{ sort: { id: 'reanimation' } }],
  qualiteInadmise: [{ qualite: { id: 'solide' } }],
  qualiteDejaLa: [{ qualite: { id: 'solide' } }],
  runeHorsForme: [{ qualite: { id: 'solide' } }],
  artefactSansCeGroupe: [{ objet: { id: 'anneau-de-protection' } }],
  orderInShops: [{ objet: DAGUE, disponibilite: 'commune' }],
  rituelNoFormula: [{ sort: { id: 'drain' } }],
  rituelNonAppris: [{ sort: { id: 'drain' } }],
  rituelNonJouable: [{ sort: { id: 'drain' } }],
  rituelEnCombat: [{ sort: { id: 'drain' } }],
  rituelSansBete: [{ sort: { id: 'drain' }, qui: HILDA }],
  rituelHorsDomaine: [{ sort: { id: 'drain' }, qui: HILDA }],
  rituelSansPortail: [{ sort: { id: 'drain' }, qui: HILDA }],
  rituelSansCreature: [{ sort: { id: 'drain' }, qui: HILDA }],
  rituelSansVies: [{ sort: { id: 'drain' }, qui: HILDA }],
  rituelSansZone: [{ sort: { id: 'drain' }, zone: { id: 'drain' }, qui: HILDA }],
  rituelPrealableManque: [{ sort: { id: 'drain' }, qui: HILDA }],
  rituelSansFamilier: [{ sort: { id: 'drain' }, qui: HILDA }],
  rituelDUnFamilier: [{ sort: { id: 'creer-un-familier' }, qui: HILDA }],
  traitContraireAuFamilier: [{ trait: { id: 'sans-parole' }, creature: { id: 'familier-de-sorts' } }],
  rituelBeteDejaLiee: [{ animal: DAGUE, trait: { id: 'familier-lie' } }],
  rituelBeteSansTrait: [{ animal: DAGUE, trait: { id: 'dresse-magie' } }],
  grimoireIllisible: [{ qui: HILDA, sort: { id: 'drain' }, domaine: { id: 'metal' } }],
  ventAbsent: [{ qui: HILDA, sort: { id: 'drain' }, domaine: { id: 'feu' } }],
  composantRequis: [{ qui: HILDA, sort: { id: 'nepenthes' } }],
  composantTropCher: [{ sort: { id: 'drain' }, cout: { gold: 1, silver: 2, brass: 3 } }],
  ecartDeTailleImpayable: [{ objet: DAGUE, cout: { gold: 1, silver: 2, brass: 3 } }],
  ecartDeTailleIrremboursable: [{ objet: DAGUE, cout: { gold: 1, silver: 2, brass: 3 } }],
  marchandSansFonds: [{ caisse: { gold: 0, silver: 4, brass: 0 }, montant: { gold: 1, silver: 2, brass: 3 } }],
  contrepartieInsolvable: [{ compagnie: MULE, montant: { gold: 1, silver: 2, brass: 3 } }],
  competencePrise: [{ competence: { id: 'savoir' }, raison: { motif: 'takenByOther' } }],
  utilisationDuTalent: [{ talent: { id: 'lire-ecrire' } }],
  utilisationDuTalentTire: [{ talent: { id: 'lire-ecrire' } }],
  talentCarriereAbsent: [{ talent: { id: 'lire-ecrire' } }],
  talentCarriereSansSpec: [{ talent: { id: 'lire-ecrire' } }],
  talentCarriereNonCouvert: [{ talent: { id: 'lire-ecrire' } }],
  talentNonApprenable: [{ qui: HILDA, talent: { id: 'lire-ecrire' } }],
  etablissementSansCredit: [{ sorte: { id: 'auberge' } }],
  sorteDAmbitionFermee: [{ sorte: { id: 'rancune' } }],
};
const RAISONS = Object.entries(ECHANTILLON).flatMap(([motif, cas]) => cas.map((champs) => ({ motif, ...champs }) as RaisonDuRefus));
const NOMS: ReadonlySet<string> = new Set([HILDA, DAGUE, MULE, CHARRETTE, CALFATAGE]);
/** Les chaînes d'un champ, à toute profondeur. */
const chaines = (v: unknown): string[] => (typeof v === 'string' ? [v] : v && typeof v === 'object' ? Object.values(v).flatMap(chaines) : []);

describe('chaque motif à `case` remplit les trous de son texte et dit chaque nom qu’il porte (#6853)', () => {
  it.each(RAISONS.map((r) => [JSON.stringify(r), r] as const))('%s', (_, r) => {
    const texte = humanizeRefus(r, banc.getState().catalogue);
    expect(texte).not.toMatch(/\{\w+\}/);
    expect(chaines(r).filter((c) => NOMS.has(c) && !texte.includes(c))).toEqual([]);
  });
});

describe('un champ de nom de la raison ne tient que le nom frappé par un minteur (`NomDeDonnee`, #6853)', () => {
  it('une phrase composée par `t()` ne compile ni dans `qui` ni dans `texte`', () => {
    // @ts-expect-error — une phrase composée n'est pas un nom de donnée
    const r1: RaisonDuRefus = { motif: 'sansMise', qui: t('refus.progressionRefusee', { qui: 'X', quoi: 'Y', raison: 'Z' }) };
    // @ts-expect-error — une phrase composée n'est pas un nom de donnée
    const r2: RaisonDuRefus = { motif: 'accesReserve', texte: t('refus.mainTenue') };
    expect([r1.motif, r2.motif]).toEqual(['sansMise', 'accesReserve']);
  });
});

describe('la cascade sans fenêtre trace le refus d’une ligne non tentable en entrée `refus`', () => {
  const BANDE = cleDeFixture('bande-refus');
  const MONO = cleDeFixture('mono-refus');
  const journalApres = (avant: number) => banc.getState().journal.slice(avant);

  beforeEach(() => {
    avecLesTables({ appliers: { ...tablesDuJeu().appliers, [BANDE]: spyApplier([], () => null), [MONO]: spyApplier([], () => null) } });
  });

  it('bande : la rangée non tentable donne `refus`, la rangée tentable son `jet`, aucune `ligne`', () => {
    const ko = combattantDeTest({ id: 'ko', label: 'Otto', camp: 'groupe', ...INCONSCIENT });
    const ok = combattantDeTest({ id: 'ok', label: 'Lise', camp: 'groupe' });
    banc.setState({ party: [ko, ok], journal: [], pendingCascade: null, battle: null });
    const ligne = (c: Combatant, refus?: ReturnType<typeof refusNePeutTenter>) =>
      ({ difficulty: 'intermediaire' as const, teste: TESTE_DE_TEST, id: c.id, interactive: true, result: null, ...rollStep({ actor: c, test: TESTE_DE_TEST, difficulty: 'intermediaire', ...(refus ? { refus } : {}) }) });
    const refus = refusNePeutTenter(ko, TESTE_DE_TEST);
    const step = bandStep({ stake: { authored: 'Le Test.' }, id: 'bande', kind: BANDE }, [ligne(ko, refus), ligne(ok)])!;
    const avant = banc.getState().journal.length;
    runCascadeImmediate(banc.getState, banc.setState, [step]);
    expect(journalApres(avant)).toEqual([
      { sorte: 'refus', raison: { motif: 'nonTentable', qui: nomDe(ko), quoi: TESTE_DE_TEST } },
      expect.objectContaining({ sorte: 'jet' }),
    ]);
  });

  it('mono : l’étape non tentable d’un porteur qu’aucun siège ne tient, validée d’office, donne son entrée `refus`', () => {
    const ko = combattantDeTest({ id: 'ko', label: 'Otto', camp: 'neutre', ...INCONSCIENT });
    banc.setState({ party: [], journal: [], pendingCascade: null, battle: null });
    const refus = refusNePeutTenter(ko, { skill: { id: 'ragot' } });
    const step = monoStep({
      id: 'mono', kind: MONO, label: t('mf.rechercheActive'), actor: ko, difficulty: 'intermediaire', stake: combatStakeRef('marchand-ragot'),
      ligne: { test: { skill: { id: 'ragot' } }, refus },
    })!;
    const avant = banc.getState().journal.length;
    startCascade(banc.getState, banc.setState, { title: fixtureText('X'), purpose: 'test', steps: [step] });
    banc.getState().jetValider('cascade');
    expect(journalApres(avant)).toEqual([entreeDeRefus(refus)]);
  });
});

describe('un Effet ou un flux refusé écrit au journal sa raison typée, jamais une chaîne', () => {
  const MIRA = combattantDeTest({ id: 'mira', label: 'Mira', camp: 'groupe' });
  const poserLeGroupe = () =>
    banc.setState({ party: [MIRA], journal: [], battle: null, scene: emptyScene('vide', 6, 6, banc.getState().catalogue), pendingCascade: null });

  it('`learnSpell` sur un héros absent du groupe : `herosInconnu`', () => {
    poserLeGroupe();
    const sort = premierOffert(collectionDuCatalogue('spells', banc.getState().catalogue), 'sort de l’apprentissage');
    applyEffects(banc.getState, banc.setState, [{ type: 'learnSpell', spell: { id: sort }, heroId: 'absent' }]);
    expect(banc.getState().journal).toEqual([entreeDeRefus({ motif: 'herosInconnu', id: 'absent' })]);
  });

  it('`castSpell` d’un lanceur absent : `lanceurAbsent`', () => {
    poserLeGroupe();
    applyEffects(banc.getState, banc.setState, [{ type: 'castSpell', caster: { kind: 'entite', entityId: { id: 'absent' } }, spell: { id: 'sort-absent' }, mode: 'jet' }]);
    expect(banc.getState().journal).toEqual([entreeDeRefus({ motif: 'lanceurAbsent', id: 'absent' })]);
  });

  it('`medicalAid` d’un médecin absent de la scène : `medecinAbsent`', () => {
    poserLeGroupe();
    applyEffects(banc.getState, banc.setState, [{ type: 'medicalAid', acts: [{ act: 'blessures' }], entityId: { id: 'absent' } }]);
    expect(banc.getState().journal).toEqual([entreeDeRefus({ motif: 'medecinAbsent', id: 'absent' })]);
  });

  it('bataille de masse amorcée en plein combat tactique : `enCombat` de l’effet `startMassBattle`', () => {
    poserLeCombat(banc, [MIRA], MIRA.id);
    banc.setState({ journal: [] });
    amorcerLaBataille(banc.getState, banc.setState, { puissanceAlliee: 50, puissanceEnnemie: 50 });
    expect(banc.getState().journal).toEqual([entreeDeRefus({ motif: 'enCombat', effet: 'startMassBattle' })]);
  });

  it('interlude en plein combat : `enCombat` de l’effet `interlude`, seul refus que l’ouverture dit au journal', () => {
    banc.recomposer(catalogueDuBanc({ 'interlude-actif': true }));
    poserLeCombat(banc, [MIRA], MIRA.id);
    banc.setState({ journal: [] });
    applyEffects(banc.getState, banc.setState, [{ type: 'interlude', semaines: 1 }]);
    expect(banc.getState().journal).toEqual([entreeDeRefus({ motif: 'enCombat', effet: 'interlude' })]);

    banc.recomposer(catalogueDuBanc({ 'interlude-actif': false }));
    poserLeGroupe();
    applyEffects(banc.getState, banc.setState, [{ type: 'interlude', semaines: 1 }]);
    expect([banc.getState().journal, banc.getState().interlude]).toEqual([[], null]);
  });

  it('poursuite sans adversaire : `poursuiteSansParticipant`', () => {
    poserLeGroupe();
    startGroundPursuit(banc.getState, banc.setState, { foes: [], distance: 3, skill: 'athletisme' });
    expect(banc.getState().journal).toEqual([entreeDeRefus({ motif: 'poursuiteSansParticipant' })]);
  });
});

describe('le verdict d’ouverture d’un Effet rend sa raison typée', () => {
  const MORT = combattantDeTest({ id: 'mort', label: 'Otto', camp: 'groupe', dead: true });
  const etat = () => banc.getState();

  it('`refusDeLInterlude` : règle éteinte, combat, interlude ouvert, aucun héros vivant', () => {
    banc.recomposer(catalogueDuBanc({ 'interlude-actif': false }));
    expect(refusDeLInterlude(etat())).toEqual({ motif: 'regleEteinte', regle: { id: 'interlude-actif' } });
    banc.recomposer(catalogueDuBanc({ 'interlude-actif': true }));
    expect([
      refusDeLInterlude({ ...etat(), battle: {} as Jeu['battle'] }),
      refusDeLInterlude({ ...etat(), interlude: {} as Jeu['interlude'] }),
      refusDeLInterlude({ ...etat(), party: [MORT] }),
    ]).toEqual([{ motif: 'enCombat', effet: 'interlude' }, { motif: 'interludeDejaOuvert' }, { motif: 'sansHerosVivant' }]);
  });

  it('`refusDuReposClos` : combat, nuit à régler', () => {
    expect([
      refusDuReposClos({ battle: {} as Jeu['battle'], pendingRest: null }),
      refusDuReposClos({ battle: null, pendingRest: {} as Jeu['pendingRest'] }),
      refusDuReposClos({ battle: null, pendingRest: null }),
    ]).toEqual([{ motif: 'enCombat', effet: 'rest' }, { motif: 'nuitARegler' }, null]);
  });

  it('`refusDeQuitterLaScene`, `refusDeLaDesignation`, `refusDuMarchand` : scène, héros vivant, marchand', () => {
    banc.setState({ scene: emptyScene('vide', 6, 6, etat().catalogue) });
    expect([
      refusDeQuitterLaScene('nulle-part'),
      refusDeLaDesignation({ party: [MORT] }),
      refusDuMarchand(etat(), 'absent'),
    ]).toEqual([{ motif: 'sceneInconnue', id: 'nulle-part' }, { motif: 'sansHerosVivant' }, { motif: 'marchandAbsent', id: 'absent' }]);
  });
});

describe('la composition du groupe, la table et l’engagement rendent leur raison typée', () => {
  const etat = () => banc.getState();
  const HEROS = combattantDeTest({ id: 'hilda', label: 'Hilda', camp: 'groupe' });

  it('`refusDeLancer` : invité, groupe vide ; `refusComposition` : combat ; `refusDeMettreEnReserve` : héros hors du groupe', () => {
    expect([
      refusDeLancer({ ...etat(), net: { ...initialNet(), mode: 'invite' } }),
      refusDeLancer({ ...etat(), party: [] }),
      refusComposition({ battle: {} as Jeu['battle'] }),
      refusDeMettreEnReserve({ ...etat(), party: [HEROS] }, 'absent'),
    ]).toEqual([{ motif: 'lancementParLHote' }, { motif: 'groupeVide' }, { motif: 'partyInCombat' }, { motif: 'herosAbsentDuGroupe' }]);
  });

  it('`refusDeDecisionDeGroupe` nomme le siège qui décide ; `refusDAttribuerLeHeros`, `refusDuSiegeMJ` : héros absent, siège hors de la table', () => {
    const net = { ...initialNet(), mode: 'hote' as const, seatNames: { 0: 'Hôte', 1: 'Invité' }, slots: [0, 0, 0, 1] };
    banc.setState({ net });
    expect([
      refusDeDecisionDeGroupe({ ...etat(), net: { ...net, mode: 'invite', mySeat: 1 } }),
      refusAttribution(net),
      refusDuSiegeMJ(net, 7),
    ]).toEqual([{ motif: 'decideParUnAutreSiege', siege: nomDuSiege(net, 0) }, { motif: 'herosAbsentDuGroupe' }, { motif: 'siegeHorsDeLaTable' }]);
  });

  it('`refusDuBudget` : un budget non entier ou négatif', () => {
    const argent = { gold: 0, silver: -1, brass: 0 };
    expect(refusDuBudget({ px: 1.5, argent })).toEqual({ motif: 'budgetInvalide', px: 1.5, argent });
  });

  it('la table rédige les raisons de la composition, de la table et de l’engagement, chaque nom à sa place', () => {
    const cat = etat().catalogue;
    expect([
      humanizeRefus({ motif: 'partyFull', max: 4 }),
      humanizeRefus({ motif: 'partyDuplicate', qui: HILDA }),
      humanizeRefus({ motif: 'prosthesisTrained', qui: HILDA, objet: DAGUE }),
      humanizeRefus({ motif: 'tenueParLIA', compagnie: MULE }),
      humanizeRefus({ motif: 'decideParUnAutreSiege', siege: CHARRETTE }),
      humanizeRefus({ motif: 'creationDejaOuverte', siege: CHARRETTE }),
      humanizeRefus({ motif: 'budgetInvalide', px: 1.5, argent: { gold: 2, silver: 3, brass: 4 } }),
      humanizeRefus({ motif: 'editionHorsCoeur', edition: '5e', coeur: '4e' }),
      humanizeRefus({ motif: 'niveauHorsCarriere', carriere: { id: 'chasseur' }, niveau: 9 }, cat),
      humanizeRefus({ motif: 'repartitionDesPoints', total: 100, raison: { motif: 'partyInCombat' } }),
      humanizeRefus({ motif: 'ficheInconnue', id: 'gobelin' }),
    ]).toEqual([
      t('refus.partyFull', { max: 4 }),
      t('refus.partyDuplicate', { qui: HILDA }),
      t('refus.prosthesisTrained', { qui: HILDA, objet: DAGUE }),
      t('refus.tenueParLIA', { compagnie: MULE }),
      t('refus.decideParUnAutreSiege', { siege: CHARRETTE }),
      t('refus.creationDejaOuverte', { siege: CHARRETTE }),
      t('refus.budgetInvalide', { px: 1.5, or: 2, argent: 3, cuivre: 4 }),
      t('refus.editionHorsCoeur', { edition: '5e', coeur: '4e' }),
      t('refus.niveauHorsCarriere', { carriere: careerLabelFor({ career: 'chasseur' }, cat), niveau: 9 }),
      t('refus.repartitionDesPoints', { total: 100, raison: t('refus.partyInCombat') }),
      t('refus.ficheInconnue', { id: 'gobelin' }),
    ]);
  });
});

const refusAttribution = (net: Jeu['net']) => refusDAttribuerLeHeros(net, [], 'absent', 0);

describe('les verdicts d’offre du registre rendent leur raison typée', () => {
  const LANCEUR = { id: 'mage', label: 'Hilda', camp: 'groupe' as const };
  const FOCALISATION = { id: 'focalisation', advances: 10, characteristic: 'force-mentale' as const };

  it('`refusDeFocalisation` : sort non focalisable, Focalisation non maîtrisée, Focalisation bloquée, sinon rien', () => {
    const cat = banc.getState().catalogue;
    const sorts = collectionDuCatalogue('spells', cat);
    const mineur = garanti(sorts.find((s) => !isArcaneSpell(s)), 'mineur', 'sort hors Arcane');
    const commun = garanti(sorts.find((s) => isArcaneSpell(s) && s.commun), 'commun', 'sort d’Arcane commun');
    const profane = combattantDeTest(LANCEUR);
    const mage = combattantDeTest({ ...LANCEUR, skills: [FOCALISATION] });
    const vue = { label: 'Vue assombrie', skill: 'focalisation', blocked: true, roundsLeft: 3 };
    const aveugle = combattantDeTest({ ...LANCEUR, skills: [FOCALISATION], castPenalties: [vue] });
    expect([
      refusDeFocalisation(mage, mineur, cat),
      refusDeFocalisation(profane, commun, cat),
      refusDeFocalisation(aveugle, commun, cat),
      refusDeFocalisation(mage, commun, cat),
    ]).toEqual([
      { motif: 'spellNotFocusable' },
      { motif: 'noFocusSkill', qui: nomDe(profane), sort: { id: commun.id } },
      { motif: 'focusBlocked', par: dataLabel(vue.label) },
      null,
    ]);
  });

  it('la table rédige les raisons du registre, la clé de Focalisation choisie par le Vent du sort', () => {
    const cat = banc.getState().catalogue;
    const sorts = collectionDuCatalogue('spells', cat).filter((s) => isArcaneSpell(s));
    const venteux = garanti(sorts.find((s) => ventDuDomaine(s.domain?.id, cat)), 'venteux', 'sort d’Arcane à Vent');
    const commun = garanti(sorts.find((s) => s.commun), 'commun', 'sort d’Arcane commun');
    const action = garanti(collectionDuCatalogue('actions', cat)[0], 'action', 'action');
    expect([
      humanizeRefus({ motif: 'noFocusSkill', qui: HILDA, sort: { id: venteux.id }, canaux: [venteux.domain!.id] }, cat),
      humanizeRefus({ motif: 'noFocusSkill', qui: HILDA, sort: { id: commun.id } }, cat),
      humanizeRefus({ motif: 'focusBlocked', par: DAGUE }),
      humanizeRefus({ motif: 'reserveDUnAutreVent', vent: MULE }),
      humanizeRefus({ motif: 'offreAbsente', action: { id: action.id } }, cat),
      humanizeRefus({ motif: 'actionSpent' }),
      humanizeRefus({ motif: 'mouvementEpuise', qui: HILDA }),
      humanizeRefus({ motif: 'mouvementEntrelace', qui: HILDA }),
      humanizeRefus({ motif: 'noTrample' }),
    ]).toEqual([
      t('refus.noFocusSkill.vent', { qui: HILDA, vent: ventDuDomaine(venteux.domain!.id, cat)! }),
      t('refus.noFocusSkill', { qui: HILDA }),
      t('refus.focusBlocked', { par: DAGUE }),
      t('refus.reserveDUnAutreVent', { vent: MULE }),
      t('refus.offreAbsente', { action: action.label }),
      t('refus.actionSpent'),
      t('refus.mouvementEpuise', { qui: HILDA }),
      t('refus.mouvementEntrelace', { qui: HILDA }),
      t('refus.noTrample'),
    ]);
  });
});

describe('la barre et les offres du registre rendent leur raison typée', () => {
  const HEROS = { id: 'h', label: 'Hilda', camp: 'groupe' as const };
  const ENNEMI = { id: 'e', label: 'Gorbad', camp: 'ennemis' as const };

  it('`etatDeLaBarre` : personne n’agit, l’actif n’est pas piloté, une fenêtre tient la main', () => {
    const [heros, ennemi] = [combattantDeTest(HEROS), combattantDeTest(ENNEMI)];
    const barre = () => etatDeLaBarre(banc.getState());
    const formes = [barre()];
    poserLeCombat(banc, [ennemi, heros], ennemi.id);
    formes.push(barre());
    const qui = garanti(nomEnVue(banc.getState(), ennemi.id), ennemi.id, 'nom de l’ennemi');
    poserLeCombat(banc, [heros, ennemi], heros.id);
    banc.setState({ pendingDualStrike: { attackerId: heros.id } as never });
    formes.push(barre());
    expect(formes).toEqual([
      { forme: 'spectatrice', raison: { motif: 'personneNAgit' } },
      { forme: 'spectatrice', raison: { motif: 'nonPilote', qui } },
      { forme: 'tenue', raison: { motif: 'mainTenue' } },
    ]);
  });

  it('une action inconnue, un geste qu’aucune offre ne déclare, et les gates de la barre', () => {
    const heros = combattantDeTest(HEROS);
    poserLeCombat(banc, [heros, combattantDeTest(ENNEMI)], heros.id);
    const battle = banc.getState().battle!;
    const ctx = { active: heros, battle, scene: null, gameTime: 0 };
    expect([
      actionGate('action-inexistante', ctx),
      refusDuGeste(banc.getState(), { verbe: 'verbe-inexistant', args: [] } as unknown as GesteDuNoyau),
      ACTION_GATES.monte(ctx),
      ACTION_GATES['pause-de-round'](ctx),
      ACTION_GATES['reaction-de-bouclier-disponible']({ ...ctx, active: { ...heros, usedShieldReactionRound: true } }),
    ]).toEqual([
      { ok: false, reason: { motif: 'actionInconnue', id: 'action-inexistante' } },
      { refus: { motif: 'sansEntree' } },
      { ok: false, reason: { motif: 'notMounted' } },
      { ok: false, reason: { motif: 'notRoundStart' } },
      { ok: false, reason: { motif: 'bouclierUtilise' } },
    ]);
  });
});

describe('le tir, l’attaque et les postures de tir rendent leur raison typée', () => {
  const ARC = { uid: 'arc', label: 'Arc court', type: 'distance', damage: { plusBF: false, flat: 7 }, range: 50, qualities: [] } as unknown as Weapon;
  const EPEE = { uid: 'epee', label: 'Épée', type: 'melee', damage: { plusBF: true, flat: 4 }, qualities: [] } as unknown as Weapon;

  it('`heldGroundStanceBlock` : l’arme qui ne tire pas, l’arsenal sans tir, le Mouvement entamé, rien à céder', () => {
    const heros = combattantDeTest({ id: 'h', label: 'Hilda', camp: 'groupe', weapons: [ARC] });
    poserLeCombat(banc, [heros, combattantDeTest({ id: 'e', camp: 'ennemis' })], heros.id);
    const battle = banc.getState().battle!;
    expect([
      heldGroundStanceBlock(battle, heros, 2, EPEE),
      heldGroundStanceBlock(battle, { ...heros, weapons: [EPEE] }, 2),
      heldGroundStanceBlock({ ...battle, movementUsed: 1 }, heros, 2, ARC),
      heldGroundStanceBlock(battle, { ...heros, movement: 0 }, 2, ARC),
    ]).toEqual([{ motif: 'stanceNotAShot' }, { motif: 'noRangedWeapon' }, { motif: 'movementStarted' }, { motif: 'stanceNoMovementToYield' }]);
  });

  it('`firedAttackBlock` : l’arme à Recharge vide, puis les armes à distance bannies de la rencontre', () => {
    const heros = combattantDeTest({ id: 'h', label: 'Hilda', camp: 'groupe', pos: { x: 0, y: 0 }, weapons: [{ ...ARC, reload: 1 } as Weapon] });
    const cible = combattantDeTest({ id: 'e', camp: 'ennemis', pos: { x: 4, y: 0 } });
    poserLeCombat(banc, [heros, cible], heros.id);
    const vide = firedAttackBlock(banc.getState, heros, cible, ARC.uid);
    banc.setState({ battle: { ...banc.getState().battle!, banRanged: true } });
    expect([vide, firedAttackBlock(banc.getState, heros, cible, ARC.uid)]).toEqual([
      { motif: 'armeARecharger', qui: nomDe(heros), arme: dataLabel(ARC.label) },
      { motif: 'armesADistanceBannies', arme: dataLabel(ARC.label) },
    ]);
  });
});

describe('les refus du tour, de l’Empoignade et de l’attaque rendent leur raison typée', () => {
  const EPEE = { uid: 'epee', label: 'Épée', type: 'melee', damage: { plusBF: true, flat: 4 }, qualities: [] } as unknown as Weapon;

  it('le tour : l’Action dépensée, le set changé, déjà Engagé ; l’Empoignade : hors de prise, puis la prise déjà résolue', () => {
    const heros = combattantDeTest({ id: 'h', label: 'Hilda', camp: 'groupe', pos: { x: 0, y: 0 }, weapons: [EPEE] });
    const ennemi = combattantDeTest({ id: 'e', camp: 'ennemis', pos: { x: 1, y: 0 } });
    poserLeCombat(banc, [heros, ennemi], heros.id);
    const battle = banc.getState().battle!;
    const libre = [refusActionDepensee(battle), refusSetDejaChange(battle), refusEngage(battle.combatants, heros), refusDEmpoignade(null, battle, heros, ennemi, undefined)];
    setEngaged(heros, ennemi);
    heros.freeAttacksThisTurn = { [cleDeLaPriseResolue(ennemi)]: 1 };
    expect([libre, [
      refusActionDepensee({ acted: true }), refusSetDejaChange({ loadoutSwapped: true }), refusEngage(battle.combatants, heros),
      refusDEmpoignade(null, battle, heros, ennemi, undefined), refusDuPrixDeLEmpoignade(null, battle, heros, ennemi, undefined),
    ]]).toEqual([[null, null, null, { motif: 'sansCandidatDuContexte' }], [
      { motif: 'actionSpent' }, { motif: 'loadoutSwapped' }, { motif: 'alreadyEngaged' }, { motif: 'sansCandidatDuContexte' }, { motif: 'grappleResolved' },
    ]]);
  });

  it('`refusDAttaque` : la cible hors d’Allonge sans Charge armée, nommée ; la Charge armée l’ouvre', () => {
    const heros = combattantDeTest({ id: 'h', label: 'Hilda', camp: 'groupe', pos: { x: 0, y: 0 }, weapons: [EPEE] });
    const ennemi = combattantDeTest({ id: 'e', label: 'Gobelin', camp: 'ennemis', pos: { x: 3, y: 0 } });
    poserLeCombat(banc, [heros, ennemi], heros.id);
    const s = banc.getState();
    const option = garanti(selectedAttackOption(s.scene, heros, s.battle!, s.catalogue), heros.id, 'attaque d’arme');
    const plan = attackPlan(banc.getState, heros, ennemi);
    expect([refusDAttaque(banc.getState, heros, ennemi, option, plan, { approche: false }), refusDAttaque(banc.getState, heros, ennemi, option, plan, { approche: true })])
      .toEqual([{ reason: 'approche-non-armee', raison: { motif: 'approcheNonArmee', qui: nomDe(ennemi) } }, null]);
  });
});
