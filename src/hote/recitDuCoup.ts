/** Le récit d’un coup, d’une incantation et d’un critique. */
import { texteDeLaCause } from './journalDesRevelations';
import { listeEt, t, type MsgKey } from '../i18n';
import type { PlayerText } from '../i18n/playerText';
import { garanti } from '../lib/garanti';
import {
  CHAR_KEYS,
  CHAR_LABELS,
  charAbr,
  type CharKey,
  conditionLabel,
  exposureFirstFailChars,
  SECOND_FAIL,
  formatMoney,
  fromBrass,
  LIBELLE_DE_GRAVITE,
  locationLabel,
  nomDeSource,
  surUnePieceDArmure,
  libelleDeLaCible,
  refLabel,
  codexLookupById,
  sizeCategorySchema,
  libelleDeValeur,
  libelleDeSequelle,
  traumaFicheById,
  testSkillLabel,
  tonDuFait,
  type DureeDuFait,
  type EntreeDuCoup,
  type EntreeDuJournal,
  type IncidentDuCoup,
  type ToucheDuCoup,
  type Acquis,
  type FaitApplique,
  type FaitDeBlessures,
  type EtapeDeConvalescence,
  type FaitDeSequelle,
  type FaitDeDureeDeMaladie,
  type FaitDIvresse,
  type FaitDObjet,
  type IssueDObjet,
  rangeeDIvresse,
  jusquAuxPenitences,
  libelleDeLEntite,
  MINUTES_PER_DAY,
  type CritiqueDuCombattant,
  type CritiqueDuNavire,
  type CritiqueDeStructure,
  type FaitDEtat,
  type EtapeDuSort,
  type RecapTone,
  type TirageDeFiasco,
  libelleDeLUnite,
  catalogueDu,
  libelleDeLEvenement,
  riverForceLabel,
  type CielDeMer,
  type WindDirection,
  libelleDuCiel,
  windAspect,
} from '../noyau/index';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { graviteSchema } from '../data/schemas/grammaire/justice';
import { relationDuContactSchema, serviceDuContactSchema } from '../data/schemas/grammaire/contacts';
import { qualityRefLabel } from '../data/schemas/catalogue/libelles';
import { signalDuPortSchema } from '../data/schemas/defs/mer/naval-ports';
import type { RiverWindDirId } from '../data/schemas/defs/voyage/river-navigation';
import { avecSigne } from '../lib/avecSigne';
import { windAspectSchema } from '../data/schemas/grammaire/valeurs/meteo';

/** Une somme en sous de cuivre, à l'écran. */
export const argent = (sous: number): string => formatMoney(fromBrass(sous));

export function teteDuCoup(e: EntreeDuCoup): string {
  if ('chiffres' in e) return phraseDeTouche(e.issue, e.chiffres, e.sansPrise, !!e.incidents?.some((i) => i.genre === 'martyr'));
  const i = e.issue;
  switch (i.genre) {
    // CRB 025 l.25
    case 'manque': return i.sort ? t('touche.sortDejoue', { attaquant: i.attaquant, sort: refLabel('spells', i.sort), cible: i.cible }) : t('touche.manque', { attaquant: i.attaquant, cible: i.cible });
    // EERC 030 l.39 ; EDOC 084 l.51
    case 'localisationAbsente': return t('touche.localisationAbsente', { attaquant: i.attaquant, cible: i.cible, lieu: locationLabel(i.lieu, i.forme) });
    case 'echangeNeutre': return t('touche.echangeNeutre', { attaquant: i.attaquant, cible: i.cible });
    case 'rateEtAvantage': return t('touche.rateEtAvantage', { attaquant: i.attaquant, cible: i.cible, gain: libelleDeLUnite('fragmentDeGain', { n: i.n }, i.unite) });
    case 'horsDePortee': return t('touche.horsDePortee', { attaquant: i.attaquant });
    // LDB 62 l.270
    case 'repoussement': return t('cf.repoussement', { name: i.attaquant, foe: i.cible, meters: i.metres, bloque: i.bloque ? t('cf.repoussementBloque') : '' });
    // CRB 021 l.592
    case 'repousseAuBouclier': return t('cf.repousseAuBouclier', { name: i.attaquant, foe: i.cible });
    // CRB 021 l.63
    case 'battement': return t('cf.battement', { name: i.attaquant, foe: i.cible });
    // LDB 16 l.113
    case 'sansDefense': return t('touche.sansDefense', { attaquant: i.attaquant, cible: i.cible });
    // CRB 021 l.195
    case 'desarmement': return t('cf.desarmement', { name: i.attaquant, foe: i.cible });
    // CRB 021 l.191
    case 'coupBas': return t('cf.coupBas', { name: i.attaquant, foe: i.cible });
    // LDB 10 l.1008 ; AA 86 l.93
    case 'renversement': return t('cf.renversement', { name: i.attaquant, foe: i.cible });
  }
}

/** La ligne d'une incantation. LDB 46 l.22-24, l.28-32 ; VDM 10 l.55 ; #98 */
export function texteDeLIncantation(e: Extract<EntreeDuJournal, { sorte: 'incantation' }>): string {
  const i = e.issue;
  const nom = { name: e.lanceur, sort: refLabel('spells', e.sort) };
  switch (i.genre) {
    case 'echec': return t('incantation.echec', nom);
    case 'sousLeNi': return t('incantation.sousLeNi', { ...nom, dr: i.dr, ni: i.ni });
    case 'lance': return t(i.garanti ? 'incantation.garanti' : i.critique ? `incantation.critique.${i.critique}` : 'incantation.lance', { ...nom, dr: i.dr });
    case 'puissanceTotale': return t('incantation.puissanceTotale', nom);
    case 'rituelEchoue': return t('incantation.rituelEchoue', nom);
    case 'nonMaitrisee': return t('incantation.nonMaitrisee', { ...nom, competence: testSkillLabel(i.competence) });
  }
}

/** La phrase de l'étape `e` du déroulé d'un Sort. LDB 46 l.114 ; LDB 85 l.302 ; LDB 47 l.338 ; LDB 40 l.36 ; VDM 85 l.103 */
export function texteDeLEtapeDuSort(e: EtapeDuSort): string {
  switch (e.etape) {
    case 'imparfaiteDegradee': return t(e.deNature ? 'journal.etapeDuSort.imparfaiteDegradee.deNature' : 'journal.etapeDuSort.imparfaiteDegradee', { name: e.lanceur.nom });
    case 'resistanceALaMagie': return t('journal.etapeDuSort.resistanceALaMagie', { name: e.cible.nom, reduction: e.reduction });
    case 'rebond': return t('journal.etapeDuSort.rebond', { sort: refLabel('spells', e.sort), name: e.cible.nom });
    case 'colere': return t('journal.etapeDuSort.colere', { name: e.lanceur.nom, unites: e.unites, peche: e.peche });
    case 'prixDeSurincantation': return t('journal.etapeDuSort.prixDeSurincantation', { name: e.lanceur.nom, source: libelleDeLEntite(e.source) });
    case 'tempete': return t(`journal.etapeDuSort.tempete.${e.axe}`, { name: e.lanceur.nom, dr: e.dr });
  }
}

