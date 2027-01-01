/**
 * LA PARTIE HORS DE SA SCÈNE (#3009), commune aux hôtes du noyau : tant qu'aucune partie n'est en cours
 * (`partieEnCours`), chaque faction qu'un joueur mène en entité, avec le bouton qui rouvre la partie neuve pour elle
 * (`{ faction }`), chaque candidat d'une autre compagnie en entité, avec le bouton qui l'engage à gages, chaque
 * pré-tiré de la donnée en entité, avec le bouton qui le recrute, le cœur de règles à choisir, chaque héros du roster de
 * l'hôte en entité, avec le bouton qui le recrute et celui qui le retire du roster (`{ roster }`), et chaque campagne
 * que le jeu remet à l'affichage (`ContenuDUnJeu`, `contenu.ts`) en entité, avec le bouton qui la lance
 * (`{ lancer }`). Le noyau juge chaque refus.
 */
import {
  bourseDeLaCompagnie,
  candidatsOfferts,
  catalogueDu,
  coeurDeLaPartie,
  compagnieParId,
  contratDeLEngage,
  effectifDeLaCompagnie,
  entreeDe,
  ficheDuCombattant,
  formatMoney,
  gagesDuGroupe,
  herosDuRosterOfferts,
  membresDeLaCompagnieDuGroupe,
  memoByRef,
  metierDeLaRecrue,
  paquetDuJeu,
  partieEnCours,
  placeDuHeros,
  pretiresOfferts,
  refusDeLancer,
  refLabel,
  toBrass,
  type BuiltinCampaign,
  type Catalogue,
  type Combatant,
  creatureMontree,
  formeDuCombattant,
  sizeGap,
  type Jeu as Partie,
  humanizeRefus,
  fromBrass,
} from '../noyau/index';
import { t } from '../i18n';
import type { PlayerText } from '../i18n/playerText';
import { avecSigne } from '../lib/avecSigne';
import { garanti } from '../lib/garanti';
import { valeurOuTiret } from '../lib/valeurOuTiret';
import { idDuPretire } from '../lib/idDeHerosDuRoster';
import { idDuMetier, nomDuMetier, type EntreeDuDataset } from '../data/schemas/catalogue/libelles';
import { dataLabel } from '../data/schemas/dataLabel';
import { texteDesIssues } from '../data/schemas/catalogue/enjeux';
import { coeurSchema } from '../data/schemas/grammaire/valeurs/enums';
import {
  avecCout,
  blasonDeLaFaction,
  bouton,
  choix,
  entite,
  jauge,
  ligne,
  portraitDe,
  puce,
  puceDeBourse,
  type Apercu,
  type Bouton,
  type Choix,
  type Entite,
  type Ligne,
  type PlanDuPortrait,
  type Portrait,
  type Puce,
} from './elements';
import type { ContenuDUnJeu } from './contenu';
import { idDeCreatureMontree } from './figurinesEnVue';
import type { RosterMontre } from './roster';
import { valider } from './partie';
import { coutDe } from './reserveEnScene';

/**
 * Les zones de la partie hors de sa scène : son groupe à composer et la campagne à lancer, vides dès qu'elle est en
 * cours (`partieEnCours`, surface du noyau), et le geste qui la quitte.
 */
