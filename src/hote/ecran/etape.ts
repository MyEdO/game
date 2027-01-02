import {
  CHAR_LABELS,
  conditionLabel,
  formatMoney,
  fromBrass,
  faitsDeLEtape,
  tonDuFait,
  expositionEnJeu,
  porteurParId,
  locationLabel,
  refLabel,
  nomDeLObjetOuvre,
  traumaFicheById,
  codexLookupById,
  porteurEnVue,
  humanizeLevee,
  opRow,
  toBrass,
} from '../../noyau/index';
import type { Catalogue, EtapeDeConvalescence, FaitApplique, EntreeDuJournal, Jeu } from '../../noyau/index';
import { avecSigne } from '../../lib/avecSigne';
import { listeEt, t } from '../../i18n';
import { garanti } from '../../lib/garanti';
import { libelleDeLaSource } from '../desAuJournal';
import { RESERVES, libelleDeLObjetPossede, texteAuSiege, seLitAuSiege, redigerSansRattache } from '../journal';
import { libelleDuTraumatisme, texteDeDuree, texteDeLEstimation, texteDesQualites, tonDeLEntree } from '../recitDuCoup';
import { sansRenvoiDePage } from '../../lib/sansRenvoiDePage';
import { ligne, partsDeBourse, puce, puceDElan, puceDeStatut, entite } from '../elements';
import type { Element, Puce, Ton } from '../elements';
import { LIBELLE_DE_PRIVATION } from './finDuCombat';

/** Ce que chaque héros paiera de l'option retenue au choix en cours, à défaut de la plus chère des options ouvertes. MyEdO/game#3004 */
export function partsDuChoix(etat: Jeu & { readonly catalogue?: Catalogue }, cle: string): Element[] {
  const pc = etat.pendingCascade, e = pc?.participants[pc.cursor];
  if (cle !== 'cascade' || !e?.options) return [];
  const [commune] = e.options.filter((o) => !o.refus && (e.chosen === undefined || o.key === e.chosen)).flatMap((o) => o.commune ?? [])
    .sort((a, b) => toBrass(b.montant) - toBrass(a.montant));
  return commune ? [ligne('commune', t('ecran.etape.chacunPaie')), ...partsDeBourse(etat, commune.depense, commune.montant)] : [];
}

/** Ce qui expose à la Corruption et ce que coûte chaque issue du Test, le dé à jeter. LDB 19 l.29-58 */
export function corruptionEnJeu(etat: Jeu & { readonly catalogue?: Catalogue }, cle: string): Element[] {
  const f = cle === 'cascade' ? expositionEnJeu(etat) : null;
  if (!f || !etat.pendingCascade!.participants[etat.pendingCascade!.cursor].participants!.some((r) => porteurEnVue(etat, r.id))) return [];
  const issue = ({ reussi, de, a }: (typeof f.issues)[number]): string => {
    if (!reussi) return t('ecran.jet.echec');
    if (a === undefined) return de ? t('ecran.corruption.reussiteDes', { de }) : t('ecran.jet.reussite');
    return a === de ? t('ecran.corruption.reussiteA', { de }) : t('ecran.corruption.reussiteDe', { de, a });
  };
  return [
    ...(f.origine ? [ligne('corruption/enjeu', t('ecran.corruption.origine', { origine: f.origine }))] : []),
    entite('enjeu', t('ecran.corruption.decide'), f.issues.map((x, k) =>
      puce(`issue/${k}`, issue(x), x.points ? t('ecran.corruption.points', { n: x.points }) : t('ecran.corruption.aucun')))),
  ];
}

/** La puce d'une désignation : l'option retenue pour l'emplacement de carrière, le composant et son Sort, la personne
 *  désignée. LDB 09 l.34-44 ; LDB 46 l.116 ; VDM 63 l.78 */