/** La ligne d'un Round de Focalisation, et son critique. LDB 46 l.131-135, l.139 ; VDM 10 l.145 */
export function texteDeLaFocalisation(e: Extract<EntreeDuJournal, { sorte: 'focalisation' }>): string {
  const i = e.issue;
  const nom = { name: e.lanceur, sort: refLabel('spells', e.sort) };
  switch (i.genre) {
    case 'reussie': return t(i.critique ? `focalisation.critique.${i.critique}` : 'focalisation.reussie', { ...nom, dr: i.dr });
    case 'echec': return t('focalisation.echec', nom);
    case 'perdue': return t('focalisation.perdue', { ...nom, dr: i.dr });
    case 'evacuee': return t('focalisation.evacuee', { ...nom, dr: i.dr });
  }
}

/** La ligne d'un tirage d'Incantation Imparfaite ou de Colère des dieux : sa table, son jet, sa rangée. LDB 46 l.34-83 ;
 *  LDB 40 l.52-86 */
export const texteDuTirage = (f: TirageDeFiasco): string =>
  t('fiasco.tirage', { gravite: t(LIBELLE_DE_GRAVITE[f.gravite]), jet: f.jet, rangee: libelleDeLaCible(f.rangee) });

/** La phrase ponctuée une fois : un point, sauf si elle finit déjà sur une ponctuation forte. */
const ponctuee = (phrase: string): string => (/[.!?…]$/.test(phrase) ? phrase : `${phrase}.`);

export function texteDeLaPlaie(e: Extract<EntreeDuJournal, { sorte: 'plaie' }>): string {
  switch (e.issue) {
    case 'infectee': return t('plaie.infectee', { name: e.nom });
    case 'pansee': return t('plaie.pansee', { name: e.nom });
    case 'traitee': return t('plaie.traitee', { name: e.nom });
    case 'persiste': return t('heal.infectionPersiste');
    case 'nonSoignee': return t('plaie.nonSoignee', { name: e.nom });
  }
}

/** La ligne d'une Blessure critique : sa Localisation, sa rangée, sa létalité. LDB 18 l.53 ; AA 45 l.11 */
export function texteDuCritique(c: CritiqueDuCombattant): string {
  const phrase = t('critique.ligne', { lieu: locationLabel(c.localisation, c.forme), rangee: libelleDeLaCible(c.rangee) });
  return ponctuee(c.mortelle ? t('critique.mortelle', { phrase }) : phrase);
}

/** La ligne d'un Critique de navire : le marin exposé qui encaisse le coup à l'Équipage (MDG 68 l.20), ou la coque — le
 *  repli d'un coup à l'Équipage sans marin exposé (MSRC 29 l.27), sa Localisation, sa rangée, l'Indice d'Éclats qui
 *  s'applique, la pièce mise hors service (EW 17 l.32), les stations visées que la coque n'a pas (MSRC 29 l.51). MDG 70 l.13/45 ; MSRC 29 l.29-51 */
export function texteDuCritiqueDeNavire(c: CritiqueDuNavire): string {
  if (c.marin !== undefined) return t('shipCrit.crewExpose', { name: c.marin });
  const phrase = t('shipCrit.line', { loc: refLabel('localisationsDeCoque', { id: c.localisation }), label: libelleDeLaCible(c.rangee) });
  return [
    ...(c.repliSansExpose ? [t('shipCrit.crewNoneExposed', { loc: refLabel('localisationsDeCoque', { id: c.localisation }) })] : []),
    ponctuee(c.eclats ? t('shipCrit.eclats', { phrase, n: c.eclats }) : phrase),
    ...(c.anonymes ? [t('shipCrit.anonymes', { n: c.anonymes })] : []),
    ...(c.piece ? [t('shipCrit.pieceHorsService', { arme: c.piece.nom })] : []),
    ...(c.stationsFermees ?? []).map((id) => t('shipCrit.stationFermee', { loc: refLabel('stations', { id }) })),
  ].join(' ');
}

/** La ligne d'un Critique de Structure : sa rangée, Triviale ou Effondrement. AA 77 l.24-35 */
export function texteDuCritiqueDeStructure(c: CritiqueDeStructure): string {
  const phrase = t('structCrit.line', { label: libelleDeLaCible(c.rangee) });
  return ponctuee(c.effondree ? t('structCrit.effondree', { phrase }) : c.triviale ? t('structCrit.triviale', { phrase }) : phrase);
}

/** Le libellé de ce qui a mitigé les Dégâts d'une touche. AA 77 l.7 */
function libelleDeMitigation(touche: ToucheDuCoup): string {
  const s = touche.structure;
  if (s) return t('touche.mitigationStructure', { be: s.be, mult: s.mult, taille: libelleDeValeur(sizeCategorySchema, s.taille), tailleAttaquant: libelleDeValeur(sizeCategorySchema, s.tailleAttaquant), total: s.be * s.mult });
  const m = touche.mitigation;
  const termes = m === 'sans' ? [] : [m.be === 'deduit' ? t('touche.mitigationBE') : null, m.pa === 'touches' ? t('touche.mitigationPA') : null].filter((x) => x !== null);
  return termes.length ? listeEt(termes) : t('touche.mitigationNulle');
}

/** La ligne de touche : Localisation, Dégâts et Blessures, marque Critique, Localisation relancée ; sans prise ni Dégâts
 *  sur la cible, la ligne ne chiffre rien. LDB 14 l.157 ; LDB 43 l.107 ; LDB 18 l.53, l.55 ; AA 45 l.11 ; LDB 85 l.134, l.174 */
