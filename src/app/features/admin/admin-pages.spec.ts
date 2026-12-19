import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { Type } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AdminActivityPageComponent } from './admin-activity-page.component';
import { AdminAccessPageComponent } from './admin-access-page.component';
import { AdminAdminsPageComponent } from './admin-admins-page.component';
import { AdminSitePageComponent } from './admin-site-page.component';
import { AdminLogsPageComponent } from './admin-logs-page.component';
import { AdminComponent } from './admin.component';

describe('Admin sub pages', () => {
  function render<T>(component: Type<T>): HTMLElement {
    TestBed.configureTestingModule({
      imports: [component],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
    const fixture = TestBed.createComponent(component);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  it('the Admin accounts page lists the admins and has the Add an admin button and a link back', () => {
    const page = render(AdminAdminsPageComponent);
    expect(page.querySelector('h1')!.textContent).toBe('Admin accounts');
    expect(page.querySelector('button.add-admin-button')).not.toBeNull();
    expect(page.querySelector('a.back-link')!.getAttribute('href')).toBe('/admin');
  });

  it('the Sign-in activity page shows the activity and has a link back', () => {
    const page = render(AdminActivityPageComponent);
    expect(page.querySelector('h1')!.textContent).toBe('Sign-in activity');
    expect(page.textContent).toContain('Active sign-ins');
    expect(page.querySelector('a.back-link')!.getAttribute('href')).toBe('/admin');
  });

  it('the Logs page holds the log dashboard links and has a link back', () => {
    const page = render(AdminLogsPageComponent);
    expect(page.querySelector('h1')!.textContent).toBe('Logs and monitoring');
    expect(page.querySelector('.log-search')).not.toBeNull();
    expect(page.querySelector('a.back-link')!.getAttribute('href')).toBe('/admin');
  });

  it('the Page access page shows the matrix and has a link back', () => {
    const page = render(AdminAccessPageComponent);
    expect(page.querySelector('h1')!.textContent).toBe('Page access by role');
    expect(page.querySelector('app-admin-access table')).not.toBeNull();
    expect(page.querySelector('a.back-link')!.getAttribute('href')).toBe('/admin');
  });

  it('the Website details page has the form and a link back', () => {
    const page = render(AdminSitePageComponent);
    expect(page.querySelector('h1')!.textContent).toBe('Website details');
    expect(page.querySelectorAll('form.site-form input, form.site-form textarea').length).toBe(8);
    expect(page.querySelector('a.back-link')!.getAttribute('href')).toBe('/admin');
  });

  it('the Admin page links to the sub pages instead of holding them', () => {
    const page = render(AdminComponent);
    const hrefs = [...page.querySelectorAll('a.page-link')].map((link) => link.getAttribute('href'));
    expect(hrefs).toEqual(['/admin/admins', '/admin/activity', '/admin/logs', '/admin/access', '/admin/site']);
    expect(page.querySelector('section[aria-labelledby="group-logs"]')).toBeNull();
    expect(page.querySelector('app-admin-access')).toBeNull();
    expect(page.querySelector('form.add-admin')).toBeNull();
    expect(page.querySelector('app-admin-activity')).toBeNull();
  });
});
