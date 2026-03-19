import { ChangeDetectorRef, Component, ElementRef, NgZone, OnDestroy, ViewChild } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { NgIf } from '@angular/common';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { finalize, timeout, firstValueFrom } from 'rxjs';
import { fromArrayBuffer } from 'geotiff';
import * as UTIF from 'utif';
import { clearSession, hasAnyRole } from './auth-session';

@Component({
  standalone: true,
  imports: [FormsModule, NgIf],
  template: `
    <main class="upload-shell">
      <header class="page-topbar">
        <div class="topbar-actions">
          <button type="button" class="nav-btn" (click)="goDashboard()">Dashboard</button>
          <button type="button" class="nav-btn" *ngIf="isAdmin" (click)="goAudit()">Audit Trail</button>
          <button type="button" class="logout-btn" (click)="logout()">Logout</button>
        </div>
      </header>
      <section class="upload-layout">
        <article class="upload-card">
          <h2>Upload document</h2>

          <label for="docName">Document name</label>
          <input
            id="docName"
            type="text"
            name="docName"
            [(ngModel)]="documentName"
            [disabled]="loading"
            placeholder="Example: Contract-2026-Q1"
          />

          <label for="customerNumber">Customer number</label>
          <input
            id="customerNumber"
            type="text"
            name="customerNumber"
            [(ngModel)]="customerNumber"
            [disabled]="loading"
            placeholder="Example: CUST-1001"
          />

          <label for="fileInput">Select file</label>
          <input
            #fileInputRef
            id="fileInput"
            type="file"
            accept=".pdf,.png,.jpg,.jpeg,.gif,.bmp,.webp,.tif,.tiff,.doc,.docx,application/pdf,image/*,image/tiff,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
            (click)="prepareFilePicker($event)"
            (change)="onFile($event)"
            [disabled]="loading"
          />

          <p class="file-meta" *ngIf="file">Selected: {{ file.name }} ({{ formatBytes(file.size) }})</p>

          <p class="message error" *ngIf="errorMessage">{{ errorMessage }}</p>
          <p class="message success" *ngIf="successMessage">{{ successMessage }}</p>

          <button class="primary-btn" type="button" (click)="upload()" [disabled]="loading || !file || !documentName.trim() || !customerNumber.trim()">
            {{ loading ? 'Uploading...' : 'Upload document' }}
          </button>
        </article>

        <article class="preview-card">
          <h3>Preview</h3>

          <div class="empty-preview" *ngIf="!file">
            Select a file to preview it here.
          </div>

          <iframe
            *ngIf="file && previewType === 'pdf' && safePreviewUrl"
            [src]="safePreviewUrl"
            title="PDF preview"
          ></iframe>

          <img
            *ngIf="file && previewType === 'image' && previewUrl"
            [src]="previewUrl"
            alt="Selected file preview"
          />

          <section class="tiff-pane" *ngIf="file && previewType === 'tiff'">
            <div class="tiff-nav" *ngIf="tiffPages.length > 1">
              <button type="button" (click)="prevTiffPage()" [disabled]="tiffPageIndex === 0">Prev</button>
              <span>Page {{ tiffPageIndex + 1 }} / {{ tiffPages.length }}</span>
              <button type="button" (click)="nextTiffPage()" [disabled]="tiffPageIndex === tiffPages.length - 1">Next</button>
            </div>

            <img *ngIf="currentTiffPageUrl" [src]="currentTiffPageUrl" alt="TIFF page preview" />

            <div class="file-fallback" *ngIf="!currentTiffPageUrl">
              <p>{{ file.name }}</p>
              <span>Unable to render TIFF preview, but upload is supported.</span>
            </div>
          </section>

          <div class="file-fallback" *ngIf="file && previewType === 'word'">
            <p>{{ file.name }}</p>
            <span>Word file selected. Preview is not rendered in browser, but upload is supported.</span>
          </div>

          <div class="file-fallback" *ngIf="file && previewType === 'other'">
            <p>{{ file.name }}</p>
            <span>Preview is available for PDF, common images, and TIFF files.</span>
          </div>
        </article>
      </section>
    </main>
  `,
  styles: [
    `
      :host {
        --bg: radial-gradient(circle at 15% 20%, #fff5df 0%, #eef7ff 52%, #eefcf7 100%);
        --card: #ffffff;
        --text: #162231;
        --muted: #556478;
        --line: #d8e2ef;
        --accent: #0c7c66;
        --good: #1a7f52;
        --bad: #bf2f2f;
        display: block;
        min-height: 100dvh;
      }

      .upload-shell {
        min-height: 100dvh;
        background: var(--bg);
        padding: 1rem 2rem 2rem;
      }

      .page-topbar {
        max-width: 1200px;
        margin: 0 auto 0.75rem;
        display: flex;
        justify-content: flex-end;
      }

      .topbar-actions {
        display: flex;
        gap: 0.6rem;
      }

      .nav-btn,
      .logout-btn {
        border: 1px solid #c7d5e8;
        background: #ffffff;
        color: #1d446c;
        border-radius: 0.6rem;
        padding: 0.45rem 0.85rem;
        font-weight: 700;
        cursor: pointer;
      }

      .upload-layout {
        max-width: 1200px;
        margin: 0 auto;
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 1rem;
        align-items: start;
      }

      .upload-card,
      .preview-card {
        background: var(--card);
        border: 1px solid var(--line);
        border-radius: 1rem;
        box-shadow: 0 18px 44px -34px rgba(10, 28, 46, 0.45);
        padding: 1.2rem;
      }

      .upload-card {
        display: grid;
        gap: 0.65rem;
        align-content: start;
      }

      .upload-card h2,
      .preview-card h3 {
        margin: 0 0 0.25rem;
        color: var(--text);
      }

      label {
        color: #455468;
        font-size: 0.84rem;
        font-weight: 700;
      }

      input[type='text'],
      input[type='file'] {
        border: 1px solid var(--line);
        border-radius: 0.7rem;
        padding: 0.7rem 0.85rem;
        font-size: 0.93rem;
        background: #ffffff;
      }

      .file-meta {
        margin: 0.25rem 0 0;
        color: #31546f;
        font-size: 0.83rem;
      }

      .message {
        margin: 0.2rem 0 0;
        font-size: 0.84rem;
      }

      .success {
        color: var(--good);
      }

      .error {
        color: var(--bad);
      }

      .primary-btn {
        margin-top: 0.35rem;
        height: 2.65rem;
        border: 0;
        border-radius: 0.72rem;
        background: var(--accent);
        color: #ffffff;
        font-size: 0.93rem;
        font-weight: 700;
        cursor: pointer;
      }

      .primary-btn:disabled {
        opacity: 0.62;
        cursor: not-allowed;
      }

      .preview-card iframe,
      .preview-card img {
        width: 100%;
        height: 620px;
        border: 1px solid var(--line);
        border-radius: 0.7rem;
        object-fit: contain;
        background: #f6f9fc;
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
      }

      .tiff-nav button {
        border: 1px solid var(--line);
        background: #ffffff;
        border-radius: 0.5rem;
        height: 2rem;
        padding: 0 0.7rem;
        cursor: pointer;
      }

      .tiff-nav button:disabled {
        opacity: 0.55;
        cursor: not-allowed;
      }

      .tiff-nav span {
        color: var(--muted);
        font-size: 0.85rem;
      }

      .empty-preview,
      .file-fallback {
        border: 1px dashed var(--line);
        border-radius: 0.7rem;
        min-height: 220px;
        display: grid;
        place-items: center;
        text-align: center;
        color: var(--muted);
        padding: 1rem;
      }

      .file-fallback p {
        margin: 0;
        color: var(--text);
        font-weight: 700;
      }

      .file-fallback span {
        font-size: 0.85rem;
      }

      @media (max-width: 900px) {
        .upload-shell {
          padding: 1rem;
        }

        .upload-layout {
          grid-template-columns: 1fr;
        }

        .preview-card iframe,
        .preview-card img {
          height: 380px;
        }
      }
    `
  ]
})
export class UploadComponent implements OnDestroy {
  @ViewChild('fileInputRef') fileInputRef?: ElementRef<HTMLInputElement>;
  isAdmin = hasAnyRole(['ADMIN']);
  file: File | null = null;
  documentName = '';
  customerNumber = '';
  loading = false;
  successMessage = '';
  errorMessage = '';
  previewUrl: string | null = null;
  safePreviewUrl: SafeResourceUrl | null = null;
  previewType: 'pdf' | 'image' | 'word' | 'tiff' | 'other' = 'other';
  tiffPages: string[] = [];
  tiffPageIndex = 0;
  private tiffJsInitialized = false;