function phraseDeTouche(touche: ToucheDuCoup, chiffres: Extract<EntreeDuCoup, { chiffres: unknown }>['chiffres'], sansPrise: Extract<EntreeDuCoup, { chiffres: unknown }>['sansPrise'], transferee: boolean): string {
  if (sansPrise === 'ethere') return t('touche.ethere', { attaquant: touche.attaquant, cible: touche.cible });
  if (sansPrise === 'bouclier-anti-fleches') return t('cf.bouclierAntiFlechesDesagrege', { name: touche.cible });
  const tete = touche.surSoi ? t('touche.teteSurSoi', { attaquant: touche.attaquant }) : touche.sort ? t('touche.teteDuSort', { attaquant: touche.attaquant, sort: refLabel('spells', touche.sort), cible: touche.cible }) : t('touche.tete', { attaquant: touche.attaquant, cible: touche.cible });
  if (touche.coque) return t('touche.sansEffetCoque', { tete, raison: t(touche.coque === 'petites-armes' ? 'touche.coquePetitesArmes' : 'touche.coqueTropPetit') });
  const nomme = chiffres.emplacement ? refLabel('localisationsDeCoque', { id: chiffres.emplacement.id }) : chiffres.lieu ? locationLabel(chiffres.lieu, touche.forme) : '';
  const { blessures } = chiffres;
  const aTirer = chiffres.relance === 'aTirer';
  const lieu = aTirer ? t('touche.nouvelleLocalisationATirer') : nomme && chiffres.relance ? t('touche.nouvelleLocalisation', { lieu: nomme }) : nomme;
  const localisee = lieu ? t('touche.localisee', { tete, lieu }) : tete;
  if (sansPrise === 'sauvegarde') return t('touche.sauvegarde', { tete: localisee });
  if (touche.immunite) return t('touche.immunite', { tete: localisee, type: refLabel('damageTypes', { id: touche.immunite }) });
  const damage = chiffres.degats * (touche.siege ?? touche.fragile?.facteur ?? 1);
  const degats = touche.siege ? t('touche.degatsDoubles', { degats: chiffres.degats, total: damage })
    : touche.fragile ? t('touche.degatsFragiles', { degats: chiffres.degats, facteur: touche.fragile.facteur, amelioration: refLabel('navalTraits', { id: touche.fragile.amelioration }), total: damage }) : damage;
  const phrase = sansPrise || transferee ? localisee : aTirer || blessures === undefined ? t('touche.degatsSeuls', { tete: localisee, degats }) : t('touche.chiffree', { tete: localisee, degats, absorbes: damage - blessures, mitigation: libelleDeMitigation(touche), blessures });
  const dite = ponctuee(chiffres.critique ? t('touche.critique', { phrase }) : phrase);
  // LDB 14 l.157
  return sansPrise === 'empoignade' ? `${dite} ${t('cf.debutDEmpoignade', { name: touche.attaquant, foe: touche.cible })}` : dite;
}

/** La phrase d'un incident du coup, sur les noms du coup. LDB 14 l.104, l.114 ; LDB 43 l.107 ; LDB 47 l.275 */
export function texteDeLIncident(i: IncidentDuCoup, attaquant: PlayerText, cible: PlayerText | null): string {
  const visee = (): PlayerText => garanti(cible, i.genre, 'cible du coup');
  switch (i.genre) {
    case 'tirDansLeTas': return t('cf.touchePerdue', { name: visee(), rescued: i.reussiteDueAuBonus ? t('cf.reussiteDueAuBonus') : '' });
    case 'tirDevieDansLaMelee': return t('cf.touchePerdueEnMelee', { name: visee() });
    case 'renvoi': return i.sur ? t('cf.coupRenvoye', { name: i.sur }) : t('cf.coupRenvoyePerdu');
    case 'riposte': return t('cf.riposte', { name: attaquant });
    case 'reactionDeBouclier': return t('cf.reactionDeBouclierDegats', { name: attaquant, foe: visee() });
    case 'reveil': return t('cf.reveilDuDormeur', { name: attaquant, foe: visee() });
    case 'martyr': return t('cf.martyrEncaisse', { priest: i.pretre, name: visee() });
  }
}

const caracteristiquesTirees = (tirees: Record<(typeof CHAR_KEYS)[number], number>): string =>
  CHAR_KEYS.filter((k) => tirees[k] > 0).map((k) => `${CHAR_LABELS[k]} ${tirees[k]}`).join(', ');

/** Le texte de ce que devient le facteur environnemental `label` d'une bataille de masse. ADE II 29 l.200-213 */
function texteDeLAlea(detail: Extract<Extract<EntreeDuJournal, { sorte: 'donnee' }>['detail'], { nature: 'aleaDeBataille' }>, label: string): string {
  switch (detail.suite) {
    case undefined: return t('mbf.hazard', { label });
    case 'releve': return t('mbf.hazard.releve', { label, puissance: detail.puissance });
    case 'finira': return t('mbf.hazard.finira', { label, rounds: detail.rounds });
    case 'surLEnnemi': return t('mbf.hazard.surLEnnemi', { label });
    case 'fini': return t(detail.puissance ? 'mbf.hazard.fini.puissance' : 'mbf.hazard.fini', { label, puissance: detail.puissance });
  }
}

