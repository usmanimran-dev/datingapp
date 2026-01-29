import { Injectable } from '@angular/core';
import { BehaviorSubject } from 'rxjs';
import { Router } from '@angular/router';
import { LocalDataService } from './local-data.service';

export interface UserProfile {
  uid: string;
  email: string;
  name: string;
  age?: number;
  gender?: string;
  city?: string;
  country?: string;
  bio?: string;
  lookingfor?: string;
  profilePicture?: string;
  maritalStatus?: string;
  interests?: string[];
  lastOnline?: string;
  createdAt: Date;
  isVerified?: boolean;
  verificationMethod?: 'email' | 'phone' | 'photo' | 'id';
  phoneNumber?: string;
  dateOfBirth?: Date;
  verificationStatus?: 'pending' | 'approved' | 'rejected';
  verificationType?: 'photo' | 'id' | 'video';
  heightCm?: number;
  occupation?: string;
  educationLevel?: string;
  relationshipGoal?: string;
  religion?: string;
  smoking?: string;
  drinking?: string;
  kidsPreference?: string;
  preferences?: UserPreferences;
  subscription?: 'free' | 'plus' | 'premium' | 'platinum';
  subscriptionStatus?: 'active' | 'cancelled' | 'expired' | 'trial';
  subscriptionEndDate?: Date;
  isProfileComplete?: boolean;
  blockedUsers?: string[];
  reportCount?: string[];
  lastReportedAt?: Date;
  coins?: number;
  superLikes?: number;
  notificationPreferences?: {
    pushEnabled?: boolean;
    emailEnabled?: boolean;
    inAppEnabled?: boolean;
    matchNotifications?: boolean;
    messageNotifications?: boolean;
    likeNotifications?: boolean;
    profileViewNotifications?: boolean;
    dailyDigest?: boolean;
    quietHours?: {
      enabled?: boolean;
      start?: string;
      end?: string;
    };
  };
  matches?: string[];
}

export interface UserPreferences {
  ageRange: { min: number; max: number };
  maxDistance: number;
  interestedIn: string[];
  relationshipGoals: string;
  showOnlineStatus: boolean;
  showAge: boolean;
  showDistance: boolean;
}

@Injectable({
  providedIn: 'root'
})
export class AuthService {
  private router: Router;
  private localData: LocalDataService;

  private readonly usersKey = 'velora_users';
  private readonly currentUserKey = 'velora_current_user';

  private currentUserSubject = new BehaviorSubject<UserProfile | null>(null);
  public currentUser$ = this.currentUserSubject.asObservable();

  constructor(router: Router, localData: LocalDataService) {
    this.router = router;
    this.localData = localData;

    const storedUser = localStorage.getItem(this.currentUserKey);
    if (storedUser) {
      this.currentUserSubject.next(JSON.parse(storedUser) as UserProfile);
    }
  }

  async signInWithEmail(email: string, password: string): Promise<void> {
    const users = this.localData.getCollection<UserProfile & { password: string }>(this.usersKey);
    const matched = users.find(user => user.email === email && user.password === password);
    if (!matched) {
      throw new Error('Invalid email or password.');
    }

    const { password: _, ...profile } = matched;
    this.setCurrentUser(profile);
    await this.updateLastOnline(profile.uid);
  }

