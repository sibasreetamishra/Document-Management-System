import { ChangeDetectorRef, Component, NgZone, OnDestroy, OnInit } from '@angular/core';
import { NgFor, NgIf } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { clearSession, hasAnyRole } from './auth-session';

interface DocumentListItem {
  documentId: number;
  customerNumber: string;
  documentName: string;
  uploadedAt: string;
  uploadDate: string;
  fileName: string;
  originalFileName: string;
  pnNumber: string;
  mimeType: string;
  compressionType: string;
  encryptionAlgorithm: string;
}

interface DateGroup {
  date: string;
  documents: DocumentListItem[];
}

interface CustomerGroup {
  customerNumber: string;
  dates: DateGroup[];
}

@Component({
  standalone: true,
  imports: [NgFor, NgIf, FormsModule],
  template: `
    <main class="docs-shell">
      <header class="topbar">
        <div>
          <p class="eyebrow">Document Browser</p>
          <h1>Uploaded documents</h1>
        </div>
        <div class="top-actions">
          <button type="button" class="back-btn" (click)="goDashboard()">Dashboard</button>
          <button type="button" class="back-btn" *ngIf="isAdmin" (click)="goAudit()">Audit Trail</button>
          <button type="button" class="logout-btn" (click)="logout()">Logout</button>
        </div>
      </header>

      <section class="docs-layout">
        <article class="list-card">
          <h2>Customer folders</h2>

          <section class="filters">
            <input type="text" placeholder="Search customer number" [(ngModel)]="customerFilter" (ngModelChange)="applyFilters()" />
            <input type="date" [(ngModel)]="dateFilter" (ngModelChange)="applyFilters()" />
            <input type="text" placeholder="Search file/document name" [(ngModel)]="fileFilter" (ngModelChange)="applyFilters()" />
            <button type="button" class="clear-btn" (click)="clearFilters()">Clear</button>
          </section>

          <div class="pager" *ngIf="!loading && totalPages > 1">
            <button type="button" (click)="prevPage()" [disabled]="currentPage === 1">Prev</button>
            <span>Page {{ currentPage }} of {{ totalPages }}</span>
            <button type="button" (click)="nextPage()" [disabled]="currentPage === totalPages">Next</button>
          </div>

          <p class="hint" *ngIf="!loading && groupedDocuments.length === 0 && !errorMessage">No uploaded documents available.</p>
          <p class="hint" *ngIf="loading">Loading documents...</p>
          <p class="preview-error" *ngIf="!loading && errorMessage">{{ errorMessage }}</p>

          <div class="customer-block" *ngFor="let customer of groupedDocuments">
            <h3>{{ customer.customerNumber }}</h3>

            <section class="date-block" *ngFor="let dateGroup of customer.dates">
              <h4>{{ dateGroup.date }}</h4>

              <button
                type="button"
                class="doc-link"
                *ngFor="let doc of dateGroup.documents"
                [class.active]="selectedDocument?.documentId === doc.documentId"
                (click)="openPreview(doc)"
              >
                <span class="doc-name">{{ doc.documentName }}</span>
                <span class="doc-meta">{{ doc.originalFileName || doc.fileName }}</span>
                <span class="doc-meta">IM: {{ doc.pnNumber }}</span>
                <span class="doc-meta">{{ formatDateTime(doc.uploadedAt) }}</span>
              </button>
            </section>
          </div>
        </article>

        <article class="preview-card">
          <h2>Preview</h2>

          <div class="preview-empty" *ngIf="!selectedDocument && !previewError">
            Select a document to preview it here.
          </div>

          <p class="preview-error" *ngIf="previewError">{{ previewError }}</p>

          <iframe
            *ngIf="selectedDocument && previewType === 'pdf' && previewFrameUrl"
            [src]="previewFrameUrl"
            title="PDF preview"
            (load)="onPreviewLoaded()"
          ></iframe>

          <img
            *ngIf="selectedDocument && previewType === 'image' && previewImageUrl"
            [src]="previewImageUrl"
            alt="Document preview"
            (load)="onPreviewLoaded()"
            (error)="onPreviewFailed()"
          />

          <section class="tiff-pane" *ngIf="selectedDocument && previewType === 'tiff' && !previewError">
            <div class="tiff-nav" *ngIf="tiffPages.length > 1">
              <button type="button" (click)="prevTiffPage()" [disabled]="tiffPageIndex === 0">Prev</button>
              <span>Page {{ tiffPageIndex + 1 }} / {{ tiffPages.length }}</span>
              <button type="button" (click)="nextTiffPage()" [disabled]="tiffPageIndex === tiffPages.length - 1">Next</button>
            </div>

            <img *ngIf="currentTiffPageUrl" [src]="currentTiffPageUrl" alt="TIFF page preview" />
          </section>

          <div class="preview-empty" *ngIf="selectedDocument && previewType === 'other' && !previewError">
            Preview is supported for PDF, image, and TIFF files.
          </div>
        </article>
      </section>
    </main>
  `,
  styles: [
    `
      :host {
        --bg: linear-gradient(160deg, #f7f7ef 0%, #e9f4ff 55%, #ebfbf4 100%);
        --panel: #ffffff;
        --line: #d5e1f0;
        --text: #132238;
        --muted: #51657c;
        display: block;
        min-height: 100dvh;
      }

      .docs-shell {
        min-height: 100dvh;
        background: var(--bg);
        padding: 1.2rem;
      }

      .topbar {
        max-width: 1300px;
        margin: 0 auto 1rem;
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 1rem;
      }

      .eyebrow {
        margin: 0;
        text-transform: uppercase;
        letter-spacing: 0.08rem;
        color: #40658e;
        font-size: 0.75rem;
        font-weight: 700;
      }

      h1 {
        margin: 0.2rem 0 0;
        color: var(--text);
        font-size: 1.9rem;
      }

      .top-actions {
        display: flex;
        gap: 0.6rem;
      }

      .back-btn,
      .logout-btn {
        border: 1px solid #c5d5ea;
        background: #ffffff;
        border-radius: 0.62rem;
        color: #1b456e;
        font-weight: 700;
        height: 2.4rem;
        padding: 0 0.9rem;
        cursor: pointer;
      }

      .docs-layout {
        max-width: 1300px;
        margin: 0 auto;
        display: grid;
        grid-template-columns: minmax(340px, 480px) minmax(420px, 1fr);
        gap: 1rem;
      }

      .list-card,
      .preview-card {
        background: var(--panel);
        border: 1px solid var(--line);
        border-radius: 1rem;
        padding: 1rem;
      }

      h2 {
        margin: 0;
        color: var(--text);
      }

      .filters {
        margin-top: 0.8rem;
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 0.5rem;
      }

      .filters input,
      .clear-btn {
        border: 1px solid var(--line);
        border-radius: 0.6rem;
        height: 2.2rem;
        padding: 0 0.65rem;
      }

      .clear-btn {
        background: #ffffff;
        cursor: pointer;
        font-weight: 600;
      }

      .pager {
        margin-top: 0.7rem;
        display: flex;
        align-items: center;
        gap: 0.7rem;
      }

      .pager button,
      .tiff-nav button {
        border: 1px solid var(--line);
        background: #ffffff;
        border-radius: 0.5rem;
        height: 2rem;
        padding: 0 0.7rem;
        cursor: pointer;
      }

      .pager button:disabled,
      .tiff-nav button:disabled {
        opacity: 0.55;
        cursor: not-allowed;
      }

      .hint {
        color: var(--muted);
        margin: 0.8rem 0 0;
      }

      .customer-block {
        margin-top: 1rem;
        border-top: 1px dashed var(--line);
        padding-top: 0.85rem;
      }

      .customer-block h3 {
        margin: 0;
        color: #114571;
        font-size: 1.03rem;
      }

      .date-block {
        margin-top: 0.8rem;
      }

      .date-block h4 {
        margin: 0 0 0.4rem;
        color: var(--muted);
        font-size: 0.82rem;
      }

      .doc-link {
        width: 100%;
        border: 1px solid var(--line);
        border-radius: 0.7rem;
        background: #f8fbff;
        text-align: left;
        padding: 0.65rem;
        margin-bottom: 0.5rem;
        cursor: pointer;
        display: grid;
        gap: 0.15rem;
      }

      .doc-link.active {
        border-color: #73a7dc;
        background: #eaf4ff;
      }

      .doc-name {
        color: var(--text);
        font-weight: 700;
      }

      .doc-meta {
        color: var(--muted);
        font-size: 0.8rem;
      }

      .preview-card iframe,
      .preview-card img {
        width: 100%;
        height: 72dvh;
        border: 1px solid var(--line);
        border-radius: 0.7rem;
        object-fit: contain;
        background: #f5f8fc;
      }

      .tiff-pane {
        display: grid;
        gap: 0.6rem;
      }

      .tiff-nav {
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 0.7rem;
        color: var(--muted);
      }

      .preview-empty {
        border: 1px dashed var(--line);
        border-radius: 0.7rem;
        min-height: 220px;
        display: grid;
        place-items: center;
        color: var(--muted);
      }

      .preview-error {
        color: #bf2f2f;
      }

      @media (max-width: 980px) {
        .docs-layout {
          grid-template-columns: 1fr;
        }

        .preview-card iframe,
        .preview-card img {
          height: 420px;
        }
      }
    `
  ]
})
export class DocumentsComponent implements OnInit, OnDestroy {
  isAdmin = hasAnyRole(['ADMIN']);
  loading = false;
  errorMessage = '';
  allDocuments: DocumentListItem[] = [];
  filteredDocuments: DocumentListItem[] = [];
  groupedDocuments: CustomerGroup[] = [];

