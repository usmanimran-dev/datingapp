import { Component } from '@angular/core';
import { FormBuilder, FormGroup, Validators, FormArray, ReactiveFormsModule } from '@angular/forms';
import { CommonModule } from '@angular/common';
import { Router, RouterModule } from '@angular/router';
import { AuthService } from '../services/auth.service';

@Component({
  selector: 'app-signup',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterModule],
  templateUrl: './signup.component.html',
  styleUrls: ['./signup.component.css']
})
export class SignupComponent {
  signupForm: FormGroup;
  isLoading = false;
  errorMessage = '';
  imageBase64: string | null = null;

  constructor(
    private fb: FormBuilder,
    private authService: AuthService,
    private router: Router
  ) {
    this.signupForm = this.fb.group({
      name: ['', Validators.required],
      email: ['', [Validators.required, Validators.email]],
      password: ['', [Validators.required, Validators.minLength(6)]],
      phoneNumber: ['', [Validators.pattern(/^[0-9+\s()-]{7,}$/)]],
      dateOfBirth: ['', Validators.required],
      age: ['', [Validators.min(18)]],
      gender: ['', Validators.required],
      city: ['', Validators.required],
      country: ['', Validators.required],
      maritalStatus: ['', Validators.required],
      heightCm: ['', [Validators.required, Validators.min(120), Validators.max(230)]],
      occupation: ['', Validators.required],
      educationLevel: ['', Validators.required],
      relationshipGoal: ['', Validators.required],
      religion: [''],
      smoking: ['', Validators.required],
      drinking: ['', Validators.required],
      kidsPreference: ['', Validators.required],
      bio: ['', [Validators.required, Validators.maxLength(500)]],
      lookingfor: ['', Validators.required],
      hobbies: this.fb.array([])
    });
  }

  get hobbies() {
    return this.signupForm.get('hobbies') as FormArray;
  }

  addHobby() {
    this.hobbies.push(this.fb.control(''));
  }

  removeHobby(index: number) {
    this.hobbies.removeAt(index);
  }

  onFileSelected(event: any) {
    const file = event.target.files[0];
    if (file) {
      if (file.size > 200000) { // 200KB limit
        this.errorMessage = 'File is too large. Please select an image smaller than 200KB.';
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        this.imageBase64 = reader.result as string;
      };
      reader.readAsDataURL(file);
    }
  }

  removeImage() {
    this.imageBase64 = null;
  }

  private calculateAge(dateOfBirth: string): number {
    if (!dateOfBirth) {
      return 0;
    }

    const dob = new Date(dateOfBirth);
    if (Number.isNaN(dob.getTime())) {
      return 0;
    }

    const today = new Date();
    let age = today.getFullYear() - dob.getFullYear();
    const monthDiff = today.getMonth() - dob.getMonth();
    if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < dob.getDate())) {
      age--;
    }
    return age;
  }

  async submitForm() {
    if (this.signupForm.invalid) {
      this.errorMessage = 'Please fill all required fields correctly.';
      return;
    }

    this.isLoading = true;
    this.errorMessage = '';

    const {
      name,
      email,
      password,
      phoneNumber,
      dateOfBirth,
      age,
      gender,
      city,
      country,
      maritalStatus,
      heightCm,
      occupation,
      educationLevel,
      relationshipGoal,
      religion,
      smoking,
      drinking,
      kidsPreference,
      hobbies,
      bio,
      lookingfor
    } = this.signupForm.value;

    const computedAge = age || this.calculateAge(dateOfBirth);

    try {
      await this.authService.signUpWithEmail({
        name,
        email,
        password,
        age: Number(computedAge),
        gender,
        city,
        country,
        phoneNumber: phoneNumber?.trim() || undefined,
        dateOfBirth,
        maritalStatus,
        heightCm: Number(heightCm),
        occupation,
        educationLevel,
        relationshipGoal,
        religion,
        smoking,
        drinking,
        kidsPreference,
        bio,
        lookingfor,
        interests: hobbies.filter((hobby: string) => hobby.trim() !== '')
      });

      if (this.imageBase64) {
        await this.authService.updateProfile({ profilePicture: this.imageBase64 });
      }

      console.log('User signed up successfully');
      this.router.navigate(['/dashboard']);
    } catch (error: any) {
      this.errorMessage = error.message;
      console.error('Signup error:', error);
    } finally {
      this.isLoading = false;
    }
  }

  async signInWithGoogle() {
    this.isLoading = true;
    this.errorMessage = '';

    try {
      await this.authService.signInWithGoogle();
      this.router.navigate(['/complete-profile']);
    } catch (error: any) {
      this.errorMessage = error.message;
      console.error('Google sign-up error:', error);
    } finally {
      this.isLoading = false;
    }
  }

  async signInWithFacebook() {
    this.isLoading = true;
    this.errorMessage = '';

    try {
      await this.authService.signInWithFacebook();
      this.router.navigate(['/complete-profile']);
    } catch (error: any) {
      this.errorMessage = error.message;
      console.error('Facebook sign-up error:', error);
    } finally {
      this.isLoading = false;
    }
  }

  async signInWithApple() {
    this.isLoading = true;
    this.errorMessage = '';

    try {
      await this.authService.signInWithApple();
      this.router.navigate(['/complete-profile']);
    } catch (error: any) {
      this.errorMessage = error.message;
      console.error('Apple sign-up error:', error);
    } finally {
      this.isLoading = false;
    }
  }
}
