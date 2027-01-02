/**
 * LA FENÊTRE QUI TIENT LA MAIN EN COMBAT, AUX PLACES DE SON GABARIT (#6896, #7160) : ce que `zonesDeLEcran` dit d'un jet, d'une
 * réaction, d'un Coup Critique, d'un choix sans dé ou d'une fin de round, sous les ids que la table du gabarit
 * (`FENETRE_DE_COMBAT`, `hotes/ancien/tour.ts`) place : qui jette et qui répond, sur quoi le jet porte, ses conséquences en
 * puces, la phrase de son issue. Lecteur PUR : aucune règle, aucun verbe de plus que ceux des zones reçues.
 */
import {
  CLIC_DU_CHAMP,
  armesDuCombattant,
  bandeCourante,
  catalogueDu,
  codexLookupById,
  combattantsAPlacer,
  compagnieParId,
  destinGarde,
  enTeteDuPorteur,
  entreeDe,
  faitsDeLEtape,
  findCritEntrySuffered,
  fenetreDeDefense,
  fenetreDuJeu,
  formatDice,
  formatMoney,
  freeActFirst,
  nomDuLieuDe,
  nomEnVue,
  opposedAttackerLabel,
  porteurParId,
  piegeursEnVue,
  tableStepDef,
  type Catalogue,
  tirageSansLecture,
  type JetEnVue,
  type Jeu,
  type LigneDeJet,
  type PiegeurEnVue,
} from '../noyau/index';
import { avecSigne } from '../lib/avecSigne';
import { elision, enPhrase, listeEt, t } from '../i18n';
import { drNetVuDe, faitsDuJet } from './ecran/fenetreDeJet';
import { puceDuFait, rangeeDuCritique, type FaitVisible } from './ecran/etape';
import { visage } from './ecran/ensemble';
import { type ZonesDeLEcran } from './ecran/zones';
import {
  bouton,
  choix,
  entite,
  ligne,
  puce,
  type Bouton,
  type Choix,
  type Element,
  type Jet,
  type Ligne,
  type Puce,
  places,
} from './elements';
import { reservesDuPorteur } from './enTeteDeLaFiche';
import type { FenetreADessiner } from './gestes';
import { consigneDeLaCarte } from './projection';
import { type Projection } from './formesDeLaProjection';
import { enjeuDuTest } from './rencontre';
import { NOM_DE_VERBE } from './verbes.generated';

type Fenetre = Pick<ZonesDeLEcran, 'fenetre.titre' | 'fenetre.etape' | 'fenetre.corps' | 'fenetre.reglages' | 'fenetre.gestes'>;

type Partie = Jeu & { readonly catalogue?: Catalogue };

/** La fenêtre de `s` n'a-t-elle rien à faire lire (`tirageSansLecture`), ni la Corruption qu'elle fait passer aucun point de Chance à
 *  recevoir (`enjeuDuTest`) : son hôte en joue le geste, le journal dit le reste. MyEdO/game#7875 */
export function fenetreSansLecture(s: Partie): boolean {
  const etape = s.pendingCascade?.participants[s.pendingCascade.cursor];
  return tirageSansLecture(s) || (etape?.kind === 'expositionALaCorruption' && enjeuDuTest(s, etape) !== 'aDecider');
}

/** Le dessin d'une conséquence, par le genre de son fait ; un État porte le sien, un autre genre s'écrit. */
const ICONE_DU_FAIT: Partial<Record<string, string>> = { localisation: 'action/viser', avantage: 'action/tester', prix: 'marchand/pieces' };

const capitale = (texte: string): string => texte.charAt(0).toLocaleUpperCase('fr') + texte.slice(1);
const jetsDe = (corps: readonly Element[]): Jet[] => corps.filter((e): e is Jet => e.type === 'jet');
const sous = (prefixe: string) => (e: Element): boolean => e.id === prefixe || e.id.startsWith(`${prefixe}/`);

/** La puce `x` du fait `fait` au dessin de son genre, ce que le dessin tait en détail : son nom, qui le subit. Un Élan gagné
 *  ou perdu dit le sien en clair : les deux adversaires en changent du même coup. */
function dessinee(etat: Partie, fait: FaitVisible, x: Puce): Puce {
  const icone = fait.genre === 'etat' ? entreeDe('etats', fait.id, catalogueDu(etat))?.icon : ICONE_DU_FAIT[fait.genre];
  const prix = fait.genre === 'prix' && fait.prix ? { prix: { de: formatMoney(fait.prix.de), vers: formatMoney(fait.prix.vers) } } : {};
  const nom = nomEnVue(etat, fait.cible);
  const libelle = fait.genre === 'avantage' && nom ? t('ecran.jet.elanDe', { elan: x.libelle, de: elision('de', nom), nom }) : x.libelle;
  return { ...x, libelle, ...prix, detail: [nom, x.libelle, x.detail].filter(Boolean).join(t('ecran.separateur')), ...(icone ? { icone } : {}) };
}

