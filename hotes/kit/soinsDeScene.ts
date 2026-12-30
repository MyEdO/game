/**
 * LES SOINS EN SCÈNE (MyEdO/game#7801) : le cabinet, ou le lieu où l'on se soigne ; à gauche qui en a besoin, à droite ses plaies, ce qu'on peut lui
 * faire, à quel prix, et le geste qui le soigne. Le jet du soin prend leur place. Chaînes HTML que dessinent `routeDeScene.css` et `piecesDeScene.css`.
 */
import type { ZonesDeLEcran } from '../../src/hote/ecran/zones';
import type { Bouton, Choix, Element } from '../../src/hote/elements';
import { designe, joue, type DessinsDeLHote } from './elements';
import { aLaSuite, gesteDe, ligneDuBouton, puceDe } from './elementsDeScene';
import { choixDe, de, textesDe } from './epreuve';
import { fenetreDeScene } from './fenetreDeScene';
import { esc } from './kit';
import { appelDeScene, ligneDeScene, membreDeScene, modesDeScene, outilsDeScene, panneauDeScene, peinture, pucesDeScene, vieDeScene } from './piecesDeScene';
import { aDeux, pleinEcranDeScene, refusDeScene } from './pleinEcranDeScene';

type Zones = Partial<ZonesDeLEcran>;
/** `duJet` : les zones du jet qui tient la main, aux places de l'hôte (`fenetreDuCombat`) ; `fond` : le décor où l'on soigne (HTML). */
export interface VueDesSoins { zones: Zones; duJet?: Zones | null; fond: string; refus: string | null }

/** Le gabarit des soins. */
export const SOINS_DE_SCENE = { cadres: [], socle: [], classe: 'gs-soins' } as const;

/** Ce que le kit écrit lui-même aux soins. */
const MOTS = { patients: 'Qui soigner', payer: 'Payer et soigner', soigneur: 'Soigneur', rien: 'Plus rien à soigner ici.' };
const CHOIX_DE_LA_PAGE = 'fenetreChoisir@infirmerie#', PATIENT = `${CHOIX_DE_LA_PAGE}patient`, ACTE = `${CHOIX_DE_LA_PAGE}acte`;
const SOIGNER = 'fenetreValider@infirmerie';

/** L'id que désigne la valeur `b` d'un choix : son dernier argument. */
const idDe = (b: Bouton): string => ('args' in b.jeu ? String(b.jeu.args[b.jeu.args.length - 1]) : '');
const acte = (b: Bouton, d: DessinsDeLHote): string => ligneDeScene({
  tete: peinture(b.dessin ?? 'journal/soin', d), nom: b.libelle, precision: b.exige, marques: esc(b.prix ?? ''), tenue: b.presse, designe: designe('bouton', b.id), attrs: joue(b.jeu), fermee: b.refus,
});

/** Les soins des zones `zones` ; vide sans patient, ou quand une autre fenêtre tient la main. */
export function soinsDeScene({ zones: z, duJet, fond, refus }: VueDesSoins, d: DessinsDeLHote): string {
  const corps = z['fenetre.corps'] ?? [], reglages = z['fenetre.reglages'] ?? [], gestes = de(z['fenetre.gestes'] ?? [], 'bouton'), heros = z['groupe.heros'] ?? [];
  const [patient] = z['soins.patient'] ?? [], [praticien] = z['soins.praticien'] ?? [], [soigneur] = z['soins.soigneur'] ?? [];
  const parmiReglages = (id: string): Choix | undefined => reglages.find((e): e is Choix => (e.type === 'choix' || e.type === 'liste') && e.id === id);
  const patients = parmiReglages(PATIENT), actes = parmiReglages(ACTE), jet = corps.some((e) => e.type === 'jet' || e.id === 'soin');
  if (!patient || (!patients && !jet)) return '';
  const deLaPage = (e: Element): boolean => e.id.startsWith(CHOIX_DE_LA_PAGE);
  const tete = { classe: 'gs-soins', fond, titre: z['exploration.lieu']?.[0]?.nom ?? z['fenetre.titre']?.[0]?.texte ?? '' };
  if (jet) {
    const qui = soigneur?.nom ?? praticien?.nom ?? null, tenues = { ...z, ...duJet };
    return pleinEcranDeScene({ ...tete, pied: fenetreDeScene({ rencontre: null, refus, zones: {
      ...tenues, 'fenetre.corps': (tenues['fenetre.corps'] ?? []).map((e) => (e.type === 'jet' && !e.combattant ? { ...e, qui: e.qui ?? qui } : e)), 'fenetre.reglages': (tenues['fenetre.reglages'] ?? []).filter((e) => !deLaPage(e)),
    } }, d) });
  }
  const services = choixDe(corps).find((e) => e.id === 'maison/services'), soigner = gestes.find((b) => b.id === SOIGNER);
  const [vie] = de(patient.elements, 'jauge'), plaies = de(patient.elements, 'ligne'), compte = z['soins.compte'] ?? [], prix = compte.find((p) => p.id === 'aPayer');
  const unPatient = (b: Bouton): string => {
    const id = idDe(b), blessures = heros.find((h) => h.id === `heros/${id}`)?.elements.find((e) => e.type === 'jauge');
    return blessures?.type === 'jauge' ? membreDeScene({ id, nom: b.libelle, dits: [blessures.texte], mesure: vieDeScene([blessures.courant, blessures.max]), mal: b.refus, attrs: joue(b.jeu), tenu: b.presse }, d) : ligneDuBouton(b);
  };
  const offerts = [...(actes?.valeurs ?? [])].sort((a, b) => Number(a.refus !== null) - Number(b.refus !== null));
  const autres = [...reglages, ...gestes.filter(deLaPage)].filter((e) => e !== patients && e !== actes);
  return pleinEcranDeScene({
    ...tete, sous: praticien ? `<p>${esc([praticien.nom, textesDe(praticien.elements.filter((e) => e.id === 'sous'))].filter(Boolean).join(' · '))}</p>` : '',
    milieu: services ? modesDeScene(services.valeurs.map((b) => ({ nom: b.libelle, attrs: `${designe('bouton', b.id)} ${joue(b.jeu)}`, tenue: b.presse }))) : '',
    droite: outilsDeScene(gestes.filter((b) => b !== soigner && !deLaPage(b)).map((b) => gesteDe(b, b.id.startsWith('fenetreFermer') ? 'Échap' : undefined))),
    pied: aDeux(panneauDeScene({ titre: MOTS.patients, cle: 'patients', corps: (patients?.valeurs ?? []).map(unPatient).join('') }, d), panneauDeScene({
      titre: patient.nom, sousTitre: vie ? `${vie.libelle} ${vie.texte}` : null, cle: patient.id,
      corps: refusDeScene(refus) + pucesDeScene(plaies.map((l) => ({ nom: l.texte, mal: true }))) + (offerts.map((b) => acte(b, d)).join('') || `<p>${esc(patients?.valeurs.find((b) => b.presse)?.refus ?? MOTS.rien)}</p>`) + aLaSuite(autres, d)
        + pucesDeScene([...(soigneur ? [{ nom: MOTS.soigneur, valeur: [soigneur.nom, textesDe(soigneur.elements)].filter(Boolean).join(' · ') }] : []), ...compte.filter((p) => p !== prix).map(puceDe)]),
      pied: soigner ? appelDeScene({ ...gesteDe(soigner), ...(prix ? { nom: MOTS.payer, precision: prix.valeur ?? undefined } : {}), touche: 'Entrée' }) : '',
    }, d)),
  });
}
