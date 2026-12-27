import {
  cleDuGeste,
  formatMoney,
  catalogueDu,
  entreeDe,
  fenetreDuSoin,
  infirmerieEnVue,
  libelleDuSoin,
  locationLabel,
  nomEnVue,
  VERBE_DE_CHOIX,
} from '../../noyau/index';
import type { Catalogue, HealMode, Jeu } from '../../noyau/index';
import { t } from '../../i18n';
import { garanti } from '../../lib/garanti';
import { jauge, ligne, puce, puceDeBourse } from '../elements';
import type { Bouton, Element } from '../elements';
import type { ZonesDeLEcran } from './zones';

/** Le patient du soin en attente (`fenetreDuSoin`), et le Round de son traitement s'il en dure plusieurs ; le soigneur est celui qui tient la fenêtre et jette. */
export function patientDuSoin(etat: Jeu): Element[] {
  const f = fenetreDuSoin(etat);
  return f ? [
    ligne('soin', t('ecran.soin.patient', { patient: garanti(nomEnVue(etat, f.patientId), f.patientId, 'patient du soin') })),
    ...(f.traitement ? [ligne('traitement', t('ecran.soin.traitement', f.traitement))] : []),
  ] : [];
}

/** Le dessin de chaque acte de soin du corps ; l'acte d'un État porte celui de son État (`dessinDeLActe`). */
const DESSIN_DE_L_ACTE = {
  blessures: 'journal/soin', traumatisme: 'medical/dechirure', chirurgie: 'medical/scalpel', reeducation: 'medical/bequille',
  infection: 'medical/infection', maladie: 'medical/infection', incision: 'medical/scalpel', aideMedicale: 'medical/soins-payants', bandage: 'medical/soins-payants', remede: 'objet/consommable',
} as const satisfies Partial<Record<HealMode, string>>;
const dessinDeLActe = (acte: HealMode, cat: Catalogue): string => DESSIN_DE_L_ACTE[acte as keyof typeof DESSIN_DE_L_ACTE] ?? entreeDe('etats', acte, cat)?.icon ?? DESSIN_DE_L_ACTE.blessures;

const CHOIX_DE_L_ACTE = cleDuGeste({ verbe: VERBE_DE_CHOIX, fenetre: 'infirmerie', axe: 'acte' });

/** L'infirmerie ouverte (`infirmerieEnVue`) : le patient, le praticien, le compte de l'acte choisi, et le choix de l'acte des
 *  réglages `reglages`, chacun à son dessin, ce qu'il exige et son prix ; le héros qui soignera, entre héros. */
export function infirmerie(etat: Jeu & { readonly catalogue?: Catalogue }, reglages: ZonesDeLEcran['fenetre.reglages']): Partial<ZonesDeLEcran> {
  const v = infirmerieEnVue(etat);
  if (!v) return {};
  const { patient, aJouer } = v, prix = aJouer && v.actes.get(aJouer.mode)?.prix;
  const nommer = (b: Bouton): Bouton => {
    const [, , valeur] = 'args' in b.jeu ? b.jeu.args : [];
    const [acte, a] = [...v.actes].find(([id]) => id === valeur) ?? [];
    return acte && a ? { ...b, dessin: dessinDeLActe(acte, catalogueDu(etat)), ...(a.exige ? { exige: a.exige } : {}), ...(a.prix ? { prix: formatMoney(a.prix) } : {}) } : b;
  };
  return {
    'soins.patient': [{
      type: 'entite', id: patient.id, ton: 'neutre', nom: garanti(nomEnVue(etat, patient.id), patient.id, 'patient de l’infirmerie'),
      elements: [
        jauge('blessures', t('ecran.jauge.blessures'), [patient.wounds.current, patient.wounds.max]),
        ...v.plaies.map(({ plaie, acte }) => ligne(`plaie/${plaie.uid}`, t(`ecran.soin.plaie.${acte}`, { plaie: plaie.label, localisation: locationLabel(plaie.location, patient.bodyShape) }), 'neutre', t(`ecran.soin.attente.${acte}`, { plaie: plaie.label }))),
      ],
    }],
    'soins.praticien': v.praticien ? [{
      type: 'entite', id: 'praticien', ton: 'neutre', nom: v.praticien.nom,
      elements: [ligne('soins', t('ecran.soin.chez', { praticien: v.praticien.nom })), ...(v.praticien.valeur === null ? [] : [ligne('sous', t('ecran.soin.praticien', { test: v.praticien.test, valeur: v.praticien.valeur }))])],
    }] : [],
    'soins.soigneur': aJouer && !v.praticien ? [{
      type: 'entite', id: `heros/${aJouer.healerId}`, ton: 'neutre', nom: aJouer.healerName, elements: [ligne('test', libelleDuSoin(aJouer.test, catalogueDu(etat), aJouer.mode))],
    }] : [],
    'soins.compte': prix ? [puce('aPayer', t('ecran.soin.aPayer'), formatMoney(prix)), puceDeBourse(v.bourse, t('ecran.soin.bourseDuGroupe'))] : [],
    'fenetre.reglages': reglages.map((g) => ((g.type === 'choix' || g.type === 'liste') && g.id === CHOIX_DE_L_ACTE ? { ...g, valeurs: g.valeurs.map(nommer) } : g)),
  };
}
