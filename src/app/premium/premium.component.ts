import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { MonetizationService, SubscriptionPlan, CoinPackage, Boost } from '../services/monetization.service';
import { AuthService } from '../services/auth.service';
import { Subscription } from 'rxjs';

@Component({
  selector: 'app-premium',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './premium.component.html',
  styleUrls: ['./premium.component.css']
})
export class PremiumComponent implements OnInit {
  currentUser: any;
  subscriptionPlans: SubscriptionPlan[] = [];
  coinPackages: CoinPackage[] = [];
  activeBoosts: Boost[] = [];
  currentSubscription: any = null;
  userCoins = 0;
  superLikeCount = 0;
  
  isLoading = false;
  selectedPlan: SubscriptionPlan | null = null;
  showPaymentModal = false;
  paymentType: 'subscription' | 'coins' | 'boost' | 'super_likes' = 'subscription';
  selectedAmount = 0;

  private subscriptions: Subscription[] = [];

  constructor(
    public monetizationService: MonetizationService,
    private authService: AuthService,
    private router: Router
  ) {}

  async ngOnInit() {
    this.currentUser = this.authService.currentUser;
    if (!this.currentUser) {
      this.router.navigate(['/login']);
      return;
    }

    this.loadMonetizationData();
  }

  getBoostProgress(boost: Boost): number {
    const total = boost.endDate.getTime() - boost.startDate.getTime();
    const remaining = boost.endDate.getTime() - Date.now();
    if (total <= 0) return 0;
    return Math.max(0, Math.min(100, (remaining / total) * 100));
  }

  getPurchaseItemName(): string {
    switch (this.paymentType) {
      case 'subscription':
        return this.selectedPlan ? `${this.selectedPlan.name} Plan` : 'Subscription';
      case 'coins':
        return 'Coin Package';
      case 'boost':
        return 'Profile Boost';
      case 'super_likes':
        return 'Super Likes (5)';
      default:
        return 'Purchase';
    }
  }

  ngOnDestroy() {
    this.subscriptions.forEach(sub => sub.unsubscribe());
  }

  loadMonetizationData() {
    this.subscriptionPlans = this.monetizationService.getSubscriptionPlans();
    this.coinPackages = this.monetizationService.getCoinPackages();

    // Subscribe to monetization data
    const subscriptionSub = this.monetizationService.currentSubscription$.subscribe(sub => {
      this.currentSubscription = sub;
    });

    const boostsSub = this.monetizationService.activeBoosts$.subscribe(boosts => {
      this.activeBoosts = boosts;
    });

    const coinsSub = this.monetizationService.userCoins$.subscribe(coins => {
      this.userCoins = coins;
    });

    this.subscriptions.push(subscriptionSub, boostsSub, coinsSub);

    // Check subscription status
    this.monetizationService.checkSubscriptionStatus();
  }

  selectPlan(plan: SubscriptionPlan) {
    this.selectedPlan = plan;
    this.paymentType = 'subscription';
    this.selectedAmount = plan.price;
    this.showPaymentModal = true;
  }

  selectCoinPackage(pkg: CoinPackage) {
    this.paymentType = 'coins';
    this.selectedAmount = pkg.price;
    this.showPaymentModal = true;
  }

  purchaseBoost(type: 'profile' | 'super_like' | 'read_receipts') {
    this.paymentType = 'boost';
    this.selectedAmount = this.monetizationService.getBoostPrice(type);
    this.showPaymentModal = true;
  }

  purchaseSuperLikes() {
    this.paymentType = 'super_likes';
    this.selectedAmount = this.monetizationService.getSuperLikePrice() * 5; // 5 super likes
    this.showPaymentModal = true;
  }

  async processPayment() {
    this.isLoading = true;

    try {
      switch (this.paymentType) {
        case 'subscription':
          if (this.selectedPlan) {
            await this.monetizationService.createSubscription(this.selectedPlan.id);
            alert('Subscription activated successfully!');
          }
          break;

        case 'coins':
          // This would integrate with actual payment processor
          alert('Coin purchase completed!');
          break;

        case 'boost':
          await this.monetizationService.purchaseBoost('profile');
          alert('Profile boost activated!');
          break;

        case 'super_likes':
          await this.monetizationService.purchaseSuperLikes(5);
          alert('Super likes purchased!');
          break;
      }

      this.showPaymentModal = false;
      this.selectedPlan = null;
    } catch (error: any) {
      alert('Payment failed: ' + error.message);
    } finally {
      this.isLoading = false;
    }
  }

  async cancelSubscription() {
    if (!confirm('Are you sure you want to cancel your subscription? You\'ll keep access until the end of your billing period.')) {
      return;
    }

    try {
      await this.monetizationService.cancelSubscription();
      alert('Subscription cancelled successfully.');
    } catch (error: any) {
      alert('Failed to cancel subscription: ' + error.message);
    }
  }

  closePaymentModal() {
    this.showPaymentModal = false;
    this.selectedPlan = null;
    this.selectedAmount = 0;
  }

