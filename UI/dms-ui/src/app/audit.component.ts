import { ChangeDetectorRef, Component, NgZone, OnInit } from '@angular/core';
import { NgFor, NgIf } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { clearSession } from './auth-session';
import { finalize, timeout } from 'rxjs';

interface AuditEntry {
  id: number;
  username: string;
  role: string;
  action: string;
  outcome: string;
  method: string;
  path: string;
  documentId: number | '';
  customerNumber: string;
  details: string;
  createdAt: string;
}

@Component({
  standalone: true,
  imports: [NgFor, NgIf],
  template: `
    <main class="audit-shell">
      <header class="topbar">
        <div>
          <p class="eyebrow">Admin</p>
          <h1>Audit trail</h1>
        </div>
        <div class="actions">
          <button type="button" (click)="goDashboard()">Dashboard</button>
          <button type="button" (click)="goDocuments()">Documents</button>
          <button type="button" (click)="logout()">Logout</button>
        </div>
      </header>

      <section class="panel">
        <div class="panel-head">
          <p class="sub">Recent role, upload, view, and access events</p>
          <button type="button" (click)="loadAudit()" [disabled]="loading">Refresh</button>
        </div>

        <p class="state" *ngIf="loading">Loading audit trail...</p>
        <p class="state error" *ngIf="!loading && errorMessage">{{ errorMessage }}</p>
        <p class="state" *ngIf="!loading && !errorMessage && entries.length === 0">No audit events available.</p>

        <div class="table-wrap" *ngIf="entries.length > 0">
          <table>
            <thead>
              <tr>
                <th>Time</th>
                <th>User</th>
                <th>Role</th>
                <th>Action</th>
                <th>Outcome</th>
                <th>Target</th>
                <th>Details</th>
              </tr>
            </thead>
            <tbody>
              <tr *ngFor="let entry of entries">
                <td>{{ formatDateTime(entry.createdAt) }}</td>
                <td>{{ entry.username }}</td>
                <td>{{ entry.role }}</td>
                <td>{{ entry.action }}</td>
                <td>
                  <span class="badge" [class.badge-denied]="entry.outcome !== 'SUCCESS'">{{ entry.outcome }}</span>
                </td>
                <td>
                  <div>{{ entry.method }} {{ entry.path }}</div>
                  <small *ngIf="entry.customerNumber">Customer: {{ entry.customerNumber }}</small>
                  <small *ngIf="entry.documentId">Document ID: {{ entry.documentId }}</small>
                </td>
                <td>{{ entry.details || '-' }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </main>
  `,
  styles: [
    `
      :host {
        display: block;
        min-height: 100dvh;
        --bg: linear-gradient(160deg, #f4f8ff 0%, #eef9f2 100%);
        --card: #ffffff;
        --line: #dbe5f2;
        --text: #142335;
        --muted: #5c6d80;
      }

      .audit-shell {
        min-height: 100dvh;
        background: var(--bg);
        padding: 1.2rem;
      }

      .topbar {
        max-width: 1280px;
        margin: 0 auto 1rem;
        display: flex;
        justify-content: space-between;
        gap: 1rem;
        align-items: center;
      }

      .eyebrow {
        margin: 0;
        text-transform: uppercase;
        letter-spacing: 0.08rem;
        color: #3d648f;
        font-size: 0.75rem;
        font-weight: 700;
      }

      h1 {
        margin: 0.2rem 0 0;
        color: var(--text);
      }

      .actions {
        display: flex;
        gap: 0.6rem;
      }

      .actions button,
      .panel-head button {
        border: 1px solid #c9d8ea;
        background: #fff;
        border-radius: 0.65rem;
        height: 2.4rem;
        padding: 0 0.95rem;
        font-weight: 700;
        color: #1d466d;
        cursor: pointer;
      }

      .panel {
        max-width: 1280px;
        margin: 0 auto;
        background: var(--card);
        border: 1px solid var(--line);
        border-radius: 1rem;
        padding: 1rem;
      }

      .panel-head {
        display: flex;
        justify-content: space-between;
        gap: 1rem;
        align-items: center;
        margin-bottom: 0.8rem;
      }

      .sub,
      .state {
        margin: 0;
        color: var(--muted);
      }

      .state.error {
        color: #ba2d2d;
      }

      .table-wrap {
        overflow: auto;
      }

      table {
        width: 100%;
        border-collapse: collapse;
      }

      th,
      td {
        border-top: 1px solid var(--line);
        padding: 0.8rem 0.6rem;
        text-align: left;
        vertical-align: top;
        color: var(--text);
        font-size: 0.9rem;
      }

      th {
        color: #36587b;
        font-size: 0.78rem;
        text-transform: uppercase;
        letter-spacing: 0.04rem;
      }

      td small {
        display: block;
        color: var(--muted);
        margin-top: 0.2rem;
      }

      .badge {
        display: inline-block;
        border-radius: 999px;
        padding: 0.18rem 0.55rem;
        background: #e8f7ef;
        color: #14693f;
        font-size: 0.78rem;
        font-weight: 700;
      }

      .badge-denied {
        background: #fdecec;
        color: #a32727;
      }

      @media (max-width: 820px) {
        .topbar,
        .panel-head {
          flex-direction: column;
          align-items: flex-start;
        }

        .actions {
          flex-wrap: wrap;
        }
      }
    `
  ]
})
export class AuditComponent implements OnInit {
  entries: AuditEntry[] = [];
  loading = false;
  errorMessage = '';

  constructor(
    private http: HttpClient,
    private router: Router,
    private zone: NgZone,
    private cdr: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    this.loadAudit();
  }

  loadAudit() {
    this.loading = true;
    this.errorMessage = '';

    this.http
      .get<AuditEntry[]>('/documents/audit?page=0&size=100')
      .pipe(
        timeout(15000),
        finalize(() => {
          this.zone.run(() => {
            this.loading = false;
            this.cdr.detectChanges();
          });
        })
      )
      .subscribe({
        next: (entries) => {
          this.zone.run(() => {
            this.entries = Array.isArray(entries) ? entries : [];
            this.errorMessage = '';
            this.cdr.detectChanges();
          });
        },
        error: (err) => {
          this.zone.run(() => {
            const status = err?.status;
            this.entries = [];
            this.errorMessage = status === 403
              ? 'Admin access is required to view the audit trail.'
              : status === 401
                ? 'Your session is no longer valid. Please sign in again.'
                : 'Unable to load the audit trail.';
            this.cdr.detectChanges();
          });
        }
      });
  }

  formatDateTime(raw: string): string {
    const date = new Date(raw);
    return Number.isNaN(date.getTime()) ? raw : date.toLocaleString();
  }

  goDashboard() {
    void this.router.navigate(['/dashboard']);
  }

  goDocuments() {
    void this.router.navigate(['/documents']);
  }

  logout() {
    clearSession();
    void this.router.navigate(['/']);
  }
}
