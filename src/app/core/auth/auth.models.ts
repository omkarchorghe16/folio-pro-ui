/** Who is signed in. The admin has no account id and no refresh token. */
export type AuthRole = 'USER' | 'ADMIN';

/** The answer of folio-accounts-api to a sign in or a token refresh. */
export interface TokenResponse {
  accessToken: string;
  refreshToken: string | null;
  tokenType: string;
  expiresInSeconds: number;
  role: AuthRole;
  accountId: number | null;
}

/** A sign in as the browser keeps it; expiresAt is a time in milliseconds. */
export interface AuthSession {
  accessToken: string;
  refreshToken: string | null;
  role: AuthRole;
  accountId: number | null;
  expiresAt: number;
}

export interface NamedOption {
  id: number;
  name: string;
}

export interface StateOption {
  code: string;
  name: string;
}

export interface CountryOption {
  code: string;
  name: string;
  currencyCode: string;
  /** Empty for a country without a state list; then the state is left blank. */
  states: StateOption[];
}

export interface SectorOption {
  id: number;
  name: string;
  industries: NamedOption[];
}

/** The lists of the registration form (GET /api/v1/registration/options). */
export interface RegistrationOptions {
  professions: NamedOption[];
  countries: CountryOption[];
  sectors: SectorOption[];
}

/** What a new person tells us; optional values are null, not empty text. */
export interface RegistrationRequest {
  firstName: string;
  lastName: string;
  email: string;
  password: string;
  dateOfBirth: string;
  countryCode: string;
  stateCode: string | null;
  city: string | null;
  address: string | null;
  professionId: number | null;
  annualIncome: number | null;
  riskTolerance: number | null;
  riskCapacity: number | null;
  retirementTargetAmount: number | null;
  retirementTargetYear: number | null;
  currentYearTarget: number | null;
  industryIds: number[];
}

/** The saved account the service returns after a registration (no password). */
export interface RegisteredAccount {
  id: number;
  firstName: string;
  lastName: string;
  email: string;
}

/** An admin account as the admin list shows it. */
export interface AdminAccount {
  id: number;
  username: string;
  firstName: string;
  lastName: string;
  email: string;
  status: string;
  createdAt: string;
}

export interface NewAdmin {
  username: string;
  password: string;
  firstName: string;
  lastName: string;
  email: string;
}