const OUVRAGE_AU_TRAVAIL = { commande: 'if.ouvrageCommande', recommence: 'if.ouvrageRecommence', enRetard: 'if.ouvrageEnRetard' } as const;
export function texteDeDonnee(e: Extract<EntreeDuJournal, { sorte: 'donnee' }>): string {
  const { cible, detail } = e;
  const libelle = (): string => libelleDeLaCible(cible);
  switch (detail?.nature) {
    case undefined: return libelle();
    case 'evenementRegional': return t('if.regionalLine', { roll: detail.jet, label: detail.libelle });
    case 'rangeeCommune': return ponctuee(t('eff.tirageCommun.ligne', { roll: detail.jet, label: detail.libelle }));
    case 'employeDisparu': return t('gages.depart.escroc', { name: libelle() });
    case 'conscienceTiree': return t('gages.conscience', { name: detail.nom, roll: detail.jet, label: libelle() });
    case 'defautDeRune': {
      const noms = { objet: detail.objet, rune: cible.category === 'qualities' ? libelle() : t('rune.inconnue') };
      if (detail.moment === 'revele') return t('rune.defaut.revele', { ...noms, issue: t(`rune.defaut.${detail.issue}`), jet: detail.jet ?? 0 });
      if (detail.moment === 'reveil') return t('rune.defaut.reveil', noms);
      if (detail.moment === 'usure') return t(detail.brise ? 'rune.defaut.brise' : 'rune.defaut.degat', noms);
      return t(detail.issue === 'consumee' ? 'rune.defaut.fin.consumee' : 'rune.defaut.fin', noms);
    }
    case 'recolteSansRegion': return t('if.marcheRegionInconnue');
    case 'prixDesAlimentsSansRegion': return t('refus.prixDesAlimentsRegionInconnue');
    case 'prose': return codexLookupById(cible.category, cible.id)?.desc ?? libelle();
    case 'revele': return t('op.revele', { name: detail.nom, label: libelle() });
    case 'especeTiree': return t('crea.journal.especeTiree', { jet: detail.jet, espece: libelle() });
    case 'carriereTiree': return t('crea.journal.carriereTiree', { jet: detail.jet, carriere: libelle() });
    case 'mutationTiree': return t('crea.journal.mutationTiree', { jet: detail.jet, mutation: libelle() });
    case 'signeTire': return t('crea.journal.signeTire', { jet: detail.jet, signe: libelle() });
    case 'astreTire': return detail.demeure
      ? t('crea.journal.demeureTiree', { jet: detail.jet, demeure: refLabel('celestialHouses', { id: detail.demeure }), signe: libelle() })
      : t('crea.journal.ascendantTire', { jet: detail.jet, signe: libelle() });
    case 'talentTire': return t('crea.journal.talentTire', { jet: detail.jet, talent: libelleDeLaCible({ ...cible, spec: detail.spec }) });
    case 'destinee': return t('if.destineePredite', { name: detail.nom, label: libelle() });
    case 'prophetieDeDestinee': return t('instructionDestinee.prophetie', {
      prediction: 'rangee' in detail ? codexLookupById('effectTableRows', detail.rangee)?.desc ?? refLabel('effectTableRows', { id: detail.rangee }) : detail.prediction,
    });
    case 'causeDeDestinee': return t('instructionDestinee.cause', { cause: texteDeLaCause(detail) });
    case 'disciplineApprise': return t('if.disciplineApprise', { animal: detail.animal, discipline: libelle() });
    case 'disciplinePerdue': return t('if.disciplinePerdue', { animal: detail.animal, discipline: libelle() });
    case 'beteLiee': return t('if.beteLiee', { animal: detail.animal, maitre: detail.maitre, lien: libelle(), caracteristiques: caracteristiquesTirees(detail.caracteristiques) });
    case 'familierCree': return t('if.familierCree', { animal: detail.animal, maitre: detail.maitre, caracteristiques: caracteristiquesTirees(detail.caracteristiques) });
    case 'activiteOfferteAuFamilier': return t('if.activiteOfferteAuFamilier', { nom: detail.nom, activites: detail.activites.map((id) => refLabel('activities', { id })).join(', ') });
    case 'beteEnFuite': return t('if.montureEnFuite', { animal: detail.animal, proprietaire: detail.proprietaire });
    case 'beteConvalescente': return t(detail.guerie ? 'bete.guerie' : 'bete.convalescente', { animal: detail.animal });
    case 'objetAmeliore': return t('if.objetAmeliore', { name: detail.nom, objet: detail.objet, qualite: libelle() });
    case 'activiteEnAttente': return t('if.activiteEnAttente', { name: detail.nom, activite: libelle(), autres: detail.autres.join(', ') });
    case 'accueilRefuse': return t(detail.exceptions ? 'if.accueilRestreint' : 'if.nonAccueilli', { name: detail.nom });
    case 'problemeDeVehicule': return t('tf.problemeDeVehicule', { vehicule: detail.vehicule, label: libelle() });
    case 'sequelleDeMonte': return t(detail.levee ? 'mt.incidentLeve' : 'mt.incident', { mount: detail.animal, label: libelle() });
    case 'integrite': return t(`integrite.${detail.issue}`, { risque: detail.risque, jet: detail.jet, score: detail.score, total: detail.jet + detail.score, palier: detail.palier });
    case 'degagement': return t(detail.reussi ? 'integrite.degage' : 'integrite.enseveli', { dr: detail.dr, cible: detail.cible });
    case 'occupantEnMain': return t('op.occupantEnMain', { bruit: detail.bruit, objet: libelle() });
    case 'fretApporte': return t('op.fretApporte', { enc: detail.enc, cargo: libelle(), lieu: detail.lieu });
    case 'etablissementBati': return t('eff.batir.bati', { sorte: libelle(), lieu: detail.lieu });
    case 'etablissementDetruit': return t('eff.destructions.detruit', { sorte: libelle(), lieu: detail.lieu });
    case 'ravitaillementEnPlus': return t('eff.ravitaillementEnPlus', { sorte: libelle(), lieu: detail.lieu });
    case 'perche': return t(detail.redescend ? 'ecrasement.redescend' : 'ecrasement.perche', { name: detail.nom, m: detail.hauteur });
    case 'coqueSinistree': return t('eff.sinistreDesCoques.detruite', { nom: detail.nom });
    case 'ouvrageAuTravail': return t(OUVRAGE_AU_TRAVAIL[detail.etat], { name: detail.nom, objet: libelle(), semaines: detail.semaines });
    case 'detteRemboursee': return t(detail.reste > 0 ? 'entreprise.remboursee' : 'entreprise.detteSoldee', { name: detail.nom, entreprise: libelle(), montant: formatMoney(fromBrass(detail.montant)), reste: formatMoney(fromBrass(detail.reste)) });
    case 'interetPaye': return t('entreprise.interetPaye', { entreprise: libelle(), montant: formatMoney(fromBrass(detail.montant)), creancier: detail.creancier });
    case 'interetMajore': return t('entreprise.interetMajore', { entreprise: libelle(), facteur: detail.facteur, creancier: detail.creancier });
    case 'entrepriseSaisie': return t('entreprise.saisie', { entreprise: libelle(), creancier: detail.creancier });
    case 'interetMultiplie': return t('entreprise.interetMultiplie', { entreprise: libelle(), facteur: detail.facteur, creancier: detail.creancier });
    case 'niveauPerdu': return t(detail.suspendu ? 'entreprise.niveauSuspendu' : 'entreprise.niveauPerdu', { entreprise: libelle() });
    case 'detteReduite': return t(detail.reste > 0 ? 'entreprise.detteReduite' : 'entreprise.detteEffacee', { entreprise: libelle(), montant: formatMoney(fromBrass(detail.montant)), reste: formatMoney(fromBrass(detail.reste)) });
    case 'entrepriseRachetee': return t(detail.nom === undefined ? 'entreprise.rachetee' : 'etablissement.rachete', { entreprise: libelle(), nom: detail.nom ?? '', montant: formatMoney(fromBrass(detail.montant)) });
    case 'marquePosee': return t(detail.compte === undefined ? 'marque.posee' : 'marque.comptee', { sorte: libelle(), marque: detail.marque, compte: detail.compte ?? '' });
    case 'gensAbsents': return t('marque.absents', { sorte: libelle(), marque: detail.marque, n: detail.n });
    case 'rival': return t(`entreprise.rival.${detail.etat}`, { sorte: libelle(), lieu: detail.lieu, niveau: detail.niveau });
    case 'gensDuRival': return t(`entreprise.rival.${detail.geste}`, { sorte: libelle(), marque: detail.marque, n: detail.n });
    case 'consacre': return t(`entreprise.consacre.${detail.quoi}`, { entreprise: libelle(), a: detail.a });
    case 'bienDEntreprise': return t(`entreprise.bien.${detail.fait}`, { entreprise: libelle(), bien: detail.bien }) + (detail.par ? t('entreprise.bien.par', { par: detail.par }) : '.');
    case 'biensPerdus': return t('entreprise.biensPerdus', { entreprise: libelle(), n: detail.n });
    case 'gensPromus': return t('marque.promus', { sorte: libelle(), marque: detail.marque, n: detail.n });
    case 'marqueLevee': return t(detail.reste === undefined ? 'marque.levee' : 'marque.reduite', { sorte: libelle(), marque: detail.marque, perdus: detail.perdus ?? '', reste: detail.reste ?? '' });
    case 'exploitationReglee': return t('exploitation.reglee', { sorte: libelle(), gains: formatMoney(fromBrass(detail.gains)), charges: formatMoney(fromBrass(detail.charges)) })
      + (detail.part ? t('exploitation.part', { part: formatMoney(fromBrass(detail.part)) }) : '') + (detail.impaye ? t('exploitation.impaye', { impaye: formatMoney(fromBrass(detail.impaye)) }) : '');
    case 'detention': {
      const sujet = { nom: detail.nom, lieu: detail.lieu };
      if (detail.jours !== undefined) return t(`justice.detention.${detail.geole}.jours`, { ...sujet, jours: detail.jours });
      return detail.amende !== undefined ? t(`justice.detention.${detail.geole}.amende`, { ...sujet, montant: formatMoney(fromBrass(detail.amende)) }) : t(`justice.detention.${detail.geole}.aVie`, sujet);
    }
    case 'liberation': return t('justice.liberation', { nom: detail.nom, lieu: detail.lieu });
    case 'horsLaLoi': return t('justice.horsLaLoi', { nom: detail.nom, lieu: detail.lieu });
    case 'acquittement': return t('justice.acquittement', { nom: detail.nom });
    case 'mandat': return t('justice.mandat', { nom: detail.nom, lieu: detail.lieu, montant: formatMoney(fromBrass(detail.montant)) });
    case 'condamnation': return t('justice.condamnation', { nom: detail.nom, gravite: libelleDeValeur(graviteSchema, detail.gravite).toLowerCase() });
    case 'contact': return t(`contact.${detail.fait}`, {
      nom: detail.nom, sorte: libelle(), lieu: detail.lieu,
      service: libelleDeValeur(serviceDuContactSchema, detail.service).toLowerCase(), relation: libelleDeValeur(relationDuContactSchema, detail.relation).toLowerCase(),
    });
    case 'renseignement': return t(`renseignement.${detail.fait}`, { nom: detail.nom, cible: detail.cible, fait: libelle() });
    case 'expert': return t('journal.expert', { nom: detail.nom, expert: detail.expert, metier: detail.metier });
    case 'adhesion': return t(`adhesion.${detail.fait}`, { nom: detail.nom, sorte: libelle(), lieu: detail.lieu });
    case 'quota': return t(detail.paye ? 'adhesion.quotaPaye' : 'adhesion.quotaDu', { nom: detail.nom, sorte: libelle(), montant: formatMoney(fromBrass(detail.montant)) });
    case 'creancierChange': return t('entreprise.creancierChange', { entreprise: libelle(), ancien: detail.ancien, creancier: detail.creancier });
    case 'statutDeSource': return t(detail.source === undefined ? 'entreprise.statutDesSources' : 'entreprise.statutDeSource', { entreprise: libelle(), source: detail.source ?? '', standing: avecSigne(detail.standing) });
    case 'sourceInventee': return t('entreprise.sourceInventee', { entreprise: libelle(), source: detail.source });
    case 'modDeGain': return t('entreprise.modDeGainPose', { entreprise: libelle(), mod: avecSigne(detail.mod) });
    case 'interetManque': return t('entreprise.interetManque', { entreprise: libelle(), montant: formatMoney(fromBrass(detail.montant)), creancier: detail.creancier, impayes: detail.impayes });
    case 'diviniteTiree': return detail.devots.length
      ? t('op.tirageDeDivinite', { dieu: libelle(), devots: detail.devots.join(', ') })
      : t('op.tirageDeDivinite.sansDevot', { dieu: libelle() });
    case 'meteoEnMer': return texteDeLaMeteoEnMer(detail);
    case 'ventDuFleuve': return texteDuVentDuFleuve(detail);
    case 'reperes': return detail.phare
      ? t('sv.orientationAuPhare', { dr: avecSigne(detail.dr), signal: libelleDeValeur(signalDuPortSchema, detail.phare.signal), bonus: detail.phare.dr, repere: detail.repere })
      : t('sv.orientation', { dr: avecSigne(detail.dr), repere: detail.repere });
    case 'zoneDeMer': return t('sv.zoneDeMer', { zone: detail.zone, dr: avecSigne(detail.dr), repere: detail.repere });
    case 'caleSurchargee': return t('port.overloaded', { pct: detail.pct, label: detail.palier, m: detail.m, dr: detail.dr });
    case 'changementDeCap': return detail.cote ? t('sv.courseChange', { side: t(`bord.${detail.cote}`), desc: detail.rangee }) : t(detail.dejaCompte ? 'sv.courseChangeDejaCompte' : 'sv.courseChangeSansDerive', { desc: detail.rangee });
    case 'maladresse': return t('journal.maladresse', { name: detail.nom, jet: detail.jet, effet: detail.libelle });
    case 'evenementDuHeros': return t('if.eventLine', { name: detail.nom, label: libelle() });
    case 'aleaDeBataille': return texteDeLAlea(detail, libelle());
    case 'modDeLaPeriode': {
      const event = libelleDeLEvenement(detail.rangee);
      if (detail.meilleurDeDeux) return t('if.eventRevenueMeilleur', { event });
      return detail.sur === 'revenus' ? t('if.eventRevenue', { event, pct: avecSigne(detail.pct) }) : t('if.eventBankPct', { event, pct: detail.pct });
    }
    case 'rencontreDuJour': return t(detail.survenue ? 'tf.rencontreSurvenue' : 'tf.sansRencontre');
    default: { const jamais: never = detail; return jamais; }
  }
}

