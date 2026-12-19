import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { Type } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AdminActivityPageComponent } from './admin-activity-page.component';
import { AdminAdminsPageComponent } from './admin-admins-page.component';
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

  it('the Admin accounts page lists the admins and has the add form and a link back', () => {
    const page = render(AdminAdminsPageComponent);
    expect(page.querySelector('h1')!.textContent).toBe('Admin accounts');
    expect(page.querySelector('form.add-admin')).not.toBeNull();
    expect(page.querySelector('a.back-link')!.getAttribute('href')).toBe('/admin');
  });

  it('the Sign-in activity page shows the activity and has a link back', () => {
    const page = render(AdminActivityPageComponent);
    expect(page.querySelector('h1')!.textContent).toBe('Sign-in activity');
    expect(page.textContent).toContain('Active sign-ins');
    expect(page.querySelector('a.back-link')!.getAttribute('href')).toBe('/admin');
  });

  it('the Admin page links to both pages instead of holding them', () => {
    const page = render(AdminComponent);
    const hrefs = [...page.querySelectorAll('a.page-link')].map((link) => link.getAttribute('href'));
    expect(hrefs).toEqual(['/admin/admins', '/admin/activity']);
    expect(page.querySelector('form.add-admin')).toBeNull();
    expect(page.querySelector('app-admin-activity')).toBeNull();
  });
});
