/**
 * L'ENTREPRISE DE DÉPART D'UN HÉROS QUI SE CRÉE (MyEdO/game#6587) : celles que sa bourse lui ouvre, l'apport qu'il y met, qui lui prête le reste, et
 * ce qu'il lui reste en bourse. ADE3 06 l.20, l.24
 */
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { collectionDuCatalogue, type Catalogue, type EntreeDuDataset } from '../../data/schemas/catalogue/catalogue';
import { dataLabel } from '../../data/schemas/dataLabel';
import { refLabel } from '../../data/schemas/catalogue/libelles';
import { fromBrass, toBrass, type Money } from '../../engine/money';
import { refKey } from '../../engine/careerSlots';
import type { EntrepriseDeDepart } from '../../engine/types';
import { t } from '../../i18n';
import { competencesDeLAtelier, niveauDeDepart, type NiveauACredit } from '../entreprises';
import { renvoyable } from '../ficheDuPorteur';
import { sortesABatir } from '../verdictsDInterlude/contacts';
import type { RaisonDuRefus } from '../../engine/raisonsDuRefus';
import { draftWealth, refusDeLEntrepriseDuBrouillon, richesseDeDepart } from './brouillon';
import { choix, geste, nomme, type OptionDeCreation, type RubriqueDeCreation } from './pagesDeLaCreation';
import type { CreatorDraft } from './tiragesDuBrouillon';

/** La bourse tombée du brouillon `d` au Statut de son premier niveau (`draftWealth`), l'apport de son Entreprise de départ
 *  débité quand elle le couvre ; `null` tant qu'elle n'est pas tombée. ADE3 06 l.20 ; LDB 06 l.262 */
export function bourseDuBrouillon(d: CreatorDraft, cat: Catalogue = catalogueDuProcessus()): Money | null {
  const montant = draftWealth(d, 1, cat)?.montant;
  if (!montant) return null;
  return (d.entrepriseDeDepart?.apport ?? 0) > toBrass(montant) ? montant : richesseDeDepart(d, 1, cat);
}

/** Les Entreprises de départ offertes au héros du brouillon `d`, sa bourse tombée, aucune à un PNJ, dans l'ordre de la donnée : chaque sorte que bâtit une
 *  Activité ouverte sous `cat` (`contexts`, `sortesABatir`), son niveau 1 (`niveauDeDepart`), celle que le joueur fonde en la choisissant, qui paie de sa bourse tout ce qu'elle couvre du coût, et
 *  son refus, le créancier et la Compétence encore à choisir. ADE3 06 l.20, l.24 */
export function entreprisesDeDepart(d: CreatorDraft, cat: Catalogue = catalogueDuProcessus()): { sorte: EntreeDuDataset<'lieuxServices'>; niveau: NiveauACredit; proposee: EntrepriseDeDepart; refus: RaisonDuRefus | null }[] {
  const bourse = d.pnj ? null : draftWealth(d, 1, cat);
  if (!bourse) return [];
  const baties = new Set(collectionDuCatalogue('activities', cat).filter((a) => a.contexts.length).flatMap(sortesABatir));
  return collectionDuCatalogue('lieuxServices', cat).flatMap((sorte) => {
    const niveau = baties.has(sorte.id) ? niveauDeDepart(sorte) : undefined;
    if (!niveau) return [];
    const proposee: EntrepriseDeDepart = { sorte: sorte.id, apport: Math.min(toBrass(bourse.montant), niveau.cout) };
    const refus = refusDeLEntrepriseDuBrouillon(d, proposee, cat);
    return [{ sorte, niveau, proposee, refus: refus?.motif === 'choixAFaire' ? null : refus }];
  });
}

/** Les apports proposés au niveau à crédit `niveau`, en sous de cuivre : l'apport minimal, chaque dixième du coût au-delà, puis
 *  tout ce que `richesse` en couvre ; aucun sous le minimum. ADE3 06 l.24 */
export function apportsProposes(niveau: NiveauACredit, richesse: number): number[] {
  const plein = Math.min(richesse, niveau.cout);
  if (plein < niveau.credit.minimum) return [];
  const dixiemes = Array.from({ length: 10 }, (_, i) => Math.ceil((niveau.cout * i) / 10));
  return [...new Set([niveau.credit.minimum, ...dixiemes.filter((x) => x > niveau.credit.minimum && x < plein), plein])];
}

/** L'Entreprise de départ : aucune, ou l'une de celles que le brouillon `d` peut fonder (`entreprisesDeDepart`) ; celle qu'il
 *  fonde, son apport (`apportsProposes`), le créancier qui prête le reste du coût, et la Compétence de son atelier.
 *  ADE3 06 l.20, l.24 ; ADE3 11 l.19 */
export function rubriquesDeLEntreprise(d: CreatorDraft, bourse: Money, cat: Catalogue): RubriqueDeCreation[] {
  const offertes = entreprisesDeDepart(d, cat);
  if (!offertes.length) return [];
  const e = d.entrepriseDeDepart;
  const niveau = offertes.find((o) => o.sorte.id === e?.sorte)?.niveau;
  const poser = (x: EntrepriseDeDepart | null) => geste('entrepriseDeDepart', x);
  const memeCompetence = (c: NonNullable<EntrepriseDeDepart['competence']>) => !!e?.competence && refKey(c.id, c.spec) === refKey(e.competence.id, e.competence.spec);
  return [
    choix('entreprise', { genre: 'page', quoi: 'entreprise' }, [
      { genre: 'nom', nom: t('crea.vue.aucuneEntreprise'), geste: poser(null), choisie: !e, refus: null, renvoi: null, icone: 'objet/sac' },
      ...offertes.map(({ sorte, proposee, refus }): OptionDeCreation => ({
        ...nomme(dataLabel(sorte.label), poser(proposee), sorte.id === e?.sorte, refus, renvoyable('lieuxServices', sorte.id, sorte.id, cat).renvoi), presentee: { collection: 'lieuxServices', id: sorte.id },
      })),
    ]),
    ...(e && niveau ? [
      choix('apport', { genre: 'page', quoi: 'apport' }, [...new Set([...apportsProposes(niveau, toBrass(bourse)), e.apport])].sort((a, b) => a - b).map((x): OptionDeCreation => {
        const { creancier: _, ...sansCreancier } = e;
        return { genre: 'montant', montant: fromBrass(x), cout: fromBrass(niveau.cout), interet: fromBrass(niveau.credit.interet), geste: poser(x < niveau.cout ? { ...e, apport: x } : { ...sansCreancier, apport: x }), choisie: x === e.apport, refus: null };
      })),
      ...(e.apport < niveau.cout ? [choix('creancier', { genre: 'page', quoi: 'creancier' }, niveau.creanciers.map(({ nom, qualite, figure }): OptionDeCreation =>
        ({ genre: 'creancier', nom: dataLabel(nom), qualite, figure: figure.id, geste: poser({ ...e, creancier: nom }), choisie: nom === e.creancier, refus: null })))] : []),
      ...(niveau.atelier ? [choix('competenceDeLAtelier', { genre: 'page', quoi: 'competenceDeLAtelier' }, competencesDeLAtelier(niveau.atelier, cat).map((c) =>
        nomme(refLabel('skills', c, undefined, cat), poser({ ...e, competence: c }), memeCompetence(c), null, renvoyable('skills', c.id, c.id, cat).renvoi)))] : []),
    ] : []),
  ];
}
