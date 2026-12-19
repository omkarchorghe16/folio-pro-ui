import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { RegistrationRequest } from './auth.models';
import { RegistrationService } from './registration.service';

describe('RegistrationService', () => {
  let service: RegistrationService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    service = TestBed.inject(RegistrationService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('reads the lists of the form', () => {
    service.getOptions().subscribe();
    const request = http.expectOne('http://localhost:8083/api/v1/registration/options');
    expect(request.request.method).toBe('GET');
    request.flush({ professions: [], countries: [], sectors: [] });
  });

  it('posts the registration', () => {
    const body = { firstName: 'Asha', industryIds: [1] } as RegistrationRequest;
    service.registerAccount(body).subscribe();
    const request = http.expectOne('http://localhost:8083/api/v1/registration');
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toBe(body);
    request.flush({ id: 1 }, { status: 201, statusText: 'Created' });
  });
});
