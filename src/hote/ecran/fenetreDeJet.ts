import {
  campDuGroupe,
  campOf,
  formatDice,
  lectureDuTotal,
  testSkillLabel,
  batailleEnVue,
  fenetreDuJeu,
  avitaillementEnVue,
  difficultyText,
  formatMoney,
  catalogueDu,
  entreeDe,
  pursuitOf,
  enCourse,
  roleDansLaPoursuite,
  courseEnPointsOf,
  ecartAuPlusProche,
  enCo,
  tonDuFait,
  faitsDe,
  gainsSommes,
  fenetreDAttaque,
  fenetreDIncantation,
  fenetreDeDefense,
  fenetreDeManoeuvre,
  porteurParId,
  refLabel,
  nomEnVue,
  porteurEnVue,
  renvoyable,
  distanceEnMots,
  echelleDe,
  estContinue,
  libelleDeLaLigne,
  montantAffiche,
  humanizeRefus,
  offresDuLot,
  chancesDeLaLigne,
  chancesEnVue,
  pourcentDit,
  poursuiteEnVue,
} from '../../noyau/index';
import type {
  BatailleEnVue,
  Catalogue,
  ChancesDuJet,
  CourseEnPoints,
  EffetDeScene,
  FenetreDAttaque,
  FenetreDIncantation,
  Echelle,
  IssueDuLancer,
  EntreeDuCoup,
  Jeu,
  JetEnVue,
  LigneDeJet,
  DiceSpec,
  LigneDuJournal,
  LigneDeDR,
  PosteDeLigne,
  LigneDeSource,
  ModLine,
} from '../../noyau/index';
import { avecSigne } from '../../lib/avecSigne';
import { t } from '../../i18n';
import type { MsgKey } from '../../i18n';
import type { PlayerText } from '../../i18n/playerText';
import { garanti } from '../../lib/garanti';
import { combattantDeLEcran } from '../figurinesEnVue';
import type { Projection } from '../formesDeLaProjection';
import { libelleDuStupefiant } from '../desAuJournal';
import { redigerLEntree, verdictDuTirage } from '../journal';
import { avitaillement, escale } from '../escale';
import { textesDuChapitre } from '../chapitre';
import { apercuDuRenvoyable } from '../ficheDePnj';
import { jauge, ligne, places, puce, boutonDuNoyau } from '../elements';
import type { Bouton, Choix, Element, Entite, Jet, Ligne, Plan, Puce } from '../elements';
import type { FaitVisible } from './etape';
import { puceDuFait, revelationDeLEtape, issueDeLEtape, corruptionEnJeu } from './etape';
import { choixDuDormeur, REGLE_DE_L_ALERTE, texteDeLAlerte, nuitDuRepos } from './repos';
import { patientDuSoin } from './infirmerie';
import { trajetsDeLaCarte } from './carte';
import { ecranDuLieu } from './lieu';
import { echoppe, marche } from './commerce';
import { depart } from './depart';
import { voyage, incidentDeNavigation, annoncesDeLEtape } from './voyage';
import { recitDuVoyage } from './recit';
import { herosDeLInterlude } from './interlude';
import { tablesDeJeu } from './taverne';
import { destinEnJeu, victoire, texteDuDocument } from './finDuCombat';
import { TON_DE_L_ISSUE } from './zones';
import { categorieDeLEntreeDeLEnjeu, interpolerLEnjeu, texteDeLEnjeu } from '../../data/schemas/catalogue/enjeux';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';

export type Combat = NonNullable<Projection['combat']>;

/** Les modificateurs de la cible et de DR, chacun une puce, puis chaque source d'Avantage ou de Désavantage que porte la
 *  cible, son libellé et son sens. CRB 024 l.50-54 */
const puces = (id: string, cat: Catalogue, mods: readonly ModLine[] | undefined, modsDR?: readonly LigneDeDR[], sources?: readonly LigneDeSource[]): Puce[] => {
  const nommee = (p: Puce, m: Pick<ModLine, 'label' | 'ref'>): Puce => {
    const apercu = m.ref && apercuDuRenvoyable(renvoyable(m.ref.category, m.ref.id, m.label, cat), cat);
    return apercu ? { ...p, apercu } : p;
  };
  return [
    ...(mods ?? []).map((m, i) => nommee(puce(`${id}/m${i}`, libelleDeLaLigne(m), montantAffiche(m)), m)),
    ...(modsDR ?? []).map((m, i) => nommee(puce(`${id}/mDR${i}`, m.label, montantAffiche(m)), m)),
    ...(sources ?? []).map((s) => nommee(puce(`${id}/${s.cause}`, libelleDeLaLigne(s), montantAffiche(s)), s)),
  ];
};

type LigneDeTest = Extract<LigneDeJet, { genre: 'test' }>;

const difficulteDuJet = (c: LigneDeTest['composition'], cat: Catalogue = catalogueDuProcessus()): string | null =>
  c?.difficulty ? difficultyText(c.difficulty, c.difficultyCombined, cat) : null;

/** Le détail d'un jet : la composition de sa cible, puis `enPlus` ; `null` sans rien à dire. */
function detailDuJet(l: LigneDeTest, enPlus: readonly string[], cat: Catalogue = catalogueDuProcessus()): string | null {
  const { composition: c, cible } = l;
  if (cible === null || !c) return null;
  const difficulte = difficulteDuJet(c, cat);
  const lignes = [
    ...(c.base === null ? [] : [t('ecran.jet.base', { base: c.base })]),
    ...(difficulte === null ? [] : [difficulte]),
    ...(c.difficultyParts ?? []).map((m) => t('ecran.jet.part', { libelle: m.label, valeur: avecSigne(m.value) })),
    ...(c.clamped ? [t(c.clamped < 0 ? 'ecran.jet.plafond' : 'ecran.jet.plancher', { cible, ecart: avecSigne(c.clamped) })] : []),
    ...enPlus,
  ];
  return lignes.length ? lignes.join('\n') : null;
}

/** Un jet dont seules les parties de `parties` sont dites. */
const jet = (id: string, parties: Partial<Omit<Jet, 'type' | 'id'>> & { libelle: string }): Jet => ({
  type: 'jet', id, ton: 'neutre', qui: null, combattant: null, cible: null, resultat: null, dr: null, verdict: null, modificateurs: [], detail: null, ...parties,
});

