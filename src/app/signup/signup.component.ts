import { Component } from '@angular/core';
import { FormBuilder, FormGroup, Validators, FormArray, ReactiveFormsModule } from '@angular/forms';
import { CommonModule } from '@angular/common';
import { Router, RouterModule } from '@angular/router';
import { Auth, createUserWithEmailAndPassword, signInWithEmailAndPassword, updateProfile } from '@angular/fire/auth';
import { Firestore, doc, setDoc } from '@angular/fire/firestore';
import { inject } from '@angular/core';

@Component({
  selector: 'app-signup',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterModule],
  templateUrl: './signup.component.html',
  styleUrls: ['./signup.component.css']
})
export class SignupComponent {
  signupForm: FormGroup;
  auth: Auth = inject(Auth);
  firestore: Firestore = inject(Firestore);
  router: Router = inject(Router);
  imageBase64: string | null = null;

  constructor(private fb: FormBuilder) {
    this.signupForm = this.fb.group({
      name: ['', Validators.required],
      email: ['', [Validators.required, Validators.email]],
      password: ['', [Validators.required, Validators.minLength(6)]],
      age: ['', [Validators.required, Validators.min(18)]],
      gender: ['', Validators.required],
      city: ['', Validators.required],
      maritalStatus: ['', Validators.required],
      bio: ['', [Validators.required, Validators.maxLength(500)]],
      lookingfor: ['', Validators.required],
      profilePicture: [''], // Optional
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
        alert('File is too large. Please select an image smaller than 200KB.');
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

  // Submit form
  async submitForm() {
    if (this.signupForm.invalid) {
      alert('Please fill all required fields correctly.');
      return;
    }

    const { name, email, password, age, gender, city, maritalStatus, hobbies, bio, lookingfor, profilePicture } = this.signupForm.value;


    try {
      // 1. Create the user in Firebase Auth
      const userCredential = await createUserWithEmailAndPassword(this.auth, email, password);
      const uid = userCredential.user.uid;

      // Set display name in Firebase Auth
      await updateProfile(userCredential.user, { displayName: name });

      // 2. Save additional data to Firestore
      await setDoc(doc(this.firestore, 'users', uid), {
        uid,
        name,
        email,
        age,
        gender,
        city,
        bio,
        lookingfor,
        profilePicture: this.imageBase64 || '',
        'martial status': maritalStatus,
        interests: hobbies,
        'last online': 'just now',
        createdAt: new Date()
      });

      console.log('User signed up and data saved:', userCredential.user);
      this.router.navigate(['/dashboard']);

    } catch (error: any) {
      console.error('Signup error:', error);
      if (error.code === 'auth/email-already-in-use') {
        // alert('This email is already registered. Please login instead.');
      } else {
        alert('Signup failed: ' + error.message);
      }
    }
  }
}
