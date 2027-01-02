import { argentEnMots, formatMoney, catalogueDu, toBrass, renvoiDeLArticle, renvoyable, humanizeRefus } from '../../noyau/index';
import type { Catalogue, Money, MarcheEnVue, Jeu } from '../../noyau/index';
import { t } from '../../i18n';
import type { Projection } from '../formesDeLaProjection';
import { apercuDuRenvoyable } from '../ficheDePnj';
import { ligne, puce, boutonDeGeste, boutonDuNoyau, formulaireDuNoyau, puceDeBourse, saisieDeValeurs } from '../elements';
import type { Element, Entite, Puce, Saisie } from '../elements';

/** L'échoppe ouverte (`Projection.marchand`) : la bourse du groupe ; chaque famille de l'étal en entité, chaque article en
 *  bouton qui en met une unité au panier, son prix au libellé, pressé quand le panier en tient, un article suivi de ce qui se juge de lui
 *  à juger ou reconnu (AA 68 l.5) ; le panier, chaque ligne
 *  en bouton qui en ôte une unité, et le paiement de son total ; chaque héros et ses possessions, les pareilles en un bouton qui en
 *  met une au lot ou l'en retire, leur nombre et le gain d'une au libellé ; le cours du prochain exemplaire vendu ; puis la vente du lot. Chaque objet a l'aperçu de son entrée. */
export function echoppe(etat: Jeu & { readonly catalogue?: Catalogue }, p: Projection): Element[] {
  const m = p.marchand;
  if (!m) return [];
  const cat = catalogueDu(etat);
  const apercuDeLArticle = (nom: string, id: string) => apercuDuRenvoyable(renvoiDeLArticle(id, nom, cat), cat);
  const aPrix = (nom: string, prix: Money | null | undefined) => (prix ? t('ecran.aCout', { nom, prix: argentEnMots(prix) }) : nom);
  return [
    { ...puceDeBourse(m.bourse), valeur: argentEnMots(m.bourse) },
    ...m.etal.map((f): Entite => ({
      type: 'entite', id: `etal/${f.id}`, ton: 'neutre', nom: f.nom,
      elements: f.articles.flatMap((a): Element[] => {
        const nom = a.recoursDeGuilde ? t('mf.guildeArticleARechercher', { article: a.nom }) : a.nom;
        const d = a.jugement;
        return [
          { ...boutonDeGeste(a.id, aPrix(nom, a.prix), a.ajouter.geste, humanizeRefus(a.ajouter.refus, cat), a.auPanier > 0), apercu: apercuDeLArticle(a.nom, a.id) },
          ...(!d ? [] : d.reconnus ? [puce(`${d.sujet}/${a.id}`, t(`ecran.echoppe.${d.sujet}`, { nom: a.nom }), d.reconnus.join(', ') || t(`ecran.echoppe.${d.sujet}.aucun`))]
            : [boutonDeGeste(`${d.sujet}/${a.id}`, t(`ecran.echoppe.${d.sujet}.juger`, { nom: a.nom }), d.juger.geste, humanizeRefus(d.juger.refus, cat))]),
        ];
      }),
    })),
    {
      type: 'entite', id: 'panier', ton: 'neutre', nom: t('ecran.echoppe.panier'),
      elements: [
        ...m.panier.lignes.map((l) => ({ ...boutonDeGeste(l.id, aPrix(t('ecran.echoppe.ligne', { nom: l.nom, qty: l.qty }), l.sousTotal), l.oter, null), apercu: apercuDeLArticle(l.nom, l.id) })),
        boutonDeGeste('payer', toBrass(m.panier.total) ? t('ecran.echoppe.payer', { total: argentEnMots(m.panier.total) }) : t('verbe.marchand.payer'), m.panier.payer.geste, humanizeRefus(m.panier.payer.refus, cat)),
      ],
    },
    ...m.vente.heros.map((h): Entite => ({
      type: 'entite', id: `vente/${h.id}`, ton: 'neutre', nom: h.nom,
      elements: h.possessions.map((o) => ({ ...boutonDeGeste(o.uid, o.uids.length > 1 ? t('ecran.echoppe.pareilles', { nom: o.nom, qty: o.uids.length, prix: argentEnMots(o.gain) }) : aPrix(o.nom, o.gain), o.basculer, humanizeRefus(o.refus, cat), o.auLot), apercu: apercuDuRenvoyable(renvoyable('trappings', o.objet ?? undefined, o.nom, cat), cat) })),
    })),
    ...m.vente.cours.map((c) => ligne(`cours/${c.marche}`, t('ecran.echoppe.cours', { objet: c.objet, part: c.part }))),
    boutonDeGeste('vendre', toBrass(m.vente.total) ? t('ecran.echoppe.vendre', { total: argentEnMots(m.vente.total) }) : t('verbe.marchand.vendre'), m.vente.vendre.geste, humanizeRefus(m.vente.vendre.refus, cat)),
  ];
}

