import { Injectable, inject } from '@angular/core';
import { Firestore, collectionData, collection } from '@angular/fire/firestore';
import { Auth, authState, signOut, User as FirebaseUser } from '@angular/fire/auth';
import { Observable, tap } from 'rxjs';

export interface User {
  id?: string;
  name: string;
  age: number;
  gender: string;
  bio: string;
  profilePicture?: string;
  city: string;
  interests?: string[];
  lookingfor: string;
  'last online'?: string;
  email?: string;
  'martial status'?: string;
}

@Injectable({
  providedIn: 'root'
})
export class UserService {
  private firestore: Firestore = inject(Firestore);
  private auth: Auth = inject(Auth);

  // Observable for auth state
  user$: Observable<FirebaseUser | null> = authState(this.auth).pipe(
    tap(user => {
      if (user) {
        localStorage.setItem('user', JSON.stringify(user));
      } else {
        localStorage.removeItem('user');
      }
    })
  );

  constructor() { }

  getUsers(): Observable<User[]> {
    const usersRef = collection(this.firestore, 'users');
    return collectionData(usersRef, { idField: 'id' }) as Observable<User[]>;
  }

  async logout() {
    await signOut(this.auth);
    localStorage.removeItem('user');
  }

  get isLoggedIn(): boolean {
    return !!localStorage.getItem('user');
  }
}