/** La phrase de la météo du jour en mer `meteo`, le vent venant de `ventDe` au cap `cap`, à son allure (MDG 63 l.98-106) : le journal et l'écran du voyage. */
export function texteDeLaMeteoEnMer({ meteo, ventDe, cap }: { meteo: CielDeMer; ventDe: WindDirection; cap: WindDirection }): string {
  return t('sv.weatherOfDay', { weather: libelleDuCiel(meteo, catalogueDu({})), from: ventDe, heading: cap, aspect: libelleDeValeur(windAspectSchema, windAspect(cap, ventDe)) });
}

/** La phrase du vent du jour sur le fleuve, de force `force` (id de `windForces`) et de direction `direction` : le journal
 *  et l'écran du voyage. */
export function texteDuVentDuFleuve({ force, direction }: { force: string; direction: RiverWindDirId }): string {
  const dir = t(direction === 'arriere' ? 'fleuve.ventArriere' : direction === 'cote' ? 'fleuve.ventDeCote' : 'fleuve.ventContraire');
  return t('fleuve.ventDuJour', { force: riverForceLabel(force, catalogueDu({})), dir });
}

/** LE ton d'une entrée : celui du camp que vise un fait, différé ou non (`tonDuFait`), neutre pour une donnée,
 *  pour un dé, pour un tirage, pour une Blessure critique, pour un Critique de coque, pour un Critique de Structure, pour
 *  un Effondrement, pour une chute de passerelle, pour une qualité jugée, pour une Faveur, pour un échange de ravitaillement, pour une op
 *  sans objet, pour une conséquence perdue, pour une narration, pour des nouvelles apprises, pour une zone, pour un geste, pour un jalon de flux, pour une piste, pour une étape de Sort et pour le Round d'un Test étendu qui tient ; l'échec du
 *  groupe pour la méfiance d'un marchand, le verdict d'un Test d'équipage, et pour un Test étendu rompu ou échoué. */
