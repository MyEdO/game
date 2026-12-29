/**
 * LES PRISONNIERS EN SCÈNE (MyEdO/game#7707 ; MyEdO/game#7801) : ceux que garde le groupe, leur garde et leur sort, et les siens captifs
 * (`DomaineEnScene`). Le noyau juge ce qu'il s'y décide (`captifsEnVue`). Lecteur PUR.
 */
import {
  captifsEnVue,
  catalogueDu,
  coeurDeLaPartie,
  formatMoney,
  fromBrass,
  libelleDeDifficulte,
  type Catalogue,
  type Jeu,
} from '../noyau/index';
import { compteEnLettres, enTete, pluriel, t } from '../i18n';
import type { TenueAuCommerce } from './commerce';
import { auServiceOuvert, voiesDuNoyau, type DomaineEnScene, type FigureDuDomaine, type ServiceDuDomaine, type Voie } from './domaineEnScene';
import { ligne, puce, type Choix, type Puce } from './elements';
import { figurant, foule } from './figurants';
import { sansArticle, sousDuLieu } from './lieuTenu';

type Partie = Jeu & { readonly catalogue?: Catalogue };
type EnVue = NonNullable<ReturnType<typeof captifsEnVue>>;
type Gardes = NonNullable<EnVue['gardes']>;
type Siens = NonNullable<EnVue['siens']>;
type Vu = Gardes['vu'];

const argent = (sous: number) => formatMoney(fromBrass(sous));
const compte = (cle: 'nombre' | 'gardes' | 'nombreDesSiens' | 'hommes' | 'jours', n: number) => t(`ecran.prisonniers.${cle}`, { n: n.toLocaleString('fr'), s: pluriel(n) });
const nomDit = (c: Vu): string => c.nom ?? t('ecran.prisonniers.garnison');
const seul = (c: Vu): boolean => c.nom !== null;
const suite = (...x: (string | null)[]): string => x.filter((y) => y !== null).join(t('ecran.separateur'));
const siensDits = (c: Vu): string => (c.siens === null ? t('ecran.prisonniers.rien') : sansArticle(c.siens));

/** Un captif debout, ou une troupe : ce qu'il vaut, sa prime ou sa rançon. */
const debout = (c: Vu, sous: string | null, tenu: boolean): FigureDuDomaine => ({
  id: `captif/${c.id}`, nom: nomDit(c), sous: suite(sous, argent(c.prime ?? c.valeur)), tenu,
  figures: c.carriere !== undefined ? [figurant('carriere', c.carriere, c.id)] : c.profil === undefined ? [] : seul(c) ? [figurant('creature', c.profil, c.id)] : foule(c.profil, c.nombre),
});
/** Depuis quand, et chez qui. */
const depuis = (c: Vu): Puce => puce('depuis', t('ecran.prisonniers.pris'), c.jours ? compte('jours', c.jours) : t('ecran.prisonniers.aujourdhui'));

export function garderEnScene(etat: Partie, { choisi, service }: TenueAuCommerce): DomaineEnScene | null {
  const vue = captifsEnVue(etat, choisi?.startsWith('captif/') ? choisi.slice('captif/'.length) : undefined);
  if (!vue) return null;
  const cat = catalogueDu(etat);
  const { lieu, gardes, siens } = vue;
  const voies: Voies = (libelle, liste) => voiesDuNoyau(libelle, liste, cat);
  const auxSiens = siens && (service === 'siens' || !gardes);
  return auServiceOuvert({ titre: t('ecran.prisonniers.prisonniers'), faits: [
    suite(lieu.nom, sousDuLieu(lieu)), auxSiens ? t('ecran.prisonniers.piedSiens', { gardien: siens.vu.gardien ?? siens.vu.lieu }) : t('ecran.prisonniers.piedCaptifs'),
  ] }, [
    ...(gardes ? [{ id: 'captifs', nom: t('ecran.prisonniers.service.captifs'), contenu: () => lesPrisonniers(gardes, voies) }] : []),
    ...(siens ? [{ id: 'siens', nom: t('ecran.prisonniers.service.siens'), contenu: () => lesSiens(siens, voies, (d) => libelleDeDifficulte(d, coeurDeLaPartie(cat))) }] : []),
  ], service);
}

type Voies = (libelle: string, liste: readonly Voie[]) => Choix;