/** Les conséquences des jets tombés, en puces. Conclure dit l'argent et le lot : un Marchandage ne pose que son prix. */
const consequences = (etat: Partie, p: Projection): Puce[] =>
  p.jets.flatMap((j) => faitsDuJet(etat, 'consequence', j, catalogueDu(etat)).filter(({ fait }) => !j.marchandage || fait.genre === 'prix').map(({ fait, puce: x }) => dessinee(etat, fait, fait.genre === 'localisation' ? { ...x, id: `${x.id}/${fait.cible}` } : x)));

/** L'opposition tranchée du jet `j`, vue de sa rangée `rang` : le DR net, au signe de qui l'emporte ; et l'issue du Test
 *  opposé quand le jet de la rangée, seul, dirait le contraire, en `defense` le sort du coup. */
function opposition(j: JetEnVue | undefined, rang: number, reussi: boolean, defense = false): Element[] {
  if (!j?.oppose) return [];
  const { gagnante } = j.oppose;
  const net = drNetVuDe('drNet', j.oppose, rang);
  if (gagnante === null) return [net, ligne('verdict', t('ecran.jet.nul'))];
  const gagne = gagnante === rang;
  return [net, ...(gagne === reussi ? [] : [ligne('verdict', capitale(t(`ecran.oppose.${gagne ? 'gagne' : 'perd'}${defense ? '.defense' : ''}`)), gagne ? 'reussite' : 'echec')])];
}

/** Le jet `e` sous l'id `id`, son verdict en capitale ; masqué, son dé tu se dit à la suite de son Test. */
function jetSous(e: Jet, id: string, masque: boolean): Jet {
  return {
    ...e, id, verdict: e.verdict && capitale(e.verdict),
    ...(masque && e.resultat ? { resultat: null, libelle: [e.libelle, e.resultat].join(t('ecran.separateur')) } : {}),
  };
}

/** Le double raté dont vient la Maladresse que l'étape tire : le Test du coup que son porteur a jeté, `null` hors d'un coup. */
function doubleRate(etat: Partie): { libelle: string; resultat: string } | null {
  const pc = etat.pendingCascade;
  const etape = pc?.participants[pc.cursor];
  const reprise = etape?.kind === 'jetDeMaladresse' ? etape.casse?.reprise : undefined;
  const coup = reprise?.mode === 'oups' ? reprise.coup : undefined;
  if (!etape || !coup) return null;
  const jete = etape.actorId === coup.attackerId ? (coup.res.echangeVise ?? coup.res).attackerDetail : coup.res.defenderDetail;
  return jete ? { libelle: jete.label, resultat: String(jete.roll) } : null;
}

/** Le dé de la table que tire l'étape courante (`tableStepDef`), le d100 d'une Localisation hors d'une étape. */
function deDeLaTable(etat: Partie): string {
  const pc = etat.pendingCascade;
  const table = pc?.participants[pc.cursor]?.table;
  const die = table && tableStepDef(table.tableId, catalogueDu(etat))?.die;
  return die ? formatDice(die).replace(/^1d/, 'd') : 'd100';
}

/** Un autre jet de la même étape, sous le premier : qui le jette, son nom s'il en diffère, son dé, et ce qu'il lit s'il en dit plus. */
const autreJet = (premier: Jet, e: Jet): string =>
  [e.qui, e.libelle === premier.libelle ? null : e.libelle, e.resultat, e.verdict === e.resultat || e.verdict === e.libelle ? null : e.verdict].filter(Boolean).join(t('ecran.separateur'));

/** Un tirage sans seuil : qui tire à gauche ; au large, son dé et ce qu'il lit, ou la table qu'il tire, sous son
 *  nom, son dé et ce que sa rangée fait, son porteur menacé, le double raté d'une Maladresse sous son nom. Une table que
 *  nul ne tire tient tout au large, sans nom quand le `titre` de la fenêtre le dit. */
function tirage(etat: Partie, e: Jet, table: boolean, { autres, dits, titre }: { autres: readonly string[]; dits: readonly string[]; titre: string }): Element[] {
  const lu = e.verdict ? capitale(e.verdict) : null;
  const porteur = (elements: Element[]) => entite(`heros/${e.combattant ?? e.id}`, e.qui ?? e.libelle, [...(e.combattant ? visage(etat, e.combattant) : []), ...elements], table ? 'alerte' : 'neutre');
  if (!table) return [porteur(e.qui === null ? [] : [ligne('motif', e.libelle)]), entite('tirage', e.libelle, [puce('de', e.libelle, e.resultat), ...(lu && lu !== e.resultat ? [ligne('lu', lu)] : []), ...autres.map((dit, k) => ligne(`autre/${k}`, dit)), ...dits.map((dit, k) => ligne(`dit/${k}`, dit))])];
  const rate = doubleRate(etat);
  const cause = rate ? [ligne('motif', t('ecran.maladresse.cause', { jet: rate.resultat }))] : [];
  const issue = rate ? [ligne('issue/table', e.libelle, 'alerte')] : [];
  const texte = ligne('texte', [...(lu ? [lu] : []), ...autres, ...dits].join('\n'));
  if (e.qui === null && !rate) {
    return [entite('table', e.libelle === titre ? '' : e.libelle, [{ ...e, id: 'tirage', libelle: '', verdict: null }, ligne('tirage/dit', t(e.resultat ? 'ecran.tirage.tire' : 'ecran.tirage.aTirer', { de: deDeLaTable(etat) })), texte])];
  }
  const tire = e.resultat ? [{ ...e, verdict: null }, puce('tirage', e.libelle, e.resultat)] : [];
  return [
    porteur([...cause, ...(tire.length ? tire : rate ? [{ ...e, id: 'jet', ...rate, verdict: null }] : []), ...issue]),
    entite('table', e.libelle, [
      ...(tire.length ? [] : [{ ...e, id: 'tirage', libelle: '', verdict: null }, ligne('tirage/dit', t('ecran.tirage.aTirer', { de: deDeLaTable(etat) }))]),
      texte,
    ]),
  ];
}

