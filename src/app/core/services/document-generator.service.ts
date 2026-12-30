import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, catchError, map, of } from 'rxjs';
import { API_ENDPOINTS } from '../constants/api.constants';

export interface WorkSphereDocumentTemplate {
  code: string;
  module: string;
  displayName: string;
  defaultTitle: string;
  category: string;
  categoryLabel: string;
  badge: string;
  badgeType: string;
  description: string;
}

export interface GenerateDocumentPayload {
  documentCode: string;
  employeeCode?: string;
  recipientName?: string;
  recipientEmail?: string;
  recipientAddress?: string;
  title?: string;
  subject?: string;
  description?: string;
  currency?: string;
  issueDate?: string;
  effectiveDate?: string;
  validUntil?: string;
  startDate?: string;
  resignationDate?: string;
  lastWorkingDay?: string;
  noticePeriodDays?: number;
  currentCtc?: number;
  revisedCtc?: number;
  hikePercentage?: number;
  newDesignation?: string;
  newLevel?: string;
  newDepartment?: string;
  payPeriod?: string;
  paidDays?: number;
  lopDays?: number;
  intro?: string;
  paragraphs?: string[];
  bulletPoints?: string[];
  remarks?: string;
  signatoryName?: string;
  signatoryRole?: string;
  saveToEmployeeDocuments?: boolean;
}

export interface GeneratedDocumentRecord {
  id: string;
  documentCode: string;
  title: string;
  category: string;
  categoryLabel: string;
  issueDate: string;
  fileSize: string;
  fileFormat: string;
  badge: string;
  badgeType: string;
  description: string;
  fileUrl: string;
  employeeCode: string;
  employeeName: string;
  department: string;
  designation: string;
  createdAt?: string;
}

@Injectable({
  providedIn: 'root',
})
export class DocumentGeneratorService {
  private readonly http = inject(HttpClient);

  /**
   * Lists ONLY Work-Sphere (WS-*) document templates registered in backend/DocumentGenerator.
   */
  getTemplates$(): Observable<WorkSphereDocumentTemplate[]> {
    return this.http
      .get<{ appCode: string; appName: string; templates: WorkSphereDocumentTemplate[] }>(
        API_ENDPOINTS.DOCUMENTS.TEMPLATES
      )
      .pipe(
        map((res) => res?.templates || []),
        catchError(() => of([]))
      );
  }

  /**
   * Lists all generated & issued employee documents across the organization.
   */
  getAllDocuments$(employeeCode?: string, category?: string): Observable<GeneratedDocumentRecord[]> {
    const params: Record<string, string> = {};
    if (employeeCode && employeeCode !== 'ALL') {
      params['employeeCode'] = employeeCode;
    }
    if (category && category !== 'ALL') {
      params['category'] = category;
    }
    return this.http
      .get<GeneratedDocumentRecord[]>(API_ENDPOINTS.DOCUMENTS.ALL, { params })
      .pipe(catchError(() => of([])));
  }

  /**
   * Renders a live HTML preview via standalone Document-generator (WS-* templates).
   */
  previewDocument$(payload: GenerateDocumentPayload): Observable<{ code: string; referenceNumber: string; html: string }> {
    return this.http.post<{ code: string; referenceNumber: string; html: string }>(
      API_ENDPOINTS.DOCUMENTS.PREVIEW,
      payload
    );
  }

  /**
   * Generates a real PDF via standalone Document-generator and persists it to EmployeeDocuments.
   */
  generateDocument$(payload: GenerateDocumentPayload): Observable<any> {
    return this.http.post<any>(API_ENDPOINTS.DOCUMENTS.GENERATE, payload);
  }

  /**
   * Fetches the real PDF binary from GET /api/documents/download/{documentCode}.
   */
  downloadDocumentBlob$(documentCode: string): Observable<Blob> {
    return this.http.get(API_ENDPOINTS.DOCUMENTS.DOWNLOAD(documentCode), {
      responseType: 'blob',
    });
  }

  /**
   * Triggers browser file download for a PDF blob.
   */
  triggerBrowserDownload(blob: Blob, fileName: string): void {
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName.endsWith('.pdf') ? fileName : `${fileName}.pdf`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => window.URL.revokeObjectURL(url), 1000);
  }

  /**
   * Deletes an issued document record and its cached PDF.
   */
  deleteDocument$(documentCode: string): Observable<any> {
    return this.http.delete<any>(API_ENDPOINTS.DOCUMENTS.DELETE(documentCode));
  }
}