/** À quel porteur, et combien d'Encombrement, déplacer du lot `l`. */
export const saisiesDuDeplacement = (l: MarcheEnVue['cargaison'][number]['lots'][number]): Saisie[] => [
  saisieDeValeurs('vers', t('ecran.marche.vers'), l.deplacer.vers.map((p, i) => ({ libelle: t('valeur.porteur', { nom: p.nom, libre: p.libre, capacite: p.capacite }), valeur: p.id, refus: null, presse: i === 0 }))),
  { type: 'saisieNombre', id: 'encombrement', ton: 'neutre', nom: 'encombrement', optionnel: false, libelle: t('ecran.marche.aDeplacer'), valeur: l.deplacer.enc, min: 1, max: l.deplacer.max, pas: 1 },
];

/** Ce qu'un lot en vue a d'illicite ici : sa nature, les marchandises licites qui le cachent chez son porteur, ses papiers ; rien
 *  d'un lot licite. Salzenmund 69 l.46 ; Salzenmund 71 l.49 */
export const pucesDeContrebande = (l: Pick<MarcheEnVue['cargaison'][number]['lots'][number], 'nature' | 'couverture' | 'enRegle'>): Puce[] => [
  ...(l.nature === null ? [] : [puce('nature', t('ecran.marche.nature'), l.nature)]),
  ...(l.couverture ? [puce('couverture', t('ecran.marche.couverture'), t('ecran.marche.encDeCouverture', { licite: l.couverture.licite, illicite: l.couverture.illicite }), t(l.couverture.cachee ? 'ecran.marche.cachee' : 'ecran.marche.aDecouvert'))] : []),
  ...(l.enRegle ? [puce('papiers', t('ecran.marche.papiers'), t('ecran.marche.enRegle'))] : []),
];

/** Le marché de cargaison ouvert (`Projection.marche`) : la bourse, la recherche de contrebande, chaque offre en entité, son
 *  Enc disponible, sa nature illicite, son prix
 *  par Enc, la qualité de son vin ou son évaluation, puis le bouton qui en compose l'achat, pressé quand il se compose,
 *  et son estimation (le porteur, l'Enc et la conclusion de l'achat en composition sont des réglages de la fenêtre) ;
 *  chaque lot des porteurs du groupe en entité, son porteur et son Enc, son prix de base, sa vente, son bradage, puis
 *  son transfert vers un porteur co-localisé. */
