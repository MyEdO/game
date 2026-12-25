/**
 * LES PRISONNIERS EN ZONES (MyEdO/game#7707) : ceux que garde le groupe, leur garde et leur sort, et les siens captifs, aux zones que le gabarit `commerce` du
 * kit dessine, à la page de leurs services. Le noyau juge ce qu'il s'y décide (`captifsEnVue`). Lecteur PUR.
 */
import {
  captifsEnVue,
  catalogueDu,
  coeurDeLaPartie,
  formatMoney,
  fromBrass,
  humanizeRefus,
  libelleDeDifficulte,
  type Catalogue,
  type IconId,
  type Jeu,
} from '../noyau/index';
import { compteEnLettres, enTete, pluriel, t } from '../i18n';
import { avecIcone, page, type TenueAuCommerce } from './commerce';
import type { ZonesDeLEcran } from './ecran';
import { boutonDuNoyau, choix, entite, jauge, ligne, puce, type Bouton, type Element, type Entite } from './elements';
import { quitterLeLieu, sansArticle, sousDuLieu } from './lieuTenu';

type Partie = Jeu & { readonly catalogue?: Catalogue };
type EnVue = NonNullable<ReturnType<typeof captifsEnVue>>;
type Gardes = NonNullable<EnVue['gardes']>;
type Siens = NonNullable<EnVue['siens']>;
type Vu = Gardes['vu'];
type Fermable = Gardes['sorts']['liberation'];
/** Une voie : ce que l'on fait, son dessin, ce qu'elle demande, ce qu'elle rapporte, et ce qui la ferme s'il se dit autrement que son refus. */
interface Voie { id: string; nom: string; dessin: IconId; geste: Fermable; exige: string; prix: string; aide?: string; ferme?: string }

/** Les services de l'écran des prisonniers, leur dessin. */
const SERVICES = { captifs: 'interface/verrou', siens: 'scenario/piege' } as const satisfies Record<string, IconId>;

const argent = (sous: number) => formatMoney(fromBrass(sous));
const compte = (cle: 'nombre' | 'gardes' | 'nombreDesSiens' | 'hommes' | 'jours', n: number) => t(`ecran.prisonniers.${cle}`, { n: n.toLocaleString('fr'), s: pluriel(n) });
const nomDit = (c: Vu): string => c.nom ?? t('ecran.prisonniers.garnison');
const seul = (c: Vu): boolean => c.nom !== null;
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
  /** Les voies `voies`, la première que rien ne ferme mise en avant. */
  const voies = (libelle: string, liste: readonly Voie[]) => {
    const premiere = liste.find((v) => v.geste.refus === null && v.ferme === undefined);
    return choix('voies', libelle, liste.map((v): Bouton => {
      const refus = v.ferme ?? (v.geste.refus && humanizeRefus(v.geste.refus, cat));
      return { ...boutonDuNoyau(v.id, { ...v.geste, libelle: v.nom }, cat), refus, presse: v === premiere, dessin: v.dessin, exige: refus ?? v.exige, prix: v.prix, detail: v.aide ?? v.exige };
    }));
  };
  const services: Partial<Record<keyof typeof SERVICES, Pick<Entite, 'elements' | 'page'>>> = {
    ...(gardes ? { captifs: lesPrisonniers(lieu.nom, gardes, voies) } : {}), ...(siens ? { siens: lesSiens(lieu.nom, siens, voies, (d) => libelleDeDifficulte(d, coeurDeLaPartie(cat))) } : {}),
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

type Voies = (libelle: string, liste: readonly Voie[]) => Element;

/** Les prisonniers du groupe, celui que l'on regarde et sa garde dans la scène, et ce qu'on en décide. LDB 09 l.124 ; DSLF 086 l.11 */
function lesPrisonniers(lieu: string, { tous, vu, sorts, nombre, deGarde, garde }: Gardes, voies: Voies): Pick<Entite, 'elements' | 'page'> {
  const un = seul(vu), { echange, enrolement, justice } = sorts;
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
      voies(t(un ? 'ecran.prisonniers.sonSort' : 'ecran.prisonniers.leurSort'), [
        { id: 'rancon', nom: t('ecran.prisonniers.rancon'), dessin: 'ressource/bourse', geste: sorts.rancon, exige: t('ecran.prisonniers.ranconExige'), prix: argent(vu.valeur), aide: t('ecran.prisonniers.ranconAide') },
        {
          id: 'echange', nom: t(un ? 'ecran.prisonniers.lEchanger' : 'ecran.prisonniers.lesEchanger'), dessin: 'journal/dialogue', geste: echange, prix: echange.contre ? nomDit(echange.contre) : '',
          exige: echange.contre ? t('ecran.prisonniers.echangeExige', { nom: nomDit(echange.contre) }) : '', aide: t('ecran.prisonniers.echangeAide'), ...(echange.contre ? {} : { ferme: t('ecran.prisonniers.sansEchange') }),
        },
        {
          id: 'enrolement', nom: t(un ? 'ecran.prisonniers.lEnroler' : 'ecran.prisonniers.lesEnroler'), dessin: 'action/commander', geste: enrolement, aide: t('ecran.prisonniers.enrolerAide'),
          exige: enrolement.hommes === null ? t('ecran.prisonniers.enrolerExige') : t('ecran.prisonniers.enrolerDesHommes', { n: enrolement.hommes, s: pluriel(enrolement.hommes) }),
          prix: enrolement.chance === null || enrolement.contre === null ? '' : t('ecran.prisonniers.contre', { n: enrolement.chance, m: enrolement.contre }),
        },
        ...(justice ? [{ id: 'justice', nom: t('ecran.prisonniers.livrer'), dessin: 'interface/balance' as const, geste: justice, exige: t('ecran.prisonniers.livrerExige'), prix: vu.prime === null ? '' : argent(vu.prime), aide: t('ecran.prisonniers.livrerAide') }] : []),
        { id: 'liberation', nom: t(un ? 'ecran.prisonniers.leRelacher' : 'ecran.prisonniers.lesRelacher'), dessin: 'action/se-liberer', geste: sorts.liberation, exige: t('ecran.prisonniers.relacherExige'), prix: t('ecran.prisonniers.rien') },
      ]),
    ], t(vu.commandait ? 'ecran.prisonniers.noteDuChef' : 'ecran.prisonniers.note')),
  };
}