/** La Défense surfacée (`fenetreDeDefense`) : le défenseur à gauche, l'attaquant à droite. */
function defense(etat: Partie, p: Projection, corps: readonly Element[]): Element[] {
  const d = fenetreDeDefense(etat);
  if (!d) return [];
  const vu = p.jets.find((j) => j.flux === 'cascade');
  const rangees = places(vu?.lignes ?? []);
  const repond = rangees.get('defenseur');
  const jets = jetsDe(corps);
  const tenu = places(jets).get('defense/jet') ?? places(jets).get('jets/0/1');
  const coup = jets.find((e) => e !== tenu);
  const issue = places(corps).get('defense/issue');
  const ouverte = d.substituees.find((o) => o.valeur === d.reaction?.choisie)?.gate;
  return [
    ligne('arme', d.arme), ligne('cible', t('ecran.attaque.cible', { cible: nomEnVue(etat, d.cibleId) ?? '' })),
    ...(d.jete || d.renonce ? [] : [ligne('sorte', t('ecran.sorte.oppose'))]),
    ...(ouverte ? [puce('sociale', t('ecran.defense.sociale'), t(`ecran.defense.${ouverte}`, { attaquant: nomEnVue(etat, d.attaquantId) ?? '', defenseur: nomEnVue(etat, d.defenseurId) ?? '' }))] : []),
    ...(tenu ? [jetSous(tenu, 'defense/jet', false)] : []), ...(coup ? [jetSous(coup, 'attaque', rangees.get('attaquant')?.etat === 'masque')] : []),
    ...consequences(etat, p),
    ...opposition(vu, repond ? vu!.lignes.indexOf(repond) : 1, tenu?.ton === 'reussite', true),
    ...(issue ? [{ ...issue, id: 'issue' }] : []),
  ];
}

/** Un Coup Critique révélé : celui dont c'est le tour à gauche s'il ne le subit pas, le touché à droite, sa partie marquée ; au centre, le nom de
 *  sa rangée, son effet et ce qu'il inflige. */
function critique(etat: Partie, p: Projection, corps: readonly Element[], espace: string): Element[] {
  const pc = etat.pendingCascade;
  const etape = pc?.participants[pc.cursor];
  if (!etape?.reveal) return [];
  const rangee = etape.reveal.lines.flatMap((l) => rangeeDuCritique(l) ?? [])[0];
  const faits = faitsDeLEtape(etat, etape);
  const lieu = faits.find((f) => f.genre === 'localisation');
  const touche = lieu?.cible ?? etape.actorId;
  if (!touche) return [];
  const dit = (e: Element, k: number): Element[] => (e.type === 'ligne' ? [{ ...e, id: `effet/${k}` }] : []);
  const auTour = p.combat?.actif;
  const nom = nomEnVue(etat, touche) ?? '';
  const partie = corps.find((e): e is Puce => e.type === 'puce' && e.id === `${espace}/localisation`);
  // `revelationDeLEtape` dit chaque fait de l'étape en puce, dans leur ordre.
  const puces = corps.filter((e): e is Puce => e.type === 'puce');
  const sauve = rangee && porteurParId(etat, touche)?.exitReason === 'destin' && findCritEntrySuffered(rangee.id, catalogueDu(etat))?.entry.lethal;
  const blessures = faits.flatMap((f, k) => (f.genre === 'blessures' && f.cible === touche && puces[k] ? [puces[k]] : []));
  return [
    ...(auTour && auTour.id !== touche ? [entite(`heros/${auTour.id}`, nomEnVue(etat, auTour.id) ?? '', [...visage(etat, auTour.id), ligne('critique', t('ecran.critique.sur', { cible: nom }))])] : []),
    entite(`autre/${touche}`, nom, [
      ...visage(etat, touche), ...(partie ? [ligne('atteinte', t('ecran.critique.atteinte', { lieu: partie.valeur ?? '' }))] : []),
      ...(lieu ? [puce(String(lieu.valeur), partie?.libelle ?? '', partie?.valeur ?? null)] : []),
      ...blessures.flatMap((x) => [{ ...x, id: 'blessures', valeur: (x.valeur ?? '').replace(/^[−-]/, '') }, ligne('issue/blessures', t('ecran.critique.perdues'), 'alerte')]),
    ], 'alerte'),
    entite('critique', (rangee && codexLookupById(rangee.category, rangee.id)?.label) ?? t('ecran.critique.sansNom'), sauve ? [ligne('effet/0', t('ecran.critique.sauve'))] : corps.filter((e) => e.id.startsWith(`${espace}/effet/`)).flatMap(dit)),
  ];
}

