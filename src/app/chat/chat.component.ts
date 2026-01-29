import { Component, OnInit, OnDestroy, inject, ViewChild, ElementRef, AfterViewChecked } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Auth, authState } from '@angular/fire/auth';
import { Firestore, collection, addDoc, query, orderBy, collectionData, Timestamp, where, doc, setDoc, updateDoc, deleteDoc, arrayUnion, getDoc, getDocs } from '@angular/fire/firestore';
import { Observable, Subscription, tap, of, combineLatest, map } from 'rxjs';
import { Router } from '@angular/router';

interface Message {
  id: string;
  text: string;
  senderId: string;
  senderName: string;
  timestamp: Timestamp;
  type: 'text' | 'image' | 'system';
  isReported?: boolean;
  isDeleted?: boolean;
}

interface Conversation {
  id: string;
  participantIds: string[];
  participantDetails: { [key: string]: { name: string; photo: string } };
  lastMessage?: string;
  lastTimestamp?: Timestamp;
  isBlocked?: boolean;
  blockedBy?: string;
  isMuted?: boolean;
  mutedBy?: string;
}

interface SafetyReport {
  id: string;
  reporterId: string;
  reportedUserId: string;
  conversationId: string;
  messageId?: string;
  reason: string;
  description: string;
  timestamp: Timestamp;
  status: 'pending' | 'reviewed' | 'resolved';
}

@Component({
  selector: 'app-chat',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './chat.component.html',
  styleUrls: ['./chat.component.css']
})
export class ChatComponent implements OnInit, OnDestroy, AfterViewChecked {
  @ViewChild('scrollContainer') private scrollContainer!: ElementRef;
  @ViewChild('fileInput') private fileInput!: ElementRef;

  private auth: Auth = inject(Auth);
  private firestore: Firestore = inject(Firestore);
  private router: Router = inject(Router);

  // Data
  conversations$!: Observable<Conversation[]>;
  messages$!: Observable<Message[]>;
  currentUser: any;
  selectedChat: Conversation | null = null; 
  inputText: string = '';
  conversationId: string = '';
  isTyping = false;
  typingTimeout: any;
  showSafetyMenu = false;
  showReportModal = false;
  reportReason = '';
  reportDescription = '';

  // Subscriptions
  private authSub!: Subscription;
  private messagesSub!: Subscription;

  // Safety features
  blockedUsers: string[] = [];
  mutedConversations: string[] = [];
  messageFilters = {
    hideInappropriate: true,
    autoBlockSpam: true
  };

  ngOnInit() {
    this.loadBlockedUsers();
    this.loadMutedConversations();
    
    // Get current user
    this.authSub = authState(this.auth).subscribe(user => {
      this.currentUser = user;
      if (this.currentUser) {
        this.loadConversations();

        // If we came from a profile (dashboard or swipe), initialize that chat
        const initialPartner = history.state.user;
        if (initialPartner) {
          this.startChatWithUser(initialPartner);
        }
      }
    });
  }

  ngOnDestroy() {
    if (this.authSub) this.authSub.unsubscribe();
    if (this.messagesSub) this.messagesSub.unsubscribe();
    if (this.typingTimeout) clearTimeout(this.typingTimeout);
  }

  ngAfterViewChecked() {
    this.scrollToBottom();
  }

  // Load all conversations for the sidebar
  private loadConversations() {
    const conversationsRef = collection(this.firestore, 'conversations');
    const q = query(
      conversationsRef,
      where('participantIds', 'array-contains', this.currentUser.uid),
      where('isBlocked', '!=', true),
      orderBy('lastTimestamp', 'desc')
    );
    this.conversations$ = collectionData(q, { idField: 'id' }) as Observable<Conversation[]>;
  }

  // When clicking a user from the sidebar OR coming from Dashboard/Swipe
  startChatWithUser(partner: any) {
    const ids = [this.currentUser.uid, partner.id || partner.uid].sort();
    const cid = ids.join('_');
    this.conversationId = cid;

    // Set initial metadata if it doesn't exist (UPSERT)
    const convRef = doc(this.firestore, `conversations/${cid}`);
    setDoc(convRef, {
      participantIds: ids,
      participantDetails: {
        [this.currentUser.uid]: { 
          name: this.currentUser.displayName || 'Me', 
          photo: this.currentUser.photoURL || '' 
        },
        [partner.id || partner.uid]: { 
          name: partner.name, 
          photo: partner.profilePicture || '' 
        }
      },
      isBlocked: false,
      isMuted: false
    }, { merge: true });

    const mockConversation: Conversation = {
      id: cid,
      participantIds: ids,
      participantDetails: {
        [this.currentUser.uid]: { 
          name: this.currentUser.displayName || 'Me', 
          photo: this.currentUser.photoURL || '' 
        },
        [partner.id || partner.uid]: { 
          name: partner.name, 
          photo: partner.profilePicture || '' 
        }
      }
    };

    this.selectConversation(mockConversation);
  }

