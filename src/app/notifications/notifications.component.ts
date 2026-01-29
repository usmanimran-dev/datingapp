import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { NotificationService, Notification, NotificationPreferences } from '../services/notification.service';
import { AuthService } from '../services/auth.service';
import { Subscription } from 'rxjs';

@Component({
  selector: 'app-notifications',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './notifications.component.html',
  styleUrls: ['./notifications.component.css']
})
export class NotificationsComponent implements OnInit, OnDestroy {
  notifications: Notification[] = [];
  unreadCount = 0;
  isLoading = false;
  showPreferences = false;
  
  notificationPreferences: NotificationPreferences | null = null;
  
  private subscriptions: Subscription[] = [];

  constructor(
    private notificationService: NotificationService,
    private authService: AuthService,
    private router: Router
  ) {}

  async ngOnInit() {
    if (!this.authService.isLoggedIn) {
      this.router.navigate(['/login']);
      return;
    }

    await this.loadNotifications();
    await this.loadPreferences();
  }

  ngOnDestroy() {
    this.subscriptions.forEach(sub => sub.unsubscribe());
    this.notificationService.unsubscribeFromNotifications();
  }

  async loadNotifications() {
    const currentUser = this.authService.currentUser;
    if (!currentUser) return;

    this.isLoading = true;
    
    try {
      // Subscribe to real-time notifications
      this.notificationService.subscribeToNotifications(currentUser.uid);
      
      // Listen to notification updates
      const notificationsSub = this.notificationService.notifications$.subscribe(notifications => {
        this.notifications = notifications;
      });

      const unreadSub = this.notificationService.unreadCount$.subscribe(count => {
        this.unreadCount = count;
      });

      this.subscriptions.push(notificationsSub, unreadSub);
    } catch (error) {
      console.error('Error loading notifications:', error);
    } finally {
      this.isLoading = false;
    }
  }

  async loadPreferences() {
    try {
      this.notificationPreferences = await this.notificationService.getNotificationPreferences();
    } catch (error) {
      console.error('Error loading notification preferences:', error);
    }
  }

  async markAsRead(notificationId: string) {
    try {
      await this.notificationService.markAsRead(notificationId);
    } catch (error) {
      console.error('Error marking notification as read:', error);
    }
  }

  async markAllAsRead() {
    const currentUser = this.authService.currentUser;
    if (!currentUser) return;

    try {
      await this.notificationService.markAllAsRead(currentUser.uid);
    } catch (error) {
      console.error('Error marking all notifications as read:', error);
    }
  }

  async deleteNotification(notificationId: string) {
    try {
      await this.notificationService.deleteNotification(notificationId);
    } catch (error) {
      console.error('Error deleting notification:', error);
    }
  }

  handleNotificationAction(notification: Notification) {
    // Mark as read
    this.markAsRead(notification.id);

    // Navigate to action URL if provided
    if (notification.actionUrl) {
      this.router.navigate([notification.actionUrl], {
        state: notification.data
      });
    }
  }

  getNotificationIcon(type: Notification['type']): string {
    switch (type) {
      case 'match':
        return '💕';
      case 'message':
        return '💬';
      case 'like':
        return '❤️';
      case 'super_like':
        return '⭐';
      case 'profile_view':
        return '👀';
      case 'verification':
        return '✅';
      case 'safety':
        return '🛡️';
      case 'system':
        return '🔔';
      default:
        return '📢';
    }
  }

  getNotificationColor(type: Notification['type']): string {
    switch (type) {
      case 'match':
        return '#ef4444';
      case 'message':
        return '#3b82f6';
      case 'like':
        return '#ec4899';
      case 'super_like':
        return '#f59e0b';
      case 'profile_view':
        return '#8b5cf6';
      case 'verification':
        return '#10b981';
      case 'safety':
        return '#f97316';
      case 'system':
        return '#6b7280';
      default:
        return '#6b7280';
    }
  }

  formatNotificationTime(date: Date): string {
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);
    const diffDays = Math.floor(diffMs / 86400000);

    if (diffMins < 1) return 'Just now';
    if (diffMins < 60) return `${diffMins}m ago`;
    if (diffHours < 24) return `${diffHours}h ago`;
    if (diffDays < 7) return `${diffDays}d ago`;
    
    return date.toLocaleDateString();
  }

  getNotificationPriority(priority: Notification['priority']): string {
    switch (priority) {
      case 'high':
        return 'high';
      case 'medium':
        return 'medium';
      case 'low':
        return 'low';
      default:
        return 'medium';
    }
  }

  async updatePreferences() {
    if (!this.notificationPreferences) return;

    try {
      await this.notificationService.updateNotificationPreferences(this.notificationPreferences);
      alert('Notification preferences updated successfully!');
      this.showPreferences = false;
    } catch (error) {
      console.error('Error updating preferences:', error);
      alert('Failed to update preferences. Please try again.');
    }
  }

  togglePreferences() {
    this.showPreferences = !this.showPreferences;
  }

  async enablePushNotifications() {
    try {
      const success = await this.notificationService.subscribeToPushNotifications();
      if (success) {
        alert('Push notifications enabled successfully!');
        await this.loadPreferences();
      } else {
        alert('Failed to enable push notifications. Please check your browser settings.');
      }
    } catch (error) {
      console.error('Error enabling push notifications:', error);
      alert('Failed to enable push notifications.');
    }
  }

  filterNotifications(type?: Notification['type']): Notification[] {
    if (!type) return this.notifications;
    return this.notifications.filter(n => n.type === type);
  }

  getNotificationTypes(): { type: Notification['type']; label: string; count: number }[] {
    const types = [
      { type: 'match' as const, label: 'Matches' },
      { type: 'message' as const, label: 'Messages' },
      { type: 'like' as const, label: 'Likes' },
      { type: 'super_like' as const, label: 'Super Likes' },
      { type: 'profile_view' as const, label: 'Profile Views' },
      { type: 'verification' as const, label: 'Verification' },
      { type: 'safety' as const, label: 'Safety' },
      { type: 'system' as const, label: 'System' }
    ];

    return types.map(type => ({
      ...type,
      count: this.notifications.filter(n => n.type === type.type).length
    }));
  }

  async clearAllNotifications() {
    if (!confirm('Are you sure you want to clear all notifications?')) return;

    const currentUser = this.authService.currentUser;
    if (!currentUser) return;

    try {
      // Delete all notifications for the user
      const promises = this.notifications.map(n => 
        this.notificationService.deleteNotification(n.id)
      );
      await Promise.all(promises);
    } catch (error) {
      console.error('Error clearing notifications:', error);
      alert('Failed to clear notifications.');
    }
  }
}