/** Qui jette (`id`, `null` : nul ne jette) : son nom en vue (`nomEnVue`) et son id, `null` hors de vue (`porteurEnVue`) ou
 *  sans corps à l'écran (`combattantDeLEcran`), tel le porteur du brouillon d'une création. #6048 */
const jeteur = (etat: Jeu, id: string | null): Pick<Jet, 'qui' | 'combattant'> =>
  id === null ? { qui: null, combattant: null } : { qui: nomEnVue(etat, id), combattant: porteurEnVue(etat, id) && combattantDeLEcran(etat, id) ? id : null };

const verdictDuTest = (reussi: boolean) => ({ verdict: t(reussi ? 'ecran.jet.reussite' : 'ecran.jet.echec'), ton: reussi ? 'reussite' as const : 'echec' as const });

/** Une rangée du duel, avec le détail de la cible quand elle est publiée. */
export function jetDuDuel(etat: Jeu, id: string, l: LigneDeTest, enPlus: readonly string[] = [], cat: Catalogue = catalogueDuProcessus()): Jet {
  const element = jetDeLaLigne(etat, id, l);
  if (l.etat === 'masque' || l.porteurHorsDeVue) return element;
  return {
    ...element,
    detail: detailDuJet(l, enPlus, cat),
  };
}

/** L'enjeu de la manœuvre que joue l'étape courante, au détail du jet de qui l'emploie ou s'en défend. MyEdO/game#2617 */
function enjeuDeLaManoeuvre(etat: Jeu & { readonly catalogue?: Catalogue }): string[] {
  const pc = etat.pendingCascade;
  const stake = pc?.participants[pc.cursor]?.stake, cat = catalogueDu(etat);
  if (!stake || !('key' in stake) || categorieDeLEntreeDeLEnjeu(stake.key, cat) !== 'maneuvers') return [];
  return [interpolerLEnjeu(stake, texteDeLEnjeu(stake.key, cat)?.texte)].filter((x): x is string => !!x);
}

/** Le DR net du Test opposé `oppose` vu de sa rangée `rang` : au signe de qui l'emporte. LDB 12 l.164 */
export const drNetVuDe = (id: string, { gagnante, drNet }: NonNullable<JetEnVue['oppose']>, rang: number): Ligne =>
  ligne(id, t('ecran.drNet', { dr: avecSigne(gagnante === null || gagnante === rang ? Math.abs(drNet) : -Math.abs(drNet)) }));

/** Une posture de tir, en lecture seule (son contrôle vit à la console) : son état, ce qu'elle change à la demande, ou
 *  ce que dit une posture armée que ce tir ne prend pas. */
const posture = (id: string, p: FenetreDAttaque['tirDansLeTas'], sansObjet: 'attaque.tas.noteSansObjet' | 'attaque.immobile.noteSansObjet', cat: Catalogue = catalogueDuProcessus()): Puce | null =>
  p && puce(id, p.etat, null, p.sansObjet ? t(sansObjet, { raison: humanizeRefus(p.sansObjet, cat) }) : p.note, p.sansObjet ? 'alerte' : 'neutre');

/** Le corps de la fenêtre d'attaque : l'arme, la cible, les Dégâts, les postures de tir, la ligne de l'attaquant et
 *  celle de la défense (à jeter ou tombées ; au détail de l'attaquant, l'enjeu de sa manœuvre et l'issue que l'inversion du dé donnerait), le DR
 *  net, l'issue ou l'attente d'une Défense. */
function corpsDeLAttaque(etat: Jeu, a: FenetreDAttaque, lecture: JetEnVue | undefined, cat: Catalogue = catalogueDuProcessus()): Element[] {
  const cible = jeteur(etat, a.cibleId);
  const inversion = a.influences.inversion?.apercu ?? null;
  const rangees = places(lecture?.lignes ?? []);
  const [jetDAttaque, jetDeDefense] = [rangees.get('attaquant'), rangees.get('defenseur')];
  const defense = jetDeDefense?.genre === 'test' ? jetDuDuel(etat, 'defense', jetDeDefense, undefined, cat) : null;
  const defenseAnnoncee = defense && jetDeDefense?.genre === 'test' && jetDeDefense.etat === 'aJouer'
    ? { ...defense, detail: difficulteDuJet(jetDeDefense.composition, cat) } : defense;
  const enPlus = [...enjeuDeLaManoeuvre(etat), ...(inversion ? [t('ecran.attaque.inversion', { d100: inversion.roll, dr: avecSigne(inversion.sl), verdict: verdictDuTest(inversion.success).verdict })] : [])];
  const issueVisible = lecture?.lignes.every((l) => l.etat === 'revele');
  const elements: (Element | null)[] = [
    ligne('arme', a.arme),
    a.degats === null ? null : puce('degats', t('ecran.degats'), avecSigne(a.degats)),
    ligne('cible', t('ecran.attaque.cible', { cible: cible.qui ?? '' })),
    a.toucheDOffice === null ? null : ligne('toucheDOffice', a.toucheDOffice),
    a.sansEquipe === null ? null : ligne('sansEquipe', a.sansEquipe, 'alerte'),
    a.sansEffet === null ? null : ligne('sansEffet', a.sansEffet, 'alerte'),
    posture('tirDansLeTas', a.tirDansLeTas, 'attaque.tas.noteSansObjet', cat),
    posture('tirImmobile', a.tirImmobile, 'attaque.immobile.noteSansObjet', cat),
    a.bloque === null ? null : ligne('bloque', humanizeRefus(a.bloque, cat), 'alerte'),
    jetDAttaque?.genre === 'test' ? jetDuDuel(etat, 'jet', jetDAttaque, enPlus, cat) : null,
    defenseAnnoncee,
    lecture?.oppose && jetDAttaque ? drNetVuDe('drNet', lecture.oppose, lecture.lignes.indexOf(jetDAttaque)) : null,
    issueVisible && a.issue ? ligne('issue', texteDuCoup(a.issue.coup, cat)) : null,
    a.attente === null ? null : ligne('attente', a.attente),
  ];
  return elements.filter((e): e is Element => e !== null);
}

/** La ligne d'un coup, rédigée comme au journal. */
const texteDuCoup = (coup: EntreeDuCoup, cat: Catalogue = catalogueDuProcessus()): string => garanti(redigerLEntree(coup, cat), 'coup', 'ligne du coup');

