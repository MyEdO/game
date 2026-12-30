/**
 * LES PRISONNIERS EN ZONES (MyEdO/game#7707) : ceux que garde le groupe, leur garde et leur sort, et les siens captifs, aux zones que le gabarit `commerce` du
 * kit dessine, à la page de leurs services. Le noyau juge ce qu'il s'y décide (`captifsEnVue`). Lecteur PUR.
 */
import {
  captifsEnVue,
  catalogueDu,
  coeurDeLaPartie,
  argentEnMots,
  fromBrass,
  libelleDeDifficulte,
  type Catalogue,
  type IconId,
  type Jeu,
} from '../noyau/index';
import { texteDesIssues } from '../data/schemas/catalogue/enjeux';
import { dataLabel } from '../data/schemas/dataLabel';
import { compteEnLettres, enTete, pluriel, t } from '../i18n';
import { avecIcone, page, voiesDuNoyau, type TenueAuCommerce } from './commerce';
import type { ZonesDeLEcran } from './ecran/zones';
import { entite, jauge, ligne, puce, type Choix, type Element, type Entite } from './elements';
import { quitterLeLieu, sansArticle, sousDuLieu } from './lieuTenu';

type Partie = Jeu & { readonly catalogue?: Catalogue };
type EnVue = NonNullable<ReturnType<typeof captifsEnVue>>;
type Gardes = NonNullable<EnVue['gardes']>;
type Siens = NonNullable<EnVue['siens']>;
type Vu = Gardes['vu'];

/** Les services de l'écran des prisonniers, leur dessin. */
const SERVICES = { captifs: 'interface/verrou', siens: 'scenario/piege' } as const satisfies Record<string, IconId>;

const argent = (sous: number) => argentEnMots(fromBrass(sous));
const compte = (cle: 'nombre' | 'gardes' | 'nombreDesSiens' | 'hommes' | 'jours', n: number) => t(`ecran.prisonniers.${cle}`, { n: n.toLocaleString('fr'), s: pluriel(n) });
export const nomDit = (c: Vu): string => c.nom ?? t('ecran.prisonniers.garnison');
export const seul = (c: Vu): boolean => c.nom !== null;
const suite = (...x: (string | null)[]): string => x.filter((y) => y !== null).join(t('ecran.separateur'));
const siensDits = (c: Vu): string => (c.siens === null ? t('ecran.prisonniers.rien') : sansArticle(c.siens));

/** Un captif à la page : qui il est, et ce qu'il vaut, sa prime ou sa rançon. */
const rang = (c: Vu, sous: string | null): Entite => entite(`captif/${c.id}`, nomDit(c), [ligne('sous', sous ?? ''), puce('prix', '', argent(c.prime ?? c.valeur))]);
/** Depuis quand, et chez qui. */
const depuis = (c: Vu): Element => puce('depuis', t('ecran.prisonniers.pris'), c.jours ? compte('jours', c.jours) : t('ecran.prisonniers.aujourdhui'));

export function zonesDesPrisonniers(etat: Partie, { choisi, service }: TenueAuCommerce): Partial<ZonesDeLEcran> | null {
  const vue = captifsEnVue(etat, choisi?.startsWith('captif/') ? choisi.slice('captif/'.length) : undefined);
  if (!vue) return null;
  const cat = catalogueDu(etat);
  const { lieu, gardes, siens } = vue;
  const services: Partial<Record<keyof typeof SERVICES, Pick<Entite, 'elements' | 'page'>>> = {
    ...(gardes ? { captifs: lesPrisonniers(lieu.nom, gardes, cat) } : {}), ...(siens ? { siens: lesSiens(lieu.nom, siens, cat) } : {}),
  };
  const auxSiens = siens && (service === 'siens' || !gardes);
  return {
    'exploration.lieu': [avecIcone(entite('lieu', lieu.nom, [
      ligne('sous', sousDuLieu(lieu)), ligne('services', t('ecran.prisonniers.prisonniers')),
      ligne('pied', auxSiens ? t('ecran.prisonniers.piedSiens', { gardien: siens.vu.gardien ?? siens.vu.lieu }) : t('ecran.prisonniers.piedCaptifs')),
    ]), SERVICES.captifs)],
    'commerce.services': (Object.entries(SERVICES) as [keyof typeof SERVICES, IconId][]).flatMap(([id, icone]) => (services[id] ? [avecIcone({ ...entite(id, t(`ecran.prisonniers.service.${id}`), []), ...services[id] }, icone)] : [])),
    'commerce.rumeur': [], 'commerce.main': [], 'fenetre.titre': [], 'fenetre.etape': [], 'fenetre.corps': [], 'fenetre.reglages': [],
    'fenetre.gestes': [quitterLeLieu(t('ecran.prisonniers.quitter'))],
  };
}

