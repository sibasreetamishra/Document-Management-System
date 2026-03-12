import { Component } from '@angular/core';
import { Router, RouterOutlet } from '@angular/router';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet],
  template: `<router-outlet />`,
  styles: [
    `
      :host {
        display: block;
        min-height: 100dvh;
        font-family: 'Manrope', 'Trebuchet MS', 'Verdana', sans-serif;
        color: #1f1f22;
      }
    `
  ]
})
export class AppComponent {
  constructor(private router: Router) {
    this.logoutOnRefresh();
    window.addEventListener('beforeunload', this.markRefresh);
  }

  private markRefresh = () => {
    sessionStorage.setItem('dms_refresh_marker', '1');
  };

  private logoutOnRefresh() {
    const refreshMarked = sessionStorage.getItem('dms_refresh_marker') === '1';
    sessionStorage.removeItem('dms_refresh_marker');

    if (!refreshMarked || !localStorage.getItem('token')) {
      return;
    }

    localStorage.removeItem('token');
    localStorage.removeItem('username');
    void this.router.navigateByUrl('/');
  }
}