function puceDeDesignation(d: Extract<FaitVisible, { genre: 'designation' }>['designe'], cle: string, ton: Ton): Puce {
  switch (d.quoi) {
    case 'creneau': return puce(cle, 'competence' in d ? refLabel('skills', d.competence) : refLabel('talents', d.talent), t('ecran.designation.creneau'), null, ton);
    case 'composant': return puce(cle, d.objet.nom, t('ecran.designation.composant', { spell: refLabel('spells', d.sort) }), null, ton);
    case 'copie': return puce(cle, d.objet.nom, t('ecran.designation.copie', { spell: refLabel('spells', d.sort) }), null, ton);
    case 'domaine': return puce(cle, d.objet.nom, t('ecran.designation.domaine', { domaine: refLabel('domains', d.domaine) }), null, ton);
    case 'personne': return puce(cle, t('ecran.designation.personne'), d.personne.nom, null, ton);
    case 'nom': return puce(cle, t('ecran.designation.nom'), d.nom, null, ton);
  }
}

/** La puce d'une progression acquise : ce qu'elle acquiert et son gain, le Niveau d'une carrière, le palier d'une
 *  prothèse. LDB 07 l.91-148 ; LDB 46 l.14-20 ; CRB 038 l.280 ; LDB 73 l.19, l.23 */
function puceDAcquis(a: Extract<FaitVisible, { genre: 'acquis' }>['acquis'], cle: string, ton: Ton): Puce {
  const gain = avecSigne(1);
  switch (a.quoi) {
    case 'caracteristique': return puce(cle, CHAR_LABELS[a.caracteristique.id], gain, null, ton);
    case 'competence': return puce(cle, refLabel('skills', a.competence), gain, null, ton);
    case 'talent': return puce(cle, refLabel('talents', a.talent), gain, null, ton);
    case 'talentQuitte': return puce(cle, refLabel('talents', a.talent), avecSigne(-1), null, ton);
    case 'sort': return puce(cle, refLabel('spells', a.sort), gain, null, ton);
    case 'prodige': return puce(cle, refLabel('petitsProdiges', a.prodige), gain, null, ton);
    case 'main': return puce(cle, t('ecran.acquis.main'), gain, null, ton);
    case 'maitrise': return puce(cle, a.objet.nom, t('ecran.acquis.maitrise'), null, ton);
    case 'carriere': return puce(cle, a.carriere.nom, t('ecran.acquis.niveau', { n: a.niveau }), null, ton);
    case 'passage': return puce(cle, a.carriere.nom, t('ecran.acquis.passage', { n: a.niveau }), null, ton);
    case 'palier': return puce(cle, a.objet.nom, a.palier, null, ton);
  }
}

/** La valeur d'une étape de convalescence sur sa puce. LDB 18 l.202, l.220, l.229 */
const texteDeLEtape = (e: EtapeDeConvalescence): string =>
  (e.etape === 'raccourcie' ? t('ecran.convalescence.raccourcie', { jours: e.jours, reste: e.reste })
    : e.etape === 'diagnostiquee' ? t('ecran.convalescence.diagnostiquee', { reste: e.reste })
    : t(`ecran.convalescence.${e.etape}`));

