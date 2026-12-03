import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { finalize } from 'rxjs';
import { WorkspaceService } from '../../../core/services/workspace.service';
import { AuthService } from '../../../core/services/auth.service';
import { DocumentGeneratorService } from '../../../core/services/document-generator.service';
import { EmployeeDocument } from '../../../core/models/workspace.interface';
import { LetterDocument } from '../../../library/shared/components/letter-document/letter-document';

export type { EmployeeDocument };

@Component({
  selector: 'app-my-documents',
  standalone: true,
  imports: [CommonModule, FormsModule, LetterDocument],
  templateUrl: './my-documents.html',
  styleUrl: './my-documents.css',
})
export class MyDocuments implements OnInit {
  private workspaceService = inject(WorkspaceService);
  private authService = inject(AuthService);
  private documentGeneratorService = inject(DocumentGeneratorService);

  categoryFilter: string = 'ALL';
  isDownloading: boolean = false;
  downloadSuccessMessage: string = '';
  downloadErrorMessage: string = '';

  categories: { key: string; label: string }[] = [
    { key: 'ALL', label: 'All Documents' },
    { key: 'Employment', label: 'Employment Letters' },
    { key: 'Compensation', label: 'Hike & Compensation' },
    { key: 'Policy', label: 'Company Policies' },
    { key: 'Separation', label: 'Separation & Relieving' },
  ];

  documentsList: EmployeeDocument[] = [];

  ngOnInit(): void {
    const empCode = this.authService.getCurrentEmployeeCode();
    this.workspaceService.getMyDocuments$(empCode).subscribe((res: any) => {
      const docs = res?.documents || (Array.isArray(res) ? res : []);
      this.documentsList = docs.map((d: any) => ({
        id: d.documentCode || d.id || 'DOC-001',
        title: d.title,
        category: (d.category as EmployeeDocument['category']) || 'Employment',
        categoryLabel: d.categoryLabel || `${d.category} Document`,
        issueDate: d.issueDate || '',
        fileSize: d.fileSize || 'PDF',
        fileFormat: 'PDF',
        badge: d.badge || 'Verified',
        badgeType: d.badgeType || 'emerald',
        description: d.description || '',
      }));
    });
  }

  get filteredDocuments(): EmployeeDocument[] {
    return this.documentsList.filter((doc) => {
      if (this.categoryFilter !== 'ALL' && doc.category !== this.categoryFilter) {
        return false;
      }
      return true;
    });
  }

  getCount(categoryKey: string): number {
    if (categoryKey === 'ALL') {
      return this.documentsList.length;
    }
    return this.documentsList.filter((d) => d.category === categoryKey).length;
  }

  downloadDocument(doc: EmployeeDocument): void {
    if (this.isDownloading) return;
    this.isDownloading = true;
    this.downloadSuccessMessage = '';
    this.downloadErrorMessage = '';

    this.documentGeneratorService
      .downloadDocumentBlob$(doc.id)
      .pipe(finalize(() => (this.isDownloading = false)))
      .subscribe({
        next: (blob) => {
          const safeTitle = (doc.title || doc.id).replace(/[^a-zA-Z0-9-_ ]/g, '').trim().replace(/\s+/g, '_');
          this.documentGeneratorService.triggerBrowserDownload(blob, `${doc.id}_${safeTitle}.pdf`);
          this.downloadSuccessMessage = `${doc.title} (${doc.id}.pdf) downloaded successfully!`;
          setTimeout(() => {
            if (this.downloadSuccessMessage) {
              this.downloadSuccessMessage = '';
            }
          }, 4500);
        },
        error: () => {
          this.downloadErrorMessage = `Could not download ${doc.title}. Please try again.`;
        },
      });
  }

  clearFilters(): void {
    this.categoryFilter = 'ALL';
  }
}
