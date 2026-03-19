import { Component } from '@angular/core';
import { NgFor, NgIf } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { clearSession, getStoredRole, hasAnyRole, UserRole } from './auth-session';

@Component({
  standalone: true,
  imports: [RouterLink, NgFor, NgIf],
  template: `
    <main class="dashboard-shell">
      <header class="topbar">
        <div>
          <p class="label">DMS Dashboard</p>
          <h1>Welcome back, {{ username }}</h1>
        </div>
        <button type="button" (click)="logout()">Logout</button>
      </header>

      <section class="stats-grid">
        <article class="stat-card" *ngFor="let stat of stats">
          <p class="kpi-label">{{ stat.label }}</p>
          <p class="kpi-value">{{ stat.value }}</p>
          <p class="kpi-note">{{ stat.note }}</p>
        </article>
      </section>

      <section class="workspace-grid">
        <article class="panel quick-actions">
          <h2>Quick actions</h2>
          <a *ngIf="canUpload" routerLink="/upload" class="primary-link">Upload new document</a>
          <a routerLink="/documents" class="ghost-link">View uploaded documents</a>
          <a *ngIf="isAdmin" routerLink="/audit" class="ghost-link">View audit trail</a>
          <a href="#" class="ghost-link">Create approval request</a>
        </article>

        <article class="panel activity">
          <h2>Recent activity</h2>
          <ul>
            <li *ngFor="let item of activity">
              <p>{{ item.title }}</p>
              <span>{{ item.time }}</span>
            </li>
          </ul>
        </article>
      </section>
    </main>
  `,
  styles: [
    `
      :host {
        --bg: linear-gradient(160deg, #f4f6fb 0%, #ecf8f2 100%);
        --panel: #ffffff;
        --text-main: #162231;
        --text-soft: #5b6878;
        --border: #dde5f2;
        --accent: #006fba;
        --accent-soft: #ebf5ff;
        display: block;
        min-height: 100dvh;
      }

      .dashboard-shell {
        min-height: 100dvh;
        padding: 2rem;
        background: var(--bg);
      }

      .topbar {
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 1rem;
        margin-bottom: 1.4rem;
      }

      .label {
        margin: 0;
        letter-spacing: 0.09rem;
        text-transform: uppercase;
        color: #37618b;
        font-size: 0.76rem;
        font-weight: 700;
      }

      h1 {
        margin: 0.2rem 0 0;
        color: var(--text-main);
        font-size: clamp(1.5rem, 2.5vw, 2.2rem);
      }

      .topbar button {
        border: 1px solid #c5d7ef;
        background: #ffffff;
        color: #214b75;
        border-radius: 0.72rem;
        height: 2.45rem;
        padding: 0 1rem;
        font-weight: 700;
        cursor: pointer;
      }

      .stats-grid {
        display: grid;
        grid-template-columns: repeat(4, minmax(160px, 1fr));
        gap: 0.9rem;
        margin-bottom: 1.2rem;
      }

      .stat-card {
        background: var(--panel);
        border: 1px solid var(--border);
        border-radius: 0.95rem;
        padding: 1rem;
        box-shadow: 0 10px 28px -25px rgba(14, 35, 57, 0.5);
      }

      .kpi-label {
        margin: 0;
        font-size: 0.8rem;
        color: var(--text-soft);
      }

      .kpi-value {
        margin: 0.45rem 0 0.2rem;
        font-size: 1.6rem;
        font-weight: 800;
        color: var(--text-main);
      }

      .kpi-note {
        margin: 0;
        color: #3f7c5d;
        font-size: 0.8rem;
      }

      .workspace-grid {
        display: grid;
        grid-template-columns: minmax(250px, 1fr) minmax(300px, 1.5fr);
        gap: 1rem;
      }

      .panel {
        background: var(--panel);
        border: 1px solid var(--border);
        border-radius: 0.95rem;
        padding: 1.1rem;
      }

      .panel h2 {
        margin: 0 0 0.9rem;
        font-size: 1.15rem;
        color: var(--text-main);
      }

      .quick-actions {
        display: grid;
        align-content: start;
        gap: 0.65rem;
      }

      .primary-link,
      .ghost-link {
        text-decoration: none;
        font-weight: 600;
        border-radius: 0.65rem;
        padding: 0.7rem 0.8rem;
      }

      .primary-link {
        color: #084a79;
        background: var(--accent-soft);
      }

      .ghost-link {
        color: #2c435d;
        background: #f5f8fc;
      }

      .activity ul {
        margin: 0;
        padding: 0;
        list-style: none;
        display: grid;
        gap: 0.65rem;
      }

      .activity li {
        display: flex;
        justify-content: space-between;
        gap: 0.8rem;
        align-items: baseline;
        border-bottom: 1px dashed #d5e0ef;
        padding-bottom: 0.55rem;
      }

      .activity li:last-child {
        border-bottom: 0;
        padding-bottom: 0;
      }

      .activity p {
        margin: 0;
        color: var(--text-main);
        font-size: 0.92rem;
      }

      .activity span {
        color: var(--text-soft);
        font-size: 0.82rem;
        white-space: nowrap;
      }

      @media (max-width: 960px) {
        .dashboard-shell {
          padding: 1rem;
        }

        .stats-grid {
          grid-template-columns: repeat(2, minmax(150px, 1fr));
        }

        .workspace-grid {
          grid-template-columns: 1fr;
        }
      }

      @media (max-width: 560px) {
        .topbar {
          flex-direction: column;
          align-items: flex-start;
        }

        .stats-grid {
          grid-template-columns: 1fr;
        }
      }
    `
  ]
})
export class DashboardComponent {
  username = localStorage.getItem('username') || 'User';
  role: UserRole | null = getStoredRole();
  canUpload = hasAnyRole(['ADMIN', 'EDITOR']);
  isAdmin = hasAnyRole(['ADMIN']);

  stats = [
    { label: 'Total documents', value: '1,284', note: '+18 this week' },
    { label: 'Pending approvals', value: '27', note: '+4 since yesterday' },
    { label: 'Completed reviews', value: '96%', note: 'Stable completion rate' },
    { label: 'Storage used', value: '74 GB', note: '12 GB remaining' }
  ];

  activity = [
    { title: 'Q1-Finance.pdf uploaded by Ops Team', time: '10 mins ago' },
    { title: 'Vendor Agreement approved by Legal', time: '35 mins ago' },
    { title: 'Compliance report sent for review', time: '1 hour ago' },
    { title: 'Archive cleanup completed successfully', time: 'Today, 09:15' }
  ];

  constructor(private router: Router) {}

  logout() {
    clearSession();
    this.router.navigate(['/']);
  }
}