  selectConversation(conv: Conversation) {
    const partnerId = conv.participantIds.find((id: string) => id !== this.currentUser.uid);
    if (partnerId && this.blockedUsers.includes(partnerId)) {
      alert('You cannot chat with this user as they are blocked.');
      return;
    }

    this.selectedChat = conv;
    this.conversationId = conv.id;

    const messagesRef = collection(this.firestore, `conversations/${this.conversationId}/messages`);
    const q = query(messagesRef, orderBy('timestamp', 'asc'));

    this.messages$ = (collectionData(q, { idField: 'id' }) as Observable<Message[]>).pipe(
      map(messages => messages.filter(msg => !msg.isDeleted)),
      tap(() => setTimeout(() => this.scrollToBottom(), 100))
    );
  }

  // Get the display details of the other person in a conversation
  getPartnerInfo(conv: Conversation) {
    if (!conv || !conv.participantDetails) return { name: 'Chat', photo: '' };
    const partnerId = conv.participantIds.find((id: string) => id !== this.currentUser.uid);
    if (!partnerId) return { name: 'User', photo: '' };
    return conv.participantDetails[partnerId] || { name: 'User', photo: '' };
  }

  private scrollToBottom(): void {
    try {
      this.scrollContainer.nativeElement.scrollTop = this.scrollContainer.nativeElement.scrollHeight;
    } catch (err) { }
  }

  async sendMessage() {
    if (!this.inputText.trim() || !this.currentUser || !this.conversationId) return;

    // Check for inappropriate content
    if (this.containsInappropriateContent(this.inputText)) {
      alert('Message contains inappropriate content and cannot be sent.');
      return;
    }

    const messageData: Message = {
      id: '', // Will be set by Firestore
      text: this.inputText,
      senderId: this.currentUser.uid,
      senderName: this.currentUser.displayName || 'Me',
      timestamp: Timestamp.now(),
      type: 'text'
    };

    try {
      const messagesRef = collection(this.firestore, `conversations/${this.conversationId}/messages`);
      await addDoc(messagesRef, messageData);

      // Update parent conversation metadata
      const convRef = doc(this.firestore, `conversations/${this.conversationId}`);
      await updateDoc(convRef, {
        lastMessage: this.inputText,
        lastTimestamp: Timestamp.now()
      });

      this.inputText = '';
    } catch (error) {
      console.error('Error sending message:', error);
      alert('Failed to send message. Please try again.');
    }
  }

  async sendImage(event: any) {
    const file = event.target.files[0];
    if (!file) return;

    if (file.size > 5000000) { // 5MB limit
      alert('Image size must be less than 5MB.');
      return;
    }

    // In a real app, upload to storage and get URL
    const reader = new FileReader();
    reader.onload = async (e) => {
      const imageData = e.target?.result as string;
      
      const messageData: Message = {
        id: '',
        text: imageData,
        senderId: this.currentUser.uid,
        senderName: this.currentUser.displayName || 'Me',
        timestamp: Timestamp.now(),
        type: 'image'
      };

      try {
        const messagesRef = collection(this.firestore, `conversations/${this.conversationId}/messages`);
        await addDoc(messagesRef, messageData);

        const convRef = doc(this.firestore, `conversations/${this.conversationId}`);
        await updateDoc(convRef, {
          lastMessage: '📷 Image',
          lastTimestamp: Timestamp.now()
        });
      } catch (error) {
        console.error('Error sending image:', error);
        alert('Failed to send image. Please try again.');
      }
    };
    reader.readAsDataURL(file);
  }

  onTyping() {
    if (!this.isTyping) {
      this.isTyping = true;
      // In a real app, send typing indicator
    }

    clearTimeout(this.typingTimeout);
    this.typingTimeout = setTimeout(() => {
      this.isTyping = false;
      // In a real app, stop typing indicator
    }, 1000);
  }

  async deleteMessage(messageId: string) {
    if (!confirm('Are you sure you want to delete this message?')) return;

    try {
      const messageRef = doc(this.firestore, `conversations/${this.conversationId}/messages/${messageId}`);
      await updateDoc(messageRef, {
        isDeleted: true,
        text: 'This message has been deleted'
      });
    } catch (error) {
      console.error('Error deleting message:', error);
      alert('Failed to delete message.');
    }
  }

