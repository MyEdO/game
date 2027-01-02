// @vitest-environment jsdom
/** La carte de la page de Skeggi et Pahuax : le continent au monde, l'isthme en région à plan, Skeggi dans l'isthme, chacun
 *  ouvert par son symbole et rendu par sa sortie, la piste du Naufragé sortie du plan par son bord haut. Les lieux attendus se lisent à la carte
 *  du paquet. MyEdO/game#7024, MyEdO/game#8124 */
import { describe, expect, it } from 'vitest';
import { poserLEcranDeJsdom } from '../../../hotes/pions/ecranDeJsdom.testkit';
import { stockageEnMemoire } from '../../../src/lib/stockage.testkit';
import { paquetDuJeu, toBrass } from '../../../src/noyau';
import { devisDeTrajet } from '../../../src/noyau/devisDeTrajet';
import { ECRAN_DE_LA_CARTE_DU_MONDE } from '../../../src/noyau/miseEnPageDuPlan';
import { planDepuis } from '../../../src/noyau/carteEnVue';
import { carnetEnVue } from '../../../src/noyau/campagne';
import { cadreDe } from '../../../src/noyau/worldMap';
import { ouvrirAuDepartRetenu } from '../../../src/hote/departsRetenus.testkit';
import { contenu, partie } from '../skeggi';
import { demarrer } from '../skeggi-page';
import { leGroupeALaTour, rechargerAvec } from './skeggi.testkit';

const CARTE = paquetDuJeu(contenu.campagnes[0]).worldMap!;
const VILLE = CARTE.regions!.find((r) => r.plan && r.etendue === 'localite')!, ISTHME = CARTE.regions!.find((r) => r.id === VILLE.parent!.id)!;
/** Les sites de l'arrière-pays que seule une rumeur fait connaître. MyEdO/game#7128 */
const CACHES = CARTE.places.filter((p) => p.site && p.when && cadreDe(CARTE, { lieu: p.id }) === ISTHME.id).map((p) => p.id);
/** Les lieux qui n'entrent à la carte qu'une fois annoncés. */
const ANNONCES = CARTE.places.filter((p) => p.when).map((p) => p.id);
const auCadre = (cadre: ReturnType<typeof cadreDe>) => CARTE.places.filter((p) => cadreDe(CARTE, { lieu: p.id }) === cadre).map((p) => p.id).sort();
const DE_LA_VILLE = auCadre(VILLE.id), DE_L_ISTHME = auCadre(ISTHME.id), DU_MONDE = auCadre(null);
const PISTE = CARTE.routes.find((r) => r.id === 'piste-playa-cast-away')!;
const LAC = CARTE.routes.find((r) => r.a.id === PISTE.b.id)!;

