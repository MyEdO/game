/**
 * LA PARTIE HORS DE SA SCÈNE (#3009), commune aux hôtes du noyau : tant qu'aucune partie n'est en cours
 * (`partieEnCours`), chaque faction qu'un joueur mène en entité, avec le bouton qui rouvre la partie neuve pour elle
 * (`{ faction }`), chaque candidat d'une autre compagnie en entité, avec le bouton qui l'engage à gages, chaque
 * pré-tiré de la donnée en entité, avec le bouton qui le recrute, le cœur de règles à choisir, chaque héros du roster de
 * l'hôte en entité, avec le bouton qui le recrute et celui qui le retire du roster (`{ roster }`), et chaque campagne
 * que le jeu remet à l'affichage (`ContenuDUnJeu`, `contenu.ts`) en entité, avec le bouton qui la lance
 * (`{ lancer }`) ; à tout moment, ses gestes (`partie.gestes`) et le menu qui les offre (`partie.menu`). Le noyau juge
 * chaque refus.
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
  nomDeLaScene,
  paquetDuJeu,
  partieEnCours,
  placeDuHeros,
  pretiresOfferts,
  refusDeLancer,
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
import { garanti } from '../lib/garanti';
import { idDuPretire } from '../lib/idDeHerosDuRoster';
import { memeJsonCanonique } from '../lib/jsonCanonique.mjs';
import { coeurSchema } from '../data/schemas/grammaire/valeurs/enums';
import {
  avecCout,
  blasonDeLaFaction,
  bouton,
  choix,
  entite,
  instantDeJeu,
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
  type ZoneDuKit,
} from './elements';
import type { ContenuDUnJeu } from './contenu';
import { idDeCreatureMontree } from './projection';
import type { RosterMontre } from './roster';
import { valider } from './partie';

/**
 * @contrat Vue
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
   * espèces (`faction.especes`), au rang de sa présentation (`CompagnieDeDepart.presentation`), qui donne son nom sous
   * l'écu (`court`) et son texte (`texte`) en lignes, son lieu de départ, les races qu'elle engage et son
   * effectif en puces, une puce `ennemi/<faction>` par faction de la zone qui lui est hostile ou à qui elle l'est, les
   * portraits de sa bande (`figuresDeLaFaction`), son écu (`Entite.blason`), et « Fonder cette bande », pressé pour celle de la compagnie du groupe, dont le `jeu`
   * `{ faction }` rouvre la partie neuve à sa graine pour elle (`factionARouvrir`), refusé comme `groupe.coeur`.
   */
  'groupe.factions': ZoneDuKit<Entite[]>;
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
   * ce que le chargement du roster a retiré (`avisDuRoster` : un roster d'un autre format, des héros élagués de ce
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
  /**
   * « Sauvegardes », dont le `jeu` `{ sauvegardes: true }` ouvre le panneau des sauvegardes (méthode `sauvegardes`),
   * « Options », dont le `jeu` `{ reglages: true }` ouvre le panneau des réglages (méthode `reglages`),
   * « Jouer en ligne », dont le `jeu` `{ salon: true }` ouvre le panneau du salon (méthode `salon`), puis
   * « Quitter la partie », dont le `jeu` `{ quitter: true }` appelle la méthode `quitter` ; chacun avec son dessin (`icone`).
   */
  'partie.gestes': Bouton[];
  /** le menu qui offre les gestes du groupe et de la partie (`groupe.gestes`, `partie.gestes`) : son nom, que dit son
   *  infobulle, et son icône ; en `page`, l'instant de la partie (`instantDeJeu` : sa scène, sans nom hors d'une
   *  scène, sa date, son heure), absent tant qu'aucune partie n'est en cours et que la compagnie n'a aucun membre. */
  'partie.menu': Entite[];
}

/** La carte d'un héros que le groupe recrute : son nom, son espèce et sa carrière, puis son portrait, ses puces et ses
 *  boutons. */
export const carte = (id: string, h: { nom: string; espece: string | null; carriere: string | null }, elements: (Portrait | Puce | Bouton)[]): Entite => ({
  type: 'entite', id, ton: 'neutre', nom: h.nom, elements: [ligne('fiche', [h.espece, h.carriere].filter((x) => x !== null).join(t('ecran.separateur'))), ...elements],
});

/** Le contrat de `h` tel qu'il se dit : ce qu'il demande à son engagement (`avance`), puis chaque semaine (`parSemaine`), et
 *  les deux d'un trait (`cout`), la semaine seule quand nulle prime ne s'y ajoute. */
export function contratEnMots(h: Combatant, cat: Catalogue): { avance: string; parSemaine: string; cout: string } {
  const { semaine, prime, avance } = contratDeLEngage(h, cat);
  const mots = { avance: formatMoney(avance), parSemaine: t('ecran.fondation.parSemaine', { gages: formatMoney(semaine) }) };
  return { ...mots, cout: prime ? t('ecran.fondation.avance', mots) : mots.parSemaine };
}

const suite = (parts: readonly string[]) => parts.join(t('ecran.separateur'));

/** Ce que vaut `h` avant qu'on le prenne (`ficheDuCombattant`) : ses Blessures et ses armes avec la valeur de leur Test
 *  (`faits`), son profil et ses Talents. */
