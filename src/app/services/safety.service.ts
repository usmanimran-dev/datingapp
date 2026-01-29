import { Injectable } from '@angular/core';
import { AuthService, UserProfile } from './auth.service';
import { LocalDataService } from './local-data.service';

export interface VerificationRequest {
  id: string;
  userId: string;
  type: 'photo' | 'id' | 'video';
  status: 'pending' | 'approved' | 'rejected';
  submittedAt: Date;
  reviewedAt?: Date;
  reviewedBy?: string;
  rejectionReason?: string;
  verificationData: {
    photoUrl?: string;
    idDocumentUrl?: string;
    videoUrl?: string;
    metadata?: any;
  };
}

export interface SafetyReport {
  id: string;
  reporterId: string;
  reportedUserId: string;
  type: 'user' | 'message' | 'profile';
  reason: string;
  description: string;
  evidence?: string[];
  status: 'pending' | 'reviewed' | 'resolved' | 'dismissed';
  submittedAt: Date;
  reviewedAt?: Date;
  reviewedBy?: string;
  resolution?: string;
  conversationId?: string;
  messageId?: string;
}

export interface BlockedUser {
  userId: string;
  blockedUserId: string;
  blockedAt: Date;
  reason?: string;
}

export interface SafetyMetrics {
  totalReports: number;
  pendingReports: number;
  resolvedReports: number;
  blockedUsers: number;
  verifiedUsers: number;
  verificationRequests: number;
}

@Injectable({
  providedIn: 'root'
})
export class SafetyService {
  private readonly verificationsKey = 'velora_verifications';
  private readonly reportsKey = 'velora_reports';
  private readonly blockedUsersKey = 'velora_blocked_users';

  constructor(
    private authService: AuthService,
    private localData: LocalDataService
  ) {}

  async submitPhotoVerification(photoData: string): Promise<void> {
    const currentUser = this.authService.currentUser;
    if (!currentUser) throw new Error('User not logged in');

    try {
      const verificationId = `${currentUser.uid}_photo_${Date.now()}`;
      this.localData.addItem(this.verificationsKey, {
        id: verificationId,
        userId: currentUser.uid,
        type: 'photo',
        status: 'pending',
        submittedAt: new Date(),
        verificationData: {
          photoUrl: photoData,
          metadata: {
            submittedFrom: 'profile_completion',
            deviceInfo: navigator.userAgent
          }
        }
      } as VerificationRequest);

      // Update user profile
      await this.authService.updateProfile({
        verificationStatus: 'pending',
        verificationType: 'photo'
      });

    } catch (error) {
      console.error('Error submitting photo verification:', error);
      throw new Error('Failed to submit verification request');
    }
  }

  async submitIDVerification(idDocumentData: string, selfieData: string): Promise<void> {
    const currentUser = this.authService.currentUser;
    if (!currentUser) throw new Error('User not logged in');

    try {
      const verificationId = `${currentUser.uid}_id_${Date.now()}`;
      this.localData.addItem(this.verificationsKey, {
        id: verificationId,
        userId: currentUser.uid,
        type: 'id',
        status: 'pending',
        submittedAt: new Date(),
        verificationData: {
          idDocumentUrl: idDocumentData,
          photoUrl: selfieData,
          metadata: {
            documentType: 'government_id',
            submittedFrom: 'profile_completion'
          }
        }
      } as VerificationRequest);

      // Update user profile
      await this.authService.updateProfile({
        verificationStatus: 'pending',
        verificationType: 'id'
      });

    } catch (error) {
      console.error('Error submitting ID verification:', error);
      throw new Error('Failed to submit ID verification');
    }
  }