export function marche(p: Projection, cat: Catalogue): Element[] {
  const m = p.marche;
  if (!m) return [];
  const enc = (n: number) => t('ecran.marche.enc', { enc: n });
  const marchandage = m.marchandage
    ? t('ecran.marche.testeur', { nom: m.marchandage.nom, valeur: m.marchandage.valeur })
    : t('ecran.marche.sansMarchandeur');
  const parEnc = (prix: Money) => puce('prix', t('ecran.marche.prix'), t('ecran.marche.parEnc', { prix: formatMoney(prix) }));
  return [
    puce('marche/lieu', t('ecran.marche.lieu'), m.lieu),
    puceDeBourse(m.bourse),
    puce('marche/stock', t('ecran.marche.stock'), enc(m.offres.reduce((n, o) => n + o.dispo, 0))),
    puce('marche/charge', t('ecran.marche.charge'), enc(m.cargaison.flatMap((c) => c.lots).reduce((n, l) => n + l.enc, 0))),
    puce('marche/marchandage', t('ecran.marche.marchandage'), marchandage),
    ...(m.milieu ? [boutonDuNoyau('marche/milieu', { ...m.milieu, libelle: t('ecran.marche.milieu') }, cat)] : []),
    ...(m.production.length ? [puce('marche/production', t('ecran.marche.production'), m.production.join(', '))] : []),
    ...(m.demande.length ? [puce('marche/demande', t('ecran.marche.demande'), m.demande.join(', '))] : []),
    ...m.porteurs.map((c) => puce('marche/porteur/' + c.id, t('ecran.marche.porteur'), t('valeur.porteur', { nom: c.nom, libre: c.libre, capacite: c.capacite }))),
    ...(!m.offres.length ? [ligne('marche/vide', t('ecran.marche.vide'), 'neutre',
      m.chanceDeMarchand === null ? null : t('ecran.marche.chance', { chance: m.chanceDeMarchand }))] : []),
    ...m.offres.map((o): Entite => ({
      type: 'entite', id: `offre/${o.id}`, ton: 'neutre', nom: o.nom,
      elements: [
        puce('dispo', t('ecran.marche.dispo'), enc(o.dispo)),
        ...(o.nature === null ? [] : [puce('nature', t('ecran.marche.nature'), o.nature)]),
        parEnc(o.prixParEnc),
        ...(o.qualite ? [{ ...puce('qualite', t('ecran.marche.qualite'), o.qualite.fiable ? o.qualite.nom : t('ecran.marche.incertaine', { qualite: o.qualite.nom })), ton: o.qualite.fiable ? 'neutre' : 'alerte' } satisfies Puce] : []),
        ...(o.evaluer ? [boutonDuNoyau('evaluer', { ...o.evaluer, libelle: t('ecran.marche.evaluer') }, cat)] : []),
        puce('estimation', t('ecran.marche.estimation', { enc: o.acheter.enc }), formatMoney(o.acheter.estimation)),
        ...(o.acheter.surcharge ? [ligne('surcharge', t('ecran.marche.surcharge'), 'alerte')] : []),
        ...(o.acheter.compose && o.acheter.refus ? [ligne('refus', humanizeRefus(o.acheter.refus, cat), 'alerte')] : []),
        boutonDeGeste('acheter', t('ecran.marche.acheter'), o.acheter.geste, null, o.acheter.compose),
      ],
    })),
    ...m.cargaison.flatMap((c) => c.lots.map((l): Entite => ({
      type: 'entite', id: `lot/${l.uid}`, ton: 'neutre', nom: l.nom,
      elements: [
        puce('porteur', c.nom, enc(l.enc)),
        puce('quantite', t('ecran.marche.quantite'), enc(l.enc)),
        ...pucesDeContrebande(l),
        parEnc(l.prixParEnc),
        ...(l.devis && !l.vendre.refus ? [
          puce('estimation', t('ecran.marche.vente'), formatMoney(l.devis.estimation)),
          ...(l.devis.taxePct ? [puce('taxe', t('ecran.marche.taxe'), t('codex.fiche.pourcentage', { pct: l.devis.taxePct }))] : []),
          puce('acheteur', t('ecran.marche.acheteur'), l.devis.cible === null ? t('ecran.marche.acheteurConnu') : t(l.devis.ragot ? 'ecran.marche.ragot' : 'ecran.marche.cible', { cible: l.devis.cible })),
          puce('marchandage', t('ecran.marche.marchandage'), marchandage),
        ] : []),
        puce('braderie', t('ecran.marche.braderie'), l.devis?.braderie && !l.brader.refus ? formatMoney(l.devis.braderie) : humanizeRefus(l.brader.refus, cat)),
        boutonDuNoyau('vendre', { ...l.vendre, libelle: t('ecran.marche.vendre') }, cat),
        boutonDuNoyau('brader', { ...l.brader, libelle: t('ecran.marche.brader') }, cat),
        formulaireDuNoyau('deplacer', t('ecran.marche.deplacer'), { geste: { verbe: l.deplacer.geste.verbe, args: [l.uid] }, refus: l.deplacer.refus }, l.deplacer.refus ? [] : saisiesDuDeplacement(l), cat),
      ],
    }))),
  ];
}
