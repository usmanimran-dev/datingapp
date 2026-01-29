import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { SafetyService } from '../services/safety.service';
import { AuthService } from '../services/auth.service';

@Component({
  selector: 'app-verification',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './verification.component.html',
  styleUrls: ['./verification.component.css']
})
export class VerificationComponent implements OnInit {
  currentUser: any;
  currentStep = 1;
  totalSteps = 3;
  isLoading = false;
  errorMessage = '';
  successMessage = '';

  // Verification data
  photoData: string | null = null;
  idDocumentData: string | null = null;
  selfieData: string | null = null;
  videoData: string | null = null;

  // Verification status
  verificationStatus: 'none' | 'pending' | 'approved' | 'rejected' = 'none';
  verificationType: 'photo' | 'id' | 'video' | null = null;
  rejectionReason: string | null = null;

  constructor(
    private safetyService: SafetyService,
    private authService: AuthService,
    private router: Router
  ) {}

  async ngOnInit() {
    this.currentUser = this.authService.currentUser;
    if (!this.currentUser) {
      this.router.navigate(['/login']);
      return;
    }
    await this.loadVerificationStatus();
  }

  async submitVerification() {
    if (this.verificationType === 'photo') {
      await this.submitPhotoVerification();
      return;
    }

    if (this.verificationType === 'id') {
      await this.submitIDVerification();
      return;
    }

    if (this.verificationType === 'video') {
      await this.submitVideoVerification();
      return;
    }

    this.errorMessage = 'Please choose a verification method.';
  }

  async loadVerificationStatus() {
    try {
      const verification = await this.safetyService.getVerificationStatus(this.currentUser.uid);
      if (verification) {
        this.verificationStatus = verification.status;
        this.verificationType = verification.type;
        this.rejectionReason = verification.rejectionReason || null;
      }
    } catch (error) {
      console.error('Error loading verification status:', error);
    }
  }

  nextStep() {
    if (this.currentStep < this.totalSteps && this.canProceedToNextStep()) {
      this.currentStep++;
    }
  }

  previousStep() {
    if (this.currentStep > 1) {
      this.currentStep--;
    }
  }

  canProceedToNextStep(): boolean {
    if (this.currentStep === 1) {
      return this.verificationType !== null;
    }

    if (this.currentStep === 2) {
      if (this.verificationType === 'photo') {
        return !!this.photoData;
      }
      if (this.verificationType === 'id') {
        return !!this.idDocumentData && !!this.selfieData;
      }
    }

    return true;
  }

  onPhotoSelected(event: any) {
    const file = event.target.files[0];
    if (file) {
      if (file.size > 5000000) {
        this.errorMessage = 'File size must be less than 5MB.';
        return;
      }

      const reader = new FileReader();
      reader.onload = (e) => {
        this.photoData = e.target?.result as string;
      };
      reader.readAsDataURL(file);
    }
  }

  onIdDocumentSelected(event: any) {
    const file = event.target.files[0];
    if (file) {
      if (file.size > 10000000) {
        this.errorMessage = 'ID document size must be less than 10MB.';
        return;
      }

      const reader = new FileReader();
      reader.onload = (e) => {
        this.idDocumentData = e.target?.result as string;
      };
      reader.readAsDataURL(file);
    }
  }

  onSelfieSelected(event: any) {
    const file = event.target.files[0];
    if (file) {
      if (file.size > 5000000) {
        this.errorMessage = 'Selfie size must be less than 5MB.';
        return;
      }

      const reader = new FileReader();
      reader.onload = (e) => {
        this.selfieData = e.target?.result as string;
      };
      reader.readAsDataURL(file);
    }
  }

