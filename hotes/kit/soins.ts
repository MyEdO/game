/**
 * Les soins hors combat au kit (MyEdO/game#7160) : le lieu au cartouche, le praticien dans son décor, la page du patient à
 * droite (ses Blessures, ce qui attend d'être opéré, les actes et leur prix, ce qui se paie), le groupe au socle, dont une
 * case choisit le patient ; puis, le soin demandé, son jet en bas, où se choisissent le soigneur et ses Bandages. Chaînes
 * HTML que dessinent `soins.css` et `scene.css`.
 */
import type { ZonesDeLEcran } from '../../src/hote/ecran/zones';
import type { Bouton, Choix, Element, Entite, Jauge, Ligne } from '../../src/hote/elements';
import { bandeauDesHeros } from './bandeau';
import { servicesDeLaMaison } from './commerce';
import { CADRES, cartoucheAuTitre, colonneAuxPlaces, ecran, place } from './ecran';
import { dessinerLesElements, gesteDuBouton, type DessinsDeLHote } from './elements';
import { fenetreHorsDuCombat } from './epreuve';
import { bourse } from './figures';
import type { Gabarit } from './gabarits';
import { cadre, esc, jauge, picto, plaque, retour } from './kit';
import { auxSeparateurs, filet, ligneDeListe } from './listes';
import { sceau } from './marques';
import { hote } from './scene';
import { glose, ligne, nom, sousTitre, titre } from './textes';

/** Le gabarit des soins ; ses réglages au jet, hormis le patient, l'acte et la plaie, que la page porte. */
export const SOINS = {
  titre: { icone: 'journal/soin', zone: 'exploration.lieu' },
  cadres: [
    { role: 'colonne-gauche', ruban: '', zones: ['fenetre.corps'] },
    { role: 'praticien', ruban: '', zones: ['soins.praticien', 'soins.soigneur'] },
    { role: 'page', ruban: 'Les soins', zones: ['soins.patient', 'fenetre.reglages', 'fenetre.gestes', 'soins.compte'] },
    { role: 'fenetre', ruban: '', zones: ['fenetre.titre', 'fenetre.etape', 'fenetre.corps', 'fenetre.reglages', 'fenetre.gestes'] },
  ],
  socle: ['groupe.heros'], geste: 'fenetre.gestes', classe: 'lieu',
} as const satisfies Gabarit;

/** Ce que le kit écrit lui-même aux soins. */
const MOTS = {
  payer: 'Payer et soigner', autre: 'Changer de soin', possede: 'possède',
  auJet: 'Le soigneur se choisit dans le bandeau du jet, avant le dé.', rien: 'Plus rien à soigner ici.',
};
/** Ce que la page des soins règle, par la clé de son geste : le patient, la plaie visée, l'opération qu'on arrête, l'acte ;
 *  le geste qui ouvre le jet, et celui qui en revient avant le dé. */
const CHOIX_DE_LA_PAGE = 'fenetreChoisir@infirmerie#', PATIENT = `${CHOIX_DE_LA_PAGE}patient`, ACTE = `${CHOIX_DE_LA_PAGE}acte`;
const SOIGNER = 'fenetreValider@infirmerie', FERMER = 'fenetreFermer@infirmerie', CHANGER = 'jetAnnuler@cascade';

type Zones = Partial<ZonesDeLEcran>;
const estUnChoix = (e: Element): e is Choix => e.type === 'choix' || e.type === 'liste';
const pressee = (c: Choix | undefined): Bouton | undefined => c?.valeurs.find((b) => b.presse);
const lignesDe = (e: Entite | undefined): Ligne[] => (e?.elements ?? []).filter((x): x is Ligne => x.type === 'ligne');
/** L'id que désigne la valeur `b` d'un choix : son dernier argument. */
const idDe = (b: Bouton | undefined): string | undefined => (b && 'args' in b.jeu ? String(b.jeu.args[b.jeu.args.length - 1]) : undefined);

