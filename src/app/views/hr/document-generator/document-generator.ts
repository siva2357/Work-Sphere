import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';
import { finalize } from 'rxjs';
import {
  DocumentGeneratorService,
  GenerateDocumentPayload,
  GeneratedDocumentRecord,
  WorkSphereDocumentTemplate,
} from '../../../core/services/document-generator.service';
import {
  CompanyDirectoryService,
  DirectoryEmployeeRecord,
} from '../../../core/services/company-directory.service';
import { AuthService } from '../../../core/services/auth.service';
import { StatCards, StatMetric } from '../../../library/shared/components/stat-cards/stat-cards';
import {
  Badge,
  BadgeVariant,
  Button,
  InputDropdownOption,
  InputField,
  Toaster,
  ToasterService,
} from '../../../library/UI/components';

@Component({
  selector: 'app-document-generator',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    StatCards,
    Button,
    InputField,
    Badge,
    Toaster,
  ],
  templateUrl: './document-generator.html',
  styleUrl: './document-generator.css',
})
export class DocumentGenerator implements OnInit {
  private readonly docService = inject(DocumentGeneratorService);
  private readonly directoryService = inject(CompanyDirectoryService);
  private readonly authService = inject(AuthService);
  private readonly sanitizer = inject(DomSanitizer);
  private readonly toaster = inject(ToasterService);

  templates: WorkSphereDocumentTemplate[] = [];
  employees: DirectoryEmployeeRecord[] = [];
  issuedDocuments: GeneratedDocumentRecord[] = [];

  templateOptions: InputDropdownOption[] = [];
  employeeOptions: InputDropdownOption[] = [];
  readonly currencyOptions: InputDropdownOption[] = [
    { label: 'INR (₹)', value: 'INR' },
    { label: 'USD ($)', value: 'USD' },
    { label: 'EUR (€)', value: 'EUR' },
    { label: 'GBP (£)', value: 'GBP' },
  ];

  // Form Model
  selectedCode = 'WS-OL';
  selectedEmployeeCode = '';
  recipientName = '';
  recipientEmail = '';
  recipientAddress = '';
  title = '';
  subject = '';
  currency = 'INR';
  issueDate = this.todayIso();
  effectiveDate = this.addDaysIso(30);
  validUntil = this.addDaysIso(10);
  startDate = this.addDaysIso(14);
  resignationDate = this.todayIso();
  lastWorkingDay = this.addDaysIso(60);
  noticePeriodDays: number | string = 60;
  currentCtc: number | string = 1200000;
  revisedCtc: number | string = 1440000;
  hikePercentage: number | string = 20;
  newDesignation = '';
  newLevel = '';
  newDepartment = '';
  payPeriod = new Date().toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  paidDays: number | string = 30;
  lopDays: number | string = 0;
  intro = '';
  remarks = '';
  bulletPointsText = '';
  signatoryName = '';
  signatoryRole = 'Chief Human Resources Officer';
  saveToEmployeeDocuments = true;

  // UI State
  isLoadingTemplates = false;
  isPreviewing = false;
  isGenerating = false;
  downloadingCode: string | null = null;
  isLoadingHistory = false;
  historyCategoryFilter = 'ALL';
  historySearch = '';

  previewHtmlRaw = '';
  previewHtmlSafe: SafeHtml | null = null;
  previewRef = '';

  statCards: StatMetric[] = [];

  ngOnInit(): void {
    const user = this.authService.currentUser;
    if (user?.fullName) {
      this.signatoryName = user.fullName;
    }

    this.loadTemplates();
    this.loadEmployees();
    this.loadIssuedDocuments();
  }

  get selectedTemplate(): WorkSphereDocumentTemplate | undefined {
    return this.templates.find((t) => t.code === this.selectedCode);
  }

  get selectedEmployee(): DirectoryEmployeeRecord | undefined {
    return this.employees.find((e) => e.employeeCode === this.selectedEmployeeCode);
  }

  get filteredHistory(): GeneratedDocumentRecord[] {
    const q = this.historySearch.trim().toLowerCase();
    return this.issuedDocuments.filter((doc) => {
      if (this.historyCategoryFilter !== 'ALL' && doc.category !== this.historyCategoryFilter) {
        return false;
      }
      if (!q) return true;
      return (
        doc.documentCode.toLowerCase().includes(q) ||
        doc.title.toLowerCase().includes(q) ||
        doc.employeeName.toLowerCase().includes(q) ||
        doc.employeeCode.toLowerCase().includes(q) ||
        doc.badge.toLowerCase().includes(q)
      );
    });
  }