/** Ce que dit un Marchandage : son lot et l'estimation, ou les prix d'un billet ; avant le dé, ce que chaque issue fait au
 *  prix ; tombé, le prix de chaque classe du billet et la méfiance du marchand. */
function marchandage(m: NonNullable<JetEnVue['marchandage']>, corps: readonly Element[], tombe: boolean): Element[] {
  const separes = (textes: (string | null | undefined | false)[]) => textes.filter(Boolean).join(t('ecran.separateur'));
  const billets = m.billets ?? [];
  const sujet = separes([m.lot, m.enc !== undefined && t('ecran.marche.enc', { enc: m.enc }), !tombe && m.estimation && t('ecran.marchandage.estimation', { prix: formatMoney(m.estimation) }),
    billets.length > 0 && t('ecran.marchandage.parPassager', { prix: separes(billets.map((b) => `${b.classe} ${formatMoney(b.de)}`)) })]);
  const paliers = [...new Set(billets.flatMap((b) => b.paliers.map((p) => p.seuil)))];
  const termes = corps.flatMap((e) => (e.type === 'ligne' && e.enjeu ? [e.enjeu] : [])).map(({ issue, pourcent, enPlus, seuil, mefiance }) => (mefiance
    ? [t('ecran.jet.perteMajoree', { seuil: seuil ?? 0 }), t('ecran.marchandage.mefiance')]
    : [issue, enPlus ? t('ecran.marchandage.enPlus', { pourcent }) : `${pourcent ? avecSigne(pourcent) : 0} %`]));
  return [
    ...(sujet ? [ligne('sujet', sujet)] : []),
    ...(tombe ? billets.flatMap((b, k) => (b.vers ? [{ ...puce(`consequence/billet/${k}`, b.classe, b.classe), prix: { de: formatMoney(b.de), vers: formatMoney(b.vers) } }] : []))
      : [...termes, ...paliers.map((seuil) => [t('ecran.marchandage.palier', { seuil }), separes(billets.flatMap((b) => b.paliers.filter((p) => p.seuil === seuil).map((p) => formatMoney(p.prix))))])]
        .map(([issue, effet], k) => puce(`terme/${k}`, issue, effet))),
    ...(tombe && m.mefiance ? [ligne('issue/mefiance', t('mefiance.marchand', { marchand: m.mefiance }), 'alerte')] : []),
  ];
}

/** Le jet figé `e` d'un Test opposé : qui le jette, nommé, et ce qu'il teste. */
function jetFige(etat: Partie, e: Jet): Jet {
  const pc = etat.pendingCascade;
  const oppose = pc?.participants[pc.cursor]?.meta?.opposed;
  return oppose ? { ...e, qui: e.qui ?? oppose.attackerName, libelle: opposedAttackerLabel(oppose, catalogueDu(etat)) ?? '' } : e;
}

/** Le DR déjà réuni de chaque cumul d'un Test étendu, nommé quand ils sont plusieurs. LDB 12 l.174 */
function cumuls(etat: Partie, lignes: readonly LigneDeJet[]): Puce[] {
  const portees = lignes.flatMap((l) => (l.cumul ? [{ cumul: l.cumul, qui: l.porteur ?? (l.qui === null ? null : nomEnVue(etat, l.qui)) ?? (l.genre === 'test' ? l.test : '') }] : []));
  return portees.map(({ cumul, qui }, k) => puce(`cumul/${k}`, portees.length > 1 ? t('ecran.jet.cumulDe', { qui }) : t('ecran.jet.cumul'), t('ecran.jet.cumulSur', { ...cumul })));
}

/** Les jets d'une étape : le premier à gauche, celui qui lui répond ou les autres de la bande à droite ; ce que l'étape
 *  annonce en phrase avant le dé, son issue après lui ; `titre` : celui de la fenêtre. */