const ISSUE_DU_LANCER = {
  lance: 'incantation.issue.lance', lanceCritique: 'incantation.issue.lanceCritique', maladresse: 'incantation.issue.maladresse', echec: 'incantation.issue.echec',
} as const;

/** L'issue d'une incantation : la touche d'un Projectile se rédige comme au journal. LDB 46 l.22-32 */
function texteDuLancer(i: IssueDuLancer, cat: Catalogue = catalogueDuProcessus()): string {
  if (i.genre === 'touche') return texteDuCoup(i.coup, cat);
  if (i.genre === 'tropFaible') return t('incantation.issue.tropFaible', { dr: i.dr, ni: i.ni });
  if (i.genre === 'nonMaitrisee') return t('incantation.issue.nonMaitrisee', { competence: testSkillLabel(i.competence) });
  return t(ISSUE_DU_LANCER[i.genre]);
}

/** La taille d'une Zone d'Effet à l'échelle `echelle` : le diamètre d'un disque, les côtés d'une ligne ou la longueur d'un
 *  mur sur un plan sans cases, un compte de cases sinon. */
function dimensionsDeLaZone(forme: NonNullable<FenetreDIncantation['zone']>['forme'], echelle: Echelle): PlayerText {
  if (forme.kind === 'ligne') return t('ecran.incantation.ligne', { largeur: estContinue(echelle) ? distanceEnMots(forme.largeur, echelle) : forme.largeur, distance: distanceEnMots(forme.longueur, echelle) });
  if (forme.kind === 'mur' && forme.largeur !== undefined) return t('ecran.incantation.ligne', { largeur: estContinue(echelle) ? distanceEnMots(forme.largeur, echelle) : forme.largeur, distance: distanceEnMots(forme.longueur, echelle) });
  if (forme.kind === 'mur') return t('ecran.incantation.mur', { distance: distanceEnMots(forme.longueur, echelle) });
  const distance = distanceEnMots(forme.cote, echelle);
  return estContinue(echelle) ? t('ecran.incantation.disque', { distance }) : t('ecran.incantation.cote', { cote: forme.cote, distance });
}

/** Le corps de la fenêtre d'incantation (`fenetreDIncantation`) : le NI effectif au-dessus du Sort et de sa cible, la
 *  Zone d'Effet, la ligne du lanceur (à jeter ou tombée) ou l'absence de Test, les pas de Surincantation qui restent, le risque de
 *  surmenage, les cibles supplémentaires à désigner sur la carte, l'issue. */
function corpsDeLIncantation(etat: Jeu & { readonly catalogue?: Catalogue }, f: FenetreDIncantation, l: LigneDeJet | undefined): Element[] {
  const cible = f.surSoi ? t('ecran.incantation.surSoi') : garanti(nomEnVue(etat, f.cibleId), f.cibleId, 'cible de l’incantation');
  const avantLeJet = l?.etat === 'aJouer';
  const revele = l ? l.etat === 'revele' : f.jete;
  const s = revele ? f.surincantation : null;
  const issue = revele ? f.issue : null;
  // Un échec sans ligne de Test : sa garde l'a fait manquer. VDM 75 l.211
  const retenu = !f.ligne && issue?.genre === 'echec';
  const elements: (Element | null)[] = [
    f.ni === null ? null : ligne('ni', t('ecran.incantation.ni', { ni: f.ni })),
    ligne('sort', f.zone?.aPoser ? f.sort : t('ecran.incantation.sort', { sort: f.sort, cible })),
    f.zone && (avantLeJet || revele) ? puce('zone', t('ecran.incantation.zone'), dimensionsDeLaZone(f.zone.forme, echelleDe(etat.scene)), null, f.zone.aPoser ? 'alerte' : 'neutre') : null,
    f.ligne || retenu ? null : ligne('sansTest', t('cf.libelleSansTest')),
    l && l.genre !== 'test' ? jetDeLaLigne(etat, 'jet', l) : null,
    l?.genre === 'test' ? {
      ...jetDeLaLigne(etat, 'jet', l),
      libelle: !f.priere && l.reference?.genre === 'competence' ? refLabel('skills', l.reference) : l.test,
      modificateurs: puces('jet', catalogueDu(etat), l.mods, l.modsDR, l.sources),
    } : null,
    s && (s.option || s.budget > 0) ? puce('surincantation', t('ecran.incantation.surincantation'), s.option ? t('ecran.incantation.dr', s.option) : t('ecran.incantation.pas', { restant: s.restant, budget: s.budget })) : null,
    s && s.surmenage !== null ? puce('surmenage', t('ecran.incantation.surmenage'), t('ecran.incantation.risque', { chance: s.surmenage }), null, s.surmenage > 0 ? 'alerte' : 'neutre') : null,
    s?.cibles?.surLaCarte ? ligne('cibles', t('ecran.incantation.cibles', { designees: s.cibles.designees, capacite: s.cibles.capacite })) : null,
    issue ? ligne('issue', retenu ? t('incantation.issue.retenue') : texteDuLancer(issue, catalogueDu(etat))) : null,
  ];
  return elements.filter((e): e is Element => e !== null);
}

/** Ce qui motive le Test d'une ligne, étoilé quand son rôle est essentiel. */
const nomDuPoste = ({ nom, essentiel }: PosteDeLigne): string => (essentiel ? t('ecran.jet.posteEssentiel', { nom }) : nom);

/** Ce qui se tire d'un dé nu, et ses dés. */
export const nomDuDe = ({ de, des }: { de: string; des?: DiceSpec }): string => (des ? t('ecran.jet.deNu', { nom: de, des: formatDice(des) }).trim() : de);

/** Les chances du Test en attente de la ligne `l`, en pour cent et en phrase : de l'emporter quand il s'oppose à un adversaire connu, de
 *  réussir sinon, l'adversaire dit inconnu (`chancesEnVue`) ; `null` sans cible, ou le dé tombé. */
