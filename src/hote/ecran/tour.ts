import { etatsEnPuces } from '../etatsEnPuces';
import {
  ACTIONS,
  campOf,
  testSkillLabel,
  DESSINS_DES_PARTS,
  dessinDuSort,
  findSpellById,
  humanizeFlowSentence,
  niDuSortPour,
  apercuDuPreview,
  referenceDuSujet,
  armeDeLaRecharge,
  armesDuCombattant,
  iconeDeLObjet,
  nomDeLaPanoplie,
  sureteDe,
  rechargeDuTour,
  refusDeLaPiece,
  vehiculeDeBord,
  activeCombatant,
  marcheDe,
  routeDuTrace,
  reloadProgressOf,
  seuilDeRecharge,
  attackTestOf,
  objetDuNarratif,
  unitesDeLObjet,
  emplacementsRapides,
  etatDeLaBarre,
  catalogueDu,
  entreeDe,
  defenseAttendueDe,
  acteursEnJeu,
  chanceDisponible,
  porteurParId,
  modeleDe,
  agressionDe,
  atteintsDuCoup,
  nomEnVue,
  porteurEnVue,
  renvoyable,
  renvoyableDeLObjet,
  distanceEnMots,
  echelleDe,
  estContinue,
  ordreDuRoundSuivant,
  aAgiCeRound,
  humanizeRefus,
  libelleDElan,
  ligneDeLApercu,
  chancesDuCoupVise,
  pourcentDit,
  depenseOfferteDe,
  faitsDeLancement,
  verbeDeJetDe,
  etatDeLaJauge,
  jaugesTenues,
  palierDeLaJauge,
  shipOfCrew,
  ficheDeLaCoque,
} from '../../noyau/index';
import type { Catalogue, RaisonDuRefus, IconId, GesteDuNoyau, Echelle, Jeu, Combatant, RollVerb, ChancesDuJet, ChancesEnVue } from '../../noyau/index';
import { avecSigne } from '../../lib/avecSigne';
import { listeEt, t } from '../../i18n';
import { garanti } from '../../lib/garanti';
import { ordreEnVue } from '../projection';
import type { GesteDeLaFenetre } from '../gestes';
import { cibleCodex } from '../../data/schemas/catalogue/references';
import { apercuDuRenvoyable } from '../ficheDePnj';
import { faitDit, type Fait } from '../faits';
import { RESERVES } from '../journal';
import { boutonDeFiche, ICONE_DE_SORT, nombre, reservesDuPorteur, voletDuTerme } from '../enTeteDeLaFiche';
import { trahison } from '../pagesDeLaFiche';
import { listesDeGarnitures, nomDePastille, viderLeRapide } from '../rapides';
import { ligneDeLEvenement, lignesDeLObjectif } from '../objectif';
import { CHOIX_EN_BOUTONS, jauge, ligne, puce, puceDElan, TOUCHES_RAPIDES } from '../elements';
import type { Bouton, Choix, Element, Entite, FicheOuverte, Ligne, Puce, Ton, Touche } from '../elements';
import type { Combat } from './fenetreDeJet';
import { jetDuDuel, chancesEnMots, estDuGroupe } from './fenetreDeJet';
import type { ZonesDeLEcran } from './zones';

/** Le Mouvement de l'actif, `[restant, total]` : un jeton par case, en `reussite` tant qu'il reste, puis ce qui reste ; sur un
 *  plan sans cases, ce qui reste seul, en mètres. */
const mouvementEnJetons = ([restant, total]: readonly [number, number], echelle: Echelle): Entite => ({
  type: 'entite', id: 'mouvement', ton: 'neutre', nom: t('ecran.jauge.mouvement'),
  elements: estContinue(echelle) ? [ligne('reste', t('ecran.jauge', { courant: distanceEnMots(restant, echelle), max: distanceEnMots(total, echelle) }))] : [
    ...Array.from({ length: total }, (_, i) => puce(`jeton/${i}`, t('ecran.jauge', { courant: i + 1, max: total }), null, null, i < restant ? 'reussite' : 'neutre')),
    ligne('reste', t('ecran.jauge', { courant: restant, max: total })),
  ],
});

/** La réserve du véhicule qu'est `porteur`, ou qui le porte, parmi `combattants` : sur son maximum en vigueur (`sureteDe`), hors de sa plage sûre, en `alerte` ; en détail,
 *  le palier sous elle. EW 18 l.7-15 ; DPG 30 l.117 */
function reserveDeLActif(combattants: readonly Combatant[], porteur: Combatant, cat: Catalogue): Puce[] {
  const coque = shipOfCrew(combattants, porteur.id) ?? porteur;
  const reserve = jaugesTenues(coque, cat).find((j) => j.surete);
  const surete = reserve && sureteDe(coque, reserve, cat);
  if (!surete) return [];
  const { min, max } = surete;
  const { score } = etatDeLaJauge(coque.jauges, reserve);
  const bas = palierDeLaJauge(reserve, min - 1);
  return [puce('reserve', reserve.label, t('ecran.jauge', { courant: score, max }), bas ? t('ecran.reserve.auBas', { score: min - 1, palier: bas.label }) : null, score < min || score > max ? 'alerte' : 'neutre')];
}

/** Les coups coincés dans les pièces de la coque qu'est `porteur`, ou qui le porte, et les Rounds qu'ils y restent (`ShipPoste.minuterie`). DPG 30 l.165-167 */
const minuteriesDeLActif = (combattants: readonly Combatant[], porteur: Combatant): Puce[] =>
  ((shipOfCrew(combattants, porteur.id) ?? porteur).postes ?? []).flatMap(({ item, minuterie: m }) => (m
    ? [puce(`minuterie/${item.uid}`, item.label, t(m.explosion ? 'ecran.piece.vaEclater' : 'ecran.piece.coincee', { n: m.rounds, s: m.rounds > 1 ? 's' : '' }), null, 'alerte')] : []));

