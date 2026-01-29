import { Injectable } from '@angular/core';
import { BehaviorSubject } from 'rxjs';
import { AuthService, UserProfile } from './auth.service';
import { LocalDataService } from './local-data.service';

export interface Notification {
  id: string;
  userId: string;
  type: 'match' | 'message' | 'like' | 'super_like' | 'profile_view' | 'system' | 'verification' | 'safety';
  title: string;
  message: string;
  data?: any;
  isRead: boolean;
  readAt?: Date;
  createdAt: Date;
  expiresAt?: Date;
  priority: 'low' | 'medium' | 'high';
  actionUrl?: string;
  actionText?: string;
}

export interface NotificationPreferences {
  pushEnabled: boolean;
  emailEnabled: boolean;
  inAppEnabled: boolean;
  matchNotifications: boolean;
  messageNotifications: boolean;
  likeNotifications: boolean;
  profileViewNotifications: boolean;
  dailyDigest: boolean;
  quietHours: {
    enabled: boolean;
    start: string;
    end: string;
  };
}

export interface PushSubscription {
  id?: string;
  userId: string;
  endpoint: string;
  keys: {
    p256dh: string;
    auth: string;
  };
  createdAt: Date;
}

@Injectable({
  providedIn: 'root'
})
export class NotificationService {
  private readonly notificationsKey = 'velora_notifications';
  private readonly pushSubscriptionsKey = 'velora_push_subscriptions';

  private notificationsSubject = new BehaviorSubject<Notification[]>([]);
  private unreadCountSubject = new BehaviorSubject<number>(0);

  notifications$ = this.notificationsSubject.asObservable();
  unreadCount$ = this.unreadCountSubject.asObservable();

  constructor(
    private authService: AuthService,
    private localData: LocalDataService
  ) {
    this.requestNotificationPermission();
  }

  async requestNotificationPermission(): Promise<boolean> {
    if (!('Notification' in window)) {
      console.log('This browser does not support notifications');
      return false;
    }

    if (Notification.permission === 'granted') {
      return true;
    }

    if (Notification.permission !== 'denied') {
      const permission = await Notification.requestPermission();
      return permission === 'granted';
    }

    return false;
  }