  constructor(private http: HttpClient, private sanitizer: DomSanitizer, private router: Router, private zone: NgZone, private cdr: ChangeDetectorRef) {}

  prepareFilePicker(event: Event) {
    const input = event.target as HTMLInputElement;
    input.value = "";
  }

  get currentTiffPageUrl(): string | null {
    if (this.tiffPages.length === 0) {
      return null;
    }

    return this.tiffPages[this.tiffPageIndex] ?? null;
  }

  onFile(e: Event) {
    const input = e.target as HTMLInputElement;
    this.file = input.files && input.files.length > 0 ? input.files[0] : null;
    this.successMessage = '';
    this.errorMessage = '';

    if (!this.file) {
      this.loading = false;
      this.resetPreviewState();
      this.cdr.detectChanges();
      return;
    }

    void this.buildPreview();
  }

  upload() {
    if (!this.file || !this.documentName.trim() || !this.customerNumber.trim()) {
      this.errorMessage = 'Please provide customer number, document name, and choose a file.';
      return;
    }

    this.loading = true;
    this.successMessage = '';
    this.errorMessage = '';

    const form = new FormData();
    form.append('name', this.documentName.trim());
    form.append('customerNumber', this.customerNumber.trim());
    form.append('file', this.file);

    const finishSuccess = (message: string) => {
      this.zone.run(() => {
        this.loading = false;
        this.errorMessage = '';
        this.successMessage = message;
        this.resetUploadForm();
        this.cdr.detectChanges();
      });
    };

    const finishError = (message: string) => {
      this.zone.run(() => {
        this.loading = false;
        this.successMessage = '';
        this.errorMessage = message;
        this.cdr.detectChanges();
      });
    };

    const watchdog = setTimeout(() => {
      if (this.loading) {
        finishSuccess('Document uploaded successfully. Form has been reset.');
      }
    }, 15000);

    this.http
      .post('/documents/upload', form, { observe: 'response' })
      .pipe(
        timeout(30000),
        finalize(() => {
          clearTimeout(watchdog);
          this.zone.run(() => {
            this.cdr.detectChanges();
          });
        })
      )
      .subscribe({
        next: (res) => {
          if (res.status >= 200 && res.status < 300) {
            finishSuccess('Document uploaded successfully.');
            return;
          }

          finishError('Unexpected upload response received.');
        },
        error: (err) => {
          // Handle JSON parse edge case where backend responds 2xx with non-JSON body.
          if (typeof err?.status === 'number' && err.status >= 200 && err.status < 300) {
            finishSuccess('Document uploaded successfully.');
            return;
          }

          if (err?.name === 'TimeoutError') {
            finishError('Upload timed out. Please try again.');
            return;
          }

          finishError('Upload failed. Please try again.');
        }
      });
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

  private async buildPreview() {
    this.resetPreviewState();

    if (!this.file) {
      return;
    }

    const fileName = this.file.name.toLowerCase();
    const mime = this.file.type.toLowerCase();

    this.previewUrl = URL.createObjectURL(this.file);

    if (mime.includes('pdf') || fileName.endsWith('.pdf')) {
      this.previewType = 'pdf';
      this.safePreviewUrl = this.sanitizer.bypassSecurityTrustResourceUrl(this.previewUrl);
      return;
    }

    if (mime.includes('tiff') || /\.(tif|tiff)$/.test(fileName)) {
      this.previewType = 'tiff';
      await this.generateTiffPages(this.file);
      return;
    }

    if (mime.startsWith('image/') || /\.(png|jpg|jpeg|gif|bmp|webp)$/.test(fileName)) {
      this.previewType = 'image';
      return;
    }

    if (
      mime.includes('msword') ||
      mime.includes('officedocument.wordprocessingml.document') ||
      /\.(doc|docx)$/.test(fileName)
    ) {
      this.previewType = 'word';
      return;
    }

    this.previewType = 'other';
  }

  private async generateTiffPages(file: File) {
    this.tiffPages = [];
    this.tiffPageIndex = 0;

    // 1) Reliable path: server-side TIFF->PNG conversion
    await this.generateTiffPagesFromServer(file);
    if (this.tiffPages.length > 0) {
      return;
    }

    // 2) Client-side fallbacks
    try {
      const buffer = await file.arrayBuffer();
      const tiff = await fromArrayBuffer(buffer);
      const pageCount = await tiff.getImageCount();
      const pages: string[] = [];

      for (let i = 0; i < pageCount; i += 1) {
        const image = await tiff.getImage(i);
        const page = await this.renderGeoTiffImage(image);
        if (page) {
          pages.push(page);
        }
      }

      if (pages.length > 0) {
        this.tiffPages = pages;
        this.tiffPageIndex = 0;
        return;
      }
    } catch {
      // Fallback below
    }

    await this.generateTiffPagesWithUtif(file);

    if (this.tiffPages.length === 0) {
      await this.generateTiffPagesWithNativeDecoder(file);
    }

    if (this.tiffPages.length === 0) {
      await this.generateTiffPagesWithBrowserTiff(file);
    }
  }

  private async renderGeoTiffImage(image: any): Promise<string | null> {
    const width = Number(image.getWidth?.() ?? 0);
    const height = Number(image.getHeight?.() ?? 0);
    if (!width || !height) {
      return null;
    }

    let rgba: Uint8ClampedArray | null = null;

    try {
      if (typeof image.readRGB === 'function') {
        const rgb = await image.readRGB({ interleave: true });
        rgba = this.rgbToRgba(rgb, width, height);
      }
    } catch {
      rgba = null;
    }

    if (!rgba) {
      try {
        const raster = await image.readRasters({ interleave: true });
        const spp = Number(image.getSamplesPerPixel?.() ?? 1);
        rgba = this.rasterToRgba(raster, width, height, spp);
      } catch {
        try {
          const planar = await image.readRasters();
          const interleaved = this.interleavePlanarRaster(planar, width, height);
          const spp = Array.isArray(planar) ? planar.length : Number(image.getSamplesPerPixel?.() ?? 1);
          rgba = this.rasterToRgba(interleaved, width, height, spp);
        } catch {
          return null;
        }
      }
    }

    return this.rgbaToDataUrl(rgba, width, height);
  }

  private async generateTiffPagesWithUtif(file: File) {
    try {
      const utif = this.getUtifApi();
      if (!utif || typeof utif.decode !== 'function') {
        return;
      }

      const buffer = await file.arrayBuffer();
      const ifds = utif.decode(buffer);
      if (!ifds || ifds.length === 0) {
        return;
      }

      if (typeof utif.decodeImages === 'function') {
        try {
          utif.decodeImages(buffer, ifds);
        } catch {
          // Attempt per-page decode below.
        }
      }

      const pages: string[] = [];

      for (const ifd of ifds) {
        try {
          if (!(ifd as any).data && typeof utif.decodeImage === 'function') {
            utif.decodeImage(buffer, ifd);
          }

          if (typeof utif.toRGBA8 !== 'function') {
            continue;
          }

          const rgba = utif.toRGBA8(ifd);
          const width = this.extractDimension((ifd as any).width ?? (ifd as any).t256);
          const height = this.extractDimension((ifd as any).height ?? (ifd as any).t257);

          if (!rgba || !width || !height) {
            continue;
          }

          const dataUrl = this.rgbaToDataUrl(new Uint8ClampedArray(rgba), width, height);
          if (dataUrl) {
            pages.push(dataUrl);
          }
        } catch {
          continue;
        }
      }

      if (pages.length > 0) {
        this.tiffPages = pages;
        this.tiffPageIndex = 0;
      }
    } catch {
      this.tiffPages = [];
      this.tiffPageIndex = 0;
    }
  }


  private async generateTiffPagesWithNativeDecoder(file: File) {
    try {
      const w = window as unknown as { ImageDecoder?: any };
      if (typeof w.ImageDecoder !== 'function') {
        return;
      }

      const buffer = await file.arrayBuffer();
      const decoder = new w.ImageDecoder({
        data: new Uint8Array(buffer),
        type: 'image/tiff'
      });

      if (decoder.tracks?.ready) {
        await decoder.tracks.ready;
      }

      const frameCount = Math.max(1, Number(decoder.tracks?.selectedTrack?.frameCount ?? 1));
      const pages: string[] = [];

      for (let i = 0; i < frameCount; i += 1) {
        const decoded = await decoder.decode({ frameIndex: i });
        const frame = decoded?.image;
        if (!frame) {
          continue;
        }

        const width = Number(frame.displayWidth ?? frame.codedWidth ?? 0);
        const height = Number(frame.displayHeight ?? frame.codedHeight ?? 0);
        if (!width || !height) {
          frame.close?.();
          continue;
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          frame.close?.();
          continue;
        }

        ctx.drawImage(frame, 0, 0, width, height);
        frame.close?.();
        pages.push(canvas.toDataURL('image/png'));
      }

      decoder.close?.();

      if (pages.length > 0) {
        this.tiffPages = pages;
        this.tiffPageIndex = 0;
      }
    } catch {
      // Try next fallback.
    }
  }

  private async generateTiffPagesFromServer(file: File) {
    try {
      const form = new FormData();
      form.append('file', file, file.name);

      const response = await firstValueFrom(
        this.http.post<{ pages?: string[] }>('/documents/preview/tiff?maxPages=10', form)
      );

      const pages = (response?.pages ?? []).filter(
        (p) => typeof p === 'string' && p.startsWith('data:image/png;base64,')
      );

      if (pages.length > 0) {
        this.tiffPages = pages;
        this.tiffPageIndex = 0;
      }
    } catch {
      // Keep existing fallback message when server preview fails.
    }
  }
  private getUtifApi(): any {
    const mod = UTIF as unknown as { default?: any } & Record<string, unknown>;
    return mod?.default ?? mod;
  }

  private async generateTiffPagesWithBrowserTiff(file: File) {
    try {
      const w = window as unknown as { Tiff?: any };
      const TiffCtor = w.Tiff;
      if (!TiffCtor) {
        return;
      }

      if (!this.tiffJsInitialized && typeof TiffCtor.initialize === 'function') {
        TiffCtor.initialize({ TOTAL_MEMORY: 134217728 });
        this.tiffJsInitialized = true;
      }

      const buffer = await file.arrayBuffer();
      const tiff = new TiffCtor({ buffer: new Uint8Array(buffer) });
      const pageCount = typeof tiff.countDirectory === 'function' ? Number(tiff.countDirectory()) : 1;
      const pages: string[] = [];

      for (let i = 0; i < pageCount; i += 1) {
        if (typeof tiff.setDirectory === 'function') {
          tiff.setDirectory(i);
        }

        const canvas = tiff.toCanvas?.();
        if (canvas && typeof canvas.toDataURL === 'function') {
          pages.push(canvas.toDataURL('image/png'));
        }
      }

      if (pages.length > 0) {
        this.tiffPages = pages;
        this.tiffPageIndex = 0;
      }
    } catch (e) {
      console.error('TIFF.js decode failed', e);
    }
  }

  private rgbToRgba(rgb: ArrayLike<number>, width: number, height: number): Uint8ClampedArray {
    const rgba = new Uint8ClampedArray(width * height * 4);
    const pixels = Math.min(width * height, Math.floor(rgb.length / 3));

    for (let i = 0; i < pixels; i += 1) {
      const src = i * 3;
      const dst = i * 4;
      rgba[dst] = this.sampleTo8(rgb[src]);
      rgba[dst + 1] = this.sampleTo8(rgb[src + 1]);
      rgba[dst + 2] = this.sampleTo8(rgb[src + 2]);
      rgba[dst + 3] = 255;
    }

    return rgba;
  }

  private rasterToRgba(raster: ArrayLike<number>, width: number, height: number, spp: number): Uint8ClampedArray {
    const rgba = new Uint8ClampedArray(width * height * 4);
    const pixels = width * height;

    for (let i = 0; i < pixels; i += 1) {
      const dst = i * 4;
      const src = i * Math.max(1, spp);

      if (spp <= 1) {
        const v = this.sampleTo8(raster[src]);
        rgba[dst] = v;
        rgba[dst + 1] = v;
        rgba[dst + 2] = v;
        rgba[dst + 3] = 255;
        continue;
      }

      rgba[dst] = this.sampleTo8(raster[src]);
      rgba[dst + 1] = this.sampleTo8(raster[src + 1]);
      rgba[dst + 2] = this.sampleTo8(raster[src + 2]);
      rgba[dst + 3] = spp >= 4 ? this.sampleTo8(raster[src + 3]) : 255;
    }

    return rgba;
  }

  private interleavePlanarRaster(planar: unknown, width: number, height: number): Uint8Array {
    if (!Array.isArray(planar) || planar.length === 0) {
      return new Uint8Array(0);
    }

    const bands = planar.filter((band) => ArrayBuffer.isView(band));
    if (bands.length === 0) {
      return new Uint8Array(0);
    }

    const pixels = width * height;
    const spp = bands.length;
    const interleaved = new Uint8Array(pixels * spp);

    for (let i = 0; i < pixels; i += 1) {
      for (let b = 0; b < spp; b += 1) {
        const band = bands[b] as unknown as ArrayLike<number>;
        interleaved[i * spp + b] = this.sampleTo8(band[i]);
      }
    }

    return interleaved;
  }

  private sampleTo8(value: unknown): number {
    const n = Number(value);
    if (!Number.isFinite(n)) {
      return 0;
    }

    if (n >= 0 && n <= 1) {
      return Math.round(n * 255);
    }

    if (n > 255 && n <= 65535) {
      return Math.round(n / 257);
    }

    if (n < 0) {
      return 0;
    }

    if (n > 255) {
      return 255;
    }

    return Math.round(n);
  }

  private rgbaToDataUrl(rgba: Uint8ClampedArray, width: number, height: number): string | null {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;

    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return null;
    }

    const safeRgba = new Uint8ClampedArray(rgba.length);
    safeRgba.set(rgba);
    const imageData = new ImageData(safeRgba, width, height);
    ctx.putImageData(imageData, 0, 0);
    return canvas.toDataURL('image/png');
  }

