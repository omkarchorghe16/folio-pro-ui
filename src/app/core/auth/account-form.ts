import { AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';

/** Field rules and messages shared by the registration form and the profile form (same rules as folio-accounts-api). */
export const MINIMUM_AGE = 18;
const MAXIMUM_AGE = 120;
export const NAME_PATTERN = /^\p{L}[\p{L} '.-]*$/u;
export const PASSWORD_PATTERN = /^(?=.*\p{L})(?=.*\d).+$/u;

/** The text for a field's first error, by Angular error key. */
export const FORM_MESSAGES: Record<string, string> = {
  required: 'This is required',
  email: 'Enter a valid email address',
  minlength: 'Use at least 8 characters',
  maxlength: 'This is too long',
  pattern: 'Check the characters you used',
  mismatch: 'The passwords do not match',
  underAge: `You must be at least ${MINIMUM_AGE} years old`,
  badDate: 'Enter a valid date of birth',
  min: 'This cannot be negative',
};

/** A date of birth (yyyy-mm-dd) that makes the person 18 to 120 years old today. */
export const dateOfBirthValidator: ValidatorFn = (control: AbstractControl): ValidationErrors | null => {
  const value = control.value as string | null;
  if (!value) {
    return null;
  }
  const born = new Date(`${value}T00:00:00`);
  const today = new Date();
  if (Number.isNaN(born.getTime()) || born > today) {
    return { badDate: true };
  }
  let age = today.getFullYear() - born.getFullYear();
  const hadBirthday = today.getMonth() > born.getMonth()
    || (today.getMonth() === born.getMonth() && today.getDate() >= born.getDate());
  age -= hadBirthday ? 0 : 1;
  if (age < MINIMUM_AGE) {
    return { underAge: true };
  }
  return age > MAXIMUM_AGE ? { badDate: true } : null;
};