  hasFeature(feature: string): boolean {
    return this.monetizationService.hasPremiumFeature(feature);
  }

  isBoostActive(type: 'profile' | 'super_like' | 'read_receipts'): boolean {
    return this.monetizationService.isBoostActive(type);
  }

  getSuperLikeLimit(): number {
    return this.monetizationService.getDailySuperLikeLimit();
  }

  getBoostLimit(): number {
    return this.monetizationService.getDailyBoostLimit();
  }

  formatPrice(amount: number): string {
    return this.monetizationService.formatPrice(amount);
  }

  getSubscriptionStatus(): string {
    if (!this.currentSubscription) return 'Free';
    
    switch (this.currentSubscription.status) {
      case 'active':
        return 'Active';
      case 'cancelled':
        return 'Cancelled';
      case 'expired':
        return 'Expired';
      case 'trial':
        return 'Trial';
      default:
        return 'Unknown';
    }
  }

  getSubscriptionEndDate(): string {
    if (!this.currentSubscription) return '';
    
    return this.currentSubscription.endDate.toLocaleDateString();
  }

  hasActiveSubscription(): boolean {
    if (!this.currentSubscription) return false;
    return this.currentSubscription.endDate > new Date();
  }

  getBoostEndTime(boost: Boost): string {
    return boost.endDate.toLocaleTimeString();
  }

  getRemainingTime(boost: Boost): string {
    const now = new Date();
    const diff = boost.endDate.getTime() - now.getTime();
    
    if (diff <= 0) return 'Expired';
    
    const hours = Math.floor(diff / (1000 * 60 * 60));
    const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
    
    if (hours > 0) {
      return `${hours}h ${minutes}m`;
    } else {
      return `${minutes}m`;
    }
  }

  getTotalCoinsWithBonus(pkg: CoinPackage): number {
    return pkg.coins + (pkg.bonus || 0);
  }

  getBonusPercentage(pkg: CoinPackage): number {
    if (!pkg.bonus) return 0;
    return Math.round((pkg.bonus / pkg.coins) * 100);
  }

  navigateToVerification() {
    this.router.navigate(['/verification']);
  }

  navigateToNotifications() {
    this.router.navigate(['/notifications']);
  }

  getPremiumFeatures(): { icon: string; title: string; description: string; available: boolean }[] {
    return [
      {
        icon: '❤️',
        title: 'Unlimited Likes',
        description: 'Swipe right without limits',
        available: this.hasFeature('Unlimited likes')
      },
      {
        icon: '⭐',
        title: 'Super Likes',
        description: `Stand out with ${this.getSuperLikeLimit() === -1 ? 'unlimited' : this.getSuperLikeLimit()} super likes per day`,
        available: this.hasFeature('Super Likes') || this.getSuperLikeLimit() > 1
      },
      {
        icon: '🚀',
        title: 'Profile Boosts',
        description: `Get ${this.getBoostLimit() === -1 ? 'unlimited' : this.getBoostLimit()} profile boosts per month`,
        available: this.hasFeature('Profile Boost') || this.getBoostLimit() > 0
      },
      {
        icon: '👁️',
        title: 'See Who Liked You',
        description: 'View everyone who liked your profile',
        available: this.hasFeature('See who liked you')
      },
      {
        icon: '✅',
        title: 'Read Receipts',
        description: 'Know when your messages are read',
        available: this.hasFeature('Read receipts')
      },
      {
        icon: '🌍',
        title: 'Passport Mode',
        description: 'Connect with people anywhere in the world',
        available: this.hasFeature('Passport mode')
      },
      {
        icon: '🔍',
        title: 'Advanced Filters',
        description: 'More detailed search preferences',
        available: this.hasFeature('Advanced filters')
      },
      {
        icon: '👑',
        title: 'Top Picks',
        description: 'Curated matches just for you',
        available: this.hasFeature('Top Picks daily')
      },
      {
        icon: '🎯',
        title: 'Priority Likes',
        description: 'Your profile is shown first',
        available: this.hasFeature('Priority support')
      },
      {
        icon: '🛡️',
        title: 'Ad-Free Experience',
        description: 'Enjoy the app without interruptions',
        available: this.hasFeature('Ad-free experience')
      }
    ];
  }

  getBoostFeatures(): { type: 'profile' | 'super_like' | 'read_receipts'; name: string; description: string; price: number; duration: string }[] {
    return [
      {
        type: 'profile',
        name: 'Profile Boost',
        description: 'Increase your profile visibility for 30 minutes',
        price: this.monetizationService.getBoostPrice('profile'),
        duration: '30 minutes'
      },
      {
        type: 'super_like',
        name: 'Super Like',
        description: 'Send a super like to stand out from the crowd',
        price: this.monetizationService.getBoostPrice('super_like'),
        duration: 'Permanent'
      },
      {
        type: 'read_receipts',
        name: 'Read Receipts',
        description: 'See when your messages are read for 7 days',
        price: this.monetizationService.getBoostPrice('read_receipts'),
        duration: '7 days'
      }
    ];
  }
}
