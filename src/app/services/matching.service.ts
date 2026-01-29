import { Injectable } from '@angular/core';
import { AuthService, UserProfile, UserPreferences } from './auth.service';
import { Observable, BehaviorSubject, from } from 'rxjs';
import { LocalDataService } from './local-data.service';
import { map, take } from 'rxjs/operators';

export interface MatchCriteria {
  ageRange: { min: number; max: number };
  maxDistance: number;
  interestedIn: string[];
}

export interface SwipeAction {
  userId: string;
  targetUserId: string;
  action: 'like' | 'dislike' | 'super_like';
  timestamp: Date;
}

export interface Match {
  id: string;
  user1Id: string;
  user2Id: string;
  user1Profile: UserProfile;
  user2Profile: UserProfile;
  matchedAt: Date;
  initiatedBy: string;
  lastMessage?: string;
  lastMessageAt?: Date;
  isSuperLike?: boolean;
}

export interface SwipeUser extends UserProfile {
  distance?: number;
  compatibilityScore?: number;
  commonInterests?: string[];
}

@Injectable({
  providedIn: 'root'
})
export class MatchingService {
  private readonly usersKey = 'velora_users';
  private readonly swipesKey = 'velora_swipes';
  private readonly matchesKey = 'velora_matches';

  constructor(
    private authService: AuthService,
    private localData: LocalDataService
  ) {
    this.loadMatches();
  }
  private currentSwipeIndex = new BehaviorSubject<number>(0);
  private potentialMatches = new BehaviorSubject<SwipeUser[]>([]);
  private matches = new BehaviorSubject<Match[]>([]);

  currentSwipeIndex$ = this.currentSwipeIndex.asObservable();
  potentialMatches$ = this.potentialMatches.asObservable();
  matches$ = this.matches.asObservable();

  async loadPotentialMatches(): Promise<void> {
    const currentUser = this.authService.currentUser;
    if (!currentUser || !currentUser.preferences) {
      console.warn('User not logged in or preferences not set');
      return;
    }

    try {
      const allUsers = this.localData
        .getCollection<UserProfile>(this.usersKey)
        .filter(user => user.uid !== currentUser.uid)
        .filter(user => user.isProfileComplete);

      // Filter users based on preferences
      const filteredUsers = this.filterUsersByPreferences(allUsers, currentUser);
      
      // Calculate compatibility scores
      const scoredUsers = filteredUsers.map(user => ({
        ...user,
        compatibilityScore: this.calculateCompatibilityScore(currentUser, user),
        commonInterests: this.getCommonInterests(currentUser, user),
        distance: this.calculateDistance(currentUser.city || '', user.city || '')
      }));

      // Sort by compatibility score and distance
      scoredUsers.sort((a, b) => {
        const scoreDiff = (b.compatibilityScore || 0) - (a.compatibilityScore || 0);
        if (scoreDiff !== 0) return scoreDiff;
        return (a.distance || Infinity) - (b.distance || Infinity);
      });

      // Filter out already swiped users
      const filteredSwipes = await this.filterAlreadySwiped(scoredUsers, currentUser.uid);
      
      this.potentialMatches.next(filteredSwipes);
      this.currentSwipeIndex.next(0);
    } catch (error) {
      console.error('Error loading potential matches:', error);
    }
  }

  private filterUsersByPreferences(users: UserProfile[], currentUser: UserProfile): UserProfile[] {
    const preferences = currentUser.preferences;
    if (!preferences) return users;

    return users.filter(user => {
      // Age filter
      if (user.age && preferences.ageRange) {
        if (user.age < preferences.ageRange.min || user.age > preferences.ageRange.max) {
          return false;
        }
      }

      // Gender filter
      if (preferences.interestedIn && preferences.interestedIn.length > 0) {
        if (!preferences.interestedIn.includes(user.gender || '')) {
          return false;
        }
      }

      // Distance filter (simplified - would need real geolocation)
      if (preferences.maxDistance && user.city && currentUser.city) {
        const distance = this.calculateDistance(currentUser.city, user.city);
        if (distance > preferences.maxDistance) {
          return false;
        }
      }

      return true;
    });
  }