export interface ZonesDeLaPartie {
  /**
   * la compagnie du groupe en entité (`compagnieDuGroupe`) : son nom, ce que l'écran fait (« Composer le groupe »),
   * ses places tenues sur l'effectif de sa faction (`faction.effectifMax`), sinon sur la taille du groupe (`party`,
   * `tailleDuGroupe`) en jauge dite « 3 sur 4 », sa bourse
   * (`bourseDeLaCompagnie`, ce que portent ses membres) en puce, et les gages de la semaine de ses membres, s'il en est.
   */
  'groupe.titre': Entite[];
  /**
   * « Règles », le cœur de règles de la partie à choisir (`coeurSchema`), le sien pressé, chaque valeur dont le `jeu`
   * `{ coeur }` rouvre la partie neuve à sa graine sous ce cœur (méthode `coeur`), refusée avec sa raison quand un salon
   * est ouvert ou que la compagnie du groupe a un membre (`membresDeLaCompagnieDuGroupe`).
   */
  'groupe.coeur': Choix[];
  /**
   * chaque faction à mener en entité : celle d'une compagnie de départ de la carte (`MapPlace.compagnies`) qui déclare ses
   * espèces (`faction.especes`), au rang de sa présentation (`CompagnieDeDepart.presentation`) : en lignes son nom sous
   * l'écu (`court`), ses races et son effectif (`sous`) et son propos (`propos`) ; en puces ce qu'elle change au jeu (`atoutsDeLaFaction`) ;
   * en entités ses métiers, chacun son portrait (`troupesDeLaFaction`) ; les
   * portraits de sa bande (`figuresDeLaFaction`), son écu (`Entite.blason`), et « Fonder cette bande », pressé pour celle de la compagnie du groupe, dont le `jeu`
   * `{ faction }` rouvre la partie neuve à sa graine pour elle (`factionARouvrir`), refusé comme `groupe.coeur`.
   */
  'groupe.factions': Entite[];
  /**
   * chaque candidat en entité (`candidatsOfferts`, surface du noyau : un membre de la réserve d'une autre compagnie au
   * lieu de la compagnie du groupe) : son nom, son espèce et sa carrière, son portrait (`Portrait`, le combattant que
   * `combattantDeLEcran` résout), ses gages de la semaine en puce, et
   * « Engager » au prix de sa première semaine, dont le `jeu` est l'intention du noyau qui le fait passer à gages à la
   * compagnie du groupe, refusé avec la raison du noyau (`refusDeTransfererLeReserviste`).
   */
  'groupe.candidats': Entite[];
  /**
   * chaque pré-tiré de la donnée en entité (`pretiresOfferts`, surface du noyau) : son nom, son espèce et sa carrière,
   * et « Recruter », dont le `jeu` est l'intention du noyau qui le recrute, refusé avec sa raison (groupe plein, héros
   * déjà au groupe) ; en `page`, son héros `heros/<id>` (`idDuPretire`) : son portrait (`Portrait`, le combattant que
   * `combattantDeLEcran` résout) et sa carrière seule.
   */
  'groupe.pretires': Entite[];
  /**
   * chaque héros du roster de l'hôte en entité (`herosDuRosterOfferts`, surface du noyau) : son nom, son espèce et sa
   * carrière, « Recruter », dont le `jeu` `{ roster: { recruter } }` porte l'id de son héros, refusé avec la raison du
   * noyau (groupe plein, héros déjà au groupe), « Supprimer », dont le `jeu` `{ roster: { retirer } }` le retire du
   * roster, et « Exporter », dont le `jeu` `{ roster: { exporter } }` en demande le fichier (méthode `roster`).
   */
  'groupe.roster': Entite[];
  /** « Importer un personnage… », dont le `jeu` `{ roster: { importer: true } }` demande le choix d'un fichier d'export
   *  (méthode `roster`). */
  'groupe.import': Bouton[];
  /**
   * ce que le chargement du roster a retiré (`RosterMontre.avis` : un roster d'un autre format, des héros élagués de ce
   * que le jeu ne connaît plus), dit tant que la partie se compose.
   */
  'groupe.avis': Ligne[];
  /**
   * chaque campagne du jeu en entité : son nom, son icône, sa description, et « Lancer », dont le `jeu` `{ lancer }` porte l'id
   * que la méthode `lancer` reçoit, refusé avec la raison du noyau (`refusDeLancer` : chez un invité, groupe vide,
   * siège invité à pourvoir, fenêtre qui tient la main) ; en `page`, quand son paquet porte une ouverture (`OuvertureBlock`), son affiche
   * `affiche/<id>` : le titre de l'ouverture en nom, son sur-titre et son chapitre en lignes.
   */
  'groupe.campagnes': Entite[];
}

