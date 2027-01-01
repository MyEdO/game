/** Le dessin d'une ville au fil de la marche : l'horizon de chacun de ses morceaux, et ses vues plus fines à mesure que l'œil en
 *  approche. MyEdO/game#7374 */
import { VUES_DU_BATI, type VueDuBati } from '../../src/noyau/index';
import type { BoiteDuPlan } from '../../src/geometry/indexDeBoites';
import type { PorteesM } from './portee';

type Point = { x: number; y: number };
/** Un morceau dessiné, caché tant qu'on ne le montre pas. */
export interface Dessin { montrer(oui: boolean): void; oublier(): void }

/** Les distances (m) de l'œil à la boîte d'un morceau : une vue se lit sous `de`, juste avant que rien n'en paraisse, et se garde
 *  jusqu'à `a` ; la ville s'ouvre aux vues qu'il en faut sous `ouvre`. Entre deux morceaux, la plus petite `attente` passe d'abord. */
export const abordsM = ({ pres, dedans }: PorteesM): Readonly<Record<VueDuBati, { de: number; a: number; ouvre: number; attente: number }>> => ({
  horizon: { de: Infinity, a: Infinity, ouvre: 400, attente: 1 / 32 },
  ebauche: { de: 200, a: 230, ouvre: 200, attente: 1 / 4 },
  detail: { de: pres + 5, a: pres + 20, ouvre: 0.75 * pres, attente: 1 },
  dedans: { de: dedans + 5, a: dedans + 20, ouvre: dedans, attente: 1 },
});

const ecart = ({ x0, y0, x1, y1 }: BoiteDuPlan, { x, y }: Point) => Math.hypot(Math.max(x0 - x, 0, x - x1), Math.max(y0 - y, 0, y - y1));

/** Dessine les morceaux de `boites` autour de l'œil parti de `depart`, `travaux` à la fois, les plus proches d'abord. */
export function dessinerAutour(depart: Point, { boites, porteesM, travaux, dessiner, changer }: {
  boites: readonly BoiteDuPlan[];
  porteesM: PorteesM;
  travaux: number;
  dessiner: (rang: number, vue: VueDuBati) => Promise<Dessin>;
  /** Un morceau vient de paraître, ou de changer de dessin. */
  changer: () => void;
}) {
  const abords = abordsM(porteesM), morceaux = boites.map((boite, rang) => ({ boite, rang, occupe: false, dessins: new Map<VueDuBati, Dessin>(), pannes: new Set<VueDuBati>() }));
  type Morceau = (typeof morceaux)[number];
  let oeil = depart, coupe = 0, enCours = 0, arrete = false, auPlus = 0;
  const loin = (m: Morceau) => ecart(m.boite, oeil);
  /** Ce que la ville coupée au-dessus de ses dedans en ouvre à l'œil. */
  const enPlus = (vue: VueDuBati) => (vue === 'dedans' ? Math.max(0, Math.min(coupe, abords.detail.de) - abords.dedans.de) : 0);
  const manque = (m: Morceau, vue: VueDuBati, distance: number) => !m.dessins.has(vue) && !m.pannes.has(vue) && loin(m) <= distance;
  const manquants = () => morceaux.reduce((n, m) => n + VUES_DU_BATI.filter((vue) => manque(m, vue, abords[vue].ouvre)).length, 0);
  let attente: { avancer: (part: number) => void; finir: () => void; refuser: (raison: unknown) => void } | undefined;

  function verifier() {
    if (!attente) return;
    const reste = manquants();
    attente.avancer(1 - reste / auPlus);
    if (reste) return;
    attente.finir();
    attente = undefined;
  }
  /** Montre de `m` la plus fine de ses vues du dehors, et son dedans. */
  function montrer({ dessins }: Morceau) {
    const dehors = [...VUES_DU_BATI].reverse().find((vue) => vue !== 'dedans' && dessins.has(vue));
    for (const [vue, dessin] of dessins) dessin.montrer(vue === dehors || vue === 'dedans');
    changer();
  }
  function prochain() {
    let choisi: { m: Morceau; vue: VueDuBati } | undefined, meilleur = Infinity;
    for (const m of morceaux) {
      const vue = m.occupe ? undefined : VUES_DU_BATI.find((v) => manque(m, v, abords[v].de + enPlus(v)));
      if (!vue) continue;
      const rang = loin(m) * abords[vue].attente;
      if (rang < meilleur) [choisi, meilleur] = [{ m, vue }, rang];
    }
    return choisi;
  }
  async function avancerLe(m: Morceau, vue: VueDuBati) {
    const dessin = await dessiner(m.rang, vue);
    if (arrete || loin(m) > abords[vue].a + enPlus(vue)) return dessin.oublier();
    m.dessins.set(vue, dessin);
    montrer(m);
  }
  function lancer() {
    while (!arrete && enCours < travaux) {
      const suivant = prochain();
      if (!suivant) return;
      const { m, vue } = suivant;
      enCours++;
      m.occupe = true;
      avancerLe(m, vue).catch((raison: unknown) => {
        // une panne ne se rejoue pas
        m.pannes.add(vue);
        if (arrete) return;
        if (attente && !m.dessins.size) attente.refuser(raison);
        else console.warn(`Un quartier reste sans sa vue « ${vue} ».`, raison);
      }).finally(() => {
        m.occupe = false;
        enCours--;
        if (arrete) return;
        verifier();
        lancer();
      });
    }
  }
  return {
    /** Quand la rue de l'œil est dessinée ; `avancer` reçoit la part faite. */
    ouvrir(avancer: (part: number) => void): Promise<void> {
      return new Promise((finir, refuser) => {
        attente = { avancer, finir, refuser };
        auPlus = Math.max(1, manquants());
        verifier();
        lancer();
      });
    },
    /** L'œil va en `vers` ; `dedansM`, comme `suivreLaPortee`. */
    suivre(vers: Point, dedansM = 0) {
      if (vers.x === oeil.x && vers.y === oeil.y && dedansM === coupe) return;
      [oeil, coupe] = [vers, dedansM];
      for (const m of morceaux) {
        const quittees = [...m.dessins].filter(([vue]) => loin(m) > abords[vue].a + enPlus(vue));
        for (const [vue, dessin] of quittees) { m.dessins.delete(vue); dessin.oublier(); }
        if (quittees.length) montrer(m);
      }
      lancer();
    },
    arreter() {
      arrete = true;
      for (const { dessins } of morceaux) for (const dessin of dessins.values()) dessin.oublier();
    },
  };
}