export function tonDeLEntree(e: EntreeDuJournal): RecapTone {
  switch (e.sorte) {
    case 'fait': case 'differe': return tonDuFait(e.fait);
    case 'plaie': case 'revelation': return 'neutre';
    case 'donnee': case 'jet': case 'opposition': case 'de': case 'dePose': case 'lotDeDes': case 'tirages': case 'usageDeSeance': case 'coup': case 'incantation': case 'focalisation': case 'fiasco': case 'critique': case 'critiqueDeNavire': case 'critiqueDeStructure':
    case 'effondrementDeStructure': case 'chuteDeLaPasserelle': case 'pieceTombee': case 'tour': case 'grappin': case 'qualiteJugee': case 'repasDuTalent': case 'alliePerdu': case 'corruptionDeRegion': case 'secret': case 'ravitaillementEchange': case 'etatDuLieu': case 'enfant': case 'faveur': case 'sansObjet': case 'refus': case 'sommeilDeRune': case 'consequencePerdue': case 'narration': case 'nouvelles': case 'zone': case 'geste': case 'jalon': case 'compte': case 'piste': case 'etapeDuSort': return 'neutre';
    case 'chirurgie': return 'neutre';
    case 'etendu': return e.echoue ? 'echec' : 'neutre';
    case 'testDEquipage': return e.reussi ? 'reussite' : 'echec';
    case 'jetCache': return 'neutre';
    case 'mefiance': case 'recolteVide': return 'echec';
  }
}

/** Le fragment « pendant <durée> » d'une durée bornée, vide sans durée ou pour une pose récurrente. */
export const fragmentPendant = (d?: DureeDuFait): string => (!d || 'parRound' in d ? '' : t('penitences' in d ? 'op.frag.jusquALEcheance' : 'op.frag.pendant', { dureeTxt: texteDeDuree(d), echeance: texteDeDuree(d) }));

/** Le fragment d'une durée bornée, en Rounds ou à l'horloge. */
export function texteDeDuree(d: Exclude<DureeDuFait, { parRound: number }>): string {
  if ('rencontre' in d) return t('op.frag.finDeRencontre');
  if ('penitences' in d) return jusquAuxPenitences(d.penitences);
  if ('minutes' in d) {
    const min = d.minutes;
    if (min >= MINUTES_PER_DAY) {
      const jours = Math.round(min / MINUTES_PER_DAY);
      return t('op.frag.jours', { n: jours });
    }
    const heures = Math.round(min / 60);
    return min >= 60 ? t('op.frag.heures', { n: heures }) : t('op.frag.minutes', { n: min });
  }
  return t('op.frag.plafondDeRounds', { n: d.rounds });
}

/** Le fragment de la source d'un fait, vide sans elle. */
export const fragmentDeSource = (source: string | undefined): string => (source ? t('op.frag.source', { src: source }) : '');

export function texteDEtat(f: FaitDEtat, name: string, source: string | undefined): string {
  const cond = conditionLabel(f.id);
  const d = f.duree;
  if (f.porte) {
    const src = f.porte.src ? libelleDeLaCible(f.porte.src) : t('cond.derivedSrcFallback');
    if (f.valeur <= 0) return t('cond.derivedLoss', { name, cond, src });
    return t('cond.derivedGain', { name, cond, src, duree: d && !('parRound' in d) ? ` (${texteDeDuree(d)})` : '' });
  }
  if (f.verrouLeve) return t(f.valeur < 0 ? 'cond.lockReleased' : 'cond.lockLifted', { name, cond });
  const src = fragmentDeSource(source);
  if (f.valeur < 0) return t('op.etatRetire', { name, what: f.tous ? t('op.etatsTous') : t('op.etatsCertains', { n: -f.valeur }), cond, src });
  if (d && 'parRound' in d) return t('op.etatParRound', { name, v: d.parRound, cond, src });
  const v = f.valeur;
  if (d) return t('op.etatTemporaire', { name, v, cond, roundsTxt: texteDeDuree(d), src });
  return t('op.etat', { name, v, cond, src });
}

export function texteDesBlessures(f: FaitDeBlessures, name: string, source: string | undefined): string {
  if (f.valeur === 0) return t('op.soinNul', { name });
  if (f.valeur > 0) return t(f.vol ? 'op.volDeVie' : 'op.soin', { name, n: f.valeur });
  const m = f.mitigation;
  const mitig = m == null ? '' : m === 'sans' ? t('op.frag.sansAttenuation')
    : ` (${m.pa === 'touches' ? t('op.frag.paTouches') : t('op.frag.paIgnores')}, ${m.be === 'deduit' ? t('op.frag.beDeduit') : t('op.frag.beIgnore')})`;
  return t('op.blessures', { name, n: -f.valeur, mitig, src: fragmentDeSource(source) });
}

/** L'effet d'une séquelle, dérivé des ops de sa fiche : pénalités chiffrées regroupées par valeur, puis effets structurels
 *  (Mouvement, main, sens) ; vide si la fiche n'en déclare aucun. */
function effetDeLaFiche(fiche: string): string {
  const parMod = new Map<number, string[]>();
  const autres: string[] = [];
  for (const o of traumaFicheById(fiche).ops ?? []) {
    if (o.op === 'charMod') parMod.set(o.mod, [...(parMod.get(o.mod) ?? []), CHAR_LABELS[o.characteristic]]);
    else if (o.op === 'skillMod') parMod.set(o.mod, [...(parMod.get(o.mod) ?? []), refLabel('skills', o.skill)]);
    else if (o.op === 'moveScale') autres.push(t('tra.effetMouvement'));
    else if (o.op === 'maxWeaponHands') autres.push(t('tra.effetUneMain'));
    else if (o.op === 'senseLoss' && (o.sense === 'vue' || o.sense === 'ouie')) autres.push(t(o.sense === 'vue' ? 'tra.effetVue' : 'tra.effetOuie'));
  }
  const chiffres = [...parMod].map(([mod, noms]) => t('tra.effetMod', { n: avecSigne(mod), noms: noms.join(', ') }));
  return [...chiffres, ...autres].join(' · ');
}

/** Le libellé de ce qu'un fait de séquelle nomme : sa fiche, ou la marque de son critique. */
export const libelleDuTraumatisme = (x: FaitDeSequelle['fiches'][number]): string =>
  ('marque' in x ? x.marque : libelleDeSequelle(traumaFicheById(x.fiche)));

/** La phrase d'une étape de convalescence. LDB 18 l.202, l.220, l.229 ; CRB 038 l.240 */
function texteDeConvalescence(e: EtapeDeConvalescence, de: Record<'name' | 'label' | 'loc', string>): string {
  switch (e.etape) {
    case 'remission': return t(e.crb ? 'tra.remissionCrb' : 'tra.remission', de);
    case 'reduite': return t('tra.fractureSet', de);
    case 'raccourcie': return t('tra.recoveryShortened', { ...de, jours: e.jours, reste: e.reste });
    case 'diagnostiquee': return t('tra.tornDiagnosed', { ...de, reste: e.reste });
    case 'soinManque': return t('tra.treatFailed', de);
  }
}