/** Les coups qui restent, par munition, à la pièce que sert `porteur`, ou à toutes celles de la coque qu'il est. */
function munitionsDeLActif(porteur: Combatant): Puce[] {
  const lots = (porteur.mannedPoste ? [porteur.mannedPoste] : porteur.postes ?? []).flatMap((p) => p.ammo ?? []);
  const id = (m: (typeof lots)[number]) => m.trappingId ?? m.uid;
  return [...new Set(lots.map(id))].map((x) => lots.filter((m) => id(m) === x)).map((memes) =>
    puce(`munitions/${id(memes[0])}`, memes[0].label, String(memes.reduce((n, m) => n + unitesDeLObjet(m), 0))));
}

/** Le véhicule où l'actif `c` est à bord : chacun de ses États, ce qui en reste et ce qui
 *  le lève, les places tenues de chaque bord, ses pièces hors service, puis celle qu'il sert, son prix, et pourquoi elle ne tire
 *  pas (`refusDeLaPiece`). EW 16 l.11-31 ; EW 18 l.7-15 ; EW 19 l.5-9 */
function vehiculeDeLActif(combatants: Combatant[], c: Combatant, cat: Catalogue): Element[] {
  const coque = vehiculeDeBord(combatants, c, cat);
  if (!coque) return [];
  const fiche = ficheDeLaCoque(coque, cat);
  const tenues = (id: string) => combatants.filter((x) => coque.crewIds?.includes(x.id) && fiche?.stations?.some((s) => s.bord?.id === id && s.station.id === x.station)).length;
  const piece = coque.postes?.find((p) => p.item.uid === c.mannedPoste?.item.uid);
  const refus = humanizeRefus(refusDeLaPiece(combatants, piece?.item.uid, cat), cat);
  return [
    ...etatsEnPuces(coque, cat).map((p, i) => {
      const etat = coque.conditions[i];
      if (!etat) return p;
      const { id, roundsLeft: n } = etat;
      const dits = [n && t('ecran.vehicule.etat.rounds', { n, s: n > 1 ? 's' : '' }), entreeDe('etats', id, cat)?.recover?.stake].filter(Boolean);
      return { ...p, id: `vehicule/${p.id}`, detail: dits.length ? dits.join(' ') : null };
    }),
    ...(fiche?.bords ?? []).map((b) => puce(`bord/${b.id}`, t(b.closed ? 'ecran.bord.ferme' : 'ecran.bord.ouvert'), t('ecran.jauge', { courant: tenues(b.id), max: b.places }))),
    ...(coque.postes ?? []).filter((p) => p.horsService).map((p) => puce(`horsService/${p.item.uid}`, p.item.label, t('ecran.piece.horsService'), null, 'alerte')),
    ...(piece?.cout ? [puce('piece', piece.item.label, `${piece.cout.points} ${entreeDe('jauges', piece.cout.en.id, cat)?.label}`, null, refus ? 'alerte' : 'neutre')] : []),
    ...(refus ? [ligne('piece/refus', refus, 'alerte')] : []),
  ];
}

/** L'actif du combat : son nom, son portrait, ses Blessures en jauge tant qu'il n'a pas ses emplacements rapides
 *  (`avecRapides` : ses Blessures se lisent alors sous son portrait dans l'ordre du tour, #6296), son Mouvement en
 *  jetons (`mouvementEnJetons`), puis son Avantage, son Action, la réserve du véhicule qu'il est ou qui le porte, les coups coincés dans ses pièces, ceux qui leur restent et chacun de ses États en puces ; les armes qu'il tient
 *  (`armesDuCombattant`), chacune à sa main et à son dessin, ses réserves sur un Test (`reservesDuPorteur`), et le
 *  rechargement de l'arme que son tour recharge (`rechargeDuTour`) : le cumul de son porteur sur le seuil que le flux
 *  vise (`seuilDeRecharge`). LDB 62 l.333 ; CRB 086 l.296 */
export function actifDuCombat(etat: Jeu & { readonly catalogue?: Catalogue }, actif: NonNullable<Combat['actif']>, avecRapides: boolean): Entite {
  const cat = catalogueDu(etat);
  const b = garanti(etat.battle, actif.id, 'combat de l’actif');
  const porteur = garanti(porteurParId(etat, actif.id), actif.id, 'actif du combat');
  const arme = armesDuCombattant(porteur, cat).tenues.map(({ arme: w, hand }): Puce => ({ ...puce(hand, t(`ecran.objet.${hand}`), w.label), icone: iconeDeLObjet(w, cat) }));
  const resolveTrapping = objetDuNarratif(etat.campaignNarratif, cat);
  const recharge = rechargeDuTour(resolveTrapping, porteur, b, etat.scene, undefined, cat);
  const vers = recharge && armeDeLaRecharge(resolveTrapping, recharge.porteur, recharge.arme, b.combatants, cat);
  return {
    type: 'entite', id: actif.id, ton: 'neutre', nom: actif.nom,
    elements: [
      { type: 'portrait', id: 'portrait', combattant: actif.id },
      ...(avecRapides ? [] : [jauge('blessures', t('ecran.jauge.blessures'), actif.pb)]),
      mouvementEnJetons(actif.mouvement, echelleDe(etat.scene)),
      puceDElan('avantage', actif.uniteDElan, String(actif.avantage)),
      puce('action', t('ecran.action'), t(`ecran.action.${actif.action}`), null, actif.action === 'libre' ? 'reussite' : 'neutre'),
        ...reserveDeLActif(b.combatants, porteur, cat),
        ...minuteriesDeLActif(b.combatants, porteur),
        ...munitionsDeLActif(porteur),
        ...etatsEnPuces(porteur, cat),
        ...vehiculeDeLActif(b.combatants, porteur, cat),
    ],
    ...(arme.length ? { arme } : {}),
    reserves: reservesDuPorteur(porteur, 'test', chanceDisponible(porteur, acteursEnJeu(etat))),
    ...(recharge && vers ? {
      charge: jauge('charge', t('ecran.jauge.charge'), [reloadProgressOf(recharge.porteur, recharge.arme), seuilDeRecharge(recharge.porteur, vers, cat).seuil]),
    } : {}),
  };
}

