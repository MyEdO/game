/** Règle du scan des libellés HORS champ `label` (#142 LOT 7) : `label-literal` = égalité entre une
 *  valeur de champ (ou son alias) et un littéral de libellé ; `label-switch` = même aiguillage en
 *  `switch` ; `label-record` = table indexée par des libellés. */
export type LabelLiteralRule = 'label-literal' | 'label-switch' | 'label-record';

export interface LabelLiteralFinding {
  line: number;
  detail: string;
  rule: LabelLiteralRule;
}
export function isLabelLiteral(text: string): boolean;
export function scanLabelLiteralCompare(relPath: string, contenu: string): LabelLiteralFinding[];
/** Finding « retour d'APPEL comparé à un littéral FR » (#1694 B3). */
export interface LabelCallLiteralFinding {
  line: number;
  detail: string;
  rule: 'label-call-literal';
}
export function scanCallResultLiteralCompare(relPath: string, contenu: string): LabelCallLiteralFinding[];