function chancesDites(etat: Jeu & { readonly catalogue?: Catalogue }, l: Extract<LigneDeJet, { genre: 'test' }>, cat: Catalogue): NonNullable<Jet['chances']> | null {
  const deLaLigne = chancesDeLaLigne(l, cat);
  if (deLaLigne === null) return null;
  return chancesEnMots(chancesEnVue(etat, l.qui ?? undefined)?.jet ?? { siennes: deLaLigne, emporter: null, oppose: false }, !!l.sources?.some((x) => x.sens === 'avantage'));
}

/** Les chances `c` d'un jet, en pour cent et en phrase : de l'emporter sur un adversaire connu, de réussir sinon, l'adversaire dit inconnu s'il
 *  s'y oppose ; `inversees` : une source d'Avantage laisse inverser son dé. */
export function chancesEnMots(c: ChancesDuJet, inversees: boolean): NonNullable<Jet['chances']> {
  const pourcent = pourcentDit(c);
  if (c.emporter !== null) return { pourcent, dit: t(inversees ? 'ecran.jet.chances.emporter.avantage' : 'ecran.jet.chances.emporter', { chances: pourcent }), oppose: 'connu' };
  if (c.oppose) return { pourcent, dit: t('ecran.jet.chances.inconnues', { chances: pourcent }), oppose: 'inconnu' };
  return { pourcent, dit: t(inversees ? 'ecran.jet.chances.avantage' : 'ecran.jet.chances', { chances: pourcent }) };
}

/** Une ligne de jet d'une fenêtre (`jetsEnVue`) : qui jette, le Test, la table ou le dé, et ce qui est tombé : le dé
 *  et son verdict, ou ce que la table ou le dé lit. */
function jetDeLaLigne(etat: Jeu & { readonly catalogue?: Catalogue }, id: string, l: LigneDeJet): Jet {
  const qui = l.porteurHorsDeVue ? { qui: t('vision.horsDeVue'), combattant: null } : jeteur(etat, l.qui);
  const cat = catalogueDu(etat);
  const r = l.reference;
  const teste = l.genre === 'test' && (r?.genre === 'competence' || r?.genre === 'caracteristique')
    ? renvoyable(r.genre === 'competence' ? 'skills' : 'characteristics', r.id, l.test, cat) : null;
  const apercu = teste && apercuDuRenvoyable(teste, cat);
  const nomme = apercu ? { apercu } : {};
  const chances = l.genre === 'test' && etat.scene && l.etat !== 'masque' ? chancesDites(etat, l, cat) : null;
  switch (l.genre) {
    case 'test':
      if (l.etat === 'masque') return jet(id, { ...qui, libelle: l.test, resultat: t('ecran.jet.cache') });
      return jet(id, {
        ...qui, ...nomme, ...(l.poste ? { poste: { nom: nomDuPoste(l.poste), ...(l.poste.enjeux ? { enjeux: l.poste.enjeux } : {}) } } : {}), ...(l.objet ? { objet: l.objet } : {}), ...(l.porteur ? { porteur: l.porteur } : {}), libelle: l.test, cible: l.cible === null ? null : t('ecran.jet.cible', { cible: l.cible }), modificateurs: [...(l.porteurHorsDeVue ? [] : puces(id, cat, l.mods, l.modsDR, l.sources)), ...(l.jet?.ecarte === undefined ? [] : [puce(`${id}/ecarte`, t('ecran.jet.deEcarte'), String(l.jet.ecarte))])],
        ...(chances ? { chances } : {}),
        ...(l.jet ? {
          resultat: String(l.jet.d100),
          dr: l.jet.dr === null || l.seuil ? null : t('ecran.jet.dr', { dr: avecSigne(l.jet.dr) }),
          ...verdictDuTest(l.jet.verdict === 'reussite'),
          ...(l.jet.stupefiant ? { verdict: libelleDuStupefiant(l.jet.verdict) } : {}),
          ...(l.jet.sansDe ? { verdict: t('jet.reussiteDOffice') } : {}),
          ...(l.jet.critique ? { critique: true as const } : {}),
          ...(l.seuil ? { verdict: l.jet.verdict === 'reussite' ? l.seuil.reussite : l.seuil.echec, ton: 'neutre' as const } : {}),
        } : {}),
      });
    case 'table': return jet(id, { ...qui, libelle: l.table, ...(l.jet ? { resultat: String(l.jet.effectif), verdict: verdictDuTirage(l.jet) } : {}) });
    case 'de': return jet(id, { ...qui, libelle: nomDuDe(l), ...(l.jet ? { resultat: String(l.jet.naturel), verdict: l.jet.total === l.jet.naturel || l.unite || l.seuil ? lectureDuTotal(l, l.jet.total, cat) : t('ecran.jet.total', { total: l.jet.total }) } : {}) });
  }
}

/** Les enjeux du négoce sont les variations du résolveur métier. Ni le libellé de l'étape
 * ni la sélection qui restait ouverte derrière le jet ne déterminent le lot. */
function termesDuJet(id: string, j: JetEnVue): Ligne[] {
  const m = j.marchandage;
  if (!m) return [];
  const lignes: Ligne[] = [];
  const lot = [m.lot, m.enc === undefined ? null : t('ecran.marche.enc', { enc: m.enc })].filter(Boolean).join(t('ecran.separateur'));
  const estimation = !j.oppose && m.estimation ? t('ecran.jet.estimation', { prix: formatMoney(m.estimation) }) : '';
  if (lot || estimation) lignes.push(ligne(`${id}/estimation`, [lot, estimation].filter(Boolean).join(t('ecran.separateur'))));
  for (const [i, b] of (m.billets ?? []).entries()) {
    const de = formatMoney(b.de);
    const prix = b.vers && { de, vers: formatMoney(b.vers) };
    const texte = t('ecran.jet.billet', { classe: b.classe, prix: prix ? t('ecran.jet.prix', prix) : de });
    lignes.push({ ...ligne(`${id}/${prix ? 'consequence' : 'estimation'}/${i}`, texte), ...(prix && prix.de !== prix.vers ? { prix, libellePrix: b.classe } : {}) });
    b.paliers.forEach((p, k) => lignes.push(ligne(`${id}/billet/${i}/${k}`, t('ecran.jet.palier', { seuil: p.seuil, prix: formatMoney(p.prix) }))));
  }
  for (const [i, e] of m.enjeux.entries()) {
    const issue = e.issue === 'stupefiant' ? libelleDuStupefiant('reussite')
      : 'seuil' in e ? t(`ecran.jet.${e.issue}`, { seuil: e.seuil }) : t(`ecran.jet.${e.issue}`);
    const enPlus = e.issue === 'negociateur';
    const pourcent = enPlus ? Math.abs(e.pourcent) : e.pourcent;
    const texte = e.issue === 'mefiance' ? issue : t(enPlus ? 'ecran.jet.supplement' : 'ecran.jet.variation', { issue, pourcent: enPlus || !pourcent ? String(pourcent) : avecSigne(pourcent) });
    const perte = e.issue === 'perdu' || 'seuil' in e;
    const enjeu = { issue, pourcent, enPlus, ...('seuil' in e ? { seuil: e.seuil } : {}), ...(e.issue === 'mefiance' ? { mefiance: true } : {}) };
    lignes.push({ ...ligne(`${id}/enjeu/${i}`, texte, perte ? 'echec' : 'reussite'), enjeu });
  }
  return lignes;
}