/** La ligne de l'aperçu d'une marche (`routeDuTrace`) : ce qu'elle parcourt, le cap d'arrivée, son prix et ce qui reste à la réserve, ce
 *  qui l'arrête et ceux qu'il éperonne ; l'invite tant qu'aucun pas n'est tracé. EW 18 l.31-41 */
function apercuDeLaMarche(etat: Jeu & { readonly catalogue?: Catalogue }, { trace }: Extract<NonNullable<NonNullable<Jeu['battle']>['preview']>, { kind: 'marche' }>): Ligne | null {
  const cat = catalogueDu(etat), b = etat.battle, actif = b ? activeCombatant(b) : undefined;
  const coque = b && actif ? vehiculeDeBord(b.combatants, actif, cat) : undefined, marche = marcheDe(coque, cat);
  const route = b && coque && routeDuTrace(etat.scene, b, coque, trace, cat);
  if (!marche || !route) return null;
  if (!route.points) return ligne('apercu', t('ecran.apercu.marche.vide', { points: marche.points, jauge: marche.jauge }));
  const dite = t(route.arrete ? 'ecran.apercu.marche.arrete' : 'ecran.apercu.marche', {
    distance: distanceEnMots(route.cases, echelleDe(etat.scene)), cap: t(`incantation.direction.${route.cap}`), points: route.points, jauge: marche.jauge, reste: marche.points - route.points,
  });
  const noms = listeEt(route.traverses.flatMap((c) => nomEnVue(etat, c.id) ?? []));
  return ligne('apercu', noms ? t('ecran.apercu.marche.eperonne', { route: dite, noms }) : dite, route.arrete || noms ? 'alerte' : 'neutre');
}

/** La ligne de l'aperçu du premier clic : le Mouvement qu'il coûte, ou la cible qu'il vise (`nomEnVue`), ouverte sur
 *  les Blessures de la cible en vue (`porteurEnVue`) en jauge et ses États en puces (`etatsEnPuces`), l'arme et le jet d'attaque qu'il prépare (`apercuDuPreview`) : son Test, le
 *  nombre à atteindre, ses modificateurs et la composition de sa cible (`jetDuDuel`), avant le dé, ses Dégâts
 *  (`AttackPreview.dmg`), ce que la cible y opposera (`defenseAttendueDe`), l'élan qu'une Charge gagne (`chargeAdvantage`, `libelleDElan`) en note, et
 *  ce que l'attaque coûterait à un prêtre qu'elle ferait pécher (`trahison`) ; `null` sans aperçu. */
export function apercuDe(etat: Jeu & { readonly catalogue?: Catalogue }, c: Combat): Ligne | null {
  const a = c.apercu;
  if (!a) return null;
  const enRoute = etat.battle?.preview;
  if (enRoute?.kind === 'deplacementEtAttaque' && enRoute.cap) {
    return ligne('apercu', t('ecran.apercu.route', { cap: t(`incantation.direction.${enRoute.cap}`), distance: distanceEnMots(enRoute.cost, echelleDe(etat.scene)) }));
  }
  if (enRoute?.kind === 'marche') return apercuDeLaMarche(etat, enRoute);
  const cout = a.cout === null ? null : t('ecran.apercu', { cout: estContinue(echelleDe(etat.scene)) ? distanceEnMots(a.cout, echelleDe(etat.scene)) : a.cout });
  const cible = a.cible === null ? null : nomEnVue(etat, a.cible);
  if (!cible) return cout === null ? null : ligne('apercu', cout);
  const attaque = apercuDuPreview(() => etat);
  const actif = c.actif && porteurParId(etat, c.actif.id);
  const sujet = attaque && actif && attackTestOf(actif, attaque.weapon, attaque.kind, { cat: catalogueDu(etat) });
  const chances = attaque && a.cible !== null ? chancesDuCoupVise(etat, a.cible) : null;
  const page = attaque && actif && sujet && { ...jetDuDuel(etat, 'jet', {
    genre: 'test', id: 'jet', etat: 'aJouer', reference: referenceDuSujet(sujet), qui: actif.id, test: testSkillLabel(sujet) ?? attaque.weapon.label,
    cible: ligneDeLApercu(attaque, catalogueDu(etat)).cible, jet: null, mods: attaque.mods, modsDR: attaque.modsDR, sources: attaque.sources, composition: attaque,
  }), ...(chances ? { chances: chancesEnMots(chances, !!attaque.sources?.some((x) => x.sens === 'avantage')) } : {}) };
  const visee = a.cible !== null && porteurEnVue(etat, a.cible) ? porteurParId(etat, a.cible) : null;
  const victime = a.cible === null ? undefined : porteurParId(etat, a.cible);
  const atteints = !victime ? [] : attaque && actif ? atteintsDuCoup(() => etat, actif, victime, attaque.weapon, { dansLeTas: etat.battle?.stances?.[actif.id]?.dansLeTas }) : [victime];
  const infraction = trahison(etat, actif ?? undefined, atteints.map(agressionDe));
  const opposee = visee && attaque && actif ? defenseAttendueDe(etat, actif, visee, attaque.weapon) : undefined;
  const preview = etat.battle?.preview;
  const charge = preview?.kind === 'charge' ? preview.adv : 0;
  return {
    ...ligne('apercu', cout ?? t('ecran.apercu.cible', { cible }), 'neutre', infraction),
    ...(page || infraction ? { page: { type: 'entite', id: 'apercu', ton: 'neutre', nom: cible, elements: [
      ...(visee ? [jauge('blessures', t('ecran.jauge.blessures'), [visee.wounds.current, visee.wounds.max]), ...etatsEnPuces(visee, catalogueDu(etat))] : []),
      ...(attaque && page ? [ligne('arme', attaque.weapon.label), page, puce('degats', t('ecran.degats'), avecSigne(attaque.dmg))] : []),
      ...(opposee ? [puce('oppose', t('ecran.apercu.oppose', { cible }), opposee.label)] : []),
      ...(charge ? [ligne('note', t('ecran.apercu.charge', { gain: libelleDElan('fragmentDeGain', { n: charge }, catalogueDu(etat)) }))] : []),
      ...(infraction ? [ligne('infraction', infraction, 'alerte')] : []),
    ] } } : {}),
  };
}