/** La carte d'un héros que le groupe recrute : son nom, son espèce et sa carrière, puis son portrait, ses puces et ses
 *  boutons. */
export const carte = (id: string, h: { nom: string; espece: string | null; carriere: string | null }, elements: (Portrait | Puce | Bouton)[]): Entite => ({
  type: 'entite', id, ton: 'neutre', nom: h.nom, elements: [ligne('fiche', [h.espece, h.carriere].filter((x) => x !== null).join(t('ecran.separateur'))), ...elements],
});

/** Le contrat de `h` tel qu'il se dit : ce qu'il demande à son engagement (`avance`), puis chaque semaine (`parSemaine`), et
 *  les deux d'un trait (`cout`), l'un ou l'autre seul quand l'autre est nul. */
export function contratEnMots(h: Combatant, cat: Catalogue): { avance: string; parSemaine: string; cout: string } {
  const { semaine, prime, avance } = contratDeLEngage(h, cat);
  const mots = { avance: formatMoney(avance), parSemaine: t('ecran.fondation.parSemaine', { gages: formatMoney(semaine) }) };
  return { ...mots, cout: !toBrass(semaine) ? mots.avance : prime ? t('ecran.fondation.avance', mots) : mots.parSemaine };
}

const suite = (parts: readonly string[]) => parts.join(t('ecran.separateur'));

/** Ce que vaut `h` avant qu'on le prenne (`ficheDuCombattant`) : ses Blessures et ses armes avec la valeur de leur Test
 *  (`faits`), son profil et ses Talents. */
function valeursDuHeros(h: Combatant, cat: Catalogue) {
  const f = ficheDuCombattant(h, () => undefined, cat);
  return {
    faits: suite([`${t('ecran.jauge.blessures')} ${f.blessures[1]}`, ...f.armes.map((a) => `${a.libelle} ${a.valeur}`)]),
    profil: f.caracteristiques,
    talents: suite(f.talents.map((x) => x.libelle)),
  };
}

/** Ce que le candidat `c` montre au survol : son espèce et sa carrière, ce qu'il coûte (`contratEnMots`), et ce qu'il vaut
 *  (`valeursDuHeros`). */
export function apercuDuCandidat(c: ReturnType<typeof candidatsOfferts>[number], etat: Parameters<typeof placeDuHeros>[0], cat: Catalogue): Apercu {
  const { heros } = garanti(placeDuHeros(etat, c.id), c.id, 'place du candidat');
  const { faits, profil, talents } = valeursDuHeros(heros, cat);
  return {
    nom: c.nom, nature: suite([c.espece, c.carriere].filter((x) => x !== null)), faits,
    lignes: [{ nom: t('ecran.groupe.engager'), valeur: contratEnMots(heros, cat).cout }],
    texte: [suite(profil.map((x) => `${x.abrege} ${valeurOuTiret(x.valeur)}`)), talents].filter(Boolean).join('\n\n'),
  };
}

/** Le héros `id` qui s'offre au groupe, ouvert : son portrait et sa carrière. */
const herosOuvert = (id: string, { nom, carriere }: { nom: string; carriere: string | null }): Entite =>
  ({ type: 'entite', id: `heros/${id}`, ton: 'neutre', nom, elements: [{ type: 'portrait', id: 'portrait', combattant: id }, ...(carriere === null ? [] : [ligne('carriere', carriere)])] });

/** L'affiche de la campagne `c` : l'ouverture de son paquet (`paquetDuJeu`), son titre en nom, son sur-titre et son
 *  chapitre en lignes ; `undefined` sans ouverture. */