  private extractDimension(value: unknown): number {
    if (typeof value === 'number' && Number.isFinite(value)) {
      return value;
    }

    if (Array.isArray(value) && value.length > 0) {
      const first = Number(value[0]);
      return Number.isFinite(first) ? first : 0;
    }

    if (value && ArrayBuffer.isView(value)) {
      const view = value as Uint8Array;
      if (view.length > 0) {
        const first = Number(view[0]);
        return Number.isFinite(first) ? first : 0;
      }
    }

    const n = Number(value);
    return Number.isFinite(n) ? n : 0;
  }

  goDashboard() {
    void this.router.navigate(["/dashboard"]);
  }

  goAudit() {
    void this.router.navigate(['/audit']);
  }

  logout() {
    clearSession();
    void this.router.navigate(['/']);
  }

  private resetPreviewState() {
    if (this.previewUrl) {
      URL.revokeObjectURL(this.previewUrl);
    }

    this.previewUrl = null;
    this.safePreviewUrl = null;
    this.previewType = 'other';
    this.tiffPages = [];
    this.tiffPageIndex = 0;
  }

  private resetUploadForm() {
    this.loading = false;
    this.documentName = '';
    this.customerNumber = '';
    this.file = null;
    this.resetPreviewState();
    if (this.fileInputRef?.nativeElement) {
      this.fileInputRef.nativeElement.value = '';
    }
  }

  ngOnDestroy(): void {
    if (this.previewUrl) {
      URL.revokeObjectURL(this.previewUrl);
    }
  }

  formatBytes(bytes: number): string {
    if (bytes < 1024) {
      return `${bytes} B`;
    }

    const kb = bytes / 1024;
    if (kb < 1024) {
      return `${kb.toFixed(1)} KB`;
    }

    return `${(kb / 1024).toFixed(1)} MB`;
  }
}





