/** Les refus qui ferment une offre ou son candidat sans les retirer de la barre : ils y restent, leur raison dite. EW 16 l.29-31 ;
 *  EW 19 l.5-7 ; MyEdO/game#7967 */
const REFUS_DITS: ReadonlySet<RaisonDuRefus['motif']> = new Set(['horsDIssue', 'pieceDejaTiree', 'pieceHorsService', 'pieceCoincee', 'vehiculeEpave', 'reserveDuVehicule', 'stationDejaServie', 'vehiculeArrete', 'vehiculeDejaAvance', 'tropGrandPourLaPlace', 'allieRetenu', 'embarquementCapacite']);

/** Les parts de l'économie du tour montrées en emplacements fixes : les plaques de l'Action et le coin du tour. */
const EMPLACEMENTS_FIXES: ReadonlySet<string> = new Set(['action', 'aucun']);

/** Les lettres que l'aide d'un sort laisse à son effet. */
const LETTRES_DE_L_EFFET = 170;
/** L'effet `dit` en ses premières propositions, autant que l'aide en tient ; `null` si la première la déborde. */
function enPeuDeMots(dit: string): string | null {
  const parts = dit.replace(/\*/g, '').split(' ; ');
  let n = parts.length;
  while (n > 0 && parts.slice(0, n).join(' ; ').length > LETTRES_DE_L_EFFET) n--;
  return n === 0 ? null : parts.slice(0, n).join(' ; ') + (n < parts.length ? ' ; …' : '');
}

/** La page du sort `id` sous le catalogue `cat`, ouverte par ce qui le lance (`voletDuTerme`) : la part de l'économie
 *  du tour `cout` qu'il prend d'abord, puis chaque fait que sa donnée porte ; son détail, montré au survol, en dit le
 *  nom puis une ligne « libellé : valeur » par fait de la page. Son NI est celui que `lanceur` y oppose
 *  (`niDuSortPour`). */
function ficheDuSort(etat: Jeu, lanceur: Combatant, id: string, cout: (typeof ACTIONS)[number]['coutAction'], cat: Catalogue): Required<Pick<Bouton, 'page' | 'dessin'>> & Pick<Bouton, 'detail'> {
  const s = garanti(findSpellById(id), id, 'sort de la fiche');
  const ni = niDuSortPour(etat, lanceur, s, cat);
  const r = renvoyable('spells', id, s.label, cat);
  const { portee, cible, duree } = faitsDeLancement(s, cat);
  const effet = s.effects ? enPeuDeMots(humanizeFlowSentence(s.effects, [], cat)) : null;
  const faits = [
    faitDit('codex.fiche.effet', effet), faitDit('codex.fiche.cout2', t(`ecran.economie.${cout}`)), faitDit('codex.fiche.ni', ni === null ? null : String(ni)),
    ...[portee, cible, duree].flatMap((f): Fait[] => (f ? [{ cle: f.cle, nom: f.label, valeur: f.value }] : [])),
  ].filter((f) => f.valeur !== null);
  const page = garanti(voletDuTerme(`sort/${id}`, r, ICONE_DE_SORT, cat, { faits }).page, id, 'page du sort');
  return { page, dessin: dessinDuSort(s, lanceur, cat), detail: [page.nom, ...page.elements.flatMap((e) => (e.type === 'puce' && e.valeur !== null ? [`${e.libelle} : ${e.valeur}`] : []))].join('\n') };
}

/** La place de la barre de l'actif où se dessine l'action de chaque surface (`surface` d'`actions.json`) : ses trois
 *  onglets (un geste sur un État avec la situation), ses outils (la gouttière, la frise, le bandeau de phase et
 *  l'interlude), les pastilles du champ, l'État de l'actif qu'elle vise, la fin du tour. */
const PLACE_DE_LA_SURFACE: Record<(typeof ACTIONS)[number]['surface'], NonNullable<Bouton['place']>> = {
  action: 'action', situation: 'situation', gestes: 'gestes', 'geste-d-etat': 'situation', 'pastille-etat': 'etat', 'selecteur-de-sets': 'gestes', 'geste-secondaire': 'gestes',
  'gouttiere-arche': 'outils', frise: 'outils', 'bandeau-de-phase': 'outils', interlude: 'outils', 'pastille-entite': 'champ', 'coin-de-tour': 'fin',
};

/** La touche d'une offre de la barre, par la surface de son action ; une autre n'en a pas. */
const TOUCHE_DE_LA_SURFACE: Partial<Record<(typeof ACTIONS)[number]['surface'], Touche>> = { 'coin-de-tour': 'fin_de_tour' };

/** L'action d'une offre de la barre, par son id. */
const actionDeLOffre = (id: string) => garanti(ACTIONS.find((a) => a.id === id), id, 'action de l’offre');

/** Ce qu'une offre de la part `e` prend au tour, en un mot ; rien quand elle n'y prend rien. */
const coutDe = (e: (typeof ACTIONS)[number]['coutAction']): Pick<Bouton, 'cout'> => (e === 'aucun' ? {} : { cout: t(`ecran.economie.${e}`) });

