type Portee = { cle: { champ: string; id: string; racine?: string } };
type Modele = { groupesDePieces?: { pieces: string[]; obligatoire?: boolean }[]; formesDeTete?: string[] };

export const POSTURES_DEBOUT = { detendue: 'Détendue', attentive: 'Attentive' } as const;
export type PostureDebout = keyof typeof POSTURES_DEBOUT;
export const POSTURE_PAR_DEFAUT: PostureDebout = 'detendue';

export function estPostureDebout(valeur: unknown): valeur is PostureDebout {
  return typeof valeur === 'string' && Object.prototype.hasOwnProperty.call(POSTURES_DEBOUT, valeur);
}

export function dansLeGroupe({ cle }: Portee, pieces: readonly string[]) {
  return cle.champ === 'piece' && (pieces.includes(cle.id) || (cle.racine !== undefined && pieces.includes(cle.racine)));
}

export function incompatibiliteDuModele(id: string, modele: Modele, portees: readonly Portee[], formesDeTete?: object) {
  for (const groupe of modele.groupesDePieces ?? []) {
    const nombre = portees.filter((p) => dansLeGroupe(p, groupe.pieces)).length;
    if (nombre > 1 || (groupe.obligatoire && !nombre)) {
      const regle = groupe.obligatoire ? 'exactement une pièce' : 'au plus une pièce';
      return 'Garde-robe invalide pour ' + id + ' : ' + regle + ' parmi ' + groupe.pieces.join(', ');
    }
  }
  for (const nom of Object.keys(formesDeTete ?? {})) {
    if (!modele.formesDeTete?.includes(nom)) return 'Forme de tête indisponible pour ' + id + ' : ' + nom;
  }
}
