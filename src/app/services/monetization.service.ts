import { Injectable } from '@angular/core';
import { AuthService, UserProfile } from './auth.service';
import { LocalDataService } from './local-data.service';
import { Observable, of, BehaviorSubject } from 'rxjs';
import { map } from 'rxjs/operators';

export interface SubscriptionPlan {
  id: string;
  name: string;
  price: number;
  duration: number; // in months
  features: string[];
  isPopular?: boolean;
  stripePriceId?: string;
}

export interface UserSubscription {
  userId: string;
  planId: string;
  status: 'active' | 'cancelled' | 'expired' | 'trial';
  startDate: Date;
  endDate: Date;
  autoRenew: boolean;
  stripeSubscriptionId?: string;
  trialUsed: boolean;
}

export interface Boost {
  id: string;
  userId: string;
  type: 'profile' | 'super_like' | 'read_receipts';
  startDate: Date;
  endDate: Date;
  isActive: boolean;
  metadata?: any;
}

export interface Purchase {
  id: string;
  userId: string;
  type: 'subscription' | 'boost' | 'super_likes' | 'coins';
  amount: number;
  currency: string;
  stripePaymentIntentId?: string;
  status: 'pending' | 'completed' | 'failed' | 'refunded';
  createdAt: Date;
  metadata?: any;
}

export interface CoinPackage {
  id: string;
  name: string;
  coins: number;
  price: number;
  bonus?: number;
  stripePriceId?: string;
}

@Injectable({
  providedIn: 'root'
})
export class MonetizationService {
  private readonly subscriptionsKey = 'velora_subscriptions';
  private readonly boostsKey = 'velora_boosts';
  private readonly purchasesKey = 'velora_purchases';

  private currentSubscriptionSubject = new BehaviorSubject<UserSubscription | null>(null);
  private activeBoostsSubject = new BehaviorSubject<Boost[]>([]);
  private userCoinsSubject = new BehaviorSubject<number>(0);

  currentSubscription$ = this.currentSubscriptionSubject.asObservable();
  activeBoosts$ = this.activeBoostsSubject.asObservable();
  userCoins$ = this.userCoinsSubject.asObservable();

  constructor(
    private authService: AuthService,
    private localData: LocalDataService
  ) {
    this.loadUserMonetizationData();
  }

  // Subscription Plans
  getSubscriptionPlans(): SubscriptionPlan[] {
    return [
      {
        id: 'plus',
        name: 'Plus',
        price: 9.99,
        duration: 1,
        features: [
          'Unlimited likes',
          '5 Super Likes per month',
          '1 Profile Boost per month',
          'See who liked you',
          'Ad-free experience',
          'Basic filters'
        ]
      },
      {
        id: 'premium',
        name: 'Premium',
        price: 19.99,
        duration: 1,
        features: [
          'Everything in Plus',
          'Unlimited Super Likes',
          '3 Profile Boosts per month',
          'Advanced filters',
          'Read receipts',
          'Profile control',
          'Priority support'
        ],
        isPopular: true
      },
      {
        id: 'platinum',
        name: 'Platinum',
        price: 29.99,
        duration: 1,
        features: [
          'Everything in Premium',
          'Unlimited Profile Boosts',
          'Top profile placement',
          'Exclusive badges',
          'VIP support',
          'Early access to features'
        ]
      }
    ];
  }

  // Coin Packages
  getCoinPackages(): CoinPackage[] {
    return [
      { id: 'small', name: 'Starter', coins: 100, price: 4.99 },
      { id: 'medium', name: 'Popular', coins: 500, price: 19.99, bonus: 50 },
      { id: 'large', name: 'Value', coins: 1200, price: 39.99, bonus: 200 },
      { id: 'xlarge', name: 'Ultimate', coins: 2500, price: 79.99, bonus: 500 }
    ];
  }