function jets(etat: Partie, p: Projection, corps: readonly Element[], titre: string): Element[] {
  const nus = jetsDe(corps), tenu = places(nus).get('jets/0/fige');
  const lus = nus.map((e) => (e === tenu ? jetFige(etat, e) : e));
  const [premier, ...autres] = lus;
  const lues: LigneDeJet[] = p.jets.flatMap((j) => j.lignes);
  const duel = places([premier]).has('jets/0/reponse') || places([premier]).has('jets/0/fige');
  const fige = places(lus).get('jets/0/fige');
  const ligneDe = (e: Jet) => lues.find((l) => l.qui !== null && l.qui === e.combattant) ?? lues[Number(e.id.split('/')[2])];
  const masque = (e: Jet) => (duel ? lues[e === fige ? 0 : 1] : ligneDe(e))?.etat === 'masque';
  const issues = corps.filter((e) => e.type === 'ligne' && (sous('issue')(e) || sous('jets/0/issue')(e) || sous('revelation')(e)));
  const annonces = corps.filter((e) => e.type === 'ligne' && e.id.endsWith('/enjeu'));
  const textes = (els: readonly Element[]) => els.flatMap((e) => (e.type === 'ligne' ? [e.texte] : []));
  if (premier.cible === null && !masque(premier)) {
    const table = ligneDe(premier)?.genre === 'table';
    // Une table dit ses conséquences en toutes lettres : chacune nomme qui la subit, s'il n'est pas déjà en face.
    const faits = !table ? [] : p.jets.flatMap((j) => faitsDuJet(etat, 'consequence', j, catalogueDu(etat))).map(({ fait, puce: x }) =>
      [fait.cible === premier.combattant ? null : nomEnVue(etat, fait.cible), [x.libelle, x.valeur].filter(Boolean).join(' ')].filter(Boolean).join(t('ecran.separateur')));
    return tirage(etat, premier, table, { titre, autres: autres.map((e) => autreJet(premier, e)), dits: [...(premier.resultat === null ? textes(annonces) : []), ...textes(issues), ...faits] });
  }
  const enjeux = premier.poste?.enjeux ?? [];
  const tombe = premier.resultat !== null && !masque(premier), marche = p.jets[0]?.marchandage;
  const sorte = duel ? 'oppose' : p.jets[0]?.sorte === 'etendu' ? 'etendu' : 'simple';
  return [
    ...(tombe ? [] : [ligne('sorte', t(`ecran.sorte.${sorte}`))]),
    jetSous(premier, 'jet', masque(premier)),
    ...autres.map((e, k) => jetSous(marche && e.cible === null && !masque(e) ? { ...e, cible: t('ecran.jet.cibleTue') } : e, duel ? 'defense' : `rangee/${k}`, masque(e))),
    ...(marche ? marchandage(marche, corps, tombe) : []),
    ...cumuls(etat, lues),
    ...corps.filter((e) => e.type === 'puce' && e.id.startsWith('jets/')).map((e, k) => ({ ...e, id: `modificateur/${k}` })),
    ...(enjeux.length ? [entite('enjeu', premier.poste!.nom, enjeux.map(({ genre, titre, effet }, k) => puce(`enjeu/${k}`, titre || (genre === 'reussite' ? t('ecran.jet.reussite') : genre === 'echec' || genre === 'echecCritique' ? t('ecran.jet.echec') : ''), effet)))] : []),
    ...corps.filter((e) => e.type === 'entite' && sous('enjeu')(e)),
    ...consequences(etat, p),
    ...opposition(p.jets[0], duel ? (premier === fige ? 0 : 1) : p.jets[0]?.lignes.findIndex((l) => l.qui === premier.combattant) ?? 0, premier.ton === 'reussite'),
    ...(tombe ? issues.map((e) => ({ ...e, id: 'issue' })) : []),
    ...annonces.filter(() => !tombe).map((e) => ({ ...e, id: 'phrase' })),
  ];
}

/** Le Sauvetage par le Destin : le héros menacé à gauche, ses Points au pied, chaque issue en carte avec ce qu'elle coûte. */
function destin(etat: Partie, corps: readonly Element[], choix: Choix): { corps: Element[]; reglages: Choix[] } | null {
  const menace = etat.pendingFateSave;
  if (!menace) return null;
  const heros = [entite(`heros/${menace.heroId}`, nomEnVue(etat, menace.heroId) ?? '', visage(etat, menace.heroId))];
  const enjeu = places(corps).get('destin/enjeu');
  const points = places(corps).get('destin/points');
  const cout = t((porteurParId(etat, menace.heroId)?.fate ?? 0) <= destinGarde(etat, menace.heroId) ? 'ecran.destin.cout.rendu' : 'ecran.destin.cout');
  const issues: Record<string, { nom?: string; suite: string }> = {
    eviter: { nom: t('ecran.destin.eviter'), suite: t('ecran.destin.issue.eviter', { cout }) },
    survivre: etat.battle
      ? { nom: t('ecran.destin.survivre'), suite: t('ecran.destin.issue.survivre', { cout }) }
      : { nom: t('ecran.destin.survivre.horsCombat'), suite: t('ecran.destin.issue.survivre.horsCombat', { cout }) },
    accepter: { suite: enjeu?.type === 'ligne' ? enjeu.detail ?? '' : '' },
  };
  const valeurs = choix.valeurs.map((b): Bouton => {
    const issue = 'args' in b.jeu ? String(b.jeu.args[2]) : '';
    const libelle = issues[issue]?.nom ?? b.libelle;
    return { ...b, libelle, page: entite(issue, libelle, [ligne('suite', issues[issue]?.suite ?? '')], issue === 'accepter' ? 'alerte' : 'neutre') };
  });
  return {
    corps: heros.map((h) => ({ ...h, ton: 'alerte', elements: [...h.elements, ...(enjeu?.type === 'ligne' ? [ligne('menace', enjeu.texte)] : [])] })),
    reglages: [{ ...choix, libelle: '', valeurs, page: { ...heros[0], elements: [...heros[0].elements, ...(points?.type === 'puce' ? [{ ...points, id: 'reserve/fate', icone: 'ressource/destin' }] : [])] } }],
  };
}