/** La puce d'un fait que révèle l'étape courante, sous l'espace `cle`, au ton de son fait (`tonDuFait`). */
export type FaitVisible<F = FaitApplique> = F extends FaitApplique ? Omit<F, 'camp'> : never;
export function puceDuFait(etat: Jeu, cle: string, f: FaitVisible, i: number, ton: Ton): Puce {
  switch (f.genre) {
    case 'localisation': return puce(`${cle}/localisation`, t('ecran.critique.localisation'), locationLabel(f.valeur, porteurParId(etat, f.cible)?.bodyShape), null, ton);
    case 'blessures': return puce(`${cle}/blessures/${i}`, t('ecran.jauge.blessures'), avecSigne(f.valeur), null, ton);
    case 'avantage': return puceDElan(`${cle}/avantage/${i}`, f.unite, avecSigne(f.valeur), ton);
    case 'etat': return puce(`${cle}/etat/${f.id}/${i}`, conditionLabel(f.id), avecSigne(f.valeur), null, ton);
    case 'psychologie': return 'trauma' in f
      ? puce(`${cle}/psychologie/${f.trauma}/${i}`, t('rf.nightmaresLabel'), avecSigne(f.valeur), null, ton)
      : puce(`${cle}/psychologie/${f.id}/${i}`, refLabel('psychologies', { id: f.id }), avecSigne(f.valeur), null, ton);
    case 'privation': return puce(`${cle}/privation/${f.besoin}/${i}`, t(LIBELLE_DE_PRIVATION[f.besoin]),
      'souffle' in f ? t('ecran.privation.souffle', { s: f.souffle })
        : 'heuresAvantMort' in f ? t('ecran.privation.heuresAvantMort', { n: f.heuresAvantMort })
        : 'roundsAvantMort' in f ? t('ecran.privation.roundsAvantMort', { n: f.roundsAvantMort })
        : avecSigne(f.valeur), null, ton);
    case 'sequelle': {
      const localisation = locationLabel(f.localisation, f.forme);
      const libelle = listeEt(f.fiches.map(libelleDuTraumatisme));
      if ('convalescence' in f) return puce(`${cle}/sequelle/${i}`, t('tra.locSuffix', { label: libelle, loc: localisation }), texteDeLEtape(f.convalescence), null, ton);
      const detail = f.valeur > 0 ? f.fiches.flatMap((x) => ('fiche' in x ? traumaFicheById(x.fiche).desc ?? [] : [])).join('\n\n') : '';
      return puce(`${cle}/sequelle/${i}`, libelle, localisation, detail || null, ton);
    }
    case 'maladie': return puce(`${cle}/maladie/${f.id}/${i}`, refLabel('maladies', { id: f.id }),
      f.issue === 'perteLocalisee' && f.perdue ? t('ecran.maladie.perteLocalisee.perdue')
        : f.issue === 'incisee' ? t('ecran.maladie.incisee', { symptome: refLabel('symptoms', { id: f.symptome }) })
        : t(`ecran.maladie.${f.issue}`), null, ton);
    case 'mutation': return puce(`${cle}/mutation/${f.id}/${i}`, refLabel('mutations', { id: f.id }),
      f.duree && !('parRound' in f.duree) ? texteDeDuree(f.duree) : t('ecran.mutation.acquise'), null, ton);
    case 'monture': return puce(`${cle}/monture/${i}`, t('ecran.monture'), avecSigne(f.valeur), f.monture.nom, ton);
    case 'chute': return puce(`${cle}/chute/${i}`, t('ecran.chute', { m: f.valeur }), null, null, ton);
    case 'martyr': return puce(`${cle}/martyr/${i}`, t('ecran.martyr'), f.pretre, null, ton);
    case 'dureeDeMaladie': return puce(`${cle}/dureeDeMaladie/${f.id}/${i}`, refLabel('maladies', { id: f.id }), t('ecran.maladie.jours', { n: avecSigne(f.valeur) }), null, ton);
    case 'aideMedicale': return puce(`${cle}/aideMedicale/${i}`, t('ecran.aideMedicale'), null, null, ton);
    case 'ivresse': return puce(`${cle}/ivresse/${i}`, t('ecran.ivresse'), f.valeur === -1 ? t('ecran.ivresse.dissipee', { duree: texteDeDuree(f.duree) }) : f.valeur === 0 ? t('ecran.ivresse.ivre') : avecSigne(Math.min(0, ...Object.values(f.malus))), null, ton);
    case 'corruption': return puce(`${cle}/corruption/${i}`, t('ecran.corruption'), avecSigne(f.valeur), null, ton);
    case 'argent': return puce(`${cle}/argent/${i}`, t('ecran.argent'), avecSigne(f.valeur, (v) => formatMoney(fromBrass(v))), null, ton);
    case 'standing': return puceDeStatut(`${cle}/standing/${i}`, f.statut, t('ecran.standing'), ton);
    case 'niveauDeCarriere': return puce(`${cle}/niveauDeCarriere/${f.raison}/${i}`, t('ecran.niveauDeCarriere'), t(`ecran.niveauDeCarriere.${f.raison}`, { niveau: f.niveau }), null, ton);
    case 'trainDeVie': return puce(`${cle}/trainDeVie/${i}`, t('ecran.trainDeVie'), `−${formatMoney(fromBrass(-f.valeur))}`, null, ton);
    case 'gages': return puce(`${cle}/gages/${i}`, t('ecran.gages'), f.depart ? t('ecran.gages.depart') : formatMoney(fromBrass(f.valeur)), null, ton);
    case 'pret': return puce(`${cle}/pret/${f.geste}/${i}`, t(`ecran.pret.${f.geste}`), f.geste === 'interetMajore' ? `×${f.valeur}` : formatMoney(fromBrass(f.valeur)), null, ton);
    case 'logement': return puce(`${cle}/logement/${i}`, t('ecran.logement'), f.depart ? t('ecran.logement.depart') : `−${formatMoney(fromBrass(-f.valeur))}`, null, ton);
    case 'mort': return puce(`${cle}/mort/${i}`, t('ecran.mort'), null, null, ton);
    case 'mortSuspendue': return puce(`${cle}/mortSuspendue/${i}`, t('ecran.mortSuspendue'), null, null, ton);
    case 'presence': return puce(`${cle}/presence/${f.raison}/${i}`, t(`ecran.presence.${f.raison}`), null, null, ton);
    case 'reserve': return puce(`${cle}/reserve/${f.champ}/${i}`, t(RESERVES[f.champ].libelle), avecSigne(f.valeur), null, ton);
    case 'teinte': return puce(`${cle}/teinte/${i}`, t('ecran.teinte'), refLabel('materials', f.couleur), null, ton);
    case 'peche': return puce(`${cle}/peche/${i}`, t('ecran.fiche.pointsDePeche'), avecSigne(f.valeur), null, ton);
    case 'px': return puce(`${cle}/px/${i}`, t('ecran.experience'), avecSigne(f.valeur), null, ton);
    case 'activites': return puce(`${cle}/activites/${i}`, t('ecran.activites'), avecSigne(f.valeur), null, ton);
    case 'ouvrage': return puce(`${cle}/ouvrage/${f.etape}/${i}`, 'ouvrage' in f ? nomDeLObjetOuvre(f.ouvrage) : refLabel('activities', f.activite),
      f.etape === 'abandonne' ? t('ecran.ouvrage.abandonne') : f.etape === 'engage' || f.etape === 'commence' ? t('ecran.ouvrage.engage', { dr: f.dr }) : f.valeur === 1 ? avecSigne(f.bonus) : t('ecran.jet.echec'), null, ton);
    case 'depot': return puce(`${cle}/depot/${f.depot}/${i}`, t(`interlude.genre.${f.depot}`),
      f.valeur === 0 ? t('ecran.depot.solde') : avecSigne(f.valeur * f.montant, (v) => formatMoney(fromBrass(v))), null, ton);
    case 'effet': {
      if ('effetActif' in f) return puce(`${cle}/effet/actif/${i}`, libelleDeLaSource(f.effetActif), f.duree ? texteDeDuree(f.duree) : avecSigne(f.valeur), null, ton);
      const rangee = opRow(f.op);
      if (f.valeur === -1) return puce(`${cle}/effet/${f.op.op}/${i}`, rangee.t === 'ref' ? rangee.show : humanizeLevee(f.op), avecSigne(f.valeur), null, ton);
      const arme = f.arme?.nom ?? null;
      return rangee.t === 'ref' ? puce(`${cle}/effet/${f.op.op}/${i}`, rangee.show, f.envers?.nom ?? rangee.badge ?? null, arme, ton) : puce(`${cle}/effet/${f.op.op}/${i}`, rangee.text, null, arme, ton);
    }
    case 'prix': return puce(`${cle}/prix/${i}`, t(`ecran.prix.${f.sens}`), t('ecran.prix.pourcent', { variation: avecSigne(f.valeur) }), null, ton);
    case 'possession': return puce(`${cle}/possession/${i}`, libelleDeLObjetPossede(f.objet), avecSigne(f.valeur), null, ton);
    case 'jauge': {
      const { id, nom } = typeof f.jauge === 'string' ? { id: f.jauge, nom: t(`ecran.jauge.${f.jauge}`) } : f.jauge;
      return puce(`${cle}/jauge/${id}/${i}`, nom, avecSigne(f.valeur), f.facteur?.nom ?? null, ton);
    }
    case 'equipage': return puce(`${cle}/equipage/${i}`, t('ecran.bien.equipage'), avecSigne(f.valeur), f.role?.nom ?? null, ton);
    case 'chargement': return puce(`${cle}/chargement/${f.contenu}/${i}`, f.objet ? f.objet.nom : t('ecran.bien.eau'), avecSigne(f.valeur), f.porteur?.nom ?? null, ton);
    case 'amelioration': return puce(`${cle}/amelioration/${f.amelioration.id}/${i}`, f.amelioration.nom, avecSigne(f.valeur), null, ton);
    case 'designation': return puceDeDesignation(f.designe, `${cle}/designation/${f.designe.quoi}/${i}`, ton);
    case 'acquis': return puceDAcquis(f.acquis, `${cle}/acquis/${f.acquis.quoi}/${i}`, ton);
    case 'objet': return puce(`${cle}/objet/${i}`, 'armure' in f.objet ? t('ecran.objet.armure', { lieu: locationLabel(f.objet.armure, 'forme' in f ? f.forme : undefined) }) : f.objet.nom,
      t(f.issue === 'identifiee' && f.magie ? 'ecran.objet.identifiee.magie' : f.issue === 'evaluee' && f.inconnu ? 'ecran.objet.evaluee.inconnu' : f.issue === 'ajustee' && f.reste !== undefined ? 'ecran.objet.ajustement' : `ecran.objet.${f.issue}`),
      f.issue === 'evaluee' && f.estimation ? texteDeLEstimation(f.estimation) : f.issue === 'meprise' && f.soupcons ? texteDesQualites(f.soupcons) : 'apprises' in f && f.apprises ? texteDesQualites(f.apprises)
        : f.issue === 'dressageJuge' ? f.dressages.map((d) => refLabel('traits', d)).join(', ') || t('ecran.echoppe.dressage.aucun')
          : f.issue === 'factureJugee' ? f.defauts.map((d) => refLabel('qualities', d)).join(', ') || t('ecran.echoppe.facture.aucun') : null, ton);
  }
}