/** Le dessin de la fin de captivité `icon` (`factions.captifs.voies`), le sien ou celui d'une mort. */
export const iconeDeLaVoie = ({ icon }: Pick<Gardes['sorts']['voies'][number]['voie'], 'icon'>): IconId => icon ?? 'journal/mort';

/** Ce que le groupe décide du captif `vu` qu'il garde, l'argent dit par `monnaie`. LDB 09 l.124 ; DSLF 086 l.11 */
export function sortDuCaptif({ vu, sorts }: Pick<Gardes, 'vu' | 'sorts'>, cat: Catalogue, monnaie: (sous: number) => string): Choix {
  const un = seul(vu), { echange, enrolement, justice } = sorts;
  return voiesDuNoyau(t(un ? 'ecran.prisonniers.sonSort' : 'ecran.prisonniers.leurSort'), [
    { id: 'rancon', nom: t('ecran.prisonniers.rancon'), dessin: 'ressource/bourse', geste: sorts.rancon, exige: t('ecran.prisonniers.ranconExige'), prix: monnaie(vu.valeur), aide: t('ecran.prisonniers.ranconAide') },
    {
      id: 'echange', nom: t(un ? 'ecran.prisonniers.lEchanger' : 'ecran.prisonniers.lesEchanger'), dessin: 'journal/dialogue', geste: echange, prix: '',
      exige: echange.contre ? t('ecran.prisonniers.echangeExige', { nom: nomDit(echange.contre) }) : '', aide: t('ecran.prisonniers.echangeAide'), ...(echange.contre ? {} : { ferme: t('ecran.prisonniers.sansEchange') }),
    },
    ...sorts.voies.map(({ voie, ...geste }) => ({ id: `voie/${voie.id}`, nom: dataLabel(voie.label), dessin: iconeDeLaVoie(voie), geste, exige: voie.stake ? texteDesIssues(voie.stake) : '', prix: '', aide: t('ecran.prisonniers.voieAide') })),
    ...(enrolement ? [{
      id: 'enrolement', nom: t(un ? 'ecran.prisonniers.lEnroler' : 'ecran.prisonniers.lesEnroler'), dessin: 'action/commander' as const, geste: enrolement, aide: t('ecran.prisonniers.enrolerAide'),
      exige: enrolement.hommes === null ? t('ecran.prisonniers.enrolerExige') : t('ecran.prisonniers.enrolerDesHommes', { n: enrolement.hommes, s: pluriel(enrolement.hommes) }),
      prix: enrolement.chance === null ? '' : t('ecran.prisonniers.chance', { n: enrolement.chance }),
    }] : []),
    ...(justice ? [{ id: 'justice', nom: t('ecran.prisonniers.livrer'), dessin: 'interface/balance' as const, geste: justice, exige: t('ecran.prisonniers.livrerExige'), prix: vu.prime === null ? '' : monnaie(vu.prime), aide: t('ecran.prisonniers.livrerAide') }] : []),
    { id: 'liberation', nom: t(un ? 'ecran.prisonniers.leRelacher' : 'ecran.prisonniers.lesRelacher'), dessin: 'action/se-liberer', geste: sorts.liberation, exige: t('ecran.prisonniers.relacherExige'), prix: '' },
  ], cat);
}

/** Ce que le groupe fait pour le sien `vu`, l'argent dit par `monnaie`. DSLF 095 l.5-15 ; DSLF 086 l.11 */
export function recoursPourLeSien({ vu, recours }: Pick<Siens, 'vu' | 'recours'>, cat: Catalogue, monnaie: (sous: number) => string): Choix {
  const un = seul(vu), { echange, evasion } = recours;
  return voiesDuNoyau(t(un ? 'ecran.prisonniers.leReprendre' : 'ecran.prisonniers.lesReprendre'), [
    { id: 'rachat', nom: t('ecran.prisonniers.payer'), dessin: 'ressource/bourse', geste: recours.rachat, exige: t(evasion ? 'ecran.prisonniers.payerExige' : 'ecran.prisonniers.payerDesVotres'), prix: monnaie(vu.valeur) },
    {
      id: 'echange', nom: t('ecran.prisonniers.proposer'), dessin: 'journal/dialogue', geste: echange, prix: '',
      exige: echange.contre ? t('ecran.prisonniers.proposerExige', { nom: nomDit(echange.contre) }) : '', aide: t('ecran.prisonniers.echangeAide'), ...(echange.contre ? {} : { ferme: t('ecran.prisonniers.sansMonnaie') }),
    },
    ...(evasion ? [{
      id: 'evasion', nom: t('ecran.prisonniers.evader'), dessin: 'action/se-liberer' as const, geste: evasion, aide: t('ecran.prisonniers.evaderAide'),
      exige: evasion.test === null || evasion.difficulte === null ? '' : t('ecran.prisonniers.evaderExige', { test: evasion.test, difficulte: libelleDeDifficulte(evasion.difficulte, coeurDeLaPartie(cat)) }), prix: evasion.chance === null ? '' : t('ecran.prisonniers.chance', { n: evasion.chance }),
    }] : []),
  ], cat);
}