/** Le choix d'une part de l'économie du tour `e`, de ses boutons, en `alerte` quand l'un est pressé. */
function partDuTour(e: (typeof ACTIONS)[number]['coutAction'], valeurs: Bouton[]): Choix {
  const dessin: IconId | undefined = (DESSINS_DES_PARTS as Partial<Record<string, IconId>>)[e];
  return {
    type: 'choix', id: `economie/${e}`, ton: valeurs.some((b) => b.presse) ? 'alerte' : 'neutre', libelle: t(`ecran.economie.${e}`), focus: false, refus: null, valeurs,
    ...(dessin ? { icone: dessin } : {}),
  };
}

/** Le tour d'un combat en cours dont la barre n'est pas ouverte : les `sorties` du ciblage que la carte tient, et la fin du
 *  tour fermée de la `raison` de la barre, sans suite. */
function tourTenu(raison: string, sorties: Bouton[]): Choix {
  const fin = actionDeLOffre('fin-de-tour');
  return partDuTour('aucun', [...sorties, {
    type: 'bouton', id: fin.id, libelle: fin.label, jeu: { suite: [] }, presse: false, focus: false, detail: null, touche: TOUCHE_DE_LA_SURFACE[fin.surface] ?? null, refus: raison, icone: fin.icon,
    place: PLACE_DE_LA_SURFACE[fin.surface],
  }]);
}

/** Les offres de l'actif, chacune un bouton qui joue son geste (`Offre.geste`), au dessin de son action, pressée quand
 *  elle est armée ; rangées par la part de l'économie du tour qu'elles prennent, chaque part un choix qui la nomme une
 *  fois, au dessin de sa part (`DESSINS_DES_PARTS`), en `alerte` quand l'une de ses offres est armée, celles qui n'en
 *  prennent aucune (la fin du tour) sous le tour. Les parts aux emplacements fixes (`EMPLACEMENTS_FIXES`) gardent leurs
 *  offres fermées, refusées avec leur raison ; une autre part ne porte que ses offres ouvertes ou fermées d'un refus dit (`REFUS_DITS`), et n'est pas projetée
 *  sans elles. Une offre qui s'offre par candidat (le sort, l'arme, l'attaque de trait) est un choix à elle, au dessin de son
 *  action, de son nom court (`nomDePastille`), ouvert sur une page au nom de son action (ce que la liste demande), en `alerte` quand l'un de ses candidats est armé, sous sa part, en liste au-delà de `CHOIX_EN_BOUTONS`
 *  candidats ouverts : chaque candidat ouvert un bouton qui le nomme et joue son geste, ouvert sur la page de son sort
 *  (`ficheDuSort`) ou de sa munition, son stock (`unitesDeLObjet`) en exemplaires comme un objet du héros (`nombre`) ; sans candidat ouvert, ni fermé d'un refus dit (`REFUS_DITS`), elle n'est
 *  pas projetée. Un geste offert sans cible est un bouton à lui, à son nom et à son dessin, parmi ceux de sa part. Une offre sans geste, dont la case attend un paramètre que seule la console choisit, n'a pas de bouton.
 *  Chaque offre porte la place de la barre où se dessine son action (`PLACE_DE_LA_SURFACE`), et celle
 *  du champ, ou chacun de ses candidats, l'entité qui la porte (`sur`).
 *  Hors de la barre ouverte, un combat en cours ne porte que les sorties du ciblage que la carte
 *  tient et la fin du tour fermée (`tourTenu`). */