/** Les conséquences en vue des jets tombés de `j`, dans l'ordre de ses rangées : leur rang (après la méfiance du marchand), leur
 *  rangée, le fait et sa puce sous l'espace `cle`. */
export function faitsDuJet(etat: Jeu, cle: string, j: JetEnVue, cat: Catalogue = catalogueDuProcessus()): { rang: number; rangee: number; fait: FaitVisible; puce: Puce }[] {
  const depuis = j.marchandage?.mefiance ? 1 : 0;
  return j.lignes.flatMap((l, rangee) => (l.etat !== 'revele' || l.porteurHorsDeVue ? [] : (l.consequences ?? []).flatMap((c) => {
    // Inverse de consequenceEnVue : le détail porte toutes les données du fait sauf le
    // camp privé, déjà traduit en ton. Jamais de relecture de l'état caché du jet.
    return c.qui && !c.porteurHorsDeVue ? [{ fait: { ...c.detail, genre: c.genre, valeur: c.valeur, cible: c.qui } as FaitVisible, ton: c.ton, rangee }] : [];
  }))).map(({ fait, ton, rangee }, i) => ({ rang: depuis + i, rangee, fait, puce: puceDuFait(etat, cle, fait, depuis + i, ton, cat) }));
}

/** Le porteur `id` est-il du camp du groupe de `etat` (`campDuGroupe`) ? */
export const estDuGroupe = (etat: Jeu, id: string): boolean => {
  const porteur = porteurParId(etat, id);
  return !!porteur && campOf(porteur) === campDuGroupe(etat);
};

/** Ce que la fenêtre dit de la manœuvre d'un aéronef : sans Test, ou le Test d'une pointe de vitesse, ce qu'elle donne et ce que
 *  coûte un échec. DPG 28 l.19-21 ; DPG 29 l.58 */
function manoeuvreAnnoncee(etat: Jeu, cat: Catalogue = catalogueDuProcessus()): Ligne[] {
  const fenetre = fenetreDeManoeuvre(etat);
  if (!fenetre?.distance) return [];
  if (!fenetre.pointe) return [ligne('manoeuvre/sansTest', t('ecran.manoeuvre.sansTest', { metres: fenetre.distance.courante }))];
  const { difficulte, metres, auPlus, drDEchec, altitude } = fenetre.pointe;
  return [ligne('manoeuvre/pointe', t('ecran.manoeuvre.pointe', { difficulte: difficultyText(difficulte, undefined, cat), metres, auPlus, dr: avecSigne(-drDEchec), des: formatDice(altitude) }))];
}

/** L'étape courante oppose-t-elle une défense à un coup ? */
const defenseCourante = ({ pendingCascade: pc }: Jeu): boolean => !!pc?.participants[pc.cursor]?.meta?.defense;

/** Le groupe est normalement la réponse. Quand son jet est figé et l'autre camp répond,
 * sa place et le verdict restent ceux du groupe, sans permuter les rangées du noyau. */
function elementsDuJet(etat: Jeu & { readonly catalogue?: Catalogue }, j: JetEnVue, i: number): Element[] {
  const id = `jets/${i}`;
  const defend = defenseCourante(etat);
  const duel = !defend && j.flux === 'cascade' && j.sorte === 'oppose' && j.lignes.length === 2;
  const duGroupe = (l: LigneDeJet) => l.qui !== null && estDuGroupe(etat, l.qui);
  const gauche = duel && duGroupe(j.lignes[0]) && !duGroupe(j.lignes[1]) ? 0 : 1;
  const jets = j.lignes.map((l, k) => defend && l.genre === 'test' && l.etat === 'aJouer'
    ? jetDuDuel(etat, 'defense/jet', l, enjeuDeLaManoeuvre(etat), catalogueDu(etat)) : jetDeLaLigne(etat, `${id}/${duel ? k === 0 ? 'fige' : 'reponse' : k}`, l));
  if (duel && gauche === 1) jets.reverse();
  if (j.marchandage) jets[0].marchandage = true;
  const elements: Element[] = [...puces(id, catalogueDu(etat), undefined, j.modsDR), ...jets, ...termesDuJet(id, j)];
  if (j.oppose) {
    if (duel) {
      const gagne = j.oppose.gagnante === gauche;
      const nul = j.oppose.gagnante === null;
      const texte = nul ? t('ecran.jet.nul') : j.marchandage ? t(gagne ? 'ecran.jet.marcheGagne' : 'ecran.jet.marchePerdu') : t(gagne ? 'ecran.jet.gagne' : 'ecran.jet.perdu');
      elements.push(ligne(`${id}/issue`, texte, nul ? 'neutre' : gagne ? 'reussite' : 'echec'));
    }
    elements.push(drNetVuDe(`${id}/drNet`, j.oppose, duel ? gauche : Math.max(0, j.lignes.findIndex(duGroupe))));
  }
  // Une révélation porte déjà ses faits en puces dans revelationDeLEtape.
  const pc = etat.pendingCascade;
  if ((j.flux === 'cascade' || j.flux === 'cascadeEnBande') && pc?.participants[pc.cursor]?.reveal) return elements;
  const faits = faitsDuJet(etat, id, j, catalogueDu(etat));
  if (jets.length > 1 && !duel) jets.forEach((x, k) => {
    const suites = faits.filter((f) => f.rangee === k).map(({ fait, puce: p }) => (fait.cible === x.combattant ? p : { ...p, libelle: [nomEnVue(etat, fait.cible), p.libelle].filter(Boolean).join(t('ecran.separateur')) }));
    if (suites.length) x.suites = suites;
  });
  if (j.marchandage?.mefiance) elements.push(ligne(`${id}/consequence/0`, t('mefiance.marchand', { marchand: j.marchandage.mefiance }), 'echec'));
  for (const { rang, fait, puce: p } of faits) {
    const prix = fait.genre === 'prix' && fait.prix && { de: formatMoney(fait.prix.de), vers: formatMoney(fait.prix.vers) };
    const qui = j.lignes.length > 1 && !duel ? nomEnVue(etat, fait.cible) : null;
    const libellePrix = [qui, p.libelle, p.valeur].filter(Boolean).join(t('ecran.separateur'));
    const texte = [libellePrix, prix && t('ecran.jet.prix', prix)].filter(Boolean).join(t('ecran.separateur'));
    elements.push({ ...ligne(`${id}/consequence/${rang}`, texte, p.ton, p.detail), ...(prix ? { prix, libellePrix } : {}) });
  }
  return elements;
}