const afficheDeLaCampagne = memoByRef((c: BuiltinCampaign): Entite | undefined => {
  const o = paquetDuJeu(c).narratif.ouverture;
  return o && {
    type: 'entite', id: `affiche/${c.id}`, ton: 'neutre', nom: o.titre,
    elements: [...(o.surtitre ? [ligne('sur', o.surtitre)] : []), ...(o.chapitre ? [ligne('chapitre', o.chapitre)] : [])],
  };
});

/** Combien des membres d'une bande l'écran du choix de la faction montre. */
const FIGURES_DE_LA_FACTION = 8;
/** Le type d'unité de `h` : sa créature, sinon sa carrière et son espèce. */
const typeDUnite = (h: Combatant): string => h.creatureId ?? `${h.career ?? ''}/${h.species ?? ''}`;
/** Où `h` se tient dans sa bande : au fond s'il dépasse la Taille moyenne, au sol s'il est une bête. */
const planDe = (h: Combatant, cat: Catalogue): PlanDuPortrait | undefined =>
  sizeGap(h.size, undefined, cat) > 0 ? 'fond' : formeDuCombattant(h, cat)?.corps ? 'sol' : undefined;
/** Les portraits de la bande que mène la faction `faction` dans la partie `etat` : un membre de chaque type d'unité, son
 *  chef en tête, les créatures `figures` qu'elle engage plus tard, puis le reste de ses membres. */
function figuresDeLaFaction(etat: Pick<Partie, 'compagnies'> & Parameters<typeof effectifDeLaCompagnie>[0], faction: string, figures: readonly string[], cat: Catalogue): Portrait[] {
  const membres = etat.compagnies.filter((c) => c.faction === faction).flatMap((c) => effectifDeLaCompagnie(etat, c.id));
  const premiers = [...new Map([...membres].reverse().map((h) => [typeDUnite(h), h])).values()].sort((a, b) => membres.indexOf(a) - membres.indexOf(b));
  const aVenir = figures.map((id) => creatureMontree(id, idDeCreatureMontree(id), cat));
  return [...premiers, ...aVenir, ...membres.filter((h) => !premiers.includes(h))].slice(0, FIGURES_DE_LA_FACTION).map((h) => {
    const plan = planDe(h, cat);
    return { ...portraitDe(h.id), ...(plan ? { plan } : {}) };
  });
}

/** Ceux que la faction `faction` mène dans la partie `etat`, chaque métier une fois, son chef d'abord (`troupe/<métier>`) : ceux du profil de sa compagnie, puis les créatures
 *  `figures` qu'elle engage plus tard, chacun sous les traits d'un membre, sinon de sa créature ; un métier que rien ne montre encore n'y est pas. MyEdO/game#5215 */
function troupesDeLaFaction(etat: Parameters<typeof figuresDeLaFaction>[0] & Pick<Partie, 'profilsDeCompagnie'>, faction: string, figures: readonly string[], cat: Catalogue): Entite[] {
  const siennes = etat.compagnies.filter((c) => c.faction === faction), membres = siennes.flatMap((c) => effectifDeLaCompagnie(etat, c.id));
  const metiers = siennes.flatMap((c) => (c.pilotage ? etat.profilsDeCompagnie[c.pilotage.profil]?.recrues ?? [] : [])).map((r) => metierDeLaRecrue(r, cat));
  return [...new Set([...metiers, ...figures])].flatMap((m) => {
    const qui = membres.find((h) => idDuMetier(h, cat) === m)?.id ?? (entreeDe('creatures', m, cat) && idDeCreatureMontree(m));
    return qui ? [entite(`troupe/${m}`, nomDuMetier(m, cat), [portraitDe(qui)])] : [];
  });
}

/** Ce que la faction `f` change au jeu, chacun son nom et son effet, son coût en `valeur` : les Talents qu'elle donne, sa richesse, les raretés qu'on lui montre, puis ce qu'elle fait seule de ce
 *  qu'elle met en réserve et de ses prisonniers, hors des `communes` à toutes les factions. MyEdO/game#5215 */
