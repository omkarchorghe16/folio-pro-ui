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
  /** True after an admin gave the person a temporary password: they must choose their own before anything else. */
  mustChangePassword?: boolean;
}

/** A sign in as the browser keeps it; expiresAt is a time in milliseconds. */
export interface AuthSession {
  accessToken: string;
  refreshToken: string | null;
  role: AuthRole;
  accountId: number | null;
  expiresAt: number;
  /** True until the person has replaced an admin's temporary password. */
  mustChangePassword?: boolean;
  /** True for a session a new tab took from a signed-in tab: it has no refresh token and asks that tab again when it runs out. */
  borrowed?: boolean;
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
  /** Optional: null when left empty. */
  dateOfBirth: string | null;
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
  /** A hidden field for robots: always empty when a person fills the form. */
  website?: string;
}

/** The saved account the service returns after a registration (no password), with the recovery code shown only now. */
export interface RegisteredAccount {
  id: number;
  firstName: string;
  lastName: string;
  email: string;
  recoveryCode: string;
}

/** One account in the admin's list of people: no income, address or targets. */
export interface AdminUserAccount {
  id: number;
  firstName: string;
  lastName: string;
  email: string;
  countryCode: string;
  status: string;
  createdAt: string;
  role: AuthRole;
  /** Too many wrong passwords or recovery codes lock the sign in for a while. */
  locked: boolean;
  /** False for an account made before recovery codes: the person cannot reset the password alone. */
  hasRecoveryCode: boolean;
  /** An admin's temporary password is still waiting to be replaced. */
  mustChangePassword: boolean;
}

export interface AdminUserPage {
  accounts: AdminUserAccount[];
  page: number;
  size: number;
  total: number;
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

/** What the admin list can change about an admin; all four are required. */
export interface AdminDetails {
  username: string;
  firstName: string;
  lastName: string;
  email: string;
}

export interface NewAdmin {
  username: string;
  /** Left out, the new admin gets an email with a link to choose their own. */
  password?: string;
  firstName: string;
  lastName: string;
  email: string;
}

/** The saved account as the profile page shows and edits it (everything except the password). */
export interface Account {
  id: number;
  firstName: string;
  lastName: string;
  email: string;
  dateOfBirth: string | null;
  age: number | null;
  hasRecoveryCode: boolean;
  mustChangePassword: boolean;
  countryCode: string;
  countryName: string;
  currencyCode: string;
  stateCode: string | null;
  stateName: string | null;
  city: string | null;
  address: string | null;
  profession: NamedOption | null;
  annualIncome: number | null;
  riskTolerance: number | null;
  riskCapacity: number | null;
  retirementTargetAmount: number | null;
  retirementTargetYear: number | null;
  currentYearTarget: number | null;
  investmentFocus: { industryId: number; industryName: string; sectorName: string }[];
  createdAt: string;
}

/** What a profile save sends: the whole form, without the email and password. */
export type ProfileUpdate = Omit<RegistrationRequest, 'email' | 'password'>;

export interface SignIn {
  id: string;
  accountId: number;
  createdAt: string;
  lastActiveAt: string;
  expiresAt: string;
  ipAddress: string | null;
  userAgent: string | null;
  current: boolean;
}

export type ActivityEventName =
  | 'LOGIN_SUCCESS'
  | 'LOGIN_FAILED'
  | 'LOGIN_BLOCKED'
  | 'LOGOUT'
  | 'SESSION_ENDED'
  | 'PASSWORD_CHANGED'
  | 'PASSWORD_CHANGE_FAILED'
  | 'PROFILE_UPDATED'
  | 'ACCOUNT_DELETED'
  | 'PASSWORD_RESET_REQUESTED'
  | 'PASSWORD_RESET'
  | 'PASSWORD_RESET_BY_ADMIN'
  | 'ACCOUNT_UNLOCKED'
  | 'RECOVERY_CODE_CREATED'
  | 'EMAIL_CHANGE_REQUESTED'
  | 'EMAIL_CHANGED';

export interface ActivityLine {
  id: number;
  accountId: number | null;
  sessionId: string | null;
  event: ActivityEventName;
  detail: string | null;
  ipAddress: string | null;
  userAgent: string | null;
  occurredAt: string;
}

export interface ActivityPage {
  activity: ActivityLine[];
  page: number;
  size: number;
  total: number;
}