/** Les jets de la fenêtre (`jetsEnVue`). */
export const jetsDeLaFenetre = (etat: Jeu & { readonly catalogue?: Catalogue }, p: Projection): Element[] => p.jets.flatMap((j, i) => elementsDuJet(etat, j, i));

/** À la halte (`Projection.repos`), ce que chaque dormeur porte sur sa carte (`herosDuGroupe`) : son couchage et sa pitance, en listes comme
 *  tout choix d'une carte, et ce qui l'attend cette nuit en puces d'alerte. */
export function nuitDesDormeurs(etat: Jeu & { readonly catalogue?: Catalogue }, p: Projection): Map<string, Element[]> {
  const cat = catalogueDu(etat);
  return new Map((p.repos?.dormeurs ?? []).map((d) => [d.id, [
    ...[choixDuDormeur('couchage', d.couchage, cat), choixDuDormeur('pitance', d.pitance, cat)].map((c): Element => ({ ...c, type: 'liste' })),
    ...d.alertes.map((a, i): Element => {
      const regle = REGLE_DE_L_ALERTE[a.genre];
      const lue = regle && entreeDe('regles', regle, cat);
      const apercu = lue && apercuDuRenvoyable(renvoyable('regles', lue.id, lue.label, cat), cat);
      return { ...puce(`alerte/${i}`, texteDeLAlerte(a), null, null, 'alerte'), ...(apercu ? { apercu } : {}) };
    }),
  ]]));
}

const etapeEnCours = ({ pendingCascade: pc }: Jeu) => pc?.participants[pc.cursor];

/** Les noms d'un camp, chaque homonyme compté une fois. */
const nomsRegroupes = (noms: readonly string[]): string => noms.flatMap((n, k) => {
  const memes = noms.filter((m) => m === n).length;
  return noms.indexOf(n) === k ? [memes > 1 ? t('ecran.arrivee.plusieurs', { nom: n, n: memes }) : n] : [];
}).join(', ');

/** L'écart de chaque poursuivi d'une poursuite complexe à ceux qui le chassent encore. AA 83 l.7, l.42 */
function ecartsDesPoursuivis(etat: Jeu, course: CourseEnPoints): Element[] {
  const fuit = roleDansLaPoursuite(etat, course) === 'fleeing';
  const chasseurs = enCourse(etat, course, 'pursuing');
  return enCourse(etat, course, 'fleeing').map(({ id, label }) => ({
    ...jauge(`poursuite/terre/${id}`, label, [Math.max(0, Math.min(course.evasion, ecartAuPlusProche(course, id))), course.evasion]),
    course: {
      role: t('pursuit.poursuivant'), nom: nomsRegroupes(chasseurs.filter((c) => !course.depasses[c.id]?.includes(id)).map((c) => c.label)),
      issues: fuit ? [t('pursuit.rattrapes'), t('pursuit.semes')] as const : [t('pursuit.rejointe'), t('pursuit.echappee')] as const,
    },
  }));
}

/** Les étapes d'une manche de Poursuite en mer. MDG 65 l.25 */
const MANCHE_EN_MER: ReadonlySet<NonNullable<ReturnType<typeof etapeEnCours>>['kind'] | undefined> = new Set(['equipage-poursuite', 'mer-voile-du-poursuivant']);

// Seule la distance publique est projetée. Les tests adverses restent ceux de la cascade.
function ecartDePoursuite(etat: Jeu, cle: string): Element[] {
  if (cle !== 'cascade' && cle !== 'voyage') return [];
  const mer = etat.travelPlan?.sea?.crisis;
  if (mer?.kind === 'poursuite') {
    return [{ ...jauge('poursuite/mer', mer.label, [Math.max(0, mer.distance), mer.escapeAt]), course: { role: t('pursuit.poursuivant'), nom: mer.label, issues: [t('pursuit.abordage'), t('pursuit.semes')],
      ...(MANCHE_EN_MER.has(etapeEnCours(etat)?.kind) ? {} : { horsManche: true as const }) } }];
  }
  const auGuet = poursuiteEnVue(etat);
  if (auGuet) {
    const { bande, proie, fuit, distance, echappement } = auGuet;
    const autre = fuit ? bande.nom : proie.nom;
    return [{ ...jauge('poursuite/mer', autre, [Math.max(0, distance), echappement]), course: { role: t(fuit ? 'pursuit.poursuivant' : 'pursuit.proie'), nom: autre, issues: fuit ? [t('pursuit.abordage'), t('pursuit.semes')] : [t('pursuit.rejointe'), t('pursuit.echappee')] } }];
  }
  const enPoints = courseEnPointsOf(etat);
  if (enPoints) return ecartsDesPoursuivis(etat, enPoints);
  const course = pursuitOf(etat);
  if (!course) return [];
  const role = roleDansLaPoursuite(etat, course);
  const fuit = role === 'fleeing';
  const nom = nomsRegroupes(enCourse(etat, course, fuit ? 'pursuing' : 'fleeing').map((c) => c.label));
  return [{
    ...jauge('poursuite/terre', t('step.manche', { n: String(course.manche), quoi: t(fuit ? 'pursuit.openFleeing' : 'pursuit.openPursuing') }), [Math.max(0, course.distance), course.escapeAt]),
    course: { role: t(fuit ? 'pursuit.poursuivant' : 'pursuit.proie'), nom, issues: fuit ? [t('pursuit.rattrapes'), t('pursuit.semes')] : [t('pursuit.rejointe'), t('pursuit.echappee')] },
  }];
}