function atoutsDeLaFaction(f: EntreeDuDataset<'factions'>, communes: readonly string[], cat: Catalogue): Puce[] {
  const atout = (id: string, nom: PlayerText, icone: string | undefined, effet: string, cout: string | null = null): Puce => ({ ...puce(`atout/${id}`, nom, cout, effet), icone });
  const activite = (id: string, cout: (a: EntreeDuDataset<'activities'>) => string): Puce[] => {
    const a = entreeDe('activities', id, cat);
    return a?.flow && a.stake && !communes.includes(id) ? [atout(id, dataLabel(a.label), a.icon, texteDesIssues(a.stake), cout(a))] : [];
  };
  return [
    ...(f.atouts ?? []).flatMap((a) => a.talents.map((x) => atout(x.id, refLabel('talents', x, undefined, cat), entreeDe('talents', x.id, cat)?.icon, a.effet))),
    ...(f.richesseDeDepartPct === undefined ? [] : [atout('richesse', t('ecran.groupe.factions.richesse'), 'ressource/bourse', t('ecran.groupe.factions.richesse.effet', { pct: avecSigne(f.richesseDeDepartPct) }))]),
    ...(f.raretesEnPlus === undefined ? [] : [atout('raretes', t('ecran.groupe.factions.raretes'), 'objet/joyau', t('ecran.groupe.factions.raretes.effet', { n: f.raretesEnPlus }))]),
    ...(f.usages ?? []).flatMap((id) => activite(id, (a) => t('ecran.reserveDeLaBande.cout', { n: coutDe(a.flow) }))),
    ...voiesDesCaptifs(f).flatMap((id) => activite(id, () => t('ecran.groupe.factions.captif'))),
  ];
}
/** Les Activités qui finissent la captivité des prisonniers de la faction `f`. */
const voiesDesCaptifs = (f: EntreeDuDataset<'factions'>): readonly string[] => (typeof f.captifs === 'object' ? f.captifs.voies : []);

/** Les factions qu'un joueur mène dans la partie neuve `etat`, au rang de leur présentation (`groupe.factions`), leur
 *  choix refusé par `refus`. MyEdO/game#5215 */
function factionsAMener(etat: Parameters<typeof figuresDeLaFaction>[0] & Pick<Partie, 'worldMap' | 'compagnieDuGroupe' | 'profilsDeCompagnie'>, cat: Catalogue, refus: string | null): Entite[] {
  const departs = (etat.worldMap?.places ?? []).flatMap((lieu) => (lieu.compagnies ?? []).flatMap((c) => {
    const faction = c.faction && entreeDe('factions', c.faction.id, cat);
    return faction?.races ? [{ faction, especes: faction.races, presentation: c.presentation }] : [];
  })).sort((a, b) => (a.presentation?.rang ?? Infinity) - (b.presentation?.rang ?? Infinity));
  const courante = compagnieParId(etat, etat.compagnieDuGroupe)?.faction;
  const communes = departs.slice(1).reduce((voies, d) => voies.filter((id) => voiesDesCaptifs(d.faction).includes(id)), departs.length > 1 ? voiesDesCaptifs(departs[0].faction) : []);
  return departs.map(({ faction, especes, presentation }) => ({
    ...entite(`faction/${faction.id}`, faction.label, [
      ligne('court', presentation?.nomCourt ?? faction.label),
      ligne('sous', [especes.map((id) => garanti(entreeDe('races', id, cat), id, 'race').groupe).join(', '), ...(faction.effectifMax === undefined ? [] : [t('ecran.groupe.factions.effectif', { n: faction.effectifMax })])].join(' · ')),
      ...(presentation ? [ligne('propos', presentation.propos)] : []),
      ...atoutsDeLaFaction(faction, communes, cat),
      ...troupesDeLaFaction(etat, faction.id, presentation?.figures ?? [], cat),
      ...figuresDeLaFaction(etat, faction.id, presentation?.figures ?? [], cat),
      bouton(`choisir/${faction.id}`, t('ecran.groupe.factions.choisir'), { faction: faction.id }, faction.id === courante, refus),
    ]),
    blason: blasonDeLaFaction(faction, cat),
  }));
}