  async reportMessage(messageId: string) {
    const partnerId = this.selectedChat?.participantIds.find((id: string) => id !== this.currentUser.uid);
    if (!partnerId) return;

    this.showReportModal = true;
  }

  async submitReport() {
    const partnerId = this.selectedChat?.participantIds.find((id: string) => id !== this.currentUser.uid);
    if (!partnerId) return;

    try {
      const reportRef = doc(this.firestore, 'reports', `${this.currentUser.uid}_${partnerId}_${Date.now()}`);
      await setDoc(reportRef, {
        id: reportRef.id,
        reporterId: this.currentUser.uid,
        reportedUserId: partnerId,
        conversationId: this.conversationId,
        reason: this.reportReason,
        description: this.reportDescription,
        timestamp: Timestamp.now(),
        status: 'pending'
      } as SafetyReport);

      alert('Report submitted successfully. Our team will review it shortly.');
      this.showReportModal = false;
      this.reportReason = '';
      this.reportDescription = '';
    } catch (error) {
      console.error('Error submitting report:', error);
      alert('Failed to submit report. Please try again.');
    }
  }

  async blockUser() {
    const partnerId = this.selectedChat?.participantIds.find((id: string) => id !== this.currentUser.uid);
    if (!partnerId) return;

    if (!confirm('Are you sure you want to block this user? You will not be able to message each other.')) return;

    try {
      // Add to blocked users list
      await updateDoc(doc(this.firestore, 'users', this.currentUser.uid), {
        blockedUsers: arrayUnion(partnerId)
      });

      // Mark conversation as blocked
      await updateDoc(doc(this.firestore, 'conversations', this.conversationId), {
        isBlocked: true,
        blockedBy: this.currentUser.uid
      });

      this.blockedUsers.push(partnerId);
      alert('User blocked successfully.');
      this.selectedChat = null;
      this.conversationId = '';
    } catch (error) {
      console.error('Error blocking user:', error);
      alert('Failed to block user.');
    }
  }

  async muteConversation() {
    if (!this.selectedChat) return;

    try {
      await updateDoc(doc(this.firestore, 'conversations', this.conversationId), {
        isMuted: !this.selectedChat.isMuted,
        mutedBy: this.currentUser.uid
      });

      if (this.selectedChat.isMuted) {
        this.mutedConversations = this.mutedConversations.filter(id => id !== this.conversationId);
      } else {
        this.mutedConversations.push(this.conversationId);
      }

      alert(this.selectedChat.isMuted ? 'Conversation unmuted.' : 'Conversation muted.');
    } catch (error) {
      console.error('Error muting conversation:', error);
      alert('Failed to mute conversation.');
    }
  }

  private async loadBlockedUsers() {
    try {
      const userRef = doc(this.firestore, 'users', this.currentUser?.uid);
      const userDoc = await getDoc(userRef);
      if (userDoc.exists()) {
        const userData = userDoc.data();
        this.blockedUsers = userData['blockedUsers'] || [];
      }
    } catch (error) {
      console.error('Error loading blocked users:', error);
    }
  }

  private async loadMutedConversations() {
    try {
      const conversationsRef = collection(this.firestore, 'conversations');
      const q = query(
        conversationsRef,
        where('participantIds', 'array-contains', this.currentUser?.uid),
        where('isMuted', '==', true)
      );
      const querySnapshot = await getDocs(q);
      
      this.mutedConversations = [];
      querySnapshot.forEach(docSnapshot => {
        this.mutedConversations.push(docSnapshot.id);
      });
    } catch (error) {
      console.error('Error loading muted conversations:', error);
    }
  }

  private containsInappropriateContent(text: string): boolean {
    // Simple inappropriate content filter
    const inappropriateWords = ['spam', 'inappropriate', 'offensive']; // Expand this list
    const lowerText = text.toLowerCase();
    return inappropriateWords.some(word => lowerText.includes(word));
  }

  isMessageFromCurrentUser(message: Message): boolean {
    return message.senderId === this.currentUser.uid;
  }

  formatMessageTime(timestamp: Timestamp): string {
    const date = timestamp.toDate();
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

  openSafetyMenu() {
    this.showSafetyMenu = !this.showSafetyMenu;
  }

  cancelReport() {
    this.showReportModal = false;
    this.reportReason = '';
    this.reportDescription = '';
  }
}