  // Boost Types
  getBoostTypes(): { type: 'profile' | 'super_like' | 'read_receipts'; name: string; description: string; duration: number; price: number }[] {
    return [
      {
        type: 'profile',
        name: 'Profile Boost',
        description: 'Increase your profile visibility for 30 minutes',
        duration: 30 * 60 * 1000, // 30 minutes in milliseconds
        price: 2.99
      },
      {
        type: 'super_like',
        name: 'Super Like',
        description: 'Stand out with a Super Like',
        duration: 24 * 60 * 60 * 1000, // 24 hours
        price: 0.99
      },
      {
        type: 'read_receipts',
        name: 'Read Receipts',
        description: 'See when your messages are read',
        duration: 7 * 24 * 60 * 60 * 1000, // 7 days
        price: 4.99
      }
    ];
  }

  async createSubscription(planId: string): Promise<UserSubscription> {
    const currentUser = this.authService.currentUser;
    if (!currentUser) throw new Error('User not logged in');

    const plan = this.getSubscriptionPlans().find(p => p.id === planId);
    if (!plan) throw new Error('Invalid subscription plan');

    try {
      const subscriptionId = `${currentUser.uid}_${planId}_${Date.now()}`;
      const startDate = new Date();
      const endDate = new Date(startDate.getTime() + plan.duration * 30 * 24 * 60 * 60 * 1000);

      const subscription: UserSubscription = {
        userId: currentUser.uid,
        planId,
        status: 'active',
        startDate,
        endDate,
        autoRenew: true,
        trialUsed: false
      };

      this.localData.upsertItem(this.subscriptionsKey, {
        id: subscriptionId,
        userId: currentUser.uid,
        planId,
        status: 'active',
        startDate: new Date(),
        endDate,
        autoRenew: true,
        trialUsed: false
      } as UserSubscription & { id: string });

      // Update user profile
      await this.authService.updateProfile({
        subscription: planId as 'free' | 'plus' | 'premium' | 'platinum',
        subscriptionStatus: 'active',
        subscriptionEndDate: endDate
      });

      this.currentSubscriptionSubject.next(subscription);
      return subscription;
    } catch (error) {
      console.error('Error creating subscription:', error);
      throw new Error('Failed to create subscription');
    }
  }

  async cancelSubscription(): Promise<void> {
    const currentUser = this.authService.currentUser;
    if (!currentUser) throw new Error('User not logged in');

    const subscription = this.currentSubscriptionSubject.value;
    if (!subscription) throw new Error('No active subscription');

    try {
      this.localData.upsertItem(this.subscriptionsKey, {
        id: `${currentUser.uid}_${subscription.planId}`,
        userId: currentUser.uid,
        planId: subscription.planId,
        status: 'cancelled',
        autoRenew: false
      } as UserSubscription & { id: string });

      // Update user profile
      await this.authService.updateProfile({
        subscriptionStatus: 'cancelled'
      });

      subscription.status = 'cancelled';
      subscription.autoRenew = false;
      this.currentSubscriptionSubject.next(subscription);
    } catch (error) {
      console.error('Error cancelling subscription:', error);
      throw new Error('Failed to cancel subscription');
    }
  }

  async purchaseBoost(type: 'profile' | 'super_like' | 'read_receipts'): Promise<Boost> {
    const currentUser = this.authService.currentUser;
    if (!currentUser) throw new Error('User not logged in');

    const boostType = this.getBoostTypes().find(b => b.type === type);
    if (!boostType) throw new Error('Invalid boost type');

    try {
      const boostId = `${currentUser.uid}_${type}_${Date.now()}`;
      const startDate = new Date();
      const endDate = new Date(startDate.getTime() + boostType.duration);

      const boost: Boost = {
        id: boostId,
        userId: currentUser.uid,
        type,
        startDate,
        endDate,
        isActive: true
      };

      this.localData.upsertItem(this.boostsKey, {
        id: boostId,
        userId: currentUser.uid,
        type: 'profile',
        startDate: new Date(),
        endDate,
        isActive: true
      } as Boost & { id: string });

      const currentBoosts = this.activeBoostsSubject.value;
      this.activeBoostsSubject.next([...currentBoosts, boost]);

      return boost;
    } catch (error) {
      console.error('Error purchasing boost:', error);
      throw new Error('Failed to purchase boost');
    }
  }