  customerFilter = '';
  dateFilter = '';
  fileFilter = '';

  currentPage = 1;
  pageSize = 10;
  totalPages = 1;

  selectedDocument: DocumentListItem | null = null;
  previewType: 'pdf' | 'image' | 'tiff' | 'other' | null = null;
  previewUrl: string | null = null;
  previewImageUrl: string | null = null;
  previewFrameUrl: SafeResourceUrl | null = null;
  previewError = '';
  tiffPages: string[] = [];
  tiffPageIndex = 0;

  constructor(
    private http: HttpClient,
    private router: Router,
    private zone: NgZone,
    private cdr: ChangeDetectorRef,
    private sanitizer: DomSanitizer
  ) {}

  ngOnInit(): void {
    this.fetchDocuments();
  }

  ngOnDestroy(): void {
    this.revokePreviewUrl();
  }

  get currentTiffPageUrl(): string | null {
    return this.tiffPages[this.tiffPageIndex] ?? null;
  }

  fetchDocuments() {
    this.loading = true;
    this.errorMessage = '';
    this.cdr.detectChanges();

    this.http.get<DocumentListItem[]>('/documents/list').subscribe({
      next: (items) => {
        this.zone.run(() => {
          try {
            this.allDocuments = Array.isArray(items) ? items : [];
            this.applyFilters();
          } catch (error) {
            console.error('Failed to process documents list.', error);
            this.resetDocumentState();
            this.errorMessage = 'Documents loaded, but the screen could not render them.';
          } finally {
            this.loading = false;
            this.cdr.detectChanges();
          }
        });
      },
      error: (error) => {
        this.zone.run(() => {
          console.error('Failed to load documents.', error);
          this.resetDocumentState();
          this.loading = false;
          this.errorMessage = 'Failed to load uploaded documents.';
          this.cdr.detectChanges();
        });
      }
    });
  }

