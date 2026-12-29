/**
 * Le fil d'une page tient sa donnée sans ses longs textes, ses dessins ni le corps de sa campagne, que `complements.mjs` a sortis du paquet : chacun
 * se lit à sa place comme s'il y était. Le complément se télécharge en fond une fois la page montée ; une lecture qui le
 * devance le demande sur-le-champ, le noyau restant synchrone. #7810
 */

/** Le texte de l'`url`, lu avant de rendre la main ; sous Node, où une recette importe la page construite, au disque. */
function lireSurLeChamp(url: string): string {
  if (typeof XMLHttpRequest === 'undefined') return process.getBuiltinModule('node:fs').readFileSync(new URL(url), 'utf8');
  const demande = new XMLHttpRequest();
  demande.open('GET', url, false);
  demande.send();
  if (demande.status !== 200) throw new Error(`Complément de la donnée introuvable (${demande.status}) : ${url}`);
  return demande.responseText;
}

/** Le téléchargement de fond, un complément à la fois : la lecture qui en devance un ne partage pas la ligne avec tous. */
let file: Promise<void> | undefined;

/** Rend `donnee`, chaque `marque` lue au complément `url`, une liste de valeurs dans l'ordre des marques : celles d'un objet, puis celles
 *  de ses enfants. */
export function completer<T extends object>(donnee: T, marque: string, url: string): T {
  let texte: string | undefined;
  let valeurs: readonly unknown[] | undefined;
  const valeur = (rang: number): unknown => {
    valeurs ??= JSON.parse(texte ?? lireSurLeChamp(url)) as unknown[];
    texte = undefined;
    return valeurs[rang];
  };
  /** Télécharge le complément en fond ; un échec le laisse à la lecture qui le demande. */
  const devancer = async () => {
    const lu = valeurs ? undefined : await fetch(url).then((r) => (r.ok ? r.text() : undefined), () => undefined);
    if (!valeurs) texte = lu;
  };
  // Un fil de fond ne télécharge que ce qu'il lit, et la page, qu'après son premier écran, monté d'un bloc à son évaluation.
  if (typeof document !== 'undefined') file = (file ?? new Promise<void>((montee) => { setTimeout(montee); })).then(devancer);
  let rang = 0;
  // La place posée est celle du porteur lu, une copie qui en a reporté l'accesseur (`remplacerLesChamps`) comprise.
  const poserLaPlace = (porteur: object, cle: string) => {
    const place = rang++;
    const poser = (sur: object, value: unknown) => Object.defineProperty(sur, cle, { value, writable: true, enumerable: true, configurable: true });
    Object.defineProperty(porteur, cle, {
      enumerable: true, configurable: true,
      set(value: unknown) { poser(this, value); },
      get() {
        const lue = valeur(place);
        poser(this, lue);
        return lue;
      },
    });
  };
  const visiter = (o: object) => {
    const enfants: object[] = [];
    for (const [cle, v] of Object.entries(o)) {
      if (v === marque) poserLaPlace(o, cle);
      else if (v && typeof v === 'object') enfants.push(v as object);
    }
    enfants.forEach(visiter);
  };
  visiter(donnee);
  return donnee;
}