export function offresDuCombat(etat: Jeu & { readonly catalogue?: Catalogue }, c: Combat): Choix[] {
  const cat = catalogueDu(etat);
  const raison = c.fin === null && c.barre.raison !== null ? humanizeRefus(c.barre.raison, cat) : null;
  if (c.offres === null) return raison === null ? [] : [tourTenu(raison, [])];
  const barre = etatDeLaBarre(etat);
  const items = barre.forme === 'ouverte' ? barre.active.items ?? [] : [];
  const offres = c.offres.liste.filter((o) => o.geste || o.candidats.some((k) => k.geste));
  const action = (o: (typeof offres)[number]) => actionDeLOffre(o.id);
  const place = (o: (typeof offres)[number]): Pick<Bouton, 'place'> => ({ place: PLACE_DE_LA_SURFACE[action(o).surface] });
  const apercuDeLAction = ({ rule, label }: (typeof ACTIONS)[number]) => {
    if (!rule) return undefined;
    const { category, id } = cibleCodex(rule);
    return apercuDuRenvoyable(renvoyable(category, id, label, cat), cat);
  };
  const porteePar = (o: (typeof offres)[number], porteur: string | undefined): Pick<Bouton, 'sur'> =>
    (['champ', 'etat'].includes(PLACE_DE_LA_SURFACE[action(o).surface]) && porteur !== undefined ? { sur: porteur } : {});
  const jeuDe = (g: GesteDuNoyau): Bouton['jeu'] => ({ type: g.verbe, args: g.args });
  const bouton = (o: (typeof offres)[number]): Bouton => ({
    type: 'bouton', id: o.id, libelle: action(o).label, jeu: jeuDe(garanti(o.geste, o.id, 'geste de l’offre')), presse: o.armee, focus: false, detail: null, touche: TOUCHE_DE_LA_SURFACE[action(o).surface] ?? null, refus: humanizeRefus(o.refus, cat), icone: action(o).icon,
    apercu: apercuDeLAction(action(o)), ...coutDe(o.economie), ...place(o), ...porteePar(o, o.porteur),
  });
  if (raison !== null) return [tourTenu(raison, offres.map(bouton))];
  const pageDuCandidat = (o: (typeof offres)[number], k: (typeof offres)[number]['candidats'][number]): Pick<Bouton, 'page' | 'detail' | 'dessin'> => {
    if (k.ctx.spellId && barre.forme === 'ouverte') return ficheDuSort(etat, barre.active, k.ctx.spellId, action(o).coutAction, cat);
    const munition = k.ctx.ammoUid && items.find((i) => i.uid === k.ctx.ammoUid);
    if (!munition) return { detail: null };
    const r = renvoyableDeLObjet(munition, munition.label, cat);
    const stock = nombre(unitesDeLObjet(munition));
    return { page: voletDuTerme(`munition/${munition.uid}`, r, iconeDeLObjet(munition, cat), cat, { parts: stock === null ? [] : [puce('nombre', stock, null)] }).page, detail: null };
  };
  /** Le candidat `k` est-il un geste offert qui ne vise personne ? */
  const seNommeSeul = (k: (typeof offres)[number]['candidats'][number]) => k.ctx.gesteOffertId !== undefined && k.ctx.targetId === undefined;
  const seDit = (k: (typeof offres)[number]['candidats'][number]) => k.refus === null || REFUS_DITS.has(k.refus.motif);
  const gestesNommes = (o: (typeof offres)[number]): Bouton[] => o.candidats.flatMap((k): Bouton[] => (k.geste && seNommeSeul(k) && seDit(k) ? [{
    type: 'bouton', id: `${o.id}/${k.ctx.gesteOffertId}`, libelle: k.nom, jeu: jeuDe(k.geste), presse: k.armee, focus: false, detail: null, touche: null, refus: humanizeRefus(k.refus, cat), icone: k.icone, ...coutDe(o.economie), ...place(o),
  }] : []));
  const parCandidat = (o: (typeof offres)[number]): Choix[] => {
    const valeurs = o.candidats.flatMap((k): Bouton[] => (k.geste && !seNommeSeul(k) && seDit(k) ? [{
      type: 'bouton', id: `${o.id}/${Object.values(k.ctx).join('/')}`, libelle: k.nom, jeu: jeuDe(k.geste), presse: k.armee, focus: false,
      touche: null, refus: humanizeRefus(k.refus, cat), ...pageDuCandidat(o, k),
      ...porteePar(o, k.porteur),
    }] : []));
    return valeurs.length ? [{
      type: valeurs.length > CHOIX_EN_BOUTONS ? 'liste' : 'choix', id: idDuChoix(o.id), ton: o.candidats.some((k) => k.armee) ? 'alerte' : 'neutre', libelle: nomDePastille(o.id), focus: false, refus: null, icone: action(o).icon, valeurs,
      page: { type: 'entite', id: o.id, ton: 'neutre', nom: action(o).label, elements: [] },
      ...coutDe(o.economie), ...place(o),
    }] : [];
  };
  /** Les jeux d'armes de l'actif dans leur ordre, celui qu'il a en main pressé, les autres au geste qui les prend, refusés tant qu'il ne les prend pas. MyEdO/game#7778 */
  const jeuxDArmes = (o: (typeof offres)[number], porteur: Combatant): Choix => ({
    type: 'choix', id: idDuChoix(o.id), ton: 'neutre', libelle: action(o).label, focus: false, refus: null, ...place(o),
    valeurs: (porteur.loadouts ?? []).map((set): Bouton => {
      const k = o.candidats.find((x) => x.ctx.loadoutId === set.id);
      return {
        type: 'bouton', id: `${o.id}/${set.id}`, libelle: nomDeLaPanoplie(porteur, set, cat), jeu: k?.geste ? jeuDe(k.geste) : { suite: [] }, presse: !k, focus: false,
        touche: null, refus: k ? humanizeRefus(k.refus, cat) : null, detail: null, sur: set.id,
      };
    }),
  });
  return [...new Set(offres.map((o) => o.economie))].flatMap((e): Choix[] => {
    const part = offres.filter((o) => o.economie === e);
    const uniques = part.filter((o) => !o.candidats.length && o.geste && (EMPLACEMENTS_FIXES.has(e) || o.refus === null || REFUS_DITS.has(o.refus.motif)));
    const boutons = [...uniques.map(bouton), ...part.flatMap(gestesNommes)];
    return [
      ...(boutons.length ? [partDuTour(e, boutons)] : []),
      ...part.filter((o) => o.candidats.length).flatMap((o) => (barre.forme === 'ouverte' && action(o).surface === 'selecteur-de-sets' ? [jeuxDArmes(o, barre.active)] : parCandidat(o))),
    ];
  });
}

/** La touche du rang `i` des emplacements rapides (`TOUCHES_RAPIDES`). */
const toucheDuRang = (i: number): Touche => garanti(TOUCHES_RAPIDES[i], String(i), 'touche du rang');

/** Le nom d'un sort `id` sous sa case, où toutes les Bénédictions commenceraient pareil : ce qui les distingue. */
function nomSousLaCase(id: string, nom: string): string {
  const genre = t('ecran.rapide.benediction');
  return findSpellById(id)?.famille === 'beni' && nom.startsWith(genre) ? nom.slice(genre.length) : nom;
}

/** Le nom `nom` d'un geste sous sa case, sans ce que ses parenthèses précisent, sauf si une autre des cases `noms` se lirait pareil. */
function nomAbrege(nom: string, noms: readonly string[]): string {
  const abrege = (x: string) => x.replace(/ \(.*\)$/, '');
  return noms.filter((x) => abrege(x) === abrege(nom)).length > 1 ? nom : abrege(nom);
}

/** L'id du choix des candidats de l'action `id`, dans la zone des offres. */
const idDuChoix = (id: string): string => `offre/${id}`;

/** Les emplacements rapides de l'actif d'une barre ouverte (`etatDeLaBarre`, la condition des offres), rang par rang : une
 *  case pleine en bouton qui joue le geste de son offre (une suite vide sans offre), pressé quand elle est armée, refusé
 *  de sa raison, ouvert sur le choix de ses candidats s'ils sont plusieurs, sur la page de son sort et détaillé d'elle (`ficheDuSort`), sinon détaillé de son nom entier ;
 *  une case libre en ligne. Chaque case porte la touche de son rang (`toucheDuRang`), pas de son contenu. */
