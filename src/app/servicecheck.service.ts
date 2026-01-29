import { Injectable } from '@angular/core';
import { Observable, of } from 'rxjs';
import { AuthService } from './services/auth.service';
import { LocalDataService } from './services/local-data.service';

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
  private readonly usersKey = 'velora_users';

  user$!: Observable<User | null>;

  constructor(
    private authService: AuthService,
    private localData: LocalDataService
  ) {
    this.user$ = of(this.authService.currentUser as User | null);
  }

  getUsers(): Observable<User[]> {
    return of(this.localData.getCollection<User>(this.usersKey));
  }

  async logout() {
    await this.authService.signOut();
  }

  get isLoggedIn(): boolean {
    return this.authService.isLoggedIn;
  }
}
