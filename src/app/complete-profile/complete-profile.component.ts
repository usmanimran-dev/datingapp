import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, FormGroup, Validators, FormArray } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService, UserProfile } from '../services/auth.service';

@Component({
  selector: 'app-complete-profile',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './complete-profile.component.html',
  styleUrls: ['./complete-profile.component.css']
})
export class CompleteProfileComponent implements OnInit {
  profileForm: FormGroup;
  isLoading = false;
  errorMessage = '';
  currentStep = 1;
  totalSteps = 4;
  imageBase64: string | null = null;

  // Interest categories
  interestCategories = {
    'Sports': ['Football', 'Basketball', 'Tennis', 'Swimming', 'Running', 'Yoga', 'Gym', 'Cycling'],
    'Music': ['Pop', 'Rock', 'Jazz', 'Classical', 'Hip Hop', 'Country', 'Electronic', 'R&B'],
    'Movies': ['Action', 'Comedy', 'Drama', 'Horror', 'Romance', 'Sci-Fi', 'Documentary', 'Thriller'],
    'Food': ['Italian', 'Chinese', 'Mexican', 'Indian', 'Japanese', 'Thai', 'American', 'Mediterranean'],
    'Travel': ['Beach', 'Mountains', 'City', 'Adventure', 'Cultural', 'Road Trips', 'Cruises', 'Backpacking'],
    'Hobbies': ['Reading', 'Gaming', 'Cooking', 'Photography', 'Painting', 'Writing', 'Dancing', 'Gardening'],
    'Lifestyle': ['Fitness', 'Meditation', 'Fashion', 'Tech', 'Pets', 'Volunteering', 'Nightlife', 'Outdoor']
  };

  constructor(
    private fb: FormBuilder,
    private authService: AuthService,
    private router: Router
  ) {
    this.profileForm = this.fb.group({
      age: ['', [Validators.required, Validators.min(18), Validators.max(100)]],
      gender: ['', Validators.required],
      city: ['', Validators.required],
      bio: ['', [Validators.required, Validators.minLength(50), Validators.maxLength(500)]],
      lookingfor: ['', Validators.required],
      maritalStatus: ['', Validators.required],
      interests: this.fb.array([], Validators.minLength(3)),
      preferences: this.fb.group({
        ageRange: this.fb.group({
          min: [18, Validators.required],
          max: [100, Validators.required]
        }),
        maxDistance: [50, [Validators.required, Validators.min(1), Validators.max(500)]],
        interestedIn: [[], Validators.required],
        relationshipGoals: ['', Validators.required],
        showOnlineStatus: [true],
        showAge: [true],
        showDistance: [true]
      })
    });
  }

  ngOnInit() {
    const currentUser = this.authService.currentUser;
    if (currentUser) {
      this.profileForm.patchValue({
        age: currentUser.age,
        gender: currentUser.gender,
        city: currentUser.city,
        bio: currentUser.bio,
        lookingfor: currentUser.lookingfor,
        maritalStatus: currentUser.maritalStatus,
        preferences: currentUser.preferences
      });
      
      if (currentUser.interests) {
        currentUser.interests.forEach(interest => {
          this.interests.push(this.fb.control(interest));
        });
      }

      if (currentUser.profilePicture) {
        this.imageBase64 = currentUser.profilePicture;
      }
    }
  }

  get interests() {
    return this.profileForm.get('interests') as FormArray;
  }

  nextStep() {
    if (this.validateCurrentStep()) {
      if (this.currentStep < this.totalSteps) {
        this.currentStep++;
      }
    }
  }

  previousStep() {
    if (this.currentStep > 1) {
      this.currentStep--;
    }
  }

  validateCurrentStep(): boolean {
    switch (this.currentStep) {
      case 1:
        return !!this.profileForm.get('age')?.valid && 
               !!this.profileForm.get('gender')?.valid && 
               !!this.profileForm.get('city')?.valid;
      case 2:
        return !!this.profileForm.get('bio')?.valid && 
               !!this.profileForm.get('lookingfor')?.valid && 
               !!this.profileForm.get('maritalStatus')?.valid;
      case 3:
        return this.interests.length >= 3;
      case 4:
        return !!this.profileForm.get('preferences')?.valid;
      default:
        return false;
    }
  }

  onFileSelected(event: any) {
    const file = event.target.files[0];
    if (file) {
      if (file.size > 200000) {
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

  toggleInterest(interest: string) {
    const index = this.interests.value.indexOf(interest);
    if (index > -1) {
      this.interests.removeAt(index);
    } else {
      this.interests.push(this.fb.control(interest));
    }
  }

  isInterestSelected(interest: string): boolean {
    return this.interests.value.includes(interest);
  }

  async completeProfile() {
    if (this.profileForm.invalid || this.interests.length < 3) {
      this.errorMessage = 'Please complete all required fields and select at least 3 interests.';
      return;
    }

    this.isLoading = true;
    this.errorMessage = '';

    try {
      const profileData = {
        ...this.profileForm.value,
        interests: this.interests.value,
        profilePicture: this.imageBase64,
        isProfileComplete: true
      };

      await this.authService.updateProfile(profileData);
      console.log('Profile completed successfully');
      this.router.navigate(['/dashboard']);
    } catch (error: any) {
      this.errorMessage = error.message;
      console.error('Profile completion error:', error);
    } finally {
      this.isLoading = false;
    }
  }

  getStepTitle(): string {
    switch (this.currentStep) {
      case 1: return 'Basic Information';
      case 2: return 'About You';
      case 3: return 'Interests & Hobbies';
      case 4: return 'Preferences';
      default: return '';
    }
  }

  getStepProgress(): number {
    return (this.currentStep / this.totalSteps) * 100;
  }
}