  private calculateCompatibilityScore(user1: UserProfile, user2: UserProfile): number {
    let score = 0;

    // Common interests (40% weight)
    if (user1.interests && user2.interests) {
      const commonInterests = user1.interests.filter(interest => 
        user2.interests?.includes(interest)
      );
      score += (commonInterests.length / Math.max(user1.interests.length, user2.interests.length)) * 40;
    }

    // Age compatibility (20% weight)
    if (user1.age && user2.age) {
      const ageDiff = Math.abs(user1.age - user2.age);
      const ageScore = Math.max(0, 20 - (ageDiff * 2));
      score += ageScore;
    }

    // Location compatibility (20% weight)
    if (user1.city && user2.city) {
      const distance = this.calculateDistance(user1.city, user2.city);
      const distanceScore = Math.max(0, 20 - (distance * 0.5));
      score += distanceScore;
    }

    // Looking for compatibility (20% weight)
    if (user1.lookingfor && user2.lookingfor) {
      if (user1.lookingfor === user2.lookingfor) {
        score += 20;
      } else if (this.areCompatibleGoals(user1.lookingfor, user2.lookingfor)) {
        score += 10;
      }
    }

    return Math.round(score);
  }

  private getCommonInterests(user1: UserProfile, user2: UserProfile): string[] {
    if (!user1.interests || !user2.interests) return [];
    
    return user1.interests.filter(interest => 
      user2.interests?.includes(interest)
    );
  }

  private calculateDistance(city1: string, city2: string): number {
    // Simplified distance calculation - in real app, use geolocation
    const cityDistances: { [key: string]: { [key: string]: number } } = {
      'New York': { 'Los Angeles': 2451, 'Chicago': 790, 'Houston': 1630 },
      'Los Angeles': { 'New York': 2451, 'Chicago': 2015, 'Houston': 1370 },
      'Chicago': { 'New York': 790, 'Los Angeles': 2015, 'Houston': 1080 },
      'Houston': { 'New York': 1630, 'Los Angeles': 1370, 'Chicago': 1080 }
    };

    return cityDistances[city1]?.[city2] || 50; // Default distance
  }

  private areCompatibleGoals(goal1: string, goal2: string): boolean {
    const compatibleGoals = [
      ['serious relationship', 'marriage'],
      ['casual dating', 'friendship'],
      ['not sure yet', 'casual dating', 'friendship']
    ];

    return compatibleGoals.some(group => 
      group.includes(goal1.toLowerCase()) && group.includes(goal2.toLowerCase())
    );
  }

  private async filterAlreadySwiped(users: SwipeUser[], currentUserId: string): Promise<SwipeUser[]> {
    const swipes = this.localData.getCollection<SwipeAction>(this.swipesKey);
    const swipedUserIds = new Set(
      swipes.filter(swipe => swipe.userId === currentUserId).map(swipe => swipe.targetUserId)
    );
    return users.filter(user => !swipedUserIds.has(user.uid));
  }

  async swipeUser(targetUserId: string, action: 'like' | 'dislike' | 'super_like'): Promise<Match | null> {
    const currentUser = this.authService.currentUser;
    if (!currentUser) {
      throw new Error('User not logged in');
    }

    try {
      // Record the swipe
      this.localData.upsertItem(this.swipesKey, {
        id: `${currentUser.uid}_${targetUserId}`,
        userId: currentUser.uid,
        targetUserId,
        action,
        timestamp: new Date()
      } as SwipeAction & { id: string });

      // Check for mutual like
      if (action === 'like' || action === 'super_like') {
        const match = await this.checkForMatch(currentUser.uid, targetUserId, action);
        if (match) {
          await this.createMatch(match);
          return match;
        }
      }

      // Move to next user
      this.moveToNextUser();
      return null;
    } catch (error) {
      console.error('Error recording swipe:', error);
      throw error;
    }
  }

  private async checkForMatch(userId1: string, userId2: string, action: string): Promise<Match | null> {
    try {
      const swipe = this.localData
        .getCollection<SwipeAction & { id?: string }>(this.swipesKey)
        .find(entry => entry.userId === userId2 && entry.targetUserId === userId1);
      
      if (swipe) {
        if (swipe.action === 'like' || swipe.action === 'super_like') {
          // Mutual like detected
          const user1Profile = await this.getUserProfile(userId1);
          const user2Profile = await this.getUserProfile(userId2);
          
          if (user1Profile && user2Profile) {
            return {
              id: `${userId1}_${userId2}`,
              user1Id: userId1,
              user2Id: userId2,
              user1Profile,
              user2Profile,
              matchedAt: new Date(),
              initiatedBy: action === 'super_like' ? userId1 : userId2,
              isSuperLike: action === 'super_like'
            };
          }
        }
      }
      return null;
    } catch (error) {
      console.error('Error checking for match:', error);
      return null;
    }
  }