/** Les zones de la partie `etat` hors de sa scène : le geste qui ouvre ses sauvegardes, celui qui la quitte, et,
 *  avant son lancement, son groupe à composer, des candidats à gages, des pré-tirés si le jeu les offre
 *  (`offreLesPretires`) et du roster `roster` de l'hôte, `null` pour un jeu sans roster, et la campagne à lancer,
 *  parmi les campagnes `campagnes` du jeu. */
export function zonesDeLaPartie(
  etat: Parameters<typeof herosDuRosterOfferts>[0] & Parameters<typeof candidatsOfferts>[0] & Pick<Partie, 'scene' | 'pendingCampaign' | 'offreLesPretires' | 'gameTime' | 'party' | 'compagnies' | 'worldMap' | 'profilsDeCompagnie'> & { readonly catalogue?: Catalogue },
  roster: RosterMontre | null,
  campagnes: ContenuDUnJeu['campagnes'],
): ZonesDeLaPartie {
  if (partieEnCours(etat)) return { 'groupe.titre': [], 'groupe.coeur': [], 'groupe.factions': [], 'groupe.candidats': [], 'groupe.pretires': [], 'groupe.roster': [], 'groupe.import': [], 'groupe.avis': [], 'groupe.campagnes': [] };
  const refus = humanizeRefus(refusDeLancer(etat), catalogueDu(etat));
  const coeur = coeurDeLaPartie(catalogueDu(etat));
  const refusDeRouvrir = etat.net.mode !== 'local' ? t('ecran.groupe.coeur.refus.salon')
    : membresDeLaCompagnieDuGroupe(etat).length > 0 ? t('ecran.groupe.coeur.refus.groupe') : null;
  const compagnie = garanti(compagnieParId(etat, etat.compagnieDuGroupe), etat.compagnieDuGroupe, 'compagnie du groupe');
  const places = (compagnie.faction && entreeDe('factions', compagnie.faction, catalogueDu(etat))?.effectifMax) ?? etat.tailleDuGroupe;
  return {
    'groupe.titre': [{
      type: 'entite', id: 'compagnie', ton: 'neutre', nom: compagnie.label,
      elements: [ligne('sous', t('ecran.groupe.composer')), jauge('places', t('ecran.groupe.places'), [etat.party.length, places], t('ecran.groupe.places.texte', { courant: etat.party.length, max: places })),
        puceDeBourse(bourseDeLaCompagnie(etat, etat.compagnieDuGroupe)),
        ...(membresDeLaCompagnieDuGroupe(etat).some((h) => h.gages && !h.dead) ? [puce('gages', t('ecran.groupe.gages'), formatMoney(gagesDuGroupe(etat)))] : [])],
    }],
    'groupe.coeur': [choix('coeur', t('ecran.groupe.coeur'), coeurSchema.options.map((c) => bouton(`coeur/${c}`, c, { coeur: c }, c === coeur, refusDeRouvrir)))],
    'groupe.factions': factionsAMener(etat, catalogueDu(etat), refusDeRouvrir),
    'groupe.candidats': candidatsOfferts(etat).map((c) => ({ ...carte(`candidat/${c.id}`, c, [
      { type: 'portrait', id: 'portrait', combattant: c.id },
      puce('gages', t('ecran.groupe.gages'), formatMoney(c.gages)),
      ...(c.prime ? [puce('prime', t('ecran.groupe.prime'), formatMoney(c.prime))] : []),
      { ...bouton(`engager/${c.id}`, avecCout(t('ecran.groupe.engager'), { prix: c.prime ? fromBrass(toBrass(c.gages) + toBrass(c.prime)) : c.gages }), c.engagement, false, humanizeRefus(c.refus, catalogueDu(etat))), apercu: apercuDuCandidat(c, etat, catalogueDu(etat)) },
    ]), page: herosOuvert(c.id, c) })),
    'groupe.pretires': (etat.offreLesPretires ? pretiresOfferts(etat) : []).map((p) => ({ ...carte(`pretire/${p.id}`, p, [bouton(`recruter/${p.id}`, t('ecran.groupe.recruter'), p.recrutement, false, humanizeRefus(p.refus, catalogueDu(etat)))]), page: herosOuvert(idDuPretire(p.id), p) })),
    'groupe.roster': (roster ? herosDuRosterOfferts(etat, roster.heros) : []).map((h) => carte(`roster/${h.id}`, h, [
      bouton(`recruter/${h.id}`, t('ecran.groupe.recruter'), { roster: { recruter: h.id } }, false, humanizeRefus(h.refus, catalogueDu(etat))),
      bouton(`retirer/${h.id}`, t('picker.hero.delete'), { roster: { retirer: h.id } }),
      bouton(`exporter/${h.id}`, t('picker.hero.export'), { roster: { exporter: h.id } }),
    ])),
    'groupe.import': roster ? [bouton('importer', t('picker.import.btn'), { roster: { importer: true } })] : [],
    'groupe.avis': roster?.avis == null ? [] : [ligne('roster', roster.avis, 'alerte')],
    'groupe.campagnes': campagnes.map((c): Entite => {
      const page = afficheDeLaCampagne(c);
      return {
        type: 'entite', id: `campagne/${c.id}`, ton: 'neutre', nom: c.label, icone: c.icon, elements: [...(c.desc ? [ligne('desc', c.desc)] : []), bouton(`lancer/${c.id}`, t('ecran.groupe.lancer'), { lancer: c.id }, false, refus)],
        ...(page ? { page } : {}),
      };
    }),
  };
}