  async createNotification(
    userId: string,
    type: Notification['type'],
    title: string,
    message: string,
    data?: any,
    priority: Notification['priority'] = 'medium',
    actionUrl?: string,
    actionText?: string
  ): Promise<void> {
    try {
      const notificationId = `${userId}_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
      
      const notification: Notification = {
        id: notificationId,
        userId,
        type,
        title,
        message,
        data,
        isRead: false,
        createdAt: new Date(),
        expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000), // 30 days
        priority,
        actionUrl,
        actionText
      };

      this.localData.addItem(this.notificationsKey, notification);
      this.refreshNotifications(userId);

      // Send push notification if enabled
      await this.sendPushNotification(userId, notification);

    } catch (error) {
      console.error('Error creating notification:', error);
    }
  }

  async createMatchNotification(user1Id: string, user2Id: string, user2Name: string, isSuperLike: boolean = false): Promise<void> {
    const title = isSuperLike ? 'Super Match! 💫' : 'New Match! 💕';
    const message = isSuperLike 
      ? `You and ${user2Name} super liked each other!`
      : `You and ${user2Name} liked each other!`;

    await this.createNotification(
      user1Id,
      'match',
      title,
      message,
      { matchedUserId: user2Id, matchedUserName: user2Name, isSuperLike },
      'high',
      '/chat',
      'Start Chatting'
    );

    await this.createNotification(
      user2Id,
      'match',
      title,
      message,
      { matchedUserId: user1Id, matchedUserName: user2Name, isSuperLike },
      'high',
      '/chat',
      'Start Chatting'
    );
  }

  async createMessageNotification(conversationId: string, senderId: string, senderName: string, receiverId: string, messageText: string): Promise<void> {
    await this.createNotification(
      receiverId,
      'message',
      `New message from ${senderName}`,
      messageText.length > 50 ? messageText.substring(0, 50) + '...' : messageText,
      { conversationId, senderId, senderName },
      'medium',
      '/chat',
      'Reply'
    );
  }

  async createLikeNotification(likedUserId: string, likerName: string, likerId: string, isSuperLike: boolean = false): Promise<void> {
    const type = isSuperLike ? 'super_like' : 'like';
    const title = isSuperLike ? 'Super Like! ⭐' : 'New Like! ❤️';
    const message = `${likerName} ${isSuperLike ? 'super liked' : 'liked'} your profile!`;

    await this.createNotification(
      likedUserId,
      type,
      title,
      message,
      { likerId, likerName, isSuperLike },
      isSuperLike ? 'high' : 'medium',
      '/swipe',
      'View Profile'
    );
  }

  async createProfileViewNotification(viewedUserId: string, viewerName: string, viewerId: string): Promise<void> {
    await this.createNotification(
      viewedUserId,
      'profile_view',
      'Profile Viewed 👀',
      `${viewerName} viewed your profile`,
      { viewerId, viewerName },
      'low',
      '/swipe',
      'View Profile'
    );
  }

  async createVerificationNotification(userId: string, status: 'approved' | 'rejected', reason?: string): Promise<void> {
    const title = status === 'approved' ? 'Verification Approved! ✅' : 'Verification Rejected ❌';
    const message = status === 'approved' 
      ? 'Your profile has been verified. You now have a blue badge!'
      : `Your verification was rejected. Reason: ${reason || 'Not specified'}`;

    await this.createNotification(
      userId,
      'verification',
      title,
      message,
      { status, reason },
      status === 'approved' ? 'high' : 'medium',
      '/profile',
      'View Profile'
    );
  }

  async createSafetyNotification(userId: string, type: 'report' | 'block', details: string): Promise<void> {
    const title = type === 'report' ? 'Safety Report Received' : 'User Blocked';
    const message = type === 'report' 
      ? `A safety report has been submitted regarding your activity. ${details}`
      : `You have blocked a user. ${details}`;

    await this.createNotification(
      userId,
      'safety',
      title,
      message,
      { type, details },
      'high'
    );
  }

  async createSystemNotification(userId: string, title: string, message: string, actionUrl?: string): Promise<void> {
    await this.createNotification(
      userId,
      'system',
      title,
      message,
      {},
      'medium',
      actionUrl
    );
  }

  async markAsRead(notificationId: string): Promise<void> {
    try {
      this.localData.updateItem<Notification>(this.notificationsKey, notificationId, {
        isRead: true,
        readAt: new Date()
      });
      this.refreshNotificationsForCurrentUser();
    } catch (error) {
      console.error('Error marking notification as read:', error);
    }
  }

  async markAllAsRead(userId: string): Promise<void> {
    try {
      const notifications = this.getNotificationsForUser(userId).map(notification => ({
        ...notification,
        isRead: true,
        readAt: new Date()
      }));
      const otherNotifications = this.getOtherNotifications(userId);
      this.localData.setCollection(this.notificationsKey, [...notifications, ...otherNotifications]);
      this.refreshNotifications(userId);
    } catch (error) {
      console.error('Error marking all notifications as read:', error);
    }
  }

  async deleteNotification(notificationId: string): Promise<void> {
    try {
      this.localData.removeItem(this.notificationsKey, notificationId);
      this.refreshNotificationsForCurrentUser();
    } catch (error) {
      console.error('Error deleting notification:', error);
    }
  }

  async clearExpiredNotifications(): Promise<void> {
    try {
      const now = new Date().getTime();
      const remaining = this.localData
        .getCollection<Notification>(this.notificationsKey)
        .filter(notification => !notification.expiresAt || notification.expiresAt.getTime() > now);
      this.localData.setCollection(this.notificationsKey, remaining);
      this.refreshNotificationsForCurrentUser();
    } catch (error) {
      console.error('Error clearing expired notifications:', error);
    }
  }

  subscribeToNotifications(userId: string): void {
    this.refreshNotifications(userId);
  }

  unsubscribeFromNotifications(): void {
    return;
  }

  private async sendPushNotification(userId: string, notification: Notification): Promise<void> {
    try {
      // Get user's notification preferences
      const userData = this.getUserProfile(userId);
      if (!userData) return;

      const preferences = userData.notificationPreferences as NotificationPreferences;

      if (!preferences?.pushEnabled) return;

      // Check quiet hours
      if (preferences?.quietHours?.enabled) {
        const now = new Date();
        const currentTime = now.getHours() * 60 + now.getMinutes();
        const [startHour, startMin] = preferences.quietHours.start.split(':').map(Number);
        const [endHour, endMin] = preferences.quietHours.end.split(':').map(Number);
        const startTime = startHour * 60 + startMin;
        const endTime = endHour * 60 + endMin;

        if (currentTime >= startTime && currentTime <= endTime) {
          return;
        }
      }

      // Get push subscriptions for the user
      const subscriptions = this.localData
        .getCollection<PushSubscription>(this.pushSubscriptionsKey)
        .filter(sub => sub.userId === userId);

      if (subscriptions.length === 0) return;

      // Send push notification using web push API
      // This would typically be handled by a backend service
      if ('serviceWorker' in navigator && 'PushManager' in window) {
        const registration = await navigator.serviceWorker.ready;
        
        // In a real implementation, you would send this to your backend
        // which would then use the subscription to send the push notification
        console.log('Push notification would be sent:', {
          userId,
          title: notification.title,
          message: notification.message,
          data: notification.data
        });
      }

    } catch (error) {
      console.error('Error sending push notification:', error);
    }
  }

  async subscribeToPushNotifications(): Promise<boolean> {
    try {
      if (!('serviceWorker' in navigator) || !('PushManager' in window)) {
        return false;
      }

      const registration = await navigator.serviceWorker.ready;
      const subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: this.urlBase64ToUint8Array('YOUR_VAPID_PUBLIC_KEY') as BufferSource // Replace with actual VAPID key
      });

      const currentUser = this.authService.currentUser;
      if (!currentUser) return false;

      this.localData.addItem(this.pushSubscriptionsKey, {
        userId: currentUser.uid,
        endpoint: subscription.endpoint,
        keys: {
          p256dh: subscription.toJSON().keys?.['p256dh'] || '',
          auth: subscription.toJSON().keys?.['auth'] || ''
        },
        createdAt: new Date()
      } as PushSubscription);

      return true;
    } catch (error) {
      console.error('Error subscribing to push notifications:', error);
      return false;
    }
  }

  private urlBase64ToUint8Array(base64String: string): Uint8Array {
    const padding = '='.repeat((4 - base64String.length % 4) % 4);
    const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
    const rawData = window.atob(base64);
    const outputArray = new Uint8Array(rawData.length);
    
    for (let i = 0; i < rawData.length; ++i) {
      outputArray[i] = rawData.charCodeAt(i);
    }
    
    return outputArray;
  }

  async updateNotificationPreferences(preferences: Partial<NotificationPreferences>): Promise<void> {
    const currentUser = this.authService.currentUser;
    if (!currentUser) throw new Error('User not logged in');

    await this.authService.updateProfile({
      notificationPreferences: preferences
    });
  }

  async getNotificationPreferences(): Promise<NotificationPreferences | null> {
    const currentUser = this.authService.currentUser;
    if (!currentUser) return null;

    const defaults = this.getDefaultPreferences();
    const userPrefs = currentUser.notificationPreferences || {};
    return {
      ...defaults,
      ...userPrefs,
      quietHours: {
        ...defaults.quietHours,
        ...(userPrefs.quietHours || {})
      }
    };
  }

  private getDefaultPreferences(): NotificationPreferences {
    return {
      pushEnabled: true,
      emailEnabled: true,
      inAppEnabled: true,
      matchNotifications: true,
      messageNotifications: true,
      likeNotifications: true,
      profileViewNotifications: false,
      dailyDigest: true,
      quietHours: {
        enabled: false,
        start: '22:00',
        end: '08:00'
      }
    };
  }

  getUnreadCount(): number {
    return this.unreadCountSubject.value;
  }

  getNotifications(): Notification[] {
    return this.notificationsSubject.value;
  }

  private refreshNotificationsForCurrentUser(): void {
    const currentUser = this.authService.currentUser;
    if (!currentUser) return;
    this.refreshNotifications(currentUser.uid);
  }

  private refreshNotifications(userId: string): void {
    const notifications = this.getNotificationsForUser(userId)
      .filter(notification => !notification.expiresAt || notification.expiresAt > new Date())
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());

    this.notificationsSubject.next(notifications.slice(0, 50));
    this.unreadCountSubject.next(notifications.filter(notification => !notification.isRead).length);
  }

  private getNotificationsForUser(userId: string): Notification[] {
    return this.localData
      .getCollection<Notification>(this.notificationsKey)
      .filter(notification => notification.userId === userId);
  }

  private getOtherNotifications(userId: string): Notification[] {
    return this.localData
      .getCollection<Notification>(this.notificationsKey)
      .filter(notification => notification.userId !== userId);
  }

  private getUserProfile(userId: string): UserProfile | null {
    return this.localData
      .getCollection<UserProfile & { password?: string }>('velora_users')
      .find(user => user.uid === userId) || null;
  }
}