  loadTemplates(): void {
    this.isLoadingTemplates = true;
    this.docService
      .getTemplates$()
      .pipe(finalize(() => (this.isLoadingTemplates = false)))
      .subscribe((list) => {
        this.templates = list;
        this.templateOptions = list.map((t) => ({
          label: `${t.displayName} (${t.code})`,
          value: t.code,
        }));
        if (list.length > 0 && !list.some((t) => t.code === this.selectedCode)) {
          this.selectedCode = list[0].code;
        }
        this.applyTemplateDefaults();
        this.updateStats();
      });
  }

  loadEmployees(): void {
    this.directoryService.getEmployeeDirectory$().subscribe((res) => {
      this.employees = res?.employees || [];
      this.employeeOptions = [
        { label: '-- External Candidate / Custom Recipient --', value: '' },
        ...this.employees.map((e) => ({
          label: `${e.name} (${e.employeeCode}) — ${e.department}`,
          value: e.employeeCode,
        })),
      ];
      if (!this.selectedEmployeeCode && this.employees.length > 0) {
        const nonHr = this.employees.find((e) => !e.isMainHr) || this.employees[0];
        this.selectedEmployeeCode = nonHr.employeeCode;
        this.onEmployeeChange();
      }
    });
  }

  loadIssuedDocuments(): void {
    this.isLoadingHistory = true;
    this.docService
      .getAllDocuments$()
      .pipe(finalize(() => (this.isLoadingHistory = false)))
      .subscribe((docs) => {
        this.issuedDocuments = docs || [];
        this.updateStats();
      });
  }

  onTemplateChange(): void {
    this.applyTemplateDefaults();
    this.previewHtmlRaw = '';
    this.previewHtmlSafe = null;
  }

  onEmployeeChange(): void {
    const emp = this.selectedEmployee;
    if (emp) {
      this.recipientName = emp.name;
      this.recipientEmail = emp.email;
      this.recipientAddress = emp.location;
      this.newDesignation = emp.role;
      this.newLevel = emp.level;
      this.newDepartment = emp.department;
    }
  }

  recalcRevisedCtc(): void {
    const curr = Number(this.currentCtc);
    const pct = Number(this.hikePercentage);
    if (!isNaN(curr) && !isNaN(pct) && curr > 0) {
      this.revisedCtc = Math.round(curr * (1 + pct / 100));
    }
  }

  recalcHikePercent(): void {
    const curr = Number(this.currentCtc);
    const rev = Number(this.revisedCtc);
    if (!isNaN(curr) && !isNaN(rev) && curr > 0) {
      this.hikePercentage = Number((((rev - curr) / curr) * 100).toFixed(1));
    }
  }

  previewDocument(): void {
    const payload = this.buildRequestPayload();
    this.isPreviewing = true;
    this.docService
      .previewDocument$(payload)
      .pipe(finalize(() => (this.isPreviewing = false)))
      .subscribe({
        next: (res) => {
          this.previewHtmlRaw = res.html;
          this.previewRef = res.referenceNumber;
          this.previewHtmlSafe = this.sanitizer.bypassSecurityTrustHtml(res.html);
          this.toaster.success(`Live preview rendered via Document-generator (${res.code}).`);
        },
        error: (err) => {
          const msg = err?.error?.message || 'Failed to render document preview.';
          this.toaster.error(msg);
        },
      });
  }

  generateAndIssuePdf(downloadImmediately: boolean = true): void {
    const payload = this.buildRequestPayload();
    this.isGenerating = true;
    this.docService
      .generateDocument$(payload)
      .pipe(finalize(() => (this.isGenerating = false)))
      .subscribe({
        next: (res) => {
          const doc = res?.document;
          this.toaster.success(res?.message || 'PDF generated and issued successfully.');
          this.loadIssuedDocuments();
          if (downloadImmediately && doc?.documentRecordCode) {
            this.downloadDocument(doc.documentRecordCode, doc.title);
          }
        },
        error: (err) => {
          const msg = err?.error?.message || 'Failed to generate PDF document.';
          this.toaster.error(msg);
        },
      });
  }

  downloadDocument(documentCode: string, title?: string): void {
    if (this.downloadingCode) return;
    this.downloadingCode = documentCode;
    this.docService
      .downloadDocumentBlob$(documentCode)
      .pipe(finalize(() => (this.downloadingCode = null)))
      .subscribe({
        next: (blob) => {
          const safeTitle = (title || documentCode).replace(/[^a-zA-Z0-9-_ ]/g, '').trim().replace(/\s+/g, '_');
          this.docService.triggerBrowserDownload(blob, `${documentCode}_${safeTitle}.pdf`);
          this.toaster.success(`Downloaded ${documentCode}.pdf`);
        },
        error: () => {
          this.toaster.error(`Failed to download PDF for ${documentCode}.`);
        },
      });
  }