/** Ce que demande le bouton `b` d'une valeur sous laquelle rouvrir la partie neuve `etat` : la graine des brouillons à
 *  laquelle la rouvrir, son refus, ou `null` quand la partie l'a déjà. */
const aRouvrir = (etat: Pick<Partie, 'suiteDesBrouillons'>, b: Bouton): { graine: number } | { refus: string } | null =>
  (b.refus ? { refus: b.refus } : b.presse ? null : { graine: etat.suiteDesBrouillons.graine });

type PartieARouvrir = Parameters<typeof zonesDeLaPartie>[0] & Pick<Partie, 'suiteDesBrouillons'>;

/** Ce que la valeur `coeur` de la zone `groupe.coeur` de la partie neuve `etat` demande (`aRouvrir`) ; erreur de validation
 *  sur une valeur que la zone n'offre pas (la partie en cours ne l'offre plus). L'appelant ferme et rouvre. #7000 */
export function coeurARouvrir(etat: PartieARouvrir, coeur: unknown): ReturnType<typeof aRouvrir> {
  const b = zonesDeLaPartie(etat, null, [])['groupe.coeur'].flatMap((c) => c.valeurs).find((v) => 'coeur' in v.jeu && v.jeu.coeur === coeur);
  valider(b, 'coeur : coeur, une valeur de la zone groupe.coeur que l’écran offre');
  return aRouvrir(etat, b!);
}

/** Ce que la faction `faction` de la zone `groupe.factions` de la partie neuve `etat` demande (`aRouvrir`) ; erreur de
 *  validation sur une faction que la zone n'offre pas. L'appelant ferme et rouvre. MyEdO/game#5215 */
export function factionARouvrir(etat: PartieARouvrir, faction: unknown): ReturnType<typeof aRouvrir> {
  const b = zonesDeLaPartie(etat, null, [])['groupe.factions'].flatMap((e) => e.elements).find((x): x is Bouton => x.type === 'bouton' && 'faction' in x.jeu && x.jeu.faction === faction);
  valider(b, 'faction : faction, une valeur de la zone groupe.factions que l’écran offre');
  return aRouvrir(etat, b!);
}
