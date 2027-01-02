/** Les services d'escale dans le corps du port, à côté du marché de cargaison. MyEdO/game#6506 */
import { t } from '../i18n';
import { catalogueDu, humanizeRefus, type Catalogue, avitaillementEnVue, escaleEnVue, formatMoney, type Jeu } from '../noyau/index';
import { bouton, ligne, puce, SANS_BORNE, type Element, type Entite, type Formulaire, type Saisie } from './elements';
import { NOM_DE_VERBE } from './verbes.generated';

const nombre = (nom: string, libelle: string, min: number, max = SANS_BORNE.max): Saisie => ({
  type: 'saisieNombre', id: nom, ton: 'neutre', nom, libelle, min, max: Math.max(min, max), valeur: min, pas: 1, optionnel: false,
});
const groupe = (id: string, nom: string, elements: Element[]): Entite => ({ type: 'entite', id, nom, elements, ton: 'neutre' });

/** L'avitaillement du navire du groupe, au port et à la halle : une saisie par vivre, l'eau et le carburant vendus. */
export function avitaillement(etat: Jeu & { readonly catalogue?: Catalogue }): Entite[] {
  const a = etat.vessel && avitaillementEnVue(etat, etat.vessel);
  if (!a) return [];
  const provisions = [...a.vivres.map((v) => ({ ...v, max: undefined })), ...a.materiel].map(({ id, nom, prix, max }) => nombre(id, t('ecran.escale.prix', { nom, prix: formatMoney(prix) }), 0, max));
  const tonneaux: Saisie = a.eau
    ? nombre('tonneaux', t('ecran.escale.eau', { n: a.eau.litres, prix: formatMoney(a.eau.prix) }), 0)
    : { type: 'fixe', id: 'tonneaux', nom: 'tonneaux', valeur: 0, optionnel: false };
  return [groupe('escale/avitaillement', t('ecran.escale.avitailler'), [
    ...a.carburants.map((c) => puce('carburant/' + c.id, t('ecran.escale.carburantEnCale', { nom: c.nom }), String(c.enCale))),
    {
      type: 'formulaire', id: 'avitailler', libelle: t('ecran.escale.avitailler'), verbe: NOM_DE_VERBE.avitaillerLeNavire,
      focus: false, principal: true, refus: humanizeRefus(a.refus, catalogueDu(etat)), champs: [
        { type: 'saisieObjet', id: 'quantites', nom: 'quantites', ton: 'neutre', optionnel: false, libelle: t('ecran.escale.rations'), champs: provisions },
        tonneaux,
        ...(a.carburants.length ? [{
          type: 'saisieObjet' as const, id: 'carburants', nom: 'carburants', ton: 'neutre' as const, optionnel: false, libelle: t('ecran.escale.carburant'),
          champs: a.carburants.map((c) => nombre(c.id, t('ecran.escale.prix', { nom: c.nom, prix: t('ecran.marche.parEnc', { prix: formatMoney(c.prix) }) }), 0, c.max)),
        }] : []),
      ],
    },
  ])];
}

export function escale(etat: Jeu & { readonly catalogue?: Catalogue }): Entite[] {
  const cat = catalogueDu(etat);
  const bord = escaleEnVue(etat);
  if (!bord) return [];
  const { cale, chantier: c, equipage: e, avitaillement: a } = bord;
  const poste = (role: string, verbe: string, libelle: string, max: number, refus: string | null): Formulaire => ({
    type: 'formulaire', id: verbe + '/' + role, verbe, libelle, refus, focus: false, principal: verbe === NOM_DE_VERBE.recruterLEquipage,
    champs: [{ type: 'fixe', id: 'roleId', nom: 'roleId', valeur: role, optionnel: false },
      nombre('count', libelle, 1, max)],
  });
  return [
    groupe('escale/navire', bord.nom, [
      puce('coque', t('ecran.escale.coque'), `${c.coque} / ${c.max}`),
      puce('salissures', t('ecran.escale.salissures'), String(c.salissures)),
      puce('places', t('ecran.escale.places'), String(e.places)),
      puce('sansSurcharge', t('ecran.escale.sansSurcharge'), String(e.sansSurcharge)),
      ...(cale.palierId ? [ligne('cale', t('port.overloaded', { pct: cale.ratioPct, label: cale.label, m: cale.mMod, dr: cale.drDeManoeuvre }), 'alerte')] : []),
      ...(e.sansSurcharge ? [] : [ligne('surcharge', t('ecran.escale.surcharge'), 'alerte')]),
      puce('solde', t('ecran.escale.solde'), formatMoney(e.solde)),
      ...(a.rations === null ? [] : [puce('vivres', t('ecran.escale.rations'), String(a.rations))]),
      ...(a.eau ? [puce('eau', t('ecran.escale.reserve'), String(a.eau.reserve))] : []),
    ]),
    groupe('escale/chantier', bord.nom, [
      bouton('reparer', t('ecran.escale.reparer', { prix: formatMoney(c.reparation.prix) }),
        { type: NOM_DE_VERBE.reparerLeNavire, args: [] }, false, humanizeRefus(c.reparation.refus, cat)),
      bouton('groupe', t('port.reparationAutonome'), { type: NOM_DE_VERBE.reparerParLeGroupe, args: [] }, false, humanizeRefus(c.groupe, cat)),
      bouton('equipage', t('port.reparationDeLEquipage'), { type: NOM_DE_VERBE.reparerAvecLEquipage, args: [] }, false, humanizeRefus(c.equipage, cat)),
      bouton('carener', t('ecran.escale.carener', { prix: formatMoney(c.carenage.prix) }),
        { type: NOM_DE_VERBE.carenerLeNavire, args: [] }, false, humanizeRefus(c.carenage.refus, cat)),
    ]),
    ...c.ameliorations.map((x) => groupe('escale/pose/' + x.id, x.nom, [
      ...(x.enc === null ? [] : [puce('enc', t('ecran.escale.enc'), String(x.enc))]),
      ...(x.prix ? [puce('prix', t('ecran.escale.cout'), formatMoney(x.prix))] : []),
      bouton('poser', t('ecran.escale.poser', { nom: x.nom }), { type: NOM_DE_VERBE.installerLAmelioration, args: [...x.args] }, false, humanizeRefus(x.refus, cat)),
    ])),
    ...e.roles.map((r) => groupe('escale/role/' + r.id, r.nom, [
      puce('solde', t('ecran.escale.solde'), formatMoney(r.prix)),
      puce('inscrits', t('ecran.escale.inscrits'), String(r.inscrits)),
      poste(r.id, NOM_DE_VERBE.recruterLEquipage, t('ecran.escale.embaucher'), e.places, humanizeRefus(r.embaucher, cat)),
      poste(r.id, NOM_DE_VERBE.renvoyerLEquipage, t('ecran.escale.renvoi'), r.inscrits, humanizeRefus(r.debarquer, cat)),
    ])),
    ...avitaillement(etat),
  ];
}