/** Ce que l'étape courante de la cascade révèle (fin de round, entrée de scène, mutation, Coup Critique…) : chacun de
 *  ses faits en puce (`faitsDeLEtape` : appliqués, ou prévus par sa fenêtre), puis ses lignes, qu'aucun fait ne lit. Un
 *  Critique désigné dit la prose de sa rangée, lue au Codex, sa rédaction au détail (AGENTS.md règle 5). */
export function revelationDeLEtape(etat: Jeu): Element[] {
  const pc = etat.pendingCascade;
  const etape = pc?.participants[pc.cursor];
  const r = etape?.reveal;
  if (!etape || !r) return [];
  return [
    ...faitsDeLEtape(etat, etape).map((f, i) => puceDuFait(etat, r.kind, f, i, tonDuFait(f))),
    ...r.lines.flatMap((l, i) => {
      const rangee = rangeeDuCritique(l);
      if (rangee) return [ligne(`${r.kind}/effet/${i}`, garanti(proseDeLaRangee(l), rangee.id, 'prose de la rangée de Critique au Codex'), 'neutre', redigerSansRattache(l))];
      const texte = seLitAuSiege(l, etat) ? redigerSansRattache(l) : null;
      return texte === null ? [] : [ligne(`revelation/${i}`, texte, tonDeLEntree(l))];
    }),
  ];
}