  async submitVideoVerification(videoData: string): Promise<void> {
    const currentUser = this.authService.currentUser;
    if (!currentUser) throw new Error('User not logged in');

    try {
      const verificationId = `${currentUser.uid}_video_${Date.now()}`;
      this.localData.addItem(this.verificationsKey, {
        id: verificationId,
        userId: currentUser.uid,
        type: 'video',
        status: 'pending',
        submittedAt: new Date(),
        verificationData: {
          videoUrl: videoData,
          metadata: {
            videoLength: '30_seconds',
            submittedFrom: 'profile_completion'
          }
        }
      } as VerificationRequest);

      // Update user profile
      await this.authService.updateProfile({
        verificationStatus: 'pending',
        verificationType: 'video'
      });

    } catch (error) {
      console.error('Error submitting video verification:', error);
      throw new Error('Failed to submit video verification');
    }
  }

  async reportUser(
    reportedUserId: string,
    reason: string,
    description: string,
    type: 'user' | 'message' | 'profile' = 'user',
    evidence?: string[],
    conversationId?: string,
    messageId?: string
  ): Promise<void> {
    const currentUser = this.authService.currentUser;
    if (!currentUser) throw new Error('User not logged in');

    if (currentUser.uid === reportedUserId) {
      throw new Error('Cannot report yourself');
    }

    try {
      const reportId = `${currentUser.uid}_${reportedUserId}_${Date.now()}`;
      this.localData.addItem(this.reportsKey, {
        id: reportId,
        reporterId: currentUser.uid,
        reportedUserId,
        type,
        reason,
        description,
        evidence: evidence || [],
        status: 'pending',
        submittedAt: new Date(),
        conversationId,
        messageId
      } as SafetyReport);

      // Update reported user's report count
      const users = this.localData.getCollection<UserProfile & { password?: string; reportCount?: string[] }>('velora_users');
      const index = users.findIndex(u => u.uid === reportedUserId);
      if (index !== -1) {
        const reports = new Set(users[index].reportCount || []);
        reports.add(currentUser.uid);
        users[index] = { ...users[index], reportCount: Array.from(reports), lastReportedAt: new Date() };
        this.localData.setCollection('velora_users', users);
      }

    } catch (error) {
      console.error('Error submitting report:', error);
      throw new Error('Failed to submit report');
    }
  }

  async blockUser(blockedUserId: string, reason?: string): Promise<void> {
    const currentUser = this.authService.currentUser;
    if (!currentUser) throw new Error('User not logged in');

    if (currentUser.uid === blockedUserId) {
      throw new Error('Cannot block yourself');
    }

    try {
      // Add to blocked users list
      await this.authService.updateProfile({
        blockedUsers: [...(currentUser.blockedUsers || []), blockedUserId]
      });

      // Record block action
      const blockId = `${currentUser.uid}_${blockedUserId}_${Date.now()}`;
      this.localData.upsertItem(this.blockedUsersKey, {
        id: blockId,
        userId: currentUser.uid,
        blockedUserId,
        blockedAt: new Date(),
        reason
      } as BlockedUser & { id: string });

      // In local-only mode, conversations are handled in chat service; skip real-time block propagation
      console.log('User blocked locally; conversation blocking would be handled by ChatService');

    } catch (error) {
      console.error('Error blocking user:', error);
      throw new Error('Failed to block user');
    }
  }

  async unblockUser(blockedUserId: string): Promise<void> {
    const currentUser = this.authService.currentUser;
    if (!currentUser) throw new Error('User not logged in');

    try {
      // Remove from blocked users list
      await this.authService.updateProfile({
        blockedUsers: (currentUser.blockedUsers || []).filter(id => id !== blockedUserId)
      });

      // In local-only mode, conversations are handled in chat service; skip real-time unblock propagation
      console.log('User unblocked locally; conversation unblocking would be handled by ChatService');

    } catch (error) {
      console.error('Error unblocking user:', error);
      throw new Error('Failed to unblock user');
    }
  }

  async getBlockedUsers(): Promise<string[]> {
    const currentUser = this.authService.currentUser;
    if (!currentUser) return [];

    try {
      return currentUser.blockedUsers || [];
    } catch (error) {
      console.error('Error getting blocked users:', error);
      return [];
    }
  }

  async isUserBlocked(userId: string): Promise<boolean> {
    const blockedUsers = await this.getBlockedUsers();
    return blockedUsers.includes(userId);
  }

