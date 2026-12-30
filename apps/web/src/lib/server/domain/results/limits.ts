// Bornes de la saisie d'un résultat, appliquées par les schémas (`web/schemas/results.ts`). Les
// plafonds n'arrêtent que les fautes de frappe.

/** Une année mal tapée (« 0202 ») ferait commencer le graphique au Moyen Âge. */
export const RESULT_DATE_MIN = '2000-01-01';

/** Nombre de séries d'un résultat. */
export const SETS_MAX = 20;

/** Valeur d'une série, en secondes ou en répétitions. 0 : série tentée et ratée. */
export const SET_VALUE_MIN = 0;
export const SET_VALUE_MAX = 3600;

/** Objectif du jour, par série. */
export const TARGET_MIN = 1;
export const TARGET_MAX = SET_VALUE_MAX;