/** Les prisonniers du groupe, celui que l'on regarde et sa garde dans la scène, et ce qu'on en décide. LDB 09 l.124 ; DSLF 086 l.11 */
function lesPrisonniers(lieu: string, { tous, vu, sorts, nombre, deGarde, garde }: Gardes, cat: Catalogue): Pick<Entite, 'elements' | 'page'> {
  const un = seul(vu);
  const sousDe = (c: Vu) => (c.prime !== null ? t('ecran.prisonniers.recherche') : seul(c) ? c.metier : compte('hommes', c.nombre));
  const deTrop = garde.tenus - garde.places;
  return {
    elements: [
      avecIcone(entite('captif', nomDit(vu), [
        ligne('sous', vu.commandait ? t(`ecran.prisonniers.commandait.${vu.commandait.poste}`, { lieu: vu.commandait.lieu }) : un ? vu.metier ?? '' : t('ecran.prisonniers.rendue')),
        ...(un ? [] : [puce('hommes', t('ecran.prisonniers.captifs'), vu.nombre.toLocaleString('fr'))]), puce('siens', t('ecran.prisonniers.siens'), siensDits(vu)), ...(un ? [depuis(vu)] : []),
      ]), vu.commandait ? 'objet/couronne' : un ? SERVICES.captifs : 'journal/reddition'),
      avecIcone(entite('garde', t('ecran.prisonniers.laGarde'), [
        ligne('sous', t('ecran.prisonniers.unPour', { n: compteEnLettres(garde.parHomme) })), jauge('gardes', t('ecran.prisonniers.gardesTenus'), [garde.tenus, garde.places]),
        puce('vivres', t('ecran.prisonniers.vivres'), garde.vivres ? argent(garde.vivres) : t('ecran.prisonniers.rien')),
      ]), 'objet/bouclier'),
    ],
    page: page(lieu, t('ecran.prisonniers.service.captifs'), suite(compte('nombre', nombre), compte('gardes', deGarde)), [
      ...tous.map((c) => rang(c, sousDe(c))),
      ...(deTrop > 0 ? [ligne('avis/garde', deTrop === 1 ? t('ecran.prisonniers.unDeTrop') : t('ecran.prisonniers.deTrop', { n: deTrop }), 'alerte')] : []),
      sortDuCaptif({ vu, sorts }, cat, argent),
    ], t(vu.auMonde ? 'ecran.prisonniers.noteDuMonde' : vu.commandait ? 'ecran.prisonniers.noteDuChef' : 'ecran.prisonniers.note')),
  };
}

/** Les siens captifs : où et chez qui, et comment les reprendre. DSLF 095 l.5-15 ; DSLF 086 l.11 */
function lesSiens(lieu: string, { tous, vu, recours, nombre }: Siens, cat: Catalogue): Pick<Entite, 'elements' | 'page'> {
  const { renvoi, fin } = recours;
  const chez = (c: Vu) => (c.gardien === null ? null : t('ecran.prisonniers.auxMainsDe', { gardien: enTete(sansArticle(c.gardien)) }));
  return {
    elements: [avecIcone(entite('captif', nomDit(vu), [ligne('sous', chez(vu) ?? ''), puce('ou', t('ecran.prisonniers.ou'), vu.lieu), depuis(vu)]), SERVICES.siens)],
    page: page(lieu, t('ecran.prisonniers.service.siens'), compte('nombreDesSiens', nombre), [
      ...tous.map((c) => rang(c, chez(c))),
      recoursPourLeSien({ vu, recours }, cat, argent),
    ], renvoi === null ? undefined : fin ? t('ecran.prisonniers.noteDesPerdus', { jours: compte('jours', renvoi), voie: dataLabel(fin.label) }) : t('ecran.prisonniers.noteDesSiens', { jours: compte('jours', renvoi) })),
  };
}