/** La prose de la rangée qu'une entrée de Critique désigne, lue au Codex (AGENTS.md règle 5) ; le journal et le récit ne lèvent jamais. */
export const proseDeLaRangee = (l: EntreeDuJournal): string | null => {
  const r = rangeeDuCritique(l);
  const desc = r && codexLookupById(r.category, r.id)?.desc;
  return desc ? sansRenvoiDePage(desc) : null;
};

/** La rangée de table qu'une entrée de Critique désigne ; aucune pour le marin qui encaisse à l'Équipage (MDG 68 l.20). */
export function rangeeDuCritique(l: EntreeDuJournal) {
  switch (l.sorte) {
    case 'critique': case 'critiqueDeStructure': return l.critique.rangee;
    case 'critiqueDeNavire': return 'rangee' in l.critique ? l.critique.rangee : null;
    default: return null;
  }
}

/** Ce que l'étape courante de la cascade dit sans le révéler (`outcome` posé par son monteur : un affichage, le contexte
 *  d'un choix), chaque ligne à son ton ; une révélation le dit déjà (`revelationDeLEtape`). */
export function issueDeLEtape(etat: Jeu): Element[] {
  const pc = etat.pendingCascade;
  const etape = pc?.participants[pc.cursor];
  if (!etape || etape.reveal) return [];
  return (etape.outcome ?? []).flatMap((l, i) => { const texte = texteAuSiege(l.entree, etat); return texte === null ? [] : [ligne(`issue/${i}`, texte, tonDeLEntree(l.entree))]; });
}