describe('la carte de Skeggi et Pahuax', () => {
  poserLEcranDeJsdom();

  it('la piste du Naufragé sort du plan de Skeggi par son bord haut, en flèche de sortie sans trait (MyEdO/game#5629)', () => {
    const x = ouvrirAuDepartRetenu(partie)(1);
    try {
      const plan = planDepuis(x.partie.etat(), CARTE, null, ECRAN_DE_LA_CARTE_DU_MONDE, VILLE.id);
      const bout = plan.lieux.find((l) => l.id === PISTE.b.id)!;
      expect([DE_LA_VILLE.includes(PISTE.a.id), DE_L_ISTHME.includes(PISTE.b.id)], 'la piste part de la ville et mène à l’isthme').toEqual([true, true]);
      expect(plan.routes.filter((r) => r.route === PISTE.id).map((r) => [r.de, r.vers])).toEqual([]);
      expect(bout.y, 'au bord haut du plan').toBe(0);
      expect(bout.sortie!.dy, 'la flèche monte').toBeLessThan(-Math.abs(bout.sortie!.dx));
      expect(plan.lieux.filter((l) => l.sortie).map((l) => l.id), 'aucune autre sortie').toEqual([PISTE.b.id]);
    } finally { x.partie.fermer(); }
  }, 120_000);

  it('le lac du Naufragé ne se passe qu’en barque : la compagnie paie l’aller, le retour y est compris (Lustria 22 l.13, MyEdO/game#7321)', () => {
    const x = ouvrirAuDepartRetenu(partie)(1);
    try {
      const s = x.partie.etat();
      const compagnie = s.compagnies.find((c) => c.faction === 'maisonnee-du-negociant')!.id;
      const passage = (depuis: typeof LAC.a.id) => LAC.modes.map((mode) => {
        const { kmh, passage: p } = devisDeTrajet(s, { compagnie }, LAC, depuis, mode);
        return { mode, avance: kmh > 0, sous: p?.cost ? toBrass(p.cost) : p && 0 };
      });
      expect(passage(LAC.a.id)).toEqual([{ mode: 'barque-fluviale', avance: true, sous: expect.any(Number) }]);
      expect(passage(LAC.a.id)[0].sous, 'l’aller payé').toBeGreaterThan(0);
      expect(passage(LAC.b.id), 'le retour').toEqual([{ mode: 'barque-fluviale', avance: true, sous: 0 }]);
    } finally { x.partie.fermer(); }
  });

  it('les ruines cachées n’entrent à la carte et au carnet du groupe que par une rumeur ; une compagnie l’apprend à une auberge (MyEdO/game#7128)', () => {
    const x = leGroupeALaTour();
    const vus = (y: typeof x) => planDepuis(y.partie.etat(), CARTE, null, ECRAN_DE_LA_CARTE_DU_MONDE, ISTHME.id).lieux.map((l) => l.id).filter((id) => CACHES.some((c) => c === id));
    expect(CACHES).toHaveLength(2);
    expect(vus(x)).toEqual([]);
    expect(CARTE.places.flatMap((p) => p.services ?? []).filter((v) => v.kind.id === 'auberge')).not.toEqual([]);
    const informe = rechargerAvec(x, (data) => ({ ...data, rumeurs: [...data.rumeurs, { genre: 'site' as const, porteur: data.compagnieDuGroupe!, jour: 0, lieu: CACHES[0] }] }));
    try {
      expect(vus(informe)).toEqual([CACHES[0]]);
      expect(carnetEnVue(informe.partie.etat()).rumeurs).toMatchObject([{ genre: 'site', sujet: { site: { id: CACHES[0] } } }]);
    } finally { informe.partie.fermer(); }
  });

  it('la page s’ouvre sur le plan de Skeggi, chaque lieu de la ville à sa marque ; « Sortir » remonte à l’isthme puis au continent, chaque symbole rouvre son plan', () => {
    const page = document.createElement('main');
    page.dataset.theme = 'campagne';
    document.body.append(page);
    const lieux = () => [...new Set([...page.querySelectorAll<SVGGElement>('svg.carte-du-monde .lieu[data-lieu]')].map((g) => g.dataset.lieu!))].sort();
    const sortie = () => page.querySelector<HTMLElement>('.gs-carte-vive .gs-barre [data-jeu]');
    try {
      demarrer(page, stockageEnMemoire(), () => 1);
      page.querySelector<HTMLElement>('[data-id="observer"]')!.click();
      expect([lieux(), sortie()?.textContent?.trim()], 'le plan de la ville et le bout de la piste qui en sort').toEqual([[...DE_LA_VILLE, PISTE.b.id].sort(), `Sortir de ${VILLE.label}`]);
      const connus = (ids: readonly string[]) => ids.filter((id) => !ANNONCES.some((c) => c === id));
      const ouvrir = (id: string) => page.querySelector(`.lieu[data-lieu="${id}"][data-jeu] .prise`)!.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      sortie()!.click();
      expect([lieux(), sortie()?.textContent?.trim()], 'l’isthme, la ville en un symbole').toEqual([[...connus(DE_L_ISTHME), VILLE.id].sort(), 'Sortir de l’isthme de Lustrie']);
      sortie()!.click();
      expect([lieux(), sortie()], 'le continent, l’isthme en un symbole').toEqual([[...connus(DU_MONDE), ISTHME.id].sort(), null]);
      ouvrir(ISTHME.id);
      expect(lieux(), 'l’isthme rouvert').toContain(VILLE.id);
      ouvrir(VILLE.id);
      expect([lieux(), sortie()?.textContent?.trim()], 'le plan rouvert').toEqual([[...DE_LA_VILLE, PISTE.b.id].sort(), `Sortir de ${VILLE.label}`]);
    } finally {
      page.remove();
    }
  }, 120_000);
});