/** Les siens captifs : où et chez qui, et comment les reprendre. DSLF 095 l.5-15 ; DSLF 086 l.11 */
function lesSiens(lieu: string, { tous, vu, recours, nombre }: Siens, voies: Voies, difficulte: (d: Parameters<typeof libelleDeDifficulte>[0]) => string): Pick<Entite, 'elements' | 'page'> {
  const un = seul(vu), { echange, evasion, renvoi } = recours;
  const chez = (c: Vu) => (c.gardien === null ? null : t('ecran.prisonniers.auxMainsDe', { gardien: enTete(sansArticle(c.gardien)) }));
  return {
    elements: [avecIcone(entite('captif', nomDit(vu), [ligne('sous', chez(vu) ?? ''), puce('ou', t('ecran.prisonniers.ou'), vu.lieu), depuis(vu)]), SERVICES.siens)],
    page: page(lieu, t('ecran.prisonniers.service.siens'), compte('nombreDesSiens', nombre), [
      ...tous.map((c) => rang(c, chez(c))),
      voies(t(un ? 'ecran.prisonniers.leReprendre' : 'ecran.prisonniers.lesReprendre'), [
        { id: 'rachat', nom: t('ecran.prisonniers.payer'), dessin: 'ressource/bourse', geste: recours.rachat, exige: t(evasion ? 'ecran.prisonniers.payerExige' : 'ecran.prisonniers.payerDesVotres'), prix: argent(vu.valeur) },
        {
          id: 'echange', nom: t('ecran.prisonniers.proposer'), dessin: 'journal/dialogue', geste: echange, prix: echange.contre ? nomDit(echange.contre) : '',
          exige: echange.contre ? t('ecran.prisonniers.proposerExige', { nom: nomDit(echange.contre) }) : '', aide: t('ecran.prisonniers.echangeAide'), ...(echange.contre ? {} : { ferme: t('ecran.prisonniers.sansMonnaie') }),
        },
        ...(evasion ? [{
          id: 'evasion', nom: t('ecran.prisonniers.evader'), dessin: 'action/se-liberer' as const, geste: evasion, aide: t('ecran.prisonniers.evaderAide'),
          exige: evasion.test === null || evasion.difficulte === null ? '' : t('ecran.prisonniers.evaderExige', { test: evasion.test, difficulte: difficulte(evasion.difficulte) }), prix: evasion.chance === null ? '' : t('ecran.prisonniers.chance', { n: evasion.chance }),
        }] : []),
      ]),
    ], renvoi === null ? undefined : t('ecran.prisonniers.noteDesSiens', { jours: compte('jours', renvoi) })),
  };
}