  applyFilters() {
    const customer = this.customerFilter.trim().toLowerCase();
    const date = this.dateFilter.trim();
    const file = this.fileFilter.trim().toLowerCase();

    this.filteredDocuments = this.allDocuments.filter((doc) => {
      const customerOk = !customer || (doc.customerNumber || '').toLowerCase().includes(customer);
      const dateOk = !date || (doc.uploadDate || '') === date;
      const fileOk =
        !file ||
        (doc.fileName || '').toLowerCase().includes(file) ||
        (doc.documentName || '').toLowerCase().includes(file) ||
        (doc.pnNumber || '').toLowerCase().includes(file);

      return customerOk && dateOk && fileOk;
    });

    this.currentPage = 1;
    this.applyPagination();
  }

  clearFilters() {
    this.customerFilter = '';
    this.dateFilter = '';
    this.fileFilter = '';
    this.applyFilters();
  }

  nextPage() {
    if (this.currentPage < this.totalPages) {
      this.currentPage += 1;
      this.applyPagination();
    }
  }

  prevPage() {
    if (this.currentPage > 1) {
      this.currentPage -= 1;
      this.applyPagination();
    }
  }

  nextTiffPage() {
    if (this.tiffPageIndex < this.tiffPages.length - 1) {
      this.tiffPageIndex += 1;
    }
  }

  prevTiffPage() {
    if (this.tiffPageIndex > 0) {
      this.tiffPageIndex -= 1;
    }
  }

  private applyPagination() {
    const totalItems = this.filteredDocuments.length;
    this.totalPages = Math.max(1, Math.ceil(totalItems / this.pageSize));

    if (this.currentPage > this.totalPages) {
      this.currentPage = this.totalPages;
    }

    const start = (this.currentPage - 1) * this.pageSize;
    const paged = this.filteredDocuments.slice(start, start + this.pageSize);
    this.groupedDocuments = this.groupByCustomerAndDate(paged);

    if (this.selectedDocument && !paged.some((doc) => doc.documentId === this.selectedDocument?.documentId)) {
      this.selectedDocument = null;
      this.previewType = null;
      this.previewError = '';
      this.revokePreviewUrl();
    }
  }

