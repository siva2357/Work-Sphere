import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Observable, catchError, map, of } from 'rxjs';
import { API_ENDPOINTS } from '../constants/api.constants';

export interface AiApiResponse<T> {
  success: boolean;
  message: string;
  data: T;
}

export interface FaceLivenessResult {
  is_live: boolean;
  live_score: number;
  spoof_score: number;
  threshold: number;
  attack_type?: string | null;
  model_used: string;
}

export interface EnrolledPersonSummary {
  person_id: string;
  name: string;
  external_id?: string | null;
  embedding_count: number;
  created_at: string;
  updated_at: string;
}

export interface FaceEnrollResponse {
  person: EnrolledPersonSummary;
  embeddings_added: number;
  images_processed: number;
  images_rejected: number;
  rejection_reasons: string[];
}

export interface FaceVerifyResponse {
  is_match: boolean;
  similarity_score: number;
  threshold: number;
  person_id: string;
  person_name: string;
  external_id?: string | null;
  liveness?: FaceLivenessResult | null;
}

export interface PersonListResponse {
  total: number;
  skip: number;
  limit: number;
  items: EnrolledPersonSummary[];
}

export interface DeletePersonResponse {
  person_id: string;
  deleted: boolean;
  embeddings_removed: number;
}

@Injectable({
  providedIn: 'root',
})
export class FaceRecognitionService {
  private readonly http = inject(HttpClient);

  /**
   * Checks whether the local AI-Intelligence FastAPI server is reachable.
   */
  checkHealth$(): Observable<boolean> {
    return this.http.get<any>(API_ENDPOINTS.AI_FACE_RECOGNITION.HEALTH).pipe(
      map(() => true),
      catchError(() => of(false))
    );
  }

  /**
   * Lists enrolled employee face profiles from AI-Intelligence.
   */
  listPersons$(skip = 0, limit = 200): Observable<PersonListResponse> {
    return this.http
      .get<AiApiResponse<PersonListResponse>>(API_ENDPOINTS.AI_FACE_RECOGNITION.PERSONS, {
        params: { skip: String(skip), limit: String(limit) },
      })
      .pipe(map((res) => res.data));
  }

  /**
   * Finds an enrolled employee profile matching the given Work-Sphere employeeCode (`external_id`).
   */
  findEnrolledEmployee$(employeeCode: string): Observable<EnrolledPersonSummary | null> {
    const target = (employeeCode || '').trim().toLowerCase();
    if (!target) {
      return of(null);
    }

    return this.listPersons$(0, 200).pipe(
      map(
        (list) =>
          list.items.find(
            (p) => (p.external_id || '').trim().toLowerCase() === target
          ) ?? null
      ),
      catchError(() => of(null))
    );
  }

  /**
   * Enrolls an employee face profile with 1 or more captured JPEG frames via POST /api/v1/face-recognition/enroll.
   */
  enrollFace$(params: {
    name: string;
    externalId: string;
    files: Blob[];
    enforceQuality?: boolean;
    requireLiveness?: boolean;
  }): Observable<AiApiResponse<FaceEnrollResponse>> {
    const formData = new FormData();
    formData.append('name', params.name.trim());
    formData.append('external_id', params.externalId.trim());
    formData.append('enforce_quality', String(params.enforceQuality ?? true));
    formData.append('require_liveness', String(params.requireLiveness ?? false));

    params.files.forEach((blob, idx) => {
      formData.append('files', blob, `enroll_${params.externalId}_${idx + 1}.jpg`);
    });

    return this.http.post<AiApiResponse<FaceEnrollResponse>>(
      API_ENDPOINTS.AI_FACE_RECOGNITION.ENROLL,
      formData
    );
  }

  /**
   * Performs 1:1 face verification + passive anti-spoofing via POST /api/v1/face-recognition/verify.
   */
  verifyFace$(params: {
    file: Blob;
    externalId?: string;
    personId?: string;
    requireLiveness?: boolean;
    threshold?: number;
  }): Observable<AiApiResponse<FaceVerifyResponse>> {
    const formData = new FormData();
    formData.append('file', params.file, `attendance_verify_${Date.now()}.jpg`);

    if (params.personId) {
      formData.append('person_id', params.personId);
    } else if (params.externalId) {
      formData.append('external_id', params.externalId);
    }

    formData.append('require_liveness', String(params.requireLiveness ?? true));

    if (params.threshold !== undefined) {
      formData.append('threshold', String(params.threshold));
    }

    return this.http.post<AiApiResponse<FaceVerifyResponse>>(
      API_ENDPOINTS.AI_FACE_RECOGNITION.VERIFY,
      formData
    );
  }

  /**
   * Deletes an enrolled face profile for re-capture or reset via DELETE /api/v1/face-recognition/persons/{person_id}.
   */
  deletePerson$(personId: string): Observable<AiApiResponse<DeletePersonResponse>> {
    return this.http.delete<AiApiResponse<DeletePersonResponse>>(
      API_ENDPOINTS.AI_FACE_RECOGNITION.DELETE_PERSON(personId)
    );
  }

  /**
   * Extracts a clean human-readable error message from FastAPI AppException or network errors.
   */
  extractErrorMessage(err: unknown, fallback = 'Face recognition request failed.'): string {
    if (err instanceof HttpErrorResponse) {
      if (err.status === 0) {
        return 'Cannot reach AI-Intelligence service on http://127.0.0.1:8000. Please ensure the FastAPI server is running.';
      }
      const apiErr = err.error;
      if (apiErr?.error?.message) {
        return apiErr.error.message;
      }
      if (typeof apiErr?.detail === 'string') {
        return apiErr.detail;
      }
      if (Array.isArray(apiErr?.detail) && apiErr.detail[0]?.msg) {
        return apiErr.detail[0].msg;
      }
      if (apiErr?.message) {
        return apiErr.message;
      }
    }
    return fallback;
  }
}