  private async createMatch(match: Match): Promise<void> {
    try {
      const matches = this.localData.getCollection<Match>(this.matchesKey);
      const existingIndex = matches.findIndex(entry => entry.id === match.id);
      if (existingIndex === -1) {
        matches.push(match);
      } else {
        matches[existingIndex] = match;
      }
      this.localData.setCollection(this.matchesKey, matches);

      this.updateUserMatches(match.user1Id, match.user2Id, true);
      this.updateUserMatches(match.user2Id, match.user1Id, true);

      // Refresh matches list
      this.loadMatches();
    } catch (error) {
      console.error('Error creating match:', error);
      throw error;
    }
  }

  private async getUserProfile(userId: string): Promise<UserProfile | null> {
    try {
      return this.localData.getCollection<UserProfile>(this.usersKey)
        .find(user => user.uid === userId) || null;
    } catch (error) {
      console.error('Error getting user profile:', error);
      return null;
    }
  }

  private async loadMatches(): Promise<void> {
    const currentUser = this.authService.currentUser;
    if (!currentUser) return;

    try {
      const userMatches = this.localData
        .getCollection<Match>(this.matchesKey)
        .filter(match => match.user1Id === currentUser.uid || match.user2Id === currentUser.uid)
        .map(match => ({
          ...match,
          matchedAt: new Date(match.matchedAt)
        }));

      userMatches.sort((a, b) => new Date(b.matchedAt).getTime() - new Date(a.matchedAt).getTime());
      
      this.matches.next(userMatches);
    } catch (error) {
      console.error('Error loading matches:', error);
    }
  }

  moveToNextUser(): void {
    const currentIndex = this.currentSwipeIndex.value;
    const matches = this.potentialMatches.value;
    
    if (currentIndex < matches.length - 1) {
      this.currentSwipeIndex.next(currentIndex + 1);
    } else {
      // Load more matches if available
      this.loadPotentialMatches();
    }
  }

  getCurrentUser(): SwipeUser | null {
    const matches = this.potentialMatches.value;
    const currentIndex = this.currentSwipeIndex.value;
    
    if (currentIndex < matches.length) {
      return matches[currentIndex];
    }
    
    return null;
  }

  async unmatchUser(matchId: string, otherUserId: string): Promise<void> {
    const currentUser = this.authService.currentUser;
    if (!currentUser) throw new Error('User not logged in');

    try {
      // Delete match
      const matches = this.localData.getCollection<Match>(this.matchesKey);
      this.localData.setCollection(this.matchesKey, matches.filter(match => match.id !== matchId));

      this.updateUserMatches(currentUser.uid, otherUserId, false);
      this.updateUserMatches(otherUserId, currentUser.uid, false);

      // Refresh matches
      this.loadMatches();
    } catch (error) {
      console.error('Error unmatching user:', error);
      throw error;
    }
  }

  getMatchWithUser(userId: string): Observable<Match | null> {
    const currentUser = this.authService.currentUser;
    if (!currentUser) {
      return from([null]);
    }

    const matchId1 = `${currentUser.uid}_${userId}`;
    const matchId2 = `${userId}_${currentUser.uid}`;

    return from(this.getMatchById(matchId1).then(match => {
      if (match) return match;
      return this.getMatchById(matchId2);
    }));
  }

  private async getMatchById(matchId: string): Promise<Match | null> {
    try {
      const match = this.localData.getCollection<Match>(this.matchesKey)
        .find(entry => entry.id === matchId);
      return match || null;
    } catch (error) {
      console.error('Error getting match by ID:', error);
      return null;
    }
  }

  private updateUserMatches(userId: string, matchUserId: string, add: boolean): void {
    const users = this.localData.getCollection<UserProfile & { password?: string; matches?: string[] }>(this.usersKey);
    const index = users.findIndex(user => user.uid === userId);
    if (index === -1) return;
    const matches = new Set(users[index].matches || []);
    if (add) {
      matches.add(matchUserId);
    } else {
      matches.delete(matchUserId);
    }
    users[index] = { ...users[index], matches: Array.from(matches) };
    this.localData.setCollection(this.usersKey, users);
    if (this.authService.currentUser?.uid === userId) {
      this.authService.updateProfile({ matches: Array.from(matches) }).catch(() => undefined);
    }
  }
}
