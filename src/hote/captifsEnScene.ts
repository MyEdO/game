/** LES CAPTIFS EN SCÈNE (MyEdO/game#5215) : ceux que garde la bande et les siens aux mains d'une autre, debout sur un rang, puis ce qui se dit du choisi et ce
 *  qu'on décide de lui. Le noyau juge (`captifsEnVue`). Lecteur PUR. */
import { argentEnMots, captifsEnVue, catalogueDu, fromBrass, joursParSemaine, type Catalogue, type Jeu } from '../noyau/index';
import { dataLabel } from '../data/schemas/dataLabel';
import { enPhrase, pluriel, t } from '../i18n';
import type { Bouton } from './elements';
import type { Pastille } from './pastille';
import { iconeDeLaVoie, nomDit, recoursPourLeSien, seul, sortDuCaptif } from './prisonniers';
import { sansArticle } from './lieuTenu';

type EnVue = NonNullable<ReturnType<typeof captifsEnVue>>;
type Vu = NonNullable<EnVue['gardes'] | EnVue['siens']>['vu'];

/** Le captif et ce qu'on décide de lui, que le joueur regarde ; `null` : au choix de la page. */
export interface RegardAuxCaptifs { captif: string | null; sort: string | null }

export interface CaptifsEnScene {
  titre: string;
  /** Chacun debout : son nom, son métier, qui tient l'un des siens. */
  captifs: { id: string; nom: string; qui: string | null; chez: string | null }[];
  choisi: { id: string; nom: string; sousTitre: string; faits: Pastille[]; alerte: string | null };
  /** Ce qui se décide de lui, et le sort que tient la page. */
  sorts: { titre: string; valeurs: readonly Bouton[]; tenu: Bouton };
}

const enMots = (sous: number): string => argentEnMots(fromBrass(sous));

/** Les captifs de la partie `jeu` sous le `regard` du joueur ; `null` : personne. */
export function captifsEnScene(jeu: Jeu & { readonly catalogue?: Catalogue }, { captif, sort }: RegardAuxCaptifs): CaptifsEnScene | null {
  const vue = captifsEnVue(jeu, captif ?? undefined);
  if (!vue) return null;
  const { gardes, siens } = vue, cat = catalogueDu(jeu), parSemaine = joursParSemaine(cat);
  const semaines = (jours: number) => { const n = Math.ceil(jours / parSemaine); return t('ecran.prisonniers.semaines', { n, s: pluriel(n) }); };
  const debout = (c: Vu, chez: string | null) => ({ id: c.id, nom: nomDit(c), qui: c.metier, chez });
  const depuis = ({ jours }: Vu): Pastille => ({ icone: 'interface/attendre', nom: t('ecran.prisonniers.captifDepuis'), valeur: jours < parSemaine ? t('ecran.prisonniers.cetteSemaine') : semaines(jours) });
  const auxSiens = siens && (!gardes || siens.tous.some((c) => c.id === captif)) ? siens : null;
  const { vu } = auxSiens ?? gardes!;
  const choix = auxSiens ? recoursPourLeSien(auxSiens, cat, enMots) : sortDuCaptif(gardes!, cat, enMots);
  const faits = (): Pastille[] => {
    if (auxSiens) {
      const { renvoi, fin } = auxSiens.recours;
      return renvoi === null ? [] : [fin
        ? { icone: iconeDeLaVoie(fin), nom: t('ecran.prisonniers.perdu', { voie: dataLabel(fin.label) }), valeur: semaines(renvoi), mal: true }
        : { icone: 'interface/revenir', nom: t('ecran.prisonniers.rendu'), valeur: semaines(renvoi), mal: false }];
    }
    const { tenus, places, vivres } = gardes!.garde;
    return [
      { icone: 'objet/bouclier', nom: t('ecran.prisonniers.gardesTenus'), valeur: `${tenus} / ${places}`, mal: tenus > places },
      ...(vivres ? [{ icone: 'ressource/vivres', nom: t('ecran.prisonniers.vivres'), valeur: enMots(vivres) }] : []),
    ];
  };
  const deTrop = auxSiens ? 0 : Math.max(0, gardes!.garde.tenus - gardes!.garde.places);
  const parDefaut = choix.valeurs.find((b) => b.presse) ?? choix.valeurs[0];
  return {
    titre: t(gardes && siens ? 'ecran.prisonniers.prisonniers' : gardes ? 'ecran.prisonniers.service.captifs' : 'ecran.prisonniers.service.siens'),
    captifs: [
      ...(gardes?.tous ?? []).map((c) => debout(c, null)),
      ...(siens?.tous ?? []).map((c) => debout(c, t('ecran.prisonniers.chez', { gardien: enPhrase(c.gardien ?? c.lieu) }))),
    ],
    choisi: {
      id: vu.id, nom: nomDit(vu), sousTitre: [seul(vu) ? vu.metier : null, !auxSiens && vu.siens !== null ? sansArticle(vu.siens) : null].filter(Boolean).join(', '), faits: [depuis(vu), ...faits()],
      alerte: deTrop ? t(deTrop === 1 ? 'ecran.prisonniers.unDeTrop' : 'ecran.prisonniers.deTrop', { n: deTrop }) : null,
    },
    sorts: { titre: choix.libelle, valeurs: choix.valeurs, tenu: choix.valeurs.find((b) => b.id === sort) ?? parDefaut },
  };
}
