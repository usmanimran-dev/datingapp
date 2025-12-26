import { Component, OnInit, OnDestroy, inject, ViewChild, ElementRef, AfterViewChecked } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Auth, authState } from '@angular/fire/auth';
import { Firestore, collection, addDoc, query, orderBy, collectionData, Timestamp, where, doc, setDoc, updateDoc } from '@angular/fire/firestore';
import { Observable, Subscription, tap, of, combineLatest, map } from 'rxjs';

@Component({
  selector: 'app-chat',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './chat.component.html',
  styleUrls: ['./chat.component.css']
})
export class ChatComponent implements OnInit, OnDestroy, AfterViewChecked {
  @ViewChild('scrollContainer') private scrollContainer!: ElementRef;
  private auth: Auth = inject(Auth);
  private firestore: Firestore = inject(Firestore);

  // Data
  conversations$!: Observable<any[]>;
  messages$!: Observable<any[]>;
  currentUser: any;
  selectedChat: any = null; 
  inputText: string = '';
  conversationId: string = '';

  // Subscriptions
  private authSub!: Subscription;
  private messagesSub!: Subscription;

  ngOnInit() {
    // 1. Get current user
    this.authSub = authState(this.auth).subscribe(user => {
      this.currentUser = user;
      if (this.currentUser) {
        this.loadConversations();

        // If we came from a profile (dashboard), initialize that chat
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
      orderBy('lastTimestamp', 'desc')
    );
    this.conversations$ = collectionData(q, { idField: 'id' });
  }

  // When clicking a user from the sidebar OR coming from Dashboard
  startChatWithUser(partner: any) {
    const ids = [this.currentUser.uid, partner.id || partner.uid].sort();
    const cid = ids.join('_');
    this.conversationId = cid;

    // Set initial metadata if it doesn't exist (UPSERT)
    const convRef = doc(this.firestore, `conversations/${cid}`);
    setDoc(convRef, {
      participantIds: ids,
      participantDetails: {
        [this.currentUser.uid]: { name: this.currentUser.displayName || 'Me', photo: this.currentUser.photoURL || '' },
        [partner.id || partner.uid]: { name: partner.name, photo: partner.profilePicture || '' }
      }
    }, { merge: true });

    this.selectConversation({ id: cid, ...partner });
  }

  selectConversation(conv: any) {
    this.selectedChat = conv;
    this.conversationId = conv.id;

    const messagesRef = collection(this.firestore, `conversations/${this.conversationId}/messages`);
    const q = query(messagesRef, orderBy('timestamp', 'asc'));

    this.messages$ = (collectionData(q, { idField: 'id' }) as Observable<any[]>).pipe(
      tap(() => setTimeout(() => this.scrollToBottom(), 100))
    );
  }

  // Get the display details of the other person in a conversation
  getPartnerInfo(conv: any) {
    if (!conv || !conv.participantDetails) return { name: 'Chat', photo: '' };
    const partnerId = conv.participantIds.find((id: string) => id !== this.currentUser.uid);
    return conv.participantDetails[partnerId] || { name: 'User', photo: '' };
  }

  private scrollToBottom(): void {
    try {
      this.scrollContainer.nativeElement.scrollTop = this.scrollContainer.nativeElement.scrollHeight;
    } catch (err) { }
  }

  async sendMessage() {
    if (!this.inputText.trim() || !this.currentUser || !this.conversationId) return;

    const messageData = {
      text: this.inputText,
      senderId: this.currentUser.uid,
      senderName: this.currentUser.displayName || 'Me',
      timestamp: Timestamp.now()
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
    }
  }
}
