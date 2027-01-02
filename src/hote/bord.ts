/** Le bord et la semaine. Chaque rangée appartient à un héros et conserve ses propres bornes. MyEdO/game#5236. */
import { t } from '../i18n';
import { avecSigne } from '../lib/avecSigne';
import {
  bordEnVue,
  coeurDeLaPartie,
  libelleDeDifficulte,
  type Jeu,
  catalogueDu,
  humanizeRefus,
  misesDeLaSemaine,
  toBrass,
  type Catalogue,
} from '../noyau/index';
import { bouton, ligne, partsDeBourse, puce, type Apercu, type Element, type Entite, type Formulaire, type Saisie } from './elements';
import { NOM_DE_VERBE } from './verbes.generated';
import { enTexte } from '../lib/enTexte';

const entite = (id: string, nom: string, elements: Element[]): Entite => ({ type: 'entite', id: 'bord/' + id, nom, elements, ton: 'neutre' });
/** Le Moral d'un équipage se compte sur cent. MDG 74 l.53-71 */
const MORAL_ENTIER = 100;
const fixe = (nom: string, valeur: string): Saisie => ({ type: 'fixe', nom, id: nom, valeur, optionnel: false });

type VueDuBord = NonNullable<ReturnType<typeof bordEnVue>>;
type RoleABord = VueDuBord['roles'][number];
type Activite = VueDuBord['heros'][number]['activites'][number];

/** Un rôle au survol : sa Compétence, les Tests d'équipage où il compte double (MDG 72 l.15), ses tâches. */
const apercuDuRole = (r: RoleABord): Apercu => ({
  nom: r.label, nature: t(r.essentiel.length ? 'ecran.bord.roleEssentiel' : 'ecran.bord.role'), ...(r.desc ? { texte: r.desc } : {}),
  lignes: [{ nom: t('codex.fiche.competence'), valeur: r.competence }, ...(r.essentiel.length
    ? [{ nom: t('ecran.bord.testDEquipage'), valeur: r.essentiel.join(', ') }, { nom: t('ecran.bord.sesDR'), valeur: t('ecran.bord.comptentDouble') }] : [])],
});
/** Une Activité au survol : le total de son Test étendu et ce que rend chacun de ses paliers, ou ce que valent ses issues. */
function apercuDeLActivite({ libelle, desc, etendu }: Activite): Apercu {
  if (!etendu) return { nom: libelle, ...(desc ? { texte: desc } : {}) };
  return { nom: libelle, nature: t('jet.testEtendu'), lignes: [
    { nom: t('ecran.bord.aAtteindre'), valeur: t('ecran.bord.enTentatives', { dr: etendu.drCible, n: etendu.tentatives }) },
    ...etendu.paliers.map((p) => {
      const issue = t(p.reussite ? 'ecran.bord.succes' : 'ecran.bord.echec');
      return { nom: p.ecart === null ? issue : t('ecran.bord.deDR', { issue, dr: p.ecart }), valeur: t('ecran.bord.mise', { pct: avecSigne(p.pct) }) };
    }),
  ] };
}