function valeursDuHeros(h: Combatant, cat: Catalogue) {
  const f = garanti(ficheDuCombattant(h, () => undefined, cat), h.id, 'fiche du héros à prendre');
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
    texte: [suite(profil.map((x) => `${x.abrege} ${x.valeur}`)), talents].filter(Boolean).join('\n\n'),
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

/** Le menu de la partie et ses gestes, sans partie à lire : l'entité qui le nomme, à son dessin, `instant`, celui de la
 *  partie qu'il reprend, en `page`, absent quand rien ne se reprend (un combat rejoué hors de toute partie). */
export const zonesDuMenuDeLaPartie = (instant?: Entite): Pick<ZonesDeLaPartie, 'partie.gestes' | 'partie.menu'> => ({
  'partie.gestes': [
    { ...bouton('sauvegardes', t('ecran.partie.sauvegardes'), { sauvegardes: true }), icone: 'fichier/enregistrer' },
    { ...bouton('reglages', t('ecran.partie.reglages'), { reglages: true }), icone: 'interface/reglages' },
    { ...bouton('salon', t('coop.title.local'), { salon: true }), icone: 'navigation/en-ligne' },
    { ...bouton('quitter', t('ecran.partie.quitter'), { quitter: true }), icone: 'interface/sortir' },
  ],
  'partie.menu': [{ ...entite('menu', t('ecran.partie.menu'), [{ type: 'icone', id: 'icone', icone: 'interface/reglages' }]), ...(instant ? { page: instant } : {}) }],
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

/** Les factions qu'un joueur mène dans la partie neuve `etat`, au rang de leur présentation (`groupe.factions`), leur
 *  choix refusé par `refus`. MyEdO/game#5215 */
function factionsAMener(etat: Parameters<typeof figuresDeLaFaction>[0] & Pick<Partie, 'worldMap' | 'compagnieDuGroupe'>, cat: Catalogue, refus: string | null): Entite[] {
  const departs = (etat.worldMap?.places ?? []).flatMap((lieu) => (lieu.compagnies ?? []).flatMap((c) => {
    const faction = c.faction && entreeDe('factions', c.faction.id, cat);
    return faction?.races ? [{ lieu, faction, especes: faction.races, presentation: c.presentation }] : [];
  })).sort((a, b) => (a.presentation?.rang ?? Infinity) - (b.presentation?.rang ?? Infinity));
  const courante = compagnieParId(etat, etat.compagnieDuGroupe)?.faction;
  const hostile = (de: (typeof departs)[number]['faction'], envers: string) => !!de.relations?.some((r) => r.faction.id === envers && r.attitude === 'hostile');
  return departs.map(({ lieu, faction, especes, presentation }) => ({
    ...entite(`faction/${faction.id}`, faction.label, [
      ligne('court', presentation?.nomCourt ?? faction.label),
      ...(presentation ? [ligne('texte', presentation.propos)] : []),
      puce('depart', t('ecran.groupe.factions.depart'), lieu.label),
      puce('especes', t('ecran.groupe.factions.especes'), especes.map((id) => garanti(entreeDe('races', id, cat), id, 'race').groupe).join(', ')),
      ...(faction.effectifMax === undefined ? [] : [puce('effectif', t('ecran.groupe.factions.effectif'), t('ecran.groupe.factions.effectif.texte', { n: faction.effectifMax }))]),
      ...departs.filter((d) => hostile(faction, d.faction.id) || hostile(d.faction, faction.id)).map((d) => puce(`ennemi/${d.faction.id}`, t('ecran.groupe.factions.ennemi'), d.faction.label)),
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
  etat: Parameters<typeof herosDuRosterOfferts>[0] & Parameters<typeof candidatsOfferts>[0] & Pick<Partie, 'scene' | 'pendingCampaign' | 'offreLesPretires' | 'gameTime' | 'party' | 'compagnies' | 'worldMap'> & { readonly catalogue?: Catalogue },
  roster: RosterMontre | null,
  campagnes: ContenuDUnJeu['campagnes'],
): ZonesDeLaPartie {
  const { 'partie.gestes': gestes, 'partie.menu': menu } = zonesDuMenuDeLaPartie(
    partieEnCours(etat) || membresDeLaCompagnieDuGroupe(etat).length > 0 ? instantDeJeu('instant', nomDeLaScene(etat) ?? '', etat.gameTime, catalogueDu(etat)) : undefined);
  if (partieEnCours(etat)) return { 'groupe.titre': [], 'groupe.coeur': [], 'groupe.factions': [], 'groupe.candidats': [], 'groupe.pretires': [], 'groupe.roster': [], 'groupe.import': [], 'groupe.avis': [], 'groupe.campagnes': [], 'partie.gestes': gestes, 'partie.menu': menu };
  const refus = humanizeRefus(refusDeLancer(etat), catalogueDu(etat));
  const coeur = coeurDeLaPartie(catalogueDu(etat));
  const refusDeRouvrir = etat.net.mode !== 'local' ? t('ecran.groupe.coeur.refus.salon')
    : membresDeLaCompagnieDuGroupe(etat).length > 0 ? t('ecran.groupe.coeur.refus.groupe') : null;
  const compagnie = garanti(compagnieParId(etat, etat.compagnieDuGroupe), etat.compagnieDuGroupe, 'compagnie du groupe');
  const places = (compagnie.faction && entreeDe('factions', compagnie.faction, catalogueDu(etat))?.effectifMax) ?? etat.tailleDuGroupe;
  return {
    'partie.gestes': gestes,
    'partie.menu': menu,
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

/** Le bouton des zones `groupe.roster` et `groupe.import` de `z` qui joue le geste du roster `roster`, égal en
 *  profondeur (`memeJsonCanonique`) ; `undefined` quand l'écran n'en offre aucun. */
export function boutonDuRoster(z: Pick<ZonesDeLaPartie, 'groupe.roster' | 'groupe.import'>, roster: unknown): Bouton | undefined {
  const joue = { roster };
  return [...z['groupe.import'], ...z['groupe.roster'].flatMap((e) => e.elements.filter((x): x is Bouton => x.type === 'bouton'))].find((b) => memeJsonCanonique(b.jeu, joue));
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
