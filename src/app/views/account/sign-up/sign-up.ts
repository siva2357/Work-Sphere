import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';

@Component({
  selector: 'app-sign-up',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule],
  templateUrl: './sign-up.html',
  styleUrl: './sign-up.css',
})
export class SignUp {
  // Swap this path anytime to display your own custom image on the left 50% split
  readonly sideImageUrl = '/auth-signup-image.jpg';
  readonly currentYear = new Date().getFullYear();

  form = {
    fullName: '',
    companyName: '',
    email: '',
    teamSize: '50-250',
    password: '',
    confirmPassword: '',
  };

  showPassword = false;
  showConfirmPassword = false;
  isSubmitting = false;
  submittedSuccess = false;
  errorMessage = '';

  onSubmit(): void {
    this.errorMessage = '';

    if (
      !this.form.fullName.trim() ||
      !this.form.companyName.trim() ||
      !this.form.email.trim() ||
      !this.form.password.trim()
    ) {
      this.errorMessage = 'Please complete all required fields to create your workspace.';
      return;
    }

    if (this.form.password.length < 8) {
      this.errorMessage = 'Password must be at least 8 characters long.';
      return;
    }

    if (this.form.password !== this.form.confirmPassword) {
      this.errorMessage = 'Passwords do not match. Please verify and try again.';
      return;
    }

    this.isSubmitting = true;
    setTimeout(() => {
      this.isSubmitting = false;
      this.submittedSuccess = true;
    }, 450);
  }
}