/** Un acte de soin : son dessin, son nom, ce qu'il exige, son prix ; pressé, choisi ; refusé, pâli, sa raison au survol. */
const acte = (b: Bouton, d: DessinsDeLHote): string => ligneDeListe({
  marque: picto(d.icone(b.dessin ?? SOINS.titre.icone), 19), nom: nom({ texte: esc(b.libelle), taille: 'petit' }), precision: esc(b.exige ?? ''),
  choisie: b.presse, refus: b.refus, fin: b.prix ? `<em class="chiffres">${esc(b.prix)}</em>` : '', ...(b.refus === null ? { attrs: `${gesteDuBouton(b)} role="button" tabindex="0" aria-pressed="${b.presse}"` } : {}),
});

/** Les soins sur leurs zones `z` ; `duJet`, la fenêtre de son jet aux places de l'hôte (`fenetreDuCombat`) ; vide sans patient, ou quand une autre fenêtre tient la main. */
export function soins(z: Zones, d: DessinsDeLHote, { avis = '', decor = '', duJet }: { avis?: string; decor?: string; duJet?: Zones | null } = {}): string {
  const [lieu] = z['exploration.lieu'] ?? [], [patient] = z['soins.patient'] ?? [], [praticien] = z['soins.praticien'] ?? [];
  const reglages = z['fenetre.reglages'] ?? [], gestes = z['fenetre.gestes'] ?? [], heros = z['groupe.heros'] ?? [];
  const choix = (id: string) => reglages.find((e): e is Choix => estUnChoix(e) && e.id === id);
  const patients = choix(PATIENT), actes = choix(ACTE), [soigneur] = z['soins.soigneur'] ?? [];
  const geste = (id: string) => gestes.find((e): e is Bouton => e.type === 'bouton' && e.id === id);
  const fermer = geste(FERMER), soigner = geste(SOIGNER), changer = geste(CHANGER);
  // Le soin à l'étape, avec ou sans dé, ou le jet qui le suit tient le bas.
  const jet = (z['fenetre.corps'] ?? []).some((e) => e.type === 'jet' || e.id === 'soin');
  if (!patient || (!patients && !jet)) return '';
  const nomDuLieu = lieu?.nom ?? z['fenetre.titre']?.[0]?.texte ?? '';

  // La page : le patient en tête, ses plaies, les actes offerts puis les fermés, la plaie visée, les bêtes du groupe.
  const blessures = patient.elements.find((e): e is Jauge => e.type === 'jauge');
  const attentes = lignesDe(patient), compte = z['soins.compte'] ?? [];
  const [aPayer, avoir] = ['aPayer', 'bourse'].map((id) => compte.find((e) => e.id === id));
  const horsDuGroupe = patients && { ...patients, valeurs: patients.valeurs.filter((b) => !heros.some((h) => h.id === `heros/${idDe(b)}`)) };
  const deLaPage = (e: Element) => e.id.startsWith(CHOIX_DE_LA_PAGE);
  const autres = [...reglages, ...gestes].filter((e) => deLaPage(e) && e !== patients && e !== actes).concat(horsDuGroupe?.valeurs.length ? [horsDuGroupe] : []);
  const offerts = actes ? [...actes.valeurs.filter((b) => b.refus === null), ...actes.valeurs.filter((b) => b.refus !== null)] : [];
  const page = cadre(colonneAuxPlaces('page', {
    tete: `<div class="patient"><div class="l">${titre({ texte: esc(patient.nom), cle: 'patient' })}${blessures ? sousTitre({ texte: `${esc(blessures.libelle)} <span class="chiffres">${esc(blessures.texte)}</span>` }) : ''}</div>${blessures ? jauge(blessures.courant / Math.max(1, blessures.max), { taille: 'forte' }) : ''}</div>`,
    corps: avis + attentes.map((l) => `<div class="mal">${sceau(d.icone('etat/hemorragique'), 'menu')}<span>${esc(l.texte)}</span></div>`).join('') + filet()
      + (offerts.map((b) => acte(b, d)).join('') || (jet ? '' : glose({ texte: esc(pressee(patients)?.refus ?? MOTS.rien) }))) + dessinerLesElements(autres, d),
    pied: aPayer ? `<div class="paie"><table class="compte">${ligne({ libelle: esc(aPayer.libelle), valeur: esc(aPayer.valeur ?? ''), variante: 'tabulaire', format: 'nombre', etat: 'somme' })}</table>${avoir ? bourse({ icone: d.icone('ressource/bourse'), libelle: esc(avoir.libelle), avoir: esc(avoir.valeur ?? '') }) : ''}</div>` : '',
    geste: soigner && soigner.refus === null ? plaque(aPayer ? MOTS.payer : esc(soigner.libelle), gesteDuBouton(soigner), { armee: true, icone: d.icone(aPayer ? 'ressource/bourse' : 'journal/soin') }) : '',
    note: soigneur && soigner?.refus === null ? glose({ texte: MOTS.auJet }) : '',
  }), { fond: 'parchemin', ruban: esc(lignesDe(praticien).find((l) => l.id === 'soins')?.texte ?? SOINS.cadres[2].ruban), classe: 'page', attrs: `id="soins" data-piece="page" ${place(CADRES.page)}` });

  // Le groupe : une case choisit son héros pour patient ; le patient, ce qui l'attend ; le soigneur, ce qu'il possède.
  const bandeau = () => bandeauDesHeros(heros, d, '', (h) => {
    const b = patients?.valeurs.find((v) => h.id === `heros/${idDe(v)}`), choisi = !!b?.presse;
    const attrs = b && !choisi && b.refus === null ? { attrs: gesteDuBouton(b) } : {};
    if (choisi) return attentes.length ? { choisi, dit: { icone: d.icone('etat/hemorragique'), texte: esc(attentes[0].detail ?? attentes[0].texte), mal: true } } : { choisi, attend: patients!.libelle };
    return { choisi, ...attrs, ...(soigneur && h.id === soigneur.id ? { dit: { icone: d.icone('journal/soin'), texte: `${MOTS.possede} ${esc(lignesDe(soigneur).find((l) => l.id === 'test')?.texte ?? '')}` } } : {}) };
  });
  // Le jet dit qui soigne : le héros choisi, sinon le praticien du lieu.
  const quiSoigne = soigneur?.nom ?? praticien?.nom ?? null;
  const bande = () => fenetreHorsDuCombat({
    ...z, ...duJet, 'fenetre.corps': (duJet?.['fenetre.corps'] ?? z['fenetre.corps'] ?? []).map((e) => (e.type === 'jet' && !e.combattant ? { ...e, qui: e.qui ?? quiSoigne } : e)), 'fenetre.reglages': (duJet?.['fenetre.reglages'] ?? reglages).filter((e) => !deLaPage(e)), 'fenetre.gestes': (duJet?.['fenetre.gestes'] ?? gestes).filter((e) => e !== changer && e.id !== CHANGER),
  }, d);
  return ecran({
    nom: nomDuLieu, classe: SOINS.classe, decor,
    cadres: [
      cartoucheAuTitre({ icone: d.icone(praticien || !lieu?.icone ? SOINS.titre.icone : lieu.icone), nom: esc(nomDuLieu), cle: 'titre', attrs: 'id="titre" data-piece="cartouche"', sous: esc(lignesDe(lieu)[0]?.texte ?? '') }),
      servicesDeLaMaison(z['fenetre.corps'] ?? [], d),
      praticien ? hote({ icone: d.icone(praticien.icone ?? SOINS.titre.icone), nom: esc(praticien.nom), sous: auxSeparateurs(lignesDe(praticien).find((l) => l.id === 'sous')?.texte ?? ''), cle: 'medecin',
        corps: lignesDe(praticien).filter((l) => l.id === 'accueil').map((l) => `<p>${esc(l.texte)}</p>`).join(''), pointe: 230, attrs: `data-piece="praticien" ${place(CADRES.praticien)}` }) : '',
      page, jet ? bande() : bandeau(),
      jet ? (changer?.refus === null ? retour(MOTS.autre, d.icone('interface/revenir'), `data-piece="retour" ${place(CADRES.retour)} ${gesteDuBouton(changer)}`) : '')
        : fermer ? retour(esc(fermer.libelle), d.icone(fermer.icone ?? 'interface/sortir'), `data-piece="retour" ${place(CADRES.retour)} ${gesteDuBouton(fermer)}`) : '',
    ].join(''),
  });
}