  async signUpWithEmail(userData: {
    email: string;
    password: string;
    name: string;
    age: number;
    gender: string;
    city: string;
    country?: string;
    bio: string;
    lookingfor: string;
    maritalStatus: string;
    phoneNumber?: string;
    dateOfBirth?: Date;
    heightCm?: number;
    occupation?: string;
    educationLevel?: string;
    relationshipGoal?: string;
    religion?: string;
    smoking?: string;
    drinking?: string;
    kidsPreference?: string;
    interests: string[];
  }): Promise<void> {
    const users = this.localData.getCollection<UserProfile & { password: string }>(this.usersKey);
    if (users.some(user => user.email === userData.email)) {
      throw new Error('An account with this email already exists.');
    }

    const userProfile: UserProfile = {
      uid: this.generateId(),
      email: userData.email,
      name: userData.name,
      age: userData.age,
      gender: userData.gender,
      city: userData.city,
      country: userData.country,
      bio: userData.bio,
      lookingfor: userData.lookingfor,
      maritalStatus: userData.maritalStatus,
      phoneNumber: userData.phoneNumber,
      dateOfBirth: userData.dateOfBirth,
      heightCm: userData.heightCm,
      occupation: userData.occupation,
      educationLevel: userData.educationLevel,
      relationshipGoal: userData.relationshipGoal,
      religion: userData.religion,
      smoking: userData.smoking,
      drinking: userData.drinking,
      kidsPreference: userData.kidsPreference,
      interests: userData.interests,
      createdAt: new Date(),
      lastOnline: 'just now',
      isVerified: false,
      subscription: 'free',
      isProfileComplete: true
    };

    users.push({ ...userProfile, password: userData.password });
    this.localData.setCollection(this.usersKey, users);
    this.setCurrentUser(userProfile);
  }

  async signInWithGoogle(): Promise<void> {
    await this.signInWithSocial('Google User');
  }

  async signInWithFacebook(): Promise<void> {
    await this.signInWithSocial('Facebook User');
  }

  async signInWithApple(): Promise<void> {
    await this.signInWithSocial('Apple User');
  }

  async resetPassword(email: string): Promise<void> {
    const users = this.localData.getCollection<UserProfile & { password: string }>(this.usersKey);
    if (!users.some(user => user.email === email)) {
      throw new Error('No account found with this email address.');
    }
  }

  async signOut(): Promise<void> {
    this.currentUserSubject.next(null);
    localStorage.removeItem(this.currentUserKey);
    this.router.navigate(['/login']);
  }

  async updateProfile(updates: Partial<UserProfile>): Promise<void> {
    const currentUser = this.currentUserSubject.value;
    if (!currentUser) throw new Error('No user logged in');

    const users = this.localData.getCollection<UserProfile & { password: string }>(this.usersKey);
    const index = users.findIndex(user => user.uid === currentUser.uid);
    if (index === -1) throw new Error('User profile not found.');

    users[index] = { ...users[index], ...updates };
    this.localData.setCollection(this.usersKey, users);
    this.setCurrentUser({ ...currentUser, ...updates });
  }

  private async updateLastOnline(uid: string): Promise<void> {
    const users = this.localData.getCollection<UserProfile & { password: string }>(this.usersKey);
    const index = users.findIndex(user => user.uid === uid);
    if (index === -1) return;
    users[index] = { ...users[index], lastOnline: 'just now' };
    this.localData.setCollection(this.usersKey, users);
  }

  private setCurrentUser(user: UserProfile): void {
    this.currentUserSubject.next(user);
    localStorage.setItem(this.currentUserKey, JSON.stringify(user));
  }

  private async signInWithSocial(displayName: string): Promise<void> {
    const users = this.localData.getCollection<UserProfile & { password: string }>(this.usersKey);
    const email = `${displayName.toLowerCase().replace(/\s+/g, '.')}.${Math.random().toString(36).slice(2, 6)}@velora.local`;
    const newProfile: UserProfile = {
      uid: this.generateId(),
      email,
      name: displayName,
      createdAt: new Date(),
      lastOnline: 'just now',
      isVerified: true,
      verificationMethod: 'email',
      subscription: 'free',
      isProfileComplete: false
    };
    users.push({ ...newProfile, password: this.generateId() });
    this.localData.setCollection(this.usersKey, users);
    this.setCurrentUser(newProfile);
  }

  private generateId(): string {
    return `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 9)}`;
  }

  get currentUser(): UserProfile | null {
    return this.currentUserSubject.value;
  }

  get isLoggedIn(): boolean {
    return !!this.currentUserSubject.value;
  }

  get isProfileComplete(): boolean {
    const user = this.currentUserSubject.value;
    if (!user) return false;
    
    return !!(
      user.name &&
      user.age &&
      user.gender &&
      user.city &&
      user.bio &&
      user.lookingfor &&
      user.interests &&
      user.interests.length > 0
    );
  }
}