  async purchaseCoins(packageId: string): Promise<number> {
    const currentUser = this.authService.currentUser;
    if (!currentUser) throw new Error('User not logged in');

    const coinPackage = this.getCoinPackages().find(p => p.id === packageId);
    if (!coinPackage) throw new Error('Invalid coin package');

    try {
      const totalCoins = coinPackage.coins + (coinPackage.bonus || 0);
      
      // Update user coins
      const users = this.localData.getCollection<UserProfile & { password?: string; coins?: number }>('velora_users');
      const index = users.findIndex(u => u.uid === currentUser.uid);
      if (index !== -1) {
        const userData = users[index];
        const currentCoins = userData.coins || 0;
        const newCoins = currentCoins + totalCoins;
        
        users[index] = { ...userData, coins: newCoins };
        this.localData.setCollection('velora_users', users);
        this.userCoinsSubject.next(newCoins);
        return newCoins;
      }

      throw new Error('User not found');
    } catch (error) {
      console.error('Error purchasing coins:', error);
      throw new Error('Failed to purchase coins');
    }
  }

  async purchaseSuperLikes(count: number): Promise<number> {
    const currentUser = this.authService.currentUser;
    if (!currentUser) throw new Error('User not logged in');

    try {
      const users = this.localData.getCollection<UserProfile & { password?: string; superLikes?: number }>('velora_users');
      const index = users.findIndex(u => u.uid === currentUser.uid);
      if (index !== -1) {
        const userData = users[index];
        const currentSuperLikes = userData.superLikes || 0;
        const newSuperLikes = currentSuperLikes + count;
        
        users[index] = { ...userData, superLikes: newSuperLikes };
        this.localData.setCollection('velora_users', users);
        return newSuperLikes;
      }

      throw new Error('User not found');
    } catch (error) {
      console.error('Error purchasing super likes:', error);
      throw new Error('Failed to purchase super likes');
    }
  }

  async useSuperLike(): Promise<boolean> {
    const currentUser = this.authService.currentUser;
    if (!currentUser) return false;

    try {
      const users = this.localData.getCollection<UserProfile & { password?: string; superLikes?: number }>('velora_users');
      const index = users.findIndex(u => u.uid === currentUser.uid);
      if (index !== -1) {
        const userData = users[index];
        const currentSuperLikes = userData.superLikes || 0;
        
        if (currentSuperLikes > 0) {
          users[index] = { ...userData, superLikes: currentSuperLikes - 1 };
          this.localData.setCollection('velora_users', users);
          return true;
        }
      }

      return false;
    } catch (error) {
      console.error('Error using super like:', error);
      return false;
    }
  }

  async useCoins(amount: number): Promise<boolean> {
    const currentUser = this.authService.currentUser;
    if (!currentUser) return false;

    try {
      const users = this.localData.getCollection<UserProfile & { password?: string; coins?: number }>('velora_users');
      const index = users.findIndex(u => u.uid === currentUser.uid);
      if (index !== -1) {
        const userData = users[index];
        const currentCoins = userData.coins || 0;
        
        if (currentCoins >= amount) {
          users[index] = { ...userData, coins: currentCoins - amount };
          this.localData.setCollection('velora_users', users);
          this.userCoinsSubject.next(currentCoins - amount);
          return true;
        }
      }

      return false;
    } catch (error) {
      console.error('Error using coins:', error);
      return false;
    }
  }

  hasPremiumFeature(feature: string): boolean {
    const subscription = this.currentSubscriptionSubject.value;
    if (!subscription) return false;

    const plan = this.getSubscriptionPlans().find(p => p.id === subscription.planId);
    return plan ? plan.features.includes(feature) : false;
  }

  isBoostActive(type: 'profile' | 'super_like' | 'read_receipts'): boolean {
    const boosts = this.activeBoostsSubject.value;
    const now = new Date();
    return boosts.some(boost => 
      boost.type === type && 
      boost.isActive && 
      boost.endDate > now
    );
  }

  getSuperLikeCount(): number {
    const currentUser = this.authService.currentUser;
    return currentUser?.superLikes || 0;
  }

  getCoinCount(): number {
    return this.userCoinsSubject.value;
  }

