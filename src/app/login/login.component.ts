import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../services/auth.service';

@Component({
  standalone: true,
  selector: 'app-login',
  templateUrl: './login.component.html',
  styleUrls: ['./login.component.css'],
  imports: [CommonModule, ReactiveFormsModule]
})
export class LoginComponent {
  loginForm: FormGroup;
  isLoading = false;
  showPassword = false;
  errorMessage = '';

  constructor(
    private fb: FormBuilder,
    private authService: AuthService,
    private router: Router
  ) {
    this.loginForm = this.fb.group({
      email: ['', [Validators.required, Validators.email]],
      password: ['', Validators.required]
    });
  }

  async login() {
    if (this.loginForm.invalid) return;

    this.isLoading = true;
    this.errorMessage = '';

    const { email, password } = this.loginForm.value;

    try {
      await this.authService.signInWithEmail(email, password);
      console.log('User logged in successfully');
      
      if (this.authService.isProfileComplete) {
        this.router.navigate(['/dashboard']);
      } else {
        this.router.navigate(['/complete-profile']);
      }
    } catch (error: any) {
      this.errorMessage = error.message;
      console.error('Login error:', error);
    } finally {
      this.isLoading = false;
    }
  }

  async signInWithGoogle() {
    this.isLoading = true;
    this.errorMessage = '';

    try {
      await this.authService.signInWithGoogle();
      
      if (this.authService.isProfileComplete) {
        this.router.navigate(['/dashboard']);
      } else {
        this.router.navigate(['/complete-profile']);
      }
    } catch (error: any) {
      this.errorMessage = error.message;
      console.error('Google sign-in error:', error);
    } finally {
      this.isLoading = false;
    }
  }

  async signInWithFacebook() {
    this.isLoading = true;
    this.errorMessage = '';

    try {
      await this.authService.signInWithFacebook();
      
      if (this.authService.isProfileComplete) {
        this.router.navigate(['/dashboard']);
      } else {
        this.router.navigate(['/complete-profile']);
      }
    } catch (error: any) {
      this.errorMessage = error.message;
      console.error('Facebook sign-in error:', error);
    } finally {
      this.isLoading = false;
    }
  }

  async signInWithApple() {
    this.isLoading = true;
    this.errorMessage = '';

    try {
      await this.authService.signInWithApple();
      
      if (this.authService.isProfileComplete) {
        this.router.navigate(['/dashboard']);
      } else {
        this.router.navigate(['/complete-profile']);
      }
    } catch (error: any) {
      this.errorMessage = error.message;
      console.error('Apple sign-in error:', error);
    } finally {
      this.isLoading = false;
    }
  }

  async resetPassword() {
    const email = this.loginForm.get('email')?.value;
    if (!email) {
      this.errorMessage = 'Please enter your email address first.';
      return;
    }

    try {
      await this.authService.resetPassword(email);
      this.errorMessage = '';
      alert('Password reset email sent! Please check your inbox.');
    } catch (error: any) {
      this.errorMessage = error.message;
    }
  }

  togglePasswordVisibility() {
    this.showPassword = !this.showPassword;
  }
}
