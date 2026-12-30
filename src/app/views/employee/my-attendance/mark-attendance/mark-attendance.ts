import { Component, OnInit, OnDestroy, ElementRef, ViewChild, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { AttendanceService } from '../../../../core/services/attendance.service';
import { AuthService } from '../../../../core/services/auth.service';
import {
  EnrolledPersonSummary,
  FaceRecognitionService,
} from '../../../../core/services/face-recognition.service';
import { BiometricPunchLog } from '../../../../core/models/attendance.interface';

export type { BiometricPunchLog } from '../../../../core/models/attendance.interface';

@Component({
  selector: 'app-mark-attendance',
  standalone: true,
  imports: [CommonModule, RouterLink, FormsModule],
  templateUrl: './mark-attendance.html',
  styleUrl: './mark-attendance.css',
})
export class MarkAttendance implements OnInit, OnDestroy {
  @ViewChild('videoPlayer') videoPlayer?: ElementRef<HTMLVideoElement>;
  @ViewChild('photoFileInput') photoFileInput?: ElementRef<HTMLInputElement>;

  private readonly router = inject(Router);
  private readonly attendanceService = inject(AttendanceService);
  private readonly authService = inject(AuthService);
  private readonly faceRecognitionService = inject(FaceRecognitionService);

  // Clock & Timer
  currentDateTime = new Date();
  private clockTimer: ReturnType<typeof setInterval> | null = null;
  private redirectTimer: ReturnType<typeof setTimeout> | null = null;

  // AI-Intelligence Connection & Enrollment State
  aiServiceStatus: 'checking' | 'online' | 'offline' = 'checking';
  isCheckingEnrollment = false;
  enrolledPerson: EnrolledPersonSummary | null = null;
  requireLiveness = true;
  isDeletingProfile = false;

  // Face Scanner State
  scanState: 'idle' | 'scanning' | 'enrolling' | 'success' | 'failed' = 'idle';
  scanProgress = 0;
  scanStatusMessage = 'Position your face within the frame';
  errorDetail = '';
  enrollmentBannerMessage = '';
  confidenceScore = 0;
  similarityThreshold = 40;
  livenessPassed: boolean | null = null;
  livenessScore: number | null = null;
  cameraAvailable = false;
  cameraActive = false;
  cameraError: string | null = null;
  private mediaStream: MediaStream | null = null;

  // Attendance Status
  isClockedIn = false;
  lastPunchType: 'PUNCH_IN' | 'PUNCH_OUT' = 'PUNCH_IN';
  clockInTime = '--';
  elapsedDuration = '--';
  backendSyncWarning = '';

  // Employee Profile (loaded from authenticated user)
  employeeName = '';
  employeeId = '';
  department = '';
  avatarUrl =
    'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80';

  // Location & Work Mode
  workMode: 'office' | 'wfh' = 'office';
  officeLocationName = 'Corporate Tech Hub · Floor 4';
  coordinates = '17.4482, 78.3742';
  isWithinGeofence = true;

  // Real-time Biometric Punch Logs from Backend Database
  todayPunches: BiometricPunchLog[] = [];

  ngOnInit(): void {
    const user = this.authService.currentUser;
    if (user) {
      this.employeeName = user.fullName || 'Employee';
      this.employeeId = user.employeeCode || 'EMP-001';
      this.department = user.departmentName || 'Engineering';
    } else {
      this.employeeName = 'Employee';
      this.employeeId = this.authService.getCurrentEmployeeCode() || 'EMP-001';
      this.department = 'Engineering';
    }

    this.startClock();
    this.initGeolocation();
    this.initCamera();
    this.loadTodayAttendance();
    this.checkAiStatusAndEnrollment();
  }

  ngOnDestroy(): void {
    if (this.clockTimer) clearInterval(this.clockTimer);
    if (this.redirectTimer) clearTimeout(this.redirectTimer);
    this.stopCamera();
  }

  get isEnrolled(): boolean {
    return !!this.enrolledPerson;
  }

  get nextActionLabel(): string {
    return this.isClockedIn ? 'Verify Face & Punch Out' : 'Verify Face & Punch In';
  }

  private initGeolocation(): void {
    if (typeof navigator !== 'undefined' && navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          this.coordinates = `${pos.coords.latitude.toFixed(4)}, ${pos.coords.longitude.toFixed(4)}`;
        },
        () => {
          // Keep default campus coordinates if location permission is declined
        },
        { timeout: 5000 }
      );
    }
  }

  checkAiStatusAndEnrollment(): void {
    this.aiServiceStatus = 'checking';
    this.isCheckingEnrollment = true;

    this.faceRecognitionService.checkHealth$().subscribe((healthy) => {
      this.aiServiceStatus = healthy ? 'online' : 'offline';
      if (!healthy) {
        this.isCheckingEnrollment = false;
        return;
      }

      this.faceRecognitionService.findEnrolledEmployee$(this.employeeId).subscribe({
        next: (person) => {
          this.enrolledPerson = person;
          this.isCheckingEnrollment = false;
          this.scanStatusMessage = person
            ? 'Face profile ready. Align face and click Verify.'
            : 'Face not enrolled yet. Capture your face to register.';
        },
        error: () => {
          this.isCheckingEnrollment = false;
        },
      });
    });
  }

  private loadTodayAttendance(): void {
    this.attendanceService.fetchMyAttendance$().subscribe({
      next: (res: any) => {
        const list = Array.isArray(res?.logs) ? res.logs : Array.isArray(res) ? res : [];
        if (list.length > 0) {
          const latest = list[0];
          const punchIn = latest.loginTime || latest.punchIn || '--:--';
          const punchOut = latest.logoutTime || latest.punchOut || '--:--';
          const workHours = latest.hoursPresent || latest.workHours || '--';
          const workLocation = latest.loginLocation || latest.workLocation || 'Corporate Tech Hub';

          const hasValidPunchIn = !!punchIn && punchIn !== '--' && punchIn !== '--:--';
          const hasValidPunchOut = !!punchOut && punchOut !== '--' && punchOut !== '--:--';

          this.isClockedIn = hasValidPunchIn && !hasValidPunchOut;
          this.clockInTime = hasValidPunchIn ? punchIn : '--';
          this.elapsedDuration = workHours;

          const punches: BiometricPunchLog[] = [];
          if (hasValidPunchIn) {
            punches.push({
              id: `PCH-IN-${latest.id?.substring(0, 4) || '101'}`,
              type: 'PUNCH_IN',
              time: punchIn,
              date: latest.date || 'Today',
              confidence: 0,
              location: workLocation,
              coordinates: this.coordinates,
              verificationMethod: 'Face Recognition',
              status: 'Verified',
            });
          }
          if (hasValidPunchOut) {
            punches.unshift({
              id: `PCH-OUT-${latest.id?.substring(0, 4) || '102'}`,
              type: 'PUNCH_OUT',
              time: punchOut,
              date: latest.date || 'Today',
              confidence: 0,
              location: latest.logoutLocation || workLocation,
              coordinates: this.coordinates,
              verificationMethod: 'Face Recognition',
              status: 'Verified',
            });
          }
          this.todayPunches = punches;
        }
      },
      error: () => { },
    });
  }

  startClock(): void {
    this.clockTimer = setInterval(() => {
      this.currentDateTime = new Date();
    }, 1000);
  }

  async initCamera(): Promise<void> {
    try {
      if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
        this.mediaStream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: 'user',
            width: { ideal: 640 },
            height: { ideal: 480 },
          },
          audio: false,
        });

        this.cameraAvailable = true;
        this.cameraActive = true;
        this.cameraError = null;

        setTimeout(() => {
          if (this.videoPlayer?.nativeElement && this.mediaStream) {
            this.videoPlayer.nativeElement.srcObject = this.mediaStream;
            this.videoPlayer.nativeElement.play().catch(() => { });
          }
        }, 100);
      } else {
        this.cameraAvailable = false;
        this.cameraActive = false;
        this.cameraError = 'Browser camera API is unavailable. You can upload a face photo instead.';
      }
    } catch (err: any) {
      this.cameraAvailable = false;
      this.cameraActive = false;
      this.cameraError =
        err?.message || 'Camera permission denied. Enable webcam or upload a photo to continue.';
    }
  }

  stopCamera(): void {
    if (this.mediaStream) {
      this.mediaStream.getTracks().forEach((track) => track.stop());
      this.mediaStream = null;
    }
    this.cameraActive = false;
  }

  toggleCamera(): void {
    if (this.cameraActive) {
      this.stopCamera();
    } else {
      this.initCamera();
    }
  }

  triggerPhotoUpload(): void {
    this.photoFileInput?.nativeElement?.click();
  }

  /**
   * Fallback handler when user selects/captures a photo file instead of live webcam.
   */
  async onPhotoFileSelected(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;

    if (this.isEnrolled) {
      await this.verifyWithBlob(file);
    } else {
      await this.enrollWithBlobs([file]);
    }
  }

  /**
   * Captures a single JPEG Blob from the active live <video> element via offscreen canvas.
   */
  private captureVideoFrameBlob(): Promise<Blob> {
    return new Promise((resolve, reject) => {
      const video = this.videoPlayer?.nativeElement;
      if (!video || !this.cameraActive || video.readyState < 2 || video.videoWidth === 0) {
        reject(new Error('Live webcam feed is not ready. Please enable the webcam or upload a photo.'));
        return;
      }

      const canvas = document.createElement('canvas');
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        reject(new Error('Unable to initialize canvas for frame capture.'));
        return;
      }

      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      canvas.toBlob(
        (blob) => {
          if (blob) {
            resolve(blob);
          } else {
            reject(new Error('Failed to encode captured webcam frame.'));
          }
        },
        'image/jpeg',
        0.92
      );
    });
  }

  private delay(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  /**
   * Primary button handler: enrolls if not yet registered, otherwise runs 1:1 face verification.
   */
  async handlePrimaryAction(): Promise<void> {
    if (this.scanState === 'scanning' || this.scanState === 'enrolling') return;

    if (this.aiServiceStatus === 'offline') {
      this.scanState = 'failed';
      this.errorDetail =
        'AI-Intelligence service is offline (http://127.0.0.1:8000). Start the FastAPI server and click Retry.';
      return;
    }

    if (!this.cameraActive) {
      this.triggerPhotoUpload();
      return;
    }

    if (this.isEnrolled) {
      await this.startFaceRecognition();
    } else {
      await this.startFaceEnrollment();
    }
  }

  /**
   * Captures 3 live frames and enrolls the logged-in employee in AI-Intelligence.
   */
  async startFaceEnrollment(): Promise<void> {
    if (this.scanState === 'enrolling' || this.scanState === 'scanning') return;

    this.scanState = 'enrolling';
    this.scanProgress = 15;
    this.errorDetail = '';
    this.enrollmentBannerMessage = '';
    this.scanStatusMessage = 'Capturing face sample 1 of 3...';

    try {
      const frames: Blob[] = [];
      for (let i = 0; i < 3; i++) {
        this.scanStatusMessage = `Capturing face sample ${i + 1} of 3...`;
        this.scanProgress = 20 + i * 22;
        frames.push(await this.captureVideoFrameBlob());
        if (i < 2) {
          await this.delay(320);
        }
      }

      await this.enrollWithBlobs(frames);
    } catch (err: any) {
      this.scanState = 'failed';
      this.scanProgress = 0;
      this.errorDetail = err?.message || 'Unable to capture frames from webcam.';
    }
  }

  private async enrollWithBlobs(blobs: Blob[]): Promise<void> {
    this.scanState = 'enrolling';
    this.scanProgress = 82;
    this.errorDetail = '';
    this.scanStatusMessage = 'Registering facial embeddings in AI-Intelligence...';

    try {
      const res = await firstValueFrom(
        this.faceRecognitionService.enrollFace$({
          name: this.employeeName,
          externalId: this.employeeId,
          files: blobs,
          enforceQuality: true,
          requireLiveness: false,
        })
      );

      this.enrolledPerson = res.data.person;
      this.aiServiceStatus = 'online';
      this.scanProgress = 100;
      this.scanState = 'idle';
      this.enrollmentBannerMessage = `Face profile enrolled (${res.data.embeddings_added} embedding${res.data.embeddings_added === 1 ? '' : 's'} saved). You can now verify your face to mark attendance.`;
      this.scanStatusMessage = 'Face profile enrolled! Ready to verify attendance.';
    } catch (err) {
      this.scanState = 'failed';
      this.scanProgress = 0;
      this.errorDetail = this.faceRecognitionService.extractErrorMessage(
        err,
        'Face enrollment failed. Ensure good lighting and look directly at the camera.'
      );
    }
  }

  /**
   * Captures a live frame and runs 1:1 verification + liveness anti-spoofing via AI-Intelligence.
   */
  async startFaceRecognition(): Promise<void> {
    if (this.scanState === 'scanning' || this.scanState === 'enrolling') return;

    this.scanState = 'scanning';
    this.scanProgress = 25;
    this.errorDetail = '';
    this.backendSyncWarning = '';
    this.enrollmentBannerMessage = '';
    this.scanStatusMessage = 'Capturing live frame from webcam...';

    try {
      const frameBlob = await this.captureVideoFrameBlob();
      await this.verifyWithBlob(frameBlob);
    } catch (err: any) {
      this.scanState = 'failed';
      this.scanProgress = 0;
      this.errorDetail = err?.message || 'Unable to capture frame from webcam.';
    }
  }

  private async verifyWithBlob(frameBlob: Blob): Promise<void> {
    this.scanState = 'scanning';
    this.scanProgress = 60;
    this.errorDetail = '';
    this.backendSyncWarning = '';
    this.scanStatusMessage = this.requireLiveness
      ? 'Running AI face matching & MiniFASNetV2 liveness check...'
      : 'Running AI face embedding verification...';

    try {
      const res = await firstValueFrom(
        this.faceRecognitionService.verifyFace$({
          file: frameBlob,
          personId: this.enrolledPerson?.person_id,
          externalId: this.employeeId,
          requireLiveness: this.requireLiveness,
        })
      );

      const data = res.data;
      this.aiServiceStatus = 'online';
      this.confidenceScore = Math.round(data.similarity_score * 1000) / 10;
      this.similarityThreshold = Math.round(data.threshold * 1000) / 10;
      this.livenessPassed = data.liveness ? data.liveness.is_live : null;
      this.livenessScore = data.liveness
        ? Math.round(data.liveness.live_score * 1000) / 10
        : null;

      if (!data.is_match) {
        this.scanState = 'failed';
        this.scanProgress = 0;
        this.errorDetail = `Face did not match ${this.employeeName} (similarity ${this.confidenceScore}% < ${this.similarityThreshold}% threshold). Please align your face clearly and try again.`;
        return;
      }

      this.scanProgress = 90;
      const nextType: 'PUNCH_IN' | 'PUNCH_OUT' = this.isClockedIn ? 'PUNCH_OUT' : 'PUNCH_IN';
      this.lastPunchType = nextType;
      this.scanStatusMessage = 'Identity verified! Recording attendance...';

      await this.recordVerifiedPunch(nextType);

      this.scanProgress = 100;
      this.scanState = 'success';
      const actionName = nextType === 'PUNCH_IN' ? 'Check-In' : 'Check-Out';
      this.scanStatusMessage = `Verified ${data.person_name} (${this.confidenceScore}% similarity) — ${actionName}`;

      this.redirectTimer = setTimeout(() => {
        this.router.navigate(['/my-attendance']);
      }, 2200);
    } catch (err) {
      this.scanState = 'failed';
      this.scanProgress = 0;
      this.errorDetail = this.faceRecognitionService.extractErrorMessage(
        err,
        'Face verification failed. Please ensure your face is clearly visible.'
      );
    }
  }

  private async recordVerifiedPunch(punchType: 'PUNCH_IN' | 'PUNCH_OUT'): Promise<void> {
    const timeStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const dateStr = new Date().toLocaleDateString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
    const locationStr =
      this.workMode === 'office'
        ? `Corporate Tech Hub (${this.coordinates})`
        : `Remote WFH (${this.coordinates})`;
    const workModeLabel = this.workMode === 'office' ? 'On-site HQ' : 'Remote (WFH)';
    const livenessTag =
      this.livenessPassed === null
        ? 'Liveness: Skipped'
        : `Liveness: ${this.livenessPassed ? 'PASS' : 'FAIL'} (${this.livenessScore}%)`;
    const remarks = `AI Face Verified (${this.confidenceScore}% similarity, ${livenessTag})`;

    try {
      await firstValueFrom(
        this.attendanceService.markAttendance$({
          employeeCode: this.employeeId,
          action: punchType,
          location: locationStr,
          workMode: workModeLabel,
          remarks,
        })
      );
    } catch {
      this.backendSyncWarning =
        'Face verified by AI-Intelligence, but Work-Sphere Backend (:5000) could not be reached to persist the punch.';
    }

    const newPunch: BiometricPunchLog = {
      id: `PCH-${Math.floor(100 + Math.random() * 900)}`,
      type: punchType,
      time: timeStr,
      date: dateStr,
      confidence: this.confidenceScore,
      location: locationStr,
      coordinates: this.coordinates,
      verificationMethod: 'Face Recognition',
      status: 'Verified',
    };

    this.todayPunches.unshift(newPunch);

    if (punchType === 'PUNCH_IN') {
      this.isClockedIn = true;
      this.clockInTime = timeStr;
    } else {
      this.isClockedIn = false;
    }
  }

  /**
   * Deletes the currently enrolled face profile in AI-Intelligence so the employee can re-enroll.
   */
  async reEnrollFace(): Promise<void> {
    if (!this.enrolledPerson || this.isDeletingProfile) return;

    this.isDeletingProfile = true;
    this.errorDetail = '';
    this.enrollmentBannerMessage = '';

    try {
      await firstValueFrom(
        this.faceRecognitionService.deletePerson$(this.enrolledPerson.person_id)
      );
      this.enrolledPerson = null;
      this.scanState = 'idle';
      this.confidenceScore = 0;
      this.livenessPassed = null;
      this.livenessScore = null;
      this.enrollmentBannerMessage =
        'Previous face profile cleared. Capture your face now to enroll a fresh profile.';
      this.scanStatusMessage = 'Face not enrolled. Capture your face to register.';
    } catch (err) {
      this.errorDetail = this.faceRecognitionService.extractErrorMessage(
        err,
        'Unable to reset face profile.'
      );
      this.scanState = 'failed';
    } finally {
      this.isDeletingProfile = false;
    }
  }

  resetScan(): void {
    if (this.redirectTimer) {
      clearTimeout(this.redirectTimer);
      this.redirectTimer = null;
    }
    this.scanState = 'idle';
    this.scanProgress = 0;
    this.errorDetail = '';
    this.scanStatusMessage = this.isEnrolled
      ? 'Position your face within the frame'
      : 'Align your face to enroll your biometric profile';
  }
}