/** L'axe que règle un choix de la fenêtre, au bout de son id (`<verbe>@<fenêtre>#<axe>`). */
const axeDuChoix = ({ id }: Pick<Element, 'id'>): string | undefined => id.split('#')[1];

/** Un choix du début du round, `choix` : chaque combattant qu'il nomme en carte, son portrait, sa carrière ou l'arme qu'il
 *  arme, ce que son choix coûte ; ceux après qui le dernier placé, que le titre nomme, peut agir, leur carrière seule ; la Chance du héros qui peut agir en premier en réserve, ou, à plusieurs, sur la carte de
 *  chacun. LDB 17 l.25, LDB 11 l.97-103 */
function duDebutDuRound(etat: Partie, choix: Choix): Choix {
  const axe = axeDuChoix(choix), premier = axe === 'promouvoir', vise = axe === 'viser';
  const nomme = (b: Bouton) => {
    const id = 'args' in b.jeu ? b.jeu.args[2] : null;
    return typeof id === 'string' ? porteurParId(etat, id) : undefined;
  };
  const payeurs = choix.valeurs.filter((b) => { const c = nomme(b); return premier && !!c && !freeActFirst(c, etat.pendingRoundStart, catalogueDu(etat)); });
  const reserves: Puce[] = [];
  const valeurs = choix.valeurs.map((b): Bouton => {
    const c = nomme(b);
    if (!c) return b;
    const paie = payeurs.includes(b);
    const fortune = paie && places(reservesDuPorteur(c, 'test')).get('reserve/fortune');
    const enReserve = fortune && payeurs.length === 1;
    if (enReserve) reserves.push({ ...fortune, detail: t('ecran.debut.reserve', { reserve: fortune.libelle, nom: b.libelle }) });
    const sousLeNom = !vise ? enTeteDuPorteur(etat, c.id)?.carriere?.libelle : armesDuCombattant(c, catalogueDu(etat)).tenues.map(({ arme }) => arme.label).join(', ');
    return { ...b, page: entite(c.id, b.libelle, [
      ...visage(etat, c.id), ...(sousLeNom ? [ligne('sous', sousLeNom)] : []),
      ...(paie ? [puce('marque', fortune && !enReserve ? t('ecran.debut.chanceSur', { n: fortune.valeur ?? '' }) : t('ecran.fiche.chance'), '1')] : vise ? [puce('marque', t('ecran.debut.viser.cout'), null)] : []),
    ]) };
  });
  const place = axe === 'agirApres' ? etat.pendingRoundStart?.places?.slice(-1)[0] : undefined;
  const libelle = place === undefined ? choix.libelle : t('ecran.debut.agirApres', { nom: nomEnVue(etat, place) ?? '' });
  return { ...choix, libelle, valeurs, ...(reserves.length ? { page: entite('reserves', choix.libelle, reserves) } : {}) };
}

/** Les choix que la fenêtre `z` joue au clic, sans geste qui les valide : un premier clic retient une valeur, le second ou
 *  « Confirmer » la joue. */
const choixARetenir = (z: Pick<Fenetre, 'fenetre.gestes'>): Choix[] => {
  const gestes = z['fenetre.gestes'];
  return gestes.some((g) => g.type !== 'choix') ? [] : gestes.filter((g): g is Choix => g.type === 'choix');
};

/** Ce que joue une valeur, écrit : la clé sous laquelle elle se retient. */
export const cleDuJeu = (jeu: Bouton['jeu']): string => JSON.stringify(jeu);

/** Les clés (`cleDuJeu`) des valeurs que la fenêtre `z` retient avant de les jouer (`choixARetenir`). */
export const clesARetenir = (z: Pick<Fenetre, 'fenetre.gestes'>): ReadonlySet<string> =>
  new Set(choixARetenir(z).flatMap((c) => c.valeurs.map((b) => cleDuJeu(b.jeu))));

/** Le geste qui joue la valeur retenue parmi `valeurs`, fermé sans elle. */
function confirmer(valeurs: readonly Bouton[]): Bouton {
  const tenue = valeurs.find((b) => b.presse);
  return { ...bouton('confirmer', t('parametre.confirm'), (tenue ?? valeurs[0]).jeu, false, tenue ? null : t('ecran.choix.refus')), focus: true };
}

/** Le joueur place-t-il encore les siens avant le premier Round (`combattantsAPlacer`) ? */
const seDeploie = (etat: Partie): boolean => combattantsAPlacer(etat, catalogueDu(etat)).length > 0;

/** La cible se désigne-t-elle sur le terrain, que la fenêtre laisse voir (`CLIC_DU_CHAMP`) ? */
const seViseAuChamp = (g: Element): boolean => g.type === 'formulaire' && g.verbe === CLIC_DU_CHAMP;
/** Ce que la fenêtre attend du terrain : la cible à y désigner ; `null` quand elle n'en attend pas. */
const viseeDuTerrain = (etat: Partie, z: Pick<Fenetre, 'fenetre.gestes'>): string | null => (!seDeploie(etat) && z['fenetre.gestes'].some(seViseAuChamp) ? consigneDeLaCarte(etat) : null);
/** La fenêtre laisse-t-elle la main au terrain, où l'on place les siens ou désigne une cible ? */
export const seJoueAuTerrain = (etat: Partie, z: Pick<Fenetre, 'fenetre.gestes'>): boolean => seDeploie(etat) || viseeDuTerrain(etat, z) !== null;