/** La phrase d'une pose de séquelles, ses fiches jointes, chacune précédée de ses unités au-delà d'une ; d'une escalade,
 *  la séquelle atteinte, son effet et ce qui l'atteint (LDB 18 l.249, l.271, l.275). */
export function texteDeSequelle(f: FaitDeSequelle, name: string): string {
  const loc = locationLabel(f.localisation, f.forme);
  if ('convalescence' in f) return texteDeConvalescence(f.convalescence, { name, label: libelleDuTraumatisme(f.fiches[0]), loc });
  if (f.valeur < 0) return t('tra.recovered', { name, label: listeEt(f.fiches.map(libelleDuTraumatisme)), loc });
  if (!('cumul' in f && f.cumul)) {
    const label = listeEt(f.fiches.map((x) => `${'unites' in x && x.unites > 1 ? t('op.sequelle.unites', { n: x.unites }) : ''}${libelleDuTraumatisme(x)}`));
    return t('op.sequelle', { name, label, loc });
  }
  const [{ fiche: atteinte }] = f.fiches;
  const fiche = traumaFicheById(atteinte);
  const source = traumaFicheById(f.cumul.de);
  const label = source.cumul?.portee === 'localisation' ? t('tra.locSuffix', { label: libelleDeSequelle(fiche), loc }) : libelleDeSequelle(fiche);
  const effet = effetDeLaFiche(atteinte);
  return t(effet ? 'tra.cumulEscalated' : 'tra.cumulEscalatedPlain', { name, count: f.cumul.nombre, source: libelleDeSequelle(source), label, effet });
}

export const TEXTE_DE_PRIVATION = {
  faim: { tombe: 'prov.starving', aggrave: 'prov.wasting', sort: 'prov.fedAgain' },
  soif: { tombe: 'prov.parched', aggrave: 'prov.dehydrating', sort: 'prov.quenched' },
  froid: { tombe: 'exp.shivers', aggrave: 'exp.frozen' },
  chaleur: { tombe: 'exp.heatstruck', aggrave: 'exp.overwhelmed' },
  air: { tombe: 'suff.noAir', souffle: 'suff.holding', roundsAvantMort: 'suff.countdown' },
} satisfies Record<'faim' | 'soif', Record<'tombe' | 'aggrave' | 'sort', MsgKey>> & Record<'froid' | 'chaleur', Record<'tombe' | 'aggrave', MsgKey>>
  & Record<'air', Record<'tombe' | 'souffle' | 'roundsAvantMort', MsgKey>> & Record<Extract<FaitApplique, { genre: 'privation' }>['besoin'], object>;

/** Les dés d'un jet, nommés sans compte pour un seul. */
export const nomDesDes = (d: Extract<EntreeDuJournal, { sorte: 'dePose' }>['des']): string => `${d.n > 1 ? d.n : ''}d${d.sides}`;

/** La phrase d'une Exposition : les heures avant la mort, sa pénalité, ou le Désavantage qu'elle impose au régime du cœur 5e. LDB 18 l.328, l.332 ;
 *  CRB 037 l.57-59 */
export function texteDExposition(f: Extract<FaitApplique, { genre: 'privation'; besoin: 'froid' | 'chaleur' }>, name: string): string {
  if ('heuresAvantMort' in f) return t('exp.heuresAvantMort', { name, heures: f.heuresAvantMort });
  if (f.desavantage) {
    const cause = t(f.besoin === 'froid' ? 'exp.labelFroid' : 'exp.labelChaleur');
    return t('exp.desavantage', { name, cause, tests: f.aggrave ? t('exp.tousLesTests') : exposureFirstFailChars(f.besoin) });
  }
  const textes = TEXTE_DE_PRIVATION[f.besoin];
  return f.aggrave
    ? t(textes.aggrave, { name, caracs: SECOND_FAIL[f.besoin].map((k) => CHAR_LABELS[k]).join('/') })
    : t(textes.tombe, { name, caracs: exposureFirstFailChars(f.besoin) });
}

/** La phrase d'une privation d'air : privé d'air, le souffle qui reste, ou les Rounds avant la mort. LDB 18 l.342-344 */
export function texteDuManqueDAir(f: Extract<FaitApplique, { genre: 'privation'; besoin: 'air' }>, name: string): string {
  const textes = TEXTE_DE_PRIVATION.air;
  if ('souffle' in f) return t(textes.souffle, { name, s: f.souffle });
  if ('roundsAvantMort' in f) return t(textes.roundsAvantMort, { name, n: f.roundsAvantMort });
  return t(textes.tombe, { name });
}

/** La phrase d'une maladie par son issue. LDB 20 l.10-14, l.170, l.194 ; EDOC 052 l.73 */
export function texteDeMaladie(f: Extract<FaitApplique, { genre: 'maladie' }>, name: string): string {
  const disease = refLabel('maladies', { id: f.id });
  switch (f.issue) {
    case 'perteLocalisee': return t(f.perdue ? 'journal.maladie.perteLocalisee.perdue' : 'journal.maladie.perteLocalisee', { name, disease, echecs: f.echecs, localisation: locationLabel(f.localisation) });
    case 'aggravee': case 'muee': return t(`journal.maladie.${f.issue}`, { name, disease, vers: refLabel('maladies', { id: f.vers }) });
    case 'incisee': return t('journal.maladie.incisee', { name, disease, symptome: refLabel('symptoms', { id: f.symptome }) });
    default: return t(`journal.maladie.${f.issue}`, { name, disease });
  }
}

/** La phrase d'une Durée de maladie allongée, raccourcie ou inchangée. EDOC 052 l.73 ; LDB 41 l.84 ; LDB 20 l.194 */
export function texteDeDureeDeMaladie(f: FaitDeDureeDeMaladie, name: string): string {
  const disease = refLabel('maladies', { id: f.id });
  if (f.valeur > 0) return t('dz.persists', { name, disease, days: f.valeur });
  if (f.valeur < 0) return t('rest.diseaseShortened', { name, disease, days: -f.valeur });
  return t('rest.diseaseUnchanged', { name, disease });
}

/** La phrase d'un Test de Résistance à l'alcool raté : les échecs et leur pénalité, puis la rangée du Tableau d'Ivresse
 *  tirée, son texte lu au Codex (AGENTS.md règle 5), son libellé sans texte ; ou celle du dessoûlage et de son délai.
 *  LDB 09 l.473, l.483 ; CRB 028 l.212 */