  openPreview(doc: DocumentListItem) {
    this.selectedDocument = doc;
    this.previewError = '';
    this.previewType = null;
    this.previewImageUrl = null;
    this.previewFrameUrl = null;
    this.tiffPages = [];
    this.tiffPageIndex = 0;

    this.revokePreviewUrl();

    if (this.isTiffDocument(doc)) {
      this.previewType = 'tiff';
      this.http.get<{ pages?: string[] }>('/documents/preview/tiff/' + doc.documentId + '?maxPages=10').subscribe({
        next: (response) => {
          const pages = (response?.pages ?? []).filter((page) => typeof page === 'string' && page.startsWith('data:image/png;base64,'));
          if (pages.length > 0) {
            this.tiffPages = pages;
            this.tiffPageIndex = 0;
            this.previewError = '';
          } else {
            this.previewType = 'other';
            this.previewError = 'TIFF preview is not available for this document.';
          }
          this.cdr.detectChanges();
        },
        error: () => {
          this.previewType = 'other';
          this.previewError = 'TIFF preview could not be generated.';
          this.cdr.detectChanges();
        }
      });
      return;
    }

    this.http.get('/documents/content/' + doc.documentId, { responseType: 'blob', observe: 'response' }).subscribe({
      next: (res) => {
        const blob = res.body;
        if (!blob || blob.size === 0) {
          this.previewType = 'other';
          this.previewError = 'Unable to load preview for this document.';
          this.cdr.detectChanges();
          return;
        }

        const contentType = (res.headers.get('Content-Type') || blob.type || '').toLowerCase();
        this.previewUrl = URL.createObjectURL(blob);

        if (contentType.includes('pdf')) {
          this.previewType = 'pdf';
          this.previewFrameUrl = this.sanitizer.bypassSecurityTrustResourceUrl(this.previewUrl);
          this.cdr.detectChanges();
          return;
        }

        if (contentType.startsWith('image/')) {
          this.previewType = 'image';
          this.previewImageUrl = this.previewUrl;
          this.cdr.detectChanges();
          return;
        }

        this.previewType = 'other';
        this.cdr.detectChanges();
      },
      error: () => {
        this.previewType = 'other';
        this.previewError = 'Failed to load document preview.';
        this.cdr.detectChanges();
      }
    });
  }

  onPreviewLoaded() {
    this.previewError = '';
    this.cdr.detectChanges();
  }

  onPreviewFailed() {
    this.previewType = 'other';
    this.previewError = 'Preview could not be rendered in the browser.';
    this.previewImageUrl = null;
    this.previewFrameUrl = null;
    this.cdr.detectChanges();
  }

  formatDateTime(raw: string): string {
    const date = new Date(raw);
    if (Number.isNaN(date.getTime())) {
      return raw;
    }

    return date.toLocaleString();
  }

  goDashboard() {
    void this.router.navigate(['/dashboard']);
  }

  goAudit() {
    void this.router.navigate(['/audit']);
  }

  logout() {
    clearSession();
    void this.router.navigate(['/']);
  }

  private isTiffDocument(doc: DocumentListItem): boolean {
    const mimeType = (doc.mimeType || '').toLowerCase();
    const fileName = (doc.originalFileName || doc.fileName || '').toLowerCase();
    return mimeType.includes('tiff') || fileName.endsWith('.tif') || fileName.endsWith('.tiff');
  }

  private groupByCustomerAndDate(items: DocumentListItem[]): CustomerGroup[] {
    const byCustomer = new Map<string, Map<string, DocumentListItem[]>>();

    for (const item of items) {
      const customer = (item.customerNumber || 'UNKNOWN_CUSTOMER').trim() || 'UNKNOWN_CUSTOMER';
      const date = (item.uploadDate || 'Unknown').trim() || 'Unknown';

      if (!byCustomer.has(customer)) {
        byCustomer.set(customer, new Map<string, DocumentListItem[]>());
      }

      const byDate = byCustomer.get(customer)!;
      if (!byDate.has(date)) {
        byDate.set(date, []);
      }

      byDate.get(date)!.push(item);
    }

    const customers: CustomerGroup[] = [];

    for (const [customerNumber, dateMap] of byCustomer.entries()) {
      const dates: DateGroup[] = [];
      for (const [date, docs] of dateMap.entries()) {
        docs.sort((a, b) => new Date(b.uploadedAt).getTime() - new Date(a.uploadedAt).getTime());
        dates.push({ date, documents: docs });
      }

      dates.sort((a, b) => b.date.localeCompare(a.date));
      customers.push({ customerNumber, dates });
    }

    customers.sort((a, b) => a.customerNumber.localeCompare(b.customerNumber));
    return customers;
  }

  private revokePreviewUrl() {
    if (this.previewUrl) {
      URL.revokeObjectURL(this.previewUrl);
      this.previewUrl = null;
    }

    this.previewImageUrl = null;
    this.previewFrameUrl = null;
  }

  private resetDocumentState() {
    this.allDocuments = [];
    this.filteredDocuments = [];
    this.groupedDocuments = [];
    this.totalPages = 1;
    this.currentPage = 1;
  }
}