/** Ce que les dés de l'arrivage mettent à l'étal (`offresDuLot`), une ligne par cargaison. */
const arrivage = (etat: Jeu & { readonly catalogue?: Catalogue }): Element[] => {
  const offres = offresDuLot({ ...etat, catalogue: catalogueDu(etat) });
  if (!offres) return [];
  return offres.length ? offres.map((o, k) => ligne(`issue/${k}`, `${o.label} · ${t('ecran.commerce.encA', { enc: o.enc, prix: formatMoney(enCo(o.basePrice)) })}`)) : [ligne('issue', t('ecran.marche.vide'))];
};

/** Le corps de la fenêtre qui tient la main : sur l'étape d'attaque de la cascade, la fenêtre d'attaque
 *  (`fenetreDAttaque`) ; sur son étape de Défense, qui attaque qui (`fenetreDeDefense`) et le jet de sa réaction avant
 *  le dé ; puis les jets de la fenêtre (`jetsEnVue`), l'issue de la Défense, ce que l'étape de la cascade révèle ou
 *  annonce, le Sauvetage par le Destin et la victoire en attente ; les éléments propres à la fenêtre ont pour id la clé
 *  qu'en donne le noyau (`fenetreDuJeu`). */
export function corpsDeLaFenetre(etat: Jeu & { readonly catalogue?: Catalogue }, p: Projection, jetsRestants: Element[], navire: Plan['navire']): Element[] {
  const cat = catalogueDu(etat);
  const { cle } = garanti(fenetreDuJeu(etat), 'fenetre', 'fenêtre qui tient la main');
  const { jets } = p;
  const attaque = fenetreDAttaque(etat);
  if (attaque) return corpsDeLAttaque(etat, attaque, jets.find((j) => j.flux === 'cascade'), cat);
  const incantation = fenetreDIncantation(etat);
  if (incantation) return corpsDeLIncantation(etat, incantation, jets.find((j) => j.flux === 'cascade')?.lignes[0]);
  const defense = defenseCourante(etat) ? fenetreDeDefense(etat) : null;
  const defenseVisible = !!defense && jets.find((j) => j.flux === 'cascade')?.lignes.every((l) => l.etat === 'revele');
  const nom = (id: string) => garanti(nomEnVue(etat, id), id, 'combattant de la Défense');
  return [
    ...(defense ? [ligne('defense/qui', t('ecran.defense.qui', { attaquant: nom(defense.attaquantId), defenseur: nom(defense.defenseurId), arme: defense.arme }))] : []),
    ...textesDuChapitre(etat, cle),
    ...patientDuSoin(etat),
    ...trajetsDeLaCarte(p, cat),
    ...ecranDuLieu(etat, p),
    ...echoppe(etat, p),
    ...marche(p, cat),
    ...depart(p, cat),
    ...(cle === 'port' ? escale(etat) : []),
    ...(cle === 'marcheDeTerre' && etat.vessel && avitaillementEnVue(etat, etat.vessel).carburants.length ? avitaillement(etat) : []),
    ...voyage(p, navire, cat),
    ...incidentDeNavigation(etat, cle),
    ...annoncesDeLEtape(etat, cle, jets),
    ...ecartDePoursuite(etat, cle),
    ...recitDuVoyage(etat, p, cat),
    ...herosDeLInterlude(etat, p),
    ...champDeBataille(etat),
    ...nuitDuRepos(p, cle, etat.vessel?.vehicleId, cat),
    ...(cle === 'jeuxDeTaverne' ? tablesDeJeu(etat) : []),
    ...jetsRestants,
    ...manoeuvreAnnoncee(etat, cat),
    ...arrivage(etat),
    ...(defenseVisible && defense.issue ? [ligne('defense/issue', texteDuCoup(defense.issue.coup, cat))] : []),
    ...revelationDeLEtape(etat, cat),
    ...issueDeLEtape(etat, cat),
    ...corruptionEnJeu(etat, cle),
    ...destinEnJeu(etat, cle),
    ...victoire(etat, cat),
    ...texteDuDocument(etat, cat),
  ];
}

type EffetDIssue = Extract<EffetDeScene, { nature: 'issue' }>;

/** Ce que vise l'effet d'une issue de Scène, dit court. */
const CIBLE_DE_L_EFFET = {
  allyTestMod: 'mbf.shortAllyTestMod', firstRoundBonus: 'mbf.shortFirstRound', planningBonus: 'mbf.shortPlanning',
} as const satisfies Partial<Record<EffetDIssue['effet']['target'], MsgKey>>;

const ECHELLE_DE_L_EFFET = { fixed: null, perDR: 'mbf.perDR', perHit: 'mbf.perHit', perKill: 'mbf.perKill' } as const satisfies Record<EffetDIssue['echelle'], MsgKey | null>;

const CONDITION_DE_L_EFFET = {
  generalDown: 'mbf.siGeneralTue', intervention: 'mbf.siIntervention', noIntervention: 'mbf.siDuelSolo', combatWon: 'mbf.siVictoire', combatLost: 'mbf.siDefaite',
} as const satisfies Record<NonNullable<EffetDIssue['si']>, MsgKey>;

/** L'effet `e` d'une Scène de bataille, dit court. */
function texteDeLEffetDeScene(e: EffetDeScene): string {
  switch (e.nature) {
    case 'menace': return t('mbf.threatEffect', { penalty: e.penalite });
    case 'facteur': return t(e.resteALEnnemi ? 'mbf.facteurALEnnemi' : 'mbf.leveLeFacteur', { label: e.facteur });
    case 'issue': {
      const { effet, echelle, si } = e;
      const cible = 'side' in effet ? (effet.side === 'allie' ? 'mbf.shortAlly' : 'mbf.shortEnemy') : CIBLE_DE_L_EFFET[effet.target];
      const parmi = ECHELLE_DE_L_EFFET[echelle];
      return `${t('mbf.shortOutcome', { amount: avecSigne(effet.amount), per: parmi ? t(parmi) : '', target: t(cible) })}${si ? t(CONDITION_DE_L_EFFET[si]) : ''}`;
    }
    default: { const jamais: never = e; return jamais; }
  }
}