export function texteDIvresse(f: FaitDIvresse, name: string): string {
  if (f.valeur === -1) return t('drunk.soberUp', { name, duree: texteDeDuree(f.duree) });
  const ivre = f.ivre === undefined ? undefined : rangeeDIvresse(f.ivre);
  const etat = ivre && t('drunk.isDrunk', { name, desc: ivre.desc ?? ivre.label });
  if (f.valeur === 0) return garanti(etat, f.ivre, 'rangée d’un Ivre');
  const parMalus = new Map<number, CharKey[]>();
  for (const key of CHAR_KEYS) if (f.malus[key]) parMalus.set(f.malus[key], [...(parMalus.get(f.malus[key]) ?? []), key]);
  const malus = [...parMalus].map(([n, keys]) => t('drunk.malus', { malus: avecSigne(n), caracteristiques: listeEt(keys.map((k) => charAbr(k, catalogueDuProcessus()))) })).join('');
  const echecs = t('drunk.failedTest', { name, n: f.total, malus });
  return etat ? `${echecs} ${etat}` : echecs;
}

/** La phrase d'un objet tenu par l'issue d'un fait d'objet ; `null` : un objet sauvé par son dé, que sa rangée dit. */
const TEXTE_DE_L_OBJET_TENU = {
  usee: 'journal.objet.usee', brisee: 'journal.objet.brisee', lachee: 'journal.objet.lachee', perdue: 'journal.objet.perdue',
  intacte: 'journal.objet.intacte', epargnee: 'journal.objet.epargnee', sauvee: null, imperdable: 'journal.objet.imperdable',
  bloquee: 'journal.objet.bloquee', debloquee: 'journal.objet.debloquee',
} as const satisfies Record<IssueDObjet, MsgKey | null>;

/** La phrase d'un fait d'objet : la pièce d'armure par sa Localisation, l'objet tenu par son nom ; `null` pour un objet
 *  sauvé par son dé. */
export function texteDObjet(f: FaitDObjet, name: string): string | null {
  if (surUnePieceDArmure(f)) return t(`journal.objet.armure.${f.issue}`, { name, lieu: locationLabel(f.objet.armure, f.forme) });
  const objet = f.objet.nom;
  switch (f.issue) {
    case 'identifiee': return f.magie ? t('journal.objet.identifiee.magie', { name, objet })
      : f.apprises ? t('journal.objet.identifiee.apprises', { name, objet, apprises: texteDesQualites(f.apprises) }) : t('journal.objet.identifiee', { name, objet });
    case 'reconnues': return t('journal.objet.reconnues', { name, objet, apprises: texteDesQualites(f.apprises) });
    case 'evaluee': return f.inconnu ? t('journal.objet.evaluee.inconnu', { name, objet }) : f.estimation
      ? t('journal.objet.evaluee', { name, objet, estimation: texteDeLEstimation(f.estimation) })
      : t('journal.objet.evaluee.sansPrix', { name, objet });
    case 'menacee': return t('journal.objet.menacee', { name, objet, lieu: locationLabel(f.lieu) });
    case 'magique': return f.apprises ? t('journal.objet.magique.apprises', { name, objet, apprises: texteDesQualites(f.apprises) }) : t('journal.objet.magique', { name, objet });
    case 'sansAura': return t('journal.objet.sansAura', { name, objet });
    case 'dressageJuge': return f.dressages.length
      ? t('journal.objet.dressageJuge', { name, objet, dressages: f.dressages.map((d) => refLabel('traits', d)).join(', ') })
      : t('journal.objet.dressageJuge.aucun', { name, objet });
    case 'factureJugee': return f.defauts.length
      ? t('journal.objet.factureJugee', { name, objet, defauts: f.defauts.map((d) => refLabel('qualities', d)).join(', ') })
      : t('journal.objet.factureJugee.aucun', { name, objet });
    case 'meprise': return f.soupcons
      ? t('journal.objet.meprise.soupcons', { name, objet, soupcons: texteDesQualites(f.soupcons) })
      : t('journal.objet.meprise', { name, objet });
    case 'bien': return t('journal.objet.bien', { name, objet });
    case 'mal': return t('journal.objet.mal', { name, objet });
    case 'non': return t('journal.objet.non', { name, objet });
    case 'reparee': return f.pa === undefined ? t('mf.reparationFaite', { name, objet }) : t('journal.objet.reparee', { name, objet, n: f.pa });
    case 'ajustee':
      if (f.pa === undefined) return t('mf.ajustementFait', { name, objet });
      if (f.reste !== undefined) return t('journal.objet.ajustement', { name, objet, n: f.pa, reste: f.reste });
      return f.pour === undefined ? t('journal.objet.ajustee', { name, objet }) : t('journal.objet.ajustee.pour', { name, objet, pour: f.pour });
    default: {
      const cle = TEXTE_DE_L_OBJET_TENU[f.issue];
      return cle && t(cle, { name, objet });
    }
  }
}

/** L'estimation d'une Évaluation : sa valeur, ou sa fourchette. LDB 59 l.41 */
export const texteDeLEstimation = ({ min, max }: { min: number; max: number }): string =>
  (min === max ? argent(min) : t('mf.fourchetteDEstimation', { min: argent(min), max: argent(max) }));

/** Les Qualités `qualites`, citées et énumérées. */
export const texteDesQualites = (qualites: readonly { id: string; arg?: string }[]): string =>
  listeEt(qualites.map((q) => t('codex.guillemets', { nom: qualityRefLabel(q, catalogueDu({})) })));

/** La phrase d'une désignation : l'option d'un emplacement de carrière, le Sort d'un composant lié, la personne désignée
 *  par ce qui applique son lot. LDB 09 l.34-44 ; LDB 46 l.116 ; VDM 63 l.78 */
export function texteDeDesignation(d: Extract<FaitApplique, { genre: 'designation' }>['designe'], name: string, source: string | undefined): string {
  switch (d.quoi) {
    case 'creneau': return t('journal.designation.creneau', { name, label: 'competence' in d ? refLabel('skills', d.competence) : refLabel('talents', d.talent) });
    case 'composant': return t('journal.designation.composant', { name, objet: d.objet.nom, spell: refLabel('spells', d.sort) });
    case 'copie': return t('journal.designation.copie', { name, objet: d.objet.nom, spell: refLabel('spells', d.sort) });
    case 'domaine': return t('journal.designation.domaine', { name, objet: d.objet.nom, domaine: refLabel('domains', d.domaine) });
    case 'personne': return t('journal.designation.personne', { name, personne: d.personne.nom, src: nomDeSource({ label: source }) });
    case 'nom': return t('journal.designation.nom', { name, nom: d.nom });
  }
}

/** Ce qui s'est acquis, par son seul nom. */
export function nomDeLAcquis(a: Acquis): string {
  switch (a.quoi) {
    case 'caracteristique': return CHAR_LABELS[a.caracteristique.id];
    case 'competence': return refLabel('skills', a.competence);
    case 'talent': case 'talentQuitte': return refLabel('talents', a.talent);
    case 'sort': return refLabel('spells', a.sort);
    case 'prodige': return refLabel('petitsProdiges', a.prodige);
    case 'main': return t('ecran.bilan.main');
    case 'maitrise': case 'palier': return a.objet.nom;
    case 'carriere': case 'passage': return a.carriere.nom;
  }
}