export function rapidesDuCombat(etat: Jeu & { readonly catalogue?: Catalogue }): (Bouton | Ligne)[] {
  const barre = etatDeLaBarre(etat);
  if (barre.forme !== 'ouverte') return [];
  const cat = catalogueDu(etat);
  const cases = emplacementsRapides(etat, barre.active), noms = cases.flatMap((r) => (r ? [r.label] : []));
  return cases.map((r, i): Bouton | Ligne => (r
    ? {
      type: 'bouton', id: `rapide/${i}`, libelle: r.sort ? nomSousLaCase(r.sort, r.label) : nomAbrege(r.label, noms), jeu: r.geste ? { type: r.geste.verbe, args: r.geste.args } : { suite: [] }, presse: r.armee, focus: false, touche: toucheDuRang(i), refus: humanizeRefus(r.refus, cat), icone: r.icon, ...coutDe(r.economie), ...(r.aChoisir ? { ouvre: idDuChoix(r.entree.actionId) } : {}),
      ...(r.sort ? ficheDuSort(etat, barre.active, r.sort, actionDeLOffre(r.entree.actionId).coutAction, cat) : { detail: r.label }),
    }
    : { ...ligne(`rapide/${i}`, t('ecran.rapide.libre')), touche: toucheDuRang(i) }));
}

/** La garniture de l'emplacement rapide `id` (celui de sa case, `rapidesDuCombat`) d'une barre ouverte, que l'hôte ouvre sur
 *  lui : ce que la case tait (son refus, sinon son détail), le bouton qui la vide si elle est pleine, puis tout ce que
 *  l'actif peut y ranger (`garnituresDe`), les modèles d'abord, groupés par leur action, puis les actions par leur part de
 *  l'économie du tour (`listesDeGarnitures`). `null` hors de la barre ouverte. MyEdO/game#7778 */
export function garnitureDuRapide(etat: Jeu & { readonly catalogue?: Catalogue }, id: string): Entite | null {
  const barre = etatDeLaBarre(etat);
  const cases = rapidesDuCombat(etat);
  const k = cases.findIndex((e) => e.id === id);
  if (barre.forme !== 'ouverte' || k < 0) return null;
  const occupant = cases[k];
  return {
    type: 'entite', id, ton: 'neutre', nom: t('ecran.rapide.titre', { n: k + 1 }),
    elements: [
      ...(occupant.type === 'bouton'
        ? [ligne(`${id}/occupant`, [occupant.detail, occupant.refus].filter(Boolean).join('\n')), viderLeRapide(barre.active, k, id)]
        : [ligne(`${id}/occupant`, t('ecran.rapide.changer'))]),
      ...listesDeGarnitures(etat, barre.active, k, id),
    ],
  };
}

/** Les premiers à jouer du round suivant que la colonne de l'ordre montre en tête : de la mise en page. */
export const TETE_DU_ROUND_SUIVANT = 3;

/** L'ordre du tour en vue (`ordreEnVue`), de haut en bas : la tête de l'ordre du round suivant (`ordreDuRoundSuivant`),
 *  ses `TETE_DU_ROUND_SUIVANT` premiers à jouer en rangs `suite/`, le premier au plus bas, sous eux le round qui
 *  commence (`round`) ; puis ceux qui restent à jouer ce round (à partir de `battle.turn` dans `battle.order`) en rangs
 *  `ordre/`, l'actif en bas, en `alerte`. Sous la relance d'Initiative, l'ordre suivant n'est pas tiré : ni `suite/`
 *  ni `round`. Chaque rang : son portrait, ses Blessures en jauge, un ennemi en `echec`, le bouton qui ouvre sa fiche
 *  (`boutonDeFiche`), pressé quand elle est ouverte (`ouverte`), qui la ferme alors, et ses États (`etatsEnPuces`). */
function ordreDuTour(etat: Jeu & { readonly catalogue?: Catalogue }, c: Pick<Combat, 'round'> & { actif: Pick<NonNullable<Combat['actif']>, 'id'> | null }, ouverte: FicheOuverte | null): (Entite | Ligne)[] {
  const b = garanti(etat.battle, 'ordre', 'combat en cours');
  const cat = catalogueDu(etat);
  const enVue = ordreEnVue(etat);
  const rangs = (famille: 'suite' | 'ordre', ids: string[]): Entite[] => ids.flatMap((id): Entite[] => {
    const x = porteurParId(etat, id);
    if (!x) return [];
    const presse = ouverte?.porteur === id;
    const ton: Ton = famille === 'ordre' && id === c.actif?.id ? 'alerte' : campOf(x) !== 'neutre' && !estDuGroupe(etat, id) ? 'echec' : 'neutre';
    return [{
      type: 'entite', id: `${famille}/${id}`, ton, nom: garanti(nomEnVue(etat, id), id, 'nom du rang de l’ordre'),
      elements: [
        { type: 'portrait', id: 'portrait', combattant: id },
        jauge('blessures', t('ecran.jauge.blessures'), [x.wounds.current, x.wounds.max]),
        boutonDeFiche(famille === 'ordre' ? `fiche/${id}` : `fiche/suite/${id}`, t('ecran.fiche.ouvrir'), presse ? null : { porteur: id }, presse),
      ],
      etats: etatsEnPuces(x, cat),
    }];
  }).reverse();
  const suite = ordreDuRoundSuivant(b);
  return [
    ...(suite ? [...rangs('suite', suite.filter((id) => enVue.includes(id)).slice(0, TETE_DU_ROUND_SUIVANT)), ligne('round', t('ecran.round', { round: c.round + 1 }))] : []),
    ...rangs('ordre', enVue.filter((id) => !aAgiCeRound(b, id))),
  ];
}