  async startVideoVerification() {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
      
      // In a real app, you would implement video recording here
      // For now, we'll simulate it with a photo
      this.errorMessage = 'Video recording feature coming soon. Please use photo verification for now.';
    } catch (error) {
      this.errorMessage = 'Unable to access camera. Please check permissions.';
    }
  }

  async submitPhotoVerification() {
    if (!this.photoData) {
      this.errorMessage = 'Please upload a verification photo.';
      return;
    }

    this.isLoading = true;
    this.errorMessage = '';

    try {
      await this.safetyService.submitPhotoVerification(this.photoData);
      this.successMessage = 'Photo verification submitted successfully! We\'ll review it within 24 hours.';
      this.verificationStatus = 'pending';
      this.verificationType = 'photo';
      
      setTimeout(() => {
        this.router.navigate(['/dashboard']);
      }, 3000);
    } catch (error: any) {
      this.errorMessage = error.message;
    } finally {
      this.isLoading = false;
    }
  }

  async submitIDVerification() {
    if (!this.idDocumentData || !this.selfieData) {
      this.errorMessage = 'Please upload both ID document and selfie.';
      return;
    }

    this.isLoading = true;
    this.errorMessage = '';

    try {
      await this.safetyService.submitIDVerification(this.idDocumentData, this.selfieData);
      this.successMessage = 'ID verification submitted successfully! We\'ll review it within 48 hours.';
      this.verificationStatus = 'pending';
      this.verificationType = 'id';
      
      setTimeout(() => {
        this.router.navigate(['/dashboard']);
      }, 3000);
    } catch (error: any) {
      this.errorMessage = error.message;
    } finally {
      this.isLoading = false;
    }
  }

  async submitVideoVerification() {
    if (!this.videoData) {
      this.errorMessage = 'Please record a verification video.';
      return;
    }

    this.isLoading = true;
    this.errorMessage = '';

    try {
      await this.safetyService.submitVideoVerification(this.videoData);
      this.successMessage = 'Video verification submitted successfully! We\'ll review it within 24 hours.';
      this.verificationStatus = 'pending';
      this.verificationType = 'video';
      
      setTimeout(() => {
        this.router.navigate(['/dashboard']);
      }, 3000);
    } catch (error: any) {
      this.errorMessage = error.message;
    } finally {
      this.isLoading = false;
    }
  }

  getStepTitle(): string {
    switch (this.currentStep) {
      case 1: return 'Choose Verification Method';
      case 2: return 'Upload Documents';
      case 3: return 'Review & Submit';
      default: return '';
    }
  }

  getVerificationBenefits(): string[] {
    return [
      'Get a blue verification badge on your profile',
      'Increase your visibility in search results',
      'Build trust with potential matches',
      'Access to premium features',
      'Higher match success rate'
    ];
  }

  getPhotoGuidelines(): string[] {
    return [
      'Face should be clearly visible',
      'Good lighting with no shadows',
      'No sunglasses or hats',
      'Recent photo (taken within last 6 months)',
      'No filters or heavy editing'
    ];
  }

  getIDGuidelines(): string[] {
    return [
      'Government-issued ID (Driver\'s license, Passport, etc.)',
      'All corners must be visible',
      'No blur or glare',
      'ID must be current and not expired',
      'Personal information may be blurred except name and photo'
    ];
  }

  removePhoto(type: 'photo' | 'id' | 'selfie' | 'video') {
    switch (type) {
      case 'photo':
        this.photoData = null;
        break;
      case 'id':
        this.idDocumentData = null;
        break;
      case 'selfie':
        this.selfieData = null;
        break;
      case 'video':
        this.videoData = null;
        break;
    }
  }

  getVerificationStatusText(): string {
    switch (this.verificationStatus) {
      case 'pending':
        return 'Your verification is under review. This typically takes 24-48 hours.';
      case 'approved':
        return 'Congratulations! Your profile is verified. You now have a blue badge.';
      case 'rejected':
        return `Verification was rejected. Reason: ${this.rejectionReason || 'Not specified'}`;
      default:
        return 'Get verified to build trust and increase your chances of finding matches.';
    }
  }

  getVerificationStatusColor(): string {
    switch (this.verificationStatus) {
      case 'pending':
        return '#f59e0b';
      case 'approved':
        return '#10b981';
      case 'rejected':
        return '#ef4444';
      default:
        return '#6b7280';
    }
  }
}
