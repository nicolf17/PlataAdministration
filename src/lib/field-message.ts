type Field = {
  type: string;
  value: string;
  autocomplete: string;
  inputMode: string;
  minLength?: number;
  min?: string;
  max?: string;
  validity: Partial<ValidityState>;
  validationMessage: string;
};

/** Qué decir cuando un campo no pasa la validación del navegador. */
export function fieldMessage(field: Field): string {
  const { type, validity } = field;
  const isCode = field.autocomplete === "one-time-code";

  // Una fecha a medio escribir llega como valor inválido, no como vacío.
  if (validity.badInput) return type === "date" ? "Completa la fecha." : "Escribe un número válido.";
  if (validity.valueMissing) {
    if (type === "select-one") return "Elige una opción.";
    if (type === "checkbox") return "Marca esta casilla para continuar.";
    if (type === "date") return "Elige una fecha.";
    if (type === "email") return "Escribe tu correo.";
    if (field.autocomplete.endsWith("password")) return "Escribe la contraseña.";
    if (isCode) return "Escribe el código de 6 dígitos.";
    if (type === "text" && field.inputMode === "numeric") return "Escribe el monto.";
    return "Completa este campo.";
  }
  if (validity.typeMismatch && type === "email") {
    return "Revisa el correo: debe ser como nombre@correo.com.";
  }
  if (validity.tooShort) {
    return `Mínimo ${field.minLength} caracteres. Llevas ${field.value.length}.`;
  }
  if (validity.patternMismatch && isCode) return "El código solo lleva números.";
  if ((validity.rangeUnderflow || validity.rangeOverflow) && field.min && field.max) {
    return `Debe estar entre ${field.min} y ${field.max}.`;
  }
  if (validity.stepMismatch) return "Escribe un número entero.";
  return field.validationMessage;
}
