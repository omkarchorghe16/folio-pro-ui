import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { inject, provideZoneChangeDetection } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';
import { provideRouter, withNavigationErrorHandler, withPreloading } from '@angular/router';
import { AppComponent } from './app/app.component';
import { routes } from './app/app.routes';
import { authInterceptor } from './app/core/auth/auth.interceptor';
import { httpPolicyInterceptor } from './app/core/http/http-policy.interceptor';
import { NavigationStatus } from './app/core/navigation/navigation-status.service';
import { PagePreloading } from './app/core/navigation/page-preloading';

bootstrapApplication(AppComponent, {
  providers: [
    // Angular 21+ is zoneless by default. Components here update plain fields inside HTTP callbacks,
    // so zone-based change detection is needed for those updates to render without a user click.
    provideZoneChangeDetection({ eventCoalescing: true }),
    provideHttpClient(withInterceptors([authInterceptor, httpPolicyInterceptor])),
    provideRouter(
      routes,
      withPreloading(PagePreloading),
      withNavigationErrorHandler((error) => void inject(NavigationStatus).handleFailure(error)),
    ),
  ],
}).catch((err) => console.error(err));