  deleteDocument(doc: GeneratedDocumentRecord): void {
    this.docService.deleteDocument$(doc.documentCode).subscribe({
      next: () => {
        this.toaster.success(`Deleted ${doc.documentCode}.`);
        this.loadIssuedDocuments();
      },
      error: () => {
        this.toaster.error(`Failed to delete ${doc.documentCode}.`);
      },
    });
  }

  getCategoryBadgeVariant(category: string): BadgeVariant {
    switch (category) {
      case 'Employment':
        return 'soft-emerald';
      case 'Compensation':
        return 'primary';
      case 'Separation':
        return 'soft-warning';
      default:
        return 'light';
    }
  }

  private applyTemplateDefaults(): void {
    const tpl = this.selectedTemplate;
    if (!tpl) return;
    this.title = tpl.defaultTitle;
    this.subject = tpl.defaultTitle;
  }

  private buildRequestPayload(): GenerateDocumentPayload {
    const bullets = this.bulletPointsText
      .split('\n')
      .map((line) => line.trim())
      .filter((line) => line.length > 0);

    return {
      documentCode: this.selectedCode,
      employeeCode: this.selectedEmployeeCode || undefined,
      recipientName: this.recipientName || undefined,
      recipientEmail: this.recipientEmail || undefined,
      recipientAddress: this.recipientAddress || undefined,
      title: this.title || undefined,
      subject: this.subject || this.title || undefined,
      currency: this.currency,
      issueDate: this.issueDate || undefined,
      effectiveDate: this.effectiveDate || undefined,
      validUntil: this.validUntil || undefined,
      startDate: this.startDate || undefined,
      resignationDate: this.resignationDate || undefined,
      lastWorkingDay: this.lastWorkingDay || undefined,
      noticePeriodDays: Number(this.noticePeriodDays) || 60,
      currentCtc: Number(this.currentCtc) || undefined,
      revisedCtc: Number(this.revisedCtc) || undefined,
      hikePercentage: Number(this.hikePercentage) || undefined,
      newDesignation: this.newDesignation || undefined,
      newLevel: this.newLevel || undefined,
      newDepartment: this.newDepartment || undefined,
      payPeriod: this.payPeriod || undefined,
      paidDays: Number(this.paidDays) || 30,
      lopDays: Number(this.lopDays) || 0,
      intro: this.intro || undefined,
      remarks: this.remarks || undefined,
      paragraphs: this.remarks ? [this.remarks] : undefined,
      bulletPoints: bullets.length > 0 ? bullets : undefined,
      signatoryName: this.signatoryName || undefined,
      signatoryRole: this.signatoryRole || undefined,
      saveToEmployeeDocuments: this.saveToEmployeeDocuments,
    };
  }

  private updateStats(): void {
    const total = this.issuedDocuments.length;
    const employment = this.issuedDocuments.filter((d) => d.category === 'Employment').length;
    const compensation = this.issuedDocuments.filter((d) => d.category === 'Compensation').length;
    const separation = this.issuedDocuments.filter((d) => d.category === 'Separation').length;

    this.statCards = [
      {
        title: 'Work-Sphere Templates',
        value: `${this.templates.length} WS Codes`,
        subtitle: 'Offer, Hike, Resignation, Promo, Payslip',
        badgeText: 'WS Only',
        badgeType: 'emerald',
        icon: 'bi-file-earmark-code-fill',
      },
      {
        title: 'Generated Documents',
        value: `${total} PDFs Issued`,
        subtitle: 'Published to Employee My Documents',
        badgeText: 'Total',
        badgeType: 'primary',
        icon: 'bi-file-earmark-pdf-fill',
      },
      {
        title: 'Offers & Hikes',
        value: `${employment + compensation} Letters`,
        subtitle: 'Employment & Compensation docs',
        badgeText: 'Active',
        badgeType: 'success',
        icon: 'bi-award-fill',
      },
      {
        title: 'Separation Letters',
        value: `${separation} Letters`,
        subtitle: 'Resignation, Relieving & Experience',
        badgeText: 'Exit',
        badgeType: 'warning',
        icon: 'bi-door-open-fill',
      },
    ];
  }

  private todayIso(): string {
    return new Date().toISOString().slice(0, 10);
  }

  private addDaysIso(days: number): string {
    const d = new Date();
    d.setDate(d.getDate() + days);
    return d.toISOString().slice(0, 10);
  }
}