/** Où se livre la bataille du tour, et les bandes de tous les camps d'en face ; puis ce que le joueur a à y faire. */
function contreQui(etat: Partie): Ligne[] {
  const rencontre = etat.tourDeCampagne?.rencontres[0];
  if (!rencontre || !('camps' in rencontre)) return [];
  const enFace = rencontre.camps.filter((camp) => !camp.includes(etat.compagnieDuGroupe)).flat();
  return [ligne('ou', t('ecran.deploiement.ou', { lieu: nomDuLieuDe(etat, rencontre), bandes: listeEt(enFace.flatMap((id) => compagnieParId(etat, id)?.label ?? []).map(enPhrase)) })), ligne('consigne', t('ecran.deploiement.consigne'))];
}

/** Les sortes de pièges que le groupe peut encore poser, chacune au piégeur qui y a le plus de chances. MyEdO/game#8113 */
function piegesDuDeploiement(piegeurs: readonly PiegeurEnVue[]): Choix[] {
  const restent = piegeurs.filter((x) => !x.pose), offertes = restent.flatMap(({ id, sortes }) => sortes.map((x) => ({ ...x, poseur: id })));
  const meilleures = [...new Set(offertes.map((x) => x.id))].map((id) => offertes.filter((x) => x.id === id).reduce((a, b) => (b.chances > a.chances ? b : a)));
  return meilleures.length ? [choix('pieges', t('ecran.deploiement.pieges', { n: restent.length }),
    meilleures.map(({ id, label, poseur, chances }) => ({ ...bouton(`pieges/${id}`, label, { piege: { poseur, sorte: id } }), detail: t('ecran.deploiement.chances', { chances }) })))] : [];
}
/** Ce qu'ont donné les pièges déjà tentés. */
const piegesTentes = (piegeurs: readonly PiegeurEnVue[]): Ligne[] => piegeurs.flatMap(({ id, nom, pose }) => (pose ? [ligne(`piege/${id}`, t(`ecran.deploiement.${pose.issue}`, { qui: nom, piege: pose.piege }), pose.issue === 'pose' ? 'reussite' : 'echec')] : []));

/** La fenêtre `fenetre` sous les ids que le gabarit de la fenêtre de combat place. Son étape la titre quand elle est un jet
 *  de son flux, une révélation (Défense, Coup Critique, Maladresse) ou la suite d'un jet qui a nommé la séquence (Déroute,
 *  Blessure critique), ou qu'une autre sorte d'étape a ouvert la séquence en plein combat ; sinon elle dit sur quoi le jet porte. `retenue`, la clé (`cleDuJeu`) de la valeur retenue ;
 *  absente, une valeur se joue de son seul clic. */