/** L'issue de la bataille `b`, au ton du camp qui l'emporte ; aucune tant qu'elle dure. */
function ligneDeLIssue({ issue, armees }: BatailleEnVue): Ligne[] {
  if (!issue) return [];
  const { gagnant, rounds } = issue;
  const texte = gagnant ? t('mbf.issue', { armee: garanti(armees.find((a) => a.camp === gagnant), gagnant, 'armée qui l’emporte').nom }) : t('mbf.issueNulle');
  return [ligne('bataille/issue', texte, gagnant ? TON_DE_L_ISSUE[gagnant] : 'neutre', t('mbf.rounds', { n: rounds }))];
}

/** La bataille de masse ouverte (`batailleEnVue`) : son Round, chaque armée en entité, sa Puissance en jauge et le bonus
 *  de ses Tests ce Round, son terrain et sa Menace, puis chaque Scène en entité, son effet (sa description au détail),
 *  sa position, ses postes en choix (chaque PJ libre pressé quand il y est posté) et son engagement fermé avec sa
 *  raison ; l'aléa du Round, ou les gestes qui le tirent ; les gestes du Round ; l'issue. */
function champDeBataille(etat: Jeu & { readonly catalogue?: Catalogue }): Element[] {
  const b = batailleEnVue(etat);
  if (!b) return [];
  const cat = catalogueDu(etat);
  return [
    ...(b.round ? [ligne('bataille/round', t('mbf.round', b.round))] : []),
    ...b.armees.map((a): Entite => ({
      type: 'entite', id: `armee/${a.camp}`, ton: 'neutre', nom: a.nom,
      elements: [
        jauge('puissance', t('ecran.bataille.puissance'), [a.puissance, a.max], t('ecran.bataille.depart', { puissance: a.puissance, depart: a.depart })),
        ...(a.bonus ? [puce('bonus', t('ecran.bataille.bonus'), avecSigne(a.bonus))] : []),
      ],
      ...(a.choc ? { choc: { ote: String(a.choc.ote), jet: jet('choc', {
        libelle: t('ecran.bataille.puissance'), cible: t('ecran.jet.cible', { cible: a.choc.puissance }), resultat: String(a.choc.jet), dr: t('ecran.jet.dr', { dr: avecSigne(a.choc.dr) }),
        ...verdictDuTest(a.choc.reussi), modificateurs: a.choc.bonus ? [puce('bonus', t('ecran.bataille.bonus'), avecSigne(a.choc.bonus))] : [],
      }) } } : {}),
    })),
    ...(b.terrain ? [ligne('bataille/terrain', b.terrain)] : []),
    ...(b.menace ? [ligne('bataille/menace', t('ecran.bataille.menace', { penalite: b.menace }), 'alerte')] : []),
    ...b.scenes.map((sc): Entite => ({
      type: 'entite', id: `scene/${sc.id}`, ton: sc.resolue ? 'reussite' : 'neutre', nom: sc.libelle, icone: sc.icone,
      elements: [
        { ...puce('effet', sc.effets.map(texteDeLEffetDeScene).join(' ; ') || t('mbf.noDirectEffect'), null, sc.desc), apercu: apercuDuRenvoyable(renvoyable('activities', sc.id, sc.libelle, cat), cat) },
        ...(sc.position ? [puce('position', sc.position.rompue ? t('mbf.positionPerdue') : t('mbf.pointDeRupture', { bp: sc.position.pointDeRupture, max: sc.position.seuil }), null)] : []),
        ...(sc.postes ? [{
          type: 'choix', id: 'postes', ton: 'neutre', libelle: t('ecran.bataille.postes'), focus: false, refus: null,
          valeurs: sc.postes.map((p, i): Bouton => ({ type: 'bouton', id: String(i), libelle: p.nom, jeu: { type: p.geste.verbe, args: p.geste.args }, presse: p.poste, focus: false, detail: null, touche: null, refus: null, sur: p.id, ...(p.test ? { exige: `${p.test.test} · ${t('ecran.jet.cible', { cible: p.test.cible })}` } : {}) })),
        } satisfies Choix] : []),
        boutonDuNoyau('engager', sc.engager, cat),
      ],
    })),
    ...(b.alea ? [ligne('bataille/alea', t('ecran.bataille.alea', { alea: b.alea.libelle }), 'neutre', b.alea.desc)] : []),
    ...(b.tirerAlea ? [boutonDuNoyau('bataille/tirerAlea', b.tirerAlea, cat)] : []),
    ...(b.choisirAlea.length ? [{
      type: 'liste', id: 'bataille/choisirAlea', ton: 'neutre', libelle: t('ecran.bataille.choisirAlea'), focus: false, refus: null,
      valeurs: b.choisirAlea.map((g, i): Bouton => ({ ...boutonDuNoyau(String(i), g, cat), apercu: { nom: g.libelle, nature: t('ecran.bataille.facteur'), texte: g.desc } })),
    } satisfies Choix] : []),
    ...b.gestes.map((g, i): Bouton => ({ ...boutonDuNoyau(`bataille/geste/${i}`, g, cat), ...(g.heros ? { sur: g.heros } : {}) })),
    ...ligneDeLIssue(b),
  ];
}

/** Ce que les lignes `journal` donnent au groupe (`gainsSommes`) : chaque héros qui reçoit, ses biens et son argent en
 *  puces. MyEdO/game#7459 */
export function gainsDuGroupe(etat: Jeu, journal: readonly LigneDuJournal[], cat: Catalogue = catalogueDuProcessus()): Entite[] {
  const gains = gainsSommes(faitsDe(journal.map((l) => (l.de === 'journal' ? l.entree : l.evenement.entree))));
  return etat.party.flatMap((h): Entite[] => {
    const puces = gains.filter((f) => f.cible === h.id).map((f, i) => puceDuFait(etat, 'gains', f, i, tonDuFait(f), cat));
    return puces.length ? [{ type: 'entite', id: `gains/${h.id}`, nom: garanti(nomEnVue(etat, h.id), h.id, 'héros qui reçoit'), ton: 'neutre', elements: puces }] : [];
  });
}