/** Les zones du tour du combat `c` (`null` : hors combat), de son round, de son tour et de son actif seuls : le round
 *  et le tour en ligne, décomposés (`Ligne.tour`), l'état de l'objectif (`lignesDeLObjectif`), ce qui y est survenu (`ligneDeLEvenement`), l'ordre du tour (`ordreDuTour`), la fiche `ouverte` pressée à son
 *  rang, et le titre du journal. */
export function zonesDuTour(
  etat: Jeu & { readonly catalogue?: Catalogue }, c: (Pick<Combat, 'round' | 'tour' | 'tours'> & { actif: Pick<NonNullable<Combat['actif']>, 'id'> | null }) | null, ouverte: FicheOuverte | null,
): Pick<ZonesDeLEcran, 'combat.tour' | 'combat.ordre' | 'journal.titre'> {
  return {
    'combat.tour': c ? [{
      ...ligne('tour', c.tour === null ? t('ecran.round', { round: c.round }) : t('ecran.tour', { round: c.round, tour: c.tour, tours: c.tours })),
      tour: { round: c.round, tour: c.tour, tours: c.tours },
    }, ...lignesDeLObjectif(etat), ...ligneDeLEvenement(etat)] : [],
    'combat.ordre': c ? ordreDuTour(etat, c, ouverte) : [],
    'journal.titre': c ? [{ type: 'entite', id: 'journal', ton: 'neutre', nom: t('ecran.journal'), elements: [{ type: 'icone', id: 'icone', icone: 'navigation/carnet' }] }] : [],
  };
}

/** La dépense de réserve (`characteristics.options`) que joue chaque influence d'un jet, et le champ que paie le modèle du testeur. LDB 17 l.23-24, l.68 ; CRB 025 l.9-10, l.32 */
const DEPENSE_DE_L_INFLUENCE: Readonly<Partial<Record<RollVerb, readonly ['chance' | 'resilience', string, (c: Combatant) => keyof typeof RESERVES]>>> = {
  relancer: ['chance', 'relancer', () => 'fortune'], ajouterUnDR: ['chance', 'ajouterUnDR', () => 'fortune'], gagnerUnAvantage: ['chance', 'gagnerUnAvantage', () => 'fortune'],
  forcerLaReussite: ['resilience', 'je-ne-faillirai-pas', (c) => modeleDe(c).reserves.resilience],
};

/** L'influence `verbe` et les chances qu'elle donne, de l'emporter si le jeu les dit, de réussir le jet sinon (`chancesEnVue`) ; la relance, sans
 *  elles quand elles ne se comptent pas, l'Avantage `null`. CRB 025 l.9-10 */
function ceQueDonneLInfluence(verbe: RollVerb, c: ChancesEnVue | null): string[] | null {
  const dites = (x: ChancesDuJet | null): number | null => x && pourcentDit(x);
  const [de, vers, relance] = [dites(c?.jet ?? null), dites(c?.avantage ?? null), dites(c?.relance ?? null)];
  if (verbe === 'gagnerUnAvantage' && de !== null && vers !== null) return [t('ecran.jet.influence.avantage'), t('ecran.jet.influence.avantage.chances', { de, vers })];
  return verbe === 'relancer' ? [t('verbe.relancer'), ...(relance === null ? [] : [t('ecran.jet.influence.relance.chances', { chances: relance })])] : null;
}

/** Ce qu'une influence du jet fait et ce qu'elle coûte, au survol de son bouton : la dépense de réserve qu'elle joue
 *  (`DEPENSE_DE_L_INFLUENCE`), sans son prix quand la relance est `gratuite`, ou le Sombre Pacte. LDB 19 l.17 ; MyEdO/game#6888 */
export function influenceExpliquee<E extends Element>(e: E, g: GesteDeLaFenetre | undefined, gratuite: (rangee: string | undefined) => boolean, testeur: Combatant | undefined, cat: Catalogue, chances: (rangee: string | undefined) => ChancesEnVue | null): E {
  const verbe = g && e.type === 'bouton' ? verbeDeJetDe(g.verbe) : null;
  if (!g || !verbe) return e;
  if (verbe === 'pactiser') {
    const pacte = apercuDuRenvoyable(renvoyable('regles', 'sombre-pacte', t('verbe.pactiser'), cat), cat);
    return pacte ? { ...e, apercu: { ...pacte, lignes: [{ nom: t('ecran.jet.cout'), valeur: t('ecran.jet.cout.corruption') }] } } : e;
  }
  const [reserve, id, champ] = DEPENSE_DE_L_INFLUENCE[verbe] ?? [];
  const depense = reserve && id ? depenseOfferteDe(reserve, id, cat) : undefined;
  if (!champ || !depense || !testeur) return e;
  const sansPrix = verbe === 'relancer' && gratuite(g.rangee);
  const nomDeLaReserve = t(RESERVES[champ(testeur)].libelle);
  const prix = sansPrix ? {} : { lignes: [{ nom: t('ecran.jet.cout'), valeur: t(reserve === 'resilience' ? 'ecran.jet.cout.pointDefinitif' : 'ecran.jet.cout.point', { reserve: nomDeLaReserve }) }] };
  const texte = depense.desc ? { texte: depense.desc } : {};
  const donne = e.type === 'bouton' ? ceQueDonneLInfluence(verbe, chances(g.rangee)) : null;
  // Son libellé dit alors son prix : son survol ne le répète pas.
  if (donne) return { ...e, icone: verbe === 'relancer' ? 'interface/refaire' : 'ressource/chance', libelle: [...donne, ...(sansPrix ? [] : [t('ecran.jet.influence.prix', { reserve: nomDeLaReserve })])].join(t('ecran.separateur')), ...(verbe === 'relancer' ? { detail: t('ecran.jet.influence.relance.garde') } : {}), apercu: { nom: depense.label, ...texte } };
  return { ...e, apercu: { nom: depense.label, ...prix, ...texte } };
}
