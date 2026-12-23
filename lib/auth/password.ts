/**
 * Robustesse indicative d'un mot de passe (0 à 4), pour la jauge du formulaire.
 * Volontairement simple et transparent : longueur + variété des caractères, pénalité sur les motifs évidents.
 */
export type PasswordStrength = 0 | 1 | 2 | 3 | 4;

const COMMON = /^(?:password|motdepasse|azerty|qwerty|123456|orizon|admin|welcome|bienvenue)/i;

export function passwordStrength(password: string): PasswordStrength {
  if (!password) return 0;
  let score = 0;
  if (password.length >= 8) score++;
  if (password.length >= 12) score++;
  const classes = [/[a-z]/, /[A-Z]/, /\d/, /[^A-Za-z0-9]/].filter((re) => re.test(password)).length;
  if (classes >= 2) score++;
  if (classes >= 3 && password.length >= 10) score++;
  if (COMMON.test(password) || /^(.)\1+$/.test(password)) score = Math.min(score, 1);
  if (password.length < 8) score = Math.min(score, 1);
  return Math.min(4, score) as PasswordStrength;
}

export const STRENGTH_LABELS: Record<PasswordStrength, string> = {
  0: "",
  1: "Faible",
  2: "Moyen",
  3: "Bon",
  4: "Excellent",
};