  async getVerificationStatus(userId: string): Promise<VerificationRequest | null> {
    try {
      const verifications = this.localData.getCollection<VerificationRequest>(this.verificationsKey);
      return verifications.find(v => v.userId === userId && v.status === 'pending') || null;
    } catch (error) {
      console.error('Error getting verification status:', error);
      return null;
    }
  }

  async getUserSafetyMetrics(): Promise<SafetyMetrics> {
    try {
      const reports = this.localData.getCollection<SafetyReport>(this.reportsKey);
      const verifications = this.localData.getCollection<VerificationRequest>(this.verificationsKey);
      const blocked = this.localData.getCollection<BlockedUser>(this.blockedUsersKey);
      const users = this.localData.getCollection<UserProfile>('velora_users');

      const totalReports = reports.length;
      const pendingReports = reports.filter(r => r.status === 'pending').length;
      const resolvedReports = reports.filter(r => r.status === 'resolved').length;
      const blockedUsers = blocked.length;
      const verifiedUsers = users.filter(u => u.isVerified === true).length;
      const verificationRequests = verifications.filter(v => v.status === 'pending').length;

      return {
        totalReports,
        pendingReports,
        resolvedReports,
        blockedUsers,
        verifiedUsers,
        verificationRequests
      };
    } catch (error) {
      console.error('Error getting safety metrics:', error);
      return {
        totalReports: 0,
        pendingReports: 0,
        resolvedReports: 0,
        blockedUsers: 0,
        verifiedUsers: 0,
        verificationRequests: 0
      };
    }
  }

  async checkProfileSafety(userProfile: UserProfile): Promise<{
    isSafe: boolean;
    warnings: string[];
    riskLevel: 'low' | 'medium' | 'high';
  }> {
    const warnings: string[] = [];
    let riskLevel: 'low' | 'medium' | 'high' = 'low';

    // Check for suspicious patterns
    if (!userProfile.bio || userProfile.bio.length < 20) {
      warnings.push('Profile bio is too short');
      riskLevel = 'medium';
    }

    if (!userProfile.interests || userProfile.interests.length < 3) {
      warnings.push('Profile has very few interests');
      riskLevel = 'medium';
    }

    if (!userProfile.profilePicture) {
      warnings.push('No profile picture');
      riskLevel = 'high';
    }

    // Check for commonly used spam phrases
    const spamPhrases = ['click here', 'visit my website', 'buy now', 'free money'];
    if (userProfile.bio) {
      const lowerBio = userProfile.bio.toLowerCase();
      spamPhrases.forEach(phrase => {
        if (lowerBio.includes(phrase)) {
          warnings.push('Profile contains suspicious content');
          riskLevel = 'high';
        }
      });
    }

    // Check if user has been reported multiple times
    if (userProfile.reportCount && userProfile.reportCount.length > 3) {
      warnings.push('User has been reported multiple times');
      riskLevel = 'high';
    }

    return {
      isSafe: riskLevel !== 'high',
      warnings,
      riskLevel
    };
  }

  async generateSafetyTips(): Promise<string[]> {
    return [
      'Never share financial information with other users',
      'Meet in public places for first dates',
      'Tell a friend about your dating plans',
      'Trust your instincts - if something feels wrong, it probably is',
      'Don\'t share explicit photos or videos',
      'Report suspicious behavior immediately',
      'Keep your personal information private until you trust someone',
      'Video chat before meeting in person',
      'Be cautious of users who ask for money or gifts',
      'Block and report anyone who makes you uncomfortable'
    ];
  }

  async getEmergencyContacts(): Promise<{ phone: string; website: string; resources: string[] }> {
    return {
      phone: '911',
      website: 'www.rainn.org',
      resources: [
        'National Domestic Violence Hotline: 1-800-799-7233',
        'National Sexual Assault Hotline: 1-800-656-4673',
        'Crisis Text Line: Text HOME to 741741',
        'The Trevor Project: 1-866-488-7386 (LGBTQ Youth)',
        'National Human Trafficking Hotline: 1-888-373-7888'
      ]
    };
  }
}
