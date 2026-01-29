import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { AuthService } from '../services/auth.service';

interface DailyPick {
  id: string;
  name: string;
  age: number;
  city: string;
  bio: string;
  interests: string[];
  profilePicture?: string;
  compatibilityScore: number;
}

interface ActivityReward {
  id: string;
  title: string;
  description: string;
  points: number;
  isCompleted: boolean;
}

@Component({
  selector: 'app-retention',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './retention.component.html',
  styleUrls: ['./retention.component.css']
})
export class RetentionComponent implements OnInit {
  currentUser: any;
  dailyPicks: DailyPick[] = [];
  activityRewards: ActivityReward[] = [];
  streakCount = 0;
  weeklyGoals = 0;
  isLoading = false;

  constructor(
    private authService: AuthService,
    private router: Router
  ) {}

  ngOnInit() {
    this.currentUser = this.authService.currentUser;
    if (!this.currentUser) {
      this.router.navigate(['/login']);
      return;
    }

    this.loadRetentionData();
  }

  loadRetentionData() {
    this.isLoading = true;

    // Mock data - replace with real data in production
    this.dailyPicks = [
      {
        id: '1',
        name: 'Sophia',
        age: 26,
        city: 'New York',
        bio: 'Love exploring new places and trying new foods. Looking for someone to share adventures with.',
        interests: ['Travel', 'Food', 'Photography'],
        compatibilityScore: 92,
        profilePicture: ''
      },
      {
        id: '2',
        name: 'Emma',
        age: 24,
        city: 'Brooklyn',
        bio: 'Book lover, coffee enthusiast, and yoga practitioner. Seeking meaningful connections.',
        interests: ['Reading', 'Yoga', 'Coffee'],
        compatibilityScore: 88,
        profilePicture: ''
      },
      {
        id: '3',
        name: 'Olivia',
        age: 28,
        city: 'Manhattan',
        bio: 'Tech professional who loves art galleries and live music. Let\'s create something beautiful together.',
        interests: ['Art', 'Music', 'Tech'],
        compatibilityScore: 85,
        profilePicture: ''
      }
    ];

    this.activityRewards = [
      {
        id: '1',
        title: 'Complete your profile',
        description: 'Add at least 3 more photos to unlock 50 points',
        points: 50,
        isCompleted: true
      },
      {
        id: '2',
        title: 'Send 5 messages',
        description: 'Start conversations with 5 matches',
        points: 30,
        isCompleted: false
      },
      {
        id: '3',
        title: 'Daily login streak',
        description: 'Login 7 days in a row for a bonus',
        points: 100,
        isCompleted: false
      },
      {
        id: '4',
        title: 'Verify your profile',
        description: 'Get verified to earn a trust badge',
        points: 75,
        isCompleted: false
      }
    ];

    this.streakCount = 3;
    this.weeklyGoals = 2;
    this.isLoading = false;
  }

  viewProfile(pick: DailyPick) {
    this.router.navigate(['/profile'], { state: { data: pick } });
  }

  startChat(pick: DailyPick) {
    this.router.navigate(['/chat'], { state: { user: pick } });
  }

  getStreakMessage(): string {
    if (this.streakCount === 0) return 'Start your streak today!';
    if (this.streakCount < 3) return 'Great start! Keep going.';
    if (this.streakCount < 7) return 'You\'re on fire!';
    return 'Amazing! You\'re a streak master!';
  }

  getWeeklyProgress(): number {
    return (this.weeklyGoals / 5) * 100;
  }

  getRewardProgress(): number {
    const completed = this.activityRewards.filter(r => r.isCompleted).length;
    return (completed / this.activityRewards.length) * 100;
  }

  getTotalPoints(): number {
    return this.activityRewards
      .filter(r => r.isCompleted)
      .reduce((total, reward) => total + reward.points, 0);
  }

  goToVerification() {
    this.router.navigate(['/verification']);
  }

  goToPremium() {
    this.router.navigate(['/premium']);
  }

  getCompatibilityColor(score: number): string {
    if (score >= 90) return '#10b981';
    if (score >= 80) return '#3b82f6';
    if (score >= 70) return '#f59e0b';
    return '#ef4444';
  }

  getInterestCount(interests: string[]): number {
    return interests.length;
  }
}
