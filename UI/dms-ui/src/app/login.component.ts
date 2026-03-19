import { Component } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { NgIf } from '@angular/common';
import { clearSession } from './auth-session';

@Component({
  standalone: true,
  imports: [FormsModule, NgIf],
  template: `
    <main class="auth-shell">
      <section class="brand-panel">
        <p class="eyebrow">Document Management Suite</p>
        <h1>Secure access to your workspace</h1>
        <p class="lead">Sign in to review documents, track approvals, and monitor team activity in one place.</p>

        <ul class="highlights">
          <li>Encrypted authentication flow</li>
          <li>Centralized document control</li>
          <li>Instant upload and audit tracking</li>
        </ul>
      </section>

      <section class="form-panel">
        <form class="login-card" #loginForm="ngForm" (ngSubmit)="login(loginForm.valid)">
          <h2>Sign in</h2>
          <p class="sub">Use your account to continue to the dashboard.</p>

          <label for="username">Username</label>
          <input
            id="username"
            type="text"
            name="username"
            [(ngModel)]="username"
            required
            minlength="3"
            [disabled]="loading"
            placeholder="Enter your username"
          />

          <label for="password">Password</label>
          <input
            id="password"
            type="password"
            name="password"
            [(ngModel)]="password"
            required
            minlength="4"
            [disabled]="loading"
            placeholder="Enter your password"
          />

          <p class="error" *ngIf="errorMessage">{{ errorMessage }}</p>

          <button type="submit" [disabled]="loading || !loginForm.valid">
            {{ loading ? 'Signing in...' : 'Sign in' }}
          </button>
        </form>
      </section>
    </main>
  `,
  styles: [
    `
      :host {
        --bg: linear-gradient(135deg, #fef6e4 0%, #f6f8ff 45%, #e9fbf7 100%);
        --card-bg: #ffffff;
        --text-dark: #1d2a3a;
        --text-muted: #5a6675;
        --accent: #0d8f72;
        --accent-hover: #0a6f59;
        --border: #dfe6f1;
        --error: #c93636;
        min-height: 100dvh;
        display: block;
      }

      .auth-shell {
        min-height: 100dvh;
        display: grid;
        grid-template-columns: minmax(280px, 1fr) minmax(320px, 460px);
        background: var(--bg);
      }

      .brand-panel {
        padding: 3rem 4.5rem;
        display: flex;
        flex-direction: column;
        justify-content: center;
      }

      .eyebrow {
        text-transform: uppercase;
        letter-spacing: 0.12rem;
        font-size: 0.78rem;
        font-weight: 700;
        color: #0e6776;
        margin: 0 0 0.9rem;
      }

      h1 {
        margin: 0;
        font-size: clamp(2rem, 4vw, 3.3rem);
        line-height: 1.08;
        color: var(--text-dark);
      }

      .lead {
        margin: 1rem 0 1.5rem;
        max-width: 38rem;
        color: var(--text-muted);
        font-size: 1.02rem;
      }

      .highlights {
        margin: 0;
        padding-left: 1.2rem;
        color: #2f3b49;
        display: grid;
        gap: 0.65rem;
      }

      .form-panel {
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 2rem;
      }

      .login-card {
        width: min(100%, 370px);
        background: var(--card-bg);
        border: 1px solid var(--border);
        border-radius: 1.1rem;
        box-shadow: 0 24px 60px -36px rgba(17, 29, 43, 0.45);
        padding: 2rem;
        display: grid;
        gap: 0.75rem;
      }

      .login-card h2 {
        margin: 0;
        font-size: 1.55rem;
        color: var(--text-dark);
      }

      .sub {
        margin: 0 0 0.4rem;
        color: var(--text-muted);
        font-size: 0.95rem;
      }

      label {
        margin-top: 0.35rem;
        font-size: 0.85rem;
        font-weight: 700;
        color: #455366;
      }

      input {
        border: 1px solid var(--border);
        border-radius: 0.75rem;
        height: 2.8rem;
        padding: 0 0.9rem;
        font-size: 0.95rem;
        transition: border-color 0.2s, box-shadow 0.2s;
      }

      input:focus {
        outline: none;
        border-color: #3f92ff;
        box-shadow: 0 0 0 3px rgba(63, 146, 255, 0.16);
      }

      .error {
        margin: 0.5rem 0 0;
        color: var(--error);
        font-size: 0.86rem;
      }

      button {
        margin-top: 0.55rem;
        border: 0;
        height: 2.8rem;
        border-radius: 0.75rem;
        background: var(--accent);
        color: #ffffff;
        font-size: 0.95rem;
        font-weight: 700;
        cursor: pointer;
        transition: background-color 0.2s, transform 0.2s;
      }

      button:enabled:hover {
        background: var(--accent-hover);
        transform: translateY(-1px);
      }

      button:disabled {
        opacity: 0.6;
        cursor: not-allowed;
      }

      @media (max-width: 900px) {
        .auth-shell {
          grid-template-columns: 1fr;
        }

        .brand-panel {
          padding: 2rem 1.4rem 0.8rem;
        }

        .form-panel {
          padding: 1.4rem;
        }

        .highlights {
          margin-bottom: 0;
        }
      }
    `
  ]
})
export class LoginComponent {
  username = '';
  password = '';
  loading = false;
  errorMessage = '';

  constructor(private http: HttpClient, private router: Router) {}

  login(isFormValid: boolean | null) {
    if (!isFormValid || this.loading) {
      return;
    }

    const cleanUsername = this.username.trim();

    if (!cleanUsername) {
      this.errorMessage = 'Username is required.';
      return;
    }

    this.loading = true;
    this.errorMessage = '';

    this.http
      .post<{ token?: string; username?: string; role?: string }>(
        `/auth/login?username=${encodeURIComponent(cleanUsername)}`,
        { password: this.password }
      )
      .subscribe({
        next: (res) => {
          if (!res?.token || !res?.role) {
            this.errorMessage = 'Login failed: invalid server response.';
            this.loading = false;
            return;
          }

          clearSession();
          localStorage.setItem('token', res.token);
          localStorage.setItem('username', res.username || cleanUsername);
          localStorage.setItem('role', res.role);
          this.router.navigate(['/dashboard']);
          this.loading = false;
        },
        error: () => {
          this.errorMessage = 'Unable to login. Check credentials or backend status.';
          this.loading = false;
        }
      });
  }
}