export function bord(etat: Jeu & { readonly catalogue?: Catalogue }, semaine: boolean, jour: number | null): Entite[] {
  const cat = catalogueDu(etat);
  const b = bordEnVue(etat, semaine);
  if (!b) return [];
  const mises = misesDeLaSemaine(etat);
  const demande = ({ valeur, test }: Activite) => (valeur === null ? t('ecran.bord.semainePasse')
    : test ? `${test.competence} · ${libelleDeDifficulte(test.difficulte, coeurDeLaPartie(b.catalogue))}` : null);
  const navire: Entite = { ...entite('navire', b.nom, [
    ...(b.immobile === null ? [] : [ligne('immobile', t('ecran.bord.immobile', { avarie: b.immobile }), 'alerte')]),
    ...(jour === null ? [] : [puce('jour', t('ecran.bord.jour'), String(jour))]),
    puce('marins', t('ecran.bord.marins'), String(b.marins), b.troupe ? t('ecran.bord.troupe', { n: b.troupe }) : null),
    { ...puce('coque', t('ecran.escale.coque'), `${b.coque.current} / ${b.coque.max}`), part: b.coque.current / Math.max(1, b.coque.max) },
    ...(b.moral === null ? [] : [{ ...puce('moral', t('ecran.bord.moral'), String(b.moral)), part: b.moral / MORAL_ENTIER }]),
    ...b.betes.filter((x) => x.tire).map((x) => puce('bete/' + x.id, x.nom, x.enEtat ? `${x.blessures.current} / ${x.blessures.max}` : t('ecran.issue.horsDeCombat'), t('ecran.bord.tireLeNavire'), x.enEtat ? 'neutre' : 'alerte')),
    ...(b.reserve === null ? [] : [puce('reserve', b.reserve.libelle, t('ecran.jauge', { courant: b.reserve.score, max: b.reserve.surete.max }),
      b.reserve.bas ? t('ecran.reserve.auBas', { score: b.reserve.surete.min - 1, palier: b.reserve.bas }) : null,
      b.reserve.score < b.reserve.surete.min || b.reserve.score > b.reserve.surete.max ? 'alerte' : 'neutre')]),
    ...(b.plongee === null ? [] : [
      puce('profondeur', b.plongee.coque ?? t('ecran.bord.profondeur'), b.plongee.altitude < 0 ? t('plongee.profondeur', { pieds: -b.plongee.altitude }) : t('plongee.enSurface')),
      bouton('plongee', t('ecran.bord.plongee'), { type: NOM_DE_VERBE.plongerEnMer, args: [] }, undefined, humanizeRefus(b.plongee.refus, cat)),
    ]),
    ...(b.eau == null ? [] : [puce('eau', t('ecran.bord.eau'), t('ecran.bord.litres', { n: b.eau.toLocaleString('fr') }))]),
    ...(b.vivres == null ? [] : [puce('vivres', t('ecran.bord.vivres'), t('ecran.bord.rations', { n: b.vivres.toLocaleString('fr') }))]),
    ...(semaine && toBrass(mises) > 0 ? [ligne('mises', t('ecran.bord.mises')), ...partsDeBourse(etat, 'commerce', mises)] : []),
  ]), ...(b.journee.length ? { jouera: b.journee.map((j) => ({ ...puce('jouera/' + j.id, j.nom, `${j.tenants.join(', ') || j.role} · ${j.competence}`), icone: j.icone })) } : {}) };
  const posteDe = (h: { id: string; station?: string; role?: string }) => (id: string | null, label: string, station = false) => bouton(
    (station ? 'station/' : 'poste/') + (id ?? 'libre'), label,
    { type: station ? NOM_DE_VERBE.affecterALaStation : NOM_DE_VERBE.affecterAuRoleABord, args: [h.id, id] },
    (station ? h.station : h.role) === (id ?? undefined));
  const betes = semaine ? [] : b.betes.filter((x) => !x.morte).map((x) => entite('bete/' + x.id, x.nom, [
    ...b.attelages.map((s) => ({ ...posteDe(x)(s.id, s.label, true), detail: s.desc ?? null })),
    posteDe(x)(null, t('ecran.bord.sansStation'), true),
  ]));
  const membres = b.heros.map((h) => {
    const poste = posteDe(h);
    const elements: Element[] = semaine ? [
      ...h.activites.map((a) => ({
        ...bouton(`activite/${enTexte(a.valeur ?? 'repos')}`, a.libelle,
          { type: NOM_DE_VERBE.fenetreChoisir, args: ['activitesEnMer', 'activite', a.valeur, h.id] }, a.presse, humanizeRefus(a.refus, cat)),
        detail: a.desc ?? null, apercu: apercuDeLActivite(a), dessin: a.icone ?? b.repos.icon, exige: demande(a) ?? undefined,
      })),
      ...h.quantites.map(({ axe, libelle, bornes, courant }): Formulaire => ({
        type: 'formulaire', verbe: NOM_DE_VERBE.fenetreChoisir, id: axe + '/' + h.id, libelle, focus: false, refus: null,
        champs: [fixe('fenetre', 'activitesEnMer'), fixe('axe', axe),
          { type: 'saisieNombre', nom: 'valeur', id: 'valeur', ton: 'neutre', libelle, ...bornes, pas: bornes.pas ?? 1, valeur: courant, optionnel: false },
          fixe('pid', h.id)],
        ...(axe === 'investir' ? { limites: [puce('encLibre', t('ecran.bord.encLibre'), String(b.encLibre))] } : {}),
      })),
    ] : [
      ...b.roles.flatMap((r) => [{ ...poste(r.id, r.label), detail: r.desc ?? null, apercu: apercuDuRole(r), dessin: r.icone, exige: r.competence }, ligne('competence/' + r.id, r.competence)]),
      ...(b.roles.length ? [{ ...poste(b.repos.id, b.repos.label), dessin: b.repos.icon, exige: t('ecran.bord.aucunRole') }, poste(null, t('ecran.bord.automatique'))] : []),
      ...b.stations.map((s) => ({ ...poste(s.id, s.label, true), detail: s.desc ?? null })),
      poste(null, t('ecran.bord.sansStation'), true),
    ];
    return entite('heros/' + h.id, h.nom, elements);
  });
  return [navire, ...membres, ...betes];
}