/** Les prisonniers du groupe, celui que l'on regarde et sa garde dans la scène, et ce qu'on en décide. LDB 09 l.124 ; DSLF 086 l.11 */
function lesPrisonniers({ tous, vu, sorts, nombre, deGarde, garde }: Gardes, voies: Voies): ServiceDuDomaine {
  const un = seul(vu), { echange, enrolement, justice } = sorts;
  const sousDe = (c: Vu) => (c.prime !== null ? t('ecran.prisonniers.recherche') : seul(c) ? c.metier : compte('hommes', c.nombre));
  const deTrop = garde.tenus - garde.places;
  return {
    debout: tous.map((c) => debout(c, sousDe(c), c.id === vu.id)),
    comptes: [
      { id: 'garde', nom: t('ecran.prisonniers.laGarde'), valeur: compte('gardes', deGarde), sous: t('ecran.prisonniers.unPour', { n: compteEnLettres(garde.parHomme) }) },
      { id: 'gardes', nom: t('ecran.prisonniers.gardesTenus'), valeur: compte('nombre', nombre), mesure: { nom: t('ecran.prisonniers.places'), dit: t('ecran.jauge', { courant: garde.tenus, max: garde.places }), jauge: [garde.tenus, garde.places] } },
      { id: 'vivres', nom: t('ecran.prisonniers.vivres'), valeur: garde.vivres ? argent(garde.vivres) : t('ecran.prisonniers.rien') },
    ],
    feuille: { titre: nomDit(vu), sous: vu.commandait ? t(`ecran.prisonniers.commandait.${vu.commandait.poste}`, { lieu: vu.commandait.lieu }) : un ? vu.metier ?? '' : t('ecran.prisonniers.rendue'), note: t(vu.auMonde ? 'ecran.prisonniers.noteDuMonde' : vu.commandait ? 'ecran.prisonniers.noteDuChef' : 'ecran.prisonniers.note'), blocs: [
      ...(un ? [] : [puce('hommes', t('ecran.prisonniers.captifs'), vu.nombre.toLocaleString('fr'))]), puce('siens', t('ecran.prisonniers.siens'), siensDits(vu)), ...(un ? [depuis(vu)] : []),
      ...(deTrop > 0 ? [ligne('avis/garde', deTrop === 1 ? t('ecran.prisonniers.unDeTrop') : t('ecran.prisonniers.deTrop', { n: deTrop }), 'alerte')] : []),
      voies(t(un ? 'ecran.prisonniers.sonSort' : 'ecran.prisonniers.leurSort'), [
        { id: 'rancon', nom: t('ecran.prisonniers.rancon'), geste: sorts.rancon, exige: t('ecran.prisonniers.ranconExige'), prix: argent(vu.valeur), aide: t('ecran.prisonniers.ranconAide') },
        {
          id: 'echange', nom: t(un ? 'ecran.prisonniers.lEchanger' : 'ecran.prisonniers.lesEchanger'), geste: echange, prix: echange.contre ? nomDit(echange.contre) : '',
          exige: echange.contre ? t('ecran.prisonniers.echangeExige', { nom: nomDit(echange.contre) }) : '', aide: t('ecran.prisonniers.echangeAide'), ...(echange.contre ? {} : { ferme: t('ecran.prisonniers.sansEchange') }),
        },
        {
          id: 'enrolement', nom: t(un ? 'ecran.prisonniers.lEnroler' : 'ecran.prisonniers.lesEnroler'), geste: enrolement, aide: t('ecran.prisonniers.enrolerAide'),
          exige: enrolement.hommes === null ? t('ecran.prisonniers.enrolerExige') : t('ecran.prisonniers.enrolerDesHommes', { n: enrolement.hommes, s: pluriel(enrolement.hommes) }),
          prix: enrolement.chance === null || enrolement.contre === null ? '' : t('ecran.prisonniers.contre', { n: enrolement.chance, m: enrolement.contre }),
        },
        ...(justice ? [{ id: 'justice', nom: t('ecran.prisonniers.livrer'), geste: justice, exige: t('ecran.prisonniers.livrerExige'), prix: vu.prime === null ? '' : argent(vu.prime), aide: t('ecran.prisonniers.livrerAide') }] : []),
        { id: 'liberation', nom: t(un ? 'ecran.prisonniers.leRelacher' : 'ecran.prisonniers.lesRelacher'), geste: sorts.liberation, exige: t('ecran.prisonniers.relacherExige'), prix: t('ecran.prisonniers.rien') },
      ]),
    ] },
  };
}

/** Les siens captifs : où et chez qui, et comment les reprendre. DSLF 095 l.5-15 ; DSLF 086 l.11 */
function lesSiens({ tous, vu, recours, nombre }: Siens, voies: Voies, difficulte: (d: Parameters<typeof libelleDeDifficulte>[0]) => string): ServiceDuDomaine {
  const un = seul(vu), { echange, evasion, renvoi } = recours;
  const chez = (c: Vu) => (c.gardien === null ? null : t('ecran.prisonniers.auxMainsDe', { gardien: enTete(sansArticle(c.gardien)) }));
  return {
    debout: tous.map((c) => debout(c, chez(c), c.id === vu.id)),
    feuille: { titre: nomDit(vu), sous: suite(chez(vu), nombre > 1 ? compte('nombreDesSiens', nombre) : null), note: renvoi === null ? undefined : t('ecran.prisonniers.noteDesSiens', { jours: compte('jours', renvoi) }), blocs: [
      puce('ou', t('ecran.prisonniers.ou'), vu.lieu), depuis(vu),
      voies(t(un ? 'ecran.prisonniers.leReprendre' : 'ecran.prisonniers.lesReprendre'), [
        { id: 'rachat', nom: t('ecran.prisonniers.payer'), geste: recours.rachat, exige: t(evasion ? 'ecran.prisonniers.payerExige' : 'ecran.prisonniers.payerDesVotres'), prix: argent(vu.valeur) },
        {
          id: 'echange', nom: t('ecran.prisonniers.proposer'), geste: echange, prix: echange.contre ? nomDit(echange.contre) : '',
          exige: echange.contre ? t('ecran.prisonniers.proposerExige', { nom: nomDit(echange.contre) }) : '', aide: t('ecran.prisonniers.echangeAide'), ...(echange.contre ? {} : { ferme: t('ecran.prisonniers.sansMonnaie') }),
        },
        ...(evasion ? [{
          id: 'evasion', nom: t('ecran.prisonniers.evader'), geste: evasion, aide: t('ecran.prisonniers.evaderAide'),
          exige: evasion.test === null || evasion.difficulte === null ? '' : t('ecran.prisonniers.evaderExige', { test: evasion.test, difficulte: difficulte(evasion.difficulte) }), prix: evasion.chance === null ? '' : t('ecran.prisonniers.chance', { n: evasion.chance }),
        }] : []),
      ]),
    ] },
  };
}