export function fenetreDuCombat(etat: Partie, p: Projection, fenetre: FenetreADessiner, z: Fenetre, retenue?: string | null): Fenetre {
  const pc = etat.pendingCascade;
  const etape = pc?.participants[pc.cursor];
  const [ouvrante] = pc?.participants ?? [];
  const seNomme = (e: typeof etape): boolean => !!(e?.reveal || e?.meta?.incantation || e?.meta?.defense || e?.meta?.coup);
  const autreSorte = pc?.purpose === 'combat' && !pc.combatEndBoundary && etape?.kind !== ouvrante?.kind;
  const propre = !!fenetre.etape && (seNomme(etape) || seNomme(ouvrante) || autreSorte);
  const titre = propre ? fenetre.etape! : fenetre.titre;
  // Un Marchandage dit son lot ; son étape redit son titre.
  const situe = !propre && !!fenetre.etape && fenetre.etape !== titre && !p.jets[0]?.marchandage;
  const corps = z['fenetre.corps'];
  const reglages = z['fenetre.reglages'];
  const visee = viseeDuTerrain(etat, z);
  const rendre = (c: Element[], r = reglages, g = z['fenetre.gestes']): Fenetre => ({
    'fenetre.titre': [ligne('titre', titre)], 'fenetre.etape': situe ? [ligne('etape', fenetre.etape!)] : [],
    'fenetre.corps': c, 'fenetre.reglages': r, 'fenetre.gestes': g,
  });
  if (visee) return rendre([ligne('consigne', visee)], [], z['fenetre.gestes'].filter((g) => !seViseAuChamp(g)));
  if (etape?.meta?.defense && fenetreDeDefense(etat)) return rendre(defense(etat, p, corps), reglages);
  const testeur = places(jetsDe(corps)).get('jet');
  if (testeur) {
    const repond = places(corps).has('defense');
    const masquees = places(p.jets.flatMap((j) => j.lignes.filter((l) => l.etat === 'masque')));
    const net = places(corps).get('drNet');
    const zone = places(corps).get('zone');
    return rendre([
      ...(testeur.resultat === null && etape?.meta?.coup ? [ligne('sorte', t(`ecran.sorte.${repond ? 'oppose' : 'simple'}`))] : []),
      ...corps.filter((e) => e !== net).map((e) => (e.type === 'jet' ? jetSous(e, e.id, masquees.has(e === testeur ? 'attaquant' : 'defenseur')) : e === zone ? { ...e, id: 'modificateur/zone' } : e)),
      ...opposition(p.jets.find((j) => j.oppose), 0, testeur.ton === 'reussite'),
      ...consequences(etat, p),
    ]);
  }
  const espace = etape?.reveal?.kind;
  if (espace && corps.some((e) => e.id.startsWith(`${espace}/effet/`))) return rendre(critique(etat, p, corps, espace));
  if (corps.some((e) => e.type === 'jet')) {
    const lus = jets(etat, p, corps, titre), poses = places(lus);
    if (!situe || !(poses.has('table') || poses.has('tirage'))) return rendre(lus);
    // Le tirage occupe le large : son étape se dit sous qui le tire, ou sous le dé que nul ne tire.
    const etape = fenetre.etape!, tireur = lus.find((e) => e.type === 'entite' && e.id.startsWith('heros/'));
    const dite = (e: Element): Element => {
      if (e.type !== 'entite') return e;
      if (tireur) return e !== tireur || places(e.elements).has('motif') ? e : { ...e, elements: [ligne('motif', etape), ...e.elements] };
      return !places(e.elements).has('tirage') || e.nom === etape ? e : { ...e, elements: [...e.elements.slice(0, -1), ligne('motif', etape), ...e.elements.slice(-1)] };
    };
    return { ...rendre(lus.map(dite)), 'fenetre.etape': [] };
  }
  // Un choix sans dé se règle en cartes, même quand le noyau le joue comme un geste.
  const aRetenir = choixARetenir(z);
  const offerts = z['fenetre.gestes'].filter((g): g is Choix => g.type === 'choix')
    .map((c) => (aRetenir.includes(c) ? { ...c, valeurs: c.valeurs.map((b) => ({ ...b, presse: cleDuJeu(b.jeu) === retenue })) } : c));
  const regles = [...reglages, ...offerts].map((r) => (r.type !== 'choix' ? r : etat.pendingRoundStart ? duDebutDuRound(etat, r) : axeDuChoix(r) === 'choix' ? { ...r, libelle: '' } : r));
  const gestes = aRetenir.length && retenue !== undefined ? [confirmer(offerts.flatMap((c) => c.valeurs))] : z['fenetre.gestes'].filter((g) => g.type !== 'choix' && !seViseAuChamp(g));
  const sauvetage = offerts.length ? destin(etat, corps, offerts[0]) : null;
  if (sauvetage) return rendre(sauvetage.corps, sauvetage.reglages, gestes);
  const enChoix = regles.some((r) => r.type === 'choix');
  const proprietaire = fenetreDuJeu(etat)?.proprietaire;
  const qui = proprietaire && porteurParId(etat, proprietaire) && !bandeCourante(etat) ? proprietaire : null;
  // Un fait que l'étape annonce se dit en étiquette ; le reste de ce qu'elle dit, en phrase.
  const annonces = new Map((etape?.reveal ? [] : etape?.outcome ?? []).flatMap(({ entree }, i) =>
    (entree.sorte === 'fait' ? [[`issue/${i}`, puceDuFait(etat, 'issue', entree.fait, i, 'neutre', catalogueDu(etat))] as const] : [])));
  const dits = corps.filter((e) => e.type === 'ligne').map((e) => {
    const fait = (annonces as ReadonlyMap<string, Puce>).get(e.id);
    return fait ? ligne('cout', [fait.libelle, fait.valeur].filter(Boolean).join(' ')) : e;
  });
  const motifs = [...(etat.pendingRoundStart ? [ligne('sous', t(regles.some((r) => axeDuChoix(r) === 'promouvoir') ? 'ecran.debut.promouvoir' : 'ecran.debut.sous'))] : []), ...(situe ? [ligne('motif', fenetre.etape!)] : []), ...(enChoix ? dits : [])];
  const deploie = seDeploie(etat);
  if (deploie && !regles.length) {
    const piegeurs = piegeursEnVue(etat);
    return { ...rendre([...contreQui(etat), ...piegesTentes(piegeurs)], piegesDuDeploiement(piegeurs), gestes.flatMap((g) => (g.type === 'bouton' && 'type' in g.jeu && g.jeu.type === NOM_DE_VERBE.fenetreValider ? [{ ...g, libelle: t('ecran.deploiement.engager') }] : []))), 'fenetre.titre': [ligne('titre', t('ecran.deploiement'), undefined, t('ecran.deploiement.consigne'))], 'fenetre.etape': [] };
  }
  return { ...rendre([
    ...(qui ? [entite(`heros/${qui}`, nomEnVue(etat, qui) ?? '', [...visage(etat, qui), ...motifs])]
      : etape?.reveal ? [] : [entite('annonce', p.combat ? t('ecran.round', { round: p.combat.round }) : titre, motifs)]),
    ...(enChoix ? [] : dits.map((e, k) => ({ ...e, id: `consigne/${k}` }))), ...corps.filter((e) => e.type !== 'ligne'),
  ], regles, gestes), 'fenetre.etape': [] };
}