  private async loadUserMonetizationData(): Promise<void> {
    const currentUser = this.authService.currentUser;
    if (!currentUser) return;

    try {
      // Load subscription
      const subscriptions = this.localData.getCollection<UserSubscription & { id?: string }>(this.subscriptionsKey);
      const userSubscription = subscriptions.find(s => s.userId === currentUser.uid && s.status === 'active');
      if (userSubscription) {
        this.currentSubscriptionSubject.next(userSubscription);
      }

      // Load active boosts
      const boosts = this.localData.getCollection<Boost & { id?: string }>(this.boostsKey);
      const activeBoosts = boosts.filter(b => 
        b.userId === currentUser.uid && 
        b.isActive && 
        new Date(b.endDate) > new Date()
      );
      this.activeBoostsSubject.next(activeBoosts);

      // Load user coins
      const users = this.localData.getCollection<UserProfile & { password?: string; coins?: number }>('velora_users');
      const user = users.find(u => u.uid === currentUser.uid);
      if (user) {
        this.userCoinsSubject.next(user.coins || 0);
      }
    } catch (error) {
      console.error('Error loading user monetization data:', error);
    }
  }

  async checkSubscriptionStatus(): Promise<void> {
    const subscription = this.currentSubscriptionSubject.value;
    if (!subscription) return;

    if (subscription.status === 'active' && new Date() > new Date(subscription.endDate)) {
      // Subscription expired
      this.localData.upsertItem(this.subscriptionsKey, {
        id: `${subscription.userId}_${subscription.planId}`,
        userId: subscription.userId,
        planId: subscription.planId,
        status: 'expired',
        autoRenew: false
      } as UserSubscription & { id: string });

      // Update user profile
      await this.authService.updateProfile({
        subscriptionStatus: 'expired'
      });

      subscription.status = 'expired';
      this.currentSubscriptionSubject.next(subscription);
    }
  }

  private async createPurchaseRecord(
    type: 'subscription' | 'boost' | 'super_likes' | 'coins',
    amount: number,
    metadata?: any
  ): Promise<void> {
    const currentUser = this.authService.currentUser;
    if (!currentUser) throw new Error('User not logged in');

    try {
      const purchaseId = `${currentUser.uid}_${type}_${Date.now()}`;
      const purchase: Purchase & { id: string } = {
        id: purchaseId,
        userId: currentUser.uid,
        type,
        amount,
        currency: 'USD',
        status: 'completed',
        createdAt: new Date(),
        metadata
      };

      this.localData.upsertItem(this.purchasesKey, purchase);
    } catch (error) {
      console.error('Error creating purchase record:', error);
    }
  }

  // Helper methods
  getSubscriptionPrice(planId: string): number {
    const plan = this.getSubscriptionPlans().find(p => p.id === planId);
    return plan ? plan.price : 0;
  }

  getCoinPackagePrice(packageId: string): number {
    const pkg = this.getCoinPackages().find(p => p.id === packageId);
    return pkg ? pkg.price : 0;
  }

  formatPrice(amount: number): string {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD'
    }).format(amount);
  }

  getBoostPrice(type: 'profile' | 'super_like' | 'read_receipts'): number {
    const boostType = this.getBoostTypes().find(b => b.type === type);
    return boostType ? boostType.price : 0;
  }

  getSuperLikePrice(): number {
    return 0.99;
  }

  getDailySuperLikeLimit(): number {
    const subscription = this.currentSubscriptionSubject.value;
    if (!subscription) return 1;
    
    const plan = this.getSubscriptionPlans().find(p => p.id === subscription.planId);
    if (!plan) return 1;
    
    if (plan.id === 'plus') return 5;
    if (plan.id === 'premium' || plan.id === 'platinum') return Infinity;
    return 1;
  }

  getDailyBoostLimit(): number {
    const subscription = this.currentSubscriptionSubject.value;
    if (!subscription) return 0;
    
    const plan = this.getSubscriptionPlans().find(p => p.id === subscription.planId);
    if (!plan) return 0;
    
    if (plan.id === 'plus') return 1;
    if (plan.id === 'premium') return 3;
    if (plan.id === 'platinum') return Infinity;
    return 0;
  }
}
