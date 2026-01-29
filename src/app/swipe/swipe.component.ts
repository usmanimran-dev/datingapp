import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { MatchingService, SwipeUser, Match } from '../services/matching.service';
import { AuthService } from '../services/auth.service';
import { Subscription } from 'rxjs';

@Component({
  selector: 'app-swipe',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './swipe.component.html',
  styleUrls: ['./swipe.component.css']
})
export class SwipeComponent implements OnInit, OnDestroy {
  currentUser: SwipeUser | null = null;
  isLoading = true;
  errorMessage = '';
  
  private subscriptions: Subscription[] = [];

  constructor(
    private matchingService: MatchingService,
    private authService: AuthService,
    private router: Router
  ) {}

  ngOnInit() {
    if (!this.authService.isLoggedIn) {
      this.router.navigate(['/login']);
      return;
    }

    this.loadPotentialMatches();
  }

  ngOnDestroy() {
    this.subscriptions.forEach(sub => sub.unsubscribe());
  }

  async loadPotentialMatches() {
    this.isLoading = true;
    this.errorMessage = '';

    try {
      await this.matchingService.loadPotentialMatches();
      this.updateCurrentUser();
    } catch (error: any) {
      this.errorMessage = 'Failed to load matches. Please try again.';
      console.error('Error loading matches:', error);
    } finally {
      this.isLoading = false;
    }
  }

  private updateCurrentUser() {
    this.currentUser = this.matchingService.getCurrentUser();
    
    // Subscribe to changes
    const swipeSub = this.matchingService.currentSwipeIndex$.subscribe(() => {
      this.currentUser = this.matchingService.getCurrentUser();
    });

    this.subscriptions.push(swipeSub);
  }

  async onLike() {
    if (!this.currentUser) return;

    try {
      const match = await this.matchingService.swipeUser(
        this.currentUser.uid, 
        'like'
      );

      if (match) {
        this.showMatchNotification(match);
      }
    } catch (error: any) {
      this.errorMessage = 'Failed to process like. Please try again.';
      console.error('Error liking user:', error);
    }
  }

  async onSuperLike() {
    if (!this.currentUser) return;

    try {
      const match = await this.matchingService.swipeUser(
        this.currentUser.uid, 
        'super_like'
      );

      if (match) {
        this.showMatchNotification(match);
      }
    } catch (error: any) {
      this.errorMessage = 'Failed to process super like. Please try again.';
      console.error('Error super liking user:', error);
    }
  }

  async onDislike() {
    if (!this.currentUser) return;

    try {
      await this.matchingService.swipeUser(
        this.currentUser.uid, 
        'dislike'
      );
    } catch (error: any) {
      this.errorMessage = 'Failed to process dislike. Please try again.';
      console.error('Error disliking user:', error);
    }
  }

  showMatchNotification(match: Match) {
    const otherUser = match.user1Id === this.authService.currentUser?.uid 
      ? match.user2Profile 
      : match.user1Profile;

    // Create a simple notification (in real app, use a proper notification system)
    const message = match.isSuperLike 
      ? `It's a Super Match! You and ${otherUser.name} liked each other!`
      : `It's a Match! You and ${otherUser.name} liked each other!`;

    alert(message);
    
    // Navigate to chat after a short delay
    setTimeout(() => {
      this.router.navigate(['/chat'], { state: { user: otherUser } });
    }, 2000);
  }

  viewProfile() {
    if (!this.currentUser) return;
    
    this.router.navigate(['/profile'], { 
      state: { data: this.currentUser } 
    });
  }

  refreshMatches() {
    this.loadPotentialMatches();
  }

  getAgeText(age?: number): string {
    return age ? `${age} years old` : 'Age not specified';
  }

  getDistanceText(distance?: number): string {
    if (!distance) return '';
    return distance < 1 ? 'Less than 1 mile away' : `${Math.round(distance)} miles away`;
  }

  getCompatibilityText(score?: number): string {
    if (!score) return '';
    if (score >= 80) return 'Excellent Match';
    if (score >= 60) return 'Great Match';
    if (score >= 40) return 'Good Match';
    return 'Possible Match';
  }

  getCompatibilityColor(score?: number): string {
    if (!score) return '#ccc';
    if (score >= 80) return '#22c55e';
    if (score >= 60) return '#3b82f6';
    if (score >= 40) return '#f59e0b';
    return '#ef4444';
  }

  hasCommonInterests(interests?: string[]): boolean {
    return interests ? interests.length > 0 : false;
  }

  getLimitedInterests(interests?: string[]): string[] {
    if (!interests) return [];
    return interests.slice(0, 3);
  }

  getMoreInterestsCount(interests?: string[]): number {
    if (!interests) return 0;
    return Math.max(0, interests.length - 3);
  }
}
