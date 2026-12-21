import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { accountsUrl } from './accounts-url';
import { RegisteredAccount, RegistrationOptions, RegistrationRequest } from './auth.models';

/** The registration form's lists and the registration itself (folio-accounts-api, no sign in needed). */
@Injectable({ providedIn: 'root' })
export class RegistrationService {
  private readonly http = inject(HttpClient);

  getOptions(): Observable<RegistrationOptions> {
    return this.http.get<RegistrationOptions>(accountsUrl('/api/v1/registration/options'));
  }

  /** Answers the saved account with `recoveryCode`, the only time it is shown. */
  registerAccount(request: RegistrationRequest): Observable<RegisteredAccount> {
    return this.http.post<RegisteredAccount>(accountsUrl('/api/v1/registration'), request);
  }
}
